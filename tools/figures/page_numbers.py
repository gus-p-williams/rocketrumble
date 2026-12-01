"""Recompute the numbers on the science pages (docs/science/*.md) that are our own arithmetic.

What it checks
--------------
Every derived or worked number on the eight science pages that WE calculated: decibel and
unit arithmetic, wavelengths, the ISO 9613-1 absorption table, sound power and Strouhal pitch,
the model ascent (Mach 1, Max-Q, MECO, ray depression) from tools/research/data/
trajectories.json, moving-source arrival times and the Doppler stretch, sound speeds of the US
Standard Atmosphere 1976, c_eff and Snell's law, the ray-trace numbers of rays.png, the Cape
example, Carlson's sample problems, the cutoff Mach number, the apps' boom marker, the
half-space coupling (Sorrells and the moving load, implied shear-wave speeds, resonance),
seismometer and infrasound-sensor responses from the samples' poles and zeros, Nyquist and
spectrogram resolution, Peterson's noise models over 1-10 Hz, Butterworth ringing, station
distances and bearings from the samples' metadata, and the numbers measured from the offline
samples that the figure captions quote (launch envelopes, boom pulses at SB.CPSLO, CI.LOC
noise). Values quoted from papers or planning reports are not checked, except where the page
does arithmetic with them (then the quoted inputs are hard-coded below, with their source).

For each number it prints the page, a short label in the page's wording, the value computed
here, the value the page states, and OK or DIFF. The page values are hard-coded in PAGES
below, and the tolerance fits the rounding on the page: by default half a unit in the last
digit the page writes ("0.38" -> 0.005; "94" -> 0.5); coarser where the page says "about".

The figure scripts' own numbers come from tools/figures/science_figures.py, whose functions
are imported here (USSA76, ISO 9613-1, ray tracing, envelopes, responses, coupling formulas).
Offline and deterministic: reads only files in this repository (the apps' offline samples and
day samples; D4's trajectories.json, ascent-booms.json and ascent-booms-vs-model.json in
tools/research/data/; the apps' config.js and launch-explorer/detail-view.js). Takes about
10 s. Hard-coded inputs: CI.SQC's L-4C poles (SCEDC StationXML, requested 2026-12-01; not in
the repository), and from planning/stage0-report.md the launch onsets (STAGE0_ONSETS) and the
per-station peak times used for the emission times.

How to run (rocketrumble conda env, from the repository root):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/figures/page_numbers.py [page ...]

page: index, sound, rocket-source, atmosphere, sonic-booms, ascent-booms, air-to-ground,
sensors (the file names in docs/science/ without .md); none = all eight.
Exit code 0 if every number agrees, 1 if any DIFF.

When a page changes, change its rows in PAGES to match the page text (and the computation
below if the page now does different arithmetic).
"""
from __future__ import annotations

import json
import math
import re
import sys
from functools import lru_cache
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import style  # noqa: E402,F401  (first: it puts the env's DLL folders on the path for numpy)

import numpy as np  # noqa: E402
from obspy import UTCDateTime  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402

import science_figures as sf  # noqa: E402

ROOT = sf.ROOT
P_REF = 20e-6           # Pa, reference for sound pressure level
P0 = 101325.0           # Pa, sea-level pressure, US Standard Atmosphere 1976
PSF = 47.880259         # Pa per lb/ft^2
FT, MILE = 0.3048, 1609.344
C_APP = 0.34            # km/s, the apps' sound speed (docs/app/js/config.js)
SDA, STARLINK, USSF = "2026-10-10T0739", "2026-10-13T0028", "2026-11-07T0048"  # trajectories.json
R_EARTH = 6371.0


# ============================================================================ helpers

def level_db(p):
    """Sound pressure level, dB re 20 uPa."""
    return 20.0 * np.log10(np.asarray(p, dtype=float) / P_REF)


def c_ussa(z_km):
    """Sound speed (m/s) of the US Standard Atmosphere 1976 at geometric height z (km)."""
    return sf.sound_speed(sf.ussa76_temperature(z_km))


def c_path_mean(z0_km, z1_km):
    """Path-mean sound speed (km/s) along a straight line between two heights: the harmonic
    mean of c, so that path length / it = travel time."""
    z = np.linspace(z0_km, z1_km, 201)
    return 1.0 / np.mean(1.0 / c_ussa(z)) / 1000.0


def xyz(lat, lon, alt_km):
    """Cartesian km on a spherical Earth (as the writers' moving-source scripts)."""
    la, lo, r = math.radians(lat), math.radians(lon), R_EARTH + alt_km
    return np.array([r * math.cos(la) * math.cos(lo), r * math.cos(la) * math.sin(lo),
                     r * math.sin(la)])


@lru_cache(maxsize=None)
def traj() -> dict:
    return json.loads(sf.TRAJECTORIES.read_text(encoding="utf-8"))


def flight(key: str) -> dict:
    return traj()["launches"][key]


def track_at(key: str, t: float, field: str) -> float:
    """A first-stage track field at time t (s), linear between the model's 2 s steps."""
    tr = flight(key)["track"]
    tt, stage = np.array(tr["t"]), np.array(tr["stage"])
    keep = stage == 1
    return float(np.interp(t, tt[keep], np.array(tr[field], dtype=float)[keep]))


def rocket_pos(key: str, te: float) -> tuple:
    """(lat, lon, alt_km) of the model rocket at te; MECO itself from the MECO event."""
    m = flight(key)["meco"]
    if te >= m["t"] - 1e-9:
        return m["lat"], m["lon"], m["alt_km"]
    return tuple(track_at(key, te, f) for f in ("lat", "lon", "alt_km"))


def depression(gamma_deg: float, mach: float):
    """Ray depression below the horizontal, delta = 90 - gamma - mu (deg); "up" if no ray
    under the track points down (also below Mach 1, where there is no cone)."""
    if mach <= 1.0:
        return "up"
    d = 90.0 - gamma_deg - math.degrees(math.asin(1.0 / mach))
    return d if d > 0 else "up"


@lru_cache(maxsize=None)
def channels(slug: str) -> list:
    return json.loads((sf.SAMPLES / slug / "stations.json").read_text(encoding="utf-8"))["channels"]


@lru_cache(maxsize=None)
def launch(slug: str) -> dict:
    return json.loads((sf.SAMPLES / slug / "launch.json").read_text(encoding="utf-8"))


def chan(slug: str, net: str, sta: str, cha: str | None = None) -> dict:
    return next(c for c in channels(slug)
                if c["net"] == net and c["sta"] == sta and (cha is None or c["cha"] == cha))


def km_bearing(lat1, lon1, lat2, lon2) -> tuple:
    """Distance (km) and bearing (deg) from point 1 to point 2, WGS84."""
    d, az, _ = gps2dist_azimuth(lat1, lon1, lat2, lon2)
    return d / 1000.0, az


def pad_of(slug: str) -> tuple:
    p = launch(slug)["pad"]
    return p["lat"], p["lon"]


def lz_of(slug: str, i: int = 0) -> tuple:
    lz = [x for x in launch(slug)["landings"] if x["type"] == "RTLS"][i]
    return lz["lat"], lz["lon"]


def dist(slug: str, net: str, sta: str, ref: tuple) -> float:
    c = chan(slug, net, sta)
    return km_bearing(ref[0], ref[1], c["lat"], c["lon"])[0]


def t_landing(slug: str) -> float:
    lz = [x for x in launch(slug)["landings"] if x["type"] == "RTLS"][0]
    return UTCDateTime(lz["time"]) - UTCDateTime(launch(slug)["t0"])


def arrival(key: str, meta: dict, te: float, c_km_s: float | None = None) -> tuple:
    """t_a = t_e + |r(t_e) - s| / c, straight path; c = c_km_s or, if None, the USSA76
    path-mean c between the station and the rocket. Returns (t_a, distance km, altitude)."""
    lat, lon, alt = rocket_pos(key, te)
    z_sta = meta["elevM"] / 1000.0
    r = float(np.linalg.norm(xyz(meta["lat"], meta["lon"], z_sta) - xyz(lat, lon, alt)))
    c = c_km_s if c_km_s else c_path_mean(z_sta, alt)
    return te + r / c, r, alt


def emission_time(key: str, meta: dict, t_a: float) -> float:
    """Invert arrival(): the emission time whose sound (path-mean c) arrives at t_a."""
    from scipy.optimize import brentq
    return brentq(lambda te: arrival(key, meta, te)[0] - t_a, 0.0, flight(key)["meco"]["t"])


def carlson(kp, kr, pv, pg, m, he, ln, ks, kt, cv) -> tuple:
    """Carlson (1978) eqs. 1-2: overpressure (Pa) and duration (s)."""
    dp = kp * kr * math.sqrt(pv * pg) * (m * m - 1) ** 0.125 * (ln / he) ** 0.75 * ks
    tau = kt * 3.42 * m / (cv * (m * m - 1) ** 0.375) * he ** 0.25 * ln ** 0.75 * ks
    return dp, tau


def seis_amp(f, f0, zeta):
    """|z_dot / u_dot| of a damped mass on a spring (velocity transducer)."""
    x = np.asarray(f, dtype=float) / f0
    return x ** 2 / np.sqrt((1 - x ** 2) ** 2 + (2 * zeta * x) ** 2)


def pole_pair(meta: dict) -> tuple:
    """(natural frequency Hz, damping) of the lowest complex pole pair in the response."""
    poles = [complex(*p) for st in meta["response"]["stages"] for p in st["poles"]]
    p = min((q for q in poles if q.imag != 0), key=abs)
    return abs(p) / (2 * math.pi), -p.real / abs(p)


def amp_rel(meta: dict, f):
    """|response| / stated sensitivity (1 where one number converts counts correctly)."""
    return np.abs(sf.response(meta["response"], np.atleast_1d(f))) / meta["response"]["sensitivity"]


def implied_beta(meas_um_s_pa: float, nu: float) -> float:
    """Shear-wave speed (m/s) at which the moving-load coupling equals the measured value,
    on the branch above the resonance (c_app = 340 m/s, rho = 2000 kg/m^3)."""
    from scipy.optimize import brentq
    b_res = 340.0 / (sf.rayleigh_speed(1000.0, nu) / 1000.0)
    return brentq(lambda b: 1e6 * float(sf.compliance_moving(b, nu)) - meas_um_s_pa,
                  b_res * 1.0001, 20000.0)


def config_number(name: str) -> float:
    """A number from docs/app/js/config.js (name: value)."""
    text = (ROOT / "docs" / "app" / "js" / "config.js").read_text(encoding="utf-8")
    m = re.search(rf"\b{name}\s*:\s*([0-9.]+)", text)
    if not m:
        raise ValueError(f"{name} not found in docs/app/js/config.js")
    return float(m.group(1))


# Stage 0 report sect. 5 table: launch onsets (s after T0) at the Vandenberg seismometers, the
# rows measured at 1-10 Hz (CSG-3 at CI.LCP was picked at 0.5-5 Hz, 148 s: left out)
STAGE0_ONSETS = {
    "CSG-3": {"CI.GATR": 50, "CI.LOC": 47, "SB.VAFB2": 108, "CI.NJQ": 128, "BK.PABC": 212},
    "NROL-179": {"CI.GATR": 37, "CI.LOC": 47, "SB.VAFB2": 78, "CI.LCP": 102, "BK.PABC": 220},
    "SDA T1TL-A": {"CI.GATR": 63, "CI.LOC": 47, "SB.VAFB2": 114, "CI.LCP": 102, "CI.NJQ": 128,
                   "BK.PABC": 231},
    "Starlink 17-45": {"CI.GATR": 37, "CI.LOC": 54, "SB.VAFB2": 78, "CI.LCP": 103, "BK.PABC": 181},
}


@lru_cache(maxsize=None)
def research(name: str) -> dict:
    """One of D4's data files in tools/research/data/."""
    return json.loads((ROOT / "tools" / "research" / "data" / name).read_text(encoding="utf-8"))


