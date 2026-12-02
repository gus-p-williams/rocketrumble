# Sonic booms

!!! abstract "In short"
    A body faster than sound trails a Mach cone ($\sin\mu = 1/M$) that reaches the ground as
    an N-wave: about 50 to 100 Pa from airplanes, lasting a fraction of a second. A Falcon 9 booster
    returning to Vandenberg gave 130 Pa at 8 km; seismometers record its boom out to about
    160 km. The apps predict it at landing − 40 s + d / 0.34 km/s; within 75 km it usually
    comes within about 30 s of that, before or after.

This page explains what a sonic boom is, how strong it is and where it lands. The
returning booster's boom is the sharpest signal in our Vandenberg records; booms from the
climbing rocket have [their own page](ascent-booms.md).

## The Mach cone

Every point of a moving body's path sends out sound. If the body is faster than sound,
these spheres of sound pile up on a cone that trails behind it:

$$
\sin\mu = \frac{1}{M}, \qquad M = \frac{v}{c}
$$

where $\mu$ is the Mach angle (°), the cone's half-angle [2, p. 452]; $M$ the Mach number
(no unit); $v$ the body's speed and $c$ the speed of sound around it (m/s). At Mach 2:
$\mu$ = 30°.

The shock travels outward at right angles to the cone: from level flight, forward and
down. It moves with the vehicle, so the boom is heard all along the supersonic path, not
only where the vehicle "breaks the sound barrier" [2, p. 6].

<figure markdown="span">
  ![Sketch of a body moving to the right faster than sound. Circles show the sound sent out from earlier positions; their common tangent lines form a cone with half-angle mu behind the body.](img/mach-cone.svg){ width="420" }
  <figcaption markdown="span">The Mach cone at Mach 2. Sound sent from an earlier position (circles) has spread out by $c\,t$ while the body moved on by $v\,t$, so the circles touch a cone of half-angle $\mu$, with $\sin\mu = c/v = 1/M$: here 30°.</figcaption>
</figure>

## The N-wave

Far from the vehicle, the ground pressure traces an "N": the bow shock lifts it by
$\Delta p$, it falls steadily to about $-\Delta p$, and the tail shock brings it back
[1, p. 4; 2, pp. 5–6]. The wave lasts $\tau$; from about 0.1 s up, the ear hears two bangs [2, p. 6].
Molecular absorption and turbulence spread each jump over a rise time of about 3 to 6 ms
for aircraft 15 to 18 km up [2, pp. 56–59].

<figure markdown="span">
  ![An ideal N-wave: pressure jumps up by delta p, falls in a straight line to minus delta p, and jumps back to zero. The duration tau and the short rise time of each jump are marked.](img/n-wave.svg){ width="420" }
  <figcaption markdown="span">The ideal N-wave: peak overpressure $\Delta p$, duration $\tau$, and the rise time of each shock (a few milliseconds; drawn wider than to scale).</figcaption>
</figure>

### How strong, how long

Carlson's simplified method [1, eqs. 1 and 2]:

$$
\Delta p = K_p K_R \sqrt{p_v\,p_g}\,(M^2-1)^{1/8}\left(\frac{l}{h_e}\right)^{3/4} K_S
$$

$$
\tau = K_t\,\frac{3.42\,M}{c_v\,(M^2-1)^{3/8}}\,h_e^{1/4}\,l^{3/4}\,K_S
$$

where $p_v$, $p_g$ are the air pressure at the vehicle and the ground (Pa); $c_v$ the sound
speed at the vehicle (m/s); $l$ the vehicle's length and $h_e$ its height above the ground
(m); $K_S$ a shape factor (about 0.05 to 0.15 for airplanes); $K_R = 2$ for the ground's
reflection; $K_p$, $K_t$ chart corrections for the real atmosphere; all $K$ without units.
Carlson's first example, a 33 m airplane at Mach 1.99, 14.5 km above the ground
($K_S$ = 0.087, $K_p$ = 1.10, $K_t$ = 0.85, $p_v$ = 11.6 kPa, $p_g$ = 92.3 kPa,
$c_v$ = 295 m/s), gives $\Delta p$ = 74 Pa and $\tau$ = 0.17 s; our arithmetic agrees.
Airplanes at their usual heights make 1 to 2 psf (48 to 96 Pa); NASA lists Concorde at
93 Pa (1.94 psf), Mach 2, 16 km up [3, p. 2].

