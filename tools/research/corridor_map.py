"""Corridor map: the velocity seismometers between Santa Maria and Oxnard, by data result.

What it does
------------
Reads tools/research/data/corridor-availability.json (written by corridor_check.py) and
draws planning/img/research/corridor-map.png (150 dpi, about 19 x 14 cm, so the labels stay
legible when the figure is shrunk to 15 cm in a Word document):
- land and ocean, and US county lines, from Natural Earth 10m (public domain:
  ne_10m_land, ne_10m_minor_islands, ne_10m_admin_2_counties), with Ventura County shaded;
- Vandenberg SFB: SLC-4E and LZ-4 (0.4 km apart, one symbol at this scale);
- towns: Santa Maria, Lompoc, Santa Barbara, Ventura, Oxnard;
- every corridor velocity seismometer, colored by its result (full data for most fall
  Falcon 9 launches / gappy / none); a triangle where it saw an LZ-4 flyback boom;
- SB.CPSLO (infrasound and seismometer together), just north of the station box;
- the station box (dashed) and distance rings from SLC-4E at 25, 50, 100 and 150 km;
- a legend, a scale bar and a caption line with the data date and the sources.
Only the pilot short list is labeled. No microphones, launch track or boom footprint (we
have none of them).

Projection: azimuthal equidistant centered on SLC-4E, so the distance rings are true circles
and the scale bar is right everywhere on the map.

How to run
----------
Use the rocketrumble conda env (it needs geopandas, shapely, pyproj and matplotlib):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/corridor_map.py

Any env with those packages works (for example envs\\Grace). The script adds the env's
Library\\bin to the DLL path itself, so "conda activate" is not needed.
The Natural Earth zips (about 5.5 MB, 3 requests) are downloaded once into
tools/research/.cache/naturalearth/ (git-ignored) and logged in .cache/requests.log;
later runs make no requests. --offline refuses to download.
"""

import argparse
import io
import json
import os
import sys
from datetime import datetime, timezone

if os.name == "nt":
    # Run without "conda activate": pyproj and GDAL need the env's Library\bin DLLs.
    _libbin = os.path.join(sys.prefix, "Library", "bin")
    if os.path.isdir(_libbin):
        os.environ["PATH"] = _libbin + os.pathsep + os.environ.get("PATH", "")
        os.add_dll_directory(_libbin)
    _gdal = os.path.join(sys.prefix, "Library", "share", "gdal")
    if os.path.isdir(_gdal):
        os.environ.setdefault("GDAL_DATA", _gdal)

import geopandas as gpd  # noqa: E402
import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import requests  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.patches import Patch  # noqa: E402
from pyproj import Transformer  # noqa: E402
from shapely.geometry import box as sbox  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
DATA = os.path.join(HERE, "data", "corridor-availability.json")
NE_CACHE = os.path.join(HERE, ".cache", "naturalearth")
LOG = os.path.join(HERE, ".cache", "requests.log")
OUT = os.path.join(ROOT, "planning", "img", "research", "corridor-map.png")
UA = "RocketRumble-research-map/1.0 (python requests)"
NE = {
    "land": "https://naciscdn.org/naturalearth/10m/physical/ne_10m_land.zip",
    "islands": "https://naciscdn.org/naturalearth/10m/physical/ne_10m_minor_islands.zip",
    "counties": "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_2_counties.zip",
}

SLC4E = (34.632, -120.611)
EXTENT = (-121.05, -118.70, 33.85, 35.42)  # lon min, lon max, lat min, lat max
TOWNS = {  # approximate town centers
    "Santa Maria": (34.953, -120.436, "right"),
    "Lompoc": (34.639, -120.458, "right"),
    "Santa Barbara": (34.421, -119.698, "below"),
    "Ventura": (34.275, -119.229, "left"),
    "Oxnard": (34.198, -119.177, "below"),
}
RINGS_KM = (25, 50, 100, 150)

COLORS = {"most": "#1b7837", "gappy": "#e08214", "none": "#c51b7d"}
LAND, OCEAN, VENTURA = "#f2efe6", "#dcebf5", "#fbe3c4"


