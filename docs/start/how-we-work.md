# How the group works

*Read this on day 1 (20 minutes) and keep it open: every step of the path uses it. If a
section uses words you don't know yet, skim it and come back after step 1; the
[words you will meet](#words-you-will-meet) are at the end.*

## Times are UTC

Data centers and launch lists keep time in **UTC** (Coordinated Universal Time), so we do
too. Write times in ISO 8601 with a `Z` for UTC: `2026-10-10T07:47:20Z`, with tenths of a
second when you pick an arrival. If local time helps, put it after, with its zone:
`07:47:20Z (00:47:20 PDT)`. Vandenberg is UTC − 7 h in summer and − 8 h in winter; the Cape
is UTC − 4 h and − 5 h.

A time after liftoff is written **T0 + seconds**, for example T0 + 96 s. Always say what T0
is: the launch, its UTC time and where that time came from (usually Launch Library 2).

## Every pick names its station, channel, unit and band

A **pick** is a time you read off a record: when an arrival starts or when it peaks. Write
each pick on one line, in this order, for example:

```text
2026-06-19T08:58:27.3Z ± 1 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom peak
```

(the booster's boom at CI.LOC during the launch NROL-179). The parts:

- **the UTC time and its uncertainty**: how far off it could be, and how you judged that;
- **the station**, as NETWORK.STATION (CI.LOC);
- **the channel**, with its location code if it has one (HHZ, or 00.HDF at SB.CPSLO): one
  station often has several sensors, and the two-character location code tells apart
  sensors of the same kind;
- **the unit** of the record you picked on (Pa for pressure, m/s for ground velocity);
- **the band** it was filtered to: filtering moves peaks and can hide an arrival, so a pick
  without its band can't be checked;
- **what it is**: the onset or the peak, of what (launch sound, booster boom, unknown).

Channel codes are explained in [Sensors and signals](../science/sensors.md#channel-codes).

## A prediction is not a detection { #a-marker-is-a-prediction-not-a-detection }

The apps draw where sound *should* arrive. In the Launch Explorer these are the gray lines
for sound from the pad and the red ticks for the booster's boom; in the Station Day Viewer
they are **flags**: the liftoff flag (green), the sound flag (a teal triangle) and the boom
flag (a red diamond). They are predictions from a distance and a speed, and the real
arrival can come tens of seconds before or after them: the boom, for example, usually comes
within about 30 s of its tick or flag, before or after it. (In the Day Viewer, **marks**
are only your own, under "Your marks".)
Something counts as a **detection** only when the record rises clearly above its own noise,
at a sensible time, and later at farther stations.

"Above the noise" means above the noise's **largest swings**, not its average. Noise is
spiky: in the samples, the largest swing in five quiet minutes is 3 to 12 times the noise's
RMS. So compare a peak with the biggest wiggles before it, and say which noise measure you
used. You will meet two:

- The Launch Explorer's panel "Air and ground at the same site" takes as the seismic noise
  the 99.5th percentile of the ground velocity's size, |v|, from 65 to 15 s before the
  pressure peak: about the largest swing in that minute. A ground peak counts only if it is
  at least 3 times that. Look at what is in that minute: a burst of shaking there raises the
  noise (step 2 has an example).
- The [week-2](week-2.md) notebook takes the noise's **RMS** from 5 minutes before liftoff
  to liftoff, and gives each peak as a multiple of it. Noise alone reaches 3 to 12 times its
  RMS, so compare a peak's multiple with the noise's own largest swing, also as a multiple
  of the RMS.

A prediction with nothing above the noise around it is a **nondetection**, and that is a
result too.

The **onset** (where the arrival first rises out of the noise) and the **peak** (its largest
value) are different picks, seconds to a minute apart. Say which one you mean.

## What "approximate units" means

Sensors record **counts**: whole numbers from the digitizer, the electronics that turn the
sensor's voltage into numbers. To get pascals or meters per second you divide by the
sensor's **sensitivity**, counts per Pa or per m/s, one number from the station's metadata.
That is what the apps do. It is right only in the sensor's **flat band**, the frequencies
where its sensitivity is the same; outside it you need the **full response**, a formula for
how the sensitivity changes with frequency (given as "poles and zeros"), which ObsPy
removes in [week 2](week-2.md).

For the offline samples the group checked the one-number conversion against the full
correction: the RMS of each sample record, band-passed within 0.5–10 Hz, agrees within
12 %. That compares whole records, not each frequency: where a sensor's sensitivity falls
off, one number can be far off at those frequencies while the record's RMS still agrees,
because most of its energy lies elsewhere. The Launch Explorer flags the case in the
samples: the 2 Hz geophones at the pads in Falcon Heavy STP-2 give only 24 % of the true
motion at 1 Hz ([Sensors and signals](../science/sensors.md#from-counts-to-ms-and-pa)).
Live data in the apps are not checked that way, and some stations give their sensitivity
for displacement, which the apps convert to velocity at one frequency. Where an app says
**approximate**, read its amplitudes as good
to tens of percent: fine for "when" and for "how many times above the noise", not for a
number in a report. For any amplitude the group will use (a coupling ratio, a peak pressure),
remove the full response in Python and say so.
[Sensors and signals](../science/sensors.md#from-counts-to-ms-and-pa) has the details.

## Cite the data, every time

Every figure, slide or report that shows data says where it came from:

- **each network** shown, with its name, DOI and data center (the list is in
  [Stations and data](../stations/index.md#networks); the apps' footers and each sample's
  `ABOUT.txt` list the ones they show);
- **the launch times**: Launch Library 2 by The Space Devs, or GCAT (CC BY 4.0) for older
  launches;
- **the tool**: the app or the code you processed it with (ObsPy, if you used it).

For example:

> Data: Southern California Seismic Network (CI, doi:10.7914/SN/CI) via SCEDC; UC Santa
> Barbara Engineering Seismology Network (SB, doi:10.7914/SN/SB) via EarthScope. Launch
> and landing times: Launch Library 2 (The Space Devs). Processed with ObsPy; accessed
> 2026-12-02.

## Measured first, then the cause

Write what you **measured** first: times, amplitudes, how far above the noise, at which
stations. Then, marked as such, the **cause** you propose, and what would test it. "No
station recorded an arrival in the expected windows larger than the largest swing of its
noise before liftoff" is a measurement. "The spring winds steered the sound away" is a
proposed cause, which needs the day's winds to test.

## Data and privacy

- The group uses **open data** from the FDSN data centers (SCEDC, NCEDC and EarthScope:
  FDSN is the international standard their web services follow), so anyone can repeat our
  work. See [Stations and data](../stations/index.md).
- A launch list you upload in the apps stays in your browser; nothing is sent anywhere.
- The site and its repository are **public**: no names, contact details or anything personal
  in notes, marks, file names or commits.

## Where to ask

- **About the science, your picks or what to do next:** ask in the group's usual channel,
  which your research lead names on your first day. If you have been stuck for 30 minutes,
  ask: that is what the channel is for.
- **About the site or an app** (a broken link, an error, a number that disagrees with these
  pages): open an issue on
  [GitHub](https://github.com/gus-p-williams/rocketrumble/issues) with the page's address,
  your browser and what you saw.

## Words you will meet

| Word | Meaning |
| --- | --- |
| T0 | Liftoff time, in UTC. "T0 + 96 s" is 96 seconds after liftoff. |
| Onset, peak | Where an arrival first rises out of the noise; its largest value. |
| Band, band-pass | The range of frequencies kept by a filter, such as 1–10 Hz. |
| RMS | Root mean square: the typical size of the wiggles in a stretch of record. |
| Signal-to-noise ratio (SNR) | A peak divided by the noise before it (say which noise measure). |
| Counts, sensitivity, response | Raw numbers from the digitizer; counts per unit at one frequency; how that changes with frequency. |
| Channel code | Three letters such as HHZ or HDF: the sample rate, the kind of sensor, then the direction for a seismometer (Z: vertical) or F for an infrasound (pressure) sensor, as in HDF and BDF ([Channel codes](../science/sensors.md#channel-codes)). |
| Apparent speed | Distance from the pad ÷ time after liftoff: how fast the sound *seems* to have traveled from the pad. Not its speed along its path, which may have started later, higher and farther downrange. |
| Microseism | The ground's constant hum from ocean waves, mostly below 1 Hz. |
| Stage 0 | The project's first check (November 2026) that launches show on open stations; the apps and science pages quote its results. |
