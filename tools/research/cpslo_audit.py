"""SB.CPSLO's metadata, timing and response, audited for the coupling benchmark (D8; R7-03 to R7-05).

What it checks, with the data the benchmark uses (cpslo_benchmark.py) plus SB.CPSLO's surface
accelerometer (00.HNZ) at the largest booms:

1. Every StationXML response stage of 00.HDF and 01.HH? (poles and zeros, FIR filters,
   decimation, Delay and Correction), with each FIR stage's group delay computed from its
   coefficients and the group delay ObsPy's response removal (evalresp) gives it.
2. The timing: what each channel's time is after response removal, under three readings of
   the Correction fields, and so the offset between pressure and ground the metadata predict.
3. That offset measured: the cross-spectral phase of -u against p over the booms, fitted with
   a constant delay (a timing offset) and with a first-order low-pass on the pressure (what an
   inlet filter would do).
4. Counts to units: raw counts divided by the stated sensitivity against the response-removed
   trace, at NROL-179.
5. Polarity: each channel's dip and the signs of its gains; the N-wave's first sign on HDF and
   the sign of C.
6. The sensors' positions, and the arrival-time difference their separation allows.
7. The spectral ratio's 10 Hz peak: the surface accelerometer HNZ against the 2.5 m-deep
   seismometer HHZ at the same booms, |U|/|P| from each, and the ambient-noise H/V ratio of
   HH?. These test the seismometer side only; nothing public tests HDF's inlet.

Outputs
  tools/research/data/cpslo-response-stages.csv    one row per channel and stage
  tools/research/data/cpslo-audit.txt              the numbers below, as text
  planning/img/research/cpslo-response.png         responses, delays, phase, HN/HH, H/V

Data: network SB (doi:10.7914/SN/SB) via EarthScope (00.HNZ fetched here, cached like the rest).

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/cpslo_audit.py [--offline]
"""
import argparse
import csv
import io
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import cpslo_benchmark as B  # noqa: E402  (its data loading, bands and helpers)

import numpy as np  # noqa: E402
from obspy import UTCDateTime, read, read_inventory  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402

cc = B.cc
STAGES_OUT = os.path.join(HERE, "data", "cpslo-response-stages.csv")
AUDIT_OUT = os.path.join(HERE, "data", "cpslo-audit.txt")
REF = "2026-06-19"            # NROL-179: the launch used for the metadata and the spot check
HN_MIN_P = 1.0                # Pa: booms (ratios at 1-10 Hz) this large get the HNZ comparison
EDGES = 2.0 ** np.arange(np.log2(0.5), np.log2(32) + 1e-9, 0.25)   # quarter-octave bins
FIT_BAND = (1.0, 16.0)        # Hz: where the phase models are fitted

LINES = []


def say(s=""):
    print(s, flush=True)
    LINES.append(s)


# ---------------------------------------------------------------------------- metadata


def inventories(L):
    t0 = UTCDateTime(L["t0"])
    t1, t2 = t0 - B.PRE - B.PAD, t0 + B.POST + B.PAD
    out = {}
    for loc, chas in ((B.PRESSURE[0], B.PRESSURE[1]), (B.SEISMIC[0], ",".join(B.SEISMIC[1])),
                      ("00", "HNZ")):
        status, xml = cc.fetch(B.fdsn("station", t1, t2, loc, chas, level="response"))
        inv = read_inventory(io.BytesIO(xml))
        for cha in chas.split(","):
            out[cha] = inv.select(channel=cha, location=loc)
    return out


def full_taps(st):
    """An FIR stage's coefficients, all taps (StationXML lists half of a symmetric filter)."""
    if hasattr(st, "coefficients"):
        c = np.array([float(x) for x in st.coefficients])
        sym = st.symmetry
    else:
        c = np.array([float(x) for x in st.numerator])
        sym = "NONE"
    if sym == "ODD":
        c = np.r_[c, c[-2::-1]]
    elif sym == "EVEN":
        c = np.r_[c, c[::-1]]
    return c, sym


def fir_group_delay(h, fs, f):
    """Group delay (s) of FIR h at input rate fs, at frequencies f: -Im(H'(w)/H(w))."""
    n = np.arange(len(h))
    E = np.exp(-2j * np.pi * np.outer(f, n) / fs)
    H = E @ h
    dH = E @ (h * (-1j * n / fs))
    return -np.imag(dH / H)


