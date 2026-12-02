# Architecture

The apps are **static web pages written as plain ES modules**. There is no build step for the
apps: what is in `docs/app/` is exactly what the browser runs, so students can read and change
the code. MkDocs builds the guides, copies `docs/app/` unchanged, and GitHub Actions publishes
both to GitHub Pages (`/` guides, `/app/` apps). Much of the shared code is copied from the
[Shake project](https://github.com/gus-p-williams/utahshake); each copied file and the Shake
commit it came from are listed in the repository's `planning/upstream.md`.

```
docs/app/
  index.html                 redirect stub: /app/ forwards to All apps (../apps/)
  launch-list/index.html     Launch List page
  launch-explorer/index.html Launch Explorer page
  day-viewer/index.html      Station Day Viewer page
  css/app.css                shared styles (light and dark, top bar, cards, tables)
  css/launch-list.css, css/launch-explorer.css, css/day-viewer.css   each app's layout
  js/
    config.js                stations per site (with location-code dates), bands, sound speeds,
                             boom lead, coupling pairs, networks with DOIs, credits
    lib/                     pure logic, no browser APIs; tested with node --test
      launch.js              the launch schema; LL2 records; uploads (3 formats); matching; export
      arrivals.js            distances, sound lines, boom markers, launch and boom windows, peaks
      coupling.js            air and ground at one site: ground peak within 5 s of the pressure
                             peak, noise before, ratio only above 3 x noise, correlation
      reading.js             "What you're seeing": bullets chosen for the launch shown, and the
                             record section's legend (only the marks drawn)
      fdsn.js                FDSN station text, dataselect requests, data-center routing (D2)
      units.js               counts -> Pa or m/s with the channel's sensitivity (one gain)
      response.js            instrument response from poles and zeros: is a sensor flat in the band?
      geo.js, signal.js, spectral.js, audify.js   from Shake
      day-view.js            Station Day Viewer: address, hourly pieces, gaps, scale, hourly
                             noise, the reader's marks (adapted from Shake)
      day-flags.js           each launch's marks at a station (T0, sound, boom), the legend
      day-time.js            UTC days, the sites' local time
      helicorder.js          a day in lines (from Shake)
    data/
      datasource.js          the DataSource interface; picks a source from the address
      fdsn-source.js         live source: SCEDC, NCEDC and EarthScope, one request per center
      sample-source.js       offline source: data/samples/<slug>/
      mseed.js               miniSEED -> traces (vendored seisplotjs)
    ui/
      page.js                page helpers: credits, source badge, esc, CSV and text downloads
      map-view.js            Leaflet map: pad, landing zones, stations by sensor type
    launch-list/app.js       the Launch List page controller
    launch-explorer/         the Launch Explorer: app.js (controller), process.js (gain and
                             band-pass), record-section-view.js, detail-view.js (spectrogram),
                             coupling-view.js, audio.js (listen; from Shake), draw.js
    day-viewer/              the Station Day Viewer: app.js (controller), helicorder-view.js,
                             noise-view.js, mark-tip.js (from Shake), zoom-view.js
  vendor/                    seisplotjs 3.3.0 and Leaflet 1.9.4 bundles, with their licenses
  data/launches/recent.json  recent launches, written when the site is built
  data/launches/template.csv the upload template
  data/samples/              the seven offline samples and index.json
  data/day-samples/          the Station Day Viewer's two sample days and index.json
tests/                       node --test: logic, the samples against ObsPy, links, the app list
tools/
  launches/fetch-recent.mjs  writes data/launches/recent.json from Launch Library 2
  samples/make_sample.py     builds the offline samples (Python, ObsPy)
  samples/make_day_sample.py builds the sample days
  stage0/                    the Stage 0 checks (inventory, launch history, proof of concept)
  site-check.mjs             every page of the built site in headless Chrome at two desktop widths
  smoke-check.mjs            the apps used as a reader would, and the equations drawn (CI runs it)
  check/                     puppeteer-core for both checks (npm install there)
  serve.mjs                  a small local server for docs/ (apps only)
```

## How the Launch Explorer works

1. **The launch.** `?sample=<slug>` reads the sample's `launch.json`; `?launch=<id>` finds the
   launch in `data/launches/recent.json` (or a sample's record); `#launch=<code>` decodes a
   launch from an uploaded list (`decodeLaunchHash` in `lib/launch.js`). The part after `#`
   never reaches a server, so uploaded rows stay in the browser (decision D8).
2. **The stations.** A sample lists its own channels. For live data, `stationsAt(site, t0)` in
   `config.js` gives the candidate channels of the site running at liftoff, with the location
   code of that date; `FdsnSource.getChannels` asks each data center for their metadata.
3. **The records.** Waveforms from 6 min before to 21 min (Vandenberg) or 26 min (Cape) after
   liftoff: the plots show −5 to +20 or +25 min, and the extra minute lets the filters settle.
   Live, only the ticked stations are fetched (plus the seismometer that pairs with a ticked
   pressure sensor, for the coupling panel).
4. **Units and band.** `process.js` divides by the channel's sensitivity (one gain: Pa or
   m/s), then, on each gap-free stretch, removes the mean and trend, tapers 30 s at each end
   and band-passes with a causal Butterworth filter with 4 corners (ObsPy's `corners=4`: 4 poles
   at each edge of the band).
5. **Times.** `lib/arrivals.js` gives each station's distance to the pad and the landing
   zones, the sound lines (d / v), the boom markers (landing − 40 s + d / 0.34 km/s; an
   unknown landing time is assumed at T0 + 7.5 min) and the launch and boom windows used for
   scaling and for the coupling table.
6. **Views.** The record section, the spectrogram and sound, and the coupling panel are
   canvases drawn from these numbers; colors come from CSS variables, so they follow light
   and dark.

## Running locally

```bash
mkdocs serve                  # full site with guides and All apps: http://127.0.0.1:8000/
node tools/serve.mjs          # apps only: http://127.0.0.1:8001/app/launch-explorer/?sample=sda-t1tl-a
npm test                      # unit, sample and link tests (Node 22+)
```

`tools/serve.mjs` serves the raw `docs/` folder without building the guides, so the top-bar
links to the guides give "not found" there.

## Checking the built site

```bash
mkdocs build --strict -d site
cd tools/check && npm install && cd ../..   # once: puppeteer-core (Google Chrome must be installed)
node tools/site-check.mjs site
node tools/smoke-check.mjs site             # add --only explorer,science to run some groups
```

The site check opens every page of the built site, and every app with the first offline
sample, at 1366 and 1093 px, and fails on errors, broken requests, missing images and pages
that scroll sideways. The apps are made for desktop and laptop browsers, not phones
(decision D14).

The smoke check goes deeper on a few pages, at the same two widths, and prints one line per
check:

- **Launch Explorer** with the SDA T1TL-A sample: the page reaches
  `body[data-app-state="ready"]` (set by `setAppState` in `ui/page.js`), the record sections
  are drawn, the arrow keys move the readout, and the spectrogram's color bar is labeled.
- **Station Day Viewer** with that sample's day: the helicorder is drawn, the zoom view is
  shown and answers the arrow keys, and the color bars are labeled.
- **The path** Launch List → Explorer → Day Viewer, by clicking the links, ending on the
  offline sample.
- **The keyboard**: the Launch List's skip link to the upload form.
- **The map without tiles** (OpenStreetMap blocked): the Explorer still works, with its
  markers.
- **Equations** on The Science's sound page: MathJax draws them with visible glyphs. An
  earlier MathJax setting left every equation blank while all layout checks passed.

Any script error, any failed request to the site, or any request to Launch Library 2 or the
FDSN data centers fails it: the samples must work offline. GitHub Actions runs it on every
pull request (after `npm test` and a strict build that uses the committed launch list, with
no request to Launch Library 2) and in the Pages build before it deploys. Exit code 1 means a
check failed; 2 means a setup problem (no built site, no Chrome, puppeteer-core missing). Set
`CHROME=` if Chrome is not in the default place.

## Vendored libraries

[seisplotjs](https://github.com/crotwell/seisplotjs) 3.3.0 (MIT) parses miniSEED and builds
the Butterworth filters; [Leaflet](https://leafletjs.com) 1.9.4 (BSD-2-Clause) draws the map.
Both are single ES module bundles in `docs/app/vendor/`, copied from Shake (which rebuilds
them with esbuild). The seisplotjs bundle also contains luxon 3.7.2 (MIT), OregonDSP 1.3.1
(GNU LGPL v3), which designs the filters, and the Kotlin/JS standard library 1.7.20 (Apache
2.0) that OregonDSP is compiled with. `THIRD_PARTY_LICENSES.txt` in that folder has each
one's copyright, where to get OregonDSP's source at that version, how to rebuild the bundle
with a changed OregonDSP, and the full LGPL, GPL and Apache texts; the
[Stations and data](../stations/index.md#software) page links it. Keep that file in step
when a bundle changes. The seisplotjs bundle
registers a web component when it loads, so code that imports it in Node must first define
`globalThis.HTMLElement` and `globalThis.customElements` (see `tests/support/samples.js`).

## Design choices worth knowing

- **One gain, checked.** Counts become Pa or m/s with the sensor's overall sensitivity. For
  every sample channel, `tests/response-check.test.js` compares the result with ObsPy's full
  response removal at 0.5–10 and 1–10 Hz: RMS within 12% (most within 5%). The 2 Hz
  geophones of the 2019 pad stations are the weak spot below 2 Hz: the station table says
  so when the band reaches below their flat range (`bandResponse` in `lib/response.js`, from
  the poles and zeros stored with each sample).
- **Causal filter.** The band-pass runs forward in time only, so it never smears energy to
  before an arrival.
- **Nothing missing silently.** A station with no data, gaps, odd units or a suspiciously
  quiet pressure record is named in the station table with the reason.
- **No per-visitor calls to Launch Library 2.** Its free tier allows about 15 requests an
  hour, so the build fetches the list once (decision D8).

The reasons behind these choices are in the decision log,
[planning/decisions.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/decisions.md)
(on GitHub; the planning files are not part of this site).
