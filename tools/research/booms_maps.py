"""Ascent-boom maps for the fall 2026 Falcon 9 launches from Vandenberg (research track, D11).
APPROXIMATE, FOR EXPLORATION: the tracks and carpets come from a simple model (trajectory.py),
with straight rays and no winds.

What it does
------------
Draws two figures on the shared map base (tools/maps/basemap.py, D15), 300 dpi and 7.5 in
(19 cm) wide, so the text stays legible at 15 cm:

1. planning/img/research/ascent-booms-map.png: four panels, one per launch group:
   (a) droneship, 09-02 to 09-17; (b) droneship at 158 deg from 09-20; (c) droneship at
   171 deg; (d) booster back to LZ-4. Each panel shows:
   - every corridor seismometer, colored by the fraction of the group's launches (with data
     at that station) at which the ascent boom was "seen". "Possible" picks are not counted;
     a station with only "possible" picks gets an open ring;
   - the model tracks to MECO (thin) and the MECO points (Mach 1 comes about 1 km
     downrange, under the pad's star at this scale; the legend says so);
   - the windless carpet of one launch of the group (hatched; the panel names the launch);
     the model gives no windless carpet for the LZ-4 launches, and the panel says so;
   - an arrow for the median observed sweep direction (sweep_fit prop_az_deg) of the group's
     launches that have one.
2. planning/img/research/ascent-boom-times-1107.png: one launch, 11-07 USSF-432. Stations
   colored by onset time (seen: filled; possible: open ring); the track with time ticks, the
   MECO point; the windless carpet; the observed sweep arrow; and the c0.33
   emission points of the picks (the point on the model track that would have sent each pick
   by a straight path at 0.33 km/s), as marks on the track and in a side view of the ascent
   (altitude against downrange, with Mach 1 and MECO).
The carpets are drawn from the ground points of the rays that reach the ground (windless
cutoff), counted on a 2 km grid and smoothed; the outline is a contour of that grid.

Inputs: tools/research/data/ascent-booms.json (booms_ascent.py: picks and verdicts),
trajectories.json and trajectory.py (tracks, carpets), ascent-booms-vs-model.json
(booms_compare.py: emission points), corridor-availability.json (station coordinates).

How to run
----------
Use the rocketrumble conda env. It makes no requests (Natural Earth is cached by the
corridor map; --offline refuses to download it again):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/booms_maps.py

--only groups|times draws one figure; --outdir DIR writes the PNGs somewhere else.
"""

import argparse
import json
import os
import statistics
import sys

# tools/ on the path, for the shared map base. Import it first: on Windows it sets the DLL
# path that pyproj and GDAL need.
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from maps import basemap as bm  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.colors import Normalize  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.legend_handler import HandlerPatch  # noqa: E402
from matplotlib.patches import FancyArrow, Patch  # noqa: E402
from scipy import ndimage  # noqa: E402

import trajectory as tj  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
DATA = os.path.join(HERE, "data")
OUTDIR = os.path.join(ROOT, "planning", "img", "research")

# The launch groups (keys as in corridor-availability.json).
GROUPS = [
    ("a", "Droneship, 09-02 to 09-17",
     ["2026-09-02T0842", "2026-09-06T1426", "2026-09-10T1542", "2026-09-17T0107"], "2026-09-02T0842"),
    ("b", "Droneship at 158\u00b0, from 09-20",
     ["2026-09-20T0147", "2026-09-26T1400", "2026-10-13T0028", "2026-10-23T2248", "2026-10-27T0725",
      "2026-10-31T0404", "2026-11-07T0048", "2026-11-12T0436", "2026-11-21T0420", "2026-11-30T0422"],
     "2026-11-07T0048"),
    ("c", "Droneship at 171\u00b0", ["2026-10-16T0001", "2026-11-24T1608"], "2026-10-16T0001"),
    ("d", "Booster back to LZ-4", ["2026-10-01T1832", "2026-10-10T0739", "2026-11-22T1223"], "2026-10-10T0739"),
]
TIMES_KEY = "2026-11-07T0048"