@lru_cache(maxsize=None)
def nrol136() -> dict:
    """NROL-136's late arrival (ascent-booms-vs-model.json; the table of D4's report sect. 4).
    The flyback boom leaves LZ-4 at landing - 40 s (T0 + 414 s). 'Timed from the direct boom':
    the direct boom is taken to travel at 0.34 km/s, so it left d / 0.34 before its onset, and
    the late arrival's average speed is d / (d / 0.34 + delay)."""
    la = research("ascent-booms-vs-model.json")["nrol136_late_arrival"]
    t_src = la["summary"]["source_time_s"]
    seen = [x for x in la["stations"].values() if x["verdict"] == "seen"]
    both = [x for x in seen if x["flyback_onset_s"] is not None]
    rng = lambda v: (min(v), max(v))  # noqa: E731
    late_by = {v: [t_src + x["km_lz4"] / v - x["late_onset_s"] for x in seen]
               for v in (0.22, 0.26, 0.28)}
    return dict(
        t_src=t_src, landing=flight("2026-11-22T1223")["inputs"]["timeline_s"]["landing"],
        n=len(seen), km=rng([x["km_lz4"] for x in seen]),
        v_lz=rng([x["km_lz4"] / (x["late_onset_s"] - t_src) for x in seen]),
        v_dir=rng([x["km_lz4"] / (x["km_lz4"] / 0.34 + x["late_onset_s"] - x["flyback_onset_s"])
                   for x in both]),
        early=max(t_src + x["km_lz4"] / 0.34 - x["flyback_onset_s"] for x in both),
        km_both=rng([x["km_lz4"] for x in both]),
        delay=rng([(x["late_onset_s"] - x["flyback_onset_s"]) / 60 for x in both]),
        thermo=(min(late_by[0.26]) / 60, max(late_by[0.22]) / 60), fast=max(late_by[0.28]))


@lru_cache(maxsize=None)
def ascent_table() -> dict:
    """The fall 2026 ascent-boom table (ascent-booms.json: picks and plane-wave fits;
    ascent-booms-vs-model.json: mean zonal wind at 25-32 km from the nearest sounding)."""
    launches = research("ascent-booms.json")["launches"]
    winds = research("ascent-booms-vs-model.json")["launches"]
    early = [x for x in launches if x["key"] < "2026-09-20"]
    late = [x for x in launches if x["key"] >= "2026-09-20"]
    boom = [x for x in late if x["summary"].get("mainland")]
    main = [x["summary"]["mainland"] for x in boom]
    fits = [x["summary"]["sweep_fit"] for x in boom]

    def u(key):
        return (winds[key]["upper_winds"].get("25-32km") or {}).get("u")

    def top(key):
        return winds[key]["upper_winds"].get("top_km") or 0.0

    rng = lambda v: (min(v), max(v))  # noqa: E731
    no_boom = [x["key"] for x in late if not x["summary"].get("mainland")]
    return dict(
        n=(len(early), len(late)),
        seen=(sum(1 for x in early if x["summary"].get("mainland")), len(boom)),
        no_boom=no_boom[0][5:10] if len(no_boom) == 1 else ",".join(k[5:10] for k in no_boom),
        stations=rng([m["n_seen"] for m in main]),
        km=(min(m["km_pad_range"][0] for m in main), max(m["km_pad_range"][1] for m in main)),
        onset=(min(m["onset_range_s"][0] for m in main) / 60, max(m["onset_range_s"][1] for m in main) / 60),
        az=rng([f["back_az_deg"] for f in fits]), v=rng([f["v_app_km_s"] for f in fits]),
        rms=rng([f["rms_s"] for f in fits]),
        u_early=rng([u(x["key"]) for x in early]),
        # "with a sounding to 31 km": the balloon reached at least 30.5 km
        u_boom=rng([u(x["key"]) for x in boom if top(x["key"]) >= 30.5 and u(x["key"]) is not None]),
        u_noboom=u(no_boom[0]))


# ----------------------------------------------------------- measurements from the samples

@lru_cache(maxsize=None)
def envelopes() -> dict:
    """launch-envelope.png's numbers (SDA T1TL-A, five seismometers), by station."""
    rows = sf.launch_envelopes(sf.load_sample("sda-t1tl-a"))
    return {r["id"]: r for r in rows}


@lru_cache(maxsize=None)
def rays() -> dict:
    """rays.png's numbers: per direction and turning layer, the elevations, turning heights,
    first-hop ranges and celerities (as fig_rays prints them)."""
    elev = np.arange(1.0, 50.5, 1.5)
    out = {"elev": (float(elev.min()), float(elev.max()))}
    for sign, name in ((+1, "down"), (-1, "up")):
        res = sf.trace_rays(elev, sign)
        stats = {}
        for kind in ("troposphere", "stratosphere", "thermosphere"):
            sel = [i for i, k in enumerate(res["kind"]) if k == kind]
            back = [i for i in sel if res["hits"][i]]
            if not back:
                continue
            x1 = np.array([res["hits"][i][0][0] for i in back])
            t1 = np.array([res["hits"][i][0][1] for i in back])
            cel = x1 / t1
            j = int(np.argmin(x1))
            stats[kind] = dict(elev=(float(res["elev"][sel].min()), float(res["elev"][sel].max())),
                               apex=(float(res["apex"][sel].min()), float(res["apex"][sel].max())),
                               first=float(x1[j]), t_first=float(t1[j]), cel_first=float(cel[j]),
                               cel=(float(cel.min()), float(cel.max())))
        out[name] = stats
    return out


@lru_cache(maxsize=None)
def boom_pulses() -> dict:
    """boom-waveform.png's numbers: SB.CPSLO HDF, full response removed, 0.1-40 Hz, a 5 s
    view from 0.8 s before the onset (as fig_boom_waveform)."""
    out = {}
    for slug in ("nrol-179", "sda-t1tl-a"):
        sample = sf.load_sample(slug)
        tr, meta = sf.get_trace(sample, "SB", "CPSLO", "HDF")
        sf.to_units(tr, meta, full=True)
        pb = sf.bandpass(tr, 0.1, 40.0)
        t, p = sf.rel_times(pb, sample["t0"]), pb.data
        lo, hi, d = sf.boom_window(sample, meta)
        noise = p[(t > lo - 60) & (t < lo)].std()
        w = (t > lo) & (t < hi)
        onset = t[w][np.argmax(np.abs(p[w]) > 5 * noise)]
        view = (t >= onset - 0.8) & (t <= onset + 4.2)
        tv, pv = t[view], p[view]
        out[slug] = dict(max=float(pv.max()), min=float(pv.min()),
                         absmax=float(np.abs(pv).max()), d=d,
                         n=sf.main_n_wave(tv, pv, sf.shocks(tv, pv)))
    return out


@lru_cache(maxsize=None)
def cpslo_coupling() -> dict:
    """cpslo-air-ground.png's numbers: NROL-179 at SB.CPSLO, 1-10 Hz, peaks within +-5 s of
    the largest pressure in the boom window (as fig_cpslo_air_ground)."""
    sample = sf.load_sample("nrol-179")
    t0 = sample["t0"]
    p0, pm = sf.get_trace(sample, "SB", "CPSLO", "HDF")
    v0, vm = sf.get_trace(sample, "SB", "CPSLO", "HHZ")
    sf.to_units(p0, pm, full=True)
    sf.to_units(v0, vm, full=True)
    p, v = sf.bandpass(p0, 1.0, 10.0), sf.bandpass(v0, 1.0, 10.0)
    tp, tv = sf.rel_times(p, t0), sf.rel_times(v, t0)
    lo, hi, _ = sf.boom_window(sample, pm)
    tb = tp[np.argmax(np.abs(p.data) * ((tp > lo) & (tp < hi)))]
    big_p = np.abs(p.data[(tp > tb - 5) & (tp < tb + 5)]).max()
    big_v = np.abs(v.data[(tv > tb - 5) & (tv < tb + 5)]).max()
    return dict(p=float(big_p), v=float(big_v * 1e6), ratio=float(big_v / big_p * 1e6),
                tb=float(tb), depth=vm["depthM"])


@lru_cache(maxsize=None)
def loc_noise() -> dict:
    """noise-spectra.png's numbers: CI.LOC HHZ on 2026-10-10, night hour 10 UTC and morning
    hour 17 UTC; Welch PSD of ground velocity (as fig_noise_spectra)."""
    from scipy.signal import welch
    sample = sf.load_sample("sda-t1tl-a", day=True)
    tr, meta = sf.get_trace(sample, "CI", "LOC", "HHZ")
    fs = tr.stats.sampling_rate
    day0 = UTCDateTime("2026-10-10T00:00:00Z")
    out = {}
    for hour in (10, 17):
        seg = tr.slice(day0 + hour * 3600, day0 + hour * 3600 + 3600 - 1 / fs).copy()
        seg.detrend("demean")
        f, pxx = welch(seg.data, fs=fs, window="hann", nperseg=4096, noverlap=2048,
                       detrend="linear", average="median")
        f, pxx = f[1:], pxx[1:]
        pv = pxx / np.abs(sf.response(meta["response"], f)) ** 2
        micro = (f > 0.05) & (f < 0.5)
        pa = pv * (2 * np.pi * f) ** 2
        band = (f >= 1.0) & (f <= 10.0)
        out[hour] = dict(f=f, pv=pv, fpeak=float(f[micro][np.argmax(pa[micro])]),
                         rms=float(np.sqrt(np.trapezoid(pv[band], f[band]))))
    f = out[10]["f"]
    # day minus night in dB, median over a third of an octave, at 2, 5 and 9.5 Hz
    diff = 10 * np.log10(out[17]["pv"] / out[10]["pv"])
    sm = [np.median(diff[(f > x / 2 ** (1 / 6)) & (f < x * 2 ** (1 / 6))]) for x in (2.0, 5.0, 9.5)]
    return dict(db=(float(min(sm)), float(max(sm))), ratio=out[17]["rms"] / out[10]["rms"],
                fpeak=(min(out[10]["fpeak"], out[17]["fpeak"]), max(out[10]["fpeak"], out[17]["fpeak"])))


# ============================================================================ the pages
# Each compute_<page>() returns {key: computed value}; PAGES[<page>] lists, for each key, the
# label, the value AS THE PAGE STATES IT, and the tolerance. A computed value is a number, a
# (low, high) pair, or text.


def compute_index() -> dict:
    m1 = [f["mach1"] for f in traj()["launches"].values()]
    return {
        "c0": float(c_ussa(0.0)),
        "lam1": 340.0 / 1.0, "lam10": 340.0 / 10.0,
        "L1": float(level_db(1.0)),
        "W": 0.003 * 0.5 * 9 * 845e3 * 3092.0 / 1e6,
        "m1_t": (min(x["t"] for x in m1), max(x["t"] for x in m1)),
        "m1_h": (min(x["alt_km"] for x in m1), max(x["alt_km"] for x in m1)),
        "cpslo_lz": dist("nrol-179", "SB", "CPSLO", lz_of("nrol-179")),
        "boom_pa": (boom_pulses()["sda-t1tl-a"]["absmax"], boom_pulses()["nrol-179"]["absmax"]),
        "cape_app": compute_atmosphere()["cape_app"],
        "micro": (1 / 10.0, 1 / 3.0),
    }


