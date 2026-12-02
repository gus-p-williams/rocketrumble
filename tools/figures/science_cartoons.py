"""Schematic cartoons (SVG) for the science pages (Stage 3, planning/science-style.md).

Makes these files in docs/science/img/ (the pages reference them by name):

    rocket-to-record     overview: source, air, atmosphere, ground, sensor (7 in)
    frequency-bands      frequencies and wavelengths of our signals, bands and sensors (7 in)
    moving-source        emission time and path from a climbing rocket to a station (7 in)
    snell-layers         a ray through layers with c_eff rising upward (7 in)
    mach-cone            circles from earlier positions and the Mach cone at M = 2 (4.2 in)
    n-wave               an idealized N-wave of overpressure (4.2 in)
    boom-carpet          rays from a vehicle at 15 km: carpet, lateral cutoff, shadow (7 in)
    ascent-boom-wind     an ascent boom without and with westerly winds aloft (7 in)
    ground-loading       a pressure pulse pressing on soil over rock (7 in)
    seismometer          an inertial seismometer and an infrasound sensor (7 in)

Run from the repo root with the rocketrumble env (names without .svg; none = all):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe
        tools/figures/science_cartoons.py [name ...]

Geometry that carries physics is computed, not drawn by eye:
- mach-cone: circles of radius c*k*dt around positions k*v*dt back, M = 2, so the cone
  half-angle is mu = asin(1/M) = 30 degrees and every circle touches the cone.
- snell-layers: cos(theta)/c_eff is the same in every layer (theta0 = 45 degrees); the
  ray turns back at the first layer where c_eff > c_eff,0 / cos(theta0). Contrasts are
  exaggerated (up to 1.46 c_eff,0) so the bending shows; the labels are symbolic.
- boom-carpet: c = 340 m/s at the ground, falling 4 m/s per km to 11 km, constant above;
  vehicle at 15 km. Rays reach the ground only if cos(depression) <= 296/340 (29.5 deg).
- ascent-boom-wind: 1976 standard atmosphere, source at 35 km; (b) adds a westerly wind,
  0 below 15 km, rising linearly to 35 m/s at 35 km and constant above.
- boom-carpet, ascent-boom-wind and the stratospheric ray in rocket-to-record are traced
  with Snell's law in a horizontally layered atmosphere: d(theta)/ds = -cos(theta) c'(z)/c(z).
- moving-source: the rocket track and the station are to scale; path lengths are computed.

Text is saved as paths (style.py), so the SVGs need no fonts. Long ray paths are left
to matplotlib's path simplification, which keeps the files small. Re-running gives the
same bytes when nothing changed.
"""
from __future__ import annotations

import math
import sys

from style import COLORS, FULL_WIDTH_IN, HALF_WIDTH_IN, new_figure, save_svg  # first: DLLs

import numpy as np  # noqa: E402
from matplotlib.patches import (  # noqa: E402
    Arc, Circle, FancyArrowPatch, FancyBboxPatch, Polygon, Rectangle)
from matplotlib.ticker import LogLocator, NullFormatter  # noqa: E402
from matplotlib.transforms import blended_transform_factory  # noqa: E402

BLUE = COLORS["pressure"]    # pressure, air waves
BROWN = COLORS["seismic"]    # ground motion
ORANGE = COLORS["accent"]    # rocket, vehicle, key marks
INK = COLORS["text"]
MUTED = COLORS["muted"]
LIGHT_BLUE = "#93b4f5"       # pressure blue, lightened (rays that do not reach the ground)

C_AIR_KM_S = 0.34            # the apps' sound speed, km/s


# ----------------------------------------------------------------------------- helpers

def canvas(width_in, xlim, ylim, vex=1.0):
    """A figure filled by one frameless axes; a y unit is drawn vex times an x unit."""
    w = xlim[1] - xlim[0]
    h = (ylim[1] - ylim[0]) * vex
    fig, ax = new_figure(width_in, width_in * h / w, layout=None)
    ax.set_position([0, 0, 1, 1])
    ax.set_xlim(*xlim)
    ax.set_ylim(*ylim)
    ax.set_aspect(vex)
    ax.set_axis_off()
    return fig, ax


def arrow(ax, p0, p1, color=INK, lw=1.2, head=9, both=False, ls="-", zorder=6, **kw):
    """A straight arrow from p0 to p1 (data coordinates)."""
    style = "<|-|>" if both else "-|>"
    a = FancyArrowPatch(p0, p1, arrowstyle=style, mutation_scale=head, color=color, lw=lw,
                        linestyle=ls, shrinkA=0, shrinkB=0, zorder=zorder, **kw)
    ax.add_patch(a)
    return a


def text(ax, x, y, s, size=10, color=INK, ha="left", va="center", **kw):
    return ax.text(x, y, s, fontsize=size, color=color, ha=ha, va=va, **kw)


def stage(ax, x, y, n, label):
    """A numbered stage marker (dark disc, white number) with its label to the right."""
    ax.plot(x, y, "o", ms=14, mfc=INK, mec="none", zorder=9)
    ax.text(x, y, str(n), color="white", fontsize=9, fontweight="bold", ha="center",
            va="center_baseline", zorder=10)
    ax.annotate(label, (x, y), xytext=(10, 0), textcoords="offset points", fontsize=10,
                fontweight="bold", color=INK, va="center", zorder=10)


def draw_rocket(ax, x, y, tilt_deg, length, width, plume=True, zorder=7):
    """A rocket centered on (x, y), tilted tilt_deg clockwise from vertical, with a plume."""
    t = math.radians(tilt_deg)

    def g(a, b):  # (across, along the axis) -> data
        return (x + a * math.cos(t) + b * math.sin(t), y - a * math.sin(t) + b * math.cos(t))

    L, w = length, width
    if plume:
        ax.add_patch(Polygon([g(-0.45 * w, -L / 2), g(0.45 * w, -L / 2), g(0.8 * w, -0.95 * L),
                              g(0.35 * w, -1.5 * L), g(0, -1.75 * L), g(-0.35 * w, -1.5 * L),
                              g(-0.8 * w, -0.95 * L)], closed=True, fc=ORANGE, alpha=0.28,
                             ec="none", zorder=zorder - 1))
    ax.add_patch(Polygon([g(-w / 2, -L / 2), g(w / 2, -L / 2), g(w / 2, L / 5), g(0, L / 2),
                          g(-w / 2, L / 5)], closed=True, fc=ORANGE, ec="none", zorder=zorder))
    for s in (-1, 1):  # fins
        ax.add_patch(Polygon([g(s * w / 2, -L / 2), g(s * 1.05 * w, -L / 2),
                              g(s * w / 2, -L / 4)], closed=True, fc=ORANGE, ec="none",
                             zorder=zorder))


