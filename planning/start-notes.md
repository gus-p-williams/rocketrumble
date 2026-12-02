# Start here: notes for M1 (D6-start-here, 2026-12-02)

The two-week onboarding path (D16): `docs/start/` (five pages), the week-2 notebook
`docs/start/notebooks/week-2-obspy.ipynb`, and three scripts in `tools/start/`. This file is
what M1 needs to merge, maintain and decide; the pages themselves are for students.

## What is where

| Step | Page | Time on the page |
| --- | --- | --- |
| Overview | `docs/start/index.md` | (path: about two weeks part-time) |
| How the group works | `docs/start/how-we-work.md` | 20 min, then kept open |
| 1. Your first launch | `docs/start/first-launch.md` | 30–60 min, plus about 1 h of reading |
| 2. Compare launches | `docs/start/compare.md` | 1–2 h, plus about 1 h of reading |
| 3. The data in Python | `docs/start/week-2.md` and the notebook | 2–4 h, plus about 1 h of setup |

Scripts (all re-runnable):

- `tools/start/reference_picks.py`: the numbers behind the answer keys, from the bundled
  samples, processed as the Launch Explorer does (a subagent checked it against the app's JS
  modules on all seven samples: identical distances, markers and peak times). Rerun when a
  sample changes, and check the numbers quoted in `first-launch.md` and `compare.md`.
- `tools/start/check_notebook.py`: runs the notebook top to bottom with nbclient in a
  temporary folder. `--offline` (part B must skip cleanly), `--require-network`,
  `--save-figure` (rewrites `docs/start/img/week-2-reference.png`). Offline about 12 s,
  online about 17–25 s.
- `tools/start/screenshots.mjs`: the two app screenshots in `docs/start/img/`, from the
  offline samples (no data center is called).

## After D7-app-fixes merges

1. `node tools/start/screenshots.mjs` and look at both images.
2. Check that these app texts, quoted in the pages, still hold (or update the pages):
   "Offline sample", "Try live data", "Liftoff (T0)", the record-section hover readout
   ("+1.31 min (+79 s) after liftoff", time after liftoff only; first-launch tells students
   to add T0), "Air and ground at one site" and its "900 mPa at 10.85 min" and "below the
   seismic noise", "Launches this day", "Zoom in", "Zoom length", "Your marks", "Add the
   mark", "Save as CSV", CI.NJQ's "not available: no data: SCEDC returned none for this
   time", "OCISLY on a droneship at sea", N4.060A's "very quiet before liftoff: the sensor
   may not be working", and that clicking in the Day Viewer's zoom fills the mark's time.
3. If D7 adds UTC to the Launch Explorer's readout (item 1 below), simplify "Record two
   picks" in `first-launch.md`.
4. `how-we-work.md` explains "approximate units" in terms that hold before and after D7's
   calibration labels; check it against D7's wording.

## App changes the path needs (for D7 or later)

Found by the UI check and the reference picks (D6 subagents), 2026-12-02:

1. **Launch Explorer: UTC in the hover readout.** It gives only the time after liftoff, to
   about 2.5 s per pixel; students must add T0 by hand to write a pick. The Day Viewer's
   zoom readout gives UTC to the second.
2. **"this station's day" opens a live day even for the sample's own day** (R4 P-01): 24
   requests to SCEDC for CI.LOC on 2026-10-10, which is bundled. The path links to
   `day-viewer/?sample=sda-t1tl-a` directly and tells students not to use that link.
3. **Clicking a trace** in the record section changes the sensor panel below, but the page
   does not scroll; at 800 px the panel is off-screen.
4. **Day Viewer: clicking in the zoom jumps the page** about 900 px down to "Your marks";
   nothing is saved until "Add the mark".
5. **Day Viewer: a sample day opens unzoomed**; opening zoomed on its launch would save a
   step.
6. **Keyboard** (R3, P-02): the record section, the sensor panel, the coupling plot and the
   zoom panel cannot be reached by keyboard.
7. Negative times use "−" in one place and "-" in another.
8. The fh-roman sample day's summary was reported to say "98 km from SLC-40", while the
   launch flew from LC-39A (UI check; not verified here).
9. **Record section: pointing at a label reads the wrong row.** Pointing at the "CI.LOC HHZ"
   label reads CI.GATR (the 13 and 16 km rows overlap). The page tells students to point at
   the wiggles and check the readout's station.
10. **A clicked trace turns orange, and traces were seen orange after a window resize** with
    nothing clicked (fresh-eyes test). Nothing on the page explains the color.
11. **Day Viewer: the zoom panel opens off-screen** after "Zoom in" or a click on the
    helicorder, and the helicorder has no time readout away from the marks, so finding a
    time (16:22 UTC) means counting along a line.
12. **Artemis II's "What you're seeing" box** begins "The far pressure sensors show it best…
    arrivals come late", which contradicts the sample's own summary (no station clearly
    recorded it).
13. Hovering on the boom reads "from the pad at T0 that is 0.12 km/s", an apparent speed from
    the pad that means nothing for the boom (it comes from the landing zone, 7 min later).
14. The Day Viewer's footer says "see ABOUT.txt in data/day-samples/sda-t1tl-a/" with no link.
15. Day Viewer marks keep whole seconds and have no columns for uncertainty, unit or band, so
    they don't hold a pick in the group's format; the path asks students to copy picks to
    their notes.

## Corrections for pages D6 may not edit

