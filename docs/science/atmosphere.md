# Sound in the atmosphere

!!! abstract "In short"
    Sound speed follows temperature (340 m/s at 15 °C, 330 m/s at the stratopause), plus
    the wind along the path. Sound turns back down only where this effective speed beats
    its ground value: in the stratosphere with about 10 m/s of wind along the path, in
    the thermosphere always. Returns from a ground source land beyond a shadow zone of
    about 200 km (closer for a high source), at 0.28–0.31 km/s (stratosphere) or
    0.23–0.28 km/s (thermosphere).

Far stations hear launches late, weakly or not at all, because the atmosphere's
temperature and winds bend sound, sometimes back to the ground hundreds of kilometers
away, along paths that change with the season [1].

## The speed of sound

$$
c = \sqrt{\frac{\gamma R T}{M_\mathrm{air}}}
$$

where $c$ is in m/s, $\gamma$ = 1.40, $R$ = 8.314 J/(mol K), $T$ the temperature (K) and
$M_\mathrm{air}$ = 0.028964 kg/mol [2, 3]. At 15 °C (288.15 K): $c$ = 340 m/s, the apps'
0.34 km/s. At the stratopause (270.65 K, about 47 to 51 km up [3]): $c$ = 330 m/s.

The temperature falls to 217 K at about 11 km ($c$ = 295 m/s), rises to the
stratopause, falls to 187 K near 86–91 km, then climbs steeply: 240 K at 110 km, 360 K at
120 km [3]. So $c$ passes its ground value near 114 km (with sea-level $\gamma$ and
$M_\mathrm{air}$; the lower molar mass up there raises $c$ further).

## Wind: the effective sound speed

Sound is carried by the wind. For bending, the wind acts as a change in sound speed [4]:

$$
c_\mathrm{eff} = c + \mathbf{u}\cdot\hat{n}
$$

where $c_\mathrm{eff}$ is the effective sound speed (m/s), $\mathbf{u}$ the wind velocity
(m/s) and $\hat{n}$ the horizontal unit vector from source to receiver. With the
illustrative wind in the figure, 38 m/s at 51 km where $c$ = 330 m/s:
$c_\mathrm{eff}$ = 368 m/s downwind and 292 m/s upwind.

<figure markdown="span">
  ![Two panels against altitude from 0 to 150 km. Left: temperature falling to 217 K at 11 km, rising to 271 K near 50 km, falling to 187 K near 86 km, then rising steeply above 100 km. Right: sound speed in still air (black) and with an illustrative wind added (blue, downwind) or subtracted (orange dashed, upwind); a dotted line marks the ground value, 340 m/s. Shading shows where the downwind curve exceeds it near 40 to 63 km, and where all curves exceed it above about 114 km.](img/atmosphere-profile.png){ width="700" }
  <figcaption markdown="span">(a) Temperature and (b) sound speed from 0 to 150 km in the US Standard Atmosphere 1976. In (b): $c$ in still air (black), $c + u$ for sound going downwind (blue) and $c - u$ upwind (orange, dashed), for an illustrative wind with jets of 20 m/s at 11 km and 40 m/s at 55 km. Shaded: $c_\mathrm{eff}$ above its ground value, so rays can turn back down: near the stratopause downwind only, and above about 114 km in every direction. Computed with sea-level $\gamma$ and $M_\mathrm{air}$ at all heights; the wind is not a measured profile.</figcaption>
</figure>

## Refraction: Snell's law

Think of the atmosphere as thin horizontal layers. As light does, sound bends toward the
layer where it is slower [4, 5]:

$$
\frac{\cos\theta}{c_\mathrm{eff}} = \text{constant}
$$

where $\theta$ is the ray's elevation angle above the horizontal and $c_\mathrm{eff}$ the
layer's effective sound speed (m/s): Snell's law of optics, with the angle measured from
the horizontal. Putting $c_\mathrm{eff}$ in it is the effective-sound-speed approximation
of the section above; it works best for rays near the horizontal, as returning rays are.
A ray leaving the ground at $\theta_0$ levels off where
$c_\mathrm{eff} = c_\mathrm{eff,0}/\cos\theta_0$, then turns down. Since
$\cos\theta_0 \le 1$, it comes back only from a height where
$c_\mathrm{eff}$ exceeds its ground value $c_\mathrm{eff,0}$. A ray leaving at 20° turns
where $c_\mathrm{eff}$ = 340 / cos 20° = 362 m/s: in the figure's atmosphere, just below
the jet's 368 m/s.

<figure markdown="span">
  ![A ray leaves a source on the ground at angle theta zero, crosses horizontal layers labeled c eff 0 to c eff 5, bending toward the horizontal in each, levels off in the top layer and comes back down symmetrically to a receiver. At right, a staircase profile of c eff rising with height and a dashed line at c eff 0 over cos theta zero, crossed in the top layer.](img/snell-layers.svg){ width="700" }
  <figcaption markdown="span">Snell's law in layers whose effective sound speed rises with height: $\cos\theta/c_\mathrm{eff}$ is the same in every layer, so the ray flattens and turns back in the first layer where $c_\mathrm{eff} > c_\mathrm{eff,0}/\cos\theta_0$ (right: the profile and that threshold). Schematic; contrasts exaggerated.</figcaption>
