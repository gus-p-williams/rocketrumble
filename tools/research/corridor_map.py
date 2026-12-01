"""Corridor map: the velocity seismometers between Santa Maria and Oxnard, by data result.

What it does
------------
Reads tools/research/data/corridor-availability.json (written by corridor_check.py) and
draws planning/img/research/corridor-map.png (300 dpi, about 19 x 19.5 cm, so the labels stay
legible when the figure is shrunk to 15 cm in a Word document).
The base comes from tools/maps/basemap.py (the shared map base, D15):
- land and ocean, and US county lines, from Natural Earth 10m (public domain:
  ne_10m_land, ne_10m_minor_islands, ne_10m_admin_2_counties), with Ventura County shaded;
- Vandenberg SFB: SLC-4E and LZ-4 (0.4 km apart, one symbol at this scale);
- towns: Santa Maria, Lompoc, Santa Barbara, Ventura, Oxnard;
- distance rings from SLC-4E at 25, 50, 100 and 150 km, a scale bar and a north arrow.
This script adds its own content:
- every corridor velocity seismometer, colored by its result (full data for most fall
  Falcon 9 launches / gappy / none); a triangle where it saw an LZ-4 flyback boom;
- SB.CPSLO (infrasound and seismometer together), just north of the station box;
- the station box (dashed);
- a legend and a caption line with the data date and the sources.
Only the pilot short list is labeled. No microphones, launch track or boom footprint (we
have none of them).

Projection: azimuthal equidistant centered on SLC-4E, so the distance rings are true circles
and the scale bar is right everywhere on the map.

How to run
----------
Use the rocketrumble conda env (it needs geopandas, shapely, pyproj and matplotlib):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/corridor_map.py

Any env with those packages works (for example envs\\Grace). basemap.py adds the env's
Library\\bin to the DLL path itself, so "conda activate" is not needed.
The Natural Earth zips (about 5.5 MB, 3 requests) are downloaded once into
tools/research/.cache/naturalearth/ (git-ignored) and logged in .cache/requests.log;
later runs make no requests. --offline refuses to download. --out PATH writes the PNG
somewhere else (for example to compare a new version with the committed one).
"""

import argparse
import json
import os
import sys

# tools/ on the path, for the shared map base. Import it first: on Windows it sets the DLL
# path that pyproj and GDAL need.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from maps import basemap as bm  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
DATA = os.path.join(HERE, "data", "corridor-availability.json")
OUT = os.path.join(ROOT, "planning", "img", "research", "corridor-map.png")

RINGS_KM = (25, 50, 100, 150)
COLORS = bm.STATUS  # most: full data, gappy: outages or gaps, none: no data this fall


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--offline", action="store_true", help="no downloads")
    ap.add_argument("--out", default=OUT, help="PNG path (default: the committed figure)")
    args = ap.parse_args()

    with open(DATA, encoding="utf-8") as f:
        d = json.load(f)

    m = bm.BaseMap(**bm.VIEWS["corridor"], offline=args.offline)
    ax, xy = m.ax, m.xy
    m.draw_base(shade={"Ventura": bm.SHADE})

    # station box, and distance rings from SLC-4E (labels in the ocean; 150 km north of the box)
    b = d["provenance"]["box"]
    m.box(b["minlatitude"], b["maxlatitude"], b["minlongitude"], b["maxlongitude"])
    m.rings(RINGS_KM, label_az={r: 128 if r < 150 else 62 for r in RINGS_KM})
    m.towns(bm.TOWNS_DEFAULT)

    # stations
    seen = set()
    for boom in d.get("booms", {}).values():
        for sid, r in boom.get("stations", {}).items():
            if r.get("boom_seen"):
                seen.add(sid)
    pilot = {p["id"] for p in d.get("pilot_short_list", [])}
    offsets = {p["id"]: p.get("label_offset", [3000, 3000]) for p in d.get("pilot_short_list", [])}
    for s in d["stations"]:
        x, y = xy(s["lat"], s["lon"])
        c = COLORS[s["summary"]["class"]]
        mk, ms = ("^", bm.MS["station_seen"]) if s["id"] in seen else ("o", bm.MS["station"])
        ax.plot(x, y, mk, ms=ms, mfc=c, mec="black", mew=bm.LW["marker_edge"], zorder=bm.Z["station"])
        if s["id"] in pilot:
            dx, dy = offsets[s["id"]]  # meters on the map
            ax.annotate(s["id"].split(".")[1], (x, y), (x + dx, y + dy), fontsize=bm.FS["station"], weight="bold",
                        ha="left" if dx >= 0 else "right", va="center", zorder=bm.Z["station_label"],
                        bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none", alpha=0.75),
                        arrowprops=dict(arrowstyle="-", lw=bm.LW["leader"], color="#444444")
                        if abs(dx) + abs(dy) > 7000 else None)
    for r in d.get("reference_stations", []):
        x, y = xy(r["lat"], r["lon"])
        ax.plot(x, y, "D", ms=bm.MS["ref"], mfc=bm.INFRA, mec="black", mew=bm.LW["marker_edge"],
                zorder=bm.Z["station"])
        ax.text(x + 3000, y, r["id"], fontsize=8, ha="left", va="center", weight="bold",
                zorder=bm.Z["station_label"])

    # Vandenberg: SLC-4E and LZ-4; scale bar (50 km) and north arrow, lower left
    m.pads(("SLC-4E",), label="Vandenberg SFB\n(SLC-4E, LZ-4)")
    m.scale_bar(50)
    m.north_arrow()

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
        bm.handle_pad("SLC-4E pad and LZ-4"),
        # column 2: shape = boom seen
        Line2D([], [], marker="^", ls="", ms=8, mfc=gray, mec="black",
               label=f"shape: saw an LZ-4 flyback boom ({len(seen)})"),
        Line2D([], [], marker="o", ls="", ms=7, mfc=gray, mec="black",
               label=f"shape: no boom seen ({n_noboom})"),
        Line2D([], [], marker="D", ls="", ms=7, mfc=bm.INFRA, mec="black", label="infrasound + seismometer"),
        # column 3: context
        bm.handle_shade("Ventura County"),
        bm.handle_box("station search box"),
        bm.handle_rings("distance from SLC-4E"),
    ]
    m.legend(handles, ncol=3,
             title=f"Velocity seismometers in the box. Color: data at the {nf} fall 2026 Falcon 9 "
                   f"launches from Vandenberg (T0 - 5 to T0 + 20 min).\nShape: triangle if the "
                   f"station saw an LZ-4 flyback boom, circle if not. A green triangle: full data "
                   f"and a boom seen.")

    got = (d["provenance"].get("data_fetched_utc") or [d["provenance"]["generated_utc"]])[0][:10]
    m.caption(f"Data checked {got}. Station metadata and waveforms: SCEDC, NCEDC, EarthScope.\n"
              f"Launches: Launch Library 2. Coastline and counties: Natural Earth. "
              f"Labeled: the pilot short list.")

    size = m.save(args.out)
    print(f"wrote {bm.relpath(args.out)}: {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
