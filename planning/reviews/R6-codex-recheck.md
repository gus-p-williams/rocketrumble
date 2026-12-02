# R6-codex-recheck

**Date** 2026-12-02 (America/Denver)  
**Reviewed** `main` at `3ecb8a0eb211a2e53aa9bf0821a2523e5ec89d31` and [published RocketRumble](https://gus-p-williams.github.io/rocketrumble/). Read the decision log, handoff notes and R3/R4 before testing. Chrome checks used 1366 and 1093 px. Scripts, downloads, logs and screenshots are in `%TEMP%\r5`.

## Summary

Of 17 prior items, 13 are fixed and 4 partly fixed. The published NROL-136 launch showed six of eight default records. Its CI.LOC station day showed 100% coverage. Both notebook parts passed with live data. Local checks passed 316 unit tests, a strict MkDocs build, and all 51 browser smoke checks.

The onboarding path works with the bundled samples at both widths. Both timing picks were within the answer-key windows. The main remaining problems are loss of keyboard focus after toggling a station, a Day Viewer history comparison that omits the channel's location code, and Cape summaries that still imply a single propagation path. The comparison answer key also assigns a local cause to some isolated arrivals with more certainty than the plots support.

## Prior findings

“Fixed” refers to the reported scope. Browser evidence below is from Pages unless marked as local or injected. Code paths beginning with `js/` are under `docs/app/`.

| ID | Status | Evidence |
|---|---|---|
| A-01 | Fixed | Tab 4 reached “Add your own list” with a visible focus ring at both widths. Enter moved focus into the upload section. `docs/app/launch-list/index.html:30–35,99–111`. |
| A-02 | Fixed | Vandenberg and land-landing filters wrote `?site=vandenberg&land=1`. Reload kept both. Back cleared land landing and Forward restored it at both widths. `js/launch-list/app.js:387–412`. |
| A-03 | Fixed | Table and wrapper were both 1,029 px at 1093 and 1,302 px at 1366. The station-day column fit. `docs/app/css/launch-list.css:25–39`. |
| A-04 | Fixed | Unchecked CI.LOC and pressed Enter on its hidden map marker. Its trace returned, CI.LOC became the detail sensor, and focus moved to the detail heading at both widths. `js/ui/map-view.js:104–129`, `js/launch-explorer/app.js:618–655`. |
| A-05 | Fixed | ArrowRight advanced time by 5 s, ArrowDown selected CI.LOC, and Enter selected its detail. The canvas had a visible focus ring and an accessible name, and the readout has a polite live region. `docs/app/launch-explorer/index.html:90–102`, `js/launch-explorer/record-section-view.js:33–92`. |
| A-06 | Fixed | Band, scale, selected stations and detail sensor are address fields. On the published sample, band/scale/detail survived reload. On live NROL-136, Back/Forward restored the previous/next scale. `js/launch-explorer/view-state.js:26–64`, `js/launch-explorer/app.js:969–1004`. |
| A-07 | Fixed | ArrowRight changed the waveform UTC readout. Right/Up on the spectrogram reported 07:44:10 UTC and 3.47 Hz. Enter filled `07:44:10` in the marks form and focused the note at both widths. `js/day-viewer/zoom-view.js:230–249,352–382`. |
| A-08 | Fixed | The SDA T1TL-A List row and Explorer CI.LOC link both targeted `sample=sda-t1tl-a&t=07:39:44`. Explorer's link opened the bundled day with no FDSN call. `js/launch-list/list-state.js:67–79`, `js/launch-explorer/view-state.js:94–102`. |
| P-01 | Fixed | Same bundled links as A-08. With tiles blocked, the explanatory note named OpenStreetMap and nine markers remained. A hidden station could still be selected. `docs/app/launch-explorer/index.html:55–60`, `js/ui/map-view.js:104–129`. |
| P-02 | Partly fixed | Upload and canvas paths passed. Explorer and Day Viewer Tab sweeps reached their controls with visible outlines. Space on a station checkbox sent focus to the body at both widths. See R6-01. |
| P-03 | Fixed | Both live viewers displayed “approx.” in their dB labels and explained scalar sensitivity. Bundled CI.LOC was response-checked. Live coupling tagging and the CSV calibration field are wired in code. `js/lib/units.js:177–186`, `js/launch-explorer/app.js:900–966`. |
| P-04 | Fixed | Both live viewers drew labeled dB scales. Day auto scale was −139 to −79 dB. The whole-day switch held −154 to −94 dB across two windows and through Back/Forward. Bundled Day zoom and whole-day scale survived reload. Explorer explicitly labels its scale as per-view. `js/day-viewer/app.js:917–948`, `js/launch-explorer/labels.js:50–62`. |
| P-11 | Fixed | Published catalog showed 152 launches and a Dec. 2 refresh. Supplying a 7-day-old development snapshot to the published UI produced age and coverage warnings. Tests cover partial/stale states and Actions summaries. `js/lib/launch.js:898–952`, `tools/launches/fetch-recent.mjs:325–383,421–429`. |
| P-12 | Partly fixed | Downloaded STP-2 CSV and JSON. CSV retained `MIN`, GCAT release 1.8.9, CC BY 4.0 and the seismic T0 refinement. JSON additionally recorded the general RocketRumble schema changes and a license URL. Carry that provenance into CSV too. `js/lib/launch.js:804–848,860–893`. |
| P-13 | Partly fixed | PG has registry and center-DOI fallback. The shipped vendor manifest has OregonDSP source pointers, version/checksum, and LGPL/GPL/Apache texts. Asset-wide coverage and compliance remain unverified. `js/config.js:24–32,50–72`, `docs/app/vendor/THIRD_PARTY_LICENSES.txt:67–145`, `planning/appfix-notes.md` (“For Gus”). |
| P-16 | Fixed | PR workflow builds from the committed list and runs Chrome. Pages gates deploy on the same smoke script. Ran `node tools/smoke-check.mjs` on the strict scratch build: 51/51, with no launch API or data-center requests. `.github/workflows/check.yml:1–38`, `.github/workflows/pages.yml:24–47`. |
| P-21 | Partly fixed | Both paths and the timing ambiguity are in the science page, Roman day caption and Explorer's “Things to know.” The published Apps guide and the Explorer record-section explanation still imply bending. See R6-03. `docs/science/atmosphere.md:111–134`, `docs/app/data/day-samples/index.json:31`, `docs/app/launch-explorer/index.html:153–156`. |

## Live data and access

- Filtered Launch List to Vandenberg and land landings. Opened Nov. 22 NROL-136 (LZ-4) and followed CI.LOC to its live station day. NROL-136 loaded six records and listed both SB.CPSLO channels as unavailable. The live CI.LOC HHZ day took 4.36 s, showed 100 samples/s and 100.0% coverage, and opened its launch zoom from the link. Browser traffic for both loads was 31 real FDSN requests. Back/Forward restored the live Explorer view and live Day scale/zoom without further fetches.
- Four intercepted station requests returned HTTP 204. Day Viewer named the channel/date and offered the matching offline copy immediately. Explorer said no station had data and pointed to offline samples. These were injected responses. The two live missing channels were observed separately. Both viewers kept the unit caveat and scale labels accessible in text.
- At each width the Launch List sweep reached 330 Tab stops before cycling, with visible outlines on the recorded stops. The paste controls are inside a collapsed native disclosure and have labels in the markup. Both viewers' canvas cursors, links, scale controls and marks were reachable. Checked accessible names and live-region markup in Chrome. R6-01 is the focus failure. Actual screen-reader speech was outside this check.

## New findings

- **R6-01 — Should-fix. Explorer station toggle drops keyboard focus.** In the SDA sample, focus CI.LOC's Show checkbox and press Space. The checkbox updates but focus becomes `BODY` at both widths. Rebuilding the station table replaces the focused input. Update the row in place or restore focus by channel key after rendering. Add a smoke check. `js/launch-explorer/app.js:546–560,665–675`.
- **R6-02 — Should-fix. Day Viewer can restore the wrong location.** Code inspection: live Back/Forward treats days as identical when net/station/channel/date match, even when the address specifies a different location code. It can apply view settings to the previous location's waveform. Compare requested location as part of the day identity and test same-day navigation between two location codes. `js/day-viewer/app.js:174–195,417–432`.
- **R6-03 — Should-fix. Cape wording still teaches one path.** On Pages, Apps says Roman's late sound was bent back. Artemis II's Explorer record-section box also implies bending. The Explorer guide and Start comparison repeat that implication. Use the science page's two-path wording and distinguish pad-based apparent speed from path celerity. `docs/apps/index.md:53,61`, `docs/apps/launch-explorer.md:119–122,187–193`, `docs/start/compare.md:119–123`, `js/lib/reading.js:56`.
- **R6-04 — Should-fix. Answer key treats isolated transients as proven local sources.** Starlink B4 and Artemis C2 call lone spikes local. The visible evidence is lack of corroboration and a noisy pressure trace in the Artemis case. Accept “unattributed, with weak evidence for a launch signal,” and ask what nearby stations or a catalog show. This would match the evidence standard already used in A3. `docs/start/compare.md:65–68,106–110,135–145`.
- **R6-05 — Minor. Start here contradicts working laptop and sample routes.** The index asks for at least 1100 px, though the walkthrough fit at 1093. Compare says the matching Explorer day link fetches live and takes a minute or more. It opened the bundled day at both sizes. Use D14's widths and describe both valid sample links. `docs/start/index.md:41–44`, `docs/start/compare.md:14–18`.
- **R6-06 — Minor. The calibration and noise shortcuts need their qualifiers.** How the group works says sample conversion agrees within 12% across 0.5–10 Hz. The test compares band-limited record RMS, so this is no guarantee at individual frequencies. The same page describes the coupling denominator as the largest swings in the previous minute. State the actual 99.5th percentile of absolute velocity over pressure peak −65 to −15 s, distinct from the notebook's pre-liftoff RMS. `docs/start/how-we-work.md:49–54,65–73`, `tests/response-check.test.js:1–22`, `js/lib/coupling.js:5–21,112–122`.

## Student-path log

I followed the pages in order, saved answers and an annotated Starlink figure in scratch, then opened the keys. Times below are measured Chrome load or interaction times, 1366/1093 where paired. Reading, answer writing and first-time software setup were outside the timed replay.

| Step | Time | Result and friction |
|---|---:|---|
| Overview and How the group works | 0.73/0.67 s load | Guides fit both widths. Used UTC, units, station/channel and band in the picks. The minimum-width text disagrees with D14 (R6-05). |
| First launch | 1.53/1.39 s sample load | Identified pressure HDF and adjacent seismic HHZ. CI.LOC onset +51/+49 s and peak +97/+95 s. CPSLO pressure boom +653/+652 s. Both picks fit the key. Reading the crowded near-station rows required checking the station label and adding T0 by hand. |
| Compare A | 1.05/1.23 s load; 4.3/3.3 s targeted replay | Reopened launch zoom, marked and saved the boom CSV, checked hourly RMS and zoomed at 16:22 UTC. The chart showed a clustered transient with no launch flag. Estimated launch and boom at about 200× and 1,200× the usual shaking. The zoom panel needed manual scrolling after “Zoom in,” and peak picking varied by several seconds at screen resolution. |
| Compare B and C | 1.30/0.99 s Starlink; 0.73/0.82 s Artemis II | Starlink had the offshore landing, missing CI.NJQ, plausible CPSLO pressure at about 4 min, and an isolated late CI.LCP signal. Artemis showed no confident pressure detection. The plots support the timing and missing-data observations. The local-source answers are stronger than the evidence (R6-04). |
| Compare D | Screenshot captured in comparison run; annotation untimed | Annotated the Starlink screenshot with channel, band, pick, missing coherent boom window, and isolated transient. Wrote measured, proposed-cause and test statements before opening the example. |
| Week 2 | 0.36/0.23 s page. Notebook 20.7 s | Ran `tools/start/check_notebook.py --require-network --keep` with the specified conda Python. Part A 5.5 s, Part B 7.5 s, exit 0. Verified the figure, noise CSV, live miniSEED and StationXML. CI.LOC noise 0.15 µm/s RMS, peak at T0 +473.2 s, onset 07:47:08.8 UTC ±3.4 s, matching the key. |

The boom marker calculation agreed across the viewers and reading material (landing −40 s + range/0.34 km/s). The SDA CI.LOC predicted marker was 07:47:12 UTC, before its largest swing. Preserve this separation in the guides. The notebook's peak/RMS ratios and the Explorer's paired pressure/velocity criterion gave the same CPSLO nondetection with different denominators (R6-06). `docs/apps/launch-explorer.md:64–66,157–167`, `docs/science/sonic-booms.md:131–150`, `docs/start/week-2.md:77–93`.

## Could not check

Screen-reader speech, audio playback quality, fresh conda installation or novice completion times, live geophone labels or a live paired ratio, and production Actions warning/PR runs. Reload persistence was exercised on bundled data to avoid repeated whole-day requests. HTTP 204 was exercised by interception. The review did not audit all distributed licenses. Other sessions changed Git status during the check. My only repo write was this report. No Launch Library 2 or network AM requests were made, and neither restricted folder was read.