def evalresp_group_delay(resp, f, output, start=None, end=None):
    """Group delay of the response as ObsPy evaluates it (what remove_response divides by)."""
    ff = np.linspace(0.2, 25.0, 2000)
    h = resp.get_evalresp_response_for_frequencies(ff, output=output, start_stage=start, end_stage=end,
                                                   hide_sensitivity_mismatch_warning=True)
    ph = np.unwrap(np.angle(h))
    gd = -np.gradient(ph, 2 * np.pi * ff)
    return np.interp(f, ff, gd)


def stage_table(invs, t0):
    """Rows for cpslo-response-stages.csv, and per channel the sums the timing needs."""
    rows, sums = [], {}
    f_ref = np.array([1.0, 5.0, 10.0])
    for cha in ("HDF", "HHZ", "HHN", "HHE", "HNZ"):
        inv = invs[cha]
        chan = inv[0][0][0]
        resp = chan.response
        out = "DEF" if cha == "HDF" else "VEL"
        phys = np.zeros_like(f_ref)
        dsum = csum = 0.0
        for st in resp.response_stages:
            r = {"channel": f"{chan.location_code}.{cha}", "stage": st.stage_sequence_number,
                 "type": type(st).__name__.replace("ResponseStage", ""),
                 "input_units": st.input_units, "output_units": st.output_units,
                 "gain": st.stage_gain, "gain_hz": st.stage_gain_frequency}
            if hasattr(st, "poles"):
                r.update(pz_type=st.pz_transfer_function_type, a0=st.normalization_factor,
                         a0_hz=st.normalization_frequency,
                         zeros=" ".join(f"{complex(z):.6g}" for z in st.zeros),
                         poles=" ".join(f"{complex(p):.6g}" for p in st.poles))
                gd = evalresp_group_delay(resp, f_ref, out, st.stage_sequence_number, st.stage_sequence_number)
                r["gd_coeff_ms_1_5_10hz"] = "/".join(f"{x * 1e3:.2f}" for x in gd)
                phys += gd
            if st.decimation_input_sample_rate:
                r.update(input_rate=st.decimation_input_sample_rate, factor=st.decimation_factor,
                         delay_s=st.decimation_delay, correction_s=st.decimation_correction)
                dsum += float(st.decimation_delay or 0)
                csum += float(st.decimation_correction or 0)
            if hasattr(st, "coefficients") or (hasattr(st, "numerator") and len(st.numerator)):
                h, sym = full_taps(st)
                gd = fir_group_delay(h, st.decimation_input_sample_rate, f_ref)
                r.update(n_listed=len(getattr(st, "coefficients", None) or st.numerator), taps=len(h),
                         symmetry_listed=sym, symmetric_taps=bool(np.allclose(h, h[::-1], rtol=1e-6, atol=1e-12)),
                         gd_coeff_ms_1_5_10hz="/".join(f"{x * 1e3:.2f}" for x in gd))
                phys += gd
            if st.decimation_input_sample_rate or hasattr(st, "poles"):
                n = st.stage_sequence_number
                r["gd_obspy_ms_1_5_10hz"] = "/".join(
                    f"{x * 1e3:.2f}" for x in evalresp_group_delay(resp, f_ref, out, n, n))
            rows.append(r)
        removed = evalresp_group_delay(resp, f_ref, out)
        sums[cha] = {"physical": phys, "removed": removed, "delay": dsum, "correction": csum,
                     "sens": resp.instrument_sensitivity.value, "dip": chan.dip, "az": chan.azimuth,
                     "lat": chan.latitude, "lon": chan.longitude, "elev": chan.elevation,
                     "depth": chan.depth, "rate": chan.sample_rate,
                     "logger": (chan.data_logger.description if chan.data_logger else "") or "",
                     "sensor": (chan.sensor.description if chan.sensor else "") or "",
                     "gain_signs": "".join("+" if (s.stage_gain or 0) >= 0 else "-" for s in resp.response_stages),
                     "epochs": len(inv[0][0].channels)}
    return rows, sums


STAGE_COLUMNS = ["channel", "stage", "type", "input_units", "output_units", "gain", "gain_hz",
                 "pz_type", "a0", "a0_hz", "zeros", "poles", "input_rate", "factor", "delay_s",
                 "correction_s", "n_listed", "taps", "symmetry_listed", "symmetric_taps",
                 "gd_coeff_ms_1_5_10hz", "gd_obspy_ms_1_5_10hz"]


