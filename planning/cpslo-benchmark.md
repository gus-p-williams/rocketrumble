# SB.CPSLO: an open benchmark for air-to-ground coupling (D11, D16)

Session D8-cpslo-benchmark, 2026-12-02; fix round after R7-codex-benchmark the same day. R4's
priority 4 (`reviews/R4-codex-project.md`): test the coupling method (`research-coupling.md`
§5) on public data before the BYU acoustics group's microphone records arrive. SB.CPSLO (Cal
Poly San Luis Obispo) has a pressure sensor (HDF) and a seismometer (HH?) 4 m apart, 74 km
from LZ-4: the only open co-located pair near Vandenberg (`corridor-check.md`).

**Status: preliminary.** These are station-specific measurements from one site, on a sample
selected by thresholds chosen on the same data. R7 (`reviews/R7-codex-benchmark.md`) asked
for a rerun, a second independent recomputation, a threshold sweep, a metadata audit and
like-for-like comparisons before the numbers are used elsewhere. All are done below (§1, §6,
§7, §8, §12), and none moved the medians by more than 1 %. They stay preliminary until a
held-out test (§11).

- Scripts:
  - `tools/research/cpslo_benchmark.py`: the measurements, the threshold sweep and the
    figures.
  - `tools/research/cpslo_audit.py`: the response stages, timing, units, polarity and the
    10 Hz peak.
  - Both re-run from the git-ignored cache (`tools/research/.cache/http`); `--offline`
    makes no requests.
- Tables (in `tools/research/data/`):
  - `cpslo-benchmark.csv`: one row per launch and band (44 launches × 3 bands, 70 columns,
    including the pick and the reason for each status).
  - `cpslo-sensitivity.csv`: the threshold sweep.
  - `cpslo-response-stages.csv`: every response stage.
  - `cpslo-audit.txt`: the audit's numbers.
  - `cpslo-benchmark.sha256`: output hashes (§12).
- Figures (each is also shown where it is discussed):
  - [`cpslo-benchmark.png`](img/research/cpslo-benchmark.png): the benchmark (§4).
  - [`cpslo-booms.png`](img/research/cpslo-booms.png): every boom, for checking by eye
    (appendix).
  - [`cpslo-example.png`](img/research/cpslo-example.png): one boom in detail (§5).
  - [`cpslo-sensitivity.png`](img/research/cpslo-sensitivity.png): the threshold sweep (§6).
  - [`cpslo-response.png`](img/research/cpslo-response.png): the metadata and timing audit
    (§1).

## In short

- **Launches.**
  - 36 Vandenberg launches landed a booster on LZ-4 after HDF began (2020-01-24); 34 have
    data.
  - At 1–10 Hz the boom stands above the pressure noise at 26 of the 34. The ground motion
    gives a ratio at 22 and an upper bound at 4.
  - The other 8 lost the boom in wind noise. They are censored (no measurement), not evidence
    of weak coupling.
  - Eight droneship launches are the controls; the seven with data show no boom.
- **The ground's displacement follows the pressure.** Over the ±2 s around each boom, the
  vertical displacement u fits u = −C p with correlation 0.77–0.95 (median 0.90):
  - **C = 30.4 nm per Pa**: the median of the 22 selected booms, 2022–2026. Bootstrap over
    launches: 68 % interval 29.4–30.7, 95 % interval 29.2–31.1.
  - **±11 %**: the observed scatter of the selected 22 booms. The random error of one
    launch is 3–5 %.
  - A calibration term, shared by all launches, is not known. 7 % is used as an
    illustration (§4).
- **The thresholds barely matter** (§6). Change any one of the pressure SNR, the pick
  fraction, the peak-rule SNR, the fit SNR, the correlation limit or the noise-stretch step
  over a wide range:
  - the median C stays at 29.2–30.6 nm per Pa, and the median v/p at 0.93–0.98 (1.18 with
    the waveform rule switched off);
  - leaving out any one launch moves the median C by at most 0.5 %;
  - giving the 12 launches without a ratio any values at all keeps the median C within
    28.3–31.7.
  - The one choice that matters is **the timing lag**. Fitted without it, C falls to 19 and
    the correlation to 0.58.
- **The 40 ms lag matches the metadata** (§1). HDF and HH? pass through the same digital
  filters, but their StationXML describe them differently.
  - If the datalogger treats both channels' time stamps alike, as the shared filters
    suggest, ObsPy's response removal leaves the ground 40.0 ms ahead of the pressure.
  - Measured: 40 ms (waveform fits) and 40.5 ms (cross-spectral phase).
  - Fitting C with that fixed offset gives the same C (30.4).
  - Most likely one channel's delay correction is listed wrongly. Which one is not known.
- **Velocity per pascal (the Stage 0 and app measure).** Peak v / peak p at 1–10 Hz:
  - **median 0.94 µm/s per Pa** (bootstrap 68 % 0.90–1.02); launches 0.47–2.25, observed
    scatter ×1.41;
  - counting only booms that pass the peak rule, as Stage 0 and the app do, gives 1.18: the
    rule keeps the larger ratios.
- **v/p depends on the band**: median 0.44 at 0.5–5 Hz, 0.94 at 1–10 Hz, 2.3 at 2–20 Hz.
  Because displacement follows pressure, v/p grows with frequency (∝ f below 4 Hz). Between
  launches, v/p follows each boom's dominant frequency (Spearman ρ = 0.76). Quote v/p only
  with its band.
- **A measured peak near 10 Hz** (§5).
  - **The measurement**: the spectral ratio |U|/|P| is flat at 25–33 nm per Pa from 1.1 to
    3.7 Hz. It rises to 111 nm per Pa at 10.4 Hz and falls above 12–15 Hz.
  - **Ruled out**: the seismometer's response. The surface accelerometer, a different
    instrument, shows the same peak.
  - **Open**: whether it comes from the ground (site response, a hypothesis) or from HDF's
    inlet. Nothing public describes the inlet.
- **The launch rumble gives the same coupling**: 1.18 µm/s per Pa and 34.6 nm per Pa (RMS),
  at the 6 launches where it is clear and coherent.
- **Earlier numbers**:
  - Stage 0's NROL-179 and CSG-3 values are reproduced exactly at 1–10 Hz.
  - The published 2–7 µm/s per Pa are not directly comparable (bands, measures and sources
    differ or are unknown; §7).
- **Independent checks** (§8). Two subagents wrote their own code from the method text:
  - the first fetched its own data, at three launches;
  - the second (R7 round) used only the cached raw data and StationXML, at six launches
    under the final pick rule.
  - Picks and statuses agreed everywhere. Peaks and ratios agreed to 0.03 %, and C to 1.2 %
    at 1–10 Hz.
  - The noise error of C is the soft spot: it moves by up to 18 % with how the noise minute
    is cut. A sweep shows this changes no status (§6).

## 1. Station, sensors and metadata (task 3; R7-03 to R7-05)

From EarthScope's station service and the StationXML at each launch (2026-12-02):

| Channel | Sensor | Since | Depth | Sensitivity | Response over the bands |
| --- | --- | --- | --- | --- | --- |
| 00.HDF, 100 samples/s | Hyperion IFS3111, Kinemetrics Rock datalogger ("causal" filters) | 2020-01-24 | surface | 12 121.7 counts per Pa at 0.4 Hz | within 0.3 % of flat, 0.3–25 Hz |
| 01.HHZ, HHN, HHE, 100 samples/s | Metrozet MBB-2 broadband | 2017-09-01 | 2.5 m | 3.1507 × 10⁸ counts per m/s at 1 Hz | within 0.2 % (0.5–5 Hz), 0.7 % (1–10), 3.1 % (2–20) |
| 00.HNZ, HNN, HNE, 200 samples/s | accelerometer (StationXML: "Accelerometer") | 2017-09-01 | surface, at the seismometer's position | 426 100 counts per m/s² at 1 Hz | flat over 0.1–40 Hz |

- **One epoch per channel, no changes**:
  - the metadata list one epoch for each channel;
  - the sensitivities are the same at all 34 launches (columns `hdf_counts_per_pa`,
    `hhz_counts_per_m_s`).
  - Also present: BH? and LH? copies, and LDF (1 sample/s pressure).

**Response stages** (`cpslo-response-stages.csv`, R7-03 and R7-04; the same at every launch):

| Stage | HDF (00) | HH? (01) |
| --- | --- | --- |
| 1, sensor (poles and zeros, rad/s) | Pa → V, 0.0289 V per Pa at 0.4 Hz; three zeros at 0; poles −0.0093, −0.0213, −0.185 (corners 1.5, 3.4 and 29 mHz) | m/s → V, 750 V per m/s at 1 Hz; two zeros at 0; poles −0.037 ± 0.037i (120 s), −190 ± 620i (about 100 Hz), −2000 ± 3000i |
| 2, digitizer | 419 430 counts per V | 420 168 counts per V |
| 3–6, FIR decimation (30 kHz → 1 kHz, factors 5, 3, 2, 5) | 59, 35, 85 and 85 taps, listed as plain coefficients; symmetric (linear phase), delays 0.97, 2.83, 21.0 and 42.0 ms | the same four filters, listed as symmetric FIR stages |
| 7, FIR decimation (200 → 100 Hz) | 173 taps, asymmetric, group delay 30 ms | the same filter |
| Delay listed (sum) | 106.8 ms (stage 7 listed as 40 ms) | 68.5 ms (stage 7 listed as 0) |
| Correction listed (sum) | 106.8 ms ("time stamps moved earlier by the delay") | 0 ("no correction applied") |
| Group delay of the filters themselves, 1/5/10 Hz | 102 / 97 / 98 ms | 100 / 98 / 100 ms |
| Group delay ObsPy removes, 1/5/10 Hz | −4.6 / −9.5 / −8.4 ms | 33.0 / 31.5 / 32.8 ms |

