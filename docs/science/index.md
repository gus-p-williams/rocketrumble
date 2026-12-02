# The Science

!!! abstract "In short"
    A rocket turns a small part of its exhaust's power into sound; the sound crosses tens to
    hundreds of kilometers of air at about 0.34 km/s, bent by the atmosphere's temperature
    and winds; where it meets the ground it shakes it (at one site, SB.CPSLO, station CPSLO
    of network SB, a preliminary benchmark of 22 selected booms gives a median of about
    0.9 µm/s per pascal at 1–10 Hz, less in lower bands and more in higher ones); pressure
    sensors and seismometers record both. These pages follow that path.

The apps show what launches look like on the sensors. These pages explain why they look
that way, with the numbers a new member of the group needs. They assume college physics,
not seismology or acoustics.

<figure markdown="span">
  ![A side view in five stages, left to right: a rocket climbing from its pad; sound fronts spreading through the air; a ray rising into the stratosphere and bending back down far away; the air wave pushing on a layer of soil over rock; a station with a pressure sensor above ground and a seismometer below, each drawing a trace.](img/rocket-to-record.svg){ width="700" }
  <figcaption markdown="span">From rocket to record: source, air, atmosphere, ground, sensor. Each stage has its own page below.</figcaption>
</figure>

## From rocket to record

1. **Source.** Falcon 9's engines turn about 0.3 percent of the exhaust's power into
   sound, about 35 MW, loudest near 20 to 30 Hz. It goes supersonic about a minute
   after liftoff and sends booms ahead of and below it; the returning booster makes a
   second, sharper boom before it lands.
   [The rocket as a sound source](rocket-source.md), [Sonic booms](sonic-booms.md).
2. **Air.** Sound is a small change in pressure, measured in pascals or decibels. The air
   absorbs high frequencies quickly and low ones hardly at all: 100 km away little above
   about 100 Hz is left, while infrasound, below 20 Hz, passes almost untouched.
   [Sound and infrasound](sound.md).
3. **Atmosphere.** The speed of sound changes with temperature and wind, so rays bend.
   Winds in the stratosphere can send sound back down about 200 km or more away (closer
   from a high source), late, and can
   carry the ascent's booms onto land. [Sound in the atmosphere](atmosphere.md),
   [Ascent booms](ascent-booms.md).
4. **Ground.** The air wave presses on the ground as it sweeps past. Soft ground moves more
   than rock under the same push, which is the group's research question.
   [Air waves that shake the ground](air-to-ground.md).
5. **Sensor.** Pressure sensors record pascals; seismometers record ground velocity. Both
   record counts that a response turns into units, in a band of frequencies, on top of
   background noise. [Sensors and signals](sensors.md).

## Numbers to remember

| Quantity | Value | Page |
| --- | --- | --- |
| Speed of sound near the ground | 0.34 km/s (340 m/s at 15 °C) | [Atmosphere](atmosphere.md) |
| Wavelength at 1 Hz and at 10 Hz | 340 m and 34 m | [Sound](sound.md) |
| Infrasound | below 20 Hz | [Sound](sound.md) |
| 1 Pa | 94 dB re 20 µPa | [Sound](sound.md) |
| Falcon 9 goes supersonic (our model) | about 55 to 58 s after liftoff, 7 to 8 km up | [Rocket](rocket-source.md) |
| Loudest launch sound at the nearest stations, CI.GATR and CI.LOC | 95 to 110 s after liftoff (5 s RMS); largest single swing 96 to 115 s | [Rocket](rocket-source.md) |
| Booster boom marker in the apps (a prediction) | landing − 40 s + distance from the landing zone ÷ 0.34 km/s; the boom usually within about 30 s of it, before or after | [Sonic booms](sonic-booms.md) |
| Booster boom at SB.CPSLO, 75 km | about 1 to 2 Pa | [Sonic booms](sonic-booms.md) |
| Stratospheric and thermospheric returns | 0.28 to 0.31 and 0.23 to 0.28 km/s | [Atmosphere](atmosphere.md) |
| Late arrivals at the Cape's far stations | apparent 0.16 to 0.29 km/s from the pad | [Atmosphere](atmosphere.md) |
| Ascent booms on the corridor seismometers, fall 2026 | 14 of 15 launches from 09-20 on, 79 to 163 km | [Ascent booms](ascent-booms.md) |
| Ground velocity per pascal at SB.CPSLO (one site; preliminary: medians of 22 selected booms at 1–10 Hz, 2022–2026; 15 and 18 in the other bands) | about 0.4, 0.9 and 2.3 µm/s per Pa at 0.5–5, 1–10 and 2–20 Hz (Stage 0, two launches: 0.4 to 1.6) | [Air to ground](air-to-ground.md) |
| Published values for booms and blasts | 2 to 7 µm/s per Pa (0.09 to 50 across sites) | [Air to ground](air-to-ground.md) |
| Ocean microseisms | 0.1 to 0.3 Hz | [Sensors](sensors.md) |
| The apps' usual band | 1 to 10 Hz | [Sensors](sensors.md) |

## Reading order

Read in the order of the path: [Sound and infrasound](sound.md), then
[The rocket as a sound source](rocket-source.md), [Sound in the atmosphere](atmosphere.md),
[Sonic booms](sonic-booms.md), [Ascent booms](ascent-booms.md),
[Air waves that shake the ground](air-to-ground.md) and [Sensors and signals](sensors.md).
If you will mostly work with the data, read [Sensors and signals](sensors.md) early. Keep
a launch open in the [Launch Explorer](../apps/launch-explorer.md) as you read; each page
ends with links into the offline samples.

The ascent-boom page reports the group's own exploratory results from fall 2026, and the
air-to-ground page a preliminary benchmark at SB.CPSLO; the others summarize published
work and our Stage 0 checks.

## See it yourself

- [SDA T1TL-A in the Launch Explorer](../app/launch-explorer/index.html?sample=sda-t1tl-a):
  the whole path in one launch: the rumble on six seismometers, then the booster's boom,
  strongest of all.
- [The same launch in a whole day at CI.LOC](../app/day-viewer/index.html?sample=sda-t1tl-a):
  how it compares with a day's traffic, wind and earthquakes.

## Sources

The numbers above come from the pages they link to, each with its own source list. Our
own results: the Stage 0 report
([planning/stage0-report.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage0-report.md)),
the fall 2026 ascent-boom report
([planning/research-booms-fall2026.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-booms-fall2026.md))
and the SB.CPSLO coupling benchmark, preliminary
([planning/cpslo-benchmark.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/cpslo-benchmark.md)).
