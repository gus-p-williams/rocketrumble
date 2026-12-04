# CLAUDE.md: context for AI assistants (and new contributors)

Read this first. It says what this repo is, what has been decided, and where things stand.
Keep it current: update "Status" and "Next steps" at the end of every work session.

## What this project is

**RocketRumble**: browser apps and guides showing what rocket launches, and booster-landing
sonic booms, look like on seismometers and infrasound (pressure) sensors near **Vandenberg
Space Force Base** (California) and **Cape Canaveral / Kennedy Space Center** (Florida).

- Audience (D1): **new students joining a university research group**. The site onboards
  them. Readers know college physics, not seismology or infrasound.
- Second goal (D11): **air-to-ground coupling**: compare the BYU acoustics group's
  microphone records (PASCAL, fall 2026 Vandenberg launches) with nearby seismometers.
  Background `planning/collaboration.md`; plan `planning/research-coupling.md`.
- Modeled on the Shake project (UHSN student apps): `G:\GIT_Repo\2026_11_Shake`,
  github.com/gus-p-williams/utahshake. Its code is copied in as needed, at a recorded
  commit (D7, `planning/upstream.md`).
- Owner/lead: Gus Williams.
- Staged plan: `planning/roadmap.md`. Decision log: `planning/decisions.md`.
  Sensors: `planning/sensors.md`. Stage 0 results: `planning/stage0-report.md`.
- `planning/` is outside `docs/` on purpose: kept in git, not on the website. The repo is
  public, so it is still readable on github.com.

## Key constraints (do not violate)

1. **No Raspberry Shake data (D5).** Raspberry Shake & Boom stations (network AM) are not
   fetched, bundled or used by the apps or scripts.
2. **Open data only, cited (D2).** Stations and waveforms from FDSN data centers: SCEDC for
   network CI; NCEDC for BK, NC, PG and CE; EarthScope for the rest. Every page that shows data cites each
   network (with its DOI) and the launch list (Launch Library 2). Outside sources behind a
   claim go in a source log in `planning/` with link and access date.
3. **Launch Library 2 is rate-limited (D8, D10).** Apps never call it per visitor: the Pages
   build fetches the launch list and writes it into the site. The development server
   (`lldev.thespacedevs.com`, no limit, days behind) holds only about one year; older launches
   come from GCAT (CC-BY 4.0: cite it wherever its launches appear).
4. **Uploaded launch lists stay in the browser (D8).** Never send them to a server.
5. **Browser-only apps, desktop only (D14).** No install for the apps; Python is for checks
   and data scripts. Design and check for desktop and laptop browsers (1366 and 1093 px);
   no phone layouts.
6. **Groups, not people (D12).** The repo is public: name outside collaborators by group,
   never by person; no contact details, no student names. Files from collaborators arrive in
   `Incoming/` (git-ignored); only the managing session reads them and summarizes them in
   `planning/`. Other sessions do not read `Incoming/`. Drafts for collaborators that name
   people (proposals, letters) stay out of the repo: private Claude Docs or `Outgoing/`
   (git-ignored).

## Stack and layout (decided, D6)

- Static browser apps, plain ES modules, no build step. Third-party bundles (seisplotjs,
  Leaflet) are vendored in `docs/app/vendor/` (copied from Shake).
- Guides: MkDocs Material. The apps live inside the docs tree at `docs/app/`, so one GitHub
  Pages site serves both (`/` guides, `/app/` apps).
- Hosting: GitHub Pages via GitHub Actions (`.github/workflows/pages.yml`).
- Tests: `node --test` on pure logic modules.
- Checks, data scripts, figures and maps: Python in the conda env `rocketrumble`, defined by
  `environment.yml` (ObsPy; geopandas, cartopy, shapely and pyproj for maps, D15).
  Create it with `conda env create -f environment.yml`; after the file changes,
  `conda env update -n rocketrumble -f environment.yml`. Add new packages there, not ad hoc.
  Students use the lighter `environment-start.yml` (env `rocketrumble-start`: ObsPy,
  matplotlib, Jupyter; D19); a package the week-2 notebook needs goes in both files.
