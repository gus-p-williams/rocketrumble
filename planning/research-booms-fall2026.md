# Ascent booms and other arrivals in the corridor, fall 2026

2026-11-30. Session D4-research-booms, for the research track (D11), before the first
meeting with the BYU acoustics group. **Exploratory.** The trajectories are approximate, for
exploration. We have none of the acoustics group's data; nothing here says where its
microphones were or what they recorded.

Scripts (each docstring says how to run it; all run offline from the cache):
`tools/research/booms_ascent.py` (picks), `tools/research/trajectory.py` (trajectories and
boom carpets), `tools/research/booms_compare.py` (picks against the model and the upper
winds), `tools/research/booms_figures.py` (record sections), `tools/research/booms_maps.py`
(maps), `tools/maps/basemap.py` (the shared map base, D15). Data:
`tools/research/data/ascent-booms.json`, `trajectories.json`, `ascent-booms-vs-model.json`.
Figures: `planning/img/research/`.

## Summary

- **The corridor seismometers record ascent booms.** At 14 of the 15 Falcon 9 launches from
  09-20 on, a sharp arrival crossed the corridor 5.8 to 10.5 min after liftoff, on 7 to 24
  stations 79–163 km from the pad, from the hills behind Santa Barbara to eastern Ventura
  County. It swept in from the west-southwest at 0.33–0.37 km/s. Droneship and LZ-4
  launches alike. The "ascent rumble" burst at 7–10 min in `corridor-check.md` §4 is
  largely this boom.
- **Not before 09-20.** The four launches from 09-02 to 09-17 gave nothing coherent on the
  mainland, and 09-26 gave only four possible stations. The direction of flight changed
  little (158–192°). The upper winds did: at 25–32 km over Vandenberg they turned from
  easterly to westerly in late September. A guide, not a proof (§3.3).
- **San Miguel Island (CI.SMI, 70 km) hears every droneship launch** at 273–287 s, 4–42 µm/s,
  whatever the season. It sits almost under the track. It heard none of the three lofted
  LZ-4 launches.
- **Same boom, different ground.** At low sites near the coast (below 200 m) the ascent
  boom gives 11–69 µm/s (median per station); at quiet hill sites, 2.5–6 µm/s. The noisy low
  sites show only their strongest booms, so the true contrast is 2 to 10 times (§3.4). Ground
  or boom? Sensor type explains little. Only calibrated microphones beside them can tell (H1
  in `research-coupling.md`).
- **NROL-136's late arrival is most likely the flyback boom returned from the
  stratosphere.** It came 105–128 s after the flyback boom at four stations 157–164 km out
  (and at MOP, with no flyback pick, on the same 0.30 km/s line).
  Timed from the direct boom the same stations recorded, it averaged 0.27–0.28 km/s, at the
  low edge of stratospheric returns and the high edge of thermospheric ones, so the speed
  does not decide. Its 6–12 Hz energy does: a thermospheric path would have absorbed it. An
  ascent origin would need at most 0.22 km/s, and no droneship launch shows it.
- **The trajectory model puts no ascent boom on land without wind.** Its straight-ray,
  windless carpets lie over the ocean 92–205 km downrange; no corridor station is inside
  any of them. But the observed arrival times fit sound from the supersonic ascent
  (T+81–128 s, 16–55 km up, Mach 1.7–4.3) on a near-direct path. So winds bend the booms
  onto land. FlightClub.io was not used: its robots.txt disallows the result pages.

## 1. Method

### 1.1 Data

The corridor check's cached waveforms (`corridor-check.md` §1): vertical channel of the 49
velocity seismometers, T0 − 6 to T0 + 21 min, 19 Falcon 9 launches. Full instrument
responses removed to ground velocity (StationXML, one request per data center). Band-pass
1–10 Hz. Noise = RMS of T0 − 180 s to T0. SNR10 as in Stage 0: the largest 10 s RMS around
the pick over the noise RMS. Peak ground velocity (PGV) within 5 s of the onset, µm/s.

### 1.2 Picks, made without any trajectory

`booms_ascent.py`:
- **Detector:** STA/LTA (1 s over the previous 30 s) ≥ 4 and STA ≥ 4 × noise, from T0 + 60 s
  to T0 + 20 min; onset by AIC.
- **Calibration:** it triggers on 93% of the 102 flyback booms the corridor check saw, and
  in 11% of 887 noise-only windows before T0 (about 1.5 false picks per station-hour). So a
  single pick means little.
- **Coherence decides:** a pick counts when a local plane wave through it fits picks at 3 or
  more stations within 50 km to ±3 s, with an apparent speed of at least 0.28 km/s. A boom
  sweeps the ground faster than sound; the rumble from the pad moves out at 0.34 km/s or
  less, and earthquakes at km/s.
- **By eye:** every launch's record section (by distance and by azimuth) was checked. 53
  verdicts changed by eye for the ascent booms and 6 for the late arrival, each with its
  reason in the script (`EYE`, `LATE_EYE`). Verdicts: seen, possible, no.
- Per pick: onset and peak time, SNR10, PGV, impulsiveness, dominant frequency. Per launch:
  a plane-wave fit over the seen mainland onsets (apparent speed and back-azimuth).

### 1.3 Trajectories (§5 for the limits)

`trajectory.py`: launch azimuth from each launch's orbital inclination (GCAT, cross-checked
with CelesTrak) and the pad latitude, with the Earth's rotation. A gravity-turn ascent fitted
to public webcast telemetry of two Block 5 launches from SLC-4E (one LZ-4, one droneship),
cut at the LL2 MECO time of each launch. Boom carpets with straight rays at 0.33 km/s from
the Mach cone, and a flag for rays a windless standard atmosphere would turn back up
(the "windless carpet").

### 1.4 Comparison

`booms_compare.py`:
- **Emission times:** for each pick, the time t_e on the model track with
  t_e + distance / c = onset, for c = 0.29, 0.31, 0.33 and 0.34 km/s. Was the rocket
  supersonic then, and how high? c = 0.33–0.34 stands for a near-direct path; 0.28–0.31 is
  typical of a return from the stratosphere.
