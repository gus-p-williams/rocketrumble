# The rocket as a sound source

!!! abstract "In short"
    Falcon 9's engines turn about 0.3 % of the exhaust's 12 GW into sound, about 35 MW
    (195 dB re 1 pW), loudest near 20–30 Hz. It passes Mach 1 about 55 to 58 s after
    liftoff, 7 to 8 km up (our model). At the nearest stations the rumble's 5 s RMS peaks 95 to
    110 s after liftoff: sound sent from 4 to 10 km up.

The launch rumble in our records comes from a source that climbs and speeds up. This page
estimates its power and pitch, works out when its sound reaches a station, and says what
that explains about the Vandenberg records.

## How much sound

The exhaust leaves the nozzles at speed $v_e$ and carries kinetic power
$\tfrac12 \dot m v_e^2$. A small fraction $\eta$ of it becomes sound [1, 2]:

$$
W \approx \eta \cdot \tfrac{1}{2}\,\dot m\, v_e^2 \approx \eta \cdot \tfrac{1}{2}\,F\,v_e
$$

where $W$ is the acoustic power (W), $\eta$ the acoustic efficiency (no unit), $\dot m$
the propellant mass flow (kg/s), $v_e$ the exhaust speed (m/s) and $F \approx \dot m v_e$
the thrust (N).

For Falcon 9 at liftoff, $F$ = 7.6 MN (nine Merlin engines of 845 kN [3]) and
$v_e$ ≈ 3092 m/s, a combustion-code estimate: SpaceX publishes only the thrust [2, 4].
Then $\tfrac12 F v_e$ = 11.8 GW, and the engines burn at least $F/v_e$ ≈ 2.5 t of
propellant per second: $F \approx \dot m v_e$ leaves out the nozzle-pressure term, and at
sea level the nozzles are overexpanded [4], so the true flow is somewhat higher. NASA's design guide puts $\eta$ at 0.2 to 1 %, most probably 0.5 % [1]; for
Falcon 9, 0.34 % [4] and 0.30 % [2] were measured. With $\eta$ = 0.3 %:
$W$ = 0.003 × 11.8 GW = 35 MW.

Sound power is usually given as a level:

$$
L_W = 10\,\log_{10}\frac{W}{W_\mathrm{ref}}, \qquad W_\mathrm{ref} = 1\,\mathrm{pW}
$$

where $L_W$ is in dB re 1 pW (10, not 20, because power goes as pressure squared). For
35 MW: $L_W$ = 10 log₁₀(3.5 × 10⁷ / 10⁻¹²) = 195.4 dB. Measured: 196 dB [4] and
195.4 ± 0.7 dB [2].

## Direction and pitch

Falcon 9's noise is loudest about 64° from the exhaust axis, within 1 dB from 58° to 70°
[4]; later measurements give a broad peak at 60–70° [2]. It peaks near 20–30 Hz [2, 4, 5],
about ten times the frequency of the booster's boom, 2–4 Hz [2, 5]. The peak scales with
exhaust speed over nozzle size:

$$
f_\mathrm{peak} \approx \mathrm{St}\,\frac{v_e}{D}
$$

where $f_\mathrm{peak}$ is in Hz, $\mathrm{St}$ the Strouhal number (no unit; about 0.02
for rockets [1]), $v_e$ in m/s and $D$ (m) the diameter of one nozzle with the same exit
area as all nine, $\sqrt{9}$ × 0.92 m = 2.76 m [1, 4]. For Falcon 9:
$f_\mathrm{peak}$ = 0.02 × 3092 / 2.76 = 22 Hz, close to the 21 ± 4 Hz measured over
three launches (St = 0.019) [4].

Our seismometers' 1–10 Hz band lies below this peak, and far away absorption removes the
high side ([Sound and infrasound](sound.md)). Levels vary: by 4.7 dB over twelve launches
at one site 8.45 km from the pad, probably with the weather [6].

## The flight

| Event | LZ-4 landing: SDA T1TL-A | Droneship landing: Starlink 15-25 |
| --- | --- | --- |
| Liftoff | T+0 s | T+0 s |
| Mach 1 (model) | T+55 s; 7.3 km, 311 m/s | T+58 s; 7.6 km, 310 m/s |
| Max-Q, the greatest aerodynamic pressure (Launch Library 2; model height then) | T+64 s; model 10 km, Mach 1.2 | T+68 s; model 11 km, Mach 1.3 |
| MECO, main engine cutoff | T+134 s; model 63 km, 1550 m/s, Mach 5.0 | T+146 s; model 66 km, 1900 m/s, Mach 6.2 |
| Stage separation | T+138 s | T+149 s |
| Second-stage ignition | T+145 s | T+156 s |
| Boostback burn | T+151 to 204 s | none |
| Entry burn | T+369 to 381 s | T+361 to 384 s |
| Landing burn | T+435 s | T+480 s |
| Landing | T+439 s, LZ-4 | T+503 s, droneship |

