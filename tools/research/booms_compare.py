"""Ascent booms against the approximate trajectory model and the upper winds, fall 2026
(research track, D11). EXPLORATORY: the model is approximate, for exploration.

What it does
------------
Reads the picks (tools/research/data/ascent-booms.json, from booms_ascent.py, made without
any trajectory) and the model (tools/research/trajectory.py and data/trajectories.json),
and writes tools/research/data/ascent-booms-vs-model.json and
planning/img/research/ascent-booms-season.png.

1. Emission times. For every pick with verdict "seen" or "possible", find the time t_e on
   the model track at which sound leaving the rocket would reach the station at the
   picked onset along a straight path at a constant speed c:
       t_e + |station - r(t_e)| / c = onset.
   c = 0.29, 0.31, 0.33 and 0.34 km/s. 0.33-0.34 km/s stands for a near-direct path from
   the rocket; 0.28-0.31 km/s is typical of sound returned from the stratosphere. The
   first root is kept (the track includes the second stage to MECO + 60 s). For c = 0.33
   the point is reported (time, position, altitude, Mach) with the azimuth from the
   station to it, to compare with the observed sweep direction. If the rocket was not
   yet supersonic at t_e, that path cannot carry a boom.
2. Carpets. From trajectories.json: whether any picked station lies inside the model's
   straight-ray or windless carpet, and how far the nearest carpet point is.
3. NROL-136 (2026-11-22T1223) late arrival. For each station with the late arrival:
   the delay after the flyback boom; the average speed from LZ-4 if the sound left
   when the flyback boom did (LL2 landing T0 + 454 s minus 40 s = T0 + 414 s), to compare
   with direct sound (0.33-0.34 km/s), a stratospheric return (about 0.28-0.31 km/s) and a
   thermospheric return (about 0.22-0.26 km/s); and the average speed an ascent origin
   would need (the slowest and fastest over every track point below 80 km).
4. Upper winds. NOAA IGRA 2.2 radiosondes from Vandenberg (USM00072393, 00 and 12 UTC;
   the year-to-date file, cached in tools/research/.cache/igra/). For each launch the
   nearest sounding (within 18 h): the mean zonal wind (u, positive toward the east) and
   meridional wind in layers 10-15, 15-20, 20-25 and 25-32 km (most balloons burst near
   31 km), and the effective sound speed toward 80 deg (the direction the ascent booms swept the corridor),
   c_eff = c(T) + wind component toward 80 deg, relative to its value near the ground.
   Winds above about 15 km steer ascent booms (BYU acoustics group; literature.md 17, 19,
   21). The soundings end near 30 km, below much of the emission (17-55 km), so they are
   a guide, not a propagation model.
5. Figure: per launch, the number of mainland corridor stations with the ascent boom
   (seen, and possible), with the San Miguel Island impulse marked; below it, the zonal
   wind at 15-20, 20-25 and 25-32 km from every sounding, September to November.

How to run
----------
    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/booms_compare.py
    ... booms_compare.py --offline     # no requests (the IGRA file must be cached)

Requests: one GET for the IGRA year-to-date file, cached (2026-11-30: 3 GETs and 2 HEADs
to find its name, logged in .cache/requests.log). Requests carry no personal details.
"""

import argparse
import io
import json
import math
import os
import sys
import time
import zipfile
from datetime import datetime, timedelta, timezone

if os.name == "nt":
    _libbin = os.path.join(sys.prefix, "Library", "bin")
    if os.path.isdir(_libbin) and _libbin not in os.environ.get("PATH", ""):
        os.environ["PATH"] = _libbin + os.pathsep + os.environ.get("PATH", "")
        os.add_dll_directory(_libbin)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.dirname(HERE))  # tools/, for maps.basemap

from maps import basemap as bm  # noqa: E402  (sets the DLL path before matplotlib)
import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.dates as mdates  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import requests  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402

import trajectory as tj  # noqa: E402

