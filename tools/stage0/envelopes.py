"""Stage 0 follow-up: the shape of the launch and boom signals at Vandenberg (M1, 2026-11-30).

For three Falcon 9 launches from SLC-4E with LZ-4 landings (SDA T1TL-A, NROL-179, CSG-3) and
five seismic stations 13-41 km from the pad, it band-passes 1-10 Hz, takes a 5 s moving-RMS
envelope and prints, per station: onset time (envelope above 3x the pre-launch noise) against
d / 0.34 km/s, time of the launch peak, time above half the peak, the decay rate after the
peak (dB per minute) with R^2 for log-linear and linear fits, launch peak over noise, and
boom peak over launch peak (5 s RMS). It plots the envelopes on a log scale.

Uses proof.py's cached downloads and response removal (run proof.py first if the cache is
empty).

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/stage0/envelopes.py
    (writes planning/img/stage0/vafb-envelopes.png)
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import matplotlib  # noqa: E402
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from obspy import UTCDateTime  # noqa: E402

import proof  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    HERE, "..", "..", "planning", "img", "stage0", "vafb-envelopes.png")
KEYS = ["vafb-sdat1tla", "vafb-nrol179", "vafb-csg3"]
STATIONS = [("CI", "GATR", "*", "HHZ"), ("CI", "LOC", "*", "HHZ"), ("SB", "VAFB2", "01", "HHZ"),
            ("CI", "LCP", "*", "HHZ"), ("CI", "NJQ", "*", "HHZ")]


def main():
    launches = json.load(open(proof.LAUNCHES, encoding="utf-8"))["launches"]
    fig, axes = plt.subplots(len(KEYS), 1, figsize=(10, 3.2 * len(KEYS)), sharex=True)
    for ax, key in zip(axes, KEYS):
        ev = dict(next(e for e in proof.EVENTS if e["key"] == key))
        L = proof.find_launch(launches, ev["net"])
        ev.update(t0=UTCDateTime(ev["net"]), pre=300.0, post=1200.0,
                  pad=(L["pad"]["lat"], L["pad"]["lon"]))
        print(f"\n== {key}  T0 {ev['t0']}")
        for s in STATIONS:
            ch = proof.load_channel(ev, *s)
            if not ch or "tr" not in ch:
                print("  ", s[1], "missing")
                continue
            tr = proof.band_trace(ch["tr"], (1, 10), ev)
            t = proof.times_rel(tr, ev["t0"])
            x = tr.data
            w = int(5 * tr.stats.sampling_rate)
            env = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, mode="same"))  # 5 s moving RMS
            d = proof.km(ch["lat"], ch["lon"], *ev["pad"])
            noise = np.median(env[(t > -280) & (t < -20)])
            lw = (t > d / 0.36) & (t < d / 0.36 + 300)  # launch window: 5 min after sound arrives
            tl, el = t[lw], env[lw]
            ip = np.argmax(el)
            peak = el[ip]
            onset = tl[np.argmax(el > 3 * noise)]
            above = tl[el > 0.5 * peak]
            after = (tl > tl[ip]) & (el > 3 * noise)
            ta, ea = tl[after], el[after]
            if len(ta) > 20:
                decay = np.polyfit(ta - ta[0], 20 * np.log10(ea), 1)[0] * 60  # dB per minute
                r_log = np.corrcoef(ta, 20 * np.log10(ea))[0, 1] ** 2
                r_lin = np.corrcoef(ta, ea)[0, 1] ** 2
                dur = ta.max() - tl[ip]
            else:
                decay = r_log = r_lin = dur = float("nan")
            bw = t > d / 0.36 + 300
            bpeak = env[bw].max() if bw.any() else float("nan")
            print(f"  {s[1]:6s} {d:5.1f} km  onset {onset:6.1f}s (d/0.34={d / 0.34:5.1f})  "
                  f"peak at {tl[ip]:6.1f}s  above-half {above.max() - above.min():5.0f}s  "
                  f"decay {decay:6.1f} dB/min over {dur:4.0f}s  R2 log {r_log:.2f} lin {r_lin:.2f}  "
                  f"launch/noise {peak / noise:6.1f}  boom/launch {bpeak / peak:5.1f}")
            ax.semilogy(t / 60, env, lw=0.8, label=f"{s[1]} {d:.0f} km")
        ax.set_title(key + " (1-10 Hz, 5 s RMS envelope, log scale)", fontsize=9)
        ax.legend(fontsize=7, ncol=5)
        ax.grid(alpha=0.3)
    axes[-1].set_xlabel("minutes since liftoff")
    axes[-1].set_xlim(-2, 14)
    fig.tight_layout()
    fig.savefig(OUT, dpi=110)
    print("\nwrote", os.path.normpath(OUT))


if __name__ == "__main__":
    main()
