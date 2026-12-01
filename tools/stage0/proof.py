"""Stage 0 proof of concept: are rocket launches visible on the open stations? (D9)

What it does
------------
For the launches in EVENTS: group A, four 2026 Falcon 9 launches from Vandenberg SLC-4E
(three with a booster landing at LZ-4, one droneship landing for contrast); group B, three
2026 launches from the Cape (Falcon Heavy, Falcon 9 with an LZ-40 landing, SLS); group C,
two 2019 Falcon Heavy launches from LC-39A, when network 1R had seismometers near the pads.

1. Reads the launch (liftoff time T0, pad, booster landings) from
   tools/stage0/data/launches.json. Booster landing times come from the launch's
   `timeline` on the LL2 development server (lldev.thespacedevs.com, no rate limit; never
   the production server). Without one, landing = T0 + 7.5 min (flagged "assumed").
   Group C: GCAT gives liftoff only to the minute, so T0 is taken from the 1R pad
   seismometers (onset_t0: air-wave onset minus distance / 0.34 km/s, median over stations).
2. Downloads T0 - 8 min to T0 + 23 min (28 min at the Cape) of each station's pressure
   (?DF) and vertical seismic channel, with its instrument response, from the FDSN data
   centers: SCEDC for CI, NCEDC for BK/NC/PG, EarthScope for the rest (decision D2). No
   Raspberry Shake (network AM, D5). Where a station lists alternatives (STATIONS), the first
   with data is used.
3. Removes the response (pressure to Pa, seismic to m/s), after demeaning, detrending and
   tapering; then band-passes each trace in three bands (BANDS) and cuts T0 - 5 min to
   T0 + 20 min (25 min at the Cape, where the stations are farther away).
4. Signal-to-noise ratio per channel, band and phase:
   - noise: RMS of the 3 min before T0;
   - launch window: T0 + d/0.35 - 10 s to T0 + d/0.18 + 60 s (d = distance to the pad),
     cut where the boom window starts. The slow end allows for sound made by the rocket
     high up and downrange;
   - boom window (land landings only): t_land + d/0.35 - 45 s to t_land + d/0.28 + 30 s
     (d = distance to the landing zone; the boom is made before touchdown); + 120 s when
     the landing time is assumed;
   - SNR = RMS(window) / RMS(noise); SNR10 = largest 10 s RMS in the window / RMS(noise).
     SNR10 suits short booms, which a long window dilutes.
   Picks in the best band: onset (1 s RMS above 5x noise) and peak. Onsets of channels with
   SNR10 >= 5 are fitted with t = a + d / v (apparent speed v, intercept a).
5. Figures in planning/img/stage0/:
   - <key>_section.png: record section, traces against time since T0 at their distance
     from the pad (log scale when pad stations and far stations are together), pressure
     (left) and seismic (right), one row per band. Each trace is scaled to its peak in the
     launch window; louder parts (booms) are clipped. Gray lines: sound from the pad at T0
     at 0.34, 0.31 and 0.28 km/s. Red ticks: predicted booster sonic boom,
     t_land + (distance to landing zone) / 0.34 km/s. Stations within 0.3 km of one
     already drawn are left out of the figure (not the table).
   - <key>_spec.png: waveform and spectrogram of the best pressure channel and the
     seismic channel at the same station.
   - summary_snr.png: SNR10 against distance for every launch, channel and phase.
   Saved at 300 dpi and reduced to a 256-color palette so each stays under about 650 KB.
6. Writes tools/stage0/.cache/proof/results.json (SNRs, picks, fits) and results.md (a
   Markdown table for planning/stage0-report.md section 5; "seen" there is decided by eye).

How to run
----------
Use the rocketrumble conda env (ObsPy, matplotlib, numpy, scipy, requests). It works
without "conda activate" (the script puts the env's Library\\bin on PATH):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/stage0/proof.py
    ... proof.py --part C                        # one group (A, B or C)
    ... proof.py --only vafb-csg3 cape-crew12    # some launches (keys in EVENTS)
    ... proof.py --refresh                       # download everything again
    ... proof.py --no-plots                      # SNR table only

Downloads are cached in tools/stage0/.cache/proof/ (git-ignored); "no data" answers are
cached too (as .nodata files). A full run without the cache makes about 140 requests
(0.2 s apart) and takes 3 to 5 minutes; with the cache, about 2 minutes.

Notes: 1R.BHP7 and 1R.BHP8 return identical samples (and no launch signal in 2019-06), so
they are left out. IU.DWPF HHZ has gaps around these launches; BHZ (40 samples/s) is used.
"""

import argparse
import hashlib
import io
import json
import os
import sys
import time
import urllib.parse

if os.name == "nt":
    # Run without "conda activate": let scipy find its BLAS/LAPACK DLLs (else it crashes
    # with Windows error 0xc06d007f in the first least-squares call).
    _libbin = os.path.join(sys.prefix, "Library", "bin")
    if os.path.isdir(_libbin) and _libbin not in os.environ.get("PATH", ""):
        os.environ["PATH"] = _libbin + os.pathsep + os.environ.get("PATH", "")
        os.add_dll_directory(_libbin)

import matplotlib
import numpy as np
import requests

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from obspy import UTCDateTime, read, read_inventory  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402
from PIL import Image  # noqa: E402
from scipy import signal  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(HERE, ".cache", "proof")
IMG = os.path.join(ROOT, "planning", "img", "stage0")
LAUNCHES = os.path.join(HERE, "data", "launches.json")

