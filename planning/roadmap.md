# Roadmap: staged build plan

What it is: browser apps and guides that show new research-group students what rocket
launches, and booster-landing sonic booms, look like on seismometers and infrasound (pressure)
sensors near Vandenberg and Cape Canaveral (D1, D4). Modeled on the Shake project
(github.com/gus-p-williams/utahshake), whose code is copied in as needed (D7).

Each stage ends with working apps and guides deployed to GitHub Pages.

## Stage 0: repo, skeleton and the go/no-go checks

- [x] Local repo, `.gitignore`, `.gitattributes`, MIT license (D3).
- [x] Planning files: this roadmap, decisions, upstream copies, the sensor list (first
      version), the Stage 0 report (started).
- [x] GitHub repo `gus-p-williams/rocketrumble` (public) and Pages from GitHub Actions.
- [x] MkDocs skeleton (Start here, Apps, The Science, Stations and data, Developers), a
      placeholder app, `npm test`, the Pages workflow.
- [x] Browser access (CORS) to SCEDC, NCEDC, EarthScope and LL2 (D2, D8).
- [ ] Station inventory from the station services: codes, coordinates, channels (pressure
      `?DF`/`?DH`; seismic `HH?`/`BH?`/`EH?`/`HN?`), dates, distance to each pad, open or
      restricted. Confirms or corrects the first list (`planning/sensors.md`).
- [x] Launch history for the three LL2 locations, with pads, liftoff times and booster
      landings (D10; recent launches matter, older history is not kept comprehensive).
- [ ] Proof of concept: record sections for a few recent launches with clear liftoff times
      (a Vandenberg Falcon 9 landing at LZ-4; a Cape launch seen at DWPF or N4 stations).
      Also a 2019 Falcon Heavy from pad 39A (Arabsat-6A or STP-2), recorded by network 1R's
      seismometers 1 to 7 km from the pads (Gus, 2026-11-30). The 2022 Falcon Heavy USSF-44
      is out: 1R's pad microphones, S39A included, returned no data.
- [ ] **Go/no-go (D9):** are launches visible on the permanent stations?

**Done when:** the empty site is live, and the Stage 0 report answers the go/no-go question.

## Stage 1: Launch List and Launch Explorer

- [ ] Copy the Shake modules needed (D7; record them in `planning/upstream.md`): fdsn, geo,
      signal, spectral, psd, response, units, record-section, audify; data/mseed, filters
      and the DataSource pattern; ui/page, trace-view, map-view; the seisplotjs and Leaflet
      bundles; `tools/serve.mjs`, `tools/site-check.mjs`.
- [ ] Units and response in pascals as well as m/s; a DataSource that sends each network to
      its data center (CI → SCEDC, BK → NCEDC, others → EarthScope).
- [ ] **Launch List:** recent launches from both sites (from the build-time LL2 file, D8),
      filters (site, vehicle, date, "booster lands on land"), upload a CSV or JSON list
      (template to download; read in the browser only), export; each row opens the Explorer.
- [ ] **Launch Explorer:** for one launch, a map (pad, landing zone, stations by sensor
      type), a record section aligned on liftoff with pressure and ground motion side by
      side and a sound-speed line to fit, a spectrogram, infrasound made audible, paired
      pressure and seismic sensors at one site, and the booster's sonic boom from the
      landing zone.
- [ ] Offline samples: 4–6 launches bundled for tests and blocked networks.
- [ ] Guides for both apps.

## Stage 2: Station Day Viewer

- [ ] Port of Shake's School Shake Viewer: one station's day as a 24-hour record, with launch
      flags from the list, zoom, spectrogram and hourly noise; CSV out.

## Stage 3: the science and onboarding path

- [ ] The Science: infrasound; the speed of sound, temperature and wind; why far stations
      hear a launch late (stratospheric and thermospheric paths); sonic booms; air waves
      shaking the ground.
- [ ] Start here: an onboarding path from the apps to the group's own tools (proposed:
      notebooks that remake the apps' plots in ObsPy).
- [ ] Many launches at one station: amplitude by vehicle, season, wind.

## Research track: air-to-ground coupling (D11)

- [ ] A short proposal asking the BYU acoustics group to share PASCAL data (kept outside
      the repo, D12), with the literature log and research plan behind it (session
      P1-coupling-proposal: `planning/literature.md`, `planning/research-coupling.md`).
- [ ] From the BYU acoustics group: the launches PASCAL measured (times), microphone
      locations, and peak pressures or recordings if they can be shared.
- [ ] Seismic stations along the coast from Santa Maria to Oxnard, near the microphones
      (extends the Stage 0 inventory, which stops 60 km from the pads).
- [ ] First comparison: microphone pressure against ground motion for fall 2026 launches.

## Later

- [ ] **Starbase, Texas (D4):** only if the method works at Vandenberg and the Cape; needs
      its own station search (LL2 location 143).
- [ ] Wallops and other sites; wind profiles from weather models; automatic detection.
- [ ] Migrate MkDocs Material before its end of life (2027-05-05), with Shake (D6).
