# Station Day Viewer

[Open the Station Day Viewer](../app/day-viewer/index.html){ .md-button .md-button--primary }

The Station Day Viewer shows **one sensor for one whole day**, with a flag for every launch of
that day. The [Launch Explorer](launch-explorer.md) shows a launch on many sensors for
half an hour. Here you see a launch the way the station saw it: as a few minutes in a day full
of traffic, wind, surf and earthquakes. How big is a launch next to the rest of the day? When
is the station quiet? Those questions come first in any measurement, and they are the ones
this app answers.

The sensor is one channel of an open seismic station: a **seismometer** (ground velocity,
m/s) or a **pressure sensor** (infrasound microphone or microbarometer, Pa). See
[Stations and data](../stations/index.md) for what they are.

## Choosing a station and a day

- **From the [Launch List](launch-list.md):** each launch has a **Station day** link. It opens
  the launch's day at one station: CI.LOC, a seismometer 16 km from Vandenberg's pad, or
  IU.DWPF's pressure sensor, 98 km from the Cape's pads. The viewer then zooms in on the launch.
- **From the [Launch Explorer](launch-explorer.md):** under each station in the station
  table, **this station's day** opens that station's day of the launch.
- **The picker** at the top of the page: a day and a station. The list has the Launch
  Explorer's stations at each site and the **corridor pilot short list**: 11 seismometers from
  the pad to Ventura County that recorded the booster's boom at nearly every fall 2026 launch,
  chosen for the group's research on air-to-ground coupling. You can also type any channel as
  `NET.STA.LOC.CHA`, for example `CI.LOC..HHZ` (network CI, station LOC, an empty location
  code, channel HHZ). Stations of network AM (Raspberry Shake) are not used.
- **The offline sample days** (below, and listed on the page): stored with the site, so they
  always open, even without a network. A sample day opens zoomed in on its launch. If the
  station and day you ask for are one of them, the page offers **the offline copy** at
  once, while it loads the live day.

**Days are UTC days**, midnight to midnight in Coordinated Universal Time, as the data are
kept. At Vandenberg that is 5 PM to 5 PM Pacific daylight time in summer (4 PM to 4 PM in
winter); at the Cape, 8 PM to 8 PM Eastern daylight time (7 PM in winter). Local times are
shown beside UTC.

**A live day takes a minute or so.** The page asks the station's data center (SCEDC, NCEDC or
EarthScope) for the day one hour at a time, four hours at once, and says how far it has got.
A day at 100 samples per second is 8.6 million numbers, about 10 to 20 MB. If an hour cannot
be loaded, the page says why and offers to try it again; the rest of the day is shown.

The page's address keeps the station, the day, the band, the minutes per line, the zoom (its
start and its exact length) and the spectrogram's settings (log axis, same color scale all
day), so you can bookmark what you see or send it to someone, and it opens the same view.
Each change you make is a step in the browser's history: **Back** undoes it.

## The day on one page: the helicorder

Old seismographs drew with a pen on paper wrapped around a turning drum: each turn was one
line, and a day became a stack of lines. The helicorder does the same. **Read it like a page:
left to right, then the next line down.** The time at the left of each line is UTC; the time
at the right is local.

- **Minutes per line** sets how much of the day each line holds (10 to 60 minutes).
- **Size − +** makes the traces bigger or smaller. At the start, the usual shaking of the day
  fills about a tenth of the space between lines, so quiet hours are thin lines and anything
  unusual stands out. Big events spill over their neighbors, as ink did on the drum.
  **Line spacing**, beside the buttons, says how big a wiggle reaches the next line.
- **Band** filters the whole day, as in the Launch Explorer: "Suggested" is 1–10 Hz
  (0.5–5 Hz for pressure at the Cape). 0.05–1 Hz shows the slow waves; "Unfiltered" shows the
  record as it is, including its slow drifts.