UA = "RocketRumble-stage0-proof/1.0 (python requests)"
LL2_DEV = "https://lldev.thespacedevs.com/2.3.0/launches/{id}/?mode=detailed"
CENTERS = {
    "SCEDC": "https://service.scedc.caltech.edu/fdsnws",
    "NCEDC": "https://service.ncedc.org/fdsnws",
    "EarthScope": "https://service.earthscope.org/fdsnws",
}
HOME = {"CI": "SCEDC", "BK": "NCEDC", "NC": "NCEDC", "PG": "NCEDC", "CE": "NCEDC"}
EXCLUDED_NETWORKS = {"AM"}  # Raspberry Shake (D5)

SPEEDS = (0.34, 0.31, 0.28)  # km/s, sound-speed lines
BOOM_SPEED = 0.34  # km/s, predicted boom arrival
ASSUMED_LANDING = 450.0  # s after T0, when LL2 gives no landing time
BANDS = [(0.05, 1.0), (0.5, 5.0), (1.0, 10.0)]  # Hz
NOISE = (-180.0, 0.0)  # s relative to T0
FETCH_PAD = 180.0  # s fetched beyond the plotted window on each side
SLEEP = 0.2
CLIP = 1.6  # record sections: traces scaled to the launch-window peak, clipped here

# Landing zones (LL2 landing locations, as in launches.json)
LANDING_ZONES = {
    "LZ-4": (34.632994, -120.615193),
    "LZ-1": (28.485712, -80.542963),
    "LZ-2": (28.48775, -80.544964),
    "LZ-40": (28.563438, -80.575262),
}

# Stations per site. Each entry lists alternatives: the first with data is used.
# (network, station, location, channel); location "*" takes the best one returned.
STATIONS = {
    "Vandenberg": [
        [("CI", "GATR", "*", "HHZ")],
        [("CI", "LOC", "*", "HHZ")],
        [("SB", "VAFB2", "01", "HHZ"), ("SB", "VAFB1", "01", "HHZ")],
        [("CI", "LCP", "*", "HHZ")],
        [("CI", "NJQ", "*", "HHZ")],
        [("BK", "PABC", "00", "HHZ")],
        [("SB", "CPSLO", "00", "HDF")],
        [("SB", "CPSLO", "01", "HHZ")],
    ],
    "Cape": [
        [("IU", "DWPF", "32", "BDF")],
        [("IU", "DWPF", "10", "HHZ"), ("IU", "DWPF", "00", "HHZ"), ("IU", "DWPF", "*", "BHZ")],
        [("N4", "060A", "*", "BDF")],
        [("N4", "060A", "*", "HHZ")],
        [("N4", "656A", "*", "BDF")],
        [("N4", "656A", "*", "HHZ")],
    ],
    # 2019: the 1R pad seismometers (EH 200 samples/s), then the far stations
    "Cape-1R": [
        [("1R", s, "*", "EHZ")] for s in ("BHP1", "BHP2", "BHP3", "BHP4", "BHP6", "FIREP", "TANKP")
    ] + [
        [("IU", "DWPF", "32", "BDF")],
        [("IU", "DWPF", "10", "HHZ"), ("IU", "DWPF", "00", "HHZ"), ("IU", "DWPF", "*", "BHZ")],
        [("N4", "060A", "*", "BDF")],
        [("N4", "060A", "*", "HHZ")],
    ],
}

# The launches (groups A, B, C). `net` must match a launch in launches.json.
EVENTS = [
    {"key": "vafb-csg3", "net": "2026-01-03T02:09:16Z", "site": "Vandenberg", "part": "A",
     "label": "Falcon 9 CSG-3, SLC-4E, booster to LZ-4"},
    {"key": "vafb-nrol179", "net": "2026-06-19T08:50:45Z", "site": "Vandenberg", "part": "A",
     "label": "Falcon 9 NROL-179, SLC-4E, booster to LZ-4"},
    {"key": "vafb-sdat1tla", "net": "2026-10-10T07:39:44Z", "site": "Vandenberg", "part": "A",
     "label": "Falcon 9 SDA T1TL-A, SLC-4E, booster to LZ-4"},
    {"key": "vafb-starlink17-45", "net": "2026-06-25T03:30:38Z", "site": "Vandenberg",
     "part": "A", "label": "Falcon 9 Starlink 17-45, SLC-4E, droneship (no boom near the pad)"},
    {"key": "cape-fh-roman", "net": "2026-08-30T11:26:04Z", "site": "Cape", "part": "B",
     "label": "Falcon Heavy Nancy Grace Roman, LC-39A, side boosters to LZ-40 and LZ-2"},
    {"key": "cape-crew12", "net": "2026-02-13T10:15:56Z", "site": "Cape", "part": "B",
     "label": "Falcon 9 Crew-12, SLC-40, booster to LZ-40"},
    {"key": "cape-artemis2", "net": "2026-04-01T22:35:12Z", "site": "Cape", "part": "B",
     "label": "SLS Artemis II, LC-39B (no booster landing)"},
    {"key": "cape-fh-arabsat6a", "net": "2019-04-11T22:35:00Z", "site": "Cape-1R", "part": "C",
     "label": "Falcon Heavy Arabsat-6A (2019), LC-39A, side boosters to LZ-1 and LZ-2"},
    {"key": "cape-fh-stp2", "net": "2019-06-25T06:30:00Z", "site": "Cape-1R", "part": "C",
     "label": "Falcon Heavy STP-2 (2019), LC-39A, side boosters to LZ-1 and LZ-2"},
]

SESSION = requests.Session()
SESSION.headers["User-Agent"] = UA
REFRESH = False
NREQ = 0


# ---------------------------------------------------------------- downloads


