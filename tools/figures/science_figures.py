"""Data and computed figures for the science pages (Stage 3): PNG in docs/science/img/.

One function per figure. Each reads only files in this repository (the apps' offline samples
and D4's model ascents) or computes from formulas, prints the numbers the pages quote, and
saves through tools/figures/style.py (7 in wide at 200 dpi, no timestamps), so re-running
gives the same files. No downloads.

Figures (page: file, what it shows):

  Sound and infrasound
    absorption.png          atmospheric absorption a(f), ISO 9613-1 formulas, 0.01-1000 Hz
  The rocket as a sound source
    flight-profile.png      altitude and Mach number to MECO, RTLS and droneship ascents
    launch-envelope.png     SDA T1TL-A: 1-10 Hz envelopes at five seismometers 13-41 km away
  Sound in the atmosphere
    atmosphere-profile.png  US Standard Atmosphere 1976: temperature, c and c_eff (wind is
                            illustrative)
    rays.png                rays from a ground source in that atmosphere, downwind and upwind
  Sonic booms
    boom-waveform.png       the NROL-179 booster boom on SB.CPSLO's pressure sensor (and SDA
                            T1TL-A's)
  Air waves that shake the ground
    cpslo-air-ground.png    the NROL-179 boom at SB.CPSLO: pressure and ground motion
    compliance.png          v_z/p against the ground's shear-wave speed: quasi-static and
                            moving-load half-space models, with measured ranges
  Sensors and signals
    responses.png           sensor amplitude responses from the samples' poles and zeros
    noise-spectra.png       CI.LOC noise by night and by day with Peterson's (1993) models
    spectrogram.png         SDA T1TL-A at CI.LOC, T0 - 1 to T0 + 20 min, fixed dB scale

Inputs:
  docs/app/data/samples/<slug>/          waveforms.mseed (counts), stations.json (sensitivity,
                                         poles and zeros), launch.json (T0, landing)
  docs/app/data/day-samples/sda-t1tl-a/  CI.LOC HHZ for the UTC day 2026-10-10 (25 samples/s)
  tools/research/data/trajectories.json  D4's model ascents (tools/research/trajectory.py)

Processing follows tools/stage0/proof.py and the apps (docs/app/js/lib/): full response
removal divides the spectrum by the poles-and-zeros response scaled to the stated
sensitivity (digital FIR stages left out, as in response.js), with a cosine pre-filter;
band-passes are 4-pole Butterworth filters run forward and backward (ObsPy, zerophase).

Run with the rocketrumble conda env (environment.yml), from the repository root:

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/figures/science_figures.py [name ...]

No names: all figures. Names are file names without ".png", e.g. "rays compliance".
"""
from __future__ import annotations

import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

# style first: it puts the env's DLL folders on the path before numpy's linear algebra loads
from style import COLORS, DPI, ROOT, new_figure, panel_label, save_png  # noqa: E402,I001

import numpy as np  # noqa: E402
from matplotlib.collections import LineCollection  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.ticker import FixedLocator, FuncFormatter, NullFormatter  # noqa: E402
from obspy import UTCDateTime, read  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402
from obspy.signal.invsim import cosine_sac_taper  # noqa: E402

SAMPLES = ROOT / "docs" / "app" / "data" / "samples"
DAY_SAMPLES = ROOT / "docs" / "app" / "data" / "day-samples"
TRAJECTORIES = ROOT / "tools" / "research" / "data" / "trajectories.json"

# The apps' numbers (docs/app/js/lib/launch.js, day-flags.js; planning/science-style.md)
C_LINE = 0.34          # km/s: sound from the pad (launch line) and from the landing zone
BOOM_LEAD_S = 40.0     # boom marker = landing - 40 s + d / 0.34 km/s

# Air (planning/science-style.md notation)
GAMMA = 1.4
R_GAS = 8.31446        # J/(mol K)
M_AIR = 0.0289644      # kg/mol
R0_KM = 6356.766       # Earth radius of the US Standard Atmosphere 1976

# Extra colors: a lighter and a darker pressure blue
BLUE_LIGHT = "#60a5fa"
BLUE_DARK = "#1e3a8a"


# ----------------------------------------------------------------------------- helpers


def save(fig, name: str, palette: bool = False) -> Path:
    """Save through style.save_png; palette=True stores 256 colors (dense images: smaller)."""
    path = save_png(fig, name)
    if palette:
        from PIL import Image
        im = Image.open(path).convert("RGB")
        im = im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        buf = io.BytesIO()
        im.save(buf, format="PNG", optimize=True, dpi=(DPI, DPI))
        path.write_bytes(buf.getvalue())
    print(f"  wrote {path.relative_to(ROOT).as_posix()} ({path.stat().st_size / 1024:.0f} KB)")
    return path


def km_between(lat1, lon1, lat2, lon2) -> float:
    """Great-circle distance in km (WGS84, as tools/stage0/proof.py)."""
    return gps2dist_azimuth(lat1, lon1, lat2, lon2)[0] / 1000.0


def load_sample(slug: str, day: bool = False) -> dict:
    """An offline sample: the waveforms (counts), the channels' metadata and the launch."""
    base = (DAY_SAMPLES if day else SAMPLES) / slug
    st = read(str(base / "waveforms.mseed"))
    chans = json.loads((base / "stations.json").read_text(encoding="utf-8"))["channels"]
    launch_path = base / "launch.json"
    if day and not launch_path.exists():
        launch_path = SAMPLES / slug / "launch.json"
    launch = json.loads(launch_path.read_text(encoding="utf-8"))
    return {"slug": slug, "st": st, "chans": chans, "launch": launch,
            "t0": UTCDateTime(launch["t0"])}


def get_trace(sample: dict, net: str, sta: str, cha: str):
    """One channel as a float Trace (counts; gaps, if any, filled by interpolation) and its
    metadata from stations.json."""
    meta = next(c for c in sample["chans"]
                if (c["net"], c["sta"], c["cha"]) == (net, sta, cha))
    st = sample["st"].select(network=net, station=sta, location=meta["loc"],
                             channel=cha).copy()
    if not st:
        raise ValueError(f"no data for {net}.{sta}.{meta['loc']}.{cha} in {sample['slug']}")
    st.merge(method=1, fill_value="interpolate")
    tr = st[0]
    tr.data = tr.data.astype(float)
    return tr, meta


def pz_shape(stages: list, f: np.ndarray) -> np.ndarray:
    """Complex prod(s - zero) / prod(s - pole) over all poles-and-zeros stages, no gains."""
    f = np.asarray(f, dtype=float)
    h = np.ones(f.shape, dtype=complex)
    for stage in stages:
        s = 1j * (f if stage["hertz"] else 2 * np.pi * f)
        for re, im in stage["zeros"]:
            h = h * (s - complex(re, im))
        for re, im in stage["poles"]:
            h = h / (s - complex(re, im))
    return h


def response(resp: dict, f) -> np.ndarray:
    """Complex response, counts per input unit (m/s or Pa), scaled so that its size equals the
    stated sensitivity at the sensitivity frequency (as docs/app/js/lib/response.js)."""
    ref = abs(pz_shape(resp["stages"], np.array([resp["sensitivityFreq"]]))[0])
    return resp["sensitivity"] * pz_shape(resp["stages"], f) / ref


def to_units(tr, meta: dict, full: bool = True, pre_filt_lo=(0.01, 0.02)):
    """Counts to m/s (seismic) or Pa (pressure), in place; returns the trace.

    full=False: divide by the sensitivity (the apps' way; right where the sensor is flat).
    full=True: demean, detrend, 5 % taper, then divide the spectrum by the full response
    with a cosine pre-filter (pre_filt_lo, 0.8 and 0.9 of Nyquist), as tools/stage0/proof.py
    does with ObsPy (no water level).
    """
    if not full:
        tr.data = tr.data / meta["sensitivity"]
        return tr
    tr.detrend("demean")
    tr.detrend("linear")
    tr.taper(0.05)
    n = tr.stats.npts
    dt = tr.stats.delta
    nyq = 0.5 / dt
    nfft = 1 << int(np.ceil(np.log2(2 * n)))
    f = np.fft.rfftfreq(nfft, dt)
    spec = np.fft.rfft(tr.data, nfft)
    taper = cosine_sac_taper(f, flimit=(pre_filt_lo[0], pre_filt_lo[1], 0.8 * nyq, 0.9 * nyq))
    h = response(meta["response"], f)
    out = np.zeros_like(spec)
    ok = (taper > 0) & (np.abs(h) > 0)
    out[ok] = spec[ok] / h[ok] * taper[ok]
    tr.data = np.fft.irfft(out, nfft)[:n]
    return tr


def bandpass(tr, fmin: float, fmax: float):
    """4-pole Butterworth band-pass run forward and backward (as proof.py), on a copy."""
    out = tr.copy()
    out.filter("bandpass", freqmin=fmin, freqmax=min(fmax, 0.45 * tr.stats.sampling_rate),
               corners=4, zerophase=True)
    return out


def rel_times(tr, t0) -> np.ndarray:
    """Seconds after T0 of each sample."""
    return tr.times() + (tr.stats.starttime - t0)


def landing(sample: dict) -> tuple:
    """(landing time in s after T0, LZ latitude, LZ longitude) of the first land landing."""
    lnd = next(x for x in sample["launch"]["landings"] if x["type"] == "RTLS")
    return UTCDateTime(lnd["time"]) - sample["t0"], lnd["lat"], lnd["lon"]


def moving_rms(x: np.ndarray, n: int) -> np.ndarray:
    """Centered moving RMS over n samples (as tools/stage0/envelopes.py)."""
    return np.sqrt(np.convolve(x ** 2, np.ones(n) / n, mode="same"))