- **Counts to units** (NROL-179, 1–10 Hz, peak within 2 s of the boom): raw counts divided by
  the stated sensitivity give 1.737 Pa and 1.495 µm/s. The full response removal gives 1.743
  Pa and 1.499 µm/s. The ratios, 0.997 and 0.997, are the response's departure from flat.
- **Processing** (R7-04): ObsPy 1.5.2, `Trace.remove_response(output="DEF")` for HDF and
  `"VEL"` for HH? and HN?. Pre-filter (0.05, 0.1, 40, 45) Hz, `water_level=None`, ObsPy's
  default 5 % taper. Before it: merge, demean, linear detrend, 30 s Hann taper. The
  evaluated response is the same at every launch, so the script computes it once per channel
  (the outputs are byte-identical to computing it each time).
- **Polarity** (R7-04):
  - HHZ and HNZ have dip −90° (positive up, the SEED convention). Every stage gain is
    positive, on every channel.
  - C > 0 at all 22 ratios: the ground goes down as the pressure rises, as a surface load
    pushes it. That is the expected sign, so the two channels' relative polarity is as
    documented.
  - C is the signed regression coefficient; u/p and v/p are ratios of absolute peaks.
  - The boom's own shape is no help here. Within 1 s of each boom, HDF's positive peak
    comes first at 11 of 26 booms, and the largest excursion is positive at
    12. At 74 km the boom is not a clean N-wave, so this does not test HDF's
    absolute sign.
- **Placement**: the two sensors are 3.8 m apart horizontally (HDF at 35.3021, −120.6672;
  seismometer at 35.302109, −120.66716). The seismometer is 0.8 m farther along the boom's
  path, which puts it 2 ms later. HDF's coordinates are rounded to 0.0001°, which could hide
  up to about 20 ms either way.
- **What the metadata cannot show**: HDF's inlet.
  - The manufacturer sells shrouds and hoses as options. A test of wind-noise systems used a
    four-port hose shroud and a high-frequency shroud on this sensor family.
  - Nothing public says what SB.CPSLO uses (EarthScope's station page, the network's pages,
    the FDSN network page: checked 2026-12-02).
  - An inlet that cut high frequencies would bias the pressure above a few hertz.

**The 40 ms lag (R7-05).**

- **The waveform fits** find the ground 30–50 ms ahead of the pressure at every boom: median
  40 ms at 1–10 and 0.5–5 Hz, 30 ms at 2–20 Hz.
- **What the StationXML fields mean** (FDSN StationXML reference):
  - `Delay` is "the estimated pure delay for the stage".
  - `Correction` is "the time shift, if any, applied to correct for the delay"; equal to
    Delay means the time stamps were moved earlier to cancel it, and 0 means "no correction
    was applied".
- **How ObsPy uses them** (its bundled evalresp):
  - a symmetric FIR is evaluated as zero phase, and its Delay and Correction are ignored;
  - an asymmetric FIR keeps its full phase and is shifted by +Correction.
  - Neither field moves the time stamps.
- **After response removal** (positive: the trace is late):

| If the datalogger … | HDF | HH? | Ground ahead of pressure |
| --- | --- | --- | --- |
| corrected HDF's time stamps but not HH?'s (the metadata as written) | 0 ms | +66.8 ms | −66.8 ms |
| corrected both alike (by 106.8 ms) | 0 ms | −40.0 ms | **+40.0 ms** |
| corrected neither | +106.8 ms | +66.8 ms | **+40.0 ms** |

- **Measured** over the 22 booms, from the phase of the cross-spectrum of −u and p
  (`cpslo-response.png` c):
  - a constant delay of 40.5 ms (each boom alone: 34 to 50 ms, median 43);
  - at 0.9 and 1.8 Hz the phase matches a 40.5 ms delay to 0.1°.
- **Reading**:
  - The two channels share one filter chain, and the data fit "treated alike" to within
    1 ms. The metadata as written are contradicted by 107 ms.
  - So the 40 ms is most likely a metadata inconsistency: one of the two channels' delay
    corrections is listed wrongly.
  - It is a constant time shift, which leaves peak amplitudes and magnitude spectra
    unchanged.
- **Not an inlet filter.** A first-order low-pass on the pressure would also put the ground
  ahead in phase.
  - The best such fit (corner 2.3 Hz) matches the phase about as well overall (residual 15°
    against 16°).
  - But it would make |U|/|P| rise by ×1.7 between 1 and 3.7 Hz, where the ratio is flat
    within ±15 %. A corner high enough to keep it flat (above about 8 Hz) gives only about
    12° of phase at 1.8 Hz, against the 27° measured.
- **What remains**: the phase departs from the pure delay near the 10 Hz peak: +19° at
  3.7 Hz and −38° at 10.4 Hz (consistency 0.83). A resonance on either side would do that
  (§5).
- **The fits with and without the lag** (`fit_c0_nm_per_pa`, `fit_cc0` in the CSV):

| Lag in the fit | Median C, nm per Pa | Median −correlation (lowest) |
| --- | --- | --- |
| fitted, within ±0.25 s (the default) | 30.4 | 0.90 (0.77) |
| fixed at the metadata's 40 ms | 30.4 | 0.90 (0.77) |
| none | 19.3 | 0.58 (0.29) |

  Without the lag correction the waveform rule passes only 2 of the 14 booms it passes with
  it (§6), so the lag must be fitted or corrected before any sample-by-sample comparison.
  `cpslo-example.png` shifts the seismometer by the 40 ms for display.

![Six panels. (a) The response of HDF (pressure), HHZ (seismometer, 2.5 m down) and HNZ
(accelerometer, surface) divided by the stated sensitivity, 0.1 to 40 Hz: all three flat at 1
within the 1-10 Hz band; HHZ rises to about 1.15 near 35 Hz. (b) Group delay against
frequency for HDF and HHZ: built in, listed as the correction, and removed by ObsPy. (c)
Phase of -u against p at 22 booms: rising from about 10 degrees at 1 Hz to about 110 near 10
Hz, along a constant 41 ms delay, with a 2.3 Hz low-pass on the pressure for comparison. (d)
|U|/|P| at the 12 booms of 1 Pa or more, from HHZ and from HNZ: both peak near 10 Hz at 110 to
130 nm per Pa; HNZ reads higher below 9 Hz. (e) The ratio of HNZ to HHZ velocity at the
booms: about 1.2 to 2 below 9 Hz, near 1 at 10 to 12 Hz. (f) Ambient-noise H/V at HH?: a peak
of about 7 at 5.2 Hz.](img/research/cpslo-response.png)

*The metadata and timing audit (`cpslo_audit.py`). (a) Each channel's full response, divided
by its stated sensitivity; shaded: 1–10 Hz. (b) The group delay built into the digital
filters, the correction the StationXML lists, and the delay ObsPy's response removal leaves.
(c) Phase of −u against p (dot size: consistency between booms): a constant delay of about
40 ms, not an inlet low-pass. (d)–(f) The 10 Hz peak (§5): the surface accelerometer sees it
too, so it is not the seismometer's response; the H/V peak is at 5.2 Hz, not 10. Data:
network SB (doi:10.7914/SN/SB) via EarthScope.*

## 2. Launches (task 1)

- **LZ-4 launches**: every Vandenberg launch in `tools/stage0/data/launches.json` (LL2 and
  GCAT, D10) with an LZ-4 landing after 2020-01-24: 36, from Sentinel-6 (2020-11-21) to
  NROL-136 (2026-11-22). Liftoff times: `ll2_net` where GCAT and LL2 both list the launch,
  else `net`. No LL2 request was made.
