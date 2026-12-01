# R1-science-review: details behind the report

Branch `science` at 79ee150, worktree `G:\GIT_Repo\2026_11_RocketRumble-science`. Read only; both
worktrees' `git status` clean at the end. Checks: two physics reviews (page groups), one
figures/rendering review, two checks of the nine "For M1" corrections (one with fresh SCEDC and
EarthScope data), plus R1's own reading of all eight pages and the app code.

## Must fix

1. **ascent-booms.md, "NROL-136's late arrival" (text, table, figure).**
   - Timed from the direct boom (source time = t_direct − d/0.34), the late path averages CVW 0.277,
     GDF 0.276, FMO 0.272, CHK 0.268 km/s (fresh picks: 0.269–0.277; 0.263–0.271 if the direct path
     ran at 0.33). Below the stratospheric 0.28–0.31, so "Both fit sound returned from the
     stratosphere" is wrong for the second value. A boom source nearer the stations than LZ-4 would
     lower it further: 0.28 is an upper bound.
   - The "Why not" table gives thermospheric speeds as "0.22 to 0.26, fastest 0.28"; atmosphere.md
     says 0.23–0.28 (and Herrin 0.20–0.24). Use one set.
   - "it would come 1 to 3 min later" holds only for a source time of landing − 40 s. Timed from the
     direct boom, a 0.26 km/s thermospheric return arrives 19–37 s after the observed onsets.
   - What does support "stratospheric": the late arrival carries 6–12 Hz energy 13–19 dB above noise
     at CVW, GDF, FMO and CHK, as strong as or stronger than the direct boom; a return from 110+ km
     would have lost most energy above about 1 Hz. Say that.
   - Figure `nrol136-late-arrival.png`: caption and alt text say the late arrival "falls between the
     0.30 and 0.28 km/s lines". The five seen picks are at 0.295–0.302 km/s from landing − 40 s: on
     the 0.30 line (MOP, CHK slightly ahead); only the possible picks (CLO 0.293, MES 0.270) lie
     between. The traces hide the dashed 0.30 line in rows CLO–CHK: draw the speed lines above the
     traces (`ascent_figures.py`, `fig_late`, zorder or white halo). R1 confirmed by eye.
   - Panel (b): CI.GDF's flyback pick (798 s, 8.4 Hz, SNR 36) is 50–90 s before its 157 km
     neighbors and before nearer CHI and LMY: possibly a local transient; check D4's picks.
2. **rocket-source.md lines 46 and 107: "Kellison et al. find…", "Mathews et al. also found…".**
   Names of BYU acoustics group members in the page text. D12 and the style sheet allow authors only
   in the source list. Fix: "[2]", "the BYU acoustics group's measurements [4]".
3. **sensors.md, "The seismometer" (line 25) and the sensor table (line 56).** CI.SQC's L-4C (EHZ)
   ran 2014-07-15 to 2022-07-21; since then CI.SQC is an MBB-2 broadband (HHZ). NC.PTQ and NC.PML
   (L-4C) ended 2025-04-17 (`tools/stage0/data/inventory.json`, R1 checked). The corridor's current
   L-4C sites are CI.SMT, CI.MES and CI.CFD (SCEDC metadata). Fix: use one of them, with f0 and ζ
   from its response, or the past tense with dates.
4. **rocket-source.md, "The shape of the rumble", Decay bullet.** "The Doppler stretch above spreads
   the sound over more record and lowers the level further" is not supported. The stretch factor D
   at CI.GATR grows from 1.4 (T+55 s) to 4.8 (T+125 s) on the model track. It moves louder source
   frequencies (below the 20–30 Hz peak) into the 1–10 Hz band: for a source spectrum rising as f^n
   the in-band level changes as D^n, +6 dB (n = 1) to +11 dB (n = 2) by MECO, none for a flat
   spectrum. Against that, a receding moving source is weakened (convective factor). The net sign
   has not been worked out. Fix: state it as open, or drop it; keep "the exhaust turning away" as a
   candidate. Same bullet: "4 to 7 dB per minute over three launches (3.5 to 5.9 at SDA T1TL-A)":
   different fit windows (Stage 0's envelopes.py: above 3× noise for 5 min; science_figures.py:
   peak to end − 10 s). Use one method or say "3.5 to 7".

## Should fix

