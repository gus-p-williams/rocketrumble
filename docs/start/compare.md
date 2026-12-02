# 2. Compare launches

*Days 3–5 · 1–2 hours · a browser*

One launch on eight sensors is a start. Now you put it in context: the same launch in a whole
day of one station, a launch with no boom, and a very big launch that no station clearly
recorded. On the way you meet a **data gap**, a **nondetection** and a **noisy arrival**.
You end with one annotated plot and a short interpretation.

Keep your notes file open, and [How the group works](how-we-work.md) beside it.

## A. The launch in a whole day (25 min)

[Open CI.LOC on 2026-10-10 in the Station Day Viewer](../app/day-viewer/index.html?sample=sda-t1tl-a){ .md-button .md-button--primary target="_blank" }

This is the offline sample day: one seismometer, CI.LOC (16 km from the pad), for the whole
UTC day of SDA T1TL-A. The link "this station's day (offline sample)" in CI.LOC's row of
the Launch Explorer's station table opens the same day.

<figure markdown="span">
  [![The Station Day Viewer's helicorder for CI.LOC on 2026-10-10: 48 lines of half an hour each, UTC at the left from 00:00 to 23:30, Pacific time at the right. Most lines are thin and quiet; the daytime lines from about 13:30 UTC on are busier. On the 07:30 line a green flag marks liftoff, a teal triangle the sound from the pad, then a thick black burst, the launch, fades over a few minutes, and after a red diamond a short, thick spike, the booster's boom. A yellow box around those minutes marks the window shown in the zoom panel.](img/ci-loc-day.png)](img/ci-loc-day.png)
  <figcaption markdown="span">The whole day at CI.LOC, 30 minutes per line, 1–10 Hz.</figcaption>
</figure>
<!-- Screenshot made by tools/start/screenshots.mjs; re-run it after app interface changes. -->

1. **Read it like a page**: left to right, then the next line down. Each line is 30 minutes;
   UTC is at the left, local time (PDT) at the right. Find the green flag (liftoff) on the
   07:30 line.
2. The sample day opens with the launch in the **zoom panel**, below the helicorder:
   07:37:44 to 07:50:12 UTC, scaled to the boom (about ±370 µm/s). Point at its trace: the
   readout under the trace gives the **UTC time** and the ground velocity. At this scale
   the launch onset is a thin line under the dashed line for sound from the pad. To see it,
   choose **Zoom length** 2 min (above the helicorder), then click the 07:30 line about
   halfway between the liftoff flag (green) and the sound flag (teal triangle), near
   07:40:05: pointing at the helicorder gives the time there. The zoom then shows two
   minutes scaled to about ±14 µm/s, and the onset stands out. Compare it with your step 1
   pick, then press **Zoom in** under **Launches this day** to see the whole launch again.
3. **Mark the boom.** Click the boom's peak in the zoom panel: its time, to a tenth of a
   second, goes into **Your marks** further down, and the page stays where it is. In Your
   marks the channel, unit and band are filled in from the view. Type in **±** how far off
   your pick could be, in seconds (about 1 s for a sharp peak at this zoom), and a note,
   "boom peak", then press **Add the mark**. The list shows the mark as a pick in the
   group's format: `2026-10-10T07:47:__._Z ± 1 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom peak`.
   Press **Save as CSV**: the file keeps each mark in that format, and it is part of this
   step's hand-in. Don't put names in notes.
4. Look at **Hourly noise**, below the zoom panel: one bar per hour, its usual level, and a
   dot, the RMS of the whole hour.

**A1. How many times bigger than the day's usual shaking are the launch and the boom?** The
day's usual level is about 0.3 µm/s (the median one-minute RMS, 1–10 Hz).

**A2. When is this station quietest, in local time, and when is it noisiest (leaving out the
launch)?**

**A3 (if you have time). What happened at 16:22 UTC?** On the helicorder, point along the
16:00 line: the readout gives the time you point at. Click at 16:22 UTC, and the zoom panel
opens there. What is it? What would you need to say for sure?

