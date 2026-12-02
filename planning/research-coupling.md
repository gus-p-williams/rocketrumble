# Research plan: air-to-ground coupling near Vandenberg (D11)

How much of a rocket's sound gets into the ground, and how that changes from place to place
and with the ground's wetness. Written by session P1-coupling-proposal, 2026-11-30; updated
2026-12-01 with the ascent-boom results in `research-booms-fall2026.md`, and 2026-12-02 with
the preliminary SB.CPSLO benchmark in `cpslo-benchmark.md`.
Background: `collaboration.md`. Sources: `literature.md` (cited below as "lit. N", its entry
numbers). Stage 0 results: `stage0-report.md` §5–7. This file is public: it names groups,
not people (D12), and holds no data from the acoustics group.

**Status:** a proposal asking the BYU acoustics group to share its microphone data (PASCAL)
is with Gus (a private Claude Doc, outside the repo). Nothing has been received yet. The
work that needs only public data (§6) does not depend on it.

## 1. Questions and hypotheses

The acoustics group's caution, from `collaboration.md`: seismic networks detect booms well,
but how strongly the air wave couples into the ground varies with the surface and its state
(recent rain, for example), so a seismic record is hard to turn into a sound level. The
questions turn that caution into something to measure.

- **Q1. How much does coupling vary?** Coupling here is ground velocity divided by
  overpressure, in µm/s per Pa, for the same boom at a seismometer and a nearby microphone.
  How much does it change between sites, between launches at one site, and with ground
  wetness?
- **Q2. Where coupling is stable, can the seismic networks fill in?** If a station's
  coupling holds across launches, its records give boom levels between the microphones and
  out to the edge of the footprint, where there are many seismometers and few microphones.
- **Q3. How does coupling depend on frequency?** Is a ratio in a band more stable than a
  ratio of peaks, and does its shape say something about the ground under the station?

Hypotheses, to test in the pilot (§8) and then on the whole season:

- **H1, site dominates.** Coupling differs by more than a factor of 10 between stations, and
  the differences follow the near-surface geology: high on alluvium and soft sediment, low on
  bedrock (lit. 3, 36). The fall's ascent booms give the first test: low sites near the
  coast shake up to about ten times more than hill sites at the same boom, and the quiet low
  site CI.STC two to four times more (§4.3). A microphone beside one of each would say
  whether the ground causes it.
- **H2, wetness matters.** At one station, coupling after significant rain differs from
  coupling in dry weather by more than its scatter between dry launches. The sign is open:
  the moisture results so far are at higher frequencies (lit. 29, 32).
- **H3, stable stations can stand in.** At stations whose coupling scatters by less than
  about a factor of 2 between dry launches, overpressure estimated from the seismometer
  matches the microphones within that factor. The threshold is a first guess, to be set
  from the pilot.
- **H4, bands beat peaks.** A coupling ratio averaged over a frequency band varies less
  between launches than the ratio of peak values, because the site acts as a filter
  (lit. 31). Exploratory: at SB.CPSLO the waveform fit scatters less than peak v/p (±11 %
  against ×1.41), but the selection and the fit were tuned on the same data
  (`cpslo-benchmark.md`).

## 2. What is known

- **Seismic networks record booms.** Southern California's networks recorded Space Shuttle
  booms from 1989 (lit. 1–4) and mapped primary and secondary boom carpets (lit. 5). A 2026
  study used them to find how far aircraft booms reach: primary booms to about 52–55 km,
  secondary booms at about 100–250 km (lit. 8). Microphones were used there only for
  comparison.
- **Coupling values.** Published measurements of booms and blasts give about 2 to 7 µm/s
  per Pa (lit. 28, 30, 33). But one blast recorded at 105 sites gave 0.09 to 50 µm/s per Pa,
  more than two orders of magnitude, high on alluvium and low on weathered bedrock (lit. 36).
  Shuttle booms showed the same site dependence (lit. 3). Stage 0 gives about 0.4–1.6 µm/s
  per Pa at SB.CPSLO where the seismometer clearly records the boom, varying with the launch
  and the frequency band; at some launches the boom is below the seismic noise
  (`stage0-report.md` §8). N4.060A gives about 1 (§5, finding 4). Both are within the
  published range, at its low end.