def trace_ray(c_of_z, x0, z0, elev_deg, ds, x_range, z_top, z_ground=0.0, s_max=2000.0):
    """Trace a ray in a horizontally layered medium (RK4 in arc length s).

    theta is measured from the horizontal, up positive; dtheta/ds = -cos(theta) c'(z)/c(z),
    which keeps cos(theta)/c(z) constant (Snell's law). Stops at the ground (interpolated
    to z_ground), above z_top, or outside x_range. Returns x, z arrays and whether the ray
    reached the ground.
    """
    dz = 1e-4

    def f(z, th):
        c = c_of_z(z)
        dc = (c_of_z(z + dz) - c_of_z(z - dz)) / (2 * dz)
        return math.cos(th), math.sin(th), -math.cos(th) * dc / c

    x, z, th = x0, z0, math.radians(elev_deg)
    xs, zs = [x], [z]
    hit = False
    for _ in range(int(s_max / ds)):
        k1 = f(z, th)
        k2 = f(z + 0.5 * ds * k1[1], th + 0.5 * ds * k1[2])
        k3 = f(z + 0.5 * ds * k2[1], th + 0.5 * ds * k2[2])
        k4 = f(z + ds * k3[1], th + ds * k3[2])
        xn = x + ds * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6
        zn = z + ds * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6
        thn = th + ds * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]) / 6
        if zn < z_ground:
            frac = (z - z_ground) / (z - zn)
            xs.append(x + frac * (xn - x))
            zs.append(z_ground)
            hit = True
            break
        x, z, th = xn, zn, thn
        xs.append(x)
        zs.append(z)
        if not (x_range[0] <= x <= x_range[1]) or z > z_top:
            break
    return np.array(xs), np.array(zs), hit


def c_standard(z_km):
    """Sound speed (m/s) in the 1976 US Standard Atmosphere, 0-51 km."""
    if z_km < 11:
        T = 288.15 - 6.5 * z_km
    elif z_km < 20:
        T = 216.65
    elif z_km < 32:
        T = 216.65 + (z_km - 20)
    elif z_km < 47:
        T = 228.65 + 2.8 * (z_km - 32)
    else:
        T = 270.65
    return 20.0468 * math.sqrt(T)


def wiggle(t, f=6.0, t0=0.3, w=0.08, ring=0.0):
    """A short deterministic wave packet for cartoon traces."""
    env = np.exp(-((t - t0) / w) ** 2)
    if ring:
        env = np.where(t > t0, np.maximum(env, np.exp(-(t - t0) / ring)), env)
    return env * np.sin(2 * np.pi * f * (t - t0) + 0.6)


def zigzag(x, y0, y1, n=8, amp=1.0):
    """A spring: zigzag between heights y0 and y1 at x."""
    ys = np.linspace(y0, y1, 2 * n + 1)
    xs = x + amp * np.array([0] + [(-1) ** i for i in range(2 * n - 1)] + [0])
    ys = np.r_[y0, ys[1:-1], y1]
    return xs, ys


# ----------------------------------------------------------------------------- 1

def rocket_to_record():
    """Overview: source, air, atmosphere, ground, sensor, in one side view."""
    fig, ax = canvas(FULL_WIDTH_IN, (0, 100), (-13, 40))
    z_tp = 18.0  # tropopause (cartoon units)
    ax.add_patch(Rectangle((0, 0), 100, z_tp, fc=COLORS["sky"], ec="none", zorder=0))
    ax.add_patch(Rectangle((0, z_tp), 100, 40 - z_tp, fc=COLORS["sky"], alpha=0.45, ec="none",
                           zorder=0))
    ax.plot([0, 100], [z_tp, z_tp], color=MUTED, lw=0.8, ls=(0, (4, 3)), zorder=1)
    text(ax, 99, z_tp - 1.4, "troposphere", 9, MUTED, ha="right")
    text(ax, 99, 38.3, "stratosphere", 9, MUTED, ha="right")

    # stage 3 ray first, so the ground dent sits where it lands
    def c_cartoon(z):  # uniform troposphere, sound speed rising in the stratosphere
        return 1.0 if z < z_tp else 1.0 + (z - z_tp) / 16.0

    nose = (12.0, 11.8)
    rx, rz, _ = trace_ray(c_cartoon, nose[0], nose[1], 55.0, 0.05, (0, 100), 40)
    xi = rx[-1]  # where it meets the ground

    # ground: soil over rock, dented where the air wave lands
    xg = np.linspace(0, 100, 161)
    surf = -0.9 * np.exp(-((xg - xi) / 2.4) ** 2)
    ax.fill_between(xg, -4, surf, color=COLORS["soil"], lw=0, zorder=1)
    ax.fill_between(xg, -13, -4, color=COLORS["rock"], lw=0, zorder=1)
    ax.plot(xg, surf, color=INK, lw=1.0, zorder=3)
    text(ax, 99, -2.2, "soil", 9, INK, ha="right", zorder=4)
    text(ax, 99, -11.7, "rock", 9, INK, ha="right", zorder=4)

    # 1 source: pad, tower, rocket with plume
    ax.add_patch(Rectangle((7.8, 0), 6.0, 0.7, fc=MUTED, ec="none", zorder=3))
    ax.add_patch(Rectangle((7.0, 0), 0.6, 8.5, fc=MUTED, ec="none", zorder=3))
    draw_rocket(ax, 11.5, 9.0, 10, 5.5, 1.2)
    stage(ax, 2.2, 15.0, 1, "Source")

    # 2 air: sound fronts spreading from earlier points on the climb
    for (cx, cy, r) in [(11.2, 7.5, 4.5), (10.8, 5.5, 7.5), (10.4, 3.5, 10.5)]:
        a0 = math.degrees(math.asin(max(-1.0, -cy / r)))  # down to the ground
        ax.add_patch(Arc((cx, cy), 2 * r, 2 * r, theta1=a0, theta2=48, color=BLUE, lw=1.4,
                         zorder=4))
    stage(ax, 23.5, 7.0, 2, "Air")

    # 3 atmosphere: up into the stratosphere and back down far away
    ax.plot(rx, rz, color=BLUE, lw=1.6, zorder=4)
    k = int(0.93 * len(rx))
    arrow(ax, (rx[k - 1], rz[k - 1]), (rx[-1], rz[-1] + 0.4), BLUE, 1.6, 11, zorder=5)
    top = int(np.argmax(rz))
    stage(ax, rx[top] - 6.0, rz[top] + 4.2, 3, "Atmosphere")

    # 4 ground: the air wave pushes the surface down; waves spread in the ground
    for r in (2.0, 3.4, 4.8):
        ax.add_patch(Arc((xi, -0.4), 2 * r, 2 * r, theta1=200, theta2=340, color=BROWN,
                         lw=1.3, zorder=4))
    stage(ax, xi - 10.5, -8.0, 4, "Ground")

    # 5 sensor: pressure sensor on the ground, seismometer in a vault, a trace from each
    xs_p, xs_v = 82.0, 86.0
    ax.add_patch(Rectangle((xs_p - 0.9, 0), 1.8, 1.0, fc=BLUE, ec="none", zorder=5))
    ax.add_patch(Arc((xs_p, 1.0), 1.6, 1.6, theta1=0, theta2=180, color=BLUE, lw=1.2,
                     zorder=5))
    ax.add_patch(Rectangle((xs_v - 1.7, -4.0), 3.4, 4.0, fc="white", ec=INK, lw=1.0,
                           zorder=5))
    ax.add_patch(Rectangle((xs_v - 0.8, -3.6), 1.6, 1.8, fc=BROWN, ec="none", zorder=6))
    stage(ax, 84.0, 10.5, 5, "Sensor")
    t = np.linspace(0, 1, 140)
    for (y0, color, label, ring, src) in [
            (5.0, BLUE, "pressure", 0.0, (xs_p + 0.9, 0.7)),
            (-6.5, BROWN, "ground", 0.12, (xs_v + 0.8, -2.7))]:
        ax.add_patch(FancyBboxPatch((89.3, y0 - 2.6), 10.2, 5.2,
                                    boxstyle="round,pad=0,rounding_size=0.6", fc="white",
                                    ec=MUTED, lw=0.8, zorder=6))
        ax.plot(89.8 + 9.2 * t, y0 - 0.5 + 1.6 * wiggle(t, 5.0, 0.35, 0.07, ring),
                color=color, lw=1.1, zorder=7)
        text(ax, 89.9, y0 + 1.8, label, 8, color, zorder=7)
        ax.plot([src[0], 89.3], [src[1], y0], color=MUTED, lw=0.7, zorder=5)
    return fig


