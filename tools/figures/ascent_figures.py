"""Figures for the science page "Ascent booms and their footprints" (docs/science/): four of
session D4's research figures (planning/research-booms-fall2026.md, planning/img/research/)
redrawn for the website. Same data and message, made for a 700 px column: fewer labels, the
site's colors and sizes (tools/figures/style.py), no captions or credits inside the figure
(the page carries them). The results are EXPLORATORY, as in D4's report.

What it makes (docs/science/img/, 7 in wide at 200 dpi = 1400 px)
-------------------------------------------------------------------
1. ascent-booms-map.png: two maps side by side. (a) the four launches 09-02 to 09-17,
   (b) the 15 launches from 09-20 to 11-30 (D4's groups b-d merged). Corridor seismometers
   colored by the share of the group's launches (with data at the station) that gave them
   an ascent boom ("seen"; a station with only "possible" picks is an open ring); the model
   tracks to MECO; the windless carpet of one launch, hatched (a: 09-02 Starlink 15-23,
   b: 11-07 USSF-432; both fly 158 deg, so the two carpets are the same); SLC-4E (LZ-4 is
   0.4 km west of it); rings at 50, 100 and 150 km; Santa Barbara and Ventura (Oxnard
   left out: too close to Ventura and the Oxnard-plain stations); a scale bar. As
   booms_maps.py, figure 1, without the sweep arrows and the Ventura County shading.
2. ascent-booms-season.png: (top) per launch, the number of mainland corridor stations
   (San Miguel Island left out) with the ascent boom, seen and possible; (bottom) the mean
   zonal wind at 25-32 km over Vandenberg from every radiosonde, westerly positive, with
   the late-September reversal (09-24 to 09-29, D4 section 3.3) shaded. A dashed line marks
   09-20, the first launch with the boom. As booms_compare.py, but one wind layer.
3. ascent-section-1107.png: USSF-432 (2026-11-07) record section, stations 60 km and more
   from the pad (67-163 km, CI.SMI at 70 km included), sorted by distance, 250-700 s after
   liftoff. Vertical ground velocity, 1-10 Hz, response removed, each trace scaled to its
   own peak. Ascent-boom picks (filled: seen; open: possible); gray bars: when direct sound
   from the supersonic ascent could arrive (model to MECO, straight rays at 0.31-0.34 km/s,
   no winds); gray line: sound from the pad at 0.34 km/s. As booms_figures.py, item 1.
4. nrol136-late-arrival.png: stations 135 km and more from LZ-4, 650-1050 s after liftoff,
   (a) NROL-136 (2026-11-22), (b) SDA T1TL-A (2026-10-10) for comparison. Flyback-boom
   onsets, the late arrival at NROL-136 (filled: seen; open: possible), and lines from LZ-4
   starting at LL2's landing time minus 40 s (414 s and 399 s) at 0.34 km/s (direct), 0.30
   and 0.28 km/s (stratospheric return) and 0.24 km/s (thermospheric return). As
   booms_figures.py, item 2, without the ticks for the latest direct ascent sound.

Inputs
------
In the repo: tools/research/data/ascent-booms.json (picks and verdicts), trajectories.json
(model tracks, through tools/research/trajectory.py), corridor-availability.json (stations,
launches). D4's modules are imported, not edited: booms_ascent.py (waveforms, responses),
trajectory.py (carpets, arrival windows), booms_maps.py (carpet grid, station counts),
booms_compare.py (radiosonde reader), tools/maps/basemap.py (map base).

Every figure also needs the research cache, tools/research/.cache/ (git-ignored, about
270 MB). On Gus's machine it exists ONLY in the main folder,
G:\\GIT_Repo\\2026_11_RocketRumble\\tools\\research\\.cache (MAIN_CACHE below), not in
worktrees. The script uses this checkout's own cache when there is one, else MAIN_CACHE;
--cache DIR picks another. It only reads it:
- naturalearth/ (coast, islands, counties): the map (1);
- igra/USM00072393-data-beg2026.txt.zip (NOAA IGRA 2.2, Vandenberg): the winds (2);
- http/ (the corridor check's cached dataselect answers and the StationXML): the record
  sections (3, 4).

On a fresh clone (no cache anywhere), build it with D4's scripts (tools/research/ and
tools/maps/; the same files on main and in this branch), from the repo root, in this order.
They need network access: steps 1 and 3 to the FDSN data centers (SCEDC, NCEDC,
EarthScope), step 1 also to the Launch Library 2 development server, step 2 to Natural
Earth, step 4 to NOAA NCEI. Each logs its requests in .cache/requests.log.
1. tools/research/corridor_check.py --no-figures: station lists, availability and the
   waveforms of the 19 launches (dataselect: about 85 requests, 250 MB, 15 min) into http/.
2. tools/maps/basemap.py --view corridor: the three Natural Earth layers (about 5.5 MB)
   into naturalearth/ (its demo map goes to .cache/figures/).
3. tools/research/booms_ascent.py --online --no-figures --launch 2026-11-22T1223: the
   three StationXML files (responses: SCEDC, NCEDC, EarthScope) into http/ (with --launch
   it writes no JSON).
4. tools/research/booms_compare.py: the IGRA year-to-date file into igra/. A later
   download holds more soundings, so ascent-booms-season.png can gain points at its end.
Steps 1 and 4 also rewrite committed files (data/corridor-availability.json,
data/ascent-booms-vs-model.json, planning/img/research/ascent-booms-season.png): restore
them with git checkout so the figures use the committed picks. trajectory.py is not
needed: its results are committed (data/trajectories.json).

How to run
----------
Use the rocketrumble conda env (no "conda activate" needed). Offline and deterministic:
every network connection is refused, and the modules' download paths are set to offline.
About 1 min for all four.

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/figures/ascent_figures.py [name ...]

name: map, season, section, late (or the file names without .png); none = all four.
--cache DIR: the research cache (default above).

No Raspberry Shake data (network AM, D5).
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.dont_write_bytecode = True   # no __pycache__ in tools/research/ or tools/maps/ (D4's folders)
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from style import COLORS, DPI, FULL_WIDTH_IN, new_figure, save_png  # noqa: E402  (DLL path first)

ROOT = HERE.parents[1]
TOOLS = ROOT / "tools"
RESEARCH = TOOLS / "research"
DATA = RESEARCH / "data"
for _p in (str(RESEARCH), str(TOOLS)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

# The default research cache when this checkout has none: D4's cache in the main folder on
# Gus's machine (worktrees have no cache; read only). Elsewhere pass --cache DIR, or build
# tools/research/.cache/ in this checkout (see "Inputs" in the docstring).
MAIN_CACHE = Path(r"G:\GIT_Repo\2026_11_RocketRumble\tools\research\.cache")

import matplotlib.dates as mdates  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import matplotlib.patheffects as pe  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.patches import Patch  # noqa: E402

# ---------------------------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------------------------
TRACE = COLORS["seismic"]          # ground motion is always brown
PICK = COLORS["boom"]              # boom onsets: red, as the boom marks in the apps
LATE = COLORS["purple"]            # NROL-136's late arrival
LINE = COLORS["muted"]             # sound lines (gray, as in the Launch Explorer)
WINDOW = "#e3e6ea"                 # direct sound from the supersonic ascent (gray bars)
SEEN_MOST, SEEN_SOME = COLORS["seismic"], "#fdba74"   # one hue, light to dark (orange-300, -800)
NEVER = COLORS["gray"]
CARPET = COLORS["pressure"]        # a boom carpet is where boom pressure reaches the ground
WIND = COLORS["teal"]
PAD_COLOR = COLORS["error"]

EARLY = ["2026-09-02T0842", "2026-09-06T1426", "2026-09-10T1542", "2026-09-17T0107"]
FIRST_WITH_BOOM = "2026-09-20T0147"
MAP_EXTENT_KM = (-100, 200, -195, 55)   # km east and north of SLC-4E
MAP_CARPETS = {"a": "2026-09-02T0842", "b": "2026-11-07T0048"}
# Town labels in the Santa Barbara Channel, below the town: (dx, dy) in points, alignment.
# Oxnard is left out: its square would sit among the Oxnard-plain stations (CHI, LVY).
MAP_TOWNS = {"Santa Barbara": (-12, -7, "center"), "Ventura": (-5, -8, "right")}

SECTION_KEY = "2026-11-07T0048"
SECTION_WINDOW = (250.0, 700.0)
SECTION_DMIN = 60.0

LATE_PANELS = [("2026-11-22T1223", 454.0, "NROL-136, 2026-11-22"),
               ("2026-10-10T0739", 439.0, "SDA T1TL-A, 2026-10-10")]   # key, LL2 landing (s)
LATE_WINDOW = (650.0, 1050.0)
LATE_DMIN = 135.0
LINE_HALO = [pe.Stroke(linewidth=3.0, foreground="white"), pe.Normal()]   # speed lines over traces
LATE_SPEEDS = [(0.34, "-", "0.34 km/s: direct"),
               (0.30, (0, (6, 3)), "0.30 km/s: stratospheric"),
               (0.28, (0, (1.2, 2.2)), "0.28 km/s: stratospheric"),
               (0.24, (0, (7, 2.5, 1.5, 2.5)), "0.24 km/s: thermospheric")]

WIND_LAYER = (25, 32)                       # km; most balloons burst near 31 km
REVERSAL = ("2026-09-24", "2026-09-29")    # 25-31 km winds turn westerly (D4 section 3.3)


# ---------------------------------------------------------------------------------------------
# Offline, read-only cache
# ---------------------------------------------------------------------------------------------
def no_network():
    """Refuse every network connection in this process: the figures are made offline."""
    import socket

    def refuse(*args, **kwargs):
        raise RuntimeError("ascent_figures.py runs offline: network access refused")

    socket.socket.connect = refuse
    socket.socket.connect_ex = refuse
    socket.create_connection = refuse


def use_cache(cache: Path):
    """Point D4's modules at the research cache (read only) and set them offline."""
    if not (cache / "http").is_dir():
        raise SystemExit(f"research cache not found: {cache} (see the docstring; --cache DIR)")
    import corridor_check as cc
    import trajectory as tj
    import booms_compare as bc
    from maps import basemap as bm
    cc.CACHE, cc.HTTP_CACHE = str(cache), str(cache / "http")
    cc.FIGS, cc.LOG = str(cache / "figures"), str(cache / "requests.log")
    cc.OFFLINE, cc.REFRESH = True, False
    tj.CACHE, tj.HTTP_CACHE, tj.LOG = str(cache), str(cache / "http"), str(cache / "requests.log")
    tj.OFFLINE = True
    bm.CACHE, bm.NE_CACHE = str(cache), str(cache / "naturalearth")
    bm.LOG, bm.FIGURES = str(cache / "requests.log"), str(cache / "figures")
    bc.CACHE, bc.LOG = str(cache), str(cache / "requests.log")
    bc.IGRA_ZIP = str(cache / "igra" / "USM00072393-data-beg2026.txt.zip")


