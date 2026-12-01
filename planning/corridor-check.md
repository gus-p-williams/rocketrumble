# Corridor check: seismometer data at the fall 2026 Vandenberg launches

2026-11-30. Script: `tools/research/corridor_check.py` (its docstring says how to run it;
`--offline` rebuilds everything from the cache). Results:
`tools/research/data/corridor-availability.json`. Map: `tools/research/corridor_map.py`.
For the research track (D11; `research-coupling.md` §4.3 and §8). Done by a subagent of
M1-master.

## Summary

- **49 velocity seismometers, not 51.** The corridor has 45 CI, 2 PG and 2 SB stations.
  EarthScope's copy of CI.PLE is stale (SCEDC closed it in 2011). The NP stations in the box
  have accelerometers only.
- **43 of the 49 have complete data at all 19 fall Falcon 9 launches** (T0 − 5 to T0 + 20
  min); 45 at 16 or more.
- **Missing or gappy:** PG.NPD (no data since 2026-06-19), PG.PSD (daytime only, and no
  signal: probably dead), CI.CDM (out since mid-November), CI.CHK (out 10-01 to 10-16),
  CI.MPI (out 11-07 to 11-18), SB.VAFB2 (one 30 s gap).
- **The LZ-4 flyback boom shows at 27, 39 and 36 stations** at the three LZ-4 launches, out
  to 157–164 km in Ventura County. The ascent rumble shows at most stations too.
- **34 stations are usable** (data at 16 or more launches, and the boom seen at 2 or more
  LZ-4 launches). Pilot short list: 11 stations from the pad to Ventura County (§5).

## 1. Method

- **Stations.** FDSN station services (text, channel level): box 34.0–35.1 N, 118.9–120.8 W;
  channels HH?, BH? and EH?; an epoch between 2026-09-01 and 2026-11-30. Each network from its
  home center (D2): SCEDC for CI; NCEDC for PG, BK and NC (no BK or NC velocity station in
  the box); EarthScope for the rest. No Raspberry Shake (AM, D5). All 49 were operating on
  2026-09-01. Vertical channel used: HHZ, else EHZ. Distances are to SLC-4E (34.632,
  −120.611) and LZ-4 (34.633, −120.615); the two differ by 0.4 km at most.
- **Launches.** The 21 Vandenberg launches since 2026-09-01 in
  `tools/stage0/data/launches.json`: 19 Falcon 9 (3 landed at LZ-4) and two missile tests
  (from GCAT, liftoff to the minute only). Table in §2.
- **Availability services first.** One request each to SCEDC (all CI stations) and NCEDC
  (PG). SCEDC's index ended on 2026-09-28. For later dates it returned an empty table,
  although the data were there. So dataselect decides every cell, and the availability
  services are a cross-check. EarthScope's service is retired.
- **Data check.** One dataselect POST per launch and data center, with all its stations,
  T0 − 6 to T0 + 21 min (63 POSTs, about 10 MB each for CI). Where HHZ was incomplete, a
  second POST tried BHZ. Each cell: yes (at most 1 s missing in T0 − 5 to T0 + 20 min), gap
  (some data) or no. Noise: RMS of 1–10 Hz over the 3 min before T0, in nm/s, from the
  channel's scalar sensitivity (approximate; no full response).
- **Booms at the LZ-4 launches.** Landing times from the LL2 dev server's timeline: T0 + 452,
  439 and 454 s. Band-pass 1–10 Hz on raw counts (SNR has no units, so no response removal).
  As in Stage 0: SNR10 = largest 10 s RMS in the window / RMS of T0 − 180 s to T0. Boom
  window: landing − 40 s + d_LZ / 0.34 km/s, ±60 s. Ascent rumble: T0 + d / 0.35 − 10 s to
  T0 + d / 0.18 + 60 s, cut where the boom window starts. Control: SNR10 in 2 min of noise
  only (T0 − 300 to T0 − 180 s). "Seen" (automatic): SNR10 ≥ 3 and at least twice the
  control. Then every station was checked by eye, on a record section and on traces aligned
  on the predicted boom. The eye changed 8 of 139 verdicts; they are listed, with reasons, in
  the script (`BOOM_EYE`) and in the JSON.
- **Not done:** ascent-boom timing for the 16 droneship launches. That needs trajectories
  (Stage 3).
