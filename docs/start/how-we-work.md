# How the group works

*Read this on day 1 (15 minutes) and keep it open: every step of the path uses it.*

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
each pick on one line, in this order:

```text
2026-10-10T07:40:32.0Z ± 2 s, CI.LOC, HHZ, m/s, 1–10 Hz, launch onset
```

- **the UTC time and its uncertainty**: how far off it could be, and how you judged that;
- **the station**, as NETWORK.STATION (CI.LOC);
- **the channel**, with its location code if it has one (HHZ, or 00.HDF at SB.CPSLO): one
  station often has several sensors;
- **the unit** of the record you picked on (Pa for pressure, m/s for ground velocity);
- **the band** it was filtered to: filtering moves peaks and can hide an arrival, so a pick
  without its band can't be checked;
- **what it is**: the onset or the peak, of what (launch sound, booster boom, unknown).

Channel codes are explained in [Sensors and signals](../science/sensors.md#channel-codes).

## A marker is a prediction, not a detection

The apps draw where sound *should* arrive: the gray lines and teal triangles for sound from
the pad, the red ticks and diamonds for the booster's boom. They are predictions from a
distance and a speed, and the real arrival can come tens of seconds before or after them.
Something counts as a **detection** only when the record rises clearly above its own noise,
at a sensible time, and later at farther stations.

"Above the noise" means above the noise's **largest swings**, not its average. Noise is
spiky: in the samples, the largest swing in five quiet minutes is 3 to 12 times the noise's
RMS. So compare a peak with the biggest wiggles before it. The apps' air-and-ground panel
asks for a ground peak 3 times the noise's largest swings (strictly, the 99.5th percentile
of the absolute values in the minute before). A marker with nothing above the noise around
it is a **nondetection**, and that is a result too.

The **onset** (where the arrival first rises out of the noise) and the **peak** (its largest
value) are different picks, seconds to a minute apart. Say which one you mean.

## What "approximate units" means

Sensors record **counts**, whole numbers from a digitizer. To get pascals or meters per
second you divide by the sensor's **sensitivity**, one number from the station's metadata.
That is what the apps do. It is right only where the sensor's response is flat; outside that
band you need the **full response** (its poles and zeros), which ObsPy removes in
[week 2](week-2.md).

For the offline samples the group checked the one-number conversion against the full
correction: the two agree within 12 % in 0.5–10 Hz. Live data in the apps are not checked
that way, and some stations give their sensitivity for displacement, which the apps convert
to velocity at one frequency. Where an app says **approximate**, read its amplitudes as good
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
station recorded an arrival above 3 times its noise in the expected windows" is a
measurement. "The spring winds steered the sound away" is a proposed cause, which needs the
day's winds to test.

## Data and privacy

- The group uses **open data** from the FDSN data centers (SCEDC, NCEDC and EarthScope), so
  anyone can repeat our work. See [Stations and data](../stations/index.md).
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
