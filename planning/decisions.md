# Decision log

Newest first. Each entry: date, decision, why, consequences. Numbers are never reused.

## 2026-12-02

**D19. A separate, lighter Python environment for students.** Gus, 2026-12-02, on the
re-checks (R5-09). The Start here notebook needs only ObsPy, matplotlib and Jupyter; the
project env `rocketrumble` (`environment.yml`, about 2.5 GB) also carries the mapping stack
(D15). Students install `environment-start.yml` for week 2; project work keeps
`environment.yml`, and packages the notebook needs go in both.

**D18. A browser smoke check gates every deploy.** From D7-app-fixes (R4 P-16), after a
MathJax setting left every equation blank while the layout checks passed.
`tools/smoke-check.mjs` loads the built site in headless Chrome at 1366 and 1093 px: one
sample in each viewer, the path Launch List → Launch Explorer → Station Day Viewer offline,
the keyboard paths, the map with its tiles blocked, and a science page with its equations
actually drawn (MathJax's glyph styles present). It fails on any request to LL2 or a data
center. It runs in `pages.yml` before the deploy, and in `check.yml` on pull requests.
Sessions merge locally and M1 pushes `main`, so the deploy is the gate: run
`npm run smoke -- site` after `mkdocs build` before pushing. It needs cdn.jsdelivr.net
(MathJax), so a CDN outage stops a deploy; kept, since blank equations are worth stopping
for. The settings D7 chose (a list is stale after 3 days; the whole-day color scale; when
amplitudes count as approximate; citing networks without a DOI) are in
`planning/appfix-notes.md`.

**D17. Science pages: equations by MathJax, figures by scripts.** Stage 3 (D5-science-pages,
merged 2026-12-02). Equations are LaTeX, rendered in the browser by MathJax 3 through
`pymdownx.arithmatex` (generic mode), as the Material for MkDocs docs recommend. MathJax
loads from jsDelivr at a pinned version (3.2.2), settings in `docs/javascripts/mathjax.js`;
it is not vendored (about 2 MB, guides only). If the CDN fails, the pages keep working and
show a notice where equations would be. Figures come from re-runnable Python scripts in
`tools/figures/` on one style module (`style.py`): data figures as PNG at about twice display
width, schematics as SVG with text as paths, white backgrounds (the site has a dark mode),
the apps' pressure and seismic colors; outputs committed in `docs/science/img/`. Four figures
need the git-ignored research cache (`ascent_figures.py --cache`). `tools/figures/page_numbers.py`
recomputes the pages' derived numbers and finds each in the page text. Rules in
`planning/science-style.md`; sources in `planning/science-sources.md`. Author names stay in
the text for published methods and models; the acoustics group's members are cited by
number or as the group (D12).

## 2026-12-01

**D16. After Stage 3: the onboarding path first, then fixes; new breadth waits.** Gus,
2026-12-01, on the whole-project review (`planning/reviews/R4-codex-project.md`). Once the
science pages merge, two sessions run in parallel: the Start here path (a guided first
launch, comparisons across the samples, a week-two ObsPy notebook; accepted when a new
student finishes it without help) and the app fixes (the apps review R3 and R4's P-01 to
P-04, a browser check before deploy, a stale-list warning, license and citation gaps, the
Stage 2 follow-ups). Research next: SB.CPSLO as an open benchmark for the coupling method
while the acoustics group's data are pending, then an independent check of the corridor
picks. Postponed until a student has completed the path and the pilot has a paired
measurement: new app features (PSD percentiles dropped), more launch sites, broader
historical data, automatic detection at scale, and a full season of ray tracing. Why: the
apps and science pages can already teach a first launch; the gap is the path through them.
Reviews are scaled to the change: independent review for science claims and releases, not
for small edits.

## 2026-11-30

**D15. Maps are part of the project's toolset; the Python env is defined in the repo.** The
project will make many maps: stations, flight paths, boom extents (Gus, 2026-11-30). Static
maps (planning, guides, proposals) are made in Python with geopandas or cartopy and
public-domain Natural Earth coastlines. The apps' interactive maps use Leaflet (from Shake).
The `rocketrumble` conda env is defined by `environment.yml` in the repo, with the mapping
stack, and new packages go there. Installing what the project needs is fine. Later: a shared
map module, so all static maps share one base (coast, pads, towns, scale).

**D14. Desktop web browsers only; no phone layouts.** The apps and guides are designed and
checked for web browsers on desktop and laptop screens (Gus, 2026-11-30). No work goes into
phone-width layouts, and the site check runs at desktop widths only (1366 and 1093 px). Unlike
Shake, which checks 390 px for phones.

**D13. Stage 0 says go; Stage 1's samples and scope.** Gus, 2026-11-30, on D1-stage0-proof's
recommendation (`planning/stage0-report.md` sections 5–6).
- **Go.** Vandenberg: every launch and every booster boom is clear on six open seismic
  stations 13–59 km away, and on SB.CPSLO's pressure sensor at 75 km. Cape: there is no open
  seismometer near the pads today, so the scope there is **pressure first, and not every
  launch is seen** (three of five launches were seen, 98–211 km away).
- **Seven offline samples for Stage 1:** SDA T1TL-A, NROL-179, Starlink 17-45 (droneship,
  no boom), Crew-12, Falcon Heavy STP-2 (2019, with network 1R's pad seismometers; T0 taken
  from them, GCAT gives only the minute), Falcon Heavy Nancy Grace Roman, and Artemis II, a
  big launch the far stations did not see (the atmosphere matters).
- **Boom markers** use landing − 40 s + distance / 0.34 km/s: the boom is made during the
  booster's supersonic descent, before touchdown.
- **Late arrivals at far stations are shown, not explained, for now.** Their slow apparent
  speeds (0.16–0.24 km/s) come from sound made high up and downrange and bent by the
  atmosphere; explaining them needs rocket trajectories and an atmosphere model. The app
  and guide say so, and the work is planned for later (roadmap, Stage 3).
  Correction (2026-12-01): the Cape's late arrivals run 0.16–0.29 km/s, not 0.16–0.24
  (R1-science-review).

**D12. The public repo names groups, not people; outside files stay in `Incoming/`.** Files in
this repo name outside collaborators by group (for example "the BYU acoustics group"), never
by person, and carry no contact details and no student names (Gus, 2026-11-30). Emails,
spreadsheets and other files from collaborators go in `Incoming/`, which git ignores. The
managing session reads them, summarizes what the project needs in `planning/` under this
rule, and copies data in only when its source and terms are known. Drafts written for
collaborators that name them (letters, proposals) are kept out of the repo: private Claude
Docs, or the git-ignored `Outgoing/` folder.

**D11. Second goal: air-to-ground coupling, with the BYU acoustics group's microphones.**
Besides onboarding students (D1), the project studies how a launch's sound (ascent noise and
booster sonic booms) shakes the ground near Vandenberg (Gus, 2026-11-30). The BYU acoustics
group (PASCAL) measured almost every Falcon 9 launch from Vandenberg in fall 2026 at
microphones from Santa Maria to Oxnard. Comparing its calibrated pressure records with
nearby seismometers asks how much the coupling varies with the site and with the ground's
state (recent rain, for example), which the acoustics group names as the reason seismic
records are hard to turn into sound levels. Background: `planning/collaboration.md`.
Plan: `planning/research-coupling.md`; a short proposal to the acoustics group asking it to
share PASCAL data is kept outside the repo (D12) (session P1-coupling-proposal).