EXTENT_KM = (-135, 200, -200, 60)   # the corridor and the ocean south past the windless carpets
RINGS_LABELED, RINGS_PLAIN = (100, 200), (50, 150)

# Stations by the fraction of launches with the ascent boom seen (one hue, light to dark).
SEEN_HALF, SEEN_SOME, POSSIBLE = "#54278f", "#9e9ac8", "#756bb1"
NOT_SEEN_EDGE, NO_DATA = "#6f6f6f", "#a8a8a8"
CARPET = "#1f7f78"       # windless carpet (hatch and outline)
SWEEP = "#d95f02"        # observed sweep arrow
TRACK = "#111111"
STAGE2 = "#6f6f6f"
CMAP = "viridis"         # onset times


def load_json(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def station_coords():
    """Station id -> (lat, lon), from the corridor check."""
    c = load_json("corridor-availability.json")
    return {s["id"]: (s["lat"], s["lon"]) for s in c["stations"]}


def carpet_grid(m, key, cell_km=2.0):
    """The windless carpet of a launch on a grid in map meters (None when empty): the ground
    points of the rays that reach the ground, counted in cells and smoothed, so that a
    contour at CARPET_LEVEL outlines the carpet."""
    fp = tj.footprint(key, dt_emit=0.5, dphi_deg=1.0)
    r = fp["reaches"]
    if not r.any():
        return None
    x, y = m.xy(fp["lat"][r], fp["lon"][r])
    pad, step = 60e3, cell_km * 1e3
    xe = np.arange(m.x0 - pad, m.x1 + pad + step, step)
    ye = np.arange(m.y0 - pad, m.y1 + pad + step, step)
    n, _, _ = np.histogram2d(x, y, bins=[xe, ye])
    z = ndimage.gaussian_filter((n > 0).astype(float), sigma=1.5)
    return (xe[:-1] + xe[1:]) / 2, (ye[:-1] + ye[1:]) / 2, z.T


CARPET_LEVEL = 0.3


def draw_carpet(m, grid):
    xc, yc, z = grid
    with plt.rc_context({"hatch.color": CARPET, "hatch.linewidth": 0.6}):
        m.ax.contourf(xc, yc, z, levels=[CARPET_LEVEL, z.max() + 1], colors="none", hatches=["////"],
                      zorder=bm.Z["shade"] + 0.2)
    m.ax.contour(xc, yc, z, levels=[CARPET_LEVEL], colors=CARPET, linewidths=0.9, zorder=bm.Z["coast"] + 0.1)


def draw_track(m, tr, stage2=False, lw=0.9):
    """Model track: stage 1 to MECO (solid); with stage2, the second stage after it (dashed)."""
    s1 = tr["stage"] == 1
    m.plot(tr["lat"][s1], tr["lon"][s1], color=TRACK, lw=lw, zorder=bm.Z["track"], solid_capstyle="round")
    if stage2:
        s2 = ~s1
        m.plot(tr["lat"][s2], tr["lon"][s2], color=STAGE2, lw=0.9, ls=(0, (4, 2)), zorder=bm.Z["track"])


def draw_meco(m, tr, ms=4.5):
    """The MECO point. (Mach 1 comes about 1 km downrange, under the pad's star on these maps.)"""
    m.points([tr["meco"]["lat"]], [tr["meco"]["lon"]], "X", color=TRACK, ms=ms * 1.3, mec="white", mew=0.5,
             zorder=bm.Z["pad"] + 0.5)


def sweep_arrow(m, lats, lons, az, length_km=50, label=None, fs=7.5):
    """Arrow along azimuth az through the centroid of the given stations."""
    x, y = m.xy(np.asarray(lats), np.asarray(lons))
    cx, cy = float(np.mean(x)), float(np.mean(y))
    dx, dy = np.sin(np.radians(az)) * length_km * 500, np.cos(np.radians(az)) * length_km * 500
    m.ax.annotate("", xy=(cx + dx, cy + dy), xytext=(cx - dx, cy - dy), zorder=bm.Z["pad"] + 0.6,
                  arrowprops=dict(arrowstyle="-|>,head_width=0.35,head_length=0.7", lw=2.2, color=SWEEP,
                                  shrinkA=0, shrinkB=0))
    if label:
        m.ax.annotate(label, (cx + dx, cy + dy), xytext=(2, 5), textcoords="offset points", fontsize=fs,
                      color=SWEEP, weight="bold", ha="left", va="bottom", zorder=bm.Z["pad"] + 0.6,
                      bbox=dict(boxstyle="round,pad=0.1", fc="white", ec="none", alpha=0.75))


def _legend_arrow(legend, orig_handle, xdescent, ydescent, width, height, fontsize):
    return FancyArrow(0, height / 2, width, 0, width=height * 0.22, head_width=height * 0.75,
                      head_length=height * 0.6, length_includes_head=True, color=SWEEP)


ARROW_HANDLER = {FancyArrow: HandlerPatch(patch_func=_legend_arrow)}


def base(m, towns):
    m.draw_base(shade={"Ventura": bm.SHADE}, shade_labels=False)
    m.rings(RINGS_PLAIN, labels=False)
    m.rings(RINGS_LABELED, label_az=215)
    m.towns(towns)


def nice_az(a):
    """An azimuth to the nearest degree, or half degree when it is close to one (172.5)."""
    f = a - int(a)
    return (f"{int(a)}.5" if abs(f - 0.5) < 0.15 else f"{round(a)}") + "\u00b0"


# ---------------------------------------------------------------------------------------------
# Figure 1: the four launch groups
# ---------------------------------------------------------------------------------------------
def group_stations(booms, keys):
    """Station id -> (launches with data, seen, possible) over the given launches."""
    out = {}
    for e in booms["launches"]:
        if e["key"] not in keys:
            continue
        for sid, s in e["stations"].items():
            n = out.setdefault(sid, [0, 0, 0])
            n[0] += 1
            n[1] += s["verdict"] == "seen"
            n[2] += s["verdict"] == "possible"
    return out


def station_class(n):
    nd, ns, npos = n
    if nd == 0:
        return "nodata"
    if ns == 0:
        return "possible" if npos else "never"
    return "half" if ns / nd >= 0.5 else "some"


STYLE = {  # class -> marker kwargs (small panels)
    "nodata": dict(marker="x", ms=3.5, mfc=NO_DATA, mec=NO_DATA, mew=1.0),
    "never": dict(marker="o", ms=4.0, mfc="white", mec=NOT_SEEN_EDGE, mew=0.7),
    "possible": dict(marker="o", ms=5.5, mfc="white", mec=POSSIBLE, mew=1.6),
    "some": dict(marker="o", ms=6.0, mfc=SEEN_SOME, mec="black", mew=0.5),
    "half": dict(marker="o", ms=6.0, mfc=SEEN_HALF, mec="black", mew=0.5),
}
ORDER = ("nodata", "never", "possible", "some", "half")


def fig_groups(out, offline):
    booms = load_json("ascent-booms.json")
    trj = load_json("trajectories.json")["launches"]
    coords = station_coords()
    by_key = {e["key"]: e for e in booms["launches"]}

    W, margin, gap, title_h, foot = 7.5, 0.06, 0.10, 0.36, 1.6
    pw = (W - 2 * margin - gap) / 2
    ph = pw * (EXTENT_KM[3] - EXTENT_KM[2]) / (EXTENT_KM[1] - EXTENT_KM[0])
    H = foot + 2 * (ph + title_h) + 0.02
    fig = plt.figure(figsize=(W, H))
    for i, (tag, name, keys, rep) in enumerate(GROUPS):
        row, col = divmod(i, 2)
        left = margin + col * (pw + gap)
        bottom = foot + (1 - row) * (ph + title_h)
        ax = fig.add_axes([left / W, bottom / H, pw / W, ph / H])
        m = bm.BaseMap(extent_km=EXTENT_KM, ax=ax, foot_in=foot, text_scale=0.85, offline=offline)
        base(m, ("Santa Maria", "Santa Barbara"))

        # title: group, launches, azimuths
        azs = [trj[k]["azimuth_deg"] for k in keys]
        guess = [trj[k]["label"][:5] for k in keys if trj[k].get("inclination_flag") == "guess"]
        names = [nice_az(a) for a in azs]
        uniq = sorted(set(names), key=names.index)
        if len(uniq) == 1:
            az_txt = uniq[0]
        elif len(uniq) == len(names):
            az_txt = ", ".join(uniq)
        else:
            az_txt = ", ".join(f"{a} ({names.count(a)})" for a in uniq)
        if guess:
            az_txt += f" ({', '.join(guess)}: guess)"
        ax.set_title(f"({tag}) {name}: {len(keys)} launches\nazimuth {az_txt}", fontsize=7.5, loc="left",
                     pad=2, linespacing=1.15)

        # carpet of one launch
        grid = carpet_grid(m, rep)
        if grid is not None:
            draw_carpet(m, grid)
            note = f"windless carpet: {trj[rep]['label']}"
        else:
            note = "no windless carpet in the model\nfor these launches"
        ax.text(0.03, 0.03, note, transform=ax.transAxes, fontsize=6.5, ha="left", va="bottom", color=CARPET,
                zorder=bm.Z["furniture"], bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=0.8))

        # tracks, Mach 1 and MECO of every launch in the group
        trs = [tj.load(k) for k in keys]
        for tr in trs:
            draw_track(m, tr)
        m.pads(("SLC-4E",), label=False, ms=9)
        for tr in trs:
            draw_meco(m, tr, ms=3.6)

        # stations
        counts = group_stations(booms, set(keys))
        cls = {sid: station_class(counts.get(sid, (0, 0, 0))) for sid in coords if sid != "PG.NPD"}
        for c in ORDER:
            ids = [sid for sid, k in cls.items() if k == c]
            if ids:
                la, lo = zip(*(coords[s] for s in ids))
                m.points(la, lo, ls="", zorder=bm.Z["station"], **STYLE[c])

        # observed sweep: median propagation azimuth; arrow through the stations that saw it
        fits = [by_key[k]["summary"]["sweep_fit"]["prop_az_deg"] for k in keys
                if by_key[k]["summary"].get("sweep_fit")]
        seen = [sid for sid, k in cls.items() if k in ("some", "half")
                and all(sid not in by_key[x]["summary"].get("isolated_seen", {}) for x in keys)]
        if fits and seen:
            az = statistics.median(fits)
            la, lo = zip(*(coords[s] for s in seen))
            sweep_arrow(m, la, lo, az, length_km=55, label=nice_az(az), fs=7)
        if i == 0:
            m.scale_bar(50, pos=(0.04, 0.78))
        m.finish()

    # legend and caption below the panels
    blank = Line2D([], [], ls="", label=" ")
    handles = [
        Line2D([], [], ls="", label="seen at half or more of its launches", **STYLE["half"]),
        Line2D([], [], ls="", label="seen at fewer than half", **STYLE["some"]),
        Line2D([], [], ls="", label="only 'possible' picks (not counted)", **STYLE["possible"]),
        Line2D([], [], ls="", label="never seen", **STYLE["never"]),
        Line2D([], [], ls="", label="no data at these launches", **STYLE["nodata"]),
        Line2D([], [], marker="*", ls="", ms=10, mfc=bm.PAD, mec="black", label="SLC-4E"),
        Line2D([], [], color=TRACK, lw=0.9, label="model track to MECO"),
        Line2D([], [], marker="X", ls="", ms=5.5, mfc=TRACK, mec="white", label="MECO (Mach 1: at the pad)"),
        blank, blank,
        Patch(fc="none", ec=CARPET, hatch="////", lw=0.9, label="windless carpet of one launch"),
        FancyArrow(0, 0, 1, 0, color=SWEEP, label="observed sweep (median direction)"),
        bm.handle_rings("50, 100, 150, 200 km from SLC-4E"),
        bm.handle_shade("Ventura County"),
        blank,
    ]
    fig.legend(handles=handles, handler_map=ARROW_HANDLER, loc="upper center", ncol=3, fontsize=7.5, frameon=False,
               bbox_to_anchor=(0.5, (foot - 0.02) / H), columnspacing=1.0, handletextpad=0.4, labelspacing=0.45,
               title="Corridor seismometers, colored by the fraction of the group's launches (with data at the "
                     "station) at which the ascent boom was seen", title_fontsize=7.5)
    fig.text(0.5, 0.006,
             "Tracks, Mach-1 and MECO points and carpets are approximate (trajectory.py): a simple model with "
             "straight rays and no winds,\nfor exploration only. Picks: booms_ascent.py, checked by eye. "
             "Waveforms: SCEDC (CI), EarthScope (SB), NCEDC (PG). Launches: Launch Library 2.\n"
             "Inclinations: GCAT (CC-BY 4.0) and CelesTrak. Coastline and counties: Natural Earth.",
             fontsize=7, ha="center", va="bottom", linespacing=1.3)
    save(fig, out)