def cached_get(url, sub):
    """GET with a disk cache. Returns bytes, or None for "no data" (204/404)."""
    global NREQ
    h = hashlib.sha1(url.encode()).hexdigest()[:16]
    d = os.path.join(CACHE, sub)
    os.makedirs(d, exist_ok=True)
    path, nodata = os.path.join(d, h), os.path.join(d, h + ".nodata")
    if not REFRESH:
        if os.path.exists(path):
            with open(path, "rb") as f:
                return f.read()
        if os.path.exists(nodata):
            return None
    for attempt in range(3):
        try:
            r = SESSION.get(url, timeout=180)
            NREQ += 1
            time.sleep(SLEEP)
        except requests.RequestException as e:
            print(f"    request failed ({e}); retrying", file=sys.stderr)
            time.sleep(2 + 3 * attempt)
            continue
        if r.status_code in (204, 404):
            with open(nodata, "w") as f:
                f.write(url)
            return None
        if r.status_code in (429, 500, 502, 503, 504):
            time.sleep(3 + 5 * attempt)
            continue
        r.raise_for_status()
        with open(path, "wb") as f:
            f.write(r.content)
        return r.content
    raise RuntimeError(f"failed: {url}")


def center_for(net):
    return HOME.get(net, "EarthScope")


def fdsn_url(service, net, sta, loc, cha, t1, t2, **extra):
    base = CENTERS[center_for(net)]
    q = {"net": net, "sta": sta, "loc": loc, "cha": cha,
         "starttime": t1.strftime("%Y-%m-%dT%H:%M:%S"),
         "endtime": t2.strftime("%Y-%m-%dT%H:%M:%S")}
    q.update(extra)
    if service == "dataselect":
        q["nodata"] = 404
        return f"{base}/dataselect/1/query?" + urllib.parse.urlencode(q)
    q.update({"level": "response", "nodata": 404})
    return f"{base}/station/1/query?" + urllib.parse.urlencode(q)


def ll2_landing_times(launch):
    """Booster landing offsets (s after T0) from the LL2 dev server's timeline."""
    raw = cached_get(LL2_DEV.format(id=launch["id"]), "ll2") if launch.get("id") else None
    if not raw:
        return [], "no LL2 record"
    rec = json.loads(raw.decode("utf-8"))
    out = []
    for item in rec.get("timeline") or []:
        name = ((item.get("type") or {}).get("abbrev") or "")
        if "Landing" in name and "Burn" not in name:
            out.append((name, iso_duration(item.get("relative_time"))))
    return out, "LL2 dev timeline"


def iso_duration(s):
    """'PT8M23S' -> 503.0 seconds; negative 'P-...' handled."""
    if not s:
        return None
    sign = -1 if "-" in s else 1
    s = s.replace("-", "").lstrip("P").replace("T", "")
    total, num = 0.0, ""
    for ch in s:
        if ch.isdigit() or ch == ".":
            num += ch
        else:
            mult = {"D": 86400, "H": 3600, "M": 60, "S": 1}[ch]
            total += float(num) * mult
            num = ""
    return sign * total


# ---------------------------------------------------------------- processing


def km(lat1, lon1, lat2, lon2):
    return gps2dist_azimuth(lat1, lon1, lat2, lon2)[0] / 1000.0


def load_channel(ev, net, sta, loc, cha):
    """Fetch, merge, remove response. Returns a dict or None (no data)."""
    if net in EXCLUDED_NETWORKS:
        return None
    t0 = ev["t0"]
    t1, t2 = t0 - ev["pre"] - FETCH_PAD, t0 + ev["post"] + FETCH_PAD
    raw = cached_get(fdsn_url("dataselect", net, sta, loc, cha, t1, t2), "waveforms")
    if not raw:
        return None
    st = read(io.BytesIO(raw)).select(channel=cha)
    if not st:
        return None
    # one location code: the one with the most samples
    counts = {}
    for tr in st:
        counts[tr.stats.location] = counts.get(tr.stats.location, 0) + tr.stats.npts
    best_loc = max(counts, key=lambda k: (counts[k], k in ("00", "")))
    st = st.select(location=best_loc)
    st.merge(method=1, fill_value=None)
    tr = st[0]
    expected = (t2 - t1) * tr.stats.sampling_rate
    gap = 0.0
    if np.ma.isMaskedArray(tr.data):
        gap = float(np.ma.count_masked(tr.data)) / max(expected, 1)
        x = tr.data.astype(float)
        tr.data = x.filled(np.ma.median(x))
    span = (tr.stats.endtime - tr.stats.starttime) * tr.stats.sampling_rate
    gap += max(0.0, (expected - span) / expected)
    if tr.stats.starttime > t0 - ev["pre"] or tr.stats.endtime < t0 + 60:
        return {"id": tr.id, "missing": "window not covered"}
    inv_raw = cached_get(fdsn_url("station", net, sta, best_loc or "--", cha, t1, t2),
                         "stations")
    if not inv_raw:
        return {"id": tr.id, "missing": "no response metadata"}
    inv = read_inventory(io.BytesIO(inv_raw))
    coords = inv.get_coordinates(tr.id, t0)
    pressure = cha[1] == "D"
    tr.data = tr.data.astype(float)
    tr.detrend("demean")
    tr.detrend("linear")
    tr.taper(0.05)
    nyq = tr.stats.sampling_rate / 2.0
    tr.remove_response(inventory=inv, output="DEF" if pressure else "VEL",
                       pre_filt=(0.01, 0.02, 0.8 * nyq, 0.9 * nyq), water_level=None)
    return {"id": tr.id, "tr": tr, "pressure": pressure, "lat": coords["latitude"],
            "lon": coords["longitude"], "gap": gap, "station": f"{net}.{sta}"}


