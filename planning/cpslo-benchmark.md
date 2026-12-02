# SB.CPSLO: an open benchmark for air-to-ground coupling (D11, D16)

Session D8-cpslo-benchmark, 2026-12-02. R4's priority 4 (`reviews/R4-codex-project.md`):
test the coupling method (`research-coupling.md` §5) on public data before the BYU acoustics
group's microphone records arrive. SB.CPSLO (Cal Poly San Luis Obispo) has a pressure sensor
(HDF) and a seismometer (HH?) 4 m apart, 74 km from LZ-4: the only open co-located pair near
Vandenberg (`corridor-check.md`).

- Script: `tools/research/cpslo_benchmark.py` (re-runnable; downloads cached in the
  git-ignored `tools/research/.cache/http`; `--offline` reruns from the cache, 0 requests).
- Table: `tools/research/data/cpslo-benchmark.csv`, one row per launch and band (44 launches ×
  3 bands, 65 columns, each defined in §3).
- Figures: [`img/research/cpslo-benchmark.png`](img/research/cpslo-benchmark.png) (the
  benchmark), [`img/research/cpslo-booms.png`](img/research/cpslo-booms.png) (every boom, for
  checking by eye), [`img/research/cpslo-example.png`](img/research/cpslo-example.png) (one boom
  in detail).

## In short

- **Launches.** 36 Vandenberg launches landed a booster on LZ-4 since HDF began (2020-01-24).
  34 have data. In 1–10 Hz the boom stands above the pressure noise at 26. The ground motion
  gives a ratio at 22 and an upper bound at 4. Eight droneship launches are the controls; the
  seven with data show no boom.
- **The ground's displacement follows the pressure.** Over the ±2 s around each boom, the
  vertical displacement u fits u = −C p with correlation 0.77–0.95 (median 0.90):
  **C = 30.4 nm per Pa** (median of 22 booms, 2022–2026; middle 68 % of launches 26.6–32.2).
  Random error per launch is 3 %; the sensors' calibration adds an assumed 7 %. The launches
  scatter by ±11 %, and nothing measured explains it (date, boom size, noise, time of day).
- **Velocity per pascal (the Stage 0 and app measure).** Peak v / peak p in 1–10 Hz:
  **median 0.94 µm/s per Pa** (68 % interval of the median 0.90–1.02; launches 0.47–2.25,
  scatter ×1.4). Counting only booms that pass the peak rule, as Stage 0 and the app do, gives
  1.18: the rule keeps the larger ratios.
- **It depends on the band**: median 0.44 at 0.5–5 Hz, 0.94 at 1–10 Hz, 2.3 at 2–20 Hz.
  Because displacement follows pressure, velocity per pascal grows with frequency (∝ f below
  4 Hz). From 4 to 12 Hz the site amplifies up to about four times (111 nm per Pa near
  10 Hz), and above that the response falls. Between launches v/p follows each boom's
  dominant frequency (Spearman ρ = 0.76 at 1–10 Hz, 0.96 at 0.5–5 Hz). Use C, or v/p in a
  named band, never one v/p for the site.
- **The launch rumble gives the same coupling**: 1.18 µm/s per Pa and 34.6 nm per Pa (RMS) at
  the 6 launches where it is clear and coherent.
- **Earlier numbers**: Stage 0's NROL-179 and CSG-3 values are reproduced exactly at 1–10 Hz.
  SB.CPSLO sits below the published 2–7 µm/s per Pa for booms and blasts. Those used higher
  bands, and SB.CPSLO's own spectral ratio reaches 2–7 at 6–12 Hz.
- **Independent check**: a subagent, given only the method text, reproduced three launches
  to three figures. It also found a picking flaw, now fixed (§8).

## 1. Station and sensors (task 3)

From EarthScope's station service and the StationXML at each launch (2026-12-02):

