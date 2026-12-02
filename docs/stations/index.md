# Stations and data

The apps use only **open data**: anyone can download the same records from the data centers
below, with no account. Every page that shows data names each network with its DOI (for a
network without one, see [Networks](#networks)).

## The sensors

**Pressure sensors** (infrasound microphones and microbarometers) record the air's pressure
in pascals. **Seismometers** record how fast the ground moves, in m/s; the apps show the
vertical motion.

At **Vandenberg** many seismometers sit 13 to 60 km from the pads, and one infrasound sensor,
SB.CPSLO at Cal Poly San Luis Obispo, 61 to 75 km away. At the **Cape** there is no open
seismometer near the pads today: the nearest sensors are IU.DWPF (98 km, pressure and
seismic), N4.060A (160 to 179 km) and N4.656A (204 to 218 km). From 2018 to 2021 the 1R
network had seismometers 1 to 11 km from the pads; the 2019 Falcon Heavy sample uses them.

The Launch Explorer's default stations:

| Site | Pressure | Seismic |
| --- | --- | --- |
| Vandenberg | SB.CPSLO (HDF) | CI.GATR, CI.LOC, SB.VAFB2, CI.LCP, CI.NJQ, BK.PABC, SB.CPSLO (HHZ) |
| Cape | IU.DWPF, N4.060A, N4.656A (BDF) | N4.060A, N4.656A (HHZ); 1R pad stations in 2018 to 2021. IU.DWPF's borehole seismometer (BHZ) is off by default. |

More stations can be ticked in the app. Station names read NETWORK.STATION, then the
channel. In the channel code, the first letter is the sample-rate band (H: 100 or 200
samples/s, B: 40, E: short-period, 100 or 200), the second the kind of sensor (H or L:
seismometer, D: pressure), and the third the direction (Z: vertical, F: pressure).

The [Station Day Viewer](../apps/station-day-viewer.md) offers these stations and the
**Vandenberg corridor's pilot short list**: 11 seismometers (HHZ) from the pad to Ventura
County that recorded the booster's boom at nearly every fall 2026 launch: CI.GATR, CI.LOC,
SB.VAFB1, CI.NJQ, CI.SMW, CI.FIG, CI.HHL, CI.CRY, CI.RYS, CI.WGR and CI.GDF (13 to 156 km
from SLC-4E). Any other channel can be typed in.

## Networks

| Network | Name | DOI | Data center |
| --- | --- | --- | --- |
| CI | Southern California Seismic Network | [10.7914/SN/CI](https://doi.org/10.7914/SN/CI) | SCEDC (Caltech) |
| BK | Berkeley Digital Seismograph Network | [10.7932/BDSN](https://doi.org/10.7932/BDSN) | NCEDC (Berkeley) |
| NC | USGS Northern California Seismic Network | [10.7914/SN/NC](https://doi.org/10.7914/SN/NC) | NCEDC (Berkeley) |
| PG | Central Coast Seismic Network, PG&E | none registered: cited with NCEDC's [10.7932/NCEDC](https://doi.org/10.7932/NCEDC) | NCEDC (Berkeley) |
| SB | UC Santa Barbara Engineering Seismology Network | [10.7914/SN/SB](https://doi.org/10.7914/SN/SB) | EarthScope |
| IU | Global Seismograph Network (GSN, IRIS/USGS) | [10.7914/SN/IU](https://doi.org/10.7914/SN/IU) | EarthScope |
| N4 | Central and Eastern US Network | [10.7914/SN/N4](https://doi.org/10.7914/SN/N4) | EarthScope |
| 1R | Seismo Acoustic Study of Rocket Launches from Kennedy Space Center (2016 to 2023) | [10.7914/SN/1R_2018](https://doi.org/10.7914/SN/1R_2018) | EarthScope |

DOIs are from the [FDSN network registry](https://www.fdsn.org/networks/), checked
2026-11-30. PG has no DOI there ([its entry](https://www.fdsn.org/networks/detail/PG/),
checked 2026-12-02), so the apps cite it by name, with a link to its registry entry and the
DOI of NCEDC, the data center that serves its data. A network typed into the Station Day
Viewer that is not in this table is cited with a link to its registry entry, which gives its
name, operator and DOI.

## Data centers

The apps fetch stations and waveforms straight from the data centers' FDSN web services,
which allow requests from any web page:

- [SCEDC](https://scedc.caltech.edu/) (Southern California Earthquake Data Center, Caltech,
  [10.7909/C3WD3xH1](https://doi.org/10.7909/C3WD3xH1)) for network CI;
- [NCEDC](https://ncedc.org/) (Northern California Earthquake Data Center, UC Berkeley,
  [10.7932/NCEDC](https://doi.org/10.7932/NCEDC)) for BK, NC, PG and CE;
- [EarthScope](https://www.earthscope.org/) Data Services for the rest (IU, N4, SB, 1R).

## Launches

- **Launch Library 2** by [The Space Devs](https://thespacedevs.com/llapi): launch times,
  pads and booster landings. The site fetches recent launches when it is built (at most
  once a day) and stores them, so the apps never ask Launch Library 2 for each visitor.
- **GCAT** by Jonathan McDowell ([planet4589.org/space/gcat](https://planet4589.org/space/gcat/),
  CC-BY 4.0): launch times before Launch Library 2's recent window. Used here for the 2019
  Falcon Heavy sample, whose liftoff time GCAT gives to the minute; the app's time comes
  from the pad seismometers (the air wave's arrival minus its travel time), good to about
  5 s.
- **Lists you upload** in the Launch List are read in your browser and never sent anywhere.

## Map

Map tiles © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Software

The apps use [Leaflet](https://leafletjs.com) 1.9.4 (BSD-2-Clause) for the maps and
[seisplotjs](https://github.com/crotwell/seisplotjs) 3.3.0 (MIT) to read miniSEED and build
filters. The seisplotjs bundle also contains luxon 3.7.2 (MIT),
[OregonDSP](https://github.com/crotwell/OregonDSP-kotlin) 1.3.1 (GNU LGPL v3; Copyright
2011 Deschutes Signal Processing LLC), which designs the filters, and the Kotlin/JS standard
library (Apache 2.0). Their copyright notices, where to get their source code and the full
license texts are in
[THIRD_PARTY_LICENSES.txt](../app/vendor/THIRD_PARTY_LICENSES.txt). RocketRumble's own code
is under the MIT license.