- **Carpets:** is the station inside the model's carpet, and how far is the nearest carpet
  point?
- **Upper winds:** the nearest Vandenberg radiosonde (NOAA IGRA 2.2, 00 and 12 UTC; most
  balloons burst near 31 km) to each launch. Mean zonal wind in 10–15, 15–20, 20–25 and
  25–32 km.

## 2. Results per launch

Mainland stations only (CI.SMI apart). **Seen (possible)**: stations. **Sweep**: plane-wave
apparent speed and the direction it came from. **Emission**: median (range) of the model
time that would send each pick at 0.33 km/s, with the median altitude and Mach number.
**u 25–32 km**: mean zonal wind (m/s, + toward the east) in the nearest sounding; "-": it had
too few levels (fewer than two) between 25 and 32 km for a mean, or there was none after 11-23.

| Launch | Landing, azimuth | Seen (poss.) | km | Onset (s) | Max SNR10 | Max PGV (µm/s) | Sweep (km/s, from) | Emission (T+ s; km; Mach) | SMI (s; µm/s) | u 25–32 km |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 09-02 Starlink 15-23 | ship, 158° | 0 (3e) | – | – | – | – | – | – | 284; 35 | −9.6 |
| 09-06 Starlink 15-24 | ship, 158° | 0 (3e) | – | – | – | – | – | – | 286; 19 | −7.9 |
| 09-10 USSF-153 | ship, 158° | 0 (1e) | – | – | – | – | – | – | 286; 39 | −12.3 |
| 09-17 USSF-259 | ship, 171° | 0 (0) | – | – | – | – | – | – | 283; 29 | −10.5 |
| 09-20 Starlink 15-27 | ship, 158° | 14 (3) | 120–163 | 465–597 | 27 MPI | 115 MES | 0.35, 257° | 108 (65–132); 31; 3.1 | 280; 23 | − (−6.7 at 12 UTC) |
| 09-26 USSF-385 | ship, 158° | 0 (4e) | – | – | – | – | – | – | 287; 20 | −2.8 |
| 10-01 Transporter 18 | LZ-4, 192° | 7 (7) | 115–156 | 540–628 | 36 BCW | 28 SMT | 0.47, 264° | 128 (122–130); 55; 4.3 | no | − |
| 10-10 SDA T1TL-A | LZ-4, 173° | 18 (3) | 104–162 | 446–622 | 222 CHR | 34 CHI | 0.35, 265° | 118 (115–121); 44; 3.6 | no | +2.4 |
| 10-13 Starlink 15-25 | ship, 158° | 15 (7) | 112–156 | 459–609 | 165 MPI | 58 MES | 0.34, 256° | 115 (66–124); 36; 3.5 | 280; 20 | +9.4 |
| 10-16 USSF-481 | ship, 171° | 10 (4) | 79–162 | 396–610 | 79 HHL | 37 CLO | 0.35, 265° | 127 (125–129); 46; 4.1 | 276; 30 | − |
| 10-23 Starlink 15-15 | ship, 158° | 18 (5) | 112–163 | 455–610 | 40 LMY | 122 CHI | 0.33, 257° | 105 (48–124); 29; 2.9 | 273; 6 | +3.7 |
| 10-27 Starlink 15-16 | ship, 158° | 19 (3) | 112–163 | 454–603 | 110 LMY | 59 LVY | 0.34, 259° | 102 (52–120); 27; 2.7 | 281; 26 | +9.2 |
| 10-31 Starlink 15-18 | ship, 158° | 18 (5) | 112–163 | 443–581 | 188 CDM | 67 MES | 0.36, 259° | 86 (28–106); 18; 1.9 | 286; 36 | +24.4 |
| 11-07 USSF-432 | ship, 158° | 19 (6) | 79–163 | 345–588 | 249 CRY | 74 CFD | 0.36, 256° | 106 (30–115); 29; 2.9 | 281; 42 | +23.1 |
| 11-12 USSF-627 | ship, 158° | 16 (10) | 85–156 | 353–543 | 525 CHR | 75 CFD | 0.37, 255° | 102 (59–112); 26; 2.7 | 286; 20 | +21.8 |
| 11-21 USSF-317 | ship, 158° | 18 (2) | 92–162 | 396–583 | 236 LMY | 80 CHI | 0.36, 257° | 81 (48–109); 16; 1.7 | 280; 29 | +28.9 |
| 11-22 NROL-136 | LZ-4, 158°? | 24 (3) | 79–163 | 346–572 | 341 BCW | 70 QAD | 0.36, 266° | 93 (55–103); 24; 2.3 | no | − |
| 11-24 USSF-266 | ship, 171° | 13 (7) | 80–163 | 345–577 | 60 RYS | 136 CFD | 0.34, 271° | 101 (69–104); 26; 2.6 | 281; 33 | − |
| 11-30 USSF-380 | ship, 158° | 22 (4) | 79–163 | 348–574 | 155 CRY | 59 CFD | 0.37, 257° | 90 (22–110); 20; 2.1 | 282; 4 | − |

"ship" = droneship. e = all by eye. Azimuths from the model (§5); NROL-136's inclination is
a guess (70°, like earlier batches of the same constellation). At 09-02, 09-06 and 09-26 a
few stations (CHI, LVY, CHK; at 09-26 also CDM and RYS) show sharp onsets at the times the
arrival has from 09-20 on: perhaps a weak version of it.

**Stations that see the ascent boom most often** (15 launches from 09-20 on; median PGV of
the seen picks; median noise, 1–10 Hz):