def sci(v: float) -> str:
    """A number in plain words: 0.38, 33, 416, or 3.8 × 10⁻³ below 0.01."""
    if v >= 100:
        return f"{v:.0f}"
    if v >= 0.01:
        return f"{v:.2g}"
    e = int(np.floor(np.log10(v)))
    sup = str(e).translate(str.maketrans("-0123456789", "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"))
    return f"{v / 10 ** e:.1f} × 10{sup}"


def log_ticks(ax, axis: str = "x", fmt: str = "g"):
    """Plain-number labels (0.01, 0.1, 1, 10 ...) on a log axis."""
    form = FuncFormatter(lambda v, _: f"{v:{fmt}}")
    (ax.xaxis if axis == "x" else ax.yaxis).set_major_formatter(form)
    (ax.xaxis if axis == "x" else ax.yaxis).set_minor_formatter(NullFormatter())


# ----------------------------------------------------------------------------- models


def iso9613_absorption(f, temp_c: float = 15.0, rh: float = 50.0, pa_kpa: float = 101.325):
    """Pure-tone atmospheric absorption a(f) in dB/km, ISO 9613-1:1993 eq. (3)-(5).

    Classical and rotational losses plus the vibrational relaxation of O2 and N2. The
    standard covers 50 Hz to 10 kHz; below 50 Hz the same formulas are an extrapolation
    (every term goes as f**2 there, as in the full theory, Sutherland and Bass 2004).
    """
    f = np.asarray(f, dtype=float)
    t = temp_c + 273.15
    pr, t20, t01 = 101.325, 293.15, 273.16
    p = pa_kpa / pr
    csat = -6.8346 * (t01 / t) ** 1.261 + 4.6151
    h = rh * 10 ** csat / p                     # molar concentration of water vapor, %
    fr_o = p * (24 + 4.04e4 * h * (0.02 + h) / (0.391 + h))
    fr_n = p * (t / t20) ** -0.5 * (9 + 280 * h * np.exp(-4.170 * ((t / t20) ** (-1 / 3) - 1)))
    a_db_m = 8.686 * f ** 2 * (
        1.84e-11 / p * (t / t20) ** 0.5
        + (t / t20) ** -2.5 * (0.01275 * np.exp(-2239.1 / t) / (fr_o + f ** 2 / fr_o)
                               + 0.1068 * np.exp(-3352.0 / t) / (fr_n + f ** 2 / fr_n)))
    return a_db_m * 1000.0


def ussa76_temperature(z_km):
    """Kinetic temperature (K) of the US Standard Atmosphere 1976 at geometric height z (km).

    Below 86 km: seven layers in geopotential height (r0 = 6356.766 km) from 288.15 K (the
    molecular-scale temperature; it differs from the kinetic one by under 0.05 % at 80-86 km).
    Above: isothermal to 91 km, elliptical to 110 km, linear to 120 km, then exponential
    toward 1000 K.
    """
    z = np.asarray(z_km, dtype=float)
    h = R0_KM * z / (R0_KM + z)
    bases = np.array([0.0, 11.0, 20.0, 32.0, 47.0, 51.0, 71.0, 84.852])
    lapse = np.array([-6.5, 0.0, 1.0, 2.8, 0.0, -2.8, -2.0])
    t_base = 288.15 + np.concatenate([[0.0], np.cumsum(lapse * np.diff(bases))])
    i = np.clip(np.searchsorted(bases, h, side="right") - 1, 0, len(lapse) - 1)
    temp = t_base[i] + lapse[i] * (h - bases[i])
    temp = np.where((z >= 86) & (z < 91), 186.8673, temp)
    ell = (z >= 91) & (z < 110)
    temp = np.where(ell, 263.1905 - 76.3232 * np.sqrt(np.clip(1 - ((z - 91) / 19.9429) ** 2, 0, 1)),
                    temp)
    temp = np.where((z >= 110) & (z < 120), 240.0 + 12.0 * (z - 110), temp)
    xi = (z - 120) * (R0_KM + 120) / (R0_KM + z)
    temp = np.where(z >= 120, 1000.0 - 640.0 * np.exp(-0.01875 * xi), temp)
    return temp


def sound_speed(temp_k):
    """c = sqrt(gamma R T / M_air) in m/s, with gamma and M_air of sea-level air at all
    heights (above about 86 km the real molar mass falls, which raises c further)."""
    return np.sqrt(GAMMA * R_GAS * np.asarray(temp_k) / M_AIR)


def illustrative_wind(z_km):
    """An illustrative wind (m/s) along the path: a stratospheric jet of 40 m/s at 55 km and
    a tropospheric jet of 20 m/s at 11 km. Not a measured profile."""
    z = np.asarray(z_km, dtype=float)
    return 40.0 * np.exp(-((z - 55.0) / 15.0) ** 2) + 20.0 * np.exp(-((z - 11.0) / 4.0) ** 2)


LAYERS = [  # (name, bottom, top) in km, geometric, US Standard Atmosphere 1976
    ("troposphere", 0.0, 11.0), ("stratosphere", 11.0, 47.4), ("mesosphere", 51.4, 86.0),
    ("thermosphere", 91.0, 150.0)]


def trace_rays(elev_deg, sign: float, ds_km: float = 0.25, x_max: float = 450.0,
               z_top: float = 150.0) -> dict:
    """Rays from a source on the ground through the stratified effective sound speed
    c_eff(z) = c(z) + sign * u(z) (the illustrative wind blows toward +x; sign +1 follows it).

    The ray equations in path length s (km): dx/ds = cos(theta), dz/ds = sin(theta),
    dtheta/ds = -cos(theta) / c_eff * dc_eff/dz, dt/ds = 1 / c_eff (theta: elevation angle;
    they keep cos(theta) / c_eff constant, Snell's law), integrated with RK4 for all rays at
    once. The ground reflects perfectly. A ray stops at x_max or z_top.
    Returns paths, the first-hop apex height, the ground hits (x, t) and a class per ray.
    """
    zg = np.arange(0.0, z_top + 10.0, 0.05)
    cg = (sound_speed(ussa76_temperature(zg)) + sign * illustrative_wind(zg)) / 1000.0  # km/s
    gg = np.gradient(cg, zg)

    def deriv(z, th):
        c = np.interp(z, zg, cg)
        return np.cos(th), np.sin(th), -np.cos(th) / c * np.interp(z, zg, gg), 1.0 / c

    th0 = np.radians(np.asarray(elev_deg, dtype=float))
    n = len(th0)
    x, z, th, t = np.zeros(n), np.zeros(n), th0.copy(), np.zeros(n)
    active = np.ones(n, bool)
    apex = np.zeros(n)
    hops = np.zeros(n, int)
    hits = [[] for _ in range(n)]
    paths = [[(0.0, 0.0)] for _ in range(n)]
    for _ in range(20000):
        if not active.any():
            break
        a = active.copy()
        xa, za, tha, ta = x[a], z[a], th[a], t[a]
        k1 = deriv(za, tha)
        k2 = deriv(za + 0.5 * ds_km * k1[1], tha + 0.5 * ds_km * k1[2])
        k3 = deriv(za + 0.5 * ds_km * k2[1], tha + 0.5 * ds_km * k2[2])
        k4 = deriv(za + ds_km * k3[1], tha + ds_km * k3[2])
        step = [ds_km / 6.0 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]) for j in range(4)]
        xn, zn, thn, tn = xa + step[0], za + step[1], tha + step[2], ta + step[3]
        idx = np.flatnonzero(a)
        for j, i in enumerate(idx):
            if zn[j] < 0.0:  # ground: reflect, and note where and when it landed
                f = za[j] / (za[j] - zn[j])
                xc, tc = xa[j] + f * (xn[j] - xa[j]), ta[j] + f * (tn[j] - ta[j])
                hits[i].append((xc, tc))
                paths[i].append((xc, 0.0))
                hops[i] += 1
                zn[j], thn[j] = -zn[j], -thn[j]
            if hops[i] == 0:
                apex[i] = max(apex[i], zn[j])
            paths[i].append((xn[j], zn[j]))
            if xn[j] >= x_max or zn[j] >= z_top:
                active[i] = False
        x[a], z[a], th[a], t[a] = xn, zn, thn, tn
    kind = []
    for i in range(n):
        turned = z[i] < apex[i] - 0.5  # on its way down when it left the frame at x_max
        if not hits[i] and not turned:
            kind.append("escapes")
        elif apex[i] < 20.0:
            kind.append("troposphere")
        elif apex[i] < 90.0:
            kind.append("stratosphere")
        else:
            kind.append("thermosphere")
    return {"elev": np.asarray(elev_deg, float), "paths": [np.array(p) for p in paths],
            "apex": apex, "hits": hits, "kind": kind}


def compliance_static(beta, nu: float, c_app: float = 340.0, rho: float = 2000.0):
    """Quasi-static half-space (Sorrells 1971): v_z / p = (1 - nu) c_app / G, G = rho beta**2,
    in m/s per Pa."""
    beta = np.asarray(beta, dtype=float)
    return (1.0 - nu) * c_app / (rho * beta ** 2)


def compliance_moving(beta, nu: float, c_app: float = 340.0, rho: float = 2000.0):
    """Steady line load moving at c_app over an elastic half-space (plane strain), surface
    vertical velocity per unit pressure, m/s per Pa:

        v_z / p = (c/G) (c^2/beta^2) sqrt(1 - c^2/alpha^2) / |D(c)|,
        D(c) = (2 - c^2/beta^2)^2 - 4 sqrt(1 - c^2/alpha^2) sqrt(1 - c^2/beta^2),

    alpha from beta and nu. Defined for c_app < beta (NaN elsewhere); it diverges where the
    Rayleigh speed equals c_app and tends to (1 - nu) c/G as beta grows.
    """
    beta = np.asarray(beta, dtype=float)
    alpha = beta * np.sqrt(2.0 * (1.0 - nu) / (1.0 - 2.0 * nu))
    g = rho * beta ** 2
    with np.errstate(invalid="ignore", divide="ignore"):
        qa = np.sqrt(1.0 - c_app ** 2 / alpha ** 2)
        qb = np.sqrt(1.0 - c_app ** 2 / beta ** 2)
        d = (2.0 - c_app ** 2 / beta ** 2) ** 2 - 4.0 * qa * qb
        out = (c_app / g) * (c_app ** 2 / beta ** 2) * qa / np.abs(d)
    return np.where(beta > c_app, out, np.nan)


