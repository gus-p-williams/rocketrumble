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
UTC day of SDA T1TL-A. Use this button rather than "this station's day" in the Launch
Explorer, which asks the data center for the live day and takes a minute or more.

<figure markdown="span">
  [![The Station Day Viewer's helicorder for CI.LOC on 2026-10-10: 48 lines of half an hour each, UTC at the left from 00:00 to 23:30, Pacific time at the right. Most lines are thin and quiet; the daytime lines from about 13:30 UTC on are busier. On the 07:30 line a green flag marks liftoff, a teal triangle the sound from the pad, then a thick black burst, the launch, fades over a few minutes, and after a red diamond a short, thick spike, the booster's boom.](img/ci-loc-day.png)](img/ci-loc-day.png)
  <figcaption markdown="span">The whole day at CI.LOC, 30 minutes per line, 1–10 Hz.</figcaption>
</figure>
<!-- Screenshot made by tools/start/screenshots.mjs; re-run it after app interface changes. -->

1. **Read it like a page**: left to right, then the next line down. Each line is 30 minutes;
   UTC is at the left, local time (PDT) at the right. Find the green flag (liftoff) on the
   07:30 line.
2. In **Launches this day**, press **Zoom in**, then scroll down to the zoom panel, which
   shows 07:37:44 to 07:50:12 UTC. Point at its trace: the readout gives the **UTC time to
   the second** and the ground velocity, which is better for picking than the Launch
   Explorer's plot. Find the launch onset again and compare it with your step 1 pick.
3. **Mark the boom.** Click the boom's peak in the zoom panel: the time goes into **Your
   marks** (the page jumps down to it). Type a note, "boom peak", and press **Add the mark**.
   Then **Save as CSV**. Don't put names in notes.
4. Look at **Hourly noise** under the helicorder: one bar per hour, its usual level.

**A1. How many times bigger than the day's usual shaking are the launch and the boom?** The
day's usual level is about 0.3 µm/s (the median one-minute RMS, 1–10 Hz).

**A2. When is this station quietest, in local time, and when is it noisiest (leaving out the
launch)?**

**A3 (if you have time). What happened at 16:22 UTC?** On the helicorder, find the 16:00
line and go 22 minutes along it (the axis under the helicorder counts minutes along each
line); click the record there and scroll down to the zoom panel. What is it? What would you
need to say for sure?

??? success "Answers to A1–A3"
    **A1.** The launch peaks at about 64 µm/s, some 200 times the usual level; the boom at
    about 370 µm/s, about 1200 times. On the hourly noise, the 07:00 hour's **dot** (the RMS
    of the whole hour, 3.6 µm/s) jumps far above its **bar** (its usual minute, 0.17 µm/s):
    one big event lifts the dot, not the bar.

    **A2.** Quietest from about 08:00 to 13:00 UTC, 1 to 6 AM local time. Noisiest in the
    local morning, about 16:00 to 18:00 UTC (9 to 11 AM), at about twice the day's usual
    level, and busy through the afternoon: people, traffic and wind. The launch came at
    12:40 AM local time, in a quiet hour, which helps.

    **A3.** A burst of up to about 8 µm/s over a minute or so, at 9:22 AM local time: the
    loudest minute of the day after the launch, yet 45 times smaller than the boom. From one
    station you can't tell what it is. An earthquake would reach nearby stations seconds
    apart, at the speed of waves in rock, and would be in an earthquake catalog; a truck or
    a machine near the station would show on this station alone. "Unknown, local or
    regional" is a fine answer until you have checked.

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
    stations one after another, in order of distance, as the boom did at SDA T1TL-A (where it
    was 38 to 2500 times the noise RMS). The two bursts there, on SB.CPSLO HHZ at 8.4 min
    and CI.LCP at 10.4 min, are each on one station only: local (see B4). The launch rumble
    is still there on every seismometer.

    **B2. A data gap.** CI.NJQ is greyed out at the bottom of the station table: "not
    available: no data: SCEDC returned none for this time". You can conclude nothing about
    whether CI.NJQ felt the launch: **missing data is not a nondetection**. Write it down as
    missing, with the reason the data center gave.

    **B3. A noisy arrival, probably yes.** The pressure trace's largest swing comes about
    3.9 min after liftoff (T0 + 233 s), between the 0.34 and 0.31 km/s lines, where sound
    from the pad should arrive. It is only about twice the noise's own largest swings, so
    the size alone is weak evidence. What makes it likely is the timing: it comes on the
    predicted lines, after the same rumble reached every nearer station in order of
    distance. The seismometer beside it does not help here: the app's panel **Air and
    ground at the same site** rates its ground motion "below the seismic noise". Write such
    a pick with a wider uncertainty and say why you accepted it.

    **B4. No.** It arrives at no predicted time, long after the launch's sound has faded
    and with no boom to explain it, and the stations on either side show nothing then. It
    is local: something near the sensor. The bursts on SB.CPSLO HHZ (for example at
    8.4 min) are local too: the pressure sensor beside it shows nothing at those moments.
    The largest signal on a trace is not always the launch.

