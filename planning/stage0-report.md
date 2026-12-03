# Stage 0 report: can we see launches? (D9)

Status: **in progress**. Each check lists its date and how to repeat it.

## 1. Browser access (CORS), 2026-11-30

Requests sent from the command line with an `Origin` header, read back for
`Access-Control-Allow-Origin`.

| Service | Station | Dataselect | Note |
| --- | --- | --- | --- |
| EarthScope (`service.earthscope.org/fdsnws`) | `*` | `*` | IU, N4, SB, 1R, 2U |
| SCEDC (`service.scedc.caltech.edu/fdsnws`) | `*` | `*` | CI |
| NCEDC (`service.ncedc.org/fdsnws`) | `*` | `*` | BK |
| Launch Library 2 (`ll.thespacedevs.com`, `lldev.thespacedevs.com`) | `*` | n/a | Checked on the dev server |
| GCAT (`planet4589.org/space/gcat/`) | none | n/a | Scripts only (D8) |

**Result:** the apps can fetch stations, waveforms and the launch list directly from a
browser; no server of our own is needed.

## 2. Launch Library 2 locations and pads, 2026-11-30

| Site | LL2 location | Main pads (LL2 pad id) |
| --- | --- | --- |
| Vandenberg SFB | 11 | SLC-4E (16) 34.632, −120.611; SLC-6 (11) 34.5815, −120.6262; SLC-2W (39) 34.7556, −120.6224; SLC-8 (8) |
| Cape Canaveral SFS | 12 | SLC-40 (80) 28.5619, −80.5774; SLC-41 (29) 28.5834, −80.5830; LC-36A/B (121/122) 28.4706, −80.5422; SLC-37B (38) |
| Kennedy Space Center | 27 | LC-39A (87) 28.6082, −80.6043; LC-39B (4) 28.6271, −80.6210 |
| Starbase (later, D4) | 143 | — |

A launch record in `mode=detailed` gives `net` (liftoff, UTC) with `net_precision` (for
example "SEC": accurate to the second), the pad's coordinates, and for each booster its
landing: attempt, success, type (ASDS = droneship, RTLS = back to land) and the landing
location. The dev server lags production: on 2026-11-30 its newest "previous" launch still
had status "Go".

## 3. Station inventory, 2026-11-30

`tools/stage0/inventory.py` → `tools/stage0/data/inventory.json` and `planning/sensors.md`
(the verified list, with corrections to the first one).

- **Infrasound: one open sensor per site.** Vandenberg: SB.CPSLO (HDF 100 samples/s, with
  HHZ), 61 km from SLC-2W and 75 km from SLC-4E, 2020 to now. Cape: IU.DWPF (BDF 40, with
  HH), 96 to 98 km, 2018-12 to now; then N4.060A (BDF, 160 to 179 km) and N4.656A (BDF,
  204 to 218 km). Other pressure channels are 1 sample/s barometers 110 km or more away.
- **Gaps to check per launch:** SB.CPSLO and N4.060A returned no data on 2026-10-21.
- **Seismic, Vandenberg:** many open stations near the pads: SB.VAFB1 and VAFB2 on the base
  (200 samples/s, since 2020-12), CI.GATR 12 to 13 km, CI.LOC 16 km, then CI and NCEDC
  stations at 30 to 60 km. NC.PTQ (5 km) ended 2025-04.
- **Seismic, Cape:** sparse. IU.DWPF (96 km) and N4.060A (160 km) now; in 2018 to 2021 also
  seven 1R stations 1 to 7 km from the pads (BHP1 to BHP4, BHP6, FIREP, TANKP; EH 200).
- **Network 1R's pressure sensors at the pads, including S39A1 to S39A3 at pad 39A in
  2022, returned no data** at any time tried, though the metadata mark them open. Either
  they were never archived or they are held back: ask EarthScope or the principal
  investigator. A new 1R "Kennedy Space Center Seismo-Acoustic Network" (2026 to 2027,
  DOI 10.7914/js1e-s768) is registered but has no stations yet: watch it.
- EarthScope answers "no data" (HTTP 204), not "restricted", when it sends nothing. NCEDC
  needs the `certifi` certificate bundle in Python.

## 4. Launch history since 2016, 2026-11-30

`tools/stage0/launches.py` → `tools/stage0/data/launches.json` and `launches.csv` (846
launches); sources and terms in `planning/launch-sources.md`; decision D10.

- **Sources.** The LL2 dev server holds only about one year (oldest launch 2025-11-30), so
  launches before that come from GCAT. Booster landings on land come from LL2 production's
  landings endpoint. The last year is LL2 in full, updated from production.
- **Launches per year** (orbital, plus missile and suborbital tests):

  | Year | Vandenberg | Cape |
  | --- | --- | --- |
  | 2016 | 3 + 4 | 18 |
  | 2017 | 9 + 5 | 19 |
  | 2018 | 9 + 4 | 20 |
  | 2019 | 3 + 7 | 16 + 1 |
  | 2020 | 1 + 4 | 30 + 1 |
  | 2021 | 7 + 3 | 31 |
  | 2022 | 16 + 3 | 57 |
  | 2023 | 30 + 5 | 72 |
  | 2024 | 47 + 4 | 93 + 1 |
  | 2025 | 66 + 4 | 109 + 1 |
  | 2026 (to Nov 30) | 76 + 4 | 62 + 1 |