**D10. Launch history before the last year comes from GCAT (amends D8).** The LL2
development server holds only a rolling window of about one year (its oldest launch on
2026-11-30 was 2025-11-30), and the production server allows about 15 requests an hour. So
the history from 2016 is built by `tools/stage0/launches.py`:
- before the window: GCAT's launch list (times, pads, vehicles);
- booster landings on land at LZ-1, LZ-2, LZ-4 and LZ-40: LL2 production's landings
  endpoint;
- the last year: LL2 in full.

The apps read the result as a static file of ours, so GCAT needing scripts (no CORS) does not
matter. GCAT is CC-BY 4.0: every page or file that carries GCAT-derived launches cites "data
from GCAT (J. McDowell, planet4589.org/space/gcat)". LL2's terms ask users not to forward its
data "without adding value" and encourage attribution; we cite it anyway. Details:
`planning/launch-sources.md`.

**The history need not be comprehensive for now (Gus, 2026-11-30).** The recent year from
LL2 is what matters; the GCAT part stays as built but is not extended or cleaned up (for
example the USSF-259 time difference). Stage 0 and Stage 1 work from recent launches.

**D9. Stage 0 is a go/no-go gate.** Before any app is built, Stage 0 shows that launches are
visible on the permanent stations near each site (seismic and pressure), with real launch times
from the launch list. If they are not, the scope narrows (for example to the stations at the
pads, or to booster sonic booms only) before Stage 1 starts. Results go in
`planning/stage0-report.md`.

