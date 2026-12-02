# 3. The data in Python

*Week 2 · 2–4 hours, plus about an hour to set up · Python and a network connection*

In the apps you read times off a screen. Now you work from the numbers: the same SDA T1TL-A
records, read and corrected in Python with [ObsPy](https://docs.obspy.org/), in one
notebook. You will make:

- a figure of air pressure and ground velocity at the launch;
- a pre-event noise estimate for each channel, and each peak's signal-to-noise ratio;
- one arrival time with its uncertainty, in the group's pick format;
- the data citations that go with them.

Part A reads the offline sample stored with the site and needs no network. Part B fetches the
same records and their full instrument response from the data centers.

## Set up (about an hour, once)

**Step 1. Install conda**, if you don't have it: [Miniforge](https://github.com/conda-forge/miniforge)
(free, recommended). On Windows, open the **Miniforge Prompt** it adds to the Start menu and
type the commands below there; on macOS or Linux, use a terminal. If you already have
Anaconda or Miniconda, use it instead: its own prompt works the same.

**Step 2. Get the repository**, which holds the notebook, the samples and the environment
file (git downloads about 50 MB, the whole history included):

```bash
git clone https://github.com/gus-p-williams/rocketrumble.git
cd rocketrumble
```

No git? On [GitHub](https://github.com/gus-p-williams/rocketrumble), use **Code ▸ Download
ZIP** (about 33 MB, 40 MB unpacked), unpack it and `cd` into the folder it makes,
`rocketrumble-main`.

**Step 3. Create the environment**, once: a 173 MB download and about 1.2 GB on disk,
including conda's package cache; 5 to 10 minutes on a fast connection (6.5 minutes on
Windows, December 2026):

```bash
conda env create -f environment-start.yml
```

It holds only what the notebook needs: ObsPy, NumPy, Matplotlib and JupyterLab, all from
conda-forge. If `rocketrumble-start` already exists, update it instead:
`conda env update -n rocketrumble-start -f environment-start.yml`. (The project's own
scripts use the larger `environment.yml`, about 2.5 GB, which runs this notebook too.)

**Step 4. Start the notebook**, from the repository's top folder:

```bash
conda activate rocketrumble-start
jupyter lab docs/start/notebooks/week-2-obspy.ipynb
```

JupyterLab opens in your browser. Run the cells in order with Shift + Enter, and read the
text between them: it explains each step.

You can also [download the notebook alone](notebooks/week-2-obspy.ipynb){ download="week-2-obspy.ipynb" }
and run it in any environment with ObsPy, Matplotlib and JupyterLab; it then downloads the
sample (1.7 MB) from this site the first time.

## Work through the notebook (2–4 hours)

| Part | Time | What you do |
| --- | --- | --- |
| Setup | 5 min | Load the libraries; find the sample. |
| A. The bundled sample | 1–2 hours | Read the raw counts; convert them to Pa and m/s with one number per channel; band-pass at 1–10 Hz as the apps do; plot pressure and velocity; measure the noise before liftoff and the peaks' signal-to-noise ratios; pick the boom's onset at CI.LOC with an uncertainty. |
| B. From the data centers | 30–60 min | Fetch the same window and its StationXML from SCEDC and EarthScope; check the counts are the same; remove the full instrument response; compare with part A. |
| Citations and hand-in | 15 min | Print the citations; write what you measured and what you think caused it. |

Your figure should look like this (part B's version, with the full response removed):

<figure markdown="span">
  [![Three stacked panels against seconds after liftoff, minus 300 to 1200. Top, SB.CPSLO.00.HDF air pressure in Pa at 75 km: noise of about 0.1 Pa, a long burst between about 300 and 520 s, and one sharp spike of about 0.8 Pa just after 640 s. Middle, SB.CPSLO.01.HHZ vertical ground velocity in micrometers per second at the same site: short bursts of 1 to 4 micrometers per second scattered through the whole record, none of them lined up with the pressure spike. Bottom, CI.LOC..HHZ at 16 km: quiet before a dashed line at about 48 s, then a burst up to about 60 micrometers per second fading over a few minutes, and a sharp spike of about 360 micrometers per second near 473 s, just after a red dotted line.](img/week-2-reference.png)](img/week-2-reference.png)
  <figcaption markdown="span">SDA T1TL-A, 1–10 Hz, full instrument response removed: SB.CPSLO's pressure sensor and the seismometer beside it, 75 km from the pad, and CI.LOC, 16 km away. Gray dashed: sound from the pad at 0.34 km/s; red dotted: the apps' booster boom marker. Made by `tools/start/check_notebook.py --save-figure`. Data: UC Santa Barbara Engineering Seismology Network (SB, [doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)) via EarthScope; Southern California Seismic Network (CI, [doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)) via SCEDC. Launch and landing times: Launch Library 2 (The Space Devs).</figcaption>
</figure>

## Check your results

Do the notebook first, then compare.

??? success "What you should get"
    - **Noise** before liftoff (RMS, 1–10 Hz, T0 − 5 min to T0): CI.LOC 0.15 µm/s,
      SB.CPSLO HHZ 0.11 µm/s, SB.CPSLO HDF 0.023 Pa. The largest swing in that quiet window
      is several times the RMS (10.7 times at SB.CPSLO HHZ).
    - **Signal-to-noise** (the largest |x| in the notebook's launch or boom window ÷ the
      noise RMS above), launch and boom: CI.LOC 429 and 2536; SB.CPSLO HDF 8.4 and 37
      (36.6 in the table). Over the channels that recorded the boom, its SNR runs from 37
      (this pressure sensor) to 2536 (CI.LOC). The pressure sensor's launch "peak" is no
      bigger than its noise's own largest swing, because the notebook's launch window ends
      at T0 + 6.5 min and at 75 km the launch's loudest sound comes later, near 8 min (step
      1, question 3).
      A fixed window is a choice: check it against the record.
    - **SB.CPSLO HHZ:** its largest value in the boom window comes about 20 s *before* the
      boom on the pressure sensor beside it, so it is local shaking. Within ± 2 s of the
      pressure peak the ground reaches only 4.2 times its noise RMS, less than the noise's
      own largest swing: an upper bound of about 0.55 µm/s per Pa, not a measurement. The
      Launch Explorer's air-and-ground panel says "0.4 × noise" and at most 0.47 µm/s per Pa
      for the same boom: it takes the noise as the largest swings in the minute before (not
      the RMS), looks within ± 5 s and filters zero-phase. Different definitions, the same
      conclusion. Always say how you measured.
    - **Your pick:** `2026-10-10T07:47:08.8Z ± 3.4 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom onset`.
      The threshold you choose moves the onset by up to 7 s (k = 3, 5 and 10 give T0 +
      440.8, 444.8 and 447.5 s); the filter, causal or zero-phase, by only about 0.1 s. The
      boom's peak comes 28 s after this onset, at T0 + 473.2 s: a weak lead-in, which the
      notebook's zoomed plot shows, then the sharp boom. An eye pick on the full figure
      lands on the sharp boom instead; that is the onset-versus-peak question again.
    - **Part B:** the fetched counts are the same as the sample's. Full response ÷ one
      number, for the peaks: 0.96 to 1.01. In 1–10 Hz these sensors are flat, so the apps'
      one-number units are good to a few percent here; outside a sensor's flat band they are
      not ([What "approximate units" means](how-we-work.md#what-approximate-units-means)).

## If something goes wrong

- **"Part B skipped"**: a data center did not answer, or answered "no data" or "Internal
  server error" five times in a row. Your network is usually fine: the data centers are
  sometimes busy for a minute. Part A's results stand; run part B's cells again in a few
  minutes.
- **The kernel dies without a message (Windows)**: start JupyterLab from the prompt after
  `conda activate rocketrumble-start`, not from a shortcut.
- **"Sample not found" and no network**: copy the folder `docs/app/data/samples/sda-t1tl-a/`
  from the repository next to the notebook.
- **Where are my files?** In `week-2-output/` next to the notebook (git ignores it). The
  notebook prints the folder at the start.
- **Stuck for more than 30 minutes?** Ask ([Where to ask](how-we-work.md#where-to-ask)).

## Read (about 1 hour)

- [Sensors and signals](../science/sensors.md): counts and units, sampling, band-pass
  filters and spectrograms (30 min).
- [Air waves that shake the ground](../science/air-to-ground.md): the group's research
  question; your upper bound at SB.CPSLO is part of it (30 min).
- Optional: the [ObsPy tutorial](https://docs.obspy.org/tutorial/).

## Hand in

The figure, the noise table (the notebook saves it as CSV), your pick with its uncertainty
and the peak time, the citations, and three to five sentences that keep what you measured
apart from what you think caused it. If you used ObsPy in a report, cite it too: its website
lists the papers.

That is the end of Start here. Tell the group what was unclear or took longer than the times
on these pages: the path gets better with each student.
