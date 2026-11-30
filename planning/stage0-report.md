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

## 5. Proof of concept: record sections for a few launches

Pending.

## 6. Go/no-go

Pending.