| Channel | Sensor | Since | Depth | Sensitivity | Response over the bands |
| --- | --- | --- | --- | --- | --- |
| 00.HDF, 100 samples/s | Hyperion IFS3111, Kinemetrics Rock datalogger ("causal" filters) | 2020-01-24 | surface | 12 121.7 counts per Pa at 0.4 Hz | within 0.3 % of flat, 0.3–25 Hz |
| 01.HHZ, HHN, HHE, 100 samples/s | Metrozet MBB-2 broadband | 2017-09-01 | 2.5 m | 3.1507 × 10⁸ counts per m/s | within 0.2 % (0.5–5 Hz), 0.7 % (1–10), 3.1 % (2–20) |

- **One epoch per channel, no changes**: the metadata list one epoch for each channel, and the
  sensitivities are the same at all 34 launches (columns `hdf_counts_per_pa`,
  `hhz_counts_per_m_s`). Also present: HN? accelerometers, BH? and LH? copies, and LDF
  (1 sample/s pressure).
- **Placement**: the two sensors are 3.8 m apart horizontally (HDF at 35.3021, −120.6672;
  seismometer at 35.302109, −120.66716).
- **What the metadata cannot show**: whether HDF has a wind-noise filter on its inlet (porous
  hose or ports). One that cut high frequencies would bias pressure above a few hertz.
- **Timing**: the two channels list different digital-filter delays (HDF: causal filters,
  0.107 s in total, marked as corrected; HH?: linear-phase filters, 0.069 s, correction 0).
  The waveform fits find the ground 0.03–0.05 s *ahead* of the pressure at every launch
  (median 40 ms). That is most likely this timing convention, not physics: an air wave
  crosses 3.8 m in 0.01 s. It does not affect peaks taken within ±2 s, but it must be removed
  before comparing waveforms sample by sample (`cpslo-example.png` shifts it).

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

This is the text the independent check worked from (§8), with the fix it led to.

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
   - On that station: 1–10 Hz, the largest |x| between T0 + 380 and 760 s. The onset is the
     first sample within the 20 s before that peak above 20 % of it.
   - t_pred = onset + (74.4 km − d_near) / 0.34 km/s, distances from LZ-4 (the boom-marker
     speed, D13). t_pred runs from T0 + 640 to 745 s.
3. **The boom on HDF.**
   - Search t_pred − 20 s to + 60 s. The boom is the first pulse at least 70 % as large as the
     largest |p| there: the largest |p| within ±1 s of the first sample to reach 70 %. At
     74 km the boom is a train of pulses, and on windy days the largest |p| can be a late
     gust (§8).
   - Other bands take the largest |p| within ±1 s of the 1–10 Hz pick.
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
   - **Waveform rule** (new): fit u(t) = −C p(t − lag) by least squares over the ±2 s
     window, for lags up to ±0.25 s at the largest |correlation|. Fit the same p against 4 s
     stretches of the seismometer's noise minute (every 2 s, zero lag). The spread of those
     C values is the noise error of C. The rule passes if C is at least 5 times that spread
     and the correlation is −0.7 or below (the ground goes down when the pressure rises).
   - Why a second rule: SB.CPSLO's seismometer has local bursts (start-notes), and when one
     falls in the noise minute, P99.5 rises above the boom's ground motion even when the
     waveforms match (SDA T1TL-A: SNR_v 0.8, correlation −0.94).
   - Null test: at the 7 droneship controls, the fit of the pressure in the boom window
     gives correlations −0.43 to +0.32 and fit SNR 1–4. None would pass.
7. **Status and numbers.**
   - "no boom on HDF" if SNR_p < 3; else "ratio" (peak rule); else "ratio (waveform)"; else
     "upper bound".
   - Ratios: v/p = V/P (µm/s per Pa), u/p = U/P (nm per Pa), C (nm per Pa).
   - Random error: v/p × √((RMS_v/V)² + (RMS_p/P)²). For C, the noise spread above.
   - Calibration: an assumed 7 % (5 % per sensor; no field calibration is published), shared
     by all launches and kept separate.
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
11. **By eye.** All 34 launches with data were checked in `cpslo-booms.png`; none excluded
    (the `EYE` table in the script records notes and exclusions).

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

