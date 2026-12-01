# Stage 2 notes (D3-stage2-viewer)

Notes for M1 on the Station Day Viewer (branch `stage2`) and the LL2 partial-fetch fix.
The design is in `docs/developers/station-day-viewer.md`; the guide in
`docs/apps/station-day-viewer.md`.

## What was built

- **Task 0, LL2 partial fetch** (c499e6e, accepted by M1): pages that came back are merged
  into the existing snapshot; a 5xx or timeout is retried once in pages of 50; the
  provenance records pages, failures, parts and gaps; the Launch List names any gap.
- **The Station Day Viewer** (`docs/app/day-viewer/`): one channel for one UTC day, live
  (24 hourly requests, 4 at a time) or from an offline sample day; helicorder with launch
  flags; zoom panel (trace, spectrogram with dashed band edges and linear/log axis, listen);
  hourly noise with CSV; the reader's marks (browser only, CSV and JSON). Ways in: the Launch
  List's new "Station day" column, "this station's day" in the Explorer's station table, and
  the picker (the Explorer's stations, the corridor pilot short list, free entry).
- **Sample days** (`docs/app/data/day-samples/`, 6.1 MB): CI.LOC..HHZ on 2026-10-10 (SDA
  T1TL-A) and IU.DWPF.32.BDF on 2026-08-30 (Falcon Heavy Roman).

## Decisions taken here (for M1 and Gus to confirm)

1. **A day loads at once when the address names one** (a link from the Launch List or the
   Explorer). The bare page waits for "Show the day", as Shake's viewer does.
2. **The station a launch opens at:** Vandenberg CI.LOC (16 km; the sample day), else
   CI.GATR, SB.VAFB2; the Cape IU.DWPF's pressure sensor (98 km), else N4.060A, N4.656A
   (`DAY_VIEWER.launchStation` in `config.js`).
3. **Sample days are decimated** to keep them small: CI.LOC 100 → 25 samples/s (2.8 MB
   instead of 10.6), IU.DWPF 40 → 20 (3.3 MB instead of 7.4); zero-phase anti-alias FIR, flat
   to 0.8 of the new Nyquist, so the suggested bands (1–10 Hz, 0.5–5 Hz) are untouched.
   Documented in each ABOUT.txt, index.json (`decimatedFrom`), the page and the guide.
4. **Hourly noise is RMS, not a PSD:** per hour, the median of the 1-minute RMS values (bar),
   their 10th–90th percentiles (whisker) and the hour's RMS (dot), in the chosen band. PSD
   percentiles were optional ("only if cheap"); Shake's `psd.js` was not copied.
5. **The zoom panel's spectrogram is new code**, built on the Explorer's detail view, not a
   port of Shake's 900-line `SpectrogramView`. It follows Shake's D44 rule (every frequency,
   the band as dashed edges, linear/log toggle). Shake's drag-a-band-on-the-spectrogram is
   not there: the band comes from the Band menu.
6. **Marks are kept per station** (all days) in localStorage, in the same JSON as the saved
   file (`rocketrumble-day-marks`, version 1). No names: the page asks for none.
7. **Launch marks beyond 600 km** from the pad are T0 only (a Cape launch on a Vandenberg
   station would otherwise get a sound mark 3 hours later).
8. **Sound marks are teal**, not gray, so they stand apart from the trace.

9. **The address keeps the zoom:** a launch's window as its T0 (kept inside the day for a
   launch the evening before), any other zoom as its middle plus `len` (minutes).
10. **Networks typed by hand** that are not in `NETWORKS` (for example CE) are credited with a
    link to their FDSN registry entry (name, operator, DOI), in `creditItems`.

## Independent review (before reporting)

A read-only review subagent, given only the code and the specification, found 12 things.
All but one are fixed and checked in headless Chrome:

1. A station chosen from the picker's menu was ignored when the text box held one (copied
   from the address): choosing from the menu now clears the box.
2. Marks could be lost with two tabs on one station: every change now applies to the marks
   as stored at that moment, and a `storage` listener redraws them.
3. The address did not reopen the zoom (no length; a launch the evening before gave an
   unreadable `t`): see decision 9. The guide's claim is now true and says what is kept.
4. A station over 600 km away said "no landing on land" for a land landing: it now says
   "too far (over 600 km)".
5. The spectrogram could not show the 0.05–1 Hz band (5 s windows): that band now gets
   windows of about 40 s, and the log axis always reaches the band's lower edge.
6. Unknown networks had no credit beyond their code: decision 10.
7. The keyboard cursor was not announced: the helicorder writes it to its readout line; the
   noise chart to a hidden live line.
8. Hours the data center answered "no data" for were offered a retry like failed ones: only
   failures (unreachable, error) are retried now.
9. A marks error after a good import kept the "ok" style: fixed.
10. The legend's boom and mark symbols did not match the plot: now a diamond (hollow when
    assumed) and a line with a dot.
11. Three text errors (where local midnight falls on the helicorder; CE under NCEDC; the
    sample ABOUT files claimed bands up to 9 Hz were kept at IU.DWPF, where the filter is
    flat only to 8 Hz): fixed, and the sample days rebuilt (identical waveforms).
12. Not changed: CI.GATR and CI.LOC appear in two picker groups (the Explorer's stations and
    the pilot short list); both lists are meant to be complete.

## Deviations from the prompt

- None in scope. Shake's class notes were not needed (as the prompt said).

## Known gaps

- One gain (sensitivity), as in the Explorer: no full response correction.
- A live day at 200 samples/s (SB.VAFB1) is 17 million samples per copy; the page keeps
  three copies (counts, physical, filtered), about 200 MB. Fine on a desktop; slow on an old
  laptop.
- An uploaded launch list reaches the viewer only in the same browser tab (sessionStorage,
  decision D8).
- The guide has no screenshots yet.
