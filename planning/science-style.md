# Style sheet: the science pages (Stage 3)

For everyone writing `docs/science/` or its figures (session D5-science-pages and its
subagents; later edits too). Readers: new students in the research group, who know college
physics but not seismology or infrasound (D1). They read on desktop browsers (D14).

## Voice

- Quantitative, concise, direct. Short sentences, plain words, active voice. Say what is
  known, then how well.
- US spelling. No hype ("amazing", "incredibly"), no filler ("it is important to note").
- One idea per paragraph; three to five lines each. Lists for parallel items.
- Our own results are labeled as ours and point to their report: "Stage 0 found …",
  "In fall 2026 the corridor seismometers recorded … (exploratory)".
- Groups, not people (D12): "the BYU acoustics group". Published papers are cited normally,
  with authors, in the source list.
- Nothing about the acoustics group's unpublished data. No Raspberry Shake (D5).
- Don't repeat the app guides: link to them ([Reading the record section](../apps/launch-explorer.md#reading-the-record-section),
  [Reading a day](../apps/station-day-viewer.md#reading-a-day), [Stations and data](../stations/index.md)).

## Page template

```markdown
# Title

!!! abstract "In short"
    Two or three lines with the key numbers.

Intro paragraph (what this page answers and why it matters for our records).

## Section …          (sentence case, short)

## See it yourself

- [SDA T1TL-A in the Launch Explorer](../app/launch-explorer/index.html?sample=sda-t1tl-a):
  what to look at, in one line.

## Sources

1. Author, A. and Author, B. (2026). Title. *Journal* vol(issue), pages.
   [doi:10.xxxx/yyyy](https://doi.org/10.xxxx/yyyy)
```

- About 1000 words at most per page, excluding equations, tables, captions and sources;
  the overview about 500.
- Citations in the text: bracketed numbers, `[3]` or `[3, 5]`, matching the page's own
  numbered source list. Our planning reports are sources too: link them on GitHub,
  `https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage0-report.md`,
  with the section.
- Never start a line with a citation followed by a colon (`[4]: …`): Markdown reads it as
  a link definition and drops the line. Raw `<a href>` in captions: use Markdown links
  instead (the captions are `markdown="span"`).
- Cross-links between science pages: relative, `[Sonic booms](sonic-booms.md#the-n-wave)`.
  Anchors must exist (`mkdocs build --strict` checks them).
- App deep links (offline samples only, so no data center is called):
  Launch Explorer `../app/launch-explorer/index.html?sample=<slug>`; Station Day Viewer
  `../app/day-viewer/index.html?sample=<slug>`. Slugs: sda-t1tl-a, nrol-179,
  starlink-17-45, crew-12, fh-stp-2, fh-roman, artemis-ii (explorer); sda-t1tl-a, fh-roman
  (day viewer).

## Equations

- MathJax via `pymdownx.arithmatex` (generic). Inline `$c = 343$ m/s`; display:

```markdown
$$
c = \sqrt{\frac{\gamma R T}{M_\mathrm{air}}}
$$
```

  with a blank line before and after the `$$` block. Units go outside the math in text
  ("343 m/s") and as `\,\mathrm{m/s}` inside it.
- After each display equation: a "where" sentence naming each symbol with its unit, then
  **one worked number with our values** (e.g. "At 15 °C: $c$ = 340 m/s."). Check the units
  of every equation and say so in your notes.
- Keep display equations short enough for a 700 px column.

## Notation (the same on every page)

| Symbol | Meaning | Unit |
| --- | --- | --- |
| $p$ | acoustic pressure (overpressure), the change from ambient | Pa |
| $p_0$ | ambient air pressure | Pa |
| $L$ | sound pressure level, re 20 µPa | dB |
| $f$, $\omega = 2\pi f$, $\lambda$ | frequency, angular frequency, wavelength | Hz, rad/s, m |
| $c$ | speed of sound in still air | m/s or km/s |
| $u$, $\hat{n}$ | wind velocity; unit vector along the sound's path | m/s |
| $c_\mathrm{eff} = c + \mathbf{u}\cdot\hat{n}$ | effective sound speed | m/s |
| $T$ | temperature | K |
| $\gamma$, $R$, $M_\mathrm{air}$ | heat-capacity ratio (1.40), gas constant (8.314 J/(mol K)), molar mass of air (0.028964 kg/mol) | |
| $M$ | Mach number $v/c$ | – |
| $\mu$ | Mach angle, $\sin\mu = 1/M$ | ° |
| $\Delta p$, $\tau$ | N-wave peak overpressure, N-wave duration | Pa, s |
| $c_\mathrm{app}$ | apparent (trace) speed of an air wave along the ground | m/s |
| $\alpha$, $\beta$, $c_R$ | P-, S- and Rayleigh-wave speeds in the ground | m/s |
| $\rho$, $\nu$, $G = \rho\beta^2$ | density, Poisson's ratio, shear modulus (seismologists often write $\mu$; here $\mu$ is the Mach angle) | kg/m³, –, Pa |
| $v_z$ | vertical ground velocity | m/s, µm/s |
| $\dot m$, $v_e$, $\eta$ | propellant mass flow, exhaust speed, acoustic efficiency | kg/s, m/s, – |
| $W$ | acoustic power | W |
| $a(f)$ | atmospheric absorption | dB/km |

## Units and numbers

- SI. Sound and wave speeds in km/s when they compare with the apps (0.34 km/s), m/s
  otherwise; winds in m/s. Pressure in Pa (psf only in brackets when a source uses it).
  Ground velocity in µm/s; coupling in "µm/s per Pa". Distances in km. Frequencies in Hz.
- Times after liftoff: "95 s after liftoff" in prose, "T+95 s" in tables and figures;
  T0 is liftoff.
- Two significant figures unless the source gives more and it matters. Ranges: "0.4 to 1.6
  µm/s per Pa" in sentences, "0.4–1.6" in tables and bands ("1–10 Hz").
- The apps' numbers are the reference and the pages must agree with them: sound from the
  pad at 0.34 km/s (also 0.31 and 0.28 km/s lines); boom marker landing − 40 s +
  d / 0.34 km/s, d from the landing zone (`docs/app/js/lib/launch.js`, `day-flags.js`).
- Station names: network.station, channel when it matters ("SB.CPSLO HDF", "CI.LOC HHZ").

## Figures

- Made by scripts in `tools/figures/` (re-runnable, docstrings say how), never by hand:
  `science_figures.py` (data and computed figures, PNG), `science_cartoons.py` (schematics,
  SVG), both on `tools/figures/style.py`. Output: `docs/science/img/`, lower-case
  hyphenated names.
- PNG at about twice display width (1400 px for a full-width figure, 7 in at 200 dpi).
  SVG with text as paths. White backgrounds (the site has a dark mode). Total for all
  figures about 5 MB.
- Colors from `docs/app/css/app.css`: pressure blue `#1d4ed8`, seismic brown `#9a3412`,
  accent orange `#c2410c`, text `#111827`, muted `#5b6472`, grid `#e8ebef`; plus the
  module's neutral set. Pressure is always blue and ground motion always brown.
- Fonts: the module's sizes (10 pt labels, 9 pt ticks at 7 in width), so text reads at
  about 13 px on screen.
- In the page:

```markdown
<figure markdown="span">
  ![Alt text: what the figure shows, for someone who cannot see it.](img/name.png){ width="700" }
  <figcaption markdown="span">Caption: what to see first, then the details. Data: networks (with DOI) and sources.</figcaption>
</figure>
```

- Every figure has alt text. Captions of data figures name the networks and the launch
  source, as the app pages do. Computed figures say what model they use.

## Sources

- Every number and equation traces to a source: `planning/literature.md` entries, a
  standard textbook, our planning reports, or a new source logged in
  `planning/science-sources.md` (link and access date).
- Mark what is exploratory (D4's ascent-boom findings) as exploratory.