| Measure, 1–10 Hz | n | Median (68 % interval of the median) | Middle 68 % of launches | Range | Scatter |
| --- | --- | --- | --- | --- | --- |
| C, waveform fit, nm per Pa | 22 | **30.4** (29.4–30.7) | 26.6–32.2 | 23.1–35.9 | ±11 % |
| u/p, peaks, nm per Pa | 22 | 34.8 (33.9–35.3) | 32.1–40.6 | 24.3–46.3 | ±16 % |
| v/p, peaks, µm/s per Pa | 22 | **0.94** (0.90–1.02) | 0.77–1.42 | 0.47–2.25 | ×1.41 |
| v/p, peak rule only | 8 | 1.18 (1.01–1.41) | 0.87–1.61 | 0.80–2.25 | ×1.42 |
| v/p, 5 s RMS | 16 | 0.90 (0.79–1.08) | 0.65–1.22 | 0.19–1.57 | ×1.64 |
| −correlation of u and p | 22 | 0.90 | 0.85–0.94 | 0.77–0.95 | |
| Dominant frequency, Hz | 22 | 3.3 | 2.5–4.7 | 2.1–5.6 | |
| Horizontal / vertical speed | 22 | 1.9 | | 0.9–3.6 | |

Median random error per launch: C 3 %, v/p 11 %. "Scatter" is the standard deviation of
log₁₀ between launches, written as a factor or a percentage.

**Upper bounds.** The 4 at 1–10 Hz (USSF-62 < 14.4, Transporter-12 < 7.0, Transporter-13
< 3.6, NROL-48 < 12.5) all lie above the measured range, so they constrain nothing. Their
seismic noise was 1.2–10 µm/s, 2 to 17 times the median at the measured launches (0.60). The
waveform rule
recovered the low ratios that the peak rule misses: with the peak rule alone the median is
1.18, 25 % high (the censoring R4 P-18 warned about).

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

## 5. Does the ratio depend on the band? Yes (task 2)

| Band | Ratios (peak + waveform rule) | v/p median (range), µm/s per Pa | C, nm per Pa | v/p ÷ (2π f) | −correlation |
| --- | --- | --- | --- | --- | --- |
| 0.5–5 Hz | 15 (13 + 2) | 0.44 (0.27–0.86) | 29.1 | 31.9 | 0.92 |
| 1–10 Hz | 22 (8 + 14) | 0.94 (0.47–2.25) | 30.4 | 48.2 | 0.90 |
| 2–20 Hz | 18 (9 + 9) | 2.3 (0.91–57) | 31.5 | 61.1 | 0.74 |

- **The displacement fit C is nearly the same in every band (29–32 nm per Pa).** v/p doubles
  from band to band, as it must if u = −C p: then v = −C dp/dt, and v/p = 2πf C for a pulse
  of frequency f. `cpslo-example.png` shows it at NROL-179: −u ÷ 28 nm/Pa lies on p
  (correlation 0.93), and v lies on −C dp/dt (0.78) once the 40 ms timing offset is removed.
- **The spectral ratio** (22 booms, panel f):
  - **Up to 4 Hz**: |U|/|P| is flat, 25–33 nm per Pa (median 27.9 over 1–4 Hz); |V|/|P|
    rises as f^0.98.
  - **4–12 Hz**: it rises to 111 nm per Pa at 10.4 Hz, then falls to 35 at 15 Hz and 14 at
    21 Hz.
  - **Why the bands differ**: that hump is why v/p ÷ 2πf grows from 32 to 61 nm per Pa
    between the low and high bands, and why the 2–20 Hz ratios scatter most (×2.5).
