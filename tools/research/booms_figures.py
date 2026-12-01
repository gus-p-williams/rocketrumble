"""Figures for the planning notes on ascent booms and the NROL-136 late arrival (research
track, D11). Exploratory: the picks come from booms_ascent.py (made without a trajectory),
the gray windows from the approximate trajectories of trajectory.py (no winds).

What it makes (300 dpi, 7.5 in wide, in planning/img/research/)
--------------------------------------------------------------
1. ascent-section-1107.png, ascent-section-1027.png, ascent-section-0906.png: record
   sections for three droneship launches (USSF-432, the clearest; Starlink 15-16; Starlink
   15-24, early September, the contrast with no Ventura County arrival). Vertical ground
   velocity, 1-10 Hz, response removed (booms_ascent.load_traces), the stations 60 km and
   more from the pad (CI.SMI included), sorted by distance from the pad, 250-700 s after
   T0; each trace scaled to its own peak in the window. Marks: the ascent-boom verdicts in
   tools/research/data/ascent-booms.json (filled triangle: seen; open: possible), at the
   onset. Light gray bar per trace: when sound from the supersonic ascent (Mach > 1 up to
   MECO) could arrive along a straight path at 0.31-0.34 km/s
   (trajectory.arrival_window(key, lat, lon, celerity=(0.31, 0.34), supersonic_only=True,
   max_alt_km = the model's MECO altitude, elev_m = the station's elevation); limiting
   the altitude to MECO's keeps the second stage out, since the first stage climbs all the
   way to MECO). Blue line: sound from the pad at 0.34 km/s. Brown station names: Ventura
   County (Natural Earth county polygon).
2. nrol136-late-arrival.png: the stations 135 km and more from LZ-4, 595-1050 s after T0,
   NROL-136 (left) and SDA T1TL-A, 2026-10-10 (right, for comparison). Each trace scaled to
   its own peak in the window. Marks: the flyback-boom onsets (blue) and, at NROL-136, the
   late-arrival onsets (magenta; filled seen, open possible) from ascent-booms.json. Lines
   from LZ-4 starting at LL2's landing time minus 40 s (NROL-136 414 s, SDA 399 s): 0.34
   km/s (direct), 0.30 and 0.28 km/s (stratospheric return), 0.24 km/s (thermospheric).
   Orange tick per trace: the latest time any direct sound from the ascent could arrive
   (trajectory.arrival_window upper bound, supersonic_only=False, celerity 0.31 km/s; all
   trajectory points below 80 km).

How to run
----------
Use the rocketrumble conda env. Offline from the caches (corridor_check.py's waveforms,
booms_ascent.py's StationXML, trajectory.py's data, Natural Earth counties); about 3 min:

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/booms_figures.py
    ... booms_figures.py --only late        # only the NROL-136 figure
    ... booms_figures.py --only 2026-11-07T0048

No requests. No Raspberry Shake data (AM, D5).
"""

import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
for p in (HERE, ROOT):
    if p not in sys.path:
        sys.path.insert(0, p)

import booms_ascent as ba  # noqa: E402  (also sets the DLL path for scipy on Windows)
import trajectory as tj  # noqa: E402

import numpy as np  # noqa: E402
from obspy import UTCDateTime  # noqa: E402

IMG = os.path.join(ROOT, "planning", "img", "research")
ASCENT = os.path.join(HERE, "data", "ascent-booms.json")

SECTIONS = [("2026-11-07T0048", "ascent-section-1107.png"),
            ("2026-10-27T0725", "ascent-section-1027.png"),
            ("2026-09-06T1426", "ascent-section-0906.png")]
SECTION_WINDOW = (250.0, 700.0)
SECTION_DMIN = 60.0
LATE_PANELS = [("2026-11-22T1223", 454.0), ("2026-10-10T0739", 439.0)]  # key, LL2 landing (s)
LATE_WINDOW = (595.0, 1050.0)   # starts early enough to show the latest direct ascent sound
LATE_DMIN = 135.0
LATE_SPEEDS = [(0.34, "0.34 km/s: direct", "-", "tab:blue"),
               (0.30, "0.30 km/s: stratospheric return", "--", "tab:green"),
               (0.28, "0.28 km/s: stratospheric return", ":", "tab:green"),
               (0.24, "0.24 km/s: thermospheric return", "-.", "tab:purple")]

