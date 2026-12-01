"""Ascent booms in the corridor: impulsive arrivals at the 19 fall 2026 Falcon 9 launches from
Vandenberg, picked on the corridor seismometers without a trajectory model (research
track, D11). Also measures the late arrival after the flyback boom at NROL-136.
Exploratory. The picks do not use any trajectory, so they can be compared with one later.

Method
------
1. Data. The corridor check's cached dataselect answers (corridor_check.py; vertical
   channel, T0 - 6 to T0 + 21 min; the BHZ retry where HHZ was incomplete). Each station's
   full instrument response (StationXML, response level; one GET per data center: SCEDC
   for CI, NCEDC for PG, EarthScope for SB; cached) is removed to ground velocity (m/s).
   Band-pass 1-10 Hz (4 corners, zero phase). Noise = RMS of T0 - 180 s to T0.
2. Detector. STA/LTA = RMS of the next 1 s / RMS of the previous 30 s. A pick needs
   STA/LTA >= R_ON and STA >= A_MIN x noise, in T0 + 60 s to T0 + 20 min; onset by AIC near
   the largest STA/LTA; 20 s dead time. Measured at each pick: onset and peak time, SNR10
   (largest 10 s RMS around the onset / noise, as corridor_check.py), peak ground velocity
   (um/s, within 5 s of the onset), STA/LTA, kurtosis, crest factor, dominant frequency.
   Calibration (printed into the JSON): the largest STA/LTA in the noise-only stretch
   before T0 (control, 887 station windows) and at the 102 flyback booms the corridor check
   saw (known-good impulses). R_ON = 4, A_MIN = 4: 93 % of the flyback booms trigger; 11 %
   of the 265 s control windows do (about 1.5 false picks per station-hour), so single
   picks mean little and coherence across stations decides.
3. Coherence. A pick is coherent when a local plane wave through it (grid search over
   slowness, apparent speeds >= 0.28 km/s, then least squares) fits picks at >= 3 other
   stations within 50 km to +-3 s. Arrivals grow from the best-supported picks: a station
   joins when its pick fits a plane wave through its 3-6 nearest member stations. Each
   arrival gets a plane-wave fit (apparent speed, back-azimuth) and a fit to sound from the
   pad (t = t_src + d / v), and a type: seismic (>= 2.5 km/s), flyback (in the flyback-boom
   window at LZ-4 launches), after flyback, pad sound (on the rumble onset: t - d/0.34 <=
   50 s), other (from inland, or slower than sound), late (after T0 + 200 s + d / 0.25
   km/s), else ascent (an ascent-boom candidate).
4. Verdict per launch and station: seen (a pick in an ascent arrival, SNR10 >= 3),
   possible (SNR10 < 3, or a weak impulse where the neighbors predict one), no. CI.SMI on
   San Miguel Island has no neighbor within 45 km; it is judged by a repeat test (an
   impulse at the same time after T0, +-10 s, at >= 5 launches). Then every launch was
   checked by eye (figures below); EYE records each change with the reason.
5. NROL-136 late arrival: flyback-boom onsets near the corridor check's boom peaks, their
   fit t = t_src + d_LZ4 / v, then the most impulsive onset 45-200 s after that at the
   stations >= 100 km from LZ-4 (LATE_EYE: changes by eye); fits of both sets as a point
   source at LZ-4 and as a plane wave. The same window (900-1010 s) is checked at every
   launch at the far stations (late_window_check).

Figures (not for the repo) in tools/research/.cache/figures/ascent/: per launch a record
section sorted by distance and one by azimuth (T0 + 1 to 20 min, noise units), a zoom
(250-700 s, beyond 60 km, each trace scaled to its peak) and, at the LZ-4 launches, the
flyback boom and what follows it at the far stations (_late).

Importable helpers (for later figures): load_corridor(), falcon_launches(),
station_geometry(stations), inventory(), load_traces(launch or key) -> {station: Trace in
m/s, 1-10 Hz}, detect(), analyze_launch(), station_verdicts(), fit_plane(), fit_source(),
late_arrival(), plot_section(traces, t0, rows, path, ..., curves=[model times]),
plot_launch(), plot_zoom(), plot_late().

How to run
----------
Use the rocketrumble conda env. Works offline from the corridor check's cache (run
corridor_check.py first); about 6 minutes for the 19 launches:

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/booms_ascent.py
    ... booms_ascent.py --no-figures            # JSON only
    ... booms_ascent.py --launch 2026-11-22T1223  # one launch, figures only (no JSON)
    ... booms_ascent.py --online                # allow the 3 StationXML requests if not cached

Writes tools/research/data/ascent-booms.json. Requests: 3 (StationXML, 2026-11-30), logged
in .cache/requests.log; no new waveform requests. No Raspberry Shake data (AM, D5).
"""

import glob
import io
import json
import os
import sys
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import corridor_check as cc  # noqa: E402  (fetch/cache helpers, PATH fix for scipy on Windows)

import numpy as np  # noqa: E402
from obspy import UTCDateTime, read, read_inventory  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402

ROOT = cc.ROOT
CACHE = cc.CACHE
FIGS = os.path.join(CACHE, "figures", "ascent")
CORRIDOR = os.path.join(HERE, "data", "corridor-availability.json")
OUT = os.path.join(HERE, "data", "ascent-booms.json")

UA = "RocketRumble-research/1.0 (python requests)"
cc.SESSION.headers["User-Agent"] = UA

SLC4E = cc.SLC4E
LZ4 = cc.LZ4
BAND = cc.BAND                 # 1-10 Hz
NOISE = cc.NOISE               # T0 - 180 s to T0
PRE_FETCH = 360.0              # the cached POSTs start at T0 - 6 min
FLYBACK_LEAD = cc.BOOM_LEAD    # s: the flyback boom leaves LZ-4 about 40 s before LL2's landing

# StationXML at response level, one request per data center (cached).
RESP_QUERIES = {
    "SCEDC": dict(net="CI", cha="HHZ,EHZ,BHZ"),
    "NCEDC": dict(net="PG", cha="EHZ"),
    "EarthScope": dict(net="SB", cha="HHZ"),
}
SEASON = ("2026-09-01T00:00:00", "2026-11-30T23:59:59")

# Ascent-boom verdicts by eye (the _zoom, _distance and _azimuth figures in
# .cache/figures/ascent/, 2026-11-30), where they differ from the automatic rule.
# Key: (launch key, station) -> (verdict, reason[, time hint in s after T0: the onset is then
# re-measured within +-6 s of it]).
_RUMBLE = "inside the launch rumble, not an impulse; grouped by chance with other rumble picks"
_SAME_T = "the times the coherent ascent arrival has at 09-20 (CHI 492, LVY 509, CHK 556 s)"
EYE = {
    ("2026-09-02T0842", "CI.CHI"): ("possible", "sharp onset and ringing at 490 s, " + _SAME_T, 490),
    ("2026-09-02T0842", "CI.LVY"): ("possible", "sharp onset and ringing at 507 s, " + _SAME_T, 507),
    ("2026-09-02T0842", "CI.CHK"): ("possible", "sharp impulse at 558 s, " + _SAME_T, 558),
    ("2026-09-06T1426", "CI.CHI"): ("possible", "sharp onset at 494 s, " + _SAME_T, 494),
    ("2026-09-06T1426", "CI.LVY"): ("possible", "sharp onset and ringing at 511 s, " + _SAME_T, 511),
    ("2026-09-06T1426", "CI.CHK"): ("possible", "sharp impulse at 566 s, " + _SAME_T, 566),
    ("2026-09-06T1426", "CI.SMI"): ("seen", "the repeat test picked a small precursor at 273 s; the main "
                                            "impulse is at about 285 s", 285),
    ("2026-09-10T1542", "CI.CHK"): ("possible", "sharp impulse at 575 s, near the ascent arrival's time "
                                                "at CHK at other launches (516-566 s); no neighbor shows it", 575),
    ("2026-09-20T0147", "CI.MOP"): ("seen", "clear impulse at 577 s on the arrival's line"),
    ("2026-09-20T0147", "CI.RYS"): ("no", "emergent rumble only, no impulse"),
    ("2026-09-26T1400", "CI.CDM"): ("possible", "sharp onset at 466 s; the automatic group (CDM, CHR, RYS, "
                                                "CHK) fit slower than sound, so it was not taken as ascent", 466),
    ("2026-09-26T1400", "CI.RYS"): ("possible", "onset at 481 s, in the same group as CDM", 481),
    ("2026-09-26T1400", "CI.CHI"): ("possible", "sharp onset and ringing at 497 s, as at later launches", 497),
    ("2026-09-26T1400", "CI.CHK"): ("possible", "sharp impulse at 567 s, as at later launches", 567),
    ("2026-10-01T1832", "SB.VAFB2"): ("no", _RUMBLE),
    ("2026-10-01T1832", "CI.BUE"): ("no", _RUMBLE),
    ("2026-10-01T1832", "CI.NJQ"): ("no", _RUMBLE),
    ("2026-10-01T1832", "CI.SYP"): ("no", _RUMBLE),
    ("2026-10-01T1832", "CI.LVO"): ("no", _RUMBLE),
    ("2026-10-01T1832", "CI.CHR"): ("possible", "burst with a sharp start at 545 s, on the line of the "
                                                "northern stations (RYS 550, BCW 558 s)", 545),
    ("2026-10-01T1832", "CI.ABL"): ("possible", "burst with a sharp start at 585 s, on the same line", 585),
    ("2026-10-13T0028", "CI.CVW"): ("seen", "clear impulse at 610 s on the arrival's line (GDF 568, FRM 583 s)"),
    ("2026-10-16T0001", "CI.NCH"): ("no", "onset of a rumble burst at 334 s; its group (NCH, HHL, CHR, SES) "
                                          "is not on the ascent arrival's line"),
    ("2026-10-16T0001", "CI.SES"): ("no", "single spike at 487 s, too early for the line at its neighbors "
                                          "(CDM 498, STC 536 s)"),
    ("2026-10-23T2248", "CI.LVO"): ("no", _RUMBLE),
    ("2026-10-23T2248", "CI.MPP"): ("no", _RUMBLE),
    ("2026-10-23T2248", "CI.NCH"): ("no", _RUMBLE),
    ("2026-10-23T2248", "CI.BCW"): ("possible", "emergent burst at 493 s, no clear impulse"),
    ("2026-10-23T2248", "CI.GDF"): ("seen", "clear impulse at 573 s on the arrival's line (MOP 567 s)"),
    ("2026-10-27T0725", "CI.MES"): ("seen", "clear arrival at 515 s on the line (LVY 499, SMT 541 s)"),
    ("2026-10-31T0404", "CI.CVW"): ("seen", "clear arrival at 581 s on the line (GDF 549 s)"),
    ("2026-11-07T0048", "CI.GDF"): ("seen", "clear arrival at 549 s on the line"),
    ("2026-11-07T0048", "CI.CHK"): ("seen", "clear impulse at 524 s on the line"),
    ("2026-11-07T0048", "CI.HHL"): ("seen", "sharp onset at 357 s, with SBC 358 and EOC 345 s"),
    ("2026-11-07T0048", "CI.CVW"): ("seen", "clear arrival at 588 s on the line"),
    ("2026-11-07T0048", "CI.LVO"): ("no", "inside the launch rumble"),
    ("2026-11-12T0436", "CI.SQC"): ("no", _RUMBLE),
    ("2026-11-12T0436", "CI.NJQ"): ("no", _RUMBLE),
    ("2026-11-12T0436", "CI.SYN"): ("no", _RUMBLE),
    ("2026-11-12T0436", "CI.MAN"): ("no", _RUMBLE),
    ("2026-11-12T0436", "CI.FIG"): ("no", _RUMBLE),
    ("2026-11-12T0436", "CI.LVO"): ("no", "inside the launch rumble"),
    ("2026-11-12T0436", "CI.SMT"): ("seen", "clear onset at 516 s on the line"),
    ("2026-11-12T0436", "CI.CHK"): ("possible", "sharp impulse at 524 s; no pick joined it to the arrival", 524),
    ("2026-11-22T1223", "CI.GDF"): ("seen", "clear arrival at about 545 s (peak 558 s) on the line", 545),
    ("2026-11-22T1223", "CI.FMO"): ("seen", "clear arrival at 557 s on the line"),
    ("2026-11-24T1608", "CI.GDF"): ("possible", "burst with a sharp peak at 573 s, on the line (MOP 577 s)", 573),
    ("2026-11-24T1608", "CI.LMY"): ("possible", "sharp spike at 546 s, where LMY has the arrival at other "
                                                "launches", 546),
    ("2026-11-24T1608", "CI.CHK"): ("seen", "clear impulse at 560 s on the line"),
    ("2026-11-24T1608", "CI.LVO"): ("no", "inside the launch rumble"),
    ("2026-11-30T0422", "CI.GDF"): ("seen", "clear impulse at 536 s on the line"),
    ("2026-11-30T0422", "CI.CRY"): ("seen", "sharp onset at 398 s, with CFD 396 and QAD 373 s"),
    ("2026-11-30T0422", "CI.HHL"): ("seen", "sharp spike at 349 s, with SBC 348 s"),
}

