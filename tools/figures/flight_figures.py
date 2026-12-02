"""Figures of the rocket's climb for the science pages (D10-flight-figures): SVG schematics
drawn on D4's model ascents, in the style of science_cartoons.py (planning/science-style.md).

Makes these files in docs/science/img/ (the pages reference them by name):

    flight-side-view     rocket-source.md, "The flight": both flights of the page's table in
                         side view (height against distance downrange, equal scales): the
                         model ascents to MECO and the second stages, the boosters after
                         separation sketched, events labeled with the table's times (7 in)
    ascent-boom-angles  ascent-booms.md, "Where the booms go": the two model ascents to
                         MECO with equal scales on both axes; at each point of the page's
                         table the rocket's direction (gamma), the Mach cone (mu) and the
                         boom ray below the track (depression delta); an enlarged copy of
                         the worked example, T+106 s (7 in)

Run from the repo root with the rocketrumble env (names without .svg; none = all):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe
        tools/figures/flight_figures.py [name ...]

Input: tools/research/data/trajectories.json, D4's model ascents (tools/research/trajectory.py,
a gravity turn fitted to webcast telemetry; planning/research-booms-fall2026.md, sect. 5).
SDA T1TL-A (2026-10-10, booster to LZ-4) and Starlink 15-25 (2026-10-13, droneship); the
model ascent of Starlink 15-25 is the same as USSF-432's, which tools/figures/page_numbers.py
uses for the page's table.

flight-side-view: what is to scale and what is sketched
- To scale, from the model: the ascents to MECO and the second stages to T+184 and 202 s
  (height against downrange distance along the great-circle track, equal scales); Mach 1 and
  MECO (the model's events); Max-Q at Launch Library 2's time, at the model's position then
  (as the table); where the loudest sound at the nearest stations was sent, 41.2 to 62.7 s
  after liftoff on SDA T1TL-A's track (page_numbers.py, rocket-source peak_te; the page
  says "40 to 65 s after liftoff, 4 to 10 km up"). An inset enlarges the first 12 km (equal
  scales, about 3x), where both flights' Mach 1 and Max-Q points lie within 1 km.
- Sketched, not modeled: the boosters after separation (lz4_return, droneship_coast):
  vacuum coasts and constant-acceleration burns with chosen speeds, starting at the model's
  separation point, so the order and times of the events (Launch Library 2) are right but
  the shape, heights and distances are not. The descent is not modeled. The Mach cone on
  the descent is drawn at Mach 2, a symbol.
- Labels: every time and height is made from trajectories.json (Launch Library 2's timeline
  and the model) and checked against the page's table (FLIGHT_TABLE); the droneship's
  landing, "about 570 km downrange", is Launch Library 2's 574 km. The run fails if a label
  disagrees with the table.

Computed, not drawn by eye (ascent-boom-angles):
- The track: the model's height against distance downrange, stage 1 to MECO, drawn with equal
  scales on both axes, so every drawn angle is the true angle.
- At each table point: the state from the model, as page_numbers.py reads it (the Mach-1 and
  MECO rows from their events, the others interpolated linearly in the 2 s track). Rocket
  glyph tilted to the flight-path angle gamma; Mach cone generators at gamma + 180 deg +- mu
  behind the nose, sin mu = 1/M; the boom ray from the lower generator, at right angles to
  it and pointing forward: elevation gamma + mu - 90 deg, i.e. depression
  delta = 90 deg - gamma - mu. A negative delta is drawn as a ray going up.
- The cone and ray lengths are symbols (directions only), not distances; rays are not drawn
  to the ground (refraction bends them; no wind).
- Checks (the run fails if one does not hold): the drawn ray's angle (from its plotted end
  points) and the model's gamma agree with the page's table to 1 deg, and the drawn track's
  local slope at each point is within 1 deg of gamma (Earth's curvature: at most 0.3 deg).

Text is saved as paths (style.py), so the SVGs need no fonts. Re-running gives the same
bytes when nothing changed.
"""
from __future__ import annotations

import json
import math
import sys
from functools import lru_cache
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from style import COLORS, FULL_WIDTH_IN, ROOT, new_figure, save_svg  # noqa: E402,I001  (first: DLLs)

import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.patches import Arc, Rectangle  # noqa: E402

from science_cartoons import arrow, draw_rocket, text  # noqa: E402

TRAJECTORIES = ROOT / "tools" / "research" / "data" / "trajectories.json"
SDA, STARLINK = "2026-10-10T0739", "2026-10-13T0028"   # keys in trajectories.json

BLUE = COLORS["pressure"]    # Mach cone and downward rays (air waves)
LIGHT_BLUE = "#93b4f5"       # rays that leave upward (as boom-carpet, ascent-boom-wind)
INK = COLORS["text"]
MUTED = COLORS["muted"]
ORANGE = COLORS["accent"]    # rocket glyphs
PURPLE, TEAL = COLORS["purple"], COLORS["teal"]   # LZ-4 and droneship, as flight-profile.png


# ----------------------------------------------------------------------------- the model

@lru_cache(maxsize=None)
def model() -> dict:
    return json.loads(TRAJECTORIES.read_text(encoding="utf-8"))


def flight(key: str) -> dict:
    return model()["launches"][key]


def track_at(key: str, t: float, field: str) -> float:
    """A first-stage track field at time t (s), linear between the model's 2 s steps (as
    page_numbers.track_at)."""
    tr = flight(key)["track"]
    tt, stage = np.array(tr["t"]), np.array(tr["stage"])
    keep = stage == 1
    return float(np.interp(t, tt[keep], np.array(tr[field], dtype=float)[keep]))