- **Requests:** 96 in all, about 270 MB: 7 station, 7 availability (including the first
  probes), 76 dataselect, 3 LL2 dev, 3 Natural Earth (map).

## 2. Launches

| Key | Launch | T0 (UTC) | Booster |
| --- | --- | --- | --- |
| 09-02 | Starlink Group 15-23 | 2026-09-02 08:42:12 | droneship |
| 09-06 | Starlink Group 15-24 | 2026-09-06 14:26:54 | droneship |
| 09-10 | USSF-153 | 2026-09-10 15:42:30 | droneship |
| 09-17 | USSF-259 | 2026-09-17 01:07:56 | droneship |
| 09-20 | Starlink Group 15-27 | 2026-09-20 01:47:00 | droneship |
| 09-26 | USSF-385 | 2026-09-26 14:00:54 | droneship |
| 10-01 | Transporter 18 | 2026-10-01 18:32:00 | **LZ-4** |
| 10-10 | SDA Tranche 1 Transport Layer A | 2026-10-10 07:39:44 | **LZ-4** |
| 10-10 Mk | Minotaur I Lite, Mk 21-2B RV (missile test, GCAT) | 2026-10-10 07:43 | none |
| 10-13 | Starlink Group 15-25 | 2026-10-13 00:28:11 | droneship |
| 10-16 | USSF-481 | 2026-10-16 00:01:05 | droneship |
| 10-23 | Starlink Group 15-15 | 2026-10-23 22:48:44 | droneship |
| 10-27 | Starlink Group 15-16 | 2026-10-27 07:25:51 | droneship |
| 10-31 | Starlink Group 15-18 | 2026-10-31 04:04:34 | droneship |
| 11-07 | USSF-432 | 2026-11-07 00:48:42 | droneship |
| 11-12 | USSF-627 | 2026-11-12 04:36:30 | droneship |
| 11-18 Mk | Minuteman 3 (missile test, GCAT) | 2026-11-18 07:01 | none |
| 11-21 | USSF-317 | 2026-11-21 04:20:35 | droneship |
| 11-22 | NROL-136 | 2026-11-22 12:23:56 | **LZ-4** |
| 11-24 | USSF-266 | 2026-11-24 16:08:59 | droneship |
| 11-30 | USSF-380 | 2026-11-30 04:22:05 | droneship |

All Falcon 9 launches are from SLC-4E. The Minotaur flew 3 min after SDA T1TL-A, so the two
share one data window.

## 3. Data at each launch

Rows in order of distance from SLC-4E. **Complete:** Falcon 9 launches (of 19) with full data.
**Not complete:** launches with no data (or a gap, marked). **Noise:** median over the
launches, 1–10 Hz, nm/s. **Boom SNR10** at the three LZ-4 launches: in brackets = not seen;
e = verdict by eye; "-" = no data.

