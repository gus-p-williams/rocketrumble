# Roadmap: staged build plan

What it is: browser apps and guides that show new research-group students what rocket
launches, and booster-landing sonic booms, look like on seismometers and infrasound (pressure)
sensors near Vandenberg and Cape Canaveral (D1, D4), and a research track on how that sound
couples into the ground (D11). Modeled on the Shake project
(github.com/gus-p-williams/utahshake), whose code is copied in as needed (D7).

Each stage ends with working apps and guides deployed to GitHub Pages.

## Stage 0: repo, skeleton and the go/no-go checks (done 2026-11-30)

- [x] Local repo, `.gitignore`, `.gitattributes`, MIT license (D3).
- [x] Planning files: this roadmap, decisions, upstream copies, the sensor list, the Stage 0
      report.
- [x] GitHub repo `gus-p-williams/rocketrumble` (public) and Pages from GitHub Actions.
- [x] MkDocs skeleton (Start here, Apps, The Science, Stations and data, Developers), a
      placeholder app, `npm test`, the Pages workflow.
- [x] Browser access (CORS) to SCEDC, NCEDC, EarthScope and LL2 (D2, D8).
- [x] Station inventory (`planning/sensors.md`, `tools/stage0/inventory.py`).
- [x] Launch history (D10; recent launches matter, older history is not kept comprehensive).
- [x] Proof of concept: record sections for four Vandenberg and five Cape launches, including
      the 2019 Falcon Heavy launches at network 1R's pad seismometers (session
      D1-stage0-proof; `tools/stage0/proof.py`, report section 5). The 2022 Falcon Heavy
      USSF-44 is out: 1R's pad microphones returned no data.
- [x] **Go/no-go (D9): go** (D13). At the Cape: pressure first, and not every launch is seen.

## Stage 1: Launch List and Launch Explorer (D13; done 2026-11-30)

Session D2-stage1-apps, worktree `G:\GIT_Repo\2026_11_RocketRumble-stage1`, branch `stage1`.

- [x] Copy the Shake modules needed (D7; record them in `planning/upstream.md`), the shared
      page style and the seisplotjs and Leaflet bundles; `tools/site-check.mjs`.
- [x] Data layer: a DataSource that sends each network to its data center (CI → SCEDC;
      BK, NC, PG → NCEDC; others → EarthScope); pressure in pascals and ground motion in m/s
      (a single gain if it matches the full response at 0.5–10 Hz); an offline sample
      source.
- [x] **Seven offline samples** (D13): SDA T1TL-A, NROL-179, Starlink 17-45 (droneship, no
      boom), Crew-12, Falcon Heavy STP-2 (2019, pad seismometers; T0 from them), Falcon Heavy
      Nancy Grace Roman, Artemis II (a big launch not seen at the far stations).