def state(key: str, row) -> dict:
    """A table row's model state: row is "mach1", "meco" (the events) or a time in s."""
    if isinstance(row, str):
        e = flight(key)[row]
        return {"t": e["t"], "x": e["downrange_km"], "h": e["alt_km"],
                "gamma": e["gamma_deg"], "mach": e["mach"]}
    return {"t": float(row), "x": track_at(key, row, "downrange_km"),
            "h": track_at(key, row, "alt_km"), "gamma": track_at(key, row, "gamma_deg"),
            "mach": track_at(key, row, "mach")}


def ascent(key: str) -> tuple:
    """Downrange and height (km) of stage 1 from liftoff to the MECO event."""
    fl = flight(key)
    tr = fl["track"]
    t, stage = np.array(tr["t"]), np.array(tr["stage"])
    keep = (stage == 1) & (t < fl["meco"]["t"])
    x = np.r_[np.array(tr["downrange_km"])[keep], fl["meco"]["downrange_km"]]
    h = np.r_[np.array(tr["alt_km"])[keep], fl["meco"]["alt_km"]]
    return x, h


def mach_angle(mach: float) -> float:
    """Mach angle mu (deg), sin mu = 1/M; 90 deg at or below Mach 1."""
    return math.degrees(math.asin(min(1.0, 1.0 / mach)))


def unit(deg: float) -> np.ndarray:
    return np.array([math.cos(math.radians(deg)), math.sin(math.radians(deg))])


# ----------------------------------------------------------------------------- flight-side-view

# The page's table (docs/science/rocket-source.md, "The flight"): times as the table writes
# them (s after liftoff; Launch Library 2) and the model's MECO heights (km). The figure's
# labels are made from trajectories.json and must match these.
FLIGHT_TABLE = {
    SDA: {"mach1": 55, "max_q": 64, "meco": 134, "stage_sep": 138, "ses1": 145,
          "boostback_start": 151, "boostback_end": 204, "entry_start": 369, "entry_end": 381,
          "landing_burn": 435, "landing": 439, "meco_km": 63},
    STARLINK: {"mach1": 58, "max_q": 68, "meco": 146, "stage_sep": 149, "ses1": 156,
               "entry_start": 361, "entry_end": 384, "landing_burn": 480, "landing": 503,
               "meco_km": 66},
}
# The page's words for where the loudest sound at the nearest stations was sent ("40 to 65 s
# after liftoff, 4 to 10 km up"): page_numbers.py computes 41.2 to 62.7 s for SDA T1TL-A
# (rocket-source, peak_te) from Stage 0's peak times at CI.GATR and CI.LOC.
LOUDEST_TE = (41.2, 62.7)
G_KM = 0.0098                  # km/s^2, for the sketches
SKETCH = (0, (4, 2.5))         # dash pattern of the sketched paths
FLIGHT_CHECKS: list = []


def stage_at(key: str, t: float, field: str, stage: int = 1) -> float:
    """A track field at time t (s) on stage 1 (to MECO) or 2 (MECO on: the model's coast to
    separation and its second stage), linear between the model's 2 s steps."""
    tr = flight(key)["track"]
    keep = np.array(tr["stage"]) == stage
    return float(np.interp(t, np.array(tr["t"])[keep], np.array(tr[field], dtype=float)[keep]))


def stage_pos(key: str, t: float, stage: int = 1) -> tuple:
    return stage_at(key, t, "downrange_km", stage), stage_at(key, t, "alt_km", stage)


def second_stage(key: str, t_end: float) -> tuple:
    """Downrange and height (km) of the model's second stage from MECO to t_end (s)."""
    fl = flight(key)
    tr = fl["track"]
    t, stage = np.array(tr["t"]), np.array(tr["stage"])
    keep = (stage == 2) & (t <= t_end)
    return (np.r_[fl["meco"]["downrange_km"], np.array(tr["downrange_km"])[keep]],
            np.r_[fl["meco"]["alt_km"], np.array(tr["alt_km"])[keep]])


def kinematic(p0, v0, phases, dt: float = 0.5) -> tuple:
    """A sketched path from p0 (km) with velocity v0 (km/s): piecewise constant accelerations,
    phases = [(t_start, t_end, a_x, a_z), ...] (s, km/s^2). Returns t, x, z, final velocity."""
    ts_, xs_, zs_ = [], [], []
    (x, z), (vx, vz) = p0, v0
    for t0, t1, ax_, az_ in phases:
        tt = np.linspace(t0, t1, max(2, int(round((t1 - t0) / dt)) + 1))
        tau = tt - t0
        xx, zz = x + vx * tau + 0.5 * ax_ * tau ** 2, z + vz * tau + 0.5 * az_ * tau ** 2
        k = 0 if not ts_ else 1
        ts_.append(tt[k:])
        xs_.append(xx[k:])
        zs_.append(zz[k:])
        x, z, vx, vz = xx[-1], zz[-1], vx + ax_ * (t1 - t0), vz + az_ * (t1 - t0)
    return np.concatenate(ts_), np.concatenate(xs_), np.concatenate(zs_), (vx, vz)


def hermite(p0, v0, p1, v1, t0: float, t1: float, n: int = 120) -> tuple:
    """A cubic Hermite curve from p0 (velocity v0) to p1 (velocity v1) over t0..t1 (s)."""
    T = t1 - t0
    s = np.linspace(0.0, 1.0, n)
    h00, h10 = 2 * s ** 3 - 3 * s ** 2 + 1, s ** 3 - 2 * s ** 2 + s
    h01, h11 = -2 * s ** 3 + 3 * s ** 2, s ** 3 - s ** 2
    x = h00 * p0[0] + h10 * T * v0[0] + h01 * p1[0] + h11 * T * v1[0]
    z = h00 * p0[1] + h10 * T * v0[1] + h01 * p1[1] + h11 * T * v1[1]
    return t0 + s * T, x, z