def rayleigh_speed(beta: float, nu: float) -> float:
    """Rayleigh-wave speed (m/s): the root of D(c) between 0 and beta."""
    from scipy.optimize import brentq
    alpha = beta * np.sqrt(2.0 * (1.0 - nu) / (1.0 - 2.0 * nu))

    def d(c):
        return (2 - c ** 2 / beta ** 2) ** 2 - 4 * np.sqrt(1 - c ** 2 / alpha ** 2) * np.sqrt(
            1 - c ** 2 / beta ** 2)
    return brentq(d, 0.5 * beta, 0.999999 * beta)


# ----------------------------------------------------------------------------- figures

FIGURES = {}


def figure(func):
    FIGURES[func.__name__.removeprefix("fig_").replace("_", "-")] = func
    return func


@figure
def fig_absorption():
    """absorption.png: a(f) in dB/km (left) and the loss over 100 km (right), ISO 9613-1."""
    f = np.logspace(-2, 3, 500)
    curves = [(50.0, COLORS["pressure"], "-"), (20.0, BLUE_LIGHT, "--")]
    fig, ax = new_figure(height_in=3.5)
    ax.axvspan(0.01, 20.0, color=COLORS["sky"], lw=0, zorder=0)
    ax.text(0.013, 2e2, "infrasound\n(below 20 Hz)", color=BLUE_DARK, fontsize=9, va="top")
    ax.axvline(50.0, color=COLORS["muted"], lw=0.8, ls=":")
    ax.text(44.0, 2.5e-9, "← same formulas, extrapolated", color=COLORS["muted"],
            fontsize=8.5, ha="right", va="bottom")
    ax.text(57.0, 2.5e-9, "→ ISO 9613-1 range", color=COLORS["muted"],
            fontsize=8.5, ha="left", va="bottom")
    for rh, color, ls in curves:
        a = iso9613_absorption(f, rh=rh)
        ax.loglog(f, a, color=color, ls=ls, lw=1.6,
                  label=f"{rh:.0f} % relative humidity")
    marks = [0.1, 1.0, 10.0, 100.0, 1000.0]
    am = iso9613_absorption(np.array(marks), rh=50.0)
    ax.plot(marks, am, "o", color=COLORS["pressure"], ms=4.5, zorder=5, clip_on=False)  # 1000 Hz: edge
    for fm, a in zip(marks, am):
        ax.annotate(f"{sci(100 * a)} dB", (fm, a), xytext=(-6, 7), textcoords="offset points",
                    ha="right", fontsize=8.5, color=COLORS["text"])
    ax.text(0.2, 0.75, "dots: loss over 100 km, 50 % humidity", transform=ax.transAxes,
            fontsize=8.5, color=COLORS["muted"])
    ax.set_xlim(0.01, 1000.0)
    ax.set_ylim(1e-9, 1e3)
    log_ticks(ax, "x")
    ax.set_xlabel("Frequency (Hz)")
    ax.set_ylabel("Absorption a(f) (dB/km)")
    sec = ax.secondary_yaxis("right", functions=(lambda y: 100.0 * y, lambda y: y / 100.0))
    sec.set_ylabel("Loss over 100 km (dB)")
    sec.tick_params(colors=COLORS["muted"])
    ax.yaxis.set_major_locator(FixedLocator(10.0 ** np.arange(-9, 4, 2)))
    sec.yaxis.set_major_locator(FixedLocator(10.0 ** np.arange(-7, 6, 2)))
    ax.legend(loc="upper left", bbox_to_anchor=(0.2, 1.0))
    ax.set_title("Absorption of sound in air at sea level, 15 °C", loc="left")
    save(fig, "absorption")
    for rh, _, _ in curves:
        vals = iso9613_absorption(np.array(marks), rh=rh)
        print(f"  RH {rh:.0f} %: " + ", ".join(
            f"{fm:g} Hz {v:.3g} dB/km ({100 * v:.3g} dB per 100 km)" for fm, v in zip(marks, vals)))


FLIGHTS = [  # (key in trajectories.json, label, color)
    ("2026-10-10T0739", "SDA T1TL-A: booster back to land (LZ-4)", COLORS["purple"]),
    ("2026-10-13T0028", "Starlink 15-25: booster to a droneship", COLORS["teal"]),
]


@figure
def fig_flight_profile():
    """flight-profile.png: altitude and Mach number to MECO, D4's model ascents."""
    data = json.loads(TRAJECTORIES.read_text(encoding="utf-8"))
    fig, (ax_h, ax_m) = new_figure(height_in=3.4, ncols=2)
    # (key, marker, name, size, zorder): at SDA T1TL-A the model's Mach 1 and Max-Q fall on
    # the same point, so the Mach 1 circle is small and drawn inside the larger Max-Q square
    events = [("mach1", "o", "Mach 1", 4.0, 6), ("max_q_model", "s", "Max-Q", 7.5, 5),
              ("meco", "D", "MECO", 5.5, 5)]
    for key, label, color in FLIGHTS:
        fl = data["launches"][key]
        tr = fl["track"]
        t = np.array(tr["t"])
        keep = (np.array(tr["stage"]) == 1) & (t <= fl["meco"]["t"] + 1e-6)
        ax_h.plot(t[keep], np.array(tr["alt_km"])[keep], color=color, label=label)
        ax_m.plot(t[keep], np.array(tr["mach"])[keep], color=color, label=label)
        print(f"  {fl['label']} ({fl['landing']}, template {fl['template']}):")
        for ev, marker, name, ms, z in events:
            e = fl[ev]
            ax_h.plot(e["t"], e["alt_km"], marker, color=color, ms=ms, mfc="white", mew=1.3,
                      zorder=z)
            ax_m.plot(e["t"], e["mach"], marker, color=color, ms=ms, mfc="white", mew=1.3,
                      zorder=z)
            extra = f", {e['speed_m_s']:.0f} m/s" if "speed_m_s" in e else f", q {e['q_kpa']:.1f} kPa"
            print(f"    {name}: T+{e['t']:.1f} s, {e['alt_km']:.1f} km, Mach {e['mach']:.2f}{extra}")
        print(f"    LL2 timeline: Max-Q T+{fl['max_q_ll2_s']:.0f} s, MECO T+{fl['meco_used_s']:.0f} s")
        # labels for MECO
        m = fl["meco"]
        first = key == FLIGHTS[0][0]
        ax_h.annotate(f"MECO T+{m['t']:.0f} s, {m['alt_km']:.0f} km", (m["t"], m["alt_km"]),
                      xytext=(-9, -1 if first else 5), textcoords="offset points", ha="right",
                      va="center" if first else "bottom", fontsize=8.5, color=color)
        ax_m.annotate(f"Mach {m['mach']:.1f}", (m["t"], m["mach"]), xytext=(-8, 0),
                      textcoords="offset points", ha="right", va="center", fontsize=8.5,
                      color=color)
    # Mach 1 and the model's Max-Q, labeled once, apart (times in the legend's order)
    fls = [data["launches"][k] for k, _, _ in FLIGHTS]
    alts = [f_[ev]["alt_km"] for f_ in fls for ev in ("mach1", "max_q_model")]
    r = fls[0]

    def secs(ev):  # whole seconds, halves rounded up (54.5 s -> 55)
        return " and ".join(str(int(np.floor(f_[ev]["t"] + 0.5))) for f_ in fls)

    ax_h.annotate(f"Mach 1: T+{secs('mach1')} s\nMax-Q (model): T+{secs('max_q_model')} s\n"
                  f"all {min(alts):.1f} to {max(alts):.1f} km up",
                  (r["mach1"]["t"], r["mach1"]["alt_km"]), xytext=(4, 33), textcoords="data",
                  fontsize=8.5, color=COLORS["text"], va="bottom",
                  arrowprops=dict(arrowstyle="-", color=COLORS["muted"], lw=0.8, shrinkB=4))
    ax_m.axhline(1.0, color=COLORS["muted"], lw=0.9, ls="--")
    ax_m.text(3, 1.12, "Mach 1", color=COLORS["muted"], fontsize=8.5, va="bottom")
    for ax in (ax_h, ax_m):
        ax.set_xlim(0, 152)
        ax.set_xlabel("Time after liftoff (s)")
    ax_h.set_ylim(0, 78)
    ax_m.set_ylim(0, 6.8)
    ax_h.set_ylabel("Altitude (km)")
    ax_m.set_ylabel("Mach number (speed / local c)")
    panel_label(ax_h, "a")
    panel_label(ax_m, "b")
    # marker key and line key below both panels
    handles = [Line2D([], [], color=c, label=lab) for _, lab, c in FLIGHTS]
    handles += [Line2D([], [], ls="", marker=mk, color=COLORS["text"], mfc="white", mew=1.2,
                       ms=ms, label=nm) for _, mk, nm, ms, _ in events]
    fig.legend(handles=handles, loc="outside lower center", ncols=3, fontsize=8.5)
    save(fig, "flight-profile")


ENVELOPE_STATIONS = [("CI", "GATR"), ("CI", "LOC"), ("SB", "VAFB2"), ("CI", "LCP"), ("CI", "NJQ")]