DATA = os.path.join(HERE, "data")
CACHE = os.path.join(HERE, ".cache")
PICKS = os.path.join(DATA, "ascent-booms.json")
CORRIDOR = os.path.join(DATA, "corridor-availability.json")
TRAJ = os.path.join(DATA, "trajectories.json")
OUT = os.path.join(DATA, "ascent-booms-vs-model.json")
FIG = os.path.join(ROOT, "planning", "img", "research", "ascent-booms-season.png")
IGRA_URL = ("https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/access/"
            "data-y2d/USM00072393-data-beg2026.txt.zip")
IGRA_ZIP = os.path.join(CACHE, "igra", "USM00072393-data-beg2026.txt.zip")
LOG = os.path.join(CACHE, "requests.log")
UA = "RocketRumble-research/1.0 (python requests)"

SPEEDS = (0.29, 0.31, 0.33, 0.34)       # km/s
LZ4_SRC_S = 454.0 - 40.0                # NROL-136: LL2 landing minus 40 s
NROL136 = "2026-11-22T1223"
PROP_AZ = 80.0                           # deg: the direction the ascent booms swept
LAYERS = ((10, 15), (15, 20), (20, 25), (25, 32))   # most balloons burst near 31 km
VENTURA = {"CI.RYS", "CI.WGR", "CI.ABL", "CI.LMY", "CI.GDF", "CI.CVW", "CI.CHK", "CI.MOP",
           "CI.FMO", "CI.CLO", "CI.SMT", "CI.MES", "CI.LVY", "CI.CHI", "CI.STC", "CI.SES",
           "CI.MPI", "CI.BCW", "CI.CDM", "CI.FRM"}  # for labels only (by eye from the map)


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def rnd(x, n=1):
    return None if x is None or (isinstance(x, float) and math.isnan(x)) else round(float(x), n)


# ---------------------------------------------------------------------------- 1. emission times

def emission_times(T, lat, lon, elev_m, onset):
    """First track time t_e with t_e + distance / c = onset, for each c in SPEEDS."""
    P = tj.ecef(T["lat"], T["lon"], T["alt_km"])
    g = tj.ecef(lat, lon, elev_m / 1000.0)
    D = np.linalg.norm(P - g[None, :], axis=1)
    out = {}
    for c in SPEEDS:
        f = T["t"] + D / c - onset
        idx = np.nonzero(np.diff(np.sign(f)))[0]
        if not len(idx):
            out[c] = None
            continue
        i = int(idx[0])
        w = f[i] / (f[i] - f[i + 1])
        te = float(T["t"][i] + w * (T["t"][i + 1] - T["t"][i]))
        pt = {k: float(T[k][i] + w * (T[k][i + 1] - T[k][i]))
              for k in ("lat", "lon", "alt_km", "mach", "downrange_km")}
        out[c] = {"t": round(te, 1), "lat": round(pt["lat"], 4), "lon": round(pt["lon"], 4),
                  "alt_km": round(pt["alt_km"], 1), "mach": round(pt["mach"], 2),
                  "downrange_km": round(pt["downrange_km"], 1),
                  "supersonic": bool(pt["mach"] > 1.0)}
    return out