def lz4_return() -> tuple:
    """SKETCH, not a model: the SDA T1TL-A booster from stage separation to LZ-4.

    Starts at the model's separation point; the event times are Launch Library 2's. Vacuum
    coast, then the boostback burn turns the horizontal speed from 0.72 km/s downrange to
    0.26 km/s back toward the pad, coast over the highest point, an entry burn that takes
    45 % off the speed, a smooth fall to 0.9 km up at the landing burn, then down to LZ-4.
    The speeds are chosen to give a plausible shape; nothing here is fitted or measured."""
    tl = flight(SDA)["inputs"]["timeline_s"]
    t_sep, bb0, bb1 = tl["stage_sep"], tl["boostback_start"], tl["boostback_end"]
    e0, e1, lb, land = tl["entry_start"], tl["entry_end"], tl["landing_burn"], tl["landing"]
    v_sep, vx_back = (0.72, 1.10), -0.26
    t1, x1, z1, v = kinematic(stage_pos(SDA, t_sep, 2), v_sep, [
        (t_sep, bb0, 0.0, -G_KM),
        (bb0, bb1, (vx_back - v_sep[0]) / (bb1 - bb0), -G_KM),
        (bb1, e0, 0.0, -G_KM)])
    t2, x2, z2, v = kinematic((x1[-1], z1[-1]), v, [
        (e0, e1, -0.45 * v[0] / (e1 - e0), -0.45 * v[1] / (e1 - e0) - G_KM)])
    t3, x3, z3 = hermite((x2[-1], z2[-1]), v, (0.05, 0.9), (0.0, -0.22), e1, lb)
    t4, x4, z4 = np.linspace(lb, land, 10), np.linspace(0.05, 0.0, 10), np.linspace(0.9, 0.0, 10)
    return (np.r_[t1, t2[1:], t3[1:], t4[1:]], np.r_[x1, x2[1:], x3[1:], x4[1:]],
            np.r_[z1, z2[1:], z3[1:], z4[1:]])


def droneship_coast(x_end: float = 146.0) -> tuple:
    """SKETCH: the Starlink 15-25 booster coasting on from the model's separation point
    (vacuum, 1.45 km/s downrange and 0.95 km/s up), cut at x_end km downrange."""
    t_sep = flight(STARLINK)["inputs"]["timeline_s"]["stage_sep"]
    t, x, z, _ = kinematic(stage_pos(STARLINK, t_sep, 2), (1.45, 0.95),
                           [(t_sep, t_sep + 200.0, 0.0, -G_KM)])
    keep = x <= x_end
    return t[keep], x[keep], z[keep]


def along(T, X, Z, t0: float, t1: float | None = None):
    """The point at t0 on a sketched path, or its part from t0 to t1."""
    if t1 is None:
        return float(np.interp(t0, T, X)), float(np.interp(t0, T, Z))
    k = (T >= t0) & (T <= t1)
    return X[k], Z[k]


def whole(t: float) -> int:
    """Seconds as the table writes them: halves rounded up (54.5 s -> 55)."""
    return int(math.floor(t + 0.5))


def callout(ax, s: str, xy, xytext, color: str = INK, ha: str = "left", va: str = "center",
            lead: bool = True):
    """A 9 pt label at xytext (data), with a thin leader line to xy."""
    ax.annotate(s, xy, xytext=xytext, textcoords="data", fontsize=9, color=color, ha=ha, va=va,
                linespacing=1.15, zorder=12,
                arrowprops=(dict(arrowstyle="-", color=MUTED, lw=0.7, shrinkA=1.5, shrinkB=2.5)
                            if lead else None))


def check_flight(what: str, used, table) -> None:
    FLIGHT_CHECKS.append((what, used, table, used == table))


