# Air waves that shake the ground

!!! abstract "In short"
    An air wave sweeping along the ground presses it down: on uniform ground
    $v_z \approx (1-\nu)\,c_\mathrm{app}\,p/G$, about 0.1 µm/s per Pa on rock and 0.5 on soft
    rock, and far more where the ground's surface (Rayleigh) waves travel near 0.34 km/s. Measured
    values run from 0.09 to 50 µm/s per Pa. At SB.CPSLO, Stage 0 found 0.4 to 1.6 (booms at
    two launches, depending on the band); a preliminary benchmark of 22 selected booms gives
    a median of about 0.9 at 1–10 Hz.

Most Vandenberg launch signals are air waves coupled into the ground [1]. How does the
coupling vary from site to site?

## A moving load

An air wave meets the ground along a line that sweeps across it at the apparent speed
$c_\mathrm{app}$. For a wave arriving at an angle $\theta$ from the vertical [2],

$$
c_\mathrm{app} = \frac{c}{\sin\theta}
$$

where $c$ is the speed of sound (m/s). Skimming the ground ($\theta$ = 90°), a wave sweeps
at 0.34 km/s; arriving 20° from the vertical, at 1.0 km/s. This fall's ascent booms swept
the corridor mostly at 0.33 to 0.37 km/s [3]: skimming the ground, within the plane-wave
fits' errors (up to 8 s).

The overpressure presses the surface down, and the ground springs back behind it. The dent
is as wide as the wavelength along the ground, $\lambda = c_\mathrm{app}/f$ (340 m at 1 Hz,
34 m at 10 Hz), and about as deep: in uniform ground the motion at depth $z$ is the surface
motion times $[1 + kz/(2(1-\nu))]\,e^{-kz}$, with $k = 2\pi/\lambda$. For $\nu$ = 0.25 that
is 61 % at $\lambda/2\pi$ and 1 % at $\lambda$ (our calculation from the half-space solution
[2]). So 1–10 Hz waves feel the top 5 to 50 m, the softest ground, and IU.DWPF's
seismometer, 162 m down, barely moves [1].

<figure markdown="span">
  ![Cartoon: a pressure pulse travels to the right along the ground at the apparent speed c_app and pushes the surface down beneath it; shading shows the deformation fading with depth over about a wavelength; a soft soil layer lies over rock.](img/ground-loading.svg){ width="700" }
  <figcaption markdown="span">A pressure pulse sweeping along the ground at $c_\mathrm{app}$ pushes the surface down as it passes: at a fixed point the ground moves down as $p$ rises and up as it falls. The deformation reaches about one wavelength deep and is largest in the soft soil over the rock. Schematic; deflection exaggerated.</figcaption>
</figure>

## The quasi-static estimate

If the load moves slowly compared with the ground's own waves, the ground deforms as if the
load stood still. On a uniform elastic half-space this gives [2, 4]

$$
\frac{v_z}{p} = \frac{(1-\nu)\,c_\mathrm{app}}{G}, \qquad G = \rho\beta^2
$$

where $v_z$ is the vertical ground velocity (m/s), $p$ the overpressure at the ground (Pa),
$\nu$ Poisson's ratio, $G$ the shear modulus (Pa), $\rho$ the density (kg/m³) and $\beta$
the speed of shear (S) waves, which shake the ground across their direction of travel
(m/s). With $\rho$ = 2000 kg/m³, $\beta$ = 1000 m/s, $\nu$ = 0.25 and
$c_\mathrm{app}$ = 340 m/s: $G$ = 2.0 GPa and $v_z/p$ = 1.3 × 10⁻⁷ m/s per Pa, or 0.13 µm/s
per Pa.

Sorrells derived it for pressure changes blown along by the wind [4, 5]. The dent's depth,
$(1-\nu)\,p/(Gk)$, grows with the wavelength, but the ground's speed is that depth times
$\omega = c_\mathrm{app}k$, so the wavelength cancels: the coupling is the same at every
frequency. And because $G = \rho\beta^2$, soft ground couples far more than rock. Building
codes sort ground by $V_{S30}$, the average shear-wave speed in the top 30 m [6]:

