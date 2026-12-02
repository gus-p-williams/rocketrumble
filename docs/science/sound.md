# Sound and infrasound

!!! abstract "In short"
    Sound is a small, fast change in air pressure: 1 Pa (94 dB) is one part in 100,000 of
    the air's 101 kPa. Infrasound, below 20 Hz, is barely absorbed: 0.004 dB per 100 km at
    1 Hz, against about 400 dB at 1 kHz. Pressures on this page run from about 0.01 Pa
    (ocean microbaroms, measured in Hawaii) to over 1000 Pa (launch noise 0.4 km from the
    pad); our far sensors have recorded up to about 50 Pa (booster booms 98 km away).

This page sets out the units and the basic physics used on the other science pages: what a
pascal and a decibel are, why our sensors record frequencies we cannot hear, and why those
frequencies still reach stations 100 km and more from a launch.

## Pressure, pascals and decibels

The air around us presses with about 101 kPa at sea level [1]. Sound is a small, fast
change on top of that: the acoustic pressure $p$. The returning booster's boom at
SB.CPSLO (station CPSLO of network SB; see [Stations and data](../stations/index.md)),
74 km from the landing zone, peaked at −2.0 Pa at NROL-179
([Sonic booms](sonic-booms.md#the-boosters-flyback-boom)): 20 parts per million of the
ambient pressure.

Sound pressures span many powers of ten, so acousticians use a logarithmic scale, the
sound pressure level:

$$
L = 20\,\log_{10}\frac{p}{p_\mathrm{ref}}, \qquad p_\mathrm{ref} = 20\,\mu\mathrm{Pa}
$$

where $L$ is the level in dB re 20 µPa; $p$ the pressure amplitude in Pa, either an RMS
over some time or a peak (which gives the "peak level" quoted for booms); and
$p_\mathrm{ref}$ = 20 µPa, about the faintest 1 kHz tone a young listener hears [3]. For
the boom at SB.CPSLO: $L$ = 20 log₁₀(2.0 / 20 × 10⁻⁶) = 100 dB (peak).

Rules of thumb: 1 Pa is 94 dB; ten times the pressure adds 20 dB; twice the pressure adds
6 dB.

## Frequency and wavelength

$$
\lambda = \frac{c}{f}
$$

where $\lambda$ is the wavelength (m), $c$ the speed of sound (m/s) and $f$ the frequency
(Hz). At the apps' 0.34 km/s: 1 Hz gives 340 m, 10 Hz gives 34 m.

Infrasound is sound below 20 Hz, the usual lower limit of human hearing. Below 20 Hz the
ear needs far more pressure: the threshold of hearing is 78.5 dB at 20 Hz [4] and rises
steeply below that: in Møller and Pedersen's review of the measurements, to about 97 dB
at 10 Hz and 109 dB at 5 Hz, roughly 12 dB per octave [5]. A
1 Pa (94 dB) wave at 5 Hz goes unheard. Our sensors record what we cannot hear.

<figure markdown="span">
  ![A horizontal frequency axis from 0.005 to 2000 Hz on a log scale, with wavelength at 0.34 km/s along the top. Bars show infrasound below 20 Hz and audible sound above; ocean microseisms at 0.1 to 0.3 Hz; microbaroms at 0.1 to 0.5 Hz; booms on our sensors at about 1 to 10 Hz; launch noise as a broad hump peaking at tens of hertz; the apps' filter bands 1 to 10, 0.5 to 5 and 0.05 to 1 Hz; and the approximate bands of broadband seismometers, 2 Hz geophones and infrasound sensors.](img/frequency-bands.svg){ width="700" }
  <figcaption markdown="span">The frequencies in our records, with the wavelength at 0.34 km/s on the top axis. Booms on our sensors carry most of their energy at about 1–10 Hz; launch noise peaks at tens of hertz; the ocean's microseisms (in the ground) and microbaroms (in the air) lie near 0.1–0.5 Hz. Gray: the apps' filter bands. Bottom: the bands the sensors cover, approximately (see Sensors and signals).</figcaption>
</figure>

## Why infrasound travels far

Two things weaken sound with distance. The first is **spreading**: from a small source in
open air, the same power covers a sphere of area $4\pi r^2$, so the pressure falls as
$1/r$, 6 dB for each doubling of distance at every frequency [3]. From 1 to 100 km that
is 40 dB.

The second is **absorption**: the air turns sound into heat, through viscosity and heat
conduction (classical absorption) and because oxygen and nitrogen molecules take time to
pass energy between their motion and their vibration (molecular relaxation) [6, 7]. At
infrasound frequencies each of these terms grows as the square of the frequency:

$$
a(f) \approx A\,f^2
$$

where $a$ is the absorption in dB/km, $f$ the frequency in Hz, and
$A$ ≈ 3.8 × 10⁻⁵ dB/(km Hz²) near sea level at 15 °C and 50 % relative humidity (from
the ISO 9613-1 formulas [7], which the standard gives for 50 Hz to 10 kHz and which are
extrapolated below that; air at 20 % humidity absorbs about 2.4 times as much). At
10 Hz: $a$ = 3.8 × 10⁻⁵ × 10² = 0.0038 dB/km, or 0.38 dB over 100 km.

| Frequency | Wavelength | $a(f)$ (dB/km) | Loss over 100 km (dB) |
| --- | --- | --- | --- |
| 0.1 Hz | 3.4 km | 3.8 × 10⁻⁷ | 0.00004 |
| 1 Hz | 340 m | 3.8 × 10⁻⁵ | 0.004 |
| 10 Hz | 34 m | 0.0038 | 0.38 |
| 100 Hz | 3.4 m | 0.33 | 33 |
| 1000 Hz | 34 cm | 4.2 | 420 |

Over 100 km, spreading removes 40 dB at every frequency, while absorption removes almost
nothing below 10 Hz and everything above a few hundred hertz. Even over 200 km it takes
only 0.76 dB at 10 Hz and 3 dB at 20 Hz, so the band in which a far record looks clearest
is set by the signal and the noise, not by absorption. Absorption does grow with height:
the classical losses, and a third kind from molecular rotation that is small near the
ground, rise as the pressure falls [6]. That matters for sound that turns back high in
the atmosphere ([Sound in the atmosphere](atmosphere.md#ducts)).

<figure markdown="span">
  ![Log-log plot of absorption in dB per km against frequency from 0.01 to 1000 Hz: a straight rising line for 50 percent humidity and a dashed one slightly above it for 20 percent, bending over above about 100 Hz. Dots mark the loss over 100 km: 0.00004 dB at 0.1 Hz, 0.004 dB at 1 Hz, 0.38 dB at 10 Hz, 33 dB at 100 Hz and 416 dB at 1000 Hz.](img/absorption.png){ width="700" }
  <figcaption markdown="span">Absorption of sound in air at sea level and 15 °C, from the ISO 9613-1 formulas (solid: 50 % relative humidity; dashed: 20 %). The standard covers 50 Hz to 10 kHz; below 50 Hz the same formulas are extrapolated. Dots: the loss over 100 km. Across the infrasound band (shaded) it stays below 2 dB. Computed; no data.</figcaption>
</figure>

## How loud: from microbaroms to the pad

Levels from the equation above; a peak pressure gives a peak level.

| Signal | Where | Pressure (Pa) | Level (dB) | Source |
| --- | --- | --- | --- | --- |
| Microbaroms, from ocean waves, 0.1–0.5 Hz | Hawaii | 0.01–0.1 (RMS) | 54–74 | [8] |
| Wind noise at Artemis II | IU.DWPF, 98 km | 0.6 (RMS) | 90 | [2] |
| Booster boom, NROL-179 | SB.CPSLO, 74 km | 2.0 (peak) | 100 | [Sonic booms](sonic-booms.md#the-boosters-flyback-boom) |
| Ascent booms, six launches, summer 2024 | Ventura County, about 100 km | most below 24; up to 91 (peak) | below 122; up to 133 | [9] |
| Side boosters' booms, Falcon Heavy STP-2 | IU.DWPF, 98 km | 45–57 (peak) | 127–129 | [2] |
| Launch noise and landing boom, SAOCOM 1A | about 8 km | 45 and 130 (peak) | 127 and 136 | [10] |
| Launch noise and landing boom, SARah-1 | 0.42 km | 1652 and 345 (peak) | 158 and 145 | [11] |
| Ambient air pressure (for scale) | sea level | 101,325 | 194 | [1] |

Microbaroms are the air's counterpart of the ground's ocean microseisms: pressure waves
from ocean swell, always present, with most of their energy at 0.1–0.5 Hz and a peak near
0.2 Hz [8]. The launch and boom pressures near the pad are measurements by the BYU
acoustics group [9–11].

## See it yourself

- [NROL-179 in the Launch Explorer](../app/launch-explorer/index.html?sample=nrol-179):
  SB.CPSLO HDF; the numbers at the right of the trace give the boom's size in Pa.
- [Falcon Heavy STP-2](../app/launch-explorer/index.html?sample=fh-stp-2): the largest far
  boom, tens of pascals at IU.DWPF, 98 km away.
- [Artemis II](../app/launch-explorer/index.html?sample=artemis-ii): wind noise on
  IU.DWPF's pressure sensor.
- In any sample, **Listen** speeds the record up 50 to 1600 times so that infrasound
  becomes audible ([One sensor: spectrogram and sound](../apps/launch-explorer.md#one-sensor-spectrogram-and-sound)).

## Sources

1. NOAA, NASA and U.S. Air Force (1976). *U.S. Standard Atmosphere, 1976*. NOAA-S/T
   76-1562, NASA-TM-X-74335.
   [NTRS 19770009539](https://ntrs.nasa.gov/citations/19770009539). Accessed 2026-12-01.
2. RocketRumble (2026). Stage 0 report, §5 (results and "What we learned").
   [planning/stage0-report.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage0-report.md)
3. Kinsler, L. E., Frey, A. R., Coppens, A. B. and Sanders, J. V. (2000). *Fundamentals of
   Acoustics*, 4th ed. Wiley. ISBN 978-0-471-84789-2.
4. ISO 226:2003. *Acoustics: Normal equal-loudness-level contours*, Table 1. International
   Organization for Standardization. [iso.org](https://www.iso.org/standard/34222.html).
   Accessed 2026-12-01.
5. Møller, H. and Pedersen, C. S. (2004). Hearing at low and infrasonic frequencies. *Noise
   & Health* 6(23), 37–57.
   [Full text (Aalborg University)](https://vbn.aau.dk/ws/portalfiles/portal/89856984/Moeller_and_Pedersen_2004.pdf).
   Accessed 2026-12-01.
6. Sutherland, L. C. and Bass, H. E. (2004). Atmospheric absorption in the atmosphere up
   to 160 km. *Journal of the Acoustical Society of America* 115(3), 1012–1032.
   [doi:10.1121/1.1631937](https://doi.org/10.1121/1.1631937)
7. ISO 9613-1:1993. *Acoustics: Attenuation of sound during propagation outdoors, Part 1:
   Calculation of the absorption of sound by the atmosphere*. International Organization
   for Standardization. [iso.org](https://www.iso.org/standard/17426.html); the formulas as
   reproduced by the National Physical Laboratory,
   [Calculation of absorption of sound by the atmosphere](http://resource.npl.co.uk/acoustics/techguides/absorption/).
   Accessed 2026-12-01.
8. Garcés, M. A., Willis, M., Hetzer, C. and Businger, S. (2004). The hunt for leaky
   elevated infrasonic waveguides. *Proceedings of the 26th Seismic Research Review:
   Trends in Nuclear Explosion Monitoring*, 624–634.
   [PDF](https://www.ldeo.columbia.edu/res/pi/Monitoring/Doc/Srr_2004/PAPERS/07-04.pdf).
   Accessed 2026-12-01.
9. Gee, K. L., Kellison, M. S., Anderson, M. C. et al. (2026). Falcon 9 ascent sonic boom
   measurements in Ventura County, California. *JASA Express Letters* 6(3), 033601.
   [doi:10.1121/10.0043007](https://doi.org/10.1121/10.0043007)
10. Durrant, J. T., Anderson, M. C., Gee, K. L., Mathews, L. T. and Hart, G. W. (2022).
    Initial comparison of a Falcon-9 reentry sonic boom with other launch-related noise.
    *Proceedings of Meetings on Acoustics* 46, 045002.
    [doi:10.1121/2.0001579](https://doi.org/10.1121/2.0001579)
11. Durrant, J. T., Anderson, M. C., Bassett, M. S., Gee, K. L., Hart, G. W., Batelaan,
    R. H., Lawrence, D. C. and Hall, L. K. (2023). Overview and spectral analysis of the Falcon-9
    SARah-1 launch and reentry sonic boom. *Proceedings of Meetings on Acoustics* 51,
    040006. [doi:10.1121/2.0001767](https://doi.org/10.1121/2.0001767)