| Station | km | Ch. | Complete (of 19 F9) | Not complete | Noise (nm/s) | Boom SNR10 10-01 / 10-10 / 11-22 |
| --- | --- | --- | --- | --- | --- | --- |
| CI.GATR | 13 | HHZ | 19 | - | 141 | 464 / 356 / 319 |
| CI.LOC | 16 | HHZ | 19 | - | 316 | 85 / 409 / 630 |
| SB.VAFB2 | 24 | HHZ | 18 | 09-17 (gap) | 312 | 16 / 16 / 7.7 |
| SB.VAFB1 | 25 | HHZ | 19 | - | 147 | 12 / 17 / 7.1 |
| PG.PSD | 30 | EHZ | 4 | all but 10-01, 10-13, 10-23, 11-24 | 3.7 | (1.0) / - / - |
| CI.LCP | 32 | HHZ | 19 | - | 206 | 2.0e / 131 / 352 |
| CI.BUE | 38 | HHZ | 19 | - | 583 | 15 / 28 / 38 |
| CI.SQC | 39 | HHZ | 19 | - | 740 | (1.8) / 67 / 86 |
| CI.GFS | 40 | HHZ | 19 | - | 170 | 7.7 / 8.3 / 66 |
| CI.NJQ | 41 | HHZ | 19 | - | 62 | 32 / 75 / 282 |
| CI.RSI | 44 | HHZ | 19 | - | 89 | 6.3 / 156 / 209 |
| CI.SMW | 46 | HHZ | 19 | - | 22 | 6.3e / 14 / 20 |
| CI.SYN | 50 | HHZ | 19 | - | 61 | 5.4 / 15 / 106 |
| PG.NPD | 52 | EHZ | 0 | all | - | - / - / - |
| CI.MAN | 57 | HHZ | 19 | - | 36 | 40 / 184 / 418 |
| CI.FIG | 58 | HHZ | 19 | - | 11 | 11 / 25 / 196 |
| CI.SYP | 59 | HHZ | 19 | - | 39 | 35 / 4.9 / 86 |
| CI.LVO | 67 | HHZ | 19 | - | 42 | 6.0 / 21 / 425 |
| CI.SMI | 70 | HHZ | 19 | - | 95 | 30 / 8.9 / 11 |
| CI.QLC | 74 | HHZ | 19 | - | 16 | 2.9e / 11 / 130 |
| CI.MPP | 78 | HHZ | 19 | - | 20 | 11 / (1.0) / 59 |
| CI.HHL | 79 | HHZ | 19 | - | 35 | 21 / 57 / 65 |
| CI.EOC | 80 | HHZ | 19 | - | 289 | (1.6) / 36 / 44 |
| CI.SBC | 85 | HHZ | 19 | - | 158 | (1.5) / 24 / 28 |
| CI.CRY | 92 | HHZ | 19 | - | 18 | 23 / 84 / 466 |
| CI.NCH | 92 | HHZ | 19 | - | 514 | (3.7) / 4.5 / 614 |
| CI.QAD | 95 | HHZ | 19 | - | 412 | (2.1) / 4.7 / (2.9) |
| CI.CFD | 104 | EHZ | 19 | - | 1669 | (2.9) / 5.7 / 5.7 |
| CI.CHR | 112 | HHZ | 19 | - | 14 | (2.6) / 33 / 92 |
| CI.BCW | 115 | HHZ | 19 | - | 18 | 16 / 16 / 110 |
| CI.RYS | 115 | HHZ | 19 | - | 14 | 28 / 16 / 37 |
| CI.CDM | 120 | HHZ | 15 | 11-18 Mk, 11-21, 11-22, 11-24, 11-30 | 52 | 7.8 / 7.1 / - |
| CI.WGR | 123 | HHZ | 19 | - | 9.7 | (1.5) / 5.8 / 17 |
| CI.ABL | 129 | HHZ | 19 | - | 7.6 | 20 / 17 / 32 |
| CI.MPI | 136 | HHZ | 17 | 11-07, 11-12, 11-18 Mk | 35 | 9.1 / 4.0 / (1.6) |
| CI.STC | 136 | HHZ | 19 | - | 205 | (3.2)e / (2.3) / (2.6) |
| CI.SES | 137 | HHZ | 19 | - | 68 | (1.6) / (4.1)e / 8.5 |
| CI.CHI | 137 | HHZ | 19 | - | 3228 | (1.8) / 6.5 / (3.1) |
| CI.LMY | 139 | HHZ | 19 | - | 80 | 11 / 20 / 23 |
| CI.LVY | 143 | HHZ | 19 | - | 2326 | (1.4) / 4.2e / (2.4) |
| CI.MES | 145 | EHZ | 19 | - | 2974 | (1.4) / (0.4) / (3.9) |
| CI.SMT | 150 | EHZ | 19 | - | 898 | (4.1) / (0.8) / (2.5) |
| CI.FRM | 151 | EHZ | 19 | - | 112 | (1.1) / (1.4) / (1.7) |
| CI.CLO | 154 | HHZ | 19 | - | 899 | (1.6) / 4.1e / (1.1) |
| CI.CVW | 156 | HHZ | 19 | - | 135 | (1.6) / 3.1 / 4.9 |
| CI.GDF | 156 | HHZ | 19 | - | 12 | 9.7 / 30 / 33 |
| CI.FMO | 157 | HHZ | 19 | - | 166 | (1.0) / (1.4) / 3.8 |
| CI.MOP | 162 | HHZ | 19 | - | 1339 | (2.3) / 3.4 / (4.2)e |
| CI.CHK | 163 | HHZ | 15 | 10-01, 10-10, 10-10 Mk, 10-13, 10-16 | 43 | - / - / 3.9 |

The full boom tables (predicted and peak times, control, rumble SNR10) are printed by the
script to `tools/research/.cache/tables.md` and are in the JSON.

## 4. Booms at the three LZ-4 launches