# ----------------------------------------------------------------------------- 2

def frequency_bands():
    """Frequency axis with wavelength on top; signals, the apps' bands and sensors."""
    fig, ax = new_figure(FULL_WIDTH_IN, 4.5)
    xmin, xmax = 0.005, 2000.0
    ax.set_xscale("log")
    ax.set_xlim(xmin, xmax)
    decades = [0.01, 0.1, 1, 10, 100, 1000]
    ax.set_xticks(decades)
    ax.set_xticklabels(["0.01", "0.1", "1", "10", "100", "1000"])
    ax.xaxis.set_minor_locator(LogLocator(base=10, subs=(2, 5)))  # few ticks: smaller SVG
    ax.xaxis.set_minor_formatter(NullFormatter())
    ax.set_xlabel("frequency $f$ (Hz)")
    ax.grid(axis="y", visible=False)
    ax.grid(axis="x", which="major")
    ax.set_yticks([])
    ax.spines["left"].set_visible(False)
    top = ax.secondary_xaxis("top")
    top.set_xticks(decades)
    top.set_xticklabels([f"{C_AIR_KM_S * 1000 / f:g} m".replace("34000 m", "34 km")
                         .replace("3400 m", "3.4 km").replace("0.34 m", "34 cm")
                         for f in decades])
    top.minorticks_off()
    top.set_xlabel(r"wavelength in air, $\lambda = c/f$ at $c$ = 0.34 km/s")
    top.spines["top"].set_visible(True)
    top.spines["top"].set_color(MUTED)

    gray_fill, gray_text = COLORS["border"], INK
    # (section, label, f1, f2, color, label position, text color)
    rows = [
        ("Sound", "infrasound: below 20 Hz", xmin, 20, gray_fill, "in", gray_text),
        (None, "audible: 20 Hz to 20 kHz", 20, xmax, gray_fill, "left", gray_text),
        ("Signals\nand noise", "ocean microseisms (ground), 0.1–0.3 Hz", 0.1, 0.3, BROWN,
         "right", BROWN),
        (None, "microbaroms (air), 0.1–0.5 Hz", 0.1, 0.5, BLUE, "right", BLUE),
        (None, "booms on our sensors: about 1–10 Hz", 1, 10, ORANGE, "left", ORANGE),
        (None, "launch noise (peak tens of Hz)", 0.5, xmax, ORANGE, "hump", ORANGE),
        ("The apps'\nfilter bands", "1–10 Hz (the default)", 1, 10, MUTED, "right", INK),
        (None, "0.5–5 Hz (Cape pressure)", 0.5, 5, MUTED, "right", INK),
        (None, "0.05–1 Hz (slow waves)", 0.05, 1, MUTED, "right", INK),
        ("Sensors\n(about)", "broadband seismometer: about 0.008–50 Hz", 0.008, 50, BROWN,
         "in", "white"),
        (None, "geophone (2 Hz): above about 2 Hz", 2, 50, BROWN, "left", BROWN),
        (None, "infrasound sensor: about 0.01–50 Hz", 0.01, 50, BLUE, "in", "white"),
    ]
    y, ys, gap, bar_h = 0.0, [], 0.55, 0.62
    for i, row in enumerate(rows):
        if row[0] is not None and i > 0:
            y -= gap
        ys.append(y)
        y -= 1.0
    trans = blended_transform_factory(ax.transAxes, ax.transData)
    for yy, (section, label, f1, f2, color, where, tcolor) in zip(ys, rows):
        if section:
            ax.text(-0.012, yy, section, transform=trans, ha="right", va="top", fontsize=9.5,
                    fontweight="bold", color=INK, linespacing=1.1)
        if where == "hump":
            f = np.logspace(math.log10(f1), math.log10(f2), 70)
            h = np.exp(-0.5 * (np.log10(f / 25.0) / 0.55) ** 2)
            ax.fill_between(f, yy - bar_h / 2, yy - bar_h / 2 + 0.85 * h, color=color,
                            alpha=0.35, lw=0)
            ax.plot(f, yy - bar_h / 2 + 0.85 * h, color=color, lw=1.2)
            text(ax, f1 * 0.85, yy - 0.05, label, 9.5, tcolor, ha="right")
            continue
        ax.add_patch(Rectangle((f1, yy - bar_h / 2), f2 - f1, bar_h, fc=color, ec="none",
                               alpha=0.9 if color not in (gray_fill,) else 1.0))
        if f1 <= xmin * 1.001:
            text(ax, xmin * 1.08, yy, "◀", 7, MUTED)
        if f2 >= xmax * 0.999:
            text(ax, xmax * 0.93, yy, "▶", 7, MUTED, ha="right")
        if where == "in":
            text(ax, math.sqrt(max(f1, xmin) * f2), yy, label, 9.5, tcolor, ha="center")
        elif where == "right":
            text(ax, f2 * 1.15, yy, label, 9.5, tcolor)
        else:
            text(ax, f1 / 1.15, yy, label, 9.5, tcolor, ha="right")
    ax.plot([20, 20], [ys[1] - 0.5, 0.7], color=MUTED, lw=0.9, ls=(0, (4, 3)), zorder=0)
    ax.set_ylim(ys[-1] - 0.7, 0.7)
    return fig


# ----------------------------------------------------------------------------- 3