- **A follow-up at SB.CPSLO (provisional).** A benchmark on public data
  (`cpslo-benchmark.md`, 2026-12-02; reviewed in `reviews/R7-codex-benchmark.md`, fix round
  checked) looked at 22 selected booster booms (2022–2026). The ground's vertical
  displacement follows the pressure at about 30 nm per pascal (a waveform fit; observed
  scatter of the selected booms ±11 %). Peak velocity per pascal depends on the band:
  medians of about 0.4, 0.9 and 2.3 µm/s per Pa at 0.5–5, 1–10 and 2–20 Hz (15, 22 and 18
  booms measured). The displacement-to-pressure ratio is flat from about 1 to 4 Hz and has a
  peak near 10 Hz; whether that peak is the ground or the sensors is not yet known.
  **Preliminary:** one station, a selected sample, thresholds chosen on the same data (a
  sweep since then moved the median by 4 % at most). It does not replace Stage 0's values
  above, and it is not yet a validated method (§5, item 9).
- **Wetness.** Coupling follows surface moisture in the landmine band, tens to hundreds of
  Hz (lit. 29, 32); snow changes it too (lit. 28; Reed and Manga 2023). **No study found
  follows coupling at one station through wet and dry spells at 1–20 Hz**, the band of booms
  on seismometers. This is the gap the project can fill.
- **Theory and design.** The ground is a porous layer over an elastic half-space (lit. 26);
  coupling happens in a thin low-velocity layer at the surface (lit. 27); the site acts as a
  frequency filter, and converting seismic records to pressure is unreliable without site
  knowledge (lit. 31). The coupling estimate's uncertainty grows with the distance between
  microphone and seismometer, so they should be co-located (lit. 35). Reviews: lit. 25, 39.
- **Rocket booms near Vandenberg.** Booster flyback booms from LZ-4 are louder than the
  launch beyond about 2 km and come as a triple boom (lit. 12–15). Ascent booms reach about
  100 km, to Ventura County, depending on upper winds and launch azimuth, more often in
  winter; modeled footprints shift north in winter and south in summer (lit. 17, 19, 21,
  41). This fall the corridor seismometers recorded them too (§4.2). Vandenberg has monitored them with BYU and CSU Bakersfield since
  June 2024 (lit. 21, 22). The group's microphone data cards cut off at 0.43 Hz and 0.13 Hz,
  and the group restores low frequencies by filtering (lit. 16, 20).

## 3. What the seismic traces show at Vandenberg (Stage 0 §7)

From `tools/stage0/envelopes.py`: SDA T1TL-A, NROL-179 and CSG-3 at CI.GATR, CI.LOC,
SB.VAFB2, CI.LCP and CI.NJQ (13–41 km from the pad), 1–10 Hz, 5 s RMS envelopes on a log
scale.

- The ascent noise arrives on the sound-speed line from the pad: about 40 s after liftoff
  at 13 km.
- At the two nearest stations, CI.GATR and CI.LOC, it peaks 95–110 s after liftoff, so the
  loudest sound there comes from the rocket in flight, not from the pad. Farther out the
  peak is later or spread out: at SDA T1TL-A, SB.VAFB2 (24 km) peaks at 137 s, and CI.LCP
  and CI.NJQ show a broad plateau, about 150–330 s (R1-science-review).
- At GATR and LOC the apparent plateau in the record sections is mostly their scaling. On a
  log scale it is a rounded peak, above half its maximum for 30–70 s.
- It then decays exponentially, about 4–7 dB per minute.
- The rumble ends fairly abruptly 6–7 minutes after liftoff at every station: probably the
  last engine noise from far up and downrange. A trajectory would confirm it.
- The sharp later arrivals are the booster's landing boom, 7.5–10 minutes after liftoff, in
  order of distance from LZ-4. It is the strongest signal, 1.2 to 6.4 times the launch peak
  in 5 s RMS and far more in peak amplitude, and the ground rings for 30–60 s after it.