- `docs/apps/launch-explorer.md`, "Reading the record section": the boom comes "7.5 to
  10 min after liftoff". In the samples it is 7.4 to 10.9 min (SDA T1TL-A: CI.GATR 7.6 min,
  SB.CPSLO's pressure sensor 10.85 min). Booms came 9 to 33 s after the marker at SDA
  T1TL-A and 2 to 22 s before it at NROL-179.
- SB.CPSLO's pressure sensor: the *launch's* loudest sound arrives near 8 min (NROL-179:
  0.93 Pa at T0 + 479 s; SDA T1TL-A: T0 + 491 s), just after the app's launch window ends
  (475 s at NROL-179) and before the boom window. A student can mistake it for the boom; the
  first-launch answer key warns about it. The guide could too.
- "4-pole Butterworth" (`docs/science/sensors.md`, the app guides): the filter is
  `butter(4, [lo, hi])`, the same as ObsPy's `corners=4`, which is an 8th-order band-pass
  (4 poles per edge). Consider "4 corners (ObsPy `corners=4`)".
- The rule "at least 3 times the noise" means different things in different places: the
  coupling panel uses 3 × the 99.5th percentile of |v| in the minute before (about the
  largest swing); as 3 × the RMS it is too weak, because noise alone reaches 3 to 12 × its
  RMS in the samples. `how-we-work.md` says "compare with the noise's largest swings". Check
  the science pages and guides for "3 times the noise" used with RMS.

## Research notes (not app changes)

- **CI.GATR, 13 km:** weak energy from about T0 + 10 s at all three Vandenberg samples,
  before any sound from the pad can arrive (at 0.34 km/s, 39 s). Possibly ground-coupled
  waves from the pad. Not checked; the pages say only that the launch signal is the air
  wave.
- **SB.CPSLO's seismometer** has local bursts larger than the boom at SDA T1TL-A
  (T0 + 628.6 s, 22 s before the air wave) and NROL-179 (T0 + 733 s). An automatic
  "largest value in the boom window" picks them; the notebook measures within ± 2 s of the
  pressure peak instead.
- **Artemis II:** pressure noise before liftoff was 11 (IU.DWPF) and 28 (N4.656A) times that
  at Crew-12; the seismometers only 1.4 to 1.8 times. Supports the wind-noise reading.
- **No sample has a gap inside a record** (every `gapFraction` is 0). The path's data gap is
  a missing channel (CI.NJQ at Starlink 17-45). A real mid-record gap would need another
  sample.

- **SCEDC answered "no data" (HTTP 204) to about half of all requests on 2026-12-02**, for
  CI.LOC on 2026-10-10, dataselect and station alike, whatever the location code ("", "--",
  "*"); the same request succeeded seconds later. The notebook now tries each request five
  times (waits 2, 5, 10, 20 s) and says the network is probably fine. The apps' live data
  meet the same answers (R4 P-10): a 204 is reported as "no data", which may be wrong.
- **"Stage 0"** is used in the apps and science pages without a definition; `how-we-work.md`
  now has a short glossary that includes it.

## The fresh-eyes test (2026-12-02)

A subagent with only the built site (served locally) and the downloadable notebook, no
project context, followed the path as a new student, writing each answer before opening the
key. It finished every step; the one point where it would have asked for help was part B
failing on SCEDC's 204 answers (fixed: five tries, an honest message). Its time estimates for
a real student: How the group works 20–25 min (page then said 15; now 20), step 1 60–90 min
(page 30–60), step 2 2.5–3.5 h (page 1–2 h; mostly the annotated plot, now three to five
labels on a slide, and A3 made optional), setup 1–1.5 h and notebook 1.5–2.5 h. Its picks:
step 1 launch onset T0 + 59 s (expected 44–56: it picked where the rumble became obvious;
the key now explains this), boom peak inside the range; week 2 eye pick on the sharp boom
26 s after the notebook's onset (the notebook now plots the lead-in). Fixed in the pages:
the broken setup list, key statements that contradicted the app (B3's seismometer, the
example interpretation, "Air and ground at the same site"), the week-2 key against step 1 on
SB.CPSLO's launch window, two noise definitions for one measurement (explained), the
step 1 answer given away as the pick-format example (now NROL-179), terms used before they
were explained (a glossary; plain definitions of counts, flat band, response, FDSN,
StationXML, Nyquist), developer paths in captions (moved to HTML comments), the environment
size (2.5 GB). Not changed: the times for steps 1 and 2, which the D6 prompt set; a real student's
times will tell.

## Decisions for M1 and Gus

1. **Where students ask, and where they hand in.** `how-we-work.md` says "the group's usual
   channel, which your research lead names on your first day", and each step says its work
   "goes to the group". Gus: name the kind of channel (without contact details, D12), or
   keep it generic.
2. **Acceptance (D16):** the fresh-eyes test (below) is a proxy. The real test is a new
   student on a fresh computer; the week-2 page asks them to report what was unclear and
   what took longer than the stated times.
3. **The notebook in CI:** `check_notebook.py --offline` could run in `pages.yml` (needs
   ObsPy and nbclient in CI, a few minutes of setup). Not added: D6 does not edit
   `.github/`.
4. **environment.yml** gains jupyterlab, nbclient and ipykernel. D6 installed them into the
   shared `rocketrumble` env with `conda install --freeze-installed` (ObsPy unchanged, 1.5.2).
   Other machines: `conda env update -n rocketrumble -f environment.yml`.