def band_trace(tr, band, ev):
    fmin, fmax = band
    nyq = tr.stats.sampling_rate / 2.0
    out = tr.copy()
    out.filter("bandpass", freqmin=fmin, freqmax=min(fmax, 0.9 * nyq), corners=4,
               zerophase=True)
    out.trim(ev["t0"] - ev["pre"], ev["t0"] + ev["post"])
    return out


def times_rel(tr, t0):
    return tr.times() + (tr.stats.starttime - t0)


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)))) if len(x) else float("nan")


def snr_window(tr, t0, w):
    """(SNR over the window, SNR of the largest 10 s RMS in it)."""
    t = times_rel(tr, t0)
    x = tr.data
    noise = rms(x[(t >= NOISE[0]) & (t < NOISE[1])])
    sel = (t >= w[0]) & (t <= w[1])
    if noise == 0 or sel.sum() < 10:
        return float("nan"), float("nan")
    seg = x[sel]
    n10 = max(1, int(10 * tr.stats.sampling_rate))
    if len(seg) > n10:
        mov = np.sqrt(np.convolve(seg ** 2, np.ones(n10) / n10, mode="valid"))
        peak = float(mov.max())
    else:
        peak = rms(seg)
    return rms(seg) / noise, peak / noise


def windows_for(ev, ch):
    """Launch window: sound from the pad from 0.35 km/s down to 0.18 km/s (+60 s; slow
    apparent speeds come from sound made high up by the moving rocket), cut where the
    boom window starts. Boom windows: one per landing zone; boosters landing together
    share one window."""
    out = {}
    d = ch["d_pad"]
    booms = {}
    late = 120.0 if ev["landing_assumed"] else 30.0  # assumed landing times: wider window
    for lz, tl in ev["landings"]:
        dl = ch["d_lz"][lz]
        w = (tl + dl / 0.35 - 45.0, tl + dl / 0.28 + late)
        if not any(abs(w[0] - v[0]) < 5 for v in booms.values()):
            booms[f"boom {lz}"] = w
    end = d / 0.18 + 60.0
    if booms:
        end = min(end, min(w[0] for w in booms.values()))
    out["launch"] = (d / 0.35 - 10.0, end)
    out.update(booms)
    return out


def pick(tr, t0, w):
    """Onset: first time the 1 s RMS envelope exceeds 5x the noise RMS inside window w.
    Peak: time of the largest 1 s RMS in w. Both in s after T0 (None if no onset)."""
    t = times_rel(tr, t0)
    x = tr.data
    noise = rms(x[(t >= NOISE[0]) & (t < NOISE[1])])
    n = max(1, int(tr.stats.sampling_rate))
    env = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, mode="same"))
    sel = np.where((t >= w[0]) & (t <= w[1]))[0]
    if not len(sel) or not noise:
        return None, None
    peak = float(t[sel[np.argmax(env[sel])]])
    over = sel[env[sel] > 5 * noise]
    onset = float(t[over[0]]) if len(over) else None
    return onset, peak


def fit_speed(points):
    """Least-squares t = a + d / v over (d km, t s) points; returns (v km/s, a s, n)."""
    if len(points) < 3:
        return None
    d = np.array([p[0] for p in points])
    t = np.array([p[1] for p in points])
    if d.max() - d.min() < 5:
        return None
    slope, a = np.polyfit(d, t, 1)
    return (1.0 / slope if slope > 0 else float("nan"), float(a), len(points))


# ---------------------------------------------------------------- figures


def minmax(t, x, nbins=2500):
    """Decimate for plotting, keeping each bin's min and max."""
    n = len(x)
    if n <= 2 * nbins:
        return t, x
    k = n // nbins
    m = k * nbins
    xb = x[:m].reshape(nbins, k)
    tb = t[:m].reshape(nbins, k)[:, 0]
    tt = np.repeat(tb, 2)
    xx = np.empty(2 * nbins)
    xx[0::2] = xb.min(axis=1)
    xx[1::2] = xb.max(axis=1)
    return tt, xx


def fmt_amp(v, pressure):
    if pressure:
        return f"{v:.2g} Pa"
    um = v * 1e6
    return f"{um:.2g} µm/s"


def save_png(fig, path):
    fig.savefig(path, dpi=300)
    plt.close(fig)
    im = Image.open(path).convert("RGB")
    im = im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    im.save(path, optimize=True, dpi=(300, 300))
    return os.path.getsize(path)


