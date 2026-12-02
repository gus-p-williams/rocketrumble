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
  at every station). When the landing time is unknown, the app assumes T0 + 7.5 min and the
  ticks are dashed and labeled "assumed".
- **Band.** Each record is band-passed: "Suggested" uses 1–10 Hz, except 0.5–5 Hz for
  pressure at the Cape (the sensors there are far away, and distance removes the higher
  notes). 0.05–1 Hz shows slower waves; on a seismometer it mostly shows the ocean's
  constant background shaking (microseisms).
- **Scale.** Each trace is stretched to fill its row, so a far, quiet station looks as big
  as a near, loud one. By default each trace is scaled to its largest swing in its *launch*
  window, and louder parts (usually the boom) are clipped, so the launch stays visible
  beside the boom. Choose "own largest peak" to see the whole trace unclipped. The numbers
  at the right of each trace give the real sizes ("approx." for live data: see Units under
  [Things to know](#things-to-know)).

Point at a trace to read the time and the apparent speed from the pad; click it to open it
below. By keyboard, Tab to a plot: **← and →** move a cursor in time (5 s a step, a minute
with Shift; Home and End go to the ends), **↑ and ↓** move between traces, and **Enter**
opens the trace at the cursor below. The line under the plots gives the time and the trace,
as it does for the mouse.

## Reading the record section { #reading-the-record-section }

Above the plots, a box called **What you're seeing** picks the points below that fit the
launch shown; collapse it once you know them. The numbers come from the nine launches
checked in Stage 0 (four at Vandenberg, five at the Cape), not from every launch: a given
launch can differ, and finding out how much is part of the work.

### Vandenberg: stations 13 to 60 km from the pad

- **The launch rumble** starts on the gray sound lines from the pad: about 40 s after
  liftoff at 13 km. It is sound in the air shaking the ground near each station, not a wave
  through the ground.
- It is **loudest about 1.5 to 2 min after liftoff** at the nearest stations, whatever their
  distance. So the loudest sound comes from the rocket a few kilometers up, not from the
  pad.
- It then **fades steadily**, about 3.5 to 7 dB per minute (a straight line on a log scale).
  The flat-looking top of each trace is the plot's scaling: each trace is scaled to its
  launch peak.
- It **ends fairly abruptly about 6 to 7 min after liftoff** at every station: probably the
  last engine sound from far up and downrange, sent at main-engine cutoff
  ([The shape of the rumble](../science/rocket-source.md#the-shape-of-the-rumble-at-vandenberg)).
  Confirming it launch by launch needs each launch's trajectory.
- **With a land landing at LZ-4:** the sharp spike 7 to 11 min after liftoff is the
  returning booster's **sonic boom**. It reaches the stations in order of distance from the
  landing zone, it is the strongest signal of all, and the ground rings for 30 to 60 s
  after it. Launches whose booster lands on a droneship far out at sea (Starlink 17-45)
  have the rumble but no boom near the pad.
- **SB.CPSLO** (75 km) has a pressure sensor and a seismometer together. Its pressure trace
  shows the boom clearly. Its seismometer shows the boom only at some launches and in some
  bands; the coupling panel says when.

### The Cape: stations about 100 to 210 km away

- **When a launch is seen, pressure sensors show it best.** The arrivals come late, at apparent speeds of 0.16 to
  0.29 km/s from the pad, probably because the sound comes from high up and downrange and
  bends through the atmosphere
  ([Why far Cape stations hear launches late](../science/atmosphere.md#why-far-cape-stations-hear-launches-late)).
- **Not every launch is seen:** wind, season and the path of the sound matter. Artemis II,
  the biggest rocket in the samples, is the example: the far stations did not hear it.
- **Booster booms** from LZ-40, LZ-1 and LZ-2 arrive as sharp spikes on the pressure
  sensors.
- **The far seismometers** show only the loudest arrivals. IU.DWPF's sits in a borehole
  162 m deep and barely moves.

### Falcon Heavy STP-2 (2019): seismometers at the pads

- The network 1R seismometers 5 to 11 km from the pads show a **clean liftoff**, then **both
  side boosters' booms** about 9 min after liftoff. The landing time is not known, so the
  red ticks use an assumed one (T0 + 7.5 min) and come about a minute early.

## One sensor: spectrogram and sound

The chosen sensor's record (band-passed) above its **spectrogram**: time across, frequency
up (on a log scale), and brightness for how loud each frequency is. A launch is a long,
broad smear of low frequencies; a boom is a short, bright, vertical stripe.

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

## Air and ground at one site

Where a pressure sensor and a seismometer sit together (SB.CPSLO at Vandenberg; IU.DWPF,
N4.060A and N4.656A at the Cape), the panel draws both records on one time axis, in one
band, with the launch and boom windows shaded. For each window the table gives:

- the **pressure peak** and when it came (a blue line on the plot);
- the **ground peak** within 5 s of it, so it belongs to the same arrival, and how many times
  bigger it is than the **ground noise** in the minute before;
- the **coupling**, ground peak ÷ pressure peak in µm/s per Pa, but only when the ground peak
  is at least 3 times the noise. Otherwise the seismometer did not clearly feel the air wave:
  the table says "below the seismic noise" and gives the ratio only as an upper bound;
- the **correlation**: how alike the two records look in those 10 s, from 0 (not at all) to
  1 (the same shape).

With live data the peaks and the coupling are marked "approx." (see Units below).

At SB.CPSLO, where the seismometer clearly feels the boom (NROL-179, and CSG-3 at 1–10 and
2–8 Hz), Stage 0 found about 0.4 to 1.6 µm/s per Pa, depending on the launch and the band;
for SDA T1TL-A the boom is below the seismic noise. IU.DWPF's seismometer, in a borehole 162 m deep, barely moves. Compare launches and
sites: is the coupling the same each time?

This is the group's research question on **air-to-ground coupling**: how much does a push
of air shake the ground, and how does that change from site to site and with the state of
the ground (recent rain, for example)?

## Things to know

- **At the Cape, not every launch is seen.** There is no open seismometer near the pads
  today, so the Cape is mostly pressure sensors 98 to 211 km away. Whether a launch's sound
  reaches them depends on the wind and temperature high in the atmosphere, which change
  with the season, and on the path the sound takes. In Stage 0 they heard three of five
  launches. Artemis II, a very big rocket, is the sample of a launch they missed.
- **Late, slow arrivals at far stations.** The biggest arrivals at far stations often come
  late, at apparent speeds of 0.16 to 0.29 km/s from the pad. That sound was probably made
  high up and downrange by the climbing rocket; the atmosphere's winds and temperatures
  bend sound on its way ([Sound in the atmosphere](../science/atmosphere.md#shadow-zones-and-celerity)
  and [Why far Cape stations hear launches late](../science/atmosphere.md#why-far-cape-stations-hear-launches-late)).
  Testing it launch by launch needs the trajectory and the day's atmosphere; the app shows
  these arrivals as they are.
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
