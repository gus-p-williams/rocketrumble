"""SB.CPSLO as an open benchmark for air-to-ground coupling (D8-cpslo-benchmark; D11, D16).

SB.CPSLO (Cal Poly San Luis Obispo, 74 km from LZ-4) has a pressure sensor (HDF, location
00, Hyperion IFS3111) and a broadband seismometer (HH?, location 01, 2.5 m down) at one
site. For every Vandenberg launch with an LZ-4 landing since HDF began (2020-01-24), and for
droneship launches as controls (rumble, no flyback boom), this script measures the booster's
flyback boom on both sensors: the coupling ratio v/p (peak vertical ground velocity per peak
overpressure, um/s per Pa) in three bands, with noise, SNR, upper bounds and a random error,
and the displacement per pascal C from a waveform fit u = -C p (nm per Pa), with its noise
error. Also the launch rumble, a late second arrival, and spectral ratios. The boom's time
comes from a seismometer near LZ-4 (SB.VAFB2). Method and results:
planning/cpslo-benchmark.md (its section 3 is the method as written).

Outputs
  tools/research/data/cpslo-benchmark.csv          one row per launch and band, with the pick
                                                   and the reason for each status
  tools/research/data/cpslo-sensitivity.csv        the thresholds swept (R7-02)
  tools/research/data/cpslo-benchmark.sha256       hashes of the outputs: a rerun that changes
                                                   any of them shows in `git diff`
  planning/img/research/cpslo-benchmark.png        ratios across launches, bands, spectra
  planning/img/research/cpslo-booms.png            every boom: pressure and displacement
  planning/img/research/cpslo-example.png          one boom (NROL-179) in detail
  planning/img/research/cpslo-sensitivity.png      medians as each threshold changes
  tools/research/.cache/cpslo-summary.txt          the statistics and the Markdown table

The metadata, timing and response audit is a separate script, cpslo_audit.py. An offline run
takes about a minute (it prints each launch as it goes).

Data: network SB (doi:10.7914/SN/SB) via EarthScope (near-station timing also CI.LOC,
doi:10.7914/SN/CI, via SCEDC, at three launches); waveforms and StationXML cached in the
git-ignored tools/research/.cache/http (shared with the other research scripts). Launch
times from tools/stage0/data/launches.json (Launch Library 2 and GCAT, D10); no LL2 request.

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/cpslo_benchmark.py
    ... --offline      use the cache only
    ... --quicklook    also write a quick-look PNG per launch to tools/research/.cache/figures/cpslo/
"""
import argparse
import csv
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import corridor_check as cc  # noqa: E402  (fetch + cache; sets the scipy DLL path on Windows)

import numpy as np  # noqa: E402
from obspy import UTCDateTime, read, read_inventory  # noqa: E402
from obspy.core.inventory.response import Response  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402

cc.SESSION.headers["User-Agent"] = "RocketRumble-research-cpslo/1.0 (python requests)"

# Response removal re-evaluates the instrument response for every trace, three quarters of the
# run time. Every launch here falls in one metadata epoch per channel, so the evaluation is
# kept per (channel, epoch, sample interval, FFT length, output) and reused. load() sets the
# key on the response; responses without one are evaluated as usual.
_EVAL = {}
_EVAL_ORIG = Response.get_evalresp_response


def _evalresp_memo(self, t_samp, nfft, output="VEL", start_stage=None, end_stage=None, **kw):
    key = getattr(self, "_memo_key", None)
    if key is None:
        return _EVAL_ORIG(self, t_samp, nfft, output=output, start_stage=start_stage,
                          end_stage=end_stage, **kw)
    k = (key, t_samp, nfft, output, start_stage, end_stage)
    if k not in _EVAL:
        _EVAL[k] = _EVAL_ORIG(self, t_samp, nfft, output=output, start_stage=start_stage,
                              end_stage=end_stage, **kw)
    h, f = _EVAL[k]
    return h.copy(), f.copy()


Response.get_evalresp_response = _evalresp_memo

LAUNCHES = os.path.join(ROOT, "tools", "stage0", "data", "launches.json")
CSV_OUT = os.path.join(HERE, "data", "cpslo-benchmark.csv")
SENS_OUT = os.path.join(HERE, "data", "cpslo-sensitivity.csv")
HASHES = os.path.join(HERE, "data", "cpslo-benchmark.sha256")
IMG = os.path.join(ROOT, "planning", "img", "research")
QUICK = os.path.join(cc.CACHE, "figures", "cpslo")
EARTHSCOPE = cc.CENTERS["EarthScope"]

NET, STA = "SB", "CPSLO"
PRESSURE = ("00", "HDF")
SEISMIC = ("01", ("HHZ", "HHN", "HHE"))
HDF_START = "2020-01-24T00:00:00Z"      # HDF's first epoch (station service, 2026-12-02)
LZ4 = (34.632994, -120.615193)          # LL2 landing location, as in launches.json

PRE, POST = 360.0, 1200.0               # s before and after T0 kept for analysis
PAD = 60.0                              # s fetched beyond that on each side (filter edges)
PRE_FILT = (0.05, 0.1, 40.0, 45.0)      # Hz, for response removal (100 samples/s)

BAND_MAIN = (1.0, 10.0)                 # Hz
BANDS = [(1.0, 10.0), (0.5, 5.0), (2.0, 20.0)]
BROAD = (0.1, 40.0)                     # Hz, for the N-wave shape (as the science figure)

# The boom's time at SB.CPSLO is predicted from its time on a seismometer near LZ-4, where it
# is the largest signal after the launch rumble (stage0-report.md section 7): the onset there,
# plus the extra distance from LZ-4 at 0.34 km/s (the boom-marker speed, D13).
NEAR = [("SB", "VAFB2", "01", "HHZ", "2020-12-18"), ("SB", "VAFB1", "01", "HHZ", "2020-12-18"),
        ("CI", "LOC", "--", "HHZ", "2014-06-19")]
NEAR_SNR = 3.0                          # below this at VAFB2, the other near stations are tried too
NEAR_SEARCH = (380.0, 760.0)            # s after T0: where the boom is looked for at the near station
BOOM_SPEED = 0.34                       # km/s

N_CONTROLS_PER = 1                      # droneship controls: nearest in time to each 2026 LZ-4 launch
EXTRA_CONTROLS = ["2026-06-25T03:30:38Z"]  # Starlink 17-45, the app's droneship sample


# ---------------------------------------------------------------------------- launches


def select_launches():
    """LZ-4 launches since HDF began, and droneship controls. Returns a list of dicts."""
    with open(LAUNCHES, encoding="utf-8") as f:
        allL = json.load(f)["launches"]
    vafb = [x for x in allL if x["site"] == "vandenberg" and x["net"] >= HDF_START]

    def kind(x):
        types = {(b.get("landing_abbrev"), b.get("landing_type")) for b in x.get("boosters") or []}
        if any(a == "LZ-4" for a, _ in types):
            return "LZ-4"
        if any(t == "ASDS" for _, t in types):
            return "droneship"
        return None

    out = []
    for x in vafb:
        k = kind(x)
        if k is None:
            continue
        t0 = x.get("ll2_net") or x["net"]
        out.append({"t0": t0, "name": x["name"].split("|")[-1].strip(), "kind": k,
                    "source": x["source"], "precision": x.get("net_precision") or "",
                    "pad": (x["pad"]["code"], x["pad"]["lat"], x["pad"]["lon"])})
    lz4 = [x for x in out if x["kind"] == "LZ-4"]
    ds = [x for x in out if x["kind"] == "droneship" and x["pad"][0] == "SLC-4E"]
    chosen = set(EXTRA_CONTROLS)
    for x in lz4:
        if x["t0"] < "2026-01-01":
            continue  # droneship landings are listed only from 2025-12 (LL2's window, D10)
        t = UTCDateTime(x["t0"])
        near = sorted(ds, key=lambda y: abs(UTCDateTime(y["t0"]) - t))[:N_CONTROLS_PER]
        chosen.update(y["t0"] for y in near)
    controls = [x for x in ds if x["t0"] in chosen]
    return sorted(lz4 + controls, key=lambda x: x["t0"])


def key_for(L):
    return L["t0"][:10] + " " + L["name"]


def slug(L):
    return re.sub(r"[^A-Za-z0-9-]+", "_", key_for(L))[:60].strip("_")


# ---------------------------------------------------------------------------- data


def fdsn(service, t1, t2, loc, cha, **extra):
    import urllib.parse
    q = {"net": NET, "sta": STA, "loc": loc, "cha": cha,
         "starttime": t1.strftime("%Y-%m-%dT%H:%M:%S"),
         "endtime": t2.strftime("%Y-%m-%dT%H:%M:%S"), "nodata": 404}
    q.update(extra)
    return f"{EARTHSCOPE}/{service}/1/query?" + urllib.parse.urlencode(q)


def load(L):
    """Pressure (Pa) and ground velocity (m/s) traces for one launch, response removed.
    Returns dict(tr={cha: Trace}, inv=Inventory, gaps={cha: fraction}) or dict(missing=...)."""
    t0 = UTCDateTime(L["t0"])
    t1, t2 = t0 - PRE - PAD, t0 + POST + PAD
    traces, gaps, invs = {}, {}, {}
    for loc, chas in (PRESSURE, (SEISMIC[0], ",".join(SEISMIC[1]))):
        url = fdsn("dataselect", t1, t2, loc, chas)
        status, raw = cc.fetch(url)
        if status != 200 or not raw:
            continue
        FETCH_DATES.add((cc.fetched_at(url) or "?")[:10])
        st = read(io.BytesIO(raw))
        status, xml = cc.fetch(fdsn("station", t1, t2, loc, chas, level="response"))
        if status != 200:
            continue
        inv = read_inventory(io.BytesIO(xml))
        for cha in chas.split(","):
            s = st.select(channel=cha, location=loc)
            if not s:
                continue
            s.merge(method=1, fill_value=None)
            tr = s[0]
            n_exp = (t2 - t1) * tr.stats.sampling_rate
            masked = np.ma.isMaskedArray(tr.data)
            gap = float(np.ma.count_masked(tr.data)) if masked else 0.0
            gap += max(0.0, n_exp - tr.stats.npts)
            gaps[cha] = gap / n_exp
            if tr.stats.starttime > t0 - PRE or tr.stats.endtime < t0 + POST:
                gaps[cha] = max(gaps[cha], 0.01)
            if masked:
                x = np.ma.array(tr.data, dtype=float)
                tr.data = x.filled(float(np.ma.median(x)))
            else:
                tr.data = tr.data.astype(float)
            tr.detrend("demean")
            tr.detrend("linear")
            tr.taper(max_percentage=None, max_length=PAD / 2)
            resp = inv.get_response(tr.id, t0)
            epoch = inv.select(channel=cha, location=loc, time=t0)[0][0][0].start_date
            resp._memo_key = (tr.id, str(epoch))
            tr.stats.response = resp
            tr.remove_response(output="DEF" if cha == "HDF" else "VEL",
                               pre_filt=PRE_FILT, water_level=None)
            traces[cha] = tr
            invs[cha] = inv
    if "HDF" not in traces or "HHZ" not in traces:
        return {"missing": "no " + " or ".join(c for c in ("HDF", "HHZ") if c not in traces)}
    return {"tr": traces, "inv": invs, "gaps": gaps}