|  | 10-01 Transporter 18 | 10-10 SDA T1TL-A | 11-22 NROL-136 |
| --- | --- | --- | --- |
| Local time | 11:32 PDT (day) | 00:39 PDT (night) | 04:23 PST (night) |
| Landing (LL2) | T0 + 452 s | T0 + 439 s | T0 + 454 s |
| Boom seen, 0–50 km | 10 of 12 | 11 of 11 | 11 of 11 |
| Boom seen, 50–100 km | 10 of 14 | 13 of 14 | 13 of 14 |
| Boom seen, 100–164 km | 7 of 21 | 15 of 21 | 12 of 21 |
| Boom seen, all | 27 of 47 | 39 of 46 | 36 of 46 |
| Boom peak minus prediction, 100–164 km (median) | +44 s | +14 s | −28 s |
| Ascent rumble seen (automatic) | 31 of 47 | 42 of 46 | 45 of 46 |

1. **The flyback boom reaches Ventura County.** It is a short impulse on a clear line of
   arrivals from LZ-4, seen out to 157–164 km (GDF, CVW, MOP, CHK) at the two night launches.
   SNR10 is 300 to 630 at the nearest stations, and still 10 to 110 at quiet stations 115 to
   160 km away (BCW, RYS, ABL, LMY, GDF).
2. **A quiet site matters more than distance.** CRY (92 km, 18 nm/s) gave SNR10 466; the
   noisy stations on the Ventura–Oxnard plain (STC, CHI, LVY, MES, CLO, SMT, MOP: 200 to
   3200 nm/s) saw the boom once at most, and weakly.
3. **Day against night.** The daytime launch had fewer detections beyond 100 km (7 against
   15 and 12). Noise was higher (median over the stations 159 nm/s, against 100 and 50 at
   the night launches), and the boom arrived later than predicted (up to 70 s at QLC, just
   outside the window). At the 11-22 launch it came up to 55 s early at 157–164 km. A
   full study should fit the arrival line for each launch, not use one fixed speed.
4. **The ascent rumble shows too,** at most stations out to 164 km. Beyond 100 km it is a
   burst 7 to 10 min after T0 (apparent speed about 0.25–0.28 km/s from the pad), often
   stronger than the boom.
5. **An extra arrival at NROL-136.** About 15 to 16 min after T0, an impulsive arrival shows
   at the farthest stations (LMY, GDF, CVW, CLO, FMO, MOP, CHK; 139–164 km), 1.5 to 2 min
   after the flyback boom. It may be the same boom returned from the stratosphere, or an
   ascent boom; telling them apart needs the trajectory and an atmosphere model. It is worth
   asking the acoustics group whether their microphones caught it.

## 5. Usable set and pilot short list

**Usable (34):** full data at 16 or more Falcon 9 launches and the flyback boom seen at 2 or
more LZ-4 launches: CI.GATR, CI.LOC, SB.VAFB2, SB.VAFB1, CI.LCP, CI.BUE, CI.SQC, CI.GFS,
CI.NJQ, CI.RSI, CI.SMW, CI.SYN, CI.MAN, CI.FIG, CI.SYP, CI.LVO, CI.SMI, CI.QLC, CI.MPP,
CI.HHL, CI.EOC, CI.SBC, CI.CRY, CI.NCH, CI.CFD, CI.CHR, CI.BCW, CI.RYS, CI.WGR, CI.ABL,
CI.MPI, CI.LMY, CI.CVW, CI.GDF. (CI.CDM saw both booms it had data for, but is out since
mid-November.)

**Pilot short list (11):** complete data, the boom at every or nearly every LZ-4 launch, low
noise, and spread from the pad to Ventura County. It is a starting point; the final pairs
depend on where the microphones were.