def flight_side_view():
    """Both flights of the table in side view, heights and distances to the same scale."""
    FLIGHT_CHECKS.clear()
    XL, YL = (-52.0, 150.0), (-6.0, 141.0)
    w_ax = 6.4                                   # in
    h_ax = w_ax * (YL[1] - YL[0]) / (XL[1] - XL[0])
    H = h_ax + 0.55
    fig, ax = new_figure(FULL_WIDTH_IN, H, layout=None)
    ax.set_position([0.52 / FULL_WIDTH_IN, 0.45 / H, w_ax / FULL_WIDTH_IN, h_ax / H])
    ax.set_xlim(*XL)
    ax.set_ylim(*YL)
    ax.set_aspect(1.0)
    ax.set_xlabel("Distance downrange (km)", labelpad=2)
    ax.set_ylabel("Height (km)", labelpad=2)
    ax.set_xticks(np.arange(-40, 151, 20))
    ax.set_yticks(np.arange(0, 141, 20))

    # ground: land behind the pad, the Pacific downrange
    ax.add_patch(Rectangle((XL[0], YL[0]), -XL[0], -YL[0], fc=COLORS["land"], ec="none", zorder=0))
    ax.add_patch(Rectangle((0, YL[0]), XL[1], -YL[0], fc=COLORS["sea"], ec="none", zorder=0))
    ax.axhline(0, color=INK, lw=0.9, zorder=2)
    ax.text(147, -3.0, "Pacific Ocean", fontsize=8, color=MUTED, ha="right", va="center", zorder=3)
    ax.text(-1.5, -3.0, "SLC-4E; LZ-4 is 0.4 km away", fontsize=8, color=INK, ha="right",
            va="center", zorder=3)
    ax.plot(0, 0, marker="^", ms=6, color=INK, zorder=9)

    sda, sl = flight(SDA), flight(STARLINK)
    tl = {SDA: sda["inputs"]["timeline_s"], STARLINK: sl["inputs"]["timeline_s"]}

    def t_lab(key, ev):  # a table time, checked against the page's table
        v = whole(tl[key][ev])
        check_flight(f"{flight(key)['label']}: {ev} (s)", v, FLIGHT_TABLE[key][ev])
        return v

    # second stages (model), with an arrowhead
    s2_end = {SDA: 184.0, STARLINK: 202.0}
    for key in (SDA, STARLINK):
        x2, z2 = second_stage(key, s2_end[key])
        ax.plot(x2[:-1], z2[:-1], color=COLORS["gray"], lw=1.3, zorder=3)
        ax.annotate("", (x2[-1], z2[-1]), xytext=(x2[-2], z2[-2]), zorder=3,
                    arrowprops=dict(arrowstyle="-|>", color=COLORS["gray"], lw=1.3,
                                    mutation_scale=9, shrinkA=0, shrinkB=0))
    x2, z2 = second_stage(SDA, s2_end[SDA])
    text(ax, x2[-1] + 2.5, z2[-1] - 1, f"second stage\nignites T+{t_lab(SDA, 'ses1')} s", 9,
         MUTED, linespacing=1.15)
    x2, z2 = second_stage(STARLINK, s2_end[STARLINK])
    text(ax, x2[-1] + 1, z2[-1] + 4, f"second stage\nignites T+{t_lab(STARLINK, 'ses1')} s", 9,
         MUTED, ha="right", va="bottom", linespacing=1.15)

    # the model ascents to MECO, to scale
    for key, color in ((STARLINK, TEAL), (SDA, PURPLE)):
        ax.plot(*ascent(key), color=color, lw=1.8, zorder=5, solid_capstyle="round")

    # where the loudest sound at the nearest stations was sent (SDA T1TL-A's track)
    tt = np.linspace(*LOUDEST_TE, 30)
    ax.plot([track_at(SDA, t, "downrange_km") for t in tt], [track_at(SDA, t, "alt_km") for t in tt],
            color=ORANGE, lw=7, alpha=0.35, solid_capstyle="round", zorder=4)
    h_loud = (track_at(SDA, LOUDEST_TE[0], "alt_km"), track_at(SDA, LOUDEST_TE[1], "alt_km"))
    check_flight("loudest sound sent from (s; page 40 to 65)",
                 (5 * round(LOUDEST_TE[0] / 5), 5 * round(LOUDEST_TE[1] / 5)), (40, 65))
    check_flight("... heights (km; page 4 to 10)", tuple(round(h) for h in h_loud), (4, 10))

    # Mach 1 (event), Max-Q (Launch Library 2's time, the model's position) and MECO (event).
    # The two flights' Mach 1 and Max-Q points lie within 1 km of each other: Starlink 15-25's
    # as open teal markers, SDA T1TL-A's as smaller filled purple ones on top, so both show.
    def markers(a, size):
        for key, color in ((STARLINK, TEAL), (SDA, PURPLE)):
            fl = flight(key)
            kw = (dict(mfc="white", mec=color, mew=1.2, ms=size, zorder=8) if key == STARLINK
                  else dict(mfc=color, mec="white", mew=0.5, ms=0.62 * size, zorder=9))
            a.plot(fl["mach1"]["downrange_km"], fl["mach1"]["alt_km"], "o", **kw)
            a.plot(*stage_pos(key, tl[key]["max_q"]), "s", **kw)

    markers(ax, 4.6)
    for key, color in ((SDA, PURPLE), (STARLINK, TEAL)):
        fl = flight(key)
        ax.plot(fl["meco"]["downrange_km"], fl["meco"]["alt_km"], "D", ms=5, mew=1.3,
                mfc="white", mec=color, zorder=8)
        check_flight(f"{fl['label']}: mach1 (s)", whole(fl["mach1"]["t"]), FLIGHT_TABLE[key]["mach1"])
        check_flight(f"{fl['label']}: MECO height (km)", round(fl["meco"]["alt_km"]),
                     FLIGHT_TABLE[key]["meco_km"])

    # SDA T1TL-A's booster after separation: a sketch, with its burns
    T, X, Z = lz4_return()
    ax.plot(X, Z, color=PURPLE, lw=1.4, ls=SKETCH, zorder=5)
    for a, b in (("boostback_start", "boostback_end"), ("entry_start", "entry_end"),
                 ("landing_burn", "landing")):
        ax.plot(*along(T, X, Z, tl[SDA][a], tl[SDA][b]), color=ORANGE, lw=4, alpha=0.85,
                solid_capstyle="round", zorder=6)
    # the boom: the shock cone trailing the falling booster (pressure blue; drawn at Mach 2)
    t_b = 398.0
    p, q = np.array(along(T, X, Z, t_b)), np.array(along(T, X, Z, t_b - 2.0))
    d = (p - q) / np.linalg.norm(p - q)          # direction of motion
    for s in (1, -1):
        back = -np.array([d[0] * math.cos(s * math.pi / 6) - d[1] * math.sin(s * math.pi / 6),
                          d[0] * math.sin(s * math.pi / 6) + d[1] * math.cos(s * math.pi / 6)])
        ax.plot([p[0], p[0] + 9 * back[0]], [p[1], p[1] + 9 * back[1]], color=BLUE, lw=1.6,
                zorder=7)
    L_g = 4.2                                    # the booster falls engines first, nose up
    draw_rocket(ax, p[0] - 0.5 * L_g * d[0], p[1] - 0.5 * L_g * d[1],
                math.degrees(math.atan2(-d[0], -d[1])), L_g, 1.3, plume=False, zorder=8)

    # Starlink 15-25's booster coasting on: a sketch
    Td, Xd, Zd = droneship_coast()
    ax.plot(Xd[:-2], Zd[:-2], color=TEAL, lw=1.4, ls=SKETCH, zorder=5)
    ax.annotate("", (Xd[-1], Zd[-1]), xytext=(Xd[-3], Zd[-3]), zorder=5,
                arrowprops=dict(arrowstyle="-|>", color=TEAL, lw=1.4, mutation_scale=10,
                                shrinkA=0, shrinkB=0))

    # labels, SDA T1TL-A (purple, on the left)
    m = sda["meco"]
    callout(ax, f"MECO T+{t_lab(SDA, 'meco')} s, {m['alt_km']:.0f} km;\nstage separation "
            f"T+{t_lab(SDA, 'stage_sep')} s", (m["downrange_km"], m["alt_km"]), (-8, 74),
            PURPLE, ha="right")
    callout(ax, f"flip, boostback burn\nT+{t_lab(SDA, 'boostback_start')} to "
            f"{t_lab(SDA, 'boostback_end')} s",
            along(T, X, Z, 0.5 * (tl[SDA]["boostback_start"] + tl[SDA]["boostback_end"]) + 14),
            (64, 100), PURPLE)
    k = int(np.argmax(Z))
    callout(ax, "coasts over its highest point", (X[k], Z[k]), (-8, 133), PURPLE, ha="right")
    callout(ax, f"entry burn\nT+{t_lab(SDA, 'entry_start')} to {t_lab(SDA, 'entry_end')} s",
            along(T, X, Z, 0.5 * (tl[SDA]["entry_start"] + tl[SDA]["entry_end"])), (-8, 54),
            PURPLE, ha="right")
    callout(ax, "supersonic descent:\nthe returning booster's\nsonic boom", along(T, X, Z, t_b + 3),
            (-8, 31), PURPLE, ha="right")
    callout(ax, f"landing burn T+{t_lab(SDA, 'landing_burn')} s;\nlanding "
            f"T+{t_lab(SDA, 'landing')} s at LZ-4", (0.05, 0.9), (-8, 11), PURPLE, ha="right")

    # labels, Starlink 15-25 (teal, on the right)
    m = sl["meco"]
    callout(ax, f"MECO T+{t_lab(STARLINK, 'meco')} s, {m['alt_km']:.0f} km;\nstage separation "
            f"T+{t_lab(STARLINK, 'stage_sep')} s;\nno boostback burn",
            (m["downrange_km"], m["alt_km"]), (64, 66), TEAL, va="top")
    ds_km = sl["inputs"]["booster_landing"][0]["downrange_km"]   # Launch Library 2: 574 km
    check_flight("Starlink 15-25: droneship downrange (km, 'about 570')", 10 * round(ds_km / 10), 570)
    callout(ax, f"booster coasts on to the\ndroneship, about {10 * round(ds_km / 10)} km\n"
            f"downrange: entry burn\nT+{t_lab(STARLINK, 'entry_start')} to "
            f"{t_lab(STARLINK, 'entry_end')} s, landing burn\nT+{t_lab(STARLINK, 'landing_burn')}"
            f" s, landing T+{t_lab(STARLINK, 'landing')} s", (Xd[-1], Zd[-1]), (149, 92), TEAL,
            ha="right", va="top", lead=False)

    # the first 12 km, enlarged (an inset with the same scale on both axes, about 3x)
    box = (36.0, 7.0, 84.0, 37.0)                # main-axes km: x, y, width, height
    ylo, yhi = -0.8, 12.2
    xlo = -3.5
    xhi = xlo + (yhi - ylo) * box[2] / box[3]
    ins = ax.inset_axes(box, transform=ax.transData)
    ins.set_xlim(xlo, xhi)
    ins.set_ylim(ylo, yhi)
    ins.set_aspect("equal", adjustable="box")
    ins.set_xticks([0, 10, 20])
    ins.set_yticks([0, 5, 10])
    ins.tick_params(labelsize=7.5, length=2.5, pad=1.5)
    for sp in ins.spines.values():
        sp.set_visible(True)
        sp.set_color(COLORS["border"])
    ins.set_facecolor("white")
    ins.set_zorder(12)
    ins.add_patch(Rectangle((xlo, ylo), -xlo, -ylo, fc=COLORS["land"], ec="none", zorder=0))
    ins.add_patch(Rectangle((0, ylo), xhi, -ylo, fc=COLORS["sea"], ec="none", zorder=0))
    ins.axhline(0, color=INK, lw=0.9, zorder=2)
    for key, color in ((STARLINK, TEAL), (SDA, PURPLE)):
        ins.plot(*ascent(key), color=color, lw=1.8, zorder=5, solid_capstyle="round")
    ins.plot([track_at(SDA, t, "downrange_km") for t in tt],
             [track_at(SDA, t, "alt_km") for t in tt], color=ORANGE, lw=10, alpha=0.35,
             solid_capstyle="round", zorder=4)
    ins.plot(X, Z, color=PURPLE, lw=1.4, ls=SKETCH, zorder=5)
    ins.plot(*along(T, X, Z, tl[SDA]["landing_burn"], tl[SDA]["landing"]), color=ORANGE, lw=4,
             alpha=0.85, solid_capstyle="round", zorder=6)
    ins.plot(0, 0, marker="^", ms=6, color=INK, zorder=9)
    markers(ins, 6.5)
    lead = dict(arrowstyle="-", color=MUTED, lw=0.7, shrinkA=1.5, shrinkB=3.0)
    for s_, xy, y in (
            (f"Max-Q at Launch Library 2's time:\nT+{t_lab(SDA, 'max_q')} and "
             f"{t_lab(STARLINK, 'max_q')} s", stage_pos(STARLINK, tl[STARLINK]["max_q"]), 10.4),
            (f"Mach 1: T+{whole(sda['mach1']['t'])} and {whole(sl['mach1']['t'])} s",
             (sl["mach1"]["downrange_km"], sl["mach1"]["alt_km"]), 7.0),
            ("loudest sound at the nearest\nstations: sent 40 to 65 s\nafter liftoff, 4 to 10 km up",
             stage_pos(SDA, 47.0), 3.0)):
        ins.annotate(s_, xy, xytext=(4.6, y), textcoords="data", fontsize=8.5, color=INK,
                     ha="left", va="center", linespacing=1.15, zorder=12, arrowprops=lead)
    text(ax, box[0], box[1] + box[3] + 1.2, "the first 12 km, enlarged", 8.5, INK, va="bottom")

    handles = [Line2D([], [], color=PURPLE, lw=1.8, label="SDA T1TL-A: back to LZ-4"),
               Line2D([], [], color=TEAL, lw=1.8, label="Starlink 15-25: to a droneship"),
               Line2D([], [], color=MUTED, lw=1.4, ls=SKETCH, label="booster, sketched"),
               Line2D([], [], color=ORANGE, lw=4, alpha=0.85, label="engine burns")]
    ax.legend(handles=handles, loc="upper left", fontsize=8.5, frameon=False,
              bbox_to_anchor=(0.0, 0.93), handlelength=2.2, borderaxespad=0.3)
    return fig


