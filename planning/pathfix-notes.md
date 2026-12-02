# Path fixes: notes for M1 (D9-path-fixes, 2026-12-02)

The last fix round before a new student tries the Start here path (D16): the findings of
`planning/reviews/R5-claude-recheck.md` and `planning/reviews/R6-codex-recheck.md`, the app
gaps in `planning/start-notes.md`, the hour-seam stripe from `planning/appfix-notes.md`, and
the lighter student environment (D19). Branch `pathfix`, from `main` at 83f9225.

## What was fixed

| Finding | Fix | Where |
| --- | --- | --- |
| R5-01 (must-fix) | The boom marker is a prediction: "the boom usually comes within about 30 s of it, before or after" in the Day Viewer's legend, tooltip and note, both guides, the science pages and the Explorer's legend. Never "the earliest". | `lib/day-flags.js`, `day-viewer/index.html`, `docs/apps/`, `docs/science/sonic-booms.md` |
| R5-02 a–d | Captions claim only what the panels show (NROL-179: the boom on the seismometer, not the launch; Starlink: the five seismometers 13 to 59 km away; SDA T1TL-A's boom stayed below the seismic noise); the Cape's late sound has two possible paths everywhere; Artemis II hedged. Sample blurbs synced into each `launch.json` (the Explorer shows it), `ABOUT.txt` and the generators. | samples, `docs/apps/`, `docs/science/`, `docs/start/` |
| R5-03 | Data-center failures carry a kind (`failure`: network, http with `status`, timeout, unreadable): "SCEDC answered with an error (HTTP 500)"; "network blocked or offline?" only when the request itself failed; a 5xx is tried once more after 1.5 s. "Check the code and the day" only when the center answered. | `data/fdsn-source.js`, `launch-explorer/failures.js`, `day-viewer/app.js` |
| R5-04 | `science/sensors.md` describes the dB color bar, the per-view scale and "Same color scale all day". | `docs/science/sensors.md` |
| R5-05 a | Explorer readout: UTC to the second; the apparent speed from the pad only inside that trace's launch window, never on the boom. | `launch-explorer/record-cursor.js` |
| R5-05 b, c | Day Viewer: Zoom in, a helicorder click or Enter scroll the zoom panel into view; the readout sits between the trace and the spectrogram (visible at 1093 x 614); a click in the zoom fills the mark's time without moving the page, with a note under the trace. | `day-viewer/` |
| R5-05 d, start-notes 15 | Marks to 0.1 s, a required ± in seconds, and the channel, unit and band of the view; listed as pick lines; CSV `time_utc,uncertainty_s,station,channel,unit,band,note,time_local`, JSON version 2; old files and stored marks still load. `compare.md` updated. | `lib/day-view.js`, `day-viewer/`, `docs/start/compare.md` |
| R5-06 | The hour-seam stripe: cause and fix below. | `data/fdsn-source.js` |
| R5-07 | "Launch and boom windows" defined in the Explorer guide (with SB.CPSLO's launch sound peaking after its launch window ends), linked from step 1 and from the coupling panel. | `docs/apps/launch-explorer.md` |
| R5-08 | Loudest launch sound: the pages say which measure (5 s envelope 95 to 110 s, Stage 0; largest swing 96 to 115 s in the samples; "1.5 to 2 min" in the app's box). Guide heading "Air and ground at the same site". SB.CPSLO 75 km and BK.PABC 59 km everywhere. 840 mPa (record section, causal) vs 900 mPa (panel, zero phase) explained. The noise measure named wherever "3 times the noise" appears. The 12 % calibration claim qualified (band-limited RMS; STP-2's 1R geophones 24 % at 1 Hz). Glossary: F in HDF/BDF. 12:39 AM; 37 to 2500 ×; 0.86 (app) vs 0.85 (full response). FH Roman: "98 km from LC-39A". ABOUT.txt linked. A zoom's length kept exactly (`len=12m28s`; old `len=12` still read). | pages, `day-viewer/` |
| R5-09 | Both sample links described as valid; the pixel remark gone (the readout gives UTC); A2 key by the hourly medians (1.3 to 1.4 ×) vs the RMS dots (about 2 ×); B4 and C2 keys corrected; C1 and C3 ask students to check the summary's claims against the traces; week 2's ZIP size (32.9 MB) and one prompt name. | `docs/start/` |
| R6-01 | The Explorer's Show checkbox keeps focus; a smoke check. | `launch-explorer/app.js`, `tools/smoke-check.mjs` |
| R6-02 | The Day Viewer's day identity includes the location code (`sameDay`, tested). | `day-viewer/view-address.js` |
| R6-03 | Two-path Cape wording in the Apps page, the Explorer guide and in-page notes, Start pages and `lib/reading.js`; apparent speed from the pad kept apart from the path's speed. | as listed |
| R6-04 | Isolated arrivals are "unattributed"; keys ask what nearby stations or an earthquake catalog show. | `docs/start/compare.md` |
| R6-05 | D14's widths (1093 px and up); both sample links valid. | `docs/start/` |
| R6-06 | The coupling denominator stated (99.5th percentile of \|v\|, 65 to 15 s before the pressure peak), distinct from the notebook's pre-liftoff RMS; the 12 % qualified. | `docs/start/how-we-work.md`, guides |
| start-notes 1, 3–5, 7, 9–11, 13–15 | UTC readout; panels scroll into view; a sample day opens zoomed on its launch (address gains `t=`); pointing at a row label reads that row; the orange trace explained (it was also drawn late: the sensor was chosen after the first draw, fixed); helicorder time readout ("Pointer: 16:22:02 UTC …"); ABOUT.txt link; marks as picks; "−" in displayed numbers and times (exports keep "-"). | apps |
| start-notes corrections | Booms 7.4 to 10.9 min; "4 corners (ObsPy corners=4)" instead of "4-pole" in pages, ABOUT files, generators and developer pages. | |

## The hour-seam stripe (R5-06)

IU.DWPF.32.BDF records 40 samples per second, each 21 ms after a 25 ms step. EarthScope cuts
records at the time asked for, so the 16:00 piece began at 16:00:00.021 and the 15:00 piece
ended at 15:59:59.996. Placing samples on the nearest grid point, the 15:59:59.996 sample
belongs to 16:00:00, one point past the 15:00 piece, and the 16:00 piece had nothing there:
one NaN at the start of every hour. Too short for the trace or the gap note (60 s minimum),
but `stft` blanks every window holding it: 4 windows of 6.4 s, the 8 to 10 s stripe.
`assemblePieces` could not fix it (the sample was already gone). Fix: `getWaveforms` asks
for 1 s before the window (`LEAD_MS`) and still cuts at its start. Checked on the live data
(16:00 and 04:00: no NaN, no blank column) and CI.LOC (SCEDC sends whole records: no hole
before or after). `tests/day-seam.test.js` uses a made-up center that cuts like EarthScope;
a real 90 s gap across the seam stays a gap. Side effects: every request is 1 s longer; day
starts and Explorer windows on EarthScope no longer begin with a NaN.

## The student environment (D19)

`environment-start.yml`, env `rocketrumble-start`: Python 3.12, ObsPy, NumPy,
matplotlib-base, OpenBLAS (`libblas=*=*openblas`), JupyterLab, nbclient, ipykernel, from
conda-forge only. On this machine from an empty cache: 173 MB to download, 0.83 GB
installed (about 1.2 GB with conda's package cache), 6 min 31 s. Plain matplotlib (Qt) and
MKL made it 422 MB and 2.0 GB. `check_notebook.py` now runs the kernel on the Python that
runs the check (a user-level "python3" kernel spec used to win). Notebook check:

| Env | Offline | `--require-network` |
| --- | --- | --- |
| rocketrumble-start | exit 0, 13.3 s | exit 0, 21.0 s |
| rocketrumble | exit 0, 13.8 s | exit 0, 22.7 s |

Both envs print identical numbers. `week-2.md` and the notebook name the Miniforge Prompt,
the env and the sizes; the repository ZIP is 32.9 MB.

## Tests and checks

`npm test` 351 (316 before); `mkdocs build --strict`; the site check (27 pages at 1366 and
1093 px, no problems); the smoke check 67 of 67 (51 before; new: the Explorer readout's UTC
and the checkbox focus, the Day Viewer's helicorder readout, zoom in view, a click that marks
without moving the page, a sample day opening zoomed); `tools/figures/page_numbers.py` 399 of
399. The Start screenshots were remade and `tools/start/reference_picks.py` rerun.

## The independent walkthrough

A subagent with no project context followed the Start here path on the built site at
1093 x 614 (spot checks at 1366 x 800), offline samples only, doing each exercise before
opening its key, then checked every R5 and R6 finding. Data-center failures were simulated
by intercepting the requests; nothing went to LL2 or a real data center.

- **R5-01 to R5-09 and R6-01 to R6-06: all fixed.** R5-06 only indirectly (hourly requests
  start 1 s early; the seam test passes; sample days are single files) and R6-02 in code
  and tests only (no live day loaded).
- **Its picks matched the keys:** step 1 onset 07:40:36 ± 5 s (key T0 + 44 to 56 s), boom
  peak 07:50:36 (key 646 to 656 s); step 2's mark exactly the key's 07:47:37.0; B and C
  numbers rechecked with ObsPy on the sample files.
- **Times it expects for a real student:** overview and How the group works 25–30 min,
  step 1 45–60 min plus reading, step 2 2–2.5 h plus reading, week-2 setup 30–60 min for
  someone new to conda.
- **No must-fix. Fixed after it:** the record section's size labels covered traces from
  12.5 to 20 min (the spikes part B4 asks about); the Starlink coupling panel's noise window
  holds a burst (5.8 µm/s with the panel's zero-phase filter), so its "0.6 × the noise"
  is low: against the noise before liftoff, one filter throughout, the ground peak is 2.2 ×
  (causal) to 3.2 × (zero phase), and B3's key now says "borderline" and teaches looking
  inside a noise window; the Day Viewer's local time was
  truncated where UTC was rounded; its predictions are now "flags", so "marks" means only
  the reader's; Enter on the helicorder now moves focus into the zoom; Hourly noise's place
  and reading the onset in a boom-scaled zoom (compare.md); the marks CSV gains a `credit`
  column.
- **Not fixed (for M1):** every guide page asks api.github.com for the repository's latest
  release, which answers 404 (no release yet) and logs a console error. It comes from
  Material for MkDocs' repository widget (`repo_url` in `mkdocs.yml`); a first GitHub
  release would end it.

## Decisions taken here (for M1 and Gus to confirm)

1. **Marks files change shape.** CSV columns are now the group's pick order
   (`time_utc,uncertainty_s,station,channel,unit,band,note,time_local,credit`, the credit
   repeated on each row as in the Explorer's CSV); JSON is version 2;
   times are kept to 0.1 s. Old CSV and JSON files and marks already in a browser still
   load. Two marks are the same when time, note and channel agree (a mark without a channel,
   from before, matches any).
2. **The ± is required** before a mark can be added: a pick without an uncertainty is not a
   pick in the group's format.
3. **A 5xx is tried once more** (after 1.5 s); a 4xx is not (the request is wrong); no retry
   for timeouts or network failures (the page says what happened and to try again).
4. **Every waveform request starts 1 s early** (the seam fix).
5. **A sample day opens zoomed on its launch** and writes `t=` into the address (Back and
   Forward match); a live day opens as before.
6. **SB.CPSLO is "75 km" everywhere** (distance from the pad, as the apps compute: 74.7 km;
   74.4 km from LZ-4). `page_numbers.py` follows (`cpslo_km`, `pred75`): the r^−3/4 boom
   prediction there is now 24 Pa and the factor 12 to 24. `planning/research-coupling.md`
   still says 74 km (a research file, not edited).
7. **The loudest launch sound** is stated with its measure: the 5 s RMS envelope peaks 95 to
   110 s after liftoff (Stage 0 §7); the single largest swing comes 96 to 115 s (the
   samples); the app's box says "1.5 to 2 min".

## For M1

- **The coupling panel's noise window can catch an unrelated burst** (Stage 0's method:
  99.5th percentile of |v| from 65 to 15 s before the pressure peak). At Starlink 17-45,
  SB.CPSLO, it turns a borderline detection (2.2 to 3.2 × the noise before liftoff) into
  "0.6 ×, below the noise". Not changed here (a method change, not a fix); a question for
  D8-cpslo-benchmark: reject bursts in the noise window, or also report the noise before
  liftoff.
- `CLAUDE.md` should mention `environment-start.yml` next to `environment.yml` (README now
  does).
- Still "4-pole" in `tools/figures/` comments, where it describes the filter's prototype
  (accurate).
- Still open for Gus from earlier rounds: where students ask and hand in work; LGPL
  compliance for oregondsp.

## Later fix: the Day Viewer's flags on the wrong line (2026-12-02, branch `flags`)

Gus saw the Falcon Heavy sample day's liftoff flag (T0 11:26:04) on the 11:30 line at about
11:56, after the rumble and the booms. The times were right; the drawing was not. Every
launch symbol was drawn at the top edge of its line's band, half a line above its own trace;
the liftoff stem ran down past its own line and ended level with the next line's sound and
boom symbols, so the eye put the flag on that line. Hit tests took the line from the
pointer's height, so a click on the stem's foot zoomed to 11:56:04 (and one on the pennant
to 10:56).

Changed (Gus's design): each mark is its symbol alone, no stem, centered on its own line's
trace and inside its band (`markSymbol` in `lib/day-view.js`; 6 px on 8 px lines, up to
12 px, bigger when emphasized but never past the band). The pennant's point is at T0, so it
covers nothing after liftoff (pointing from T0 it hid up to a minute of the launch at 60 min
per line, covered the sound triangle at near stations, and swallowed `compare.md` step 2's
click at 07:40:05). The reader's marks are dots. Pointer hits come from the same boxes on
the pointer's own line (`marksAtPoint`); the keyboard is unchanged. The pointer line stays
inside its band. Legend, guide and "Things to know" wording, and `docs/start/img/ci-loc-day.png`
remade.