- **Boosters landing on land (a sonic boom near the pad):** 109 launches. At the Cape: LZ-1
  54, LZ-2 20, LZ-40 9, with two boosters in 12 Falcon Heavy launches. At Vandenberg: LZ-4
  38. One failed (CRS-16).
- **Liftoff times.** LL2 times are to the second for 142 of 152 launches; GCAT's for 470 of
  694. All 152 LL2 launches match GCAT: 133 exactly, 3 within 5 s, 7 more than 5 s apart.
  The worst is USSF-259 at 1,282 s; check it before using that launch. Times derived from
  the 98 earlier land landings match GCAT except Sentinel-6B (+10 s).
- **Candidates for the proof of concept** (LL2 and GCAT agree to the second unless noted):
  - Vandenberg, SLC-4E with an LZ-4 landing: CSG-3 2026-01-03T02:09:16Z; NROL-179
    2026-06-19T08:50:45Z; SDA T1TL-A 2026-10-10T07:39:44Z.
  - Pad 39A in 2022 (network 1R): 18 launches; those landing on land are USSF-44
    (Falcon Heavy, 2022-11-01T13:41:00Z, LZ-1 and LZ-2) and 2022-12-08T22:27:48Z (LZ-1).
  - Cape with land landings: Falcon Heavy Psyche 2023-10-13T14:19:43Z (LC-39A, LZ-1 and
    LZ-2); Crew-10 2025-03-14T23:03:48Z (LC-39A, LZ-1); Crew-12 2026-02-13T10:15:56Z
    (SLC-40, LZ-40; GCAT 1 s earlier).
  - Large or different vehicles: SLS Artemis I 2022-11-16T06:47:44Z and Artemis II
    2026-04-01T22:35:12Z (LC-39B); Vulcan 2026-02-12T09:22:00Z; Atlas V Starliner CFT
    2024-06-05T14:52:15Z; Delta IV Heavy NROL-91 2022-09-24T22:25:30Z (Vandenberg SLC-6).
    New Glenn times are known only to the minute. No Starship launches from the Cape yet.

## 5. Proof of concept: record sections for a few launches, 2026-11-30

Session D1-stage0-proof. Script: `tools/stage0/proof.py` (its docstring says how to run it;
downloads are cached, about 140 requests). Figures: `planning/img/stage0/`.

**Method.**
- Data: T0 − 5 min to T0 + 20 min (T0 + 25 min at the Cape, where the stations are
  farther away). The instrument response is removed (pressure in Pa, seismic in m/s).
  Three bands: 0.05–1, 0.5–5 and 1–10 Hz.