def compute_sound() -> dict:
    a = lambda f, rh=50.0: float(sf.iso9613_absorption(np.array([f]), rh=rh)[0])  # noqa: E731
    return {
        "L1": float(level_db(1.0)),
        "one_in": P0 / 1.0,
        "loss1": 100 * a(1.0), "loss1k": 100 * a(1000.0),
        "ppm2": 2.0 / P0 * 1e6,
        "L2": float(level_db(2.0)),
        "x10": 20 * math.log10(10), "x2": 20 * math.log10(2),
        "lam1": 340.0, "lam10": 34.0,
        # hearing threshold: Moller and Pedersen's 97 dB at 10 Hz and 109 dB at 5 Hz (quoted)
        "thr_slope": (109.0 - 97.0) / math.log2(10.0 / 5.0),
        "spread2": 20 * math.log10(2), "spread100": 20 * math.log10(100),
        "A": a(1.0) / 1.0 ** 2,
        "rh20": a(1.0, 20.0) / a(1.0),
        "a10_A": 3.8e-5 * 10 ** 2, "a10": a(10.0), "loss10": 100 * a(10.0),
        "lam_01": 340.0 / 0.1 / 1000, "lam_100": 340.0 / 100, "lam_1k": 340.0 / 1000 * 100,
        "a01": a(0.1), "a1": a(1.0), "a100": a(100.0), "a1k": a(1000.0),
        "l01": 100 * a(0.1), "l100": 100 * a(100.0),
        "infra_max": 100 * a(20.0),
        "L_micro": tuple(float(x) for x in level_db([0.01, 0.1])),
        "L_wind": float(level_db(0.6)),
        "L_asc_most": float(level_db(0.5 * PSF)), "L_asc_max": float(level_db(1.90 * PSF)),
        "L_stp2": tuple(float(x) for x in level_db([45.0, 57.0])),
        "L_sao_launch": float(level_db(45.0)), "L_sao_boom": float(level_db(130.0)),
        "L_sarah_launch": float(level_db(1652.0)), "L_sarah_boom": float(level_db(345.0)),
        "L_amb": float(level_db(P0)),
        "boom_max": boom_pulses()["nrol-179"]["absmax"],
        "cpslo_lz": dist("nrol-179", "SB", "CPSLO", lz_of("nrol-179")),
        "dwpf": dist("fh-stp-2", "IU", "DWPF", pad_of("fh-stp-2")),
    }


def compute_rocket_source() -> dict:
    F, ve = 9 * 845e3, 3092.0
    half = 0.5 * F * ve
    gatr = chan("sda-t1tl-a", "CI", "GATR", "HHZ")
    env = envelopes()
    d_g, d_l = env["CI.GATR"]["d"], env["CI.LOC"]["d"]
    sda, sl = flight(SDA), flight(STARLINK)
    tl_s, tl_l = sda["inputs"]["timeline_s"], sl["inputs"]["timeline_s"]
    ta60, r60, alt60 = arrival(SDA, gatr, 60.0, C_APP)
    # Doppler stretch near T+85 s: arrival-time change per second of flight (path-mean c)
    stretch = (arrival(SDA, gatr, 90.0)[0] - arrival(SDA, gatr, 80.0)[0]) / 10.0
    # peak emission times: Stage 0 sect. 7 peaks at three launches (SDA T1TL-A, NROL-179,
    # CSG-3), per station from D5's rerun of tools/stage0/envelopes.py; page: "92 to 111 s"
    peaks = {"CI.GATR": (106.0, 111.0), "CI.LOC": (92.0, 100.0)}
    te = [emission_time(SDA, chan("sda-t1tl-a", "CI", s.split(".")[1], "HHZ"), t)
          for s, ts in peaks.items() for t in ts]
    alts = [rocket_pos(SDA, x)[2] for x in te]
    # spreading-only decay, t_e from 55 s to MECO, c = 0.33 km/s (as the writer's check)
    decay = {}
    for sta in ("GATR", "LOC"):
        meta = chan("sda-t1tl-a", "CI", sta, "HHZ")
        tes = np.linspace(55.0, sda["meco"]["t"], 80)
        r = np.array([arrival(SDA, meta, x, 0.33)[1] for x in tes])
        ta = tes + r / 0.33
        decay[sta] = (-np.polyfit(ta, -20 * np.log10(r), 1)[0] * 60.0, r[0], r[-1])
    # MECO sound: straight paths at the harmonic-mean c of 0-63 km (US Standard Atmosphere);
    # observed ends from the launch-envelope figure (the stations with a clear end)
    c_hm = c_path_mean(0.0, 63.0)
    end_ta, gaps = [], []
    for sid, r in env.items():
        net, sta = sid.split(".")
        t_a = arrival(SDA, chan("sda-t1tl-a", net, sta, "HHZ"), sda["meco"]["t"], c_hm)[0]
        if not np.isnan(r["t_end"]):
            end_ta.append(t_a)
            gaps.append(r["t_end"] - t_a)
    ends = [r["t_end"] for r in env.values() if not np.isnan(r["t_end"])]
    # Stage 0's launch onsets minus sound from the pad at 0.34 km/s, stations 13-41 km
    delays = []
    for rows in STAGE0_ONSETS.values():
        for sid, onset in rows.items():
            d = dist("sda-t1tl-a", *sid.split("."), pad_of("sda-t1tl-a"))
            if d < 42:
                delays.append(onset - d / C_APP)
    tab = (sda, sl)
    return {
        "eta_short": 0.003 * half / 1e6, "half_short": half / 1e9,
        "LW_short": 10 * math.log10(3.5e7 / 1e-12),
        "m1_short_t": (sda["mach1"]["t"], sl["mach1"]["t"]),
        "m1_short_h": (sda["mach1"]["alt_km"], sl["mach1"]["alt_km"]),
        "F": F / 1e6, "half": half / 1e9, "mdot": F / ve / 1000, "W": 0.003 * half / 1e6,
        "LW": 10 * math.log10(3.5e7 / 1e-12),
        "LW034": 10 * math.log10(0.0034 * half / 1e-12),
        "D": math.sqrt(9) * 0.92, "fpeak": 0.02 * ve / (math.sqrt(9) * 0.92),
        "St21": 21.0 * math.sqrt(9) * 0.92 / ve,
        "s_m1_t": sda["mach1"]["t"], "s_m1_h": sda["mach1"]["alt_km"],
        "s_m1_v": sda["mach1"]["speed_m_s"],
        "l_m1_t": sl["mach1"]["t"], "l_m1_h": sl["mach1"]["alt_km"], "l_m1_v": sl["mach1"]["speed_m_s"],
        "s_q_t": tl_s["max_q"], "s_q_h": track_at(SDA, tl_s["max_q"], "alt_km"),
        "s_q_m": track_at(SDA, tl_s["max_q"], "mach"),
        "l_q_t": tl_l["max_q"], "l_q_h": track_at(STARLINK, tl_l["max_q"], "alt_km"),
        "l_q_m": track_at(STARLINK, tl_l["max_q"], "mach"),
        "s_meco_t": tl_s["meco"], "s_meco_h": sda["meco"]["alt_km"],
        "s_meco_v": sda["meco"]["speed_m_s"], "s_meco_m": sda["meco"]["mach"],
        "l_meco_t": tl_l["meco"], "l_meco_h": sl["meco"]["alt_km"],
        "l_meco_v": sl["meco"]["speed_m_s"], "l_meco_m": sl["meco"]["mach"],
        "s_sep": tl_s["stage_sep"], "l_sep": tl_l["stage_sep"],
        "s_ses": tl_s["ses1"], "l_ses": tl_l["ses1"],
        "s_bb": (tl_s["boostback_start"], tl_s["boostback_end"]),
        "s_entry": (tl_s["entry_start"], tl_s["entry_end"]),
        "l_entry": (tl_l["entry_start"], tl_l["entry_end"]),
        "s_lb": tl_s["landing_burn"], "l_lb": tl_l["landing_burn"],
        "s_land": tl_s["landing"], "l_land": tl_l["landing"],
        "fig_q_t": (sda["max_q_model"]["t"], sl["max_q_model"]["t"]),
        "fig_q_h": (sda["max_q_model"]["alt_km"], sl["max_q_model"]["alt_km"]),
        "gatr": d_g, "alt60": alt60, "r60": r60, "ta60": ta60,
        "mach85": track_at(SDA, 85.0, "mach"), "stretch": stretch, "f20": 20.0 / stretch,
        "stage1": (arrival(SDA, gatr, sda["meco"]["t"])[0] - arrival(SDA, gatr, 0.0)[0]) / 60.0,
        "onset": d_g / C_APP,
        "peak_te": (min(te), max(te)), "peak_h": (min(alts), max(alts)),
        "dir_h": (d_g / math.tan(math.radians(64)), d_l / math.tan(math.radians(64))),
        "spread_r": (decay["GATR"][1], decay["GATR"][2]),
        "spread_db": (min(decay["GATR"][0], decay["LOC"][0]), max(decay["GATR"][0], decay["LOC"][0])),
        "ends": (min(ends) / 60, max(ends) / 60),
        "onset_delay": (min(delays), max(delays)),
        "q_offset": tuple(f["max_q_ll2_s"] - f["max_q_model"]["t"] for f in tab),
        "c_hm": c_hm, "end_ta": (min(end_ta) / 60, max(end_ta) / 60),
        "end_gap": (min(gaps), max(gaps)),
        "env_d": (min(r["d"] for r in env.values()), max(r["d"] for r in env.values())),
        "env_slope": (min(-r["slope"] for r in env.values()), max(-r["slope"] for r in env.values())),
        "env_end": (min(ends) / 60, max(ends) / 60),
        "env_boom": (min(r["boom"] for r in env.values()) / 60, max(r["boom"] for r in env.values()) / 60),
    }


@lru_cache(maxsize=None)
def compute_atmosphere() -> dict:
    c0 = float(c_ussa(0.0))
    z = np.linspace(0.0, 150.0, 30001)
    c = c_ussa(z)
    u = sf.illustrative_wind(z)
    below = z < 90
    i = int(np.argmax((c + u)[below]))
    z_max, u_max, c_max = float(z[below][i]), float(u[below][i]), float(c[below][i])
    duct = below & ((c + u) > c[0] + u[0])
    ry = rays()
    dn, up = ry["down"], ry["up"]
    # Cape far stations from LC-39A (FH Roman and STP-2 launched there)
    pad = pad_of("fh-roman")
    sta = {s: chan(slug, n, s) for slug, n, s in
           (("fh-stp-2", "IU", "DWPF"), ("fh-stp-2", "N4", "060A"), ("fh-roman", "N4", "656A"))}
    kb = {s: km_bearing(pad[0], pad[1], m["lat"], m["lon"]) for s, m in sta.items()}
    # Stage 0 sect. 5 finding 7: largest arrivals at IU.DWPF 8.8 to 10 min, N4.060A 12.7 min,
    # N4.656A 12 to 15.5 min after T0; distances from LC-39A
    app = [kb["DWPF"][0] / (60 * t) for t in (8.8, 10.0)] + [kb["060A"][0] / (60 * 12.7)] + \
          [kb["656A"][0] / (60 * t) for t in (12.0, 15.5)]
    # the worked example: the page's chain of rounded numbers (98 km; model downrange 34 km)
    h130, x130 = track_at(STARLINK, 130.0, "alt_km"), track_at(STARLINK, 130.0, "downrange_km")
    h100, x100 = track_at(STARLINK, 100.0, "alt_km"), track_at(STARLINK, 100.0, "downrange_km")
    travel = (98 + 34) / 0.29
    return {
        "c0": c0, "c_strat": float(sf.sound_speed(270.65)),
        "T11": float(sf.ussa76_temperature(11.0)), "c11": float(c_ussa(11.0)),
        "T_meso": float(sf.ussa76_temperature(88.0)),
        "T110": float(sf.ussa76_temperature(110.0)), "T120": float(sf.ussa76_temperature(120.0)),
        "strat_h": (sf.R0_KM * 47 / (sf.R0_KM - 47), sf.R0_KM * 51 / (sf.R0_KM - 51)),
        "z_cross": float(z[np.argmax((z > 90) & (c > c0))]),
        "z_max": z_max, "u_max": u_max, "c_max": c_max,
        "ceff_dn": c_max + u_max, "ceff_up": c_max - u_max,
        "duct": (float(z[duct].min()), float(z[duct].max())),
        "snell20": c0 / math.cos(math.radians(20)),
        "theta_max": math.degrees(math.acos(c0 / (c_max + u_max))),
        "deficit": c0 - float(sf.sound_speed(270.65)),
        "c30": float(sf.sound_speed(303.15)),
        "wind30": float(sf.sound_speed(303.15) - sf.sound_speed(270.65)),
        "shadow": dn["stratosphere"]["first"],
        "r_elev": ry["elev"],
        "r_s_elev": dn["stratosphere"]["elev"][1],
        "r_s_first": dn["stratosphere"]["first"], "r_s_cel": dn["stratosphere"]["cel"],
        "r_s_apex": dn["stratosphere"]["apex"],
        "r_t_first": dn["thermosphere"]["first"], "r_t_cel": dn["thermosphere"]["cel"],
        "r_t_apex": dn["thermosphere"]["apex"],
        "r_u_first": up["thermosphere"]["first"], "r_u_cel": up["thermosphere"]["cel"],
        "r_u_apex_min": up["thermosphere"]["apex"][0],
        "r_u_strat": "none" if "stratosphere" not in up else "some",
        "r_cel1": dn["stratosphere"]["cel_first"],
        # the page's arithmetic with its rounded range and celerity (the ray itself: 733 s)
        "r_t1": 214 / 0.291, "r_t1_min": 214 / 0.291 / 60,
        "c_tropo": float(c_ussa(15.0)),
        "dwpf_d": kb["DWPF"][0], "dwpf_dir": kb["DWPF"][1],
        "n060_d": kb["060A"][0], "n060_dir": kb["060A"][1],
        "n656_d": kb["656A"][0], "n656_dir": kb["656A"][1],
        "cape_app": (min(app), max(app)),
        "h130": h130, "x130": x130, "D130": 98 + x130,
        "travel": travel, "ta130": 130 + travel, "ta130_min": (130 + travel) / 60,
        "app130": 98 / (130 + travel),
        "h100": h100, "x100": x100, "ta100_min": (100 + (98 + x100) / 0.29) / 60,
    }


