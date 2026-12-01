"""Shared base for the static maps (D15): coast, counties, pads, towns, rings, scale and style.

What it provides
----------------
- Natural Earth 10m layers (public domain): ne_10m_land, ne_10m_minor_islands and
  ne_10m_admin_2_counties. They are downloaded once (about 5.5 MB, 3 requests) into
  tools/research/.cache/naturalearth/ (git-ignored). Each download is logged in
  tools/research/.cache/requests.log. offline=True refuses to download.
- BaseMap: one figure with one map and a foot below it for the legend and the caption.
  The projection is azimuthal equidistant, centered on SLC-4E unless you pass another center.
  Distances and directions from the center are true there, so rings are circles and a
  straight line from the center is a geodesic. The frame is given in km around the center
  (extent_km) or as a lon/lat box (extent_ll). VIEWS holds the frames we use.
- Methods that draw the base: draw_base (ocean, land, islands, county lines, shaded
  counties), pads, towns, islands, rings, box, scale_bar, north_arrow, legend, caption, save.
- Helpers that take latitude and longitude: xy (project), latlon (back), plot (lines, such as
  tracks), points (markers, such as stations), label (text with an offset in points),
  region_label, and geodesic tools: fwd, geodesic, ray, circle.
- Style in one place: colors (LAND, OCEAN, SHADE, COAST, ...), FS (font sizes), LW (line
  widths), DASH, MS (marker sizes), Z (drawing order), OFFSET_PT, PALETTE (categories, such
  as launches or tracks), STATUS (station data results), and legend handles (handle_pad,
  handle_rings, handle_box, handle_shade, handle_town, handle_line, handle_marker).

Coordinates: every helper takes latitude first, then longitude, like the constants here
(SLC4E = (34.632, -120.611)). Map coordinates are meters east and north of the center.
Label offsets are in points (1/72 inch), so labels sit the same way at any map scale.
The figure is 7.5 inches (19 cm) wide at 300 dpi, so labels stay legible at 15 cm.

Using it from a script
----------------------
The scripts run as plain files, so put tools/ on sys.path first. Import this module before
geopandas or pyproj: on Windows it adds the conda env's Library\\bin to the DLL path, so
"conda activate" is not needed.

    import os, sys
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # tools/
    from maps import basemap as bm

    m = bm.BaseMap(**bm.VIEWS["launch"])           # or extent_km=(...) or extent_ll=(...)
    m.draw_base(shade={"Ventura": bm.SHADE})
    m.rings((50, 100, 200, 300), label_az=225)
    m.towns(bm.TOWNS_DEFAULT + ("Ojai",))
    m.islands()
    m.pads()
    lats, lons = m.ray(165, 300)                   # a geodesic from the center: az 165, 300 km
    m.plot(lats, lons, color=bm.PALETTE[0], lw=bm.LW["track"], zorder=bm.Z["track"])
    m.points([34.42], [-119.70], "^", color=bm.PALETTE[1])
    m.scale_bar()
    m.north_arrow()
    m.legend([bm.handle_pad(), bm.handle_rings()], ncol=2)
    m.caption(bm.CREDIT_NE)
    m.save("tools/research/.cache/figures/example.png")

Use m.ax and m.fig for anything else (plain matplotlib, in map meters).
Small multiples: make the figure and axes with matplotlib, then one
BaseMap(..., ax=axes[i], text_scale=0.85) per panel (see tools/research/booms_maps.py).

How to run
----------
It is a library. Run as a script, it draws a demo of a view (the base only, no data):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/maps/basemap.py --view launch

--view corridor or launch (see VIEWS); --out PATH (default
tools/research/.cache/figures/basemap-<view>.png); --offline.
"""

import os
import sys

if os.name == "nt":
    # Run without "conda activate": pyproj and GDAL need the env's Library\bin DLLs.
    _libbin = os.path.join(sys.prefix, "Library", "bin")
    if os.path.isdir(_libbin):
        os.environ["PATH"] = _libbin + os.pathsep + os.environ.get("PATH", "")
        os.add_dll_directory(_libbin)
    _gdal = os.path.join(sys.prefix, "Library", "share", "gdal")
    if os.path.isdir(_gdal):
        os.environ.setdefault("GDAL_DATA", _gdal)

import argparse  # noqa: E402
import io  # noqa: E402
import math  # noqa: E402
from datetime import datetime, timezone  # noqa: E402