- **Our reading** (not tested): a ground whose displacement follows the local pressure, with
  a resonance near 10 Hz, behaves like a soft surface layer a few meters thick over stiffer
  ground (lit. 26: the transfer function's peaks follow soil layers 1–2 m deep; lit. 27:
  coupling in a thin low-velocity layer). A uniform half-space, the model on the science
  page, predicts the opposite: v/p the same at every frequency and u/p ∝ 1/f.
- **For the method**: a peak v/p means little without its band and the pulse's frequency.
  C (or |U|/|P| by frequency) is the measure to carry between sites.

## 6. Spread across launches and what it tracks (task 5)

Spearman correlations over the 22 booms at 1–10 Hz (ρ, p):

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
- **C** varies ±11 % between launches, four times its random error (3 %), and tracks none
  of the above. There is no trend over the four years and no dependence on boom size, so the
  response is linear from 0.4 to 6.6 Pa.
- **The ±11 % is the room left for the ground's state** (rain, soil moisture: H2), or for
  each boom's spectrum within the band. Testing it against rain is the next step (§10), not
  done here.

## 7. Comparison with earlier numbers and the literature (task 4)

**Stage 0** (`stage0-report.md` §8; ±5 s window, noise 65–15 s before the boom):

| Launch | Stage 0, µm/s per Pa (0.5–5 / 1–10 / 2–8 Hz) | Here (0.5–5 / 1–10 / 2–20 Hz) |
| --- | --- | --- |
| NROL-179 | 0.36 / 0.86 / 0.95 | 0.36 / 0.86 / 3.18 |
| CSG-3 | below the noise (≤ 0.30) / 1.61 / 0.98 | 0.46 / 1.61 / 2.74 |
| SDA T1TL-A | at most about 0.4–0.5 | < 0.54 / 0.47 ± 0.14 (waveform rule) / 0.91 (waveform rule) |

- **Matches**: 1–10 Hz exactly at all three; NROL-179 at 0.5–5 Hz.
- **CSG-3 at 0.5–5 Hz**: its seismic SNR is 3.8 here, just over the threshold, against
  below it in Stage 0's window.
- **2–8 and 2–20 Hz** are not comparable: the wider band takes in the 10 Hz hump.
- **Overall**: Stage 0's "0.4–1.6, depending on the launch and the band" holds. The spread
  is now explained (band and pulse frequency), and the range at 1–10 Hz is 0.47–2.25.

**The app's coupling panel** at SDA T1TL-A ("about 900 mPa at 10.85 min, ground below the
seismic noise"):

- **Pressure**: the same, 0.90 Pa at T0 + 650.7 s (10.85 min).
- **Peak rule**: agrees (SNR_v 0.8). The noise minute holds a local burst at T0 + 628.5 s,
  0.1 s before it ends (the independent check found this too). Ending the minute at
  t_pred − 25 s lowers the noise from 0.55 to 0.24 µm/s; SNR_v then rises to 1.8, still
  below 3.
- **Waveform**: the ground follows the pressure (correlation −0.94), giving 0.47 µm/s per Pa
  and 23.8 nm per Pa, the lowest of the 22. So "below the seismic noise" is right for the
  peaks, but the ground did record the boom.

**The science pages** (`docs/science/air-to-ground.md`, `index.md`): "0.4 to 1.6 at SB.CPSLO,
booms at two launches, depending on the band" is consistent but now has 22 launches behind
it, and a cause. Two statements need changing ("For M1").

**Published values** (`literature.md`; every value there is from an abstract, not full
text, and the log does not say whether each is a peak or a spectral ratio):

- **Booms and blasts, 2 to 7.3 µm/s per Pa**:
  - lit. 28: about 7 and 6, at 5–500 Hz, one Vermont site, summer and snow;
  - lit. 30: 7.3 ± 0.2, a re-entry boom on a clay playa, co-located sensors;
  - lit. 33: 1.99–2.74, firecrackers and rockets.