??? success "Answers to A1–A3"
    **A1.** The launch peaks at about 64 µm/s, some 200 times the usual level; the boom at
    about 370 µm/s, about 1200 times. On the hourly noise, the 07:00 hour's **dot** (the RMS
    of the whole hour, 3.6 µm/s) jumps far above its **bar** (its usual minute, 0.17 µm/s):
    one big event lifts the dot, not the bar. Your boom mark should be near 07:47:37.0 UTC
    (T0 + 473 s).

    **A2.** Quietest from about 08:00 to 13:00 UTC, 1 to 6 AM local time, when the hourly
    bars are about half the day's usual level or less. Noisiest from the local morning on:
    from 16:00 UTC (9 AM) the bars stay at about 1.3 to 1.4 times the usual level through
    the afternoon. Only the dots for 16:00 and 17:00 UTC reach about twice it: a few loud
    minutes, like the one in A3, lift an hour's RMS. People, traffic and wind. The launch
    came at 12:39 AM local time, in a quiet hour, which helps.

    **A3.** A burst of up to about 8 µm/s over a minute or so, at 9:22 AM local time: one of
    the loudest minutes of the day outside the launch, yet 45 times smaller than the boom.
    From one station you can't tell what it is. An earthquake would reach nearby stations
    seconds apart, at the speed of waves in rock, and would be in an earthquake catalog; a
    truck or a machine near the station would show on this station alone. "Unknown, local
    or regional" is a fine answer until you have checked.

    See [Reading a day](../apps/station-day-viewer.md#reading-a-day) for what a day usually
    shows.

## B. A launch without a boom: Starlink 17-45 (20 min)

[Open Starlink 17-45 in the Launch Explorer](../app/launch-explorer/index.html?sample=starlink-17-45){ .md-button .md-button--primary target="_blank" }

The same pad, the same rocket, the same stations, three and a half months earlier. Compare it
with SDA T1TL-A (keep both tabs open).

**B1. What is missing, and why?** Look at the summary and at 7.5 to 11 minutes.

**B2. Which station has no record, and what does the app say about it?** What can you
conclude about that station and this launch?

**B3. Is the launch on SB.CPSLO's pressure sensor (75 km)?** Point at its largest swing
between 3 and 5 minutes. How sure are you, and why?

**B4. CI.LCP has a large burst 13 to 14 minutes after liftoff. Is it from the launch?**

??? success "Answers to B1–B4"
    **B1.** The **boom**. The summary gives the booster landing as "OCISLY on a droneship at
    sea", far offshore, so there are no red ticks. At 7.5 to 11 minutes nothing reaches the
    stations one after another, in order of distance, as the boom did at SDA T1TL-A (where
    its peak was 37 to 2500 times the noise of each sensor that recorded it, the noise
    measured as the RMS in the five minutes before liftoff, as in the week-2 notebook). The
    two bursts there, on SB.CPSLO HHZ at 8.4 min and CI.LCP at 10.4 min, are each on one
    station only, so they are not a boom crossing the stations (B4 asks what such bursts
    are). The launch rumble is still there on the five seismometers 13 to 59 km away.

    **B2. A data gap.** CI.NJQ is greyed out at the bottom of the station table: "not
    available: no data: SCEDC returned none for this time". You can conclude nothing about
    whether CI.NJQ felt the launch: **missing data is not a nondetection**. Write it down as
    missing, with the reason the data center gave.

    **B3. A noisy arrival, probably yes.** The pressure trace's largest swing comes about
    3.9 min after liftoff (T0 + 233 s), between the 0.34 and 0.31 km/s lines, where sound
    from the pad should arrive. It is only about twice the largest swing of the trace's
    noise in the five minutes before liftoff, so the size alone is weak evidence. What makes
    it likely is the timing: it comes on the predicted lines, after the same rumble reached
    every nearer station in order of distance. Write such a pick with a wider uncertainty
    and say why you accepted it.

    The seismometer beside it doesn't settle it. The app's panel **Air and ground at the
    same site** rates its ground motion "0.6 × noise", "below the seismic noise". But look
    at what is in the panel's noise window, 65 to 15 s before the pressure peak (T0 + 168 to
    218 s): a burst of shaking at T0 + 165 to 185 s, up to 9.5 µm/s on the record section.
    It makes the panel's noise, 4.2 µm/s, about five times the largest swing in the five
    minutes before liftoff (both with the panel's filter). Against that quieter noise the
    ground peak is 2 to 3 times it
    (2 on the record section, 3 with the panel's filter): borderline, not a clear
    detection either way. Before trusting a ratio, look at what is in its noise window.

    **B4. Probably not; call it unattributed.** It peaks at 13.9 min, at no predicted time:
    long after the launch's sound has faded, with no boom to explain it. Nothing crosses the
    stations in order of distance: CI.LOC, 16 km from CI.LCP, and SB.VAFB2 and BK.PABC
    show nothing then. SB.CPSLO's seismometer, 72 km from CI.LCP, has a smaller spike 10 s
    later (14.1 min), with nothing on the pressure sensor beside it; sound in the air needs
    3.5 min to cover 72 km, so it is not the same sound. From these plots you can't say
    what either spike is. To say more, look at other stations nearby and an earthquake
    catalog for those minutes, as in A3. The burst on SB.CPSLO HHZ at 8.4 min is not sound
    in the air either: the pressure sensor beside it shows nothing then. The largest
    signal on a trace is not always the launch.

## C. A big launch nobody heard: Artemis II (20 min)

[Open Artemis II in the Launch Explorer](../app/launch-explorer/index.html?sample=artemis-ii){ .md-button .md-button--primary target="_blank" }

Artemis II, on NASA's Space Launch System, is the most powerful rocket in the samples. It
launched from the Cape, where the nearest open sensors are 98 to 204 km away, and the
suggested band for pressure there is 0.5–5 Hz. At those distances sound from the pad needs 5
to 10 minutes at 0.34 km/s. When the far Cape stations do hear a launch, the first sound
comes at 0.31 to 0.34 km/s from the pad, but the largest arrivals come later, at **apparent
speeds** (distance from the pad ÷ time since liftoff) of 0.16 to 0.29 km/s: up to
21 minutes after liftoff at 204 km. That sound was probably made later, higher and farther
downrange by the climbing rocket, so its apparent speed is not the speed it traveled at. A
direct slant path from the high source or a return from the stratosphere could bring it
down; the arrival times alone cannot tell which
([Why far Cape stations hear launches late](../science/atmosphere.md#why-far-cape-stations-hear-launches-late)).

**C1. The sample's summary says no station clearly recorded this launch. Check that on the
pressure traces.** Point at each one's largest swing: when does it come, and could sound
from the launch have arrived by then? In those windows for sound, does anything rise above
the trace's own wiggles before liftoff?

**C2. N4.656A's seismometer has a spike about 14.4 minutes after liftoff. Is it the
launch?**

**C3. Write two sentences: one of what you measured, with numbers, and one of the proposed
cause.** The summary also suggests reasons: which of them can you check with the samples,
and how?

??? success "Answers to C1–C3"
    **C1. The claim holds: a nondetection.** IU.DWPF's pressure trace reads "launch
    230 mPa · max 660 mPa", and its max comes before liftoff; N4.656A's reads "launch
    1.1 Pa · max 1.8 Pa", and its max comes about 2 min after liftoff, more than 7 minutes
    before any sound from the pad could reach 204 km. In the windows for sound nothing rises
    above the swings before liftoff: in numbers, the largest swing there is 0.4 times
    (IU.DWPF) and 0.9 times (N4.656A) the largest in the five minutes before liftoff. Both
    were noisy: their pressure noise before liftoff was 11 and 28 times what it was at
    Crew-12 (February 2026), when IU.DWPF recorded the launch. N4.060A's pressure sensor
    doesn't count either way: the app notes it is "very quiet before liftoff: the sensor
    may not be working". Its largest spike, at 11.7 min, would fit the late arrivals
    (0.25 km/s), but its seismometer has a spike at the same instant, and with a sensor
    that may not be working you can't tell sound from ground shaking: unattributed.

    **C2. Probably not; call it unattributed.** The timing does not rule it out: 204 km in
    865 s is 0.24 km/s, inside the 0.16 to 0.29 km/s of the late arrivals. The pressure
    sensor beside it, N4.656A BDF, is the better test: sound in the air shakes the ground
    as it passes, so the pressure sensor would record the same wave at the same moment, and
    it shows nothing there that stands out from its noise. With a pressure record this
    windy that is good but not complete evidence. To say more, look at the other stations
    and an earthquake catalog for that minute.

    **C3.** For example: *Measured:* "No station 98 to 204 km away recorded an arrival in
    the windows for sound from the pad or from high in the atmosphere larger than its
    noise's largest swings before liftoff; the pressure noise at IU.DWPF and N4.656A was 11
    and 28 times that at Crew-12." *Proposed cause:* "Wind at the sensors raised the noise
    enough to hide the launch; the atmosphere that day may also have carried little of its
    sound toward these stations." Of the summary's reasons, you can check the wind noise:
    open Crew-12, a launch IU.DWPF did record, and compare its pressure trace before liftoff
    with Artemis II's on the sensor panel's scale. The winds high in the atmosphere you
    can't check here: that needs the day's winds aloft and more launches
    ([The April misses: a guess](../science/atmosphere.md#the-april-misses-a-guess)).

## D. Your plot and interpretation (30 min)

Choose **one** of the three: the CI.LOC day, Starlink 17-45 or Artemis II.

1. **The plot.** Take a screenshot of the view that shows your point best (Windows:
   Win + Shift + S; Mac: Cmd + Shift + 4) and paste it on a slide. Add three to five text
   boxes and arrows, no more: the arrivals you picked (or the window where nothing
   arrived), the sensor with its channel, unit and band, and one pick in the group's
   format. Under it, the data citation from the app's footer
   ([How the group works](how-we-work.md#cite-the-data-every-time)).
2. **The interpretation**, 5 to 8 sentences, in three labeled parts: **Measured** (times,
   sizes, how far above the noise, which stations; gaps named), **Proposed cause** (marked
   as such) and **What would test it**.

??? example "An example interpretation (Starlink 17-45)"
    **Measured.** The launch rumble reached the five seismometers 13 to 59 km away, starting
    on the line for sound from the pad (CI.LOC at T0 + 48 s); SB.CPSLO's seismometer, 75 km
    away, did not clearly record it (2 to 3 times the largest swing of its noise before
    liftoff). SB.CPSLO's pressure sensor peaked at T0 + 233 s ± 3 s, on the predicted lines
    but only about twice the largest swing of its noise before liftoff. Between 7.5 and
    11 minutes after liftoff nothing reached the stations in order of distance; the two
    bursts there (SB.CPSLO HHZ at 8.4 min, CI.LCP at 10.4 min) were each on one station
    only. CI.NJQ had no data (SCEDC returned none). **Proposed cause.** The booster landed
    on a droneship far offshore, so its boom, if any reached land, was too far away to
    record; SB.CPSLO's arrival is the launch's sound. **What would test it.** The
    droneship's position and the booster's descent path; other droneship launches with the
    same stations.

## Read (about 1 hour)

- [Sound in the atmosphere](../science/atmosphere.md): why far stations hear launches late,
  or not at all (30 min).
- [Sensors and signals](../science/sensors.md#background-noise): background noise and
  band-pass filters (15 min).
- [Reading a day](../apps/station-day-viewer.md#reading-a-day) in the Station Day Viewer
  guide (10 min).

## Hand in

Your annotated plot, your interpretation, and your marks file (CSV) from part A. Then go on
to [3. The data in Python](week-2.md).