def moving_source():
    """A climbing rocket, two emission points and straight rays to a station (to scale)."""
    fig, ax = canvas(FULL_WIDTH_IN, (-8, 78), (-6, 43))
    ax.add_patch(Rectangle((-8, 0), 86, 43, fc=COLORS["sky"], ec="none", zorder=0))
    ax.add_patch(Rectangle((-8, -6), 86, 6, fc=COLORS["land"], ec="none", zorder=0))
    ax.plot([-8, 78], [0, 0], color=INK, lw=1.0, zorder=2)

    def track_x(z):  # downrange km at altitude z km: vertical at first, then pitching over
        return z ** 2 / 60.0

    zt = np.linspace(0, 38, 90)
    ax.plot(track_x(zt), zt, color=ORANGE, lw=1.3, ls=(0, (1.5, 2)), zorder=3)
    loud = np.linspace(2, 7, 20)  # "a few km up"
    ax.plot(track_x(loud), loud, color=ORANGE, lw=6, alpha=0.3, solid_capstyle="round",
            zorder=3)
    tilt = math.degrees(math.atan(38 / 30.0))  # track direction dx/dz = z/30 at z = 38
    draw_rocket(ax, track_x(38) + 1.8 * math.sin(math.radians(tilt)),
                38 + 1.8 * math.cos(math.radians(tilt)), tilt, 3.6, 0.95)

    s = np.array([70.0, 0.0])
    ax.plot(*s, marker="^", ms=11, color=INK, zorder=6)
    text(ax, s[0], -2.6, r"station $\mathbf{s}$", 10, INK, ha="center")
    ax.add_patch(Rectangle((-1.2, 0), 2.4, 0.6, fc=MUTED, ec="none", zorder=4))
    text(ax, 0, -2.6, "pad", 10, INK, ha="center")

    for (z_e, name, note, lab_dx, lab_dz, lab_ha) in [
            (4.0, "e1", "early, low", 1.6, -2.1, "left"),
            (30.0, "e2", "later, higher", -1.5, 0.0, "right")]:
        e = np.array([track_x(z_e), z_e])
        d = float(np.hypot(*(s - e)))
        ax.plot([e[0], s[0]], [e[1], s[1]], color=BLUE, lw=1.4, ls=(0, (5, 3)), zorder=4)
        ax.plot(*e, "o", ms=7, mfc=ORANGE, mec="white", mew=1.0, zorder=7)
        text(ax, e[0] + lab_dx, e[1] + lab_dz, rf"$\mathbf{{r}}(t_{{{name}}})$: {note}", 10,
             INK, ha=lab_ha, zorder=8)
        mid = e + 0.55 * (s - e)
        ang = math.degrees(math.atan2(s[1] - e[1], s[0] - e[0]))
        nrm = np.array([-math.sin(math.radians(ang)), math.cos(math.radians(ang))])
        p = mid + 1.3 * nrm
        d_km = round(d)  # the time from the distance shown, so the label is self-consistent
        text(ax, p[0], p[1], f"path {d_km} km: {d_km / C_AIR_KM_S:.0f} s at 0.34 km/s", 9.5,
             BLUE, ha="center", rotation=ang, rotation_mode="anchor", zorder=8)

    arrow(ax, (5.6, 10.4), (track_x(6.0) + 0.9, 6.3), MUTED, 0.9, 7)
    text(ax, 4.8, 10.9, "loudest sound:\nfrom a few km up", 9.5, INK, va="bottom")

    text(ax, 76.5, 40.2, r"$t_a = t_e + |\mathbf{r}(t_e) - \mathbf{s}|\,/\,c$", 12, INK,
         ha="right", va="center",
         bbox=dict(boxstyle="round,pad=0.4", fc="white", ec=MUTED, lw=0.8))
    text(ax, 76.5, 35.6, "arrival time = emission time + path length / sound speed",
         9, MUTED, ha="right")
    ax.plot([38, 48], [-3.4, -3.4], color=INK, lw=1.5, solid_capstyle="butt", zorder=3)
    text(ax, 49, -3.4, "10 km (to scale)", 9, INK)
    return fig


# ----------------------------------------------------------------------------- 4

def snell_layers():
    """A ray bending through layers with c_eff rising upward, and its turning level."""
    ratios = [1.00, 1.07, 1.15, 1.24, 1.34, 1.46]  # c_eff,i / c_eff,0 (exaggerated)
    tops = [1, 2, 3, 4, 5, 7.9]                     # layer tops
    th0 = 45.0
    p = math.cos(math.radians(th0))                 # cos(theta)/c_eff, with c_eff,0 = 1
    x0 = 0.6
    fig, ax = canvas(FULL_WIDTH_IN, (-2.3, 25.0), (-0.9, 7.9))

    bottoms = [0] + tops[:-1]
    for i, (b, t, r) in enumerate(zip(bottoms, tops, ratios)):
        ax.add_patch(Rectangle((-2.3, b), 21.0, t - b, fc=COLORS["sky"],
                               alpha=0.25 + 0.75 * i / (len(ratios) - 1), ec="none",
                               zorder=0))
        if i > 0:
            ax.plot([-2.3, 18.7], [b, b], color=MUTED, lw=0.7, zorder=1)
        text(ax, -2.0, (b + min(t, b + 1)) / 2, rf"$c_{{\mathrm{{eff}},{i}}}$", 10, INK)
    ax.add_patch(Rectangle((-2.3, -0.9), 21.0, 0.9, fc=COLORS["land"], ec="none", zorder=0))
    ax.plot([-2.3, 18.7], [0, 0], color=INK, lw=1.0, zorder=2)

    # up: cos(theta_i) = p * c_eff,i until it would exceed 1, then back down (mirror)
    pts, angles = [(x0, 0.0)], []
    x = x0
    for i, (b, t) in enumerate(zip(bottoms, tops)):
        cos_i = p * ratios[i]
        if cos_i >= 1.0:
            break
        th = math.acos(cos_i)
        angles.append(math.degrees(th))
        x += (t - b) / math.tan(th)
        pts.append((x, t))
    x_top = x
    down = [(2 * x_top - px, pz) for (px, pz) in reversed(pts[:-1])]
    path = np.array(pts + down)
    ax.plot(path[:, 0], path[:, 1], color=BLUE, lw=1.8, zorder=4)
    for j in (2,):  # direction arrows on the way up and down
        a, b2 = path[j], path[j + 1]
        arrow(ax, a + 0.45 * (b2 - a), a + 0.6 * (b2 - a), BLUE, 0, 12, zorder=5)
        a, b2 = path[-j - 2], path[-j - 1]
        arrow(ax, a + 0.45 * (b2 - a), a + 0.6 * (b2 - a), BLUE, 0, 12, zorder=5)
    ax.plot(x0, 0, "o", ms=7, color=ORANGE, zorder=6)
    ax.plot(path[-1, 0], 0, marker="^", ms=9, color=INK, zorder=6)

    # angles: theta_0 at the ground, theta_1 at the first interface
    for (px, pz, ang, lab) in [(x0, 0.0, angles[0], r"$\theta_0$"),
                               (pts[1][0], 1.0, angles[1], r"$\theta_1$")]:
        ax.add_patch(Arc((px, pz), 1.6, 1.6, theta1=0, theta2=ang, color=INK, lw=0.9,
                         zorder=5))
        ax.plot([px, px + 1.1], [pz, pz], color=INK, lw=0.8, ls=(0, (2, 2)), zorder=5)
        text(ax, px + 0.95 * math.cos(math.radians(ang / 2)) + 0.1,
             pz + 0.95 * math.sin(math.radians(ang / 2)), lab, 10, INK)

    text(ax, x_top, 5.55, r"turns back: $c_{\mathrm{eff},5} > c_{\mathrm{eff},0}/\cos\theta_0$",
         9.5, INK, ha="center")
    text(ax, -2.0, 7.1, r"Snell's law: $\cos\theta\,/\,c_\mathrm{eff}$ = constant", 10, INK,
         bbox=dict(boxstyle="round,pad=0.3", fc="white", ec=MUTED, lw=0.8))

    # the c_eff(z) profile at the side
    px0, kx = 19.6, 6.0

    def px(r):
        return px0 + (r - 0.92) * kx

    arrow(ax, (px0, 0), (px0, 6.9), INK, 0.9, 7)
    arrow(ax, (px0, 0), (px(1.68), 0), INK, 0.9, 7)
    text(ax, px0 - 0.25, 6.75, "$z$", 10, INK, ha="right")
    text(ax, px(1.68), -0.45, r"$c_\mathrm{eff}$", 10, INK, ha="right")
    step_x, step_z = [], []
    for b, t, r in zip(bottoms, tops, ratios):
        step_x += [px(r), px(r)]
        step_z += [b, min(t, 6.6)]
    ax.plot(step_x, step_z, color=INK, lw=1.4, zorder=4)
    xt = px(1.0 / p)
    ax.plot([xt, xt], [0, 6.75], color=ORANGE, lw=1.0, ls=(0, (3, 2)), zorder=3)
    text(ax, xt, 7.3, r"$c_{\mathrm{eff},0}/\cos\theta_0$", 9, ORANGE, ha="center")
    return fig