- **One blast at 105 sites, 0.09 to 50 at 2–4 Hz**: high on alluvium, low on weathered
  bedrock (lit. 36).
- **Where SB.CPSLO falls**: 0.94 at 1–10 Hz, below the 2–7 of lit. 28, 30 and 33, which
  used higher or unstated bands. At matching frequencies SB.CPSLO's own spectral ratio is
  2.2–7.4 µm/s per Pa from 6 to 12 Hz, inside that range. At lit. 36's 2–4 Hz, SB.CPSLO's
  spectral ratio is 0.36–0.72: lower third of that range on a log scale.
- **For the method**: comparisons need matched bands.
- **Frequency**: one site acted as a high-pass filter near 10 Hz (lit. 31); SB.CPSLO
  instead peaks near 10 Hz.
- **Separation**: the estimate's uncertainty grows with sensor separation (lit. 35).
  SB.CPSLO's 3.8 m is far below the shortest wavelength used (34 m at 10 Hz at
  0.34 km/s).

## 8. Independent check (task 6)

A subagent was given the method (§3 as it then stood: the boom was the *largest* |p| in the
search window) and three launches, and wrote its own code and fetched its own data.

- **Launches**: NROL-179 (peak rule), SDA T1TL-A (waveform rule), Transporter-9 (upper
  bound).
- **Agreement**: it reproduced every quantity to three figures in all three bands, plus the
  rumble. Examples:
  - NROL-179, 1–10 Hz: v/p 0.860 ± 0.042, u/p 33.7, C 27.6 nm per Pa, correlation −0.930,
    lag −0.04 s, fit SNR 44.9; rumble 1.22.
  - SDA T1TL-A: 0.471, C 23.8, correlation −0.940, waveform rule.
  - The upper bounds also matched.
- **What it found**:
  - **Transporter-9's pick was a gust.** The largest |p| in the window (1.65 Pa, 42 s after
    t_pred) had no matching ground motion (correlation +0.11). The boom itself was 1.0 s
    after t_pred (1.48 Pa). The pick rule is now "the first pulse at least 70 % of the
    largest".
  - **SDA T1TL-A's noise minute ends on a seismic burst** (§7).
- **The fix**: Transporter-9 becomes a ratio (0.96 µm/s per Pa, C 30.7, correlation
  −0.88). Seven other picks moved:
  - three late picks (USSF-62, EarthCARE, Transporter 18) to pulses 1–4 s after t_pred;
    EarthCARE and Transporter 18 then fall below the pressure threshold;
  - four by 1–2 s within the same train (SDA-0A, Bandwagon-2, Pandora, NROL-48).
    Bandwagon-2's v/p rises from 1.73 to 2.25 on a smaller pulse, while its C barely moves
    (31 → 29): another sign that C is the steadier measure.
  - The medians barely change: v/p 0.93 → 0.94, C 30.6 → 30.4.
- **Its other notes** (ObsPy's default taper inside `remove_response`, which ends of a
  window are included, ddof) change nothing beyond 0.1 % and 2 %.
- **The limit of the check**: it tests that the text and the code agree and that the code
  has no hidden step, not the choices themselves. Those are tested by the window
  sensitivity (§3), the null test on the controls (§3) and the by-eye review.

## 9. Limits

- **One site, one distance, one kind of signal**: flyback booms at 74 km, 0.4–6.6 Pa. Whether
  C holds for steeper or stronger waves is untested. Late arrivals, below, are a weak hint
  that it does.
- **Calibration is nominal**: 7 % is an assumption. Whether HDF has an inlet filter is
  unknown; one that cut high frequencies would bias the spectral ratio above a few hertz.
- **The pick rule's choices** (window −20 to +60 s, 70 %, near-station timing) were tuned
  on these data. They pick within ±10 s of t_pred at 15 of 22 booms; the rest are later
  pulses of the same train (all with correlation ≤ −0.77).
