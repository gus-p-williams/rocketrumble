# R7-codex-benchmark

**Verdict:** The benchmark is a useful exploratory SB.CPSLO case study, but its current numerical and causal claims are not ready to replace Stage 0 or support an outside proposal as settled results. The displacement fit and band-limited velocity ratios are plausible, while selection, response/timing validation, and the lack of an independent reproduction leave material uncertainty. Publish only as preliminary, station-specific measurements with the stated band, selection rule, and limitations.

## Findings

### R7-01 — must-fix: no independent reproduction or successful rerun

**Evidence:** I read the method, script, CSV header/sample rows, and reported outcomes. I started the requested `python cpslo_benchmark.py --offline` command, but it did not complete with a report during this review and I stopped it. I did not independently recompute three launches. The claimed prior subagent reproduction is not a substitute for this review: the report says it used the earlier largest-pressure pick, which was subsequently changed to the first pulse reaching 70%.

**Suggested fix:** Before using the values externally, finish an offline rerun and compare CSV/statistics/figures with committed outputs, then independently process at least three launches from cached raw data and inventory using separate code. Record exact launch IDs, response units, filter, windows, and differences. Do not call the numbers independently verified meanwhile.

### R7-02 — must-fix: selection and thresholds are evaluated on the same sample

**Evidence:** The 22-boom cohort is the result of the pressure SNR threshold and the waveform/peak ground-detection rules applied to the same 34 launches. Eight are labeled “no boom on HDF”; 14 of the 22 pass only the waveform rule. The 30.4 nm/Pa median and ±11% launch scatter are conditional on passing this selection. The 70% pick and fit thresholds are specified but no leave-one-out, threshold sweep, or held-out threshold assessment is reported. The 7 controls are a small null sample.

**Suggested fix:** Report sensitivity analyses across pressure SNR, 70% pulse, fit-SNR, correlation and lag limits; show the per-launch median/scatter for each; bootstrap launches (not samples) and leave-one-launch-out. Call ±11% the observed selected-cohort scatter, not a prediction interval or general site variability. Keep the 8 wind/no-boom cases as censored/unavailable, not evidence of absent coupling.

### R7-03 — must-fix: 10 Hz peak cannot yet be assigned to site amplification

**Evidence:** The benchmark reports StationXML response flatness for HDF and HHZ over the band (HDF within 0.3% from 0.3–25 Hz; HHZ within 0.7% from 1–10 Hz and 3.1% from 2–20 Hz), and gives sensor models and nominal response sensitivities. This reduces concern about the *documented electronic response*, but the review materials provide no independently inspected pole-zero/response plots, instrument/datalogger anti-alias details, or physical HDF inlet/wind-filter characterization. The pressure sensor and seismometer are separate installations, so an unmodeled response or inlet transfer function can shape their ratio. One station pair cannot distinguish a ground resonance from a sensor/install transfer effect.

**Suggested fix:** Remove “site amplification” as a conclusion; describe a measured spectral-ratio peak near 10 Hz and decline above roughly 12–15 Hz. Attribute it to site response only as a hypothesis. Inspect full StationXML poles/zeros and stages, logger decimation/anti-alias response, and HDF inlet configuration; compare with an independently calibrated colocated pressure sensor or a second station/installation. A sensor swap or colocated reference measurement would separate instrument transfer from site transfer.

### R7-04 — should-fix: response removal and sign need reproducible audit

**Evidence:** The script description specifies full response removal with pre-filter 0.05, 0.1, 40, 45 Hz, no water level, yielding Pa and m/s; displacement is integrated before band-pass. This is reasonable for 100 Hz data, but the report does not provide an independent stage-by-stage audit or a clear numeric consistency check from counts to Pa and counts to m/s. The fitted equation is `u = -C p`, consistent with positive overpressure pushing the ground down under the chosen vertical polarity only if HHZ polarity/orientation is confirmed. The CSV values alone do not establish that polarity convention.