def compute_sonic_booms() -> dict:
    dp1, tau1 = carlson(1.10, 2.0, 11.6e3, 92.3e3, 1.99, 14480.0, 32.7, 0.087, 0.85, 295.0)
    dp1r, _ = carlson(1.10, 2.0, 11.6e3, 92.3e3, 1.99, 14500.0, 33.0, 0.087, 0.85, 295.0)
    # Carlson's sample problem 2 (bomber): with sample 1, the basis of "0.1 to 0.2 s"
    _, tau2 = carlson(1.42, 2.0, 6.88e3, 92.3e3, 2.0, 35100.0, 30.0, 0.088, 0.82, 296.0)
    # Carlson's sample problem 3 (Saturn V ascent): his effective height h_e = 50.2 km
    dp3, tau3 = carlson(1.40, 2.0, 0.490e3, 101e3, 4.08, 50200.0, 104.5, 0.68, 0.73, 310.0)
    pred74 = 130.0 * (74.0 / 8.0) ** -0.75
    lz = lz_of("sda-t1tl-a")
    # Stage 0 gives station distances from the pad (0.4 km from LZ-4)
    seis = [dist("sda-t1tl-a", c["net"], c["sta"], pad_of("sda-t1tl-a"))
            for c in channels("sda-t1tl-a") if c["kind"] == "seismic"]
    seis = [d for d in seis if d < 70]
    d_loc = dist("sda-t1tl-a", "CI", "LOC", lz)
    lead, speed = config_number("boomLeadSec"), config_number("boomSpeed")
    n = boom_pulses()["nrol-179"]["n"]
    crew_lz = lz_of("crew-12")
    # as Stage 0, from the pad (from LZ-1 and LZ-2 both are about 10 km)
    pad_seis = [dist("fh-stp-2", "1R", s, pad_of("fh-stp-2")) for s in ("FIREP", "TANKP")]
    return {
        "air_pa": (1.0 * PSF, 3.0 * PSF),     # SP-622 p. 6: 1 to 3 psf
        "air_tau": (tau1, tau2),
        "rise_h": (50000 * FT / 1000, 60000 * FT / 1000),
        "mu2": math.degrees(math.asin(1 / 2)),
        "dp1": dp1, "tau1": tau1, "dp1r": dp1r,
        "concorde": 1.94 * PSF, "concorde_h": 52000 * FT / 1000,
        "dp3": dp3, "tau3": tau3,
        "twice": 2 ** -0.75,
        "carpet": MILE / (1000 * FT), "cut34": 21 * MILE / 1000, "h159": 52200 * FT / 1000,
        "c186": float(c_ussa(18.6)), "Mc": float(c_ussa(0.0) / c_ussa(18.6)),
        "pad_lz": km_bearing(*pad_of("sda-t1tl-a"), *lz)[0],
        "seis": (min(seis), max(seis)),
        "cpslo_lz": dist("sda-t1tl-a", "SB", "CPSLO", lz),
        "pulses": (boom_pulses()["sda-t1tl-a"]["absmax"], boom_pulses()["nrol-179"]["absmax"]),
        "n_dp": n["dp"], "n_tau": n["tau"],
        "sda_round": boom_pulses()["sda-t1tl-a"]["absmax"],
        "pred74": pred74, "factor": (pred74 / 2.0, pred74 / 1.0),
        "lead": lead, "speed": speed, "assumed": config_number("assumedLandingSec"),
        "d_loc": d_loc, "t_land": t_landing("sda-t1tl-a"),
        "marker": t_landing("sda-t1tl-a") - lead + d_loc / speed,
        "crew12": (dist("crew-12", "IU", "DWPF", crew_lz), dist("crew-12", "N4", "656A", crew_lz)),
        "stp2_pad": tuple(pad_seis),
        "stp2_dwpf": dist("fh-stp-2", "IU", "DWPF", pad_of("fh-stp-2")),
        # STP-2 at IU.DWPF (Stage 0: 45-57 Pa) over SB.CPSLO's 1-2 Pa: "tens of times"
        "tens": (45.0 / 2.0, 57.0 / 1.0),
        "nrol_km": nrol136()["km"], "nrol_early": nrol136()["early"],
    }


def compute_ascent_booms() -> dict:
    d, s = flight(USSF), flight(SDA)
    out = {}
    for tag, key, rows in (("d", USSF, (86.0, 106.0, 120.0)), ("s", SDA, (94.0,))):
        fl = flight(key)
        for ev in ("mach1", "meco"):
            e = fl[ev]
            out.update({f"{tag}_{ev}_t": e["t"], f"{tag}_{ev}_h": e["alt_km"],
                        f"{tag}_{ev}_m": e["mach"], f"{tag}_{ev}_g": e["gamma_deg"],
                        f"{tag}_{ev}_d": depression(e["gamma_deg"], e["mach"])})
        for t in rows:
            g, m = track_at(key, t, "gamma_deg"), track_at(key, t, "mach")
            out.update({f"{tag}_{t:.0f}_h": track_at(key, t, "alt_km"), f"{tag}_{t:.0f}_m": m,
                        f"{tag}_{t:.0f}_g": g, f"{tag}_{t:.0f}_d": depression(g, m)})
    # first track time with a downward ray, every launch of each landing type
    first = {"droneship": [], "LZ-4": []}
    for fl in traj()["launches"].values():
        tr = fl["track"]
        for t, g, m, st in zip(tr["t"], tr["gamma_deg"], tr["mach"], tr["stage"]):
            if st == 1 and depression(g, m) != "up":
                first[fl["landing"]].append(t)
                break
    g, m, h = track_at(USSF, 106, "gamma_deg"), track_at(USSF, 106, "mach"), track_at(USSF, 106, "alt_km")
    mu = math.degrees(math.asin(1 / m))
    dlt = 90 - g - mu
    cs = float(c_ussa(h))
    # the unrounded model values (with the page's rounded 301 m/s and 21 deg: 322.4 m/s and
    # 4.54 km)
    inv = cs / math.cos(math.radians(dlt))
    from scipy.optimize import brentq
    z_turn = brentq(lambda z: float(c_ussa(z)) - inv, 0.0, 11.0)
    windless = [fl["carpet"]["windless"] for fl in traj()["launches"].values()]
    drone_carpets = [w["range_km"] for w, fl in zip(windless, traj()["launches"].values())
                     if fl["landing"] == "droneship"]
    lz4_rays = [w["rays"] for w, fl in zip(windless, traj()["launches"].values())
                if fl["landing"] == "LZ-4"]
    azim = [fl["azimuth_deg"] for fl in traj()["launches"].values()]
    asc = json.loads((ROOT / "tools" / "research" / "data" / "ascent-booms.json").read_text(encoding="utf-8"))
    lau = next(x for x in asc["launches"] if x["key"] == USSF)
    arr = next(a for a in lau["arrivals"] if a["type"] == "ascent" and "CI.WGR" in a["stations"])
    onset = arr["onsets_s"][arr["stations"].index("CI.WGR")]
    link = (UTCDateTime(d["t0"]) + onset).strftime("%H:%M:%S.%f")
    hh, mm, ss = link.split(":")
    link = f"{hh}:{mm}:{round(float(ss)):02d}"  # to the nearest second (not past 59 here)
    out.update({
        "first_d": (min(first["droneship"]), max(first["droneship"])),
        "first_s": (min(first["LZ-4"]), max(first["LZ-4"])),
        "g106": g, "m106": m, "mu106": mu, "dl106": dlt,
        "h106": h, "cs": cs, "inv": inv, "z_turn": z_turn, "tail": float(c_ussa(0.0)) - inv,
        "psf190": 1.90 * PSF, "psf05": 0.5 * PSF,
        "wgr_onset": onset, "wgr_km": asc["stations"]["CI.WGR"]["km_pad"],
        "wgr_t0": UTCDateTime(d["t0"]).strftime("%H:%M:%S"), "wgr_link": link,
        "m1_t": (s["mach1"]["t"], d["mach1"]["t"]), "m1_h": (s["mach1"]["alt_km"], d["mach1"]["alt_km"]),
        "azim": (min(azim), max(azim)),
        "carpet": (min(r[0] for r in drone_carpets), max(r[1] for r in drone_carpets)),
        "lz4_carpet": max(lz4_rays),
    })
    out.update({f"tab_{k}": v for k, v in ascent_table().items()})
    out.update({f"nrol_{k}": v for k, v in nrol136().items()})
    return out


def compute_air_to_ground() -> dict:
    st = lambda b, nu, rho=2000.0: 1e6 * float(sf.compliance_static(b, nu, 340.0, rho))  # noqa: E731
    mv = lambda b, nu: 1e6 * float(sf.compliance_moving(b, nu, 340.0, 2000.0))  # noqa: E731
    depth = lambda kz, nu=0.25: (1 + kz / (2 * (1 - nu))) * math.exp(-kz)  # noqa: E731
    cr = {nu: sf.rayleigh_speed(1000.0, nu) / 1000.0 for nu in (0.25, 0.40)}
    b_res = 340.0 / cr[0.25]
    out = {
        "short_rock": st(1000, 0.25), "short_soft": st(500, 0.25),
        "capp90": 0.34 / math.sin(math.radians(90)), "capp20": 0.34 / math.sin(math.radians(20)),
        "lam1": 340.0, "lam10": 34.0,
        "dep1": 100 * depth(1.0), "deplam": 100 * depth(2 * math.pi),
        "top": (340.0 / 10 / (2 * math.pi), 340.0 / 1 / (2 * math.pi)),
        "G": 2000 * 1000.0 ** 2 / 1e9, "vzp": 0.75 * 340 / (2000 * 1000.0 ** 2),
        "vzp_um": st(1000, 0.25),
        "quarter": (1 - 2000 / 2600, 1 - 2000 / 2700),
        "mvx1000": 100 * (mv(1000, 0.25) / st(1000, 0.25) - 1),
        "mvx500": 100 * (mv(500, 0.25) / st(500, 0.25) - 1),
        "cR": cr[0.25], "res25": 340.0 / cr[0.25], "res40": 340.0 / cr[0.40],
        "res_both": (340.0 / cr[0.40], 340.0 / cr[0.25]),
        "dwpf_depth": chan("crew-12", "IU", "DWPF", "BHZ")["depthM"],
        "b009": implied_beta(0.09, 0.25),
        "b_cpslo": (implied_beta(1.6, 0.25), implied_beta(0.4, 0.25)),
        "b_2_7": max(implied_beta(x, 0.25) for x in (2.0, 7.0)) / b_res - 1,
        "b_50": implied_beta(50.0, 0.25) / b_res - 1,
        "sqrt10": math.sqrt(10),
        "cpslo_p": cpslo_coupling()["p"], "cpslo_v": cpslo_coupling()["v"],
        "cpslo_r": cpslo_coupling()["ratio"], "cpslo_tb": cpslo_coupling()["tb"],
        "cpslo_depth": cpslo_coupling()["depth"],
        "cpslo_lz": dist("nrol-179", "SB", "CPSLO", lz_of("nrol-179")),
        "sweep": ascent_table()["v"],
    }
    for b in (2000, 1000, 500, 270, 150):
        out[f"st{b}"] = (st(b, 0.25), st(b, 0.40))
    for b in (2000, 1000, 500):
        out[f"mv{b}"] = (mv(b, 0.25), mv(b, 0.40))
    return out