FETCH_DATES = set()


def fetch_dates():
    """The dates the SB.CPSLO waveforms used were fetched (from the cache's records)."""
    d = sorted(FETCH_DATES)
    return (d[0] if len(d) == 1 else f"{d[0]} to {d[-1]}") if d else "?"


def fetch_retry(url, tries=5):
    """cc.fetch, but a "no data" answer from SCEDC is retried (it answers 204 at random,
    start-notes.md) and not kept in the cache unless every try gives it."""
    import time
    for i in range(tries):
        status, data = cc.fetch(url)
        if status == 200 or "scedc" not in url or cc.OFFLINE:
            return status, data
        if i < tries - 1:
            for ext in ("", ".json"):
                try:
                    os.remove(cc._key(url, None) + ext)
                except OSError:
                    pass
            time.sleep((2, 5, 10, 20)[i])
    return status, data


def near_boom(L):
    """Onset of the boom on a seismometer near LZ-4 (s after T0), with the station used:
    SB.VAFB2, or the clearest of the near stations when VAFB2's pick is unclear."""
    best = None
    for st in NEAR:
        r = _near_one(L, st)
        if r and (best is None or r["snr"] > best["snr"]):
            best = r
        if best and best["snr"] >= NEAR_SNR:
            break
    return best


def _near_one(L, station):
    """The boom's onset at one near station, or None (no data, or before the station began)."""
    net, sta, loc, cha, start = station
    t0 = UTCDateTime(L["t0"])
    if t0 < UTCDateTime(start):
        return None
    t1, t2 = t0 + NEAR_SEARCH[0] - 200 - PAD, t0 + NEAR_SEARCH[1] + 60 + PAD
    center = cc.CENTERS[cc.HOME.get(net, "EarthScope")]
    q = (f"net={net}&sta={sta}&loc={loc}&cha={cha}&starttime={t1.strftime('%Y-%m-%dT%H:%M:%S')}"
         f"&endtime={t2.strftime('%Y-%m-%dT%H:%M:%S')}&nodata=404")
    status, raw = fetch_retry(f"{center}/dataselect/1/query?{q}")
    if status != 200:
        return None
    st = read(io.BytesIO(raw)).select(channel=cha)
    st.merge(method=1, fill_value=0)
    tr = st[0]
    tr.data = tr.data.astype(float)
    tr.detrend("demean")
    tr.filter("bandpass", freqmin=BAND_MAIN[0], freqmax=BAND_MAIN[1], corners=4, zerophase=True)
    t = trel(tr, L["t0"])
    a = np.abs(tr.data)
    m = (t > NEAR_SEARCH[0]) & (t < NEAR_SEARCH[1])
    i = np.flatnonzero(m)[np.argmax(a[m])]
    # onset: first sample within 20 s before the peak above 20 % of it
    j = np.flatnonzero((t > t[i] - 20) & (t <= t[i]) & (a > 0.2 * a[i]))[0]
    noise = np.percentile(a[(t > NEAR_SEARCH[0] - 180) & (t < NEAR_SEARCH[0] - 60)], 99.5)
    status, xml = fetch_retry(f"{center}/station/1/query?{q}&level=channel")
    inv = read_inventory(io.BytesIO(xml))
    c = inv.get_coordinates(tr.id, t0 + 600)
    d = gps2dist_azimuth(c["latitude"], c["longitude"], *LZ4)[0] / 1000
    return {"station": f"{net}.{sta}", "t_onset": float(t[j]), "t_peak": float(t[i]),
            "d_km": d, "snr": float(a[i] / noise)}


def band(tr, b):
    out = tr.copy()
    out.filter("bandpass", freqmin=b[0], freqmax=b[1], corners=4, zerophase=True)
    return out


def trel(tr, t0):
    return tr.times() + (tr.stats.starttime - UTCDateTime(t0))


# ---------------------------------------------------------------------------- measurement

HALF = 2.0                  # s: ground motion is taken within +-HALF of the pressure peak
BOOM_WIN = (-20.0, 60.0)    # s around the predicted time where the boom is looked for
FIRST_FRAC = 0.7            # the boom: the first pulse there at least this fraction of the largest
                            # (was "the largest" until the independent check, 2026-12-02)
NOISE_WIN = (-80.0, -20.0)  # s around the predicted time: the minute before the boom window
SNR_P_MIN = 3.0             # pressure: peak over the 99.5th percentile of |p| in the noise minute
SNR_MIN = 3.0               # ground, the peak rule: the same for v (and for the rumble's pressure)
CAL = 0.07                  # illustrative calibration uncertainty of a ratio (5 % per sensor, not
                            # from a calibration record), shared by every launch
FIT_SNR_MIN = 5.0           # waveform rule: fitted C over the spread of fits to noise ...
CC_MIN = 0.7                # ... and the displacement-pressure correlation at least this (negative)
FIT_LAG = 0.25              # s: lags tried in the waveform fit u = -C p
NOISE_STEP = 2.0            # s: step between the 4 s noise stretches that give C's noise error
LATE_WIN = (120.0, 300.0)   # s after the boom: a second, late pressure arrival
LATE_SNR = 5.0
RUMBLE_SEARCH = (200.0, 600.0)  # s after T0: the launch rumble at 74 km
RUMBLE_LEN = 30.0           # s: RMS window centered on the rumble's pressure maximum
RUMBLE_NOISE = (-300.0, -20.0)  # s after T0: noise before liftoff
SPEC_LEN = 8.0              # s: spectral window, starting 2 s before the pressure peak
SPEC_SNR = 10.0             # power over the noise spectrum, both sensors, for a bin to count

# Checked by eye in cpslo-booms.png (D8-cpslo-benchmark, 2026-12-02). A note here is copied to
# the table; a note starting "exclude" keeps the launch out of the statistics.
EYE = {}


def on_grid(tr, ref, t0):
    """Trace tr's samples at the times of trace ref (both 100 samples/s)."""
    return np.interp(trel(ref, t0), trel(tr, t0), tr.data)


def p995(x):
    return float(np.percentile(np.abs(x), 99.5))


def rms(x):
    return float(np.sqrt(np.mean(np.square(x))))


def fit_compliance(p, u, dt, maxlag=None, lag=None):
    """Least squares u(t) = -C p(t - lag), lag in +-maxlag (u later than p for lag > 0; maxlag
    defaults to FIT_LAG), or at the one lag given. Returns C (units of u per unit of p), the
    correlation and the lag (s)."""
    n, best = len(p), (0.0, 0.0, 0.0)
    kmax = int(round((FIT_LAG if maxlag is None else maxlag) / dt))
    ks = range(-kmax, kmax + 1) if lag is None else [int(round(lag / dt))]
    for k in ks:
        a, b = (p[:n - k], u[k:]) if k >= 0 else (p[-k:], u[:n + k])
        c = float(np.corrcoef(a, b)[0, 1])
        if abs(c) > abs(best[1]):
            best = (float(-(a @ b) / (a @ a)), c, k * dt)
    return best


def measure_band(L, d, tpred, b, tb_main=None, half=HALF):
    """The boom in band b: pressure peak, ground motion within +-half s, noise, ratios."""
    t0 = L["t0"]
    p = band(d["tr"]["HDF"], b)
    t, x, dt = trel(p, t0), p.data, p.stats.delta
    v = on_grid(band(d["tr"]["HHZ"], b), p, t0)
    u = on_grid(band(d["u"], b), p, t0)
    h = None
    if "HHN" in d["tr"] and "HHE" in d["tr"]:
        h = np.hypot(on_grid(band(d["tr"]["HHN"], b), p, t0),
                     on_grid(band(d["tr"]["HHE"], b), p, t0))
    pick = {}
    if tb_main is None:
        # the first pulse in the window at least FIRST_FRAC of its largest (the boom is a
        # train of pulses; on windy days the largest |p| can be a gust late in the window)
        m = (t >= tpred + BOOM_WIN[0]) & (t <= tpred + BOOM_WIN[1])
        idx = np.flatnonzero(m)
        big = idx[np.argmax(np.abs(x[m]))]
        j = idx[np.flatnonzero(np.abs(x[m]) >= FIRST_FRAC * np.abs(x[big]))[0]]
        pick = {"pick_t_max_s": float(t[big]), "pick_p_max_pa": float(abs(x[big]))}
        m = np.abs(t - t[j]) <= 1.0
    else:
        m = np.abs(t - tb_main) <= 1.0      # the same pulse in the other bands
    i = np.flatnonzero(m)[np.argmax(np.abs(x[m]))]
    tp = float(t[i])
    w = np.abs(t - tp) <= half
    nz = (t >= tpred + NOISE_WIN[0]) & (t < tpred + NOISE_WIN[1])
    r = {**pick, "t_boom_s": tp, "offset_s": tp - tpred, "p_peak_pa": float(abs(x[i])),
         "p_pos_pa": float(x[w].max()), "p_neg_pa": float(x[w].min()),
         "p_noise995_pa": p995(x[nz]), "p_noise_rms_pa": rms(x[nz])}
    r["p_pp_pa"] = r["p_pos_pa"] - r["p_neg_pa"]
    r["snr_p"] = r["p_peak_pa"] / r["p_noise995_pa"]
    # the pulse's dominant frequency, from the pressure alone: max|dp/dt| / (2 pi max|p|)
    r["f_dom_hz"] = float(np.abs(np.gradient(x[w], dt)).max() / (2 * np.pi * r["p_peak_pa"]))
    for k, y, unit in (("v", v, 1e6), ("u", u, 1e9)):
        r[f"{k}_peak"] = float(np.abs(y[w]).max()) * unit
        r[f"{k}_noise995"] = p995(y[nz]) * unit
        r[f"{k}_noise_rms"] = rms(y[nz]) * unit
        r[f"snr_{k}"] = r[f"{k}_peak"] / r[f"{k}_noise995"]
    if h is not None:
        r["h_peak_um_s"] = float(h[w].max()) * 1e6
        r["h_over_v"] = r["h_peak_um_s"] / r["v_peak"]
    # waveform fit of displacement to pressure over the +-half window. Its noise error: the
    # same pressure pulse fitted to 4 s stretches (every 2 s) of the seismometer's noise minute
    C, cfit, lag = fit_compliance(x[w], u[w], dt)
    C0, cfit0, _ = fit_compliance(x[w], u[w], dt, lag=0.0)
    r.update(fit_c_nm_per_pa=C * 1e9, fit_cc=cfit, fit_lag_s=lag,
             fit_c0_nm_per_pa=C0 * 1e9, fit_cc0=cfit0)
    nw, cn = int(w.sum()), []
    for j in np.flatnonzero(nz)[:: int(round(NOISE_STEP / dt))]:
        seg = u[j:j + nw]
        if len(seg) == nw and nz[j + nw - 1]:
            cn.append(-(x[w] @ seg) / (x[w] @ x[w]))
    r["fit_c_err"] = float(np.std(cn) * 1e9) if len(cn) > 3 else None
    r["fit_snr"] = abs(C * 1e9) / r["fit_c_err"] if r["fit_c_err"] else None
    # status: the peak rule (Stage 0, the app) first; then the waveform rule
    fs, cc_ = r["fit_snr"] or 0, -cfit
    if r["snr_p"] < SNR_P_MIN:
        r["status"] = "no boom on HDF"
        why = f"SNR_p {r['snr_p']:.2f} < {SNR_P_MIN:g}"
    elif r["snr_v"] >= SNR_MIN:
        r["status"] = "ratio"
        why = f"SNR_p {r['snr_p']:.1f} >= {SNR_P_MIN:g}; SNR_v {r['snr_v']:.2f} >= {SNR_MIN:g}"
    elif fs >= FIT_SNR_MIN and cc_ >= CC_MIN:
        r["status"] = "ratio (waveform)"
        why = (f"SNR_p {r['snr_p']:.1f} >= {SNR_P_MIN:g}; SNR_v {r['snr_v']:.2f} < {SNR_MIN:g}; "
               f"fit SNR {fs:.1f} >= {FIT_SNR_MIN:g} and cc {cfit:+.2f} <= -{CC_MIN:g}")
    else:
        r["status"] = "upper bound"
        why = (f"SNR_p {r['snr_p']:.1f} >= {SNR_P_MIN:g}; SNR_v {r['snr_v']:.2f} < {SNR_MIN:g}; "
               f"fit SNR {fs:.1f} {'<' if fs < FIT_SNR_MIN else '>='} {FIT_SNR_MIN:g}, "
               f"cc {cfit:+.2f} {'>' if cc_ < CC_MIN else '<='} -{CC_MIN:g}")
    r["status_reason"] = why
    for k in ("v", "u"):
        ratio = r[f"{k}_peak"] / r["p_peak_pa"]
        # random error from the noise RMS of both records; calibration is a separate,
        # shared error (CAL), not included here
        rel = np.hypot(r[f"{k}_noise_rms"] / r[f"{k}_peak"], r["p_noise_rms_pa"] / r["p_peak_pa"])
        seen = r["status"].startswith("ratio")
        r[f"ratio_{k}"] = ratio if seen else None
        r[f"ratio_{k}_err"] = ratio * rel if seen else None
        # peak not above the noise: the boom's part of it is at most peak + noise
        r[f"ratio_{k}_upper"] = ((r[f"{k}_peak"] + r[f"{k}_noise995"]) / r["p_peak_pa"]
                                 if r["snr_p"] >= SNR_P_MIN and r[f"snr_{k}"] < SNR_MIN else None)
    # 5 s RMS ratio, noise power removed
    w5 = np.abs(t - tp) <= 2.5
    num = max(rms(v[w5]) ** 2 - rms(v[nz]) ** 2, 0.0)
    den = rms(x[w5]) ** 2 - rms(x[nz]) ** 2
    r["rms_ratio_v"] = float(np.sqrt(num / den) * 1e6) if den > 0 else None
    return r, (t, x, v, u)