**Why it matters here.** The boom is a short, repeatable pulse, close to an ideal test
signal for coupling. The spread in the boom-to-launch ratio between stations and launches is
the variability that calibrated pressure records could explain (§6).

## 4. Data

### 4.1 The acoustics group's microphones (requested)

What `collaboration.md` records: the group's PASCAL stations measured virtually all Falcon 9
launches from Vandenberg in fall 2026, at several stations from Santa Maria to Oxnard. The
requests, smallest first: the launch list with times; microphone coordinates and operating
dates; peak overpressure per station per launch; waveforms and channel responses for a
pilot of 3 to 5 launches.

Handling (D12, and the proposal's terms): their data stay out of this repo and off the
site, are not redistributed, and are used only for this study. Results that use them are
shown to the group before they go anywhere. Only results the group agrees to publish may
enter `planning/` or the site.

### 4.2 Launches

`tools/stage0/data/launches.csv` (D10). From 2026-09-01 to 2026-11-30 there were 19 Falcon 9
launches from Vandenberg; only 3 had a booster landing at LZ-4 (Transporter 18 on 10-01,
SDA T1TL-A on 10-10, NROL-136 on 11-22). The rest landed on a droneship. So **most of the
fall's microphone records will be ascent booms**, not flyback booms, and the plan must treat
both. LZ-4 landings since 2016: 38, of which 36 since SB.CPSLO began recording (2020-01).

**The seismometers record the ascent booms too**
([`research-booms-fall2026.md`](research-booms-fall2026.md), exploratory). From 09-20 on, 14
of the 15 launches gave an ascent boom on 7 to 24 corridor stations, 79–163 km from the pad,
5.8–10.5 min after liftoff, sweeping in from the west-southwest at 0.33–0.37 km/s. This
held for droneship and LZ-4 launches alike. The four launches before 09-20 gave nothing
coherent on the mainland. The switch matches the upper winds over Vandenberg, which turned
from easterly to westerly at 25–32 km in late September: a guide, not a proof. Offshore,
CI.SMI on San Miguel Island (70 km) recorded a boom at every droneship launch, whatever the
season. A windless trajectory model puts no ascent boom on land, so winds bend the booms
onto land.

### 4.3 The coastal seismic corridor, Santa Maria to Oxnard

Checked in [`corridor-check.md`](corridor-check.md) (2026-11-30; map
[`img/research/corridor-map.png`](img/research/corridor-map.png)): every velocity
seismometer in the box 34.0–35.1 N, 118.9–120.8 W, each network from its home data center
(D2), at the 19 fall Falcon 9 launches.

- **49 velocity seismometers:** 45 CI, 2 PG, 2 SB. A first count from station metadata gave
  51, but EarthScope's copy of CI.PLE is stale (closed in 2011) and the NP stations in the
  box have accelerometers only. The other stations in the box are accelerometers (mostly CE
  and NP), probably too insensitive for distant booms.
- **Data:** 43 have complete data at all 19 launches, 45 at 16 or more. Missing or gappy:
  PG.NPD (no data since 2026-06), PG.PSD (probably dead), outages at CI.CDM, CI.CHK and
  CI.MPI, one 30 s gap at SB.VAFB2.
- **Booms:** the three LZ-4 flyback booms (10-01, 10-10, 11-22) were seen at 27, 39 and 36
  stations, out to 157–164 km in Ventura County at the two night launches. SNR10 is 300–630
  near the pad and still 10–110 at quiet stations 115–160 km out. A quiet site matters more
  than distance: the stations on the Ventura–Oxnard plain (noise 200–3200 nm/s at 1–10 Hz)
  rarely show the flyback boom. The launch rumble shows at most stations; beyond about
  80 km its late burst, 7–10 min after liftoff, is largely the ascent boom (§4.2).
- **Ascent-boom levels** (`research-booms-fall2026.md` §3): SNR10 10 to 525 at quiet
  stations; peak ground velocity mostly 1–10 µm/s at the quiet hill stations and
  10–140 µm/s at the low sites near the coast, large enough to show above those sites'
  noise.
- **Same boom, different ground** (the first test of H1). At similar distances (104–162 km),
  stations below 200 m (CLO, LVY, MES, CHI, CFD, MOP, STC) give a median 11–69 µm/s per
  station; stations at 480–2000 m (GDF, WGR, ABL, RYS, CHR, SES) give 2.5–6 µm/s. "About
  ten times" is an upper bound: the low sites are 3 to 425 times noisier (median about
  130), so only their strongest booms are picked. The quiet low site CI.STC gives two to
  four times the hill sites. The sensors explain less than first thought: 5 of the 7 low
  sites are broadband (MBB-2 at CLO, LVY and CHI), and the L-4C short-period sensors are only
  at MES and CFD, and at the hill site SMT (R1-science-review). Soft ground and a stronger
  boom near the coast remain. Seismometers alone cannot separate these; a microphone beside
  one low and one hill station can.