# ----------------------------------------------------------------------------- 5

def mach_cone():
    """Circles from earlier positions of a vehicle at M = 2, tangent to the Mach cone."""
    M = 2.0
    mu = math.degrees(math.asin(1 / M))  # 30 degrees
    fig, ax = canvas(HALF_WIDTH_IN, (-11.8, 3.6), (-6.2, 7.6))
    n = 4
    for k in range(1, n + 1):
        cx = -M * k  # unit: c * dt; the vehicle moved v * k dt = M k
        ax.add_patch(Circle((cx, 0), k, fill=False, ec=BLUE, lw=1.1, alpha=0.75, zorder=2))
        ax.plot(cx, 0, "o", ms=3.2, color=BLUE, zorder=3)
    L = 12.6
    for s in (1, -1):
        ax.plot([0, -L * math.cos(math.radians(mu))], [0, s * L * math.sin(math.radians(mu))],
                color=BLUE, lw=2.2, zorder=4)
    ax.plot([-11.8, 0], [0, 0], color=MUTED, lw=0.7, ls=(0, (3, 3)), zorder=1)

    # the right triangle for k = 3: apex, center, tangent point
    k = 3
    C = np.array([-M * k, 0.0])
    d = np.array([-math.cos(math.radians(mu)), math.sin(math.radians(mu))])
    T = (C @ d) * d
    ax.plot([C[0], T[0]], [C[1], T[1]], color=INK, lw=1.1, zorder=5)
    sq = 0.45
    u_ct = (C - T) / np.linalg.norm(C - T)
    ax.plot([T[0] + sq * u_ct[0], T[0] + sq * (u_ct[0] + d[0]), T[0] + sq * d[0]],
            [T[1] + sq * u_ct[1], T[1] + sq * (u_ct[1] + d[1]), T[1] + sq * d[1]],
            color=INK, lw=0.8, zorder=5)
    mid = (C + T) / 2
    text(ax, mid[0] + 0.25, mid[1] - 0.1, "$c\\,t$", 10, INK)
    text(ax, C[0] / 2, -0.55, "$v\\,t$", 10, INK, ha="center")
    ax.add_patch(Arc((0, 0), 4.0, 4.0, theta1=180 - mu, theta2=180, color=INK, lw=1.0,
                     zorder=5))
    text(ax, -2.6 * math.cos(math.radians(7)), 2.6 * math.sin(math.radians(7)),
         r"$\mu$", 11, INK, ha="center")

    # vehicle and labels
    ax.add_patch(Polygon([(0.55, 0), (-0.5, 0.32), (-0.5, -0.32)], closed=True, fc=ORANGE,
                         ec="none", zorder=7))
    arrow(ax, (0.7, 0), (3.0, 0), ORANGE, 1.6, 11, zorder=7)
    text(ax, 3.35, 1.35, "vehicle at\nspeed $v = M\\,c$", 10, INK, ha="right",
         linespacing=1.15)
    sh = -L * 0.78 * math.cos(math.radians(mu)), L * 0.78 * math.sin(math.radians(mu))
    text(ax, sh[0] + 0.25, sh[1] + 0.45, "shock (Mach cone)", 10, BLUE, ha="center",
         rotation=-mu, rotation_mode="anchor")
    text(ax, 3.35, 6.9, r"$\sin\mu = c\,t\,/\,v\,t = 1/M$", 10, INK, ha="right")
    text(ax, 3.35, 5.8, r"here $M$ = 2, so $\mu$ = 30°", 10, INK, ha="right")
    text(ax, 3.35, -3.3, "circles: sound sent\n" r"out 1, 2, 3, 4 $\Delta t$ ago" "\nfrom "
         "the dots, where\nthe vehicle was then", 9, MUTED, ha="right", va="top",
         linespacing=1.15)
    return fig


# ----------------------------------------------------------------------------- 6

def n_wave():
    """An idealized N-wave: rise to +dp, linear fall to -dp, return to 0; duration tau."""
    vex = 0.40
    fig, ax = canvas(HALF_WIDTH_IN, (-0.8, 1.62), (-1.75, 1.8), vex=vex)
    rise = 0.012
    t = [-0.45, 0.0, rise, 1.0, 1.0 + rise, 1.45]
    p = [0.0, 0.0, 1.0, -1.0, 0.0, 0.0]
    arrow(ax, (-0.5, 0), (1.55, 0), MUTED, 0.9, 8, zorder=1)
    arrow(ax, (-0.5, -1.45), (-0.5, 1.62), MUTED, 0.9, 8, zorder=1)
    text(ax, 1.55, -0.16, "time $t$", 10, INK, ha="right", va="top")
    text(ax, -0.45, 1.6, "overpressure $p$", 10, INK, va="center")
    for lvl, lab in [(1, r"$+\Delta p$"), (-1, r"$-\Delta p$")]:
        ax.plot([-0.5, 1.05], [lvl, lvl], color=MUTED, lw=0.7, ls=(0, (2, 2)), zorder=1)
        text(ax, -0.53, lvl, lab, 10, INK, ha="right")
    text(ax, -0.53, 0, "0", 10, INK, ha="right")
    ax.fill_between(t, p, 0, color=BLUE, alpha=0.12, lw=0, zorder=2)
    ax.plot(t, p, color=BLUE, lw=2.0, zorder=3, solid_joinstyle="miter")
    arrow(ax, (0.0, -1.3), (1.0, -1.3), INK, 1.0, 8, both=True)
    for tt in (0.0, 1.0):
        ax.plot([tt, tt], [-1.42, -1.05 if tt == 0 else -1.05], color=INK, lw=0.7, zorder=2)
    text(ax, 0.5, -1.47, r"$\tau$ (between the two shocks)", 10, INK, ha="center", va="top")
    ax.annotate("shock rise: milliseconds", (0.0, 0.62), xytext=(0.12, 1.28),
                fontsize=9.5, color=INK, va="center", ha="left",
                arrowprops=dict(arrowstyle="-|>", color=MUTED, lw=0.9, mutation_scale=8,
                                shrinkA=1, shrinkB=2, connectionstyle="angle,angleA=180,"
                                "angleB=80,rad=0"))
    text(ax, 1.45, 0.16, "ambient ($p$ = 0)", 9.5, MUTED, ha="right", va="bottom")
    slope = math.degrees(math.atan(-2.0 * vex / (1.0 - rise)))  # drawn angle of the fall
    t_lab = 0.40
    text(ax, t_lab, 1.0 - 2.0 * (t_lab - rise) / (1.0 - rise) + 0.2, "linear fall", 9.5,
         MUTED, rotation=slope, rotation_mode="anchor", ha="center", va="bottom")
    return fig


# ----------------------------------------------------------------------------- 7