def print_flight_checks() -> bool:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    print(f"  {'label':<52}{'figure':>12}{'page':>12}  ok")
    for what, used, table, ok in FLIGHT_CHECKS:
        print(f"  {what:<52}{str(used):>12}{str(table):>12}  {'OK' if ok else 'FAIL'}")
    return all(ok for *_, ok in FLIGHT_CHECKS)


# ----------------------------------------------------------------------------- ascent-boom-angles

# The page's table (docs/science/ascent-booms.md, "How Falcon 9 climbs"): row, label, gamma,
# delta ("up" or degrees). The figure must match it.
TABLE = {
    STARLINK: [("mach1", "T+58 s", 73, "up"), (86, "T+86 s", 58, 0), (106, "T+106 s", 49, 21),
               (120, "T+120 s", 45, 30), ("meco", "T+146 s, MECO", 39, 42)],
    SDA: [("mach1", "T+54.5 s", 78, "up"), (94, "T+94 s", 65, 0),
          ("meco", "T+134 s, MECO", 62, 16)],
}

GLYPH_L, GLYPH_W = 3.6, 1.15   # rocket glyph (km on the drawing; a symbol)
CONE_L = 6.5                   # cone generator length (symbol)
RAY_L = 11.0                   # ray arrow length (symbol)
CHECKS: list = []