def compare_launches(picks, stations, traj):
    res = {}
    for L in picks["launches"]:
        key = L["key"]
        T = tj.load(key)
        tl = traj["launches"][key]
        rows = {}
        for sid, s in L["stations"].items():
            if s.get("verdict") not in ("seen", "possible") or s.get("onset_s") is None:
                continue
            st = stations[sid]
            em = emission_times(T, st["lat"], st["lon"], st["elev_m"], s["onset_s"])
            e33 = em[0.33]
            az = (gps2dist_azimuth(st["lat"], st["lon"], e33["lat"], e33["lon"])[1]
                  if e33 else None)
            ts = tl["stations"].get(sid, {})
            rows[sid] = {
                "verdict": s["verdict"], "onset_s": s["onset_s"], "km_pad": s["km_pad"],
                "pgv_um_s": s.get("pgv_um_s"), "snr10": s.get("snr10"),
                "emit": {f"c{c:.2f}": em[c] for c in SPEEDS},
                "az_to_source_c033_deg": rnd(az, 0),
                "inside_straight_carpet": ts.get("inside_straight_carpet"),
                "reaches_windless": ts.get("reaches_windless"),
                "nearest_straight_carpet_km": ts.get("nearest_straight_carpet_km"),
                "nearest_windless_carpet_km": ts.get("nearest_windless_carpet_km"),
                "window_direct_s": ts.get("window_direct_s"),
            }
        main = {k: v for k, v in rows.items() if k != "CI.SMI" and v["verdict"] == "seen"}
        summ = {"n_mainland_seen": len(main)}
        for c in SPEEDS:
            e = [v["emit"][f"c{c:.2f}"] for v in main.values() if v["emit"][f"c{c:.2f}"]]
            if e:
                t = [x["t"] for x in e]
                summ[f"c{c:.2f}"] = {
                    "n": len(e), "t_emit_median": rnd(np.median(t)),
                    "t_emit_range": [rnd(min(t)), rnd(max(t))],
                    "alt_km_median": rnd(np.median([x["alt_km"] for x in e])),
                    "mach_median": rnd(np.median([x["mach"] for x in e]), 2),
                    "frac_supersonic": rnd(np.mean([x["supersonic"] for x in e]), 2),
                    "n_no_root": len(main) - len(e)}
        if main:
            az = [v["az_to_source_c033_deg"] for v in main.values()
                  if v["az_to_source_c033_deg"] is not None]
            summ["az_to_source_c033_median_deg"] = rnd(np.median(az), 0) if az else None
            summ["inside_straight_carpet"] = sum(bool(v["inside_straight_carpet"]) for v in main.values())
            summ["reaches_windless"] = sum(bool(v["reaches_windless"]) for v in main.values())
            near = [v["nearest_windless_carpet_km"] for v in main.values()
                    if v["nearest_windless_carpet_km"] is not None]
            summ["nearest_windless_carpet_km_range"] = [rnd(min(near)), rnd(max(near))] if near else None
            inwin = [v["window_direct_s"] and v["window_direct_s"][0] - 5 <= v["onset_s"]
                     <= v["window_direct_s"][1] + 5 for v in main.values()]
            summ["onset_in_direct_window"] = int(sum(bool(x) for x in inwin))
        sweep = (L["summary"].get("sweep_fit") or {})
        summ["sweep_back_az_deg"] = sweep.get("back_az_deg")
        summ["sweep_v_app_km_s"] = sweep.get("v_app_km_s")
        smi = rows.get("CI.SMI")
        if smi and smi["verdict"] == "seen":
            summ["smi"] = {"onset_s": smi["onset_s"], "pgv_um_s": smi["pgv_um_s"],
                           "emit_c033": smi["emit"]["c0.33"],
                           "nearest_straight_carpet_km": smi["nearest_straight_carpet_km"]}
        res[key] = {"label": L["label"], "landing": L["landing"],
                    "azimuth_deg": tl["azimuth_deg"],
                    "inclination_flag": tl.get("inclination_flag"),
                    "summary": summ, "stations": rows}
    return res


# ---------------------------------------------------------------------------- 3. NROL-136