- Maps: static maps for planning, guides and proposals in Python (geopandas or cartopy, with
  public-domain Natural Earth coastlines); interactive maps in the apps with Leaflet (D15).

```
CLAUDE.md              this file
README.md, LICENSE     MIT (D3)
mkdocs.yml, requirements-docs.txt, package.json
.github/workflows/     pages.yml (tests, build guides + apps, smoke check, deploy);
                       check.yml (the same checks on pull requests, no LL2 call)
docs/
  index.md             home
  start/               Start here: the two-week onboarding path; notebooks/ (week 2, ObsPy)
  apps/                All apps (index.md) and one guide per app
  app/                 the static apps (index.html, css/, js/, vendor/, data/)
  science/             The Science
  stations/            Stations and data (networks, sensors, credits)
  developers/          architecture, data sources, adding an app
planning/              roadmap, decisions, sensors, Stage 0 report, source logs (not on site)
  reviews/             outside reviews (Codex sessions R2-R4); M1 checks the findings before acting
tests/                 node --test (316 tests after the app fixes)
tools/
  serve.mjs            local server for docs/ (apps only, no MkDocs build)
  site-check.mjs       every page in headless Chrome at desktop widths (needs tools/check/ npm install)
  smoke-check.mjs      `npm run smoke -- site` after `mkdocs build`: viewers, keyboard paths,
                       equations drawn; fails on any LL2 or data-center request (runs before deploy)
  start/               the Start here path: reference_picks.py (answer-key numbers),
                       check_notebook.py (runs the week-2 notebook), screenshots.mjs
  launches/            fetch-recent.mjs: recent launches from LL2 at build time (D8)
  samples/             make_sample.py: the offline samples in docs/app/data/samples/ (D13);
                       make_day_sample.py: the sample days in docs/app/data/day-samples/
  stage0/              Stage 0 checks (Python): inventory, launches, proof of concept,
                       envelopes, coupling
  research/            research-track checks (Python): the coastal corridor, ascent booms,
                       approximate trajectories (D11)
  maps/                basemap.py: the shared base for static maps (D15)
  figures/             the science pages' figures and page_numbers.py (D17)
```

## Environment notes

- Gus's machine: Windows 11, Anaconda. MkDocs is in the base Anaconda env
  (`C:\Users\williagp\anaconda3\Scripts\mkdocs.exe`); Node 24.
- Inkscape 1.4.4 (`C:\Program Files\Inkscape\bin\inkscape.exe`): render SVG figures to PNG
  to look at them (`--export-type=png`). Figures are still made by scripts (D17), not by hand.
- Git for Windows; GitHub CLI at `C:\Program Files\GitHub CLI\gh.exe`, signed in as
  gus-p-williams. If a push asks for credentials, push with
  `git -c credential.helper= -c "credential.helper=!'C:/Program Files/GitHub CLI/gh.exe' auth git-credential" push`.
- GitHub: https://github.com/gus-p-williams/rocketrumble (public). Site:
  https://gus-p-williams.github.io/rocketrumble/ (Pages source: GitHub Actions).
- Local repo path: `G:\GIT_Repo\2026_11_RocketRumble`.

## Working conventions (from Shake)

- Commit by path (`git commit -- <paths>`), never `git add -A`.
- Before pushing `main`: `npm test`, `mkdocs build --strict`, `npm run smoke -- site` (D18).
- US spelling. Decision numbers: the next free number when the entry lands.

### Sessions (Gus, 2026-11-30)