DPI = 300
WIDTH_IN = 7.5
FS = 8
VENTURA_COLOR = "#a0522d"   # as the county names on the maps (tools/maps/basemap.py)
GRAY_BAR = "#dcdcdc"
TICK_COLOR = "darkorange"   # latest direct sound from the ascent (late-arrival figure)
CREDIT = "Data: Southern California Seismic Network (CI, doi:10.7914/SN/CI) via SCEDC. Picks: booms_ascent.py."


def ventura_stations(stations):
    """Station ids inside Ventura County (Natural Earth admin-2 polygon, cached)."""
    from shapely.geometry import Point
    from tools.maps import basemap as bm
    cty = bm.read_ne("counties", offline=True)
    poly = cty[(cty["REGION"] == "CA") & (cty["NAME"] == "Ventura")].geometry.iloc[0]
    return {s["id"] for s in stations if poly.contains(Point(s["lon"], s["lat"]))}


def mission(L):
    return L["name"].split("|", 1)[-1].replace("(Dedicated SSO Rideshare)", "").strip()


def _style():
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    plt.rcParams.update({"font.size": FS, "axes.titlesize": FS + 1, "axes.labelsize": FS,
                         "xtick.labelsize": FS, "ytick.labelsize": FS, "legend.fontsize": FS})
    return plt


def _trace_rows(ax, traces, t0, rows, window, gain=0.46):
    """Each trace scaled to its own peak in the window, one row per station (row i at y=i);
    stations without a trace leave their row empty."""
    for i, s in enumerate(rows):
        if s not in traces:
            continue
        tr = traces[s]
        t = ba.times_after_t0(tr, t0)
        sel = (t >= window[0]) & (t <= window[1])
        x = tr.data[sel]
        pk = np.max(np.abs(x)) if len(x) else 0.0
        if pk > 0:
            ax.plot(t[sel], i + gain * x / pk, color="k", lw=0.35, rasterized=True, zorder=3)


def _row_labels(ax, rows, geo, key, ventura):
    ax.set_yticks(range(len(rows)))
    ax.set_yticklabels([f"{s.split('.')[1]} {geo[s][key]:.0f} km" for s in rows])
    for lab, s in zip(ax.get_yticklabels(), rows):
        if s in ventura:
            lab.set_color(VENTURA_COLOR)
            lab.set_fontweight("bold")
    ax.tick_params(axis="y", length=0)
    ax.set_ylim(-0.7, len(rows) - 0.3)