# ---------------------------------------------------------------------------------------------
# Figure 2: onset times and emission points for one launch
# ---------------------------------------------------------------------------------------------
def fig_times(out, offline, key=TIMES_KEY):
    booms = {e["key"]: e for e in load_json("ascent-booms.json")["launches"]}[key]
    model = load_json("ascent-booms-vs-model.json")["launches"][key]
    trj = load_json("trajectories.json")["launches"][key]
    coords = station_coords()
    tr = tj.load(key)
    label = trj["label"]

    foot = 1.6
    m = bm.BaseMap(extent_km=EXTENT_KM, foot_in=foot, offline=offline)
    base(m, ("Santa Maria", "Santa Barbara", "Ventura", "Oxnard"))
    grid = carpet_grid(m, key)
    if grid is not None:
        draw_carpet(m, grid)

    # stations: onset color; seen filled, possible open, no boom small, no data x
    st = booms["stations"]
    onsets = [s["onset_s"] for s in st.values() if s["verdict"] in ("seen", "possible")]
    norm = Normalize(vmin=min(onsets), vmax=max(onsets))
    cmap = plt.get_cmap(CMAP)
    for sid, (la, lo) in coords.items():
        if sid == "PG.NPD":
            continue
        s = st.get(sid)
        if s is None:
            m.points([la], [lo], ls="", **STYLE["nodata"])
        elif s["verdict"] == "no":
            m.points([la], [lo], ls="", **STYLE["never"])
    for verdict in ("possible", "seen"):
        for sid, s in st.items():
            if s["verdict"] != verdict:
                continue
            la, lo = coords[sid]
            c = cmap(norm(s["onset_s"]))
            if verdict == "seen":
                m.points([la], [lo], "o", color=c, ms=8, mew=0.6)
            else:
                m.points([la], [lo], "o", color="white", mec=c, ms=7.5, mew=2.2)

    # track, time ticks, Mach 1, MECO
    draw_track(m, tr, stage2=True, lw=1.4)
    m.pads(("SLC-4E",), label="SLC-4E", offset=(-6, 5), ha="right", va="bottom", ms=12)
    draw_meco(m, tr, ms=5)
    t_meco = tr["meco"]["t"]
    ticks = [90, 120, round(t_meco), 180]
    az = trj["azimuth_deg"]
    for T in ticks:
        i = int(np.argmin(np.abs(tr["t"] - T)))
        x, y = m.xy(tr["lat"][i], tr["lon"][i])
        if T != round(t_meco):
            px, py = -np.cos(np.radians(az)), np.sin(np.radians(az))   # unit normal to the track
            h = m.pt(3.5)
            m.ax.plot([x - px * h, x + px * h], [y - py * h, y + py * h], color=TRACK, lw=1.0, zorder=bm.Z["track"])
        txt = f"MECO, T+{t_meco:.0f} s, {tr['meco']['alt_km']:.0f} km up" if T == round(t_meco) else \
            f"T+{T} s, {tr['alt_km'][i]:.0f} km up"
        m.ax.annotate(txt, (x, y), xytext=(7, -1), textcoords="offset points", fontsize=7.5, ha="left",
                      va="center", zorder=bm.Z["furniture"],
                      bbox=dict(boxstyle="round,pad=0.1", fc="white", ec="none", alpha=0.7))

    # c0.33 emission points of the picks, on the track
    em = []
    for sid, s in model["stations"].items():
        e = (s.get("emit") or {}).get("c0.33")
        if e and s.get("verdict") in ("seen", "possible"):
            em.append((sid, s["verdict"], s["onset_s"], e))
    for sid, verdict, onset, e in sorted(em, key=lambda r: r[2]):
        c = cmap(norm(onset))
        if verdict == "seen":
            m.points([e["lat"]], [e["lon"]], "o", color=c, ms=4.5, mew=0.4, zorder=bm.Z["pad"] + 0.7)
        else:
            m.points([e["lat"]], [e["lon"]], "o", color="white", mec=c, ms=4.5, mew=1.2, zorder=bm.Z["pad"] + 0.7)

    # observed sweep
    fit = booms["summary"].get("sweep_fit")
    if fit:
        seen = [sid for sid, s in st.items() if s["verdict"] == "seen"
                and sid not in booms["summary"].get("isolated_seen", {})]
        la, lo = zip(*(coords[s] for s in seen))
        sweep_arrow(m, la, lo, fit["prop_az_deg"], length_km=55)

    # side view of the ascent: altitude against downrange, with the emission points
    ins = m.fig.add_axes(inset_rect(m, (0.015, 0.50, 0.30, 0.47)))
    s1 = tr["stage"] == 1
    ins.plot(tr["downrange_km"][s1], tr["alt_km"][s1], color=TRACK, lw=1.2)
    ins.plot(tr["downrange_km"][~s1], tr["alt_km"][~s1], color=STAGE2, lw=0.9, ls=(0, (4, 2)))
    ins.plot(tr["mach1"]["downrange_km"], tr["mach1"]["alt_km"], "D", ms=5, mfc="white", mec="black", mew=0.8,
             zorder=5)
    ins.annotate("Mach 1", (tr["mach1"]["downrange_km"], tr["mach1"]["alt_km"]), xytext=(-4, 0),
                 textcoords="offset points", fontsize=6.5, ha="right", va="center", color="#333333")
    ins.plot(tr["meco"]["downrange_km"], tr["meco"]["alt_km"], "X", ms=6, mfc=TRACK, mec="white", mew=0.5)
    for sid, verdict, onset, e in sorted(em, key=lambda r: r[2]):
        c = cmap(norm(onset))
        kw = dict(mfc=c, mec="black", mew=0.4) if verdict == "seen" else dict(mfc="white", mec=c, mew=1.2)
        ins.plot(e["downrange_km"], e["alt_km"], "o", ms=5, **kw)
    for T in (90, 120):
        i = int(np.argmin(np.abs(tr["t"] - T)))
        ins.annotate(f"T+{T} s", (tr["downrange_km"][i], tr["alt_km"][i]), xytext=(6, -2),
                     textcoords="offset points", fontsize=6.5, ha="left", va="top", color="#333333")
    ins.set_xlim(-20, 60)
    ins.set_ylim(0, 72)
    ins.tick_params(labelsize=6.5, length=2, pad=1.5)
    ins.set_xlabel("downrange, km", fontsize=6.5, labelpad=1)
    ins.set_ylabel("altitude, km", fontsize=6.5, labelpad=1)
    ins.set_title("Model ascent (side view) and the picks'\nemission points at 0.33 km/s",
                  fontsize=7, pad=2)
    ins.patch.set_alpha(0.92)

    # colorbar and legend below the map
    H = m.fig.get_figheight()
    cax = m.fig.add_axes([0.06, (foot - 0.42) / H, 0.36, 0.10 / H])
    cb = m.fig.colorbar(plt.cm.ScalarMappable(norm=norm, cmap=cmap), cax=cax, orientation="horizontal")
    cb.ax.tick_params(labelsize=7.5, length=2)
    cb.set_label("boom onset, s after liftoff (station, and its emission point)", fontsize=7.5, labelpad=2)
    handles = [
        Line2D([], [], marker="o", ls="", ms=7, mfc="#7f7f7f", mec="black", mew=0.6, label="seen"),
        Line2D([], [], marker="o", ls="", ms=7, mfc="white", mec="#7f7f7f", mew=2.0, label="possible"),
        Line2D([], [], ls="", label="no boom picked", **STYLE["never"]),
        Line2D([], [], ls="", label="no data", **STYLE["nodata"]),
        Line2D([], [], color=TRACK, lw=1.4, label="model track, stage 1"),
        Line2D([], [], color=STAGE2, lw=0.9, ls=(0, (4, 2)), label="stage 2 (to MECO + 60 s)"),
        Line2D([], [], marker="D", ls="", ms=4.5, mfc="white", mec="black", label="Mach 1 (side view)"),
        Line2D([], [], marker="X", ls="", ms=6, mfc=TRACK, mec="white", label="MECO"),
        Patch(fc="none", ec=CARPET, hatch="////", lw=0.9, label="windless carpet"),
        Line2D([], [], marker="o", ls="", ms=4.5, mfc="#7f7f7f", mec="black", mew=0.4,
               label="emission point (0.33 km/s)"),
    ]
    if fit:
        handles.append(FancyArrow(0, 0, 1, 0, color=SWEEP, label=f"sweep: toward {fit['prop_az_deg']:.0f}"
                                  f"\u00b0, {fit['v_app_km_s']:.2f} km/s"))
    m.fig.legend(handles=handles, handler_map=ARROW_HANDLER, loc="upper left", ncol=2, fontsize=7.5, frameon=False,
                 bbox_to_anchor=(0.455, (foot - 0.03) / H), columnspacing=0.8, handletextpad=0.4, labelspacing=0.45)
    m.caption(f"{label}: ascent-boom onsets at the corridor seismometers (booms_ascent.py). Track, carpet and "
              f"emission points (trajectory.py,\nbooms_compare.py) are approximate: straight rays, no winds; for "
              f"exploration only. Waveforms: SCEDC (CI), EarthScope (SB),\nNCEDC (PG). Launches: Launch Library 2. "
              f"Inclinations: GCAT (CC-BY 4.0) and CelesTrak. Coastline and counties: Natural Earth.",
              fontsize=7)
    m.finish()
    save(m.fig, out)