def launch_envelopes(sample: dict) -> list:
    """1-10 Hz, 5 s RMS envelopes and the shape numbers of tools/stage0/envelopes.py, for the
    Vandenberg seismometers 13-41 km from the pad. Counts to m/s by the sensitivity."""
    t0 = sample["t0"]
    pad = (sample["launch"]["pad"]["lat"], sample["launch"]["pad"]["lon"])
    t_land, lz_lat, lz_lon = landing(sample)
    out = []
    for net, sta in ENVELOPE_STATIONS:
        tr, meta = get_trace(sample, net, sta, "HHZ")
        to_units(tr, meta, full=False)
        tr.detrend("demean")
        b = bandpass(tr, 1.0, 10.0)
        t = rel_times(b, t0)
        env = moving_rms(b.data, int(round(5 * b.stats.sampling_rate)))
        d = km_between(meta["lat"], meta["lon"], *pad)
        d_lz = km_between(meta["lat"], meta["lon"], lz_lat, lz_lon)
        noise = np.median(env[(t > -280) & (t < -20)])
        lw = (t > d / 0.36) & (t < d / 0.36 + 300)  # 5 min after sound could arrive
        tl, el = t[lw], env[lw]
        ip = int(np.argmax(el))
        onset = tl[np.argmax(el > 3 * noise)]
        boom = t_land - BOOM_LEAD_S + d_lz / C_LINE
        # end of the rumble: the steepest fall of the dB envelope (10 s smoothed) between
        # 60 s after the peak and the boom marker
        db = 20 * np.log10(env / 1e-6)
        sm = np.convolve(db, np.ones(int(10 * b.stats.sampling_rate)) / int(10 * b.stats.sampling_rate),
                         mode="same")
        lag = int(10 * b.stats.sampling_rate)
        fall = np.full_like(sm, np.nan)
        fall[:-lag] = sm[lag:] - sm[:-lag]
        span = (t > tl[ip] + 60) & (t < boom - 10)
        i_end = np.flatnonzero(span)[np.nanargmin(fall[span])] + lag // 2
        t_end = t[i_end]
        # a clear end only: the level 10-40 s after it at least 6 dB below the level before
        drop = (np.median(db[(t > t_end - 40) & (t < t_end - 10)])
                - np.median(db[(t > t_end + 10) & (t < t_end + 40)]))
        if drop < 6.0:
            t_end = np.nan
        # exponential decay: straight-line fit of dB against time from the peak to the end,
        # where the envelope is above 3 x the noise (as envelopes.py)
        fit = (t >= tl[ip]) & (t <= (boom if np.isnan(t_end) else t_end) - 10) & (env > 3 * noise)
        slope, icpt = np.polyfit(t[fit], db[fit], 1)
        r2 = np.corrcoef(t[fit], db[fit])[0, 1] ** 2
        bw = (t > boom - 30) & (t < boom + 90)
        ib = np.flatnonzero(bw)[np.argmax(env[bw])]
        out.append(dict(id=f"{net}.{sta}", d=d, d_lz=d_lz, t=t, db=db, noise_db=20 * np.log10(noise / 1e-6),
                        onset=onset, t_peak=tl[ip], peak_db=20 * np.log10(el[ip] / 1e-6),
                        slope=slope * 60, icpt=icpt, r2=r2, fit=(t[fit][0], t[fit][-1]),
                        t_end=t_end, drop=drop, boom=boom, t_boom_peak=t[ib], boom_db=db[ib]))
    return out


@figure
def fig_launch_envelope():
    """launch-envelope.png: SDA T1TL-A, 1-10 Hz envelopes (dB re 1 um/s) at five stations."""
    sample = load_sample("sda-t1tl-a")
    rows = launch_envelopes(sample)
    fig, axes = new_figure(height_in=4.5, nrows=len(rows), sharex=True, sharey=True)
    fig.get_layout_engine().set(h_pad=0.01, hspace=0.0)
    for k, (ax, r) in enumerate(zip(axes, rows)):
        m = r["t"] / 60.0
        ax.plot(m, r["db"], color=COLORS["seismic"], lw=0.8)
        ax.axvline(r["d"] / C_LINE / 60, color=COLORS["gray"], lw=1.0, ls="--")
        ax.plot(r["t_peak"] / 60, r["peak_db"], "o", color=COLORS["text"], ms=4, zorder=5)
        tf = np.array(r["fit"])
        ax.plot(tf / 60, r["icpt"] + r["slope"] / 60 * tf, color=COLORS["text"], lw=1.2, ls=(0, (3, 2)))
        ax.annotate(f"{r['slope']:.1f} dB/min".replace("-", "−"),
                    (tf.mean() / 60, r["icpt"] + r["slope"] / 60 * tf.mean()),
                    xytext=(0, 6), textcoords="offset points", fontsize=8, color=COLORS["text"],
                    ha="left", va="bottom")
        if not np.isnan(r["t_end"]):
            ax.plot(r["t_end"] / 60, -26, "^", color=COLORS["text"], ms=5, zorder=5)
        ax.plot(r["boom"] / 60, -26, "v", color=COLORS["boom"], ms=6, zorder=5)
        ax.text(0.005, 0.93, f"{r['id']}  {r['d']:.0f} km", transform=ax.transAxes, fontsize=8.5,
                va="top", color=COLORS["text"], fontweight="bold")
        ax.set_yticks([-20, 0, 20, 40])
        ax.grid(axis="x", visible=False)
        print(f"  {r['id']:9s} {r['d']:4.1f} km (LZ {r['d_lz']:.1f}): onset T+{r['onset']:.0f} s "
              f"(d/0.34 km/s: {r['d'] / C_LINE:.0f} s), peak T+{r['t_peak']:.0f} s "
              f"({r['peak_db']:.0f} dB re 1 um/s, noise {r['noise_db']:.0f}), decay {r['slope']:.1f} dB/min "
              f"(R2 {r['r2']:.2f}, T+{r['fit'][0]:.0f}-{r['fit'][1]:.0f} s), end T+{r['t_end']:.0f} s "
              f"({r['t_end'] / 60:.1f} min, drop {r['drop']:.0f} dB), boom marker T+{r['boom']:.0f} s, boom envelope peak "
              f"T+{r['t_boom_peak']:.0f} s ({r['boom_db']:.0f} dB)")
    axes[0].set_ylim(-30, 48)
    axes[-1].set_xlim(-1, 10)
    axes[-1].set_xlabel("Minutes after liftoff")
    fig.supylabel("Ground velocity, 5 s RMS (dB re 1 µm/s)", fontsize=10)
    handles = [
        Line2D([], [], color=COLORS["gray"], ls="--", label="sound from the pad, 0.34 km/s"),
        Line2D([], [], color=COLORS["text"], ls="", marker="o", ms=4, label="launch peak"),
        Line2D([], [], color=COLORS["text"], ls=(0, (3, 2)), label="fitted decay"),
        Line2D([], [], color=COLORS["text"], ls="", marker="^", ms=5, label="end of the rumble"),
        Line2D([], [], color=COLORS["boom"], ls="", marker="v", ms=6,
               label="boom marker (landing − 40 s + d/0.34 km/s)"),
    ]
    fig.legend(handles=handles, loc="outside lower center", ncols=3, fontsize=8)
    save(fig, "launch-envelope")


RAY_COLORS = {"troposphere": COLORS["teal"], "stratosphere": COLORS["pressure"],
              "thermosphere": COLORS["purple"], "escapes": "#c4c9d1"}


def layer_names(ax, x_text: float, ha: str = "right", names: bool = True):
    """Shade alternate atmospheric layers and name them (US Standard Atmosphere 1976)."""
    for k, (name, lo, hi) in enumerate(LAYERS):
        if k % 2 == 0:
            ax.axhspan(lo, hi, color=COLORS["light"], lw=0, zorder=0)
        if names:
            ax.text(x_text, 0.5 * (lo + hi), name, transform=ax.get_yaxis_transform(), ha=ha,
                    va="center", fontsize=8.5, color=COLORS["muted"], style="italic")


@figure
def fig_atmosphere_profile():
    """atmosphere-profile.png: (a) temperature, (b) c and c_eff = c +- u for an illustrative
    wind, US Standard Atmosphere 1976, 0-150 km."""
    z = np.linspace(0.0, 150.0, 3001)
    temp = ussa76_temperature(z)
    c = sound_speed(temp)
    u = illustrative_wind(z)
    c_ground = c[0] + u[0]
    fig, (ax_t, ax_c) = new_figure(height_in=4.3, ncols=2, sharey=True)
    layer_names(ax_t, 0.97)
    ax_t.plot(temp, z, color=COLORS["text"], lw=1.6)
    ax_t.set_xlabel("Temperature (K)")
    ax_t.set_ylabel("Altitude (km)")
    ax_t.set_xlim(150, 700)
    ax_t.set_ylim(0, 150)
    for zz in (11.0, 47.4, 51.4, 86.0, 91.0):
        ax_t.axhline(zz, color=COLORS["border"], lw=0.6)
    layer_names(ax_c, 0.97, names=False)  # the names sit in (a)
    duct = (c + u) > c_ground
    ax_c.fill_betweenx(z, c_ground, c + u, where=duct, color=COLORS["sky"], lw=0, zorder=1)
    ax_c.plot(c, z, color=COLORS["text"], lw=1.6, label="$c$, still air")
    ax_c.plot(c + u, z, color=COLORS["pressure"], lw=1.4, label="$c + u$, sound going downwind")
    ax_c.plot(c - u, z, color=COLORS["accent"], lw=1.4, ls="--",
              label="$c - u$, sound going upwind")
    ax_c.axvline(c_ground, color=COLORS["muted"], lw=1.0, ls=":")
    ax_c.text(c_ground + 4, 146, "$c_\\mathrm{eff}$ at the ground,\n" + f"{c_ground:.0f} m/s",
              fontsize=8.5, color=COLORS["muted"], va="top")
    ax_c.annotate("shaded: $c_\\mathrm{eff}$ above its\nground value, so rays\ncan turn back down",
                  (356, 56), xytext=(385, 66), fontsize=8.5, color=BLUE_DARK, va="bottom",
                  arrowprops=dict(arrowstyle="-", color=BLUE_DARK, lw=0.7))
    ax_c.text(512, 18, "wind $u$ (illustrative):\njets of 20 m/s at 11 km\nand 40 m/s at 55 km",
              fontsize=8.5, color=COLORS["muted"], ha="right", va="bottom")
    ax_c.set_xlim(260, 520)
    ax_c.set_xlabel("Sound speed (m/s)")
    fig.legend(*ax_c.get_legend_handles_labels(), loc="outside lower center", ncols=3,
               fontsize=8.5)
    panel_label(ax_t, "a")
    panel_label(ax_c, "b")
    save(fig, "atmosphere-profile")
    for zz in (0, 11, 50, 85, 110, 120, 150):
        tt = float(ussa76_temperature(zz))
        print(f"  z {zz:3d} km: T {tt:6.1f} K, c {float(sound_speed(tt)):5.1f} m/s, "
              f"u {float(illustrative_wind(zz)):4.1f} m/s")
    i = np.argmax(c + u)
    print(f"  max c+u below 90 km: {np.max((c + u)[z < 90]):.1f} m/s at "
          f"{z[z < 90][np.argmax((c + u)[z < 90])]:.1f} km; c_eff(0) {c_ground:.1f} m/s; "
          f"c exceeds c(0) above {z[np.argmax((z > 90) & (c > c[0]))]:.1f} km (overall max at {z[i]:.0f} km)")


