"""Make the Station Day Viewer's offline sample days (Stage 2).

What it does
------------
For each day in DAYS (channel, date, its native rate and the rate to store) it writes
docs/app/data/day-samples/<slug>/:

- waveforms.mseed: one channel for one whole UTC day (00:00:00 to 24:00:00), raw counts
  (no instrument response removed), gaps left as gaps. miniSEED 2, STEIM2, 4096-byte
  records, as the launch samples (make_sample.py). If the day's entry asks for a lower
  rate, each gap-free stretch is low-passed with a zero-phase FIR filter and decimated
  (see decimate()), then rounded to whole counts: the filter is flat in the passband, so
  the channel's sensitivity is unchanged there.
- stations.json: the channel's place, sensor, sensitivity and response (poles and zeros),
  in the same schema as the launch samples' stations.json (make_sample.channel_info), with
  sampleRate the stored rate and gapFraction over the day; "missing" is empty.
- ABOUT.txt: where the data came from, what was done to them, and the launch they show.

and docs/app/data/day-samples/index.json (the list the viewer shows). The slugs are those
of the launch samples (docs/app/data/samples/<slug>/): the viewer's ?sample=<slug> opens
the sample day of that launch, and the launch facts come from that launch.json.

It prints, per day, the size at the native rate and as stored, the gap fraction, and a
check of what the day shows (the launch and boom windows against the rest of the day).

How to run
----------
Use the rocketrumble conda env (ObsPy, numpy, scipy, requests); no "conda activate"
needed (importing proof.py puts the env's Library\\bin on PATH):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/samples/make_day_sample.py
    ... make_day_sample.py --only fh-roman      # some days (index.json is rebuilt from the
                                                # day folders on disk)

Downloads go to proof.py's cache, tools/stage0/.cache/proof/day/ (git-ignored): two
dataselect and two station requests in all (SCEDC for CI, EarthScope for IU). Output is
deterministic: a second run rewrites the same bytes (the dates in index.json and ABOUT.txt
change only when the content does). Network AM is never used (D5).
"""

import argparse
import datetime as _dt
import io
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools", "stage0"))
sys.path.insert(0, HERE)

import proof  # noqa: E402  (also fixes the DLL PATH on Windows)
import make_sample as ms  # noqa: E402  (the launch samples' helpers and schema)
import numpy as np  # noqa: E402
from obspy import Stream, Trace, UTCDateTime, read, read_inventory  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402
from scipy import signal  # noqa: E402

OUT = os.path.join(ROOT, "docs", "app", "data", "day-samples")
LAUNCH_SAMPLES = os.path.join(ROOT, "docs", "app", "data", "samples")

DAY = 86400.0  # s
FETCH_PAD = 300.0  # s fetched beyond the day on each side, so the filter's ends fall outside
ATTEN_DB = 100.0  # FIR stopband attenuation
PASS_FRACTION = 0.8  # FIR passband edge, as a fraction of the new Nyquist frequency
UNIT_WORDS = {"PA": "Pa", "M/S": "m/s"}
CHECK_BAND = {"seismic": (1.0, 10.0), "pressure": (0.5, 5.0)}  # Hz, as the apps' 'auto'

DAYS = [
    {"slug": "sda-t1tl-a", "id": "CI.LOC..HHZ", "date": "2026-10-10", "native": 100.0,
     "rate": 25.0,
     "title": "CI.LOC on Oct 10, 2026 (SDA T1TL-A)", "local": "PDT, UTC - 7 h",
     "blurb": ("A day on a seismometer 16 km from the pad. The ground shakes more by day than "
               "at night (traffic and people nearby), yet the launch rumble just after midnight "
               "local time and, seven minutes later, the returning booster's sonic boom are the "
               "strongest signals of the whole day.")},
    {"slug": "fh-roman", "id": "IU.DWPF.32.BDF", "date": "2026-08-30", "native": 40.0,
     "rate": 20.0,
     "title": "IU.DWPF pressure on Aug 30, 2026 (Falcon Heavy Roman)",
     "local": "EDT, UTC - 4 h",
     "blurb": ("A day on a pressure sensor 98 km from the launch pad, LC-39A. In the quiet "
               "morning the Falcon Heavy launch and its boosters' booms stand out. The "
               "launch's loudest sound arrives 9 to 10 minutes after liftoff, too late for "
               "sound sent from the pad along the ground. It was probably made high up and "
               "downrange, and reached the station either straight down from there or turned "
               "back by the stratosphere: the arrival time alone cannot tell which. In the "
               "afternoon, wind and most likely a thunderstorm are louder still.")},
]