def boom_carpet():
    """Rays from a vehicle at 15 km in a cross-section; the carpet and lateral cutoff."""
    z_v, z_tp = 15.0, 11.0

    def c_of_z(z):  # m/s: 340 at the ground, -4 m/s per km to 11 km, then constant
        return 340.0 - 4.0 * min(max(z, 0.0), z_tp)

    xr, z_hi = 88.0, 19.8
    fig, ax = canvas(FULL_WIDTH_IN, (-xr, xr), (-3.4, z_hi), vex=4.0)
    ax.add_patch(Rectangle((-xr, 0), 2 * xr, z_hi, fc=COLORS["sky"], ec="none", zorder=0))
    ax.add_patch(Rectangle((-xr, -3.4), 2 * xr, 3.4, fc=COLORS["land"], ec="none", zorder=0))
    ax.plot([-xr, xr], [0, 0], color=INK, lw=1.0, zorder=2)
    ax.plot([-xr, xr], [z_tp, z_tp], color=MUTED, lw=0.8, ls=(0, (4, 3)), zorder=1)
    text(ax, -xr + 2, z_tp + 0.55, "tropopause, 11 km", 9, MUTED)

    th_c = math.degrees(math.acos(c_of_z(z_v) / c_of_z(0)))  # lateral cutoff, about 29.5
    reach = [90, 64, 48, 38, 33]
    turn = [26, 21, 15]
    x_cut = None
    for side in (1, -1):
        for dep in reach + [th_c + 0.02] + turn:
            if side < 0 and dep == 90:
                continue
            ang = -dep if side > 0 else -(180 - dep)
            xs, zs, hit = trace_ray(c_of_z, 0.0, z_v, ang, 0.05, (-xr, xr), 16.3)
            is_cut = abs(dep - th_c) < 0.1
            if is_cut:
                x_cut = abs(xs[-1])
            ax.plot(xs, zs, color=BLUE if hit else LIGHT_BLUE,
                    lw=2.0 if is_cut else (1.2 if hit else 1.0),
                    ls="-" if hit else (0, (4, 2.5)), zorder=4 if hit else 3)
    ax.plot(0, z_v, "o", ms=9, mfc=ORANGE, mec="white", mew=1.0, zorder=7)
    text(ax, 2.5, z_v + 1.1, "vehicle, 15 km up, flying into the page", 10, INK)

    # carpet bracket, cutoff marks, shadow
    yb = -1.1
    ax.plot([-x_cut, -x_cut, x_cut, x_cut], [yb + 0.45, yb, yb, yb + 0.45], color=INK,
            lw=1.2, zorder=5)
    text(ax, 0, yb - 0.25, "primary carpet (boom heard)", 10, INK,
         ha="center", va="top")
    for s in (1, -1):
        ax.plot(s * x_cut, 0, marker="|", ms=12, mew=2, color=ORANGE, zorder=6)
        text(ax, s * (x_cut + 2), 1.25, "lateral cutoff", 9.5, ORANGE,
             ha="left" if s > 0 else "right")
        text(ax, s * (x_cut + xr) / 2, -1.7, "no boom\n(shadow)", 10, INK, ha="center",
             linespacing=1.1)
    text(ax, -xr + 2, z_hi - 0.35, "Sound speed falls 4 m/s per km up to 11 km, so rays "
         "bend upward.\nDashed: rays that turn back up before the ground. Height ×4.", 9,
         MUTED, va="top", linespacing=1.2)
    return fig, x_cut, th_c


# ----------------------------------------------------------------------------- 8

def ascent_boom_wind():
    """West-east section: boom rays from a rocket over the sea, without and with wind."""
    z_src, x_coast, x_min, x_max, z_top = 35.0, 80.0, -25.0, 200.0, 50.0
    u_max = 35.0

    def u_west(z):  # m/s toward the east: 0 below 15 km, rising to u_max at 35 km
        return u_max * min(max((z - 15.0) / 20.0, 0.0), 1.0)

    panels = [("a", "no wind", lambda z: c_standard(z)),
              ("b", "westerly winds aloft", lambda z: c_standard(z) + u_west(z))]
    elevs = [16, 10, 4, -2, -8, -15, -26, -40, -65]  # degrees from horizontal, toward the east
    vex = 1.25
    W, H = FULL_WIDTH_IN, 4.6
    fig, ax0 = new_figure(W, H, layout=None)
    ax0.remove()
    main_w = 5.55
    main_h = main_w * (z_top + 4) * vex / (x_max - x_min)
    landing = {}
    for row, (letter, title, c_eff) in enumerate(panels):
        y0 = H - 0.3 - row * (main_h + 0.55) - main_h
        ax = fig.add_axes([0.0, y0 / H, main_w / W, main_h / H])
        ax.set_xlim(x_min, x_max)
        ax.set_ylim(-4, z_top)
        ax.set_aspect(vex)
        ax.set_axis_off()
        ax.add_patch(Rectangle((x_min, 0), x_max - x_min, z_top, fc=COLORS["sky"],
                               ec="none", zorder=0))
        ax.add_patch(Rectangle((x_min, -4), x_coast - x_min, 4, fc=COLORS["sea"],
                               ec="none", zorder=0))
        ax.add_patch(Rectangle((x_coast, -4), x_max - x_coast, 4, fc=COLORS["land"],
                               ec="none", zorder=0))
        ax.plot([x_min, x_max], [0, 0], color=INK, lw=0.9, zorder=2)
        fig.text(0.005, (y0 + main_h + 0.05) / H, f"({letter}) {title}", fontsize=10.5,
                 fontweight="bold", color=INK, va="bottom")
        hits = []
        for el in elevs:
            xs, zs, hit = trace_ray(c_eff, 0.0, z_src, el, 0.1, (x_min, x_max), z_top)
            ax.plot(xs, zs, color=BLUE if hit else LIGHT_BLUE, lw=1.3 if hit else 1.0,
                    ls="-" if hit else (0, (4, 2.5)), zorder=4 if hit else 3)
            if hit:
                hits.append(float(xs[-1]))
                ax.plot(xs[-1], 1.7, marker="v", ms=5.5, color=BLUE, mec="none", zorder=5)
        landing[letter] = hits
        ax.plot(0, z_src, "o", ms=10, mfc="white", mec=ORANGE, mew=1.6, zorder=7)
        ax.plot(0, z_src, "x", ms=5.5, mec=ORANGE, mew=1.6, zorder=8)  # into the page
        text(ax, x_min + 2, -2.0, "sea", 9, INK)
        if letter == "a":
            text(ax, x_min + 2, z_top - 2.8, "rocket ascending over the sea, flying south "
                 "(into the page)", 9, INK)
            text(ax, 40, -2.0, "booms land at sea", 9, BLUE, ha="center")
            text(ax, x_max - 2, -2.0, "land to the east: no boom (shadow)", 9, INK,
                 ha="right")
        else:
            for z in (20, 26, 32, 38, 44):
                arrow(ax, (x_min + 3, z), (x_min + 3 + 0.5 * u_west(z), z), COLORS["teal"],
                      1.3, 7)
            text(ax, x_min + 2, z_top - 2.8, "westerly wind $u$", 9, COLORS["teal"])
            text(ax, x_max - 2, -2.0, "land to the east: the boom arrives", 9, BLUE,
                 ha="right")

        # profile: c, and c_eff = c + u for sound heading east, against height
        pax = fig.add_axes([(main_w + 0.45) / W, y0 / H, (W - main_w - 0.55) / W,
                            main_h / H])
        z = np.linspace(0, z_top, 60)
        if letter == "b":
            pax.plot([c_standard(v) for v in z], z, color=MUTED, lw=1.0, ls=(0, (3, 2)))
            pax.set_title("$c$ (dashed),\n" r"$c_\mathrm{eff} = c + u$", fontsize=8.5,
                          color=BLUE, pad=3, linespacing=1.1)
            pax.set_xlabel("m/s", fontsize=8, labelpad=0)
        else:
            pax.set_title(r"$c_\mathrm{eff} = c$", fontsize=8.5, color=BLUE, pad=3)
        pax.plot([c_eff(v) for v in z], z, color=BLUE, lw=1.5)
        pax.axvline(c_eff(0), color=INK, lw=0.7, ls=(0, (1, 2)))
        pax.plot(c_eff(z_src), z_src, "o", ms=5, color=ORANGE, zorder=5)
        pax.set_xlim(280, 375)
        pax.set_ylim(-4, z_top)
        pax.set_xticks([300, 340])
        pax.set_yticks([0, 20, 40])
        pax.tick_params(labelsize=8, length=2.5, pad=1.5)
        pax.grid(False)
        pax.set_ylabel("km", fontsize=8, labelpad=1)
    fig.text(0.005, 0.006, "Schematic. Standard atmosphere; in (b) a westerly wind rising "
             "from 0 at 15 km to 35 m/s at 35 km. Height ×1.25.", fontsize=8.5,
             color=MUTED, va="bottom")
    return fig, landing


