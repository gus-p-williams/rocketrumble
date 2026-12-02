# Data sources

Where the apps get their data, and the rules that come with it. The plain-language version is
[Stations and data](../stations/index.md).

## What the apps use

| Data | Service | Used for |
| --- | --- | --- |
| Station metadata | FDSN station service (text, level=channel) at SCEDC, NCEDC or EarthScope | Coordinates, sensor, sensitivity of each channel (live data) |
| Waveforms | FDSN dataselect (miniSEED, POST) at the same centers | The records (live data) |
| Recent launches | [Launch Library 2](https://thespacedevs.com/llapi) API 2.3.0, at build time | The Launch List; launches opened with `?launch=<id>` |
| Older launch times | [GCAT](https://planet4589.org/space/gcat/) (via `tools/stage0/launches.py`) | The 2019 Falcon Heavy sample |
| Map tiles | [OpenStreetMap](https://www.openstreetmap.org/copyright) | The map |

All the FDSN services and Launch Library 2 allow requests from any web page (CORS `*`,
checked 2026-11-30). GCAT does not, so only scripts use it.

## Which data center serves which network (decision D2)

`dataCenterFor(net)` in `docs/app/js/lib/fdsn.js`:

| Networks | Data center | Base address |
| --- | --- | --- |
| CI | SCEDC | `https://service.scedc.caltech.edu/fdsnws` |
| BK, NC, PG, CE | NCEDC | `https://service.ncedc.org/fdsnws` |
| everything else (IU, N4, SB, 1R, …) | EarthScope | `https://service.earthscope.org/fdsnws` |

Network AM is refused (decision D5). EarthScope answers HTTP 204 when it has no data; the
others may answer 204 or 404. Both mean "no data", and the channel is listed as missing with
that reason.

## The DataSource interface

Every app gets data through a DataSource (`docs/app/js/data/datasource.js`), never straight
from a web service:

```js
source.name                                   // "Live data" or "Offline sample"
source.live                                   // true or false
await source.getChannels(requests, atMs)      // -> {channels, missing}
await source.getWaveforms(requests, startMs, endMs)  // -> {traces, missing}
```

- `requests`: `[{net, sta, loc, cha}]`; `loc` may be `''` or `'*'` (the location with the most
  data is kept).
- A channel: `{net, sta, loc, cha, lat, lon, elevM, depthM, sampleRate, sensitivity,
  sensitivityFreq, units, sensor, kind}`, with `kind` `'pressure'` or `'seismic'`.
- A trace: `{net, sta, loc, cha, sampleRate, startMs, data, gapFraction}`; `data` is a
  `Float32Array` of counts with `NaN` in gaps, cut to the window.
- `missing`: `[{net, sta, loc, cha, reason}]`. A requested channel is never dropped silently.

`FdsnSource` sends one station request and one dataselect request per data center, all
centers at once; a center that fails or is slow only puts its own channels in `missing`.
`SampleSource(slug)` reads an offline sample and also has `getLaunch()` and the static
`SampleSource.list()`.

## Units

`toPhysical(data, channel)` in `lib/units.js` divides counts by the channel's sensitivity:
pressure channels (units PA, or hPa ×100) come out in Pa, velocity channels (M/S) in m/s.
Accelerometers return `null`. `tests/response-check.test.js` checks this single gain against
ObsPy's full response removal on every sample channel.

## Launches

The launch schema is documented in `docs/app/js/lib/launch.js`:

```
{id, name, t0 (ISO UTC), t0Precision, site ('vandenberg'|'cape'), pad {name, lat, lon},
 vehicle, provider, landings [{type, zone, lat, lon, time}], source}
```

`landings[].type` is LL2's: RTLS (back to land, a sonic boom near the pad), ASDS (droneship),
EXP (expended). `time` is the touchdown in UTC, or null when unknown.

**Build time (decision D8).** `.github/workflows/pages.yml` runs
`node tools/launches/fetch-recent.mjs` before MkDocs, on every push and once a day. It makes
at most 3 requests to LL2 production (launches of the last ~12 months at LL2 locations 11, 12
and 27, `mode=detailed`, which includes the pads, booster landings and the timeline that gives
landing times) and writes `docs/app/data/launches/recent.json` with its provenance. If no
page comes back, the committed snapshot stays. Production sometimes answers page 1 and then
times out on page 2 (HTTP 504), so:

- a page that fails with HTTP 5xx or a timeout is tried once more, in pages of 50, if one of
  the 3 requests is left (never after HTTP 429, the rate limit);
- when the fetch stops before the last page, the pages that came back are merged into the
  committed snapshot: fetched records win (by id) and cover the span from their oldest launch
  to now, and the snapshot supplies the older launches inside the 12-month window.

The provenance records each page (`pages`: URL, time, records), each failed request
(`failed`), where each span of launches came from (`parts`: server, fetch time, pages) and any
span that neither source covers (`gaps`); the Launch List names the gaps. Pages of 100 are
kept: 3 pages of 50 would hold only 150 launches, and the two sites had 152 in the 12 months
to 2026-11-30.

**The build log says how current the list is (R4 P-11).** After the fetch, the script reads
the file now on disk (no further request) and prints one line: its count, span, fetch time
and age, server, complete or partial, and stale after 3 days (`listFreshness` in
`lib/launch.js`, the same check behind the Launch List's warning), then whether this run's
fetch succeeded, was partial or failed, and why. For example:

```text
Launch list: 152 launches, 2025-12-02 to 2026-12-01, fetched 2026-12-02 09:20:00 UTC (0.1 days old), from prod, complete. This run: fetch succeeded (152 launches, 2 requests).
```

In GitHub Actions it also adds a "Launch list" section to the run's summary page and one
warning per problem (a failed or partial fetch, a stale or partial list, a list from the
development server), which show on the run's page. The build still deploys: the site keeps
the list it had. Pull-request checks do not fetch at all; they build with the committed
snapshot.

Make a new snapshot from the development server, which has no rate limit but lags by days:

```bash
node tools/launches/fetch-recent.mjs --server dev
```

**Uploads** in the Launch List are read with `parseUpload` in the browser and never sent
anywhere (decision D8). Three formats: our CSV (the template), JSON in the schema, and a
spreadsheet with local times such as "29 Nov, 8:47am MST" and site names instead of pads.
Rows are matched to a known launch within 2 min; otherwise the site's main pad is assumed
(SLC-4E, SLC-40 or LC-39A) and the row says so.

## Offline samples

`docs/app/data/samples/<slug>/` holds one launch:

```
launch.json      the launch (schema above, plus sample, title, blurb, credits, notes)
stations.json    {channels: [... with gapFraction and response], missing: [...]}
waveforms.mseed  raw counts, T0 - 6 min to T0 + 21 (Vandenberg) or 26 (Cape) min
ABOUT.txt        provenance and credits
```

`index.json` lists them in order. Rebuild them with the `rocketrumble` conda environment:

```bash
C:\Users\williagp\anaconda3\envs\rocketrumble\python.exe tools/samples/make_sample.py
python tools/samples/make_sample.py --only sda-t1tl-a
```

The script reuses the Stage 0 download cache (`tools/stage0/.cache/`, git-ignored); without
it, it downloads again (about 100 requests). It also writes the fixtures for
`tests/response-check.test.js` and `tests/samples.test.js`.

**Sample days** for the Station Day Viewer are in `docs/app/data/day-samples/<slug>/`: one
channel for one whole UTC day, in the same `stations.json` and `waveforms.mseed` layout, with
their own `index.json` (station, date, the launch sample it belongs to, sample rate and any
decimation). `tools/samples/make_day_sample.py` builds them; the
[Station Day Viewer notes](station-day-viewer.md#offline-sample-days) have the details.

## Credits shown in the apps

Every page that shows data ends with a credits footer: each network shown with its DOI
(`NETWORKS` in `config.js`), the launch-data source (Launch Library 2; GCAT where its time is
used), and OpenStreetMap. `creditItems()` in `config.js` builds the list and `showCredits()`
in `ui/page.js` writes it. A network with no DOI of its own (PG: none in the FDSN registry,
checked 2026-12-02) is cited by name, with its registry entry and the DOI of the data center
that serves it (`CENTER_DOIS`: NCEDC's 10.7932/NCEDC); a network typed into the Station Day
Viewer that is not in `NETWORKS` gets a link to its registry entry. The
[Stations and data](../stations/index.md#networks) page says the same.

The bundled libraries' licenses and notices are in `docs/app/vendor/THIRD_PARTY_LICENSES.txt`
(see [Vendored libraries](architecture.md#vendored-libraries)).

## Rules

- **Open data only, cited (decision D2).** Each network's DOI on every page that shows it.
- **Launch Library 2:** never called per visitor; its terms ask users not to forward its data
  "without adding value" and encourage attribution, which we give.
- **GCAT** is CC-BY 4.0: cite it wherever its launches appear.
- **OpenStreetMap** tiles: the attribution is on the map; light use fits the
  [tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