def load_json(name):
    with open(DATA / name, encoding="utf-8") as f:
        return json.load(f)


def finish_png(fig, name, colors=256):
    """save_png, then store it with an adaptive palette (no dithering): the same pixels to
    the eye at about a third of the size. Deterministic: the same bytes on a re-run."""
    from PIL import Image
    path = save_png(fig, name)
    im = Image.open(path).convert("RGB")
    im.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(
        path, optimize=True, dpi=(DPI, DPI))
    print(f"wrote {path.relative_to(ROOT)}: {path.stat().st_size / 1024:.0f} KB")
    return path


def bold_title(ax, letter, text, **kw):
    """'(a) text' as a left-aligned axes title, the letter in bold."""
    ax.set_title(rf"$\bf{{({letter})}}$ {text}", loc="left", **kw)


# ---------------------------------------------------------------------------------------------
# 1. Map: where the ascent booms were seen, before and after 09-20
# ---------------------------------------------------------------------------------------------
STATION_STYLE = {  # class -> marker kwargs
    "never": dict(marker="o", ms=3.8, mfc="white", mec=NEVER, mew=0.8),
    "possible": dict(marker="o", ms=5.0, mfc="white", mec=SEEN_MOST, mew=1.3),
    "some": dict(marker="o", ms=5.6, mfc=SEEN_SOME, mec=COLORS["text"], mew=0.5),
    "most": dict(marker="o", ms=5.6, mfc=SEEN_MOST, mec=COLORS["text"], mew=0.5),
}