# ----------------------------------------------------------------------------- 9

def ground_loading():
    """A pressure pulse moving along the ground, the surface pressed down beneath it."""
    lam = 1.0
    sig = lam / 6.0
    fig, ax = canvas(FULL_WIDTH_IN, (-2.0, 2.05), (-1.18, 0.86))
    d_soil = 0.3 * lam

    def g(x, z=0.0):  # pulse shape at depth z: broader and weaker with depth
        s = math.sqrt(sig ** 2 + (0.45 * z) ** 2)
        return np.exp(-0.5 * (x / s) ** 2)

    def amp(z):  # soft soil strains more than rock
        if z <= d_soil:
            return 1.0 - 0.55 * z / d_soil
        return 0.45 * math.exp(-(z - d_soil) / (0.33 * lam))

    A = 0.11  # exaggerated deflection
    x = np.linspace(-2.0, 2.05, 160)
    w_surf = -A * amp(0) * g(x)
    w_int = -d_soil - A * amp(d_soil) * g(x, d_soil)
    ax.fill_between(x, w_int, w_surf, color=COLORS["soil"], lw=0, zorder=0)
    ax.fill_between(x, -1.18, w_int, color=COLORS["rock"], lw=0, zorder=0)
    ax.add_patch(Rectangle((-2.0, 0), 4.05, 0.86, fc=COLORS["sky"], ec="none", zorder=0))
    ax.fill_between(x, w_surf, 0.0, color=COLORS["sky"], lw=0, zorder=0)
    for zz in (0.1, 0.2, 0.45, 0.6, 0.8, 1.0):
        ax.plot(x, -zz - A * amp(zz) * g(x, zz), color=BROWN, lw=0.7, alpha=0.55, zorder=1)
    ax.plot(x, w_int, color=INK, lw=0.9, zorder=2)
    ax.plot(x, w_surf, color=INK, lw=1.3, zorder=3)
    ax.plot([-2, 2.05], [0, 0], color=MUTED, lw=0.6, ls=(0, (2, 2)), zorder=1)

    # the pulse: p along x, above the ground
    base, hp = 0.3, 0.38
    ax.plot([-2.0, 2.05], [base, base], color=MUTED, lw=0.7, ls=(0, (2, 2)), zorder=2)
    ax.fill_between(x, base, base + hp * g(x), color=BLUE, alpha=0.15, lw=0, zorder=2)
    ax.plot(x, base + hp * g(x), color=BLUE, lw=1.8, zorder=3)
    arrow(ax, (0.3, base + hp + 0.05), (0.75, base + hp + 0.05), BLUE, 1.6, 12)
    text(ax, 0.8, base + hp + 0.05, "moves at $c_\\mathrm{app}$", 10, BLUE)
    text(ax, -0.28, base + hp + 0.06, "overpressure $p$", 10, BLUE, ha="right")
    text(ax, -1.95, base + 0.05, "$p$ = 0", 9, MUTED, va="bottom")
    # the pulse length, lambda (= c_app times the pulse duration)
    arrow(ax, (-0.5 * lam, base - 0.07), (0.5 * lam, base - 0.07), INK, 0.8, 6, both=True)
    text(ax, 0, base - 0.1, r"$\lambda$", 10, INK, ha="center", va="top")

    # surface velocity v_z = -c_app dw/dx: down ahead of the peak, up behind it
    gp = lambda xx: -xx / sig ** 2 * math.exp(-0.5 * (xx / sig) ** 2)  # noqa: E731
    kv = 0.05
    for xx in (-0.3, -0.17, 0.17, 0.3):
        v = kv * gp(xx)  # proportional to A c_app g'(x); negative = down
        y_top = -A * amp(0) * math.exp(-0.5 * (xx / sig) ** 2) - 0.02  # just below
        if v < 0:
            arrow(ax, (xx, y_top), (xx, y_top + v), BROWN, 1.8, 10, zorder=6)
        else:
            arrow(ax, (xx, y_top - v), (xx, y_top), BROWN, 1.8, 10, zorder=6)
    text(ax, 0.5, -0.145, "ground velocity $v_z$:\ndown as $p$ rises, up as it falls", 9.5,
         BROWN, va="center", linespacing=1.1)

    text(ax, -1.95, -0.15, "soft soil (low $\\beta$)", 10, INK)
    text(ax, -1.95, -0.5, "rock (high $\\beta$)", 10, INK)
    # depth scale: about a wavelength
    arrow(ax, (1.72, 0.0), (1.72, -lam), INK, 0.9, 7, both=True)
    text(ax, 1.68, -0.5, "about one\nwavelength", 9.5, INK, ha="right", linespacing=1.1)
    text(ax, 2.0, -1.12, "deflection exaggerated", 8.5, MUTED, ha="right", va="bottom")
    return fig


# ----------------------------------------------------------------------------- 10