def section_figure(key, path, meta, inv, geo, ascent, ventura):
    """Record section of one droneship launch (see the module docstring, item 1)."""
    plt = _style()
    from matplotlib.lines import Line2D
    from matplotlib.patches import Patch
    L = next(x for x in meta["launches"] if x["key"] == key)
    t0 = UTCDateTime(L["t0"])
    traces = ba.load_traces(L, meta["stations"], inv)
    rows = sorted([s for s in traces if geo[s]["km_pad"] >= SECTION_DMIN or s == "CI.SMI"],
                  key=lambda s: geo[s]["km_pad"])
    ver = next(x for x in ascent["launches"] if x["key"] == key)["stations"]
    by_id = {s["id"]: s for s in meta["stations"]}
    tr_model = tj.load(key)
    meco_alt = tr_model["meco"]["alt_km"]

    n = len(rows)
    fig = plt.figure(figsize=(WIDTH_IN, 0.235 * n + 2.0))
    ax = fig.add_axes([0.15, 1.25 / (0.235 * n + 2.0), 0.83, 1 - 1.75 / (0.235 * n + 2.0)])
    for i, s in enumerate(rows):
        st = by_id[s]
        w1, w2 = tj.arrival_window(key, st["lat"], st["lon"], celerity=(0.31, 0.34), supersonic_only=True,
                                   max_alt_km=meco_alt + 1e-6, elev_m=st.get("elev_m") or 0.0)
        ax.fill_between([w1, w2], i - 0.45, i + 0.45, color=GRAY_BAR, lw=0, zorder=1)
    _trace_rows(ax, traces, t0, rows, SECTION_WINDOW)
    pad = [(geo[s]["km_pad"] / ba.V_SOUND, i) for i, s in enumerate(rows)]
    ax.plot([p[0] for p in pad], [p[1] for p in pad], color="tab:blue", lw=0.8, zorder=2)
    for i, s in enumerate(rows):
        e = ver.get(s, {})
        if e.get("verdict") in ("seen", "possible") and e.get("onset_s") is not None:
            filled = e["verdict"] == "seen"
            ax.plot([e["onset_s"]], [i + 0.38], marker="v", ms=5, color="red", ls="none",
                    mfc="red" if filled else "white", mew=0.9, zorder=4)
    _row_labels(ax, rows, geo, "km_pad", ventura)
    ax.set_xlim(*SECTION_WINDOW)
    ax.set_xlabel("seconds after liftoff (T0)")
    ax.grid(axis="x", color="0.85", lw=0.4, zorder=0)
    ax.set_axisbelow(True)
    landing = {"droneship": "booster to a droneship", "LZ-4": "booster to LZ-4"}.get(L["landing"], L["landing"])
    ax.set_title(f"{mission(L)}, {L['t0'][:10]} {L['t0'][11:16]} UTC; {landing}; "
                 f"model launch azimuth {tr_model['azimuth_deg']:.0f}\u00b0", loc="left")
    handles = [Line2D([], [], marker="v", color="red", ls="none", ms=5, label="ascent boom seen"),
               Line2D([], [], marker="v", color="red", mfc="white", ls="none", ms=5, label="possible"),
               Line2D([], [], color="tab:blue", lw=0.8, label="sound from the pad, 0.34 km/s"),
               Patch(color=GRAY_BAR, label="direct sound from the supersonic ascent")]
    ax.legend(handles=handles, loc="upper center", bbox_to_anchor=(0.45, -0.075 * 16 / n - 0.01),
              ncol=4, frameon=False, handlelength=1.4, columnspacing=1.0, handletextpad=0.4)
    foot = ("1-10 Hz vertical ground velocity, response removed; each trace scaled to its own peak in "
            "the window. Brown names: Ventura County.\n"
            "Gray: direct sound from the supersonic ascent, approximate trajectory, straight rays at "
            "0.31-0.34 km/s, no winds (for exploration).\n" + CREDIT)
    fig.text(0.01, 0.008, foot, ha="left", va="bottom", fontsize=FS - 0.5, color="0.25")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fig.savefig(path, dpi=DPI)
    plt.close(fig)
    return path