def plot_section(ev, chans):
    nb = len(BANDS)
    # one trace per position: stations within 0.3 km of one already drawn (same kind) are
    # left out of the figure (they stay in the table)
    shown = []
    for c in sorted(chans, key=lambda c: (c["d_pad"], c["id"])):
        if not any(o["pressure"] == c["pressure"] and abs(o["d_pad"] - c["d_pad"]) < 0.3
                   for o in shown):
            shown.append(c)
    dmax = max(c["d_pad"] for c in shown)
    dmin = min(c["d_pad"] for c in shown)
    use_log = dmax / dmin > 8  # pad stations and far stations together (2019)
    if use_log:
        def pos(d):
            return np.log10(np.maximum(d, 0.5))
        half = 0.06 * (pos(dmax) - pos(dmin))
    else:
        def pos(d):
            return d
        half = max(2.0, 0.05 * dmax)
    y_lo = pos(dmin) - 2.5 * half if use_log else max(0, dmin - 2.5 * half)
    y_hi = pos(dmax) + 2.5 * half
    fig, axes = plt.subplots(nb, 2, figsize=(12, 3.3 * nb + 0.8), sharex=True, sharey=True)
    t_lo, t_hi = -ev["pre"] / 60, ev["post"] / 60
    for row, band in enumerate(BANDS):
        for col, kind in enumerate(("pressure", "seismic")):
            ax = axes[row, col]
            sel = [c for c in shown if c["pressure"] == (kind == "pressure")]
            # sound from the pad at T0
            for v, ls in zip(SPEEDS, ("-", "--", ":")):
                dd = np.geomspace(0.5, 10 ** y_hi, 200) if use_log else np.array([0, y_hi])
                ax.plot(dd / v / 60, pos(dd), color="0.6", lw=0.9, ls=ls, zorder=1,
                        label=f"{v:.2f} km/s from the pad" if row == 0 and col == 0 else None)
            for _, tl in ev["landings"]:
                ax.axvline(tl / 60, color="tab:red", lw=0.6, ls=":", alpha=0.6)
            ax.axvline(0, color="0.3", lw=0.6)
            sel = sorted(sel, key=lambda c: c["d_pad"])
            for i, c in enumerate(sel):
                tr = c["bands"][band]
                t_s = times_rel(tr, ev["t0"])
                t = t_s / 60
                x = tr.data
                wl = c["windows"]["launch"]
                inwin = np.abs(x[(t_s >= wl[0]) & (t_s <= wl[1])])
                scale = (inwin.max() if len(inwin) else 0) or np.max(np.abs(x)) or 1.0
                tt, xx = minmax(t, np.clip(x / scale, -CLIP, CLIP))
                color = "tab:blue" if c["pressure"] else "0.1"
                y0 = pos(c["d_pad"])
                ax.plot(tt, y0 + half * xx, color=color, lw=0.45, zorder=3)
                below = i + 1 < len(sel) and pos(sel[i + 1]["d_pad"]) - y0 < 1.5 * half
                y_lab = y0 - 0.45 * half if below else y0 + 0.45 * half
                va = "top" if below else "bottom"
                box = dict(fc="white", ec="none", alpha=0.75, pad=0.4)
                ax.text(t_lo + 0.1, y_lab, c["label"], fontsize=7, va=va, ha="left",
                        zorder=6, bbox=box)
                ax.text(t_hi - 0.1, y_lab,
                        f"launch win. {fmt_amp(scale, c['pressure'])}; max "
                        f"{fmt_amp(np.max(np.abs(x)), c['pressure'])}",
                        fontsize=6.3, va=va, ha="right", zorder=6, color="0.25", bbox=box)
                for lz, tl in ev["landings"]:
                    tb = (tl + c["d_lz"][lz] / BOOM_SPEED) / 60
                    ax.plot([tb, tb], [y0 - 1.1 * half, y0 + 1.1 * half],
                            color="tab:red", lw=1.4, zorder=5, solid_capstyle="butt")
            if not sel:
                ax.text(0.5, 0.5, f"no {kind} channel", transform=ax.transAxes,
                        ha="center", color="0.4")
            ax.set_xlim(t_lo, t_hi)
            ax.set_ylim(y_lo, y_hi)
            if use_log:
                ticks = [v for v in (1, 2, 5, 10, 20, 50, 100, 200)
                         if y_lo <= np.log10(v) <= y_hi]
                ax.set_yticks(np.log10(ticks))
                ax.set_yticklabels([str(v) for v in ticks])
            ax.grid(alpha=0.25, lw=0.5)
            if row == 0:
                ax.set_title(f"{kind.capitalize()}" + (" (Pa)" if kind == "pressure" else
                                                       " (vertical velocity)"), fontsize=10)
            if col == 0:
                ax.set_ylabel(f"{band[0]:g}–{band[1]:g} Hz\ndistance from pad (km"
                              + (", log)" if use_log else ")"))
            if row == nb - 1:
                ax.set_xlabel("minutes since liftoff (T0)")
    h, lab = axes[0, 0].get_legend_handles_labels()
    if ev["landings"]:
        h.append(plt.Line2D([], [], color="tab:red", lw=1.4))
        src = "assumed" if ev["landing_assumed"] else "LL2"
        lab.append(f"predicted booster boom (landing {src} + d/0.34 km/s)")
    fig.legend(h, lab, loc="lower center", ncol=4, fontsize=8, frameon=False)
    fig.suptitle(f"{ev['label']}\nT0 {ev['t0'].strftime('%Y-%m-%d %H:%M:%S')} UTC "
                 f"({ev['t0_short']}). Each trace scaled to its peak in the launch window; "
                 "louder parts clipped", fontsize=10)
    fig.tight_layout(rect=(0, 0.035, 1, 1))
    return save_png(fig, os.path.join(IMG, f"{ev['key']}_section.png"))