def late_arrival(picks, stations):
    la = picks["late_arrival_nrol136"]["stations"]
    T = tj.load(NROL136)
    sel = T["alt_km"] <= tj.EMIT_MAX_ALT_KM
    P = tj.ecef(T["lat"][sel], T["lon"][sel], T["alt_km"][sel])
    te = T["t"][sel]
    rows = {}
    for sid, s in la.items():
        if s.get("late_verdict") not in ("seen", "possible") or "late" not in s:
            continue
        st = stations[sid]
        t_late = s["late"]["onset_s"]
        t_fb = s.get("flyback", {}).get("onset_s")
        d = s["km_lz4"]
        g = tj.ecef(st["lat"], st["lon"], st["elev_m"] / 1000.0)
        D = np.linalg.norm(P - g[None, :], axis=1)
        ok = te < t_late
        need = D[ok] / (t_late - te[ok])
        rows[sid] = {
            "verdict": s["late_verdict"], "km_lz4": d, "flyback_onset_s": t_fb,
            "late_onset_s": t_late,
            "late_minus_flyback_s": rnd(t_late - t_fb) if t_fb else None,
            "speed_from_lz4_at_414s_km_s": rnd(d / (t_late - LZ4_SRC_S), 3),
            "flyback_speed_from_lz4_at_414s_km_s": rnd(d / (t_fb - LZ4_SRC_S), 3) if t_fb else None,
            "ascent_origin_speed_needed_km_s": [rnd(need.min(), 3), rnd(need.max(), 3)],
            "predicted_s": {
                "direct_0.34": rnd(LZ4_SRC_S + d / 0.34),
                "strat_0.31": rnd(LZ4_SRC_S + d / 0.31), "strat_0.28": rnd(LZ4_SRC_S + d / 0.28),
                "thermo_0.26": rnd(LZ4_SRC_S + d / 0.26), "thermo_0.22": rnd(LZ4_SRC_S + d / 0.22)},
            "late_over_flyback_pgv": rnd(s["late"]["pgv_um_s"] / s["flyback"]["pgv_um_s"], 2)
            if t_fb else None,
        }
    seen = [r for r in rows.values() if r["verdict"] == "seen"]
    summ = {
        "n_seen": len(seen), "n_possible": len(rows) - len(seen),
        "speed_from_lz4_range_km_s": [min(r["speed_from_lz4_at_414s_km_s"] for r in seen),
                                      max(r["speed_from_lz4_at_414s_km_s"] for r in seen)],
        "ascent_speed_needed_max_km_s": max(r["ascent_origin_speed_needed_km_s"][1] for r in seen),
        "delay_range_s": [min(r["late_minus_flyback_s"] for r in seen if r["late_minus_flyback_s"]),
                          max(r["late_minus_flyback_s"] for r in seen if r["late_minus_flyback_s"])],
        "source_time_s": LZ4_SRC_S,
        "note": "speeds are distance from LZ-4 over the time since T0 + 414 s (the flyback "
                "boom's start); the ascent speeds are the straight-line distance from each "
                "track point below 80 km over the time left",
    }
    return {"summary": summ, "stations": rows}


# ---------------------------------------------------------------------------- 4. upper winds