## C. A big launch nobody heard: Artemis II (20 min)

[Open Artemis II in the Launch Explorer](../app/launch-explorer/index.html?sample=artemis-ii){ .md-button .md-button--primary target="_blank" }

Artemis II, on NASA's Space Launch System, is the most powerful rocket in the samples. It
launched from the Cape, where the nearest open sensors are 98 to 204 km away, and the
suggested band for pressure there is 0.5–5 Hz. At those distances sound from the pad needs 5
to 10 minutes, and sound that comes down from high in the atmosphere arrives later still, at
apparent speeds of 0.16 to 0.29 km/s: up to 21 minutes after liftoff at 204 km.

**C1. Is there an arrival on any pressure sensor in those windows?** Check each pressure
trace against its own noise before liftoff.

**C2. N4.656A's seismometer has a spike about 14.4 minutes after liftoff. Is it the
launch?**

**C3. Write two sentences: one of what was measured, one of the proposed cause.**

??? success "Answers to C1–C3"
    **C1. No: a nondetection.** On IU.DWPF (98 km) and N4.656A (204 km) nothing in the
    expected windows rises above the noise's own largest swings. Both were noisy: their
    pressure noise before liftoff was 11 and 28 times what it was at Crew-12 (February
    2026), when IU.DWPF recorded the launch. N4.060A's pressure sensor doesn't count either
    way: the app notes it is "very quiet before liftoff: the sensor may not be working",
    and its largest spike (11.7 min) appears on its seismometer at the same instant, as
    strongly as a ground shake would: local, not sound from the launch.

    **C2. No.** It is on the seismometer only; an air wave would show on the pressure sensor
    beside it, N4.656A BDF, first and clearly, and that trace shows nothing then. One spike
    on one sensor is local until shown otherwise.

    **C3.** For example: *Measured:* "No station 98 to 204 km away recorded an arrival
    above its noise's largest swings in the windows for sound from the pad or from high in
    the atmosphere; the pressure noise at IU.DWPF and N4.656A was 11 and 28 times that at
    Crew-12." *Proposed cause:* "Wind at the sensors raised the noise, and in April the
    winds high in the atmosphere may not have bent the sound back down toward these
    stations." The second sentence is a guess: testing it needs the day's winds aloft and
    more launches ([The April misses: a guess](../science/atmosphere.md#the-april-misses-a-guess)).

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
    **Measured.** The launch rumble reached all six seismometers that had data, starting on
    the line for sound from the pad (CI.LOC at T0 + 48 s). SB.CPSLO's pressure sensor
    peaked at T0 + 233 s ± 3 s, on the predicted lines but only about twice its noise's
    largest swings. Between 7.5 and 11 minutes after liftoff nothing reached the stations
    in order of distance; the two bursts there (SB.CPSLO HHZ at 8.4 min, CI.LCP at
    10.4 min) were each on one station only. CI.NJQ had no data (SCEDC returned none).
    **Proposed cause.** The
    booster landed on a droneship far offshore, so its boom, if any reached land, was too
    far away to record; SB.CPSLO's arrival is the launch's sound. **What would test it.**
    The droneship's position and the booster's descent path; other droneship launches with
    the same stations.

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
