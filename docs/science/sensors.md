# Sensors and signals

!!! abstract "In short"
    A seismometer is a damped mass on a spring that records ground velocity above its corner:
    120 s for the broadbands here, 1 or 2 Hz for short-period sensors and geophones. The apps
    turn counts into m/s or Pa with one number (on the samples, each band-passed record's RMS
    agrees with full response removal within 12 %; not each frequency), band-pass at
    1–10 Hz by default, and give each spectrogram a color bar in dB.

A sensor, a digitizer and some processing stand between the ground and the traces in the
apps. Each leaves its mark on the record.

## The seismometer: a mass on a spring

A seismometer is a mass on a spring, with a damper, in a case fixed to the ground. When the
ground moves by $u$, the case moves with it and the mass lags behind. Newton's law for the
mass, at $u + z$, gives [1, 2]

$$
\ddot z + 2\zeta\omega_0\,\dot z + \omega_0^2\,z = -\ddot u
$$

where $z$ is the mass's displacement relative to the case (m), $u$ the ground's (m; on
this page $u$ and $z$ are displacements, not wind and height),
$\omega_0 = 2\pi f_0$ the natural angular frequency (rad/s), set by the spring and the mass,
and $\zeta$ the damping ratio; each term is an acceleration (m/s²). The L-4C short-period
seismometers at CI.CFD and CI.SMT, in the coastal corridor east of Vandenberg, have
$f_0$ = 1.0 Hz and $\zeta$ = 0.80 [3].

A coil on the mass, moving through a magnet on the case, makes a voltage proportional to
$\dot z$. For ground shaking at frequency $f$, relative to the ground's velocity:

$$
\left|\frac{\dot z}{\dot u}\right| = \frac{(f/f_0)^2}{\sqrt{\left(1-(f/f_0)^2\right)^2 + \left(2\zeta f/f_0\right)^2}}
$$

a ratio without units. Well above $f_0$ it is 1: the mass stays nearly still and the coil
measures the ground's velocity. Below $f_0$ it falls 100 times per decade, as the mass moves
with the case. With $\zeta$ near 0.7 it stays flat down to $f_0$, where it is 0.71. The 2 Hz
geophones at the pads in 2019 ($\zeta$ = 0.70) give 0.06 at 0.5 Hz.

**Broadband seismometers** hold the mass nearly still with feedback; the force needed
measures the ground's motion [1, 2]. The poles in their metadata, −0.037 ± 0.037i rad/s,
make them behave like a mass on a very soft spring: corner 0.0083 Hz (120 s), $\zeta$ = 0.71
[3].

<figure markdown="span">
  ![Cartoon: a case bolted to the ground holds a mass on a spring with a damper; arrows mark the ground's displacement u and the mass's displacement z relative to the case; a coil on the mass sits in a magnet. Beside it, an infrasound sensor: a diaphragm between the outside air and a reference volume with a capillary leak.](img/seismometer.svg){ width="700" }
  <figcaption markdown="span">Left: a seismometer as a damped mass on a spring in a case fixed to the ground. The ground moves by $u$, the mass by $z$ relative to the case, and a coil on the mass moving through a magnet gives a voltage proportional to $\dot z$. Right: an infrasound sensor, a diaphragm between the outside air, brought in by a porous hose, and a reference volume with a capillary leak. Schematic.</figcaption>
</figure>

The sensors, from their metadata [3]:

| Kind | Stations (sensor) | Corner | Channel |
| --- | --- | --- | --- |
| Broadband | CI.LCP, N4.656A (STS-2); CI.GATR (CMG-3T); SB.VAFB2 (Trillium Compact); CI.LOC, SB.CPSLO, BK.PABC (MBB-2) | 120 s | HHZ |
| Very broadband, 162 m down | IU.DWPF (STS-6A) | 360 s | BHZ |
| Short period (not in the samples) | CI.CFD, CI.MES, CI.SMT (L-4C) | 1 Hz | EHZ |
| Geophone, at the pads in 2019 | 1R.FIREP, 1R.TANKP | 2 Hz | EHZ |
| Infrasound | SB.CPSLO (Hyperion IFS3111); IU.DWPF (Hyperion 3113); N4.060A, N4.656A (Hyperion IFS-4000) | 0.03 Hz; 0.03 Hz; 0.007 Hz | HDF, BDF |

## Infrasound sensors

An infrasound sensor must see a fraction of a pascal on top of about 100 000 Pa that drifts
with the weather. In one design an evacuated capsule flexes a few tens of nm per Pa and an
electronic high-pass filter removes the weather [4]. In another, a diaphragm separates the
outside air from a reference volume that leaks to the outside through a capillary: slow
changes leak through, fast ones bend the diaphragm [5].

