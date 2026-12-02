# App fixes notes (D7-app-fixes)

Notes for M1 on the app fixes (branch `appfix`, D16): what was changed for the reviews R3 and
R4, the decisions taken here (for M1 and Gus to confirm), what is left, and the sources
checked. The guides in `docs/apps/` describe the new interface; the developer pages in
`docs/developers/` the smoke check, the launch-list summary and the licenses.

## What was fixed

| Finding | Fix | Commit |
| --- | --- | --- |
| R3 A-01 | Launch List: a visible "Add your own list" link, 4th Tab stop, moves focus into the upload card | 4cf71f1 |
| R3 A-02 | Launch List filters in the address; Back/Forward restore them | 4cf71f1 |
| R3 A-03 | The Launch List table fits its box at 1093 and 1366 px (no hidden column) | 4cf71f1 |
| R3 A-04 | Explorer: a hidden station's map marker (click, Enter, Space) shows and loads it and opens its detail plot | b5f9346 |
| R3 A-05 | Explorer record section by keyboard: time cursor, trace up/down, Enter selects; readout announced | b5f9346 |
| R3 A-06 | Explorer band, scale, detailed sensor and shown stations in the address | b5f9346 |
| R3 A-07 | Day Viewer zoom by keyboard: time and frequency cursors, Enter marks; readout announced | d7a00a0 |
| R3 A-08, R4 P-01 | Day links from the List and the Explorer open the bundled day sample when station and date match; the Day Viewer offers the offline copy at once for a matching live address | 4cf71f1, b5f9346, d7a00a0 |
| R4 P-01 (map) | The tile server is named under the map; a warning when tiles fail; markers keep working | b5f9346 |
| R4 P-02 | Keyboard paths above, checked by the smoke check | all |
| R4 P-03 | "approx." beside units for live data, geophone-corner notes, calibration columns in the CSV exports | 95cb953, b5f9346, d7a00a0 |
| R4 P-04, roadmap | A color bar in dB on both spectrograms, a caption saying how the colors are scaled, and "Same color scale all day" in the Day Viewer | 95cb953, b5f9346, d7a00a0 |
| R4 P-11 | A warning box on the Launch List when the built list is stale or partial; a summary line, job summary and warnings in the Actions log (no extra LL2 request) | 4cf71f1, 9a9f93a |
| R4 P-12 | CSV: `t0_note` and `credit` columns (GCAT named, with "given to the minute"); JSON: `credits` with GCAT's citation, release, license, precision and our changes | 95cb953, 4cf71f1 |
| R4 P-13 | oregondsp's LGPL notice and source, the Kotlin/JS standard library inside it (Apache-2.0), full LGPL/GPL/Apache texts; PG cited by its registry entry and NCEDC's DOI | accb71d, 95cb953 |
| R4 P-16 | `tools/smoke-check.mjs` (51 checks at 1366 and 1093 px) in `check.yml` (pull requests) and in `pages.yml` before deploy | 9a9f93a |
| R4 P-21 | The Cape day sample's caption, its guide row and the Explorer's in-page note name both paths and say timing alone cannot tell them apart | e7553af, d7a00a0, 956b818 |

Tests: `npm test` 316 (250 before). `mkdocs build --strict`, the site check (23 pages at
1366 and 1093 px) and the smoke check (51 of 51) pass locally.

## Independent review (before reporting)

A read-only review subagent used the built site in headless Chrome at 1366 and 1093 px,
light and dark, by keyboard and mouse, with the offline samples plus one live Explorer
launch and one live day (no LL2 request). It found every R3 and R4 item above fixed, except
P-21 in one place, and five new things; it also showed the smoke check fails when the old
MathJax setting is put back and when `zoom-view.js` has a syntax error. Fixed in 956b818:

1. P-21: the Explorer's in-page "Things to know" still said far stations' late sound was
   "bent back to the ground by the atmosphere"; it now names both paths.
2. A Day Viewer zoom made with Zoom in (e.g. 12 min) reopened from its address as 10 min.
3. A raw backspace character in a regex made missing stations read "no data: no data".
4. After Enter on a map marker, focus fell to `<body>`; it now moves to the detail heading.
5. The CSV's credit cell now names GCAT's release (1.8.9).

Not fixed (older than this branch, for M1): on a live day, a blank stripe about 10 s wide
in the zoom spectrogram at an hour seam (16:00 UTC on IU.DWPF.32.BDF, 2026-11-29), where the
trace shows no gap. Likely one missing sample where two hourly pieces meet
(`assemblePieces` in `lib/day-view.js`, from Stage 2); `stft` blanks every window that holds
it. Needs the live data to confirm before a fix. The reviewer could not see a live geophone
note (NC.PBIB returned no data), the Actions job summary (it would call LL2), the Listen
audio, or a real screen reader.