| Ground (site class, $V_{S30}$) | $\beta$ used | Quasi-static, $\nu$ = 0.25 / 0.40 | Moving load (below) |
| --- | --- | --- | --- |
| Hard rock (A, above 1500 m/s) | 2000 m/s | 0.032 / 0.026 | 0.033 / 0.026 |
| Rock (B, 760–1500 m/s) | 1000 m/s | 0.13 / 0.10 | 0.14 / 0.11 |
| Very dense soil, soft rock (C, 360–760 m/s) | 500 m/s | 0.51 / 0.41 | 0.87 / 0.67 |
| Stiff soil (D, 180–360 m/s) | 270 m/s | *1.7 / 1.4* | not valid |
| Soft clay soil (E, below 180 m/s) | 150 m/s | *5.7 / 4.5* | not valid |

Values in µm/s per Pa for $c_\mathrm{app}$ = 340 m/s and $\rho$ = 2000 kg/m³; rock of 2600
to 2700 kg/m³ [7] gives a quarter less. The formula needs $c_\mathrm{app}$ well below the
ground's wave speeds; in classes D and E (italic) the air wave outruns the shear waves.

## Resonance and air-coupled Rayleigh waves

The full steady-state solution for a moving load [2, 8], valid for $c_\mathrm{app}$ below
$\beta$ [2], is

$$
\frac{v_z}{p} = \frac{c_\mathrm{app}}{G}\cdot\frac{(c_\mathrm{app}/\beta)^2\,\sqrt{1-c_\mathrm{app}^2/\alpha^2}}{-D(c_\mathrm{app})}
$$

$$
D(c) = \left(2-\frac{c^2}{\beta^2}\right)^2 - 4\sqrt{1-\frac{c^2}{\alpha^2}}\,\sqrt{1-\frac{c^2}{\beta^2}}
$$

where $\alpha$ is the speed of compressional (P) waves (m/s) and $D$, dimensionless, is
the Rayleigh function.
It tends to the quasi-static formula as $c_\mathrm{app}/\beta \to 0$; with $\nu$ = 0.25 it
is 10 % larger at $\beta$ = 1000 m/s and 70 % larger at 500 m/s.

$D = 0$ defines the speed $c_R$ of Rayleigh waves, which roll along the surface with
motion that fades with depth: 0.92 $\beta$ for $\nu$ = 0.25 [9]. A load
moving at $c_R$ drives a Rayleigh wave in step, like pushing a swing in time, and the
response grows without limit: for $c_\mathrm{app}$ = 340 m/s, at $\beta$ = 370 m/s
($\nu$ = 0.25) or 361 m/s (0.40). Damping, and a boom's short duration, keep it finite.

Real ground is layered, and its Rayleigh waves are dispersive: short waves travel at about
the top layer's speed, long ones at the deeper ground's [9]. If the top is slower than sound
in air and the ground below is faster, one frequency travels at $c_\mathrm{app}$ and rings
in step with the air wave: an **air-coupled Rayleigh wave** [2, 10]. Snow strengthened them
in Vermont [11]; under one blast they formed on alluvium, where coupling was highest [12];
a bolide's boom was best modeled with coupling in a surface layer about 10 m thick [13].

<figure markdown="span">
  ![Graph: coupling in micrometers per second per pascal, log scale, against the ground's shear-wave speed from 100 to 3000 m/s. The quasi-static curves fall as one over beta squared; the moving-load curves follow them at high beta and rise to sharp peaks near 370 m/s (Poisson's ratio 0.25) and 361 m/s (0.40). A horizontal band marks the published booms and blasts, 2 to 7, and a vertical bar at the right one blast's 105 sites, 0.09 to 50.](img/compliance.png){ width="700" }
  <figcaption markdown="span">Coupling $v_z/p$ against the ground's shear-wave speed for $c_\mathrm{app}$ = 0.34 km/s. Dashed: the quasi-static formula; solid: the moving-load result, which grows without limit where $c_R = c_\mathrm{app}$. Left of $\beta$ = 340 m/s (shaded; quasi-static curves faded) the air wave outruns the ground's shear waves and neither applies. Measured: published booms and blasts (band, 2–7), Camp Minden's 105 sites (bar, 0.09–50). SB.CPSLO is not drawn: its ratio depends on the band ([below](#what-we-and-others-measure)), and the curves do not. Computed for a uniform elastic half-space, $\rho$ = 2000 kg/m³, $\nu$ = 0.25 and 0.40.</figcaption>