def compute_sensors() -> dict:
    from obspy.signal.spectral_estimation import get_nhnm, get_nlnm
    from scipy import signal
    # CI.SQC EHZ (L-4C) poles from SCEDC's StationXML, requested 2026-12-01 (not in the repo)
    p_sqc = complex(-5.0265, 3.76987)
    geo = chan("fh-stp-2", "1R", "FIREP", "EHZ")
    f0g, zg = pole_pair(geo)
    gatr = chan("sda-t1tl-a", "CI", "GATR", "HHZ")
    f0b, zb = pole_pair(gatr)
    bbs = [("sda-t1tl-a", "CI", "LCP"), ("fh-roman", "N4", "656A"), ("sda-t1tl-a", "CI", "GATR"),
           ("sda-t1tl-a", "SB", "VAFB2"), ("sda-t1tl-a", "CI", "LOC"), ("sda-t1tl-a", "SB", "CPSLO"),
           ("sda-t1tl-a", "BK", "PABC")]
    bb_T = [1 / pole_pair(chan(sl, n, s, "HHZ"))[0] for sl, n, s in bbs]
    dwpf_bh = chan("crew-12", "IU", "DWPF", "BHZ")
    fine = np.logspace(-4, 2, 6001)
    corner = {}
    for tag, (sl, n, s) in {"cpslo": ("nrol-179", "SB", "CPSLO"), "dwpf": ("crew-12", "IU", "DWPF"),
                            "n060": ("crew-12", "N4", "060A"), "n656": ("crew-12", "N4", "656A")}.items():
        m = chan(sl, n, s, "HDF" if n == "SB" else "BDF")
        corner[tag] = sf.corners(m["response"], fine, amp_rel(m, fine))[0]
    cps = chan("nrol-179", "SB", "CPSLO", "HDF")
    f_flat = np.logspace(-1, np.log10(40.0), 400)
    n4 = chan("crew-12", "N4", "060A", "BDF")
    n4_pole = min((abs(complex(*p)) for st in n4["response"]["stages"] for p in st["poles"]), key=abs)
    loc = chan("sda-t1tl-a", "CI", "LOC", "HHZ")
    days = {s: json.loads((sf.DAY_SAMPLES / s / "stations.json").read_text(encoding="utf-8"))["channels"][0]
            for s in ("sda-t1tl-a", "fh-roman")}
    # Butterworth ringing: 4-pole band-pass (SciPy iirfilter N = 4), 100 samples/s, envelope
    # above 10 % of its maximum
    fs = 100.0
    ring = {}
    for band, n_pts in (((1.0, 10.0), 2000), ((0.05, 1.0), 20000)):
        sos = signal.iirfilter(4, band, btype="band", ftype="butter", fs=fs, output="sos")
        imp = np.zeros(n_pts)
        i0 = n_pts // 10
        imp[i0] = 1.0
        env = np.abs(signal.hilbert(signal.sosfilt(sos, imp)))
        pk = int(np.argmax(env))
        ring[band] = dict(delay=(pk - i0) / fs,
                          after=np.flatnonzero(env[pk:] > 0.1 * env.max())[-1] / fs)
        if band == (1.0, 10.0):
            env2 = np.abs(signal.hilbert(signal.sosfiltfilt(sos, imp)))
            idx = np.flatnonzero(env2 > 0.1 * env2.max())
            ring["zp"] = ((idx[0] - i0) / fs, (idx[-1] - i0) / fs)
    # Peterson's models: acceleration PSD (dB) to velocity PSD, RMS over 1-10 Hz
    nm = {}
    for name, fn in (("nlnm", get_nlnm), ("nhnm", get_nhnm)):
        per, db = fn()
        f = 1 / per
        o = np.argsort(f)
        f, db = f[o], db[o]
        pv = 10 ** (db / 10) / (2 * np.pi * f) ** 2
        ff = np.logspace(0, 1, 400)
        pvi = 10 ** np.interp(np.log10(ff), np.log10(f), np.log10(pv))
        m = (f > 0.03) & (f < 1)
        nm[name] = (np.sqrt(np.trapezoid(pvi, ff)), float(f[m][np.argmax(db[m])]))
    noise = loc_noise()
    lz = lz_of("sda-t1tl-a")
    d_loc_lz = dist("sda-t1tl-a", "CI", "LOC", lz)
    # the Launch Explorer's spectrogram window at 75-150 samples/s (detail-view.js)
    js = (ROOT / "docs" / "app" / "js" / "launch-explorer" / "detail-view.js").read_text(encoding="utf-8")
    m_nfft = re.search(r"sr\s*>=\s*75\s*\?\s*(\d+)", js)
    if not m_nfft:
        raise ValueError("spectrogram nfft not found in launch-explorer/detail-view.js")
    nfft = int(m_nfft.group(1))
    return {
        "short_bb": 1 / f0b, "short_sp": (abs(p_sqc) / (2 * math.pi), f0g),
        "dwpf_depth": dwpf_bh["depthM"], "nfft": nfft,
        "sqc_f0": abs(p_sqc) / (2 * math.pi), "sqc_z": -p_sqc.real / abs(p_sqc),
        "at_f0": float(seis_amp(1.0, 1.0, 0.7)),
        "decade": float(seis_amp(0.1, 1.0, 0.7) / seis_amp(0.01, 1.0, 0.7)),
        "geo_f0": f0g, "geo_z": zg, "geo_05": float(seis_amp(0.5, f0g, zg)),
        "bb_f0": f0b, "bb_T": 1 / f0b, "bb_z": zb,
        "bb_all": (min(bb_T), max(bb_T)), "dwpf_T": 1 / pole_pair(dwpf_bh)[0],
        "geo_f": f0g,
        "c_cpslo": corner["cpslo"], "c_dwpf": corner["dwpf"],
        "c_n4": (corner["n060"], corner["n656"]),
        "sr_loc": loc["sampleRate"], "sr_dwpf": dwpf_bh["sampleRate"], "sr_fire": geo["sampleRate"],
        "sr_cpslo": cps["sampleRate"], "sr_n060": n4["sampleRate"],
        "cpslo_003": 100 * float(amp_rel(cps, 0.03)[0]),
        "cpslo_flat": 100 * float(np.max(np.abs(amp_rel(cps, f_flat) - 1))),
        "n4_f": n4_pole / (2 * math.pi), "n4_T": 2 * math.pi / n4_pole,
        "S_cpslo": cps["sensitivity"], "count_cpslo": 1e6 / cps["sensitivity"],
        "S_loc": loc["sensitivity"], "count_loc": 1e9 / loc["sensitivity"],
        "geo_16": 1 / float(amp_rel(geo, 0.5)[0]),
        "nyq": 100.0 / 2,
        "day_loc": days["sda-t1tl-a"]["sampleRate"], "day_dwpf": days["fh-roman"]["sampleRate"],
        "ring_delay": ring[(1.0, 10.0)]["delay"], "ring_after": ring[(1.0, 10.0)]["after"],
        "ring_zp": ring["zp"], "ring_low": ring[(0.05, 1.0)]["after"],
        "spec_T": nfft / 100.0, "spec_df": 100.0 / nfft,
        "micro": (1 / 10.0, 1 / 3.0),
        "nm_peak": (nm["nlnm"][1], nm["nhnm"][1]),
        "nlnm_rms": nm["nlnm"][0] * 1e9, "nhnm_rms": nm["nhnm"][0] * 1e6,
        "day_db": noise["db"], "loc_micro": noise["fpeak"], "day_ratio": noise["ratio"],
        "spec_d": dist("sda-t1tl-a", "CI", "LOC", pad_of("sda-t1tl-a")),
        "spec_sound": dist("sda-t1tl-a", "CI", "LOC", pad_of("sda-t1tl-a")) / C_APP,
        "spec_boom": (t_landing("sda-t1tl-a") - 40 + d_loc_lz / C_APP) / 60,
    }


COMPUTE = {"index": compute_index, "sound": compute_sound, "rocket-source": compute_rocket_source,
           "atmosphere": compute_atmosphere, "sonic-booms": compute_sonic_booms,
           "ascent-booms": compute_ascent_booms, "air-to-ground": compute_air_to_ground,
           "sensors": compute_sensors}

# ============================================================================ page values
# THESE MUST MATCH THE PAGE TEXT (docs/science/<page>.md). When a page changes, change its rows.
# (key, label in the page's wording, value as the page states it, tolerance)
# Stated values: "94"; a range "54..74" (computed low and high ends match it); "in:55..60"
# (every computed value lies inside it, for "about 55 to 60"); a bound "<1" or "<=4"; a compass
# direction "dir:SW" (within the 8- or 16-point sector); anything else is text. Tolerance:
# None = half a unit in the last digit written (each end of a range separately); a number =
# absolute; "5%" = relative to the stated value.