def boom_geometry(s: dict) -> dict:
    """Directions (deg from the horizontal, counterclockwise) at one model state."""
    g, mu = s["gamma"], mach_angle(s["mach"])
    return {"gamma": g, "mu": mu, "delta": 90.0 - g - mu,
            "gen_lo": g + 180.0 + mu, "gen_hi": g + 180.0 - mu, "ray": g + mu - 90.0}


def draw_point(ax, s: dict, geo: dict, color: str, ray_len: float = RAY_L,
               cone_len: float = CONE_L, glyph=(GLYPH_L, GLYPH_W)) -> tuple:
    """Rocket glyph (nose at the point), Mach cone and the boom ray below the track.
    Returns the ray's plotted end points."""
    p = np.array([s["x"], s["h"]])
    u = unit(geo["gamma"])
    L, w = glyph
    draw_rocket(ax, *(p - 0.5 * L * u), 90.0 - geo["gamma"], L, w, plume=False, zorder=8)
    for key in ("gen_lo", "gen_hi"):
        q = p + cone_len * unit(geo[key])
        ax.plot([p[0], q[0]], [p[1], q[1]], color=BLUE, lw=1.3, solid_capstyle="round",
                zorder=6)
    up = geo["delta"] < 0
    end = p + ray_len * unit(geo["ray"])
    arrow(ax, tuple(p), tuple(end), LIGHT_BLUE if up else BLUE, 1.6, 9, zorder=7)
    ax.plot(*p, "o", ms=3.0, color=color, zorder=9)
    return p, end


def angle_of(p, q) -> float:
    return math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))


def local_slope(key: str, s: dict) -> float:
    """The drawn track's direction at a table point (deg): central difference over +-2 s
    (backward at MECO), in the plotted km."""
    x, h = ascent(key)
    tr = flight(key)["track"]
    t, stage = np.array(tr["t"]), np.array(tr["stage"])
    tt = np.r_[t[(stage == 1) & (t < flight(key)["meco"]["t"])], flight(key)["meco"]["t"]]
    t0, t1 = max(s["t"] - 2.0, tt[0]), min(s["t"] + 2.0, tt[-1])
    return math.degrees(math.atan2(np.interp(t1, tt, h) - np.interp(t0, tt, h),
                                   np.interp(t1, tt, x) - np.interp(t0, tt, x)))


def check_point(key: str, row, s: dict, geo: dict, p, end, tab_g, tab_d) -> None:
    drawn = angle_of(p, end)            # elevation of the drawn ray
    drawn_d = -drawn                    # its depression
    slope = local_slope(key, s)
    ok_g = abs(geo["gamma"] - tab_g) <= 1.0 and round(geo["gamma"]) == tab_g
    if tab_d == "up":
        ok_d = drawn_d < 0 and geo["delta"] < 0
    else:
        ok_d = abs(drawn_d - tab_d) <= 1.0 and round(max(drawn_d, 0.0)) == tab_d
    ok_s = abs(slope - geo["gamma"]) <= 1.0
    CHECKS.append((flight(key)["label"], s["t"], s["h"], s["mach"], geo["gamma"], tab_g,
                   geo["mu"], drawn_d, tab_d, slope, ok_g and ok_d and ok_s))