def write_stages(rows):
    with open(STAGES_OUT, "w", newline="", encoding="utf-8") as f:
        f.write("# SB.CPSLO response stages (tools/research/cpslo_audit.py; planning/cpslo-benchmark.md). "
                "StationXML from EarthScope, network SB (doi:10.7914/SN/SB). gd_coeff: group delay at 1/5/10 Hz "
                "from the stage itself (poles and zeros, or all FIR taps); gd_obspy: the same stage as ObsPy's "
                "evalresp evaluates it (symmetric filters as zero phase; asymmetric ones shifted by Correction).\n")
        w = csv.writer(f, lineterminator="\n")
        w.writerow(STAGE_COLUMNS)
        for r in rows:
            w.writerow([B.fmt(r.get(c)) if not isinstance(r.get(c), bool) else str(r[c]).lower()
                        for c in STAGE_COLUMNS])


# ---------------------------------------------------------------------------- spectra


def _spec(y, i0, n, win):
    seg = y[i0:i0 + n]
    return np.fft.rfft((seg - seg.mean()) * win)


def boom_spectra(x, extra=None):
    """Spectra of p, v, -u (and extra traces on p's grid) in the 8 s from 2 s before the boom,
    and their noise power in the minute before (as cpslo_benchmark.spectra)."""
    L, d, r = x["L"], x["d"], x["bands"][B.BAND_MAIN]
    p = B.band(d["tr"]["HDF"], (0.3, 40.0))
    t, fs = B.trel(p, L["t0"]), p.stats.sampling_rate
    ys = {"p": p.data, "v": B.on_grid(B.band(d["tr"]["HHZ"], (0.3, 40.0)), p, L["t0"]),
          "u": -B.on_grid(B.band(d["u"], (0.3, 40.0)), p, L["t0"])}
    for k, tr in (extra or {}).items():
        ys[k] = B.on_grid(B.band(tr, (0.3, 40.0)), p, L["t0"])
    n = int(B.SPEC_LEN * fs)
    win = np.hanning(n)
    f = np.fft.rfftfreq(n, 1 / fs)
    i0 = int(np.searchsorted(t, r["t_boom_s"] - 2.0))
    starts = np.searchsorted(t, np.arange(x["tpred"] + B.NOISE_WIN[0], x["tpred"] + B.NOISE_WIN[1] - B.SPEC_LEN + 1e-6, 4.0))
    S = {k: _spec(y, i0, n, win) for k, y in ys.items()}
    N = {k: np.mean([np.abs(_spec(y, int(j), n, win)) ** 2 for j in starts], axis=0) for k, y in ys.items()}
    return f, S, N


def cross_phase(det, keys):
    """Phase of -u against p by quarter-octave bin, summed over booms (each boom weighted
    equally), with its consistency |sum| / sum|.|; and each boom's own best delay."""
    nb = len(EDGES) - 1
    acc, mag, cnt = np.zeros(nb, complex), np.zeros(nb), np.zeros(nb, int)
    per = []
    for k in keys:
        f, S, N = boom_spectra(det[k])
        keep = (np.abs(S["p"]) ** 2 > B.SPEC_SNR * N["p"]) & (np.abs(S["v"]) ** 2 > B.SPEC_SNR * N["v"])
        X = S["u"] * np.conj(S["p"])
        norm = np.sqrt(np.sum(np.abs(S["u"][keep]) ** 2) * np.sum(np.abs(S["p"][keep]) ** 2))
        if not keep.any():
            continue
        for b, (lo, hi) in enumerate(zip(EDGES[:-1], EDGES[1:])):
            s = keep & (f >= lo) & (f < hi)
            if s.any():
                acc[b] += X[s].sum() / norm
                mag[b] += np.abs(X[s]).sum() / norm
                cnt[b] += 1
        g = keep & (f >= FIT_BAND[0]) & (f <= FIT_BAND[1])
        per.append(best_delay(f[g], X[g]))
    fc = np.sqrt(EDGES[:-1] * EDGES[1:])
    return fc, acc, mag, cnt, np.array(per)


TAUS = np.arange(-0.2, 0.2 + 1e-9, 0.0005)


def best_delay(f, X):
    """The constant delay tau (s, positive: ground ahead) that best aligns X = U P*."""
    score = [np.real(np.sum(X * np.exp(-2j * np.pi * f * tau))) for tau in TAUS]
    return float(TAUS[int(np.argmax(score))])