5. **Same boom, different ground: ascent-booms.md bullet (lines 114–117) and air-to-ground.md
   section (lines 133–139).** Near-verbatim on two pages: keep it in air-to-ground, one line and a
   link on the ascent page. Numbers: the noise ratio low/hill is 3–425 (about 130 median to median),
   not 10–300. Hill-strength booms (2.5–6 µm/s) would sit below the noise at LVY, MES, CHI
   (2.6–3.4 µm/s), so the low sites' medians are biased up. STC (low, 14 of 15 seen, noise 0.2
   µm/s) gives 11 µm/s, 2–4 times the hill sites. So "about ten times" is an upper bound; say "2 to
   10 times". Five of the seven low sites are MBB-2 broadbands (CLO, LVY, CHI, FMO; CHR, a hill
   site, too), so sensor type does not explain it.
6. **atmosphere.md, "Why far Cape stations hear launches late".**
   - The example puts the source 49 km up, 132 km from IU.DWPF: inside the page's own ~200 km
     shadow zone, and the source is in the stratosphere, so "a stratospheric celerity of 0.29 km/s"
     is the wrong label. A straight slant path, √(132² + 49²) = 141 km at the mean sound speed below
     49 km (about 0.31 km/s), gives the same 455 s and 9.8 min. Say that.
   - "That sound was made later, higher and farther downrange, and took a slower path" is stated
     as fact; Stage 0 finding 7 says it needs a trajectory and atmosphere model. "Probably".
   - "Seasons": McLaughlin's "a strong west to east mid-latitude jet stream inhibits propagation
     from east to west during the winter" (p. 9) is about the ~10 km (200 mb) jet and the path to a
     station in New Mexico, 2,550 km west. As written it explains the New Jersey/New York
     seasonality, which lie north-northeast. Name the New Mexico path.