@figure
def fig_rays():
    """rays.png: rays from a ground source, downwind (+u) and upwind (-u), colored by the
    layer that turns them back to the ground."""
    elev = np.arange(1.0, 50.5, 1.5)
    fig, axes = new_figure(height_in=4.5, nrows=2, sharex=True)
    box = dict(boxstyle="round,pad=0.2", fc="white", ec="none", alpha=0.85)
    for ax, sign, title in zip(axes, (+1, -1), ("Downwind: sound going with the wind",
                                                 "Upwind: sound going against the wind")):
        res = trace_rays(elev, sign)
        segs = {k: [] for k in RAY_COLORS}
        for path, kind in zip(res["paths"], res["kind"]):
            segs[kind].append(path)
        for kind in ("escapes", "thermosphere", "stratosphere", "troposphere"):
            if segs[kind]:
                ax.add_collection(LineCollection(segs[kind], colors=RAY_COLORS[kind],
                                                 linewidths=0.7 if kind != "escapes" else 0.6,
                                                 zorder=2 if kind != "escapes" else 1))
        # ground returns, the first of each kind with its celerity, and the shadow zone
        first = {}
        for kind, hits in zip(res["kind"], res["hits"]):
            for x_hit, _ in hits:
                if x_hit <= 450:
                    ax.plot([x_hit, x_hit], [0, 5], color=RAY_COLORS[kind], lw=1.0, zorder=3)
            if hits and kind != "escapes":
                x1, t1 = hits[0]
                if kind not in first or x1 < first[kind][0]:
                    first[kind] = (x1, t1)
        x_first = min(v[0] for v in first.values())
        ax.axvspan(0, x_first, ymin=0, ymax=0.035, color=COLORS["gray"], lw=0, zorder=4)
        ax.text(x_first / 2, 8, "shadow zone: no rays reach the ground", ha="center",
                fontsize=8.5, color=COLORS["text"], bbox=box, zorder=6)
        for kind, (x1, t1) in first.items():
            ax.annotate(f"first {kind[:-1]}ic return:\n{x1:.0f} km, {x1 / t1:.2f} km/s",
                        (x1, 0), xytext=(x1 + 6, 58), fontsize=8.5, color=RAY_COLORS[kind],
                        ha="left", bbox=box, zorder=6,
                        arrowprops=dict(arrowstyle="-", color=RAY_COLORS[kind], lw=0.8))
        ax.set_title(title, loc="left", fontsize=9.5)
        ax.set_xlim(0, 450)
        ax.set_ylim(0, 150)
        ax.set_yticks([0, 50, 100, 150])
        ax.set_ylabel("Height (km)")
        print(f"  {title}:")
        for kind in ("troposphere", "stratosphere", "thermosphere", "escapes"):
            sel = [i for i, k in enumerate(res["kind"]) if k == kind]
            if not sel:
                print(f"    {kind}: none")
                continue
            e = res["elev"][sel]
            line = f"    {kind}: elevations {e.min():g}-{e.max():g} deg"
            back = [i for i in sel if res["hits"][i]]
            if kind != "escapes" and back:
                x1 = np.array([res["hits"][i][0][0] for i in back])
                t1 = np.array([res["hits"][i][0][1] for i in back])
                ap = res["apex"][sel]
                line += (f", turning heights {ap.min():.0f}-{ap.max():.0f} km, first-hop ranges "
                         f"{x1.min():.0f}-{x1.max():.0f} km ({len(sel) - len(back)} land beyond "
                         f"450 km), celerities {np.min(x1 / t1):.3f}-{np.max(x1 / t1):.3f} km/s; "
                         f"nearest return {x1.min():.0f} km at {(x1 / t1)[np.argmin(x1)]:.3f} km/s")
            print(line)
    axes[-1].set_xlabel("Range from the source (km)")
    handles = [Line2D([], [], color=RAY_COLORS[k], lw=1.4, label=lab) for k, lab in
               [("stratosphere", "turned back in the stratosphere"),
                ("thermosphere", "turned back in the thermosphere"),
                ("escapes", "not turned below 150 km")]]
    fig.legend(handles=handles, loc="outside lower center", ncols=3, fontsize=8.5)
    save(fig, "rays", palette=True)


NU_COLORS = [(0.25, COLORS["seismic"]), (0.40, COLORS["warn"])]


@figure
def fig_compliance(c_app: float = 340.0, rho: float = 2000.0):
    """compliance.png: v_z / p against the shear-wave speed beta, for a load moving at
    c_app: quasi-static (Sorrells 1971, dashed) and steady moving load (solid), with the
    measured ranges as bands. The model functions are compliance_static and
    compliance_moving above."""
    beta = np.logspace(2.0, np.log10(3000.0), 1500)
    fig, ax = new_figure(height_in=4.2)
    ax.axvspan(100.0, c_app, color=COLORS["light"], lw=0, zorder=0)
    ax.text(104, 0.0125, "air wave faster than\nthe ground's shear\nwaves ($\\beta < c_\\mathrm{app}$)",
            fontsize=8.5, color=COLORS["muted"], va="bottom")
    # measured ranges
    ax.axhspan(2.0, 7.0, xmin=0.0, xmax=0.955, color=COLORS["land"], lw=0, zorder=0.5)
    ax.text(1750, 3.7, "booms and blasts, published: 2–7", ha="right", va="center", fontsize=8.5,
            color=COLORS["text"])
    ax.axhspan(0.4, 1.6, xmin=0.0, xmax=0.955, color=COLORS["sky"], lw=0, zorder=0.5)
    ax.text(1750, 0.8, "SB.CPSLO, Stage 0: 0.4–1.6", ha="right", va="center", fontsize=8.5,
            color=BLUE_DARK)
    tr = ax.get_yaxis_transform()
    ax.plot([0.975, 0.975], [0.09, 50.0], transform=tr, color=COLORS["muted"], lw=3.5,
            solid_capstyle="butt", clip_on=False)
    ax.text(0.958, 0.09, "one blast, 105 sites:\n0.09–50", transform=tr, rotation=90,
            ha="right", va="bottom", fontsize=8, color=COLORS["muted"])
    # NEHRP site classes (shear-wave speed in the top 30 m)
    trx = ax.get_xaxis_transform()
    for lo, hi, name in [(100, 180, "soft soil"), (180, 360, "stiff soil"),
                         (360, 760, "dense soil,\nsoft rock"), (760, 3000, "rock")]:
        ax.plot([lo * 1.02, hi / 1.02], [0.975, 0.975], transform=trx, color=COLORS["muted"],
                lw=1.2, clip_on=False)
        ax.text(np.sqrt(lo * hi), 0.955, name, transform=trx, ha="center", va="top", fontsize=8,
                color=COLORS["muted"])
    for nu, color in NU_COLORS:
        stat = 1e6 * compliance_static(beta, nu, c_app, rho)
        mov = 1e6 * compliance_moving(beta, nu, c_app, rho)
        # quasi-static: full strength only where beta >= c_app; faded in the shaded region,
        # where neither model applies
        ok = beta >= c_app
        faded = beta <= beta[ok][0]          # up to the first full-strength point: no gap
        ax.loglog(beta[faded], stat[faded], color=color, ls="--", lw=1.4, alpha=0.35)
        ax.loglog(beta[ok], stat[ok], color=color, ls="--", lw=1.4,
                  label=f"ν = {nu:.2f}, quasi-static (Sorrells)")
        ax.loglog(beta, mov, color=color, ls="-", lw=1.6, label=f"ν = {nu:.2f}, moving load")
        b_r = c_app / (rayleigh_speed(1000.0, nu) / 1000.0)
        ax.axvline(b_r, color=color, lw=0.8, ls=":", ymax=0.88)
    ax.annotate("$c_R = c_\\mathrm{app}$:\nresonance", (367, 14), xytext=(410, 14), fontsize=8,
                color=COLORS["text"], va="center",
                arrowprops=dict(arrowstyle="-", color=COLORS["muted"], lw=0.7))
    ax.set_xlim(100, 3000)
    ax.set_ylim(0.01, 100)
    log_ticks(ax, "x")
    log_ticks(ax, "y")
    ax.set_xticks([100, 200, 300, 500, 1000, 2000, 3000])
    ax.set_xlabel("Shear-wave speed of the ground β (m/s)")
    ax.set_ylabel("Ground velocity per pressure (µm/s per Pa)")
    fig.legend(*ax.get_legend_handles_labels(), loc="outside lower center", ncols=2, fontsize=8.5)
    save(fig, "compliance")
    print(f"  c_app {c_app:.0f} m/s, rho {rho:.0f} kg/m3; um/s per Pa:")
    for nu, _ in NU_COLORS:
        b_r = c_app / (rayleigh_speed(1000.0, nu) / 1000.0)
        vals = ", ".join(
            f"beta {b:.0f}: static {1e6 * float(compliance_static(b, nu, c_app, rho)):.3g}, "
            f"moving {1e6 * float(compliance_moving(b, nu, c_app, rho)):.3g}"
            for b in (150, 300, 600, 1500))
        lim = ", ".join(f"{b:.0e}: {float(compliance_moving(b, nu, c_app, rho) / compliance_static(b, nu, c_app, rho)):.5f}"
                        for b in (3e3, 1e4, 1e5))
        print(f"    nu {nu:.2f} (c_R/beta {rayleigh_speed(1000.0, nu) / 1000.0:.4f}, resonance at "
              f"beta {b_r:.0f} m/s): {vals}; moving/static at beta {lim}")


