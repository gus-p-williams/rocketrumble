# Start here

Welcome to the group. This path takes you from your first look at a rocket launch on a
seismometer to reading, correcting and citing the same data in Python, in about two weeks of
part-time work. You need college physics, nothing more: the path links to the pages that
explain the rest.

## After two weeks you can

- open a launch in the apps and say what each trace is: the sensor, what it measures, its
  unit and its distance from the pad;
- find the launch's sound and the returning booster's sonic boom, and tell a predicted
  window from a detection;
- record a pick the way the group does: a UTC time with its uncertainty, the station, the
  channel, the unit and the band;
- recognize a data gap, a nondetection and a noisy arrival, and keep what you measured apart
  from what you think caused it;
- read the raw records in Python with ObsPy, remove the instrument response, estimate the
  noise, plot pressure and ground velocity, and cite the data.

## The steps

| Step | When | Time | What you make |
| --- | --- | --- | --- |
| [How the group works](how-we-work.md) | Day 1 | 20 min, then keep it open | nothing yet: the rules for picks, units and citations |
| [1. Your first launch](first-launch.md) | Days 1–2 | 30–60 min | two picks, checked against expected times |
| [2. Compare launches](compare.md) | Days 3–5 | 1–2 hours | one annotated plot and a short interpretation |
| [3. The data in Python](week-2.md) | Week 2 | 2–4 hours, plus about an hour to set up | a figure, a noise estimate, a pick with its uncertainty, the citations |

Each step also lists two or three pages of [The Science](../science/index.md) to read, about
an hour per step. Read them in the step where they are listed: they make more sense once you
have seen the records.

Work through the steps in order and write everything down as you go: one notes file (a text
file, a lab notebook, a document) with the date, what you looked at and what you found. Your
picks, plot and interpretation go to the group at the end of each step. The answers are on
each page, folded away: try first, then open them.

## What you need

- **Days 1–5:** a desktop or laptop computer with a recent web browser (Chrome, Edge,
  Firefox or Safari). The apps and pages are made for windows 1093 pixels wide and wider,
  such as a laptop's full screen; they have no phone layout. Nothing to install. The steps
  use the offline samples stored with the site, so they work even when the data centers are
  slow. Headphones help for the apps' **Listen** button (optional).
- **Week 2:** a computer where you can install software: a small conda environment for the
  notebook, git if you have it, and a network connection for the setup and for part B of
  the notebook. [Step 3](week-2.md) says how.

## Where things are

- [Apps](../apps/index.md): the Launch List, the Launch Explorer and the Station Day Viewer,
  each with a guide.
- [The Science](../science/index.md): from rocket to record, with the numbers to remember.
- [Stations and data](../stations/index.md): the sensors near each site, the networks and
  their DOIs, the data centers.