</figure>

## Ducts

Sound trapped between the ground and a turning height travels far [4]:

- **Tropospheric.** An inversion or strong wind in the troposphere turns sound back
  early; such ducts can fill the zone out to about 200 km [4].
- **Stratospheric.** In the standard atmosphere, $c$ at the stratopause (330 m/s) is
  10.5 m/s short of the ground's 340 m/s. So a stratospheric return needs at least about
  10 m/s of wind along the path near 50 km; on a 30 °C day ($c_\mathrm{eff,0}$ =
  349 m/s), 19 m/s. Stratospheric winds of tens of m/s are common, strongest near
  60 km [4], so downwind there is usually a duct and upwind none.
- **Thermospheric.** The steep warming above 90 km means thermospheric returns are always
  predicted, turning at about 110 to 130 km [4]. But absorption grows as the pressure
  falls [6], so they are strongly attenuated and often not seen far away [4].

<figure markdown="span">
  ![Two panels of ray paths, height 0 to 150 km against range 0 to 450 km. Top, downwind: low-angle rays arch to about 45 to 50 km and land from 214 km out; steeper rays arch to 120 to 150 km and land from 343 km. Bottom, upwind: no rays turn in the stratosphere; all turn above 114 km and land from 307 km out. Gray bars along the ground mark the shadow zones.](img/rays.png){ width="700" }
  <figcaption markdown="span">Rays from a ground source at elevations of 1° to 49°, in the atmosphere of the figure above, going downwind (top) and upwind (bottom). Downwind, rays below 22° turn back in the stratosphere (blue) and land from 214 km out at celerities of 0.29–0.30 km/s; steeper rays return from the thermosphere (purple) from 343 km, at 0.26–0.28 km/s. Upwind there is no stratospheric duct: the first returns are thermospheric, from 307 km, at 0.23–0.26 km/s. Gray: shadow zones. Computed: US Standard Atmosphere 1976 with the illustrative wind, flat ground, Snell's law; no absorption.</figcaption>
</figure>

## Shadow zones and celerity

The **celerity** is the range divided by the travel time [4]. Returns are slower than
$c$: they pass where sound is slower (295 m/s near the tropopause) along a longer, arched
path. Typical values: 0.32–0.35 km/s for tropospheric sound [7], 0.28–0.31 km/s for
stratospheric returns and 0.23–0.28 km/s for thermospheric ones [4, 8]; some expect
0.20–0.24 km/s for the thermosphere [9]. The first stratospheric return in the figure
lands 214 km out at 0.291 km/s: 214 / 0.291 = 735 s = 12.3 min after the sound left.

Between the direct sound and the first return lies a **shadow zone**: classic theory puts
this "zone of silence" out to 200–250 km, though signals sometimes reach it [9].

## Seasons

At mid-latitudes the stratospheric winds blow toward the east in winter and toward the
west in summer, and turn around near the spring and fall equinoxes [4, 7]. So in summer
sound ducts best toward the west, in winter toward the east. Cape Canaveral launches
reached stations in New Jersey and New York in 10 to 80 % of launches, depending on the
month. Toward a station in New Mexico, 2,550 km west, the same study found that in winter
the strong eastward jet stream near 10 km hinders sound going west [10]. At
Vandenberg the same switch steers the ascent booms ([Ascent booms](ascent-booms.md)).

## Why far Cape stations hear launches late

The Cape's far stations lie inland: IU.DWPF 98 km southwest of the pads, N4.060A 176 km
south, N4.656A 206 km west-northwest. Launches climb out east over the Atlantic. Stage 0
found first arrivals at 0.31 to 0.34 km/s from the pad, but the largest at apparent
speeds of 0.16 to 0.29 km/s: 8.8 to 10 min after liftoff at IU.DWPF, 12 to 15.5 min at
N4.656A [11]. That sound was probably made later, higher and farther downrange. Two paths
could bring it down, and the arrival times alone cannot tell them apart. Take sound sent
130 s after liftoff, when a Falcon 9 like our model ascent is 49 km up and 34 km
downrange [12], about 98 + 34 = 132 km from IU.DWPF measured along the ground:

- **An elevated direct path.** The source is high, so the sound needs no duct: a straight
  slant path of $\sqrt{132^2 + 49^2}$ = 141 km at the mean sound speed below 49 km
  (0.309 km/s [3]) takes 456 s. It arrives 130 + 456 = 586 s = 9.8 min after liftoff, an
  apparent speed of 98 / 586 = 0.17 km/s. Sent at 100 s (26 km up, 12 km downrange), it
  arrives at 7.8 min.
- **A stratospheric return.** Sound that first goes up and is turned back near the
  stratopause, if the winds there blow west toward the station, averages 0.28 to
  0.31 km/s along the ground (values for ground sources [4, 8]; for a source this high,
  only a guide). At 0.29 km/s the 132 km take 455 s: the same arrival.