def measure_late(r_main, arrays, tb_late=None):
    """A second pressure arrival LATE_WIN s after the boom, with its ground motion."""
    t, x, v, u = arrays
    tb = r_main["t_boom_s"]
    if tb_late is None:
        m = (t >= tb + LATE_WIN[0]) & (t <= tb + LATE_WIN[1])
    else:
        m = np.abs(t - tb_late) <= 1.0
    if not m.any():
        return {}
    i = np.flatnonzero(m)[np.argmax(np.abs(x[m]))]
    tl = float(t[i])
    w = np.abs(t - tl) <= HALF
    out = {"late_t_s": tl, "late_p_pa": float(abs(x[i])),
           "late_snr_p": float(abs(x[i])) / r_main["p_noise995_pa"]}
    if out["late_snr_p"] < LATE_SNR:
        out["late_status"] = "none"
        return out
    V, U = float(np.abs(v[w]).max()) * 1e6, float(np.abs(u[w]).max()) * 1e9
    seen_v, seen_u = V / r_main["v_noise995"] >= SNR_MIN, U / r_main["u_noise995"] >= SNR_MIN
    out["late_ratio_v"] = V / out["late_p_pa"] if seen_v else None
    out["late_ratio_v_upper"] = None if seen_v else (V + r_main["v_noise995"]) / out["late_p_pa"]
    out["late_ratio_u"] = U / out["late_p_pa"] if seen_u else None
    out["late_cc"] = fit_compliance(x[w], u[w], t[1] - t[0])[1]
    out["late_status"] = "ratio" if seen_v else "upper bound"
    return out


def envelope(y, n):
    return np.sqrt(np.convolve(np.square(y), np.ones(n) / n, mode="same"))


def measure_rumble(L, d, b):
    """The launch rumble: RMS ratio over RUMBLE_LEN s around the pressure maximum."""
    t0 = L["t0"]
    p = band(d["tr"]["HDF"], b)
    t, x, dt = trel(p, t0), p.data, p.stats.delta
    v = on_grid(band(d["tr"]["HHZ"], b), p, t0)
    u = on_grid(band(d["u"], b), p, t0)
    m = (t >= RUMBLE_SEARCH[0]) & (t <= RUMBLE_SEARCH[1])
    env = envelope(x, int(5 / dt))
    tr_ = float(t[np.flatnonzero(m)[np.argmax(env[m])]])
    w = np.abs(t - tr_) <= RUMBLE_LEN / 2
    nz = (t >= RUMBLE_NOISE[0]) & (t <= RUMBLE_NOISE[1])
    P, Pn, V, Vn = rms(x[w]), rms(x[nz]), rms(v[w]), rms(v[nz])
    U, Un = rms(u[w]), rms(u[nz])
    out = {"rumble_t_s": tr_, "rumble_p_rms_pa": P, "rumble_snr_p": P / Pn,
           "rumble_v_rms_um_s": V * 1e6, "rumble_snr_v": V / Vn}
    if P < SNR_MIN * Pn:
        out["rumble_status"] = "not above noise on HDF"
        return out
    Pc = np.sqrt(P ** 2 - Pn ** 2)
    out["rumble_cc"] = fit_compliance(x[w], u[w], dt)[1]
    if V >= 2 * Vn:
        out["rumble_ratio_v"] = float(np.sqrt(V ** 2 - Vn ** 2) / Pc * 1e6)
        out["rumble_ratio_u"] = float(np.sqrt(max(U ** 2 - Un ** 2, 0.0)) / Pc * 1e9)
        out["rumble_status"] = "ratio"
    else:
        out["rumble_ratio_v_upper"] = float(V / Pc * 1e6)
        out["rumble_status"] = "upper bound"
    return out


def spectra(L, d, tp, tpred):
    """Spectral ratios |V|/|P| (um/s per Pa) and |U|/|P| (nm/Pa) around the boom, in
    quarter-octave bins, from the frequencies where both records are SPEC_SNR above their
    noise spectra (the noise minute, 8 s windows every 4 s)."""
    t0 = L["t0"]
    p = band(d["tr"]["HDF"], (0.3, 40.0))
    t, fs = trel(p, t0), p.stats.sampling_rate
    v = on_grid(band(d["tr"]["HHZ"], (0.3, 40.0)), p, t0)
    u = on_grid(band(d["u"], (0.3, 40.0)), p, t0)
    n = int(SPEC_LEN * fs)
    win = np.hanning(n)
    f = np.fft.rfftfreq(n, 1 / fs)

    def pw(y, i):
        seg = y[i:i + n] - y[i:i + n].mean()
        return np.abs(np.fft.rfft(seg * win)) ** 2

    i0 = int(np.searchsorted(t, tp - 2.0))
    ys = {"p": p.data, "v": v, "u": u}
    S = {k: pw(y, i0) for k, y in ys.items()}
    starts = np.searchsorted(t, np.arange(tpred + NOISE_WIN[0], tpred + NOISE_WIN[1] - SPEC_LEN + 1e-6, 4.0))
    N = {k: np.mean([pw(y, int(j)) for j in starts], axis=0) for k, y in ys.items()}
    keep = (S["p"] > SPEC_SNR * N["p"]) & (S["v"] > SPEC_SNR * N["v"])
    edges = 2.0 ** np.arange(np.log2(0.5), np.log2(32) + 1e-9, 0.25)
    fc, rv, ru = [], [], []
    for lo, hi in zip(edges[:-1], edges[1:]):
        k = keep & (f >= lo) & (f < hi)
        fc.append(np.sqrt(lo * hi))
        ok = k.any()
        rv.append(np.sqrt(S["v"][k].sum() / S["p"][k].sum()) * 1e6 if ok else np.nan)
        ru.append(np.sqrt(S["u"][k].sum() / S["p"][k].sum()) * 1e9 if ok else np.nan)
    return np.array(fc), np.array(rv), np.array(ru)


def response_check(d, t):
    """Each channel's amplitude response over the bands, relative to its stated sensitivity."""
    f = np.logspace(np.log10(0.3), np.log10(25.0), 300)
    out = {}
    for cha, loc, kind in (("HDF", PRESSURE[0], "DEF"), ("HHZ", SEISMIC[0], "VEL")):
        inv = d["inv"][cha]
        resp = inv.get_response(f"{NET}.{STA}.{loc}.{cha}", t)
        amp = np.abs(resp.get_evalresp_response_for_frequencies(f, output=kind))
        sens = resp.instrument_sensitivity.value
        chan = inv.select(channel=cha, location=loc)[0][0][0]
        sensor = chan.sensor
        desc = " / ".join(str(x) for x in (sensor.type, sensor.description, sensor.model,
                                            sensor.manufacturer) if x) if sensor else ""
        out[cha] = {"sensitivity": sens, "sensor": desc,
                    "dev": {b: float(np.abs(amp[(f >= b[0]) & (f <= b[1])] / sens - 1).max())
                            for b in [(0.3, 25.0)] + BANDS}}
    return out


# ---------------------------------------------------------------------------- run