- **One managing session (M) at a time.** It plans, writes the prompts for other sessions,
  reviews their work, integrates it and keeps this file current. It stays the manager until
  it tells Gus to start a new managing session (and writes that session's prompt).
- **Work goes to other sessions to keep the manager's context small.** The manager gives Gus
  a ready-to-paste prompt; Gus starts the session. Small mechanical jobs (a script, a
  lookup) may instead run as background subagents of the manager, which are not registered.
- **Every session prompt tells the session to use subagents where that saves tokens or
  time** (Gus, 2026-11-30): independent jobs in parallel, wide searches, bulk downloads.
- **Every session has an ID `<letter><number>-<name>`**, and its prompt's first line is "You
  are session <ID>." Sessions start their reports with their ID. Letters: **M** managing,
  **P** planning documents (`planning/` only), **D** development, **R** read-only review.
  Each letter is numbered separately from 1 (M1, P1, D1, R1, …); numbers are never reused.
- Sessions in this folder stay on `main`, edit only their own files and commit by path.
  Code work that runs alongside other sessions gets its own worktree
  `G:\GIT_Repo\2026_11_RocketRumble-<short name>` and branch; the manager merges it.

| ID | Job | Where | Status |
| --- | --- | --- | --- |
| M1-master | Plan, set up the repo, run Stage 0, write prompts, review, integrate | main | active |
| P1-coupling-proposal | A short research proposal asking the BYU acoustics group to share PASCAL data (`Outgoing/coupling-proposal.md` and `.docx`, built with Shake's `tools/planning-docx/md_to_docx.py`); behind it, the literature log and the research plan (D11) | main folder: `planning/literature.md`, `planning/research-coupling.md` | proposal drafted (private Claude Doc, master; `.docx` in `Outgoing/`); literature log and research plan committed (ccab34a, f87dd95, a9f2b85, 1a0dae6); proposal has both figures (record section; corridor map, 6083d3e) and a Methods subsection for the corridor; research plan updated with D4's ascent-boom results (94a74b0); corrections from the science review (a406a17); reactivated 2026-12-02 for the SB.CPSLO benchmark: research plan updated, provisional (7a2da16), two preliminary sentences in the proposal, both `.docx` re-exported; Gus finishing the proposal |
| P2-coupling-update | The SB.CPSLO benchmark (preliminary) into the research plan and the proposal | main folder: `planning/research-coupling.md`; the proposal in its private Claude Doc and `Outgoing/` | not used: P1 was reactivated instead (2026-12-02) |
| D5-science-pages | Stage 3: the science pages (eight pages, equations, cartoons, figures from scripts in `tools/figures/`) | worktree `-science`, branch `science` | done; merged 2026-12-02 (103a97a: b37fb18 to 2e8f12c, one fix round); worktree removed |
| R1-science-review | Read-only review of D5's pages: physics, numbers, clarity, figures | worktree `-science` (read only) | done 2026-12-02: review (`planning/reviews/R1-science-review.md`) and a check of the fixes |
| R2-codex-science | Codex: adversarial review of the science branch (math, numbers, consistency, organization, wordiness), alongside R1 | main folder (reads the `-science` worktree); writes `planning/reviews/R2-codex-science.md` only | done 2026-12-01: no must-fix, five should-fix or minor; MathJax not rendered (no network) |
| R3-codex-apps | Codex: adversarial review of the three apps' interface and GUI (offline samples, 1366 and 1093 px) and their guides | main folder; writes `planning/reviews/R3-codex-apps.md` only | done 2026-12-01: no must-fix, eight findings (keyboard access, a map click that does nothing, URL state); no live data (no network) |
| R4-codex-project | Codex: review of the whole project (what is good, missing, needs more or less work), after the science merge | main folder; writes `planning/reviews/R4-codex-project.md` only | done 2026-12-01: 22 findings, 10 ranked next steps (Start here path first) |
| D6-start-here | Start here: the two-week onboarding path (a guided first launch, comparisons across the samples, a week-two ObsPy notebook), D16 | worktree `-start`, branch `start` | done; merged 2026-12-02 (2e7de1a: 0aa6049 to f02c489; screenshots remade after D7, f8a520d); worktree removed; notes `planning/start-notes.md` |
| D7-app-fixes | Fixes to the three apps from R3 and R4 (keyboard, sample links, URL state, calibration labels, spectrogram color scale), a browser check in CI, license and citation gaps, D16 | worktree `-appfix`, branch `appfix` | done; merged 2026-12-02 (5557ab8: 95cb953 to 44ca90f); worktree removed; notes `planning/appfix-notes.md` |
| R5-claude-recheck | Re-check of the fixed apps (R3, R4 items) and the Start here path as a new student uses it; R6's prompt, run in Claude by mistake and kept | main folder; writes `planning/reviews/R5-claude-recheck.md` only | done 2026-12-02 (7229fad): 1 must-fix (the boom marker called "the earliest"), 6 should-fix |
| R6-codex-recheck | Codex, network on: the same re-check (the reviewer that did not write the code) | main folder; writes `planning/reviews/R6-codex-recheck.md` only | done 2026-12-02 (956afed; saved as R5-codex-recheck.md, renamed): 0 must-fix, 4 should-fix; all R3/R4 items fixed or partly |
| D9-path-fixes | The fix round before the student test: R5, R6, the app items left in `planning/start-notes.md`, the hour-seam stripe, a lighter student environment (D16) | worktree `-pathfix`, branch `pathfix` | done; merged 2026-12-02 (d2ef5ed: 602dc58 to 9f6af46); worktree removed; notes `planning/pathfix-notes.md` |
| D10-flight-figures | Two labeled figures of the climb (Gus, 2026-12-02): the flight in side view on the rocket-source page; the ascent to scale with Mach cones and boom rays on the ascent-booms page | worktree `-flight`, branch `flight` | done; merged 2026-12-02 (8c25295: 02a497c, e0a03f0); worktree removed; two table nits for the next science edit (`planning/flight-figures-notes.md`) |
| R7-codex-benchmark | Codex, network on: adversarial review of D8's SB.CPSLO benchmark (method, numbers, the 10 Hz peak: site or instrument), before its numbers reach the science pages and the proposal | main folder; writes `planning/reviews/R7-codex-benchmark.md` only | done 2026-12-02 (8ac67a8): 3 must-fix (no independent reproduction, thresholds tuned on the same sample, the 10 Hz peak not yet site amplification), 4 should-fix; check of the fix round: reproduced (abef2be, written into the benchmark file) |
| D8-cpslo-benchmark | Research: SB.CPSLO as an open benchmark for the coupling method (pressure against ground motion across known launches, full response removed, noise, uncertainty), D16 | main folder: `tools/research/`, `planning/cpslo-benchmark.md`, `planning/img/research/` | done 2026-12-02 (f62f6a3): v/p 0.94 µm/s per Pa at 1–10 Hz (22 booms), displacement 30 nm per Pa ±11 %; R7 fix round done (a5a3e32): reruns byte-identical, recomputed independently (6 and 4 launches), thresholds swept; preliminary, one station; the 10 Hz peak a measurement, cause open |
| D3-stage2-viewer | Stage 2: Station Day Viewer (port of Shake's School Shake Viewer), plus the LL2 partial-fetch fix | worktree `-stage2`, branch `stage2` | done; merged 2026-12-01 (9a5a1c8: c499e6e LL2 fix, then 70e4c40 to a91f22d); worktree removed |
| D4-research-booms | Research track: what the corridor seismometers record at the fall 2026 launches beyond the LZ-4 booms (ascent booms in Ventura County, the late arrival at NROL-136), first approximate trajectories, a shared map base | main folder: `tools/research/`, `tools/maps/`, `planning/research-booms-fall2026.md`, `planning/img/research/` | done 2026-12-01 (a2e1184, aada637, dda7696, b3e15ab, 37beab9; pushed); reviewed by M1; its plan updates go to P1 |
| D2-stage1-apps | Stage 1: Launch List and Launch Explorer, seven samples, guides, tests (D13) | worktree `-stage1`, branch `stage1` | done; merged 2026-11-30 (1f44097, follow-ups c122134); worktree removed; the LL2 partial-fetch fix moved to D3 |
| D1-stage0-proof | Stage 0 proof of concept: record sections for recent launches at both sites and a 2019 Falcon Heavy at the pads; a go/no-go recommendation (report sections 5–6) | main folder: `tools/stage0/proof.py`, `planning/img/stage0/`, `planning/stage0-report.md` §5–6 | done 2026-11-30 (9e613c2, 808947c): recommends go; reviewed by M1 |

## Status

- 2026-11-30: Plan agreed (audience, public repo, MIT, Vandenberg and the Cape, no Raspberry
  Shake: D1–D9). Repo created with the planning files and the site skeleton. Stage 0 checks
  started: all three FDSN data centers and LL2 allow browser requests (CORS `*`); GCAT does not.
- 2026-11-30 (later): **Stage 0 done: go (D13).** Inventory (`planning/sensors.md`), launch
  history (D10), proof of concept (D1-stage0-proof): launches and booster booms are clear on
  Vandenberg's seismic stations and SB.CPSLO; at the Cape, pressure sensors 98–211 km away
  saw three of five launches. Second goal added: air-to-ground coupling with the BYU
  acoustics group (D11, D12); P1-coupling-proposal running.
- 2026-11-30 (later): **Stage 1 merged** (D2-stage1-apps, 1f44097): Launch List (151 recent
  launches from LL2 plus 7 samples; uploads in three formats, browser only) and Launch
  Explorer (map, record section, sound lines and boom markers, spectrogram, listen,
  coupling panel, credits). Seven samples, 9.4 MB. Pages builds fetch recent launches (at
  most 3 LL2 requests) and rebuild daily. `npm test` 162; desktop-only site check (D14).
  Proposal to the acoustics group drafted (private Claude Doc, `.docx` in `Outgoing/`).
- 2026-12-01: **Research: ascent booms** (D4-research-booms,
  `planning/research-booms-fall2026.md`). The corridor seismometers recorded an ascent boom
  at 14 of the 15 Falcon 9 launches from 09-20 on (7 to 24 stations, 79 to 163 km), and none
  before; the upper winds turned westerly then. NROL-136's late arrival is most likely the
  flyback boom returned from the stratosphere. Low coastal sites shake 2 to 10 times more
  than hill sites at the same boom (H1; corrected after the science review). A windless trajectory model puts no boom on land.
  Shared map base `tools/maps/basemap.py`.
- 2026-12-01 (later): **Stage 2 merged** (D3-stage2-viewer, 9a5a1c8): Station Day Viewer
  (one channel, one UTC day: helicorder, launch flags with sound and boom marks, zoom with
  spectrogram and Listen, hourly noise, the user's own marks, CSV out; ways in from the
  Launch List and the Explorer). Two sample days, 6.1 MB, stored at reduced rates. The LL2
  build fetch now keeps the pages that came back. `npm test` 250. Proposal: Methods
  subsection added; Gus is finishing it.
- 2026-12-02: **Stage 3's science pages merged** (D5-science-pages, 103a97a): eight pages from
  rocket to record, with equations (MathJax, D17), 25 figures from `tools/figures/`, a source
  log and a number check. Reviewed by R1 and two Codex sessions (R2 science, R4 the whole
  project; R3 reviewed the apps); one fix round. Planning reports corrected from the reviews
  (b31ca1b, a406a17). D16: the onboarding path and the app fixes next; new breadth waits.
- 2026-12-02 (later): **Start here and the app fixes merged** (D16). D6-start-here (2e7de1a):
  five pages (how the group works; a first launch with two picks checked against expected
  times; comparisons with a missing channel, a nondetection and a noisy arrival; the data in
  Python) and a week-two ObsPy notebook (part A offline, part B live with full response
  removal), run by `tools/start/check_notebook.py`; a fresh-eyes subagent finished the path.
  D7-app-fixes (5557ab8): every R3 and R4 item in scope (keyboard, view state in the
  address, sample days linked, approximate units labeled, dB color bars and one scale all day,
  stale-list warning, export credits, license notices); `npm test` 316; a browser smoke check
  (51 checks, equations drawn) now gates each deploy (D18).
- 2026-12-02 (evening): **The path is ready for a student** (D9-path-fixes, d2ef5ed): every
  re-check finding (R5, R6) fixed; the boom marker is a prediction, not "the earliest";
  UTC in the Explorer's readout; marks are picks (0.1 s, ±, channel, unit, band); the
  hour-seam stripe fixed (requests start 1 s early); a lighter student environment (D19,
  0.83 GB). `npm test` 351, smoke check 67. Two figures of the climb on the science pages
  (D10, 8c25295). **SB.CPSLO benchmark** (D8, f62f6a3): about 30 nm of displacement per
  pascal across 22 booms; R7 asks that it stay preliminary until it is reproduced
  independently and its thresholds tested; D8 is doing that fix round.
- 2026-12-02 (night): the benchmark is in the research plan and the proposal, preliminary
  (P1, 7a2da16). Day Viewer marks fixed (found by Gus; 7d21d3b): each is its symbol alone on
  its own line, and a click selects it (the liftoff flag had read as half an hour late).
  `npm test` 355. The ascent-boom report has numbered captions and a figure appendix
  (3e16bd1), and its text now matches its figures (25–32 km winds, 6637323). Word exports run
  in the `rocketrumble` env (python-docx, pandoc) and are written to `Outgoing/` only, never
  left attached to a Claude Doc (Gus).
- 2026-12-03: the Stage 0 report (8c86260) and the SB.CPSLO benchmark (ca84b06) show every
  figure where it is discussed, not as links; the benchmark's 34-panel check figure is an
  appendix. Word copies of both, and of the proposal (typos fixed), are in `Outgoing/` (Gus:
  planning reports show their figures in place).

## Next steps

1. **The acceptance test (D16):** a new student follows the Start here path without help,
   on a fresh computer, and reports what was unclear and how long each step took (Gus).
2. **Research:** the SB.CPSLO benchmark is done and carried as preliminary everywhere: the
   science pages (827e549), the research plan (7a2da16) and the proposal (P1). Next: an
   independent check of the corridor picks; coupling against rain at SB.CPSLO (H2).
   Postponed: new app features, more sites, a full season of ray
   tracing. The Start pages keep "the group's usual channel" for questions and hand-ins
   (Gus, 2026-12-02). Gus judges that the oregondsp notice and source link meet the LGPL
   (`docs/app/vendor/THIRD_PARTY_LICENSES.txt`; 2026-12-02). Release **v0.1** (first
   student-ready version) published 2026-12-02 at 903f497; it also ends the theme's 404.
3. Open from Stage 0:
   - For Gus: ask EarthScope (or 1R's principal investigator) whether 1R's pad microphones,
     including S39A1 to S39A3 at pad 39A in 2022, were archived. EarthScope returns no data.
   - Watch the new 1R Kennedy Space Center Seismo-Acoustic Network (2026 to 2027).
4. Research track (D11): proposal drafted (P1-coupling-proposal; Gus revising, then sends
   it); plan in `planning/research-coupling.md`. Corridor check done
   (`planning/corridor-check.md`, map `planning/img/research/corridor-map.png`): 49
   seismometers between Santa Maria and Oxnard, 43 with data at all 19 fall launches; LZ-4
   booms seen at 27-39 of them, out to about 160 km in Ventura County; pilot short list of
   11. For Gus:
   ask the BYU acoustics group for the launches PASCAL measured, microphone locations and
   what data can be shared; ask what "QUIETBASE" is; confirm whether PASCAL is the network
   behind Vandenberg's ECOBOOM monitoring. Points and figures for the first meeting:
   `planning/research-booms-fall2026.md` §6 and §8.
