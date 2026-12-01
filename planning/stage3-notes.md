# Stage 3 notes: the science pages (D5-science-pages)

For M1-master. Session D5-science-pages, worktree `-science`, branch `science`, 2026-12-01.

## What is on the branch

- **Eight pages** in `docs/science/`: The Science (overview), Sound and infrasound, The
  rocket as a sound source, Sound in the atmosphere, Sonic booms, Ascent booms and their
  footprints (exploratory, D4's results), Air waves that shake the ground, Sensors and
  signals. Nav in `mkdocs.yml`; the home page links the section.
- **25 figures** in `docs/science/img/` (about 2.6 MB): 15 PNG made by
  `tools/figures/science_figures.py` (data and computed) and `tools/figures/ascent_figures.py`
  (D4's four figures redrawn for the site; they need the main folder's git-ignored cache),
  10 SVG cartoons by `tools/figures/science_cartoons.py`; shared style in
  `tools/figures/style.py`.
- **`tools/figures/page_numbers.py`** recomputes the derived numbers on the pages (365)
  and compares them with the values the pages state, which it holds in a table: when a page's
  number changes, change the table too. Exit 1 on any difference.
- **`planning/science-style.md`** (voice, template, notation, units, figures) and
  **`planning/science-sources.md`** (new sources with links, access dates and status; one
  SCEDC metadata request).

## Proposed decision (math and figures)

**D16 (or the next free number). Science pages: equations by MathJax, figures by scripts.**
The science pages write equations in LaTeX, rendered in the browser by MathJax 3 through
`pymdownx.arithmatex` (generic mode), as the Material for MkDocs docs recommend. MathJax is
loaded from jsDelivr at a pinned version (3.2.2), with its settings in
`docs/javascripts/mathjax.js`; unlike seisplotjs and Leaflet it is not vendored (about 2 MB
with fonts, used only by the guides). Figures are made by re-runnable Python scripts in
`tools/figures/` on one style module (`style.py`): data and computed figures as PNG at about
twice display width (1400 px), schematics as SVG with text as paths; white backgrounds (the
site has a dark mode); the apps' pressure and seismic colors. Outputs are committed in
`docs/science/img/`. `tools/figures/page_numbers.py` checks the pages' derived numbers. Rules
in `planning/science-style.md`; new sources in `planning/science-sources.md`.

## For M1: corrections to files D5 may not edit

1. **Stage 0 §5, SB.CPSLO's boom at NROL-179, "N-wave 1.7 Pa".** With the full response
   removed (0.1–40 Hz) it is a 3.3 s train of distorted N-waves: the clearest has
   Δp = 1.2 Pa and τ = 0.41 s; the peaks are +1.3 and −2.0 Pa. 1.7 Pa is the largest swing
   in the 1–10 Hz band. The pages say "1 to 2 Pa" and show the waveform (`boom-waveform.png`).
2. **The Cape's late arrivals: 0.16–0.24 km/s in D13, Stage 0 finding 7 and the Launch
   Explorer guide.** Stage 0's own times give 0.16–0.29 km/s (N4.656A, 206 km, from 12 min;
   its table row says "0.28 to 0.22"). The pages say 0.16–0.29.
3. **Stage 0 §7 (and `research-coupling.md` §3): "peak 95–110 s after liftoff at the nearest
   stations, whatever their distance".** True at CI.GATR and CI.LOC; at CI.LCP and CI.NJQ
   (SDA T1TL-A) the envelope is a broad plateau peaking at 228–274 s (`launch-envelope.png`).
4. **`research-booms-fall2026.md` §3.4 calls the MBB-2 short-period.** Its metadata give a
   120 s broadband (Metrozet MBB-2, "mini broadband" in the inventory). Only the L-4C sites
   are short-period, so the "different sensors" reading is weaker than stated. The review
   added another: the low sites are 10–300 times noisier, so only their strongest booms are
   picked, which raises their median.
5. **`literature.md` entry 37 (Drob et al. 2003): "attenuation about 0.01 dB/km at 0.1 Hz".**
   No altitude is given; near the ground ISO 9613-1 gives about 4 × 10⁻⁷ dB/km at 0.1 Hz.
   The value must be for the upper atmosphere. Not used on the pages; worth a note there.
6. **`literature.md` entry 16 (Pulsipher et al.):** Crossref says 2024, the PDF 2026. The
   pages cite 2024.
7. **The Launch Explorer guide** (`docs/apps/launch-explorer.md`, "Reading the record
   section" and "Things to know") says explaining the late arrivals and the rumble's end is
   "planned for later". The science pages now explain them as far as the data allow
   ([Sound in the atmosphere], [The rocket as a sound source]): link them from the guide.
8. **The rumble's abrupt end (roadmap, "Read the flight from the seismogram"):** sound from
   MECO, at the average sound speed below 63 km (0.31 km/s), reaches the Vandenberg
   stations within about half a minute of the observed end. Partly done; the timing per
   launch still needs the trajectories.
9. **NROL-136's late arrival:** the review found that, timed from the direct boom the same
   stations recorded (up to a minute before the landing − 40 s line), the late path averages
   0.27–0.28 km/s, on the edge between stratospheric and fast thermospheric returns. The
   ascent page says "most likely a stratospheric return", not "fits". Worth a line in the
   research report.

## Decisions for Gus

- **MathJax from a CDN** (pinned): equations need a network connection. Vendoring it is
  possible (about 2 MB) if the site should work offline.
- **Page length:** six pages run 1,070–1,180 words of prose (without equations, tables,
  captions and sources) against "about 1000"; the overview has 440 and the sound page 760.
  The review's caveats added most of the excess. Cutting to 1000 would drop worked examples
  or caveats; say if it should be done anyway.

## Known gaps

- Numbers computed from D4's model ascent (two templates, no winds, may run 10 s early) are
  approximate and labeled so.
- The ascent-boom map, season figure and the two record sections can be rebuilt only where
  D4's cache exists (main folder).
- Several textbooks and older papers are cited from their records only (`science-sources.md`
  says which); every formula they support was checked another way.
- The Cape example (atmosphere page) borrows the Vandenberg droneship model ascent.
- Microbarom amplitudes rest on one site (Hawaii).
