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
