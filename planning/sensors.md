# Sensors near the launch sites

Verified 2026-11-30 by tools/stage0/inventory.py

This list replaces the first, unverified one. It comes from the station services of SCEDC,
NCEDC and EarthScope, plus one short data request per station. Every channel, with its
coordinates, sample rate, sensor, dates and distance to every pad, is in
`tools/stage0/data/inventory.json`. Rerun the script to refresh it (`--offline` rebuilds it
from the cache without any requests).

How to read the tables:

- **km**: great-circle distance from the station to the nearest pad (named). Some rows also
  give the distance to SLC-4E, the busiest Vandenberg pad.
- **Open**: "yes" means a short data request (60 s) returned waveforms. "No data" means the
  data center answered but sent nothing at the times we tried. No station answered
  "restricted" (HTTP 401 or 403).
- **Infrasound** channels (code ?DF, or numbered pressure channels at 100 to 250 samples/s)
  are microphones and microbarometers: these are what we want. **Barometers** (?DO, ?DI,
  ?DS) mostly record 1 sample/s, which is too slow for most launch signals. Pressure
  channels slower than 1 sample/s, and pressure channels that do not measure air (borehole
  pore pressure, vacuum gauges, the inside of seismometer bell jars), are left out.
- **Seismic** channels: HH and BH are broadband, EH is short-period, HN and EN are
  accelerometers. The number is samples per second.
- **Center**: where the waveforms come from. SCEDC serves CI. NCEDC serves BK, NC, PG and
  CE. EarthScope serves the rest.

## Vandenberg

Pads: SLC-4E (with landing zone LZ-4 next to it), SLC-6, SLC-2W and SLC-8.

### Pressure sensors (within 2.5°, about 280 km)

There is one infrasound sensor in range, SB.CPSLO, and it is open. Everything else is a
1 sample/s barometer more than 110 km away.