SB.CPSLO's sensor gives 71 % at 0.03 Hz and is within 4 % of flat above 0.1 Hz; the N4
sensors' corner is 0.0067 Hz (150 s) [3]. Launches and booms, at 0.5 to 10 Hz, are well
inside. The main noise is wind, whose gusts are pressure too: 0.6 Pa at IU.DWPF during
Artemis II [6].

<figure markdown="span">
  ![Graph: response divided by sensitivity against frequency from 0.001 to 50 Hz, log axes. Two broadband seismometers are flat from about 0.02 Hz up; the infrasound sensors are flat from about 0.1 Hz up (N4.060A from about 0.01 Hz); the 2 Hz geophone falls steeply below 2 Hz. Shaded bands mark the ocean microseisms (0.1 to 0.3 Hz) and the apps' 1 to 10 Hz band.](img/responses.png){ width="700" }
  <figcaption markdown="span">Each sensor's response divided by its stated sensitivity: 1 means one number converts counts correctly. Broadband seismometers (CI.GATR, CI.LOC; corner 120 s), a 2019 pad geophone (1R.FIREP, 2 Hz) and infrasound sensors (SB.CPSLO and IU.DWPF; N4.060A). All are flat over the apps' 1–10 Hz band except the geophone below 2 Hz. Computed from the poles and zeros in the samples' station metadata: networks CI ([doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)), SB ([doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)), IU ([doi:10.7914/SN/IU](https://doi.org/10.7914/SN/IU)), N4 ([doi:10.7914/SN/N4](https://doi.org/10.7914/SN/N4)) and 1R ([doi:10.7914/SN/1R_2018](https://doi.org/10.7914/SN/1R_2018)).</figcaption>
</figure>

## Channel codes

Three letters: band, instrument and orientation [7].

| Code | Band | Instrument | Orientation | Example |
| --- | --- | --- | --- | --- |
| HHZ | H: 80–250 samples/s, corner 10 s or longer | H: high-gain seismometer | Z: vertical | CI.LOC (100 samples/s) |
| BHZ | B: 10–80 samples/s, corner 10 s or longer | H | Z | IU.DWPF (40) |
| EHZ | E: 80–250 samples/s, corner below 10 s | H | Z | 1R.FIREP (200), CI.SMT (100) |
| HDF | H | D: pressure | F: infrasound | SB.CPSLO (100) |
| BDF | B | D | F | IU.DWPF, N4.060A (40) |

N marks an accelerometer (HNZ); LDO is a barometer outside at about 1 sample/s.

## From counts to m/s and Pa

The digitizer turns voltage into whole numbers, counts. The metadata give an overall
sensitivity $S$, counts per m/s or per Pa at one reference frequency; the physical value is
counts ÷ $S$. SB.CPSLO HDF has 12 122 counts per Pa, so one count is 82 µPa; CI.LOC HHZ has
3.15 × 10⁸ counts per m/s, so one count is 3.2 nm/s [3].

The apps use only $S$ [8]. That is right in the flat band: against ObsPy's full response
removal, the RMS of each band-passed sample record (0.5–10 and 1–10 Hz) agrees within
12 % on every sample channel [9]. That compares whole records, not each frequency. The
2 Hz geophones at Falcon Heavy STP-2 pass only because their records' energy lies above
2 Hz: at 1 Hz they give 24 % of $S$, and their peaks can be off by about 20 % [9]. Outside
the flat band the full response, its poles and zeros, is needed: a 2 Hz geophone reads 16
times too small at 0.5 Hz. Stage 0's scripts removed the full response [6]; the apps may
later [10].

## Sampling

A digitizer measures $f_s$ times per second. The highest frequency it can represent is the
Nyquist frequency

$$
f_N = \frac{f_s}{2}
$$

both in Hz: 50 Hz at 100 samples/s. A wave above $f_N$ folds back and poses as a lower one
(aliasing), so a low-pass filter comes first. The Station Day Viewer's sample days store
CI.LOC at 25 samples/s instead of 100, and IU.DWPF at 20 instead of 40, after low-passing at
10 and 8 Hz [11].

## Band-pass filters

The apps remove each record's mean and trend, taper its ends over 30 s and band-pass it with
a Butterworth band-pass with 4 corners, as ObsPy's `corners=4` (4 poles at each edge of
the band, 8 in all): by default 1–10 Hz, or 0.5–5 Hz for pressure at the Cape [8].
The record section and the Station Day Viewer run it forward in time only (causal), so no
energy appears before an arrival; the coupling panel runs it forward and backward
(zero-phase), which shifts nothing.

A band-pass turns a sharp pulse into a short wave train. At 1–10 Hz an impulse becomes a
wiggle that peaks 0.07 s late and lasts about 0.4 s (causal), or 0.2 s on either side
(zero-phase); at 0.05–1 Hz it rings for about 3 s (our calculation with SciPy). The first
wiggles after a boom are partly the filter, not separate arrivals.