def fetch_ne(name, offline):
    os.makedirs(NE_CACHE, exist_ok=True)
    path = os.path.join(NE_CACHE, os.path.basename(NE[name]))
    if not os.path.exists(path):
        if offline:
            raise SystemExit(f"--offline: {path} is not in the cache")
        r = requests.get(NE[name], headers={"User-Agent": UA}, timeout=300)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(f"{datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ}\tGET\t{r.status_code}\t"
                    f"{len(r.content)}\t{NE[name]}\t0\n")
        r.raise_for_status()
        with open(path, "wb") as f:
            f.write(r.content)
    return path


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--offline", action="store_true", help="no downloads")
    args = ap.parse_args()

    with open(DATA, encoding="utf-8") as f:
        d = json.load(f)
    crs = f"+proj=aeqd +lat_0={SLC4E[0]} +lon_0={SLC4E[1]} +datum=WGS84 +units=m +no_defs"
    tr = Transformer.from_crs("EPSG:4326", crs, always_xy=True)

    def xy(lat, lon):
        return tr.transform(lon, lat)

    # map frame in projected meters, from the lon/lat extent
    lo0, lo1, la0, la1 = EXTENT
    corners = [xy(la, lo) for la in (la0, la1) for lo in (lo0, lo1)]
    x0, x1 = min(c[0] for c in corners), max(c[0] for c in corners)
    y0, y1 = min(c[1] for c in corners), max(c[1] for c in corners)
    clip_ll = sbox(lo0 - 0.5, la0 - 0.5, lo1 + 0.5, la1 + 0.5)

    land = gpd.read_file(fetch_ne("land", args.offline)).clip(clip_ll)
    isl = gpd.read_file(fetch_ne("islands", args.offline)).clip(clip_ll)
    cty = gpd.read_file(fetch_ne("counties", args.offline))
    cty = cty[cty["REGION"] == "CA"].clip(clip_ll)
    ventura = cty[cty["NAME"] == "Ventura"]

    w_in = 7.5
    h_in = w_in * 0.98 * (y1 - y0) / (x1 - x0)
    foot = 1.75  # inches below the map: legend (two title lines, 3 columns of up to 4 rows) and the caption
    fig, ax = plt.subplots(figsize=(w_in, h_in + foot))
    fig.subplots_adjust(left=0.01, right=0.99, top=1 - 0.05 / (h_in + foot), bottom=foot / (h_in + foot))
    ax.set_facecolor(OCEAN)
    land.to_crs(crs).plot(ax=ax, color=LAND, edgecolor="#8c8c8c", linewidth=0.5, zorder=1)
    isl.to_crs(crs).plot(ax=ax, color=LAND, edgecolor="#8c8c8c", linewidth=0.4, zorder=1)
    ventura.to_crs(crs).plot(ax=ax, color=VENTURA, edgecolor="none", zorder=1.5)
    cty.to_crs(crs).boundary.plot(ax=ax, color="#b0a999", linewidth=0.5, linestyle=(0, (4, 2)), zorder=2)
    land.to_crs(crs).boundary.plot(ax=ax, color="#7a7a7a", linewidth=0.6, zorder=2.1)
    vx, vy = xy(34.60, -119.03)
    ax.text(vx, vy, "Ventura\nCounty", fontsize=9, color="#a0522d", ha="center", va="center",
            style="italic", zorder=3)

    # station box
    b = d["provenance"]["box"]
    edge = []
    for lo, la in ([(b["minlongitude"] + i * 0.05, b["minlatitude"]) for i in range(39)] +
                   [(b["maxlongitude"], b["minlatitude"] + i * 0.05) for i in range(23)] +
                   [(b["maxlongitude"] - i * 0.05, b["maxlatitude"]) for i in range(39)] +
                   [(b["minlongitude"], b["maxlatitude"] - i * 0.05) for i in range(23)]):
        edge.append(xy(la, lo))
    edge.append(edge[0])
    ax.plot(*zip(*edge), color="#555555", lw=0.8, ls=(0, (6, 3)), zorder=2.5)

    # distance rings from SLC-4E (true circles in this projection)
    th = np.linspace(0, 2 * np.pi, 361)
    for r in RINGS_KM:
        ax.plot(r * 1e3 * np.cos(th), r * 1e3 * np.sin(th), color="#6f6f9f", lw=0.7, alpha=0.6, zorder=2.6)
        a = np.radians(-38 if r < 150 else 28)  # in the ocean; 150 km north of the box
        ax.text(r * 1e3 * np.cos(a), r * 1e3 * np.sin(a), f"{r} km", fontsize=7.5, color="#4f4f7f",
                ha="center", va="center", zorder=2.7,
                bbox=dict(boxstyle="round,pad=0.1", fc=OCEAN, ec="none", alpha=0.8))

    # towns
    for name, (la, lo, where) in TOWNS.items():
        x, y = xy(la, lo)
        ax.plot(x, y, "s", ms=3.5, color="#333333", zorder=4)
        if where == "right":
            ax.text(x + 2500, y, name, fontsize=9, ha="left", va="center", zorder=4)
        elif where == "left":
            ax.text(x - 2500, y, name, fontsize=9, ha="right", va="center", zorder=4)
        else:
            ax.text(x, y - 3500, name, fontsize=9, ha="center", va="top", zorder=4)

    # stations
    seen = set()
    for bm in d.get("booms", {}).values():
        for sid, r in bm.get("stations", {}).items():
            if r.get("boom_seen"):
                seen.add(sid)
    pilot = {p["id"] for p in d.get("pilot_short_list", [])}
    offsets = {p["id"]: p.get("label_offset", [3000, 3000]) for p in d.get("pilot_short_list", [])}
    for s in d["stations"]:
        x, y = xy(s["lat"], s["lon"])
        c = COLORS[s["summary"]["class"]]
        mk, ms = ("^", 8) if s["id"] in seen else ("o", 6.5)
        ax.plot(x, y, mk, ms=ms, mfc=c, mec="black", mew=0.6, zorder=5)
        if s["id"] in pilot:
            dx, dy = offsets[s["id"]]
            ax.annotate(s["id"].split(".")[1], (x, y), (x + dx, y + dy), fontsize=8.5, weight="bold",
                        ha="left" if dx >= 0 else "right", va="center", zorder=6,
                        bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none", alpha=0.75),
                        arrowprops=dict(arrowstyle="-", lw=0.5, color="#444444") if abs(dx) + abs(dy) > 7000 else None)
    for r in d.get("reference_stations", []):
        x, y = xy(r["lat"], r["lon"])
        ax.plot(x, y, "D", ms=7.5, mfc="#5e3c99", mec="black", mew=0.6, zorder=5)
        ax.text(x + 3000, y, r["id"], fontsize=8, ha="left", va="center", weight="bold", zorder=6)

    # Vandenberg: SLC-4E and LZ-4
    ax.plot(0, 0, "*", ms=15, mfc="#d7191c", mec="black", mew=0.6, zorder=7)
    ax.text(-3000, -3500, "Vandenberg SFB\n(SLC-4E, LZ-4)", fontsize=9, weight="bold", ha="right",
            va="top", zorder=7, bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=0.8))

    # scale bar (50 km), lower left
    sx, sy = x0 + 0.04 * (x1 - x0), y0 + 0.05 * (y1 - y0)
    for i in range(5):
        ax.add_patch(plt.Rectangle((sx + i * 10e3, sy), 10e3, 1800, fc="black" if i % 2 == 0 else "white",
                                   ec="black", lw=0.6, zorder=8))
    for v in (0, 25, 50):
        ax.text(sx + v * 1e3, sy + 3000, f"{v}", fontsize=7.5, ha="center", va="bottom", zorder=8)
    ax.text(sx + 55e3, sy + 900, "km", fontsize=7.5, ha="left", va="center", zorder=8)
    # north arrow
    nx, ny = x0 + 0.04 * (x1 - x0), y0 + 0.17 * (y1 - y0)
    ax.annotate("N", (nx, ny + 12e3), (nx, ny), ha="center", va="bottom", fontsize=9, weight="bold",
                arrowprops=dict(arrowstyle="-|>", color="black", lw=1.0), zorder=8)

    ax.set_xlim(x0, x1)
    ax.set_ylim(y0, y1)
    ax.set_aspect("equal")
    ax.set_xticks([])
    ax.set_yticks([])
    ax.set_xlabel("")
    ax.set_ylabel("")

    n = {k: sum(s["summary"]["class"] == k for s in d["stations"]) for k in COLORS}
    nf = d["stations"][0]["summary"]["falcon9_total"] if d["stations"] else 0
    # Color = data status, shape = boom seen: the legend shows the two separately (colors as
    # squares, shapes in gray) and says so in its title, so every combination on the map
    # (e.g. a green triangle) can be read from it.
    n_noboom = len(d["stations"]) - len(seen)
    gray = "#b0b0b0"
    handles = [
        # column 1: color = data at the fall launches
        Line2D([], [], marker="s", ls="", ms=8, mfc=COLORS["most"], mec="black",
               label=f"color: full data at 16 or more launches ({n['most']})"),
        Line2D([], [], marker="s", ls="", ms=8, mfc=COLORS["gappy"], mec="black",
               label=f"color: outages or gaps ({n['gappy']})"),
        Line2D([], [], marker="s", ls="", ms=8, mfc=COLORS["none"], mec="black",
               label=f"color: no data this fall ({n['none']})"),
        Line2D([], [], marker="*", ls="", ms=12, mfc="#d7191c", mec="black", label="SLC-4E pad and LZ-4"),
        # column 2: shape = boom seen
        Line2D([], [], marker="^", ls="", ms=8, mfc=gray, mec="black",
               label=f"shape: saw an LZ-4 flyback boom ({len(seen)})"),
        Line2D([], [], marker="o", ls="", ms=7, mfc=gray, mec="black",
               label=f"shape: no boom seen ({n_noboom})"),
        Line2D([], [], marker="D", ls="", ms=7, mfc="#5e3c99", mec="black", label="infrasound + seismometer"),
        # column 3: context
        Patch(fc=VENTURA, ec="none", label="Ventura County"),
        Line2D([], [], ls=(0, (6, 3)), color="#555555", label="station search box"),
        Line2D([], [], color="#6f6f9f", label="distance from SLC-4E"),
    ]
    fig.legend(handles=handles, loc="upper center", ncol=3, fontsize=8.5, frameon=False,
               bbox_to_anchor=(0.5, foot / (h_in + foot) - 0.004), columnspacing=1.2,
               handletextpad=0.4, labelspacing=0.5,
               title=f"Velocity seismometers in the box. Color: data at the {nf} fall 2026 Falcon 9 "
                     f"launches from Vandenberg (T0 - 5 to T0 + 20 min).\nShape: triangle if the "
                     f"station saw an LZ-4 flyback boom, circle if not. A green triangle: full data "
                     f"and a boom seen.", title_fontsize=8.5)

    got = (d["provenance"].get("data_fetched_utc") or [d["provenance"]["generated_utc"]])[0][:10]
    fig.text(0.5, 0.008,
             f"Data checked {got}. Station metadata and waveforms: SCEDC, NCEDC, EarthScope.\n"
             f"Launches: Launch Library 2. Coastline and counties: Natural Earth. "
             f"Labeled: the pilot short list.",
             fontsize=7.8, ha="center", va="bottom", linespacing=1.3)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    buf = io.BytesIO()
    fig.savefig(buf, dpi=150, format="png")
    plt.close(fig)
    try:  # shrink: 256-color palette, as in tools/stage0/proof.py
        from PIL import Image
        im = Image.open(io.BytesIO(buf.getvalue())).convert("RGB")
        im.quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(OUT, optimize=True)
    except ImportError:
        with open(OUT, "wb") as f:
            f.write(buf.getvalue())
    print(f"wrote {os.path.relpath(OUT, ROOT)}: {os.path.getsize(OUT) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