COLUMNS = [
    "date", "t0_utc", "launch", "kind", "t0_source", "local_hour_pst", "near_station",
    "near_onset_s", "near_snr", "t_pred_s", "band_hz", "status", "status_reason",
    "pick_t_max_s", "pick_p_max_pa", "t_boom_s", "offset_s",
    "p_peak_pa", "p_pos_pa", "p_neg_pa", "p_pp_pa", "tau_pn_s", "f_dom_hz", "p_noise995_pa",
    "p_noise_rms_pa", "snr_p", "v_peak_um_s", "v_noise995_um_s", "v_noise_rms_um_s", "snr_v",
    "u_peak_nm", "u_noise995_nm", "snr_u", "h_peak_um_s", "h_over_v",
    "ratio_v_um_s_per_pa", "ratio_v_err", "ratio_v_upper", "ratio_u_nm_per_pa", "ratio_u_err",
    "ratio_u_upper", "fit_c_nm_per_pa", "fit_c_err", "fit_snr", "fit_cc", "fit_lag_s",
    "fit_c0_nm_per_pa", "fit_cc0", "rms_ratio_v",
    "late_t_s", "late_p_pa", "late_snr_p", "late_status", "late_ratio_v", "late_ratio_v_upper",
    "late_ratio_u", "late_cc", "rumble_t_s", "rumble_p_rms_pa", "rumble_snr_p",
    "rumble_v_rms_um_s", "rumble_snr_v", "rumble_status", "rumble_ratio_v",
    "rumble_ratio_v_upper", "rumble_ratio_u", "rumble_cc", "hdf_counts_per_pa",
    "hhz_counts_per_m_s", "note",
]
RENAME = {"v_peak": "v_peak_um_s", "v_noise995": "v_noise995_um_s", "v_noise_rms": "v_noise_rms_um_s",
          "u_peak": "u_peak_nm", "u_noise995": "u_noise995_nm", "ratio_v": "ratio_v_um_s_per_pa",
          "ratio_u": "ratio_u_nm_per_pa"}


def band_name(b):
    return f"{b[0]:g}-{b[1]:g}"


def tau_pn(L, d, tb):
    """Positive-to-negative peak interval of the pulse at tb, 0.1-40 Hz: the N-wave's
    duration if the pulse is an N-wave."""
    p = band(d["tr"]["HDF"], BROAD)
    t, x = trel(p, L["t0"]), p.data
    w = np.abs(t - tb) <= 1.0
    i = np.flatnonzero(w)[np.argmax(x[w])]
    w2 = (t > t[i]) & (t <= t[i] + 1.0)
    j = np.flatnonzero(w2)[np.argmin(x[w2])]
    return float(t[j] - t[i])


def run(launches):
    """Measure every launch. Returns the table rows and, per launch, what the figures need."""
    import time
    d_cp = gps2dist_azimuth(35.3021, -120.6672, *LZ4)[0] / 1000   # HDF's coordinates
    preds = {}
    tick = time.time()
    print(f"boom times from the near stations ({sum(x['kind'] == 'LZ-4' for x in launches)} launches) ...",
          flush=True)
    for L in launches:
        if L["kind"] == "LZ-4":
            nb = near_boom(L)
            if nb:
                preds[L["t0"]] = (nb, nb["t_onset"] + (d_cp - nb["d_km"]) / BOOM_SPEED)
    typical = float(np.median([tp for _, tp in preds.values()]))
    print(f"  done in {time.time() - tick:.0f} s; now SB.CPSLO, launch by launch:", flush=True)
    rows, det = [], {}
    for n, L in enumerate(launches, 1):
        print(f"  [{n:2d}/{len(launches)}] {L['t0'][:10]} {L['name'][:30]} "
              f"({time.time() - tick:.0f} s)", flush=True)
        hour = (UTCDateTime(L["t0"]).hour + UTCDateTime(L["t0"]).minute / 60 - 8) % 24
        base = {"date": L["t0"][:10], "t0_utc": L["t0"], "launch": L["name"], "kind": L["kind"],
                "t0_source": f"{L['source']} ({L['precision'] or '?'})", "local_hour_pst": hour,
                "note": EYE.get(L["t0"][:10], "")}
        d = load(L)
        nb, tpred = preds.get(L["t0"], (None, None)) if L["kind"] == "LZ-4" else (None, typical)
        if "missing" in d or tpred is None:
            why = d.get("missing") or "no boom time from the near stations"
            rows += [{**base, "band_hz": band_name(b), "status": "missing: " + why} for b in BANDS]
            continue
        d["u"] = d["tr"]["HHZ"].copy().integrate()
        base.update(t_pred_s=tpred, hdf_counts_per_pa=d["inv"]["HDF"].get_response(
            f"{NET}.{STA}.00.HDF", UTCDateTime(L["t0"])).instrument_sensitivity.value,
            hhz_counts_per_m_s=d["inv"]["HHZ"].get_response(
            f"{NET}.{STA}.01.HHZ", UTCDateTime(L["t0"])).instrument_sensitivity.value)
        if nb:
            base.update(near_station=nb["station"], near_onset_s=nb["t_onset"], near_snr=nb["snr"])
        tb_main = tl_main = None
        det[L["t0"]] = {"L": L, "d": d, "tpred": tpred, "bands": {}}
        for b in BANDS:
            r, arrays = measure_band(L, d, tpred, b, tb_main)
            late = measure_late(r, arrays, tl_main)
            if b == BAND_MAIN:
                tb_main, tl_main = r["t_boom_s"], late.get("late_t_s")
                r["tau_pn_s"] = tau_pn(L, d, tb_main)
                if r["status"] != "no boom on HDF":
                    det[L["t0"]]["spec"] = spectra(L, d, tb_main, tpred)
            r.update(late)
            r.update(measure_rumble(L, d, b))
            if L["kind"] != "LZ-4":
                r["status"] = "control: " + r["status"]
            r = {RENAME.get(k, k): v for k, v in r.items()}
            det[L["t0"]]["bands"][b] = r
            rows.append({**base, "band_hz": band_name(b), **r})
    return rows, det


def fmt(v):
    if v is None or (isinstance(v, float) and not np.isfinite(v)):
        return ""
    if isinstance(v, float):
        a = abs(v)
        return f"{v:.0f}" if a >= 1000 else f"{v:.4g}" if a >= 0.01 else f"{v:.3g}"
    return str(v)