| Station | km | Complete (of 19) | Booms seen (of LZ-4 launches with data) | Noise (nm/s) | Why |
| --- | --- | --- | --- | --- | --- |
| CI.GATR | 13 | 19 | 3 of 3 | 141 | 10 km SW of Lompoc; boom SNR10 300 to 460 |
| CI.LOC | 16 | 19 | 3 of 3 | 316 | 6 km N of Lompoc |
| SB.VAFB1 | 25 | 19 | 3 of 3 | 147 | north Vandenberg; quieter than VAFB2, no gaps |
| CI.NJQ | 41 | 19 | 3 of 3 | 62 | 8 km SW of Solvang |
| CI.SMW | 46 | 19 | 3 of 3 | 22 | 7 km N of Santa Maria; quiet |
| CI.FIG | 58 | 19 | 3 of 3 | 11 | Figueroa Mountain, 20 km NE of Solvang; quiet |
| CI.HHL | 79 | 19 | 3 of 3 | 35 | 20 km N of Santa Barbara |
| CI.CRY | 92 | 19 | 3 of 3 | 18 | 20 km S of New Cuyama; quiet |
| CI.RYS | 115 | 19 | 3 of 3 | 14 | Ventura County, 24 km NW of Ojai; quiet |
| CI.WGR | 123 | 19 | 2 of 3 | 10 | Ventura County, 7 km N of Ojai; the quietest there; missed the daytime boom |
| CI.GDF | 156 | 19 | 3 of 3 | 12 | Ventura County, 9 km N of Fillmore; quiet |

For microphones in the cities: CI.SBC is in Santa Barbara (2.7 km from the center; boom at
2 of 3 launches). Near Ventura and Oxnard the closest stations (STC, CHI, LVY, MES) are too
noisy for booms; WGR and GDF, in the hills, are the nearest good ones. SB.CPSLO (75 km,
just north of the box) is still the only open pressure and seismic pair (Stage 0).

## 6. Problems found

- **PG.NPD (near Nipomo, 52 km): dead.** No data this fall; NCEDC's last data are from
  2026-06-19.
- **PG.PSD (30 km): probably dead.** Data only by day (about 14:00 to 01:00 UTC) since
  2026-09-18, so complete at only 4 launches. Where it has data, its noise is 3–6 nm/s,
  30 to 100 times below its neighbors, and it shows no launch signal (SNR10 1.1–2.6) while
  stations at the same distance show 3 to 130. The sensor or its metadata is faulty.
- **Outages:** CI.CDM no data from 11-18 to 11-30 (still out); CI.CHK none from 10-01 to
  10-16 (missed two LZ-4 launches); CI.MPI none from 11-07 to 11-18; SB.VAFB2 one gap at
  09-17 (T0 + 387 to 417 s).
- **Noisy stations** (median noise above 500 nm/s): CHI, MES, LVY, CFD, MOP, CLO, SMT, SQC,
  BUE, NCH, mostly on the Ventura–Oxnard plain and the Santa Barbara coast. They have data
  but rarely show the boom.
- **Data centers:** no failures; every request was answered. SCEDC's availability index is
  two months behind (ends 2026-09-28) and answers with an empty table, not an error. It also
  rejects the `mergegaps` parameter (HTTP 400). Where it covers, it agrees with the data at
  269 of 270 cells (CI.WGR, 09-26: the index shows a gap, the data are complete). NCEDC's
  index runs to 2026-11-28 and agrees at 40 of 40. EarthScope still lists CI.PLE as open.
- **The plan's count.** `research-coupling.md` §4.3 lists 51 stations (46 CI, 2 PG, 2 SB,
  1 NP). The data centers give 49: CI.PLE is a stale EarthScope entry and NP has no velocity
  channel in the box. (For the plan's owner to update.)
- **Recent data are there.** USSF-380 (2026-11-30 04:22 UTC) already had data at 46 stations
  about 19.5 hours later.

## 7. Map

![Corridor velocity seismometers and their data at the fall 2026 launches](img/research/corridor-map.png)

Velocity seismometers in the box, colored by their data at the 19 fall Falcon 9 launches;
triangles saw an LZ-4 flyback boom at least once. Labeled: the pilot short list. Rings: 25,
50, 100 and 150 km from SLC-4E (azimuthal equidistant projection, so they are true circles).
No microphones, launch tracks or boom footprints are drawn: we have none of them yet.
Script: `tools/research/corridor_map.py` (rocketrumble env, from the JSON; coastline and
counties from Natural Earth, public domain).

## Data credits

Waveforms and station metadata: Southern California Seismic Network (CI,
doi:10.7914/SN/CI) via SCEDC; UC Santa Barbara Engineering Seismology Network (SB,
doi:10.7914/SN/SB) via EarthScope; Central Coast Seismic Network, PG&E (PG, no DOI) via
NCEDC. Launches: Launch Library 2 (The Space Devs) and GCAT (CC-BY 4.0) for the two missile
tests. Map: Natural Earth.