- **Controls** (droneship, so no flyback boom): for each 2026 LZ-4 launch, the nearest
  droneship launch from SLC-4E (droneship landings are listed only from 2025-12, D10), plus
  Starlink 17-45 (the app's droneship sample). That gives 8.
- **Missing**:
  - NROL-136 and USSF-317: EarthScope has no SB.CPSLO data for most of 2026-11-21 to 11-23
    (checked by hand; possibly backfilled later).
  - SARAH-2 (2023-12-24): no HHZ (HHN and HHE exist).
  - Every other launch has complete data.

## 3. Method (task 2)

This is the text both independent checks worked from (§8). The first check led to the pick
rule in item 3; the second to the note on the noise stretches in item 6.

1. **Data.**
   - Fetch HDF and HH? from T0 − 420 s to T0 + 1260 s, with StationXML at level=response.
   - Per trace: merge, demean, detrend, taper 30 s at each end, then remove the full
     response (pre-filter 0.05–0.1 and 40–45 Hz, no water level). This gives pressure p in Pa
     and velocity v in m/s.
   - Displacement u: HHZ velocity integrated before band-passing.
   - Band-pass: Butterworth, ObsPy `corners=4`, zero phase. Bands: **1–10 Hz** (main),
     0.5–5 Hz and 2–20 Hz.
2. **When the boom should arrive.**
   - At a seismometer near LZ-4 the boom is the largest signal after the launch
     (`stage0-report.md` §7). The station is SB.VAFB2 (24 km, nearly on the line to
     SB.CPSLO). If its pick has SNR < 3, SB.VAFB1 and CI.LOC are tried and the clearest is
     kept. CI.LOC was used at 3 launches (Sentinel-6 predates VAFB2), VAFB1 at 1.
   - On that station, in counts: 1–10 Hz, the largest |x| between T0 + 380 and 760 s. The
     onset is the first sample within the 20 s before that peak where |x| is above 20 % of
     it. The pick's SNR uses the noise from T0 + 200 to 320 s.
   - t_pred = onset + (d_CPSLO − d_near) / 0.34 km/s, distances from LZ-4 by geodesic
     (d_CPSLO = 74.36 km from HDF's coordinates; the boom-marker speed, D13). t_pred runs
     from T0 + 640 to 745 s.
3. **The boom on HDF.**
   - Search t_pred − 20 s to + 60 s. The boom is the first pulse at least 70 % as large as the
     largest |p| there: the largest |p| within ±1 s of the first sample to reach 70 %. At
     74 km the boom is a train of pulses, and on windy days the largest |p| can be a late
     gust (§8).
   - Other bands take the largest |p| within ±1 s of the 1–10 Hz pick.
   - The CSV keeps the pick table: `t_pred_s`, the largest pulse in the window
     (`pick_t_max_s`, `pick_p_max_pa`), the pick (`t_boom_s`, `offset_s`).
   - Picks fall a median 3 s after t_pred; 15 of the 22 ratios lie within ±10 s, the rest
     14–54 s later.
4. **Measurements, per band, within ±2 s of the pressure peak.**
   - P = |p| at the peak; P+, P− and peak-to-peak.
   - V = max |v| (HHZ); U = max |u|; H = max horizontal speed (vector).
   - "N-wave" interval τ: positive peak to the next negative peak, 0.1–40 Hz. Median 0.37 s
     (0.10–0.98); at NROL-179 0.40 s, as on the science page (0.41 s).
   - Dominant frequency f = max |dp/dt| / (2π P), from the pressure alone.
   - Window choice: ±1 s or ±3 s instead of ±2 s leaves the median v/p unchanged.
5. **Noise.**
   - The minute before the search window (t_pred − 80 to − 20 s), for p, v and u.
   - **99.5th percentile of |x|** for detection: SNR = peak / P99.5, threshold 3, as in
     Stage 0 and the app's coupling panel (P99.5 is about the largest swing noise makes in a
     few seconds; start-notes).
   - **RMS** for error bars and for the rumble (a sustained signal).
6. **Two detection rules for the ground motion.**
   - **Peak rule**: SNR_v ≥ 3.
   - **Waveform rule**: fit u(t) = −C p(t − lag) by least squares over the ±2 s window, for
     lags up to ±0.25 s, at the largest |correlation|. Then fit the same p, at zero lag,
     against 4 s stretches of the seismometer's noise minute (starting at its first sample,
     every 2 s, kept if wholly inside it). The standard deviation of those C values is the
     noise error of C. The rule passes if C is at least 5 times that error and the
     correlation is −0.7 or below (the ground goes down when the pressure rises).
   - **The noise error is coarse**: 29 overlapping stretches. Where they start changed it by
     up to 18 % between the two codes at 1–10 Hz (22–45 % in the other bands); §6 sweeps
     the step.
   - **Why a second rule**: SB.CPSLO's seismometer has local bursts (start-notes). When one
     falls in the noise minute, P99.5 rises above the boom's ground motion even when the
     waveforms match (SDA T1TL-A: SNR_v 0.8, correlation −0.94).
   - **Null test**: at the 7 droneship controls, the fit of the pressure in the boom window
     gives correlations −0.43 to +0.32 and fit SNR 1–4. None would pass.
7. **Status and numbers.**
   - "no boom on HDF" if SNR_p < 3; else "ratio" (peak rule); else "ratio (waveform)"; else
     "upper bound". The CSV's `status_reason` gives the numbers behind each status, and its
     header gives the rules.
   - Ratios: v/p = V/P (µm/s per Pa), u/p = U/P (nm per Pa), C (nm per Pa).
   - Random error: v/p × √((RMS_v/V)² + (RMS_p/P)²). For C, the noise error above.
   - Calibration: kept separate, shared by all launches (§4).
   - Upper bound, whenever SNR_v < 3: (V + P99.5_v)/P. The boom's share of a peak is at most
     the peak plus the noise.
   - Also: the 5 s RMS ratio (noise power removed).
8. **The launch rumble.**
   - 5 s RMS envelope of p; its maximum between T0 + 200 and 600 s; a 30 s window around it.
   - Ratio = √(V_rms² − Vn²)/√(P_rms² − Pn²), with noise from T0 − 300 to − 20 s.
   - Kept if P_rms ≥ 3 Pn and V_rms ≥ 2 Vn; otherwise an upper bound.
   - The displacement–pressure correlation is reported (`rumble_cc`).
9. **Late arrival.** The largest |p| 120–300 s after the boom; measured the same way if it is
   at least 5 times the pressure noise.
10. **Spectra.**
    - 8 s from 2 s before the pressure peak; Hann window.
    - Noise spectra: 8 s windows every 4 s through the noise minute.
    - Keep frequencies where both p and v exceed 10 times their noise power.
    - |V|/|P| and |U|/|P| in quarter-octave bins, then the median over the 22 booms.
11. **By eye.** All 34 launches with data were checked in `cpslo-booms.png` (appendix); none excluded
    (the `EYE` table in the script records notes and exclusions; the CSV header lists them).

## 4. Results, 1–10 Hz (tasks 2 and 5)

![Six panels. (a) Peak ratio v/p at 1-10 Hz against launch date, 2022 to 2026: points between
0.5 and 2.3 micrometers per second per pascal around a median of 0.94; open triangles mark four
upper bounds, all above 3. (b) Displacement per pascal from the waveform fit: points between 23
and 36 nanometers per pascal around a median of 30.4, flat with date. (c) v/p against the
pulse's dominant frequency, 2 to 6 Hz: v/p rises with frequency, along a line 2 pi f times 48
nm/Pa. (d) v/p against the boom's peak overpressure, 0.4 to 7 Pa: no trend. (e) v/p in three
bands for 13 launches: median 0.46 at 0.5-5 Hz, 1.06 at 1-10 Hz and 2.34 at 2-20 Hz, close
to a line proportional to frequency. (f) Spectral ratio of displacement to pressure against
frequency for 22 booms: flat near 28 nm/Pa from 1 to 4 Hz, rising to about 110 near 10 Hz,
falling steeply above 12 Hz.](img/research/cpslo-benchmark.png)

*SB.CPSLO, booster booms from LZ-4, 2022–2026. Filled: ratio by the peak rule; open: by the
waveform rule; triangles: upper bounds; dashed: median (e: a line ∝ f; c: 2πf × 48 nm per Pa
fitted). Error bars: random error only. Data: network SB (doi:10.7914/SN/SB) via EarthScope;
near-station timing also from network CI (doi:10.7914/SN/CI) via SCEDC; launch times from
Launch Library 2 and GCAT.*

| Measure, 1–10 Hz | n | Median (bootstrap 68 % of the median) | Middle 68 % of launches | Range | Observed scatter |
| --- | --- | --- | --- | --- | --- |
| C, waveform fit, nm per Pa | 22 | **30.4** (29.4–30.7) | 26.6–32.2 | 23.1–35.9 | ±11 % |
| u/p, peaks, nm per Pa | 22 | 34.8 (33.9–35.3) | 32.1–40.6 | 24.3–46.3 | ±16 % |
| v/p, peaks, µm/s per Pa | 22 | **0.94** (0.90–1.02) | 0.77–1.42 | 0.47–2.25 | ×1.41 |
| v/p, peak rule only | 8 | 1.18 (1.01–1.41) | 0.87–1.61 | 0.80–2.25 | ×1.42 |
| v/p, 5 s RMS | 16 | 0.90 (0.79–1.08) | 0.65–1.22 | 0.19–1.57 | ×1.64 |
| −correlation of u and p | 22 | 0.90 | 0.85–0.94 | 0.77–0.95 | |
| Dominant frequency, Hz | 22 | 3.3 | 2.5–4.7 | 2.1–5.6 | |
| Horizontal / vertical speed | 22 | 1.9 | | 0.9–3.6 | |

"Observed scatter" is the standard deviation of log₁₀ between the selected launches, written
as a factor or a percentage. It describes these 22 booms, not a prediction for the next one.

**The uncertainty, split** (R7-06):

| Term | C | v/p (1–10 Hz) | What it is |
| --- | --- | --- | --- |
| Random error, one launch | 3.4 % median (5.3 % RMS) | 10.5 % median (30 % RMS) | noise in both records; the CSV's `fit_c_err`, `ratio_v_err` |
| Observed scatter between the 22 | 10.7 % (SD of ln) | 34 % (SD of ln) | the selected booms, as measured |
| Scatter beyond the random error | 9.3 % | 17 % | √(observed² − random²): the launches really differ, or errors not modeled (pick, timing) |
| The median: bootstrap over launches | 68 %: 29.4–30.7; 95 %: 29.2–31.1 | 68 %: 0.90–1.02; 95 %: 0.86–1.13 | resampling launches, 2000 draws |
| Calibration, shared by all launches | 7 %, illustrative | 7 %, illustrative | not from a calibration record; see below |