## Spectrograms

A spectrogram cuts the record into overlapping, tapered windows and draws each one's
spectrum as a column [8]. A window of $N$ samples, $T$ seconds long, has a frequency step

$$
\Delta f = \frac{1}{T} = \frac{f_s}{N}
$$

in Hz; with a tapered (Hann) window, two tones must be about twice that apart to be told
apart. The Launch Explorer uses 512 samples at 100 samples/s: $T$ = 5.12 s, $\Delta f$ =
0.20 Hz. Longer windows sharpen frequency and blur time; for 0.05–1 Hz the Station Day
Viewer uses about 40 s.

Colors are power spectral density in dB (re 1 (m/s)²/Hz or 1 Pa²/Hz), and a color bar
beside each spectrogram gives the scale. By default each view sets its own: the loudest
point is the top, the 20th percentile the bottom, at most 60 dB lower. **So a color means
different levels in different views**: in a launch hour the launch sets the top, and the
background looks darker than in the hours around it. Compare the numbers on the color bars,
not the colors. The Station Day Viewer's **Same color scale all day** sets one range from
the whole day, so that hours can be compared by color [11]; the figure below also uses one
fixed scale.

<figure markdown="span">
  ![Spectrogram: minutes after liftoff from minus 1 to 20 across, frequency from 1 to 50 Hz up on a log axis, brightness for power in dB. A broad bright smear starts at the line for sound from the pad, under a minute after liftoff, strongest at 1 to 10 Hz, and fades over about six minutes; just after the red boom marker at 7.5 minutes, a bright narrow vertical stripe near 7.9 minutes spans all frequencies.](img/spectrogram.png){ width="700" }
  <figcaption markdown="span">SDA T1TL-A at CI.LOC HHZ, 16 km from the pad, with the Launch Explorer's windows (512 samples, 5.12 s, 75 % overlap) on one fixed color scale (power spectral density of ground velocity, dB). The launch rumble is the broad smear that starts on the line for sound from the pad, about 50 s after liftoff; the booster's sonic boom is the bright vertical stripe just after its red marker (7.5 min), strongest near 7.9 minutes. Steady horizontal lines are not from the launch. The axis starts at 1 Hz: in windows this short the ocean microseism near 0.2 Hz spreads into the bins next to it. Data: Southern California Seismic Network (CI, [doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)) via SCEDC; launch and landing times: Launch Library 2 (The Space Devs).</figcaption>
</figure>

## Background noise

- **The ocean.** The primary microseism has the ocean waves' period; the stronger secondary
  microseism has half of it, made where waves run into each other [12]. Its dominant periods
  are 3 to 10 s, 0.1 to 0.3 Hz [13]: it fills the 0.05–1 Hz band.
- **Wind** shakes pressure sensors directly, and seismometers through trees, buildings and
  shelters.
- **People**: traffic and machines, mostly at 1–10 Hz. At CI.LOC the ground shakes about 3
  times more by day than at night at 1–10 Hz [11]; between the two hours in the figure
  below, 4 times.

Peterson's noise models of 1993, the NLNM and NHNM (named "new" low and high noise
models then), trace the quietest and noisiest spectra from a worldwide network [14]. Both show the microseism peak near 0.2 Hz; over 1–10 Hz they amount to
0.6 nm/s and 1.1 µm/s RMS (our integration of the models).

<figure markdown="span">
  ![Graph: ground-acceleration noise spectra in dB against frequency from 0.03 to 10 Hz for a night hour and a morning hour at CI.LOC, between Peterson's low- and high-noise model curves (NLNM, NHNM). Both hours share a peak near 0.2 Hz from the ocean; above 2 Hz the morning hour lies 10 to 20 dB higher.](img/noise-spectra.png){ width="700" }
  <figcaption markdown="span">Noise at CI.LOC HHZ on 2026-10-10, the Station Day Viewer's sample day, as ground-acceleration power spectral density (Peterson's units): a night hour (03:00–04:00 PDT) and a morning hour (10:00–11:00 PDT), between Peterson's (1993) low- and high-noise models (NLNM, NHNM). Both share the ocean's microseism peak near 0.2 Hz; above 2 Hz, people, traffic and machines make the morning 10 to 20 dB louder. Data: Southern California Seismic Network (CI, [doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)) via SCEDC.</figcaption>
</figure>

## See it yourself

- [SDA T1TL-A in the Station Day Viewer](../app/day-viewer/index.html?sample=sda-t1tl-a):
  day and night in **Hourly noise**; 0.05–1 Hz for the microseisms; zoom on the boom.
- [Falcon Heavy Roman in the Station Day Viewer](../app/day-viewer/index.html?sample=fh-roman):
  a pressure sensor's day, with afternoon wind.