| Station | km | Seen | PGV (µm/s) | Noise (nm/s) | Elevation (m) | Sensor | Near |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CI.STC | 136 | 14 | 11 | 198 | 180 | broadband | Ventura |
| CI.SMT | 150 | 14 | 27 | 927 | 683 | short-period (L-4C) | |
| CI.LMY | 139 | 13 | 10 | 100 | 1575 | broadband | |
| CI.GDF | 156 | 13 | 3.1 | 13 | 755 | broadband | 9 km N of Fillmore |
| CI.CLO | 154 | 12 | 23 | 910 | 48 | broadband (MBB-2) | Camarillo |
| CI.CHR | 112 | 11 | 4.5 | 13 | 1022 | broadband (MBB-2) | |
| CI.RYS | 115 | 11 | 3.7 | 14 | 1807 | broadband | 24 km NW of Ojai |
| CI.WGR | 123 | 11 | 2.5 | 11 | 554 | broadband | 7 km N of Ojai |
| CI.ABL | 129 | 11 | 3.5 | 8 | 1974 | broadband | |
| CI.SES | 137 | 11 | 5.9 | 67 | 480 | broadband | |
| CI.LVY, CI.MES, CI.CHI | 137–145 | 7–10 | 54–62 | 2600–3400 | 3–69 | broadband (MBB-2); MES short-period (L-4C) | Oxnard plain |
| CI.CFD | 104 | 6 | 69 | 1705 | 8 | short-period (L-4C) | Carpinteria |
| CI.MOP | 162 | 9 | 24 | 1505 | 141 | broadband | near Moorpark |