**The launch flags** are the page's predictions (the legend above the plot lists the ones
drawn); "marks" are only your own (see [Your marks](#your-marks)). Each one sits on the
trace of the line its time falls on, so read it with that line's time:

- the green **liftoff flag**, a small pennant pointing right, its point at the launch's
  liftoff (T0);
- the teal **sound flag**, a triangle, where sound from the pad would arrive at 0.34 km/s,
  the speed of sound near the ground (sound can come later, or not at all: wind and
  temperature bend it);
- the red **boom flag**, a diamond, for the booster's **sonic boom** when it lands back on
  land: landing time − 40 s + (distance to the landing zone) ÷ 0.34 km/s. It is a
  prediction, not a limit: the boom usually comes within about 30 s of it, before or after,
  so look on both sides. It is hollow when the landing time is not known and assumed
  (T0 + 7.5 min).

Also drawn: your own marks (a purple dot), "no data" labels where the record has
a gap of a minute or more, and the yellow **zoom box**: the minutes shown in the zoom panel.

A station more than 600 km from the pad gets only the liftoff flag: sound would take hours
to get there, if it arrived at all.

**Point at the helicorder** to read the time (UTC and local) there; **point at a flag** to
read what it predicts, with its time and distance, or at one of your marks to read it.
**Click a launch's flag** to zoom in on that launch; click anywhere else on the record to
zoom in there. A click, **Zoom in** in the launch table, or **Enter** on the helicorder by
keyboard scrolls the page to the zoom panel; after Enter the keyboard focus is on the zoom's
trace, so the arrow keys move its cursor.

## Launches this day

The table under the summary lists every launch whose flags fall in the day, from the Launch
List: Launch Library 2 for the last 12 months, the offline samples, and any list you uploaded
there (it stays in your browser tab). For each: liftoff, the distance from the pad to this
station, the predicted sound and boom times, and **Zoom in**. The launch's name opens it in
the Launch Explorer.

## The zoom panel

A few minutes up close. Above, the record in the chosen band, with the **readout** line just
under it; below, its **spectrogram**: time across, frequency up, brightness for how loud
each frequency is. The spectrogram is
never filtered: it always shows every frequency, and two **dashed lines** show the band of
the trace above, so you can see what the filter keeps and what it throws away. Switch the
frequency axis between **linear** and **log**: on log, the low frequencies, where launches
and booms live, get more room. With the 0.05–1 Hz band the spectrogram uses longer pieces
of the record (about 40 s instead of 5), so the slow waves of the ocean show; it is then less
sharp in time.

The **color bar** on the right of the spectrogram gives its colors in decibels: power per
hertz, in dB re 1 (m/s)²/Hz for a seismometer or dB re 1 Pa²/Hz for a pressure sensor. Each
step of 10 dB is ten times more power. The caption under the plot says the range and how it
was set:

- **Scaled to this view** (the usual way): the loudest point in these minutes is the brightest
  color, and the quietest fifth of them the darkest (at most 60 dB lower). Every view uses its
  whole color range, but the same color can mean different levels in different views. In a launch hour the launch takes
  the bright colors, so the background looks darker than in the hours around it.
- **Same color scale all day** (tick the box): one range, set once from the whole day, so the
  colors of a launch hour and a quiet hour can be compared. Its top is the loudest level that
  at least three pieces of the day (about 5 s each) reach, so one glitch cannot set it; a
  shorter, louder spike shows in the top color. A live day takes a second or so the first
  time.

- **◀ Earlier** and **Later ▶** move by half the window; **Zoom length** on the helicorder's
  toolbar sets its length (zooming to a launch opens it from 2 minutes before liftoff to 3
  minutes after its last flag).
- **Listen** plays the minutes shown 25 to 1600 times faster, so the low rumble becomes
  audible; a cursor follows the sound. Turn your speakers down first.
- Point at the trace to read the time and the value on the readout under it; over the
  spectrogram you also read the frequency and its level in dB. **Click** to put that time,
  to a tenth of a second, into the form under **Your marks**; the page stays where it is,
  so you can check the time and add the rest.
- **By keyboard:** Tab to the trace or the spectrogram. **←** and **→** move a cursor (with
  **Shift**, bigger steps; **Home** and **End** go to the ends); on the spectrogram **↑** and
  **↓** move a frequency cursor. The readout says the time, the value and, on the
  spectrogram, the frequency and its level; screen readers read it out. **Enter** puts the
  cursor's time into **Your marks**, as a click does; **Escape** hides the cursor.

## Hourly noise

One bar per hour: how much the ground (or the air) moved in that hour, in the band chosen.

- The **bar** is the hour's usual level: the median of its sixty one-minute RMS values (RMS,
  the root mean square, is a typical size of the wiggles). One loud minute does not move it.
- The **whisker** runs from the 10th to the 90th percentile of those minutes: how much the
  hour varied.
- The **dot** is the RMS of the whole hour, which one big event (a launch, a boom, an
  earthquake) can lift far above the bar.
- **Shaded** hours are local night (6 PM to 6 AM).

**Download the hourly noise (CSV)** saves the 24 hours with these numbers, the band, the unit,
the share of each hour that has data and a calibration note (how far to trust the amplitudes;
see [The data](#the-data)), for a spreadsheet or Python.

## Your marks

Note what you find, as a pick: what you measured and how well. A mark has

- a **time** (UTC, to a tenth of a second; a click in the zoom fills it in);
- its **uncertainty**, "±" in seconds (required: how far off could your reading be?);
- the **channel, unit and band** of the view you picked it in (filled in from the view);
- a **note** of a few words, such as "boom peak", "second boom?" or "truck on the road".

Each mark is listed as one pick line, for example
`2026-10-10T07:47:20.3Z ± 1 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom peak`, the form the group
uses for picks ([How the group works](../start/how-we-work.md#every-pick-names-its-station-channel-unit-and-band)).
Marks are kept **in this browser**, for this station (all days), and are drawn on the plots.
Save them as **CSV** or **JSON**, and load a file to bring marks back or to share them with
someone else. Nothing is sent anywhere. Don't put names or anything personal in a note.

The CSV has the columns
`time_utc,uncertainty_s,station,channel,unit,band,note,time_local,credit`; `credit` cites
the data on every row (the network, its data center and its DOI, for example "CI: Southern
California Seismic Network, via SCEDC (Caltech). doi:10.7914/SN/CI"), as a hand-in needs.
The JSON (version 2) holds the same fields but the credit. Files saved by the older version (columns
`time_utc,time_local,station,note`, JSON version 1) still load. A CSV of your own needs a
`time_utc` (or `time`) column with ISO times and a `note` column.

## Reading a day { #reading-a-day }

What a day of one station usually shows, from quietest to loudest. A given station and day
can differ: finding out is part of the work.

- **Day and night.** People, traffic and machines make the daytime louder than the night,
  mostly at 1–10 Hz. On the hourly noise the bars rise in the local morning and fall in the
  evening; weekends and holidays are quieter. Because days are UTC, local midnight falls about
  a third of the way down the helicorder in California (07:00 or 08:00 UTC) and a sixth of the
  way down at the Cape (04:00 or 05:00 UTC). On the CI.LOC sample day the ground shakes about
  3 times more by day than at night.
- **Wind.** Wind shakes pressure sensors directly and shakes the ground through trees,
  buildings and the sensor's shelter. Near the coast the afternoon sea breeze often makes the
  afternoon the noisiest time of day.
- **The ocean.** In the 0.05–1 Hz band, seismometers show a constant hum from ocean waves
  (microseisms). It rises for days when a storm is far out at sea, and it is why far, quiet
  stations are never perfectly quiet.
- **Earthquakes.** A nearby earthquake is a sharp burst that spills over the lines above and
  below; a distant one is a long train of slow waves lasting many minutes. They come at any
  hour, and a station hears several a day.
- **A launch near Vandenberg** (for example SDA T1TL-A at CI.LOC, 16 km from the pad): the
  launch rumble starts on the sound triangle, about 50 s after liftoff, and lasts a few
  minutes, louder than anything else that night. About eight minutes after liftoff the
  booster's **sonic boom** is a short, sharp spike near its red diamond (about 25 s after it
  on this day; at other launches it can come before): often the biggest thing in the whole
  day. The hourly noise's dot for that hour jumps; the bar barely moves.
- **A launch at the Cape**, seen on a pressure sensor about 100 km away: the loudest sound
  arrives late, minutes after the teal triangle. It was probably made later, high up and
  downrange, by the climbing rocket, and came either straight down or turned back by the
  stratosphere; the arrival time alone cannot tell which
  ([Why far Cape stations hear launches late](../science/atmosphere.md#why-far-cape-stations-hear-launches-late)).
  Some launches are not heard at all.

Questions to try: how many times bigger than the hour's usual noise is the boom? At which
local hour is this station quietest? Is a launch at night easier to see than one in the
afternoon? Do two stations on the pilot short list, one near the pad and one in Ventura
County, show the same boom on the same day?

## Offline sample days

| Sample day | Station | What it shows |
| --- | --- | --- |
| [SDA T1TL-A](../app/day-viewer/index.html?sample=sda-t1tl-a) (2026-10-10) | CI.LOC HHZ, seismometer, 16 km from SLC-4E | The ground shakes about 3 times more by day than at night, yet the launch rumble just after local midnight and, seven minutes later, the booster's sonic boom from LZ-4 are the four loudest minutes of the day. The boom's peak is about 1200 times the day's usual one-minute level (1–10 Hz). |
| [Falcon Heavy Nancy Grace Roman](../app/day-viewer/index.html?sample=fh-roman) (2026-08-30) | IU.DWPF BDF, pressure sensor, 98 km from LC-39A | In a quiet morning the launch and the side boosters' booms stand out. The launch's loudest sound arrives 9 to 10 minutes after liftoff, an apparent speed from the pad (distance ÷ time since liftoff) of about 0.17 km/s: too late for sound sent from the pad along the ground. It was probably made high up and downrange, and reached the station either straight down from there or turned back by the stratosphere: the arrival time alone cannot tell which. In the afternoon, wind and most likely a thunderstorm are louder still. |

To keep them small, the sample days store fewer samples per second than the stations record:
25 instead of 100 at CI.LOC and 20 instead of 40 at IU.DWPF, after a low-pass filter that
keeps every frequency up to 0.8 of the new Nyquist frequency (10 and 8 Hz), so the suggested
bands (1–10 Hz at CI.LOC, 0.5–5 Hz at IU.DWPF) are untouched. Live days are at the full
rate. Each sample's `ABOUT.txt`, linked in the page's footer when a sample day is open, says
how it was made.

## The data { #the-data }

The records come from the FDSN data centers: SCEDC for network CI, NCEDC for BK, NC, PG and CE,
EarthScope for the rest (the same as the Launch Explorer). The page converts counts to Pa or
m/s with the sensor's overall sensitivity; it says so if the metadata give none. The credits
under the page name the network, with its DOI, and the launch list.

**Amplitudes marked "approx."** One number, the sensitivity, is right only where the sensor's
response is flat. On a live day the page gets that number but not the full response, so it
cannot check the band you chose: every amplitude in Pa or m/s is marked **approx.** (in the
zoom's readout and scale, the helicorder's line spacing, the hourly noise chart and its CSV),
and a note under the day's summary says why. For a geophone (a short-period sensor such as a
1 Hz L-4C), the note also says how much too small the amplitudes are when the band reaches
below its natural frequency. The offline sample days carry each sensor's full response: in
the suggested band it is checked to be flat enough, and their amplitudes are not marked; with
**Unfiltered** they are, since the raw record holds every frequency. See
[Stations and data](../stations/index.md) and, for how the app works inside, the
[developer notes](../developers/station-day-viewer.md).