**D8. Launch lists: Launch Library 2, cached at build time; uploads stay in the browser.**
- Recent launches come from The Space Devs' Launch Library 2 (LL2), API version 2.3.0. Its
  free tier is rate-limited, so the apps never call it per visitor: the Pages workflow fetches
  the launches for our sites when it builds and writes them into the site as a JSON file. A
  committed copy is the fallback when the fetch fails.
- LL2 allows browser requests (CORS `*`, checked 2026-11-30). Its development server
  (`lldev.thespacedevs.com`) has no rate limit but lags production by days, so scripts use it
  only for history and never for "recent".
- Jonathan McDowell's GCAT launch log is a cross-check for liftoff times in scripts. It does
  not allow browser requests (no CORS header), so the apps don't use it.
- A list a user uploads (CSV or JSON) is read in the browser and never sent anywhere.

**D7. Code from the Shake project is copied, not linked.** Modules come from
`G:\GIT_Repo\2026_11_Shake` (github.com/gus-p-williams/utahshake) at a recorded commit, listed
with that commit in `planning/upstream.md` when they are first copied. No git submodule or
shared package: Shake changes on its own schedule, and a submodule complicates the Pages build.
Copy from `main` at b59c79b or later (the D16 School Shake Viewer fixes are merged there).

**D6. Same stack as Shake.** Static browser apps in plain ES modules with no build step;
MkDocs Material for the guides; one GitHub Pages site built by GitHub Actions (`/` guides,
`/app/` apps); `node --test` for the logic; Python (ObsPy) for checks and sample-building
scripts. MkDocs Material reaches end of life on 2027-05-05: migrate this site and Shake's
together.

**D5. No Raspberry Shake data.** Raspberry Shake & Boom stations (network AM) are not fetched,
bundled or used by the apps or scripts (Gus, 2026-11-30).

**D4. Sites: Vandenberg and Cape Canaveral first; Starbase later.** Vandenberg SFB (LL2
location 11) and the Cape: Cape Canaveral SFS (LL2 location 12) and Kennedy Space Center
(LL2 location 27), treated as one site. Starbase, Texas (LL2 location 143) is added only if the
method works at the first two, and needs its own station search (Gus, 2026-11-30).

**D3. Public repo, MIT license.** `github.com/gus-p-williams/rocketrumble`, public, MIT
(Gus, 2026-11-30). Public is also what lets GitHub Pages run on a free account.

**D2. Data sources: open FDSN data centers only.** Stations and waveforms come from FDSN web
services: SCEDC (Caltech) for network CI; NCEDC (Berkeley) for BK, NC, PG and CE; and
EarthScope for the rest (IU, N4, SB, and the temporary network 1R where its data are open). All three
allow browser requests (CORS `*` on station and dataselect, checked 2026-11-30), so the apps
need no server of our own. Every page that shows data cites each network (with its DOI) and
LL2.

**D1. Audience: new students joining a university research group.** The site onboards them:
what rocket launches look like on seismometers and pressure sensors, how to get the data, and
how the group works with it. Readers know college physics but not seismology or infrasound.
Sections: Start here (an onboarding path), Apps, The Science, Stations and data, Developers.
No classroom standards or activity cards, unlike Shake (Gus, 2026-11-30).