## Decisions taken here (for M1 and Gus to confirm)

1. **A list is stale after 3 days** (`STALE_AFTER_DAYS`, `lib/launch.js`): the build runs
   daily, so three missed builds. A list from the LL2 development server also counts as a
   coverage problem, so the committed snapshot (made from `lldev`) shows a warning locally
   and on any build that falls back to it; a normal production build shows none.
2. **The whole-day color scale** (`dayDbRange`, `lib/spectral.js`): bottom at the day's
   20th percentile; top at the loudest level reached in at least 3 windows, so one spike or
   glitch cannot set the scale for the day while a launch or an earthquake does; at most
   60 dB deep, as the per-view scale. Cached per day and window length. About 0.15 to 0.25 s
   for the sample days, 0.8 s for a live day at 100 samples/s and 1.6 s at 200.
3. **When amplitudes count as approximate** (`amplitudeTrust`, `lib/units.js`): a sample
   channel (full response bundled) is checked at the band's edges and gets no tag when its
   response is within 0.7 to 1.4 of the stated sensitivity; every live channel gets
   "approx." (no poles and zeros are fetched); a geophone (from the metadata's sensor text or
   `config.js`'s note) gets a note when the band reaches below its corner, with its
   second-order response at the band's lower edge. The 1R pad stations now carry "2 Hz
   geophone" in `config.js`.
4. **Networks without a DOI** are cited by name, their FDSN registry entry and the DOI of
   the data center that serves them (`CENTER_DOIS`, `config.js`). Only PG needs it now.
5. **CSV exports gain two columns** (`t0_note`, `credit`); old CSVs still read, and
   `t0_note` is read back.
6. **The smoke check needs cdn.jsdelivr.net** (MathJax). If the CDN is down, the Pages
   deploy stops at the science check. Keep (blank equations are worth stopping for) or make
   that check non-blocking in `pages.yml`: for M1.
7. **The pull-request workflow rarely runs**: sessions merge locally and M1 pushes `main`,
   so the real gate is the smoke check in `pages.yml`, which blocks the deploy (not the
   push). Run `npm run smoke` (after `mkdocs build`) before pushing.
8. **The Day Viewer keeps loading live** when a live address matches a sample day; it only
   offers the offline copy at once (the reader asked for live data).
9. **History:** one Back/Forward entry per deliberate change in all three apps (menus,
   checkboxes, keys that change the view); a date box adds one entry for an edit, not one
   per digit.

## For Gus

- **LGPL compliance is unverified.** The notice points to oregondsp's source (GitHub tag
  v1.3.1, the commit, the npm tarball with its checksum). Whether a pointer meets LGPL
  section 4(d) / GPL section 6, or the source tarball should be kept beside the bundle, is
  for a person to decide.
- Not checked in GitHub Actions yet: the smoke check runs on Linux with
  `/usr/bin/google-chrome` there (and `--no-sandbox` when `CI` is set). The first run of
  `check.yml` or `pages.yml` will tell.

## Left for later (not in scope)

- Screenshots in the guides (after D6).
- Full response removal in the browser; live amplitudes stay approximate.
- PSD percentiles (dropped, D16).

## Sources (accessed 2026-12-02)

- PG (Central Coast Seismic Network, PG&E): "No DOI is registered for this network."
  FDSN network registry, https://www.fdsn.org/networks/detail/PG/.
- NCEDC's DOI 10.7932/NCEDC resolves to https://ncedc.org/ncedc_doi_metadata.html;
  SCEDC's DOI 10.7909/C3WD3xH1 resolves to http://scedc.caltech.edu/.
- GCAT citation, release 1.8.9 and CC BY 4.0: `planning/launch-sources.md` (accessed
  2026-11-30), used for the export credits.
- Short-period sensor corners in `docs/app/js/lib/units.js` (L-4C 1 Hz, L-22D 2 Hz, L-28
  4.5 Hz, S-13 1 Hz, GS-11D 4.5 Hz): makers' nominal natural frequencies. The 1R pad
  stations' 2 Hz comes from their poles and zeros (`tests/response-check.test.js`).
- oregondsp 1.3.1: npm registry metadata and its source repository (copyright Deschutes
  Signal Processing LLC, LGPL v3 or later); license texts from gnu.org and apache.org
  (details in `docs/app/vendor/THIRD_PARTY_LICENSES.txt`).
