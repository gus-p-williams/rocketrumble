# Stage 1 notes for M1 (from D2-stage1-apps)

Session D2-stage1-apps, branch `stage1`, 2026-11-30. What M1 and Gus need to decide or know
when merging Stage 1 (D13). The work itself is described in `docs/developers/` and the guides.

## Decisions taken in this session (M1 to confirm or log)

1. **Desktop only (D14, from M1 via Gus).** The site check runs at 1366 and 1093 px. Phone
   fixes already made (tables scroll inside their box, selects capped) are harmless and stay.
2. **Sample window with a one-minute margin.** Samples hold T0 − 6 min to T0 + 21 min
   (Vandenberg) or + 26 min (Cape); the app plots T0 − 5 to + 20 / + 25 min as specified. The
   margin keeps the taper and the filter's start-up off the plot. Live requests use the same
   window.
3. **One gain, checked.** Counts → Pa or m/s with the overall sensitivity. Against ObsPy's
   full response (`tests/fixtures/response-check.json`, 88 entries, 0.5–10 and 1–10 Hz): RMS
   within 10% everywhere (broadband sensors whose sensitivity is given at 0.02 Hz read
   3–10% low at 1–10 Hz). The app's own pipeline reproduces ObsPy's single-gain RMS within
   5%. Weak spot: the 2019 1R pad stations are 2 Hz geophones (0.24× at 1 Hz, 0.06× at
   0.5 Hz); their peaks differ by up to 18% at 0.5–10 Hz. No frequency-domain correction in the
   browser for now.
4. **"Very quiet" pressure flag.** A pressure channel whose RMS in 0.5–5 Hz over the 3 min
   before liftoff is under 2 mPa is flagged "may not be working". Working sensors in the
   samples read 3 to 150 mPa; N4.060A reads 0.5 mPa at Crew-12 (dead in Stage 0) and 1.5 mPa
   at Artemis II (so it is flagged there too).
5. **Coupling band.** The coupling panel uses one band for both sensors (the pressure
   channel's band) so the ratio compares like with like.
6. **Explorer addresses.** `?sample=<slug>`, `?launch=<id>` (recent list or a sample's id),
   `#launch=<code>` for uploaded rows not matched to a known launch (after `#`, never sent to
   a server: D8).

## Findings worth a look

- **Coupling ratios differ from the Stage 0 estimate.** The report (§5, finding 4) gives
  about 0.3 µm/s per Pa at SB.CPSLO. The app's peak ratios at SB.CPSLO (1–10 Hz) are about
  2 µm/s per Pa at NROL-179 (launch and boom) and 5–7 at SDA T1TL-A, where local bursts on
  the seismometer raise its peaks. The single gain for SB.CPSLO HHZ and HDF matches the full
  response, so the difference is in the method (peaks versus Stage 0's reading). Check
  before quoting a number in `planning/research-coupling.md` or the proposal. The guide
  quotes no Stage 0 ratio.
- **Boom markers mark the earliest arrival.** At SDA T1TL-A the loudest second of the boom
  comes 9 to 33 s after the marker (landing − 40 s + d / 0.34 km/s) at every station; the
  Stage 0 onsets fall on the marker. The test allows −15 to +45 s.
- **Starlink 17-45's droneship landing has no time** (its LL2 record was not in the Stage 0
  cache); it does not matter for the app (no boom).
- **STP-2** keeps `t0Precision: "MIN"` (GCAT's) with a `t0Note` on the refined T0
  (06:29:55.6Z, recomputed: GCAT minute − 4.4 s). The app shows "refined: see the note"
  instead of "known only to the minute".
- **Pad names.** LL2 records (the recent list) carry the pad code as `pad.name` ("SLC-40");
  the samples carry the full name plus `pad.code`. The app shows either.

## For Gus

- The Pages workflow now fetches recent launches from LL2 production on every build (at most
  3 requests) and rebuilds daily at 09:17 UTC (cron). If GitHub's shared runners hit LL2's
  rate limit, the committed snapshot (from the dev server, 2026-11-30) is used.

## Independent review (before reporting)

A read-only review subagent, given only the code and the build prompt, found no serious
correctness bugs (routing, the D8 upload rule, escaping, physics, samples and credits all
checked). Its seven smaller findings were all fixed:

1. The live Explorer's status stayed on "Asking the data centers…" when nothing could load;
   it now says why (unreachable, or no default station has data), and the missing-stations
   note no longer blames the data centers when they could not be reached.
2. Spreadsheet uploads without a year put every row in one year, so a list across New Year
   had future dates. Now the Year box is "the year of the newest launch", and a row that
   would fall after today goes in the year before.
3. The Explorer guide said distance runs up the page; it runs down (nearest at the top).
4. CSV and JSON uploads accepted a pad from the other site (SLC-40 for a Vandenberg row) or
   coordinates far away; such rows are now errors.
5. The STP-2 sample left N4.656A out without naming it; it is now in `missing` ("Stage 0 did
   not request it for 2019").
6. `lib/record-section.js` and `data/filters.js` were copied but unused: removed.
   `lib/response.js` is now used: from the poles and zeros stored with each sample, the
   station table warns when the band reaches below a sensor's flat range (the 2 Hz
   geophones of 2019: 24% at 1 Hz).
7. More time formats in the spreadsheet form: AKST/AKDT/HST, PT/MT/CT/ET with the US
   daylight-time dates, a weekday in front, and "29-Nov".

## Coupling follow-up (after the merge, from M1 via Gus)

The coupling panel now uses the method of `tools/stage0/coupling.py` (`lib/coupling.js`):
the ground peak within ±5 s of the pressure peak; the seismic noise as the 99.5th percentile
of |v| from 65 to 15 s before; a ratio only where the ground peak is at least 3 times that
noise, otherwise "below the seismic noise (at most X µm/s per Pa)"; and the largest waveform
correlation (lags up to ±1 s). The records are band-passed forward and backward (zero phase)
for this panel only, as ObsPy's `zerophase=True`; with the causal filter the ratios came out
15–40% higher. The record section stays causal (onsets).

`tests/coupling.test.js` reproduces §8 on the samples: NROL-179 0.36 / 0.86 / 0.95 µm/s per
Pa (within 5%), at 7.2 / 7.3 / 5.3 times the noise, correlations 0.68 / 0.45 / 0.73; SDA
T1TL-A below the noise in all three bands (bounds 0.37 / 0.47 / 0.49).

**For M1: §8's CSG-3 row measures the launch, not the boom.** `coupling.py` takes the
largest pressure after 480 s, which for CSG-3 is a late launch arrival at 8.4 min (there the
app agrees: below the noise, at most 0.09 / 0.16 / 0.11). The boom reaches SB.CPSLO at
11.4 min (Stage 0 onset 682 s), inside the app's boom window. Checked once with the Stage 0
cache (CSG-3 is not a sample, so no test): 0.5–5 Hz below the noise (1.1 ×, at most 0.30);
1–10 Hz 1.61 µm/s per Pa (7.7 ×, correlation 0.52); 2–8 Hz 0.98 µm/s per Pa (6.4 ×,
correlation 0.75). So the seismometer does feel CSG-3's boom at 1–10 and 2–8 Hz.
Suggest restricting `coupling.py`'s search to the boom window (landing + d/0.35 − 45 s to
landing + d/0.28 + 30 s) and updating §8's CSG-3 row.