</figure>

## What we and others measure

Where a pressure sensor and a seismometer sit together:

- **SB.CPSLO**: Stage 0's first look gave 0.4 to 1.6 µm/s per Pa where the seismometer
  clearly feels the boom, at NROL-179 and CSG-3, depending on the band (0.5–5, 1–10 or
  2–8 Hz); at SDA T1TL-A the boom stayed below the seismic noise, so only an upper bound,
  about 0.4 [1, §8]. A preliminary benchmark of 22 selected booster booms at SB.CPSLO
  (2022–2026) found the ground's displacement following the pressure at about 30 nm per
  pascal (a waveform fit; observed scatter of the selected booms ±11 %); peak velocity per
  pascal depends on the band: medians of about 0.4, 0.9 and 2.3 µm/s per Pa at 0.5–5, 1–10
  and 2–20 Hz (15, 22 and 18 booms measured) [20, §4–5].
- **N4.060A**: about 1; a 10 Pa arrival gave 10 µm/s [1].
- **Published booms and blasts**: 2 to 7 [11, 14, 15].
- **One blast at 105 sites**: 0.09 to 50, high on alluvium, low on weathered bedrock [12].
  Space Shuttle booms, too, shook soft sediment more than hard rock [16].

Solving the moving-load formula for $\beta$ ($\nu$ = 0.25): 0.09 needs about 1200 m/s,
rock. But 2 to 7 needs $\beta$ within 15 % of resonance, and 50 resonance itself: a
coincidence in uniform ground, less so in layered ground, where air-coupled Rayleigh waves
can form. Even on a playa, ideal theory gave half the measured amplitude [14]. Only 1 to 2 %
of the sound's energy enters the ground [14, 15, 17].

Coupling also depends on frequency: one site acted as a high-pass filter near 10 Hz [17]. At
SB.CPSLO the displacement-to-pressure ratio is flat from about 1 to 4 Hz, so there the
velocity per pascal grows in proportion to frequency, which is why the band matters; the
ratio has a peak near 10 Hz, and whether that peak is the ground or the sensors is not yet
known [20, §5]. The uniform half-space formulas above do not depend on frequency, so they
cannot turn SB.CPSLO's ratios into a shear-wave speed.

