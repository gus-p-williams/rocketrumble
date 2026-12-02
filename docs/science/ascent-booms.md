# Ascent booms and their footprints

!!! abstract "In short"
    **Exploratory.** Falcon 9 goes supersonic about a minute after liftoff, 7 to 8 km up
    (our model). In still air its ascent booms land far out at sea; winds blowing east above
    about 15 km can bend them onto land. In fall 2026 the corridor seismometers, 79 to 164 km
    from the pad, recorded them (coherent picks, checked by eye) at 14 of 15 launches from
    09-20 on and at none of the four before. The upper winds turned westerly days after
    09-20: a candidate cause, not yet tested.

Every Falcon 9 makes an ascent boom; only boosters that fly back make a
[flyback boom](sonic-booms.md#the-boosters-flyback-boom). In fall 2026 the ascent boom was
the most common boom in our corridor records. Our results are **exploratory**: one season,
an approximate trajectory model, no ray tracing yet [1].

## How Falcon 9 climbs

Falcon 9 lifts off vertically and pitches over toward its track (azimuth 158° to 192° in
fall 2026). Our model ascent, a gravity turn fitted to webcast telemetry of two Vandenberg
launches (one template per landing type), runs to main-engine cutoff (MECO) [1, §5].
Launches whose booster returns to LZ-4 climb steeper
([The rocket as a sound source](rocket-source.md)).

| Model ascent | Time after liftoff | Height (km) | Mach | Flight-path angle $\gamma$ (°) | Ray depression $\delta$ (°) |
| --- | --- | --- | --- | --- | --- |
| Droneship (Starlink 15-25) | T+58 s | 7.6 | 1.0 | 73 | up |
| | T+86 s | 18 | 1.9 | 58 | 0 |
| | T+106 s | 29 | 2.9 | 49 | 21 |
| | T+120 s | 40 | 3.7 | 45 | 30 |
| | T+146 s (MECO) | 66 | 6.2 | 39 | 42 |
| LZ-4 (SDA T1TL-A) | T+55 s | 7.3 | 1.0 | 78 | up |
| | T+94 s | 24 | 2.3 | 65 | 0 |
| | T+134 s (MECO) | 63 | 5.0 | 62 | 16 |

The angles are computed from the model's unrounded values, so $\delta$ worked from the
table's rounded $\gamma$ and Mach can differ by a degree (29° rather than 30° at T+120 s).

## Where the booms go

A boom leaves at right angles to the [Mach cone](sonic-booms.md#the-mach-cone). Below the
track it leaves at a depression angle

$$
\delta = 90^\circ - \gamma - \mu
$$

where $\delta$ is the ray's angle below the horizontal, $\gamma$ the flight path's angle
above it (on this page only; elsewhere $\gamma$ is the heat-capacity ratio), and $\mu$ the
Mach angle (all in °) [2, eq. 3]. At 106 s in the droneship
model, $\gamma$ = 49° and Mach 2.9 gives $\mu$ = 20°, so $\delta$ = 21°. While
$\gamma + \mu > 90^\circ$, every ray points up: just past Mach 1 the rocket climbs nearly
vertically and booms skyward [3, p. 92]. In the model that lasts until 86 s after liftoff
(94 s for LZ-4 launches).

<figure markdown="span">
  ![Two side views of the model ascents to main-engine cutoff, height against distance downrange, drawn with equal scales so the angles are true. (a) Droneship launch: the track curves over from vertical; at T+58, 86, 106, 120 and 146 s a small rocket points along the track, two short lines trailing behind it form the Mach cone (at Mach 1, nearly one line across the track), and an arrow marks the boom ray below the track: it points up at Mach 1 (T+58 s), level at T+86 s, then down at 21°, 30° and 42°. (b) LZ-4 launch, a steeper climb: up at T+55 s, level at T+94 s, 16° down at MECO, T+134 s. An enlarged inset shows the angles at T+106 s: γ = 49° above the horizontal, μ = 20° between the cone and the track behind, the ray at right angles to the cone, δ = 21° below the horizontal.](img/ascent-boom-angles.svg){ width="700" }
  <figcaption markdown="span">The boom ray along the two model ascents, at the table's points: (a) Starlink 15-25, booster to a droneship; (b) SDA T1TL-A, booster to LZ-4. As the rocket pitches over and speeds up, the ray below the track turns from up (light blue, at Mach 1) through level (T+86 and 94 s) to down, at $\delta = 90^\circ - \gamma - \mu$ (inset: T+106 s). The steeper LZ-4 ascent's rays stay flatter: 16° at MECO against 42°. Rocket: the flight direction, at $\gamma$; blue lines: the Mach cone, half-angle $\mu$; arrows: directions only, not drawn to the ground. Equal scales on both axes, so the drawn angles are true. Only the vertical plane of the track: rays also leave to the sides. No wind (the next figure adds winds). Model: our ascent to MECO, one template per landing type [1, §5].</figcaption>
</figure>

A downward ray keeps its horizontal trace speed $c/\cos\delta$ (the speed at which its
wavefront slides along a level surface) as it bends in the layered air, and turns back up
wherever the effective sound speed reaches it
([Sound in the atmosphere](atmosphere.md)). So it reaches the ground only if

$$
\frac{c_s}{\cos\delta} + u_s > c_g + u_g
$$

where $c_s$, $c_g$ are the sound speeds at the source height and the ground, and $u_s$,
$u_g$ the wind along the ray's direction there (all m/s); the left side must also beat
$c + u$ at every height in between. This is Carlson's cutoff test [2] with wind. At 106 s,
in still air: $c_s$ = 301 m/s at 29 km (standard atmosphere [8]), and 301 / cos 21° =
322 m/s, below 340 m/s: the ray turns back up 4.6 km above the sea. A tailwind of about
20 m/s high up would bring it down. Rays toward the coast, east of the track, leave
flatter and need more.

In still air, then, only booms from later in the ascent, higher and flatter, reach the
ground, far downrange: the model's windless carpets lie over the ocean 92 to 205 km
downrange, and the lofted LZ-4 launches have none [1, §5]. Rockets also focus booms as
they pitch over ([Sonic booms](sonic-booms.md#focusing-and-superbooms)), and plumes make
ascent booms long: about 4 s for Saturn V and the Shuttle [3, p. 95], several seconds for
Falcon 9 [4].

## Winds can bend booms onto land

Winds blowing east (westerlies) high up raise the trace speed of rays heading for Santa
Barbara and Ventura counties.

The BYU acoustics group measured ascent booms about 100 km from the pad in summer 2024:
132 measurements at six launches, up to 91 Pa (1.90 psf), most below 24 Pa (0.5 psf);
weather and launch direction both mattered [4]. Its modeling with Vandenberg balloon
soundings from 2020 to 2025 moves the footprint north in winter and south in summer [5];
the winds above 15 km steer it [6, 7].

<figure markdown="span">
  ![Two west-to-east cross-sections. A rocket over the sea at the left sends boom rays toward the land at the right. Without wind, the rays curve back up before reaching land. With winds blowing east high up, the rays bend down and reach the land.](img/ascent-boom-wind.svg){ width="700" }
  <figcaption markdown="span">How wind can bring the booms ashore. Boom rays from a rocket 35 km up over the sea, heading east toward land. (a) No wind: they reach the sea or curve back up before the coast. (b) Winds blowing east above 15 km raise the effective sound speed of the eastbound rays high up and bend them down onto land. At right: the sound speed $c$ and the effective sound speed $c_\mathrm{eff} = c + u$ against height; the dot marks the rocket. Rays traced with Snell's law in the U.S. Standard Atmosphere; the wind (0 below 15 km, rising to 35 m/s at 35 km) is illustrative. Heights exaggerated.</figcaption>
</figure>

## What the corridor seismometers recorded in fall 2026

Across the corridor's 49 seismometers, from Santa Maria to Oxnard, our study found a sharp
arrival sweeping in from the west-southwest: from the rocket over the sea, not from the
pad [1]. A detector made the picks; one counted only where a plane wave through it fit
three or more stations, and every record section was then checked by eye, which changed
53 verdicts [1, §1.2]:

| | 09-02 to 09-17 | 09-20 to 11-30 |
| --- | --- | --- |
| Falcon 9 launches | 4 | 15 |
| With a coherent ascent-boom arrival on the mainland | 0 | 14 (not 09-26: four possible stations) |
| Stations, distance from the pad | – | 7–24 stations, 79–164 km |
| Arrival after liftoff | – | 5.8–10.5 min |
| Sweep: from, apparent speed | – | 254–271° (west-southwest), mostly 0.33–0.37 km/s (plane-wave fits, errors up to 8 s) |
| Mean zonal wind at 25–32 km over Vandenberg | −12 to −8 m/s (from the east) | +2 to +29 m/s (from the west) at the launches with the boom and a sounding to 31 km, except 09-20 (−7); 09-26, no boom: −3 |

- **Droneship and LZ-4 launches alike**, though LZ-4 ascents have no windless carpet.
- **The upper winds: a candidate, not yet the cause.** The launch direction changed
  little; the 25–31 km winds turned westerly about 09-24 to 09-29 [1, §3.3]. But the booms
  began on 09-20 (14 stations) under easterly winds up to 31 km, and no balloon measured
  higher.
- **The times fit the supersonic ascent.** At 0.33 km/s, a near-direct path, the arrivals
  map back to 81 to 128 s after liftoff (medians per launch), 16 to 55 km up, Mach 1.7 to
  4.3. At 0.29 km/s, a stratospheric return, more than half the picks at most droneship
  launches would map to before Mach 1.
- **San Miguel Island** (CI.SMI, 70 km), almost under the track, records an impulse 273
  to 287 s after liftoff at every droneship launch, and none at the LZ-4 launches.
- **Same boom, different ground.** Low coastal sites shake more than hill sites; see
  [Air waves that shake the ground](air-to-ground.md#same-boom-different-ground).

<figure markdown="span">
  ![Record section for USSF-432: one vertical-motion trace per station, ordered by distance from the pad (67 to 163 km) against time after liftoff. A sharp arrival crosses the traces between about 6 and 10 minutes, with picks marked; it falls inside the shaded window for direct sound from the supersonic ascent.](img/ascent-section-1107.png){ width="700" }
  <figcaption markdown="span">USSF-432 (2026-11-07), corridor seismometers 67 to 163 km from the pad, sorted by distance: vertical ground velocity, response removed, 1–10 Hz, each trace scaled to its own peak. Triangles: the ascent-boom picks (filled: seen; open: possible). Gray bars: when direct sound from the supersonic ascent could arrive (model ascent to MECO, straight rays at 0.31 to 0.34 km/s, no wind). Line: sound from the pad at 0.34 km/s. Every pick falls in or at the edge of its bar; the stations nearest the pad show only the launch rumble. Exploratory. Data: Southern California Seismic Network (CI, [doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)) via SCEDC. Launch: Launch Library 2 (The Space Devs).</figcaption>
</figure>

<figure markdown="span">
  ![Two maps of the coast from Santa Maria to Ventura County. Corridor stations are colored by how often they recorded an ascent boom. Left, 09-02 to 09-17: only San Miguel Island did. Right, 09-20 to 11-30: most stations in Ventura County and the hills behind Santa Barbara did. Model tracks run south-southeast from the pad; a hatched windless carpet lies far out over the ocean.](img/ascent-booms-map.png){ width="700" }
  <figcaption markdown="span">Where ascent booms were seen: (a) the four launches from 09-02 to 09-17, (b) the 15 from 09-20 to 11-30. Corridor seismometers are colored by the share of the period's launches that gave them an ascent boom (rings: possible only). Lines: model tracks to MECO. Hatched: the windless carpet of one 158° launch (model ascent; straight rays at 0.33 km/s from the Mach cone, minus those a windless U.S. Standard Atmosphere turns back up). Circles: 50, 100 and 150 km from the pad. The carpet lies over the ocean, and LZ-4 launches have none, yet from 09-20 the booms reached land. Exploratory. Data: Southern California Seismic Network (CI, [doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)), UC Santa Barbara Engineering Seismology Network (SB, [doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)), Central Coast Seismic Network, PG&amp;E (PG, no DOI). Launches: Launch Library 2 (The Space Devs); inclinations: GCAT (J. McDowell, CC-BY 4.0) and CelesTrak. Coastline: Natural Earth.</figcaption>
</figure>

<figure markdown="span">
  ![Two panels sharing a time axis from September to December 2026. Top: bars of how many mainland stations recorded the ascent boom at each launch, at most a few possible ones in early September, then 7 to 24 seen at 14 of the 15 launches from 09-20 on. Bottom: the wind at 25 to 32 km over Vandenberg, easterly in September and turning westerly in late September, then strengthening to over 20 m/s in November.](img/ascent-booms-season.png){ width="700" }
  <figcaption markdown="span">Top: mainland corridor stations with the ascent boom at each fall 2026 Falcon 9 launch (seen; possible; coherent picks checked by eye). Bottom: mean zonal wind at 25–32 km over Vandenberg from each radiosonde (positive: from the west, blowing east). Shaded: the turn to westerly, about 09-24 to 09-29. Dashed: 09-20, the first launch with the boom, still under easterly winds up to 31 km. Exploratory. Data: Southern California Seismic Network (CI, [doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)), UC Santa Barbara Engineering Seismology Network (SB, [doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)), Central Coast Seismic Network, PG&amp;E (PG, no DOI). Winds: NOAA Integrated Global Radiosonde Archive 2.2 ([doi:10.7289/V5X63K0Q](https://doi.org/10.7289/V5X63K0Q)), station USM00072393. Launches: Launch Library 2 (The Space Devs).</figcaption>
</figure>

## NROL-136's late arrival

At NROL-136 (2026-11-22, booster to LZ-4), five stations 157 to 164 km from LZ-4 recorded
a second arrival about 2 min after the flyback boom [1, §4]. Its speed does not decide its
path. From LZ-4 at landing − 40 s it averaged 0.295 to 0.302 km/s; timed from the direct
boom those stations recorded, which came up to a minute before that line, 0.27 to
0.28 km/s or less: the slow edge of stratospheric returns (0.28 to 0.31 km/s) and the fast
edge of thermospheric ones (0.23 to 0.28 km/s;
[Sound in the atmosphere](atmosphere.md#shadow-zones-and-celerity)).

Its frequencies do. At CI.CVW, CI.GDF, CI.FMO and CI.CHK it carries energy at 6 to 12 Hz,
13 to 19 dB above the noise, as strong as the direct boom or stronger [1, §4]. Absorption
grows as $f^2$ ([Sound and infrasound](sound.md#why-infrasound-travels-far)) and as the
air thins ([Sound in the atmosphere](atmosphere.md#ducts)). In Sutherland and Bass's
absorption model, sound at 1 Hz loses about 1 dB per km near 120 km, so "a 1 Hz signal
cannot get to the thermosphere and back" [9; 10, p. 13]: a thermospheric return keeps
little above about 1 Hz, while a path turning at 35 to 50 km keeps the 6 to 12 Hz. It
also showed only at the farthest stations, as a return should (from a high source, closer
than a ground source's 200 km). A stratospheric duct needs winds at 35 to 50 km, which no
balloon reaches [1, §4]. Our reading: most likely a stratospheric return; the
alternatives are less likely:

| Explanation | Why not |
| --- | --- |
| Another part of the flyback boom | the triple boom's shocks are less than a second apart |
| An ascent boom | it would need at most 0.22 km/s on average, and no droneship launch shows it |
| The second stage | it would show at droneship launches too, and was above 100 km by then |
| A return from the thermosphere | its timing could fit (from the direct boom, 0.26 km/s comes only 20 to 40 s late), but it would have lost the 6 to 12 Hz energy |

<figure markdown="span">
  ![Traces from stations 136 to 164 km from LZ-4, sorted by distance, against time after liftoff, for NROL-136 and for SDA T1TL-A. At NROL-136 a second arrival follows the flyback boom by about two minutes at the farthest stations, on the 0.30 km/s line; at SDA T1TL-A there is none.](img/nrol136-late-arrival.png){ width="700" }
  <figcaption markdown="span">(a) NROL-136 (2026-11-22) and (b), for comparison, SDA T1TL-A (2026-10-10): corridor seismometers 136 to 164 km from LZ-4, sorted by distance, vertical ground velocity. Triangles: the flyback boom, and the late arrival 105 to 128 s after it (filled: seen; open: possible). Lines from LZ-4 starting at landing − 40 s: 0.34 km/s (direct), 0.30 and 0.28 km/s (stratospheric return), 0.24 km/s (thermospheric return). At NROL-136 the five clear late picks lie on the 0.30 km/s line (0.295 to 0.302 km/s from landing − 40 s); the two possible ones, later, between it and 0.27 km/s; at SDA T1TL-A there is none. Exploratory. Data: Southern California Seismic Network (CI, [doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)) via SCEDC. Launches and landing times: Launch Library 2 (The Space Devs).</figcaption>
</figure>

## What is not known, and what would test it

- **Winds.** Balloons burst near 31 km; the booms leave from 16 to 55 km. Winds up to
  1 hPa (ERA5 reanalysis) and ray tracing would test both readings: that westerlies above
  15 km brought the ascent booms ashore, and that NROL-136's late arrival came back from
  the stratosphere.
- **Trajectories.** One generic ascent per landing type, without doglegs. The waves come
  from 10° to 20° farther south than the model's source points [1, §5], and a few picks
  map to times when the model's rays all point up.
- **Strength.** Seismometers measure ground velocity, not pressure: calibrated
  microphones beside them would give both, and the coupling.
- **Seasons.** One fall so far.

The full study: [Ascent booms and other arrivals in the corridor, fall 2026](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-booms-fall2026.md).

## See it yourself

The ascent booms reached stations 79 to 164 km away, beyond the offline samples.

- [SDA T1TL-A in the Launch Explorer](../app/launch-explorer/index.html?sample=sda-t1tl-a):
  the flyback boom, to compare with.
- [Starlink 17-45](../app/launch-explorer/index.html?sample=starlink-17-45): a droneship
  launch; within 75 km, only the launch rumble.
- [CI.WGR (near Ojai) on 2026-11-07 in the Station Day Viewer](../app/day-viewer/index.html?station=CI.WGR..HHZ&date=2026-11-07&t=00:56:34):
  USSF-432's ascent boom, 472 s after liftoff at 00:48:42 UTC, 123 km from the pad. Live
  data from SCEDC, so it needs a connection.

## Sources

1. RocketRumble (2026). Ascent booms and other arrivals in the corridor, fall 2026
   (exploratory): Summary, §1 (method), §2–3 (results), §4 (NROL-136), §5 (trajectories).
   [planning/research-booms-fall2026.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-booms-fall2026.md)
2. Carlson, H. W. (1978). *Simplified Sonic-Boom Prediction*. NASA Technical Paper 1122.
   NASA Langley Research Center.
   [NTRS 19780012135](https://ntrs.nasa.gov/citations/19780012135); full text at
   [pdas.com](https://www.pdas.com/refs/tp1122.pdf). Accessed 2026-12-01.
3. Maglieri, D. J., Bobbitt, P. J., Plotkin, K. J., Shepherd, K. P., Coen, P. G. and
   Richwine, D. M. (2014). *Sonic Boom: Six Decades of Research*. NASA/SP-2014-622. NASA
   Langley Research Center.
   [NTRS 20150006843](https://ntrs.nasa.gov/citations/20150006843). Accessed 2026-12-01.
4. Gee, K. L., Kellison, M. S., Anderson, M. C., et al. (2026). Falcon 9 ascent sonic boom
   measurements in Ventura County, California. *JASA Express Letters* 6(3), 033601.
   [doi:10.1121/10.0043007](https://doi.org/10.1121/10.0043007)
5. Anderson, M. C. and Gee, K. L. (2025). Modeling seasonal variation in rocket ascent
   sonic booms. *Journal of the Acoustical Society of America* 158(4, Suppl.), A120
   (meeting abstract). [doi:10.1121/10.0040322](https://doi.org/10.1121/10.0040322)
6. Anderson, M. C. (2026). *Sonic Booms from Rockets: Measurements and Modeling*. PhD
   dissertation, Brigham Young University.
   [scholarsarchive.byu.edu/etd/11192](https://scholarsarchive.byu.edu/etd/11192)
7. Space Launch Delta 30 Public Affairs (2026, January 14). Space Force teams with
   universities to advance sonic boom research in California.
   [vandenberg.spaceforce.mil](https://www.vandenberg.spaceforce.mil/News/Article-Display/Article/4380022/);
   copy at [DVIDS](https://www.dvidshub.net/news/printable/556237). Accessed 2026-11-30.
8. NOAA, NASA and U.S. Air Force (1976). *U.S. Standard Atmosphere, 1976*. NOAA-S/T
   76-1562, NASA-TM-X-74335.
   [NTRS 19770009539](https://ntrs.nasa.gov/citations/19770009539). Accessed 2026-12-01.
9. Sutherland, L. C. and Bass, H. E. (2004). Atmospheric absorption in the atmosphere up
   to 160 km. *Journal of the Acoustical Society of America* 115(3), 1012–1032.
   [doi:10.1121/1.1631937](https://doi.org/10.1121/1.1631937)
10. Bass, H. E., Bhattacharyya, J., Garcés, M. A., Hedlin, M., Olson, J. V. and Woodward,
    R. L. (2006). Infrasound. *Acoustics Today* 2(1), 9–18 (p. 13: absorption at 30 and
    120 km, from [9]).
    [PDF (Acoustical Society of America)](https://acousticstoday.org/wp-content/uploads/2019/10/INFRASOUND-Henry-E.-Bass.pdf).
    Accessed 2026-12-01.