Observed: 8.8 min (STP-2) and 9.3 to 10 min (Falcon Heavy Roman) [11]. The arrival
direction, the real trajectory and the day's winds near 50 km could separate the two.
A sketch only: it borrows our Vandenberg droneship ascent, and Falcon Heavy flies its
own.

## The April misses: a guess

No far station clearly recorded Arabsat-6A (2019-04-11) or Artemis II (2026-04-01), though
SLS is the most powerful rocket in our samples [11]. Our guess: in April the stratospheric
winds are turning around, so ducts toward the west may be weak; IU.DWPF was also windy at
Artemis II ([Sensors and signals](sensors.md#infrasound-sensors)). The best-heard launches came in June and August, when the
winds aloft blow west. But N4.060A, due south, heard STP-2 too. Testing the guess needs
more launches and each day's winds aloft.

## See it yourself

- [Falcon Heavy Roman in the Launch Explorer](../app/launch-explorer/index.html?sample=fh-roman):
  the biggest arrivals come minutes after the 0.34 km/s line; point at a trace for its
  apparent speed from the pad.
- [Crew-12](../app/launch-explorer/index.html?sample=crew-12): IU.DWPF's first arrival,
  on the 0.31 km/s line.
- [Falcon Heavy STP-2](../app/launch-explorer/index.html?sample=fh-stp-2) (June) and
  [Artemis II](../app/launch-explorer/index.html?sample=artemis-ii) (April): heard and
  missed.

## Sources

1. Drob, D. P., Picone, J. M. and Garcés, M. (2003). Global morphology of infrasound
   propagation. *Journal of Geophysical Research: Atmospheres* 108(D21), 4680.
   [doi:10.1029/2002JD003307](https://doi.org/10.1029/2002JD003307)
2. Kinsler, L. E., Frey, A. R., Coppens, A. B. and Sanders, J. V. (2000). *Fundamentals of
   Acoustics*, 4th ed. Wiley. ISBN 978-0-471-84789-2.
3. NOAA, NASA and U.S. Air Force (1976). *U.S. Standard Atmosphere, 1976*. NOAA-S/T
   76-1562, NASA-TM-X-74335.
   [NTRS 19770009539](https://ntrs.nasa.gov/citations/19770009539). Accessed 2026-12-01.
4. Evers, L. G. (2008). *The Inaudible Symphony: On the Detection and Source
   Identification of Atmospheric Infrasound*. PhD thesis, Delft University of Technology.
   [PDF (KNMI)](https://cdn.knmi.nl/system/data_center_publications/files/000/068/160/original/thesisevers_medium.pdf).
   Accessed 2026-12-01.
5. Pierce, A. D. (2019). *Acoustics: An Introduction to Its Physical Principles and
   Applications*, 3rd ed. Springer and ASA Press.
   [doi:10.1007/978-3-030-11214-1](https://doi.org/10.1007/978-3-030-11214-1)
6. Sutherland, L. C. and Bass, H. E. (2004). Atmospheric absorption in the atmosphere up
   to 160 km. *Journal of the Acoustical Society of America* 115(3), 1012–1032.
   [doi:10.1121/1.1631937](https://doi.org/10.1121/1.1631937)
7. Pilger, C., Hupe, P. and Koch, K. (2023). The state of the stratosphere throughout the
   seasons: how well can atmospheric models explain infrasound observations at regional
   distances? *Pure and Applied Geophysics* 180, 1375–1393.
   [doi:10.1007/s00024-022-03055-3](https://doi.org/10.1007/s00024-022-03055-3)
8. Brown, D. J., Katz, C. N., Le Bras, R., Flanagan, M. P., Wang, J. and Gault, A. K.
   (2002). Infrasonic signal detection and source location at the Prototype International
   Data Centre. *Pure and Applied Geophysics* 159(5), 1081–1125.
   [doi:10.1007/s00024-002-8674-2](https://doi.org/10.1007/s00024-002-8674-2) (values as
   quoted in [4], p. 93)
9. Herrin, E. T., Golden, P. W., Negraru, P. T. and McKenna, M. H. (2007). Infrasound in
   the "zone of silence". *Proceedings of the 29th Monitoring Research Review: Ground-Based
   Nuclear Explosion Monitoring Technologies*, 855–863.
   [PDF](https://www.ldeo.columbia.edu/res/pi/Monitoring/Doc/Srr_2007/PAPERS/06-05.PDF).
   Accessed 2026-12-01.
10. McLaughlin, K. L., Gault, A. and Brown, D. J. (2000). Infrasound detection of rocket
    launches. *Proceedings of the 22nd Annual Seismic Research Symposium*.
    [PDF](https://www.ldeo.columbia.edu/res/pi/Monitoring/Doc/Srr_2000/7-Infrasound/07_09.pdf).
    Accessed 2026-12-01.
11. RocketRumble (2026). Stage 0 report, §5 (results and "What we learned").
    [planning/stage0-report.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage0-report.md)
12. RocketRumble (2026). Ascent booms and other arrivals in the corridor, fall 2026, §1.3
    and §5: the model ascent for a droneship launch (Starlink 15-25). Exploratory.
    [planning/research-booms-fall2026.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-booms-fall2026.md)