SENSORS = [  # (sample, net, sta, cha, label, color, line style)
    ("sda-t1tl-a", "CI", "GATR", "HHZ", "CI.GATR HHZ: broadband (CMG-3T)",
     COLORS["seismic"], "-"),
    ("sda-t1tl-a", "CI", "LOC", "HHZ", "CI.LOC HHZ: broadband (MBB-2)",
     "#d97706", (0, (5, 2))),
    ("fh-stp-2", "1R", "FIREP", "EHZ", "1R.FIREP EHZ: 2 Hz geophone", "#7c2d12", (0, (2, 1.5))),
    ("nrol-179", "SB", "CPSLO", "HDF", "SB.CPSLO HDF, IU.DWPF BDF: infrasound (Hyperion)",
     COLORS["pressure"], "-"),
    ("crew-12", "N4", "060A", "BDF", "N4.060A BDF: infrasound (Hyperion IFS-4000)",
     BLUE_LIGHT, (0, (5, 2))),
    ("crew-12", "IU", "DWPF", "BDF", None, None, None),  # report only: same poles as SB.CPSLO
]


def corners(resp: dict, f: np.ndarray, amp: np.ndarray) -> tuple:
    """-3 dB frequencies below and above the sensitivity frequency (NaN if outside f)."""
    fs = resp["sensitivityFreq"]
    lo = f[(f < fs) & (amp < 1 / np.sqrt(2))]
    hi = f[(f > fs) & (amp < 1 / np.sqrt(2))]
    return (lo.max() if lo.size else np.nan), (hi.min() if hi.size else np.nan)


@figure
def fig_responses():
    """responses.png: amplitude response, normalized to 1 at the sensitivity frequency, from
    the samples' poles and zeros (digital stages left out, as response.js)."""
    f = np.logspace(-3, np.log10(50.0), 800)
    fine = np.logspace(-4, 3, 7001)
    fig, ax = new_figure(height_in=3.9)
    ax.axvspan(1.0, 10.0, color=COLORS["light"], lw=0, zorder=0)
    ax.text(np.sqrt(10.0), 2.2e-7, "the apps'\nband, 1–10 Hz", ha="center", va="bottom",
            fontsize=8.5, color=COLORS["muted"])
    ax.axvspan(0.1, 0.3, color=COLORS["land"], lw=0, zorder=0)
    ax.text(0.17, 2.2e-7, "ocean\nmicroseisms,\n0.1–0.3 Hz", ha="center", va="bottom",
            fontsize=8.5, color=COLORS["muted"])
    for slug, net, sta, cha, label, color, ls in SENSORS:
        chans = json.loads((SAMPLES / slug / "stations.json").read_text(encoding="utf-8"))["channels"]
        meta = next(c for c in chans if (c["net"], c["sta"], c["cha"]) == (net, sta, cha))
        resp = meta["response"]
        amp = np.abs(response(resp, f)) / resp["sensitivity"]
        if label:
            ax.loglog(f, amp, color=color, ls=ls, lw=1.6, label=label)
        amp_f = np.abs(response(resp, fine)) / resp["sensitivity"]
        lo, hi = corners(resp, fine, amp_f)
        poles = [complex(*p) for st in resp["stages"] for p in st["poles"]]
        low_poles = sorted({round(abs(p) / (2 * np.pi), 5) for p in poles if abs(p) / (2 * np.pi) < 5})
        print(f"  {net}.{sta}.{meta['loc']}.{cha}: {meta['sensor']}; sensitivity "
              f"{meta['sensitivity']:.6g} counts per {meta['units']} at {meta['sensitivityFreq']:g} Hz; "
              f"-3 dB at {lo:.4g} Hz and {hi:.4g} Hz; low poles at {low_poles} Hz; "
              f"{meta['sampleRate']:g} samples/s")
    ax.set_xlim(1e-3, 50)
    ax.set_ylim(1e-7, 3)
    log_ticks(ax, "x")
    ax.yaxis.set_major_locator(FixedLocator(10.0 ** np.arange(-7, 1)))
    ax.set_xlabel("Frequency (Hz)")
    ax.set_ylabel("Response / sensitivity")
    fig.legend(*ax.get_legend_handles_labels(), loc="outside lower center", ncols=2, fontsize=8.5)
    save(fig, "responses")


def boom_window(sample: dict, meta: dict) -> tuple:
    """The predicted boom window at a station (s after T0), as tools/stage0/coupling.py and
    docs/app/js/lib/coupling.js: landing + d/0.35 km/s - 45 s to landing + d/0.28 km/s + 30 s."""
    t_land, lz_lat, lz_lon = landing(sample)
    d = km_between(meta["lat"], meta["lon"], lz_lat, lz_lon)
    return t_land + d / 0.35 - 45.0, t_land + d / 0.28 + 30.0, d


def shocks(t: np.ndarray, p: np.ndarray, min_jump: float = 0.9, span_s: float = 0.05) -> list:
    """Sharp rises: pressure jumps of at least min_jump (Pa) within span_s, as (time at the
    middle of the rise, the jump, the value before, the value after)."""
    from scipy.signal import find_peaks
    k = int(round(span_s / (t[1] - t[0])))
    jump = p[k:] - p[:-k]
    idx, _ = find_peaks(jump, height=min_jump, distance=2 * k)
    return [(t[i] + 0.5 * span_s, jump[i], p[i], p[i + k]) for i in idx]


def main_n_wave(t: np.ndarray, p: np.ndarray, rises: list) -> dict | None:
    """The clearest N-wave: of consecutive shocks 0.2-1 s apart, the pair with the largest
    swing from the overpressure just after the first to the underpressure just before the
    second. Delta p: the peak in the 0.1 s after the front shock; tau: between the shocks."""
    best = None
    for (ta, *_), (tb, *_) in zip(rises, rises[1:]):
        if not 0.2 <= tb - ta <= 1.0:
            continue
        up = p[(t >= ta) & (t <= ta + 0.1)].max()
        down = p[(t >= tb - 0.1) & (t <= tb)].min()
        if best is None or up - down > best["swing"]:
            best = dict(front=ta, rear=tb, tau=tb - ta, dp=up, dp_t=t[(t >= ta) & (t <= ta + 0.1)][
                np.argmax(p[(t >= ta) & (t <= ta + 0.1)])], under=down, swing=up - down)
    return best