def late_figure(path, meta, inv, geo, ascent, ventura):
    """NROL-136 late arrival with SDA T1TL-A beside it (see the module docstring, item 2)."""
    plt = _style()
    from matplotlib.lines import Line2D
    by_id = {s["id"]: s for s in meta["stations"]}
    loaded = {}
    for key, _ in LATE_PANELS:
        L = next(x for x in meta["launches"] if x["key"] == key)
        loaded[key] = (L, ba.load_traces(L, meta["stations"], inv))
    rows = sorted({s for _, (L, trs) in loaded.items() for s in trs if geo[s]["km_lz4"] >= LATE_DMIN},
                  key=lambda s: geo[s]["km_lz4"])
    n = len(rows)
    height = 0.3 * n + 2.6
    fig, axes = plt.subplots(1, 2, figsize=(WIDTH_IN, height), sharey=True)
    fig.subplots_adjust(left=0.135, right=0.985, top=1 - 0.42 / height, bottom=1.95 / height, wspace=0.06)
    la = {LATE_PANELS[0][0]: ascent["late_arrival_nrol136"]}
    la.update(ascent["late_arrival_other_lz4"])
    for ax, (key, landing_s) in zip(axes, LATE_PANELS):
        L, traces = loaded[key]
        t0 = UTCDateTime(L["t0"])
        _trace_rows(ax, traces, t0, rows, LATE_WINDOW)
        for i, s in enumerate(rows):
            if s not in traces:
                ax.text(LATE_WINDOW[0] + 5, i, "no data", fontsize=FS - 1, color="0.5", va="center")
        t_src = landing_s - ba.FLYBACK_LEAD
        for v, lab, ls, col in LATE_SPEEDS:
            ax.plot([t_src + geo[s]["km_lz4"] / v for s in rows], range(n), ls=ls, color=col, lw=0.9,
                    zorder=2, label=lab)
        for i, s in enumerate(rows):
            st = by_id[s]
            latest = tj.arrival_window(key, st["lat"], st["lon"], celerity=(0.31,), supersonic_only=False,
                                       elev_m=st.get("elev_m") or 0.0)[1]
            ax.plot([latest, latest], [i - 0.45, i + 0.45], color=TICK_COLOR, lw=2.0, zorder=4,
                    solid_capstyle="butt")
            e = la.get(key, {}).get("stations", {}).get(s, {})
            fl = e.get("flyback")
            if fl:
                ax.plot([fl["onset_s"]], [i + 0.38], marker="v", ms=5, color="blue", ls="none", zorder=5)
            lt = e.get("late")
            verdict = e.get("late_verdict")
            if lt and key == LATE_PANELS[0][0] and verdict in ("seen", "possible"):
                ax.plot([lt["onset_s"]], [i + 0.38], marker="v", ms=5.5, color="magenta", ls="none",
                        mfc="magenta" if verdict == "seen" else "white", mew=1.0, zorder=5)
        ax.set_xlim(*LATE_WINDOW)
        ax.set_xticks(np.arange(600, LATE_WINDOW[1] + 1, 100))
        ax.grid(axis="x", color="0.85", lw=0.4, zorder=0)
        ax.set_axisbelow(True)
        ax.set_xlabel("seconds after T0")
        ax.set_title(f"{mission(L)}, {L['t0'][:10]}", loc="left")
    _row_labels(axes[0], rows, geo, "km_lz4", ventura)
    handles = [Line2D([], [], marker="v", color="blue", ls="none", ms=5, label="flyback-boom onset"),
               Line2D([], [], marker="v", color="magenta", ls="none", ms=5.5, label="late arrival seen"),
               Line2D([], [], marker="v", color="magenta", mfc="white", ls="none", ms=5.5, label="possible"),
               Line2D([], [], color=TICK_COLOR, lw=2.0, label="latest direct sound from the ascent (0.31 km/s)")]
    handles += [Line2D([], [], ls=ls, color=col, lw=0.9, label=lab) for _, lab, ls, col in LATE_SPEEDS]
    fig.legend(handles=handles, loc="lower left", bbox_to_anchor=(0.005, 0.5 / height), ncol=2,
               frameon=False, handlelength=2.2, columnspacing=1.2, handletextpad=0.5)
    foot = ("Distances from LZ-4. Lines from LZ-4 start at the LL2 landing time minus 40 s (414 s and 399 s). "
            "1-10 Hz vertical velocity,\neach trace scaled to its own peak in the window. Brown names: Ventura "
            "County. SDA T1TL-A: flyback onsets only (no late\narrival found there). " + CREDIT)
    fig.text(0.005, 0.008, foot, ha="left", va="bottom", fontsize=FS - 0.5, color="0.25")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fig.savefig(path, dpi=DPI)
    plt.close(fig)
    return path


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", action="append", help="a launch key of a section, or 'late'")
    args = ap.parse_args()
    meta = ba.load_corridor()
    geo = ba.station_geometry(meta["stations"])
    inv, _ = ba.inventory(offline=True)
    with open(ASCENT, encoding="utf-8") as f:
        ascent = json.load(f)
    ventura = ventura_stations(meta["stations"])
    for key, name in SECTIONS:
        if args.only and key not in args.only:
            continue
        print("wrote", os.path.relpath(section_figure(key, os.path.join(IMG, name), meta, inv, geo, ascent,
                                                      ventura), ROOT))
    if not args.only or "late" in args.only:
        print("wrote", os.path.relpath(late_figure(os.path.join(IMG, "nrol136-late-arrival.png"), meta, inv,
                                                   geo, ascent, ventura), ROOT))


if __name__ == "__main__":
    main()