def plot_spec(ev, pch, sch, band):
    rows = [c for c in (pch, sch) if c]
    fig, axes = plt.subplots(2 * len(rows), 1, figsize=(10, 2.3 * 2 * len(rows) + 0.6),
                             sharex=True,
                             gridspec_kw={"height_ratios": [1, 1.6] * len(rows)})
    for i, c in enumerate(rows):
        axw, axs = axes[2 * i], axes[2 * i + 1]
        trb = c["bands"][band]
        t = times_rel(trb, ev["t0"]) / 60
        tt, xx = minmax(t, trb.data * (1 if c["pressure"] else 1e6), 3000)
        axw.plot(tt, xx, color="tab:blue" if c["pressure"] else "0.1", lw=0.5)
        axw.set_ylabel("Pa" if c["pressure"] else "µm/s")
        axw.set_title(f"{c['label']}, {band[0]:g}–{band[1]:g} Hz, {c['d_pad']:.0f} km from the pad",
                      fontsize=9, loc="left")
        tr = c["tr"].copy().trim(ev["t0"] - ev["pre"], ev["t0"] + ev["post"])
        fs = tr.stats.sampling_rate
        nper = 1024 if fs <= 50 else 2048
        f, ts, sxx = signal.spectrogram(tr.data, fs=fs, nperseg=nper, noverlap=nper * 7 // 8,
                                        scaling="density", mode="psd")
        sdb = 10 * np.log10(sxx[1:] + 1e-30)
        ts = (ts + (tr.stats.starttime - ev["t0"])) / 60
        vmin, vmax = np.percentile(sdb, [5, 99.7])
        pcm = axs.pcolormesh(ts, f[1:], sdb, shading="auto", cmap="magma", vmin=vmin,
                             vmax=vmax, rasterized=True)
        axs.set_yscale("log")
        axs.set_ylim(0.05, fs / 2 * 0.9)
        axs.set_ylabel("Hz")
        unit = "dB re 1 Pa²/Hz" if c["pressure"] else "dB re 1 (m/s)²/Hz"
        cb = fig.colorbar(pcm, ax=[axs], pad=0.01, fraction=0.025)
        cb.set_label(unit, fontsize=7)
        cb.ax.tick_params(labelsize=7)
        for ax in (axw, axs):
            for v, ls in zip(SPEEDS, ("-", "--", ":")):
                ax.axvline(c["d_pad"] / v / 60, color="0.55" if ax is axw else "white",
                           lw=0.8, ls=ls)
            for lz, tl in ev["landings"]:
                ax.axvline((tl + c["d_lz"][lz] / BOOM_SPEED) / 60, color="tab:red", lw=1.0)
            ax.axvline(0, color="0.4", lw=0.6)
        # keep the waveform axes the same width as the spectrogram axes
        fig.colorbar(pcm, ax=[axw], pad=0.01, fraction=0.025).ax.set_visible(False)
    axes[-1].set_xlabel("minutes since liftoff (T0)")
    axes[-1].set_xlim(-ev["pre"] / 60, ev["post"] / 60)
    fig.suptitle(f"{ev['label']}\nT0 {ev['t0'].strftime('%Y-%m-%d %H:%M:%S')} UTC. "
                 "Gray/white lines: sound from the pad at 0.34, 0.31, 0.28 km/s; "
                 "red: predicted booster boom", fontsize=9)
    return save_png(fig, os.path.join(IMG, f"{ev['key']}_spec.png"))


# ---------------------------------------------------------------- main


def find_launch(launches, net):
    for l in launches:
        if l["net"] == net:
            return l
    raise SystemExit(f"launch {net} not in launches.json")


def onset_t0(ev, chans):
    """Part C: GCAT gives liftoff only to the minute. Estimate T0 from the 1R pad
    seismometers: at each, the onset of the air wave (first time the 1 s RMS envelope at
    1-10 Hz passes 20x its median over T-4 to T-1 min, from 30 s before to 90 s after the
    GCAT minute) minus the travel time of sound from the pad (d / 0.34 km/s). T0 is the
    median over stations. (A lower threshold catches small signals before liftoff.)
    Returns (t0, long note, short note) or None."""
    ests = []
    for c in chans:
        if not c["id"].startswith("1R."):
            continue
        tr = c["tr"].copy()
        tr.filter("bandpass", freqmin=1.0, freqmax=10.0, corners=4, zerophase=True)
        t = times_rel(tr, ev["t0"])
        n = int(tr.stats.sampling_rate)
        env = np.sqrt(np.convolve(tr.data ** 2, np.ones(n) / n, mode="same"))
        base = np.median(env[(t > -240) & (t < -60)])
        hit = np.where((t > -30) & (t < 90) & (env > 20 * base))[0]
        if len(hit):
            ests.append((t[hit[0]] - c["d_pad"] / BOOM_SPEED, c["label"]))
    if not ests:
        return None
    offs = np.array([e[0] for e in ests])
    off = float(np.median(offs))
    note = (f"GCAT minute {off:+.1f} s: median over {len(ests)} 1R pad seismometers "
            f"({', '.join(e[1].split()[0] for e in ests)}) of air-wave onset "
            f"minus d/0.34 km/s; spread {offs.min():+.1f} to {offs.max():+.1f} s")
    return ev["t0"] + off, note, f"GCAT minute {off:+.0f} s, from the 1R pad seismometers"


