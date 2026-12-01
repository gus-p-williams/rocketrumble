# Code copied from the Shake project

Files copied from the Shake project (`G:\GIT_Repo\2026_11_Shake`,
github.com/gus-p-williams/utahshake) under decision D7. Each row records the Shake commit it
came from, so a later fix there can be compared and brought across by hand.

| File here | From Shake | Shake commit | Date | Changes here |
| --- | --- | --- | --- | --- |
| `tools/serve.mjs` | `tools/serve.mjs` | 2d92d87 | 2026-11-30 | Header comment and start-up message only |
| `docs/app/vendor/**` | `docs/app/vendor/**` | 2d92d87 | 2026-11-30 | None (byte-identical: seisplotjs 3.3.0, Leaflet 1.9.4, licenses, VERSIONS.json) |
| `docs/app/css/app.css` | same | 2d92d87 | 2026-11-30 | Orange accent; pressure and seismic tokens; generic tables; map symbols; quake-app styles dropped |
| `docs/app/js/ui/page.js` | same | 2d92d87 | 2026-11-30 | No config import; `showCredits(el, items)` with DOIs; `downloadText` |
| `docs/app/js/ui/map-view.js` | same | 2d92d87 | 2026-11-30 | Rewritten: pad, landing zones, station kinds and states |
| `docs/app/js/lib/fdsn.js` | same | 2d92d87 | 2026-11-30 | Data-center routing (D2), network AM refused (D5), `depthM`, request matching; USGS, QuakeML and pick code dropped |
| `docs/app/js/lib/units.js` | same | 2d92d87 | 2026-11-30 | Pressure units (Pa, hPa) and formatting |
| `docs/app/js/lib/{signal,spectral,response,geo,audify}.js` | same | 2d92d87 | 2026-11-30 | Comments for launches; `gapFraction`; spectrogram presets `short` and `long`; response: `bandResponse` |
| `docs/app/js/data/mseed.js` | same | 2d92d87 | 2026-11-30 | None of substance |
| `docs/app/js/data/datasource.js`, `sample-source.js` | same | 2d92d87 | 2026-11-30 | New interface (`getChannels`, `getWaveforms` with `missing`); one launch per sample |
| `docs/app/js/data/fdsn-source.js` | `docs/app/js/data/earthscope-usgs.js` | 2d92d87 | 2026-11-30 | Rewritten: three data centers, one request per center, missing reasons |
| `docs/app/js/launch-explorer/audio.js` | `docs/app/js/quake-explorer/audio.js` | 2d92d87 | 2026-11-30 | Class renamed `TraceAudio`; header comment |
| `tools/site-check.mjs` | same | 2d92d87 | 2026-11-30 | puppeteer-core from `tools/check/`; apps opened with `?sample=`; desktop widths only (D14) |
| `tests/doc-links.test.js`, `tests/app-list.test.js`, `tests/helpers/markdown.js` | same, and `tests/helpers/prototypes.js` | 2d92d87 | 2026-11-30 | Prototype and teacher-card logic dropped |
| `tests/{geo,signal,spectral,audify,fdsn,units}.test.js` | same (signal from `stations-signal` and `signal-extra`) | 2d92d87 | 2026-11-30 | Quake parts dropped; routing and pressure cases added |
| `docs/app/js/lib/helicorder.js` | same | 2d92d87 | 2026-12-01 | Header comment only (Stage 2) |
| `docs/app/js/lib/day-view.js` | `lib/day-view.js`, plus `stepLevels` and `medianOf` from `lib/carpet.js` | 2d92d87 | 2026-12-01 | Kept: `timeAtPoint`, `pointAtTime`, `spanSegments`, `zoomWindow`, `backgroundLevel`, `countsPerLine`, `noDataSpans` (1 min minimum, no `untilMs`), CSV quoting, the clock-change handling. Dropped: Mountain time, notes and their kinds, quakes, the window CSV. New: the address, station codes, hourly pieces, `hourlyNoise`, the reader's marks, layout helpers for the views |
| `docs/app/js/day-viewer/helicorder-view.js` | `shake-viewer/helicorder-view.js` | 2d92d87 | 2026-12-01 | Launch marks and the reader's marks instead of notes; UTC and local labels; gaps blanked and labeled; no hint pill or add-note mode. Kept: pixel columns, off-screen cache, pen clipping, zoom box, hover line, keyboard |
| `docs/app/js/day-viewer/noise-view.js` | `shake-viewer/noise-view.js` | 2d92d87 | 2026-12-01 | Rewritten: per hour a bar (median 1-min RMS), 10th–90th percentile whisker and RMS dot; log axis; local night shaded; UTC and local hours |
| `docs/app/js/day-viewer/mark-tip.js` | `shake-viewer/mark-tip.js` | 2d92d87 | 2026-12-01 | Lists each mark's tip lines (`tipBlocks`); placement unchanged |
| `tests/helicorder.test.js`, `tests/day-view.test.js` | parts of `tests/day-view.test.js`, `tests/shake-viewer-marks.test.js` | 2d92d87 | 2026-12-01 | Geometry cases kept; notes and quakes replaced by the address, pieces, hourly noise and marks |

Not copied (Stage 2 wrote its own): Shake's `quake-explorer/spectrogram-view.js` and
`ui/trace-view.js`. The zoom panel (`day-viewer/zoom-view.js`) is built on the Launch
Explorer's `detail-view.js` and follows Shake's D44 rule (every frequency shown, the band as
dashed edges, a linear or log axis) with less code.

Copied, then removed as unused before the merge: `lib/record-section.js` and
`data/filters.js` (the Explorer draws its own record section and band-passes in
`launch-explorer/process.js`).

Not copied (available if a later stage needs them): `lib/psd.js` (Stage 2's hourly noise is
RMS per hour, not a power spectral density), `lib/noise-models.js`, and Shake's
`tools/vendor/` bundling scripts (the bundles are rebuilt in Shake and copied).
