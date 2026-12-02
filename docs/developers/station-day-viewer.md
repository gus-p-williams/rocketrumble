# Station Day Viewer notes

How the [Station Day Viewer](../apps/station-day-viewer.md) works inside. It is a port of the
Shake project's School Shake Viewer (Shake commit 2d92d87; the files copied are listed in the
repository's `planning/upstream.md`) for FDSN stations near the launch sites, built in Stage 2
(session D3-stage2-viewer).

## Files

```
docs/app/day-viewer/index.html        the page: picker, the day (summary, launches, helicorder),
                                      zoom, hourly noise, your marks, things to know
docs/app/css/day-viewer.css           layout and the marks' colors (--dv-*), light and dark
docs/app/js/day-viewer/
  app.js                              controller: address, loading, band, views, zoom, marks, CSV
  helicorder-view.js                  the 24-hour helicorder (canvas): lines, marks, gaps, zoom box, tips
  noise-view.js                       hourly noise (canvas): bars, whiskers, dots, local night
  mark-tip.js                         the box that explains a mark under the pointer
  zoom-view.js                        the zoom panel: trace, spectrogram (band edges, linear or log axis)
docs/app/js/lib/
  day-view.js                         pure logic: address, pieces, gaps, scale, hourly noise, marks
  day-flags.js                        pure logic: each launch's marks at a station, the legend
  day-time.js                         UTC days, the sites' local time, durations
  helicorder.js                       lines, columns, pen, bridging gaps (from Shake)
docs/app/data/day-samples/            the offline sample days (index.json, one folder each)
tools/samples/make_day_sample.py      makes them (Python, ObsPy)
tests/day-view.test.js, helicorder.test.js, day-flags.test.js, day-time.test.js, day-samples.test.js
```

It reuses the Launch Explorer's band-pass (`launch-explorer/process.js`), sound
(`launch-explorer/audio.js`), drawing helpers (`launch-explorer/draw.js`), the data sources
(`data/fdsn-source.js`, `data/sample-source.js`), `lib/units.js` (counts to Pa or m/s),
`lib/spectral.js` (`stft`) and `lib/arrivals.js` (distances, sound and boom times).

## Address

| Parameter | Meaning |
| --- | --- |
| `station=NET.STA.LOC.CHA` | the channel; an empty location code is written `..` (`CI.LOC..HHZ`) |
| `date=YYYY-MM-DD` | the UTC day |
| `sample=<slug>` | an offline sample day instead (`data/day-samples/<slug>/`) |
| `t=HH:MM:SS` | zoom there (UTC; a full ISO time on sample days); within 2 min of a launch's T0 and without `len`, zoom to that launch |
| `len=<min>` | the zoom's length (2, 5, 10, 20, 30, 60); absent for a launch's own window |
| `band=<id>` | a band of `config.js` `BANDS`, or `raw`; default `auto` |
| `rows=<min>` | minutes per helicorder line (10, 15, 20, 30, 60); default 30 |
| `scale=day` | the spectrogram's colors set once from the whole day (`dayDbRange` in `lib/spectral.js`); absent: each view scales itself |
| `flog=1` | the spectrogram's frequency axis logarithmic |

`parseDayAddress` and `dayAddress` in `lib/day-view.js` read and write it; `view-address.js`
adds `len`, how a zoom is written, and the sample days (whose address needs no date, but a
`date` with `t` must be the sample's day). Each change the reader makes is one history entry
(`history.pushState`), and Back and Forward restore it (`popstate`), so a link reopens what
was shown. A launch's window is written as its T0, kept inside the day for a launch the
evening before (so `t=00:00:00`). The Launch List and the Launch Explorer build their links
with `dayViewerAddress` in `lib/day-flags.js` (the station: `launchDayStation` in
`config.js`: CI.LOC at Vandenberg, IU.DWPF's pressure sensor at the Cape, or the next one
running that day); when that station and day are a bundled sample day (`sampleDayFor` in
`lib/day-view.js`), they link to `?sample=<slug>&date=<day>&t=<T0>` instead, so no data
center is asked.

With `station` and `date` the day loads at once (the reader followed a link to it). Without
them nothing loads until **Show the day** is pressed; the picker then goes to the new address.

## Loading a day

**Live.** `FdsnSource.getChannels` finds the channel at noon of the day (the location code,
if typed as three parts, is taken from it). The day is then fetched in 24 hourly pieces
(`hourPieces`), four requests at a time, each through `FdsnSource.getWaveforms` (the data
center routing of decision D2), with progress in the status line. `assemblePieces` places each
piece's samples in one Float32Array for the day (NaN where nothing came). A piece that fails
(the center could not be reached, or answered with an error) keeps its reason; the gap note
names those hours and offers **Try again**, which refetches only them. An hour the center
answered "no data" for is not a failure: it is a gap like any other.

**Offline.** `SampleSource` with `base` = `data/day-samples/` reads the sample day's
`stations.json` and `waveforms.mseed` (the same layout as the launch samples).

**Units and band.** Counts become Pa or m/s with the channel's sensitivity (`toPhysical`), or
stay counts when the metadata have none (the summary says so). The whole day is band-passed at
once: gaps bridged (`bridgeGaps`), filtered with the Explorer's causal Butterworth band-pass (4 corners)
(`bandpass`), gaps put back (`restoreGaps`), so no stretch fades at its ends. The spectrogram
uses the unfiltered record.

**Launches.** `loadLaunches` reads `data/launches/recent.json`, every launch sample's
`launch.json` and the Launch List's uploaded list (sessionStorage
`rocketrumble.launchList.upload`; it never leaves the browser, decision D8), and merges them
(`collectLaunches`). `dayFlags` keeps the launches with a mark inside the day, so a launch
just before midnight whose sound arrives after it is shown.