def write_csv(rows):
    os.makedirs(os.path.dirname(CSV_OUT), exist_ok=True)
    with open(CSV_OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        f.write("# SB.CPSLO coupling benchmark (tools/research/cpslo_benchmark.py; planning/cpslo-benchmark.md). "
                "Data: network SB (doi:10.7914/SN/SB) via EarthScope; launch times: Launch Library 2 "
                "(The Space Devs) and GCAT (J. McDowell, planet4589.org/space/gcat, CC-BY 4.0). "
                f"Waveforms fetched {fetch_dates()}.\n")
        f.write(f"# Pick (1-10 Hz): the first pulse at least {FIRST_FRAC:.0%} of the largest |p| in "
                f"t_pred {BOOM_WIN[0]:+g} to {BOOM_WIN[1]:+g} s (pick_t_max_s, pick_p_max_pa: that "
                "largest pulse), then the largest |p| within 1 s; the other bands take the largest |p| "
                "within 1 s of the 1-10 Hz pick. Status: 'no boom on HDF' if SNR_p < "
                f"{SNR_P_MIN:g}; 'ratio' (peak rule) if SNR_v >= {SNR_MIN:g}; 'ratio (waveform)' if "
                f"fit SNR >= {FIT_SNR_MIN:g} and fit_cc <= -{CC_MIN:g} (lags up to {FIT_LAG:g} s); "
                "else 'upper bound' (status_reason gives the numbers). Excluded by eye: "
                + ("; ".join(f"{k} {v}" for k, v in EYE.items()) or "none") + ". "
                "Controls (droneship launches) and missing data are marked in status.\n")
        w.writerow(COLUMNS)
        for r in rows:
            w.writerow([fmt(r.get(c)) for c in COLUMNS])


def usable(r):
    return r["kind"] == "LZ-4" and not (r.get("note") or "").startswith("exclude")


def stats(vals, boot=2000):
    """Median, percentiles, range, geometric scatter factor and a bootstrap 68 % interval
    of the median."""
    v = np.array([x for x in vals if x is not None and np.isfinite(x) and x > 0])
    if len(v) == 0:
        return {"n": 0}
    lg = np.log10(v)
    rng = np.random.default_rng(1)
    meds = np.median(rng.choice(v, size=(boot, len(v)), replace=True), axis=1)
    return {"n": len(v), "median": float(np.median(v)), "p16": float(np.percentile(v, 16)),
            "p84": float(np.percentile(v, 84)), "min": float(v.min()), "max": float(v.max()),
            "gsd": float(10 ** lg.std(ddof=1)) if len(v) > 2 else None,
            "ci16": float(np.percentile(meds, 16)), "ci84": float(np.percentile(meds, 84)),
            "ci2": float(np.percentile(meds, 2.5)), "ci97": float(np.percentile(meds, 97.5))}


# ---------------------------------------------------------------------------- sensitivity (R7-02)

# Each threshold is changed on its own, the others at their defaults; the 1-10 Hz measurement
# is redone for every LZ-4 launch with data. inf for the fit SNR switches the waveform rule off.
SWEEP = [
    ("SNR_P_MIN", "pressure SNR threshold", [2.0, 2.5, 3.0, 3.5, 4.0, 5.0]),
    ("FIRST_FRAC", "pick: pulse fraction of the largest", [0.5, 0.6, 0.7, 0.8, 0.9, 1.0]),
    ("SNR_MIN", "peak rule: ground SNR threshold", [2.0, 2.5, 3.0, 4.0, 5.0]),
    ("FIT_SNR_MIN", "waveform rule: fit SNR threshold", [3.0, 4.0, 5.0, 7.0, 10.0, float("inf")]),
    ("CC_MIN", "waveform rule: -correlation threshold", [0.5, 0.6, 0.7, 0.8, 0.85, 0.9]),
    ("FIT_LAG", "waveform fit: lag limit, s", [0.0, 0.05, 0.1, 0.25, 0.5]),
    ("NOISE_STEP", "C's noise error: stretch step, s", [0.1, 0.5, 1.0, 2.0]),
]
LAG_META = -0.040   # s: the HDF-HH? offset the StationXML predicts (cpslo_audit.py; ground ahead)


def _setting(name, value):
    """Set one module threshold; returns the old value."""
    old = globals()[name]
    globals()[name] = value
    return old


def _measure_all(det):
    """The 1-10 Hz measurement at every usable LZ-4 launch, with the current thresholds."""
    out = {}
    for k, x in det.items():
        if x["L"]["kind"] != "LZ-4" or (EYE.get(k[:10], "")).startswith("exclude"):
            continue
        r, arrays = measure_band(x["L"], x["d"], x["tpred"], BAND_MAIN)
        out[k] = (r, arrays)
    return out


def _cohort(meas):
    ok = {k: r for k, (r, _) in meas.items() if r["status"].startswith("ratio")}
    C = [r["fit_c_nm_per_pa"] for r in ok.values()]
    V = [r["v_peak"] / r["p_peak_pa"] for r in ok.values()]
    n = {s: sum(r["status"] == s for r, _ in meas.values())
         for s in ("ratio", "ratio (waveform)", "upper bound", "no boom on HDF")}
    return ok, stats(C), stats(V), n


def censored_envelope(vals, k):
    """The median if k launches without a measurement took values below every measured one,
    or above every one: the widest the median can move under any value they might have."""
    v = np.sort(np.asarray(vals, dtype=float))
    lo = np.median(np.r_[np.full(k, v[0] / 1e3), v])
    hi = np.median(np.r_[v, np.full(k, v[-1] * 1e3)])
    return float(lo), float(hi)


def sensitivity(det):
    """R7-02: the thresholds swept one at a time; leave-one-launch-out; the censored launches;
    the lag (R7-05). Returns (rows for cpslo-sensitivity.csv, a dict for the summary)."""
    base_meas = _measure_all(det)
    base_ok, base_c, base_v, base_n = _cohort(base_meas)
    names = {k: short_name(det[k]["L"]["name"], 14) for k in det}
    rows = []
    for name, label, values in SWEEP:
        for val in values:
            old = _setting(name, val)
            try:
                meas = base_meas if val == old else _measure_all(det)
            finally:
                _setting(name, old)
            ok, sc, sv, n = _cohort(meas)
            added = sorted(set(ok) - set(base_ok))
            dropped = sorted(set(base_ok) - set(ok))
            rows.append({
                "parameter": name, "label": label, "value": "off" if val == float("inf") else f"{val:g}",
                "default": val == old, "n_ratio_peak": n["ratio"], "n_ratio_waveform": n["ratio (waveform)"],
                "n_upper_bound": n["upper bound"], "n_no_boom_censored": n["no boom on HDF"],
                "c_median": sc.get("median"), "c_boot68_lo": sc.get("ci16"), "c_boot68_hi": sc.get("ci84"),
                "c_boot95_lo": sc.get("ci2"), "c_boot95_hi": sc.get("ci97"),
                "c_p16": sc.get("p16"), "c_p84": sc.get("p84"),
                "c_scatter_pct": (sc["gsd"] - 1) * 100 if sc.get("gsd") else None,
                "vp_median": sv.get("median"), "vp_boot68_lo": sv.get("ci16"), "vp_boot68_hi": sv.get("ci84"),
                "vp_p16": sv.get("p16"), "vp_p84": sv.get("p84"), "vp_scatter_x": sv.get("gsd"),
                "added": "; ".join(f"{k[:10]} {names[k]}" for k in added),
                "dropped": "; ".join(f"{k[:10]} {names[k]}" for k in dropped)})
    # leave one launch out, at the defaults
    keys = sorted(base_ok)
    C = np.array([base_ok[k]["fit_c_nm_per_pa"] for k in keys])
    V = np.array([base_ok[k]["v_peak"] / base_ok[k]["p_peak_pa"] for k in keys])
    loo = {}
    for lab, arr in (("C", C), ("v/p", V)):
        meds = np.array([np.median(np.delete(arr, i)) for i in range(len(arr))])
        far = int(np.argmax(np.abs(meds - np.median(arr))))
        loo[lab] = {"min": float(meds.min()), "max": float(meds.max()),
                    "most": f"{keys[far][:10]} {names[keys[far]]}", "most_med": float(meds[far])}
    # the launches with no measurement, as censored: the 8 with no boom on HDF (wind), and the
    # 8 plus the upper bounds (for C those have a fit, but one that fails the rule)
    n_wind, n_ub = base_n["no boom on HDF"], base_n["upper bound"]
    cens = {"C": {"wind": censored_envelope(C, n_wind), "all": censored_envelope(C, n_wind + n_ub)},
            "v/p": {"wind": censored_envelope(V, n_wind), "all": censored_envelope(V, n_wind + n_ub)}}
    # the lag (R7-05): fitted within +-FIT_LAG (the default), none, and the metadata's offset
    lag = {}
    for lab, kw in (("fitted", {}), ("zero", {"lag": 0.0}), ("metadata", {"lag": LAG_META})):
        cs, ccs, lags = [], [], []
        for k in keys:
            r, (t, x, v, u) = base_meas[k]
            w = np.abs(t - r["t_boom_s"]) <= HALF
            c, cfit, lg = fit_compliance(x[w], u[w], t[1] - t[0], **kw)
            cs.append(c * 1e9)
            ccs.append(-cfit)
            lags.append(lg)
        lag[lab] = {"c": stats(cs), "cc_median": float(np.median(ccs)), "cc_min": float(np.min(ccs)),
                    "lag_median": float(np.median(lags)), "lag_p16": float(np.percentile(lags, 16)),
                    "lag_p84": float(np.percentile(lags, 84))}
    # the uncertainty, split (R7-06)
    rc = np.array([base_ok[k]["fit_c_err"] / base_ok[k]["fit_c_nm_per_pa"] for k in keys])
    rv = np.array([base_ok[k]["ratio_v_err"] / base_ok[k]["ratio_v"] for k in keys])
    unc = {}
    for lab, arr, rel, s in (("C", C, rc, base_c), ("v/p", V, rv, base_v)):
        obs = float(np.log(10) * np.log10(arr).std(ddof=1))            # natural-log scatter
        rnd = float(np.sqrt(np.mean(np.square(rel))))                   # RMS random error
        unc[lab] = {"median": s["median"], "boot68": (s["ci16"], s["ci84"]), "boot95": (s["ci2"], s["ci97"]),
                    "random_median": float(np.median(rel)), "random_rms": rnd, "observed": obs,
                    "excess": float(np.sqrt(max(obs ** 2 - rnd ** 2, 0.0))), "cal": CAL}
    summary = {"base_n": base_n, "base_c": base_c, "base_v": base_v, "loo": loo, "cens": cens,
               "lag": lag, "unc": unc, "n_keys": len(keys)}
    return rows, summary


SENS_COLUMNS = ["parameter", "label", "value", "default", "n_ratio_peak", "n_ratio_waveform",
                "n_upper_bound", "n_no_boom_censored", "c_median", "c_boot68_lo", "c_boot68_hi",
                "c_boot95_lo", "c_boot95_hi", "c_p16", "c_p84", "c_scatter_pct", "vp_median",
                "vp_boot68_lo", "vp_boot68_hi", "vp_p16", "vp_p84", "vp_scatter_x", "added", "dropped"]


def write_sensitivity(rows):
    with open(SENS_OUT, "w", newline="", encoding="utf-8") as f:
        f.write("# SB.CPSLO benchmark: each threshold changed on its own (tools/research/cpslo_benchmark.py; "
                "planning/cpslo-benchmark.md). 1-10 Hz, the LZ-4 launches with data. C: waveform fit, nm per Pa; "
                "vp: peak v/p, um/s per Pa; boot: bootstrap over launches of the median (2000 draws); "
                "p16-p84: the middle 68 % of launches; scatter: SD of log between launches. 'no boom' launches "
                "are censored (no measurement), not zero. added/dropped: launches entering or leaving the "
                "ratios against the defaults. Data: network SB (doi:10.7914/SN/SB) via EarthScope.\n")
        w = csv.writer(f, lineterminator="\n")
        w.writerow(SENS_COLUMNS)
        for r in rows:
            w.writerow([fmt(r.get(c)) if not isinstance(r.get(c), bool) else str(r[c]).lower()
                        for c in SENS_COLUMNS])


def print_sensitivity(rows, S):
    lines = ["\n== sensitivity, 1-10 Hz (one threshold at a time)"]
    for r in rows:
        lines.append(f"  {r['parameter']:11s} {r['value']:>5s}{'*' if r['default'] else ' '} "
                     f"n {r['n_ratio_peak']:2d}+{r['n_ratio_waveform']:2d} ub {r['n_upper_bound']:2d} "
                     f"cens {r['n_no_boom_censored']:2d} | C {fmt(r['c_median'])} ({fmt(r['c_boot68_lo'])}-"
                     f"{fmt(r['c_boot68_hi'])}) sc {fmt(r['c_scatter_pct'])}% | v/p {fmt(r['vp_median'])} "
                     f"({fmt(r['vp_boot68_lo'])}-{fmt(r['vp_boot68_hi'])}) x{fmt(r['vp_scatter_x'])}"
                     + (f" | +{r['added']}" if r["added"] else "") + (f" | -{r['dropped']}" if r["dropped"] else ""))
    for lab in ("C", "v/p"):
        lo = S["loo"][lab]
        ce = S["cens"][lab]
        u = S["unc"][lab]
        lines.append(f"  {lab}: leave-one-out medians {lo['min']:.4g}-{lo['max']:.4g} (most: {lo['most']}, "
                     f"{lo['most_med']:.4g}); censored envelope: 8 wind {ce['wind'][0]:.4g}-{ce['wind'][1]:.4g}, "
                     f"wind + upper bounds {ce['all'][0]:.4g}-{ce['all'][1]:.4g}")
        lines.append(f"  {lab}: median {u['median']:.4g}, bootstrap 68% {u['boot68'][0]:.4g}-{u['boot68'][1]:.4g}, "
                     f"95% {u['boot95'][0]:.4g}-{u['boot95'][1]:.4g}; random per launch median {u['random_median']:.1%}"
                     f" (RMS {u['random_rms']:.1%}); observed scatter {u['observed']:.1%}; beyond random "
                     f"{u['excess']:.1%}; calibration {u['cal']:.0%} (illustrative, shared)")
    for lab, x in S["lag"].items():
        lines.append(f"  lag {lab:8s}: C median {x['c']['median']:.4g} ({x['c']['ci16']:.4g}-{x['c']['ci84']:.4g}), "
                     f"-cc median {x['cc_median']:.3f} (lowest {x['cc_min']:.3f}); lag median {x['lag_median']:+.3f} s "
                     f"(16-84% {x['lag_p16']:+.3f} to {x['lag_p84']:+.3f})")
    text = "\n".join(lines)
    print(text)
    return text


def rel_err(rows, key, err):
    x = [r[err] / r[key] for r in rows if r.get(key) and r.get(err)]
    return float(np.median(x)) if x else None


def summarize(rows, det):
    from scipy.stats import spearmanr
    out = {"bands": {}}
    for b in BANDS:
        bn = band_name(b)
        R = [r for r in rows if r["band_hz"] == bn and usable(r)]
        strict = [r for r in R if r["status"] == "ratio"]
        ok = [r for r in R if r["status"].startswith("ratio")]
        ub = [r for r in R if r["status"] == "upper bound"]
        allb = [r for r in rows if r["band_hz"] == bn and r.get("rumble_status")]
        s = {"n_lz4": len(R), "n_strict": len(strict), "n_wave": len(ok) - len(strict),
             "n_upper": len(ub), "n_no_boom": sum(r["status"] == "no boom on HDF" for r in R),
             "n_missing": sum(r["status"].startswith("missing") for r in R),
             "v_strict": stats([r["ratio_v_um_s_per_pa"] for r in strict]),
             "v": stats([r["ratio_v_um_s_per_pa"] for r in ok]),
             "rms": stats([r["rms_ratio_v"] for r in ok]),
             "u": stats([r["ratio_u_nm_per_pa"] for r in ok]),
             "fit": stats([r["fit_c_nm_per_pa"] for r in ok]),
             "fit_cc": stats([-r["fit_cc"] for r in ok]),
             "f_dom": stats([r["f_dom_hz"] for r in ok]),
             "v_err_rel": rel_err(ok, "ratio_v_um_s_per_pa", "ratio_v_err"),
             "u_err_rel": rel_err(ok, "ratio_u_nm_per_pa", "ratio_u_err"),
             "fit_err_rel": rel_err(ok, "fit_c_nm_per_pa", "fit_c_err"),
             "upper_rows": [(r["date"], r["launch"], r["ratio_v_upper"], r["snr_v"]) for r in ub],
             "rumble_v": stats([r.get("rumble_ratio_v") for r in allb]),
             "rumble_u": stats([r.get("rumble_ratio_u") for r in allb]),
             "rumble_cc": stats([-r["rumble_cc"] for r in allb if r.get("rumble_status") == "ratio"]),
             "late_v": stats([r.get("late_ratio_v") for r in R]),
             "late_u": stats([r.get("late_ratio_u") for r in R]),
             "late_cc": stats([-r["late_cc"] for r in R if r.get("late_status") == "ratio"]),
             "n_late": sum(r.get("late_status") in ("ratio", "upper bound") for r in R)}
        ke = [r["ratio_v_um_s_per_pa"] / (2 * np.pi * r["f_dom_hz"]) * 1e3 for r in ok]
        s["k_eff"] = float(np.median(ke)) if ke else None   # nm/Pa: v/p = 2 pi f_dom k_eff
        s["lag_median"] = float(np.median([r["fit_lag_s"] for r in ok])) if ok else 0.0
        med = s["v"].get("median")
        s["n_upper_below_median"] = sum(1 for r in ub if med and r["ratio_v_upper"] < med)
        if len(ok) >= 5:
            corr = {}
            for name, key in (("date", "t0_utc"), ("boom size", "p_peak_pa"),
                              ("pressure noise", "p_noise995_pa"), ("seismic noise", "v_noise995_um_s"),
                              ("dominant frequency", "f_dom_hz"), ("night (PST)", "local_hour_pst")):
                for meas, mk in (("v", "ratio_v_um_s_per_pa"), ("u", "ratio_u_nm_per_pa"),
                                 ("C", "fit_c_nm_per_pa")):
                    pairs = [(r[key], r[mk]) for r in ok if r.get(mk)]
                    if key == "t0_utc":
                        pairs = [(UTCDateTime(a).timestamp, c) for a, c in pairs]
                    if key == "local_hour_pst":   # night (18-07 PST) against day
                        pairs = [(0.0 if 7 <= a < 18 else 1.0, c) for a, c in pairs]
                    x, y = zip(*pairs)
                    if len(set(x)) > 1:
                        rho, pv = spearmanr(x, y)
                        corr[(name, meas)] = (float(rho), float(pv), len(x))
            s["corr"] = corr
        if b == BAND_MAIN:
            # how much the window around the pressure peak matters
            sens = {}
            for half in (1.0, 3.0):
                vals = []
                for r in ok:
                    x = det[r["t0_utc"]]
                    r2, _ = measure_band(x["L"], x["d"], x["tpred"], b, r["t_boom_s"], half=half)
                    vals.append((r2["v_peak"] / r2["p_peak_pa"]) / r["ratio_v_um_s_per_pa"])
                sens[half] = float(np.median(vals))
            s["window_sensitivity"] = sens
        out["bands"][bn] = s
    # spectra: the launches with a ratio in the main band
    specs = [x["spec"] for k, x in det.items() if "spec" in x and x["L"]["kind"] == "LZ-4"
             and x["bands"][BAND_MAIN]["status"].startswith("ratio")
             and not (EYE.get(k[:10], "")).startswith("exclude")]
    if specs:
        fc = specs[0][0]
        rv = np.array([s_[1] for s_ in specs])
        ru = np.array([s_[2] for s_ in specs])
        n = np.sum(np.isfinite(rv), axis=0)
        sp = {"f": fc, "rv": rv, "ru": ru, "n": n}
        with np.errstate(all="ignore"):
            import warnings
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                mv, mu = np.nanmedian(rv, axis=0), np.nanmedian(ru, axis=0)
        sp["med_v"], sp["med_u"] = mv, mu
        for lo, hi in ((1, 10), (1, 4)):
            g = (fc >= lo) & (fc <= hi) & np.isfinite(mv) & (n >= 5)
            sp[f"slope_{lo}_{hi}"] = float(np.polyfit(np.log10(fc[g]), np.log10(mv[g]), 1)[0])
        g = np.isfinite(mu) & (n >= 5)
        sp["u_low"] = float(np.median(mu[g & (fc >= 1) & (fc <= 4)]))
        k = np.flatnonzero(g)[np.argmax(mu[g])]
        sp["u_peak_f"], sp["u_peak"] = float(fc[k]), float(mu[k])
        out["spec"] = sp
    return out


def print_summary(S):
    lines = []
    for bn, s in S["bands"].items():
        lines.append(f"\n== {bn} Hz: {s['n_lz4']} LZ-4 launches: {s['n_strict']} ratios by the peak rule, "
                     f"{s['n_wave']} more by the waveform rule, {s['n_upper']} upper bounds, "
                     f"{s['n_no_boom']} no boom on HDF, {s['n_missing']} missing")
        for k, unit in (("v_strict", "um/s per Pa (peak; peak rule only)"), ("v", "um/s per Pa (peak)"),
                        ("rms", "um/s per Pa (5 s RMS)"), ("u", "nm/Pa (peak)"),
                        ("fit", "nm/Pa (waveform fit)"), ("fit_cc", "-cc(u, p)"), ("f_dom", "Hz")):
            x = s[k]
            if x["n"]:
                lines.append(f"  {k:8s} n {x['n']:2d}  median {x['median']:.3g} (68% {x['ci16']:.3g}-{x['ci84']:.3g})"
                             f"  16-84% {x['p16']:.3g}-{x['p84']:.3g}  range {x['min']:.3g}-{x['max']:.3g}"
                             f"  scatter x{x['gsd'] or 0:.2f}  {unit}")
        lines.append(f"  median random error per launch: v/p {s['v_err_rel'] or 0:.0%}, u/p {s['u_err_rel'] or 0:.0%}, "
                     f"fit {s['fit_err_rel'] or 0:.0%}; calibration {CAL:.0%} shared")
        lines.append(f"  v/p = 2 pi f_dom x {s['k_eff'] or 0:.1f} nm/Pa (median); fit lag median "
                     f"{s['lag_median'] * 1000:+.0f} ms (seismometer earlier for -)")
        lines.append(f"  upper bounds below the median v/p: {s['n_upper_below_median']} of {s['n_upper']}")
        lines.append("  upper bounds v/p: " + ", ".join(f"{d} {n[:14]} <{u:.2f} (snr_v {sv:.1f})"
                                                       for d, n, u, sv in s["upper_rows"]))
        if "window_sensitivity" in s:
            lines.append("  window +-1 s / +-3 s against +-2 s, median v/p ratio: " +
                         " / ".join(f"{v:.3f}" for v in s["window_sensitivity"].values()))
        for k in ("rumble_v", "rumble_u", "rumble_cc", "late_v", "late_u", "late_cc"):
            x = s[k]
            if x["n"]:
                lines.append(f"  {k:9s} n {x['n']:2d} median {x['median']:.3g} range {x['min']:.3g}-{x['max']:.3g}")
        for (name, meas), (rho, pv, n) in (s.get("corr") or {}).items():
            lines.append(f"  spearman {meas} vs {name:18s} rho {rho:+.2f}  p {pv:.3f}  n {n}")
    if "spec" in S:
        sp = S["spec"]
        lines.append(f"\n== spectral ratio, {len(sp['rv'])} launches; slope of log(v/p) on log f: "
                     f"1-10 Hz {sp['slope_1_10']:.2f}, 1-4 Hz {sp['slope_1_4']:.2f}; u/p 1-4 Hz {sp['u_low']:.1f} nm/Pa, "
                     f"peak {sp['u_peak']:.0f} nm/Pa at {sp['u_peak_f']:.1f} Hz")
        for f, a, b_, n in zip(sp["f"], sp["med_v"], sp["med_u"], sp["n"]):
            lines.append(f"  {f:5.2f} Hz  v/p {a:6.3f}  u/p {b_:6.1f}  n {n}")
    text = "\n".join(lines)
    print(text)
    return text


def markdown_table(rows, det):
    """The main band, one line per launch, for planning/cpslo-benchmark.md."""
    main = band_name(BAND_MAIN)
    out = ["| Date | Launch | Status | P, Pa (SNR) | V, µm/s (SNR) | v/p, µm/s per Pa | u/p fit, nm/Pa (cc) | f, Hz | Rumble v/p |",
           "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"]
    for r in rows:
        if r["band_hz"] != main:
            continue
        name = short_name(r["launch"], 22) + (" (droneship)" if r["kind"] != "LZ-4" else "")
        st = r["status"].replace("control: ", "")
        if "t_boom_s" not in r:
            out.append(f"| {r['date']} | {name} | {st} | | | | | | |")
            continue
        if st.startswith("ratio"):
            vp = f"{r['ratio_v_um_s_per_pa']:.2f} ± {r['ratio_v_err']:.2f}"
        elif r.get("ratio_v_upper"):
            vp = f"< {r['ratio_v_upper']:.1f}"
        else:
            vp = ""
        fit = (f"{r['fit_c_nm_per_pa']:.1f} ± {r['fit_c_err']:.1f} ({r['fit_cc']:+.2f})"
               if st.startswith("ratio") else f"({r['fit_cc']:+.2f})")
        rv = (f"{r['rumble_ratio_v']:.2f}" if r.get("rumble_ratio_v") else
              f"< {r['rumble_ratio_v_upper']:.1f}" if r.get("rumble_ratio_v_upper") else "")
        st = {"ratio": "ratio, peak", "ratio (waveform)": "ratio, waveform"}.get(st, st)
        out.append(f"| {r['date']} | {name} | {st} | {r['p_peak_pa']:.2f} ({r['snr_p']:.0f}) | "
                   f"{r['v_peak_um_s']:.2f} ({r['snr_v']:.1f}) | {vp} | {fit} | "
                   f"{r['f_dom_hz']:.1f} | {rv} |")
    return "\n".join(out)


# ---------------------------------------------------------------------------- figures


def _style():
    sys.path.insert(0, os.path.join(ROOT, "tools", "figures"))
    import style as fs  # shared rcParams and colors (D17); sets the Agg backend
    import matplotlib.pyplot as plt
    return fs, plt


def _save(fig, name, plt):
    os.makedirs(IMG, exist_ok=True)
    path = os.path.join(IMG, name)
    fig.savefig(path, dpi=200, facecolor="white", metadata={"Software": None})
    plt.close(fig)
    print("wrote", os.path.relpath(path, ROOT))


def _decimal_year(t0):
    t = UTCDateTime(t0)
    return t.year + (t.julday - 1 + t.hour / 24) / (366 if t.year % 4 == 0 else 365)


def short_name(name, n=16):
    name = name.split(" / ")[0].replace(" (Dedicated SSO Rideshare)", "")
    name = name.replace("SDA Tranche 1 Transport Layer A", "SDA T1TL-A").replace(" & Others", "")
    name = name.replace("Pandora / Twilight rideshare mission", "Pandora")
    return name if len(name) <= n else name[:n - 1] + "…"


def _plain_log(ax, axis, ticks):
    from matplotlib.ticker import FixedLocator, NullLocator, FuncFormatter
    a = ax.xaxis if axis == "x" else ax.yaxis
    a.set_major_locator(FixedLocator(ticks))
    a.set_minor_locator(NullLocator())
    a.set_major_formatter(FuncFormatter(lambda v, _: f"{v:g}"))


def figures(rows, det, S):
    fs, plt = _style()
    from matplotlib.lines import Line2D
    from matplotlib.patches import Patch
    C = fs.COLORS
    main = band_name(BAND_MAIN)
    R = [r for r in rows if r["band_hz"] == main and usable(r)]
    ok = [r for r in R if r["status"].startswith("ratio")]
    strict = [r for r in ok if r["status"] == "ratio"]
    wave = [r for r in ok if r["status"] != "ratio"]
    ub = [r for r in R if r["status"] == "upper bound"]
    s = S["bands"][main]
    c_med = s["fit"]["median"]

    # ---- 1. the benchmark: ratios across launches, size, frequency, bands, spectra
    fig, axs = plt.subplots(3, 2, figsize=(7.0, 8.6), layout="constrained")
    (a, b), (c, d), (e, f) = axs

    def markers(ax, xkey, ykey, ekey=None, ubkey=None, xfun=lambda v: v):
        for group, filled in ((strict, True), (wave, False)):
            x = [xfun(r[xkey]) for r in group]
            y = [r[ykey] for r in group]
            err = [r[ekey] for r in group] if ekey else None
            ax.errorbar(x, y, yerr=err, fmt="o", ms=5, mew=1.2, color=C["seismic"],
                        mfc=C["seismic"] if filled else "white", ecolor=C["seismic"],
                        elinewidth=0.8, capsize=0, zorder=3)
        if ubkey:
            ax.plot([xfun(r[xkey]) for r in ub], [r[ubkey] for r in ub], "v", ms=6,
                    mfc="white", mec=C["muted"], mew=1.0, zorder=2)

    markers(a, "t0_utc", "ratio_v_um_s_per_pa", "ratio_v_err", "ratio_v_upper", _decimal_year)
    a.axhline(s["v"]["median"], color=C["muted"], lw=1, ls="--", zorder=1)
    a.set_yscale("log")
    a.set_ylim(0.3, 20)
    a.set_ylabel("v/p, µm/s per Pa")
    _plain_log(a, "y", [0.5, 1, 2, 5, 10])
    a.set_title(f"Peak ratio v/p, {main} Hz", loc="left")
    markers(b, "t0_utc", "fit_c_nm_per_pa", "fit_c_err", None, _decimal_year)
    b.axhline(c_med, color=C["muted"], lw=1, ls="--", zorder=1)
    b.set_ylim(0, 50)
    b.set_ylabel("u/p, nm per Pa")
    b.set_title(f"Displacement per pascal, {main} Hz", loc="left")
    for ax in (a, b):
        ax.set_xlim(2020.5, 2027.0)
        ax.set_xlabel("launch date")

    markers(c, "f_dom_hz", "ratio_v_um_s_per_pa", "ratio_v_err")
    k_eff = s["k_eff"]
    ff = np.array([1.8, 6.5])
    c.plot(ff, 2 * np.pi * ff * k_eff * 1e-3, color=C["muted"], lw=1, ls="--")
    c.text(6.3, 2 * np.pi * 6.3 * k_eff * 1e-3 * 1.1, f"2πf × {k_eff:.0f} nm/Pa", ha="right",
           va="bottom", fontsize=8.5, color=C["muted"])
    c.set_xscale("log")
    c.set_yscale("log")
    c.set_xlim(1.8, 6.5)
    c.set_ylim(0.3, 3)
    _plain_log(c, "x", [2, 3, 4, 5, 6])
    _plain_log(c, "y", [0.3, 0.5, 1, 2, 3])
    c.set_xlabel("pulse's dominant frequency, Hz (from pressure)")
    c.set_ylabel("v/p, µm/s per Pa")
    c.set_title("v/p follows the pulse's frequency", loc="left")
    markers(d, "p_peak_pa", "ratio_v_um_s_per_pa", "ratio_v_err", "ratio_v_upper")
    d.set_xscale("log")
    d.set_yscale("log")
    d.set_ylim(0.3, 20)
    _plain_log(d, "x", [0.5, 1, 2, 5])
    _plain_log(d, "y", [0.5, 1, 2, 5, 10])
    d.set_xlabel("boom's peak overpressure, Pa")
    d.set_ylabel("v/p, µm/s per Pa")
    d.set_title("…not the boom's size", loc="left")

    # band dependence: each launch with a ratio in all three bands
    centers = [np.sqrt(lo * hi) for lo, hi in BANDS]
    order = np.argsort(centers)
    by = {}
    for r in rows:
        if usable(r) and r["status"].startswith("ratio"):
            by.setdefault(r["t0_utc"], {})[r["band_hz"]] = r["ratio_v_um_s_per_pa"]
    full = [v for v in by.values() if len(v) == len(BANDS)]
    for v in full:
        e.plot([centers[i] for i in order], [v[band_name(BANDS[i])] for i in order], "-",
               color=C["seismic"], alpha=0.35, lw=0.8)
    meds = [np.median([v[band_name(BANDS[i])] for v in full]) for i in order]
    e.plot([centers[i] for i in order], meds, "o-", color=C["seismic"], ms=6, lw=1.8)
    for i, m in zip(order, meds):
        e.text(centers[i], m * 0.72, f"{band_name(BANDS[i])} Hz\n{m:.2f}", ha="center", va="top",
               fontsize=8, color=C["text"])
    ff = np.array([1.3, 8.0])
    e.plot(ff, meds[1] * ff / centers[order[1]], color=C["muted"], lw=1, ls="--")
    e.text(1.35, meds[1] * 1.35 / centers[order[1]] * 1.25, "∝ f", fontsize=8.5, color=C["muted"])
    e.set_xscale("log")
    e.set_yscale("log")
    e.set_xlim(1.2, 9)
    e.set_ylim(0.15, 12)
    _plain_log(e, "x", [1.5, 2, 3, 5, 8])
    _plain_log(e, "y", [0.2, 0.5, 1, 2, 5, 10])
    e.set_xlabel("band center, Hz")
    e.set_ylabel("v/p, µm/s per Pa")
    e.set_title(f"Three bands, {len(full)} launches", loc="left")

    sp = S.get("spec")
    if sp:
        for ru in sp["ru"]:
            f.plot(sp["f"], ru, color=C["seismic"], alpha=0.25, lw=0.8)
        g = sp["n"] >= 5
        f.plot(sp["f"][g], sp["med_u"][g], color=C["seismic"], lw=2.0)
        f.axhline(c_med, color=C["muted"], lw=1, ls="--")
        f.set_xscale("log")
        f.set_yscale("log")
        f.set_xlim(0.8, 30)
        f.set_ylim(3, 400)
        _plain_log(f, "x", [1, 2, 5, 10, 20])
        _plain_log(f, "y", [5, 10, 20, 50, 100, 200])
        f.set_xlabel("frequency, Hz")
        f.set_ylabel("|U|/|P|, nm per Pa")
        f.set_title(f"Spectral ratio, {len(sp['ru'])} booms", loc="left")
    for ax, letter in zip(axs.ravel(), "abcdef"):
        fs.panel_label(ax, letter)
    handles = [Line2D([], [], marker="o", ls="", color=C["seismic"], ms=5, label="ratio: peak rule"),
               Line2D([], [], marker="o", ls="", color=C["seismic"], mfc="white", ms=5,
                      label="ratio: waveform rule"),
               Line2D([], [], marker="v", ls="", mec=C["muted"], mfc="white", ms=6,
                      label="upper bound"),
               Line2D([], [], color=C["muted"], ls="--", label="median")]
    fig.legend(handles=handles, loc="outside lower center", ncol=4, fontsize=8.5)
    _save(fig, "cpslo-benchmark.png", plt)

    # ---- 2. every LZ-4 launch: pressure and the ground's displacement scaled to pascals
    lz = [x for x in det.values() if x["L"]["kind"] == "LZ-4"]
    ncol = 5
    nrow = int(np.ceil(len(lz) / ncol))
    fig, axs = plt.subplots(nrow, ncol, figsize=(7.0, 1.12 * nrow + 0.5), layout="constrained")
    for ax in axs.ravel()[len(lz):]:
        ax.set_visible(False)
    for ax, x in zip(axs.ravel(), lz):
        r = x["bands"][BAND_MAIN]
        L = x["L"]
        p = band(x["d"]["tr"]["HDF"], BAND_MAIN)
        u = on_grid(band(x["d"]["u"], BAND_MAIN), p, L["t0"])
        t = trel(p, L["t0"])
        tb = r["t_boom_s"]
        w = np.abs(t - tb) <= 5
        ax.plot(t[w] - tb, -u[w] / (c_med * 1e-9), color=C["seismic"], lw=1.0)
        ax.plot(t[w] - tb, p.data[w], color=C["pressure"], lw=0.6)
        ax.axvspan(-HALF, HALF, color=C["light"], zorder=0)
        ax.set_xlim(-5, 5)
        lim = max(np.abs(p.data[w]).max(), 1e-3) * 1.15
        ax.set_ylim(-lim, lim)
        ax.grid(False)
        ax.tick_params(labelsize=6, length=2, pad=1)
        ax.set_xticks([-4, 0, 4])
        ax.set_yticks([])
        st = r["status"]
        tag = (f"{r['ratio_v_um_s_per_pa']:.2f}" + ("" if st == "ratio" else " w") if st.startswith("ratio")
               else f"<{r['ratio_v_upper']:.1f}" if st == "upper bound" else "no boom")
        ax.set_title(f"{L['t0'][:10]} {short_name(L['name'], 11)}", fontsize=6.5, loc="left", pad=2)
        ax.text(0.02, 0.04, f"{r['p_peak_pa']:.2f} Pa  cc {r['fit_cc']:+.2f}", transform=ax.transAxes,
                fontsize=5.8, color=C["text"])
        ax.text(0.98, 0.04, tag, transform=ax.transAxes, ha="right", fontsize=5.8, color=C["text"])
        note = EYE.get(L["t0"][:10], "")
        if note.startswith("exclude"):
            ax.text(0.5, 0.85, "excluded", transform=ax.transAxes, ha="center", fontsize=6,
                    color=C["error"])
    handles = [Line2D([], [], color=C["pressure"], label="pressure p, Pa (HDF)"),
               Line2D([], [], color=C["seismic"],
                      label=f"ground displacement −u ÷ {c_med:.0f} nm/Pa (HHZ)"),
               Patch(color=C["light"], label=f"±{HALF:g} s; time in s from the pressure peak, {main} Hz")]
    fig.legend(handles=handles, loc="outside lower center", ncol=3, fontsize=6.8)
    _save(fig, "cpslo-booms.png", plt)

    # ---- 3. one boom in detail: displacement follows pressure, velocity follows -dp/dt
    key = next((k for k, x in det.items() if "NROL-179" in x["L"]["name"]), None)
    if key:
        x = det[key]
        L, r = x["L"], x["bands"][BAND_MAIN]
        p = band(x["d"]["tr"]["HDF"], BAND_MAIN)
        t = trel(p, L["t0"])
        u = on_grid(band(x["d"]["u"], BAND_MAIN), p, L["t0"])
        v = on_grid(band(x["d"]["tr"]["HHZ"], BAND_MAIN), p, L["t0"])
        Cf = r["fit_c_nm_per_pa"] * 1e-9
        dpdt = np.gradient(p.data, p.stats.delta)
        tb = r["t_boom_s"]
        lag = r["fit_lag_s"]          # u(t) = -C p(t - lag): shift the seismometer by -lag
        u = np.interp(t + lag, t, u)
        v = np.interp(t + lag, t, v)
        w = (t > tb - 3) & (t < tb + 4)
        fig, (a1, a2) = plt.subplots(2, 1, figsize=(7.0, 4.4), sharex=True, layout="constrained")
        a1.plot(t[w] - tb, p.data[w], color=C["pressure"], lw=1.1, label="pressure p")
        a1.plot(t[w] - tb, -u[w] / Cf, color=C["seismic"], lw=1.1,
                label=f"ground displacement −u ÷ {r['fit_c_nm_per_pa']:.0f} nm/Pa")
        a1.set_ylabel("Pa")
        a1.legend(loc="upper right", ncol=2)
        a1.set_title(f"{L['t0'][:10]} {short_name(L['name'])}: SB.CPSLO, {main} Hz; seismometer "
                     f"shifted {-lag * 1000:+.0f} ms", loc="left")
        a2.plot(t[w] - tb, -Cf * dpdt[w] * 1e6, color=C["pressure"], lw=1.1,
                label="−C dp/dt, from pressure")
        a2.plot(t[w] - tb, v[w] * 1e6, color=C["seismic"], lw=1.1, label="ground velocity v")
        a2.set_ylabel("µm/s")
        a2.set_xlabel("s from the pressure peak")
        a2.legend(loc="upper right", ncol=2)
        cv = np.corrcoef(-dpdt[w], v[w])[0, 1]
        a1.text(0.01, 0.04, f"correlation {-r['fit_cc']:.2f}", transform=a1.transAxes, fontsize=8.5,
                color=C["muted"])
        a2.text(0.01, 0.04, f"correlation {cv:.2f}", transform=a2.transAxes, fontsize=8.5,
                color=C["muted"])
        fs.panel_label(a1, "a")
        fs.panel_label(a2, "b")
        _save(fig, "cpslo-example.png", plt)


# ---------------------------------------------------------------------------- quick look


def figure_sensitivity(rows):
    """cpslo-sensitivity.png: the median C and v/p (bootstrap 68 % over launches) as each
    threshold changes, with the number of ratios."""
    fs, plt = _style()
    C = fs.COLORS
    params = [p for p, _, _ in SWEEP]
    fig, axes = plt.subplots(2, len(params), figsize=(14.5, 5.4), sharey="row")
    base = next(r for r in rows if r["default"])
    for j, p in enumerate(params):
        R = [r for r in rows if r["parameter"] == p]
        x = np.arange(len(R))
        for i, (key, unit) in enumerate((("c", "C, nm per Pa"), ("vp", "v/p, µm/s per Pa"))):
            ax = axes[i, j]
            ax.axhline(base[f"{key}_median"], color=C["muted"], lw=1, ls="--", zorder=1)
            for xi, r in zip(x, R):
                m = r[f"{key}_median"]
                ax.errorbar([xi], [m], yerr=[[m - r[f"{key}_boot68_lo"]], [r[f"{key}_boot68_hi"] - m]],
                            fmt="o", ms=5.5, mew=1.2, color=C["seismic"],
                            mfc=C["seismic"] if r["default"] else "white", ecolor=C["seismic"], zorder=3)
                if i == 0:
                    ax.text(xi, 1.0, f"{r['n_ratio_peak'] + r['n_ratio_waveform']}",
                            transform=ax.get_xaxis_transform(), ha="center", va="bottom",
                            fontsize=7.5, color=C["muted"])
            ax.set_xticks(x)
            ax.set_xticklabels([r["value"] for r in R], fontsize=8)
            ax.set_xlim(-0.6, len(R) - 0.4)
            if j == 0:
                ax.set_ylabel(unit)
            if i == 1:
                ax.set_xlabel(R[0]["label"].replace(": ", ":\n"), fontsize=8.5)
    axes[0, 0].set_ylim(16, 36)
    axes[1, 0].set_ylim(0.6, 1.4)
    fig.suptitle("SB.CPSLO, 1–10 Hz: medians as each threshold changes (filled: default; "
                 "bars: bootstrap 68 % over launches; number of ratios above)", fontsize=9.5, y=0.995)
    fig.tight_layout(rect=(0, 0, 1, 0.96))
    _save(fig, "cpslo-sensitivity.png", plt)


def write_hashes(paths):
    """SHA-256 of each output, in `sha256sum -c` format, paths from the repo root."""
    import hashlib
    lines = []
    for p in paths:
        with open(p, "rb") as f:
            lines.append(f"{hashlib.sha256(f.read()).hexdigest()}  {os.path.relpath(p, ROOT).replace(os.sep, '/')}")
    with open(HASHES, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    return lines


def quicklook(L, d):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    os.makedirs(QUICK, exist_ok=True)
    fig, axs = plt.subplots(2, 1, figsize=(12, 5), sharex=True)
    for ax, cha, scale, unit in ((axs[0], "HDF", 1.0, "Pa"), (axs[1], "HHZ", 1e6, "um/s")):
        tr = band(d["tr"][cha], BAND_MAIN)
        t = trel(tr, L["t0"])
        m = (t > -300) & (t < 1150)
        ax.plot(t[m], tr.data[m] * scale, lw=0.4)
        ax.set_ylabel(f"{cha} {unit}")
    axs[1].set_xlabel("s after T0")
    fig.suptitle(key_for(L) + f" ({L['kind']})")
    fig.savefig(os.path.join(QUICK, slug(L) + ".png"),
                dpi=80)
    plt.close(fig)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="use the cache only")
    ap.add_argument("--quicklook", action="store_true", help="a PNG per launch in the cache")
    a = ap.parse_args()
    import time
    import obspy
    import scipy
    import matplotlib
    start = time.time()
    cc.OFFLINE = a.offline
    launches = select_launches()
    print(f"{len(launches)} launches: {sum(x['kind'] == 'LZ-4' for x in launches)} LZ-4, "
          f"{sum(x['kind'] == 'droneship' for x in launches)} droneship controls")
    rows, det = run(launches)
    for r in rows:
        if r["band_hz"] == band_name(BAND_MAIN):
            print(f"  {r['date']} {r['launch'][:24]:24s} {r['kind'][:5]:5s} {r['status']:26s} "
                  + (f"off {r['offset_s']:+5.1f} P {r['p_peak_pa']:.2f} snr_p {r['snr_p']:5.1f} "
                     f"V {r['v_peak_um_s']:.2f} snr_v {r['snr_v']:4.1f} v/p {fmt(r.get('ratio_v_um_s_per_pa')) or '<' + fmt(r.get('ratio_v_upper'))} "
                     f"u/p {fmt(r.get('ratio_u_nm_per_pa'))} fit {r['fit_c_nm_per_pa']:.0f} snr {r['fit_snr'] or 0:.0f} cc {r['fit_cc']:+.2f} | rumble {fmt(r.get('rumble_ratio_v'))} cc {fmt(r.get('rumble_cc'))} | late {r.get('late_status')} {fmt(r.get('late_ratio_v'))}"
                     if 't_boom_s' in r else ''))
    write_csv(rows)
    S = summarize(rows, det)
    text = print_summary(S)
    first = next(x for x in det.values() if x["L"]["kind"] == "LZ-4")
    last = [x for x in det.values() if x["L"]["kind"] == "LZ-4"][-1]
    for x in (first, last):
        rc = response_check(x["d"], UTCDateTime(x["L"]["t0"]))
        for cha, v in rc.items():
            line = (f"response {x['L']['t0'][:10]} {cha}: {v['sensor']}; sensitivity {v['sensitivity']:.6g}; "
                    + ", ".join(f"{band_name(b)} Hz within {dev:.1%}" for b, dev in v["dev"].items()))
            print(line)
            text += "\n" + line
    if a.quicklook:
        for x in det.values():
            quicklook(x["L"], x["d"])
    print(f"sensitivity sweep ({time.time() - start:.0f} s) ...", flush=True)
    srows, SS = sensitivity(det)
    write_sensitivity(srows)
    text += print_sensitivity(srows, SS)
    os.makedirs(cc.CACHE, exist_ok=True)
    summary = os.path.join(cc.CACHE, "cpslo-summary.txt")
    with open(summary, "w", encoding="utf-8") as f:
        f.write(text + "\n\n" + markdown_table(rows, det) + "\n")
    figures(rows, det, S)
    figure_sensitivity(srows)
    outs = [CSV_OUT, SENS_OUT] + [os.path.join(IMG, n) for n in (
        "cpslo-benchmark.png", "cpslo-booms.png", "cpslo-example.png", "cpslo-sensitivity.png")]
    for line in write_hashes(outs):
        print("  " + line)
    print(f"wrote {os.path.relpath(CSV_OUT, ROOT)}, {os.path.relpath(SENS_OUT, ROOT)} and "
          f"{os.path.relpath(HASHES, ROOT)}; requests this run: {cc.NREQ}; "
          f"{time.time() - start:.0f} s (Python {sys.version.split()[0]}, ObsPy {obspy.__version__}, "
          f"NumPy {np.__version__}, SciPy {scipy.__version__}, Matplotlib {matplotlib.__version__})")


if __name__ == "__main__":
    main()