PAGES = {
    "index": [
        ("c0", "speed of sound near the ground, 15 °C (m/s)", "340", None),
        ("lam1", "wavelength at 1 Hz (m)", "340", None),
        ("lam10", "wavelength at 10 Hz (m)", "34", None),
        ("L1", "1 Pa (dB re 20 µPa)", "94", None),
        ("W", "Falcon 9's sound power (MW)", "35", None),
        ("m1_t", "goes supersonic, model, all fall 2026 launches (s after liftoff)", "55..58", None),
        ("m1_h", "... km up", "7..8", None),
        ("cpslo_lz", "SB.CPSLO from LZ-4 (km)", "74", None),
        ("boom_pa", "booster boom at SB.CPSLO, peak |p| SDA T1TL-A / NROL-179 (Pa)", "1..2", 0.5),
        ("cape_app", "late Cape arrivals, apparent speed from the pad (km/s; Stage 0 times)", "0.16..0.29", None),
        ("micro", "ocean microseisms, periods 3-10 s (Hz)", "0.1..0.3", 0.05),
    ],
    "sound": [
        ("L1", "In short / rules of thumb: 1 Pa (dB)", "94", None),
        ("one_in", "1 Pa is one part in ... of 101 kPa", "100000", "3%"),
        ("loss1", "In short: absorption over 100 km at 1 Hz (dB)", "0.004", None),
        ("loss1k", "In short: ... at 1 kHz, 'about 400' (dB)", "400", 50),
        ("cpslo_lz", "SB.CPSLO from the landing zone (km)", "74", None),
        ("boom_max", "boom at SB.CPSLO, NROL-179, up to (Pa; boom-waveform, 0.1-40 Hz)", "2", None),
        ("ppm2", "2 Pa in parts per million of the ambient pressure", "20", None),
        ("L2", "L = 20 log10(2 / 20e-6) (dB, peak)", "100", None),
        ("x10", "ten times the pressure adds (dB)", "20", None),
        ("x2", "twice the pressure adds (dB)", "6", None),
        ("lam1", "λ at 1 Hz, 0.34 km/s (m)", "340", None),
        ("lam10", "λ at 10 Hz (m)", "34", None),
        ("thr_slope", "threshold 97 dB at 10 Hz to 109 dB at 5 Hz, 'roughly' (dB per octave)", "12", 1),
        ("spread2", "spreading: per doubling of distance (dB)", "6", None),
        ("spread100", "spreading: 1 to 100 km (dB)", "40", None),
        ("A", "A near sea level, 15 °C, 50 % RH (dB/(km Hz²))", "3.8e-5", None),
        ("rh20", "20 % humidity absorbs ... times as much (1 Hz)", "2.4", None),
        ("a10_A", "a(10 Hz) = 3.8e-5 x 10² (dB/km)", "0.0038", None),
        ("a10", "a(10 Hz), ISO 9613-1 (dB/km)", "0.0038", None),
        ("loss10", "... over 100 km (dB)", "0.38", None),
        ("lam_01", "table: λ at 0.1 Hz (km)", "3.4", None),
        ("lam_100", "table: λ at 100 Hz (m)", "3.4", None),
        ("lam_1k", "table: λ at 1000 Hz (cm)", "34", None),
        ("a01", "table: a(0.1 Hz) (dB/km)", "3.8e-7", None),
        ("a1", "table: a(1 Hz) (dB/km)", "3.8e-5", None),
        ("a10", "table: a(10 Hz) (dB/km)", "0.0038", None),
        ("a100", "table: a(100 Hz) (dB/km)", "0.33", None),
        ("a1k", "table: a(1000 Hz) (dB/km)", "4.2", None),
        ("l01", "table: loss over 100 km at 0.1 Hz (dB)", "0.00004", None),
        ("loss1", "table: ... at 1 Hz (dB)", "0.004", None),
        ("loss10", "table: ... at 10 Hz (dB)", "0.38", None),
        ("l100", "table: ... at 100 Hz (dB)", "33", None),
        ("loss1k", "table: ... at 1000 Hz (dB)", "420", 5),
        ("loss1k", "absorption figure: dot at 1000 Hz (dB)", "416", None),
        ("infra_max", "absorption caption: loss over 100 km across the infrasound band, to 20 Hz (dB)", "<2", None),
        ("L_micro", "levels: microbaroms 0.01-0.1 Pa (dB)", "54..74", None),
        ("dwpf", "IU.DWPF from the pad (km)", "98", None),
        ("L_wind", "levels: wind noise 0.6 Pa (dB)", "90", None),
        ("L2", "levels: booster boom up to 2 Pa (dB)", "100", None),
        ("L_asc_most", "levels: ascent booms, most below 24 Pa (0.5 psf) (dB)", "122", None),
        ("L_asc_max", "levels: ... up to 91 Pa (1.90 psf) (dB)", "133", None),
        ("L_stp2", "levels: STP-2 side boosters 45-57 Pa (dB)", "127..129", None),
        ("L_sao_launch", "levels: SAOCOM 1A launch 45 Pa (dB)", "127", None),
        ("L_sao_boom", "levels: SAOCOM 1A landing boom 130 Pa (dB)", "136", None),
        ("L_sarah_launch", "levels: SARah-1 launch 1652 Pa (dB)", "158", None),
        ("L_sarah_boom", "levels: SARah-1 landing boom 345 Pa (dB)", "145", None),
        ("L_amb", "levels: ambient 101,325 Pa (dB)", "194", None),
    ],
    "rocket-source": [
        ("half_short", "In short: the exhaust's power (GW)", "12", None),
        ("eta_short", "In short: 0.3 % of it (MW)", "35", None),
        ("LW_short", "In short: sound power level (dB re 1 pW)", "195", None),
        ("m1_short_t", "In short: Mach 1, model (s after liftoff)", "55..58", None),
        ("m1_short_h", "In short: ... km up", "7..8", None),
        ("F", "F: nine Merlins of 845 kN (MN)", "7.6", None),
        ("half", "½ F v_e, v_e = 3092 m/s (GW)", "11.8", None),
        ("mdot", "F / v_e (t of propellant per s)", "2.5", None),
        ("W", "W = 0.003 x 11.8 GW (MW)", "35", None),
        ("LW", "L_W = 10 log10(3.5e7 / 1e-12) (dB)", "195.4", None),
        ("LW034", "L_W with the measured η = 0.34 % ('Measured: 196 dB') (dB)", "196", None),
        ("D", "√9 x 0.92 m (m)", "2.76", None),
        ("fpeak", "f_peak = 0.02 x 3092 / 2.76 (Hz)", "22", None),
        ("St21", "St implied by 21 Hz (Mathews: 0.019)", "0.019", None),
        ("s_m1_t", "table, SDA T1TL-A: Mach 1 (s)", "55", None),
        ("s_m1_h", "... altitude (km)", "7.3", None),
        ("s_m1_v", "... speed (m/s)", "311", None),
        ("l_m1_t", "table, Starlink 15-25: Mach 1 (s)", "58", None),
        ("l_m1_h", "... altitude (km)", "7.6", None),
        ("l_m1_v", "... speed (m/s)", "310", None),
        ("s_q_t", "table, SDA: Max-Q, LL2 (s)", "64", None),
        ("s_q_h", "... model altitude then (km)", "10", None),
        ("s_q_m", "... model Mach then", "1.2", None),
        ("l_q_t", "table, Starlink: Max-Q, LL2 (s)", "68", None),
        ("l_q_h", "... model altitude then (km)", "11", None),
        ("l_q_m", "... model Mach then", "1.3", None),
        ("s_meco_t", "table, SDA: MECO, LL2 (s)", "134", None),
        ("s_meco_h", "... model altitude (km)", "63", None),
        ("s_meco_v", "... model speed (m/s)", "1550", 5),
        ("s_meco_m", "... model Mach", "5.0", None),
        ("l_meco_t", "table, Starlink: MECO, LL2 (s)", "146", None),
        ("l_meco_h", "... model altitude (km)", "66", None),
        ("l_meco_v", "... model speed (m/s)", "1900", 5),
        ("l_meco_m", "... model Mach", "6.2", None),
        ("s_sep", "table, SDA: stage separation, LL2 (s)", "138", None),
        ("l_sep", "table, Starlink: stage separation (s)", "149", None),
        ("s_ses", "table, SDA: second-stage ignition (s)", "145", None),
        ("l_ses", "table, Starlink: second-stage ignition (s)", "156", None),
        ("s_bb", "table, SDA: boostback burn (s)", "151..204", None),
        ("s_entry", "table, SDA: entry burn (s)", "369..381", None),
        ("l_entry", "table, Starlink: entry burn (s)", "361..384", None),
        ("s_lb", "table, SDA: landing burn (s)", "435", None),
        ("l_lb", "table, Starlink: landing burn (s)", "480", None),
        ("s_land", "table, SDA: landing (s)", "439", None),
        ("l_land", "table, Starlink: landing (s)", "503", None),
        ("fig_q_t", "flight-profile caption: Mach 1 and model Max-Q (s)", "55..61", None),
        ("fig_q_h", "... (km)", "7..8", None),
        ("q_offset", "... LL2 puts Max-Q ... s later (the table's two launches)", "in:6..10", None),
        ("gatr", "CI.GATR from SLC-4E (km)", "13.3", None),
        ("alt60", "model rocket at t_e = 60 s: altitude (km)", "9.1", None),
        ("r60", "... distance to CI.GATR (km)", "15.0", None),
        ("ta60", "t_a = 60 + 15.0 / 0.34 (s)", "104", None),
        ("stage1", "first stage's 134 s at CI.GATR fill ... of record (min; path-mean c)", "5", None),
        ("mach85", "near T+85 s, 'about Mach 2'", "2", 0.25),
        ("stretch", "stretch factor 1 + v_r/c near T+85 s at CI.GATR (path-mean c)", "2.4", None),
        ("f20", "20 Hz arrives as (Hz)", "8", None),
        ("onset", "onset: sound from the pad at 0.34 km/s, 13 km (s)", "40", 1),
        ("onset_delay", "onset on or up to about 45 s after that line (s; Stage 0, 1-10 Hz, 13-41 km)", "in:0..45", 5),
        ("peak_te", "peak sound left the rocket (s; Stage 0 peaks, path-mean c; to 5 s)", "40..65", 2.5),
        ("peak_h", "... km up", "4..10", None),
        ("dir_h", "64° from a vertical exhaust axis to stations 13-16 km away: height (km)", "6.5..8", None),
        ("spread_r", "rocket's distance from CI.GATR, Mach 1 to MECO (km)", "15..65", 2.5),
        ("spread_db", "spherical spreading alone, CI.GATR and CI.LOC (dB/min)", "3..3.6", None),
        ("env_slope", "decay at SDA T1TL-A (dB/min; text)", "3.5..5.9", None),
        ("ends", "rumble ends (min after liftoff; launch-envelope figure)", "6..7", None),
        ("c_hm", "average (harmonic-mean) c below 63 km, US Standard Atmosphere (km/s)", "0.31", None),
        ("end_ta", "MECO sound reaches the stations with an observed end (min)", "5.7..6.4", None),
        ("end_gap", "... before the observed ends, 'up to about half a minute' (s)", "in:0..30", 5),
        ("env_d", "envelope figure: five seismometers from SLC-4E (km)", "13..41", None),
        ("env_slope", "envelope figure: fitted decay (dB/min)", "3.5..5.9", None),
        ("env_end", "envelope figure: end of the rumble (min)", "6.2..7.0", None),
        ("env_boom", "envelope figure: boom markers (min)", "7.3..8.7", None),
    ],
    "atmosphere": [
        ("c0", "c at 15 °C, 288.15 K (m/s)", "340", None),
        ("c_strat", "c at the stratopause, 270.65 K (m/s)", "330", None),
        ("strat_h", "stratopause, geometric height (km)", "47..51", None),
        ("T11", "temperature at about 11 km (K)", "217", None),
        ("c11", "c there (m/s)", "295", None),
        ("T_meso", "temperature near 86-91 km (K)", "187", None),
        ("T110", "temperature at 110 km (K)", "240", None),
        ("T120", "temperature at 120 km (K)", "360", None),
        ("z_cross", "c passes its ground value near (km)", "114", None),
        ("u_max", "illustrative wind at the downwind c_eff maximum (m/s)", "38", None),
        ("z_max", "... height (km)", "51", None),
        ("c_max", "... c there (m/s)", "330", None),
        ("ceff_dn", "c_eff downwind (m/s)", "368", None),
        ("ceff_up", "c_eff upwind (m/s)", "292", None),
        ("duct", "profile alt text: downwind c_eff above its ground value 'near' (km)", "40..63", 2.5),
        ("snell20", "a 20° ray turns where c_eff = 340 / cos 20° (m/s)", "362", None),
        ("theta_max", "rays caption: stratospheric returns below (deg)", "22", None),
        ("deficit", "c at the stratopause short of the ground's (m/s)", "10.5", None),
        ("c30", "c_eff,0 on a 30 °C day (m/s)", "349", None),
        ("wind30", "wind needed then (m/s)", "19", None),
        ("r_elev", "rays caption: elevations (deg)", "1..49", None),
        ("r_s_elev", "rays caption: stratospheric rays up to (deg; ray grid)", "22", None),
        ("r_s_first", "rays caption: first stratospheric return, downwind (km)", "214", None),
        ("r_s_cel", "... celerities (km/s)", "0.29..0.30", None),
        ("r_s_apex", "rays alt text: low-angle rays arch to about (km)", "45..50", 3),
        ("r_t_first", "rays caption: first thermospheric return, downwind (km)", "343", None),
        ("r_t_cel", "... celerities (km/s)", "0.26..0.28", None),
        ("r_t_apex", "rays alt text: steeper rays arch to (km; alt text, rounded)", "120..150", 2),
        ("r_u_strat", "rays caption: stratospheric returns upwind", "none", None),
        ("r_u_first", "rays caption: first upwind (thermospheric) return (km)", "307", None),
        ("r_u_cel", "... celerities (km/s)", "0.23..0.26", None),
        ("r_u_apex_min", "rays alt text: upwind rays all turn above (km)", "114", None),
        ("shadow", "In short: shadow zone of about (km)", "200", 25),
        ("c_tropo", "sound near the tropopause (m/s)", "295", None),
        ("r_cel1", "first stratospheric return: celerity (km/s)", "0.291", None),
        ("r_t1", "214 / 0.291 (s)", "735", None),
        ("r_t1_min", "... (min)", "12.3", None),
        ("dwpf_d", "IU.DWPF from LC-39A (km)", "98", None),
        ("dwpf_dir", "... direction", "dir:SW", None),
        ("n060_d", "N4.060A from LC-39A (km)", "176", None),
        ("n060_dir", "... direction", "dir:S", None),
        ("n656_d", "N4.656A from LC-39A (km)", "206", None),
        ("n656_dir", "... direction", "dir:WNW", None),
        ("cape_app", "largest arrivals' apparent speeds (km/s; Stage 0's times and these distances)", "0.16..0.29", None),
        ("h130", "example: model (droneship) at 130 s, height (km)", "49", None),
        ("x130", "... downrange (km)", "34", None),
        ("D130", "98 + 34 (km)", "132", None),
        ("travel", "(98 + 34) / 0.29 (s)", "455", None),
        ("ta130", "130 + 455 (s)", "585", None),
        ("ta130_min", "... (min)", "9.8", None),
        ("app130", "98 / 585 (km/s)", "0.17", None),
        ("h100", "example at 100 s: height (km)", "26", None),
        ("x100", "... downrange (km)", "12", None),
        ("ta100_min", "... arrives at (min)", "8.0", None),
    ],
    "sonic-booms": [
        ("air_pa", "In short: airplanes about 50 to 150 Pa (SP-622: 1 to 3 psf)", "50..150", "10%"),
        ("air_tau", "In short: ... over 0.1 to 0.2 s (Carlson samples 1 and 2: τ, s)", "in:0.1..0.2", None),
        ("rise_h", "rise time for aircraft 50 000 to 60 000 ft up (km)", "15..18", None),
        ("mu2", "Mach angle at Mach 2 (deg)", "30", None),
        ("dp1", "Carlson's first example (his 32.7 m, 14 480 m): Δp (Pa)", "74", None),
        ("tau1", "... τ (s)", "0.17", None),
        ("dp1r", "... Δp with the page's rounded 33 m and 14.5 km (Pa)", "74", 1),
        ("concorde", "Concorde 1.94 psf (Pa)", "93", None),
        ("concorde_h", "... 52 000 ft (km)", "16", None),
        ("twice", "twice as far: 2^(-3/4)", "0.59", None),
        ("dp3", "Carlson's Saturn V (sample 3, h_e 50.2 km): Δp (Pa)", "184", None),
        ("tau3", "... τ (s)", "3.9", None),
        ("carpet", "carpet width per height: 1 mile per 1000 ft ('about five')", "5", None),
        ("h159", "52 200 ft (km)", "15.9", None),
        ("cut34", "cutoff 21 miles (km)", "34", None),
        ("c186", "c at 18.6 km (m/s)", "295", None),
        ("Mc", "M_c = c_g / c_v at 18.6 km", "1.15", None),
        ("pad_lz", "pad and LZ-4 apart (km)", "0.4", None),
        ("seis", "seismic stations within 70 km, from the pad (km)", "13..59", None),
        ("cpslo_lz", "SB.CPSLO from LZ-4 (km)", "74", None),
        ("pulses", "SB.CPSLO pulses, peak |p| SDA T1TL-A / NROL-179 (Pa)", "1..2", None),
        ("n_dp", "boom-waveform caption: clearest N-wave Δp (Pa)", "1.2", None),
        ("n_tau", "... τ (s)", "0.41", None),
        ("sda_round", "... SDA T1TL-A, rounded wave of about (Pa)", "1", None),
        ("pred74", "r^(-3/4) from 130 Pa at 8 km to 74 km, 'about' (Pa)", "25", 1),
        ("factor", "... factor over the measured 1 to 2 Pa", "12..25", None),
        ("lead", "boom marker lead (config.js boomLeadSec, s)", "40", None),
        ("speed", "boom marker speed (config.js boomSpeed, km/s)", "0.34", None),
        ("assumed", "assumed landing (config.js assumedLandingSec, s)", "450", None),
        ("d_loc", "CI.LOC from LZ-4 (km)", "16.7", None),
        ("t_land", "SDA T1TL-A landing (s after liftoff)", "439", None),
        ("marker", "t_boom at CI.LOC (s)", "448", None),
        ("crew12", "Crew-12 pressure sensors from LZ-40 (km)", "98..211", None),
        ("stp2_pad", "STP-2 pad seismometers 1R.FIREP, 1R.TANKP from LC-39A (km)", "7..11", None),
        ("stp2_dwpf", "IU.DWPF from LC-39A (km)", "98", None),
        ("nrol_km", "NROL-136: stations with the direct boom, from LZ-4 (km)", "157..164", None),
        ("nrol_early", "... boom up to ... s before the marker ('a minute')", "60", 10),
        ("tens", "STP-2 at IU.DWPF over SB.CPSLO: tens of times", "in:10..99", None),
    ],
    "ascent-booms": [
        ("m1_t", "In short: supersonic 'about a minute after liftoff' (s)", "60", 6),
        ("m1_h", "... km up", "7..8", None),
        ("d_mach1_t", "table, droneship (USSF-432): Mach 1 (s)", "58", None),
        ("d_mach1_h", "... height (km)", "7.6", None),
        ("d_mach1_m", "... Mach", "1.0", None),
        ("d_mach1_g", "... γ (deg)", "73", None),
        ("d_mach1_d", "... δ", "up", None),
        ("first_d", "table: first downward ray, every droneship launch (s)", "86", None),
        ("d_86_h", "T+86 s: height (km)", "18", None),
        ("d_86_m", "... Mach", "1.9", None),
        ("d_86_g", "... γ (deg)", "58", None),
        ("d_86_d", "... δ (deg)", "0", None),
        ("d_106_h", "T+106 s: height (km)", "29", None),
        ("d_106_m", "... Mach", "2.9", None),
        ("d_106_g", "... γ (deg)", "49", None),
        ("d_106_d", "... δ (deg)", "21", None),
        ("d_120_h", "T+120 s: height (km)", "40", None),
        ("d_120_m", "... Mach", "3.7", None),
        ("d_120_g", "... γ (deg)", "45", None),
        ("d_120_d", "... δ (deg)", "30", None),
        ("d_meco_t", "MECO (s)", "146", None),
        ("d_meco_h", "... height (km)", "66", None),
        ("d_meco_m", "... Mach", "6.2", None),
        ("d_meco_g", "... γ (deg)", "39", None),
        ("d_meco_d", "... δ (deg)", "42", None),
        ("s_mach1_t", "table, LZ-4 (SDA T1TL-A): Mach 1 (s)", "54.5", None),
        ("s_mach1_h", "... height (km)", "7.3", None),
        ("s_mach1_m", "... Mach", "1.0", None),
        ("s_mach1_g", "... γ (deg)", "78", None),
        ("s_mach1_d", "... δ", "up", None),
        ("first_s", "table: first downward ray, every LZ-4 launch (s)", "94", None),
        ("s_94_h", "T+94 s: height (km)", "24", None),
        ("s_94_m", "... Mach", "2.3", None),
        ("s_94_g", "... γ (deg)", "65", None),
        ("s_94_d", "... δ (deg)", "0", None),
        ("s_meco_t", "MECO (s)", "134", None),
        ("s_meco_h", "... height (km)", "63", None),
        ("s_meco_m", "... Mach", "5.0", None),
        ("s_meco_g", "... γ (deg)", "62", None),
        ("s_meco_d", "... δ (deg)", "16", None),
        ("g106", "worked: γ at 106 s (deg)", "49", None),
        ("m106", "... Mach", "2.9", None),
        ("mu106", "... μ (deg)", "20", None),
        ("dl106", "... δ (deg)", "21", None),
        ("h106", "... source height (km)", "29", None),
        ("cs", "c_s there, US Standard Atmosphere (m/s)", "301", None),
        ("inv", "301 / cos 21° (m/s)", "322", None),
        ("z_turn", "the ray turns back up ... above the sea (km)", "4.6", None),
        ("tail", "tailwind needed, 'about' (m/s)", "20", 3),
        ("psf190", "1.90 psf (Pa)", "91", None),
        ("psf05", "0.5 psf (Pa)", "24", None),
        ("wgr_t0", "USSF-432 liftoff (UTC)", "00:48:42", None),
        ("wgr_onset", "CI.WGR ascent-boom onset (s after liftoff)", "472", None),
        ("wgr_link", "Day Viewer link t = liftoff + onset (UTC)", "00:56:34", None),
        ("wgr_km", "CI.WGR from the pad (km)", "123", None),
        ("azim", "track azimuths in fall 2026 (deg; trajectories.json)", "158..192", None),
        ("carpet", "model windless carpets downrange (km)", "92..205", None),
        ("lz4_carpet", "LZ-4 launches: windless carpet rays", "0", None),
        ("tab_n", "table: Falcon 9 launches, 09-02 to 09-17 / 09-20 to 11-30", "4..15", None),
        ("tab_seen", "... with the ascent boom on the mainland", "0..14", None),
        ("tab_no_boom", "... the launch without it", "09-26", None),
        ("tab_stations", "... stations", "7..24", None),
        # 79-164 km and 5.8-10.5 min are quoted from research-booms-fall2026.md; the data give
        # 79.x-163.4 km and 5.75-10.5 min, so allow the report's rounding.
        ("tab_km", "... distance from the pad (km; also In short, index)", "79..164", 1),
        ("tab_onset", "... arrival after liftoff (min)", "5.8..10.5", 0.1),
        ("tab_az", "... sweep from (deg)", "254..271", None),
        # The page says "mostly 0.33-0.37": Transporter 18 (10-01) fits 0.47 +- 0.07.
        ("tab_v", "... apparent speed, plane-wave fits, mostly (km/s)", "in:0.33..0.37", 0.11),
        ("tab_rms", "... fit errors up to (s; RMS)", "in:0..8", None),
        ("tab_u_early", "... mean zonal wind 25-32 km, 09-02 to 09-17 (m/s)", "-12..-8", None),
        ("tab_u_boom", "... at the launches with the boom and a sounding to 31 km (m/s)", "+2..+29", None),
        ("tab_u_noboom", "... 09-26, no boom (m/s)", "-3", None),
        ("nrol_landing", "NROL-136: LL2 landing (s after liftoff)", "454", None),
        ("nrol_t_src", "... flyback boom leaves LZ-4 at landing - 40 s (s)", "414", None),
        ("nrol_n", "... stations with the late arrival", "5", None),
        ("nrol_km", "... their distance from LZ-4 (km)", "157..164", None),
        ("nrol_delay", "... late arrival after the flyback boom, 'about 2 min' (min)", "2", 0.3),
        ("nrol_v_lz", "... average speed if it left LZ-4 at landing - 40 s (km/s)", "0.295..0.302", None),
        ("nrol_v_dir", "... timed from the direct boom, taken to travel at 0.34 km/s (km/s)", "0.27..0.28", None),
        ("nrol_early", "... the direct boom came up to ... s before the 0.34 km/s line", "60", 10),
        ("nrol_thermo", "... thermospheric return at 0.22-0.26 km/s comes ... min later", "1..3", None),
        ("nrol_fast", "... at 0.28 km/s, within (s)", "<=60", None),
    ],
    "air-to-ground": [
        ("short_rock", "In short: about 0.1 µm/s per Pa on rock (β 1000 m/s)", "0.1", 0.05),
        ("short_soft", "In short: 0.5 on soft rock (β 500 m/s)", "0.5", None),
        ("capp90", "c_app skimming the ground (km/s)", "0.34", None),
        ("capp20", "c_app 20° from the vertical (km/s)", "1.0", None),
        ("sweep", "ascent booms swept mostly at (km/s; D4's plane-wave fits; 10-01: 0.47)", "in:0.33..0.37", 0.11),
        ("lam1", "λ at 1 Hz (m)", "340", None),
        ("lam10", "λ at 10 Hz (m)", "34", None),
        ("dep1", "depth factor at λ/2π, ν = 0.25 (%)", "61", None),
        ("deplam", "... at λ (%)", "1", None),
        ("top", "1-10 Hz waves feel the top ... m (λ/2π)", "5..50", "10%"),
        ("G", "G = ρβ² (GPa)", "2.0", None),
        ("vzp", "v_z/p (m/s per Pa)", "1.3e-7", None),
        ("vzp_um", "... (µm/s per Pa)", "0.13", None),
        ("st2000", "table: quasi-static, β 2000, ν .25/.40", "0.032..0.026", None),
        ("mv2000", "table: moving load, β 2000", "0.033..0.026", None),
        ("st1000", "table: quasi-static, β 1000", "0.13..0.10", None),
        ("mv1000", "table: moving load, β 1000", "0.14..0.11", None),
        ("st500", "table: quasi-static, β 500", "0.51..0.41", None),
        ("mv500", "table: moving load, β 500", "0.87..0.67", None),
        ("st270", "table: quasi-static, β 270", "1.7..1.4", None),
        ("st150", "table: quasi-static, β 150", "5.7..4.5", None),
        ("quarter", "rock of 2600-2700 kg/m³: 'a quarter less'", "0.25", 0.03),
        ("mvx1000", "moving load over quasi-static at β 1000, ν 0.25 (% larger)", "10", 1),
        ("mvx500", "... at β 500 (% larger)", "70", 1),
        ("cR", "c_R / β, ν = 0.25", "0.92", None),
        ("res25", "resonance for c_app 340 m/s: β, ν = 0.25 (m/s)", "370", None),
        ("res40", "... ν = 0.40 (m/s)", "361", None),
        ("res_both", "compliance alt text: sharp peak near (m/s)", "365", 5),
        ("b009", "β for 0.09 µm/s per Pa, 'about' (m/s)", "1200", 50),
        ("b_cpslo", "β for SB.CPSLO's 0.4 to 1.6 (m/s)", "440..640", 5),
        ("b_2_7", "β for 2 to 7: within ... of resonance (fraction)", "<=0.15", None),
        ("b_50", "β for 50: 'resonance itself' (fraction above)", "<0.01", None),
        ("sqrt10", "ten times the coupling: β ... times slower (√10)", "3", None),
        ("dwpf_depth", "IU.DWPF seismometer depth (m)", "162", None),
        ("cpslo_lz", "cpslo-air-ground caption: SB.CPSLO from LZ-4 (km)", "74", None),
        ("cpslo_tb", "... boom about ... s after liftoff", "640", 5),
        ("cpslo_depth", "... HHZ depth (m)", "2.5", None),
        ("cpslo_p", "... peak pressure (Pa)", "1.74", None),
        ("cpslo_v", "... peak ground velocity (µm/s)", "1.49", None),
        ("cpslo_r", "... ratio (µm/s per Pa)", "0.85", None),
    ],
    "sensors": [
        ("short_bb", "In short: broadband corner (s)", "120", 2),
        ("short_sp", "In short: short-period and geophone corners (Hz)", "1..2", None),
        ("sqc_f0", "CI.SQC L-4C f0 from its poles (Hz)", "1.0", None),
        ("sqc_z", "... ζ", "0.80", None),
        ("at_f0", "|ż/u̇| at f0 for ζ = 0.7", "0.71", None),
        ("decade", "below f0 it falls ... times per decade", "100", 1),
        ("geo_z", "2 Hz geophone 1R.FIREP: ζ", "0.70", None),
        ("geo_05", "... |ż/u̇| at 0.5 Hz", "0.06", None),
        ("bb_f0", "broadband poles -0.037 ± 0.037i: corner (Hz)", "0.0083", None),
        ("bb_T", "... (s)", "120", None),
        ("bb_z", "... ζ", "0.71", None),
        ("bb_all", "table: broadbands' corner periods (s)", "120", 2),
        ("dwpf_depth", "table: IU.DWPF very broadband, depth (m)", "162", None),
        ("dwpf_T", "table: IU.DWPF STS-6A (s)", "360", 5),
        ("geo_f", "table: 1R geophone (Hz)", "2", None),
        ("c_cpslo", "table: SB.CPSLO infrasound -3 dB corner (Hz)", "0.03", None),
        ("c_dwpf", "table: IU.DWPF infrasound (Hz)", "0.03", None),
        ("c_n4", "table: N4.060A, N4.656A infrasound (Hz)", "0.007", None),
        ("cpslo_003", "SB.CPSLO response at 0.03 Hz (%)", "71", None),
        ("cpslo_flat", "... largest departure from flat, 0.1-40 Hz (%)", "<=4", None),
        ("n4_f", "N4 sensors' corner (Hz)", "0.0067", None),
        ("n4_T", "... (s)", "150", None),
        ("sr_loc", "channel table: CI.LOC (samples/s)", "100", None),
        ("sr_dwpf", "... IU.DWPF", "40", None),
        ("sr_fire", "... 1R.FIREP", "200", None),
        ("sr_cpslo", "... SB.CPSLO", "100", None),
        ("sr_n060", "... N4.060A", "40", None),
        ("S_cpslo", "SB.CPSLO HDF counts per Pa", "12122", None),
        ("count_cpslo", "... one count (µPa)", "82", None),
        ("S_loc", "CI.LOC HHZ counts per m/s", "3.15e8", None),
        ("count_loc", "... one count (nm/s)", "3.2", None),
        ("geo_16", "2 Hz geophone reads ... times too small at 0.5 Hz (full response)", "16", None),
        ("nyq", "Nyquist at 100 samples/s (Hz)", "50", None),
        ("day_loc", "day sample: CI.LOC (samples/s)", "25", None),
        ("day_dwpf", "day sample: IU.DWPF (samples/s)", "20", None),
        ("ring_delay", "1-10 Hz causal: impulse peaks ... late (s)", "0.07", None),
        ("ring_after", "... lasts about (s)", "0.4", None),
        ("ring_zp", "... zero-phase: on either side (s)", "-0.2..0.2", None),
        ("ring_low", "0.05-1 Hz rings for about (s)", "3", None),
        ("nfft", "Launch Explorer window at 100 samples/s (detail-view.js)", "512", None),
        ("spec_T", "512 samples at 100 samples/s: T (s)", "5.12", None),
        ("spec_df", "... Δf (Hz)", "0.20", None),
        ("spec_d", "spectrogram caption: CI.LOC from the pad (km)", "16", None),
        ("spec_sound", "... sound from the pad, 'about' (s)", "50", 5),
        ("spec_boom", "... boom marker 'near' (min; caption)", "7.5", None),
        ("spec_boom", "spectrogram alt text: boom marker 'near' (min)", "7.5", None),
        ("micro", "microseism periods 3 to 10 s (Hz)", "0.1..0.3", 0.05),
        ("nm_peak", "NLNM and NHNM peak (Hz)", "0.2", 0.025),
        ("nlnm_rms", "NLNM RMS velocity, 1-10 Hz (nm/s)", "0.6", None),
        ("nhnm_rms", "NHNM RMS velocity, 1-10 Hz (µm/s)", "1.1", None),
        ("loc_micro", "noise-spectra caption: microseism peak near (Hz)", "0.2", 0.05),
        ("day_db", "... morning louder above 1 Hz (dB, 2-10 Hz)", "10..20", 2),
        ("day_ratio", "CI.LOC shakes 'about 3 to 4 times' more by day (noise figure's hours, 1-10 Hz RMS)", "in:3..4", None),
    ],
}