# The late arrival after the flyback boom at NROL-136 (step 5).
LATE_KEY = "2026-11-22T1223"
LATE_STATIONS = ["CI.LMY", "CI.MES", "CI.CLO", "CI.CVW", "CI.GDF", "CI.FMO", "CI.MOP", "CI.CHK"]
LATE_WINDOW = (900.0, 1010.0)   # s after T0: where it is at NROL-136 (checked at every launch)
LATE_EYE = {
    "CI.ABL": ("no", "weak blip at 871 s, 1/18 of its flyback boom; not like the bursts at 938-958 s "
                     "at the stations 145-164 km away"),
    "CI.LMY": ("no", "the onset found (979 s) is a small blip; a burst at 890-915 s may belong but "
                     "is not clear"),
    "CI.CHI": ("no", "noisy station; the burst at 897 s is 55 s before MES (8 km farther)"),
    "CI.SES": ("no", "single spike at 857 s; SES is spiky"),
    "CI.CHR": ("no", "small blip at 905 s"),
    "CI.MES": ("possible", "impulsive burst at 952 s, but MES has bursts at 965-995 s at five other "
                           "launches, and 952 s is later than GDF (938 s) though MES is 11 km nearer LZ-4"),
}


# ---------------------------------------------------------------------------- metadata

def load_corridor():
    """The corridor check's JSON: stations, launches, flyback-boom results."""
    with open(CORRIDOR, encoding="utf-8") as f:
        return json.load(f)


def falcon_launches(meta=None):
    """The 19 Falcon 9 launches (missile tests skipped)."""
    meta = meta or load_corridor()
    return [L for L in meta["launches"] if L["kind"] != "missile" and "Falcon" in L["name"]]


def station_geometry(stations):
    """Per station: distance (km) and azimuth (deg) from SLC-4E and from LZ-4, and local
    east/north coordinates (km) around SLC-4E (flat-earth, good to <0.5 % here)."""
    out = {}
    for s in stations:
        d, az, _ = gps2dist_azimuth(SLC4E[0], SLC4E[1], s["lat"], s["lon"])
        dl, azl, _ = gps2dist_azimuth(LZ4[0], LZ4[1], s["lat"], s["lon"])
        e = d / 1000.0 * np.sin(np.radians(az))
        n = d / 1000.0 * np.cos(np.radians(az))
        out[s["id"]] = {"km_pad": d / 1000.0, "az_pad": az, "km_lz4": dl / 1000.0, "az_lz4": azl,
                        "x": e, "y": n}
    return out


def inventory(offline=False):
    """Response-level StationXML for the corridor stations' vertical channels: one GET per
    data center (SCEDC for CI, NCEDC for PG, EarthScope for SB), cached."""
    cc.OFFLINE = offline
    meta = load_corridor()
    inv = None
    urls = {}
    for center, q in RESP_QUERIES.items():
        stas = sorted({s["sta"] for s in meta["stations"] if s["net"] == q["net"]})
        params = dict(q, sta=",".join(stas), loc="*", level="response",
                      starttime=SEASON[0], endtime=SEASON[1], format="xml")
        url = cc.CENTERS[center] + "/station/1/query?" + urllib.parse.urlencode(params, safe=",*")
        urls[center] = url
        status, data = cc.fetch(url)
        if status != 200 or not data:
            print(f"  StationXML {center}: HTTP {status}", file=sys.stderr)
            continue
        part = read_inventory(io.BytesIO(data), format="STATIONXML")
        inv = part if inv is None else inv + part
    return inv, urls


# ---------------------------------------------------------------------------- waveforms

_DS_INDEX = None


def dataselect_index():
    """The cached dataselect POSTs (made by corridor_check.py): list of dicts with the data
    center, the window start and end, the requested (net, sta, cha) and the cache file."""
    global _DS_INDEX
    if _DS_INDEX is not None:
        return _DS_INDEX
    out = []
    for p in glob.glob(os.path.join(cc.HTTP_CACHE, "*.json")):
        with open(p, encoding="utf-8") as f:
            m = json.load(f)
        if "/dataselect/" not in m["url"] or not m.get("post") or m.get("status") != 200:
            continue
        lines = [x.split() for x in m["post"].strip().splitlines() if x.strip()]
        center = next(c for c, u in cc.CENTERS.items() if m["url"].startswith(u))
        out.append({"center": center, "t1": lines[0][4], "t2": lines[0][5],
                    "nslc": [(x[0], x[1], x[3]) for x in lines], "path": p[:-5]})
    _DS_INDEX = out
    return out


def load_raw(L, stations):
    """{station id: Stream} of raw counts for one launch, from the cache only. The station's
    main vertical channel, or the other one (BHZ) where the main one is less complete."""
    t0 = UTCDateTime(L["t0"])
    t1 = (t0 - PRE_FETCH).strftime("%Y-%m-%dT%H:%M:%S")
    w1, w2 = t0.timestamp - cc.PRE, t0.timestamp + cc.POST
    by_id = {s["id"]: s for s in stations}
    cand = {}  # sid -> list of Streams
    for e in dataselect_index():
        if e["t1"] != t1:
            continue
        st = read(e["path"])
        for net, sta, cha in e["nslc"]:
            sid = f"{net}.{sta}"
            if sid not in by_id:
                continue
            sub = st.select(network=net, station=sta, channel=cha)
            if sub:
                cand.setdefault(sid, []).append(sub)
    out = {}
    for sid, sts in cand.items():
        main = by_id[sid]["main"]["cha"]
        best, best_cov = None, -1.0
        for sub in sorted(sts, key=lambda x: x[0].stats.channel != main):
            cov, _ = cc.coverage(sub, w1, w2)
            if cov > best_cov + 1.0:
                best, best_cov = sub, cov
        if best is not None and best_cov > 0.5 * (w2 - w1):
            out[sid] = best
    return out


_RESP = {}


def _response(inv, tr, nfft):
    """Complex velocity response of the channel at the trace's time (cached per channel
    epoch, sampling interval and FFT length: evalresp is the slow part)."""
    r = inv.get_response(tr.id, tr.stats.starttime)
    key = (tr.id, round(tr.stats.delta, 9), nfft, id(r))
    if key not in _RESP:
        _RESP[key] = r.get_evalresp_response(tr.stats.delta, nfft, output="VEL")
    return _RESP[key]


def to_velocity(st, inv, t0):
    """Merged trace in ground velocity (m/s): gaps filled with the median, demeaned,
    detrended, tapered (corridor_check.prep_trace); the full instrument response removed
    by spectral division with a cosine pre-filter 0.2-0.4 to 0.40-0.45 x sampling rate (as
    ObsPy's remove_response, no water level); then band-passed 1-10 Hz (zero phase,
    4 corners, as corridor_check.py)."""
    from obspy.signal.invsim import cosine_sac_taper
    from obspy.signal.util import _npts2nfft
    tr = cc.prep_trace(st, t0)
    fs = tr.stats.sampling_rate
    npts = tr.stats.npts
    nfft = _npts2nfft(npts)
    resp, freqs = _response(inv, tr, nfft)
    spec = np.fft.rfft(tr.data, nfft)
    spec *= cosine_sac_taper(freqs, flimit=(0.2, 0.4, 0.4 * fs, 0.45 * fs))
    good = np.abs(resp) > 0
    spec[good] /= resp[good]
    spec[~good] = 0.0
    spec[0] = 0.0
    tr.data = np.fft.irfft(spec, nfft)[:npts]
    tr.stats.response_removed = True
    return cc.band(tr)


def load_traces(L, stations=None, inv=None):
    """{station id: Trace} for one launch: vertical ground velocity in m/s, 1-10 Hz, response
    removed, T0 - 6 min to T0 + 21 min. Works offline from the cache. Stations whose data
    cover less than half of T0 - 5 to T0 + 20 min are left out."""
    meta = None
    if stations is None:
        meta = load_corridor()
        stations = meta["stations"]
    if isinstance(L, str):
        meta = meta or load_corridor()
        L = next(x for x in meta["launches"] if x["key"] == L)
    if inv is None:
        inv, _ = inventory(offline=True)
    t0 = UTCDateTime(L["t0"])
    out = {}
    for sid, st in load_raw(L, stations).items():
        if sid.startswith("AM."):
            continue  # no Raspberry Shake data (D5); none are in the corridor list anyway
        try:
            out[sid] = to_velocity(st, inv, t0)
        except Exception as e:  # missing response: skip the station, say so
            print(f"  {L['key']} {sid}: {e}", file=sys.stderr)
    return out


# ---------------------------------------------------------------------------- detector