- **The calibration term is not known.**
  - The MBB-2's datasheet gives its generator constant as 750 V per m/s "trimmed to
    ± 0.5 %" (the manual: ± 2 %).
  - No tolerance was found for the Hyperion IFS-3000 series, whose datasheet is not public.
  - No field calibration of SB.CPSLO is published.
  - The 7 % (5 % per sensor) is therefore an illustration. It moves every launch together,
    so it adds to the median's uncertainty, not to the scatter: C = 30.4 nm per Pa
    (bootstrap 68 % 29.4–30.7) ± 7 % illustrative calibration.
- **Not propagated**: the launch-time and pick uncertainty (the sweep in §6 bounds its
  effect on the medians), the response's 0.3–0.7 % departure from flat, and HDF's inlet.

**Upper bounds.**

- The 4 at 1–10 Hz all lie above the measured range, so they constrain nothing: USSF-62
  < 14.4, Transporter-12 < 7.0, Transporter-13 < 3.6, NROL-48 < 12.5.
- Their seismic noise was 1.2–10 µm/s, 2 to 17 times the median at the measured launches
  (0.60).
- The waveform rule recovered the low ratios that the peak rule misses. With the peak rule
  alone the median is 1.18, 25 % high: the censoring R4 P-18 warned about.

**Per launch** (1–10 Hz; the CSV has all bands and columns):

| Date | Launch | Status | P, Pa (SNR) | V, µm/s (SNR) | v/p, µm/s per Pa | C, nm per Pa (correlation) | f, Hz | Rumble v/p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2020-11-21 | Sentinel-6 | no boom on HDF | 1.49 (1) | 0.52 (1.7) | | (−0.74) | 3.1 | |
| 2022-02-02 | USA 326 | no boom on HDF | 1.35 (1) | 1.71 (1.2) | | (−0.76) | 2.6 | < 1.0 |
| 2022-04-17 | NROL-85 | ratio, peak | 1.30 (13) | 1.05 (5.9) | 0.80 ± 0.05 | 26.1 ± 1.1 (−0.95) | 2.9 | 1.08 |
| 2022-06-18 | SARah-1 | ratio, waveform | 2.84 (17) | 3.01 (2.8) | 1.06 ± 0.07 | 31.3 ± 0.5 (−0.93) | 4.9 | < 1.4 |
| 2022-12-16 | SWOT | ratio, peak | 3.39 (50) | 5.43 (46.5) | 1.60 ± 0.02 | 30.6 ± 0.1 (−0.93) | 5.6 | 1.27 |
| 2022-12-30 | EROS C3 | ratio, peak | 2.01 (12) | 1.96 (12.2) | 0.98 ± 0.03 | 29.2 ± 1.1 (−0.92) | 4.4 | 1.49 |
| 2023-04-02 | SDA-0A | ratio, waveform | 0.84 (19) | 0.89 (0.2) | 1.06 ± 0.84 | 35.9 ± 5.9 (−0.89) | 3.2 | < 1.6 |
| 2023-04-15 | Transporter-7 | ratio, waveform | 0.51 (6) | 0.44 (0.6) | 0.87 ± 0.31 | 34.2 ± 1.6 (−0.84) | 2.2 | < 1.4 |
| 2023-06-12 | Transporter-8 | ratio, waveform | 0.75 (4) | 0.67 (0.3) | 0.89 ± 0.55 | 23.1 ± 1.9 (−0.82) | 2.8 | < 1.8 |
| 2023-09-02 | SDA-0B | ratio, waveform | 0.56 (13) | 0.52 (1.2) | 0.93 ± 0.16 | 32.5 ± 1.2 (−0.90) | 3.2 | < 1.6 |
| 2023-11-11 | Transporter-9 | ratio, waveform | 1.48 (4) | 1.42 (1.9) | 0.96 ± 0.17 | 30.7 ± 1.2 (−0.88) | 3.9 | |
| 2023-12-01 | Project 425 | ratio, waveform | 6.55 (28) | 8.73 (1.9) | 1.33 ± 0.11 | 30.6 ± 0.4 (−0.89) | 5.6 | < 1.5 |
| 2023-12-24 | SARAH-2 | missing: no HHZ | | | | | | |
| 2024-03-04 | Transporter-10 | no boom on HDF | 0.79 (2) | 0.75 (0.5) | | (−0.23) | 2.8 | |
| 2024-04-11 | WSF-M SV1 | upper bound | 0.81 (4) | 1.48 (0.1) | < 14.4 | (−0.63) | 2.9 | < 0.9 |
| 2024-05-02 | WV Legion 1/2 | ratio, waveform | 2.90 (16) | 2.03 (2.3) | 0.70 ± 0.09 | 32.0 ± 0.9 (−0.94) | 2.7 | < 1.7 |
| 2024-05-28 | EarthCARE | no boom on HDF | 1.24 (3) | 2.02 (2.1) | | (−0.73) | 3.1 | |
| 2024-08-16 | Transporter-11 | ratio, waveform | 1.86 (6) | 1.39 (0.6) | 0.75 ± 0.22 | 30.9 ± 0.8 (−0.94) | 2.5 | < 1.5 |
| 2024-10-20 | OneWeb L20 | ratio, waveform | 1.79 (55) | 1.43 (2.6) | 0.80 ± 0.08 | 29.4 ± 0.3 (−0.94) | 4.0 | < 3.4 |
| 2024-12-21 | Bandwagon-2 | ratio, peak | 0.41 (8) | 0.91 (5.4) | 2.25 ± 0.17 | 29.0 ± 0.9 (−0.86) | 5.5 | < 1.4 |
| 2025-01-14 | Transporter-12 | upper bound | 0.59 (3) | 1.14 (0.4) | < 7.0 | (−0.55) | 3.5 | < 4.0 |
| 2025-03-12 | SPHEREx | ratio, peak | 1.78 (65) | 2.06 (5.1) | 1.16 ± 0.06 | 31.1 ± 0.5 (−0.91) | 3.7 | (11.7, burst) |
| 2025-03-15 | Transporter-13 | upper bound | 0.48 (3) | 0.56 (0.5) | < 3.6 | (−0.57) | 3.9 | < 1.2 |
| 2025-03-21 | NROL-57 | ratio, waveform | 0.98 (12) | 1.43 (2.2) | 1.46 ± 0.16 | 29.6 ± 2.4 (−0.86) | 3.3 | 1.14 |
| 2025-07-23 | TRACERS | ratio, waveform | 1.61 (9) | 1.08 (0.2) | 0.67 ± 0.43 | 26.0 ± 1.3 (−0.90) | 2.1 | |
| 2025-08-26 | NAOS | no boom on HDF | 2.06 (3) | 4.86 (0.9) | | (+0.16) | 5.1 | |
| 2025-09-22 | NROL-48 | upper bound | 0.41 (3) | 3.55 (2.3) | < 12.5 | (−0.23) | 5.6 | < 2.7 |
| 2025-11-17 | Sentinel-6B | ratio, peak | 0.94 (11) | 1.14 (3.7) | 1.21 ± 0.11 | 29.2 ± 1.5 (−0.77) | 3.3 | < 1.7 |
| 2026-01-03 | CSG-3 | ratio, peak | 0.92 (7) | 1.49 (6.9) | 1.61 ± 0.09 | 32.2 ± 0.9 (−0.88) | 3.7 | |
| 2026-01-11 | Pandora | no boom on HDF | 0.43 (1) | 0.23 (1.2) | | (+0.25) | 3.5 | 1.11 |
| 2026-01-17 | NROL-105 | no boom on HDF | 0.40 (2) | 1.02 (1.9) | | (−0.51) | 2.6 | < 2.7 |
| 2026-05-03 | CAS500-2 | ratio, waveform | 0.64 (20) | 0.60 (0.8) | 0.93 ± 0.29 | 30.3 ± 1.7 (−0.80) | 3.1 | < 1.9 |
| 2026-06-19 | NROL-179 | ratio, peak | 1.74 (23) | 1.50 (7.7) | 0.86 ± 0.04 | 27.6 ± 0.6 (−0.93) | 2.5 | 1.22 |
| 2026-10-01 | Transporter 18 | no boom on HDF | 0.55 (3) | 3.37 (3.1) | | (+0.41) | 7.3 | |
| 2026-10-10 | SDA T1TL-A | ratio, waveform | 0.90 (8) | 0.42 (0.8) | 0.47 ± 0.14 | 23.8 ± 0.8 (−0.94) | 2.5 | < 1.5 |
| 2026-11-22 | NROL-136 | missing: no data | | | | | | |

Controls (droneship): Starlink 15-13, 17-30, 17-29, 17-28 and 17-45, USSF-385 and Starlink
15-25 have no pulse in the boom window (pressure SNR 0.5–2.0); USSF-317 has no data.

