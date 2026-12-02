# Launch Explorer

[Open the Launch Explorer](../app/launch-explorer/index.html){ .md-button .md-button--primary }

The Launch Explorer shows one rocket launch on the sensors around its pad. Two kinds of
sensor record it:

- **Pressure sensors** (infrasound microphones and microbarometers) measure the air's
  pressure, in pascals (Pa). A launch is a very loud, very low sound: most of its energy is
  below 20 Hz, too low to hear.
- **Seismometers** measure how fast the ground moves, in meters per second (m/s; the numbers
  are tiny, so the app writes µm/s or nm/s). Here they show the vertical motion. Near a
  launch, most of what they record is the air wave pushing on the ground.

## Choosing a launch

- From the [Launch List](launch-list.md): click a launch. Recent launches load **live data**
  from the data centers, which takes up to a minute.
- An **offline sample** (the page lists them when it opens without a launch, and
  [All apps](index.md#offline-samples) has the list): stored with the site, so it always
  works. A sample's top bar has "Try live data"; a live launch that is also a sample has
  "Use the offline sample".

The summary at the top gives the liftoff time (T0) in UTC and at the site, the pad, the
rocket and where the booster landed. A booster that comes back **to land** (RTLS, at a
landing zone such as LZ-4) makes a sonic boom near the pad; one that lands on a droneship
far out at sea does not.

## The map

The pad (star), the landing zones and the stations: circles are pressure sensors,
triangles seismometers, both together where a station has both. Filled stations are on the
plots, hollow ones are hidden, and gray ones had no data for this launch. **Click a
station** (or Tab to it and press Enter) to see its spectrogram below. A hidden station is
shown first, its records loaded if needed; a gray one says why it has no data.

The map tiles come from OpenStreetMap (tile.openstreetmap.org), outside this site; the line
under the map says so. When they cannot load, the map is blank, and the line says that
too, but the stations on it still work.

Beside the map, the station table lists every sensor with its distance from the pad and
its status. **Tick a station to show it.** Stations without data are named, with the
reason, never dropped silently. A few have notes, for example "gaps: 12% missing", "very
quiet before liftoff: the sensor may not be working" when a pressure sensor is far quieter
than it should be, or "units approx." (see Units under [Things to know](#things-to-know)).

With live data, a data center can fail in two ways, and the page says which. "SCEDC
answered with an error (HTTP 500)": the center was reached but could not serve the request
(the app has already tried once more); try again later. "… could not be reached (network
blocked or offline?)": the request never got an answer, so check your connection, or open
an offline sample.

Each station has a link to **its whole UTC day** in the
[Station Day Viewer](station-day-viewer.md), opening at liftoff with the launch marked. Two
station days are stored with the site as offline samples: CI.LOC at SDA T1TL-A and IU.DWPF's
pressure sensor at Falcon Heavy Roman. Their links open the sample and say "(offline
sample)"; the others load the day live.

## The record section

Every sensor's record, side by side: pressure on the left, ground motion on the right. Each
trace is drawn at its distance from the pad (nearest at the top, farther down the page)
against minutes since liftoff (across). The two panels share the distance axis, so a
pressure sensor and a seismometer at the same site sit at the same height. The legend under
the plots shows each mark drawn for the launch.

- **Gray lines** show when sound leaving the pad at liftoff would arrive, at 0.34 km/s
  (solid: the speed of sound near the ground on a mild day), 0.31 km/s (dashed) and 0.28 km/s
  (dotted). A first arrival near the solid line is sound that came straight from the pad.
- **Red ticks** mark the predicted **booster sonic boom**: landing time − 40 s + (distance
  to the landing zone) ÷ 0.34 km/s. The 40 s is there because the booster is supersonic
  until shortly before touchdown, so the boom leaves before the landing (Stage 0 found this
  at every station). The tick is a prediction, not a limit: the boom usually comes within
  about 30 s of it, before or after. When the landing time is unknown, the app assumes
  T0 + 7.5 min and the ticks are dashed and labeled "assumed".
- **Band.** Each record is band-passed: "Suggested" uses 1–10 Hz, except 0.5–5 Hz for
  pressure at the Cape (the sensors there are far away, and distance removes the higher
  notes). 0.05–1 Hz shows slower waves; on a seismometer it mostly shows the ocean's
  constant background shaking (microseisms).
- **Scale.** Each trace is stretched to fill its row, so a far, quiet station looks as big
  as a near, loud one. By default each trace is scaled to its largest swing in its *launch
  window* ([Launch and boom windows](#launch-and-boom-windows)), and louder parts (usually
  the boom) are clipped, so the launch stays visible beside the boom. Choose "own largest
  peak" to see the whole trace unclipped. The numbers at the right of each trace give the
  real sizes ("approx." for live data: see Units under [Things to know](#things-to-know)).

**Point at a trace** to read it on the line under the plots: the time after liftoff and in
UTC, then the trace, for example "+1.31 min (+79 s) after liftoff, 07:41:03 UTC · CI.LOC
HHZ, 16.4 km. Click for its spectrogram." Pointing at a row's label (the station name at
the left) reads that row. Rows lie close together near the top, so check that the line
names the station you mean.

Inside a trace's launch window the line also gives the **apparent speed from the pad**
("; apparent speed from the pad 0.21 km/s"): the station's distance from the pad ÷ the
time since liftoff. It is not the speed at which the sound traveled: sound made by the
climbing rocket, high up and downrange, leaves later, so it arrives late and gives a low
apparent speed. The line gives none on the boom, which starts near the landing zone
minutes after liftoff.

**Click a trace** to open it in the sensor panel below
([One sensor](#one-sensor-spectrogram-and-sound)); the page scrolls the panel into view,
and the trace open there is drawn orange in the record section. By keyboard, Tab to a plot:
**← and →** move a cursor in time (5 s a step, a minute with Shift; Home and End go to the
ends), **↑ and ↓** move between traces, and **Enter** opens the trace at the cursor below.
The line under the plots reads the cursor, as it does for the mouse.

## Reading the record section { #reading-the-record-section }

Above the plots, a box called **What you're seeing** picks the points below that fit the
launch shown; collapse it once you know them. The numbers come from the nine launches
checked in Stage 0 (four at Vandenberg, five at the Cape), not from every launch: a given
launch can differ, and finding out how much is part of the work.

### Vandenberg: stations 13 to 60 km from the pad

- **The launch rumble** starts on the gray sound lines from the pad: about 40 s after
  liftoff at 13 km. It is sound in the air shaking the ground near each station, not a wave
  through the ground.
- It is **loudest about 1.5 to 2 min after liftoff** at the nearest stations, CI.GATR and
  CI.LOC (13 and 16 km): in the samples their largest swing comes 96 to 115 s after
  liftoff, and Stage 0's smoothed level (RMS over 5 s) peaks at 95 to 110 s. So the loudest sound comes
  from the rocket a few kilometers up, not from the pad. Farther out the peak comes later
  or spreads over a few minutes.
- It then **fades steadily**, about 3.5 to 7 dB per minute (a straight line on a log scale).
  The flat-looking top of each trace is the plot's scaling: each trace is scaled to its
  launch peak.
- It **ends fairly abruptly about 6 to 7 min after liftoff** at every station: probably the
  last engine sound from far up and downrange, sent at main-engine cutoff
  ([The shape of the rumble](../science/rocket-source.md#the-shape-of-the-rumble-at-vandenberg)).
  Confirming it launch by launch needs each launch's trajectory.
- **With a land landing at LZ-4:** the sharp spike near the red ticks is the returning
  booster's **sonic boom**, 7.4 to 10.9 min after liftoff in the samples. It reaches the
  stations in order of distance from the landing zone, it is the strongest signal of all,
  and the ground rings for 30 to 60 s after it. Its largest swing came 9 to 33 s after the
  ticks at SDA T1TL-A and 2 to 22 s before them at NROL-179, so look on both sides of a
  tick. Launches whose booster lands on a droneship far out at sea (Starlink 17-45) have
  the rumble but no boom near the pad.
- **SB.CPSLO** (75 km) has a pressure sensor and a seismometer together. Its pressure trace
  shows the boom clearly, and before it, near 8 min, the launch's own loudest sound: don't
  take that for the boom ([Launch and boom windows](#launch-and-boom-windows)). Its
  seismometer shows the boom only at some launches and in some bands; the
  [air-and-ground panel](#air-and-ground-at-the-same-site) says when.

### The Cape: stations about 100 to 210 km away

- **When a launch is seen, pressure sensors show it best.** The largest arrivals come
  late: apparent speeds from the pad (distance ÷ time since liftoff) of 0.16 to 0.29 km/s,
  slower than sound. That sound was probably made high up and downrange by the climbing
  rocket. It may have come straight down from there, or gone up and been turned back by the
  stratosphere; the arrival times alone cannot tell which
  ([Why far Cape stations hear launches late](../science/atmosphere.md#why-far-cape-stations-hear-launches-late)).
- **Not every launch is seen.** Artemis II, the biggest rocket in the samples, is the
  example: no far station clearly recorded it. Wind noise at the sensors and the spring
  winds high up, which can steer sound away, are likely reasons, not yet tested.
- **Booster booms** from LZ-40, LZ-1 and LZ-2 arrive as sharp spikes on the pressure
  sensors.
- **The far seismometers** show only the loudest arrivals. IU.DWPF's sits in a borehole
  162 m deep and barely moves.

### Falcon Heavy STP-2 (2019): seismometers at the pads

- The network 1R seismometers 5 to 11 km from the pads show a **clean liftoff**, then **both
  side boosters' booms** about 9 min after liftoff. The landing time is not known, so the
  red ticks use an assumed one (T0 + 7.5 min) and come about a minute early.

## Launch and boom windows { #launch-and-boom-windows }

At each station the app looks for the launch, and for each boom, in a window of time worked
out from the station's distance. The launch window sets the record section's default scale,
the "launch" size beside each trace and the `launch_window_peak` column of the downloaded
table; the [air-and-ground panel](#air-and-ground-at-the-same-site) shades both windows and
measures in each. Times are seconds after liftoff.

- **Launch window:** from (distance from the pad) ÷ 0.35 km/s − 10 s to (distance from the
  pad) ÷ 0.18 km/s + 60 s. It opens just before sound from the pad can arrive and stays
  open long after, because sound made by the climbing rocket, high up and downrange,
  arrives late: apparent speeds from the pad down to about 0.18 km/s. If a boom window
  opens before it would close, it ends there.
- **Boom window**, one for each booster that lands on land: from landing + (distance from
  the landing zone) ÷ 0.35 km/s − 45 s to landing + (distance from the landing zone) ÷
  0.28 km/s + 30 s, where "landing" is the touchdown time after liftoff. It brackets the
  red tick. When the landing time is assumed, it runs 120 s longer.

Anything between or after the windows belongs to neither; the "max" size beside each trace
still counts it.

**A trap at SB.CPSLO** (75 km). Its launch window ends at T0 + 475 s, and its boom window
opens more than two minutes later (T0 + 631 s at NROL-179). In between, near 8 min, comes
the launch's own loudest sound on the pressure sensor: 0.93 Pa at T0 + 479 s at NROL-179,
and at T0 + 491 s at SDA T1TL-A. It is just outside the launch window and well before the
boom window, so it is easy to mistake for the boom. The boom comes near the red tick,
about 160 s later (T0 + 641 s at NROL-179, T0 + 651 s at SDA T1TL-A).

## One sensor: spectrogram and sound

The chosen sensor's record (band-passed) above its **spectrogram**: time across, frequency
up (on a log scale), and brightness for how loud each frequency is. A launch is a long,
broad smear of low frequencies; a boom is a short, bright, vertical stripe. Choose the
sensor by clicking its trace in the record section or its station on the map; the page
scrolls here, and the record section draws that trace in orange.

The **color bar** at the right gives the colors in decibels of power per hertz: dB re
1 Pa²/Hz for pressure, dB re 1 (m/s)²/Hz for ground motion. Each view sets its own colors:
the top of the bar is the loudest point in it, the bottom the 20th percentile of its points
(at most 60 dB below the top), and the caption under the plot gives both numbers. So the
same color can stand for a different level on another sensor: compare the numbers on the
bar, or the record above, not the colors.

**Listen** plays the record 50 to 1600 times faster, so every frequency rises by the same
factor: at 200×, a 1–10 Hz rumble becomes a 200–2000 Hz sound, and 25 minutes take 7.5 s.
A cursor follows the sound across the plots. Turn your speakers down first: the loudest
moment is set to full volume.

## Air and ground at the same site { #air-and-ground-at-the-same-site }

Where a pressure sensor and a seismometer sit together (SB.CPSLO at Vandenberg; IU.DWPF,
N4.060A and N4.656A at the Cape), the panel draws both records on one time axis, in one
band, with the [launch and boom windows](#launch-and-boom-windows) shaded. For each window
the table gives:

- the **pressure peak** and when it came (a blue line on the plot);
- the **ground peak** within 5 s of it, so it belongs to the same arrival, and how many times
  bigger it is than the **ground noise before**: the 99.5th percentile of the ground's
  speed, |v|, from 65 to 15 s before the pressure peak, about the largest swing in that
  minute;
- the **coupling**, ground peak ÷ pressure peak in µm/s per Pa, but only when the ground peak
  is at least 3 times that noise. Otherwise the seismometer did not clearly feel the air
  wave: the table says "below the seismic noise" and gives the ratio only as an upper bound;
- the **correlation**: how alike the two records look in those 10 s, from 0 (not at all) to
  1 (the same shape).

The noise is a large swing, not the RMS, on purpose: in the samples, noise alone reaches 3
to 12 times its own RMS, so "3 times the RMS" would pass bursts of noise as signals.

With live data the peaks and the coupling are marked "approx." (see Units below).

At SB.CPSLO, where the seismometer clearly feels the boom (NROL-179, and CSG-3 at 1–10 and
2–8 Hz), Stage 0 found about 0.4 to 1.6 µm/s per Pa, depending on the launch and the band.
A preliminary benchmark of 22 selected booms at SB.CPSLO (2022–2026) gives medians of about
0.4, 0.9 and 2.3 µm/s per Pa at 0.5–5, 1–10 and 2–20 Hz
([Air waves that shake the ground](../science/air-to-ground.md#what-we-and-others-measure)).
At NROL-179 the panel passes the boom (7.3 times the noise) but not the launch (2.1 times);
at SDA T1TL-A the boom too stays below the seismic noise. IU.DWPF's seismometer, in a
borehole 162 m deep, barely moves. Compare launches and sites: is the coupling the same
each time?

This is the group's research question on **air-to-ground coupling**: how much does a push
of air shake the ground, and how does that change from site to site and with the state of
the ground (recent rain, for example)?

## Things to know

- **At the Cape, not every launch is seen.** There is no open seismometer near the pads
  today, so the Cape is mostly pressure sensors 98 to 211 km away. Whether a launch's sound
  reaches them depends on the wind and temperature high in the atmosphere, which change
  with the season, on the path the sound takes and on the wind at the sensor. In Stage 0
  they heard three of five launches. Artemis II, a very big rocket, is the sample of a
  launch they missed.
- **Late, slow arrivals at far stations.** The biggest arrivals at far stations often come
  late. Their apparent speed from the pad, the distance ÷ the time since liftoff, is 0.16
  to 0.29 km/s; that is not the speed the sound traveled at. The sound was probably made
  later, high up and downrange, by the climbing rocket, and then took one of two paths:
  straight down to the station, or up and back down, turned by the stratosphere. The
  arrival times alone cannot tell which
  ([Why far Cape stations hear launches late](../science/atmosphere.md#why-far-cape-stations-hear-launches-late);
  [Shadow zones and celerity](../science/atmosphere.md#shadow-zones-and-celerity)).
  Telling them apart needs the trajectory, the day's winds high up or the arrival
  direction; the app shows these arrivals as they are.
- **Local noise can look like a signal.** A car, a door or wind near a seismometer can
  make a burst at any time. Check the pressure channel and the predicted lines: a launch
  arrives at a sensible time at every station in turn.
- **Units.** The app turns the sensor's counts into Pa or m/s with one number, the
  sensor's sensitivity. The offline samples carry each sensor's full response, and the app
  checks it in the band shown: where it stays within 70–140% of the sensitivity, the
  numbers stand as they are; elsewhere the station table says how far off they are. The 2019
  pad seismometers, for example, are 2 Hz geophones, whose output falls below 2 Hz: at 1 Hz
  they give about a quarter of it. Live data come without the full response, so their
  amplitudes are marked **approx.** wherever they appear (the numbers beside the traces,
  the detail plot, the coupling panel, the station table and the downloaded table): they
  can be off by tens of percent, and by more outside the sensor's flat band. Numbers for
  research need the full response removed (ObsPy does it).

## Downloading

"Download the table (CSV)" saves one line per station: distances, the predicted arrival
times, the peaks in the current band, the status, and a calibration column that says how
far to trust the peaks ("approx." and why, or checked against the full response). Nothing
is sent anywhere.

## Sharing a view

The page address keeps the view as well as the launch: the band, the scale, the sensor
shown in detail and the stations shown (for example
`?sample=nrol-179&band=0.5-5&detail=SB.CPSLO.01.HHZ`; settings left at their default are
left out). Bookmark the address or send it, and it opens the same view. The browser's Back
and Forward buttons step through your changes without loading the records again.

## Where the data come from

Waveforms come from the FDSN data centers: SCEDC for network CI, NCEDC for BK and NC, and
EarthScope for the rest. Launch times, pads and landings come from Launch Library 2; for the
2019 Falcon Heavy, from GCAT, refined with the pad seismometers. The page's footer names
every network shown with its DOI. Details: [Stations and data](../stations/index.md).