@figure
def fig_boom_waveform():
    """boom-waveform.png: the booster's boom on SB.CPSLO HDF (74 km from LZ-4), full response
    removed, 0.1-40 Hz: (a) NROL-179, (b) SDA T1TL-A."""
    band = (0.1, 40.0)
    fig, axes = new_figure(height_in=4.4, nrows=2, height_ratios=[3, 2])
    fig.get_layout_engine().set(hspace=0.06)
    for ax, slug, letter in zip(axes, ("nrol-179", "sda-t1tl-a"), "ab"):
        sample = load_sample(slug)
        tr, meta = get_trace(sample, "SB", "CPSLO", "HDF")
        to_units(tr, meta, full=True)
        pb = bandpass(tr, *band)
        t, p = rel_times(pb, sample["t0"]), pb.data
        lo, hi, d = boom_window(sample, meta)
        noise = p[(t > lo - 60) & (t < lo)].std()
        w = (t > lo) & (t < hi)
        onset = t[w][np.argmax(np.abs(p[w]) > 5 * noise)]
        view = (t >= onset - 0.8) & (t <= onset + 4.2)
        tv, pv = t[view], p[view]
        ax.axhline(0, color=COLORS["gray"], lw=0.7)
        ax.plot(tv, pv, color=COLORS["pressure"], lw=1.0)
        rises = shocks(tv, pv)
        n = main_n_wave(tv, pv, rises)
        title = sample["launch"]["title"]
        print(f"  {title}: SB.CPSLO HDF {d:.1f} km from LZ-4, {meta['sampleRate']:g} samples/s, "
              f"band {band[0]}-{band[1]} Hz, noise std {noise:.3f} Pa; boom window T+{lo:.0f}-{hi:.0f} s")
        print(f"    onset (|p| > 5 x noise) T+{onset:.2f} s; max +{pv.max():.2f} Pa at T+{tv[np.argmax(pv)]:.2f} s, "
              f"min {pv.min():.2f} Pa at T+{tv[np.argmin(pv)]:.2f} s, peak to peak {pv.max() - pv.min():.2f} Pa")
        print("    sharp rises (>= 0.9 Pa in 50 ms): " + (", ".join(
            f"T+{r[0]:.2f} s ({r[2]:+.2f} to {r[3]:+.2f} Pa)" for r in rises) or "none"))
        for r in rises:
            ax.plot(r[0], 1.75, "v", color=COLORS["text"], ms=5)
        if n:
            print(f"    clearest N-wave: front shock T+{n['front']:.2f} s, rear shock T+{n['rear']:.2f} s, "
                  f"tau {n['tau']:.2f} s, Delta p +{n['dp']:.2f} Pa (T+{n['dp_t']:.2f} s), "
                  f"underpressure {n['under']:.2f} Pa")
            ax.axvspan(n["front"], n["rear"], color=COLORS["sky"], lw=0, zorder=0)
            ax.annotate("", (n["dp_t"], n["dp"]), xytext=(n["dp_t"], 0),
                        arrowprops=dict(arrowstyle="<->", color=COLORS["text"], lw=1.0,
                                        shrinkA=0, shrinkB=0))
            ax.text(n["dp_t"] - 0.04, n["dp"] * 0.5, f"Δp = {n['dp']:.1f} Pa", ha="right",
                    va="center", fontsize=8.5, color=COLORS["text"],
                    bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=0.85))
            yb = -2.35
            ax.annotate("", (n["front"], yb), xytext=(n["rear"], yb),
                        arrowprops=dict(arrowstyle="<->", color=COLORS["text"], lw=1.0,
                                        shrinkA=0, shrinkB=0))
            ax.text(0.5 * (n["front"] + n["rear"]), yb - 0.12, f"τ = {n['tau']:.2f} s",
                    ha="center", va="top", fontsize=8.5, color=COLORS["text"])
            ax.text(tv[0] + 0.05, -2.55, "▼ sharp rises (shocks):\n   at least 0.9 Pa in 50 ms",
                    fontsize=8, color=COLORS["text"], va="center")
        else:
            ax.annotate(f"+{pv.max():.1f} Pa", (tv[np.argmax(pv)], pv.max()), xytext=(6, 2),
                        textcoords="offset points", fontsize=8.5, color=COLORS["text"])
            ax.annotate(f"{pv.min():.1f} Pa".replace("-", "−"), (tv[np.argmin(pv)], pv.min()),
                        xytext=(6, -2),
                        textcoords="offset points", fontsize=8.5, color=COLORS["text"], va="top")
            ax.text(tv[0] + 0.05, 1.0, "no sharp rises: a rounded boom", fontsize=8.5,
                    color=COLORS["text"], va="center")
        ax.set_title(f"({letter}) {title}, SB.CPSLO pressure, {d:.0f} km from the landing zone",
                     loc="left", fontsize=9.5)
        ax.set_xlim(tv[0], tv[-1])
        ax.set_ylabel("Pressure (Pa)")
    axes[0].set_ylim(-2.9, 2.0)
    axes[1].set_ylim(-1.4, 1.3)
    axes[1].set_xlabel("Time after liftoff (s)")
    save(fig, "boom-waveform")


def max_abs_corr(a: np.ndarray, b: np.ndarray, max_lag: int) -> tuple:
    """Largest |correlation| of a and b shifted by up to max_lag samples, and its lag
    (samples; positive: b later than a), as coupling.py."""
    n = min(len(a), len(b))
    a, b = a[:n], b[:n]
    best, best_lag, sign = 0.0, 0, 1.0
    for lag in range(-max_lag, max_lag + 1):
        x = a[max(0, -lag):n - max(0, lag)]
        y = b[max(0, lag):n + min(0, lag)]
        r = np.corrcoef(x, y)[0, 1]
        if abs(r) > best:
            best, best_lag, sign = abs(r), lag, np.sign(r)
    return best, best_lag, sign


@figure
def fig_cpslo_air_ground():
    """cpslo-air-ground.png: NROL-179's boom at SB.CPSLO, pressure (HDF) and vertical ground
    velocity (HHZ), 1-10 Hz, with the coupling numbers of coupling.py / coupling.js."""
    sample = load_sample("nrol-179")
    t0 = sample["t0"]
    p0, pm = get_trace(sample, "SB", "CPSLO", "HDF")
    v0, vm = get_trace(sample, "SB", "CPSLO", "HHZ")
    to_units(p0, pm, full=True)
    to_units(v0, vm, full=True)
    p, v = bandpass(p0, 1.0, 10.0), bandpass(v0, 1.0, 10.0)
    tp, tv = rel_times(p, t0), rel_times(v, t0)
    lo, hi, d = boom_window(sample, pm)
    tb = tp[np.argmax(np.abs(p.data) * ((tp > lo) & (tp < hi)))]
    wp, wv = (tp > tb - 5) & (tp < tb + 5), (tv > tb - 5) & (tv < tb + 5)
    ip, iv = np.flatnonzero(wp)[np.argmax(np.abs(p.data[wp]))], np.flatnonzero(wv)[np.argmax(np.abs(v.data[wv]))]
    P, V = abs(p.data[ip]), abs(v.data[iv])
    vn = np.percentile(np.abs(v.data[(tv > tb - 65) & (tv < tb - 15)]), 99.5)
    pn = np.percentile(np.abs(p.data[(tp > tb - 65) & (tp < tb - 15)]), 99.5)
    cc, lag, sign = max_abs_corr(p.data[wp], v.data[wv], int(p.stats.sampling_rate))
    from scipy.signal import hilbert
    hp = np.imag(hilbert(p.data[wp]))
    cc_h, lag_h, sign_h = max_abs_corr(hp, v.data[wv], int(p.stats.sampling_rate))
    ratio = V / P * 1e6
    print(f"  NROL-179, SB.CPSLO {d:.1f} km from LZ-4; boom window T+{lo:.0f}-{hi:.0f} s; "
          f"boom (largest |p|) at T+{tb:.2f} s")
    print(f"  1-10 Hz: peak |p| {P:.2f} Pa (noise {pn:.3f}), peak |v_z| {V * 1e6:.2f} um/s at "
          f"T+{tv[iv]:.2f} s (noise {vn * 1e6:.2f} um/s, {V / vn:.1f} x noise); ratio {ratio:.2f} um/s per Pa; "
          f"max |cc| {cc:.2f} at lag {lag / p.stats.sampling_rate:+.2f} s (sign {sign:+.0f}); "
          f"with the Hilbert transform of p: {cc_h:.2f} at lag {lag_h / p.stats.sampling_rate:+.2f} s "
          f"(sign {sign_h:+.0f})")
    fig, (ax_p, ax_v) = new_figure(height_in=4.0, nrows=2, sharex=True)
    view_p, view_v = (tp > tb - 8) & (tp < tb + 8), (tv > tb - 8) & (tv < tb + 8)
    for ax in (ax_p, ax_v):
        ax.axvspan(tb - 5, tb + 5, color=COLORS["light"], lw=0, zorder=0)
        ax.axhline(0, color=COLORS["gray"], lw=0.7)
    ax_p.plot(tp[view_p], p.data[view_p], color=COLORS["pressure"], lw=1.0)
    ax_p.plot(tp[ip], p.data[ip], "o", color=COLORS["text"], ms=4.5, zorder=5)
    ax_p.annotate(f"peak |$p$| = {P:.2f} Pa", (tp[ip], p.data[ip]), xytext=(8, 0),
                  textcoords="offset points", fontsize=8.5, va="center", color=COLORS["text"])
    ax_v.plot(tv[view_v], v.data[view_v] * 1e6, color=COLORS["seismic"], lw=1.0)
    ax_v.plot(tv[iv], v.data[iv] * 1e6, "o", color=COLORS["text"], ms=4.5, zorder=5)
    ax_v.annotate(f"peak |$v_z$| = {V * 1e6:.2f} µm/s", (tv[iv], v.data[iv] * 1e6), xytext=(8, 2),
                  textcoords="offset points", fontsize=8.5, va="bottom" if v.data[iv] > 0 else "top",
                  color=COLORS["text"])
    for s in (-1, 1):
        ax_v.axhline(s * vn * 1e6, color=COLORS["muted"], lw=0.9, ls=":")
    ax_v.text(tb - 7.9, vn * 1e6 * 1.15, f"noise before the boom: {vn * 1e6:.2f} µm/s", fontsize=8,
              color=COLORS["muted"], va="bottom")
    ax_p.text(tb - 4.9, 1.55, "±5 s window", fontsize=8, color=COLORS["muted"], va="top")
    ax_p.text(0.995, 0.97, f"{ratio:.2f} µm/s per Pa\ncorrelation {cc:.2f}", transform=ax_p.transAxes,
              ha="right", va="top", fontsize=9, color=COLORS["text"],
              bbox=dict(boxstyle="round,pad=0.3", fc="white", ec=COLORS["border"]))
    ax_p.set_ylabel("Pressure (Pa)")
    ax_v.set_ylabel("Ground velocity,\nvertical (µm/s)")
    ax_p.set_ylim(-2.0, 2.0)
    ax_v.set_ylim(-1.9, 1.9)
    ax_v.set_xlim(tb - 8, tb + 8)
    ax_v.set_xlabel("Time after liftoff (s)")
    ax_p.set_title("(a) SB.CPSLO HDF, pressure, 1–10 Hz", loc="left", fontsize=9.5)
    ax_v.set_title("(b) SB.CPSLO HHZ, ground motion, 1–10 Hz", loc="left", fontsize=9.5)
    save(fig, "cpslo-air-ground")


