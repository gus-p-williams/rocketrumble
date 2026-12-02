# Stage 3 notes: the science pages (D5-science-pages)

For M1-master. Session D5-science-pages, worktree `-science`, branch `science`, 2026-12-01.

## What is on the branch

- **Eight pages** in `docs/science/`: The Science (overview), Sound and infrasound, The
  rocket as a sound source, Sound in the atmosphere, Sonic booms, Ascent booms and their
  footprints (exploratory, D4's results), Air waves that shake the ground, Sensors and
  signals. Nav in `mkdocs.yml`; the home page links the section.
- **25 figures** in `docs/science/img/` (about 2.8 MB): 15 PNG made by
  `tools/figures/science_figures.py` (data and computed) and `tools/figures/ascent_figures.py`
  (D4's four figures redrawn for the site; they need the main folder's git-ignored cache; its
  docstring says which D4 scripts rebuild it), 10 SVG cartoons by
  `tools/figures/science_cartoons.py`; shared style in `tools/figures/style.py`.
- **`tools/figures/page_numbers.py`** checks two things. (a) It recomputes the numbers on
  the pages that are our own arithmetic (400 rows) and compares each with the value in its
  table. (b) It finds each table value in its page's text, in the page's formatting (or by
  a snippet copied from the page). It does not check numbers that have no row, such as
  values quoted from papers and reports. Exit 1 on any difference or any value not found.
- **`docs/javascripts/mathjax.js`**: if the MathJax CDN fails to load, the pages keep
  working, the equations stay as LaTeX source, and a short notice above the first one says
  why (checked in Chrome with cdn.jsdelivr.net blocked, all pages, 1366 and 1093 px).
- **`planning/science-style.md`** (voice, template, notation, units, figures) and
  **`planning/science-sources.md`** (new sources with links, access dates and status; the
  SCEDC metadata requests).

## Proposed decision (math and figures)

**D16 (or the next free number). Science pages: equations by MathJax, figures by scripts.**
The science pages write equations in LaTeX, rendered in the browser by MathJax 3 through
`pymdownx.arithmatex` (generic mode), as the Material for MkDocs docs recommend. MathJax is
loaded from jsDelivr at a pinned version (3.2.2), with its settings in
`docs/javascripts/mathjax.js`; unlike seisplotjs and Leaflet it is not vendored (about 2 MB
with fonts, used only by the guides). If it fails to load, the pages show the LaTeX source
and a notice. Figures are made by re-runnable Python scripts in `tools/figures/` on one style
module (`style.py`): data and computed figures as PNG at about twice display width (1400 px),
schematics as SVG with text as paths; white backgrounds (the site has a dark mode); the apps'
pressure, seismic and boom-marker colors. Outputs are committed in `docs/science/img/`.
`tools/figures/page_numbers.py` recomputes the pages' own arithmetic and finds each value in
the page text. Rules in `planning/science-style.md`; new sources in
`planning/science-sources.md`.

## Fix round (R1, R2, R4), 2026-12-01

All R1 must-fix, should-fix and minor items, R2 S-01 to S-05, and R4 P-05, P-17, P-19, P-21
and P-22 are addressed on the branch; the report to M1 lists them by ID. No people's names in
page text (D12): author attributions became "[n]" or "the BYU acoustics group's
measurements"; named laws and units stay (Snell, Doppler, Mach, Rayleigh, Nyquist,
Butterworth, Hann). App texts: the Cape's 0.16–0.29 km/s and links to the science pages in
`docs/apps/launch-explorer.md`; in the Explorer only the 0.16–0.24 strings changed
(`reading.js`, `launch-explorer/index.html`, and the test that pins the string).

## For M1: open questions and texts D5 did not change

1. **CI.GDF's flyback pick at SDA T1TL-A** (R1 must-fix 1; `nrol136-late-arrival.png`
   panel b): 798 s, 8.4 Hz, SNR10 36, which is 50–90 s before its 155–162 km neighbors (CLO,
   MOP, CVW) and before the nearer CHI and LMY. Possibly a local transient: check D4's pick
   (`booms_compare.py`, research report §4).