## The marks of a launch

For a station at distance d from the pad (`launchMarks` in `lib/day-flags.js`):

- **T0**: liftoff;
- **sound**: T0 + d / 0.34 km/s;
- **boom**, for each landing on land with known coordinates: landing − 40 s + d_zone /
  0.34 km/s; with no landing time, the landing is assumed at T0 + 7.5 min and the mark says so.

These are the Launch Explorer's numbers (`EXPLORER` in `config.js`, `lib/arrivals.js`). A
station more than 600 km from the pad gets only T0 (`MARK_RANGE_KM`). Each mark carries a
short `label` (the legend) and `tip` lines (the hover box), written for students.

On the helicorder each mark is a symbol alone, with no stem: a pennant whose point is at T0,
a triangle pointing down (sound), a diamond (boom; hollow when the landing is assumed), and a
dot for each of the reader's marks. `markSymbol` in `lib/day-view.js` centers it on its own
line's trace and keeps it inside that line's band (0.7 of the line spacing, 6 to 12 px;
bigger when emphasized, never past the band), because a symbol that reaches the next line
reads as that line's. `marksAtPoint` finds the marks under the pointer from the same boxes,
on the pointer's own line only, so a click picks what is drawn there; the keyboard cursor
reads marks within 30 s of it on its line (`markHits`).

## The zoom panel

`ZoomView` draws the window's band-passed trace (min/max per pixel column) and a spectrogram
of the unfiltered record (`stft`, 75% overlap). `stftLength` picks the window: about 5 s
(1024 points at 150 samples/s or more, 512 at 75, 256 at 30, 128 below), or, for a band whose
lower edge is under 0.5 Hz (0.05–1 Hz), long enough for frequency steps of at most half that
edge (about 40 s), but no more than a quarter of the window shown. The band rule of Shake's
decision D44: the spectrogram is never dimmed or filtered; the trace's band is drawn as two
dashed lines, with the label "Trace above: 1–10 Hz · the spectrogram shows every frequency".
The axis is linear (0 Hz to Nyquist) or log (from 2 frequency steps or 0.05 Hz, whichever is
higher, but below the band's lower edge, so that edge is always drawn); `freqToFrac` and
`fracToFreq` map it (`tests/zoom-view.test.js`). A launch zooms from 2 min before T0 to 3 min
after its last mark; the Zoom length menu then shows that length.

## The reader's marks

`{id, timeMs, note}`, kept per station (all days) in localStorage under
`rocketrumble.dayViewer.marks.<NET.STA>`. Every change (add, delete, load a file) is applied
to the marks as stored at that moment (`changeMarks`), and a `storage` listener redraws them
when another tab changes them, so two tabs on the same station don't overwrite each other's
marks. A delete matches by time and note (ids differ between tabs). The stored text is the
same JSON as the file the reader saves:

```json
{ "format": "rocketrumble-day-marks", "version": 1, "station": "CI.LOC..HHZ",
  "marks": [ { "time": "2026-10-10T07:47:20Z", "note": "boom, second arrival?" } ] }
```

The CSV is `time_utc,time_local,station,note`. `parseMarksFile` reads either (a CSV of one's
own needs a `time_utc` or `time` column and a `note` column) and lists the rows it could not
read; ids in files are ignored; `mergeMarks` treats a mark with the same time and note as the
same mark. Notes are cut to 200 characters, control characters removed, and always escaped.

## Offline sample days

`tools/samples/make_day_sample.py` writes `docs/app/data/day-samples/`:

```
index.json            {"generated", "samples": [{slug, title, station, net, sta, loc, cha, date,
                       site, launch, blurb, sizeBytes, sampleRate, decimatedFrom}]}
<slug>/stations.json  one channel, the launch samples' schema (response, sensitivity, gapFraction)
<slug>/waveforms.mseed  the UTC day, counts, Steim2
<slug>/ABOUT.txt      the data center, request, network DOI and any decimation
```

Slugs match the launch samples (`?sample=sda-t1tl-a` opens that launch's sample day), which
also lets the site check open the viewer with the first launch sample's slug.

## Checks

`npm test` runs `day-view.test.js` (address round trips, station codes, pieces, gaps and their
labels, hourly noise on synthetic records, the CSV, marks files), `helicorder.test.js` (lines,
columns, pen, gap bridging, points and times across lines, the zoom window, the marks'
symbols at every line spacing and what is under the pointer), `day-flags.test.js`
(the marks of SDA T1TL-A at CI.LOC, assumed landings, droneships, a launch across midnight,
legend, uploads, addresses), `day-time.test.js` (UTC days, local times, the picker's groups),
`zoom-view.test.js` (the frequency axis, time ticks, the spectrogram's window) and
`day-samples.test.js` (the sample days against their index). Try the page with
`node tools/serve.mjs` and open `/app/day-viewer/?sample=sda-t1tl-a`. The smoke check
(`tools/smoke-check.mjs`, run in CI) opens that sample day at 07:39:44 UTC, checks the
helicorder, the zoom view and its keys, and reaches the viewer from the Explorer's station
table.