# ---------------------------------------------------------------- helpers


def split_id(cid):
    net, sta, loc, cha = cid.split(".")
    return net, sta, loc, cha


def fir_for(native, q):
    """Low-pass FIR (Kaiser window) for decimating by q: flat to PASS_FRACTION of the new
    Nyquist, ATTEN_DB down at the new Nyquist. Odd length, so it is symmetric and zero-phase
    once its delay is removed (resample_poly does that). Returns (taps, passband edge Hz)."""
    nyq_new = native / q / 2.0
    f_pass = PASS_FRACTION * nyq_new
    width = (nyq_new - f_pass) / (native / 2.0)  # transition width, as a fraction of Nyquist
    n, beta = signal.kaiserord(ATTEN_DB, width)
    n |= 1
    cutoff = (f_pass + nyq_new) / 2.0
    return signal.firwin(n, cutoff, window=("kaiser", beta), fs=native), f_pass


def decimate(st, day, native, rate):
    """Each gap-free stretch alone: start on the output sample grid (whole multiples of
    1/rate from 00:00 UTC, give or take the record's sub-sample offset), low-pass with
    fir_for() run forward with its delay removed (scipy resample_poly, ends padded with a
    straight line), keep every q-th sample, round to whole counts."""
    q = int(round(native / rate))
    if abs(native / q - rate) > 1e-9:
        raise SystemExit(f"{native} samples/s cannot be decimated to {rate} by a whole factor")
    taps, _ = fir_for(native, q)
    out = Stream()
    for tr in st:
        k = int(round((tr.stats.starttime - day) * native))
        i0 = (-k) % q
        x = np.asarray(tr.data[i0:], dtype=np.float64)
        if x.size < q:
            continue
        y = signal.resample_poly(x, 1, q, window=taps, padtype="line")
        t = Trace(np.round(y).astype(np.int32))
        t.stats.network, t.stats.station = tr.stats.network, tr.stats.station
        t.stats.location, t.stats.channel = tr.stats.location, tr.stats.channel
        t.stats.sampling_rate = rate
        t.stats.starttime = tr.stats.starttime + i0 / native
        out.append(t)
    return out


def contiguous(st):
    """Records merged into one trace per gap-free stretch, as int32 counts."""
    st = st.copy()
    st.merge(method=1, fill_value=None)
    st = st.split()
    for tr in st:
        x = np.asarray(tr.data)
        if x.dtype != np.int32:
            if not (np.all(np.mod(x, 1) == 0) and np.abs(x).max() < 2 ** 31):
                raise SystemExit(f"{tr.id}: samples are not whole counts; cannot store as int32")
            tr.data = x.astype(np.int32)
    st.sort()
    return st


def cut_day(st, day, rate):
    """Samples from 00:00 to 24:00 UTC: the first at most half a sample before 00:00, the
    last more than half a sample before 24:00 (so a gap-free day has 86400 x rate samples)."""
    st = st.copy()
    st.trim(day - 0.499 / rate, day + DAY - 0.501 / rate, nearest_sample=False)
    return Stream([tr for tr in st if tr.stats.npts > 0])


def mseed_bytes(st):
    buf = io.BytesIO()
    st.write(buf, format="MSEED", encoding="STEIM2", reclen=4096, byteorder=">")
    return buf.getvalue()