def log_request(url, status, size):
    os.makedirs(CACHE, exist_ok=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(f"{now_iso()}\tGET\t{status}\t{size}\t{url}\t0\n")


def igra_text(offline):
    if not os.path.exists(IGRA_ZIP):
        if offline:
            raise SystemExit(f"--offline and {IGRA_ZIP} is not cached")
        r = requests.get(IGRA_URL, headers={"User-Agent": UA}, timeout=120)
        log_request(IGRA_URL, r.status_code, len(r.content))
        time.sleep(0.2)
        r.raise_for_status()
        os.makedirs(os.path.dirname(IGRA_ZIP), exist_ok=True)
        with open(IGRA_ZIP, "wb") as f:
            f.write(r.content)
    with zipfile.ZipFile(IGRA_ZIP) as z:
        name = z.namelist()[0]
        return z.read(name).decode("ascii", "replace")


def igra_soundings(text, start="2026-08-15"):
    """Soundings since start: list of {time, z_km, T_K, u, v} (IGRA 2.2 fixed columns)."""
    out, cur = [], None
    t_start = datetime.fromisoformat(start).replace(tzinfo=timezone.utc)

    def num(s):
        s = s.strip()
        try:
            v = int(s)
        except ValueError:
            return None
        return None if v in (-9999, -8888) else v

    for line in text.splitlines():
        if line.startswith("#"):
            y, mo, d, h = int(line[13:17]), int(line[18:20]), int(line[21:23]), int(line[24:26])
            h = 0 if h == 99 else h
            t = datetime(y, mo, d, h, tzinfo=timezone.utc)
            cur = None
            if t >= t_start:
                cur = {"time": t, "z": [], "T": [], "u": [], "v": []}
                out.append(cur)
            continue
        if cur is None:
            continue
        gph, temp = num(line[16:21]), num(line[22:27])
        wdir, wspd = num(line[40:45]), num(line[46:51])
        if gph is None or temp is None or wdir is None or wspd is None:
            continue
        sp = wspd / 10.0
        a = math.radians(wdir)
        cur["z"].append(gph / 1000.0)
        cur["T"].append(temp / 10.0 + 273.15)
        cur["u"].append(-sp * math.sin(a))
        cur["v"].append(-sp * math.cos(a))
    for s in out:
        for k in ("z", "T", "u", "v"):
            s[k] = np.array(s[k])
        o = np.argsort(s["z"])
        for k in ("z", "T", "u", "v"):
            s[k] = s[k][o]
    return [s for s in out if len(s["z"]) > 5]


def layer_stats(s):
    """Mean u, v and c_eff toward PROP_AZ per layer; c_eff relative to the lowest level."""
    a = math.radians(PROP_AZ)
    c = 20.05 * np.sqrt(s["T"])
    ceff = c + s["u"] * math.sin(a) + s["v"] * math.cos(a)
    out = {"top_km": rnd(s["z"].max()), "ceff_ground_m_s": rnd(ceff[0])}
    for lo, hi in LAYERS:
        m = (s["z"] >= lo) & (s["z"] < hi)
        if m.sum() >= 2:
            out[f"{lo}-{hi}km"] = {"u": rnd(s["u"][m].mean()), "v": rnd(s["v"][m].mean()),
                                   "ceff_minus_ground_m_s": rnd(ceff[m].mean() - ceff[0])}
        else:
            out[f"{lo}-{hi}km"] = None
    return out


def winds_for_launches(snds, launches):
    res = {}
    for key, L in launches.items():
        t0 = datetime.fromisoformat(L["t0"].replace("Z", "+00:00"))
        best = min(snds, key=lambda s: abs((s["time"] - t0).total_seconds()))
        dt_h = (best["time"] - t0).total_seconds() / 3600.0
        if abs(dt_h) > 18:
            res[key] = {"sounding": None, "note": "no sounding within 18 h (the file ends "
                        + snds[-1]["time"].strftime("%Y-%m-%d %H UTC") + ")"}
            continue
        res[key] = {"sounding": best["time"].strftime("%Y-%m-%dT%H:%MZ"),
                    "hours_from_t0": rnd(dt_h), **layer_stats(best)}
    return res


# ---------------------------------------------------------------------------- 5. figure

def season_figure(cmp, snds, launches, path):
    fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(7.5, 5.6), sharex=True,
                                   gridspec_kw={"height_ratios": [1.15, 1.0], "hspace": 0.12})
    groups = {"droneship, 158°": bm.PALETTE[0], "droneship, 171°": bm.PALETTE[1],
              "LZ-4 return": bm.PALETTE[2]}
    for key, c in cmp.items():
        t0 = datetime.fromisoformat(launches[key]["t0"].replace("Z", "+00:00"))
        if c["landing"] == "LZ-4":
            g = "LZ-4 return"
        else:
            g = "droneship, 171°" if c["azimuth_deg"] > 165 else "droneship, 158°"
        main = [v for k, v in c["stations"].items() if k != "CI.SMI"]
        ns = sum(v["verdict"] == "seen" for v in main)
        npos = sum(v["verdict"] == "possible" for v in main)
        x = mdates.date2num(t0)
        ax1.bar(x, ns, width=1.6, color=groups[g], edgecolor="white", linewidth=0.6, zorder=3)
        ax1.bar(x, npos, bottom=ns, width=1.6, facecolor="white", edgecolor=groups[g],
                linewidth=0.9, hatch="////", zorder=3)
        if "smi" in c["summary"]:
            ax1.plot(x, -1.6, marker="^", ms=5.5, color="#333333", clip_on=False, zorder=4)
    ax1.set_ylim(-2.6, 30)
    ax1.axhline(0, color="#999999", lw=0.6, zorder=2)
    ax1.set_ylabel("Mainland stations\nwith the ascent boom", fontsize=8.5)
    ax1.grid(axis="y", color="#e5e5e5", lw=0.6, zorder=0)
    h = [plt.Rectangle((0, 0), 1, 1, color=v) for v in groups.values()]
    h.append(plt.Rectangle((0, 0), 1, 1, facecolor="white", edgecolor="#555555", hatch="////"))
    h.append(plt.Line2D([], [], marker="^", ls="", color="#333333", ms=5.5))
    ax1.legend(h, [f"seen: {g}" for g in groups] + ["possible", "San Miguel I. impulse"],
               fontsize=7.5, ncol=3, loc="upper left", frameon=False, borderaxespad=0.2,
               handlelength=1.4, columnspacing=1.0)
    ax1.set_title("Ascent booms in the corridor and the upper winds at Vandenberg, fall 2026",
                  fontsize=9.5, loc="left")

    # Ordered layers: one hue, light to dark (not the categorical colors used above).
    cols = {"15-20km": "#b9a7dd", "20-25km": "#7f62bd", "25-32km": "#3b2470"}
    for lay, col in cols.items():
        lo, hi = (int(x) for x in lay[:-2].split("-"))
        xs, ys = [], []
        for s in snds:
            m = (s["z"] >= lo) & (s["z"] < hi)
            if m.sum() >= 2:
                xs.append(mdates.date2num(s["time"]))
                ys.append(s["u"][m].mean())
        ax2.plot(xs, ys, color=col, lw=1.2, marker="o", ms=1.8, label=f"{lo}-{hi} km")
    ax2.axhline(0, color="#555555", lw=0.8)
    for key in cmp:
        x = mdates.date2num(datetime.fromisoformat(launches[key]["t0"].replace("Z", "+00:00")))
        ax2.axvline(x, color="#cccccc", lw=0.6, zorder=0)
    ax2.set_ylabel("Zonal wind (m/s)\n+ toward the east", fontsize=8.5)
    ax2.legend(fontsize=7.5, loc="upper left", frameon=False, title="Radiosonde layer mean",
               title_fontsize=7.5)
    ax2.grid(axis="y", color="#e5e5e5", lw=0.6)
    ax2.set_xlim(mdates.date2num(datetime(2026, 8, 28)), mdates.date2num(datetime(2026, 12, 2)))
    ax2.xaxis.set_major_locator(mdates.MonthLocator())
    ax2.xaxis.set_minor_locator(mdates.DayLocator(bymonthday=(8, 15, 22)))
    ax2.xaxis.set_major_formatter(mdates.DateFormatter("%b 1"))
    for ax in (ax1, ax2):
        ax.tick_params(labelsize=8)
        for sp in ("top", "right"):
            ax.spines[sp].set_visible(False)
    fig.text(0.01, 0.005,
             "Top: 1-10 Hz picks on the corridor seismometers (booms_ascent.py; mainland = not "
             "San Miguel I.). Gray lines below: launch times.\nWinds: NOAA IGRA 2.2, Vandenberg "
             "(USM00072393), 00 and 12 UTC, to 2026-11-23. Seismic data: SCEDC (CI), EarthScope "
             "(SB), NCEDC (PG).\nLaunches: Launch Library 2. Exploratory.",
             fontsize=6.8, color="#444444", va="bottom")
    fig.subplots_adjust(left=0.12, right=0.98, top=0.93, bottom=0.17)
    fig.savefig(path, dpi=150)
    plt.close(fig)