**Suggested fix:** Include the exact ObsPy calls/options and a response plot or stage table; verify sensitivities with evaluated response at band frequencies and state pressure polarity/HHZ orientation. Show a raw-count-to-physical-unit spot check and document whether the reported `u/p` is absolute peak ratio while `C` is a signed regression coefficient.

### R7-05 — should-fix: 40 ms lag is not resolved as metadata convention

**Evidence:** The report lists HDF delay 0.107 s “marked as corrected” and HH? delay 0.069 s with correction 0, while fitted ground leads pressure by 30–50 ms. Difference of listed delays is 38 ms, consistent in scale with the fit lag, but the report does not establish whether response removal applies those corrections, whether timestamps are corrected, or whether the values are channel delay versus group delay. Thus a metadata explanation is plausible, not demonstrated. A 40 ms shift has limited impact on broad 1–10 Hz peak ratios but can materially alter samplewise fit and spectral phase; magnitude spectra are less sensitive to a constant shift.

**Suggested fix:** Validate with a known timing source or a calibration pulse and inspect raw and response-corrected traces. State the applied lag correction, rerun fit with/without it and report change in C and correlation. Keep phase/coherence claims qualified until resolved.

### R7-06 — should-fix: uncertainty statement is incomplete

**Evidence:** The benchmark gives 3% median random fit error and assumes 7% calibration (5% per sensor), while the 11% scatter is across selected launches. Shared calibration errors are correlated across launches and should not be added as independent launch scatter. Calibration uncertainties, response uncertainty, timing, selection, launch-time/pick uncertainty, and site/installation variability are not fully propagated. A median’s 68% interval is not the same quantity as individual-launch uncertainty.

**Suggested fix:** Separate per-event fit/noise uncertainty, common calibration systematic, and observed between-event spread. Justify the 5% sensor assumptions with calibration documentation or label them illustrative. Give a bootstrap interval for the median and report individual-event uncertainty separately.

### R7-07 — should-fix: published comparison is not demonstrated like-for-like

**Evidence:** `literature.md` and the benchmark state published 2–7 µm/s/Pa values are drawn from abstracts, often without full-text details on peak versus spectral ratio, frequency band, distance, event/source, or response processing. Comparing those directly with SB.CPSLO's 1–10 Hz peak ratio (0.94) is not quantitatively controlled. The report itself notes that SB.CPSLO spectral ratios reach 2–7 in 6–12 Hz.

**Suggested fix:** Present the literature range as contextual only, not evidence SB.CPSLO is low. For each comparator, extract source type, distance, band, peak/RMS/spectral definition, and sensor method from full text; otherwise explicitly mark “not directly comparable.”

### R7-08 — minor: figures and checked artifacts do not establish reproducibility

**Evidence:** The three PNGs are present and timestamped on the review date, but no image-level review or regenerated-versus-committed comparison was completed. Reported methods say the by-eye check retained all 34 launches; selection decisions remain subjective.

**Suggested fix:** Version the pick table and objective exclusion criteria; record deterministic output hashes or summary diffs for reruns. Have a reviewer inspect the boom panels blind to fitted ratios.

## “For M1” decisions