def station_class(n):
    n_data, n_seen, n_possible = n
    if n_seen == 0:
        return "possible" if n_possible else "never"
    return "most" if n_seen / n_data >= 0.5 else "some"


def draw_carpet(m, key):
    import booms_maps as bmaps
    grid = bmaps.carpet_grid(m, key)
    if grid is None:
        return
    xc, yc, z = grid
    from maps import basemap as bm
    with plt.rc_context({"hatch.color": CARPET, "hatch.linewidth": 0.7}):
        m.ax.contourf(xc, yc, z, levels=[bmaps.CARPET_LEVEL, z.max() + 1], colors="none",
                      hatches=["////"], zorder=bm.Z["shade"] + 0.2)
    m.ax.contour(xc, yc, z, levels=[bmaps.CARPET_LEVEL], colors=CARPET, linewidths=1.0,
                 zorder=bm.Z["coast"] + 0.1)


def fig_map():
    from maps import basemap as bm
    import booms_maps as bmaps
    import trajectory as tj
    bm.LAND, bm.OCEAN = COLORS["land"], COLORS["sea"]
    booms = load_json("ascent-booms.json")
    corridor = load_json("corridor-availability.json")
    coords = {s["id"]: (s["lat"], s["lon"]) for s in corridor["stations"]
              if s["summary"]["falcon9_yes"] + s["summary"]["falcon9_gap"] > 0}   # PG.NPD: no data
    keys_all = [L["key"] for L in booms["launches"]]
    later = [k for k in keys_all if k not in EARLY]
    groups = [("a", f"09-02 to 09-17: {len(EARLY)} launches", EARLY),
              ("b", f"09-20 to 11-30: {len(later)} launches", later)]

    W, ml, gap = FULL_WIDTH_IN, 0.03, 0.14
    pw = (W - 2 * ml - gap) / 2
    x0, x1, y0, y1 = MAP_EXTENT_KM
    ph = pw * (y1 - y0) / (x1 - x0)
    title_h, foot = 0.30, 0.82
    H = foot + ph + title_h
    fig = plt.figure(figsize=(W, H))
    for i, (tag, title, keys) in enumerate(groups):
        ax = fig.add_axes([(ml + i * (pw + gap)) / W, foot / H, pw / W, ph / H])
        m = bm.BaseMap(extent_km=MAP_EXTENT_KM, ax=ax, foot_in=foot, offline=True)
        m.fs.update(town=9, ring=8.5, island=8.5, scale=8.5)
        m.draw_base(counties=True)
        m.rings((50,), labels=False)
        m.rings((100, 150), label_az=210)
        draw_carpet(m, MAP_CARPETS[tag])
        for k in keys:
            tr = tj.load(k)
            s1 = tr["stage"] == 1
            m.plot(tr["lat"][s1], tr["lon"][s1], color=COLORS["text"], lw=1.1, zorder=bm.Z["track"],
                   solid_capstyle="round")
        counts = bmaps.group_stations(booms, set(keys))
        cls = {sid: station_class(counts[sid]) for sid in coords if sid in counts}
        for c in ("never", "possible", "some", "most"):
            ids = [sid for sid, k in cls.items() if k == c]
            if ids:
                la, lo = zip(*(coords[s] for s in ids))
                m.points(la, lo, ls="", zorder=bm.Z["station"], **STATION_STYLE[c])
        x, y = m.xy(*bm.PADS["SLC-4E"])
        ax.plot(x, y, "*", ms=12, mfc=PAD_COLOR, mec=COLORS["text"], mew=0.6, zorder=bm.Z["pad"])
        for name, (dx, dy, ha) in MAP_TOWNS.items():
            la, lo, _ = bm.TOWNS[name]
            x, y = m.xy(la, lo)
            ax.plot(x, y, "s", ms=3.6, color=COLORS["text"], mec="white", mew=0.5, zorder=bm.Z["station"] + 0.5)
            ax.annotate(name, (x, y), xytext=(dx, dy), textcoords="offset points", ha=ha, va="top",
                        fontsize=9, color=COLORS["text"], zorder=bm.Z["station_label"])
        m.islands(["San Miguel I."])
        if tag == "a":
            m.scale_bar(50, pos=(0.05, 0.86))
        m.finish()
        for sp in ax.spines.values():
            sp.set_edgecolor(COLORS["muted"])
            sp.set_linewidth(0.8)
            sp.set_visible(True)
        bold_title(ax, tag, title, pad=4)
        print(f"  map ({tag}): " + ", ".join(f"{c} {sum(v == c for v in cls.values())}"
                                            for c in ("most", "some", "possible", "never")))

    handles = [
        Line2D([], [], ls="", label="boom at half or more", **STATION_STYLE["most"]),
        Line2D([], [], ls="", label="boom at fewer than half", **STATION_STYLE["some"]),
        Line2D([], [], ls="", label="possible only", **STATION_STYLE["possible"]),
        Line2D([], [], ls="", label="no boom", **STATION_STYLE["never"]),
        Line2D([], [], marker="*", ls="", ms=11, mfc=PAD_COLOR, mec=COLORS["text"], mew=0.6,
               label="SLC-4E and LZ-4"),
        Line2D([], [], color=COLORS["text"], lw=1.1, label="model track to MECO"),
        Patch(fc="none", ec=CARPET, hatch="////", lw=1.0, label="windless carpet (model)"),
        Line2D([], [], color=bm.RING, lw=0.9, alpha=0.6, label="50, 100, 150 km from SLC-4E"),
    ]
    with plt.rc_context({"hatch.color": CARPET}):
        fig.legend(handles=handles, loc="upper center", ncol=3, bbox_to_anchor=(0.5, (foot - 0.04) / H),
                   frameon=False, columnspacing=1.4, handletextpad=0.5, labelspacing=0.45)
    return finish_png(fig, "ascent-booms-map")