**No boom on HDF (8).** The pressure noise in the minute before was 0.18–1.5 Pa, against
0.03–0.33 at the measured launches. Wind is the likely cause (not checked against weather).
These 8 are censored: they say nothing about the coupling (§6).

## 5. Does the ratio depend on the band? Yes. And the 10 Hz peak (task 2; R7-03)

| Band | Ratios (peak + waveform rule) | v/p median (range), µm/s per Pa | C, nm per Pa | v/p ÷ (2π f) | −correlation |
| --- | --- | --- | --- | --- | --- |
| 0.5–5 Hz | 15 (13 + 2) | 0.44 (0.27–0.86) | 29.1 | 31.9 | 0.92 |
| 1–10 Hz | 22 (8 + 14) | 0.94 (0.47–2.25) | 30.4 | 48.2 | 0.90 |
| 2–20 Hz | 18 (9 + 9) | 2.3 (0.91–57) | 31.5 | 61.1 | 0.74 |

- **The displacement fit C is nearly the same in every band (29–32 nm per Pa).**
  - v/p doubles from band to band, as it must if u = −C p: then v = −C dp/dt, and
    v/p = 2πf C for a pulse of frequency f.
  - `cpslo-example.png` shows it at NROL-179: −u ÷ 28 nm/Pa lies on p (correlation 0.93),
    and v lies on −C dp/dt (0.78) once the 40 ms offset is removed.
- **One caution from the second independent check**: at 0.5–5 Hz Bandwagon-2 passes the
  peak rule (SNR_v 3.01) while its ground motion does not follow the pressure (correlation
  +0.38, C negative). The peak rule can accept motion that is not the boom's; the waveform
  correlation catches it.

![Two panels, NROL-179 on 2026-06-19 at SB.CPSLO, 1-10 Hz, from 3 s before to 4 s after the
pressure peak. (a) Pressure p, up to about 1.6 Pa, and ground displacement -u divided by 28
nm/Pa lie almost on top of each other (correlation 0.93). (b) Ground velocity v and -C dp/dt
computed from the pressure follow each other, with v showing more high-frequency wiggles
(correlation 0.78).](img/research/cpslo-example.png)

*One boom in detail: NROL-179, 1–10 Hz. The seismometer is shifted 40 ms later for display,
which removes the timing offset found in §1. An example, not the benchmark: the 22 booms are
in §4 and in the appendix. Data: network SB (doi:10.7914/SN/SB) via EarthScope.*

**The spectral ratio, as measured** (22 booms, `cpslo-benchmark.png` f):

- **Up to 4 Hz**: |U|/|P| is flat, 25–33 nm per Pa (median 27.9 over 1–4 Hz); |V|/|P| rises
  as f^0.98.
- **4–12 Hz**: it rises to 111 nm per Pa at 10.4 Hz.
- **Above 12–15 Hz**: it falls to 35 at 15 Hz and 14 at 21 Hz.
- **Why the bands differ**: the peak is why v/p ÷ 2πf grows from 32 to 61 nm per Pa between
  the low and high bands, and why the 2–20 Hz ratios scatter most (×2.5).

**What the peak is, and is not** (`cpslo-response.png` d–f; `cpslo-audit.txt`):

- **Not the seismometer's response.** SB.CPSLO's surface accelerometer (00.HNZ) is a
  different instrument at the same position, at the surface rather than 2.5 m down. At the
  12 booms of 1 Pa or more:
  - |U|/|P| from HNZ peaks at the same frequency: 129 nm per Pa at 10.4 Hz, against 112 from
    HHZ at the same booms.
  - Below 9 Hz HNZ reads more than HHZ: ×1.2 to ×2.2 at 1.8–8.7 Hz (n 4–10 per bin); ×1.0 to
    1.1 at 10–12 Hz.
  - So the size of C depends on the sensor and its depth by up to ×2 below 9 Hz. **C is the
    2.5 m-deep seismometer's number, not "the ground's".** Whether the difference is depth,
    the surface sensor's mounting or the accelerometer's calibration is not known.
- **Not obviously the site's shear-wave resonance.** HH?'s ambient-noise H/V ratio (34
  launches, the 5 minutes before T0) peaks at 7.4 at 5.2 Hz, the usual sign of soft ground
  over stiffer ground. At 10.4 Hz it is 0.73. The pressure ratio's peak is at twice that
  frequency.
- **Not tested: HDF's inlet.** A pneumatic filter or a shroud resonance between the
  atmosphere and the sensor would shape |U|/|P| from the pressure side. Nothing public
  describes HDF's inlet (§1).
- **Hypotheses, none tested here**:
  - a response of the ground (a near-surface layer, as lit. 26 and 27 describe for other
    sites; a compressional resonance would fall near twice a shear one if Vp ≈ 2 Vs);
  - a resonance of HDF's inlet;
  - both.
  - The phase near 10 Hz departs from the pure 40 ms delay by −38° (§1). A resonance on
    either side would do that.
- **The test that would separate them**: a calibrated reference microphone at HDF's inlet,
  recording booms or a controlled source, against HDF.
  - Flat HDF/reference across 1–20 Hz: the peak belongs to the ground.
  - A peak in HDF/reference: the inlet.
  - A second co-located pair elsewhere (the acoustics group's microphones beside a network
    seismometer) would show whether the peak is site-specific.
  - The SB network's operators may know the inlet; asking is the cheapest step (For M1).

**For the method**: a peak v/p means little without its band and the pulse's frequency. C
(or |U|/|P| by frequency) is the better measure to carry between sites, for the same kind of
sensor at the same depth.

## 6. Spread, and sensitivity to the thresholds (task 5; R7-02)

**What the spread tracks.** Spearman correlations over the 22 booms at 1–10 Hz (ρ, p):

| Against | v/p | C |
| --- | --- | --- |
| Pulse's dominant frequency | **+0.76 (< 0.001)** | +0.14 (0.54) |
| Date (2022–2026) | −0.11 (0.62) | −0.29 (0.19) |
| Boom size P (0.4–6.6 Pa) | −0.04 (0.86) | +0.04 (0.87) |
| Pressure noise | −0.22 (0.32) | −0.12 (0.59) |
| Seismic noise | −0.36 (0.10) | +0.22 (0.34) |
| Night (18:00–07:00 PST) against day | +0.34 (0.12) | +0.08 (0.72) |

- **v/p** varies ×1.4 between launches, mostly because booms differ in sharpness: dominant
  frequency 2.1–5.6 Hz. At 0.5–5 Hz the correlation is 0.96.
- **C**: the observed scatter of the selected 22 booms is ±11 %, about three times its
  random error. It tracks none of the above: no trend over the four years, and no dependence
  on boom size (the response looks linear from 0.4 to 6.6 Pa).
- **What could explain the rest**: the ground's state (rain, soil moisture: H2), each boom's
  spectrum within the band, or the pick. Testing it against rain is the next step (§11), not
  done here.

**Threshold sweep** (`cpslo-sensitivity.csv`, `cpslo-sensitivity.png`). Each threshold was
changed on its own, the others at their defaults, and the 1–10 Hz measurement redone at all
34 launches with data:

| Threshold (default) | Values tried | Ratios | Median C, nm per Pa | Median v/p | Launches that move |
| --- | --- | --- | --- | --- | --- |
| Pressure SNR (3) | 2, 2.5, 3.5, 4, 5 | 20–24 | 30.4–30.6 | 0.94–0.97 | 2–2.5 add EarthCARE and Transporter 18; 4–5 drop Transporter-8, then Transporter-9 |
| Pick: fraction of the largest pulse (0.7) | 0.5, 0.6, 0.8, 0.9, 1.0 | 21–22 | 30.4–30.6 | 0.93–0.98 | 0.9 and 1.0 (the largest pulse, the old rule) drop Transporter-9 (its gust) |
| Peak rule: ground SNR (3) | 2, 2.5, 4, 5 | 22–23 | 30.4–30.6 | 0.94–0.96 | 2 adds NROL-48 (by the peak rule; its waveform fails) |
| Waveform rule: fit SNR (5) | 3, 4, 7, 10, off | 8–22 | 29.2–30.4 | 0.93–1.18 | 7–10 drop SDA-0A; off leaves the 8 peak-rule ratios (v/p 1.18) |
| Waveform rule: −correlation (0.7) | 0.5, 0.6, 0.8, 0.85, 0.9 | 14–24 | 30.0–30.6 | 0.94–0.98 | 0.5 adds Transporter-12 and -13; 0.85 drops 3; 0.9 drops 8 |
| Fit lag limit (0.25 s) | 0, 0.05, 0.1, 0.5 | 10–22 | **18.3**–30.4 | 0.94–1.07 | 0 (no lag) drops 12: the 40 ms offset (§1) |
| Noise stretches: step (2 s) | 0.1, 0.5, 1 | 22 | 30.4 | 0.94 | none: the same 22 ratios at every step |

![Fourteen small panels in two rows, one column per threshold: the pressure SNR, the pick
fraction, the peak rule's ground SNR, the waveform rule's fit SNR and correlation, the fit's
lag limit and the noise-stretch step. Top row: the median C stays near 30.4 nm per Pa
everywhere except a lag limit of zero, which gives 18.3. Bottom row: the median v/p stays
near 0.94 micrometers per second per pascal, except with the waveform rule off (1.18) and a
lag limit of zero (1.06).](img/research/cpslo-sensitivity.png)