<figure markdown="span">
  ![Two traces on one time axis: air pressure at SB.CPSLO (HDF, blue) and vertical ground velocity (HHZ, brown), both band-passed 1 to 10 Hz, around the booster's sonic boom from NROL-179. The boom appears on both at the same moment.](img/cpslo-air-ground.png){ width="700" }
  <figcaption markdown="span">NROL-179's booster boom at SB.CPSLO, 75 km away, about 640 s after liftoff: air pressure (HDF, blue) and ground velocity (HHZ, brown, at the same site, 2.5 m down) in the same 1–10 Hz band. The ground moves when the air pushes it: within ±5 s the peaks are 1.74 Pa and 1.49 µm/s, 0.85 µm/s per Pa (Stage 0: 0.86), well above the ground's noise before the boom. Data: UC Santa Barbara Engineering Seismology Network (SB, [doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)) via EarthScope; launch and landing times: Launch Library 2 (The Space Devs).</figcaption>
</figure>

## Same boom, different ground

In fall 2026, low coastal stations shook 2 to 10 times more under the ascent booms than
hill stations at the same distances, 104 to 162 km (exploratory) [3, §3.4]. Their medians,
11 to 69 against 2.5 to 6 µm/s, overstate it: the low sites are 3 to 425 times noisier,
so only their strongest booms are picked; the quiet low site CI.STC gives 11 µm/s, 2 to 4
times the hills. Sensor type does not explain it: five of the seven low sites have
broadbands [3, §3.4]. Softer ground, three times slower in the half-space, is one
reading; a stronger boom near the coast is another. A seismometer alone cannot tell: it
records $v_z$, never $p$.

## The open question

H1, the research track's first hypothesis, says the site dominates: coupling differs by more
than 10 times between stations, following the near-surface geology [18]. Then a seismometer
is a good boom detector but a poor pressure gauge until calibrated. Testing H1 needs
calibrated microphones right beside seismometers [19], on low ground and in the hills; the
[research plan](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-coupling.md)
pairs network seismometers with microphones such as the BYU acoustics group's.

## See it yourself

- [NROL-179 in the Launch Explorer](../app/launch-explorer/index.html?sample=nrol-179):
  **Air and ground at the same site** at SB.CPSLO; the boom on HDF and HHZ together.
- [SDA T1TL-A](../app/launch-explorer/index.html?sample=sda-t1tl-a): the same panel; the
  boom is below the seismic noise, so the ratio is only an upper bound.
- [Falcon Heavy STP-2 (2019)](../app/launch-explorer/index.html?sample=fh-stp-2): N4.060A's
  pressure and ground; IU.DWPF's borehole seismometer barely moves.
- How the panel works: [Air and ground at the same site](../apps/launch-explorer.md#air-and-ground-at-the-same-site).
  Related: [Sonic booms](sonic-booms.md), [Ascent booms](ascent-booms.md),
  [Sensors and signals](sensors.md).

## Sources

1. RocketRumble (2026). Stage 0 report, §5 (findings 1 and 4) and §8.
   [planning/stage0-report.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage0-report.md)
2. Tanimoto, T. (2024). Deformation of solid earth by surface pressure: equivalence between
   Ben-Menahem and Singh's formula and Sorrells' formula. *Geophys. J. Int.* 238(2),
   820–826. [doi:10.1093/gji/ggae185](https://doi.org/10.1093/gji/ggae185) (open access;
   eqs. 5, 32 and 35, §4). It reviews Ben-Menahem, A. and Singh, S. J. (1981), *Seismic
   Waves and Sources*, Springer,
   [doi:10.1007/978-1-4612-5856-8](https://doi.org/10.1007/978-1-4612-5856-8).
3. RocketRumble (2026). Ascent booms and other arrivals in the corridor, fall 2026 (exploratory): summary and
   §3.4. [planning/research-booms-fall2026.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-booms-fall2026.md)
4. Sorrells, G. G. (1971). A preliminary investigation into the relationship between
   long-period seismic noise and local fluctuations in the atmospheric pressure field.
   *Geophys. J. R. Astr. Soc.* 26, 71–82.
   [doi:10.1111/j.1365-246X.1971.tb03383.x](https://doi.org/10.1111/j.1365-246X.1971.tb03383.x)
5. Sorrells, G. G., McDonald, J. A., Der, Z. A. and Herrin, E. (1971). Earth motion caused by
   local atmospheric pressure changes. *Geophys. J. R. Astr. Soc.* 26, 83–98.
   [doi:10.1111/j.1365-246X.1971.tb03384.x](https://doi.org/10.1111/j.1365-246X.1971.tb03384.x)
6. Center for Engineering Strong Motion Data. Site class definitions, excerpted from ASCE
   7-10, Table 20.3-1.
   [strongmotioncenter.org](https://www.strongmotioncenter.org/NCESMD/reports/Site_Class_Definitions.pdf)
   (accessed 2026-12-01).
7. University of British Columbia, EOSC 350. Density.
   [eoas.ubc.ca](https://www.eoas.ubc.ca/courses/eosc350/content/foundations/properties/density.htm)
   (accessed 2026-12-01).
8. Cole, J. and Huth, J. (1958). Stresses produced in a half plane by moving loads.
   *J. Appl. Mech.* 25(4), 433–436. [doi:10.1115/1.4011853](https://doi.org/10.1115/1.4011853)
9. Stein, S. and Wysession, M. (2003). *An Introduction to Seismology, Earthquakes, and Earth
   Structure*. Blackwell. Rayleigh waves and their dispersion, §2.7–2.8.
10. Press, F. and Ewing, M. (1951). Ground roll coupling to atmospheric compressional waves.
    *Geophysics* 16(3), 416–430. [doi:10.1190/1.1437684](https://doi.org/10.1190/1.1437684)
11. Albert, D. G. and Orcutt, J. A. (1989). Observations of low-frequency acoustic-to-seismic
    coupling in the summer and winter. *J. Acoust. Soc. Am.* 86(1), 352–359.
    [doi:10.1121/1.398351](https://doi.org/10.1121/1.398351)
12. Wills, G., Nippress, A., Green, D. N. and Spence, P. J. (2022). Site-specific variations
    in air-to-ground coupled seismic arrivals from the 2012 October 16 explosion at Camp
    Minden, Louisiana, United States. *Geophys. J. Int.* 231(1), 243–255.
    [doi:10.1093/gji/ggac184](https://doi.org/10.1093/gji/ggac184)
13. Langston, C. A. (2004). Seismic ground motions from a bolide shock wave. *J. Geophys.
    Res.* 109(B12), B12309. [doi:10.1029/2004JB003167](https://doi.org/10.1029/2004JB003167)
14. Edwards, W. N., Eaton, D. W., McCausland, P. J., ReVelle, D. O. and Brown, P. G. (2007).
    Calibrating infrasonic to seismic coupling using the Stardust sample return capsule
    shockwave: implications for seismic observations of meteors. *J. Geophys. Res.* 112(B10),
    B10306. [doi:10.1029/2006JB004621](https://doi.org/10.1029/2006JB004621)
15. Novoselov, A., Fuchs, F. and Bokelmann, G. (2020). Acoustic-to-seismic ground coupling:
    coupling efficiency and inferring near-surface properties. *Geophys. J. Int.* 223(1),
    144–160. [doi:10.1093/gji/ggaa304](https://doi.org/10.1093/gji/ggaa304)
16. Kanamori, H., Mori, J., Sturtevant, B., Anderson, D. L. and Heaton, T. (1992). Seismic
    excitation by space shuttles. *Shock Waves* 2(2), 89–96.
    [doi:10.1007/BF01415896](https://doi.org/10.1007/BF01415896)
17. Edwards, W. N., Brown, P. G. and Eaton, D. W. (2009). Frequency-dependent
    acoustic-seismic coupling of meteor shock waves. *Bull. Seismol. Soc. Am.* 99(5),
    3055–3066. [doi:10.1785/0120080226](https://doi.org/10.1785/0120080226)
18. RocketRumble (2026). Research plan: air-to-ground coupling near Vandenberg, §1–2.
    [planning/research-coupling.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-coupling.md)
19. Anthony, R. E., Watzak, J., Ringler, A. T. and Wilson, D. C. (2022). Characteristics,
    relationships and precision of direct acoustic-to-seismic coupling measurements from
    local explosions. *Geophys. J. Int.* 230(3), 2019–2035.
    [doi:10.1093/gji/ggac154](https://doi.org/10.1093/gji/ggac154)
20. RocketRumble (2026). SB.CPSLO: an open benchmark for air-to-ground coupling
    (preliminary: one station, a selected sample), In short and §4–5.
    [planning/cpslo-benchmark.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/cpslo-benchmark.md)

Further reading: Edwards, W. N., Eaton, D. W. and Brown, P. G. (2008), Seismic observations
of meteors: coupling theory and observations, *Rev. Geophys.* 46(4), RG4007,
[doi:10.1029/2007RG000253](https://doi.org/10.1029/2007RG000253); Arrowsmith, S. J.,
Johnson, J. B., Drob, D. P. and Hedlin, M. A. H. (2010), The seismoacoustic wavefield: a new
paradigm in studying geophysical phenomena, *Rev. Geophys.* 48(4), RG4003,
[doi:10.1029/2010RG000335](https://doi.org/10.1029/2010RG000335).