| Proposed item | Verdict | Reason / qualification |
|---|---|---|
| Air-to-ground page: 30 nm/Pa, ±11%, 0.9 µm/s/Pa at 1–10 Hz and other band values | **Needs qualifier** | State “selected 22-event SB.CPSLO sample,” define C as fitted displacement response, and call ±11% observed scatter. Hold replacement until independent recomputation and threshold sensitivity checks. |
| Drop or caveat β estimate based on flat v/p | **Supported** | A single flat-in-frequency v/p assumption is inconsistent with the reported frequency dependence. Remove the inference or explicitly restrict it to its original band/model assumptions. |
| Replace “one launch proves nothing” with below-4 Hz tracking and 4–12 Hz amplification claim | **Needs qualifier** | Report the measured spectral ratio shape. Do not identify the feature as site amplification or infer a soft layer until sensor/install effects are checked. |
| Compliance figure: add 0.47–2.25 µm/s/Pa or drop SB.CPSLO | **Supported with qualifier** | Do not put a band-dependent point on a frequency-independent plot. If included, label it 1–10 Hz and selected 22-event sample; otherwise omit. |
| Add example figure | **Needs qualifier** | Useful as an example, not independent evidence. Resolve timing alignment and state whether traces were shifted for display. |
| Science index: change 0.4–1.6 (two launches) to 0.9 and 30 nm/Pa (22 booms) | **Needs qualifier** | Avoid presenting revised values as confirmed until audit. Include band, sample/selection and preliminary status. |
| Research plan §2: replace Stage 0 values | **Not supported yet** | Keep Stage 0 as preliminary two-event observations; add benchmark as a separate, explicitly provisional follow-up until validated. |
| Research plan §5: waveform fit and dual detection rule | **Needs qualifier** | Preserve as a candidate method, with lag calibration, threshold sensitivity, and held-out validation required before standardizing it. |
| §6 item 2 “done”; H2 waits for rain | **Supported with qualifier** | Public-data pilot established, not definitive coupling method. Rain-dependent test remains pending. |
| H3 factor-2 threshold can be ±11% at SB.CPSLO | **Not supported** | ±11% is conditional observed scatter in selected events, not validated predictive error or transfer accuracy. |
| H4 supported at SB.CPSLO (fit ±11%; peak v/p ×1.41) | **Needs qualifier** | The reported sample suggests displacement fit is more stable than peak v/p, but selection and fit tuning may favor that result; characterize as exploratory pending sensitivity tests. |
| New decision to report C, |U|/|P| by frequency, banded v/p, both detections | **Needs qualifier** | A good reporting format for this benchmark. Do not set as general project standard until method and uncertainty are independently validated. |
| Add sensor data gaps/epochs to planning/sensors.md | **Supported** | Administrative metadata summary is useful; verify against current station service before publication. |
| Add coherence label to app coupling panel | **Not supported now** | The proposed waveform criterion is not validated for operational labeling; defer consistently with D16. |
| Update CLAUDE register/roadmap as completed | **Needs qualifier** | Mark benchmark run complete as exploratory work, but do not describe the numerical validation or coupling-method validation as complete. |

## Could not check

- Completed offline script output and exact CSV/figure reproducibility; the process did not finish during this review.
- Independent ObsPy reprocessing of three launches, so response conversion, filtered traces, fitted C, and timing offsets remain unaudited here.
- Full instrument response pole-zero and datalogger filter inspection; physical HDF inlet/wind filter; field calibration.
- Full texts and exact methods behind the published comparison values.
- The PNG contents at pixel level, weather correlation for the eight pressure-noisy launches, and future EarthScope backfill.

## Reply

R7-codex-benchmark: Severity counts: 3 must-fix, 4 should-fix, 1 minor. Top findings: (1) the offline rerun and independent three-launch recomputation were not completed, so the reported numbers are not independently verified; (2) thresholds and event selection were applied to the same sample, with no leave-out or threshold sensitivity analysis; (3) the 10 Hz spectral feature cannot be assigned to site amplification without ruling out undocumented sensor installation and inlet effects.

## Check of D8's fix round (recorded by M1, 2026-12-02)

R7's check of D8's fix round (a5a3e32) was written into `planning/cpslo-benchmark.md`, section
"R7 rerun evidence" (abef2be), not here. In short: the offline rerun finished (249 s, no
requests) with outputs matching `cpslo-benchmark.sha256`; separate ObsPy code with full
response removal reproduced four launches (three passing only the waveform rule): peak
pressure within 0.03 %, C within 0.02 %. M1 reran it again (207 s, 0 requests; outputs
byte-identical). With D8's own second recomputation (six launches) and its threshold sweep
(median C 29.2–30.6 nm per Pa; bootstrap 95 % 29.2–31.1), R7-01 and R7-02 are resolved. R7-03
stands as D8 now words it: the 10 Hz peak is a measurement, its cause open. The numbers go
forward as preliminary, one station (D8's rewritten "For M1").