*The threshold sweep, 1–10 Hz: each threshold changed on its own, the others at their
defaults. Top: median C; bottom: median v/p. Filled: the default; bars: bootstrap 68 % over
launches; numbers above: how many launches give a ratio; dashed: the default medians.*

- **Within the ranges tried** (all but the zero lag), the median C stays at 29.2–30.6 nm
  per Pa and its scatter at 7–12 %. The median v/p stays at 0.93–0.98, except with the
  waveform rule off (1.18).
- **The waveform rule's thresholds matter less than its existence**: without it the sample
  halves and v/p is biased high.
- **SDA-0A is the marginal case**:
  - fit SNR 6.1 here, 5.2 in the independent recomputation;
  - it passes at 5 in both, and fails at 7;
  - removing it moves the median C by −0.5 %.
- **Leave one launch out** (at the defaults): the median C ranges 30.3–30.6 (the largest
  move: dropping NROL-85), the median v/p 0.93–0.96 (dropping SARah-1).
- **Bootstrap over launches** (2000 draws of the 22): C 68 % 29.4–30.7, 95 % 29.2–31.1; v/p
  68 % 0.90–1.02, 95 % 0.86–1.13.
- **The censored launches.** The 8 without a boom on HDF are not zeros: their coupling is
  unknown. If they all took values below every measured C, or above every one, the median
  would be 29.2 or 31.0 nm per Pa. Adding the 4 upper bounds as unknowns too: 28.3–31.7. For
  v/p: 0.87–1.11, and 0.80–1.27.

## 7. Comparison with earlier numbers and the literature (task 4; R7-07)

**Stage 0** (`stage0-report.md` §8; ±5 s window, noise 65–15 s before the boom):

| Launch | Stage 0, µm/s per Pa (0.5–5 / 1–10 / 2–8 Hz) | Here (0.5–5 / 1–10 / 2–20 Hz) |
| --- | --- | --- |
| NROL-179 | 0.36 / 0.86 / 0.95 | 0.36 / 0.86 / 3.18 |
| CSG-3 | below the noise (≤ 0.30) / 1.61 / 0.98 | 0.46 / 1.61 / 2.74 |
| SDA T1TL-A | at most about 0.4–0.5 | < 0.54 / 0.47 ± 0.14 (waveform rule) / 0.91 (waveform rule) |

- **Matches**: 1–10 Hz exactly at all three; NROL-179 at 0.5–5 Hz.
- **CSG-3 at 0.5–5 Hz**: its seismic SNR is 3.8 here, just over the threshold, against
  below it in Stage 0's window.
- **2–8 and 2–20 Hz** are not comparable: the wider band takes in the 10 Hz peak.
- **Overall**: Stage 0's "0.4–1.6, depending on the launch and the band" holds. The spread
  now has a measured cause (band and pulse frequency), and the range at 1–10 Hz is
  0.47–2.25.

**The app's coupling panel** at SDA T1TL-A ("about 900 mPa at 10.85 min, ground below the
seismic noise"):

- **Pressure**: the same, 0.90 Pa at T0 + 650.7 s (10.85 min).
- **Peak rule**: agrees (SNR_v 0.8). The noise minute holds a local burst at T0 + 628.5 s,
  0.1 s before it ends (the first independent check found this too). Ending the minute at
  t_pred − 25 s lowers the noise from 0.55 to 0.24 µm/s; SNR_v then rises to 1.8, still
  below 3.
- **Waveform**: the ground follows the pressure (correlation −0.94), giving 0.47 µm/s per Pa
  and 23.8 nm per Pa, the lowest of the 22. So "below the seismic noise" is right for the
  peaks, but the ground did record the boom.

**The science pages** (`docs/science/air-to-ground.md`, `index.md`): "0.4 to 1.6 at SB.CPSLO,
booms at two launches, depending on the band" is consistent with the 22 launches here. What
to change, and how carefully, is in "For M1".

**Published values** (`literature.md`). Every entry there was logged from its abstract, so
for most the band, the measure (peak or spectral ratio) or the distance is not known. None is
directly comparable with SB.CPSLO's peak v/p at 1–10 Hz; the table says what is known.

| lit. | Source of the sound | Sensors | Band | Measure | Value, µm/s per Pa | Compared with SB.CPSLO |
| --- | --- | --- | --- | --- | --- | --- |
| 28 | not in the log; one Vermont site, summer and winter | not in the log | 5–500 Hz | not stated | about 7 and 6 | not directly comparable (band starts at 5 Hz; measure unknown) |
| 30 | re-entry boom (sample-return capsule), clay playa | co-located microphone and seismometer | not stated | not stated | 7.3 ± 0.2 | not directly comparable (the closest in kind: a sonic boom) |
| 33 | firecrackers and rockets | co-located | not stated | not stated | 1.99–2.74 | not directly comparable |
| 35 | 97 local explosions, granite and sediment | microphones and broadband seismometers at several separations | 1–15 Hz | not stated | none logged | no value to compare |
| 36 | one explosion, 105 regional sites | USArray seismometers; pressure: not in the log | 2–4 Hz | not stated | 0.09–50 | partly: the same band; measure and source differ |

What SB.CPSLO gives in each of those terms, for anyone who later matches a full text:
- Peak v/p, 1–10 Hz: 0.94 (0.47–2.25).
- Spectral |V|/|P| at 2–4 Hz (lit. 36's band): 0.36–0.72, in the lower third of 0.09–50 on
  a log scale.
- Spectral |V|/|P| at 6–12 Hz: 2.2–7.4, the range of lit. 28, 30 and 33, but over the 10 Hz
  peak whose cause is open (§5).
- **Two more points from the literature**:
  - **Frequency**: one site acted as a high-pass filter near 10 Hz (lit. 31); SB.CPSLO
    instead has a peak near 10 Hz.
  - **Separation**: the estimate's uncertainty grows with sensor separation (lit. 35).
    SB.CPSLO's 3.8 m is far below the shortest wavelength used (34 m at 10 Hz at
    0.34 km/s).

## 8. Independent checks (task 6; R7-01)

**First check** (the first session, before R7):

- **Setup**: a subagent was given the method (§3 as it then stood: the boom was the
  *largest* |p| in the search window) and three launches, and wrote its own code and fetched
  its own data.
- **Launches**: NROL-179 (peak rule), SDA T1TL-A (waveform rule), Transporter-9 (then an
  upper bound).
- **Agreement**: every quantity to three figures in all three bands, plus the rumble.
  - NROL-179, 1–10 Hz: v/p 0.860 ± 0.042, u/p 33.7, C 27.6 nm per Pa, correlation −0.930,
    lag −0.04 s, fit SNR 44.9; rumble 1.22.
  - SDA T1TL-A: 0.471, C 23.8, correlation −0.940.
- **What it found**:
  - **Transporter-9's pick was a gust.** The largest |p| in the window (1.65 Pa, 42 s after
    t_pred) had no matching ground motion (correlation +0.11). The boom itself was 1.0 s
    after t_pred (1.48 Pa).
  - **SDA T1TL-A's noise minute ends on a seismic burst** (§7).
- **The fix**: the pick rule became "the first pulse at least 70 % of the largest".
  - Transporter-9 becomes a ratio (0.96 µm/s per Pa, C 30.7, correlation −0.88).
  - Seven other picks moved: three late picks (USSF-62, EarthCARE, Transporter 18) to pulses
    1–4 s after t_pred; four by 1–2 s within the same train (SDA-0A, Bandwagon-2, Pandora,
    NROL-48).
  - The medians barely changed: v/p 0.93 → 0.94, C 30.6 → 30.4.

**Second check** (R7 round). As R7 asked: separate code (ObsPy, NumPy and SciPy directly,
none of the script's functions), the cached raw miniSEED and StationXML only, the final pick
rule, and no access to the script, the CSV or this file's results.

- **Launches**:
  - SWOT and Bandwagon-2 (peak rule);
  - SDA-0A, Transporter-9 and TRACERS (waveform rule only);
  - NROL-48 (upper bound).
  - All three bands: 18 launch-band rows.
- **Agreement** (its numbers against `cpslo-benchmark.csv`):

| Quantity | Largest difference, 1–10 Hz | Other bands |
| --- | --- | --- |
| Status | none (18 of 18 the same) | |
| Pick time | the same, to the CSV's rounding (0.1 s) | the same |
| t_pred | 0.15 s (it used 74.4 km for SB.CPSLO, the script 74.36 km) | the same |
| P, V, U, v/p, u/p | 0.03 % | 0.03 % |
| C | 1.2 % (NROL-48, an upper bound); 0.2 % at the five others | 1.8 % (0.5–5 Hz), 4.3 % (2–20 Hz) |
| Correlation, lag | 0.011; lags identical | 0.047 |
| Noise error of C, fit SNR | 18 % (SDA-0A: fit SNR 5.2 against 6.1; both pass) | 22 % and 45 % |

  Example, Transporter-9 at 1–10 Hz: P 1.484 Pa, v/p 0.9553, C 30.73 against 30.71,
  correlation −0.880 against −0.881, fit SNR 27.7 against 25.6.
- **Why the noise error differs**: the 4 s noise stretches start at slightly different
  samples (t_pred differs by 0.15 s), and the checker also fitted them with the lagged p.
  - It measured how fragile this is: shifting t_pred by 0.1–1 s changes the noise error by
    30–40 %. SDA-0A's fit SNR then runs 5.2–7.5; it always passes.
  - §6's step sweep shows no status changes: at steps of 0.1, 0.5, 1 and 2 s the same 22
    launches pass.
- **What the method text left open** (none changed a status):
  - the near station is picked in counts, and its SNR's noise window was not stated (now in
    §3);
  - |x| or x for the onset (0.1–0.2 s);
  - the distance (now stated);
  - ddof for the noise spread (2 %);
  - the upper bound also given for waveform-rule launches (as the CSV does).