@figure
def fig_noise_spectra(hours=((10, "night: 03:00–04:00 PDT"), (17, "day: 10:00–11:00 PDT"))):
    """noise-spectra.png: CI.LOC HHZ ground acceleration PSD for a quiet night hour and a busy
    day hour of 2026-10-10 (UTC - 7 h local), with Peterson's (1993) NLNM and NHNM."""
    from obspy.signal.spectral_estimation import get_nhnm, get_nlnm
    from scipy.signal import welch
    sample = load_sample("sda-t1tl-a", day=True)
    tr, meta = get_trace(sample, "CI", "LOC", "HHZ")
    fs = tr.stats.sampling_rate
    day0 = UTCDateTime("2026-10-10T00:00:00Z")
    fig, ax = new_figure(height_in=3.9)
    ax.axvspan(1.0, 10.0, color=COLORS["light"], lw=0, zorder=0)
    ax.text(3.2, -172, "people, traffic,\nmachines (1–10 Hz)", ha="center", va="top",
            fontsize=8.5, color=COLORS["muted"])
    ax.text(0.021, -131, "high-noise model", fontsize=8, color=COLORS["muted"], va="bottom")
    ax.text(0.021, -183, "low-noise model", fontsize=8, color=COLORS["muted"], va="bottom")
    per, nlnm = get_nlnm()
    _, nhnm = get_nhnm()
    ax.semilogx(1 / per, nlnm, color=COLORS["gray"], lw=1.4, ls="--",
                label="Peterson's low- and high-noise models")
    ax.semilogx(1 / per, nhnm, color=COLORS["gray"], lw=1.4, ls="--")
    band_rms = {}
    for (hour, label), color in zip(hours, ("#7c2d12", COLORS["warn"])):
        t1 = day0 + hour * 3600
        seg = tr.slice(t1, t1 + 3600 - 1 / fs).copy()
        seg.detrend("demean")
        f, pxx = welch(seg.data, fs=fs, window="hann", nperseg=4096, noverlap=2048,
                       detrend="linear", average="median")
        f, pxx = f[1:], pxx[1:]
        h = np.abs(response(meta["response"], f))
        pv = pxx / h ** 2                         # (m/s)^2/Hz
        pa = pv * (2 * np.pi * f) ** 2            # (m/s^2)^2/Hz
        keep = (f >= 0.02) & (f <= 10.0)
        ax.semilogx(f[keep], 10 * np.log10(pa[keep]), color=color, lw=1.5,
                    label=f"CI.LOC, {label} ({hour:02d}–{hour + 1:02d} UTC)")
        b = (f >= 1.0) & (f <= 10.0)
        band_rms[hour] = np.sqrt(np.trapezoid(pv[b], f[b]))
        micro = (f > 0.05) & (f < 0.5)
        fp = f[micro][np.argmax(pa[micro])]
        print(f"  {hour:02d}-{hour + 1:02d} UTC ({label}): 1-10 Hz velocity RMS {band_rms[hour] * 1e9:.1f} nm/s; "
              f"microseism peak {fp:.3f} Hz ({1 / fp:.1f} s), {10 * np.log10(pa[micro].max()):.0f} dB; "
              f"PSD at 0.2/1/3/5 Hz: " + ", ".join(
                  f"{10 * np.log10(np.interp(x, f, pa)):.0f}" for x in (0.2, 1, 3, 5)) + " dB")
    (h_n, _), (h_d, _) = hours
    r = band_rms[h_d] / band_rms[h_n]
    print(f"  day/night 1-10 Hz RMS ratio {r:.2f} ({20 * np.log10(r):.1f} dB); Welch: 4096-sample "
          f"(164 s) Hann windows, 50 % overlap, median average; response removed by dividing by |H(f)|^2")
    ax.annotate("ocean microseisms", (0.19, -108), xytext=(0.022, -104), fontsize=8.5,
                color=COLORS["text"], va="center",
                arrowprops=dict(arrowstyle="-", color=COLORS["muted"], lw=0.7))
    ax.set_xlim(0.02, 10)
    ax.set_ylim(-190, -85)
    log_ticks(ax, "x")
    ax.set_xlabel("Frequency (Hz)")
    ax.set_ylabel("Ground acceleration PSD\n(dB re 1 (m/s²)²/Hz)")
    fig.legend(*ax.get_legend_handles_labels(), loc="outside lower center", ncols=2, fontsize=8.5)
    save(fig, "noise-spectra")


@figure
def fig_spectrogram(vmin: float = -175.0, vmax: float = -105.0):
    """spectrogram.png: SDA T1TL-A at CI.LOC HHZ, T0 - 1 to T0 + 20 min, counts to m/s by the
    sensitivity, a fixed dB scale. Windows as the Launch Explorer's spectrogram
    (docs/app/js/launch-explorer/detail-view.js, makeSpectrogram; lib/spectral.js, stft):
    nfft 1024 samples at 150 samples/s or more, 512 at 75 or more, else 256; Hann window
    (symmetric), each window's mean removed, 75 % overlap, one-sided PSD. Frequencies from
    1 Hz: below that the 0.2 Hz microseism leaks through the window and paints a band."""
    from scipy.signal import spectrogram
    sample = load_sample("sda-t1tl-a")
    t0 = sample["t0"]
    tr, meta = get_trace(sample, "CI", "LOC", "HHZ")
    to_units(tr, meta, full=False)
    tr.detrend("demean")
    seg = tr.slice(t0 - 60, t0 + 1200).copy()
    fs = seg.stats.sampling_rate
    nfft = 1024 if fs >= 150 else 512 if fs >= 75 else 256     # the app's rule
    hop = round(nfft * (1 - 0.75))
    f, tt, sxx = spectrogram(seg.data, fs=fs, window=np.hanning(nfft), nperseg=nfft,
                             noverlap=nfft - hop, nfft=nfft, detrend="constant",
                             scaling="density")
    tt = tt + (seg.stats.starttime - t0)
    db = 10 * np.log10(np.maximum(sxx, 1e-30))
    df = f[1] - f[0]
    f_lo = 1.0
    keep = (f + df / 2 > f_lo) & (f <= 50)
    pad = (sample["launch"]["pad"]["lat"], sample["launch"]["pad"]["lon"])
    d = km_between(meta["lat"], meta["lon"], *pad)
    t_land, lz_lat, lz_lon = landing(sample)
    d_lz = km_between(meta["lat"], meta["lon"], lz_lat, lz_lon)
    boom = t_land - BOOM_LEAD_S + d_lz / C_LINE
    # the boom stripe: the 1-10 Hz, 5 s RMS envelope's peak near the marker (as
    # launch_envelopes), and the spectrogram column with the most 1-10 Hz power
    b = bandpass(tr, 1.0, 10.0)
    tb = rel_times(b, t0)
    env = moving_rms(b.data, int(round(5 * b.stats.sampling_rate)))
    bw = (tb > boom - 30) & (tb < boom + 90)
    t_env = tb[bw][np.argmax(env[bw])]
    band = (f >= 1.0) & (f <= 10.0)
    col = (tt > boom - 30) & (tt < boom + 90)
    t_col = tt[col][np.argmax(sxx[band][:, col].sum(axis=0))]
    fig, ax = new_figure(height_in=3.6)
    # cell edges: frequency bins centered on f, times centered on tt
    fe = np.concatenate([f[keep] - df / 2, [f[keep][-1] + df / 2]])
    half = hop / fs / 2
    te = np.concatenate([tt - half, [tt[-1] + half]]) / 60.0
    mesh = ax.pcolormesh(te, fe, db[keep], cmap="magma", vmin=vmin, vmax=vmax, shading="flat",
                         rasterized=True)
    ax.set_yscale("log")
    ax.set_ylim(f_lo, 50)
    log_ticks(ax, "y")
    ax.set_yticks([1, 2, 5, 10, 20, 50])
    ax.grid(False)
    for x, label, ha in [(0.0, "liftoff ", "right"), (d / C_LINE, " sound from the pad", "left")]:
        ax.axvline(x / 60.0, color="white", lw=1.0, ls="--")
        ax.text(x / 60.0, 51, label, ha=ha, va="bottom", fontsize=8.5, color=COLORS["text"])
    # the boom marker in the apps' boom red (solid, as the Launch Explorer draws it), with a
    # thin white halo so it shows on the dark and the bright parts of the picture
    import matplotlib.patheffects as pe
    ax.axvline(boom / 60.0, color=COLORS["boom"], lw=1.3,
               path_effects=[pe.Stroke(linewidth=2.6, foreground="white"), pe.Normal()])
    ax.text(boom / 60.0, 51, " boom marker", ha="left", va="bottom", fontsize=8.5,
            color=COLORS["boom"])
    ax.set_xlim(-1, 20)
    ax.set_xticks(np.arange(0, 21, 2))
    ax.set_xlabel("Minutes after liftoff")
    ax.set_ylabel("Frequency (Hz)")
    cb = fig.colorbar(mesh, ax=ax, pad=0.01, fraction=0.04)
    cb.set_label("Ground velocity PSD\n(dB re 1 (m/s)²/Hz)")
    cb.outline.set_visible(False)
    save(fig, "spectrogram", palette=True)
    q = np.percentile(db[keep], [1, 50, 99, 99.9])
    print(f"  CI.LOC {d:.1f} km from the pad, {d_lz:.1f} km from LZ-4; sound line T+{d / C_LINE:.0f} s "
          f"({d / C_LINE / 60:.2f} min), boom marker T+{boom:.0f} s ({boom / 60:.2f} min); boom stripe: "
          f"1-10 Hz envelope peak T+{t_env:.0f} s ({t_env / 60:.2f} min), loudest 1-10 Hz column "
          f"T+{t_col:.0f} s ({t_col / 60:.2f} min); {fs:g} samples/s, {nfft}-sample Hann windows "
          f"({nfft / fs:.2f} s, {df:.3f} Hz steps), {hop}-sample hops ({hop / fs:.2f} s, 75 % overlap), "
          f"from {f_lo:g} Hz; color scale {vmin:.0f} to {vmax:.0f} dB; data percentiles 1/50/99/99.9: "
          + ", ".join(f"{x:.0f}" for x in q))


def main(argv: list) -> None:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # en dashes in the printout
    names = argv or list(FIGURES)
    unknown = [n for n in names if n not in FIGURES]
    if unknown:
        raise SystemExit(f"unknown figure(s): {', '.join(unknown)}; known: {', '.join(FIGURES)}")
    for name in names:
        print(f"\n== {name}")
        FIGURES[name]()


if __name__ == "__main__":
    main(sys.argv[1:])