Sensors from the station metadata: broadband = STS-2, STS-2.5, Kinemetrics OmniSensor or
Metrozet MBB-2 (a 120 s "mini broadband"; CHR's since 2025-10-08); short-period = L-4C.

## 3. What the ascent booms show

### 3.1 The Ventura County arrival

1. **What it is.** A short impulse, often with ringing for 10–30 s, on a clear line across the
   record section (Figures 1 and 6). It is not the rumble: it is sharp, and it sweeps the
   ground faster than sound. Onsets are good to 1–3 s.
2. **Where and when.** 79–163 km from the pad, mostly Ventura County and the hills behind
   Santa Barbara, 345–628 s after T0. At 11-07, the stations near Santa Barbara (HHL, EOC,
   SBC; 79–85 km) got it first, at 345–360 s; eastern Ventura County (CHK seen, MOP
   possible; 162–163 km) at 525–545 s, and CVW (156 km, to the north) last, at 587 s. Stations closer to the pad
   show only the launch rumble.
3. **Direction.** The plane-wave fits give arrivals from 254–271° (west-southwest), at an
   apparent speed of 0.33–0.37 km/s: the boom comes from the rocket over the ocean south of
   the pad, not from the pad. The fits mix a northern and a southern branch of the front, so
   their RMS is 3–8 s.
4. **Strength.** SNR10 10 to 525 at quiet stations. PGV mostly 1–10 µm/s at the quiet hill
   stations (up to about 20), and mostly 10–140 µm/s at the low sites near the coast. In
   Stage 0 terms (`stage0-report.md` §8: 0.4–1.6 µm/s per Pa at SB.CPSLO), a few µm/s
   means a few pascals; the published ascent booms in Ventura
   County are mostly below 24 Pa (lit. 17). The low sites would need tens of pascals at
   that coupling, which is why the site question (§3.4) matters.

![USSF-432, 2026-11-07: record section across the corridor](img/research/ascent-section-1107.png)\
**Figure 1.** Record section of USSF-432 (2026-11-07; droneship; 158°): 1–10 Hz vertical
ground velocity at the corridor stations 67–163 km from the pad, one row per station sorted by
distance (brown names: Ventura County), each trace scaled to its own peak, 250–700 s after
liftoff. Red triangles: the ascent-boom picks (filled: seen; open: possible); blue line: sound
from the pad at 0.34 km/s; gray bars: when direct sound from the supersonic ascent could
arrive (model, straight rays at 0.31–0.34 km/s, no winds). The boom is a short impulse on a
clear line across the section, first near Santa Barbara (HHL, EOC, SBC; 345–360 s) and last
at CVW (587 s); every pick falls in or at the edge of its gray window (CHK 13 s early). The
nearest mainland stations shown (LVO, QLC, MPP; 67–78 km) have only the launch rumble, while
SMI, on San Miguel Island, has its own impulse at 281 s (§3.2). The figure shows what the
Ventura County arrival looks like (§3.1) and that its timing fits sound from the supersonic
ascent (§5).

The same plot for Starlink 15-16, 10-27, is [Figure 6](#appendix-figures), and for Starlink
15-24, 09-06, [Figure 7](#appendix-figures): no seen pick on the mainland (three possible by
eye: CHI, LVY, CHK), and still the impulse at SMI.

![Ascent booms by launch group](img/research/ascent-booms-map.png)\
**Figure 2.** Where the ascent boom was seen, in four groups of fall launches: (a) the four
droneship launches of 09-02 to 09-17; (b) the ten droneship launches at 158° from 09-20;
(c) the two later droneship launches at 171°; (d) the three launches whose booster returned
to LZ-4. Each circle is a corridor seismometer, colored by how often the group's launches
gave it an ascent boom (dark purple: at half or more; light purple: at fewer than half; open
ring: only possible picks; small open circle: never); rings mark 50–200 km from SLC-4E (red
star). Black lines are the approximate model tracks to MECO (×), the hatched area is the
windless carpet of one launch, and the orange arrow is the median direction of the sweep
across the stations. In (a) only SMI saw it; in (b)–(d), from 09-20 on, most stations in
Ventura County and the hills behind Santa Barbara did, for all three kinds of launch, with
the boom sweeping in from the west-southwest. The carpets lie over the ocean, and the LZ-4
launches have none, yet the booms reached land: the seasonal switch of §3.3, and the limit
of the windless model (§5).

![USSF-432: onset times and where on the ascent they came from](img/research/ascent-boom-times-1107.png)\
**Figure 3.** USSF-432 (2026-11-07): each corridor station colored by its ascent-boom onset,
in seconds after liftoff (filled: seen; ring: possible; small open circle: no boom picked),
from SMI's impulse and the stations near Santa Barbara (dark, earliest) to CVW, to the north
(yellow, last). The black line is the model's stage-1 track to MECO (T+146 s, 66 km up), the
dashed line stage 2, the hatched area the windless carpet and the orange arrow the observed
sweep (toward 76°, 0.36 km/s); the inset shows the model ascent in side view (altitude
against downrange distance, km), with Mach 1 as a diamond. Small dots in the same colors, on
the track and in the inset, mark the model point that would send each pick at 0.33 km/s:
mostly T+90–115 s, 20–40 km up. A few (CHK, CLO, LVY) map to before Mach 1, which no boom can
do: a sign of bent paths or a track off the model's. So most picks map to the supersonic
ascent, and the model can say which part of the flight sent a boom, not where booms land
(§3.1, §5).

### 3.2 San Miguel Island

CI.SMI (San Miguel Island, 70 km from the pad, its nearest neighbor 50 km away) shows one
sharp impulse at 273–287 s after T0 at all 16 droneship launches, 4–42 µm/s. The time does
not change with the season. It is judged by repetition (the same onset ±10 s at five or more
launches), since no neighbor can confirm it. The three LZ-4 launches show only emergent
energy there at 300–350 s.

The island lies within a few km of the 158° track. A straight path at 0.33 km/s puts its
source at about T+80 s, 15 km up, Mach 1.6, north-northwest of the island: the early
supersonic ascent. The model's carpet (from T+90 s) starts about 21 km short of it, so the
model is off here by about that much. LZ-4 launches fly steeper (lofted) early on, which
fits their silence at SMI.

### 3.3 Launch direction, and the season

- **Direction.** All fall launches flew south: 158° (13 launches, 70° orbits), 171° (3,
  80°), 172.5° (SDA T1TL-A) and 192° (Transporter 18, sun-synchronous). The Ventura arrival
  shows at every direction from 09-20 on. The one launch far from 158°, Transporter 18 at
  192°, gave the fewest stations (7), the latest onsets and the highest emission (T+128 s,
  55 km). Suggestive, not conclusive: one launch. The BYU group found azimuth matters
  (lit. 17); its 53° Starlink launches (144°) flew closer to Ventura than any fall launch.
- **Season.** The arrival is absent at 09-02 to 09-17 and nearly so at 09-26, then present
  at 14 of 15 launches. Landing type, time of day and noise do not explain it: day and
  night launches both show it, and at 1–10 µm/s it would stand far above the quiet
  stations' noise (10–20 nm/s).
- **Upper winds.** At Vandenberg the radiosonde winds at 25–32 km were easterly through
  mid-September (−3 to −16 m/s), weakened in late September, and turned westerly about
  09-24 to 09-29, staying near zero into early October; at 20–25 km they turned about
  10-12; at 15–20 km they were westerly nearly all fall (briefly about −2 m/s at 09-09 and
  10-16). The reversal worked downward, so above 31 km, where the booms start (17–55 km),
  it was probably earlier still. Each launch without the arrival had easterly 25–32 km winds
  (−2.8 to −12.3 m/s); each with it and a sounding to 31 km, westerly (+2.4 to +28.9 m/s).
  **The exception is 09-20:** 14 stations under easterly winds up to 31 km (−6.7 m/s at
  12 UTC). Westerly winds carry the boom toward land, as the acoustics group found
  (lit. 19, 21; and an abstract at the 189th ASA meeting, source log). Testing this needs
  winds up to 1 hPa (ERA5) and ray tracing.

![Ascent booms and upper winds, fall 2026](img/research/ascent-booms-season.png)\
**Figure 4.** Top: for each fall launch, the number of mainland stations with the ascent
boom, seen (solid) and possible (hatched, stacked on top), colored by kind of launch (blue:
droneship at 158°; orange: droneship at 171°; green: booster back to LZ-4); a black triangle
below the bars marks the impulse at San Miguel Island. Bottom: the zonal (east–west) wind
over Vandenberg from the radiosondes (00 and 12 UTC, to 11-23), averaged over 15–20, 20–25
and 25–32 km, in m/s, positive toward the east; the gray lines are the launch times. Before
09-20 no launch has a seen station on the mainland; from 09-20 on, 14 of 15 do, on 7 to 24
stations, while SMI hears every droneship launch and none of the LZ-4 launches. Over the same
weeks the 25–32 km wind turns from easterly to westerly (late September), and the 20–25 km
wind about 10-12. NROL-136's own sounding (11-22, 12 UTC) burst at 18 km, so the 20–25 and
25–32 km values plotted near 11-22 come from neighboring soundings. This is the season
result of §3.3, a guide and not a proof: 09-20 already had the boom under easterly winds.

### 3.4 Same boom, different ground

At similar distances, the low sites record the ascent boom far more strongly than the hill
sites. Stations below 200 m (CLO, LVY, MES, CHI, CFD, MOP, STC; 104–162 km) give a median
PGV of 11–69 µm/s, though their noise is high (0.2–3.4 µm/s). Stations at 480–2000 m (GDF,
WGR, ABL, RYS, CHR, SES; 112–156 km) give 2.5–6 µm/s, with noise of 8–70 nm/s. That is
up to about ten times less; ten is an upper bound (last reading). There are exceptions: FMO
(137 m, Fillmore) gives 3.1 µm/s, and SMT (683 m) gives 27.

Readings:
- Soft ground couples (or amplifies) more, as in H1.
- The boom is stronger near the coast, which is also nearer the source (focusing).
- The sensors differ less than first stated. The MBB-2 is a 120 s broadband (Metrozet
  "mini broadband"), not short-period: five of the seven low sites have broadbands (MBB-2
  at CLO, LVY and CHI; MOP and STC), and L-4C short-period sensors are only at CI.SMT,
  CI.MES and CI.CFD. We removed each response from the metadata as given. CHR, an MBB-2 in
  the hills, gives 4.5. Sensor type does not explain the contrast.
- The low sites are 3–425 times noisier than the hill sites (about 130 median to median).
  A hill-strength boom (2.5–6 µm/s) would sit below the noise at LVY, MES and CHI
  (2.6–3.4 µm/s), so only the low sites' strongest booms are picked, which raises their
  medians. The quiet low site CI.STC (noise 0.2 µm/s, seen at 14 of 15) gives 11 µm/s, 2–4
  times the hill sites. So the contrast is 2 to 10 times.

Seismometers alone cannot separate these. A microphone on low ground and one in the hills,
each beside a seismometer, can. This is the cleanest first test of H1 that the fall data
offer.

## 4. The late arrival at NROL-136 (2026-11-22)

**Measured** (onsets, s after T0 12:23:56 UTC):

| Station | km from LZ-4 | Flyback boom | Late arrival | Delay | Speed from LZ-4 if it left at T0 + 414 s | Speed timed from the direct boom | Ascent origin would need | Late / flyback PGV |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CI.CVW | 157 | 840 | 945 | 105 s | 0.295 km/s | 0.277 km/s | 0.17–0.22 km/s | 3.8 |
| CI.GDF | 157 | 830 | 938 | 108 s | 0.299 | 0.276 | 0.17–0.21 | 0.75 |
| CI.FMO | 158 | 825 | 941 | 116 s | 0.299 | 0.272 | 0.17–0.21 | 1.6 |
| CI.MOP | 162 | – | 950 | – | 0.302 | – | 0.17–0.21 | – |
| CI.CHK | 164 | 829 | 958 | 128 s | 0.301 | 0.268 | 0.17–0.20 | 0.88 |
| CI.CLO (possible) | 155 | – | 942 | – | 0.293 | – | 0.16–0.20 | – |
| CI.MES (possible) | 146 | – | 952 | – | 0.270 | – | 0.15–0.19 | – |

T0 + 414 s = LL2's landing time (T0 + 454 s) minus 40 s, when the flyback boom starts
(`stage0-report.md` §5). But at these stations the direct boom came 36–68 s before the
landing − 40 s line. Timed from it (source time = direct onset − d / 0.34 km/s), the late
path averages 0.268–0.277 km/s (0.269–0.277 from R1-science-review's fresh picks); a boom
made nearer the stations than LZ-4 would make it slower still, so these are upper bounds.

The late arrival is one burst of 20–40 s, impulsive at GDF, CVW, FMO and MOP, emergent at
CHK and CLO, not double. It shows only at the farthest stations; at 10-01 and 10-10 there
is nothing like it (small spikes 50–95 s after the boom at BCW, ABL, LMY and MPI only).

**The options, tested:**
- **A second flyback boom** (the triple boom, or another part of the descent): rejected.
  The triple boom's parts are less than a second apart (lit. 15). Sound from an earlier,
  higher part of the descent would come earlier, not 2 min later.
- **An ascent boom**: rejected. From any point of the model ascent below 80 km, it would
  need an average speed of 0.15–0.22 km/s; direct sound from the ascent stops arriving there
  by about T0 + 12 min. And no droneship launch shows a coherent arrival at 900–1010 s (at
  most two noisy stations, each on its own), though they share the ascent.
- **The second stage**: rejected. It would show at the droneship launches too. Sound
  arriving at T0 + 15.7 min left at least 940 s × 0.34 km/s ≈ 320 km away; by the time
  the second stage was that far downrange it was above 100 km, where sound barely
  travels.
- **A return from the thermosphere**: unlikely. Typical speeds are 0.22–0.26 km/s, the
  fastest about 0.28. Timed from landing − 40 s they put it at 1020–1130 s, 1–3 min after
  the observed arrival; timed from the direct boom, 0.26 km/s puts it only 19–37 s late,
  and 0.27–0.28 would fit. Speed alone does not rule it out. The frequency does: the late
  arrival carries 6–12 Hz energy 13–19 dB above the noise at CVW, GDF, FMO and CHK, and a
  return from 110 km or higher would have lost most of its energy above about 1 Hz.
- **The flyback boom returned from the stratosphere: most likely.** Timed from the direct
  boom, its average speed (0.27–0.28 km/s) sits at the low edge of stratospheric returns
  (0.28–0.31); from LZ-4 at landing − 40 s it would be 0.295–0.302. The speed does not
  decide; the 6–12 Hz energy does, since a stratospheric path keeps it. It appears only at
  the farthest stations, as a return that comes down beyond a quiet zone should. It is as
  strong as the direct boom or stronger. Propagation from LZ-4 to these stations runs east,
  downwind: the 11-22 sounding had the strongest 15–20 km westerly of any launch this fall
  (+23.8 m/s; the balloon burst at 18 km). In October, with weaker westerlies, it was
  absent. A stratospheric duct needs the winds at 35–50 km, which no balloon reaches: ERA5
  would test it.

The move-out across the five stations cannot decide it: they span only 157–164 km, so a
fit through LZ-4 gives 0.46 ± 0.10 km/s and the plane wave is unconstrained. The frequency
content, the timing and the absence elsewhere decide it.

![NROL-136 late arrival, with SDA T1TL-A for comparison](img/research/nrol136-late-arrival.png)\
**Figure 5.** Record sections for two launches whose booster returned to LZ-4: (a, left)
NROL-136 (2026-11-22) and (b, right) SDA T1TL-A (2026-10-10), for comparison; 1–10 Hz
vertical ground velocity 600–1050 s after liftoff at the stations 136–164 km from LZ-4,
sorted by distance (brown names: Ventura County), each trace scaled to its own peak. Blue
triangles: the flyback boom; magenta: the late arrival (filled: seen; open: possible);
orange ticks: the latest direct sound from the ascent; lines from LZ-4, starting at
landing − 40 s: 0.34 km/s (direct, solid), 0.30 and 0.28 (stratospheric return, dashed and
dotted) and 0.24 (thermospheric, dash-dot). At NROL-136 the seen late arrivals (CHK, MOP,
FMO, GDF, CVW) fall on the 0.30 line (0.295–0.302 km/s), 105–128 s after the flyback boom
where it was picked; the possible ones come later (CLO 0.293, MES 0.270); at SDA T1TL-A
there is none. The direct flyback boom at the far stations comes before the 0.34 km/s line
(36–68 s at the four NROL-136 stations in the table; up to about 45 s in `corridor-check.md`
§4), so timed from it the late path averages only 0.27–0.28 km/s. The figure backs §4: the
late arrival is most likely the flyback boom returned from the stratosphere; the speed alone
does not decide it, its 6–12 Hz energy does.

In panel (b), CI.GDF's flyback pick (798 s, 8.4 Hz, SNR10 36) comes 50–90 s before CLO, MOP
and CVW (155–162 km) and before the nearer CHI and LMY: possibly a local transient; to
check.

## 5. Trajectories: approach and limits

**Public sources.**
- **FlightClub.io (LL2's `flightclub_url`): not used.** It is a JavaScript app; its
  robots.txt disallows `/result` and the simulation pages for all agents; its API has no
  public documentation or terms we could find.
- **Used:** webcast telemetry of two Block 5 launches from SLC-4E in the public-domain
  Telemetry-Data collection; inclinations from GCAT (CC-BY 4.0) and CelesTrak; MECO and
  Max-Q times from the LL2 development server.
- **Found, not read:** the Department of the Air Force's October 2025 environmental impact
  statement for the Falcon launch program at Vandenberg (it models sonic booms with
  PCBoom). Its server refused automated fetches (HTTP 403). Worth reading by hand.

**The model.**
- **Launch azimuth** from inclination: 158.1° for the 13 launches to 70°, 170.7° for the 3
  to 80°, 172.5° (SDA T1TL-A, 81.5°), 191.9° (Transporter 18, 97.4°). NROL-136 has no
  catalog entry yet: 70° is a guess.
- **Ascent:** a gravity turn fitted to the telemetry (RMS misfit about 1 km in altitude,
  41 m/s in speed). Mach 1 at T+58 s and 7.6 km (droneship), T+54.5 s and 7.3 km (LZ-4).
  MECO from LL2 (131–146 s).
- **Booms:** straight rays at 0.33 km/s from the Mach cone; a windless standard atmosphere
  turns many of them back up (flagged).

**What it predicts.**
- The windless carpet of the 70° launches lies over the ocean 92–205 km downrange, up to
  150 km either side of the track, with booms at 357–708 s.
- No corridor station is inside any fall launch's carpet, straight-ray or windless. The
  nearest come within 13 km (CHK) at 158° and 23 km (SMI) at 171°. The lofted LZ-4
  launches have no windless carpet at all.
- **A check that the geometry works:** at the 144° azimuth the BYU group reports for its
  53° Starlink launches (lit. 17), the carpet covers southern Ventura County (CHK, MOP,
  CLO, LVY, CHI) at 496–572 s, near the focal region the group measured (34°12′–34°15′ N).

**Against the picks.**
- At 0.33 km/s, every launch's Ventura arrival maps to the supersonic ascent: median
  T+81–128 s, 16–55 km up, Mach 1.7–4.3. 68–100% of each launch's picks map to Mach > 1,
  and nearly every onset falls in the window for direct sound from the supersonic ascent.
- At 0.29 km/s (a stratospheric path), more than half of most droneship launches' picks
  would map to before Mach 1. So the arrival is mainly sound from the supersonic ascent on
  a near-direct path, bent onto land by the winds, rather than a stratospheric return.
- The waves come from 10–20° further south than the model's source points (back-azimuth
  254–271° against 267–280°). The real track may run further east (doglegs; the BYU group
  gives 155° for a 70° launch, the model 158°), or the winds bend the paths. Both are
  plausible.

**Limits.**
- No winds. This is the main one: it decides where booms land.
- One generic ascent per landing type, so no doglegs and no per-launch steering.
- Early times may run about 10 s early: LL2's Max-Q is 6–10 s later than the model's.
- Straight rays at one speed; flat refraction test only; no terrain; no boom strength.
- Use it to say which part of the flight a boom came from, not where booms land.

## 6. Pairing seismometers with the acoustics group's microphones

What the seismic side can now offer, wherever the microphones turn out to be:
- **Ascent booms are a second test pulse, and the common one.** From 09-20 on, 14 of 15
  launches gave a clear ascent boom on 7–24 stations, against 3 flyback booms all fall. The
  pilot should use both.
- **Times to align with.** Each seen station has its boom onset to 1–3 s
  (`ascent-booms.json`). The microphone records can be checked against them, launch by
  launch, before any coupling is computed.
- **Candidate pairs in Ventura County** (seen at 11–14 of 15 launches): near Ojai, CI.WGR
  (7 km N) and CI.RYS; near Fillmore, CI.GDF; in the hills, CI.ABL and CI.CHR; on low
  ground, CI.STC (Ventura) and CI.CLO (Camarillo). In Santa Barbara County, CI.CFD
  (Carpinteria), CI.SBC, CI.HHL and CI.EOC caught it at some launches (6 of 15 or fewer;
  the nearest at 79–85 km).
- **Pairs on low ground and in the hills** test H1 directly (§3.4). The low sites are
  noisy, so the booms there must be large to show, and they are.
- **A null case.** A September launch (09-06 or 09-10): if the microphones in Ventura County
  also heard nothing, the seasonal switch is real; if they heard a boom the seismometers
  missed, the seismometers have a detection limit worth knowing.
- **Pilot launches to suggest:** 11-07 USSF-432 and 11-21 USSF-317 (ascent, clear on 18–19
  stations), 11-22 NROL-136 (ascent on 24 stations, flyback, and the stratospheric return),
  10-10 SDA T1TL-A (ascent and flyback, night), and 09-06 as the null.

## 7. Suggested updates to `research-coupling.md` (for P1 or M1; not edited here)

- **§4.2:** after "most of the fall's microphone records will be ascent booms", add that
  the corridor seismometers recorded ascent booms at 14 of the 15 launches from 09-20 on
  (7–24 stations, 79–163 km, 5.8–10.5 min after liftoff), and none before. Link this report.
- **§4.3:** replace the "ascent rumble shows at most stations out to 164 km" line: beyond
  about 80 km the late burst is largely the ascent boom. Replace "an extra arrival ... may
  be ... or an ascent boom" with: most likely the flyback boom returned from the
  stratosphere (0.30 km/s average; not at the droneship launches).
- **§5, method 1:** the ascent-boom time comes from the seismic picks (`ascent-booms.json`),
  not from a trajectory: the model cannot put booms on land without winds.
- **§6, item 5:** done in first form (this report). What remains: winds to 1 hPa (ERA5),
  ray tracing with winds, and the earlier years.
- **§7, "Weak signals at far stations":** measured: ascent booms give 1–10 µm/s at quiet
  stations (SNR10 10–500) and 10–140 µm/s at low sites near the coast.
- **§7, "Few flyback booms":** eased: about 15 ascent booms per fall season are usable on
  the seismic side.
- **§8 pilot:** the launches in §6 above; a September launch as the null.
- **§1 (H1):** the contrast between low ground and hills (§3.4) is the first test.
- **§9:** add: any microphones on the northern Channel Islands (SMI hears every droneship
  launch)? Did the microphones in eastern Ventura County record a second boom at about
  12:39:40 UTC (04:39 PST) on 2026-11-22? What winds did the group use in its footprint
  modeling?

## 8. Points for the meeting

1. **The seismometers see your ascent booms.** From 09-20 on, 14 of 15 Falcon 9 launches
   gave a clear ascent boom on 7–24 corridor stations from the Santa Barbara hills to
   Fillmore, about 6–10 min after liftoff, sweeping in from the west-southwest. Before 09-20,
   nothing on the mainland. Did your microphones see the same switch in September?
2. **Same boom, 2 to 10 times the ground motion on low ground.** Stations on low ground
   near the coast (Oxnard plain, Camarillo, Carpinteria) shake 2 to 10 times more than the
   quiet hill stations nearby. Ground or boom? Your calibrated pressures beside
   one low-ground and one hill station would answer it: the first coupling result of the
   pilot.
3. **A second boom at NROL-136.** About 2 min after the flyback boom, at 04:39 PST on
   11-22, the farthest stations (near Fillmore and east of it) recorded another arrival,
   most likely the flyback boom returned from the stratosphere. Did microphones there
   catch it?
4. **We bring times; you bring pressures; winds tie them together.** Our picks give every
   boom's time at each station to 1–3 s. A simple trajectory model shows which part of the
   flight sent each boom, but without winds it puts no boom on land. Your footprint
   modeling and the upper winds would close that loop.

## Appendix: Figures

Figures 1–5 are in the text and 6–8 below; the files are in `planning/img/research/` (300 dpi,
about 19 cm wide, legible at 15 cm).

| Figure (file) | Shows | Section | Script |
| -------------------- | ------------------------- | ------- | ---------------- |
| 1 (`ascent-section-1107.png`) | record section at USSF-432 (11-07), with the ascent boom | §3.1 | `booms_figures.py` |
| 2 (`ascent-booms-map.png`) | where ascent booms were seen, per launch group, with tracks and carpets | §3.1 | `booms_maps.py` |
| 3 (`ascent-boom-times-1107.png`) | onset times at USSF-432 and the part of the ascent they map to | §3.1 | `booms_maps.py` |
| 4 (`ascent-booms-season.png`) | stations with the boom per launch, and the upper winds | §3.3 | `booms_compare.py` |
| 5 (`nrol136-late-arrival.png`) | NROL-136's late arrival against direct and returned paths | §4 | `booms_figures.py` |
| 6 (`ascent-section-1027.png`) | record section at Starlink 15-16 (10-27), with the boom | §3.1 | `booms_figures.py` |
| 7 (`ascent-section-0906.png`) | record section at Starlink 15-24 (09-06), without it | §3.1 | `booms_figures.py` |
| 8 (`corridor-map.png`) | the corridor check's stations and their data at the fall launches; unchanged, now drawn on `tools/maps/basemap.py` | §1.1, §6 | `corridor_map.py` |

For the proposal or the meeting: Figures 2 and 4 tell the story in two figures; Figure 1
shows what a boom looks like.

![Starlink 15-16, 2026-10-27: record section across the corridor](img/research/ascent-section-1027.png)\
**Figure 6.** Record section of Starlink 15-16 (2026-10-27; droneship; 158°), drawn as in
Figure 1: 1–10 Hz vertical ground velocity at the corridor stations 67–163 km from the pad,
each trace scaled to its own peak, with the ascent-boom picks in red (filled: seen; open:
possible), sound from the pad in blue and the window for direct sound from the supersonic
ascent in gray. The boom is seen at 19 mainland stations, 112–163 km from the pad, at
454–603 s, and is possible at three more (FRM, CFD, CRY); SMI has its impulse at 281 s.
Unlike at USSF-432, the stations near Santa Barbara (HHL, EOC, SBC) have no pick. It is one
more launch with the Ventura County arrival (§3.1), one of the 14 from 09-20 on (§2).

![Starlink 15-24, 2026-09-06: record section across the corridor](img/research/ascent-section-0906.png)\
**Figure 7.** Record section of Starlink 15-24 (2026-09-06; droneship; 158°), drawn as in
Figure 1, from before the season changed. No mainland station has a seen pick: the traces
show the launch rumble and noise, with three possible picks made by eye (CHI, LVY, CHK) at
the times the arrival has from 09-20 on, perhaps a weak version of it. SMI, on San Miguel
Island, still shows its sharp impulse, at 286 s. It is the null case: no Ventura County
arrival before 09-20, under easterly winds at 25–32 km (§2, §3.3), and the September launch
that §6 suggests for checking against the microphones.

![Corridor velocity seismometers and their data at the fall 2026 launches](img/research/corridor-map.png)\
**Figure 8.** The corridor check's map (`corridor-check.md` §7), unchanged and now drawn on
the shared map base: the 49 velocity seismometers in the station search box (dashed), with
rings at 25, 50, 100 and 150 km from SLC-4E and LZ-4 (red star) and Ventura County shaded.
Color gives each station's data at the 19 fall Falcon 9 launches (green: full data at 16 or
more, 45 stations; orange: outages or gaps, 3; magenta: no data this fall, 1); shape gives
whether it saw an LZ-4 flyback boom (triangle, 43; circle, 6). Labeled stations are the
pilot short list; the purple diamond north of the box is SB.CPSLO, with an infrasound sensor
beside its seismometer, where Stage 0 measured the coupling quoted in §3.1 (0.4–1.6 µm/s per
Pa). These are
the stations behind every pick in this report (§1.1) and the starting point for the
microphone pairs of §6.

## Requests and cost

About 55 new requests, all logged in `tools/research/.cache/requests.log` (150 lines in
all): 16 LL2 development server, 6 CelesTrak, 1 GCAT download (plus 2 HEAD), 18 GitHub
(Telemetry-Data), 3 FlightClub (checking access only), 3 StationXML, 5 NOAA IGRA (one
download). No new waveform requests. About 12 public web pages were also read by a
subagent (searches for sources); they are not in the log. Requests carry no personal
details.

**For M1:** GCAT's launch list gives 01:29:18 UTC for USSF-259 (2026-09-17); LL2 gives
01:07:56. The data side with LL2: the launch rumble reaches CI.GATR (13 km) about 40 s after
LL2's T0. Worth a note in `launch-sources.md`.

## Corrections (2026-12-01)

From the science-page reviews (`planning/reviews/R1-science-review.md`), made by M1:
- **Sensors (§2, §3.4):** the MBB-2 is a 120 s broadband, not short-period; L-4C sensors
  are only at CI.SMT, CI.MES and CI.CFD. Sensor type no longer explains the low-site
  contrast.
- **Low ground against hills (Summary, §3.4, §8):** "about ten times" is an upper bound.
  The low sites are 3–425 times noisier, so only their strongest booms are picked; the
  quiet low site CI.STC gives 2–4 times the hill sites. Now "2 to 10 times".
- **NROL-136's late arrival (Summary, §4):** timed from the direct boom, the late path
  averages 0.268–0.277 km/s, not clearly stratospheric by speed. "Most likely
  stratospheric" now rests on its 6–12 Hz energy. The figure caption: the seen picks lie on
  the 0.30 line, not between 0.30 and 0.28; CI.GDF's early flyback pick at SDA T1TL-A
  flagged.

## Source log

All accessed 2026-11-30.

- Launch Library 2 (The Space Devs), development server, API 2.3.0:
  https://lldev.thespacedevs.com/2.3.0/launches/{id}/?mode=detailed. Timelines (Max-Q,
  MECO), landings, `flightclub_url`.
- GCAT (J. McDowell, planet4589.org/space/gcat), CC-BY 4.0: launch.tsv (inclinations, 16
  launches) and satcat.tsv (earlier batches of the NRO constellation, 70°).
- CelesTrak SATCAT: https://celestrak.org/satcat/records.php (inclinations for 2026-227 and
  2026-231; cross-check of three more).