- **The waveform rule's thresholds** (fit SNR 5, correlation −0.7) are our choice. The
  controls support them, but only 7 of them.
- **Wind**: 8 of 34 launches lose the boom in the pressure noise. Results describe calm
  launches.
- **The timing offset** (40 ms) is not explained.
- **The rumble** works at only 6 launches. Two outliers (SPHEREx 11.7, a seismic burst in
  the window, correlation −0.28; Starlink 17-45, 3.2, correlation −0.72) show it needs the
  same correlation check as the boom.
- **Late arrival**: a second pressure arrival 120–240 s after the boom at 11 of the 26 LZ-4
  launches with a boom (and at Pandora). Its ground motion follows the pressure at 9
  (correlation 0.72–0.89); v/p is 0.99 and 1.36 at the two that pass the peak rule. Its cause
  is not studied here.
- **An outlier**: Pandora's late arrival (4.9 Pa at T0 + 894 s, 241 s after the predicted
  boom) moved the ground only 3.8 nm per Pa, a tenth of C. A disturbance at the sensor rather than a wave is
  one possibility. Not checked.

## 10. When the microphone data arrive

- **Run the same steps on each microphone–seismometer pair**:
  - the microphone channel in place of HDF, with its response; the group's data cards cut
    off at 0.43 and 0.13 Hz (lit. 16, 20), below the bands here;
  - flyback booms timed as here;
  - ascent booms timed from `tools/research/data/ascent-booms.json`.
  - The script's `load()` and `near_boom()` are the parts to swap.
- **Report C (nm per Pa) and |U|/|P| by frequency, not one v/p**:
  - SB.CPSLO shows that v/p depends on the band and on each boom's sharpness.
  - Ascent booms at 80–160 km are longer and lower in frequency than SB.CPSLO's flyback
    booms, so their v/p would be lower on the same ground.
- **Check timing first**: fit the lag as here. SB.CPSLO's two channels differ by 40 ms, and
  a microphone on its own clock may differ by more.
- **Separation**:
  - Sample-by-sample fits need the pair much closer than a wavelength (34 m at 10 Hz,
    340 m at 1 Hz at 0.34 km/s).
  - Pairs farther apart can still use peak ratios and spectral ratios at low frequency,
    with separation as a covariate (`research-coupling.md` §5.6).
  - SB.CPSLO is the co-located anchor.
- **What a pair can resolve**: SB.CPSLO's per-launch error is 3 % and its launch-to-launch
  scatter ±11 %, so a site difference of 1.5 times or more stands out. The corridor's "2 to
  10 times" between low and hill sites (H1) is well within reach once pressure is measured.
- **Use the waveform rule at the pairs**: it doubled the usable launches here (8 → 22),
  and noisy sites will need it more.

## 11. Next steps (not done)

- **Rain and soil moisture** for the 22 booms (H2):
  - GHCN-Daily at San Luis Obispo;
  - PRISM daily grids;
  - CIMIS hourly at the San Luis Obispo station;
  - SMAP L4 surface moisture (`research-coupling.md` §4.4).
  - Test C against rain in the 3, 7 and 14 days before, with the ±11 % scatter as the null.
- **SB.CPSLO's site**: Vs30 from the USGS California map; the geology under the station. Do
  they fit a soft layer resonant near 10 Hz?
- **Ask the SB network's operators** what inlet HDF uses and whether the two dataloggers'
  timing differs (the 40 ms).
- **Re-run when EarthScope backfills 2026-11-21 to 11-23** (NROL-136); the script picks it
  up.
- **The seismometer's background at 1–10 Hz** follows the pressure at quiet times (visible
  before several booms in `cpslo-booms.png`). Subtracting −C p could lower the seismic
  noise and recover some upper bounds. Not quantified.
- **The late arrivals** (§9): cause and incidence angle. If they come down steeply,
  comparing their C with the flyback boom's tests whether coupling depends on the apparent
  speed, as a half-space predicts, or not, as a thin layer predicts.