import geopandas as gpd  # noqa: E402
import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.patches import Patch, Rectangle  # noqa: E402
from pyproj import Geod, Transformer  # noqa: E402
from shapely.geometry import Point  # noqa: E402
from shapely.geometry import box as sbox  # noqa: E402

TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(TOOLS)
CACHE = os.path.join(TOOLS, "research", ".cache")
NE_CACHE = os.path.join(CACHE, "naturalearth")
LOG = os.path.join(CACHE, "requests.log")
FIGURES = os.path.join(CACHE, "figures")
UA = "RocketRumble-research-map/1.0 (python requests)"
NE = {
    "land": "https://naciscdn.org/naturalearth/10m/physical/ne_10m_land.zip",
    "islands": "https://naciscdn.org/naturalearth/10m/physical/ne_10m_minor_islands.zip",
    "counties": "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_2_counties.zip",
}
CREDIT_NE = "Coastline and counties: Natural Earth."

# ---------------------------------------------------------------------------------------------
# Places (latitude, longitude). Town and island points are approximate centers.
# ---------------------------------------------------------------------------------------------
SLC4E = (34.632, -120.611)
PADS = {
    "SLC-4E": (34.632, -120.611),        # Falcon 9 pad
    "LZ-4": (34.632994, -120.615193),    # Falcon 9 landing zone, 0.4 km west of SLC-4E
    "SLC-6": (34.5815, -120.6262),       # 5.8 km south of SLC-4E
    "SLC-2W": (34.7556, -120.6224),      # 13.8 km north of SLC-4E
}
LANDING_ZONES = {"LZ-4"}

# name: (lat, lon, where the label goes: right, left, below or above)
TOWNS = {
    "Santa Maria": (34.953, -120.436, "right"),
    "Lompoc": (34.639, -120.458, "right"),
    "Santa Barbara": (34.421, -119.698, "below"),
    "Ventura": (34.275, -119.229, "left"),
    "Oxnard": (34.198, -119.177, "below"),
    "San Luis Obispo": (35.283, -120.660, "right"),
    "Ojai": (34.448, -119.243, "above"),
    "Carpinteria": (34.399, -119.518, "above"),
    "Fillmore": (34.399, -118.918, "right"),
    "Thousand Oaks": (34.171, -118.838, "right"),
    "Malibu": (34.032, -118.780, "below"),
}
TOWNS_DEFAULT = ("Santa Maria", "Lompoc", "Santa Barbara", "Ventura", "Oxnard")
TOWNS_MORE = ("San Luis Obispo", "Ojai", "Carpinteria", "Fillmore", "Thousand Oaks", "Malibu")

# Channel Islands: name: (lat, lon, where the label goes, next to the island's outline)
ISLANDS = {
    "San Miguel I.": (34.040, -120.370, "left"),
    "Santa Rosa I.": (33.960, -120.100, "below"),
    "Santa Cruz I.": (34.000, -119.750, "above"),
    "Anacapa I.": (34.010, -119.400, "below"),
    "Santa Barbara I.": (33.480, -119.040, "below"),
    "San Nicolas I.": (33.250, -119.500, "below"),
    "Santa Catalina I.": (33.380, -118.420, "below"),
    "San Clemente I.": (32.900, -118.500, "below"),
}

# Where a shaded county's name goes (lat, lon).
COUNTY_LABELS = {"Ventura": (34.60, -119.03)}

# Map frames. Pass one to BaseMap as BaseMap(**VIEWS[name]).
VIEWS = {
    # Santa Maria to Oxnard: the corridor map (planning/img/research/corridor-map.png)
    "corridor": {"extent_ll": (-121.05, -118.70, 33.85, 35.42)},
    # the corridor plus about 300 km to the south over the ocean, with the Channel Islands:
    # for launch tracks heading south to south-southeast
    "launch": {"extent_km": (-130, 230, -320, 90)},
}