- [Falcon Heavy STP-2 (2019)](../app/launch-explorer/index.html?sample=fh-stp-2): the 2 Hz
  pad geophones; the station table warns below 2 Hz.
- Guides: [Reading a day](../apps/station-day-viewer.md#reading-a-day),
  [Hourly noise](../apps/station-day-viewer.md#hourly-noise),
  [Things to know](../apps/launch-explorer.md#things-to-know). Related:
  [Air waves that shake the ground](air-to-ground.md), [Stations and data](../stations/index.md).

## Sources

1. Havskov, J. and Alguacil, G. (2016). *Instrumentation in Earthquake Seismology*, 2nd ed.
   Springer. [doi:10.1007/978-3-319-21314-9](https://doi.org/10.1007/978-3-319-21314-9)
   (chapter on seismic sensors).
2. Wielandt, E. (2012). Seismic sensors and their calibration. In Bormann, P. (ed.), *New
   Manual of Seismological Observatory Practice 2 (NMSOP-2)*, ch. 5. GFZ Potsdam.
   [doi:10.2312/GFZ.NMSOP-2_ch5](https://doi.org/10.2312/GFZ.NMSOP-2_ch5)
3. Station metadata (FDSN StationXML) from SCEDC, NCEDC and EarthScope: the samples'
   `stations.json` in `docs/app/data/`; CI.CFD's and CI.SMT's EHZ responses from SCEDC
   (accessed 2026-12-01);
   sensor names from `tools/stage0/data/inventory.json`. Networks and DOIs:
   [Stations and data](../stations/index.md).
4. CEA DAM. MB2000 and MB2005 microbarometers.
   [www-dase.cea.fr](https://www-dase.cea.fr/public/dossiers_thematiques/microbarometres/description_en.html)
   (accessed 2026-12-01).
5. den Ouden, O. F. C., Assink, J. D., Oudshoorn, C. D., Filippi, D. and Evers, L. G. (2021).
   The INFRA-EAR: a low-cost mobile multidisciplinary measurement platform for monitoring
   geophysical parameters. *Atmos. Meas. Tech.* 14(5), 3301–3317.
   [doi:10.5194/amt-14-3301-2021](https://doi.org/10.5194/amt-14-3301-2021) (open access)
6. RocketRumble (2026). Stage 0 report, §5 (method; finding 6).
   [planning/stage0-report.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/stage0-report.md)
7. FDSN. Source Identifiers, v1.0: Channel codes.
   [docs.fdsn.org](https://docs.fdsn.org/projects/source-identifiers/en/v1.0/channel-codes.html)
   (accessed 2026-12-01).
8. The apps' code: [`lib/units.js`](https://github.com/gus-p-williams/rocketrumble/blob/main/docs/app/js/lib/units.js),
   [`launch-explorer/process.js`](https://github.com/gus-p-williams/rocketrumble/blob/main/docs/app/js/launch-explorer/process.js),
   [`lib/spectral.js`](https://github.com/gus-p-williams/rocketrumble/blob/main/docs/app/js/lib/spectral.js).
9. [`tests/response-check.test.js`](https://github.com/gus-p-williams/rocketrumble/blob/main/tests/response-check.test.js):
   the single gain against ObsPy's full response removal.
10. RocketRumble (2026). Roadmap, Stage 2 follow-ups.
    [planning/roadmap.md](https://github.com/gus-p-williams/rocketrumble/blob/main/planning/roadmap.md)
11. [Station Day Viewer guide](../apps/station-day-viewer.md): The zoom panel; Reading a
    day; Offline sample days.
12. Longuet-Higgins, M. S. (1950). A theory of the origin of microseisms. *Phil. Trans. R.
    Soc. Lond. A* 243(857), 1–35. [doi:10.1098/rsta.1950.0012](https://doi.org/10.1098/rsta.1950.0012)
13. Ardhuin, F. and Herbers, T. H. C. (2013). Noise generation in the solid Earth, oceans and
    atmosphere, from nonlinear interacting surface gravity waves in finite depth. *J. Fluid
    Mech.* 716, 316–348. [doi:10.1017/jfm.2012.548](https://doi.org/10.1017/jfm.2012.548)
14. Peterson, J. (1993). Observations and modeling of seismic background noise. USGS
    Open-File Report 93-322. [doi:10.3133/ofr93322](https://doi.org/10.3133/ofr93322). The
    models as implemented in ObsPy (`obspy.signal.spectral_estimation.get_nlnm`, `get_nhnm`).

Further reading: Bormann, P. and Wielandt, E. (2013), Seismic signals and noise, NMSOP-2,
ch. 4, [doi:10.2312/GFZ.NMSOP-2_ch4](https://doi.org/10.2312/GFZ.NMSOP-2_ch4).
