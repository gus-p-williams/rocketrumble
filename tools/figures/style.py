"""Shared style for the science pages' figures (Stage 3, planning/science-style.md).

Import it from the figure scripts in this folder:

    from style import COLORS, new_figure, save_png, save_svg, panel_label

- Colors come from docs/app/css/app.css (light theme): pressure is always blue, ground
  motion always brown. The booster-boom marker is red, COLORS["boom"], as in the apps.
- Sizes: a full-width figure is 7 in wide and saved at 200 dpi (1400 px), about twice the
  700 px it is shown at, so 10 pt text reads at about 13-14 px on screen.
- PNG for data figures, SVG (text as paths, no fonts needed) for cartoons. Both on white,
  because the site also has a dark mode. Outputs go to docs/science/img/.
- Saving strips dates and software tags so re-running a script gives the same bytes when
  nothing changed (git sees no change).

Python: the rocketrumble conda env (environment.yml); no "conda activate" needed if this
module is imported before numpy work starts:

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/figures/science_figures.py
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

if os.name == "nt":
    # Run without "conda activate": numpy's linear algebra (and pyproj, GDAL) need the
    # env's Library\bin DLLs, as in tools/maps/basemap.py. Import this module first.
    for _sub in ("Library\\bin", "Library\\mingw-w64\\bin", "Library\\usr\\bin"):
        _dir = os.path.join(sys.prefix, _sub)
        if os.path.isdir(_dir):
            os.environ["PATH"] = _dir + os.pathsep + os.environ.get("PATH", "")
            os.add_dll_directory(_dir)

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "science" / "img"

# docs/app/css/app.css, light theme
COLORS = {
    "pressure": "#1d4ed8",   # pressure (infrasound) traces
    "seismic": "#9a3412",    # ground-motion traces
    "accent": "#c2410c",
    "text": "#111827",
    "muted": "#5b6472",
    "border": "#d9dde3",
    "grid": "#e8ebef",
    "ok": "#15803d",
    "warn": "#b45309",
    "error": "#c0262d",
    # the apps' booster-boom marker (launch-explorer.css --le-boom, day-viewer.css --dv-boom):
    # use it wherever a figure draws the boom marker or a boom pick, nothing else
    "boom": "#c0262d",
    # neutral set for other lines, shading and cartoons
    "gray": "#9ca3af",
    "light": "#f3f4f6",
    "sky": "#e0ecff",        # light blue fill (air)
    "sea": "#cfe3f5",        # sea fill in maps and side views
    "land": "#efe7dc",       # land fill
    "soil": "#d9c3a5",       # soil fill in cartoons
    "rock": "#b8b2a7",       # rock fill in cartoons
    "teal": "#0f766e",       # a third data series (e.g. wind)
    "purple": "#6d28d9",     # a fourth series
}

FULL_WIDTH_IN = 7.0      # shown at about 700 px
HALF_WIDTH_IN = 4.2      # shown at about 420 px
DPI = 200

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 10,
    "axes.titlesize": 10.5,
    "axes.labelsize": 10,
    "xtick.labelsize": 9,
    "ytick.labelsize": 9,
    "legend.fontsize": 9,
    "legend.frameon": False,
    "axes.edgecolor": COLORS["muted"],
    "axes.labelcolor": COLORS["text"],
    "axes.titlecolor": COLORS["text"],
    "axes.spines.top": False,
    "axes.spines.right": False,
    "axes.grid": True,
    "grid.color": COLORS["grid"],
    "grid.linewidth": 0.8,
    "xtick.color": COLORS["muted"],
    "ytick.color": COLORS["muted"],
    "text.color": COLORS["text"],
    "lines.linewidth": 1.4,
    "figure.facecolor": "white",
    "axes.facecolor": "white",
    "savefig.facecolor": "white",
    "svg.fonttype": "path",      # text as paths: the SVG needs no fonts
    "svg.hashsalt": "rocketrumble",  # stable ids, so re-runs give the same file
    "path.simplify": True,
})


def new_figure(width_in: float = FULL_WIDTH_IN, height_in: float = 3.6, **subplots_kw):
    """A figure and axes at the site's sizes (constrained layout)."""
    subplots_kw.setdefault("layout", "constrained")
    return plt.subplots(figsize=(width_in, height_in), **subplots_kw)


def panel_label(ax, letter: str, x: float = -0.02, y: float = 1.02):
    """Bold (a), (b) … label at the top left of an axes."""
    ax.text(x, y, f"({letter})", transform=ax.transAxes, ha="right", va="bottom",
            fontsize=10.5, fontweight="bold", color=COLORS["text"])


def save_png(fig, name: str, dpi: int = DPI) -> Path:
    """Save a data figure as docs/science/img/<name>.png on white, without timestamps."""
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.png"
    fig.savefig(path, dpi=dpi, facecolor="white", metadata={"Software": None})
    plt.close(fig)
    return path


def save_svg(fig, name: str) -> Path:
    """Save a cartoon as docs/science/img/<name>.svg on white, text as paths, no date."""
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.svg"
    fig.savefig(path, format="svg", facecolor="white",
                metadata={"Date": None, "Creator": None})
    plt.close(fig)
    return path
