"""Stage 0 follow-up: boom coupling at SB.CPSLO, rechecked (M1, 2026-11-30).

SB.CPSLO has an infrasound sensor (HDF, location 00) and a seismometer (HHZ, location 01) at
one site. For the three Vandenberg launches with an LZ-4 boom (NROL-179, SDA T1TL-A, CSG-3)
and three bands, it finds the boom as the largest pressure peak after 8 minutes, then takes
the peak pressure and the peak vertical velocity in the same +-5 s window, the seismic noise
(99.5th percentile of |v| from 65 to 15 s before the boom), and the largest correlation
between the two waveforms (lags up to +-1 s). A ratio counts only where the seismic peak
clearly beats the noise and the waveforms correlate; otherwise it is an upper bound.

Uses proof.py's cached downloads and full response removal.

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/stage0/coupling.py
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np  # noqa: E402
from obspy import UTCDateTime  # noqa: E402

import proof  # noqa: E402

KEYS = ["vafb-nrol179", "vafb-sdat1tla", "vafb-csg3"]
BANDS = [(1, 10), (0.5, 5), (2, 8)]


def get(ev, s):
    ch = proof.load_channel(ev, *s)
    return ch["tr"] if ch and "tr" in ch else None


def max_abs_cc(a, b, maxlag):
    n = min(len(a), len(b))
    a, b = a[:n], b[:n]
    best = 0.0
    for lag in range(-maxlag, maxlag + 1):
        x = a[max(0, lag):n + min(0, lag)]
        y = b[max(0, -lag):n - max(0, lag)]
        if len(x) > 10:
            best = max(best, abs(np.corrcoef(x, y)[0, 1]))
    return best


def main():
    launches = json.load(open(proof.LAUNCHES, encoding="utf-8"))["launches"]
    for key in KEYS:
        ev = dict(next(e for e in proof.EVENTS if e["key"] == key))
        L = proof.find_launch(launches, ev["net"])
        ev.update(t0=UTCDateTime(ev["net"]), pre=300.0, post=1200.0,
                  pad=(L["pad"]["lat"], L["pad"]["lon"]))
        p0 = get(ev, ("SB", "CPSLO", "00", "HDF"))
        v0 = get(ev, ("SB", "CPSLO", "01", "HHZ"))
        if p0 is None or v0 is None:
            print(key, "missing")
            continue
        print(f"\n== {key}")
        for band in BANDS:
            p = proof.band_trace(p0, band, ev)
            v = proof.band_trace(v0, band, ev)
            if abs(p.stats.sampling_rate - v.stats.sampling_rate) > 0.01:
                v.resample(p.stats.sampling_rate)
            tp, tv = proof.times_rel(p, ev["t0"]), proof.times_rel(v, ev["t0"])
            tb = tp[np.argmax(np.abs(p.data) * (tp > 480))]
            wp, wv = (tp > tb - 5) & (tp < tb + 5), (tv > tb - 5) & (tv < tb + 5)
            pn, vn = (tp > tb - 65) & (tp < tb - 15), (tv > tb - 65) & (tv < tb - 15)
            P, V = np.abs(p.data[wp]).max(), np.abs(v.data[wv]).max()
            Pn = np.percentile(np.abs(p.data[pn]), 99.5)
            Vn = np.percentile(np.abs(v.data[vn]), 99.5)
            cc = max_abs_cc(p.data[wp], v.data[wv], int(p.stats.sampling_rate))
            print(f"  {band[0]}-{band[1]} Hz: boom at {tb / 60:5.2f} min | P {P:6.2f} Pa "
                  f"(noise {Pn:.3f}) | V {V * 1e6:6.2f} um/s (noise {Vn * 1e6:.2f}, "
                  f"V/noise {V / Vn:4.1f}) | V/P {V / P * 1e6:5.2f} um/s per Pa | max |cc| {cc:.2f}")


if __name__ == "__main__":
    main()