def process_event(ev, launches, make_plots):
    L = find_launch(launches, ev["net"])
    ev["t0"] = UTCDateTime(ev["net"])
    ev["t0_source"] = f"{'LL2' if L['source'] == 'll2' else 'GCAT'}, precision {L.get('net_precision')}"
    ev["t0_short"] = ev["t0_source"]
    ev["pad"] = (L["pad"]["lat"], L["pad"]["lon"])
    ev["pad_code"] = L["pad"]["code"]
    ev["pre"] = 300.0
    ev["post"] = 1500.0 if ev["site"].startswith("Cape") else 1200.0
    # landings on land
    lzs = [b["landing_abbrev"] for b in (L.get("boosters") or [])
           if b.get("landing_type") == "RTLS" and b.get("landing_abbrev") in LANDING_ZONES]
    times, src = ll2_landing_times(L) if lzs else ([], "")
    ev["landings"], ev["landing_assumed"] = [], False
    for i, lz in enumerate(lzs):
        if times:
            tl = times[min(i, len(times) - 1)][1]
        else:
            tl, ev["landing_assumed"] = ASSUMED_LANDING, True
        ev["landings"].append((lz, tl))
    ev["landing_note"] = (", ".join(f"{lz} T+{tl:.0f} s" for lz, tl in ev["landings"])
                          + (" (assumed 7.5 min)" if ev["landing_assumed"] else
                             (f" ({src}: " + "; ".join(f"{n} {t:.0f} s" for n, t in times) + ")"
                              if times else "")))
    print(f"\n{ev['key']}: {L['name']}  T0 {ev['net']}  pad {ev['pad_code']}  "
          f"landings: {ev['landing_note'] or 'none'}")

    chans, missing = [], []
    for group in STATIONS[ev["site"]]:
        got = None
        for net, sta, loc, cha in group:
            res = load_channel(ev, net, sta, loc, cha)
            if res and "tr" in res:
                got = res
                break
            missing.append(f"{net}.{sta}.{cha}" + (f" ({res['missing']})" if res else " (no data)"))
        if got:
            chans.append(got)
    if not chans:
        print("  no data at any station")
        return None

    if ev["part"] == "C":
        r = onset_t0(ev, [dict(c, d_pad=km(*ev["pad"], c["lat"], c["lon"]),
                               label=f"{c['id'].split('.')[1]} {c['id'].split('.')[3]}")
                          for c in chans])
        if r:
            ev["t0"], ev["t0_source"], ev["t0_short"] = r
            print("  T0 from the pad seismometers:", ev["t0"], ev["t0_source"])

    for c in chans:
        c["d_pad"] = km(*ev["pad"], c["lat"], c["lon"])
        c["d_lz"] = {lz: km(*LANDING_ZONES[lz], c["lat"], c["lon"]) for lz, _ in ev["landings"]}
        c["label"] = f"{c['station']} {c['id'].split('.')[3]}"
        c["bands"] = {b: band_trace(c["tr"], b, ev) for b in BANDS}
        c["windows"] = windows_for(ev, c)
        c["snr"], c["picks"] = {}, {}
        for phase, w in c["windows"].items():
            c["snr"][phase] = {f"{b[0]:g}-{b[1]:g}": snr_window(c["bands"][b], ev["t0"], w)
                               for b in BANDS}
            bb = max(BANDS, key=lambda b: np.nan_to_num(c["snr"][phase][f"{b[0]:g}-{b[1]:g}"][1]))
            c["picks"][phase] = pick(c["bands"][bb], ev["t0"], w)
        best = {ph: max(v.items(), key=lambda kv: np.nan_to_num(kv[1][1])) for ph, v in c["snr"].items()}
        print(f"  {c['label']:<16} {c['d_pad']:6.1f} km  gap {100 * c['gap']:.0f}%  " +
              "  ".join(f"{ph}: {bb} Hz SNR {s[0]:.1f}/{s[1]:.1f} on/pk "
                        f"{fmt_t(c['picks'][ph][0])}/{fmt_t(c['picks'][ph][1])}"
                        for ph, (bb, s) in best.items()))
    for m in missing:
        print("  missing:", m)

    # apparent speeds: onsets against distance, channels with SNR10 >= 5 in the best band
    fits = {}
    for phase in chans[0]["windows"]:
        for kind, sel in (("all", chans), ("seismic", [c for c in chans if not c["pressure"]])):
            pts = []
            for c in sel:
                if phase not in c["snr"]:
                    continue
                s10 = max(s[1] for s in c["snr"][phase].values())
                on = c["picks"][phase][0]
                if s10 >= 5 and on is not None:
                    d = c["d_pad"] if phase == "launch" else c["d_lz"][phase.split()[1]]
                    t = on if phase == "launch" else on - dict(ev["landings"])[phase.split()[1]]
                    pts.append((d, t))
            f = fit_speed(pts)
            if f:
                fits[f"{phase} ({kind})"] = {"v_km_s": round(f[0], 3), "intercept_s": round(f[1], 1),
                                             "n": f[2]}
    for k, f in fits.items():
        ref = "T0" if k.startswith("launch") else "landing"
        print(f"  fit {k}: apparent speed {f['v_km_s']:.3f} km/s, "
              f"intercept {f['intercept_s']:+.0f} s from {ref} ({f['n']} channels)")

    sizes = {}
    if make_plots:
        os.makedirs(IMG, exist_ok=True)
        sizes["section"] = plot_section(ev, chans)
        # spectrogram: best pressure channel by launch SNR (any band), with its seismic partner
        pcs = [c for c in chans if c["pressure"]]
        if pcs:
            def score(c):
                return max(np.nan_to_num(s[1]) for s in c["snr"]["launch"].values())
            pch = max(pcs, key=score)
            band = max(BANDS, key=lambda b: np.nan_to_num(pch["snr"]["launch"][f"{b[0]:g}-{b[1]:g}"][1]))
            sch = next((c for c in chans if not c["pressure"] and c["station"] == pch["station"]), None)
            sizes["spec"] = plot_spec(ev, pch, sch, band)
        print("  figures:", ", ".join(f"{k} {v / 1024:.0f} KB" for k, v in sizes.items()))

    return {
        "key": ev["key"], "label": ev["label"], "part": ev["part"], "name": L["name"],
        "t0": str(ev["t0"]), "t0_source": ev["t0_source"], "pad": ev["pad_code"],
        "landings": ev["landings"], "landing_assumed": ev["landing_assumed"],
        "landing_note": ev["landing_note"], "missing": missing, "fits": fits,
        "site": ev["site"],
        "channels": [{
            "picks_s": {ph: [None if v is None else round(v, 1) for v in p]
                        for ph, p in c["picks"].items()},
            "id": c["id"], "label": c["label"], "pressure": c["pressure"],
            "d_pad_km": round(c["d_pad"], 1),
            "d_lz_km": {k: round(v, 1) for k, v in c["d_lz"].items()},
            "gap_fraction": round(c["gap"], 3),
            "windows_s": {k: [round(w[0]), round(w[1])] for k, w in c["windows"].items()},
            "snr": {ph: {b: [round(s[0], 2), round(s[1], 2)] for b, s in v.items()}
                    for ph, v in c["snr"].items()},
            "peak": {f"{b[0]:g}-{b[1]:g}": float(np.max(np.abs(c["bands"][b].data))) for b in BANDS},
        } for c in chans],
        "figures": sizes,
    }