7. **sound.md.**
   - End of "Why infrasound travels far": "Far from a launch only the low notes are left: Stage 0
     found the far pressure sensors at the Cape clearest at 0.5–5 Hz." Absorption over 200 km at 10
     Hz is 0.76 dB (page's own table); IU.DWPF BDF has nothing above 20 Hz (40 samples/s), and
     Crew-12 at IU.DWPF was clearest at 1–10 Hz. The band reflects noise and the signal, not
     absorption. Rephrase: absorption leaves everything below about 50 Hz over 200 km.
   - Line 17: "swung by up to 2 Pa at NROL-179 [2]": [2] (Stage 0 §5) says 1.7 Pa; 2.0 Pa is D5's
     0.1–40 Hz reanalysis (peaks +1.3, −2.0). Cite the Sonic booms page; "peaked at −2.0 Pa"
     ("swung" reads as peak-to-peak, 3.3 Pa).
   - "In short": "Our pressure sensors record from about 0.01 Pa (ocean microbaroms)": that range is
     Hawaii's (Garcés), not our sensors'.
   - Minor: say "extrapolated below 50 Hz" in the text, not only the caption; "rotational losses"
     appears without introduction.
8. **rocket-source.md, "The shape of the rumble".**
   - Onset "mostly explained" but gives no reason the rumble starts up to 45 s after the 0.34 km/s
     line at the farther stations (Stage 0: onsets on 0.26–0.35 km/s lines). Give the reason (an
     emergent signal rising out of the noise?) or call it "partly explained".
   - Peak: "92 to 111 s at three launches" is D5's rerun (page_numbers.py line 486), not Stage 0 §7
     (95–110 s): label it. Fresh check at SDA T1TL-A: GATR peak 111 s (95–110 within 0.1 dB), LOC
     98 s.
   - End: correct (see correction 8 below); add that the boostback (T+151–204 s) and second-stage
     burns are assumed inaudible in thin air.
9. **sonic-booms.md.**
   - "The Cape: side-booster booms": "Cape boosters land at LZ-40 (in 2019, LZ-1 and LZ-2)": FH
     Roman (2026, a sample) landed at LZ-40 and LZ-2 (Stage 0 §5; samples/fh-roman/launch.json).
   - "In short": "50 to 150 Pa over 0.1 to 0.2 s from airplanes" has no source; Concorde's N-wave
     is about 0.3 s. Cite (NASA FS-016, Maglieri) or "0.1–0.3 s".
   - Table row 157–164 km: corridor-check §4 has detections that far only at the two night launches.
10. **sensors.md.**
    - "From counts to m/s and Pa" and "In short": "within 12 % at 0.5–10 Hz on every sample
      channel" next to "a 2 Hz geophone reads 16 times too small at 0.5 Hz". The test compares RMS
      of band-passed sample records; the geophones pass because their energy is above 2 Hz
      (comment at the top of tests/response-check.test.js). Say that.
    - Spectrogram figure: the caption puts the boom stripe "near 7.5 minutes"; that is the marker
      (T+448 s); the stripe is at about 7.9 min (envelope peak T+475 s). The figure uses 4 s windows,
      the text 5.12 s. The bright band at 0.5–1 Hz through the whole hour is the 0.2 Hz microseism
      leaking through 4 s Hann windows (0.25 Hz bins), about 10 dB above the true 0.5 Hz level.
      Start the axis at 1 Hz, or say so in the caption.
    - Noise spectra caption and alt: "above 1 Hz … 10 to 20 dB louder": at 1 Hz the two hours differ
      by 2 dB; page_numbers.py checks 2–10 Hz. "Above 2 Hz". The text says "3 to 4 times" by day;
      the guide [11] says "about 3".
11. **Model numbers stated as fact.** "Mach 1 about 55 to 58 s, 7 to 8 km" in rocket-source
    "In short", index "Numbers to remember" and the ascent-booms "In short" come from the
    exploratory model (may run 10 s early): add "(our model)". The droneship model is called
    "Starlink 15-25" (rocket-source table, atmosphere source 12) and "USSF-432" (ascent-booms table)
    with identical numbers (T+58 s 7.6 km; MECO T+146 s 66 km Mach 6.2): it is one generic
    droneship ascent; name it once.
12. **Terms for the audience, at first use.** P, S and Rayleigh waves (air-to-ground "In short",
    α, β, c_R) are never described in words; "trace speed" (ascent-booms, "Where the booms go")
    comes before c_app is defined (air-to-ground); network.station codes (SB.CPSLO, IU.DWPF) are
    used from sound.md, the first page in reading order, without a word or a link to Stations and
    data. One clause each.
13. **Figures.**
    - sonic-booms.md: mach-cone.svg and n-wave.svg are drawn at 4.2 in (HALF_WIDTH_IN, "shown at
      about 420 px") but shown with width="700": labels about 23 px against 16 px body text; the
      Mach cone is about 630 px tall. Set width="420".
    - air-to-ground.md, compliance.png: the quasi-static curves run at full strength through the
      shaded β < c_app region (10–13 µm/s per Pa) where the caption says "neither applies". Fade
      them or stop at 340 m/s. Alt text "sharp peak near 365 m/s": two curves, 361 and 370 m/s.

## Minor

- ascent-booms.md uses γ for the flight-path angle; the style sheet's notation reserves γ for the
  heat-capacity ratio. Rename or flag the local meaning, as sensors.md does for u and z.
- sonic-booms.md boom-carpet caption: "296 m/s at the tropopause"; US Std Atm gives 295 m/s.
- sonic-booms.md "See it yourself": SDA T1TL-A's boom reaches SB.CPSLO at 10.8 min: "7.5 to 11 min".
- sensors.md "Spectrograms": Δf = 1/T is the bin spacing; with a Hann window the resolution is about
  twice that. "Frequency step".
- air-to-ground.md: the 0.33 km/s sweep, quoted right after c_app ≥ c, needs "within fit error";
  "good to a few seconds" here vs "errors up to 8 s" on the ascent page.
- atmosphere.md source 9 (Herrin 2007): `…/Srr_2007/PAPERS/06-05.pdf` returns 404; `06-05.PDF`
  works. Same in planning/science-sources.md entry 13.
- atmosphere.md Snell's law: one clause that cos θ/c_eff with c_eff = c + u·n̂ is the
  effective-sound-speed approximation, good for shallow rays.
- index.md: "back down 150 km or more away" vs atmosphere.md's ~200 km shadow zone, 214 km first
  return.
- rocket-source.md: "F/v_e ≈ 2.5 t/s" omits the pressure term; Mathews' Table I shows overexpanded
  nozzles at sea level (U_j 3029 < U_e 3092 m/s), so the flow is about 10 % higher: a lower bound.
  v_e is 3100 in one paragraph, 3092 in the next.
- rocket-source.md flight-profile caption: "Mach 1 … at T+55 to 61 s" mixes Mach 1 (55, 58) with
  the model's Max-Q; in panel (b) the SDA Mach 1 circle hides under the Max-Q square.
- rocket-source.md launch-envelope alt text: "Each … drops at an upward triangle", but SB.VAFB2 has
  no end marker (logged nan) and its decay fit covers only T+137–216 s (R² 0.70).
- Figures mark the apps' boom marker with an orange triangle; the apps draw it red (#c0262d, "red
  ticks", "red diamond"). Match the apps.
- moving-source.svg: "path 70 km: 205 s" (70/0.34 = 206; the label rounds distance and time
  separately). absorption.png: the 1000 Hz dot is half clipped. responses alt: N4.060A is flat from
  about 0.01 Hz, not 0.03–0.1.
- Plain-text DOIs in the captions of responses, spectrogram, noise-spectra and cpslo-air-ground;
  the other captions link them.
- ascent_figures.py:87 hard-codes the main folder's cache path; the docstring does not say which D4
  scripts rebuild the cache on a fresh clone.
- ascent-booms.md "What is not known": "would test both explanations": which two? "farther south
  than its source points": "its" = the model.
- ascent-booms.md "See it yourself": the CI.WGR link loads live SCEDC data, against the style
  sheet's "offline samples only"; it says so. Acceptable; M1's call.
- Repetition: Apollo 17's 63–420 Pa on two pages; IU.DWPF's 0.6 Pa wind at Artemis II on three.

## Good as is

- Every display equation's units, signs and conditions, and every worked number, recomputed:
  page_numbers.py 0 differences on all pages (exit 0); independent recomputation on every page,
  including Carlson's example (74.7 Pa, 0.172 s), the ascent δ table (matches trajectories.json),
  the cutoff example (322 m/s, turns at 4.5 km), ISO 9613-1 (A = 3.79 × 10⁻⁵ dB/(km Hz²), 2.42×
  at 20 % RH), the moving-load solution (derived numerically, matches to machine precision; both
  coupling tables; c_R = 0.919β; resonance 370 and 361 m/s; inversions 1227 and 437–643 m/s),
  sensor responses from the sample metadata, Peterson RMS (0.64 nm/s, 1.12 µm/s), filter ringing.
- Sources read in full where open (Mathews 2021, Durrant 2022 and 2023, Møller & Pedersen,
  Garcés, Herrin, McLaughlin, CEA): numbers match. Not re-verified: Kellison 2026, Evers'
  celerities. Citation numbering matches on every page.
- Agreement with the apps: 0.34/0.31/0.28 km/s lines, the boom marker (arrivals.js: 0.34 km/s,
  40 s lead, 450 s assumed), red ticks/diamond in the guides, filters (4-pole Butterworth, 30 s
  taper, causal record section and day viewer, zero-phase coupling panel), spectrogram scaling
  (20th percentile, 60 dB), Listen 50–1600×, decimation of the sample days.
- `mkdocs build --strict`: no warnings; all cross-page anchors resolve. tools/site-check.mjs: 23
  pages, no problems.
- Rendering at 1366 and 1093 px, light and dark: MathJax renders everywhere (widest equation 365 px
  in a 688–819 px column); no sideways scroll; figures on white cards, readable in dark mode.
- 25 figures: PNG 1400 px, opaque white; SVG text as paths, white background; 2.6 MB in total.
  All three scripts rerun (ascent_figures.py on a copy of the main folder's cache) give
  byte-identical files. Alt text and captions on every figure; data credits with DOIs and LL2
  (plus GCAT and IGRA where used); computed figures name their model.
- Rules: no Raspberry Shake anywhere; no unpublished acoustics-group data; exploratory results
  labeled.
- Page length (about 1,100 words of prose on six pages): accept; cutting the duplicates above
  recovers some.

## The nine "For M1" corrections (planning/stage3-notes.md)

1. **Holds.** SB.CPSLO HDF, NROL-179, response removed, 0.1–40 Hz zero-phase: shocks T+638.2 to
   641.4 (3.2–3.3 s); clearest N-wave Δp +1.24 Pa, τ 0.42 s; peaks +1.33/−1.96 Pa; noise 0.06 Pa
   RMS. In 1–10 Hz the largest |p| is 1.74 Pa (the negative peak; peak-to-peak 3.15), so Stage 0's
   "1.7 Pa" is max |p|. A second N-wave (T+640.8–641.37, +1.33/−1.71 Pa, τ 0.55 s) is nearly as
   clear. Figure: scratchpad\m1data\item1_cpslo_boom.png.
2. **Holds.** DWPF 98 km: 0.186 (STP-2), 0.176–0.163 (Roman); N4.060A 176 km: 0.231; N4.656A 206
   km: 0.286–0.222; Crew-12 at N4.656A 211 km: 0.216. Range 0.16–0.29; the Roman table row should
   read "0.29 to 0.22". First arrivals 0.306–0.343. Fix also in planning/roadmap.md ("Late
   arrivals"), docs/app/js/lib/reading.js (~lines 37, 56) and docs/app/launch-explorer/index.html
   (~142–145), beyond D13, Stage 0 and the guide.
3. **Holds, and goes further.** SDA T1TL-A, 1–10 Hz, 5 s RMS, launch peak before the boom window:
   GATR 111 s, LOC 98 s, VAFB2 137 s, LCP 274 s (half-max 150–329 s), NJQ 228 s. "Whatever their
   distance" already fails at VAFB2 (24 km). LCP is a flat plateau (165 s within 0.2 dB; 30 s
   smoothing peaks at 172 s): say "a broad plateau, about 150–330 s", not "peaking at 228–274 s".
   Figure: scratchpad\m1data\item3_sdat1tla_envelopes.png.
4. **Partly.** MBB-2 is a 120 s broadband (lowest poles 0.0084 Hz, flat within 1 % from 30 s to
   5 Hz): CLO, LVY, CHI, FMO, CHR. L-4C only at SMT, MES, CFD. So 5 of 7 low sites are broadband;
   CHR (hill) is MBB-2 since 2025-10-08; SMT, the high-PGV hill exception, is the L-4C. The noise
   point holds but the ratio is 3–425 (about 130 median), not 10–300. Fix in
   research-booms-fall2026.md §2 (Sensor column), line 151 note, §3.4 third reading.
5. **Holds.** ISO 9613-1, 15 °C, 50 % RH, sea level: 3.79 × 10⁻⁷ dB/km at 0.1 Hz. Classical plus
   rotational absorption scaled by US Std Atm density reaches 0.004 dB/km at 100 km and 0.01 near
   105 km at 0.1 Hz. literature.md #37: "about 0.01 dB/km at 0.1 Hz near 100–110 km; near the
   ground about 4 × 10⁻⁷".
6. **Holds.** Crossref: issued and published-print 2024 (PoMA 54, 040015, 186th ASA meeting); the
   DOI record was created 2026-03-26, so the PDF's 2026 is likely the posting date. Add "(posted
   2026)".
7. **Holds.** launch-explorer.md lines 88–90 ("which is planned for later"), 104 ("(planned)"), 164
   ("That work is planned for later"); also reading.js and the explorer's index.html. Link
   `../science/atmosphere.md#why-far-cape-stations-hear-launches-late` (and
   `#shadow-zones-and-celerity`) and `../science/rocket-source.md#the-shape-of-the-rumble-at-vandenberg`.
8. **Holds.** Harmonic-mean sound speed 0–63 km, US Std Atm 1976: 0.311 km/s (a slant path gives
   the same). Model MECO 34.391 N, 120.573 W, 62.8 km up, 27 km downrange, T+134 s. MECO sound
   arrives GATR 5.71, LOC 6.08, NJQ 6.20, LCP 6.41, VAFB2 6.54 min; observed ends about 6.2, 6.55,
   6.4, 7.0 min, VAFB2 none: gaps 13–34 s (33–56 s at 0.34 km/s). Assumes boostback and
   second-stage burns inaudible. Update roadmap ("Read the flight from the seismogram"), Stage 0 §7
   ("rumble ends") and the guide.
9. **Numbers hold, wording partly.** Fresh onsets (direct / late, s): CVW 839/943, GDF 822–830/935,
   FMO 825/941, CHK 829/954, MOP ~822/947; direct boom 36–68 s before the landing − 40 s line. Late
   path 0.269–0.277 km/s from the direct boom; 0.296–0.305 from LZ-4 at T+414. Speed alone does
   not favor stratospheric; the 6–12 Hz content does (see must fix 1). CI.MES has no HHZ data at
   SCEDC (HTTP 204). Figures: scratchpad\m1data\item9_nrol136.png, item9_zoom.png.

Screenshots: scratchpad\figs\shots\ (crop-sonic-light-top.png: the oversized Mach cone;
fig-ascent-booms-5-dark1093.png: the hidden 0.30 line; fig-sensors-3-dark1093.png: spectrogram;
crop-sound-dark-top.png: a page in dark mode at 1093 px). Per-page render results:
scratchpad\figs\render-results.json.