def seismometer():
    """An inertial seismometer (mass, spring, damper, coil) and an infrasound sensor."""
    fig, ax = canvas(FULL_WIDTH_IN, (0, 100), (0, 51))
    lw = 1.3

    # ---- left: inertial seismometer
    text(ax, 1, 49, "Seismometer", 10.5, INK, fontweight="bold")
    text(ax, 1, 44.3, r"natural frequency $f_0 = \dfrac{1}{2\pi}\sqrt{k/m}$", 10, INK)
    ax.add_patch(Rectangle((1, 0), 46, 7, fc=COLORS["soil"], ec="none", zorder=0))
    ax.plot([1, 47], [7, 7], color=INK, lw=1.0, zorder=1)
    cx0, cx1, cy0, cy1 = 14, 34, 7, 39
    ax.add_patch(Rectangle((cx0, cy0), cx1 - cx0, cy1 - cy0, fc=COLORS["light"], ec=INK,
                           lw=1.6, zorder=1))
    m_x0, m_x1, m_y0, m_y1 = 16.5, 29.5, 23, 29
    # spring k
    sx, sy = zigzag(19.5, cy1, m_y1, n=6, amp=1.1)
    ax.plot(sx, sy, color=INK, lw=lw, zorder=3)
    # damper: piston from the case top into a cylinder on the mass
    dx = 26.5
    ax.plot([dx, dx], [cy1, 33.2], color=INK, lw=lw, zorder=3)
    ax.plot([dx - 1.3, dx + 1.3], [33.2, 33.2], color=INK, lw=2.2, zorder=3)
    ax.plot([dx - 1.9, dx - 1.9, dx + 1.9, dx + 1.9], [35.5, m_y1, m_y1, 35.5], color=INK,
            lw=lw, zorder=3)
    # mass m
    ax.add_patch(Rectangle((m_x0, m_y0), m_x1 - m_x0, m_y1 - m_y0, fc=MUTED, ec="none",
                           zorder=3))
    text(ax, (m_x0 + m_x1) / 2, (m_y0 + m_y1) / 2, "mass $m$", 10, "white", ha="center")
    # coil on the mass, magnet on the case floor
    ax.add_patch(Rectangle((20.0, 16.0), 5.0, m_y0 - 16.0, fc="white", ec=ORANGE, lw=1.2,
                           zorder=3))
    for yy in np.arange(16.8, m_y0 - 0.3, 1.1):
        ax.plot([20.0, 25.0], [yy, yy + 0.6], color=ORANGE, lw=0.9, zorder=4)
    ax.add_patch(Rectangle((18.5, cy0), 8.0, 6.0, fc=COLORS["rock"], ec=INK, lw=0.9,
                           zorder=3))
    text(ax, 22.5, cy0 + 3.0, "N  S", 8, INK, ha="center")
    # relative motion z(t): a scale on the case, a pointer on the mass
    zx = 32.3
    for yy in np.arange(22.0, 30.5, 1.0):
        ax.plot([zx + 0.6, zx + 1.7], [yy, yy], color=INK, lw=0.6, zorder=3)
    ax.add_patch(Polygon([(m_x1, 26.6), (m_x1, 25.4), (zx + 0.5, 26.0)], closed=True,
                         fc=INK, ec="none", zorder=4))
    arrow(ax, (36.0, 22.5), (36.0, 29.5), INK, 1.1, 7, both=True)
    text(ax, 37.2, 26.0, "$z(t)$: mass\nrelative to case", 9.5, INK, linespacing=1.1)
    # ground motion u(t)
    arrow(ax, (10.0, 10.0), (10.0, 21.0), BROWN, 1.5, 8, both=True)
    text(ax, 10.0, 23.5, "$u(t)$", 10, BROWN, ha="center")
    text(ax, 2.0, 3.5, "ground motion $u(t)$ moves the case", 9.5, BROWN)
    # labels with leader lines
    text(ax, 1.5, 34.5, "spring $k$", 9.5, INK)
    ax.plot([10.2, 18.3], [34.5, 34.5], color=MUTED, lw=0.6, zorder=5)
    for (ly, s, tx, ty) in [(34.5, "damper", 28.4, 34.5),
                            (18.5, "coil: voltage\n" + r"$\propto dz/dt$", 25.0, 19.0),
                            (10.0, "magnet", 26.5, 10.0)]:
        text(ax, 37.2, ly, s, 9.5, INK, linespacing=1.1)
        ax.plot([tx, 36.2], [ty, ly], color=MUTED, lw=0.6, zorder=5)

    # ---- right: infrasound sensor
    X = 52
    text(ax, X + 1, 49, "Infrasound sensor", 10.5, INK, fontweight="bold")
    ax.add_patch(Rectangle((X, 0), 47.5, 7, fc=COLORS["soil"], ec="none", zorder=0))
    ax.plot([X, 99.5], [7, 7], color=INK, lw=1.0, zorder=1)
    hx0, hx1, hy0, hy1 = 70, 95, 11, 29
    ax.add_patch(Rectangle((hx0, hy0), hx1 - hx0, hy1 - hy0, fc="white", ec=INK, lw=1.6,
                           zorder=2))
    ax.add_patch(Rectangle((hx1 - 3.5, 7), 2.0, hy0 - 7, fc=MUTED, ec="none", zorder=1))
    ax.add_patch(Rectangle((hx0 + 1.5, 7), 2.0, hy0 - 7, fc=MUTED, ec="none", zorder=1))
    xd = 82.0  # diaphragm, bulged toward the reference volume
    yd = np.linspace(hy0, hy1, 40)
    xdia = xd + 1.3 * np.sin(np.pi * (yd - hy0) / (hy1 - hy0))
    ax.add_patch(Polygon(np.c_[np.r_[xdia, hx1, hx1], np.r_[yd, hy1, hy0]], closed=True,
                         fc=COLORS["light"], ec="none", zorder=2))
    ax.plot(xdia, yd, color=BLUE, lw=2.4, zorder=4)
    ax.add_patch(Rectangle((hx0, hy0), hx1 - hx0, hy1 - hy0, fc="none", ec=INK, lw=1.6,
                           zorder=5))
    text(ax, 89.0, 21.5, "reference\nvolume", 9.5, INK, ha="center", linespacing=1.1)
    arrow(ax, (74.0, 20.0), (80.6, 20.0), BLUE, 1.6, 10)
    text(ax, 74.0, 22.6, "$p(t)$", 10, BLUE)
    # inlet pipe and porous hose on the ground
    ax.plot([hx0, 62.5, 62.5], [14.0, 14.0, 8.6], color=INK, lw=1.4, zorder=3)
    ax.add_patch(Rectangle((X + 1.0, 7.2), 11.0, 1.4, fc="white", ec=INK, lw=0.9,
                           ls=(0, (2, 1.5)), zorder=3))
    for xx in np.arange(X + 2.0, X + 11.5, 1.4):
        ax.plot(xx, 7.9, "o", ms=1.6, color=BLUE, zorder=4)
    text(ax, X + 1.0, 3.5, "porous hose (wind filter) to the outside air", 9.5, INK)
    # capillary leak over the top
    ax.plot([91.0, 91.0, 76.0, 76.0], [hy1, 32.0, 32.0, hy1], color=INK, lw=0.9, zorder=3)
    text(ax, 83.5, 33.4, "capillary leak", 9.5, INK, ha="center", va="bottom")
    text(ax, 80.0, hy0 - 1.6, "diaphragm", 9.5, BLUE, ha="center", va="top")
    text(ax, X + 1.0, 43.6, "Fast pressure changes move the diaphragm;\nslow ones leak away "
         "through the capillary.", 9.5, INK, va="center", linespacing=1.15)
    return fig


# ----------------------------------------------------------------------------- main

CARTOONS = {
    "rocket-to-record": rocket_to_record,
    "frequency-bands": frequency_bands,
    "moving-source": moving_source,
    "snell-layers": snell_layers,
    "mach-cone": mach_cone,
    "n-wave": n_wave,
    "boom-carpet": lambda: boom_carpet()[0],
    "ascent-boom-wind": lambda: ascent_boom_wind()[0],
    "ground-loading": ground_loading,
    "seismometer": seismometer,
}


def main(names: list[str]) -> None:
    unknown = [n for n in names if n not in CARTOONS]
    if unknown:
        sys.exit(f"unknown cartoon(s): {', '.join(unknown)}; choose from {', '.join(CARTOONS)}")
    for name in names or list(CARTOONS):
        path = save_svg(CARTOONS[name](), name)
        print(f"{path.relative_to(path.parents[3])}  {path.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main([a.removesuffix(".svg") for a in sys.argv[1:]])