| Station | Channels (samples/s) | km, nearest pad | Dates | Center | Open |
| --- | --- | --- | --- | --- | --- |
| SB.CPSLO (Cal Poly San Luis Obispo) | HDF 100, LDF 1 (Hyperion IFS3111 infrasound); also HHZ 100 seismic; surface accelerometer HN? 200 at the seismometer's position; HDF and HH? on one Kinemetrics Rock datalogger whose StationXML describes the same filters differently (`cpslo-benchmark.md` §1) | 61 SLC-2W (75 SLC-4E) | 2020-01 to now; one metadata epoch since 2020-01-24 (HDF) and 2017-09-01 (HH?) | EarthScope | yes (no data on 2026-10-21, nor for most of 2026-11-21 to 11-23; HHZ missing 2023-12-24; data in 2023; checked against the station service on 2026-12-02) |
| PB.CHL1, B072, B073, B075, B076, B078, B079, B900, B901 (borehole strainmeter sites) | LDO 1 (barometer) | 111 to 133 SLC-2W | started 2006 to 2018, to now (CHL1 ended 2018-08; B073's barometer since 2026-09) | EarthScope | yes |
| PB.B058, B065, B066, B067 | LDO 1 | 234 to 250 SLC-2W | 2007 to now | EarthScope | yes |
| BK.SCZ | LDS 1 (Setra 270), LDM 1 | 217 SLC-2W | 2019-09 to now | NCEDC | yes |
| BK.SAO | LDS 1, LDM 1 | 235 SLC-2W | 2019-09 to 2025-03 | NCEDC | yes |
| CI.PASC | VDO 1 (Paroscientific) | 228 SLC-4E | 2007-01 to 2023-08 | EarthScope (SCEDC had no data) | yes |

BK.MOBB, a sea-floor pressure gauge in Monterey Bay (256 km), stopped in 2016-08.

### Seismic stations within 60 km

13 CI stations and about 50 others are within 60 km. The nearest stations with open,
continuous data are SB.VAFB1 and SB.VAFB2 on the base, CI.GATR and CI.LOC.

| Station | Best channels (samples/s) | km, nearest pad (SLC-4E) | Dates | Center | Open |
| --- | --- | --- | --- | --- | --- |
| NC.PVAA, PVAB, PVAC, PVAD | HN 200 | 1 to 9, SLC-6, SLC-4E, SLC-2W | 2015-07 to 2016-10 | NCEDC | no data: none archived |
| NC.PTQ (Tranquillon Mountain) | EH 100 | 5 SLC-6 (6.5) | 1981 to 2025-04 | NCEDC | yes |
| SB.VAFB2 (Taft Rd, on base) | HH 200, HN 200 | 11 SLC-2W (24) | 2020-12 to now | EarthScope | yes |
| SB.VAFB1 (Globe Rd, on base) | HH 200, HN 200 | 12 SLC-2W (25) | 2020-12 to now | EarthScope | yes |
| CI.GATR | HH 100, HN 100 | 12 SLC-6 (13) | 2008-07 to now | SCEDC | yes |
| CI.LOC | HH 100, HN 100 | 16 SLC-4E (16) | 2014-06 to now | SCEDC | yes |
| NC.PML | EH 100 | 16 SLC-2W (29) | 1986 to 2025-04 | NCEDC | yes |
| PG.PSD | EH 100, HN 100 | 16 SLC-2W (30) | 2007-10 to now | NCEDC | yes (data in 2021, none on 2026-10-21) |
| PG.PS, PG.OC | EH 100 | 16 to 17 SLC-2W (27 to 30) | 1987 to 2020-07 | NCEDC | yes |
| CI.LCP | HH 100, HN 100/200 | 31 SLC-2W (32) | 2001-11 to now | SCEDC | yes |
| CI.SQC | HH 100, HN 100 | 32 SLC-2W (39) | 2014-07 to now | SCEDC | yes |
| CI.SMW | HH 100, HN 100/200 | 34 SLC-2W (46) | 2008-12 to now | SCEDC | yes |
| CI.BUE | HH 100, HN 100 | 38 SLC-4E (38) | 2014-06 to now | SCEDC | yes |
| PG.NPD | EH 100, HN 100 | 39 SLC-2W (52) | 2008-08 to now | NCEDC | yes (data in 2016; none at two later times) |
| CI.RSI | HH 100, HN 100 | 39 SLC-2W (44) | 2017-05 to now | SCEDC | yes |
| CI.GFS | HH 100, HN 100 | 40 SLC-6 (40) | 2016-05 to now | SCEDC | yes |
| CI.NJQ | HH 100, HN 100/200 | 41 SLC-4E (41) | 2001-11 to now | SCEDC | yes |
| BK.PABC | HH 100, HN 100/200 | 45 SLC-2W (59) | 2021-08 to now | NCEDC | yes |
| NC.PABB | EH 100 | 45 SLC-2W (59) | 1997 to 2021-06 | NCEDC | yes |
| NC.PBIB | EH 100, HN 100/200 | 47 SLC-2W (60) | 2012-06 to now | NCEDC | yes |
| PG.SHD, PG.SH (SH to 2020-07) | EH 100, HN 100 | 48 SLC-2W (61) | 1987 to now | NCEDC | yes |
| CI.SYN | HH 100, HN 100/200 | 50 SLC-4E (50) | 2014-08 to now | SCEDC | yes |
| SB.DBR1, DBR2, DBR3 (PG&E array; DBRE, DBRW: accelerometers only) | HH 200, HN 200 | 51 SLC-2W (64) | 2018-12 to now | EarthScope | yes (DBRW: no data) |
| CI.MAN | HH 100, HN 100 | 52 SLC-2W (57) | 2022-10 to now | SCEDC | yes |
| 2U (Sedgwick Reserve): G1C3, G2C3, G3C1, G3C2, G3C3, G3H1, G4H1 | HH 100 | 52 to 54 SLC-4E | 2018-11 to 2022-09, 2023-06 or 2025-12 | EarthScope | no data (2 times each) |
| PG.DCD, DPD, GAD, VPD | EH 100, HN 100 | 54 to 58 SLC-2W (68 to 72) | 2007 to 2019, to now | NCEDC | yes (VPD: data in 2016, none at two later times) |
| NC.PKYB (NC.PKY before 2020-11) | EH 100, HN 100/200 | 57 SLC-2W (71) | 1996 to now | NCEDC | yes |
| RE.BRBY, BRBY1, BRBY2, BRBY3 (Bradbury Dam) | HN 100, EN 100 | 57 to 58 SLC-4E | 2017-01 (BRBY), 2022-03, to now | EarthScope | yes |
| CI.FIG | HH 100, HN 100 | 58 SLC-4E (58) | 2001-02 to now | SCEDC | yes |
| NP.1083 | HN 100/200 | 59 SLC-2W (73) | 1948 to now | EarthScope | yes |
| CI.SYP | HH 100, HN 100/200 | 59 SLC-4E (59) | 2001-06 to now | SCEDC | yes |
| CE (state strong-motion network): 26903, 26456, 26693, 26152, 26971, 26472, 26334, 36343, 36153, 36399 | HN 100/200 | 10 to 57 | 2001 to now | NCEDC | triggered only: three have a few short records since 2016, the rest none |

### Changes from the first list

- **Confirmed:** CI stations LOC, GATR, SQC, LCP, BUE, NJQ and GFS are open and running.
  BK.PABC is 45 km away (2021 to now). SB.CPSLO has HDF and LDF from 2020-01 to now, and
  its data are open. Network 2U (Sedgwick Reserve) exists, 52 to 54 km away, 2018 to 2025.
- **Corrected:** LOC is 16 km from SLC-4E, not 12. GATR is the 12 km station (to SLC-6).
  SB.CPSLO is 61 km from SLC-2W and 75 km from SLC-4E, not 65. There are 10 CI stations
  within 50 km (13 within 60 km), not about 15. Those 13 started between 2001 and 2022.
  2U returned no data at any of 14 tested times, and it has no DOI.
- **New:** SB.VAFB1 and SB.VAFB2 sit on the base, 11 to 12 km from SLC-2W and 24 to 25 km from
  SLC-4E, with 200 samples/s broadband sensors since 2020-12 (open). NC.PTQ is 5 km from
  SLC-6 and NC.PML is 16 km away (both to 2025-04, open). The PG&E Central Coast network (PG)
  has 10 stations within 60 km (open at NCEDC, no DOI). NC.PVAA to PVAD were accelerometers
  1 to 9 km from the pads (2015-07 to 2016-10), but no waveforms were archived. The CE
  strong-motion stations record only when triggered. PB borehole-strainmeter sites
  carry 1 sample/s barometers 111 km and more away.
- **Dropped:** nothing.

## Cape Canaveral and Kennedy Space Center

Pads: LC-39A, LC-39B, SLC-40, SLC-41, LC-36 and SLC-37B.

### Pressure sensors (within 2.5°, about 280 km)

The 1R pressure sensors at the pads have metadata but no data we could get. The nearest
open infrasound is IU.DWPF, about 97 km away.

| Station | Channels (samples/s) | km, nearest pad | Dates | Center | Open |
| --- | --- | --- | --- | --- | --- |
| 1R.S39A1, S39A2, S39A3 | HDF 100 (with HH 100 seismic) | 0.5 LC-39A (3 LC-39B) | 2022-03-30 to 2022-12-05 | EarthScope | no data |
| 1R.BCHH, BCHH1 to BCHH4, SON1, SON2 | numbered DD 250 and HD 100 microphones | 1 SLC-40 | 2016-02 to 2022-12, in short spells | EarthScope | no data |
| 1R.DVEL, DVEL1 to DVEL3 | DD 250, HD 100 | 2 to 3 SLC-41 | 2017-02 to 2020-01 | EarthScope | no data |
| 1R.FIRE, TANK, RBLAB, RB166, RB268, RB383, JPK1, JPK2 | DD 250, HD 100, DDF 250 | 4 to 9 SLC-40, SLC-37B, LC-36 | 2016 to 2021, days to months | EarthScope | no data |
| IU.DWPF (Disney Wilderness Preserve) | BDF 40 (Hyperion 3113), LDO 1 | 96 LC-36 (98 LC-39A) | BDF 2018-12 to now; LDO 2010 to now | EarthScope | yes |
| N4.060A (Indiantown) | BDF 40, BDO 40, LDF 1, LDO 1 | 160 LC-36 (176 LC-39A) | 2014-02 to now | EarthScope | yes, with gaps: no data on 2026-08-30 or 2026-10-21; BDF looks dead in 2026-02 (noise about 100 times below IU.DWPF's) (D1) |
| N4.656A (Williston) | BDF 40, BDO 40, LDF 1, LDO 1 | 204 LC-39B | 2013-12 to now | EarthScope | yes |

Network 1V had 11 sea-floor hydrophones (EDH 200) 237 to 274 km offshore for one week in
2023-09. The data are open, but they are not useful here.

### Seismic stations within 200 km

Coverage is sparse: the 1R campaign stations at the pads, then IU.DWPF and N4.060A.

| Station | Best channels (samples/s) | km, nearest pad | Dates | Center | Open |
| --- | --- | --- | --- | --- | --- |
| 1R.S39A1, S39A2, S39A3 | HH 100 | 0.5 LC-39A | 2022-03-30 to 2022-12-05 | EarthScope | no data |
| 1R.BHP1 to BHP4, BHP6 | EH 200 | 1 SLC-40 | 2018-08/10 to 2019-02, 2020-01 or 2021-02 | EarthScope | yes |
| 1R.BHP5 | EH 200 | 1 SLC-40 | 2018-10 to 2019-06, 2019-07 or 2021-02 | EarthScope | no data |
| 1R.BHP7 (location 10), BHP8 | EH 200 | 1 SLC-40 | 2018-10 to 2021-02 | EarthScope | data at the 2019 launches, but the two records are identical and show no launch at STP-2 (D1) |
| 1R.BCHHB, BCHH3, BCHH4 | HH 100 | 1 SLC-40 | 2017 and 2022, months | EarthScope | no data |
| 1R.FIREP | EH 200 | 4 SLC-40 | 2019-02 to 2021-02 | EarthScope | yes |
| 1R.TANKP | EH 200 | 7 SLC-37B | 2019-02 to 2021-02 | EarthScope | yes |
| 1R.RB166, RB383 | HH 100 | 8 SLC-37B | 2021-10, one day | EarthScope | no data |
| IU.DWPF | HH 100, BH 40, HN 100 | 96 LC-36 (98 LC-39A) | 1999 to now | EarthScope | yes; HHZ is patchy at the 2026 launches, BHZ works. Location 00 is an STS-6A in a 162 m borehole; location 10 a T120 at 20 m (D1) |
| N4.060A | HH 100, BH 40 | 160 LC-36 (176 LC-39A) | 2014-02 to now | EarthScope | yes |

### The 1R network (Rocket Seis)

- Name: "Seismo Acoustic Study of Rocket Launches from Kennedy Space Center". Network dates
  2016-01-01 to 2023-12-31, 36 stations, DOI 10.7914/SN/1R_2018. Station dates run from
  2016-02 to 2022-12. Most stations ran for days to months.
- S39A1 to S39A3: HDF at 100 samples/s plus HH at 100 samples/s, 0.5 km from LC-39A, from
  2022-03-30 to 2022-12-05. S39A1 and S39A3 have the same coordinates in the metadata.
- EarthScope marks all 1R stations unrestricted, but it sent no pressure data at all. We
  tried two times within each station's dates, two liftoff times (from the nearest pad
  where possible), and two wide requests (all S39A channels for an hour around Artemis I on 2022-11-16, and
  every 1R pressure channel around a launch on 2019-12-05). Seven seismic stations (BHP1 to
  BHP4, BHP6, FIREP, TANKP) did return data, for 2018 to 2020. BHP6 returned data at a
  launch time but not at the two other times we tried.
- So the S39A data are either not archived or held back. Ask EarthScope or the network's
  principal investigator.
- The code 1R was reused twice: "SeismoSands nodal experiment" (2024 to 2025, near Monterey
  Bay, not relevant) and "Kennedy Space Center Seismo-Acoustic Network" (2026 to 2027,
  DOI 10.7914/js1e-s768). The 2026 network is in the FDSN registry but has no station
  metadata at EarthScope yet. Watch it.

### Changes from the first list

- **Confirmed:** IU.DWPF has BDF (Hyperion, 40 samples/s) from 2018-12 to now, 96 to 98 km
  away, open. N4.060A has BDF from 2014-02 to now, 160 to 179 km south, open. 1R had
  sensors at the pads from 2016 to 2022, including S39A1 to S39A3 (HDF) at pad 39A in 2022.
- **Corrected:** N4.656A is 204 to 218 km northwest (Williston, near Gainesville), not 100 km
  north.
  The 1R pressure data, including S39A, are not available: the data center returns nothing.
  Most 1R microphones use numbered channel codes (DD1 to DD9, HD1 to HD9), not HDF.
- **New:** 1R seismic stations BHP1 to BHP4, BHP6, FIREP and TANKP (1 to 7 km from the pads,
  2018 to 2021) have open data. A new 1R network for KSC is registered for 2026 to 2027.
  The 1V hydrophones are offshore and not useful.
- **Dropped:** nothing.

## Networks and DOIs

| Network | Name | DOI | Center |
| --- | --- | --- | --- |
| CI | Southern California Seismic Network | 10.7914/SN/CI | SCEDC |
| BK | Berkeley Digital Seismograph Network | 10.7932/BDSN | NCEDC |
| NC | USGS Northern California Seismic Network | 10.7914/SN/NC | NCEDC |
| PG | Central Coast Seismic Network, PG&E | none listed | NCEDC |
| CE | California Strong Motion Instrumentation Program | 10.7914/b34q-bb70 | NCEDC |
| SB | UC Santa Barbara Engineering Seismology Network | 10.7914/SN/SB | EarthScope |
| PB | Plate Boundary Observatory Borehole Seismic Network | none listed | EarthScope |
| RE | US Bureau of Reclamation Seismic Networks | none listed | EarthScope |
| NP | United States National Strong-Motion Network | 10.7914/SN/NP | EarthScope |
| 2U | Sedgwick Reserve (2018 to 2026) | none listed | EarthScope |
| IU | Global Seismograph Network (GSN, IRIS/USGS) | 10.7914/SN/IU | EarthScope |
| N4 | Central and Eastern US Network | 10.7914/SN/N4 | EarthScope |
| 1R | Seismo Acoustic Study of Rocket Launches from KSC (2016 to 2023) | 10.7914/SN/1R_2018 | EarthScope |
| 1R | Kennedy Space Center Seismo-Acoustic Network (2026 to 2027) | 10.7914/js1e-s768 | not yet |
| 1V | Rift dynamics, Carolina Trough and Blake Plateau (2023) | none listed | EarthScope |

DOIs are from the FDSN network registry (https://www.fdsn.org/networks/), checked
2026-11-30.

## Not used

- Raspberry Shake & Boom stations (network AM), near both sites: excluded (D5).
