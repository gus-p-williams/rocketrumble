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

## 3. Station inventory

Pending (`tools/stage0/inventory.py` → `planning/sensors.md`).

## 4. Launch history since 2016

Pending.

## 5. Proof of concept: record sections for a few launches

Pending.

## 6. Go/no-go

Pending.