So, far away, $\Delta p \propto r^{-3/4}$ and $\tau \propto r^{1/4}$ with distance $r$
(Whitham's far-field law [2, p. 188; 4]): twice as far, 0.59 times the overpressure. And
fatter bodies boom louder and longer. A rocket's plume makes it very fat: Carlson's
climbing Saturn V (Mach 4.1, 36 km up) has $K_S$ = 0.68: 184 Pa lasting 3.9 s [1].

## The boom carpet and its edges

The ground that hears the boom is the **boom carpet**. Sound bends toward lower sound
speed, and the air warms toward the ground ([Sound in the atmosphere](atmosphere.md)), so
rays curve up. Rays sent sideways start shallow and turn level before the ground: the
**lateral cutoff**. The carpet is about five times as wide as the vehicle is high (1 mile
per 1000 ft) [3]; at Mach 2 and 15.9 km, the cutoff lies about 34 km either side of the
track [2, p. 31]. Beyond it, only rumbles arrive [2, pp. 9, 27, 33].

A vehicle too slow sends no boom to the ground. In still air the cutoff Mach number is

$$
M_c = \frac{c_g}{c_v}
$$

where $c_g$ and $c_v$ are the sound speeds at the ground and at the vehicle (m/s): the
speed over the ground must beat the sound speed at the ground [2, p. 83]. At 18.6 km in
the standard atmosphere [12], $M_c$ = 340 / 295 = 1.15, as Carlson's chart gives [1].
Winds shift both limits.

<figure markdown="span">
  ![Cross-section across the flight track under a supersonic vehicle 15 km up. Rays fan downward and curve upward; the outermost ones turn back before the ground, marking the carpet's edges, with a shadow beyond them.](img/boom-carpet.svg){ width="700" }
  <figcaption markdown="span">Rays from a vehicle 15 km up, in a cross-section across its track (the vehicle flies into the page). The sound speed falls from 340 m/s at the ground to 295 m/s at the tropopause (11 km), so the rays curve upward; the outermost turn back before reaching the ground (lateral cutoff), and beyond the carpet's edges lies a shadow. Rays traced with Snell's law in that layered air; heights exaggerated. A 2-D sketch: it leaves out the vehicle's speed along its track, which narrows the carpet.</figcaption>
</figure>

## Focusing and superbooms

When a vehicle accelerates, turns or pitches, its shock front folds and rays converge on a
line, a caustic. There the boom is typically 2.5 to 5 times the steady one [2, p. 79]; a
"superfocus" in one flight test reached about 9 times, over a few hundred feet [2, p. 78].
Rockets focus as they pitch over after going supersonic [2, p. 92]: ships under Apollo
17's track measured 63 to 420 Pa there [5].

## The booster's flyback boom

A Falcon 9 booster returning to LZ-4 comes down supersonic, and its boom is the strongest
signal at Vandenberg [9, §7]. It is a **triple** boom: the extra middle shock forms where a
compression from the grid fins merges with an expansion from the lower booster and its
folded legs [8]. The BYU acoustics group's measurements and ours (the pad and LZ-4 are
0.4 km apart):

| Distance | What was recorded | Source |
| --- | --- | --- |
| 8 km | 130 Pa, louder than the launch (SAOCOM 1A, 2018) | [6] |
| beyond 2 km | the boom's peak above the launch's | [7] |
| 25 km | the triple boom still clear | [7] |
| 13–59 km | a short, often double impulse on every seismic station, at all three LZ-4 landings in Stage 0 | [9, §5] |
| 75 km | SB.CPSLO's pressure sensor: short pulses of 1 to 2 Pa, not one clean N-wave (figure below) | [9, §5] |
| 157–164 km | the farthest stations, at the two night launches (39 and 36 corridor seismometers recorded the boom); at the daytime one, 27, fewer of them far out | [10, §4] |

Whether the double impulse is the triple boom is not yet known.

<figure markdown="span">
  ![Two panels of pressure against time at SB.CPSLO. Top, NROL-179: a burst of short pulses of one to two pascals with several sharp rises; one N-shaped cycle is marked, delta p 1.2 Pa and tau 0.41 s. Bottom, SDA T1TL-A: a rounded wave of about one pascal without sharp rises.](img/boom-waveform.png){ width="700" }
  <figcaption markdown="span">Booster booms on SB.CPSLO's pressure sensor (HDF), 75 km away: (a) NROL-179 (2026-06-19), (b) SDA T1TL-A (2026-10-10). Full instrument response removed, 0.1–40 Hz. At NROL-179 the boom is a burst of short N-like pulses with sharp rises (shocks, triangles); the clearest has $\Delta p$ = 1.2 Pa and $\tau$ = 0.41 s, and the largest peaks are +1.3 and −2.0 Pa. At SDA T1TL-A it is a rounded wave of about 1 Pa. From 130 Pa at 8 km, the $r^{-3/4}$ law would predict about 24 Pa here: launches differ, but a factor of 12 to 24 suggests SB.CPSLO lies beyond the edge of the boom carpet (our reading, not tested). Data: UC Santa Barbara Engineering Seismology Network (SB, [doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)) via EarthScope. Liftoff and landing times: Launch Library 2 (The Space Devs).</figcaption>
</figure>

## The apps' boom marker

The Launch Explorer and the Station Day Viewer mark the boom at

$$
t_\mathrm{boom} = t_\mathrm{land} - 40\,\mathrm{s} + \frac{d}{0.34\,\mathrm{km/s}}
$$

where $t_\mathrm{land}$ is the landing time from Launch Library 2 (s after liftoff; 450 s,
labeled "assumed", when unknown) and $d$ the station's distance from the landing zone
(km). SDA T1TL-A at CI.LOC, 16.7 km from LZ-4, landing 439 s after liftoff:
$t_\mathrm{boom}$ = 448 s. Stage 0 measured the onset at 447 s [9, §5].

Why 40 s? The booster is supersonic until shortly before touchdown, so its boom leaves
early: Stage 0's fits of onset against distance gave 0.30 to 0.35 km/s and a departure 38
to 48 s before landing [9, §5]. The marker is a prediction, not the earliest the boom can
come: within 75 km the boom usually comes within about 30 s of it, before or after. Its
largest swing came 9 to 33 s after the marker at SDA T1TL-A [11] and 2 to 22 s before it at
NROL-179 [14], and its onset comes earlier still. Farther out the spread grows: beyond
100 km the boom peaked a median 28 s before to 44 s after the marker, depending on the
launch [10, §4], and at NROL-136 it reached stations 157 to 164 km away up to a minute
before it [13, §4].

## The Cape: side-booster booms

Cape boosters land at LZ-40 and LZ-2 (Falcon Heavy Roman, 2026; in 2019, LZ-1 and LZ-2);
Falcon Heavy's two side boosters land together. Stage 0 found Crew-12's boom on pressure sensors 98 and 211 km away. At
Falcon Heavy STP-2 (2019), pad seismometers 7 and 11 km away recorded both side boosters'
booms, and IU.DWPF, 98 km away, recorded 45 to 57 Pa: tens of times SB.CPSLO's boom at a
similar distance, for reasons not yet known [9, §5].

## See it yourself

- [SDA T1TL-A in the Launch Explorer](../app/launch-explorer/index.html?sample=sda-t1tl-a):
  the boom 7.6 to 10.9 min after liftoff, station by station, near the red ticks.
- [NROL-179](../app/launch-explorer/index.html?sample=nrol-179): SB.CPSLO's two sensors
  feel the boom at the same moment.
- [Starlink 17-45](../app/launch-explorer/index.html?sample=starlink-17-45): droneship
  landing, no boom.
- [Falcon Heavy STP-2](../app/launch-explorer/index.html?sample=fh-stp-2): two
  side-booster booms at the pads; the strongest far boom of the samples.
- [SDA T1TL-A in the Station Day Viewer](../app/day-viewer/index.html?sample=sda-t1tl-a):
  the spike near the red diamond, about 25 s after it on that day.

## Sources

1. Carlson, H. W. (1978). *Simplified Sonic-Boom Prediction*. NASA Technical Paper 1122.
   NASA Langley Research Center.
   [NTRS 19780012135](https://ntrs.nasa.gov/citations/19780012135); full text at
   [pdas.com](https://www.pdas.com/refs/tp1122.pdf). Accessed 2026-12-01.
2. Maglieri, D. J., Bobbitt, P. J., Plotkin, K. J., Shepherd, K. P., Coen, P. G. and
   Richwine, D. M. (2014). *Sonic Boom: Six Decades of Research*. NASA/SP-2014-622. NASA
   Langley Research Center.
   [NTRS 20150006843](https://ntrs.nasa.gov/citations/20150006843). Accessed 2026-12-01.
3. NASA Dryden Flight Research Center (2003). *Sonic Booms*. NASA Facts
   FS-2003-11-016 DFRC.
   [PDF](https://www.nasa.gov/centers/dryden/pdf/120274main_FS-016-DFRC.pdf). Accessed
   2026-12-01.
4. Whitham, G. B. (1952). The flow pattern of a supersonic projectile. *Communications on
   Pure and Applied Mathematics* 5(3), 301–348.
   [doi:10.1002/cpa.3160050305](https://doi.org/10.1002/cpa.3160050305)
5. Henderson, H. R. and Hilton, D. A. (1974). *Sonic-Boom Measurements in the Focus Region
   During the Ascent of Apollo 17*. NASA TN D-7806.
   [NTRS 19750005520](https://ntrs.nasa.gov/citations/19750005520). Accessed 2026-12-01.
6. Durrant, J. T., Anderson, M. C., Gee, K. L., Mathews, L. T. and Hart, G. W. (2022).
   Initial comparison of a Falcon-9 reentry sonic boom with other launch-related noise.
   *Proceedings of Meetings on Acoustics* 46, 045002.
   [doi:10.1121/2.0001579](https://doi.org/10.1121/2.0001579)
7. Anderson, M. C., Gee, K. L. and Nyborg, K. (2024). Flyback sonic booms from Falcon-9
   rockets: measured data and some considerations for future models. *Proceedings of
   Meetings on Acoustics* 54, 040005.
   [doi:10.1121/2.0001916](https://doi.org/10.1121/2.0001916)
8. Anderson, M. C. and Gee, K. L. (2025). Why does the Falcon-9 booster make a triple sonic
   boom during flyback? An initial analysis. *JASA Express Letters* 5(2), 023601.
   [doi:10.1121/10.0035649](https://doi.org/10.1121/10.0035649)
9. RocketRumble (2026). Stage 0 report, §5 (proof of concept) and §7 (the shape of the
   traces at Vandenberg).
   [planning/stage0-report.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage0-report.md)
10. RocketRumble (2026). Corridor check, §4 (booms at the three LZ-4 launches).
    [planning/corridor-check.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/corridor-check.md)
11. RocketRumble (2026). Stage 1 notes: boom markers and the boom's loudest second.
    [planning/stage1-notes.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage1-notes.md)
12. NOAA, NASA and U.S. Air Force (1976). *U.S. Standard Atmosphere, 1976*. NOAA-S/T
    76-1562, NASA-TM-X-74335.
    [NTRS 19770009539](https://ntrs.nasa.gov/citations/19770009539). Accessed 2026-12-01.
13. RocketRumble (2026). Ascent booms and other arrivals in the corridor, fall 2026
    (exploratory), §4 (NROL-136).
    [planning/research-booms-fall2026.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-booms-fall2026.md)
14. RocketRumble (2026). Start here notes: booms against the marker in the offline samples,
    computed as the Launch Explorer does by `tools/start/reference_picks.py`.
    [planning/start-notes.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/start-notes.md)