def km(lat1, lon1, lat2, lon2):
    return gps2dist_azimuth(lat1, lon1, lat2, lon2)[0] / 1000.0


# ---------------------------------------------------------------- what the day shows


def band_passed(st, day, info, band):
    """Counts / sensitivity, then per gap-free stretch: demean, detrend, 30 s taper and a
    causal Butterworth band-pass with 4 corners (ObsPy corners=4), as the apps do (launch-explorer/process.js).
    Returns one array over the day with NaN in the gaps, and its rate."""
    rate = st[0].stats.sampling_rate
    n = int(round(DAY * rate))
    out = np.full(n, np.nan)
    hi = min(band[1], 0.9 * rate / 2)
    sos = signal.butter(4, [band[0], hi], btype="bandpass", fs=rate, output="sos")
    for tr in st:
        x = tr.data.astype(np.float64) / info["sensitivity"]
        x = signal.detrend(x - x.mean())
        m = min(len(x) // 2, int(30 * rate))
        if m > 1:
            w = np.hanning(2 * m)
            x[:m] *= w[:m]
            x[-m:] *= w[m:]
        y = signal.sosfilt(sos, x)
        k = int(round((tr.stats.starttime - day) * rate))
        a, b = max(0, k), min(n, k + len(y))
        out[a:b] = y[a - k:b - k]
    return out, rate


def day_check(spec, st, info, launch):
    """What the day shows, in the band the apps suggest (CHECK_BAND), against the median
    1-min RMS of the day: the peak in the 5 min after the launch marker (sound from the pad
    at 0.34 km/s) and each boom marker (landing - 40 s + distance / 0.34 km/s, decision
    D13), the loudest second between the launch marker and the first boom marker (and its
    apparent speed from the pad), the loudest minutes and the hourly RMS. Returns the lines
    for ABOUT.txt (also printed)."""
    lo, hi = CHECK_BAND[info["kind"]]
    day = UTCDateTime(spec["date"])
    y, rate = band_passed(st, day, info, (lo, hi))
    t0 = UTCDateTime(launch["t0"])
    per_min = int(60 * rate)
    with np.errstate(invalid="ignore"):
        rms_min = np.sqrt(np.nanmean(y[: 1440 * per_min].reshape(1440, per_min) ** 2, axis=1))
        hours = np.sqrt(np.nanmean(y[: 1440 * per_min].reshape(24, -1) ** 2, axis=1))
    med = float(np.nanmedian(rms_min))
    unit = "Pa" if info["kind"] == "pressure" else "m/s"
    d_pad = km(launch["pad"]["lat"], launch["pad"]["lon"], info["lat"], info["lon"])

    def at(t):
        return int(round((t - day) * rate))

    def since(i):
        return i / rate - (t0 - day)

    def peak_after(t):
        seg = np.abs(y[at(t):at(t) + int(300 * rate)])
        j = int(np.nanargmax(seg))
        return float(seg[j]), since(at(t) + j)

    lines = [f"Band-passed {lo:g}-{hi:g} Hz as the apps do (counts / sensitivity, a causal "
             "Butterworth band-pass with 4 corners, as ObsPy's corners=4). The median 1-minute RMS of the day is "
             f"{med:.3g} {unit}."]
    t_launch = t0 + d_pad / 0.34
    peak, t_peak = peak_after(t_launch)
    lines.append(f"Launch: sound straight from the pad ({d_pad:.0f} km at 0.34 km/s) is due at "
                 f"T0 + {t_launch - t0:.0f} s. Largest value in the next 5 min: {peak:.3g} "
                 f"{unit} at T0 + {t_peak:.0f} s, {peak / med:.0f} times the median.")
    booms = []
    for lg in launch["landings"]:
        if lg["type"] == "RTLS" and lg["time"]:
            d = km(lg["lat"], lg["lon"], info["lat"], info["lon"])
            booms.append((lg["zone"], UTCDateTime(lg["time"]) - 40 + d / 0.34, d))
    end = min([t for _, t, _ in booms] + [t0 + 1200])
    i0, i1 = at(t_launch - 10), at(end)
    w = int(rate)
    e = np.convolve(np.nan_to_num(y[i0:i1]) ** 2, np.ones(w) / w, "valid")
    j = int(np.argmax(e))
    t_loud = since(i0 + j + (w - 1) / 2)
    lines.append(f"Loudest second from then to T0 + {end - t0:.0f} s: at T0 + {t_loud:.0f} s, "
                 f"an apparent speed from the pad of {d_pad / t_loud:.2f} km/s.")
    for zone, t, d in booms:
        peak, t_peak = peak_after(t)
        lines.append(f"Booster boom ({zone}, {d:.0f} km): the marker (landing - 40 s + distance / "
                     f"0.34 km/s) is at T0 + {t - t0:.0f} s. Largest value in the next 5 min: "
                     f"{peak:.3g} {unit} at T0 + {t_peak:.0f} s, {peak / med:.0f} times the "
                     "median.")
    order = np.argsort(np.nan_to_num(rms_min, nan=-1))[::-1][:6]
    lines.append("Loudest minutes of the day (UTC, 1-minute RMS in times the median): " +
                 ", ".join(f"{i // 60:02d}:{i % 60:02d} ({rms_min[i] / med:.0f})" for i in order)
                 + f". Liftoff was at {t0.strftime('%H:%M')} UTC.")
    lines.append("Hourly RMS, 00 to 23 UTC, in times the median: " +
                 " ".join(f"{h / med:.1f}" for h in hours) + ".")
    for line in lines:
        print(ms.wrap(line, "  ", "    "))
    return lines


# ---------------------------------------------------------------- one day


def launch_of(slug):
    with open(os.path.join(LAUNCH_SAMPLES, slug, "launch.json"), encoding="utf-8") as f:
        return json.load(f)


def make_day(spec):
    slug, cid = spec["slug"], spec["id"]
    net, sta, loc, cha = split_id(cid)
    assert net not in proof.EXCLUDED_NETWORKS
    launch = launch_of(slug)
    day = UTCDateTime(spec["date"])
    t1, t2 = day - FETCH_PAD, day + DAY + FETCH_PAD
    center = proof.center_for(net)
    print(f"\n{slug}: {cid} on {spec['date']} ({center})")

    raw = proof.cached_get(proof.fdsn_url("dataselect", net, sta, loc or "--", cha, t1, t2), "day")
    if not raw:
        raise SystemExit(f"{cid}: {center} returned no data for {spec['date']}")
    st = read(io.BytesIO(raw)).select(id=cid)
    if not st:
        raise SystemExit(f"{cid}: no records of this channel in the answer")
    inv_raw = proof.cached_get(proof.fdsn_url("station", net, sta, loc or "--", cha, t1, t2), "day")
    if not inv_raw:
        raise SystemExit(f"{cid}: no response metadata")
    inv = read_inventory(io.BytesIO(inv_raw))

    st = contiguous(st)
    native = spec["native"]
    if any(abs(tr.stats.sampling_rate - native) > 1e-6 for tr in st):
        raise SystemExit(f"{cid}: the day is not all at {native:g} samples/s (DAYS 'native')")
    native_day = cut_day(st, day, native)
    print(f"  native {native:g} samples/s: {len(native_day)} stretch(es), "
          f"{len(mseed_bytes(native_day)) / 1e6:.2f} MB as STEIM2")

    rate = spec["rate"]
    if rate < native:
        st = decimate(st, day, native, rate)
    elif rate > native:
        raise SystemExit(f"{cid}: asked for {rate} samples/s, the channel has {native}")
    st = cut_day(st, day, rate)
    have = sum(tr.stats.npts for tr in st)
    gap = round(max(0.0, 1.0 - have / (DAY * rate)), 4)

    info = ms.channel_info(inv, cid, day + DAY / 2, gap)
    info["sampleRate"] = float(rate)
    notes = []
    if info["depthM"] >= 50:
        notes.append(f"borehole sensor, {info['depthM']:.0f} m deep")
    if rate < native:
        notes.append(f"stored at {rate:g} samples/s for this offline sample; the station records "
                     f"{native:g}")
    if notes:
        info["note"] = "; ".join(notes)

    d = os.path.join(OUT, slug)
    os.makedirs(d, exist_ok=True)
    data = mseed_bytes(st)
    ms.write_if_changed(os.path.join(d, "waveforms.mseed"), data)
    ms.write_if_changed(os.path.join(d, "stations.json"), ms.dumps({"channels": [info], "missing": []}))
    print(f"  stored {rate:g} samples/s: {len(st)} stretch(es), gap {100 * gap:.2f}%, "
          f"first sample {st[0].stats.starttime}, last {st[-1].stats.endtime}, "
          f"{len(data) / 1e6:.2f} MB")

    # re-read what was written, so the check sees what the browser gets
    check = day_check(spec, read(os.path.join(d, "waveforms.mseed")), info, launch)
    write_about(d, spec, launch, info, native, rate, check)
    size = sum(ms.file_size(os.path.join(d, f)) for f in os.listdir(d))
    print(f"  folder: {size / 1e6:.2f} MB")
    return check


def write_about(d, spec, launch, info, native, rate, check):
    cid = spec["id"]
    net = info["net"]
    name, doi, center = ms.NETWORKS[net]
    day = UTCDateTime(spec["date"])
    req = proof.fdsn_url("dataselect", info["net"], info["sta"], info["loc"] or "--", info["cha"],
                         day - FETCH_PAD, day + DAY + FETCH_PAD)
    d_pad = km(launch["pad"]["lat"], launch["pad"]["lon"], info["lat"], info["lon"])
    lines = [
        f"RocketRumble offline sample day: {spec['slug']}",
        "",
        ms.wrap(f"{spec['title']}. {spec['blurb']}", ""),
        "",
        "What this is",
        ms.wrap(f"One channel, {cid}, for the whole UTC day {spec['date']} (00:00:00 to "
                "24:00:00 UTC), for the Station Day Viewer to use without asking the data "
                "centers. waveforms.mseed holds counts (no instrument response removed), gaps "
                "left as gaps, miniSEED 2 with STEIM2 compression in 4096-byte records. "
                "stations.json gives the channel's place, sensor, sensitivity and response "
                "(poles and zeros), in the same form as the launch samples."),
        "",
        "Channel",
        ms.wrap(f"{cid}  {info['kind']}, {info['sensor']}, at {info['lat']:.4f}, "
                f"{info['lon']:.4f}, {d_pad:.0f} km from the pad. Sensitivity "
                f"{info['sensitivity']:.6g} counts per {UNIT_WORDS.get(info['units'], info['units'])} at "
                f"{info['sensitivityFreq']:g} Hz. Gaps: {100 * info['gapFraction']:.2f}% of "
                "the day.", hang="      "),
        ms.wrap(f"Local time on this day is {spec['local']}."),
        "",
        "Data",
        ms.wrap(f"From {center} ({proof.CENTERS[center].replace('/fdsnws', '')}), FDSN "
                "dataselect and station (level=response) services, requested "
                f"{FETCH_PAD / 60:.0f} min beyond each end of the day:"),
        f"  {req}",
    ]
    if rate < native:
        q = int(round(native / rate))
        taps, f_pass = fir_for(native, q)
        lines += [
            "",
            "Decimation",
            ms.wrap(f"The station records {native:g} samples/s; this file stores {rate:g} "
                    f"(one sample in {q}), to keep the file small. Before decimating, each "
                    "gap-free stretch was low-pass filtered with a linear-phase FIR filter "
                    f"(Kaiser window, {len(taps)} taps, scipy firwin): flat to {f_pass:g} Hz, "
                    f"at least {ATTEN_DB:.0f} dB down from {rate / 2:g} Hz (the new Nyquist "
                    "frequency). It was run with its delay removed (scipy resample_poly), so "
                    "arrivals are not shifted, and the result rounded to whole counts. The "
                    "sensitivity is unchanged below "
                    f"{f_pass:g} Hz, so any band that stays below {f_pass:g} Hz is kept as "
                    "recorded (the suggested bands are 1-10 Hz, and 0.5-5 Hz for pressure at "
                    f"the Cape); above {f_pass:g} Hz the filter cuts in. Made with ObsPy and "
                    "scipy."),
        ]
    lands = [lg for lg in launch["landings"] if lg["type"] == "RTLS" and lg["time"]]
    lines += [
        "",
        "Launch on this day",
        ms.wrap(f"{launch['name']} ({launch['vehicle']}, {launch['provider']}), pad "
                f"{launch['pad']['name']}, liftoff (T0) {launch['t0']}."),
    ]
    for lg in lands:
        dz = km(lg["lat"], lg["lon"], info["lat"], info["lon"])
        lines.append(ms.wrap(f"Booster landing at {lg['zone']}, touchdown {lg['time']}, "
                             f"{dz:.0f} km from this station."))
    lines += [
        ms.wrap("Launch record: The Space Devs' Launch Library 2 (thespacedevs.com), as in "
                f"the launch sample docs/app/data/samples/{spec['slug']}/launch.json."),
        "",
        "What the day shows",
    ] + [ms.wrap(x, "  ", "    ") for x in check] + [
        "",
        "Network (please cite)",
        ms.wrap(f"{net}  {name}. https://doi.org/{doi}. Data from {center} "
                f"({proof.CENTERS[center].replace('/fdsnws', '')}).", hang="      "),
        "",
        "Made with",
        f"  python tools/samples/make_day_sample.py --only {spec['slug']}",
    ]
    body = "\n".join(lines)
    path = os.path.join(d, "ABOUT.txt")
    date = ms.today()
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            old = f.read()
        head, _, tail = old.rpartition("\n  on ")
        if head == body:
            date = tail.strip()
    ms.write_if_changed(path, (body + f"\n  on {date}\n").encode("utf-8"))


# ---------------------------------------------------------------- index


def write_index():
    entries = []
    for spec in DAYS:
        d = os.path.join(OUT, spec["slug"])
        sp = os.path.join(d, "stations.json")
        if not os.path.exists(sp):
            print(f"index.json: {spec['slug']} not made yet; left out")
            continue
        with open(sp, encoding="utf-8") as f:
            ch = json.load(f)["channels"][0]
        launch = launch_of(spec["slug"])
        entries.append({
            "slug": spec["slug"], "title": spec["title"], "station": spec["id"],
            "net": ch["net"], "sta": ch["sta"], "loc": ch["loc"], "cha": ch["cha"],
            "date": spec["date"], "site": launch["site"], "launch": spec["slug"],
            "blurb": spec["blurb"],
            "sizeBytes": sum(ms.file_size(os.path.join(d, p)) for p in os.listdir(d)),
            "sampleRate": ch["sampleRate"],
            "decimatedFrom": spec["native"] if ch["sampleRate"] < spec["native"] else None,
        })
    path = os.path.join(OUT, "index.json")
    generated = _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
        if old.get("samples") == entries:
            generated = old.get("generated", generated)
    ms.write_if_changed(path, ms.dumps({"generated": generated, "samples": entries}))
    total = sum(e["sizeBytes"] for e in entries)
    print(f"\nindex.json: {len(entries)} days, {total / 1e6:.2f} MB in all")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", nargs="*", help="day slugs to make")
    args = ap.parse_args()
    known = [s["slug"] for s in DAYS]
    for s in args.only or []:
        if s not in known:
            raise SystemExit(f"unknown day {s}; known: {', '.join(known)}")
    for spec in DAYS:
        if args.only and spec["slug"] not in args.only:
            continue
        make_day(spec)
    write_index()
    print(f"\n{proof.NREQ} requests")


if __name__ == "__main__":
    main()