def fit_phase_models(fc, acc, cnt):
    g = (fc >= FIT_BAND[0]) & (fc <= FIT_BAND[1]) & (cnt >= 5)
    f, X = fc[g], acc[g]
    w = np.abs(X)
    tau = best_delay(f, X)
    fcs = np.logspace(np.log10(0.3), np.log10(100), 600)
    score = [np.real(np.sum(X * np.exp(-1j * np.arctan(f / c)))) for c in fcs]
    fco = float(fcs[int(np.argmax(score))])

    def resid(model):
        d = np.angle(X * np.exp(-1j * model))
        return float(np.degrees(np.sqrt(np.sum(w * d ** 2) / np.sum(w))))

    return {"tau": tau, "tau_resid_deg": resid(2 * np.pi * f * tau), "lp_fc": fco,
            "lp_resid_deg": resid(np.arctan(f / fco)), "lp_tau0": 1 / (2 * np.pi * fco),
            "zero_resid_deg": resid(np.zeros_like(f)), "n_bins": int(g.sum())}


def ratio_by_bin(f, A, NA, Bs, NB, keep_extra=None):
    """sqrt(sum|A|^2 / sum|B|^2) per bin where both are SPEC_SNR above their noise."""
    keep = (np.abs(A) ** 2 > B.SPEC_SNR * NA) & (np.abs(Bs) ** 2 > B.SPEC_SNR * NB)
    if keep_extra is not None:
        keep &= keep_extra
    out = []
    for lo, hi in zip(EDGES[:-1], EDGES[1:]):
        s = keep & (f >= lo) & (f < hi)
        out.append(np.sqrt(np.sum(np.abs(A[s]) ** 2) / np.sum(np.abs(Bs[s]) ** 2)) if s.any() else np.nan)
    return np.array(out)


def load_hn(L):
    """00.HNZ (surface accelerometer, 200 samples/s) as ground velocity (m/s), or None."""
    t0 = UTCDateTime(L["t0"])
    t1, t2 = t0 - B.PRE - B.PAD, t0 + B.POST + B.PAD
    status, raw = cc.fetch(B.fdsn("dataselect", t1, t2, "00", "HNZ"))
    if status != 200 or not raw:
        return None
    status, xml = cc.fetch(B.fdsn("station", t1, t2, "00", "HNZ", level="response"))
    inv = read_inventory(io.BytesIO(xml))
    st = read(io.BytesIO(raw)).select(channel="HNZ")
    st.merge(method=1, fill_value=None)
    tr = st[0]
    if np.ma.isMaskedArray(tr.data):
        x = np.ma.array(tr.data, dtype=float)
        tr.data = x.filled(float(np.ma.median(x)))
    tr.data = tr.data.astype(float)
    tr.detrend("demean")
    tr.detrend("linear")
    tr.taper(max_percentage=None, max_length=B.PAD / 2)
    tr.remove_response(inventory=inv, output="VEL", pre_filt=B.PRE_FILT, water_level=None)
    return tr


def hvsr(x):
    """Ambient-noise H/V of HH? from T0 - 340 to T0 - 20 s (20 s Hann windows, half overlap)."""
    from scipy.signal import welch
    d, L = x["d"], x["L"]
    if not all(c in d["tr"] for c in ("HHZ", "HHN", "HHE")):
        return None
    P = {}
    for c in ("HHZ", "HHN", "HHE"):
        tr = d["tr"][c]
        t = B.trel(tr, L["t0"])
        m = (t >= -340) & (t < -20)
        f, P[c] = welch(tr.data[m], fs=tr.stats.sampling_rate, nperseg=2000, noverlap=1000)
    out = []
    for lo, hi in zip(EDGES[:-1], EDGES[1:]):
        s = (f >= lo) & (f < hi)
        out.append(np.sqrt(0.5 * (P["HHN"][s].sum() + P["HHE"][s].sum()) / P["HHZ"][s].sum()))
    return np.array(out)