# ============================================================================ comparing

COMPASS = {n: 22.5 * i for i, n in enumerate(
    "N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split())}


def half_unit(txt: str) -> float:
    """Half a unit in the last digit written: '0.38' -> 0.005, '94' -> 0.5, '3.8e-5' -> 5e-7."""
    t = txt.strip().lower().lstrip("+-")
    mant, _, exp = t.partition("e")
    dec = len(mant.split(".")[1]) if "." in mant else 0
    return 0.5 * 10.0 ** ((int(exp) if exp else 0) - dec)


def tol_for(txt: str, tol) -> float:
    if tol is None:
        return half_unit(txt)
    if isinstance(tol, str) and tol.endswith("%"):
        return abs(float(txt)) * float(tol[:-1]) / 100.0
    return float(tol)


def compare(computed, stated: str, tol) -> bool:
    eps = 1e-9
    if stated.startswith("in:"):  # every computed value inside the stated range
        lo, hi = stated[3:].split("..")
        vals = computed if isinstance(computed, tuple) else (computed,)
        return all(float(lo) - tol_for(lo, tol) - eps <= v <= float(hi) + tol_for(hi, tol) + eps
                   for v in vals)
    if stated.startswith("dir:"):
        name = stated[4:]
        half = 22.5 if len(name) <= 2 else 11.25
        return abs((float(computed) - COMPASS[name] + 180) % 360 - 180) <= half
    for op in ("<=", ">=", "<", ">"):
        if stated.startswith(op):
            lim = float(stated[len(op):])
            vals = computed if isinstance(computed, tuple) else (computed,)
            return all({"<=": v <= lim + eps, ">=": v >= lim - eps,
                        "<": v < lim, ">": v > lim}[op] for v in vals)
    if ".." in stated:
        lo, hi = stated.split("..")
        if not isinstance(computed, tuple):
            return float(lo) - tol_for(lo, tol) - eps <= computed <= float(hi) + tol_for(hi, tol) + eps
        return (abs(computed[0] - float(lo)) <= tol_for(lo, tol) + eps
                and abs(computed[1] - float(hi)) <= tol_for(hi, tol) + eps)
    try:
        val = float(stated)
    except ValueError:
        return str(computed).strip().lower() == stated.strip().lower()
    if isinstance(computed, str):
        return False
    vals = computed if isinstance(computed, tuple) else (computed,)
    return all(abs(v - val) <= tol_for(stated, tol) + eps for v in vals)


def fmt(v, stated: str = "") -> str:
    if isinstance(v, str):
        return v
    if isinstance(v, tuple):
        return "..".join(fmt(x) for x in v)
    if stated.startswith("dir:"):
        return f"{v:.1f}°"
    v = float(v)
    if v != 0 and (abs(v) >= 1e5 or abs(v) < 1e-3):
        return f"{v:.3e}"
    return f"{v:.5g}"


def run(pages: list) -> int:
    n_diff = 0
    for page in pages:
        values = COMPUTE[page]()
        rows = PAGES[page]
        missing = [k for k, *_ in rows if k not in values]
        if missing:
            raise KeyError(f"{page}: no computed value for {missing}")
        results = [(compare(values[k], s, tol), label, fmt(values[k], s), s)
                   for k, label, s, tol in rows]
        bad = sum(not ok for ok, *_ in results)
        n_diff += bad
        print(f"\n== {page} (docs/science/{page}.md): {len(results)} numbers, "
              f"{bad} DIFF")
        for ok, label, comp, stated in results:
            print(f"  {'OK  ' if ok else 'DIFF'}  {label:<72} {comp:>15}  page {stated}")
    print(f"\n{n_diff} DIFF" if n_diff else "\nall OK")
    return 1 if n_diff else 0


def main(argv: list) -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    pages = argv or list(PAGES)
    unknown = [p for p in pages if p not in PAGES]
    if unknown:
        raise SystemExit(f"unknown page(s): {', '.join(unknown)}; known: {', '.join(PAGES)}")
    return run(pages)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
