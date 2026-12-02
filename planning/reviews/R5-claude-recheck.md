# R5-claude-recheck

**Date:** 2026-12-02. **Commit:** `main` at `3ecb8a0`, as deployed (Pages run 46932150899, smoke
check 51 of 51).

**Run:** the live site in headless Chrome (puppeteer-core from `tools/check/`) at 1366×800 and
1093×614; scripts and screenshots in `%TEMP%\r5\`. Every request was logged; none went to Launch
Library 2. Live data: NROL-136 (2026-11-22, LZ-4) from the Launch List into the Explorer, and three
live station days (CI.LOC and SB.CPSLO.00.HDF on 2026-11-22, IU.DWPF.32.BDF on 2026-11-29), about
200 data-center requests in all. Simulated in the browser: blocked data centers, a day where every
waveform answers 204, a stale and a partial launch list. The notebook ran twice with
`check_notebook.py --require-network`. Two helper sessions: one followed the Start here path with
only the site; one checked consistency across pages, apps and code. I re-checked their findings
in the files or the apps before using them.

## Summary

Every R3 item and every R4 item in scope is fixed on the live site; P-04 and P-21 each leave one
stale sentence in the docs. Live data work: NROL-136 loaded in 3 s (6 of 8 records; SB.CPSLO is
correctly reported missing, EarthScope answers 204), a live day in 5 s. "approx." appears wherever
a live amplitude does, both spectrograms have dB color bars, "Same color scale all day" works, and
reload, Back and Forward restore the view in all three apps and across the links between them.
Every control is reachable by keyboard with a visible focus ring, and the new plots, readouts and
markers are labeled. A student can finish the path: every answer key agrees with the apps, and the
notebook reproduces every number in its key, part B included.

One must-fix, in text: the Day Viewer calls the boom marker "the earliest the boom can arrive",
which the samples contradict. Six should-fix: captions that claim more than the samples' own
panels show, a misleading message when a data center answers with an error, an outdated science
paragraph, the app gaps the path still works around (no UTC in the Explorer's readout, the zoom
panel and its readout below the fold, marks not in the pick format), the hour-seam stripe
(confirmed live), and undefined launch and boom windows. Two minor groups.

## R3 and R4 items

| Item | Status | Evidence (live site) |
| --- | --- | --- |
| A-01 upload by keyboard | Fixed | "Add your own list ↓" is the 4th Tab stop at both widths; Enter moves focus to the upload card. |
| A-02 filters in the URL | Fixed | Site + land filter → `?site=vandenberg&land=1` (8 rows); reload keeps it; Back → `?site=vandenberg` (82 rows), Forward restores; a typed date adds one history entry. |
| A-03 table width | Fixed | Table = its box (1029 px at 1093, 1302 at 1366); "Station day" fully visible. |
| A-04 hidden markers | Fixed | NROL-136: 13 markers "(hidden: click to show it)". Enter on SB.VAFB1 loaded it, opened it in the detail plot, added `detail=`/`show=`, moved focus to the detail heading. |
| A-05 record section by keyboard | Fixed | Canvases focusable, described by `#rs-keys`; arrows give "+0.17 min (+10 s) after liftoff · CI.LOC HHZ, 16.4 km…" in an `aria-live` readout; Enter chooses. No UTC (R5-05). |
| A-06 Explorer view in the URL | Fixed | Band, scale, detail, shown stations; reload restores all four (live and sample); Back/Forward restore without new requests. |
| A-07 Day Viewer zoom by keyboard | Fixed | Both canvases focusable, labeled, described by the `aria-live` readout ("12:28:30 UTC … trace 1.99 µm/s, approx. · at 4.41 Hz: −132 dB…"); Enter fills "Your marks". |
| A-08 sample days first | Fixed | SDA sample: CI.LOC's link reads "this station's day (offline sample)" → `?sample=sda-t1tl-a`; same from the List. A live address for that day offers the offline copy at once. |
| P-01 sample path, tiles | Fixed | As A-08; tile source named under the map; deploy log: "no tiles: 9 markers; #map-tiles-note shown". |
| P-02 keyboard | Fixed | Tab walk of all three apps, both widths: every control reached, focus visible. Explorer detail and coupling canvases are not focusable but have no pointer readout either. |
| P-03 approximate units | Fixed | Live: "units approx." per station, a note under the table, "±200 µm/s approx." on axes, "approx." on color bars, helicorder "Line spacing: 7.4 µm/s, approx."; samples: "Amplitudes checked…". NC.PBIB shows "1 Hz geophone (L-4C): weak below 1 Hz". Explorer CSV has `calibration`. |
| P-04 color scale | Fixed; text remains | dB color bars and captions in both apps; "Same color scale all day" → `scale=day`, kept on reload, range −139…−79 (view) → −154…−94 (day). Stale paragraph: R5-04. |
| P-11 stale list | Fixed | Fresh list: no warning. Simulated 7-day-old list: "The launch list is 7 days old…"; partial: "Launch Library 2 did not answer in full…". |
| P-12 export credits | Fixed | CSV `t0_note`, `credit`; the FH STP-2 row credits "GCAT release 1.8.9 …, CC BY 4.0, given to the minute"; JSON `credits` with citation, license, changes. |
| P-13 licenses, DOIs | Fixed; compliance for Gus | `app/vendor/THIRD_PARTY_LICENSES.txt` served: oregondsp LGPL-3.0, Kotlin stdlib Apache-2.0, full texts. PG cited by name and NCEDC's DOI (`config.js:16,65`). |
| P-16 browser check in CI | Fixed | `pages.yml:41-42` before deploy, `check.yml:35-36` on PRs; last deploy "51 checks: 51 passed". |
| P-21 Cape paths | Fixed; one line remains | FH Roman's Explorer note and day caption name both paths ("the arrival time alone cannot tell which"). `docs/apps/index.md:53`: R5-02. |