# ---------------------------------------------------------------------------------------------
# Style
# ---------------------------------------------------------------------------------------------
LAND, OCEAN, SHADE = "#f2efe6", "#dcebf5", "#fbe3c4"   # SHADE: a highlighted county
LAND_EDGE = "#8c8c8c"      # edge of the land fill
COAST = "#7a7a7a"          # coastline drawn over the county lines
COUNTY = "#b0a999"         # county lines
COUNTY_TEXT = "#a0522d"    # names of shaded counties
ISLAND_TEXT = "#4a6278"    # island names
RING, RING_TEXT = "#6f6f9f", "#4f4f7f"
BOX = "#555555"            # dashed boxes (search areas)
TOWN = "#333333"
PAD = "#d7191c"
INFRA = "#5e3c99"          # infrasound stations
# Station data results (the corridor check): full data, outages or gaps, no data.
STATUS = {"most": "#1b7837", "gappy": "#e08214", "none": "#c51b7d"}
# Categories such as launches or tracks, used in this order. Checked for color-vision
# deficiency on the land color (adjacent pairs). Orange, pink and green are light on land
# and ocean: give their markers a dark edge, or label them.
PALETTE = ("#0072b2", "#d55e00", "#009e73", "#5e3c99", "#e69f00", "#cc79a7")

FS = {  # font sizes, points
    "town": 9, "region": 9, "pad": 9, "station": 8.5, "ring": 7.5, "island": 7.5,
    "scale": 7.5, "north": 9, "legend": 8.5, "caption": 7.8,
}
LW = {  # line widths, points
    "land_edge": 0.5, "island_edge": 0.4, "coast": 0.6, "county": 0.5, "ring": 0.7,
    "box": 0.8, "scale": 0.6, "north": 1.0, "track": 1.6, "marker_edge": 0.6, "leader": 0.5,
}
DASH = {"county": (0, (4, 2)), "box": (0, (6, 3)), "approx": (0, (5, 2.5))}
MS = {"town": 3.5, "pad": 15, "lz": 6, "station": 6.5, "station_seen": 8, "ref": 7.5}
Z = {  # drawing order
    "land": 1, "shade": 1.5, "county": 2, "coast": 2.1, "box": 2.5, "ring": 2.6,
    "ring_label": 2.7, "region_label": 3, "track": 3.5, "town": 4, "station": 5,
    "station_label": 6, "pad": 7, "furniture": 8,
}
OFFSET_PT = {  # offsets and sizes in points
    "town": 6.0,             # town label right or left of its marker
    "town_below": 8.45,      # town label below its marker
    "pad": (-7.25, -8.45),   # pad label (to the lower left)
    "scale_bar": 4.35,       # scale bar height
    "scale_text": 7.25,      # scale bar numbers above the bar's base
    "north": 29.0,           # north arrow length
}
DPI = 300
WIDTH_IN = 7.5   # 19 cm
FOOT_IN = 1.75   # below the map: legend and caption

_PLACE = {  # where -> (dx, dy, ha, va) in points
    "right": (OFFSET_PT["town"], 0, "left", "center"),
    "left": (-OFFSET_PT["town"], 0, "right", "center"),
    "below": (0, -OFFSET_PT["town_below"], "center", "top"),
    "above": (0, OFFSET_PT["town"], "center", "bottom"),
}
_LAYERS = {}  # Natural Earth layers read once per run


def fetch_ne(name, offline=False):
    """Path of a Natural Earth zip ("land", "islands" or "counties"); downloads it once."""
    os.makedirs(NE_CACHE, exist_ok=True)
    path = os.path.join(NE_CACHE, os.path.basename(NE[name]))
    if not os.path.exists(path):
        if offline:
            raise SystemExit(f"offline: {path} is not in the cache")
        import requests
        r = requests.get(NE[name], headers={"User-Agent": UA}, timeout=300)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(f"{datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ}\tGET\t{r.status_code}\t"
                    f"{len(r.content)}\t{NE[name]}\t0\n")
        r.raise_for_status()
        with open(path, "wb") as f:
            f.write(r.content)
    return path


def read_ne(name, offline=False):
    """A Natural Earth layer as a GeoDataFrame (lon/lat), read once per run."""
    if name not in _LAYERS:
        _LAYERS[name] = gpd.read_file(fetch_ne(name, offline))
    return _LAYERS[name]


def nice_length(km):
    """The scale bar length (10, 20, 25, 50, 100, 200, 250 or 500 km) closest to km."""
    return min((10, 20, 25, 50, 100, 200, 250, 500), key=lambda v: abs(math.log(v / km)))