def ascent_boom_angles():
    """The model ascents to MECO with each table point's gamma, Mach cone and boom ray."""
    CHECKS.clear()
    # two panels at the same scale (km per inch), equal scales on both axes
    xa, xb, yr = (-9.0, 86.0), (-12.0, 47.0), (-3.0, 72.0)
    W, mL, gap, mR, mB, mT = FULL_WIDTH_IN, 0.5, 0.42, 0.06, 0.42, 0.3
    k = (W - mL - gap - mR) / ((xa[1] - xa[0]) + (xb[1] - xb[0]))   # in per km
    ha = (yr[1] - yr[0]) * k
    H = ha + mB + mT
    fig = plt.figure(figsize=(W, H))
    wa, wb = (xa[1] - xa[0]) * k, (xb[1] - xb[0]) * k
    ax_a = fig.add_axes([mL / W, mB / H, wa / W, ha / H])
    ax_b = fig.add_axes([(mL + wa + gap) / W, mB / H, wb / W, ha / H])
    panels = [(ax_a, STARLINK, xa, TEAL, "(a) Droneship: Starlink 15-25"),
              (ax_b, SDA, xb, PURPLE, "(b) LZ-4: SDA T1TL-A")]
    for ax, key, xr, color, title in panels:
        ax.set_xlim(*xr)
        ax.set_ylim(*yr)
        ax.set_aspect("equal", adjustable="box")
        ax.set_xticks(np.arange(0, xr[1] + 1e-9, 20))
        ax.set_yticks(np.arange(0, 71, 10))
        ax.set_xlabel("Distance downrange (km)")
        ax.axhspan(yr[0], 0, color=COLORS["sea"], lw=0, zorder=0)
        ax.axhline(0, color=MUTED, lw=0.9, zorder=1)
        ax.text(0.0, 1.035, title, transform=ax.transAxes, ha="left", va="bottom",
                fontsize=10, fontweight="bold", color=INK)
        x, h = ascent(key)
        ax.plot(x, h, color=color, lw=1.6, zorder=3)
        ax.plot(0, 0, marker="^", ms=6, color=INK, zorder=4)
    ax_a.set_ylabel("Height (km)")

    # text placement only: the time label (dx, dy, ha) from the point, and the delta label
    # (dx, dy, ha) from the ray's tip; None: the time label carries "ray up"
    place = {
        (STARLINK, "mach1"): ((7.2, 0.6, "left"), None),
        (STARLINK, 86): ((-2.2, 1.2, "right"), (1.0, 0.0, "left")),
        (STARLINK, 106): ((-3.2, 1.2, "right"), (-0.5, -2.8, "center")),
        (STARLINK, 120): ((-2.2, 1.2, "right"), (1.0, -0.8, "left")),
        (STARLINK, "meco"): ((1.8, 1.8, "left"), (1.0, -1.0, "left")),
        (SDA, "mach1"): ((7.2, -0.2, "left"), None),
        (SDA, 94): ((-2.2, 1.0, "right"), (1.0, 0.0, "left")),
        (SDA, "meco"): ((-2.2, 1.6, "right"), (0.0, -3.0, "center")),
    }
    worked = None
    for ax, key, xr, color, _ in panels:
        for row, label, tab_g, tab_d in TABLE[key]:
            s = state(key, row)
            geo = boom_geometry(s)
            up = geo["delta"] < 0
            p, end = draw_point(ax, s, geo, color, ray_len=6.0 if up else RAY_L)
            check_point(key, row, s, geo, p, end, tab_g, tab_d)
            (tdx, tdy, tha), dlab = place[(key, row)]
            if up:
                label = f"{label}, Mach 1\nray up"
            text(ax, p[0] + tdx, p[1] + tdy, label, 9, color, ha=tha, zorder=10,
                 linespacing=1.1)
            if dlab:
                ddx, ddy, dha = dlab
                text(ax, end[0] + ddx, end[1] + ddy, f"δ = {max(geo['delta'], 0.0):.0f}°", 9,
                     BLUE, ha=dha, zorder=10)
            if key == STARLINK and row == 106:
                worked = (s, geo)

    # key, upper left of panel a
    kx, ky = -6.0, 67.4
    draw_rocket(ax_a, kx + 0.4, ky, 35.0, 3.0, 0.95, plume=False, zorder=8)
    rows = ["rocket, pointing along its path (γ)", "Mach cone (half-angle μ)",
            "boom ray below the track (δ)", "ray going up"]
    for i, lab in enumerate(rows):
        y = ky - 4.6 * i
        if i == 1:
            ax_a.plot([kx - 1.2, kx + 2.0], [y, y], color=BLUE, lw=1.3)
        elif i > 1:
            arrow(ax_a, (kx - 1.2, y), (kx + 2.2, y), BLUE if i == 2 else LIGHT_BLUE, 1.6, 9)
        text(ax_a, kx + 3.4, y, lab, 9, INK)

    # the worked example, enlarged (an inset in panel a, lower right)
    s, geo = worked
    x0, x1, y1 = 37.0, 86.0, 27.0
    box = [(x0 - xa[0]) / (xa[1] - xa[0]), 0.0, (x1 - x0) / (xa[1] - xa[0]),
           (y1 - yr[0]) / (yr[1] - yr[0])]
    ins = ax_a.inset_axes(box)
    span = 26.0                                   # inset x range (units: symbol km)
    yspan = span * (box[3] * ha) / (box[2] * wa)  # equal scales in the inset too
    ins.set_xlim(-13.0, 13.0)
    ins.set_ylim(-yspan * 0.55, yspan * 0.45)
    ins.set_aspect("equal", adjustable="box")
    ins.set_xticks([])
    ins.set_yticks([])
    ins.grid(False)
    for sp in ins.spines.values():
        sp.set_visible(True)
        sp.set_color(COLORS["border"])
    ins.set_facecolor("white")
    ins.set_zorder(12)
    o = np.array([-1.0, 1.0])
    u = unit(geo["gamma"])
    ins.plot([-12.6, 12.6], [o[1], o[1]], color=MUTED, lw=0.8, ls=(0, (3, 2)), zorder=1)
    ins.plot(*np.c_[o, o + 7.5 * u], color=MUTED, lw=0.8, ls=(0, (3, 2)), zorder=1)
    ins.plot(*np.c_[o, o - 7.5 * u], color=TEAL, lw=1.4, zorder=2)
    p, end = draw_point(ins, {"x": o[0], "h": o[1]}, geo, TEAL, ray_len=10.0, cone_len=7.5,
                        glyph=(2.3, 0.75))
    drawn_ins = -angle_of(p, end)
    a, b = unit(geo["gen_lo"]), unit(geo["ray"])
    sq = 1.0
    ins.plot(o[0] + sq * np.array([a[0], a[0] + b[0], b[0]]),
             o[1] + sq * np.array([a[1], a[1] + b[1], b[1]]), color=INK, lw=0.8, zorder=9)
    ins.add_patch(Arc(tuple(o), 8.0, 8.0, theta1=0, theta2=geo["gamma"], color=INK, lw=0.9,
                      zorder=9))
    ins.add_patch(Arc(tuple(o), 11.0, 11.0, theta1=geo["gamma"] + 180, theta2=geo["gen_lo"],
                      color=INK, lw=0.9, zorder=9))
    ins.add_patch(Arc(tuple(o), 12.0, 12.0, theta1=geo["ray"], theta2=0, color=BLUE, lw=0.9,
                      zorder=9))
    gm = o + unit(geo["gamma"] / 2) * 4.7
    text(ins, gm[0], gm[1], f"γ = {geo['gamma']:.0f}°", 8.5, INK, ha="left")
    mm = o + unit(geo["gamma"] + 180 + geo["mu"] / 2) * 9.9
    text(ins, mm[0], mm[1], f"μ = {geo['mu']:.0f}°", 8.5, INK, ha="center")
    dm = o + unit(geo["ray"] / 2) * 6.6
    text(ins, dm[0], dm[1], f"δ = {geo['delta']:.0f}°", 8.5, BLUE, ha="left")
    text(ins, -12.6, yspan * 0.45 - 0.5, "T+106 s, enlarged", 8.5, INK, ha="left", va="top")
    text(ins, -12.6, yspan * 0.45 - 2.3, f"Mach {s['mach']:.1f}", 8.5, INK, ha="left",
         va="top")
    text(ins, 12.6, -yspan * 0.55 + 2.4, "sin μ = 1/M", 9, INK, ha="right", va="bottom")
    text(ins, -12.6, -3.5, "Mach\ncone", 8.5, BLUE, ha="left", va="center", linespacing=1.0)
    text(ins, 12.6, -yspan * 0.55 + 0.4, "δ = 90° − γ − μ", 9, INK, ha="right", va="bottom")
    ax_a.plot(s["x"], s["h"], "o", ms=11, mfc="none", mec=MUTED, mew=0.8, zorder=9)

    CHECKS.append(("worked inset", s["t"], s["h"], s["mach"], geo["gamma"], 49, geo["mu"],
                   drawn_ins, 21, geo["gamma"],
                   abs(drawn_ins - 21) <= 1.0 and round(geo["gamma"]) == 49
                   and round(geo["mu"]) == 20))
    return fig