# ---------------------------------------------------------------------------- main


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="use the cache only")
    a = ap.parse_args()
    cc.OFFLINE = a.offline
    launches = B.select_launches()
    rows, det = B.run(launches)
    ref = next(k for k in det if k.startswith(REF))
    L_ref = det[ref]["L"]
    t_ref = UTCDateTime(L_ref["t0"])

    # 1. stages
    invs = inventories(L_ref)
    srows, sums = stage_table(invs, t_ref)
    write_stages(srows)
    say(f"SB.CPSLO metadata at {L_ref['t0']} ({short(L_ref)}); one epoch per channel at every launch "
        "(cpslo-benchmark.csv: the same sensitivities throughout)")
    for cha, s in sums.items():
        say(f"  {cha}: {s['rate']:g} sps; sensitivity {s['sens']:.7g}; dip {s['dip']}, azimuth {s['az']}; "
            f"stage gain signs {s['gain_signs']}; depth {s['depth']} m, elevation {s['elev']} m; "
            f"sensor '{s['sensor']}', logger '{s['logger']}'")
        say(f"     sum of Delay {s['delay'] * 1e3:.2f} ms, of Correction {s['correction'] * 1e3:.2f} ms; "
            f"group delay at 1/5/10 Hz: from the stages themselves "
            + "/".join(f"{x * 1e3:.1f}" for x in s["physical"]) + " ms; as ObsPy removes it "
            + "/".join(f"{x * 1e3:.1f}" for x in s["removed"]) + " ms")

    # 2. timing predicted
    say("\nTiming after response removal (positive: the trace is late), at 1/5/10 Hz, ms:")
    cases = {"as the metadata state (HDF corrected, HH? not)": (sums["HDF"]["correction"], sums["HHZ"]["correction"]),
             "both corrected alike (by HDF's total)": (sums["HDF"]["correction"], sums["HDF"]["correction"]),
             "neither corrected": (0.0, 0.0)}
    pred = {}
    for lab, (th, ts) in cases.items():
        eh = sums["HDF"]["physical"] - th - sums["HDF"]["removed"]
        es = sums["HHZ"]["physical"] - ts - sums["HHZ"]["removed"]
        pred[lab] = eh - es
        say(f"  {lab}: HDF " + "/".join(f"{x * 1e3:+.1f}" for x in eh) + ", HHZ "
            + "/".join(f"{x * 1e3:+.1f}" for x in es) + "; ground ahead of pressure by "
            + "/".join(f"{x * 1e3:+.1f}" for x in eh - es))

    # 3. timing measured
    ok = [k for k, x in det.items() if x["L"]["kind"] == "LZ-4"
          and x["bands"][B.BAND_MAIN]["status"].startswith("ratio")]
    fc, acc, mag, cnt, per = cross_phase(det, ok)
    fit = fit_phase_models(fc, acc, cnt)
    lags = {bn: np.median([-r["fit_lag_s"] for r in rows if r["band_hz"] == bn and B.usable(r)
                           and r["status"].startswith("ratio")]) for bn in (B.band_name(b) for b in B.BANDS)}
    say(f"\nMeasured over the {len(ok)} booms with a ratio (positive: ground ahead):")
    say("  waveform-fit lag, median by band: " + ", ".join(f"{k} Hz {v * 1e3:+.0f} ms" for k, v in lags.items()))
    say(f"  cross-spectral phase, {FIT_BAND[0]:g}-{FIT_BAND[1]:g} Hz ({fit['n_bins']} bins): constant delay "
        f"{fit['tau'] * 1e3:+.1f} ms (residual {fit['tau_resid_deg']:.0f} deg); first-order low-pass on the "
        f"pressure, best corner {fit['lp_fc']:.2f} Hz (residual {fit['lp_resid_deg']:.0f} deg); no shift "
        f"(residual {fit['zero_resid_deg']:.0f} deg)")
    say(f"  each boom's own delay: median {np.median(per) * 1e3:+.1f} ms, 16-84 % "
        f"{np.percentile(per, 16) * 1e3:+.1f} to {np.percentile(per, 84) * 1e3:+.1f} ms (n {len(per)})")
    for lo_f in (1.0, 2.0, 4.0, 8.0, 11.3, 16.0):
        b = int(np.argmin(np.abs(fc - lo_f)))
        if cnt[b]:
            say(f"    {fc[b]:5.2f} Hz: phase {np.degrees(np.angle(acc[b])):+6.1f} deg, consistency "
                f"{np.abs(acc[b]) / mag[b]:.2f}, n {cnt[b]}; delay model {np.degrees(2 * np.pi * fc[b] * fit['tau']):+6.1f}, "
                f"low-pass model {np.degrees(np.arctan(fc[b] / fit['lp_fc'])):+6.1f}")

    # 4. counts to units
    say(f"\nCounts to units at {short(L_ref)}, 1-10 Hz, peak within 2 s of the boom:")
    x = det[ref]
    tb = x["bands"][B.BAND_MAIN]["t_boom_s"]
    t0 = t_ref
    t1, t2 = t0 - B.PRE - B.PAD, t0 + B.POST + B.PAD
    for loc, cha, scale, unit in (("00", "HDF", 1.0, "Pa"), ("01", "HHZ", 1e6, "um/s")):
        status, raw = cc.fetch(B.fdsn("dataselect", t1, t2, loc, cha if cha == "HDF" else "HHZ,HHN,HHE"))
        tr = read(io.BytesIO(raw)).select(channel=cha).merge(method=1, fill_value=0)[0]
        tr.data = tr.data.astype(float)
        tr.detrend("demean")
        tr.detrend("linear")
        tr.taper(max_percentage=None, max_length=B.PAD / 2)
        raw_u = B.band(tr, B.BAND_MAIN)
        raw_u.data /= sums[cha]["sens"]
        proc = B.band(x["d"]["tr"][cha], B.BAND_MAIN)
        tt, tp = B.trel(raw_u, L_ref["t0"]), B.trel(proc, L_ref["t0"])
        a_ = np.abs(raw_u.data[np.abs(tt - tb) <= 2]).max() * scale
        b_ = np.abs(proc.data[np.abs(tp - tb) <= 2]).max() * scale
        say(f"  {cha}: counts / {sums[cha]['sens']:.7g} gives {a_:.4g} {unit}; full response removed "
            f"{b_:.4g} {unit}; ratio {a_ / b_:.4f}")

    # 5. polarity
    first_pos, big_pos, n_all = 0, 0, 0
    signs = []
    for k, xx in det.items():
        r = xx["bands"][B.BAND_MAIN]
        if xx["L"]["kind"] != "LZ-4" or r["status"] == "no boom on HDF" or "t_boom_s" not in r:
            continue
        p = B.band(xx["d"]["tr"]["HDF"], B.BROAD)
        t = B.trel(p, xx["L"]["t0"])
        w = np.abs(t - r["t_boom_s"]) <= 1.0
        first_pos += int(np.argmax(p.data[w]) < np.argmin(p.data[w]))
        big_pos += int(p.data[w][np.argmax(np.abs(p.data[w]))] > 0)
        n_all += 1
        if r["status"].startswith("ratio"):
            signs.append(r["fit_c_nm_per_pa"] > 0)
    say(f"\nPolarity: within 1 s of each boom on HDF (0.1-40 Hz), the positive peak comes before the "
        f"negative one at {first_pos} of {n_all} booms, and the largest excursion is positive at "
        f"{big_pos} of {n_all}; C > 0 (the ground goes down as the pressure rises, with HHZ positive "
        f"up: dip -90) at {sum(signs)} of {len(signs)} ratios")

    # 6. positions
    h, s_ = sums["HDF"], sums["HHZ"]
    dist, az, _ = gps2dist_azimuth(h["lat"], h["lon"], s_["lat"], s_["lon"])
    _, az_boom, _ = gps2dist_azimuth(B.LZ4[0], B.LZ4[1], h["lat"], h["lon"])
    along = dist * np.cos(np.radians(az - az_boom))
    say(f"\nPositions: HDF {h['lat']}, {h['lon']} (4 decimals: +-5.6 m north, +-4.5 m east), elevation "
        f"{h['elev']} m; HH? {s_['lat']}, {s_['lon']}, elevation {s_['elev']} m, {s_['depth']} m down; HNZ as HH? "
        f"at the surface. Separation {dist:.1f} m toward azimuth {az:.0f}; the boom travels toward "
        f"{az_boom:.0f}, so HH? is {along:+.1f} m downrange: {along / 340 * 1e3:+.1f} ms later at 340 m/s "
        f"(at most {(abs(along) + 7.2) / 340 * 1e3:.0f} ms either way within the coordinates' rounding)")

    # 7. the 10 Hz peak: HNZ against HHZ, H/V
    big = [k for k in ok if det[k]["bands"][B.BAND_MAIN]["p_peak_pa"] >= HN_MIN_P]
    hn_hh, up_hh, up_hn, used = [], [], [], []
    for k in big:
        xx = det[k]
        hn = load_hn(xx["L"])
        if hn is None:
            continue
        u_hn = hn.copy().integrate()
        f, S, N = boom_spectra(xx, {"vhn": hn, "uhn": u_hn})
        hn_hh.append(ratio_by_bin(f, S["vhn"], N["vhn"], S["v"], N["v"]))
        up_hh.append(ratio_by_bin(f, S["u"], N["u"], S["p"], N["p"], np.abs(S["v"]) ** 2 > B.SPEC_SNR * N["v"]) * 1e9)
        up_hn.append(ratio_by_bin(f, S["uhn"], N["uhn"], S["p"], N["p"], np.abs(S["vhn"]) ** 2 > B.SPEC_SNR * N["vhn"]) * 1e9)
        used.append(k)
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        m_hnhh = np.nanmedian(np.array(hn_hh), axis=0) if hn_hh else None
        m_uphh = np.nanmedian(np.array(up_hh), axis=0) if up_hh else None
        m_uphn = np.nanmedian(np.array(up_hn), axis=0) if up_hn else None
        n_hn = np.sum(np.isfinite(np.array(hn_hh)), axis=0) if hn_hh else None
        hv = [hvsr(det[k]) for k in det if det[k]["L"]["kind"] == "LZ-4"]
        hv = np.array([h_ for h_ in hv if h_ is not None])
        m_hv, p16_hv, p84_hv = (np.nanmedian(hv, axis=0), np.nanpercentile(hv, 16, axis=0),
                                np.nanpercentile(hv, 84, axis=0))
    say(f"\nThe 10 Hz peak. Surface accelerometer 00.HNZ against the seismometer 01.HHZ (2.5 m down), "
        f"{len(used)} booms of at least {HN_MIN_P:g} Pa; medians by quarter-octave bin:")
    if m_hnhh is not None:
        for fx in (1.0, 2.0, 4.0, 6.7, 8.0, 9.5, 11.3, 13.5, 16.0, 19.0, 22.6):
            b = int(np.argmin(np.abs(fc - fx)))
            say(f"  {fc[b]:5.2f} Hz: HNZ/HHZ {m_hnhh[b]:.3f} (n {n_hn[b]}); |U|/|P| from HHZ {m_uphh[b]:.1f}, "
                f"from HNZ {m_uphn[b]:.1f} nm per Pa; noise H/V {m_hv[b]:.2f} ({p16_hv[b]:.2f}-{p84_hv[b]:.2f})")
    g = (fc >= 2) & (fc <= 25)
    kpk = int(np.flatnonzero(g)[np.nanargmax(m_hv[g])])
    say(f"  ambient-noise H/V ({len(hv)} launches, T0 - 340 to - 20 s): largest {m_hv[kpk]:.2f} at {fc[kpk]:.1f} Hz "
        f"over 2-25 Hz")

    with open(AUDIT_OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("# SB.CPSLO audit (tools/research/cpslo_audit.py; planning/cpslo-benchmark.md). Data: network SB "
                "(doi:10.7914/SN/SB) via EarthScope.\n" + "\n".join(LINES) + "\n")
    figure(sums, invs, fc, acc, mag, cnt, fit, m_uphh, m_uphn, m_hnhh, hn_hh, m_hv, p16_hv, p84_hv, len(used), len(ok))
    print(f"wrote {os.path.relpath(STAGES_OUT, B.ROOT)}, {os.path.relpath(AUDIT_OUT, B.ROOT)}; "
          f"requests this run: {cc.NREQ}")


def short(L):
    return B.short_name(L["name"], 20)


def figure(sums, invs, fc, acc, mag, cnt, fit, m_uphh, m_uphn, m_hnhh, hn_hh, m_hv, p16_hv, p84_hv, n_hn, n_ok):
    fs, plt = B._style()
    C = fs.COLORS
    fig, axs = plt.subplots(2, 3, figsize=(12.0, 7.2))
    (a, b, c), (d, e, g) = axs
    ff = np.logspace(np.log10(0.1), np.log10(45), 400)
    for cha, col, lab, out in (("HDF", C["pressure"], "HDF (pressure)", "DEF"),
                               ("HHZ", C["seismic"], "HHZ (seismometer, 2.5 m down)", "VEL"),
                               ("HNZ", C["teal"], "HNZ (accelerometer, surface)", "ACC")):
        resp = invs[cha][0][0][0].response
        h = resp.get_evalresp_response_for_frequencies(ff, output=out)
        a.semilogx(ff, np.abs(h) / resp.instrument_sensitivity.value, color=col, lw=1.6, label=lab)
    a.axvspan(1, 10, color=C["light"], zorder=0)
    a.set_ylim(0.0, 1.15)
    B._plain_log(a, "x", [0.1, 0.3, 1, 3, 10, 30])
    a.set_xlabel("Frequency, Hz")
    a.set_ylabel("|response| / stated sensitivity")
    a.legend(loc="lower center", fontsize=8, frameon=False)
    a.set_title("Response (shaded: 1–10 Hz)", fontsize=9.5)

    f5 = np.linspace(0.5, 20, 200)
    for cha, col in (("HDF", C["pressure"]), ("HHZ", C["seismic"])):
        resp = invs[cha][0][0][0].response
        removed = evalresp_group_delay(resp, f5, "DEF" if cha == "HDF" else "VEL")
        b.plot(f5, removed * 1e3, color=col, lw=1.6, label=f"{cha}: removed")
        b.axhline(sums[cha]["physical"][1] * 1e3, color=col, lw=1.2, ls="--",
                  label=f"{cha}: built in")
        b.axhline(sums[cha]["correction"] * 1e3, color=col, lw=1.0, ls=":",
                  label=f"{cha}: Correction")
    b.set_xlabel("Frequency, Hz")
    b.set_ylabel("Group delay, ms")
    b.set_ylim(-75, 120)
    b.legend(fontsize=7.5, frameon=False, loc="lower center", ncol=2)
    b.set_title("Group delay: built in, listed, removed", fontsize=9.5)

    gg = cnt >= 5
    ph = np.degrees(np.angle(acc))
    cons = np.where(mag > 0, np.abs(acc) / np.where(mag > 0, mag, 1), 0)
    c.scatter(fc[gg], ph[gg], s=14 + 50 * cons[gg], color=C["seismic"], zorder=3,
              label=f"−u against p, {n_ok} booms (size: consistency)")
    fl = np.linspace(0.5, 25, 600)
    wrapped = np.degrees(np.angle(np.exp(2j * np.pi * fl * fit["tau"])))
    wrapped[1:][np.abs(np.diff(wrapped)) > 180] = np.nan       # no line across the wrap
    c.plot(fl, wrapped, color=C["text"], lw=1.2, label=f"constant delay {fit['tau'] * 1e3:.0f} ms")
    c.plot(fl, np.degrees(np.arctan(fl / fit["lp_fc"])), color=C["muted"], lw=1.2, ls="--",
           label=f"low-pass on p, corner {fit['lp_fc']:.1f} Hz")
    c.axvspan(*FIT_BAND, color=C["light"], zorder=0)
    c.set_xscale("log")
    B._plain_log(c, "x", [0.5, 1, 2, 5, 10, 20])
    c.set_ylim(-180, 180)
    c.set_yticks([-180, -90, 0, 90, 180])
    c.set_xlabel("Frequency, Hz")
    c.set_ylabel("Phase of −u against p, degrees")
    c.legend(fontsize=7.2, frameon=False, loc="lower left")
    c.set_title("Phase of −u against p", fontsize=9.5)

    if m_uphh is not None:
        okb = np.isfinite(m_uphh)
        d.plot(fc[okb], m_uphh[okb], "o-", color=C["seismic"], ms=4, lw=1.6, label="from HHZ (2.5 m down)")
        okn = np.isfinite(m_uphn)
        d.plot(fc[okn], m_uphn[okn], "s--", color=C["teal"], ms=4, lw=1.4, label="from HNZ (surface)")
    d.set_xscale("log")
    d.set_yscale("log")
    B._plain_log(d, "x", [0.5, 1, 2, 5, 10, 20])
    B._plain_log(d, "y", [10, 20, 50, 100, 200])
    d.set_xlabel("Frequency, Hz")
    d.set_ylabel("|U| / |P|, nm per Pa")
    d.legend(fontsize=8, frameon=False, loc="upper left")
    d.set_title(f"|U|/|P|, {n_hn} booms ≥ {HN_MIN_P:g} Pa (medians)", fontsize=9.5)

    if m_hnhh is not None:
        for row in hn_hh:
            k = np.isfinite(row)
            e.plot(fc[k], row[k], color=C["teal"], alpha=0.3, lw=0.8)
        k = np.isfinite(m_hnhh)
        e.plot(fc[k], m_hnhh[k], color=C["teal"], lw=2.0, label="median")
    e.axhline(1.0, color=C["muted"], lw=1, ls="--")
    e.set_xscale("log")
    e.set_yscale("log")
    B._plain_log(e, "x", [0.5, 1, 2, 5, 10, 20])
    B._plain_log(e, "y", [0.5, 1, 2, 5])
    e.set_ylim(0.3, 6)
    e.set_xlabel("Frequency, Hz")
    e.set_ylabel("|V| HNZ / |V| HHZ")
    e.set_title("HNZ / HHZ at the booms", fontsize=9.5)

    k = np.isfinite(m_hv)
    g.fill_between(fc[k], p16_hv[k], p84_hv[k], color=C["seismic"], alpha=0.15, lw=0)
    g.plot(fc[k], m_hv[k], color=C["seismic"], lw=1.8)
    g.axhline(1.0, color=C["muted"], lw=1, ls="--")
    g.set_xscale("log")
    g.set_yscale("log")
    B._plain_log(g, "x", [0.5, 1, 2, 5, 10, 20])
    B._plain_log(g, "y", [0.5, 1, 2, 5])
    g.set_xlabel("Frequency, Hz")
    g.set_ylabel("H / V")
    g.set_title("Ambient-noise H/V (median, 16–84 %)", fontsize=9.5)
    for ax, letter in zip(axs.flat, "abcdef"):
        fs.panel_label(ax, letter)
    fig.tight_layout()
    B._save(fig, "cpslo-response.png", plt)


if __name__ == "__main__":
    main()