## New findings

### Must-fix

**R5-01. The boom marker is called "the earliest the boom can arrive".** Where:
`docs/app/js/lib/day-flags.js:186` (legend), `docs/app/day-viewer/index.html:170-171` ("the
loudest part usually comes 10 to 30 s later"), `docs/apps/station-day-viewer.md:69-70`. What
happens: at the NROL-179 sample the boom peaks come before the marker at every station within
75 km (CI.GATR −21 s, CI.LOC −10 s, SB.CPSLO HDF −2 s, by the app's processing), so the onsets
come earlier still. Even at SDA T1TL-A, week 2's key puts CI.LOC's boom onset at T0 + 440.8 to
447.5 s, before its marker at T0 + 448 s. `first-launch.md:146-147` and `how-we-work.md:44-46`
rightly say "before or after"; a student who trusts the legend would reject a real boom. Fix: "the
boom usually comes within about 30 s of the marker, before or after it"; qualify
`docs/science/sonic-booms.md:147` too.

### Should-fix

**R5-02. Captions claim more than the samples' own panels show.** (a) NROL-179's blurb
(`docs/app/data/samples/index.json:19`) and `docs/apps/index.md:49`: launch and boom on the
seismometer "at the same moments"; the air-and-ground panel rates the launch window below the
seismic noise (2.1 ×) and passes only the boom (7.3 ×). (b) `docs/start/compare.md:93,169`
(Starlink 17-45, including the example interpretation): the rumble is "on every seismometer",
"all six"; B3 on the same page says SB.CPSLO HHZ is below the noise (0.6 ×). (c)
`docs/science/air-to-ground.md:115-116`: at SDA T1TL-A the boom "barely rose above the seismic
noise"; the panel, `first-launch.md` and `week-2.md` say below it (0.4 ×). (d)
`docs/apps/index.md:53-54` states one path for FH Roman ("bent back down by the atmosphere") and a
cause for Artemis II ("the atmosphere decides"); the other pages hedge both. Fix: "the boom" in
(a); "the five seismometers 13 to 59 km away" in (b); "stayed below the noise" in (c); hedge (d).

**R5-03. An HTTP error from a data center reads as a network problem.** Where:
`docs/app/js/data/fdsn-source.js:49,114`, `docs/app/js/launch-explorer/app.js:378,388`. SCEDC
answered 500 once during this review: the station table said "SCEDC could not be reached (it
answered 500 500)" and the page "No records could be loaded: a data center could not be reached
(network blocked or offline?)". The center was reachable and the network fine; there is no retry.
With the centers blocked, the Day Viewer says "Check the code and the day", which were right. Fix:
"SCEDC answered with an error (HTTP 500)"; keep "network blocked or offline?" for fetch failures;
retry a 5xx once; drop "Check the code and the day" when no center was reached.

**R5-04. `docs/science/sensors.md:148-151` describes the spectrograms before the fixes:** "brightness
cannot be compared between windows… A color bar and a fixed scale are planned". Both exist. Fix:
describe them, as the app guides do.

**R5-05. The path still works around app gaps** (in `planning/start-notes.md`; confirmed here). (a)
The Explorer's readout gives time after liftoff only, no UTC, and adds "from the pad at T0 that is
2.66 km/s" even at T0 + 5 s and on the boom. (b) The zoom panel opens below the fold: after "Zoom
in" its top is at 1608 px in an 800 px window (1239 in 614 at 1093), and the page does not scroll;
after Enter on the helicorder, 665 px in 614. At 1093×614, with the zoom heading at the top of the
window, the readout under the spectrogram starts at 604 px, so a student pointing at the trace
cannot see it. (c) A click in the zoom jumps the page about 1000 px to "Your marks". (d) Marks keep
whole seconds (truncated) and save only `time_utc,time_local,station,note`: no uncertainty, unit or
band, yet the marks file is part of step 2's hand-in. Fix: UTC in the readout, no speed on the
boom; scroll the zoom into view and put its readout under the trace; fill the mark's time without
scrolling; tenths of a second and the missing columns (meanwhile, have `compare.md` tell students to
type "± 1 s, m/s, 1–10 Hz" into the note).

**R5-06. Blank stripe at an hour seam, confirmed live.** IU.DWPF.32.BDF, 2026-11-29, zoom
15:57:30–16:02:30 UTC: a white band about 8 s wide at 16:00:00 in the spectrogram; the trace is
continuous and the gap note empty (`%TEMP%\r5\out\seam-1600.png`). The open item in
`planning/appfix-notes.md`; a student will read it as a gap or an event. Fix as planned
(`assemblePieces`, `lib/day-view.js`).

**R5-07. The launch and boom windows are used but never defined for students.** Code
(`docs/app/js/lib/arrivals.js:13-16`): launch window d/0.35 − 10 s to d/0.18 + 60 s, cut where a
boom window starts; boom window landing + d/0.35 − 45 s to landing + d/0.28 + 30 s.
`first-launch.md:42-43` asks for "the largest swing in the launch window", and the panel prints the
ranges. At SB.CPSLO the launch window ends at 7.9 min, before the launch's loudest pressure
(T0 + 491 s), which `first-launch.md:93-94` rightly calls the launch. Fix: give both windows in the
Explorer guide and link them from step 1.

### Minor

**R5-08. Pages against apps.**
- Loudest "95 to 110 s after liftoff" (`reading.js:35`, `science/index.md:52`, `rocket-source.md`)
  vs "1.5 to 2 min" (`launch-explorer.md:98`); the app peaks at CI.GATR at 114–115 s.
- Guide heading "Air and ground at one site" (`launch-explorer.md:154`, linked from
  `air-to-ground.md:166`) vs the panel's "Air and ground at the same site".
- SB.CPSLO at 74.7 km: "75" in the apps and Start pages, "74" in two sample captions and six science
  lines; BK.PABC "58" (SDA caption) vs 59 in the app.
- `first-launch.md:130`: boom "0.9 Pa… the panel gives the same"; the record section says "max 840
  mPa" (the panel's 900 mPa is zero-phase).
- The noise measure behind "3 times the noise" is unnamed in `launch-explorer.md:161-164` and
  `how-we-work.md:100`, against the glossary's rule (`how-we-work.md:131`).
- `how-we-work.md:69-75` ("within 12 %") omits the exception the Explorer flags: FH STP-2's 1R
  geophones, 24 % at 1 Hz (`sensors.md:102-105` explains it). Glossary (`:133`): the third letter
  is F (infrasound) in HDF/BDF, not a direction.
- Small numbers: liftoff 12:39 AM (`first-launch.md:9`) vs 12:40 AM (`compare.md:58`); "38 to 2500 ×"
  (`compare.md:91`) vs 37 (`week-2.md:82`); NROL-179 coupling 0.85 (notebook) vs 0.86 (app).
- FH Roman sample day: "98 km from SLC-40" (`day-viewer/app.js:693-694`, the site's main pad); the
  launch flew from LC-39A (same distance to 1 km).
- Day Viewer footer: "see ABOUT.txt in data/day-samples/sda-t1tl-a/", no link. A 12 min 28 s zoom
  is saved as `len=12`, so a reload shows a window 14 s off.

**R5-09. Start here pages.**
- `compare.md:15-17` says the Explorer's "this station's day" asks for the live day; since A-08 it
  opens the sample.
- `first-launch.md:106-107`: "one pixel is about 2.5 s" holds at 1366 px; at 1093 it is 3.3 s, and
  an onset read one pixel late (+58 s) falls outside the key's 44–56 s.
- A2 key (`compare.md:55-57`): the morning is "about twice the day's usual level"; by the hourly
  medians it is about 1.4 ×; only the hourly RMS dots reach 2 ×.
- B4 key (`compare.md:110`): "the stations on either side show nothing then", but SB.CPSLO HHZ has
  a clipped spike at T0 + 14.1 min (local too). C2 key: the 14.4 min spike's 0.24 km/s fits the
  page's 0.16–0.29 km/s; say the pressure sensor, not the timing, rules it out.
- Artemis II's summary and "What you're seeing" give part C's answers before C1 and C3 are tried.
- `week-2.md:32`: the ZIP is "about 20 MB"; GitHub's archive is about 33 MB. The notebook says
  "Anaconda Prompt", the page "Miniforge Prompt"; the notebook's "Launch Explorer" link goes to the
  guide. `environment.yml` adds geopandas, cartopy and extract-msg, which the notebook does not use;
  a lighter student environment would shorten setup.

## The student path

A helper with only the live site followed the five pages in order at 1366×800, then repeated step 1
and step 2 part A at 1093×614, doing each exercise before opening its answer (26 min of its own time,
no live data). It finished every step. Times are its estimates for a real student.

| Step | Page says | Estimate | Where stuck |
| --- | --- | --- | --- |
| Overview, How the group works | 20 min | 25–30 min | none; dense but clear |
| 1. Your first launch | 30–60 min + 1 h reading | 45–75 min + reading | At the boom, pointing at CI.LOC's row reads CI.GATR's spike (+455 s, not +475 s); the page warns. Coarser pixels at 1093 (R5-09). |
| 2. Compare launches | 1–2 h + 1 h reading | 2–2.5 h + reading | Zoom readout below the fold at 1093 (R5-05); part C answered by the app (R5-09); example interpretation vs B3 (R5-02). |
| 3. The data in Python | 2–4 h + about 1 h setup | setup 1–2 h for a first conda user on Windows; notebook 2–3 h | not run by the helper (run here) |

Its readings matched every key: onset +51–53 s (key 44–56), peak +97 s (key 96), booms at 475, 605
and 651 s, 64 and 380 µm/s against about 0.3 µm/s, the 16:22 burst. Every app text the pages quote
matched, and all 19 anchors the path links to exist.

**Notebook:** exit 0 in 18–20 s (part A 5–7 s, part B 8 s). Every value in `week-2.md`'s key matched
the executed notebook: noise 0.15 µm/s, 0.11 µm/s, 0.023 Pa; 10.7 ×; SNR 429/2536 and 8.4/37; 4.2 ×
and at most 0.55 µm/s per Pa; the pick `2026-10-10T07:47:08.8Z ± 3.4 s`; onsets T0 + 440.8, 444.8,
447.5 s; the peak 28.4 s later; part B's counts identical to the sample's, full/one-number ratios
0.958–1.014.

## What I could not check

- A real screen reader (names, roles and live regions checked in the DOM only); Listen audio.
- A band-dependent geophone note on live data (NC.PBIB had no data at NROL-136).
- The Actions job summary for a stale list (it needs an LL2 call).
- Whether SCEDC's intermittent 204s show up as false gaps: every SCEDC waveform request here
  answered 200, once 500.
- A real student's times; browsers other than Chrome; a conda setup from scratch.
- LGPL compliance (P-13), a decision for a person.