def print_checks() -> bool:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    print(f"  {'launch':<22}{'t (s)':>7}{'h (km)':>8}{'Mach':>6}{'γ':>7}{'table':>6}"
          f"{'μ':>6}{'δ drawn':>9}{'table':>6}{'slope':>7}  ok")
    good = True
    for lab, t, h, m, g, tg, mu, dd, td, sl, ok in CHECKS:
        good &= ok
        print(f"  {lab:<22}{t:7.1f}{h:8.2f}{m:6.2f}{g:7.2f}{tg:>6}{mu:6.2f}{dd:9.2f}"
              f"{str(td):>6}{sl:7.2f}  {'OK' if ok else 'FAIL'}")
    return good


# ----------------------------------------------------------------------------- main

FIGURES = {
    "flight-side-view": flight_side_view,
    "ascent-boom-angles": ascent_boom_angles,
}
CHECKED = {"flight-side-view": print_flight_checks, "ascent-boom-angles": print_checks}


def main(names: list[str]) -> None:
    unknown = [n for n in names if n not in FIGURES]
    if unknown:
        sys.exit(f"unknown figure(s): {', '.join(unknown)}; choose from {', '.join(FIGURES)}")
    failed = []
    for name in names or list(FIGURES):
        fig = FIGURES[name]()
        if name in CHECKED and not CHECKED[name]():
            failed.append(name)
            plt.close(fig)
            continue
        path = save_svg(fig, name)
        print(f"{path.relative_to(ROOT).as_posix()}  {path.stat().st_size / 1024:.0f} KB")
    if failed:
        sys.exit(f"checks failed, not saved: {', '.join(failed)}")


if __name__ == "__main__":
    main([a.removesuffix(".svg") for a in sys.argv[1:]])