STA_S, LTA_S = 1.0, 30.0       # s: short window (forward from t), long window (back from t)
SCAN = (60.0, 1200.0)          # s after T0: where ascent booms are looked for
CONTROL_SCAN = (-300.0 + LTA_S, -5.0)   # noise only, for the false-alarm rate
DEAD_S = 20.0                  # s: no second pick at a station within this time (ringing)
LOOK_S = 5.0                   # s: after a trigger, the largest STA/LTA within this time is used
# Thresholds (set from calibrate(); see the provenance block in the JSON):
R_ON = 4.0                     # STA/LTA (RMS ratio, 1 s over the preceding 30 s)
A_MIN = 4.0                    # STA RMS / noise RMS


def times_after_t0(tr, t0):
    return tr.times() + (tr.stats.starttime - t0)


def noise_rms(tr, t0, w=NOISE):
    t = times_after_t0(tr, t0)
    x = tr.data[(t >= w[0]) & (t < w[1])]
    return cc.rms(x) if len(x) > 100 else float("nan")


def sta_lta(x, fs, sta_s=STA_S, lta_s=LTA_S):
    """(ratio, sta) with sta = RMS over [t, t + sta_s) and lta = RMS over [t - lta_s, t);
    NaN where a window would leave the trace."""
    ns, nl = int(round(sta_s * fs)), int(round(lta_s * fs))
    c = np.concatenate([[0.0], np.cumsum(np.asarray(x, float) ** 2)])
    n = len(x)
    sta = np.full(n, np.nan)
    lta = np.full(n, np.nan)
    i = np.arange(n)
    ok_s = i + ns <= n
    sta[ok_s] = np.sqrt(np.maximum(c[i[ok_s] + ns] - c[i[ok_s]], 0) / ns)
    ok_l = i - nl >= 0
    lta[ok_l] = np.sqrt(np.maximum(c[i[ok_l]] - c[i[ok_l] - nl], 0) / nl)
    with np.errstate(divide="ignore", invalid="ignore"):
        return sta / lta, sta


def aic_onset(x, fs, i1, i2):
    """Index of the onset in x[i1:i2] by the AIC picker (Maeda 1985)."""
    from obspy.signal.trigger import aic_simple
    seg = np.asarray(x[i1:i2], float)
    if len(seg) < 10:
        return i1
    a = np.asarray(aic_simple(seg), float)
    a[:3] = np.inf
    a[-3:] = np.inf
    return i1 + int(np.argmin(a))