- **No infrasound channel in the box.** SB.CPSLO (Cal Poly San Luis Obispo, 74 km from
  SLC-4E, just north of the box) is the only open co-located pressure and seismic pair near
  Vandenberg.
- **Usable: 34 stations** (data at 16 or more launches, the boom seen at 2 or more LZ-4
  launches). **Pilot short list (11)**, from the pad to Ventura County: CI.GATR, CI.LOC,
  SB.VAFB1, CI.NJQ, CI.SMW, CI.FIG, CI.HHL, CI.CRY, CI.RYS, CI.WGR, CI.GDF. For ascent
  booms, add CI.ABL and CI.CHR (hills) and CI.STC and CI.CLO (low ground), each seen at 11
  to 14 of the 15 launches from 09-20 on, as were RYS, WGR and GDF. The final pairs depend
  on where the microphones were.
- **A late arrival at NROL-136** (11-22), about 2 min after the flyback boom at five
  stations 157–164 km from LZ-4: most likely the flyback boom returned from the
  stratosphere (`research-booms-fall2026.md` §4). From LZ-4, leaving at landing − 40 s, it
  averaged 0.295–0.302 km/s; timed from the direct boom, about 0.27 km/s, below the usual
  0.28–0.31 of stratospheric returns. So its speed alone does not decide. What favors the
  stratosphere is its 6–12 Hz energy, as strong as the direct boom's, which a return from
  110 km or higher would have lost (R1-science-review). An ascent boom would need 0.22 km/s
  or less, and no droneship launch shows it. Winds at 35–50 km (ERA5) would test it. Worth asking whether
  the microphones caught it (§9).

Raspberry Shake stations (AM) are excluded, even where they sit near a microphone (D5). Once
the microphone coordinates arrive, each microphone is paired with its nearest usable
seismometers, and the separation is kept as a variable (lit. 35).

### 4.4 Site and wetness data

Open sources, checked 2026-11-30 by opening the official page or data server (status in the
last column). Cite each as its provider asks.

