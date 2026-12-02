# 1. Your first launch

*Days 1–2 · 30–60 minutes · a browser*

You will look at one launch on eight sensors, answer three questions and record two picks.
Have [How the group works](how-we-work.md) open beside this page.

The launch is **SDA T1TL-A**: a Falcon 9 that lifted off from Vandenberg's pad SLC-4E on
2026-10-10 at 07:39:44 UTC (12:39 AM local time). Its booster flew back and landed at LZ-4,
0.4 km from the pad, 7 min 19 s later. It has the clearest booster boom of all the samples.

## Open the launch (5 min)

[Open SDA T1TL-A in the Launch Explorer](../app/launch-explorer/index.html?sample=sda-t1tl-a){ .md-button .md-button--primary target="_blank" }

The button opens a new tab, so this page stays where it is. The app loads the **offline
sample** stored with the site (the top bar says "Offline sample"); don't press "Try live
data" for this step. In your notes, write the date and "SDA T1TL-A, offline sample, Launch
Explorer".

At the top, the summary gives **Liftoff (T0)**: 2026-10-10 07:39:44 UTC. Every time in the
app is counted from that moment. Scroll down past the map and the station table to the
**record section**. It should look like this (click to enlarge):

<figure markdown="span">
  [![The Launch Explorer's record section for SDA T1TL-A. Left, a panel titled Pressure (air) with one blue trace, SB.CPSLO HDF at 75 km. Right, a panel titled Seismic (ground, vertical velocity) with seven black traces from CI.GATR at 13 km at the top to SB.CPSLO HHZ at 75 km at the bottom. Time runs across from minus 5 to 20 minutes since liftoff. Gray slanted lines run from liftoff down to the right; short red ticks sit on each trace between 7.3 and 10.3 minutes; a red dotted vertical line marks the landing at 7.3 minutes. On the near seismic traces a long burst starts at the gray line and a sharp spike follows just after each red tick.](img/sda-t1tl-a-record-section.png)](img/sda-t1tl-a-record-section.png)
  <figcaption markdown="span">The record section for SDA T1TL-A, offline sample, in the suggested band (1–10 Hz). Your screen may differ in details as the apps change.</figcaption>
</figure>
<!-- Screenshot made by tools/start/screenshots.mjs; re-run it after app interface changes. -->

How to read it:

- **Each row is one sensor**, placed at its distance from the pad (km, down the page). Time
  runs across, in minutes since liftoff.
- The **left panel is pressure** in the air; the **right panel is seismic**: how fast the
  ground moves up and down.
- The **gray slanted lines** show when sound leaving the pad at liftoff would arrive, at
  0.34 km/s (solid), 0.31 km/s (dashed) and 0.28 km/s (dotted).
- The **red ticks** are the predicted booster boom at each sensor: the landing time
  − 40 s + the distance from the landing zone ÷ 0.34 km/s. A tick is a prediction: the
  boom usually comes within about 30 s of it, before or after. The **red dotted line** is
  the landing.
- Each trace is stretched to fill its row, so a far, quiet sensor looks as big as a near one.
  The numbers at the right give the real sizes: "launch 64 µm/s · max 380 µm/s" is the
  largest swing in the trace's **launch window** (the time when sound from the launch can
  arrive there: [Launch and boom windows](../apps/launch-explorer.md#launch-and-boom-windows))
  and in the whole record.
- **Point at a trace** (or at its label) and the readout under the plot gives the time
  after liftoff and in UTC, the sensor and its distance, for example "+1.31 min (+79 s)
  after liftoff, 07:41:03 UTC · CI.LOC HHZ, 16.4 km". Inside the trace's launch window it
  also gives the apparent speed from the pad. Check that the readout names the trace you
  meant: CI.GATR and CI.LOC sit close together.
- **Click a trace** to open it in the sensor panel further down: the page scrolls there,
  and the trace open in the panel is drawn **orange** in the record section.

The [Launch Explorer guide](../apps/launch-explorer.md#the-record-section) has the rest.

## Three questions (10–15 min)

Answer each in your notes before you open the answer.

**1. Which trace is pressure, and which seismometer sits beside it?** Look at the panel
headings and the channel codes (the three letters after the station).

??? success "Answer"
    **SB.CPSLO HDF**, at Cal Poly San Luis Obispo, 75 km away: the only trace in the left
    panel, "Pressure (air)", drawn in blue (orange while it is open in the sensor panel),
    with sizes in mPa (millipascals). In the channel code the middle
    letter **D** means a pressure sensor (HDF: H for 100 samples per second, D for pressure,
    F for infrasound). The seismometer beside it is **SB.CPSLO HHZ**, at the bottom of the
    right panel: the middle H means a seismometer, Z the vertical direction. Every other
    trace is a seismometer. [Channel codes](../science/sensors.md#channel-codes).

**2. When does the launch sound reach CI.LOC (16 km), and when is it loudest?** Point at
the CI.LOC trace where it first rises out of the flat line before liftoff, then at its
largest swing.

??? success "Answer"
    It rises out of the noise about **48 s after liftoff**, right on the solid gray line:
    16.4 km ÷ 0.34 km/s = 48 s. That is sound that left the pad at liftoff and came through
    the air. It is **loudest about 96 s after liftoff** (1.6 min), when the rocket was
    several kilometers up and near the speed of sound
    ([The shape of the rumble](../science/rocket-source.md#the-shape-of-the-rumble-at-vandenberg)).
    The **onset and the peak are about 48 s apart**: they are different picks. Arriving at
    the speed of sound in air, this is the air wave shaking the ground under the station,
    not a wave through the rock, which would be several times faster
    ([Air waves that shake the ground](../science/air-to-ground.md)).

**3. Where is the booster's flyback boom?** Find it on CI.LOC, on BK.PABC (59 km) and on
the pressure trace.

??? success "Answer"
    It is the **sharp spike just after each red tick** (at this launch 9 to 33 s after it; at
    others it comes before the tick): on CI.GATR about 7.6 min after
    liftoff, on CI.LOC 7.9 min, on BK.PABC 10.0 min and on SB.CPSLO's pressure sensor
    10.85 min. It arrives later at sensors farther from the landing zone, at about the speed
    of sound in air. On the near seismometers it is the largest swing of the whole record
    (the "max" is several times the "launch" number, and the plot clips it).

    Two traps. On the **pressure trace**, the long burst around 7 to 8 min is still the
    *launch*: at 75 km its loudest sound arrives that late (T0 + 491 s), which is not yet
    explained. That is just after this trace's launch window ends (T0 + 475 s), so the
    "launch" number at the right misses it. The boom is the single sharp spike after the red
    tick. On **SB.CPSLO HHZ**, the seismometer
    beside it, nothing stands out at the moment of the pressure spike: it did not clearly
    feel this boom. Its bigger spikes, before and after, are probably local shaking near the
    sensor: they come at no predicted time, and the pressure sensor beside it shows nothing
    then. The red tick is drawn either way.

## Record two picks (15–20 min)

A pick is a time you read off a record, written in the group's format
([How the group works](how-we-work.md#every-pick-names-its-station-channel-unit-and-band)).
The readout gives the **UTC** time to the second: write that down, and check it against
T0 and the time after liftoff (+79 s is 07:39:44 + 79 s = 07:41:03 UTC). One pixel of the
plot spans 2.5 to 3.3 s, depending on your window's width, so no pick from this plot is
better than about ± 3 s; widen that if you are unsure where an arrival starts.

1. **The launch onset at CI.LOC HHZ.** Point where the trace first rises above the flat
   line before liftoff. The first rise is small at this scale, and the gray lines are drawn
   over it: look right after the solid gray line for where the trace starts to thicken, not
   where the rumble becomes obvious.
2. **The boom's peak on SB.CPSLO HDF.** Point at the largest swing after its red tick.

Write each on one line. The band is the suggested one, 1–10 Hz (the note above the plot
says so); the unit is the one at the right of the trace, written in base units (m/s, Pa):

```text
2026-10-10T07:__:__Z ± _ s, CI.LOC, HHZ, m/s, 1–10 Hz, launch onset
2026-10-10T07:__:__Z ± _ s, SB.CPSLO, 00.HDF, Pa, 1–10 Hz, boom peak
```

## Check your picks (5 min)

??? success "Expected times"
    | Pick | Expected | Why |
    | --- | --- | --- |
    | Launch onset, CI.LOC HHZ | 07:40:28 to 07:40:40 UTC (T0 + 44 to 56 s) | The record jumps from about 5 to 22 times its noise RMS between T0 + 47 and 48 s, right on the gray line. The range allows a few seconds for reading the plot by eye. |
    | Boom peak, SB.CPSLO 00.HDF | 07:50:30 to 07:50:40 UTC (T0 + 646 to 656 s) | The largest swing is at T0 + 651 s (10.85 min); the record section gives its size as "max 840 mPa". The panel **Air and ground at the same site**, further down, says "900 mPa at 10.85 min": the same peak, a little larger because the panel filters forward and then backward (zero phase, so nothing shifts in time), while the record section filters forward only. |

    Onset a few seconds late (T0 + 56 to 62 s)? You picked where the rumble became obvious
    rather than where it started. Eye picks of an arrival that grows out of the noise tend
    to be late; that is why a pick carries an uncertainty and a note of how it was made. In
    step 2 you will see this onset more clearly in the Station Day Viewer, zoomed to two
    minutes around it: it starts at 07:40:31.

    Other usual slips: picking the peak instead of the onset; reading the row above or
    below; picking the red tick instead of the record.

<!-- Numbers from tools/start/reference_picks.py (the sample processed as the app does). -->

## What to take away

- **A tick predicts a window; it is not a detection.** At CI.LOC the boom's sharp peak
  came 25 s after its tick; at SB.CPSLO, 75 km away, 33 s after it. At other launches it
  comes before the tick. And the seismometer at SB.CPSLO recorded nothing above its noise,
  although its tick is drawn.
- **Onset and peak differ**, here by about 48 s for the launch at CI.LOC. Always say which
  one you picked.
- **A pick is only as good as its uncertainty**, and the screen limits it: a few seconds
  here. [Week 2](week-2.md) does better from the numbers themselves.

## If you have 10 more minutes

- **Listen.** Click the CI.LOC trace (the page scrolls to the sensor panel), turn your
  speakers down and press **▶ Listen**: 25 minutes play in 7.5 s, 200 times faster, so the
  1–10 Hz rumble becomes audible.
- **Air and ground.** Further down, the panel **Air and ground at the same site** compares
  SB.CPSLO's pressure and ground motion. For this launch it says the ground motion is
  "below the seismic noise" (its noise is about the largest swing in the minute before the
  pressure peak: [How the group works](how-we-work.md#a-marker-is-a-prediction-not-a-detection)):
  the measurement gives only an upper bound.

## Read (about 1 hour)

- [The Science](../science/index.md): the overview and the numbers to remember (10 min).
- [Sonic booms](../science/sonic-booms.md#the-boosters-flyback-boom): the booster's flyback
  boom and how the apps predict when it arrives (15 min).
- [The rocket as a sound source](../science/rocket-source.md#the-shape-of-the-rumble-at-vandenberg):
  the shape of the rumble (15 min).
- [Sensors and signals](../science/sensors.md): channel codes, counts and units (20 min).

## Hand in

Your two picks, each with one sentence on how you judged its uncertainty, and whether it
fell in the expected range. Then go on to [2. Compare launches](compare.md).