2. **App strings left as they were** (the fix-round prompt allowed only the 0.16–0.24 strings
   in the Explorer):
   - `reading.js` `v-peak`: "loudest 1.5 to 2 min after liftoff at the nearest stations,
     whatever their distance". It fails at SB.VAFB2 (24 km), where the peak is at 137 s
     (correction 3 below).
   - `reading.js` `v-end` and `c-pressure`, and `launch-explorer/index.html` (~line 142):
     "planned" or "planned for later". The science pages now explain both as far as the data
     allow; the guide links them.
   - The guide and `reading.js` give the decay as "4 to 7 dB per minute" (Stage 0); the
     rocket page now says 3.5 to 7 (two fit windows).
3. **R4 P-21 also asks** to carry the April uncertainty into the sample and day captions
   (`docs/app/data/day-samples/index.json`, ~lines 25–29). Not changed (app data).
4. **The ascent page's CI.WGR link** loads live SCEDC data, against the style sheet's
   "offline samples only"; the page says it needs a connection. R1: M1's call.

## For M1: corrections to files D5 may not edit

1. **Stage 0 §5, SB.CPSLO's boom at NROL-179, "N-wave 1.7 Pa".** With the full response
   removed (0.1–40 Hz) it is a 3.3 s train of distorted N-waves: the clearest has
   Δp = 1.2 Pa and τ = 0.41 s; the peaks are +1.3 and −2.0 Pa. 1.7 Pa is the largest |p| in
   the 1–10 Hz band. The pages say "1 to 2 Pa" and "peaked at −2.0 Pa" and show the waveform
   (`boom-waveform.png`). (Stage 0's table row on main is already corrected.)
2. **The Cape's late arrivals: 0.16–0.24 km/s in D13, Stage 0 finding 7 and the roadmap
   ("Late arrivals").** Stage 0's own times give 0.16–0.29 km/s (N4.656A, 206 km, from
   12 min; its Roman table row should read "0.29 to 0.22"). The pages, the Launch Explorer
   guide and the Explorer's strings now say 0.16–0.29.
3. **Stage 0 §7 (and `research-coupling.md` §3): "peak 95–110 s after liftoff at the nearest
   stations, whatever their distance".** True at CI.GATR and CI.LOC; SB.VAFB2 (24 km) peaks
   at 137 s, and CI.LCP and CI.NJQ (SDA T1TL-A) show a broad plateau, about 150–330 s
   (`launch-envelope.png`).
4. **`research-booms-fall2026.md` §2–3.4 (MBB-2 is a broadband; the low/hill contrast is 2 to
   10 times):** already corrected on main; the pages follow it.
5. **`literature.md` entry 37 (Drob et al. 2003): "attenuation about 0.01 dB/km at 0.1 Hz".**
   That holds near 100–110 km; near the ground ISO 9613-1 gives about 4 × 10⁻⁷ dB/km at
   0.1 Hz (R1 checked both). Not used on the pages.
6. **`literature.md` entry 16 (Pulsipher et al.):** Crossref says 2024 (PoMA 54, 040015);
   the PDF's 2026 is likely the posting date: "(posted 2026)". The pages cite 2024.
7. **The rumble's abrupt end (roadmap, "Read the flight from the seismogram"; Stage 0 §7):**
   sound from MECO, at the average sound speed below 63 km (0.31 km/s), reaches the
   Vandenberg stations 13–34 s before the observed ends, if the boostback burn and the second
   stage are not heard. Partly done; the timing per launch still needs the trajectories.
8. **NROL-136's late arrival:** timed from the direct boom it averages 0.27–0.28 km/s; the
   6–12 Hz energy, not the speed, favors a stratospheric return. The research report §4 on
   main already says so; the ascent page now argues the same way.

## Decisions for Gus

- **MathJax from a CDN** (pinned): decided, stays (D16 at the merge). Without a connection
  the pages show LaTeX source and a notice.
- **Page length:** about 1,100 words accepted. After the fix round, four pages run 1,236 to
  1,278 words of prose (ascent booms, atmosphere, sensors, air to ground): the caveats the
  reviews asked for (how picks were checked, the NROL-136 frequency argument, the Cape's two
  paths, the response-check limits) added about 100–150 words each.

## Known gaps

- Numbers computed from D4's model ascent (two templates, no winds, may run 10 s early) are
  approximate and labeled so.
- The ascent-boom map, season figure and the two record sections can be rebuilt only where
  D4's cache exists (main folder).
- Several textbooks and older papers are cited from their records only (`science-sources.md`
  says which); every formula they support was checked another way.
- The Cape example (atmosphere page) borrows the Vandenberg droneship model ascent.
- Microbarom amplitudes rest on one site (Hawaii).