class BaseMap:
    """One map figure: the frame, the projection and the base layers.

    Give extent_km=(x0, x1, y0, y1) in km east and north of the center, or
    extent_ll=(lon0, lon1, lat0, lat1); the frame then holds the four corners. center is
    (lat, lon), SLC-4E by default. The figure is width_in wide; the map's height follows from
    the frame, and foot_in is added below it for the legend and the caption.
    For small multiples, make the figure and its axes yourself and pass ax= (one BaseMap per
    panel; foot_in is then the space you left below the panels for the figure legend).
    text_scale scales every font size (FS), for example 0.85 for small panels.
    """

    def __init__(self, extent_km=None, extent_ll=None, center=SLC4E, width_in=WIDTH_IN,
                 foot_in=FOOT_IN, top_in=0.05, offline=False, ax=None, text_scale=1.0):
        if (extent_km is None) == (extent_ll is None):
            raise ValueError("give extent_km or extent_ll")
        self.center = tuple(center)
        self.offline = offline
        self.fs = {k: v * text_scale for k, v in FS.items()}
        self.crs = (f"+proj=aeqd +lat_0={center[0]} +lon_0={center[1]} +datum=WGS84 "
                    f"+units=m +no_defs")
        self._to_map = Transformer.from_crs("EPSG:4326", self.crs, always_xy=True)
        self._to_ll = Transformer.from_crs(self.crs, "EPSG:4326", always_xy=True)
        self.geod = Geod(ellps="WGS84")

        if extent_ll is not None:
            lo0, lo1, la0, la1 = extent_ll
            corners = [self.xy(la, lo) for la in (la0, la1) for lo in (lo0, lo1)]
            x0, x1 = min(c[0] for c in corners), max(c[0] for c in corners)
            y0, y1 = min(c[1] for c in corners), max(c[1] for c in corners)
            self.clip_ll = sbox(lo0 - 0.5, la0 - 0.5, lo1 + 0.5, la1 + 0.5)
        else:
            x0, x1, y0, y1 = (v * 1e3 for v in extent_km)
            t = np.linspace(0, 1, 41)
            ex = np.concatenate([x0 + t * (x1 - x0), np.full_like(t, x1), x1 - t * (x1 - x0), np.full_like(t, x0)])
            ey = np.concatenate([np.full_like(t, y0), y0 + t * (y1 - y0), np.full_like(t, y1), y1 - t * (y1 - y0)])
            la, lo = self.latlon(ex, ey)
            self.clip_ll = sbox(lo.min() - 0.5, la.min() - 0.5, lo.max() + 0.5, la.max() + 0.5)
        self.x0, self.x1, self.y0, self.y1 = x0, x1, y0, y1

        self.foot_in = foot_in
        if ax is None:
            self.width_in = width_in
            self.h_in = width_in * 0.98 * (y1 - y0) / (x1 - x0)
            tot = self.h_in + foot_in
            self.fig, self.ax = plt.subplots(figsize=(width_in, tot))
            self.fig.subplots_adjust(left=0.01, right=0.99, top=1 - top_in / tot, bottom=foot_in / tot)
        else:  # a panel of a figure the caller made (small multiples)
            self.fig, self.ax = ax.figure, ax
            self.width_in = self.fig.get_figwidth()
            self.h_in = self.fig.get_figheight() - foot_in
        self.ax.set_facecolor(OCEAN)

    @property
    def m_per_pt(self):
        """Map meters per point. The map keeps its aspect, so the tighter side sets the scale.
        Set the figure layout before drawing anything sized in points."""
        pos = self.ax.get_position(original=True)
        w_in, h_in = pos.width * self.fig.get_figwidth(), pos.height * self.fig.get_figheight()
        return max((self.x1 - self.x0) / w_in, (self.y1 - self.y0) / h_in) / 72

    # --- coordinates ---------------------------------------------------------------------------
    def xy(self, lat, lon):
        """Map x, y (meters) of lat, lon (numbers or arrays)."""
        x, y = self._to_map.transform(np.asarray(lon, float), np.asarray(lat, float))
        if np.ndim(x) == 0:
            return float(x), float(y)
        return np.asarray(x), np.asarray(y)

    def latlon(self, x, y):
        """Latitude, longitude of map x, y (meters)."""
        lon, lat = self._to_ll.transform(np.asarray(x, float), np.asarray(y, float))
        if np.ndim(lat) == 0:
            return float(lat), float(lon)
        return np.asarray(lat), np.asarray(lon)

    def inside(self, x, y):
        """True if map x, y is inside the frame."""
        return self.x0 <= x <= self.x1 and self.y0 <= y <= self.y1

    def pt(self, points):
        """Map meters for a length in points at this map's scale."""
        return points * self.m_per_pt

    # --- geodesics (WGS84) ---------------------------------------------------------------------
    def fwd(self, lat, lon, az, dist_km):
        """The point dist_km from lat, lon at azimuth az (degrees from north): (lat, lon)."""
        if np.ndim(lat) == np.ndim(lon) == np.ndim(az) == np.ndim(dist_km) == 0:
            lo, la, _ = self.geod.fwd(float(lon), float(lat), float(az), float(dist_km) * 1e3)
            return la, lo
        lo, la, _ = self.geod.fwd(lon, lat, az, np.asarray(dist_km, float) * 1e3)
        return np.asarray(la), np.asarray(lo)

    def geodesic(self, lat0, lon0, lat1, lon1, n=101):
        """Points along the geodesic between two points, both ends included: (lats, lons)."""
        pts = self.geod.npts(lon0, lat0, lon1, lat1, max(n - 2, 0))
        lons = np.array([lon0] + [p[0] for p in pts] + [lon1])
        lats = np.array([lat0] + [p[1] for p in pts] + [lat1])
        return lats, lons

    def ray(self, az, dist_km, origin=None, start_km=0.0, n=101):
        """Points from start_km to dist_km along azimuth az from origin (the center by default)."""
        la0, lo0 = origin or self.center
        d = np.linspace(start_km, dist_km, n)
        return self.fwd(np.full(n, la0), np.full(n, lo0), np.full(n, float(az)), d)

    def circle(self, r_km, center=None, n=361):
        """Points on the circle of radius r_km (true distance) around center: (lats, lons)."""
        la0, lo0 = center or self.center
        az = np.linspace(0.0, 360.0, n)
        return self.fwd(np.full(n, la0), np.full(n, lo0), az, np.full(n, float(r_km)))

    # --- drawing in lat/lon --------------------------------------------------------------------
    def plot(self, lats, lons, *args, **kw):
        """ax.plot for points given in lat/lon (a track, a line)."""
        x, y = self.xy(lats, lons)
        return self.ax.plot(x, y, *args, **kw)

    def points(self, lats, lons, marker="o", color=PALETTE[0], ms=MS["station"], **kw):
        """Markers at lat/lon points, with a thin black edge (stations, Mach-1 points)."""
        x, y = self.xy(lats, lons)
        opts = dict(ls="", marker=marker, ms=ms, mfc=color, mec="black", mew=LW["marker_edge"],
                    zorder=Z["station"])
        opts.update(kw)
        return self.ax.plot(np.atleast_1d(x), np.atleast_1d(y), **opts)

    def label(self, lat, lon, text, offset=(0, 0), where=None, **kw):
        """Text at a lat/lon point, shifted by offset (points) or placed by where
        (right, left, below, above). Hidden if the point is outside the frame."""
        x, y = self.xy(lat, lon)
        if where:
            dx, dy, ha, va = _PLACE[where]
        else:
            (dx, dy), ha, va = offset, "center", "center"
        opts = dict(xytext=(dx, dy), textcoords="offset points", ha=ha, va=va, fontsize=self.fs["station"],
                    zorder=Z["station_label"])
        opts.update(kw)
        return self.ax.annotate(text, (x, y), **opts)

    def region_label(self, text, lat, lon, **kw):
        """An italic name for an area (a county, an ocean), centered on lat, lon."""
        x, y = self.xy(lat, lon)
        opts = dict(fontsize=self.fs["region"], color=COUNTY_TEXT, ha="center", va="center", style="italic",
                    zorder=Z["region_label"])
        opts.update(kw)
        return self.ax.text(x, y, text, **opts)

    # --- the base ------------------------------------------------------------------------------
    def draw_base(self, shade=None, counties=True, county_region="CA", shade_labels=True):
        """Ocean, land, islands and county lines; shade={county name: color} fills counties
        (named in county_region, a US state code) and labels those in COUNTY_LABELS."""
        ax, crs = self.ax, self.crs
        land = read_ne("land", self.offline).clip(self.clip_ll)
        isl = read_ne("islands", self.offline).clip(self.clip_ll)
        land.to_crs(crs).plot(ax=ax, color=LAND, edgecolor=LAND_EDGE, linewidth=LW["land_edge"], zorder=Z["land"])
        isl.to_crs(crs).plot(ax=ax, color=LAND, edgecolor=LAND_EDGE, linewidth=LW["island_edge"], zorder=Z["land"])
        if counties or shade:
            cty = read_ne("counties", self.offline)
            cty = cty[cty["REGION"] == county_region].clip(self.clip_ll)
            for name, color in (shade or {}).items():
                cty[cty["NAME"] == name].to_crs(crs).plot(ax=ax, color=color, edgecolor="none", zorder=Z["shade"])
            if counties:
                cty.to_crs(crs).boundary.plot(ax=ax, color=COUNTY, linewidth=LW["county"], linestyle=DASH["county"],
                                              zorder=Z["county"])
        land.to_crs(crs).boundary.plot(ax=ax, color=COAST, linewidth=LW["coast"], zorder=Z["coast"])
        # land polygons in map meters, so island names can sit next to their outlines
        self.land_parts = [g for gdf in (land, isl) for g in gdf.to_crs(crs).geometry.explode(index_parts=False)
                           if g is not None and not g.is_empty]
        if shade and shade_labels:
            for name in shade:
                if name in COUNTY_LABELS:
                    self.region_label(f"{name}\nCounty", *COUNTY_LABELS[name])

    def pads(self, names=("SLC-4E",), label=None, offset=OFFSET_PT["pad"], ha="right", va="top",
             ms=MS["pad"]):
        """Stars for launch pads, rings for landing zones (PADS). One label for the group, at the
        first pad: label=None gives "Vandenberg SFB" and the names; label=False, none."""
        for n in names:
            x, y = self.xy(*PADS[n])
            if n in LANDING_ZONES:
                self.ax.plot(x, y, "o", ms=MS["lz"], mfc="white", mec=PAD, mew=1.2, zorder=Z["pad"] - 0.1)
            else:
                self.ax.plot(x, y, "*", ms=ms, mfc=PAD, mec="black", mew=LW["marker_edge"], zorder=Z["pad"])
        if label is None:
            label = "Vandenberg SFB\n(" + ", ".join(names) + ")"
        if label:
            x, y = self.xy(*PADS[names[0]])
            self.ax.annotate(label, (x, y), xytext=offset, textcoords="offset points", fontsize=self.fs["pad"],
                             weight="bold", ha=ha, va=va, zorder=Z["pad"],
                             bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=0.8))

    def towns(self, names=TOWNS_DEFAULT, where=None):
        """Squares and names for towns (TOWNS); where={name: right/left/below/above} overrides."""
        for name in names:
            la, lo, w = TOWNS[name]
            w = (where or {}).get(name, w)
            x, y = self.xy(la, lo)
            if not self.inside(x, y):
                continue
            self.ax.plot(x, y, "s", ms=MS["town"], color=TOWN, zorder=Z["town"])
            dx, dy, ha, va = _PLACE[w]
            self.ax.annotate(name, (x, y), xytext=(dx, dy), textcoords="offset points", fontsize=self.fs["town"],
                             ha=ha, va=va, zorder=Z["town"])

    def islands(self, names=None, where=None):
        """Italic names of the Channel Islands (ISLANDS; all by default), just outside each
        island's outline (after draw_base), on the side given by where={name: side}."""
        parts = getattr(self, "land_parts", [])
        for name in names or ISLANDS:
            la, lo, w = ISLANDS[name]
            w = (where or {}).get(name, w)
            x, y = self.xy(la, lo)
            if not self.inside(x, y):
                continue
            p = Point(x, y)
            near = min(parts, key=p.distance, default=None)
            if near is not None and near.distance(p) < 3000:
                bx0, by0, bx1, by1 = near.bounds
            else:
                bx0, by0, bx1, by1 = x, y, x, y
            anchor, (dx, dy, ha, va) = {
                "below": (((bx0 + bx1) / 2, by0), (0, -2, "center", "top")),
                "above": (((bx0 + bx1) / 2, by1), (0, 2, "center", "bottom")),
                "left": ((bx0, (by0 + by1) / 2), (-3, 0, "right", "center")),
                "right": ((bx1, (by0 + by1) / 2), (3, 0, "left", "center")),
            }[w]
            self.ax.annotate(name, anchor, xytext=(dx, dy), textcoords="offset points", ha=ha, va=va,
                             fontsize=self.fs["island"], color=ISLAND_TEXT, style="italic", zorder=Z["region_label"])

    def rings(self, radii_km, center=None, label_az=128, labels=True):
        """Distance rings (true distance) around center (the map center by default), labeled
        "<r> km" at azimuth label_az (degrees from north; a number, or {radius: az} with 128 for
        radii not in it). Labels outside the frame are left out."""
        c = center or self.center
        for r in radii_km:
            self.plot(*self.circle(r, c), color=RING, lw=LW["ring"], alpha=0.6, zorder=Z["ring"])
            if not labels:
                continue
            az = label_az.get(r, 128) if isinstance(label_az, dict) else label_az
            x, y = self.xy(*self.fwd(c[0], c[1], az, r))
            if self.inside(x, y):
                self.ax.text(x, y, f"{r:g} km", fontsize=self.fs["ring"], color=RING_TEXT, ha="center", va="center",
                             zorder=Z["ring_label"], bbox=dict(boxstyle="round,pad=0.1", fc=OCEAN, ec="none", alpha=0.8))

    def box(self, lat0, lat1, lon0, lon1, step=0.05, **kw):
        """A lat/lon box (for example an FDSN search box), dashed; edges follow parallels and
        meridians, with a point every step degrees."""
        def edge(a, b):
            n = int(round(abs(b - a) / step)) + 1
            s = step if b >= a else -step
            return [a + i * s for i in range(n)]
        pts = ([(lat0, lo) for lo in edge(lon0, lon1)] + [(la, lon1) for la in edge(lat0, lat1)] +
               [(lat1, lo) for lo in edge(lon1, lon0)] + [(la, lon0) for la in edge(lat1, lat0)])
        pts.append(pts[0])
        opts = dict(color=BOX, lw=LW["box"], ls=DASH["box"], zorder=Z["box"])
        opts.update(kw)
        lats, lons = zip(*pts)
        return self.plot(lats, lons, **opts)

    def scale_bar(self, length_km=None, pos=(0.04, 0.05), segments=5):
        """A black-and-white scale bar; pos is its left end as a fraction of the frame.
        The length is chosen near a quarter of the frame width unless given."""
        w, h = self.x1 - self.x0, self.y1 - self.y0
        L = length_km or nice_length(0.23 * w / 1e3)
        sx, sy = self.x0 + pos[0] * w, self.y0 + pos[1] * h
        seg, bh = L * 1e3 / segments, self.pt(OFFSET_PT["scale_bar"])
        for i in range(segments):
            self.ax.add_patch(Rectangle((sx + i * seg, sy), seg, bh, fc="black" if i % 2 == 0 else "white",
                                        ec="black", lw=LW["scale"], zorder=Z["furniture"]))
        for v in (0, L / 2, L):
            self.ax.text(sx + v * 1e3, sy + self.pt(OFFSET_PT["scale_text"]), f"{v:g}", fontsize=self.fs["scale"],
                         ha="center", va="bottom", zorder=Z["furniture"])
        self.ax.text(sx + 1.1 * L * 1e3, sy + bh / 2, "km", fontsize=self.fs["scale"], ha="left", va="center",
                     zorder=Z["furniture"])

    def north_arrow(self, pos=(0.04, 0.17)):
        """An arrow and N; pos is the N's base as a fraction of the frame. North is up only near
        the center, but the error is about 1 degree per 100 km east or west of it."""
        nx = self.x0 + pos[0] * (self.x1 - self.x0)
        ny = self.y0 + pos[1] * (self.y1 - self.y0)
        self.ax.annotate("N", (nx, ny + self.pt(OFFSET_PT["north"])), (nx, ny), ha="center", va="bottom",
                         fontsize=self.fs["north"], weight="bold", zorder=Z["furniture"],
                         arrowprops=dict(arrowstyle="-|>", color="black", lw=LW["north"]))

    # --- foot and output -----------------------------------------------------------------------
    def legend(self, handles, title=None, ncol=3, **kw):
        """A legend below the map (fig.legend; kw overrides the defaults)."""
        opts = dict(loc="upper center", ncol=ncol, fontsize=self.fs["legend"], frameon=False,
                    bbox_to_anchor=(0.5, self.foot_in / self.fig.get_figheight() - 0.004), columnspacing=1.2, handletextpad=0.4,
                    labelspacing=0.5, title=title, title_fontsize=self.fs["legend"])
        opts.update(kw)
        return self.fig.legend(handles=handles, **opts)

    def caption(self, text, **kw):
        """A caption at the bottom of the figure (data date, sources)."""
        opts = dict(fontsize=self.fs["caption"], ha="center", va="bottom", linespacing=1.3)
        opts.update(kw)
        return self.fig.text(0.5, 0.008, text, **opts)

    def finish(self):
        """Set the frame and hide the axes ticks (save does this too)."""
        ax = self.ax
        ax.set_xlim(self.x0, self.x1)
        ax.set_ylim(self.y0, self.y1)
        ax.set_aspect("equal")
        ax.set_xticks([])
        ax.set_yticks([])
        ax.set_xlabel("")
        ax.set_ylabel("")

    def save(self, path, dpi=DPI):
        """Write the PNG (256 colors when Pillow is there, as in tools/stage0/proof.py), close the
        figure and return the file size in bytes."""
        self.finish()
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        buf = io.BytesIO()
        self.fig.savefig(buf, dpi=dpi, format="png")
        plt.close(self.fig)
        try:
            from PIL import Image
            im = Image.open(io.BytesIO(buf.getvalue())).convert("RGB")
            im.quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(path, optimize=True, dpi=(dpi, dpi))
        except ImportError:
            with open(path, "wb") as f:
                f.write(buf.getvalue())
        return os.path.getsize(path)