Times: Launch Library 2, for the launches of 2026-10-10 and 2026-10-13. Altitudes and
speeds: our model ascent, one template per landing type fitted to webcast telemetry of two
earlier launches from the same pad, cut at each launch's MECO; it may run up to 10 s early
[7]. The descent is not modeled.

<figure markdown="span">
  ![Side view of both flights, height against distance downrange on equal scales, from the pad on the coast out over the Pacific. Solid curves, the model ascents: SDA T1TL-A (purple) climbs more steeply, to MECO 63 km up at T+134 s; Starlink 15-25 (teal) leans farther over, to MECO 66 km up at T+146 s. Gray arrows: the second stages carry on. Dashed purple, a sketch: SDA T1TL-A's booster flips and burns back (T+151 to 204 s), coasts over its highest point, falls back toward the coast with an entry burn (T+369 to 381 s) and a supersonic descent marked with a small shock cone, then the landing burn (T+435 s) and the landing at LZ-4 (T+439 s). Dashed teal, a sketch: Starlink 15-25's booster coasts on toward its droneship, about 570 km downrange, off the figure: entry burn T+361 to 384 s, landing burn T+480 s, landing T+503 s. An inset enlarges the first 12 km: Mach 1 at T+55 and 58 s, Max-Q at Launch Library 2's times, T+64 and 68 s, and the stretch 4 to 10 km up where the loudest sound at the nearest stations was sent.](img/flight-side-view.svg){ width="700" }
  <figcaption markdown="span">The table's two flights in side view, heights and distances to the same scale; inset: the first 12 km, enlarged. Solid: our model ascents to MECO [7], with Mach 1 (circles), Max-Q at Launch Library 2's time (squares) and MECO (diamonds); gray: the second stages, from the same model for about a minute after MECO. Dashed: the boosters after separation, sketched. The descent is not modeled, so these paths show only the order of the events, at Launch Library 2's times; their shape and heights are illustrative. Starlink 15-25's booster lands about 570 km downrange (Launch Library 2), off the figure. Orange: engine burns after MECO. Pale orange: where the loudest sound at the nearest stations was sent ([below](#the-shape-of-the-rumble-at-vandenberg)). Blue: the shock cone behind the booster, which falls engines first; it makes the boom ([Sonic booms](sonic-booms.md#the-boosters-flyback-boom)).</figcaption>
</figure>

<figure markdown="span">
  ![Two panels against time after liftoff, 0 to 150 s. Left: altitude rising slowly at first, then steeply, to 63 km at MECO (T+134 s) for SDA T1TL-A and 66 km at MECO (T+146 s) for Starlink 15-25. Right: Mach number rising past 1 at T+55 and 58 s to 5.0 and 6.2 at MECO. Circles mark Mach 1, squares the model's Max-Q (at SDA T1TL-A the circle sits inside the square), diamonds MECO.](img/flight-profile.png){ width="700" }
  <figcaption markdown="span">Altitude (a) and Mach number (b) of the model ascents to MECO: SDA T1TL-A, whose booster flew back to LZ-4 (purple), and Starlink 15-25, whose booster landed on a droneship (teal). Mach 1 comes at T+55 and 58 s, 7.3 and 7.6 km up; the model's Max-Q at T+55 and 61 s (for SDA T1TL-A the same point as Mach 1), 7.3 and 8.4 km up. Launch Library 2 puts Max-Q 7 to 10 s later than the model (table). Model: our gravity turn fitted to public webcast telemetry, cut at each launch's MECO time; approximate, no winds [7]. MECO times: Launch Library 2 (The Space Devs).</figcaption>
</figure>

## Sound from a moving source

Sound sent at time $t_e$ reaches a station when:

$$
t_a = t_e + \frac{|\mathbf{r}(t_e) - \mathbf{s}|}{c}
$$

where $t_a$ is the arrival time and $t_e$ the emission time (s after liftoff),
$\mathbf{r}(t_e)$ the rocket's position then and $\mathbf{s}$ the station's (km), and $c$
the speed of sound (km/s) [7, §1.4]. CI.GATR is 13.3 km from SLC-4E. At $t_e$ = 60 s the
model rocket is 9.1 km up and 15.0 km from the station, so sound sent then arrives at
$t_a$ = 60 + 15.0 / 0.34 = 104 s.

While the rocket recedes from a station at speed $v_r$, each second of flight spreads
over $1 + v_r/c$ seconds of record, and frequencies drop by that factor: the Doppler
effect [8]. At CI.GATR the first stage's 134 s fill about 5 minutes of record. Near
T+85 s, at about Mach 2, the factor is 2.4: 20 Hz arrives as 8 Hz, inside our band.
The BYU acoustics group's measurements also show lower frequencies later in the launch [4].

<figure markdown="span">
  ![Side view: a rocket's curved track rising from the pad at left; a station on the ground at right, 70 km away. Dashed straight paths join two emission points to the station: an early, low point with a 70 km path (206 s at 0.34 km/s) and a later, higher point with a 63 km path (185 s). A note marks the loudest sound coming from a few kilometers up.](img/moving-source.svg){ width="700" }
  <figcaption markdown="span">Sound sent from the climbing rocket at time $t_e$ reaches station $\mathbf{s}$ at $t_e + |\mathbf{r}(t_e) - \mathbf{s}|/c$. Two emission points, early and low, later and high, with straight paths and their travel times at 0.34 km/s. Schematic: distances to scale, but the track is illustrative, not a real trajectory.</figcaption>
</figure>

## The shape of the rumble at Vandenberg

Stage 0 measured the shape of the launch signal on the Vandenberg seismometers [9, §7]:

- **Onset: partly explained.** The rumble starts on or up to about 45 s after the line of
  sound from the pad at 0.34 km/s (about 40 s after liftoff at 13 km): Stage 0's onsets
  fall on lines of 0.26 to 0.35 km/s [9, §5]. Sound from liftoff explains the early
  onsets. The late ones, at the farther stations, may be a signal that grows slowly out
  of the noise, so it is picked late. Not tested.
- **Peak: mostly explained.** At CI.GATR (13 km) and CI.LOC (16 km) the rumble's 1–10 Hz
  envelope (5 s RMS) peaks about 95 to 110 s after liftoff [9, §7] (our rerun of three
  launches: 92 to 111 s). The single largest swing, the peak you read in the Launch
  Explorer, comes at 96 to 115 s in its three Vandenberg samples [10]. By the
  equation above and the model track, that sound left the rocket 40 to 65 s after
  liftoff, 4 to 10 km up, around Mach 1 and Max-Q. Directivity is a likely reason: for a
  vertical rocket, the line to a station 13 to 16 km away makes 64° with the exhaust axis
  when the rocket is 6.5 to 8 km up. It does not explain why CI.LOC, the farther station,
  peaks first. Not tested.
- **Decay: partly explained.** The level falls 3.5 to 7 dB per minute, a straight line on
  a log scale (Stage 0's fits over three launches, and ours at SDA T1TL-A in the figure
  below; the two use different time windows). The rocket's distance from the nearest
  stations grows from about 15 to 65 km; spherical spreading alone gives 3 to 3.6 dB per
  minute. The rest is open. The Doppler shift moves louder source frequencies, below the
  20–30 Hz peak, into our band, which raises the level, while a receding source grows
  weaker; the net effect is not worked out. Other candidates: thinner air around the
  engines, the exhaust turning away.
- **End: probably explained.** The rumble ends fairly abruptly 6 to 7 min after liftoff.
  Sound sent at MECO (134 s, about 63 km up) crosses colder air: along straight paths at
  the average sound speed below 63 km, about 0.31 km/s, it reaches these stations 5.7 to
  6.4 min after liftoff, up to about half a minute before the observed ends. A source
  that stops gives an abrupt end, so this is probably the last of the first stage's
  sound, if the boostback burn (T+151 to 204 s) and the second stage's engine, both
  above 60 km in thin air, are not heard.
- **The boom: explained.** The sharp arrival 7 to 11 min after liftoff is the returning
  booster's sonic boom ([Sonic booms](sonic-booms.md)).

Not explained: at SB.CPSLO (75 km) the launch peaks 7 to 8 min after liftoff [9, §5].

<figure markdown="span">
  ![Five stacked traces of ground velocity level in dB against minutes after liftoff, minus 1 to 10, for CI.GATR 13 km, CI.LOC 16 km, SB.VAFB2 24 km, CI.LCP 32 km and CI.NJQ 41 km. Each rises soon after a dashed line for sound from the pad, peaks (dot), falls along a straight fitted line of 3.5 to 5.9 dB per minute, drops at an upward triangle between 6.2 and 7.0 minutes (SB.VAFB2 has no clear end), then shows the sharp boom just after a red downward triangle at 7.3 to 8.7 minutes.](img/launch-envelope.png){ width="700" }
  <figcaption markdown="span">SDA T1TL-A (2026-10-10): 1–10 Hz vertical ground velocity, 5 s RMS, in dB re 1 µm/s, at five seismometers 13 to 41 km from SLC-4E. Dashed gray: sound from the pad at 0.34 km/s; dot: launch peak; dashed black: straight-line fit of the decay (an exponential fall), in dB per minute; upward triangle: end of the rumble (none picked at SB.VAFB2, whose fit covers only T+137 to 216 s); red downward triangle: the apps' boom marker (landing − 40 s + d / 0.34 km/s). Data: Southern California Seismic Network (CI, [doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)) via SCEDC; UC Santa Barbara Engineering Seismology Network (SB, [doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)) via EarthScope. Liftoff and landing times: Launch Library 2 (The Space Devs).</figcaption>
</figure>

## See it yourself

- [SDA T1TL-A in the Launch Explorer](../app/launch-explorer/index.html?sample=sda-t1tl-a):
  onset on the gray lines, peak, slow fade, abrupt end, then the boom.
- [Starlink 17-45](../app/launch-explorer/index.html?sample=starlink-17-45): droneship
  landing: the same rumble, no boom.
- [SDA T1TL-A at CI.LOC in the Station Day Viewer](../app/day-viewer/index.html?sample=sda-t1tl-a):
  the rumble against a whole day.
- [Reading the record section](../apps/launch-explorer.md#reading-the-record-section).

## Sources

1. Eldred, K. M. (1971). *Acoustic Loads Generated by the Propulsion System*. NASA
   SP-8072. [NTRS 19710023719](https://ntrs.nasa.gov/citations/19710023719). Accessed
   2026-12-01.
2. Kellison, M. S., Gee, K. L. and Hart, G. W. (2026). Falcon 9 noise characterization
   from two measurement campaigns. *32nd AIAA/CEAS Aeroacoustics Conference*, AIAA
   2026-3443. [doi:10.2514/6.2026-3443](https://doi.org/10.2514/6.2026-3443)
3. SpaceX. Falcon 9 (vehicle page: thrust at sea level, 7,607 kN; Merlin engine, 845 kN).
   [spacex.com/vehicles/falcon-9](https://www.spacex.com/vehicles/falcon-9/). Accessed
   2026-12-01.
4. Mathews, L. T., Gee, K. L. and Hart, G. W. (2021). Characterization of Falcon 9 launch
   vehicle noise from far-field measurements. *Journal of the Acoustical Society of
   America* 150(1), 620–633.
   [doi:10.1121/10.0005658](https://doi.org/10.1121/10.0005658)
5. Durrant, J. T., Anderson, M. C., Bassett, M. S., Gee, K. L., Hart, G. W., Batelaan,
   R. H., Lawrence, D. C. and Hall, L. K. (2023). Overview and spectral analysis of the
   Falcon-9 SARah-1 launch and reentry sonic boom. *Proceedings of Meetings on Acoustics*
   51, 040006. [doi:10.1121/2.0001767](https://doi.org/10.1121/2.0001767)
6. Pulsipher, N., Gee, K. L., Hart, G. and Hall, L. (2024). Far-field acoustic
   variability across twelve Falcon 9 launches near Vandenberg Space Force Base.
   *Proceedings of Meetings on Acoustics* 54, 040015.
   [doi:10.1121/2.0002269](https://doi.org/10.1121/2.0002269)
7. RocketRumble (2026). Ascent booms and other arrivals in the corridor, fall 2026: §1.3
   and §5 (the model trajectories), §1.4 (emission times). Exploratory.
   [planning/research-booms-fall2026.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/research-booms-fall2026.md).
   Launch timelines from Launch Library 2 (The Space Devs), development server.
8. Kinsler, L. E., Frey, A. R., Coppens, A. B. and Sanders, J. V. (2000). *Fundamentals of
   Acoustics*, 4th ed. Wiley. ISBN 978-0-471-84789-2.
9. RocketRumble (2026). Stage 0 report, §5 (results) and §7 (the shape of the traces at
   Vandenberg).
   [planning/stage0-report.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage0-report.md)
10. RocketRumble (2026). Launch peaks in the offline samples (SDA T1TL-A, NROL-179,
    Starlink 17-45), 1–10 Hz, processed as the Launch Explorer does:
    [`tools/start/reference_picks.py`](https://github.com/gus-p-williams/rocketrumble/blob/main/tools/start/reference_picks.py).