def inset_rect(m, frac):
    """Figure coordinates of a rectangle given as fractions (x, y, w, h) of the map frame."""
    pos = m.ax.get_position(original=True)
    W, H = m.fig.get_figwidth(), m.fig.get_figheight()
    # the map keeps its aspect: work out the drawn box inside the axes position
    aw, ah = pos.width * W, pos.height * H
    r = (m.y1 - m.y0) / (m.x1 - m.x0)
    dw, dh = (aw, aw * r) if aw * r <= ah else (ah / r, ah)
    x0 = pos.x0 * W + (aw - dw) / 2
    y0 = pos.y0 * H + (ah - dh) / 2
    fx, fy, fw, fh = frac
    # leave room for the inset's tick labels and title inside the frame
    return [(x0 + (fx + 0.06) * dw) / W, (y0 + (fy + 0.05) * dh) / H, (fw - 0.06) * dw / W, (fh - 0.12) * dh / H]


def save(fig, out):
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    import io
    buf = io.BytesIO()
    fig.savefig(buf, dpi=bm.DPI, format="png")
    plt.close(fig)
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(buf.getvalue())).convert("RGB")
        im.quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(out, optimize=True, dpi=(bm.DPI, bm.DPI))
    except ImportError:
        with open(out, "wb") as f:
            f.write(buf.getvalue())
    print(f"wrote {bm.relpath(out)}: {os.path.getsize(out) / 1024:.0f} KB")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--offline", action="store_true", help="no downloads (Natural Earth)")
    ap.add_argument("--only", choices=("groups", "times"))
    ap.add_argument("--outdir", default=OUTDIR)
    args = ap.parse_args()
    tj.OFFLINE = True   # the tracks come from trajectories.json; never fetch
    if args.only in (None, "groups"):
        fig_groups(os.path.join(args.outdir, "ascent-booms-map.png"), args.offline)
    if args.only in (None, "times"):
        fig_times(os.path.join(args.outdir, "ascent-boom-times-1107.png"), args.offline)


if __name__ == "__main__":
    main()