def measure(tr, t0, onset_s, noise):
    """Measurements of one arrival at onset_s (s after T0) on a 1-10 Hz velocity trace."""
    fs = tr.stats.sampling_rate
    t = times_after_t0(tr, t0)
    x = tr.data
    k0 = int(np.searchsorted(t, onset_s))
    k5 = min(len(x), k0 + int(5 * fs))
    kp = k0 + int(np.argmax(np.abs(x[k0:k5]))) if k5 > k0 else k0
    pgv = float(abs(x[kp]))
    n10 = int(10 * fs)
    # largest 10 s RMS in onset - 5 s to onset + 15 s (SNR10 as in corridor_check.snr10)
    w1, w2 = max(0, k0 - int(5 * fs)), min(len(x), k0 + int(15 * fs))
    seg = x[w1:w2]
    s10 = float("nan")
    if len(seg) > n10:
        mov = np.sqrt(np.convolve(seg ** 2, np.ones(n10) / n10, mode="valid"))
        s10 = float(mov.max() / noise)
    # crest factor: peak / RMS of the 10 s centered on the peak
    c1, c2 = max(0, kp - n10 // 2), min(len(x), kp + n10 // 2)
    crest = pgv / cc.rms(x[c1:c2]) if c2 > c1 else float("nan")
    # excess kurtosis of onset - 1 s to onset + 4 s (0 for Gaussian noise)
    k1, k2 = max(0, k0 - int(fs)), min(len(x), k0 + int(4 * fs))
    seg = x[k1:k2]
    kurt = (float(np.mean((seg - seg.mean()) ** 4) / np.var(seg) ** 2 - 3.0)
            if len(seg) > 10 and np.var(seg) > 0 else float("nan"))
    # dominant frequency: spectral peak (1-10 Hz) of onset - 0.5 s to onset + 3.5 s, Hann
    d1, d2 = max(0, k0 - int(0.5 * fs)), min(len(x), k0 + int(3.5 * fs))
    seg = x[d1:d2] * np.hanning(d2 - d1)
    nf = 4 * len(seg)
    sp = np.abs(np.fft.rfft(seg, nf))
    f = np.fft.rfftfreq(nf, 1.0 / fs)
    inb = (f >= BAND[0]) & (f <= BAND[1])
    fdom = float(f[inb][np.argmax(sp[inb])]) if inb.any() else float("nan")
    return {"onset_s": round(float(onset_s), 2), "peak_s": round(float(t[kp]), 2),
            "pgv_um_s": round(pgv * 1e6, 3), "snr10": round(s10, 1),
            "crest": round(float(crest), 2), "kurtosis": round(kurt, 1),
            "f_dom_hz": round(fdom, 1), "noise_nm_s": round(noise * 1e9, 1)}


def detect(tr, t0, window=SCAN, r_on=None, a_min=None, noise=None):
    """Impulsive arrivals on one 1-10 Hz velocity trace in window (s after T0).
    Trigger: STA/LTA >= r_on and STA >= a_min x noise RMS. Each trigger's onset is refined
    with the AIC picker in -1 s to +1.5 s around the sample of largest STA/LTA (within
    LOOK_S of the trigger). No second pick within DEAD_S. Returns a list of measure() dicts plus
    'ratio' (the largest STA/LTA) and 'sta_noise' (largest STA / noise RMS)."""
    r_on = R_ON if r_on is None else r_on
    a_min = A_MIN if a_min is None else a_min
    noise = noise_rms(tr, t0) if noise is None else noise
    if not np.isfinite(noise) or noise <= 0:
        return []
    fs = tr.stats.sampling_rate
    t = times_after_t0(tr, t0)
    ratio, sta = sta_lta(tr.data, fs)
    ok = (t >= window[0]) & (t <= window[1]) & np.isfinite(ratio)
    idx = np.flatnonzero(ok & (ratio >= r_on) & (sta >= a_min * noise))
    picks, last = [], -np.inf
    for k in idx:
        if t[k] < last + DEAD_S:
            continue
        k3 = min(len(t), k + int(LOOK_S * fs))
        kk = k + int(np.nanargmax(ratio[k:k3]))
        on = aic_onset(tr.data, fs, max(0, kk - int(1.0 * fs)), min(len(t), kk + int(1.5 * fs)))
        m = measure(tr, t0, t[on], noise)
        m["ratio"] = round(float(ratio[kk]), 2)
        m["sta_noise"] = round(float(np.nanmax(sta[k:k3]) / noise), 1)
        picks.append(m)
        last = max(t[on], t[k])
    return picks


def max_ratio(tr, t0, window, noise, a_min=None):
    """Largest STA/LTA in window (s after T0) among samples with STA >= a_min x noise
    (0 if none), and the largest STA/LTA there regardless of amplitude."""
    a_min = A_MIN if a_min is None else a_min
    fs = tr.stats.sampling_rate
    t = times_after_t0(tr, t0)
    ratio, sta = sta_lta(tr.data, fs)
    sel = (t >= window[0]) & (t <= window[1]) & np.isfinite(ratio)
    if not sel.any():
        return float("nan"), float("nan")
    big = sel & (sta >= a_min * noise)
    return (float(np.nanmax(ratio[big])) if big.any() else 0.0), float(np.nanmax(ratio[sel]))


# ---------------------------------------------------------------------------- coherence

R_NB = 50.0        # km: neighbors for the local plane-wave test
V_MIN = 0.28       # km/s: slowest apparent speed searched (below the speed of sound, so that
                   # sound from the pad and booms are both found and then told apart)
TOL = 3.0          # s: a neighbor's pick fits the local plane wave within this
MIN_STA = 4        # stations (the pick's own included) for a coherent local plane wave
S_STEP = 0.04      # s/km: slowness grid step


def fit_plane(xy, t):
    """Least-squares plane wave t = t_c + s . (x - x_c) through station positions xy (km,
    east/north) and times t (s). Returns dict: apparent speed (km/s), propagation azimuth
    (deg, the direction the wave moves), back-azimuth (deg, where it comes from), slowness
    (s/km), residuals (s), rms (s), and the 1-sigma error of the speed from the residuals."""
    xy = np.asarray(xy, float)
    t = np.asarray(t, float)
    if len(t) < 3:
        return None
    xc = xy.mean(axis=0)
    A = np.c_[np.ones(len(t)), xy - xc]
    c, *_ = np.linalg.lstsq(A, t, rcond=None)
    r = t - A @ c
    s = c[1:]
    smag = float(np.hypot(*s))
    dof = max(1, len(t) - 3)
    sig2 = float(np.sum(r ** 2) / dof)
    try:
        cov = sig2 * np.linalg.inv(A.T @ A)
        ds = float(np.sqrt(max(0.0, (s @ cov[1:, 1:] @ s) / smag ** 2))) if smag > 0 else float("nan")
    except np.linalg.LinAlgError:
        ds = float("nan")
    paz = float(np.degrees(np.arctan2(s[0], s[1])) % 360)
    v = 1.0 / smag if smag > 0 else float("inf")
    dv = v * ds / smag if smag > 0 and np.isfinite(ds) else float("nan")
    return {"v_app_km_s": v, "v_app_err_km_s": dv, "prop_az_deg": paz,
            "back_az_deg": (paz + 180.0) % 360, "slowness_s_km": [float(s[0]), float(s[1])],
            "t_center_s": float(c[0]), "center_xy_km": [float(xc[0]), float(xc[1])],
            "residuals_s": [float(x) for x in r], "rms_s": float(np.sqrt(np.mean(r ** 2))),
            "n": int(len(t))}


def fit_source(d_km, t):
    """Least-squares t = t_src + d / v (a point source at a known place, v free)."""
    d = np.asarray(d_km, float)
    t = np.asarray(t, float)
    if len(t) < 3 or np.ptp(d) < 1.0:
        return None
    A = np.c_[np.ones(len(t)), d]
    c, *_ = np.linalg.lstsq(A, t, rcond=None)
    r = t - A @ c
    dof = max(1, len(t) - 2)
    cov = float(np.sum(r ** 2) / dof) * np.linalg.inv(A.T @ A)
    v = 1.0 / c[1] if c[1] != 0 else float("inf")
    return {"t_src_s": float(c[0]), "t_src_err_s": float(np.sqrt(cov[0, 0])), "v_km_s": float(v),
            "v_err_km_s": float(abs(v) * np.sqrt(cov[1, 1]) / abs(c[1])) if c[1] != 0 else float("nan"),
            "residuals_s": [float(x) for x in r], "rms_s": float(np.sqrt(np.mean(r ** 2))), "n": int(len(t))}


def _slowness_grid(v_min=V_MIN, step=S_STEP):
    g = np.arange(-1.0 / v_min, 1.0 / v_min + 1e-9, step)
    sx, sy = np.meshgrid(g, g)
    keep = np.hypot(sx, sy) <= 1.0 / v_min
    return sx[keep], sy[keep]


def local_plane_waves(flat, geo, r_nb=R_NB, v_min=V_MIN, tol=TOL, min_sta=MIN_STA):
    """For each pick (flat: list of (sid, pick)), the local plane wave through it that
    fits picks at the most neighboring stations (within r_nb km) within +-tol s: grid search
    over slowness (apparent speeds >= v_min), then least squares on the matched picks with
    outliers (> tol) dropped. Returns per pick None or {"matched": [pick indices, own
    included], "fit": fit_plane(...)} when >= min_sta stations fit."""
    n = len(flat)
    if not n:
        return []
    T = np.array([p["onset_s"] for _, p in flat])
    S = np.array([sid for sid, _ in flat])
    X = np.array([[geo[s]["x"], geo[s]["y"]] for s in S])
    SX, SY = _slowness_grid(v_min)
    out = []
    for i in range(n):
        d = np.hypot(*(X - X[i]).T)
        cand = np.flatnonzero((d <= r_nb) & (S != S[i]) & (np.abs(T - T[i]) <= d / v_min + tol))
        stas = sorted(set(S[cand]))
        if len(stas) < min_sta - 1:
            out.append(None)
            continue
        dx = X[cand] - X[i]
        pred = T[i] + SX[:, None] * dx[:, 0] + SY[:, None] * dx[:, 1]
        res = np.abs(T[cand][None, :] - pred)
        cnt = np.zeros(len(SX))
        sse = np.zeros(len(SX))
        for st in stas:
            cols = np.flatnonzero(S[cand] == st)
            m = res[:, cols].min(axis=1)
            hit = m <= tol
            cnt += hit
            sse += np.where(hit, m ** 2, 0.0)
        best = np.flatnonzero(cnt == cnt.max())
        g = best[np.argmin(sse[best])]
        if cnt[g] < min_sta - 1:
            out.append(None)
            continue
        # matched picks: per station the one closest to the grid plane wave
        matched = [i]
        for st in stas:
            cols = np.flatnonzero(S[cand] == st)
            j = cols[np.argmin(res[g, cols])]
            if res[g, j] <= tol:
                matched.append(int(cand[j]))
        # least squares; drop the worst outlier (never the pick itself) while > tol
        while True:
            f = fit_plane(X[matched], T[matched])
            r = np.abs(np.asarray(f["residuals_s"]))
            r[0] = -1
            if r.max() <= tol or len(matched) <= min_sta:
                break
            matched.pop(int(np.argmax(r)))
        if len(matched) < min_sta or f["rms_s"] > tol or f["v_app_km_s"] < 0.9 * v_min:
            out.append(None)
            continue
        out.append({"matched": matched, "fit": f})
    return out


def _local_prediction(geo, members, T, sid, r_nb=R_NB, k_max=6):
    """Time predicted at station sid by a plane wave through the arrival's picks at the
    nearest (up to k_max) member stations within r_nb km; None if fewer than 3."""
    x = np.array([geo[sid]["x"], geo[sid]["y"]])
    near = []
    for s2, j in members.items():
        if s2 == sid:
            continue
        d = float(np.hypot(geo[s2]["x"] - x[0], geo[s2]["y"] - x[1]))
        if d <= r_nb:
            near.append((d, s2, j))
    near.sort()
    near = near[:k_max]
    if len(near) < 3:
        return None, None
    xy = np.array([[geo[s2]["x"], geo[s2]["y"]] for _, s2, _ in near])
    f = fit_plane(xy, [T[j] for _, _, j in near])
    if f is None or f["rms_s"] > TOL:
        return None, f
    s = np.asarray(f["slowness_s_km"])
    return f["t_center_s"] + float(s @ (x - np.asarray(f["center_xy_km"]))), f


def group_arrivals(flat, geo, local, tol=TOL, r_nb=R_NB, min_sta=MIN_STA):
    """Coherent picks -> arrivals, by region growing. Seeds: the coherent picks with the
    most matched stations first (then the larger SNR10). An arrival starts as the seed's
    local plane wave (one pick per station); a station within r_nb km joins when its pick
    is within tol s of the time predicted by a plane wave through the arrival's picks at
    its nearest (3 to 6) member stations. Then each member is checked the same way
    against the others (leave one out) and dropped if it misses by more than 1.5 x tol.
    Picks are used by one arrival only. Returns dicts: picks (indices into flat), the
    plane-wave fit over all of them, and the fit to sound from the pad t = t_src + d / v."""
    n = len(flat)
    if not n:
        return []
    T = np.array([p["onset_s"] for _, p in flat])
    S = np.array([sid for sid, _ in flat])
    order = sorted((i for i in range(n) if local[i] is not None),
                   key=lambda i: (-len(local[i]["matched"]), -(flat[i][1]["snr10"] or 0)))
    used = set()
    arrivals = []
    for i in order:
        if i in used:
            continue
        members = {}
        for j in local[i]["matched"]:
            if j not in used and S[j] not in members:
                members[S[j]] = j
        if len(members) < min_sta or S[i] not in members:
            continue
        grown = True
        while grown:
            grown = False
            cands = sorted({S[j] for j in range(n) if j not in used and S[j] not in members})
            for sid in cands:
                pred, _ = _local_prediction(geo, members, T, sid, r_nb)
                if pred is None:
                    continue
                js = [j for j in np.flatnonzero(S == sid) if j not in used]
                if not js:
                    continue
                j = min(js, key=lambda j: abs(T[j] - pred))
                if abs(T[j] - pred) <= tol:
                    members[sid] = int(j)
                    grown = True
        for sid in list(members):  # leave-one-out check
            pred, _ = _local_prediction(geo, members, T, sid, r_nb)
            if pred is not None and abs(T[members[sid]] - pred) > 1.5 * tol:
                del members[sid]
        if len(members) < min_sta:
            continue
        idx = sorted(members.values(), key=lambda j: T[j])
        used.update(idx)
        xy = [[geo[S[j]]["x"], geo[S[j]]["y"]] for j in idx]
        arrivals.append({"picks": [int(j) for j in idx], "plane": fit_plane(xy, T[idx]),
                         "pad_fit": fit_source([geo[S[j]]["km_pad"] for j in idx], T[idx])})
    arrivals.sort(key=lambda a: T[a["picks"]].min())
    return arrivals


# ---------------------------------------------------------------------------- classification

V_SOUND = 0.34      # km/s: sound from the pad (corridor_check.BOOM_SPEED)
PAD_LAG = (-15.0, 50.0)   # s: t - d_pad / 0.34 in this range: could be the onset of the
                          # launch rumble (sound from the pad and the low rocket)
V_BOOM = 0.33       # km/s: an ascent-boom arrival sweeps at least about this fast
V_SEISMIC = 2.5     # km/s: faster sweeps are taken as seismic (earthquakes, blasts)
BAZ_SECTOR = 75.0   # deg: an ascent boom comes from within this of the direction to the pad
ASCENT_END = (200.0, 0.25)   # s, km/s: ascent booms arrive before T0 + 200 s + d_pad / 0.25
FLY_WIN = (-30.0, 25.0)      # s around the flyback boom's measured peak (corridor check)
FLY_PRED_WIN = (-60.0, 75.0)  # s around landing - 40 s + d_LZ / 0.34 where it was not seen
POSSIBLE_RATIO = 2.5  # STA/LTA for a "possible" at the time predicted by the neighbors
POSSIBLE_AMP = 2.0    # STA / noise RMS for that


def _angle_diff(a, b):
    return abs((a - b + 180.0) % 360.0 - 180.0)


def flyback_window(L, meta, sid, geo):
    """(t1, t2) s after T0 of the flyback boom at an LZ-4 launch, or None. Around the
    corridor check's measured peak where the boom was seen there; else around the
    prediction landing - 40 s + d_LZ / 0.34 km/s, wider."""
    b = meta["booms"].get(L["key"])
    if not b or b.get("landing_s") is None:
        return None
    r = b["stations"].get(sid)
    if r and r.get("boom_seen") and r.get("boom_peak_s") is not None:
        return (r["boom_peak_s"] + FLY_WIN[0], r["boom_peak_s"] + FLY_WIN[1])
    pred = b["landing_s"] - FLYBACK_LEAD + geo[sid]["km_lz4"] / V_SOUND
    return (pred + FLY_PRED_WIN[0], pred + FLY_PRED_WIN[1])


def classify_arrival(arr, flat, geo, L, meta):
    """Type of a coherent arrival: seismic, flyback, after-flyback, pad sound, other or
    ascent (an ascent-boom candidate), with the reason."""
    idx = arr["picks"]
    sids = [flat[i][0] for i in idx]
    t = np.array([flat[i][1]["onset_s"] for i in idx])
    d = np.array([geo[s]["km_pad"] for s in sids])
    pl = arr["plane"]
    lag = t - d / V_SOUND
    if pl["v_app_km_s"] >= V_SEISMIC:
        return "seismic", f"sweeps at {pl['v_app_km_s']:.1f} km/s"
    wins = [flyback_window(L, meta, s, geo) for s in sids]
    if any(w is not None for w in wins):
        inside = sum(w is not None and w[0] <= x <= w[1] for w, x in zip(wins, t))
        after = sum(w is not None and x > w[1] for w, x in zip(wins, t))
        if inside >= 0.5 * len(t):
            return "flyback", f"{inside} of {len(t)} picks in the flyback-boom window"
        if after >= 0.5 * len(t):
            return "after flyback", f"{after} of {len(t)} picks after the flyback-boom window"
    if np.median(lag) <= PAD_LAG[1]:
        return "pad sound", f"median t - d/0.34 = {np.median(lag):.0f} s (rumble onset)"
    cx, cy = pl["center_xy_km"]
    az_pad = float(np.degrees(np.arctan2(-cx, -cy)) % 360)  # from the centroid to the pad
    if _angle_diff(pl["back_az_deg"], az_pad) > BAZ_SECTOR:
        return "other", (f"comes from {pl['back_az_deg']:.0f} deg, not from the pad side "
                         f"({az_pad:.0f} deg)")
    if pl["v_app_km_s"] + 2 * (pl["v_app_err_km_s"] or 0) < V_BOOM:
        return "other", f"subsonic sweep ({pl['v_app_km_s']:.3f} km/s)"
    if np.median(t) > ASCENT_END[0] + np.median(d) / ASCENT_END[1]:
        return "late", f"after T0 + {ASCENT_END[0]:.0f} s + d/{ASCENT_END[1]} km/s"
    return "ascent", (f"sweeps at {pl['v_app_km_s']:.3f} km/s from {pl['back_az_deg']:.0f} deg; "
                      f"{np.median(lag):.0f} s after sound from the pad")


def analyze_launch(L, traces, geo, meta):
    """Picks, coherent arrivals and their types for one launch. Returns
    {"picks": {sid: [pick]}, "flat": [(sid, pick)], "arrivals": [arrival + type]}."""
    t0 = UTCDateTime(L["t0"])
    picks = {sid: detect(tr, t0) for sid, tr in traces.items()}
    flat = [(sid, p) for sid in sorted(picks) for p in picks[sid]]
    local = local_plane_waves(flat, geo)
    arrivals = group_arrivals(flat, geo, local)
    for k, a in enumerate(arrivals):
        a["id"] = k + 1
        a["type"], a["why"] = classify_arrival(a, flat, geo, L, meta)
    for i, (sid, p) in enumerate(flat):
        p["coherent"] = local[i] is not None
        p["arrival"] = next((a["id"] for a in arrivals if i in a["picks"]), None)
        w = flyback_window(L, meta, sid, geo)
        p["in_flyback_window"] = bool(w and w[0] <= p["onset_s"] <= w[1])
    return {"picks": picks, "flat": flat, "arrivals": arrivals}


def station_verdicts(L, traces, geo, res):
    """Automatic ascent-boom verdict per station: "seen" (a pick in an ascent arrival with
    SNR10 >= 3), "possible" (a pick there with SNR10 < 3, or, at a station near an ascent
    arrival without such a pick, STA/LTA >= 2.5 and STA >= 2 x noise within TOL + 2 s of
    the time its neighbors predict), else "no". Returns {sid: entry}."""
    t0 = UTCDateTime(L["t0"])
    flat, arrivals = res["flat"], res["arrivals"]
    asc = [a for a in arrivals if a["type"] == "ascent"]
    out = {}
    for sid, tr in traces.items():
        noise = noise_rms(tr, t0)
        e = {"km_pad": round(geo[sid]["km_pad"], 1), "az_pad": round(geo[sid]["az_pad"], 1),
             "channel": tr.stats.channel, "noise_nm_s": round(noise * 1e9, 1) if np.isfinite(noise) else None}
        mine = [(a, i) for a in asc for i in a["picks"] if flat[i][0] == sid]
        if mine:
            a, i = max(mine, key=lambda ai: len(ai[0]["picks"]))
            p = flat[i][1]
            e.update({k: p[k] for k in ("onset_s", "peak_s", "snr10", "pgv_um_s", "ratio", "kurtosis",
                                        "crest", "f_dom_hz")})
            e["arrival"] = a["id"]
            e["verdict_auto"] = "seen" if (p["snr10"] or 0) >= cc.SEEN_SNR10 else "possible"
            e["rule"] = "pick in a coherent ascent arrival"
            others = [flat[j][1]["onset_s"] for b, j in mine if j != i]
            if others:
                e["other_ascent_onsets_s"] = others
        else:
            e["verdict_auto"] = "no"
            e["rule"] = "no pick in a coherent ascent arrival"
            best = None
            for a in asc:
                members = {flat[i][0]: i for i in a["picks"]}
                T = {i: flat[i][1]["onset_s"] for i in a["picks"]}
                pred, _ = _local_prediction(geo, members, T, sid)
                if pred is None:
                    continue
                w = (pred - TOL - 2.0, pred + TOL + 2.0)
                r_amp, r_any = max_ratio(tr, t0, w, noise, a_min=POSSIBLE_AMP)
                if best is None or r_amp > best[1]:
                    best = (a, r_amp, pred)
            if best is not None:
                a, r_amp, pred = best
                e["predicted_s"] = round(pred, 1)
                e["ratio_at_predicted"] = round(r_amp, 2)
                if r_amp >= POSSIBLE_RATIO:
                    fs = tr.stats.sampling_rate
                    t = times_after_t0(tr, t0)
                    ratio, sta = sta_lta(tr.data, fs)
                    sel = np.flatnonzero((t >= pred - TOL - 2) & (t <= pred + TOL + 2)
                                         & (sta >= POSSIBLE_AMP * noise))
                    kk = sel[np.nanargmax(ratio[sel])]
                    on = aic_onset(tr.data, fs, max(0, kk - int(fs)), min(len(t), kk + int(1.5 * fs)))
                    p = measure(tr, t0, t[on], noise)
                    e.update({k: p[k] for k in ("onset_s", "peak_s", "snr10", "pgv_um_s", "kurtosis",
                                                "crest", "f_dom_hz")})
                    e["ratio"] = round(r_amp, 2)
                    e["arrival"] = a["id"]
                    e["verdict_auto"] = "possible"
                    e["rule"] = "weak impulse where the neighbors predict it"
        out[sid] = e
    return out


# ---------------------------------------------------------------------------- late arrival (NROL-136)

LATE_DMIN = 100.0           # km from LZ-4: stations looked at for the late arrival
LATE_AFTER = (45.0, 200.0)  # s after the fitted flyback-boom onset: the late-arrival window
LATE_R, LATE_A = 3.0, 3.0   # STA/LTA and STA / noise for a late onset (and a flyback onset)


def onset_in_window(tr, t0, window, noise, r_min=LATE_R, a_min=LATE_A):
    """The most impulsive onset in window (s after T0): the sample of largest STA/LTA
    among those with STA >= a_min x noise, refined by AIC; None if STA/LTA < r_min."""
    fs = tr.stats.sampling_rate
    t = times_after_t0(tr, t0)
    ratio, sta = sta_lta(tr.data, fs)
    sel = np.flatnonzero((t >= window[0]) & (t <= window[1]) & np.isfinite(ratio)
                         & (sta >= a_min * noise))
    if not len(sel):
        return None
    kk = sel[np.nanargmax(ratio[sel])]
    if ratio[kk] < r_min:
        return None
    on = aic_onset(tr.data, fs, max(0, kk - int(fs)), min(len(t), kk + int(1.5 * fs)))
    m = measure(tr, t0, t[on], noise)
    m["ratio"] = round(float(ratio[kk]), 2)
    # largest peak in the 30 s after the onset (booms come in groups)
    k1, k2 = on, min(len(t), on + int(30 * fs))
    m["pgv30_um_s"] = round(float(np.max(np.abs(tr.data[k1:k2]))) * 1e6, 3)
    return m


def late_arrival(L, traces, geo, meta, late_eye=None, dmin=LATE_DMIN):
    """Flyback-boom onsets and the arrival that follows them at an LZ-4 launch.

    1. Flyback onsets: at stations where the corridor check saw the boom, the most
       impulsive onset in its peak - 30 s to peak + 10 s. Fit t = t_src + d_LZ4 / v.
    2. Late arrival: at stations >= dmin km from LZ-4, the most impulsive onset (STA/LTA >=
       3) 45 to 200 s after the fitted flyback time there. late_eye {sid: (keep, why)}
       overrides by eye.
    3. Fits of both sets at the stations with both: (a) t = t_src + d_LZ4 / v, (b) plane wave.
    Returns a dict for the JSON."""
    t0 = UTCDateTime(L["t0"])
    b = meta["booms"].get(L["key"])
    if not b or b.get("landing_s") is None:
        return None
    late_eye = late_eye or {}
    fly = {}
    for sid, tr in traces.items():
        r = b["stations"].get(sid)
        if not r or not r.get("boom_seen") or r.get("boom_peak_s") is None:
            continue
        m = onset_in_window(tr, t0, (r["boom_peak_s"] - 30.0, r["boom_peak_s"] + 10.0),
                            noise_rms(tr, t0), r_min=2.0, a_min=2.0)
        if m:
            fly[sid] = m
    sids = sorted(fly, key=lambda s: geo[s]["km_lz4"])
    f_all = fit_source([geo[s]["km_lz4"] for s in sids], [fly[s]["onset_s"] for s in sids])
    stations = {}
    for sid, tr in traces.items():
        d = geo[sid]["km_lz4"]
        if d < dmin:
            continue
        noise = noise_rms(tr, t0)
        pred = f_all["t_src_s"] + d / f_all["v_km_s"]
        e = {"km_lz4": round(d, 1), "az_lz4": round(geo[sid]["az_lz4"], 1),
             "flyback_fit_s": round(pred, 1)}
        if sid in fly:
            e["flyback"] = fly[sid]
        m = onset_in_window(tr, t0, (pred + LATE_AFTER[0], pred + LATE_AFTER[1]), noise)
        if m:
            e["late"] = m
        auto = "no" if not m else ("seen" if (m["snr10"] or 0) >= cc.SEEN_SNR10 else "possible")
        e["late_verdict_auto"] = auto
        eye = late_eye.get(sid)
        e["late_verdict"] = eye[0] if eye else auto
        e["late_verdict_by"] = "eye" if eye else "auto"
        if eye:
            e["late_eye_note"] = eye[1]
        if e["late_verdict"] == "seen" and "flyback" in e:
            e["late_minus_flyback_s"] = round(m["onset_s"] - e["flyback"]["onset_s"], 1)
            e["late_over_flyback_pgv30"] = round(m["pgv30_um_s"] / e["flyback"]["pgv30_um_s"], 2)
        stations[sid] = e
    both = sorted([s for s, e in stations.items() if e["late_verdict"] == "seen" and "flyback" in e],
                  key=lambda s: geo[s]["km_lz4"])
    late_s = sorted([s for s, e in stations.items() if e["late_verdict"] == "seen"],
                    key=lambda s: geo[s]["km_lz4"])

    def fits(ss, which):
        if len(ss) < 3:
            return None
        t = [stations[s][which]["onset_s"] for s in ss]
        return {"stations": ss,
                "point_source_lz4": fit_source([geo[s]["km_lz4"] for s in ss], t),
                "plane_wave": fit_plane([[geo[s]["x"], geo[s]["y"]] for s in ss], t)}
    far = [s for s in sids if geo[s]["km_lz4"] >= dmin]
    f_far = None
    if len(far) >= 3:
        f_far = {"stations": far,
                 "point_source_lz4": fit_source([geo[s]["km_lz4"] for s in far], [fly[s]["onset_s"] for s in far]),
                 "plane_wave": fit_plane([[geo[s]["x"], geo[s]["y"]] for s in far],
                                         [fly[s]["onset_s"] for s in far])}
    return {"flyback_fit_all": dict(f_all, stations=sids),
            "flyback_fits_far": f_far,
            "stations": stations,
            "fits_flyback_where_late": fits(both, "flyback"),
            "fits_late": fits(late_s, "late"),
            "late_minus_flyback_s": [stations[s]["late_minus_flyback_s"] for s in both],
            "late_over_flyback_pgv30": [stations[s]["late_over_flyback_pgv30"] for s in both]}


ISOLATED_KM = 45.0          # a station whose nearest neighbor is farther than this
ISOLATED_REPEAT = (5, 10.0)  # ... is "seen" when its impulse comes at the same time after T0
                             # (within +-10 s of the median) at >= 5 launches


def isolated_stations(geo):
    ids = list(geo)
    out = []
    for s in ids:
        d = min(np.hypot(geo[s]["x"] - geo[o]["x"], geo[s]["y"] - geo[o]["y"]) for o in ids if o != s)
        if d > ISOLATED_KM:
            out.append(s)
    return out


def isolated_rule(sid, geo, picks_by_launch):
    """Repeat test for a station with no neighbor to confirm it: per launch, its most
    impulsive pick later than the rumble onset (t - d/0.34 > 50 s) and before the end of the
    ascent window; the median time over launches; picks within +-10 s of it at >= 5
    launches -> seen (SNR10 >= 3) or possible. Returns ({launch key: pick or None}, median)."""
    d = geo[sid]["km_pad"]
    best = {}
    for key, picks in picks_by_launch.items():
        cand = [p for p in picks.get(sid, []) if p["onset_s"] - d / V_SOUND > PAD_LAG[1]
                and p["onset_s"] <= ASCENT_END[0] + d / ASCENT_END[1]]
        best[key] = max(cand, key=lambda p: p["ratio"]) if cand else None
    times = [p["onset_s"] for p in best.values() if p]
    if not times:
        return {k: None for k in best}, None
    med = float(np.median(times))
    hits = {k: (p if p and abs(p["onset_s"] - med) <= ISOLATED_REPEAT[1] else None) for k, p in best.items()}
    if sum(1 for p in hits.values() if p) < ISOLATED_REPEAT[0]:
        return {k: None for k in best}, med
    return hits, med


def late_window_check(L, traces, geo, sids, window, tol=20.0):
    """Is there an arrival like NROL-136's late one at another launch? At the stations sids,
    the most impulsive onset in window (s after T0; STA/LTA >= 3, STA >= 3 x noise) and
    its SNR10. 'n_with_onset': stations with such an onset and SNR10 >= 3; 'n_together':
    the most of those within +-tol s of each other (a coherent arrival needs several)."""
    t0 = UTCDateTime(L["t0"])
    out = {}
    for sid in sids:
        if sid not in traces:
            continue
        tr = traces[sid]
        m = onset_in_window(tr, t0, window, noise_rms(tr, t0))
        out[sid] = None if m is None else {k: m[k] for k in ("onset_s", "ratio", "snr10", "pgv_um_s")}
    on = sorted(v["onset_s"] for v in out.values() if v and (v["snr10"] or 0) >= cc.SEEN_SNR10)
    together = max((sum(1 for y in on if 0 <= y - x <= 2 * tol) for x in on), default=0)
    return {"window_s": list(window), "stations": out, "n_with_onset": len(on), "n_together": together}


# ---------------------------------------------------------------------------- plotting

def plot_section(traces, t0, rows, path, window=(-60.0, 1200.0), title="", y=None,
                 norm="noise", clip=20.0, gain=0.48, marks=None, curves=None, labels=None,
                 vlines=None, figsize=None, dpi=110, time_unit="min", lw=0.3):
    """Record section of 1-10 Hz traces, one row per station.

    traces: {sid: Trace}; t0: UTCDateTime; rows: station ids, bottom to top.
    y: None (one row per station) or {sid: value} (e.g. km from the pad; then gain is in
       those units). norm: "noise" (trace / noise RMS, clipped at +-clip) or "peak" (trace /
       its peak in the window, clipped at +-clip as a fraction of the peak, e.g. 0.5).
    marks: {sid: [(t_s, style dict), ...]} small markers drawn on the trace (picks).
    curves: [{"t": {sid: t_s}, "style": {...}, "label": str}], drawn across rows (e.g.
       predicted arrivals from a model). labels: {sid: text} at the left of each row.
    vlines: [(t_s, style dict)]. Times in s after T0; the axis is in minutes or seconds.
    Returns the figure path."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    u = 60.0 if time_unit == "min" else 1.0
    rows = [s for s in rows if s in traces]
    ypos = {s: (i if y is None else y[s]) for i, s in enumerate(rows)}
    if figsize is None:
        figsize = (12, 0.26 * len(rows) + 1.6)
    fig, ax = plt.subplots(figsize=figsize)
    for s in rows:
        tr = traces[s]
        t = times_after_t0(tr, t0)
        sel = (t >= window[0]) & (t <= window[1])
        x = tr.data[sel]
        if not len(x):
            continue
        if norm == "noise":
            nz = noise_rms(tr, t0)
            xs = np.clip(x / (nz * clip), -1, 1) if nz and np.isfinite(nz) else 0 * x
        else:
            pk = np.max(np.abs(x)) or 1.0
            xs = np.clip(x / (pk * clip), -1, 1)
        ax.plot(t[sel] / u, ypos[s] + gain * xs, lw=lw, color="k", rasterized=True)
        for tm, style in (marks or {}).get(s, []):
            st = {"marker": "v", "color": "r", "ms": 4, "ls": "none"}
            st.update(style)
            ax.plot([tm / u], [ypos[s] + gain * 1.05], **st)
        if labels and s in labels:
            ax.text(window[0] / u, ypos[s], labels[s] + " ", ha="right", va="center", fontsize=6)
    for c in curves or []:
        pts = sorted((ypos[s], tm) for s, tm in c["t"].items() if s in ypos and tm is not None)
        if pts:
            st = {"color": "tab:blue", "lw": 0.9}
            st.update(c.get("style", {}))
            ax.plot([p[1] / u for p in pts], [p[0] for p in pts], label=c.get("label"), **st)
    for tm, style in vlines or []:
        st = {"color": "0.6", "lw": 0.6}
        st.update(style)
        ax.axvline(tm / u, **st)
    if y is None:
        ax.set_yticks([])
    ax.set_xlim(window[0] / u, window[1] / u)
    ax.set_xlabel("minutes after T0" if u == 60 else "s after T0")
    ax.set_title(title, fontsize=8)
    if any(c.get("label") for c in curves or []):
        ax.legend(fontsize=6, loc="upper left")
    fig.tight_layout()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fig.savefig(path, dpi=dpi)
    plt.close(fig)
    return path


TYPE_STYLE = {
    "ascent": {"color": "red", "marker": "v", "ms": 6},
    "flyback": {"color": "blue", "marker": "v", "ms": 5},
    "after flyback": {"color": "magenta", "marker": "v", "ms": 6},
    "pad sound": {"color": "0.55", "marker": "v", "ms": 4},
    "ascent, rejected by eye": {"color": "salmon", "marker": "v", "ms": 4},
    "seismic": {"color": "green", "marker": "v", "ms": 5},
    "late": {"color": "purple", "marker": "v", "ms": 5},
    "other": {"color": "purple", "marker": "v", "ms": 4},
    None: {"color": "orange", "marker": "v", "ms": 3},
}


def plot_launch(L, traces, geo, res, verdicts, path, sort="distance", window=(60.0, 1200.0),
                eye=None, dpi=90):
    """Record section of one launch with the picks colored by arrival type (red: ascent
    boom; blue: flyback boom; magenta: after the flyback boom; gray: rumble onset; green:
    seismic; purple: other coherent; small orange: picks that fit no arrival). Open red
    circles: "possible" at the time the neighbors predict. Labels: station, km and
    azimuth from the pad, verdict (e = by eye). Blue ticks: sound from the pad at 0.34 km/s."""
    t0 = UTCDateTime(L["t0"])
    key = "km_pad" if sort == "distance" else "az_pad"
    rows = sorted(traces, key=lambda s: (geo[s][key], geo[s]["km_pad"]))
    types = {a["id"]: a["type"] for a in res["arrivals"]}
    marks = {}
    for sid, p in res["flat"]:
        st = dict(TYPE_STYLE[types.get(p["arrival"])])
        marks.setdefault(sid, []).append((p["onset_s"], st))
    labels = {}
    for sid in rows:
        v = verdicts.get(sid, {})
        ve = v.get("verdict", v.get("verdict_auto", ""))
        tag = {"seen": "SEEN", "possible": "poss", "no": "-"}.get(ve, ve)
        if v.get("verdict_by") == "eye":
            tag += "e"
        labels[sid] = f"{sid} {geo[sid]['km_pad']:.0f} km {geo[sid]['az_pad']:.0f}d {tag}"
        if v.get("rule", "").startswith("weak") and v.get("onset_s") is not None:
            marks.setdefault(sid, []).append((v["onset_s"], {"color": "red", "marker": "o",
                                                             "mfc": "none", "ms": 6}))
        marks.setdefault(sid, []).append((geo[sid]["km_pad"] / V_SOUND,
                                          {"color": "tab:blue", "marker": "|", "ms": 6}))
    n_asc = sum(a["type"] == "ascent" for a in res["arrivals"])
    title = (f"{L['label']} ({L['landing']}): 1-10 Hz velocity / noise RMS, clipped at 20; sorted by "
             f"{sort}. Red: ascent-boom picks ({n_asc} arrivals); blue: flyback; magenta: after "
             f"flyback; gray: rumble onset; purple: other; orange: no arrival")
    return plot_section(traces, t0, rows, path, window=window, title=title, marks=marks,
                        labels=labels, figsize=(16, 0.3 * len(rows) + 1.6), dpi=dpi,
                        vlines=[(m * 60.0, {"lw": 0.3}) for m in range(1, 21)])


def plot_zoom(L, traces, geo, res, verdicts, path, window=(250.0, 700.0), dmin=60.0, dpi=90):
    """Zoom on the ascent-boom window at the stations beyond dmin km: each trace scaled to
    its peak in the window (so the shape of each arrival shows), picks colored as in
    plot_launch, labels with the verdict (e = by eye), sorted by distance."""
    t0 = UTCDateTime(L["t0"])
    rows = sorted([s for s in traces if geo[s]["km_pad"] >= dmin], key=lambda s: geo[s]["km_pad"])
    types = {a["id"]: a["type"] for a in res["arrivals"]}
    marks, labels = {}, {}
    for sid, p in res["flat"]:
        marks.setdefault(sid, []).append((p["onset_s"], dict(TYPE_STYLE[types.get(p["arrival"])])))
    for sid in rows:
        v = verdicts.get(sid, {})
        ve = v.get("verdict", v.get("verdict_auto", ""))
        tag = {"seen": "SEEN", "possible": "poss", "no": "-"}.get(ve, ve) + ("e" if v.get("verdict_by") == "eye" else "")
        snr = v.get("snr10")
        labels[sid] = f"{sid} {geo[sid]['km_pad']:.0f} km {geo[sid]['az_pad']:.0f}d {tag}" + (
            f" {snr:.0f}" if snr is not None and ve != "no" else "")
        if v.get("onset_s") is not None and ve in ("seen", "possible"):
            marks.setdefault(sid, []).append((v["onset_s"], {"color": "red", "marker": "o", "mfc": "none",
                                                             "ms": 7}))
    title = (f"{L['label']} ({L['landing']}): 1-10 Hz, each trace scaled to its peak in the window. "
             "Open circles: the onset used for the verdict; triangles: picks colored by arrival type")
    return plot_section(traces, t0, rows, path, window=window, title=title, norm="peak", clip=1.0,
                        marks=marks, labels=labels, figsize=(16, 0.36 * len(rows) + 1.6), dpi=dpi,
                        time_unit="s", lw=0.35,
                        vlines=[(x, {"lw": 0.3}) for x in np.arange(np.ceil(window[0] / 20) * 20, window[1], 20)])


def plot_late(L, traces, geo, la, path, window=(650.0, 1060.0), dmin=LATE_DMIN, dpi=100):
    """Zoom on the flyback boom and the arrival after it at the far stations: two panels,
    each trace scaled to its peak in the window (left) and in noise units clipped at 30
    (right). Blue: flyback onset; magenta: late onset (filled: seen; open: not)."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    t0 = UTCDateTime(L["t0"])
    rows = sorted([s for s in traces if geo[s]["km_lz4"] >= dmin], key=lambda s: geo[s]["km_lz4"])
    fig, axes = plt.subplots(1, 2, figsize=(16, 0.42 * len(rows) + 1.8), sharey=True)
    for ax, norm in zip(axes, ("peak", "noise")):
        for i, s in enumerate(rows):
            tr = traces[s]
            t = times_after_t0(tr, t0)
            sel = (t >= window[0]) & (t <= window[1])
            x = tr.data[sel]
            sc = np.max(np.abs(x)) if norm == "peak" else 30 * noise_rms(tr, t0)
            ax.plot(t[sel], i + 0.47 * np.clip(x / sc, -1, 1), lw=0.35, color="k", rasterized=True)
            e = la["stations"].get(s, {})
            if "flyback" in e:
                ax.plot([e["flyback"]["onset_s"]], [i + 0.5], "v", color="blue", ms=5)
            if "late" in e:
                ax.plot([e["late"]["onset_s"]], [i + 0.5], "v", color="magenta", ms=6,
                        mfc="magenta" if e.get("late_verdict") == "seen" else "none")
            if norm == "peak":
                ax.text(window[0], i, f"{s} {geo[s]['km_lz4']:.0f} km {geo[s]['az_lz4']:.0f}d ",
                        ha="right", va="center", fontsize=7)
        ax.set_xlim(*window)
        ax.set_yticks([])
        ax.grid(axis="x", lw=0.3)
        ax.set_xlabel("s after T0")
        ax.set_title(f"{L['label']}: 1-10 Hz, " + ("each trace scaled to its peak" if norm == "peak"
                                                     else "noise units, clipped at 30"), fontsize=8)
    fig.tight_layout()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fig.savefig(path, dpi=dpi)
    plt.close(fig)
    return path


# ---------------------------------------------------------------------------- run

CAL_R = (2.5, 3.0, 3.5, 4.0, 5.0, 6.0, 8.0)   # STA/LTA thresholds tried in the calibration
CAL_A = (3.0, 4.0, 6.0)                       # STA / noise thresholds tried


def calibration_rows(L, traces, meta):
    """Per station: the largest STA/LTA (for STA >= a x noise, a in CAL_A) in the noise-only
    control (T0 - 270 s to T0 - 5 s) and, at an LZ-4 launch where the corridor check saw the
    flyback boom, in its peak - 20 s to peak + 10 s (known-good impulses)."""
    t0 = UTCDateTime(L["t0"])
    b = meta["booms"].get(L["key"])
    ctrl, boom = [], []
    for sid, tr in traces.items():
        nz = noise_rms(tr, t0)
        if not np.isfinite(nz):
            continue
        ctrl.append([max_ratio(tr, t0, CONTROL_SCAN, nz, a_min=a)[0] for a in CAL_A])
        r = b["stations"].get(sid) if b else None
        if r and r.get("boom_seen") and r.get("boom_peak_s") is not None:
            w = (r["boom_peak_s"] - 20.0, r["boom_peak_s"] + 10.0)
            boom.append([max_ratio(tr, t0, w, nz, a_min=a)[0] for a in CAL_A])
    return ctrl, boom


def calibration_summary(ctrl, boom):
    C, B = np.array(ctrl, float), np.array(boom, float)
    dur = CONTROL_SCAN[1] - CONTROL_SCAN[0]
    scan = SCAN[1] - SCAN[0]
    table = []
    for ia, a in enumerate(CAL_A):
        for r in CAL_R:
            fc = float(np.mean(C[:, ia] >= r))
            table.append({"r_on": r, "a_min": a, "control_fraction": round(fc, 3),
                          "false_per_station_hour": round(fc / dur * 3600, 2),
                          "false_per_station_scan": round(fc / dur * scan, 2),
                          "flyback_detected": round(float(np.mean(B[:, ia] >= r)), 3)})
    ia = CAL_A.index(A_MIN)
    return {"control_windows": int(len(C)), "control_window_s": [CONTROL_SCAN[0], CONTROL_SCAN[1]],
            "flyback_booms": int(len(B)), "chosen": {"r_on": R_ON, "a_min": A_MIN},
            "chosen_flyback_detected": round(float(np.mean(B[:, ia] >= R_ON)), 3),
            "chosen_control_fraction": round(float(np.mean(C[:, ia] >= R_ON)), 3),
            "table": table}


def launch_summary(L, ver, res, geo):
    """Per-launch summary: counts, ranges, largest SNR10 and PGV, and plane-wave fits of the
    seen onsets (all coherent ascent arrivals together; the isolated station left out)."""
    seen = {s: e for s, e in ver.items() if e["verdict"] == "seen"}
    poss = [s for s, e in ver.items() if e["verdict"] == "possible"]
    out = {"n_stations_with_data": len(ver), "n_seen": len(seen), "n_possible": len(poss),
           "seen": sorted(seen, key=lambda s: geo[s]["km_pad"]),
           "possible": sorted(poss, key=lambda s: geo[s]["km_pad"])}
    iso = {s for s in ver if ver[s].get("rule") == "isolated station, repeat test"}
    net = [s for s in seen if s not in iso]
    out["isolated_seen"] = {s: {k: seen[s].get(k) for k in ("onset_s", "snr10", "pgv_um_s")}
                            for s in seen if s in iso}
    if net:  # the mainland stations (the isolated island station left out)
        out["mainland"] = {
            "n_seen": len(net), "n_possible": len([s for s in poss if s not in iso]),
            "km_pad_range": [round(min(geo[s]["km_pad"] for s in net), 1),
                             round(max(geo[s]["km_pad"] for s in net), 1)],
            "onset_range_s": [min(seen[s]["onset_s"] for s in net), max(seen[s]["onset_s"] for s in net)],
            "max_snr10": max(({"station": s, "snr10": seen[s]["snr10"]} for s in net),
                             key=lambda x: x["snr10"] or 0),
            "max_pgv": max(({"station": s, "pgv_um_s": seen[s]["pgv_um_s"]} for s in net),
                           key=lambda x: x["pgv_um_s"] or 0)}
    if seen:
        if len(net) >= 3:
            f = fit_plane([[geo[s]["x"], geo[s]["y"]] for s in net], [seen[s]["onset_s"] for s in net])
            out["sweep_fit"] = {"stations": len(net), "v_app_km_s": round(f["v_app_km_s"], 3),
                                "v_app_err_km_s": round(f["v_app_err_km_s"], 3),
                                "back_az_deg": round(f["back_az_deg"], 1),
                                "prop_az_deg": round(f["prop_az_deg"], 1), "rms_s": round(f["rms_s"], 2)}
            p = fit_source([geo[s]["km_pad"] for s in net], [seen[s]["onset_s"] for s in net])
            if p:
                out["pad_fit"] = {"t_src_s": round(p["t_src_s"], 1), "v_km_s": round(p["v_km_s"], 3),
                                  "rms_s": round(p["rms_s"], 2)}
    return out


def arrival_json(a, flat, geo):
    pl, pf = a["plane"], a["pad_fit"]
    return {"id": a["id"], "type": a["type"], "why": a["why"],
            "stations": [flat[i][0] for i in a["picks"]],
            "onsets_s": [flat[i][1]["onset_s"] for i in a["picks"]],
            "km_pad_range": [round(min(geo[flat[i][0]]["km_pad"] for i in a["picks"]), 1),
                             round(max(geo[flat[i][0]]["km_pad"] for i in a["picks"]), 1)],
            "plane_wave": {"v_app_km_s": round(pl["v_app_km_s"], 3),
                           "v_app_err_km_s": round(pl["v_app_err_km_s"], 3),
                           "back_az_deg": round(pl["back_az_deg"], 1), "rms_s": round(pl["rms_s"], 2)},
            "pad_fit": None if pf is None else {"t_src_s": round(pf["t_src_s"], 1),
                                                "v_km_s": round(pf["v_km_s"], 3),
                                                "rms_s": round(pf["rms_s"], 2)}}


def _r(x, n=3):
    """Round floats in nested fits for the JSON."""
    if isinstance(x, float):
        return round(x, n)
    if isinstance(x, dict):
        return {k: _r(v, n) for k, v in x.items()}
    if isinstance(x, list):
        return [_r(v, n) for v in x]
    return x


def main():
    import argparse
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--no-figures", action="store_true", help="skip the figures")
    ap.add_argument("--launch", action="append", help="only this launch key (repeatable; no JSON)")
    ap.add_argument("--online", action="store_true",
                    help="allow requests (only the StationXML, if it is not cached yet)")
    args = ap.parse_args()
    cc.OFFLINE = not args.online
    meta = load_corridor()
    stations = meta["stations"]
    geo = station_geometry(stations)
    inv, resp_urls = inventory(offline=not args.online)
    launches = falcon_launches(meta)
    if args.launch:
        launches = [L for L in launches if L["key"] in args.launch]
    iso = isolated_stations(geo)
    print(f"{len(launches)} Falcon 9 launches; isolated stations (no neighbor within "
          f"{ISOLATED_KM:.0f} km): {iso}")

    results, plot_traces, ctrl, boom = {}, {}, [], []
    late = {}
    late_checks = {}
    for L in launches:
        traces = load_traces(L, stations, inv)
        res = analyze_launch(L, traces, geo, meta)
        ver = station_verdicts(L, traces, geo, res)
        c, b = calibration_rows(L, traces, meta)
        ctrl += c
        boom += b
        if L["landing"] == "LZ-4":
            la = late_arrival(L, traces, geo, meta,
                              late_eye=LATE_EYE if L["key"] == LATE_KEY else None)
            late[L["key"]] = la
            if not args.no_figures:
                plot_late(L, traces, geo, la, os.path.join(FIGS, f"{L['key']}_late.png"))
        late_checks[L["key"]] = late_window_check(L, traces, geo, LATE_STATIONS, LATE_WINDOW)
        t0 = UTCDateTime(L["t0"])
        for (key, sid), v in EYE.items():  # re-measure where the eye gives a time
            if key != L["key"] or sid not in traces or len(v) < 3:
                continue
            tr = traces[sid]
            m = onset_in_window(tr, t0, (v[2] - 6.0, v[2] + 6.0), noise_rms(tr, t0), r_min=1.0, a_min=1.0)
            if m:
                ver[sid].update({k: m[k] for k in ("onset_s", "peak_s", "snr10", "pgv_um_s", "ratio",
                                                   "kurtosis", "crest", "f_dom_hz")})
                ver[sid]["eye_time_hint_s"] = v[2]
        results[L["key"]] = (L, res, ver)
        if not args.no_figures:  # keep a light copy (50 sps, float32) for the figures
            small = {}
            for sid, tr in traces.items():
                x = tr.copy()
                if x.stats.sampling_rate >= 100:
                    x.data = x.data[::2]
                    x.stats.sampling_rate /= 2
                x.data = x.data.astype(np.float32)
                small[sid] = x
            plot_traces[L["key"]] = small
        n_auto = sum(e["verdict_auto"] == "seen" for e in ver.values())
        print(f"  {L['label']:<30} picks {sum(len(v) for v in res['picks'].values()):>4}, arrivals "
              f"{len(res['arrivals'])} ({', '.join(a['type'] for a in res['arrivals'])}); auto seen {n_auto}")

    # isolated stations: the repeat test over all launches
    for sid in iso:
        hits, med = isolated_rule(sid, geo, {k: r[1]["picks"] for k, r in results.items()})
        for key, p in hits.items():
            e = results[key][2].get(sid)
            if e is None or p is None:
                continue
            if "eye_time_hint_s" not in e:  # (the eye's re-measured onset wins)
                e.update({k: p[k] for k in ("onset_s", "peak_s", "snr10", "pgv_um_s", "ratio",
                                            "kurtosis", "crest", "f_dom_hz")})
            e["verdict_auto"] = "seen" if (p["snr10"] or 0) >= cc.SEEN_SNR10 else "possible"
            e["rule"] = "isolated station, repeat test"
            e["isolated_median_onset_s"] = round(med, 1)
            e.pop("arrival", None)

    # eye overrides
    for (key, sid), v in EYE.items():
        if key in results and sid in results[key][2]:
            e = results[key][2][sid]
            e["verdict_eye_note"] = v[1]
            e["verdict"] = v[0]
            e["verdict_by"] = "eye"
    for key, (L, res, ver) in results.items():
        for a in res["arrivals"]:  # an ascent arrival whose stations the eye mostly rejects
            if a["type"] != "ascent":
                continue
            sids = [res["flat"][i][0] for i in a["picks"]]
            rej = sum(1 for s in sids if ver[s].get("verdict_by") == "eye" and ver[s]["verdict"] == "no")
            if rej >= 0.5 * len(sids):
                a["type"] = "ascent, rejected by eye"
                a["why"] += f"; {rej} of {len(sids)} stations rejected by eye (rumble)"
    for key, (L, res, ver) in results.items():
        for sid, e in ver.items():
            if "verdict" not in e:
                e["verdict"] = e["verdict_auto"]
                e["verdict_by"] = "auto"
            fw = flyback_window(L, meta, sid, geo)
            e["picks"] = [[p["onset_s"], p["ratio"], p["snr10"],
                           next((a["type"] for a in res["arrivals"] if a["id"] == p["arrival"]),
                                "flyback window" if p["in_flyback_window"] else "single")]
                          for p in res["picks"].get(sid, [])]
            if fw:
                e["flyback_window_s"] = [round(fw[0], 1), round(fw[1], 1)]

    if not args.no_figures:
        for key, (L, res, ver) in results.items():
            for sort in ("distance", "azimuth"):
                plot_launch(L, plot_traces[key], geo, res, ver,
                            os.path.join(FIGS, f"{key}_{sort}.png"), sort=sort)
            plot_zoom(L, plot_traces[key], geo, res, ver, os.path.join(FIGS, f"{key}_zoom.png"))
        print(f"figures in {os.path.relpath(FIGS, ROOT)}")
    if args.launch:
        return

    # per station over the launches
    per_sta = {}
    for key, (L, res, ver) in results.items():
        for sid, e in ver.items():
            m = per_sta.setdefault(sid, {"km_pad": round(geo[sid]["km_pad"], 1),
                                         "az_pad": round(geo[sid]["az_pad"], 1), "launches_with_data": 0,
                                         "seen": 0, "possible": 0, "seen_at": []})
            m["launches_with_data"] += 1
            if e["verdict"] in ("seen", "possible"):
                m[e["verdict"]] += 1
            if e["verdict"] == "seen":
                m["seen_at"].append(L["short"])
    cal = calibration_summary(ctrl, boom)
    out = {
        "provenance": {
            "generated_utc": cc.now_iso(), "script": "tools/research/booms_ascent.py",
            "status": "exploratory: picks made without a trajectory model; verdicts checked by eye",
            "data": "the corridor check's cached dataselect answers (tools/research/corridor_check.py): "
                    "vertical channel, T0 - 6 to T0 + 21 min; SCEDC for CI, NCEDC for PG, EarthScope for SB",
            "response": {"stationxml": resp_urls, "method": "full response removed to ground velocity "
                         "(m/s) by spectral division, cosine pre-filter 0.2-0.4 Hz to 0.40-0.45 x sampling "
                         "rate, no water level (matches ObsPy remove_response)"},
            "band_hz": list(BAND), "filter": "Butterworth band-pass, 4 corners, zero phase",
            "noise_window_s": list(NOISE),
            "detector": {"sta_s": STA_S, "lta_s": LTA_S, "r_on": R_ON, "a_min": A_MIN,
                         "rule": "STA/LTA (1 s RMS forward / 30 s RMS before) >= r_on and STA >= a_min "
                                 "x noise RMS; onset by AIC within -1 to +1.5 s of the largest STA/LTA "
                                 f"in {LOOK_S:.0f} s; {DEAD_S:.0f} s dead time",
                         "scan_s": list(SCAN)},
            "measures": {"snr10": "largest 10 s RMS in onset - 5 s to onset + 15 s / noise RMS "
                                  "(as corridor_check.py)",
                         "pgv_um_s": "largest |v| in onset to onset + 5 s, 1-10 Hz, response removed",
                         "ratio": "largest STA/LTA at the pick (impulsiveness)",
                         "kurtosis": "excess kurtosis of onset - 1 s to onset + 4 s (0 for Gaussian noise)",
                         "crest": "peak / RMS of the 10 s around it",
                         "f_dom_hz": "spectral peak, 1-10 Hz, of onset - 0.5 s to onset + 3.5 s"},
            "coherence": {"r_nb_km": R_NB, "v_min_km_s": V_MIN, "tol_s": TOL, "min_stations": MIN_STA,
                          "slowness_step_s_km": S_STEP,
                          "rule": "a pick is coherent when a local plane wave through it fits picks at "
                                  f">= {MIN_STA - 1} neighbors within {R_NB:.0f} km within +-{TOL:.0f} s; "
                                  "arrivals grow from the best-supported picks, a station joining when "
                                  "its pick fits a plane wave through its 3-6 nearest member stations"},
            "classification": {"seismic": f"sweep >= {V_SEISMIC} km/s",
                               "flyback": "most picks in the flyback window (LZ-4 launches): corridor "
                                          f"check's boom peak {FLY_WIN[0]:+.0f}/{FLY_WIN[1]:+.0f} s where "
                                          f"seen, else landing - 40 s + d_LZ/0.34 {FLY_PRED_WIN[0]:+.0f}/"
                                          f"{FLY_PRED_WIN[1]:+.0f} s",
                               "after flyback": "most picks after that window",
                               "pad sound": f"median t - d_pad/0.34 <= {PAD_LAG[1]:.0f} s (rumble onset)",
                               "other": f"back-azimuth more than {BAZ_SECTOR:.0f} deg from the direction "
                                        f"to the pad, or sweep slower than {V_BOOM} km/s (2 sigma)",
                               "late": f"after T0 + {ASCENT_END[0]:.0f} s + d_pad / {ASCENT_END[1]} km/s",
                               "ascent": "the rest: an ascent-boom candidate"},
            "verdicts": {"seen": "pick in a coherent ascent arrival with SNR10 >= 3; at an isolated "
                                 "station, the repeat test",
                         "possible": "such a pick with SNR10 < 3, or STA/LTA >= 2.5 and STA >= 2 x "
                                     "noise within TOL + 2 s of the time the neighbors predict",
                         "no": "otherwise", "eye": "EYE in the script overrides, with a reason"},
            "isolated_stations": {"stations": iso, "km": ISOLATED_KM, "repeat": list(ISOLATED_REPEAT)},
            "requests": "3 StationXML GETs (response level), cached; waveforms from the corridor "
                        "check's cache (no new waveform requests)",
            "requests_logged_total": cc.logged_requests(),
            "no_raspberry_shake": "network AM is not used (D5)",
        },
        "calibration": cal,
        "launches": [],
        "stations": dict(sorted(per_sta.items(), key=lambda kv: kv[1]["km_pad"])),
        "late_arrival_nrol136": _r(late.get(LATE_KEY)),
        "late_arrival_other_lz4": {k: _r({"flyback_fit_all": v["flyback_fit_all"],
                                          "stations": {s: {kk: e.get(kk) for kk in
                                                           ("flyback", "late", "late_verdict_auto")}
                                                       for s, e in v["stations"].items()}})
                                   for k, v in late.items() if k != LATE_KEY},
        "late_window_checks": {"window_s": list(LATE_WINDOW), "stations": LATE_STATIONS,
                               "by_launch": {k: {"landing": results[k][0]["landing"],
                                                 "n_with_onset": v["n_with_onset"],
                                                 "n_together": v["n_together"],
                                                 "onsets": {s: x for s, x in v["stations"].items() if x}}
                                             for k, v in late_checks.items()}},
        "eye_overrides": [{"launch": k[0], "station": k[1], "verdict": v[0], "note": v[1]}
                          for k, v in EYE.items()],
        "late_eye_overrides": [{"launch": LATE_KEY, "station": s, "verdict": v[0], "note": v[1]}
                               for s, v in LATE_EYE.items()],
    }
    for key, (L, res, ver) in results.items():
        out["launches"].append({
            "key": key, "label": L["label"], "t0": L["t0"], "landing": L["landing"],
            "summary": launch_summary(L, ver, res, geo),
            "arrivals": [arrival_json(a, res["flat"], geo) for a in res["arrivals"]],
            "stations": dict(sorted(ver.items(), key=lambda kv: kv[1]["km_pad"])),
        })
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1)
    print(f"wrote {os.path.relpath(OUT, ROOT)}")
    print(f"requests logged in total: {cc.logged_requests()}")


if __name__ == "__main__":
    main()