def fmt_t(v):
    return "-" if v is None else f"{v:.0f}"


def markdown_table(results):
    lines = ["| Launch | Station, channel | km (pad; LZ) | Phase | Predicted (T0+ s) | "
             "Onset / peak (T0+ s) | Best band (Hz) | SNR / SNR10 | ≥3 |",
             "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"]
    for r in results:
        for c in r["channels"]:
            for ph, v in c["snr"].items():
                bb, s = max(v.items(), key=lambda kv: np.nan_to_num(kv[1][1]))
                if ph == "launch":
                    pred = f"{c['d_pad_km'] / 0.34:.0f}"
                else:
                    lz = ph.split()[1]
                    tl = dict((a, b) for a, b in r["landings"])[lz]
                    pred = f"{tl + c['d_lz_km'][lz] / 0.34:.0f}"
                on, pk = c["picks_s"][ph]
                lzs = "; ".join(f"{v2:.0f}" for v2 in c["d_lz_km"].values())
                lines.append(f"| {r['key']} | {c['label']} | {c['d_pad_km']:.0f}" +
                             (f"; {lzs}" if lzs else "") +
                             f" | {ph} | {pred} | {fmt_t(on)} / {fmt_t(pk)} | {bb} | "
                             f"{s[0]:.1f} / {s[1]:.1f} | {'yes' if max(s) >= 3 else 'no'} |")
    lines.append("")
    for r in results:
        for k, f in r.get("fits", {}).items():
            ref = "T0" if k.startswith("launch") else "landing"
            lines.append(f"- {r['key']}, {k}: {f['v_km_s']:.3f} km/s, intercept "
                         f"{f['intercept_s']:+.0f} s from {ref}, {f['n']} channels")
    return "\n".join(lines) + "\n"


def plot_summary(results):
    """Peak SNR (SNR10, best band) against distance, every launch and channel."""
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.4), sharey=True)
    for ax, site in zip(axes, ("Vandenberg", "Cape")):
        for r in results:
            if not r["site"].startswith(site):
                continue
            for c in r["channels"]:
                for ph, v in c["snr"].items():
                    s10 = max(s[1] for s in v.values())
                    d = c["d_pad_km"] if ph == "launch" else c["d_lz_km"][ph.split()[1]]
                    ax.scatter(d, s10, marker="o" if ph == "launch" else "^", s=28,
                               facecolors="tab:blue" if c["pressure"] else "0.15",
                               edgecolors="none", alpha=0.75)
        ax.axhline(3, color="tab:red", lw=0.8, ls="--")
        ax.set_yscale("log")
        ax.set_xlabel("distance from pad (launch) or landing zone (boom), km")
        ax.set_title(site + (" (2026; 2019 incl. 1R pad stations)" if site == "Cape" else " (2026)"),
                     fontsize=10)
        ax.grid(alpha=0.3, which="both", lw=0.4)
    axes[0].set_ylabel("SNR10 (largest 10 s RMS / pre-launch RMS)")
    h = [plt.Line2D([], [], marker="o", ls="", color="tab:blue", label="pressure, launch"),
         plt.Line2D([], [], marker="^", ls="", color="tab:blue", label="pressure, boom"),
         plt.Line2D([], [], marker="o", ls="", color="0.15", label="seismic, launch"),
         plt.Line2D([], [], marker="^", ls="", color="0.15", label="seismic, boom"),
         plt.Line2D([], [], ls="--", color="tab:red", label="SNR 3")]
    axes[1].legend(handles=h, fontsize=8, loc="upper right")
    fig.suptitle("Stage 0: signal-to-noise ratio of launch and booster-boom arrivals "
                 "(best of three bands)", fontsize=10.5)
    fig.tight_layout()
    return save_png(fig, os.path.join(IMG, "summary_snr.png"))


def main():
    global REFRESH
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", nargs="*", help="event keys to run")
    ap.add_argument("--part", nargs="*", choices=["A", "B", "C"], help="launch groups to run")
    ap.add_argument("--refresh", action="store_true", help="ignore the download cache")
    ap.add_argument("--no-plots", action="store_true")
    args = ap.parse_args()
    REFRESH = args.refresh
    with open(LAUNCHES, encoding="utf-8") as f:
        launches = json.load(f)["launches"]
    events = [e for e in EVENTS if (not args.only or e["key"] in args.only) and
              (not args.part or e["part"] in args.part)]
    results = []
    for ev in events:
        r = process_event(dict(ev), launches, not args.no_plots)
        if r:
            results.append(r)
    os.makedirs(CACHE, exist_ok=True)
    out = os.path.join(CACHE, "results.json")
    old = {}
    if (args.only or args.part) and os.path.exists(out):
        with open(out, encoding="utf-8") as f:
            old = {r["key"]: r for r in json.load(f)}
    old.update({r["key"]: r for r in results})
    merged = [old[e["key"]] for e in EVENTS if e["key"] in old]
    with open(out, "w", encoding="utf-8") as f:
        json.dump(merged, f, indent=1)
    with open(os.path.join(CACHE, "results.md"), "w", encoding="utf-8") as f:
        f.write(markdown_table(merged))
    if not args.no_plots and merged:
        print(f"summary figure {plot_summary(merged) / 1024:.0f} KB")
    total = sum(os.path.getsize(os.path.join(IMG, p)) for p in os.listdir(IMG)
                if p.endswith(".png")) if os.path.isdir(IMG) else 0
    print(f"\n{NREQ} requests. Results: {out}. Figures in planning/img/stage0: "
          f"{total / 1024:.0f} KB in all.")


if __name__ == "__main__":
    main()