- [x] **Launch List:** recent launches from both sites, fetched from LL2 when the site
      builds (D8; daily rebuild), plus the samples; filters (site, vehicle, date, "booster
      lands on land"); upload a CSV or JSON list (template; read in the browser only),
      including local times with a zone and site names instead of pads; export; each row
      opens the Explorer.
- [x] **Launch Explorer:** a map (pad, landing zones, stations by sensor type); a record
      section aligned on liftoff with pressure and ground motion side by side, sound-speed
      lines from the pad (0.34, 0.31, 0.28 km/s) and boom markers (landing − 40 s +
      d / 0.34 km/s); a spectrogram; the sound made audible; pressure and seismic side by side
      at one site (coupling); missing channels named. Notes in the app and guide: not every
      Cape launch is seen; late arrivals at far stations need the rocket's trajectory to
      explain, planned for later.
- [x] Guides for both apps (for new research students); Stations and data credits; developer
      pages.
- [x] Tests (`npm test`), strict MkDocs build, site check at desktop widths (D14).
- [x] Follow-ups merged (c122134): the coupling panel shows a ratio only above 3 times the
      seismic noise, with the waveform correlation; a "What you're seeing" box and a legend
      for the record section; "Reading the record section" in the guide.
- [x] Follow-up (Stage 2, c499e6e): the build's LL2 fetch keeps the pages that succeed. Production sometimes
      times out on a later detailed page (HTTP 504; run 46541969286), and the build then falls
      back to the committed snapshot; the next build (46544949460) fetched all 152 launches.
- [ ] Known gaps (`planning/stage1-notes.md`): no full response correction in the browser
      (live amplitudes are labeled approximate, and 2 Hz geophones get a low-frequency note,
      since the app fixes).

## Stage 2: Station Day Viewer

Session D3-stage2-viewer, worktree `-stage2`, branch `stage2` (it also takes the LL2
partial-fetch fix from Stage 1).

- [x] Port of Shake's School Shake Viewer: one station's day as a 24-hour record, with launch
      flags from the list, zoom, spectrogram and hourly noise; CSV out. Merged 2026-12-01
      (9a5a1c8); decisions and gaps in `planning/stage2-notes.md`.
- [ ] Follow-ups: screenshots in the guide; full response correction in the browser (shared
      with the Explorer). PSD percentiles dropped (D16).
- [x] **App fixes (D16; session D7-app-fixes; merged 2026-12-02, 5557ab8):** the apps review
      R3 (keyboard access, the map's hidden stations, view settings in the address, sample
      days linked directly) and the project review's P-01 to P-04, P-11 to P-13, P-16 and
      P-21; a browser smoke check before each deploy (D18). Notes: `planning/appfix-notes.md`.
- [x] Spectrogram color scale (found by Gus, 2026-12-01; fixed by D7): a color bar in dB on
      both spectrograms and "Same color scale all day" in the Day Viewer.
- [x] **A small fix round before the student test (session D9-path-fixes; merged
      2026-12-02, d2ef5ed):** the re-checks'
      findings (R5 Claude, R6 Codex), a lighter student environment (D19), the
      app items left in `planning/start-notes.md` (UTC in the Explorer's readout, panels
      opening off-screen, marks in the group's pick format) and the zoom spectrogram's blank
      stripe at an hour seam (`planning/appfix-notes.md`).

## Stage 3: the science and onboarding path

- [x] The Science (session D5-science-pages; reviewed by R1, R2 and R4; merged 2026-12-02, 103a97a).
      Eight pages, quantitative and short, with equations, cartoons and figures made by
      scripts in `tools/figures/`: overview; sound and infrasound; the rocket as a sound
      source; sound in the atmosphere (why far stations hear late); sonic booms; ascent
      booms and their footprints (D4's findings, exploratory); air waves that shake the
      ground; sensors and signals. Go-ahead from the acoustics group, 2026-12-01.
- [x] **Start here (D16; session D6-start-here; merged 2026-12-02, 2e7de1a):** a two-week
      path: how the group works; a guided first launch on one sample with picks checked
      against expected times; comparisons across the samples, with a missing channel, a
      nondetection and a noisy arrival; a week-two ObsPy notebook that remakes one plot from
      miniSEED and StationXML. Notes: `planning/start-notes.md`.
- [ ] **Acceptance (D16):** a new student finishes the path without help, on a fresh
      computer, and reports what was unclear and how long each step took.
- [ ] Many launches at one station: amplitude by vehicle, season, wind (postponed, D16).
- [ ] **Late arrivals at far stations (D13):** the sound comes from the rocket high up and
      downrange, not from the pad, and bends through the atmosphere. Explaining the slow
      apparent speeds (0.16–0.29 km/s at 100–200 km) needs rocket trajectories and an
      atmosphere model (temperature and wind profiles). Deferred from Stage 1.
- [ ] **Read the flight from the seismogram:** compare the launch envelope (onset, peak
      95–110 s after liftoff, exponential decay of 4–7 dB per minute, an abrupt end 6–7
      minutes after liftoff) with the rocket's trajectory and engine events
      (`stage0-report.md` section 7). Its own session when trajectories are in hand.

## Research track: air-to-ground coupling (D11)

- [ ] A short proposal asking the BYU acoustics group to share PASCAL data (kept outside
      the repo, D12), with the literature log and research plan behind it (session
      P1-coupling-proposal: `planning/literature.md`, `planning/research-coupling.md`).
- [ ] From the BYU acoustics group: the launches PASCAL measured (times), microphone
      locations, and peak pressures or recordings if they can be shared.
- [ ] Seismic stations along the coast from Santa Maria to Oxnard, near the microphones
      (extends the Stage 0 inventory, which stops 60 km from the pads).
- [x] Corridor check and map (`planning/corridor-check.md`): 49 seismometers, LZ-4 booms
      seen out to about 160 km.
- [x] Beyond the LZ-4 booms (session D4-research-booms, `planning/research-booms-fall2026.md`):
      ascent booms at 14 of 15 launches from 09-20 on, none before; NROL-136's late arrival
      most likely a stratospheric return; approximate windless trajectories (no boom on
      land without winds); shared map base `tools/maps/basemap.py` (D15).
- [x] **SB.CPSLO as an open benchmark (D16; session D8-cpslo-benchmark, f62f6a3):** one
      reproducible table and plot of pressure against ground motion across 36 LZ-4 launches
      (`planning/cpslo-benchmark.md`): about 30 nm of displacement per pascal (±11 %), so
      v/p depends on the band (0.94 µm/s per Pa at 1–10 Hz). Preliminary (R7): to be
      reproduced independently, its thresholds tested, the 10 Hz peak reported as a
      measurement (D8's fix round).
- [x] R7's fix round (a5a3e32): reruns byte-identical, recomputed independently (6 and 4
      launches), thresholds swept; the science pages carry the benchmark as preliminary
      (827e549), with Stage 0's first look kept.
- [ ] Still to do with the benchmark (P1): the research plan and the proposal's numbers, marked
      preliminary. Was: the science pages' coupling numbers, marked preliminary (`air-to-ground.md`, `index.md`), the
      research plan (`research-coupling.md` §2, §5, H3, H4), a decision on reporting
      displacement per pascal, and the proposal's numbers (P1).
- [ ] Coupling against rain and soil moisture at SB.CPSLO (H2; the benchmark's §11).
- [ ] An independent check of the corridor picks (a blinded second reader), reporting the
      automatic and by-eye counts side by side; the winds as a candidate mechanism (the
      first ascent booms, 09-20, came before the 25–31 km reversal) (R4 P-19).
- [ ] Winds: upper winds to 1 hPa (ERA5) and ray tracing, so the model can put the ascent
      booms on land; the earlier years. A full season postponed (D16); one launch-specific
      test may come with the pick check.
- [ ] First comparison: microphone pressure against ground motion for fall 2026 launches.

## Later

- [ ] **Starbase, Texas (D4):** only if the method works at Vandenberg and the Cape; needs
      its own station search (LL2 location 143).
- [ ] Wallops and other sites; wind profiles from weather models; automatic detection.
- [ ] Migrate MkDocs Material before its end of life (2027-05-05), with Shake (D6).