## For M1

Proposed changes to files this session may not edit:

1. **`docs/science/air-to-ground.md`**:
   - **"In short" and the SB.CPSLO bullet**, new wording: "At SB.CPSLO, 22 booster booms
     (2022–2026) moved the ground down about 30 nm for each pascal of overpressure (±11 %
     between launches). In velocity that is about 0.9 µm/s per Pa at 1–10 Hz, 0.4 at
     0.5–5 Hz and 2.3 at 2–20 Hz: velocity per pascal grows with frequency."
   - **The β estimate** ("SB.CPSLO's 0.4 to 1.6 needs 440 to 640 m/s"): drop or caveat it. It
     assumes a flat v/p, which SB.CPSLO does not have.
   - **"As if shorter waves felt softer ground. One launch proves nothing yet."**: replace
     with §5's result. Below 4 Hz displacement follows pressure; 4–12 Hz is amplified up to
     four times; mark the soft-layer reading as ours.
   - **The compliance figure's SB.CPSLO band**: 0.47–2.25 (1–10 Hz, 22 booms), or drop it,
     since a band-dependent site does not belong on a flat-in-frequency plot.
   - **Consider `cpslo-example.png`** (regenerated by `tools/figures/` under D17) as a
     figure.
2. **`docs/science/index.md`**, lines 7 and 58: the same numbers. "0.4 to 1.6 µm/s per Pa
   (two launches)" becomes "about 0.9 µm/s per Pa at 1–10 Hz, about 30 nm per Pa
   (22 booms)".
3. **`planning/research-coupling.md`**:
   - **§2**: Stage 0's numbers become this benchmark's.
   - **§5**: add the waveform fit (u = −C p, noise-fit SNR, correlation) as the detection
     rule and measure for co-located pairs. Report C and |U|/|P|; fit the timing lag first;
     use the "first pulse ≥ 70 %" pick.
   - **§6 item 2**: done in first form; H2 waits for rain.
   - **H3**: the factor-2 threshold can be ±11 % at SB.CPSLO.
   - **H4**: supported at SB.CPSLO. The waveform fit scatters ±11 %, peak v/p ×1.41.
4. **A decision (next free number)**: "Coupling is reported as displacement per pascal from a
   waveform fit (C, nm per Pa) and as |U|/|P| by frequency. v/p is given only with its band.
   Detection by the peak rule or the waveform rule, both reported."
5. **`planning/sensors.md`**, SB.CPSLO row: add "no data for most of 2026-11-21 to 11-23;
   HHZ missing 2023-12-24; sensors unchanged since 2020-01-24 (HDF) and 2017-09-01 (HH?)".
6. **The app's coupling panel** (later, D16 postpones new features): add the correlation of
   −u and p as a second test, so a boom like SDA T1TL-A's reads "recorded, coherent" rather
   than only "below the seismic noise".
7. **CLAUDE.md register and roadmap**: D8-cpslo-benchmark done; next research step from §11
   (rain at SB.CPSLO), alongside the independent check of the corridor picks.

## Sources

- **Waveforms and station metadata**: network SB, UC Santa Barbara Engineering Seismology
  Network ([doi:10.7914/SN/SB](https://doi.org/10.7914/SN/SB)), via the EarthScope FDSN
  services; network CI, Southern California Seismic Network
  ([doi:10.7914/SN/CI](https://doi.org/10.7914/SN/CI)), via SCEDC (CI.LOC, near-station
  timing at 3 launches). Fetched 2026-12-02; the cache records each request.
- **Launch times**: Launch Library 2 (The Space Devs) and GCAT (J. McDowell,
  planet4589.org/space/gcat, CC-BY 4.0), through `tools/stage0/data/launches.json` (D10).
- **Published coupling values**: `literature.md` entries 3, 26–28, 30, 31, 33, 35, 36, as
  logged there (abstracts).
