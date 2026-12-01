# R3-codex-apps

**Date:** 2026-12-01  
**Commit reviewed:** `2f7f33c2dba7f2b6ef835bcf973df5c8aacc09f1` (`main`)

**Run:** Read `CLAUDE.md`, D1/D2/D8/D13/D14, the prior stage notes and roadmap; built the guides with `mkdocs build --strict`; used the existing server on port 8001 and headless Chrome at 1366×768, 1093×700, and 1093×900 on app samples. Checked app navigation, browser back, filters, and Launch List uploads. The server was already listening, so starting a second `node tools/serve.mjs` failed with `EADDRINUSE`. Sample pages rendered without script errors. Local sample load was about 0.7 s for Day Viewer and 1.3 s for Explorer; Chrome reported roughly 44–62 MB JS heap on those pages. The Launch List showed 152 rows. `site-check.mjs` timed out while opening a page, so it did not finish.

**Could not check:** Live waveforms, slow data-center behavior, and a full live day’s load and memory. The one live Explorer attempt was blocked by the environment: Chrome returned `net::ERR_NETWORK_ACCESS_DENIED` for the SCEDC, NCEDC, and EarthScope station requests. The page showed “No records could be loaded: a data center could not be reached (network blocked or offline?). Try again later, or open an offline sample from the Launch List.” No Launch Library 2 request was made. Viewport screenshots are in `%TEMP%\codex-review`; none were copied into the repo because no Must fix finding met the screenshot rule.

## Summary

The main blockers are keyboard access and a map action that silently does nothing. With 152 launches, keyboard users must pass 319 focus stops before reaching the Launch List upload. The Explorer map’s hidden, available stations cannot open their detail plot, despite the guide’s instruction to click them. The Explorer record section and Day Viewer zoom plots also have mouse-only interactions. Filter and plot settings are not shareable in URLs, and matching offline station days are reached through live requests first. No Must fix finding was confirmed.

## Findings

### Launch List

#### Should fix

**A-01 — Upload is impractical to reach by keyboard.** **Location:** Launch List, table before upload panel (`docs/app/launch-list/index.html:24-58`; rows `docs/app/js/launch-list/app.js:138-150`). **Evidence:** With 152 rows, 319 visible focus stops precede “Choose a file”; 304 are row links. There is no skip link or jump-to-upload control. **Fix:** Add a skip link to the upload panel or place a keyboard-accessible upload link before the table. **Confidence: high.**

#### Minor

**A-02 — Filtered results cannot be bookmarked or shared.** **Location:** Launch List filters (`docs/app/js/launch-list/app.js:70-78, 130-152`). **Evidence:** Changing site, vehicle, date, source, or land-landing filters changes the table but not the URL; reopening the URL restores the unfiltered list. **Fix:** Encode filter values in query parameters and restore them on load/popstate. **Confidence: high.**

**A-03 — Station-day column requires an unmarked horizontal scroll at laptop width.** **Location:** Launch List table (`docs/app/launch-list/index.html`, `.launch-table-wrap`). **Evidence:** At 1093 px, the table wrapper is 1029 px wide while the table is 1171 px; the rightmost Station day column is outside the initial view. The page itself has no horizontal overflow. **Fix:** Keep the station-day action visible or add a clear scroll cue. **Confidence: high; priority is a judgment call.**

### Launch Explorer

#### Should fix

**A-04 — Hidden map markers do not open available stations.** **Location:** Map marker callback (`docs/app/js/ui/map-view.js:99-107`); selection (`docs/app/js/launch-explorer/app.js:559-565`). **Evidence:** The marker is labeled “hidden” and click/Enter calls `chooseStation`, which only selects channels already `shown`; an available but unchecked channel is `available`, so the callback does nothing. The guide says “Click a station to see its spectrogram.” **Fix:** Load/select an available channel on marker activation, or remove the interactive promise. **Confidence: high.**

**A-05 — Record-section inspection is mouse-only.** **Location:** Record section (`docs/app/launch-explorer/index.html:81-92`; `docs/app/js/launch-explorer/record-section-view.js:24-30`). **Evidence:** Canvases have no `tabindex`; only mousemove/click listeners update the readout and select a trace. The visible instruction says to point at and click a trace. **Fix:** Add keyboard focus, arrow-key cursor/readout, and Enter selection, or equivalent accessible trace controls. **Confidence: high.**

**A-06 — Analytical view settings are absent from the URL.** **Location:** Explorer controls (`docs/app/js/launch-explorer/app.js:570-588`). **Evidence:** Changing band, scale, or detailed sensor leaves the address unchanged; a shared/bookmarked URL identifies the launch but restores the default view. **Fix:** Store these settings in query parameters and restore them on load/back/forward. **Confidence: high.**

### Station Day Viewer

#### Should fix

**A-07 — Zoom waveform and spectrogram cannot be inspected by keyboard.** **Location:** Zoom canvases (`docs/app/day-viewer/index.html:98-106`; `docs/app/js/day-viewer/zoom-view.js:86-95`). **Evidence:** Unlike the helicorder, these canvases are not focusable and listen only for mousemove/click. A keyboard user can open a zoom but cannot read a time/value or add a mark at the chosen time. **Fix:** Add a keyboard cursor with an announced readout and Enter-to-mark. **Confidence: high.**

### All apps

#### Must fix

None confirmed.

#### Minor

**A-08 — Matching offline station days start with live requests.** **Location:** Explorer day link (`docs/app/js/launch-explorer/app.js:523-529`); Viewer loading/fallback (`docs/app/js/day-viewer/app.js:252-270`). **Evidence:** From an SDA T1TL-A or Roman offline sample, the bundled CI.LOC or IU.DWPF day link opens `?station=…&date=…`, requests the live day, and offers the offline copy only after failure. **Fix:** Link directly to the bundled sample day when station and date match. **Confidence: high.**

No other cross-app consistency issue met the evidence threshold. Names, top-bar navigation, credits, and the guides were broadly consistent in the sampled flows.

## What works well

- First-use copy explains each app’s purpose and its initial action.
- Offline samples open locally and identify their launch or station-day context.
- The Launch List loaded 152 rows and gave clear provenance and totals.
- Good CSV, JSON, and tab-separated uploads worked; malformed CSV/JSON produced row-specific messages. Uploaded rows remained in the tab.
- Explorer station table explains pressure/seismic symbols and names unavailable stations with reasons.
- UTC and local time are shown together in sampled views; data credits and network DOIs appear in each app footer.
- At 1366 px and 1093 px, no page-level horizontal overflow was found. Explorer and Day Viewer tables fit their wrappers; the Launch List's internally scrollable table is noted in A-03.
- Day Viewer URLs preserved station/day and the zoom time through Explorer-to-Day navigation and browser Back returned to the Explorer URL.
- Local sample pages loaded without observed JavaScript errors; the bundled day samples loaded in under a second in this run.