# ---------------------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--offline", action="store_true", help="no requests")
    args = ap.parse_args()

    picks = json.load(open(PICKS, encoding="utf-8"))
    corr = json.load(open(CORRIDOR, encoding="utf-8"))
    traj = json.load(open(TRAJ, encoding="utf-8"))
    stations = {s["id"]: s for s in corr["stations"]}
    launches = {L["key"]: L for L in corr["launches"]}

    cmp = compare_launches(picks, stations, traj)
    late = late_arrival(picks, stations)
    snds = igra_soundings(igra_text(args.offline))
    winds = winds_for_launches(snds, {k: launches[k] for k in cmp})
    for k in cmp:
        cmp[k]["upper_winds"] = winds[k]

    out = {
        "provenance": {
            "generated_utc": now_iso(), "script": "tools/research/booms_compare.py",
            "status": "exploratory; the trajectory model is approximate, for exploration",
            "inputs": ["tools/research/data/ascent-booms.json",
                       "tools/research/data/trajectories.json",
                       "tools/research/data/corridor-availability.json"],
            "emission_method": "first track time t_e with t_e + straight distance / c = picked "
                               "onset; c in km/s; track to MECO + 60 s",
            "speeds_km_s": list(SPEEDS),
            "upper_winds": {"source": "NOAA NCEI IGRA 2.2, station USM00072393 (Vandenberg)",
                            "doi": "10.7289/V5X63K0Q", "url": IGRA_URL,
                            "accessed": "2026-11-30",
                            "last_sounding": snds[-1]["time"].strftime("%Y-%m-%dT%H:%MZ"),
                            "propagation_azimuth_deg": PROP_AZ,
                            "note": "nearest sounding within 18 h; layer means of u (east +) "
                                    "and v (north +); c_eff = 20.05 sqrt(T) + wind toward "
                                    "the azimuth, minus its value at the lowest level"},
        },
        "launches": cmp,
        "nrol136_late_arrival": late,
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1)
    season_figure(cmp, snds, launches, FIG)

    print(f"wrote {OUT} and {FIG}")
    print("launch                    n  te033 med [range]   alt  Mach  sup | te031 sup | te029 sup "
          "| az_src sweep | win | u20-25 u25-32 ceff20-25")
    for k, c in cmp.items():
        s = c["summary"]
        w = c["upper_winds"]
        lay = (lambda name: (w.get(name) or {}) if w.get("sounding") else {})
        u1, u2 = lay("20-25km").get("u"), lay("25-32km").get("u")
        ce = lay("20-25km").get("ceff_minus_ground_m_s")
        if "c0.33" in s:
            a, b, d = s["c0.33"], s.get("c0.31", {}), s.get("c0.29", {})
            print(f"{c['label']:24s} {s['n_mainland_seen']:2d}  {a['t_emit_median']:5.0f} "
                  f"[{a['t_emit_range'][0]:3.0f}-{a['t_emit_range'][1]:3.0f}] {a['alt_km_median']:4.0f} "
                  f"{a['mach_median']:4.1f} {a['frac_supersonic']:.2f} | {b.get('t_emit_median')} "
                  f"{b.get('frac_supersonic')} | {d.get('t_emit_median')} {d.get('frac_supersonic')} | "
                  f"{s.get('az_to_source_c033_median_deg')} {s.get('sweep_back_az_deg')} | "
                  f"{s.get('onset_in_direct_window')} | {u1} {u2} {ce}")
        else:
            print(f"{c['label']:24s} {s['n_mainland_seen']:2d}  -  | {u1} {u2} {ce} | smi "
                  f"{(s.get('smi') or {}).get('onset_s')}")
    print("NROL-136 late arrival:", json.dumps(late["summary"]))
    for sid, r in late["stations"].items():
        print(f"  {sid:7s} {r['verdict']:8s} {r['km_lz4']:6.1f} km  fb {r['flyback_onset_s']}  "
              f"late {r['late_onset_s']}  delay {r['late_minus_flyback_s']}  "
              f"v(LZ4) {r['speed_from_lz4_at_414s_km_s']}  ascent needs {r['ascent_origin_speed_needed_km_s']}"
              f"  pgv ratio {r['late_over_flyback_pgv']}")


if __name__ == "__main__":
    main()