- **Its other finding**: the 0.5–5 Hz Bandwagon-2 case (§5).
- **The limit of both checks**: they test that the text and the code agree, and that the
  code has no hidden step, not the choices themselves. The choices are tested by the sweep
  (§6), the null test on the controls (§3) and the by-eye review. A reviewer looking at the
  boom panels without the ratios (R7-08) has not been done.

## 9. Limits

- **One site, one distance, one kind of signal**: flyback booms at 74 km, 0.4–6.6 Pa.
  - Whether C holds for steeper or stronger waves is untested; the late arrivals (below) are
    a weak hint that it does.
  - C is the 2.5 m-deep seismometer's: the surface accelerometer reads up to ×2 more below
    9 Hz (§5).
- **Calibration is not known**: 7 % is illustrative. HDF's inlet is unknown, and it could
  shape the spectral ratio above a few hertz (§5).
- **Selection**: the thresholds were chosen on these data. The sweep (§6) shows the medians
  do not depend on them, but no held-out launches have been scored yet.
- **The controls**: only 7 with data.
- **Wind**: 8 of 34 launches lose the boom in the pressure noise. The results describe calm
  launches; the 8 are censored.
- **Timing**: the 40 ms matches the metadata only if the datalogger treats both channels
  alike (§1). Which channel's listing is wrong is not known; the absolute timing of each is
  not checked.
- **The rumble** works at only 6 launches. Two outliers (SPHEREx 11.7, a seismic burst in
  the window, correlation −0.28; Starlink 17-45, 3.2, correlation −0.72) show it needs the
  same correlation check as the boom.
- **Late arrival**: a second pressure arrival 120–240 s after the boom at 11 of the 26 LZ-4
  launches with a boom (and at Pandora).
  - Its ground motion follows the pressure at 9 (correlation 0.72–0.89).
  - v/p is 0.99 and 1.36 at the two that pass the peak rule.
  - Its cause is not studied here.
- **An outlier**: Pandora's late arrival (4.9 Pa at T0 + 894 s, 241 s after the predicted
  boom) moved the ground only 3.8 nm per Pa, a tenth of C. A disturbance at the sensor
  rather than a wave is one possibility. Not checked.

## 10. When the microphone data arrive

- **Run the same steps on each microphone–seismometer pair**:
  - the microphone channel in place of HDF, with its response; the group's data cards cut
    off at 0.43 and 0.13 Hz (lit. 16, 20), below the bands here;
  - flyback booms timed as here;
  - ascent booms timed from `tools/research/data/ascent-booms.json`.
  - The script's `load()` and `near_boom()` are the parts to swap.
- **Report C (nm per Pa) and |U|/|P| by frequency alongside v/p in a named band**:
  - SB.CPSLO shows that v/p depends on the band and on each boom's sharpness.
  - Ascent booms at 80–160 km are longer and lower in frequency than SB.CPSLO's flyback
    booms, so their v/p would be lower on the same ground.
- **Check timing first**: fit the lag as here, and compare it with what the metadata
  predict (`cpslo_audit.py`). SB.CPSLO's two channels differ by 40 ms, and a microphone on
  its own clock may differ by more.
- **Separation**:
  - Sample-by-sample fits need the pair much closer than a wavelength (34 m at 10 Hz,
    340 m at 1 Hz at 0.34 km/s).
  - Pairs farther apart can still use peak ratios and spectral ratios at low frequency,
    with separation as a covariate (`research-coupling.md` §5.6).
  - SB.CPSLO is the co-located anchor.
- **What a pair might resolve**:
  - SB.CPSLO's per-launch error is 3–5 % and the observed scatter of its selected booms is
    ±11 %.
  - A site difference of 1.5 times or more would stand out, if other sites scatter alike.
  - The corridor's "2 to 10 times" between low and hill sites (H1) would be within reach.
  - But sensor type and depth alone changed SB.CPSLO's number by up to ×2 (§5): compare
    like sensors.
- **The waveform rule is a candidate**: it more than doubled the usable launches here (8 →
  22), and noisy sites will need it more. Score it on held-out pairs before adopting it.

## 11. Next steps (not done)

- **A held-out test** (R7): freeze the rules as they are now and score the next SB.CPSLO
  LZ-4 launches (and NROL-136 if EarthScope backfills 2026-11-21 to 11-23) without changing
  anything.
- **HDF's inlet**: ask the SB network's operators what inlet it has, and whether the
  datalogger corrects HH?'s time stamps as it states for HDF's (§1).
- **Rain and soil moisture** for the 22 booms (H2):
  - GHCN-Daily at San Luis Obispo;
  - PRISM daily grids;
  - CIMIS hourly at the San Luis Obispo station;
  - SMAP L4 surface moisture (`research-coupling.md` §4.4).
  - Test C against rain in the 3, 7 and 14 days before, with the ±11 % scatter as the null.
- **SB.CPSLO's site**: Vs30 from the USGS California map; the geology under the station.
  Does the H/V peak at 5.2 Hz match a known soft layer?
- **The accelerometer**: why HNZ reads up to ×2 more than HHZ below 9 Hz (depth, mounting or
  calibration). Ambient noise in a quiet hour would compare the two without booms.
- **The seismometer's background at 1–10 Hz** follows the pressure at quiet times (visible
  before several booms in `cpslo-booms.png`). Subtracting −C p could lower the seismic
  noise and recover some upper bounds. Not quantified.
- **The late arrivals** (§9): cause and incidence angle. If they come down steeply,
  comparing their C with the flyback boom's tests whether coupling depends on the apparent
  speed.
- **A blind look** at `cpslo-booms.png` without the ratios (R7-08).

## 12. Reproducing it (R7-01, R7-08)

```
C:\Users\williagp\anaconda3\envs\rocketrumble\python.exe tools/research/cpslo_benchmark.py --offline
C:\Users\williagp\anaconda3\envs\rocketrumble\python.exe tools/research/cpslo_audit.py --offline
sha256sum -c tools/research/data/cpslo-benchmark.sha256
```

- **Why R7's rerun seemed to stall**:
  - The offline run did finish when repeated: 180 s, 0 requests. Its CSV, summary and three
    figures were byte-identical to the committed ones.
  - But it printed nothing until the end (Python buffers output that is not going to a
    terminal), and three quarters of the time went to re-evaluating the same instrument
    response 167 times.
  - R7 most likely stopped it while it was silent.
- **Now**:
  - it prints each launch as it goes;
  - the response is evaluated once per channel: the measurements take about 1 minute
    instead of 3, and all 65 earlier columns are unchanged in all 132 rows.
  - The whole run, with the sweep and the figures, takes about 3 minutes (186 s; the measurements 65 s) s; the audit about 1
    minute.
- **Hashes**:
  - `cpslo-benchmark.sha256` lists SHA-256 for the two CSVs and the four figures. A second
    run reproduced every one of them byte for byte.
  - The CSV header records the date the waveforms were fetched, not the date written, so the
    hash does not change from day to day.
  - The hashes are of the files as the scripts write them, with LF line endings. Git on
    Windows (`core.autocrlf`) may check the CSVs out with CRLF, so check them after a rerun,
    or compare the `.sha256` file in `git diff` after one.
  - The figures' hashes depend on the Matplotlib version. The runs here used Python 3.12.16,
    ObsPy 1.5.2, NumPy 2.5.5, SciPy 1.18.1 and Matplotlib 3.11.2.
- **What moved in this round**:
  - No number in the benchmark CSV changed, and no figure from the first round changed.
  - Added: columns for the pick table, each status's reason and the zero-lag fit; the
    sensitivity CSV; the audit files; two figures.
  - The headline numbers are as before, now with their uncertainty split and swept:
    - C 30.4 nm per Pa (bootstrap 95 % 29.2–31.1);
    - v/p 0.94 µm/s per Pa (95 % 0.86–1.13).
  - The wording changed:
    - "site amplification" is now "a measured peak near 10 Hz";
    - ±11 % is "the observed scatter of the selected 22 booms";
    - the calibration term is labeled illustrative;
    - the literature comparison is marked not directly comparable.

## R7 rerun evidence (2026-12-02)

- `cpslo_benchmark.py --offline` completed in **249 s** (Python 3.12.16, ObsPy 1.5.2,
  NumPy 2.5.5, SciPy 1.18.1, Matplotlib 3.11.2), with **zero requests**. The apparent stall
  in R7 was unflushed progress output: the first launch took 6 s and the whole data pass took
  69 s; the sensitivity recomputation and figure generation accounted for the remaining time.