- Times: liftoff (T0) and booster landing times for 2026 come from LL2 (landing from the
  dev server's `timeline`). For 2019, GCAT gives only the minute. T0 was taken from the 1R
  pad seismometers: air-wave onset minus distance / 0.34 km/s, median over stations.
  Arabsat-6A: GCAT minute + 4.6 s; STP-2: − 4.4 s. The air wave builds up slowly, so this
  is good to about 5 s. The 2019 landing times are unknown: assumed T0 + 7.5 min.
- Predicted arrivals: launch = T0 + d / 0.34 km/s (d = distance to the pad); boom =
  landing + d / 0.34 km/s (d = distance to the landing zone), as asked.
- SNR: noise = RMS of the 3 min before T0. Launch window: d/0.35 − 10 s to d/0.18 + 60 s
  after T0, cut where the boom window starts. Boom window: landing + d/0.35 − 45 s to
  landing + d/0.28 + 30 s (+ 120 s when the landing time is assumed). SNR = RMS in the
  window / noise RMS. SNR10 = largest 10 s RMS in the window / noise RMS: short booms
  are diluted in a long window, so SNR10 is the better guide for them.
- "Seen": SNR10 ≥ 3 in some band and an arrival that is clear by eye at a sensible time.
  The eye matters: local noise gave SNR10 = 45 at SB.CPSLO HHZ with no launch signal.
- Onset: first 1 s RMS above 5 × noise RMS inside the window, in the best band ("–":
  none).

**Launches.**

| Key (figure names) | Launch | T0 (UTC) | Pad | Booster landing |
| --- | --- | --- | --- | --- |
| vafb-csg3 | Falcon 9 CSG-3 | 2026-01-03 02:09:16 | SLC-4E | LZ-4, T0 + 503 s |
| vafb-nrol179 | Falcon 9 NROL-179 | 2026-06-19 08:50:45 | SLC-4E | LZ-4, T0 + 463 s |
| vafb-sdat1tla | Falcon 9 SDA T1TL-A | 2026-10-10 07:39:44 | SLC-4E | LZ-4, T0 + 439 s |
| vafb-starlink17-45 | Falcon 9 Starlink 17-45 | 2026-06-25 03:30:38 | SLC-4E | droneship (contrast: no boom near the pad) |
| cape-fh-roman | Falcon Heavy Nancy Grace Roman | 2026-08-30 11:26:04 | LC-39A | side boosters, LZ-40 and LZ-2, T0 + 460 s |
| cape-crew12 | Falcon 9 Crew-12 | 2026-02-13 10:15:56 | SLC-40 | LZ-40, T0 + 462 s |
| cape-artemis2 | SLS Artemis II | 2026-04-01 22:35:12 | LC-39B | none |
| cape-fh-arabsat6a | Falcon Heavy Arabsat-6A | 2019-04-11 22:35:04.6 | LC-39A | side boosters, LZ-1 and LZ-2, assumed |
| cape-fh-stp2 | Falcon Heavy STP-2 | 2019-06-25 06:29:55.6 | LC-39A | side boosters, LZ-1 and LZ-2, assumed |

**Stations.**
- Vandenberg: CI.GATR, CI.LOC, SB.VAFB2, CI.LCP, CI.NJQ, BK.PABC (HHZ) and SB.CPSLO (HDF
  and HHZ). CI.NJQ had no data for NROL-179 and Starlink 17-45.
- Cape: IU.DWPF (BDF; BHZ, because HHZ has gaps at these times), N4.060A and N4.656A (BDF
  and HHZ). N4.060A had no data for FH Roman. 2019: N4.656A not requested.
- 2019 pad seismometers (EHZ): BHP1, BHP2, BHP4 and FIREP for Arabsat-6A; FIREP and TANKP
  for STP-2. BHP3 and BHP6 had no data; TANKP had none for Arabsat-6A, BHP1 to BHP4 none
  for STP-2. BHP7 and BHP8 return data, but the two are identical sample for sample and
  show no launch at STP-2, so they were left out.

**Results.** Times in seconds after T0. Distances in km to the pad and, in brackets, to
the first landing zone.

| Launch | Station, channel | km: pad (LZ) | Launch: predicted / onset (s) | Launch: band (Hz), SNR / SNR10 | Seen | Boom: predicted / onset (s) | Boom: band (Hz), SNR / SNR10 | Seen | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSG-3 | CI.GATR HHZ | 13 (14) | 39 / 50 | 1–10, 33.0 / 69 | yes | 543 / 502 | 1–10, 39.4 / 114 | yes |  |
| CSG-3 | CI.LOC HHZ | 16 (17) | 48 / 47 | 1–10, 30.9 / 52 | yes | 552 / 516 | 1–10, 88.4 / 258 | yes |  |
| CSG-3 | SB.VAFB2 HHZ | 24 (24) | 70 / 108 | 1–10, 8.0 / 15 | yes | 573 / 537 | 1–10, 19.2 / 58 | yes |  |
| CSG-3 | CI.LCP HHZ | 32 (33) | 95 / 148 | 0.5–5, 6.1 / 11 | yes | 599 / 553 | 0.5–5, 7.6 / 18 | yes |  |
| CSG-3 | CI.NJQ HHZ | 41 (42) | 121 / 128 | 1–10, 31.8 / 47 | yes | 625 / 582 | 1–10, 42.5 / 134 | yes |  |
| CSG-3 | BK.PABC HHZ | 58 (58) | 172 / 212 | 1–10, 3.7 / 7.3 | yes | 675 / 636 | 1–10, 2.9 / 7.7 | yes | weak, emergent launch |
| CSG-3 | SB.CPSLO HDF | 74 (74) | 219 / 416 | 0.5–5, 2.5 / 6.6 | unclear | 722 / 682 | 0.5–5, 2.3 / 5.9 | yes | energy at 6.5 to 8.5 min, not at the predicted time; boom weak (11.4 min) |
| CSG-3 | SB.CPSLO HHZ | 74 (74) | 219 / 303 | 1–10, 9.3 / 45 | no | 722 / 681 | 1–10, 1.6 / 3.2 | no | big signal at 6.6 min is seismic (not on HDF), not the launch |
| NROL-179 | CI.GATR HHZ | 13 (14) | 39 / 37 | 1–10, 90.4 / 167 | yes | 503 / 457 | 1–10, 21.9 / 56 | yes | boom at 7.4 min, before touchdown |
| NROL-179 | CI.LOC HHZ | 16 (17) | 48 / 47 | 1–10, 86.1 / 134 | yes | 512 / 466 | 1–10, 56.8 / 139 | yes |  |
| NROL-179 | SB.VAFB2 HHZ | 24 (24) | 70 / 78 | 1–10, 11.3 / 18 | yes | 533 / 486 | 1–10, 14.3 / 42 | yes |  |
| NROL-179 | CI.LCP HHZ | 32 (33) | 95 / 102 | 1–10, 37.5 / 58 | yes | 559 / 512 | 1–10, 12.3 / 24 | yes |  |
| NROL-179 | BK.PABC HHZ | 58 (58) | 172 / 220 | 1–10, 3.4 / 4.9 | yes | 635 / 591 | 1–10, 3.5 / 10 | yes | weak, emergent launch |
| NROL-179 | SB.CPSLO HDF | 74 (74) | 219 / 227 | 1–10, 6.6 / 13 | yes | 682 / 638 | 1–10, 7.4 / 22 | yes | launch from 3.7 min, peak near 8 min; boom 1.7 Pa, the largest pressure at 1–10 Hz; with the full response removed (0.1–40 Hz) a 3.3 s train of distorted N-waves, the clearest Δp ≈ 1.2 Pa, τ ≈ 0.42 s (corrected 2026-12-01, R1-science-review) |
| NROL-179 | SB.CPSLO HHZ | 74 (74) | 219 / 228 | 1–10, 2.7 / 5.4 | yes | 682 / 638 | 1–10, 3.1 / 8.8 | yes | weak; same times as HDF (air-to-ground coupling) |
| SDA T1TL-A | CI.GATR HHZ | 13 (14) | 39 / 63 | 1–10, 44.4 / 80 | yes | 479 / 444 | 1–10, 123.1 / 357 | yes |  |
| SDA T1TL-A | CI.LOC HHZ | 16 (17) | 48 / 47 | 1–10, 57.0 / 111 | yes | 488 / 447 | 1–10, 140.2 / 409 | yes |  |
| SDA T1TL-A | SB.VAFB2 HHZ | 24 (24) | 70 / 114 | 1–10, 3.4 / 5.8 | yes | 509 / 499 | 1–10, 5.6 / 16 | yes | weaker than its neighbors |
| SDA T1TL-A | CI.LCP HHZ | 32 (33) | 95 / 102 | 1–10, 21.8 / 37 | yes | 535 / 494 | 1–10, 42.8 / 131 | yes |  |
| SDA T1TL-A | CI.NJQ HHZ | 41 (42) | 121 / 128 | 1–10, 40.4 / 70 | yes | 561 / 514 | 1–10, 23.4 / 73 | yes |  |
| SDA T1TL-A | BK.PABC HHZ | 58 (58) | 172 / 231 | 1–10, 3.1 / 5.2 | yes | 611 / 602 | 1–10, 2.8 / 8.7 | yes | weak, emergent launch |
| SDA T1TL-A | SB.CPSLO HDF | 74 (74) | 219 / 443 | 1–10, 2.0 / 4.2 | yes | 658 / 649 | 1–10, 2.7 / 8.5 | yes | launch emergent, peak 8.2 min (after the window, so SNR low); clear boom at 10.9 min |
| SDA T1TL-A | SB.CPSLO HHZ | 74 (74) | 219 / 435 | 1–10, 1.3 / 2.8 | no | 658 / 628 | 1–10, 1.7 / 4.4 | yes | boom weak, 0.5-5 Hz |
| Starlink 17-45 | CI.GATR HHZ | 13 | 39 / 37 | 1–10, 47.0 / 89 | yes | n/a | n/a | n/a |  |
| Starlink 17-45 | CI.LOC HHZ | 16 | 48 / 54 | 1–10, 22.1 / 42 | yes | n/a | n/a | n/a |  |
| Starlink 17-45 | SB.VAFB2 HHZ | 24 | 70 / 78 | 1–10, 5.6 / 9.8 | yes | n/a | n/a | n/a |  |
| Starlink 17-45 | CI.LCP HHZ | 32 | 95 / 103 | 1–10, 12.0 / 20 | yes | n/a | n/a | n/a |  |
| Starlink 17-45 | BK.PABC HHZ | 58 | 172 / 181 | 1–10, 2.7 / 5.1 | yes | n/a | n/a | n/a | 3.2 to 4.5 min |
| Starlink 17-45 | SB.CPSLO HDF | 74 | 219 / 229 | 1–10, 1.9 / 4.8 | yes | n/a | n/a | n/a | 3.8 to 4.5 min, on the 0.34 km/s line |
| Starlink 17-45 | SB.CPSLO HHZ | 74 | 219 / 210 | 1–10, 2.1 / 6.0 | no | n/a | n/a | n/a | bursts at 2.9 and 8.3 min are local: the first comes before sound could |
| FH Roman | IU.DWPF BDF | 98 (98) | 289 / 320 | 0.5–5, 30.3 / 105 | yes | 748 / 698 | 0.5–5, 31.2 / 88 | yes | weak from 5.3 min, main arrival 9.3 to 10 min; booms 12.0 and 13.2 min |
| FH Roman | IU.DWPF BHZ | 98 (98) | 289 / 604 | 1–10, 1.4 / 3.8 | unclear | 748 / – | 1–10, 1.2 / 2.2 | unclear | faint 3 to 10 Hz at the loudest pressure arrivals; borehole sensor (162 m) |
| FH Roman | N4.656A BDF | 206 (211) | 606 / 732 | 0.5–5, 10.2 / 26 | yes | 1080 / 1018 | 0.5–5, 14.6 / 36 | yes | launch 12 to 15.5 min (0.29 to 0.22 km/s); booms 17 to 19 min |
| FH Roman | N4.656A HHZ | 206 (211) | 606 / 761 | 1–10, 2.1 / 4.3 | unclear | 1080 / – | 1–10, 1.4 / 1.9 | no | burst at 12.7 to 14 min |
| Crew-12 | IU.DWPF BDF | 98 (98) | 287 / 294 | 1–10, 14.9 / 64 | yes | 750 / 726 | 1–10, 9.1 / 34 | yes | launch 5.0 to 5.6 min (0.31 km/s); boom 12.1 min, more at 14 to 16.7 min |
| Crew-12 | IU.DWPF BHZ | 98 (98) | 287 / – | 1–10, 1.4 / 2.4 | no | 750 / – | 1–10, 1.3 / 2.3 | no | borehole sensor |
| Crew-12 | N4.060A BDF | 170 (171) | 501 / – | 0.5–5, 1.1 / 1.8 | no | 964 / – | 0.5–5, 1.1 / 1.7 | no | noise only 0.003 Pa: sensor dead or mis-scaled? |
| Crew-12 | N4.060A HHZ | 170 (171) | 501 / – | 1–10, 1.0 / 2.1 | no | 964 / – | 1–10, 1.2 / 1.7 | no |  |
| Crew-12 | N4.656A BDF | 211 (211) | 620 / 978 | 0.05–1, 4.6 / 20 | unclear | 1082 / 1051 | 0.05–1, 10.9 / 42 | yes | arrival at 16.3 min (launch or boom?); boom 18.2 min |
| Crew-12 | N4.656A HHZ | 211 (211) | 620 / – | 1–10, 1.3 / 2.9 | no | 1082 / 1092 | 1–10, 1.3 / 3.8 | yes | weak; same impulse as BDF at 18.2 min |
| Artemis II | IU.DWPF BDF | 98 | 288 / – | 0.05–1, 0.6 / 1.4 | no | n/a | n/a | n/a | windy (noise 0.6 Pa) |
| Artemis II | IU.DWPF BHZ | 98 | 288 / – | 0.05–1, 1.1 / 1.8 | no | n/a | n/a | n/a |  |
| Artemis II | N4.060A BDF | 178 | 524 / 587 | 1–10, 1.9 / 10 | unclear | n/a | n/a | n/a | one impulse at 11.7 min, also on HHZ |
| Artemis II | N4.060A HHZ | 178 | 524 / 704 | 1–10, 1.2 / 3.9 | unclear | n/a | n/a | n/a | same impulse |
| Artemis II | N4.656A BDF | 204 | 599 / 1027 | 1–10, 1.0 / 3.9 | no | n/a | n/a | n/a | noise bursts throughout |
| Artemis II | N4.656A HHZ | 204 | 599 / 805 | 1–10, 1.7 / 4.9 | no | n/a | n/a | n/a | 13.5 to 14.5 min is seismic (not on BDF) |
| FH Arabsat-6A (2019) | 1R.BHP1 EHZ | 5 (10) | 15 / 4 | 0.5–5, 82.9 / 163 | yes | 480 / 456 | 1–10, 32.9 / 136 | yes |  |
| FH Arabsat-6A (2019) | 1R.BHP2 EHZ | 5 (10) | 14 / 4 | 0.5–5, 94.0 / 204 | yes | 480 / 457 | 1–10, 31.4 / 129 | yes |  |
| FH Arabsat-6A (2019) | 1R.BHP4 EHZ | 5 (10) | 14 / 4 | 0.5–5, 80.0 / 161 | yes | 480 / 456 | 1–10, 31.3 / 129 | yes |  |
| FH Arabsat-6A (2019) | 1R.FIREP EHZ | 7 (10) | 19 / 9 | 1–10, 352.7 / 668 | yes | 480 / 436 | 1–10, 118.9 / 489 | yes | booms at 7.3 to 7.8 min |
| FH Arabsat-6A (2019) | IU.DWPF BDF | 98 (97) | 289 / – | 0.5–5, 1.0 / 2.6 | no | 734 / – | 1–10, 1.1 / 2.4 | no |  |
| FH Arabsat-6A (2019) | IU.DWPF BHZ | 98 (97) | 289 / – | 0.05–1, 1.0 / 1.8 | no | 734 / – | 1–10, 1.3 / 2.6 | no |  |
| FH Arabsat-6A (2019) | N4.060A BDF | 176 (162) | 517 / 650 | 0.5–5, 1.4 / 3.8 | no | 925 / 982 | 1–10, 1.9 / 5.2 | unclear | impulse at 6.6 min is too early for sound |
| FH Arabsat-6A (2019) | N4.060A HHZ | 176 (162) | 517 / – | 1–10, 0.9 / 1.6 | no | 925 / – | 0.05–1, 1.1 / 1.8 | no |  |
| FH STP-2 (2019) | 1R.FIREP EHZ | 7 (10) | 19 / 10 | 1–10, 704.8 / 1329 | yes | 480 / 434 | 1–10, 274.6 / 1134 | yes | boom peak at 8.9 min (landing later than assumed); onset = window start (launch coda) |
| FH STP-2 (2019) | 1R.TANKP EHZ | 11 (10) | 31 / 25 | 1–10, 213.2 / 338 | yes | 479 / 433 | 1–10, 159.3 / 653 | yes | boom peak at 8.9 min; onset = window start (launch coda) |
| FH STP-2 (2019) | IU.DWPF BDF | 98 (97) | 289 / 311 | 0.5–5, 69.3 / 209 | yes | 734 / 681 | 0.5–5, 403.4 / 1949 | yes | launch from 5.2 min, peak 8.8 min; boom 13.8 min, 45 to 57 Pa |
| FH STP-2 (2019) | IU.DWPF BHZ | 98 (97) | 289 / 481 | 1–10, 4.7 / 14 | yes | 734 / 818 | 1–10, 11.6 / 50 | yes | coupled, at the pressure times |
| FH STP-2 (2019) | N4.060A BDF | 176 (162) | 517 / 513 | 0.5–5, 55.5 / 301 | yes | 925 / 867 | 0.5–5, 34.6 / 131 | yes | launch from 8.6 min (0.34 km/s), 10 Pa impulse at 12.7 min; booms 14.5 to 16 min |
| FH STP-2 (2019) | N4.060A HHZ | 176 (162) | 517 / 762 | 1–10, 2.9 / 13 | yes | 925 / 872 | 1–10, 4.7 / 21 | yes | coupled, at the pressure times |

**Figures.** Each launch has a record section (`<key>_section.png`: pressure left, seismic
right, one row per band; each trace scaled to its peak in the launch window, louder parts
clipped; gray lines: sound from the pad at 0.34, 0.31 and 0.28 km/s; red ticks: predicted
boom) and a spectrogram of the best pressure channel with the seismometer beside it
(`<key>_spec.png`).

![SNR10 against distance, all launches](img/stage0/summary_snr.png)

![SDA T1TL-A, Vandenberg](img/stage0/vafb-sdat1tla_section.png)

![Crew-12, Cape](img/stage0/cape-crew12_section.png)

![Falcon Heavy STP-2, 2019, with the 1R pad seismometers](img/stage0/cape-fh-stp2_section.png)

The other launches, and three spectrograms:

![CSG-3, Vandenberg](img/stage0/vafb-csg3_section.png)

![NROL-179, Vandenberg](img/stage0/vafb-nrol179_section.png)

![NROL-179, Vandenberg: spectrogram](img/stage0/vafb-nrol179_spec.png)

![Starlink 17-45, Vandenberg (droneship landing, no boom)](img/stage0/vafb-starlink17-45_section.png)

![Falcon Heavy Nancy Grace Roman, Cape](img/stage0/cape-fh-roman_section.png)

![Falcon Heavy Nancy Grace Roman, Cape: spectrogram](img/stage0/cape-fh-roman_spec.png)

![Artemis II, Cape](img/stage0/cape-artemis2_section.png)

![Falcon Heavy Arabsat-6A, 2019, Cape](img/stage0/cape-fh-arabsat6a_section.png)

![Falcon Heavy STP-2, 2019, Cape: spectrogram (N4.060A)](img/stage0/cape-fh-stp2_spec.png)

**What we learned.**

1. **Vandenberg, seismic: every launch is seen.** All four launches show on every station
   out to 41 km (SNR10 6 to 170) and, more weakly, on BK.PABC at 58 km. The signal is
   emergent, 1 to 4 min long and strongest at 1–10 Hz. The onsets fall on lines of 0.26 to
   0.35 km/s through T0 (intercepts −3 to +8 s). So this is sound in the air shaking the
   ground near each station (air-to-ground coupling), not a wave through the ground.
2. **The booster sonic boom is the strongest signal at Vandenberg.** All three LZ-4
   landings give a short, often double, impulse on every seismic station out to 59 km
   (SNR10 up to 400) and on SB.CPSLO's pressure sensor at 75 km. It comes 10 to 50 s
   (mostly about 40 s) *before* landing + d / 0.34 km/s. Fits of onset against distance give 0.30 to 0.35
   km/s, with the boom leaving the landing zone 38 to 48 s before LL2's landing time.
   The boom is made during the supersonic descent, before touchdown; the nearest stations
   record it before the landing time itself. The droneship launch (Starlink 17-45) shows
   the launch and no boom, as expected.
3. **SB.CPSLO, the only infrasound sensor at Vandenberg (75 km),** sees all three booms (one
   weak) and three of four launches. On the droneship launch the launch arrives on time
   (3.8 to 4.5 min). On the three launches with a land landing it starts near the 0.34
   km/s line but peaks 7 to 8 min after T0, far later than sound from the pad. This is
   probably sound made by the rocket or the returning booster high up; not resolved here.
4. **Air-to-ground coupling.** Where a pressure sensor and a seismometer sit together, the
   strong pressure arrivals show on the seismometer at the same moment: about 0.3 µm/s
   per Pa at SB.CPSLO and about 1 µm/s per Pa at N4.060A (a 10 Pa impulse gave 10 µm/s).
   IU.DWPF's seismometer, in a borehole 162 m deep, barely shows them. Local seismic noise
   can look like a signal (SB.CPSLO HHZ at CSG-3 and Starlink 17-45); the pressure channel
   decides.
5. **Cape, far stations: pressure works, seismic mostly does not.** IU.DWPF (98 km) saw
   three of five launches (FH Roman, Crew-12, STP-2) and their booms; N4.656A (206 to
   211 km) saw FH Roman and Crew-12's boom; N4.060A (176 km) saw only STP-2 (no data for
   FH Roman, a dead pressure channel at Crew-12, nothing clear at the April launches). Seismic channels show only the loudest arrivals (STP-2; Crew-12's boom at
   N4.656A). Two hours of IU.DWPF and N4.060A pressure around three launches are quiet except
   in the 20 min after T0, so these arrivals belong to the launches (not thunder).