# ---------------------------------------------------------------------------------------------
# 2. Season: stations with the boom, and the upper winds
# ---------------------------------------------------------------------------------------------
def wind_series():
    """(times, mean zonal wind in WIND_LAYER) for every Vandenberg sounding, as booms_compare.py."""
    import booms_compare as bc
    snds = bc.igra_soundings(bc.igra_text(offline=True))
    lo, hi = WIND_LAYER
    t, u = [], []
    for s in snds:
        m = (s["z"] >= lo) & (s["z"] < hi)
        if m.sum() >= 2:
            t.append(s["time"])
            u.append(float(s["u"][m].mean()))
    return t, np.array(u), snds[-1]["time"]


def fig_season():
    model = load_json("ascent-booms-vs-model.json")["launches"]
    corridor = load_json("corridor-availability.json")
    t0s = {L["key"]: datetime.fromisoformat(L["t0"].replace("Z", "+00:00")) for L in corridor["launches"]}
    times, u, last = wind_series()

    # cross-check: the per-launch winds in ascent-booms-vs-model.json are points of this series
    for key, c in model.items():
        w = c["upper_winds"]
        if w.get("sounding") and w.get("25-32km"):
            ts = datetime.strptime(w["sounding"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)
            j = times.index(ts)
            assert abs(round(u[j], 1) - w["25-32km"]["u"]) < 0.051, (key, u[j], w["25-32km"]["u"])

    fig, (ax1, ax2) = new_figure(FULL_WIDTH_IN, 4.5, nrows=2, sharex=True,
                                 gridspec_kw={"height_ratios": [1.05, 1.0]})
    for key, c in model.items():
        main = [v for sid, v in c["stations"].items() if sid != "CI.SMI"]
        n_seen = sum(v["verdict"] == "seen" for v in main)
        n_pos = sum(v["verdict"] == "possible" for v in main)
        x = mdates.date2num(t0s[key])
        ax1.bar(x, n_seen, width=1.5, color=SEEN_MOST, ec="white", lw=0.5, zorder=3)
        ax1.bar(x, n_pos, bottom=n_seen, width=1.5, color=SEEN_SOME, ec="white", lw=0.5, zorder=3)
    ax1.set_ylim(0, 29)
    ax1.set_yticks([0, 10, 20])
    ax1.set_ylabel("Stations with\nthe ascent boom")
    ax1.grid(axis="x", visible=False)
    ax1.legend(handles=[Patch(color=SEEN_MOST, label="seen"), Patch(color=SEEN_SOME, label="possible")],
               loc="upper left", bbox_to_anchor=(0.275, 1.0), ncol=2, handlelength=1.2, columnspacing=1.2,
               borderaxespad=0.1)

    ax2.axhline(0, color=COLORS["muted"], lw=0.9, zorder=2)
    ax2.plot(times, u, color=WIND, lw=1.4, marker="o", ms=2.2, zorder=3)
    ax2.set_ylim(-20, 45)
    ax2.set_yticks([-20, -10, 0, 10, 20, 30, 40])
    ax2.set_ylabel("Wind at 25\u201332 km\n(m/s, east +)")
    ax2.grid(axis="x", visible=False)
    ax2.annotate("westerly (from the west)", (1.0, 0), xycoords=("axes fraction", "data"), xytext=(-4, 3),
                 textcoords="offset points", color=COLORS["muted"], fontsize=9, ha="right", va="bottom")
    ax2.annotate("easterly", (1.0, 0), xycoords=("axes fraction", "data"), xytext=(-4, -3),
                 textcoords="offset points", color=COLORS["muted"], fontsize=9, ha="right", va="top")

    r0, r1 = (datetime.fromisoformat(d).replace(tzinfo=timezone.utc) for d in REVERSAL)
    ax2.axvspan(r0, r1, color=COLORS["light"], zorder=0, lw=0)
    ax2.axvspan(r0, r1, ymin=0, ymax=1, fc="none", ec=COLORS["border"], lw=0.6, zorder=0)
    ax2.annotate("winds turn\nwesterly", (mdates.date2num(r1), 36), xytext=(4, 0), textcoords="offset points",
                 fontsize=9, color=COLORS["text"], ha="left", va="center")
    first = t0s[FIRST_WITH_BOOM]
    for ax in (ax1, ax2):
        ax.axvline(first, color=COLORS["text"], lw=0.9, ls=(0, (4, 3)), zorder=1)
    ax1.annotate("09-20", (mdates.date2num(first), 29), xytext=(-4, -2), textcoords="offset points",
                 fontsize=9, ha="right", va="top", color=COLORS["text"])
    ax2.set_xlim(datetime(2026, 8, 30, tzinfo=timezone.utc), datetime(2026, 12, 2, tzinfo=timezone.utc))
    ax2.xaxis.set_major_locator(mdates.MonthLocator())
    ax2.xaxis.set_minor_locator(mdates.DayLocator(bymonthday=(8, 15, 22)))
    ax2.xaxis.set_major_formatter(mdates.DateFormatter("%b 1"))
    print(f"  season: {len(times)} soundings with {WIND_LAYER[0]}-{WIND_LAYER[1]} km winds, "
          f"last {last:%Y-%m-%d %H} UTC")
    return finish_png(fig, "ascent-booms-season")


# ---------------------------------------------------------------------------------------------
# 3 and 4. Record sections
# ---------------------------------------------------------------------------------------------
def trace_rows(ax, traces, t0, rows, window, gain=0.46, lw=0.45):
    """Each trace scaled to its own peak in the window, one row per station (row i at y=i)."""
    import booms_ascent as ba
    for i, s in enumerate(rows):
        if s not in traces:
            continue
        tr = traces[s]
        t = ba.times_after_t0(tr, t0)
        sel = (t >= window[0] - 1) & (t <= window[1] + 1)
        x = tr.data[sel]
        pk = np.max(np.abs(x)) if len(x) else 0.0
        if pk > 0:
            ax.plot(t[sel], i + gain * x / pk, color=TRACE, lw=lw, zorder=3)


def row_labels(ax, rows, geo, key):
    ax.set_yticks(range(len(rows)))
    ax.set_yticklabels([f"{s.split('.')[1]} {geo[s][key]:.0f} km" for s in rows], color=COLORS["text"])
    ax.tick_params(axis="y", length=0, pad=3)
    ax.set_ylim(-0.75, len(rows) - 0.35)
    ax.grid(axis="y", visible=False)


def pick_mark(ax, x, y, color, filled, ms=6.0):
    ax.plot([x], [y], marker="v", ms=ms, ls="none", mfc=color if filled else "white", mec=color,
            mew=1.1, zorder=5)


def load_context():
    import booms_ascent as ba
    meta = ba.load_corridor()
    return meta, ba.station_geometry(meta["stations"]), ba.inventory(offline=True)[0], load_json("ascent-booms.json")


def fig_section(ctx):
    import booms_ascent as ba
    import trajectory as tj
    from obspy import UTCDateTime
    meta, geo, inv, ascent = ctx
    L = next(x for x in meta["launches"] if x["key"] == SECTION_KEY)
    t0 = UTCDateTime(L["t0"])
    traces = ba.load_traces(L, meta["stations"], inv)
    rows = sorted([s for s in traces if geo[s]["km_pad"] >= SECTION_DMIN or s == "CI.SMI"],
                  key=lambda s: geo[s]["km_pad"])
    ver = next(x for x in ascent["launches"] if x["key"] == SECTION_KEY)["stations"]
    by_id = {s["id"]: s for s in meta["stations"]}
    meco_alt = tj.load(SECTION_KEY)["meco"]["alt_km"]

    n = len(rows)
    fig, ax = new_figure(FULL_WIDTH_IN, 0.185 * n + 1.05)
    for i, s in enumerate(rows):
        st = by_id[s]
        w1, w2 = tj.arrival_window(SECTION_KEY, st["lat"], st["lon"], celerity=(0.31, 0.34), supersonic_only=True,
                                   max_alt_km=meco_alt + 1e-6, elev_m=st.get("elev_m") or 0.0)
        ax.fill_between([w1, w2], i - 0.42, i + 0.42, color=WINDOW, lw=0, zorder=1)
    trace_rows(ax, traces, t0, rows, SECTION_WINDOW)
    ax.plot([geo[s]["km_pad"] / ba.V_SOUND for s in rows], range(n), color=LINE, lw=1.3, zorder=4)
    n_seen = n_pos = 0
    for i, s in enumerate(rows):
        e = ver.get(s, {})
        if e.get("verdict") in ("seen", "possible") and e.get("onset_s") is not None:
            pick_mark(ax, e["onset_s"], i + 0.40, PICK, e["verdict"] == "seen")
            n_seen += e["verdict"] == "seen"
            n_pos += e["verdict"] == "possible"
    row_labels(ax, rows, geo, "km_pad")
    ax.set_xlim(*SECTION_WINDOW)
    ax.set_xlabel("Time after liftoff (s)")
    ax.set_title("USSF-432, 2026-11-07", loc="left")
    handles = [Line2D([], [], marker="v", ls="none", ms=6, mfc=PICK, mec=PICK, label="ascent boom"),
               Line2D([], [], marker="v", ls="none", ms=6, mfc="white", mec=PICK, mew=1.1, label="possible"),
               Patch(color=WINDOW, label="direct sound from the supersonic ascent (model)"),
               Line2D([], [], color=LINE, lw=1.3, label="sound from the pad, 0.34 km/s")]
    fig.legend(handles=handles, loc="outside lower center", ncol=2, columnspacing=1.6, handletextpad=0.5)
    print(f"  section: {n} stations {geo[rows[0]]['km_pad']:.0f}-{geo[rows[-1]]['km_pad']:.0f} km; "
          f"{n_seen} seen, {n_pos} possible (CI.SMI included)")
    return finish_png(fig, "ascent-section-1107")


def fig_late(ctx):
    import booms_ascent as ba
    from obspy import UTCDateTime
    meta, geo, inv, ascent = ctx
    loaded = {}
    for key, _, _ in LATE_PANELS:
        L = next(x for x in meta["launches"] if x["key"] == key)
        loaded[key] = (L, ba.load_traces(L, meta["stations"], inv))
    rows = sorted({s for _, trs in loaded.values() for s in trs if geo[s]["km_lz4"] >= LATE_DMIN},
                  key=lambda s: geo[s]["km_lz4"])
    n = len(rows)
    la = {LATE_PANELS[0][0]: ascent["late_arrival_nrol136"]}
    la.update(ascent["late_arrival_other_lz4"])

    fig, axes = new_figure(FULL_WIDTH_IN, 0.27 * n + 1.35, ncols=2, sharey=True)
    for (tag, ax), (key, landing_s, title) in zip(zip("ab", axes), LATE_PANELS):
        L, traces = loaded[key]
        t0 = UTCDateTime(L["t0"])
        trace_rows(ax, traces, t0, rows, LATE_WINDOW, lw=0.4)
        t_src = landing_s - ba.FLYBACK_LEAD
        for v, ls, _ in LATE_SPEEDS:   # above the traces, with a white halo: visible in every row
            ax.plot([t_src + geo[s]["km_lz4"] / v for s in rows], range(n), ls=ls, color=LINE, lw=1.15,
                    zorder=4, path_effects=LINE_HALO)
        for i, s in enumerate(rows):
            if s not in traces:
                ax.text(LATE_WINDOW[0] + 8, i, "no data", fontsize=9, color=COLORS["muted"], va="center",
                        zorder=5)
            e = la.get(key, {}).get("stations", {}).get(s, {})
            if e.get("flyback"):
                pick_mark(ax, e["flyback"]["onset_s"], i + 0.40, PICK, True)
            verdict = e.get("late_verdict")
            if key == LATE_PANELS[0][0] and e.get("late") and verdict in ("seen", "possible"):
                pick_mark(ax, e["late"]["onset_s"], i + 0.40, LATE, verdict == "seen")
        ax.set_xlim(*LATE_WINDOW)
        ax.set_xticks(np.arange(700, LATE_WINDOW[1] + 1, 100))
        bold_title(ax, tag, title)
    row_labels(axes[0], rows, geo, "km_lz4")
    axes[1].tick_params(axis="y", labelleft=False)
    for ax in axes:
        ax.set_xlabel("Time after liftoff (s)")
    handles = [Line2D([], [], marker="v", ls="none", ms=6, mfc=PICK, mec=PICK, label="flyback boom"),
               Line2D([], [], marker="v", ls="none", ms=6, mfc=LATE, mec=LATE, label="late arrival"),
               Line2D([], [], marker="v", ls="none", ms=6, mfc="white", mec=LATE, mew=1.1,
                      label="late arrival, possible")]
    handles += [Line2D([], [], ls=ls, color=LINE, lw=1.15, label=lab) for _, ls, lab in LATE_SPEEDS]
    fig.legend(handles=handles, loc="outside lower center", ncol=3, columnspacing=1.4, handletextpad=0.5,
               handlelength=2.4)
    print(f"  late: {n} stations {geo[rows[0]]['km_lz4']:.0f}-{geo[rows[-1]]['km_lz4']:.0f} km from LZ-4")
    return finish_png(fig, "nrol136-late-arrival")


# ---------------------------------------------------------------------------------------------
NAMES = {"map": "ascent-booms-map", "season": "ascent-booms-season", "section": "ascent-section-1107",
         "late": "nrol136-late-arrival"}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("names", nargs="*", help="map, season, section, late (or the file names); default all")
    default_cache = RESEARCH / ".cache" if (RESEARCH / ".cache" / "http").is_dir() else MAIN_CACHE
    ap.add_argument("--cache", type=Path, default=default_cache,
                    help=f"the research cache, read only (default {default_cache})")
    args = ap.parse_args()
    want = set()
    for name in args.names or NAMES:
        short = next((k for k, v in NAMES.items() if name in (k, v, v + ".png")), None)
        if short is None:
            ap.error(f"unknown figure {name!r}: one of {', '.join(NAMES)}")
        want.add(short)

    no_network()
    use_cache(args.cache)
    print(f"cache: {args.cache} (read only)")
    if "map" in want:
        fig_map()
    if "season" in want:
        fig_season()
    if want & {"section", "late"}:
        ctx = load_context()
        if "section" in want:
            fig_section(ctx)
        if "late" in want:
            fig_late(ctx)


if __name__ == "__main__":
    main()