# --- legend handles ------------------------------------------------------------------------------
def handle_pad(label="SLC-4E pad and LZ-4"):
    return Line2D([], [], marker="*", ls="", ms=12, mfc=PAD, mec="black", label=label)


def handle_shade(label, color=SHADE):
    return Patch(fc=color, ec="none", label=label)


def handle_box(label="station search box"):
    return Line2D([], [], ls=DASH["box"], color=BOX, label=label)


def handle_rings(label="distance from SLC-4E"):
    return Line2D([], [], color=RING, label=label)


def handle_town(label="town"):
    return Line2D([], [], marker="s", ls="", ms=MS["town"] + 1, color=TOWN, label=label)


def handle_line(color, label, **kw):
    opts = dict(color=color, lw=LW["track"])
    opts.update(kw)
    return Line2D([], [], label=label, **opts)


def handle_marker(marker, color, label, ms=8, **kw):
    return Line2D([], [], marker=marker, ls="", ms=ms, mfc=color, mec="black", label=label, **kw)


def relpath(path):
    """path relative to the repo when it is inside it, else as given."""
    try:
        return os.path.relpath(path, ROOT)
    except ValueError:  # another drive
        return path


def demo(view, out, offline=False):
    """Draw the base for a view, with example rays from SLC-4E (not tracks)."""
    m = BaseMap(**VIEWS[view], offline=offline)
    m.draw_base(shade={"Ventura": SHADE})
    handles = [handle_pad("SLC-4E (and LZ-4)"), handle_shade("Ventura County"), handle_rings(), handle_town()]
    if view == "corridor":
        m.rings((25, 50, 100, 150), label_az={150: 62})
        m.towns(TOWNS_DEFAULT)
        m.pads(label="Vandenberg SFB\n(SLC-4E, LZ-4)")
        m.scale_bar()
    else:
        m.rings((50, 100, 200, 300), label_az={50: 235, 100: 235, 200: 215, 300: 160})
        m.towns(TOWNS_DEFAULT + TOWNS_MORE)
        m.islands()
        m.pads(label="Vandenberg SFB")
        for i, az in enumerate((150, 170, 190)):
            lats, lons = m.ray(az, 300, start_km=3)
            m.plot(lats, lons, color=PALETTE[i], lw=LW["track"], ls=DASH["approx"], zorder=Z["track"])
            m.points([lats[-1]], [lons[-1]], "o", color=PALETTE[i], ms=6)
            handles.append(handle_line(PALETTE[i], f"azimuth {az}\u00b0 to 300 km (example)", ls=DASH["approx"]))
        m.scale_bar(pos=(0.62, 0.04))   # lower right: the 300 km ring crosses the lower left
    m.north_arrow()
    m.legend(handles, ncol=2 if view == "corridor" else 3, title=f"Base map demo: the {view} view")
    m.caption(f"{CREDIT_NE} Azimuthal equidistant projection centered on SLC-4E.")
    size = m.save(out)
    print(f"wrote {relpath(out)}: {size / 1024:.0f} KB ({(m.x1 - m.x0) / 1e3:.0f} x {(m.y1 - m.y0) / 1e3:.0f} km, "
          f"{m.width_in:.2f} x {m.h_in + m.foot_in:.2f} in)")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--view", choices=sorted(VIEWS), default="launch")
    ap.add_argument("--out", help="PNG path (default tools/research/.cache/figures/basemap-<view>.png)")
    ap.add_argument("--offline", action="store_true", help="no downloads")
    args = ap.parse_args()
    demo(args.view, args.out or os.path.join(FIGURES, f"basemap-{args.view}.png"), args.offline)


if __name__ == "__main__":
    main()