6. **Misses.** The two launches not clearly seen at any far station were April evening
   launches near 22:35 UTC: Arabsat-6A (2019) and Artemis II (2026), though SLS is the loudest rocket.
   Wind noise at IU.DWPF was high during Artemis II (0.6 Pa). In spring the stratospheric
   winds turn around, so sound ducts toward the west may be weak. This is a guess to test
   with more launches and an atmosphere model.
7. **Far arrivals and the stratosphere.** First arrivals at the far stations come near
   0.31 to 0.34 km/s from the pad (Crew-12 at IU.DWPF; STP-2 at IU.DWPF and N4.060A). The
   largest come later: apparent speeds of 0.16 to 0.29 km/s from the pad at T0 (IU.DWPF 8.8
   to 10 min, N4.060A 12.7 min, N4.656A 12 to 15.5 min; corrected 2026-12-01 from "0.16 to
   0.24", R1-science-review: N4.656A at 206 km from 12 min gives 0.29). Such speeds fit
   sound returned from the stratosphere, and sound made by the rocket high up and
   downrange. Which part of the flight made each arrival needs the trajectory and an
   atmosphere model.
8. **The 2019 pad seismometers (1R, 5 to 11 km)** give textbook records: the launch at
   SNR10 160 to 1300 and both side boosters' booms at 130 to 1100 (peaks). The booms reached the
   pad stations at 7.3 to 7.8 min for Arabsat-6A but about 8.9 min for STP-2, so STP-2's
   boosters landed about a minute later than assumed. Weak shaking starts 4 to 10 s after
   liftoff, before the air wave (due at 14 to 31 s): probably vibration through the
   ground from the pad.
9. **Bands.** 1–10 Hz is best for the seismometers and the near pressure sensor; 0.5–5 Hz
   for the far pressure sensors. 0.05–1 Hz helped once (N4.656A, Crew-12); for the
   seismometers it shows mostly ocean microseisms.

## 6. Go/no-go

**Decision (Gus, 2026-11-30): go, as recommended below (D13).** Stage 1 uses the seven
samples listed in D13; the late far arrivals are deferred until trajectories and an
atmosphere model are in hand.

**Recommendation (D1-stage0-proof; M1 and Gus decide): go.** At the Cape, set the scope
to "pressure first, and not every launch is seen".

Reasons:
- **Vandenberg:** every launch and every booster boom is clear on six open seismic stations
  13 to 59 km away, with times that match sound from the pad and the landing zone. The
  pressure sensor at 75 km adds the booms and most launches. This alone supports the
  Launch Explorer.
- **Cape:** no open seismometer near the pads today, but the open pressure sensors 98 to
  211 km away saw three of five launches and their booms, some at SNR10 above 100. The
  2019 1R pad seismometers add near-field examples.
- All data used are open, with responses, from the three data centers that allow browser
  requests (§1).

**Stage 1 offline samples (six):**
1. SDA T1TL-A (2026-10-10, Vandenberg, LZ-4): the clearest boom; launch on six stations;
   boom on SB.CPSLO pressure.
2. NROL-179 (2026-06-19, Vandenberg, LZ-4): the best SB.CPSLO case, launch and boom on
   pressure and seismic (coupling).
3. Starlink 17-45 (2026-06-25, Vandenberg, droneship): the contrast, launch and no boom.
4. Crew-12 (2026-02-13, Cape, LZ-40): launch at IU.DWPF on the 0.31 km/s line; booms at
   IU.DWPF and N4.656A (pressure and seismic).
5. Falcon Heavy STP-2 (2019-06-25, Cape): pad seismometers at 7 and 11 km plus IU.DWPF and
   N4.060A, the strongest far arrivals (T0 from the pad stations).
6. Falcon Heavy Nancy Grace Roman (2026-08-30, Cape): late (stratospheric) arrivals out
   to 206 km.

Optional seventh: Artemis II, "a big launch we did not see", to teach that the atmosphere
matters.

**Launch Explorer defaults:**
- Vandenberg: CI.GATR, CI.LOC, SB.VAFB2 (or VAFB1), CI.LCP, CI.NJQ, BK.PABC (HHZ) and
  SB.CPSLO (HDF and HHZ), 1–10 Hz.
- Cape: IU.DWPF, N4.060A and N4.656A pressure (BDF), 0.5–5 Hz; N4.060A and N4.656A HHZ,
  1–10 Hz. IU.DWPF's borehole seismometer off by default.
- Bands offered: 1–10 Hz and 0.5–5 Hz; 0.05–1 Hz as an extra.
- Window: T0 − 5 to T0 + 20 min (Vandenberg), to T0 + 25 min (Cape).
- Lines: sound from the pad at 0.34, 0.31 and 0.28 km/s. Boom marker at landing − 40 s
  + d / 0.34 km/s (not landing + d / 0.34).
- Scale each trace to its peak in the launch window and clip louder parts (or offer a
  toggle), so the launch stays visible beside the boom.

**Risks:**
- Cape launches are often missed: two of five here, at every far station. The guide must
  say why (wind, season, the path of sound).
- Gaps: N4.060A had no data on 2026-08-30 (and 2026-10-21), and its pressure channel looks
  dead in 2026-02 (noise 0.003 Pa, about 100 times below IU.DWPF); CI.NJQ had no data for
  two of four Vandenberg launches; IU.DWPF HHZ is patchy (BHZ works); SB.CPSLO had none on
  2026-10-21. The app must cope with missing channels and say so.
- Only one pressure sensor at Vandenberg, 75 km away.
- Landing times exist only in the LL2 timeline, and the dev server keeps about a year.
  For older launches an assumed time can be a minute off (STP-2).
- The late far arrivals are not explained yet. Stage 1 should show them as observed.
- SNR alone misleads (local noise); show the predicted windows and let students judge.
- Response: we removed full responses in Python. In the browser a single gain may be
  enough at 0.5–10 Hz, where these sensors are flat; check this in Stage 1.
- Size: about 0.4 MB of miniSEED per channel per launch (about 3 MB per launch), so six
  samples fit easily.

**For M1 (outside this session's files):**
- `planning/sensors.md`: 1R.BHP7 (location 10) and BHP8 do return EHZ data at the 2019
  launches (the table says "no data"), but the two are identical and dead at STP-2.
  N4.060A BDF looks dead in 2026-02. IU.DWPF location 00 is an STS-6A in a 162 m borehole;
  location 10 is a T120 at 20 m.
- The 2019 1R launches need T0 from the pad stations, since GCAT gives only the minute.

## 7. Follow-up: the shape of the traces at Vandenberg (M1, 2026-11-30)

Gus noticed that the seismic traces share one shape: an onset, a short steady part, a
straight-line die-off, then sharp late arrivals. `tools/stage0/envelopes.py` measured it on
a log scale for SDA T1TL-A, NROL-179 and CSG-3 at GATR, LOC, VAFB2, LCP and NJQ (13–41 km),
1–10 Hz, 5 s RMS envelopes (figure below).

![Envelopes at Vandenberg: SDA T1TL-A, NROL-179 and CSG-3, 1–10 Hz, 5 s RMS](img/stage0/vafb-envelopes.png)

- **Onset:** on the sound-speed line from the pad (GATR at 13 km: about 40 s after liftoff).
- **Peak:** 95–110 s after liftoff at CI.GATR and CI.LOC (13–16 km), so the loudest sound
  there comes from the rocket a few kilometers up, not from the pad. (Corrected 2026-12-01,
  R1-science-review: not "at the nearest stations, whatever their distance". At SDA
  T1TL-A, SB.VAFB2 at 24 km peaks at 137 s, and CI.LCP and CI.NJQ show a broad plateau,
  about 150–330 s.)
- **The steady part** is mostly the plots' scaling (each trace scaled to its launch peak).
  On a log scale it is a rounded peak, above half its maximum for 30–70 s.
- **The die-off is exponential:** 4–7 dB per minute. Log-linear fits beat linear ones at
  the nearest stations (R² 0.89–0.96 against about 0.7).
- **The rumble ends** fairly abruptly 6–7 minutes after liftoff at every station: probably
  the last engine sound from far up and downrange. A trajectory would confirm it (Stage 3).
  Partly checked (2026-12-01, R1-science-review): at SDA T1TL-A, sound from MECO (model:
  T+134 s, 63 km up, 27 km downrange) at the mean sound speed below 63 km (0.311 km/s)
  arrives 13–34 s before the observed ends, if the boostback and second-stage burns are
  inaudible. A partial explanation; the timing per launch needs trajectories.
- **The sharp late arrivals are the booster's landing boom**, 7.5–10 minutes after liftoff,
  in order of distance from LZ-4. It is the strongest signal: 1.2 to 6.4 times the launch
  peak in 5 s RMS, and far more in peak amplitude. The ground rings for 30–60 s after it. A
  smaller hump that sometimes follows may be the landing burn (not checked).
- **Why it matters:** the boom is a short, repeatable pulse, close to an ideal test signal
  for coupling (D11). The spread in boom-to-launch ratio between stations and launches is
  the variability the acoustics group's calibrated pressure could explain.

## 8. Follow-up: boom coupling at SB.CPSLO, rechecked (M1, 2026-11-30)

D2's coupling panel gave 2–7 µm/s per Pa at SB.CPSLO, against §5's "about 0.3".
`tools/stage0/coupling.py` measured the boom on both sensors in the same ±5 s window, with
the seismic noise before it and the waveform correlation:

| Launch | Seismometer sees the boom? | µm/s per Pa (0.5–5 / 1–10 / 2–8 Hz) |
| --- | --- | --- |
| NROL-179 | yes: 5–7 times its noise, correlation 0.45–0.73 | 0.36 / 0.86 / 0.95 |
| SDA T1TL-A | barely: 0.4–2.5 times its noise | at most about 0.4–0.5 |
| CSG-3 | yes at 1–10 and 2–8 Hz: 6–8 times its noise, correlation 0.53–0.75; not at 0.5–5 Hz | below the noise (at most 0.30) / 1.61 / 0.98 |

So coupling at SB.CPSLO is about 0.4–1.6 µm/s per Pa where it can be measured, and it
depends on the launch and the band. (Corrected: the first version of `coupling.py` took the
largest pressure after 8 minutes, which for CSG-3 was a late launch arrival, and called its
boom "below the noise". D2-stage1-apps found it; the script now searches only the predicted
boom window, landing + d/0.35 km/s − 45 s to landing + d/0.28 km/s + 30 s. The app's
coupling panel uses the same method and matches these values, `tests/coupling.test.js`.) Where the seismic peak does not beat the noise, a ratio measures the noise, not
the coupling: the app should say "below the seismic noise" there. Differences between
launches and bands are expected; they are what the research track sets out to quantify
(D11; Gus, 2026-11-30).
