# Notes for M1: D10-flight-figures (2026-12-02)

Two labeled figures of the climb (Gus, 2026-12-02), on branch `flight`.

## What was added

- `tools/figures/flight_figures.py`: makes both SVGs (D17 style: text as paths, white
  background, the apps' colors; re-running gives the same bytes). Command:
  `C:\Users\williagp\anaconda3\envs\rocketrumble\python.exe tools/figures/flight_figures.py [name ...]`.
  Input: `tools/research/data/trajectories.json` only (D4's model). The run checks every
  label against the pages' tables and fails before saving if one disagrees.
- `docs/science/img/flight-side-view.svg` (125 KB), in rocket-source.md, "The flight", after
  the table's note. Both flights in side view, height against downrange distance at equal
  scales. **To scale (model):** the ascents to MECO, the second stages to T+184 and 202 s,
  Mach 1, Max-Q (LL2 time, model position, as the table), MECO, and where the loudest sound
  was sent (41.2 to 62.7 s on SDA T1TL-A's track, page_numbers.py `peak_te`; the page's "40 to
  65 s, 4 to 10 km up"). **Sketched:** the boosters after separation (vacuum coasts and
  constant-acceleration burns with chosen speeds; event times from LL2; the apogee is about
  130 km only because of the chosen speeds). The caption says so. The droneship booster's
  later events are listed in a label; its landing "about 570 km downrange" is LL2's 574 km.
- `docs/science/img/ascent-boom-angles.svg` (111 KB), in ascent-booms.md, "Where the booms
  go", after the paragraph that follows the δ equation. The two model ascents to MECO at
  equal scales; at each table point the rocket's direction (γ), the Mach cone (μ) and the ray
  below the track (δ, or "up"); an inset draws the worked example (T+106 s). Each drawn ray
  angle and γ is within 0.5° of the table (largest: γ 64.55° against 65 at T+94 s); the drawn
  track's slope is within 0.6° of γ.
- `tools/figures/page_numbers.py`: one row, `l_ds_km` (rocket-source: "about 570 km
  downrange" in the new alt text). All 400 values pass.
- Page text: only the two figure blocks; no sentence added, no number changed.

## For M1

- ascent-booms.md's table says "Droneship (Starlink 15-25)", but page_numbers.py computes
  those rows from USSF-432 (`2026-11-07T0048`). The two launches share one model ascent
  (template, MECO 146 s, azimuth 158°), so the numbers are identical; the new figure uses
  Starlink 15-25. Harmless; not changed here (D9 may edit page_numbers.py).
- Merge note: page_numbers.py has two small additions (one computed value, one row) next to
  the rocket-source table rows.

## Checks

`python tools/figures/flight_figures.py` (all label checks OK); `page_numbers.py` (400 of 400);
`mkdocs build --strict`; `node tools/site-check.mjs site` (27 pages at 1366 and 1093 px, no
problems); `npm run smoke -- site` (51 of 51). Screenshots at 1093 and 1366 px in light and
dark mode: both figures load (shown at 688–700 px) and read on the white figure background.

## Independent check

A subagent given only the two pages and PNG renders of the figures found no must-fix. Every
time, height and δ matched the tables. It measured equal scales on both axes (figure 1:
9.51 px/km; figure 2: 11.73 px/km, both panels) and each ray within 1.3° of a right angle to
its cone line. Fixed:
- Figure 1's first 12 km (should-fix): too crowded at 700 px, with overlapping markers. Added
  an inset enlarged about 3×; the two flights' markers are now distinct (teal open, purple
  filled).
- Figure 1's caption said "the model's second stages", but the page says the model is cut at
  MECO. Now: "from the same model for about a minute after MECO".
- Max-Q is labeled with Launch Library 2's time.
- The 570 km is sourced to Launch Library 2 in the caption.
- The caption says the booster falls engines first.
- The legend is shortened, so the dashed path no longer crosses it.
- Figure 2: the T+106 s label moved off its circle; "Mach 2.9" is darker; the alt text now
  says that at Mach 1 the cone is nearly one line.

Kept as drawn:
- The up-rays: at Mach 1.001 the ray is at γ + μ − 90° = 71° and 75°, as drawn; the checker
  expected γ.
- The booster sketch running beside the second stage just after separation: the two do fly
  together then.

Page-level, for M1 (not changed here):
- SDA T1TL-A's Mach 1 is T+55 s in rocket-source.md's table but T+54.5 s in
  ascent-booms.md's.
- ascent-booms.md's δ = 30° at T+120 s comes from unrounded values (29.7°). Worked by hand
  from the table's γ 45° and Mach 3.7, it comes out at 29°.