| Need | Source | What it gives here | Status |
| --- | --- | --- | --- |
| Rain, daily at gauges | [NOAA NCEI GHCN-Daily](https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily) (doi:10.7289/V5D21VHZ) | 16 stations in the box with 2026 rain, including the Santa Maria, Lompoc, Santa Barbara, Oxnard and Camarillo airports; about a week behind; no current gauge on the base | verified |
| Rain, daily grid | [PRISM, Oregon State University](https://prism.oregonstate.edu/) | 4 km and 800 m daily grids, first version a day after; credit line required | verified |
| Rain, hourly | [CIMIS, California DWR](https://cimis.water.ca.gov/) | hourly rain at Lompoc, Santa Maria, Santa Ynez, Nipomo and Camarillo stations; free API key. Its soil sensors sit under irrigated turf: not a measure of natural wetness | verified; station list unverified |
| Soil moisture, grid | [SMAP L4 SPL4SMGP v8, NSIDC](https://nsidc.org/data/spl4smgp) (doi:10.5067/T5RUATAQREF8) | surface and root-zone soil moisture, 9 km, every 3 h, since 2015; free Earthdata login. A cell mixes coast and hills: use it for the timing of wetting | verified |
| Soil moisture, in situ | [U.S. Climate Reference Network](https://www.ncei.noaa.gov/access/crn/), "CA Santa Barbara 11 W" (Coal Oil Point, WBAN 53152) | soil moisture and temperature at 5 to 100 cm, hourly, hours behind; the only in-situ site near the coast. NRCS SCAN sites are about 100 km inland | verified |
| Vs30, map | [USGS Vs30 map for California, v2.0](https://doi.org/10.5066/F7JQ108S) (Thompson 2018, updated 2022) | Vs30 at about 90 m, with its uncertainty | verified |
| Vs30, measured | [USGS Vs30 compilation](https://earthquake.usgs.gov/data/vs30/us/) (McPhillips et al. 2020, doi:10.5066/P9H5QEAC) | measured Vs30 at 17 CI stations in the box, for example GATR 338, LCP 259, NJQ 297 and SMW 676 m/s | verified |
| Geology | [CGS Geologic Map of California, 2010](https://www.conservation.ca.gov/cgs/publications/gmc) (1:750,000); [USGS NGMDB](https://ngmdb.usgs.gov/) 1:24,000 quadrangles | regional geology; quadrangle maps for station scale | verified; NGMDB unverified |
| Upper air, soundings | [NOAA IGRA 2.2](https://www.ncei.noaa.gov/products/weather-balloon/integrated-global-radiosonde-archive), Vandenberg USM00072393 (doi:10.7289/V5X63K0Q) | soundings at 00 and 12 UTC since 1958, about a week behind; none in April and May 2026 | verified |
| Upper air, grid | [ERA5 on pressure levels, Copernicus CDS](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-pressure-levels) (CC-BY 4.0, doi:10.24381/cds.bd0915c6) | hourly winds and temperature, 0.25°, up to 1 hPa; free account | verified |

Uses: measured Vs30 for comparing stations (H1); gauge and PRISM rain for the days before
each launch, and SMAP and Coal Oil Point for soil moisture (H2); the Vandenberg soundings and
ERA5 for ascent-boom paths and the late arrivals in Stage 0.

## 5. Methods

1. **The boom as the test pulse.** For each launch, find the boom on each microphone and on
   each paired seismometer: the flyback boom from LZ-4 (onset about 40 s before landing time
   + distance / 0.34 km/s, `stage0-report.md` §5) and the ascent boom. Ascent-boom onsets
   come from the seismic picks (`tools/research/data/ascent-booms.json`, good to 1–3 s),
   checked against the microphone records, not from a trajectory model: without winds the
   model puts no boom on land (`research-booms-fall2026.md` §5). Windows start a few
   seconds before the onset and include the 30–60 s of ringing.
2. **Peak coupling.** Peak vertical ground velocity divided by peak overpressure, after
   removing both instrument responses, in a common band (first 1–10 Hz, as in Stage 0). Also
   the ratio of 5 s RMS values, which is less sensitive to sampling and to the exact pulse
   shape. Quote velocity per pascal only with its band: at SB.CPSLO it grows with frequency
   (§2).
3. **Frequency-dependent coupling.** The spectral ratio of ground velocity to pressure over
   the boom window, with the noise spectrum before the boom as a floor and the coherence
   between the two records as a quality check (co-located pairs only). The microphone's low
   frequencies are restored first if needed (lit. 20); bands below the data cards' cutoffs
   are left out.
4. **Variation by site.** Per station, the median and scatter of log coupling over launches.
   Between stations, compare with the near-surface properties (Vs30, geology; §4.4) to test
   H1.
5. **Variation in time.** At each station, regress log coupling on wetness: rain in the 3,
   7 and 14 days before the launch, and soil moisture where available (§4.4). Test H2 with
   the scatter between dry launches as the null.
6. **Separation.** Where microphone and seismometer are not co-located, the boom differs
   between them. Treat separation as a covariate, prefer the nearest pairs, and calibrate the
   effect at SB.CPSLO, where the pair is co-located, and at any pair within a few hundred
   meters.
7. **Filling in (Q2).** For stations with stable coupling, predict overpressure from the
   seismometer and compare with the microphones, leaving one microphone out at a time.
   Then map predicted levels across the seismic network, and how far out each boom is
   detected (as lit. 8 did for aircraft).
8. **The launch noise as a second signal.** The ascent rumble (§3) reaches the same
   stations before the boom. The boom-to-launch ratio at a station cancels the station's
   own coupling to first order, if both signals have similar frequencies there. Where it
   still varies between launches, the source or the path changed, not the ground; this
   separates source and propagation effects from coupling.
9. **A waveform fit (candidate).** Fit the ground's displacement to the pressure over ±2 s
   around the boom, u(t) = −C p(t − lag), both as a detection rule (it passes if C is at
   least 5 times its noise error and the correlation is −0.7 or below) and as a measure (C,
   nm per Pa). At SB.CPSLO it recovers booms that the peak rule misses when a local burst
   raises the seismic noise (`cpslo-benchmark.md` §3). It stays a candidate, not the
   standard, until three conditions hold (R7):
   - **The lag is calibrated.** At SB.CPSLO the ground leads the pressure by 40 ms, most
     likely a channel's delay correction listed wrongly; fitted without it, C falls from 30
     to 19 nm per Pa (`cpslo-benchmark.md` §1).
   - **The thresholds are swept.** Done at SB.CPSLO (`cpslo-benchmark.md` §6).
   - **A held-out test passes:** the acoustics group's pairs, or later SB.CPSLO launches
     scored with the rules frozen now.

## 6. What public data alone can do first

These need no data from the acoustics group:

1. **The corridor inventory.** Done: `corridor-check.md` (§4.3). Still to add: each usable
   station's site class (measured Vs30 where it exists, §4.4).
2. **Coupling over time at SB.CPSLO.** Public-data pilot done; not a validated method
   (`cpslo-benchmark.md`, preliminary; §2). Of the 36 LZ-4 landings since its pressure
   sensor began (2020-01), 34 have data; at 1–10 Hz they give a ratio at 22 booms and an
   upper bound at 4, and 8 lost the boom in wind noise. Still to do: H2, the coupling
   against rainfall at San Luis Obispo; and the held-out test of the waveform fit (§5,
   item 9).
3. **Boom-to-launch ratios across the network.** For every LZ-4 launch, the ratio at every
   usable station (§4.3). Its scatter at one station over launches, and its relation to
   rain, bounds how much the ground can change; its pattern between stations shows the site
   effect without any microphone.
4. **Footprint of flyback booms.** Begun for the three fall LZ-4 landings (detected out to
   164 km, §4.3). Extend to all 38 LZ-4 landings and map the directions.
5. **Ascent booms on the far stations.** Done in first form:
   `research-booms-fall2026.md` (picks at all 19 fall launches, approximate trajectories,
   Vandenberg soundings to about 31 km). Still to do: winds to 1 hPa (ERA5), ray tracing
   with winds, and the earlier years. This prepares the pairing with the far microphones.

## 7. Risks

- **No data, late data, or narrow terms.** §6 stands on its own and still answers part of
  Q1 and H2 at SB.CPSLO.
- **Pairs are not co-located.** Separation can swamp the coupling differences (lit. 35).
  Mitigation: nearest pairs, the separation covariate, and SB.CPSLO as the anchor. A
  seismometer placed beside one microphone would settle it; whether to offer one is open
  (§9).
- **Little rain in fall 2026.** California's wet season starts about November, so the wet
  and dry contrast may be small. Mitigation: extend into winter 2026–27, and use SB.CPSLO's
  six years.
- **Few flyback booms.** Only 3 LZ-4 landings this fall (§4.2); the season is mostly ascent
  booms, which are weaker, longer and less predictable in place (lit. 17). Eased: the
  seismic side has about 15 usable ascent booms this fall (14 of 15 launches from 09-20 on,
  §4.2).
- **Weak signals at far stations.** Eased: measured, not feared (§4.3). Ascent booms gave
  mostly 1–10 µm/s at the quiet hill stations (SNR10 10–525) and 10–140 µm/s at the low
  sites near the coast, above even those sites' high noise (0.2–3.4 µm/s at 1–10 Hz).
  Ascent booms are mostly below 0.5 psf (24 Pa) (lit. 17); at the Stage 0 couplings (about
  0.4–1.6 µm/s per Pa) a few µm/s means a few pascals, but the low sites' values would mean
  tens. Booms that weak may still be lost in the noise at some launches and sites.
- **Microphone low frequencies.** The data cards' cutoffs and the restoring filter (lit. 16,
  20) must be in the responses we receive; otherwise use only higher bands.
- **Gaps.** Stage 0 found missing data at CI.NJQ and SB.CPSLO on some dates
  (`stage0-report.md` §6). Every analysis reports which pairs were missing.
- **Source and path vary.** Boom strength and footprint change with each launch's
  trajectory and the winds, so ratios are always taken for the same boom at the same
  moment, never across launches.

## 8. The pilot

Scope only: this plan sets no schedule or effort. The next step is a first meeting with the
acoustics group to talk it over.

- **Launches:** 3 to 5 from fall 2026, chosen with the acoustics group. From the seismic
  side (`research-booms-fall2026.md` §6): 11-07 USSF-432 and 11-21 USSF-317 (ascent booms
  on 18–19 stations); 11-22 NROL-136 (an ascent boom on 24 stations, the flyback boom and
  its stratospheric return); 10-10 SDA T1TL-A (ascent and flyback booms, at night).
  09-06 Starlink 15-24 is the null case: no ascent boom on the mainland seismometers. If the
  microphones in Ventura County also heard nothing, the September switch is real; if they
  heard a boom, it measures the seismometers' detection limit.
- **Data from the group:** for those launches, the times, the coordinates of the microphones
  that recorded them, peak overpressure per microphone, and waveforms with each channel's
  response.
- **Public data:** the paired seismic stations' records (§4.3), and rainfall and soil
  moisture for the days before each launch (§4.4).
- **Analysis:** align the microphone records with the seismic boom onsets, then pick the
  booms on both; peak, RMS and spectral coupling (§5, items 1–3); separation as a covariate
  (item 6); set beside wetness (item 5). The first result to aim for: coupling at one
  low-ground and one hill station, the H1 test (§4.3).
- **Done when:** coupling is measured at every pair where the boom clears the noise (SNR10
  at least 3, as in Stage 0), with its scatter, and the group has seen the results.
- **Go/no-go:** if coupling is usable at even a few sites, extend the study to the whole
  season and, if the group wishes, write it up together. If not, stop there.
- **Kept private:** tables that contain the group's values stay outside the repo (D12)
  until the group agrees otherwise.

## 9. Open questions

- What "QUIETBASE filters" are, and how the seismic network could help (ask the BYU Civil and
  Construction Engineering colleague; `collaboration.md` ask 4).
- Whether PASCAL is the network behind ECOBOOM (`collaboration.md` ask 6).
- Whether to offer a co-located seismometer beside one microphone (§7).
- For the acoustics group (`research-booms-fall2026.md` §7–8):
  - Were there microphones on the northern Channel Islands? CI.SMI on San Miguel Island
    recorded a boom at every droneship launch.
  - Did the microphones in eastern Ventura County record a second boom at about 12:39:40
    UTC (04:39 PST) on 2026-11-22, NROL-136's late arrival?
  - Did the microphones see the same switch in late September?
  - What upper winds did the group use in its footprint modeling?
- The 6.5–8.5 min energy on SB.CPSLO at launches with an LZ-4 landing (`stage0-report.md`
  §5, finding 3) and the abrupt end of the rumble (§3): both need the trajectory. First
  approximate trajectories, without winds, are in `research-booms-fall2026.md` §5.