- The run regenerated all 44 launch rows, sensitivity CSV, and four benchmark figures. The
  SHA-256 values matched `tools/research/data/cpslo-benchmark.sha256`; the reported medians,
  bootstrap intervals and scatter match the tables above (C 30.45 nm/Pa; selected-cohort
  observed scatter 10.7%, rounded to 11%; v/p 0.9428 µm/s/Pa).
- Separate direct ObsPy code, using cached miniSEED and StationXML, full response removal,
  the final first-70%-pulse pick, and a brute-force ±0.25 s displacement fit, reproduced four
  launches. Results below compare independent values to the rounded benchmark CSV:

| Launch | Rule | Pick, s (independent / CSV) | Peak P, Pa (independent / CSV) | C, nm/Pa (independent / CSV) | Lag, s | Correlation |
| --- | --- | --- | --- | --- | --- | --- |
| NROL-85 | Peak | 683.44 / 683.40 | 1.30267 / 1.303 | 26.0678 / 26.07 | -0.040 / -0.040 | -0.94821 / -0.94820 |
| SARah-1 | Waveform only | 670.89 / 670.90 | 2.83704 / 2.837 | 31.2851 / 31.29 | -0.050 / -0.050 | -0.92734 / -0.92730 |
| Transporter-7 | Waveform only | 685.10 / 685.10 | 0.506858 / 0.5069 | 34.2152 / 34.22 | -0.040 / -0.040 | -0.84324 / -0.84320 |
| SDA Tranche 1 Transport Layer A | Waveform only | 650.71 / 650.70 | 0.899856 / 0.8999 | 23.8217 / 23.82 | -0.050 / -0.050 | -0.94024 / -0.94020 |

All four had identical selected picks/statuses; peak pressure differs by at most 0.03% before
CSV rounding, and fitted C by at most 0.02%. The separate subagent's direct-sensitivity
cross-check (which omits full complex response phase) agreed on picks and C within 0.45%,
but its lag differed by 30–50 ms as expected. The full-response recomputation above is the
comparison for timing and lag.

## For M1

Rewritten after R7 (`reviews/R7-codex-benchmark.md`), to match its verdict table. Changes to
files this session may not edit; every number from here is **preliminary**: one station, a
selected sample, thresholds chosen on the same data (now swept, §6).

1. **`docs/science/air-to-ground.md`** (R7: needs qualifier):
   - **The SB.CPSLO bullet**: keep "0.4 to 1.6 µm/s per Pa" or, if it changes, give band,
     sample and status together: "A preliminary benchmark of 22 selected booster booms at
     SB.CPSLO (2022–2026) found the ground's displacement following the pressure at about
     30 nm per pascal (observed scatter of the selected booms ±11 %); peak velocity per pascal
     depends on the band: about 0.4, 0.9 and 2.3 µm/s per Pa at 0.5–5, 1–10 and 2–20 Hz."
   - **The β estimate** (R7: supported): drop it, or restrict it to its assumption. It needs a
     v/p that does not change with frequency, and SB.CPSLO's does.
   - **"One launch proves nothing yet"** (R7: needs qualifier): replace only with the measured
     shape: "the displacement-to-pressure ratio is flat from 1 to 4 Hz and has a peak near
     10 Hz; whether that peak is the ground or the sensors is not yet known." No site
     amplification, no soft layer.
   - **The compliance figure** (R7: supported with qualifier): omit SB.CPSLO, or label it
     "1–10 Hz, 22 selected booms, preliminary".
   - **`cpslo-example.png`** (R7: needs qualifier): only as an example, with the 40 ms shift
     stated in its caption (§1 now explains the shift).
2. **`docs/science/index.md`**: no change until the page above changes; then the same
   wording, with band, sample and "preliminary".
3. **`planning/research-coupling.md`**:
   - **§2** (R7: not supported yet): keep Stage 0's values. Add the benchmark as a separate,
     provisional follow-up (this file).
   - **§5** (R7: needs qualifier): add the waveform fit as a *candidate* detection rule and
     measure, with the conditions R7 names before it becomes the standard: the lag calibrated
     (§1), thresholds swept (§6, done here), and a held-out test (the acoustics group's pairs,
     or later SB.CPSLO launches scored with the rules frozen now).
   - **§6 item 2** (R7: supported with qualifier): "public-data pilot done; not a validated
     method". H2 (rain) still waits.
   - **H3** (R7: not supported): no change. ±11 % is the observed scatter of the selected
     booms, not a prediction error.
   - **H4** (R7: needs qualifier): "exploratory: at SB.CPSLO the waveform fit scatters less
     than peak v/p (±11 % against ×1.41), but the selection and the fit were tuned on the
     same data".
4. **No new decision yet** (R7: needs qualifier). If one is wanted, word it as this
   benchmark's reporting format (C, |U|/|P| by frequency, v/p with its band, both detection
   rules), not a project standard.
5. **`planning/sensors.md`, SB.CPSLO row** (R7: supported): "no data for most of 2026-11-21
   to 11-23; HHZ missing 2023-12-24; one metadata epoch since 2020-01-24 (HDF) and 2017-09-01
   (HH?); surface accelerometer HN? (200 samples/s) at the seismometer's position; HDF and
   HH? on one Kinemetrics Rock datalogger whose StationXML describes the same filters
   differently (§1)". Checked against the station service on 2026-12-02.
6. **The app's coupling panel**: no coherence label (R7: not supported now). Dropped.
7. **CLAUDE.md register and roadmap**: "D8-cpslo-benchmark: done as exploratory work; R7 fix
   round done (reruns, sensitivity, metadata audit, a second independent recomputation); the
   coupling method is not yet validated". Next research step unchanged: rain at SB.CPSLO,
   alongside the independent check of the corridor picks.
8. **For Gus (outreach, optional)**: ask the SB network's operators two questions, as a
   group: what inlet HDF has (ports, hoses, shroud), and whether the datalogger corrects the
   time stamps of HH? for its filter delay, as it states for HDF (the 40 ms, §1).

## Sources

- **Waveforms and station metadata**:
  - network SB, UC Santa Barbara Engineering Seismology Network
    ([doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)), via the EarthScope FDSN services;
  - network CI, Southern California Seismic Network
    ([doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)), via SCEDC (CI.LOC, near-station
    timing at 3 launches).
  - Fetched 2026-12-02; the cache records each request. 00.HNZ was fetched at 12 launches
    for the audit.
- **Launch times**: Launch Library 2 (The Space Devs) and GCAT (J. McDowell,
  planet4589.org/space/gcat, CC-BY 4.0), through `tools/stage0/data/launches.json` (D10).
- **Published coupling values**: `literature.md` entries 16, 20, 26–28, 30, 31, 33, 35, 36,
  as logged there (abstracts).
- **Metadata conventions and processing** (accessed 2026-12-02):
  - FDSN StationXML reference, `Decimation` (Delay, Correction):
    https://docs.fdsn.org/projects/stationxml/en/latest/reference.html
  - ObsPy 1.5.2, `obspy/core/inventory/response.py` and its bundled evalresp
    (`calc_fctns.c`: symmetric FIRs evaluated as zero phase; asymmetric ones shifted by
    Correction unless the estimated-delay option is set, which ObsPy does not set).
- **Sensors** (accessed 2026-12-02):
  - Kinemetrics MBB-2 datasheet (750 V per m/s "trimmed to ± 0.5 %"):
    https://kinemetrics.com/wp-content/uploads/2017/04/datasheet-mini-broadband-seismometer-mbb2-kinemetrics.pdf
  - Metrozet MBB-2 manual, Rev 2.00, 2016 (± 2 %):
    https://kinemetrics.com/wp-content/uploads/2017/04/manual-mini-broadband-seismometer-mbb2-kinemetrics-metrozet.pdf
  - Hyperion IFS-3000 series: https://hyperiontg.com/products/ifs-3k (shrouding as an
    option; no tolerance published)
  - Sandia (2021), comparison of infrasound wind-noise reduction systems (Hyperion four-port
    hose shroud and high-frequency shroud):
    https://sandia.gov/research/publications/details/comparison-of-infrasound-wind-noise-reduction-systems-for-use-in-temporary-2021-08-01
  - EarthScope station page for SB.CPSLO ("Cal Poly SLO Orange Orchard"; no installation
    details): https://ds.iris.edu/mda/SB/CPSLO

## Appendix: every boom

![Thirty-four small panels, one per launch with data from 2020-11-21 to 2026-10-10, each
showing pressure (blue) and scaled ground displacement (red) over plus or minus 5 s
around the pressure peak at 1-10 Hz. In most panels the two curves overlap closely in the
shaded plus or minus 2 s; in a few (for example 2024-03-04, 2025-01-14, 2025-09-22 and
2026-10-01) the ground motion is much noisier than the pressure. Each panel is labeled with
the pressure peak, the correlation and the ratio or its status.](img/research/cpslo-booms.png)

*Every launch with data (34), for checking by eye (§3 item 11), 1–10 Hz: pressure p (HDF,
blue) and ground displacement −u ÷ 30 nm per Pa (HHZ, red), time in s from the pressure
peak; shaded: the ±2 s of the waveform fit. Lower left: the pressure peak and the
correlation of u and p. Lower right: v/p in µm/s per Pa by the peak rule; "w": by the
waveform rule; "<": an upper bound; "no boom": no boom above HDF's noise (censored). Data:
network SB (doi:10.7914/SN/SB) via EarthScope.*