- Telemetry-Data (webcast telemetry of SpaceX launches), Unlicense:
  https://github.com/shahar603/Telemetry-Data. SAOCOM 1A (2018-10-08, LZ-4) and Iridium
  NEXT 8 (2019-01-11, droneship), both from SLC-4E.
- SpaceX, Falcon 9 page (https://www.spacex.com/vehicles/falcon-9/): thrust and diameter,
  taken from memory by the subagent, not fetched. To check.
- FlightClub.io: https://flightclub.io/robots.txt (disallows `/result`, `/earth`,
  `/run-simulation`, `/build`). Not used.
- Department of the Air Force, Final Environmental Impact Statement, Falcon launch program
  at Vandenberg SFB (October 2025), and its Record of Decision: found on
  vandenberg.spaceforce.mil; HTTP 403 to automated fetches. Not read.
- BYU acoustics group, Falcon 9 ascent sonic boom measurements in Ventura County, JASA
  Express Lett. 6(3), 033601 (2026), doi:10.1121/10.0043007 (lit. 17): azimuths 144° (53°
  Starlink) and 155° (a 70° NRO launch); the focal region at 34°12′–34°15′ N.
- BYU acoustics group, abstract at the 189th meeting of the Acoustical Society of America,
  doi:10.1121/10.0040322: westerly upper winds in spring and fall carry ascent booms to
  land. Read by a subagent; not yet in `literature.md`.
- NOAA NCEI, Integrated Global Radiosonde Archive 2.2 (doi:10.7289/V5X63K0Q), station
  USM00072393 (Vandenberg), year-to-date file
  https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/access/data-y2d/USM00072393-data-beg2026.txt.zip
  (soundings to 2026-11-23 12 UTC).
- U.S. Standard Atmosphere, 1976 (NOAA, NASA, USAF): temperature and sound speed.

## Data credits

Waveforms and station metadata: Southern California Seismic Network (CI, doi:10.7914/SN/CI)
via SCEDC; UC Santa Barbara Engineering Seismology Network (SB, doi:10.7914/SN/SB) via
EarthScope; Central Coast Seismic Network, PG&E (PG, no DOI) via NCEDC. Launches: Launch
Library 2 (The Space Devs). Inclinations: GCAT (J. McDowell, planet4589.org/space/gcat,
CC-BY 4.0) and CelesTrak. Upper winds: NOAA IGRA 2.2. Maps: Natural Earth. No Raspberry
Shake data (D5).
