"""Make the Launch Explorer's offline samples (Stage 1, D13).

What it does
------------
For each launch in SAMPLES it writes docs/app/data/samples/<slug>/:

- waveforms.mseed: the raw records (counts, no response removed) of the stations Stage 0
  used for that launch (tools/stage0/proof.py STATIONS), one location code per channel,
  gaps left as gaps, cut to T0 - 6 min .. T0 + 21 min (Vandenberg) or T0 + 26 min (Cape).
  The app shows T0 - 5 to T0 + 20/25 min; the extra minute lets its filters settle.
  miniSEED 2, STEIM2, 4096-byte records. (The 2019 1R records arrive as FLOAT32 holding
  whole numbers of counts; they are stored as int32 without loss.)
- stations.json: per channel its place, sensor, sensitivity and the poles and zeros of
  its response (the PolesZeros stages, as Shake's lib/response.js parseResponse reads
  them), and a "missing" list for channels with no data, with the reason.
- launch.json: the launch (Launch Library 2, or GCAT for 2019), its pad and booster
  landings (landing times from the LL2 development server's timeline, as proof.py reads
  them).
- ABOUT.txt: what the sample is, its sources and the networks (with DOIs) to cite.

and docs/app/data/samples/index.json (the list the app shows), then:

- tests/fixtures/response-check.json: for every channel and the bands 0.5-10 and 1-10 Hz,
  the RMS and peak over T0 - 4 min .. T0 + 19/24 min after (a) full response removal as
  proof.py does it and (b) dividing by the overall sensitivity (a single gain), both then
  band-passed with a causal Butterworth filter, 4 corners (ObsPy corners=4), as the browser does. The app's tests
  compare their numbers with these.
- checks the samples against tests/fixtures/samples-expected.json (the channels the
  Stage 0 report lists for each launch) and prints any difference.

Falcon Heavy STP-2 (2019): GCAT gives liftoff only to the minute, so T0 is recomputed from
the 1R pad seismometers with proof.py's onset_t0 (air-wave onset minus distance / 0.34
km/s, median over stations) and rounded to 0.1 s.

How to run
----------
Use the rocketrumble conda env (ObsPy, numpy, scipy, requests); no "conda activate"
needed (importing proof.py puts the env's Library\\bin on PATH):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/samples/make_sample.py
    ... make_sample.py --only sda-t1tl-a fh-stp-2     # some samples (index.json is rebuilt
                                                      # from the sample folders on disk)

Downloads share proof.py's cache, tools/stage0/.cache/proof/ (git-ignored). A fresh clone
without the cache makes about 100 FDSN requests (0.2 s apart; SCEDC for CI, NCEDC for BK,
EarthScope for the rest) and reads booster landing times from the LL2 development server
(never the production server). Output is deterministic: a second run rewrites the same
bytes (the dates in index.json and ABOUT.txt change only when the content does).
Network AM is never used (D5).
"""

import argparse
import datetime as _dt
import io
import json
import os
import sys
import textwrap

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools", "stage0"))

import proof  # noqa: E402  (also fixes the DLL PATH on Windows)
import numpy as np  # noqa: E402
from obspy import Stream, UTCDateTime, read, read_inventory  # noqa: E402

OUT = os.path.join(ROOT, "docs", "app", "data", "samples")
FIXTURES = os.path.join(ROOT, "tests", "fixtures")
CHECK_FILE = os.path.join(FIXTURES, "response-check.json")
EXPECTED_FILE = os.path.join(FIXTURES, "samples-expected.json")

PRE = 360.0  # s of data before T0 in a sample
POST = {"vandenberg": 1260.0, "cape": 1560.0}  # s after T0
CHECK_WIN = {"vandenberg": (-240.0, 1140.0), "cape": (-240.0, 1440.0)}  # s after T0
CHECK_BANDS = [(0.5, 10.0), (1.0, 10.0)]
PROOF_POST = {"Vandenberg": 1200.0, "Cape": 1500.0, "Cape-1R": 1500.0}  # proof.py's windows

NETWORKS = {  # planning/sensors.md, "Networks and DOIs"
    "CI": ("Southern California Seismic Network", "10.7914/SN/CI", "SCEDC"),
    "BK": ("Berkeley Digital Seismograph Network", "10.7932/BDSN", "NCEDC"),
    "SB": ("UC Santa Barbara Engineering Seismology Network", "10.7914/SN/SB", "EarthScope"),
    "IU": ("Global Seismograph Network (GSN, IRIS/USGS)", "10.7914/SN/IU", "EarthScope"),
    "N4": ("Central and Eastern US Network", "10.7914/SN/N4", "EarthScope"),
    "1R": ("Seismo Acoustic Study of Rocket Launches from KSC (2016 to 2023)",
           "10.7914/SN/1R_2018", "EarthScope"),
}

LEFT_OUT_REASON = "left out: the two records are identical and show no launch (Stage 0)"
NOT_REQUESTED = ("not in this sample: Stage 0 did not request it for 2019 (N4.060A is the far "
                 "station pair here)")
LEFT_OUT = {  # sample slug -> channels left out on purpose, with the reason (named, not dropped)
    "fh-stp-2": [("1R", "BHP7", "EHZ", LEFT_OUT_REASON), ("1R", "BHP8", "EHZ", LEFT_OUT_REASON),
                 ("N4", "656A", "BDF", NOT_REQUESTED), ("N4", "656A", "HHZ", NOT_REQUESTED)],
}

CHANNEL_NOTES = {  # (slug, channel id) -> note from the Stage 0 report
    ("crew-12", "N4.060A.32.BDF"): ("looks dead at this time: noise about 0.003 Pa, about "
                                    "100 times below IU.DWPF's (Stage 0)"),
}

SAMPLES = [
    {"slug": "sda-t1tl-a", "net": "2026-10-10T07:39:44Z", "group": "Vandenberg",
     "title": "SDA T1TL-A",
     "blurb": ("The clearest booster sonic boom: the launch rumble shows on six seismometers "
               "13 to 59 km away, and about seven minutes later the returning booster's boom "
               "is the strongest signal of all, even on the pressure sensor 75 km away.")},
    {"slug": "nrol-179", "net": "2026-06-19T08:50:45Z", "group": "Vandenberg",
     "title": "NROL-179",
     "blurb": ("The best case at Cal Poly (SB.CPSLO), 75 km away: the booster's boom shows on "
               "the pressure sensor and, at the same moment, on the seismometer beside it. "
               "That is sound in the air shaking the ground. The launch shows on the pressure "
               "sensor but not clearly on the seismometer."), 74 km away: the launch and the booster "
               "boom show on the pressure sensor and, at the same moments, on the seismometer "
               "beside it. That is sound in the air shaking the ground.")},
    {"slug": "starlink-17-45", "net": "2026-06-25T03:30:38Z", "group": "Vandenberg",
     "title": "Starlink 17-45",
     "blurb": ("The booster landed on a droneship far out at sea, so there is no sonic boom "
               "near the base: compare it with SDA T1TL-A. The launch itself shows on the "
               "five seismometers 13 to 59 km from the pad and on the pressure sensor at 75 "
               "km.")},
    {"slug": "crew-12", "net": "2026-02-13T10:15:56Z", "group": "Cape",
     "title": "Crew-12",
     "blurb": ("The launch and the booster's sonic boom reach the pressure sensor at IU.DWPF, "
               "98 km away, and the boom also reaches N4.656A at 211 km. Seismometers this "
               "far away barely show them.")},
    {"slug": "fh-stp-2", "net": "2019-06-25T06:30:00Z", "group": "Cape-1R",
     "title": "Falcon Heavy STP-2 (2019)",
     "blurb": ("In 2019 seismometers stood near the pads: textbook records of the launch and "
               "the two side boosters' sonic booms at 7 and 11 km. Pressure sensors 98 and "
               "176 km away recorded the strongest far arrivals of all the samples."),
     "landingNote": ("No landing time is known for this launch: the app assumes T0 + 7.5 min. "
                     "The booms reached the pad seismometers about 8.9 min after T0, which "
                     "suggests the side boosters landed about a minute later than that "
                     "(Stage 0).")},
    {"slug": "fh-roman", "net": "2026-08-30T11:26:04Z", "group": "Cape",
     "title": "Falcon Heavy Roman",
     "blurb": ("The launch and the side boosters' booms reach pressure sensors 98 and 206 km "
               "away, but the biggest arrivals come much later than sound straight from the "
               "pad. That sound was probably made by the rocket high up and downrange, and "
               "came either straight down or turned back by the stratosphere: the arrival "
               "times alone cannot tell which.")},
    {"slug": "artemis-ii", "net": "2026-04-01T22:35:12Z", "group": "Cape",
     "title": "Artemis II",
     "blurb": ("A big launch the far stations did not see: SLS is the most powerful rocket "
               "here, yet no station 98 to 204 km away clearly recorded it. Wind noise and "
               "the high winds of spring, which can steer sound away, are likely reasons.")},
]


# ---------------------------------------------------------------- helpers


def iso(t, decimals=0):
    """UTCDateTime -> 'YYYY-MM-DDTHH:MM:SS[.f]Z'."""
    s = t.strftime("%Y-%m-%dT%H:%M:%S")
    if decimals:
        frac = round(t.microsecond / 1e6, decimals)
        if frac >= 1:
            return iso(t + 1 - t.microsecond / 1e6, decimals)
        s += f"{frac:.{decimals}f}"[1:]
    return s + "Z"


def sig(x, n=6):
    """Round to n significant digits (stable JSON)."""
    return float(f"{x:.{n}g}")


def channel_url(net, sta, cha, t1=None, t2=None):
    """Station service, level=channel, text format: which location codes exist."""
    base = proof.CENTERS[proof.center_for(net)]
    q = f"net={net}&sta={sta}&loc=*&cha={cha}&level=channel&format=text&nodata=404"
    if t1 is not None:
        q += (f"&starttime={t1.strftime('%Y-%m-%dT%H:%M:%S')}"
              f"&endtime={t2.strftime('%Y-%m-%dT%H:%M:%S')}")
    return f"{base}/station/1/query?{q}"


def channel_epochs(net, sta, cha, t1=None, t2=None):
    raw = proof.cached_get(channel_url(net, sta, cha, t1, t2), "stations")
    out = []
    if raw:
        for line in raw.decode("utf-8").splitlines():
            if not line or line.startswith("#"):
                continue
            f = line.split("|")
            out.append({"loc": f[2], "end": f[-1][:10] if f[-1] else ""})
    return out


def pick_loc(locs):
    locs = sorted(set(locs))
    for pref in ("00", ""):
        if pref in locs:
            return pref
    return locs[0] if locs else ""


def missing_entry(net, sta, loc, cha, reason, t1, t2):
    """A "missing" entry; finds the location code from the station metadata if needed."""
    if loc == "*":
        here = channel_epochs(net, sta, cha, t1, t2)
        if here:
            loc = pick_loc(e["loc"] for e in here)
        else:
            every = channel_epochs(net, sta, cha)
            loc = pick_loc(e["loc"] for e in every)
            ends = sorted(e["end"] for e in every if e["loc"] == loc and e["end"])
            if reason.startswith("no data") and ends and ends[-1] < t1.strftime("%Y-%m-%d"):
                reason = f"no data: the station's metadata ends {ends[-1]}, before this launch"
    return {"net": net, "sta": sta, "loc": loc, "cha": cha, "reason": reason}


def fetch_channel(ev, net, sta, loc, cha):
    """Raw records and inventory, choosing the location code as proof.load_channel does.
    Returns {"st", "inv", "loc"} or {"missing": reason}."""
    t1, t2 = ev["t0"] - ev["pre"] - proof.FETCH_PAD, ev["t0"] + ev["post"] + proof.FETCH_PAD
    center = proof.center_for(net)
    raw = proof.cached_get(proof.fdsn_url("dataselect", net, sta, loc, cha, t1, t2), "waveforms")
    if not raw:
        return {"missing": f"no data: {center} returned none for this time"}
    st = read(io.BytesIO(raw)).select(channel=cha)
    if not st:
        return {"missing": f"no data: {center} returned none for this time"}
    counts = {}
    for tr in st:
        counts[tr.stats.location] = counts.get(tr.stats.location, 0) + tr.stats.npts
    best_loc = max(counts, key=lambda k: (counts[k], k in ("00", "")))
    st = st.select(location=best_loc)
    merged = st.copy().merge(method=1, fill_value=None)[0]
    if merged.stats.starttime > ev["t0"] - ev["pre"] or merged.stats.endtime < ev["t0"] + 60:
        return {"missing": "gaps: the record does not cover the launch window", "loc": best_loc}
    inv_raw = proof.cached_get(proof.fdsn_url("station", net, sta, best_loc or "--", cha, t1, t2),
                               "stations")
    if not inv_raw:
        return {"missing": "no response metadata", "loc": best_loc}
    return {"st": st, "inv": read_inventory(io.BytesIO(inv_raw)), "loc": best_loc}


def trim_raw(st, w1, w2):
    """Cut the raw records to [w1, w2]: no filling, one trace per contiguous run."""
    st = st.copy()
    st.merge(method=-1)  # joins only exactly contiguous runs and identical overlaps
    st.trim(w1, w2)
    out = Stream()
    for tr in st:
        if tr.stats.npts == 0:
            continue
        if tr.data.dtype != np.int32:
            x = np.asarray(tr.data)
            if not (np.all(np.mod(x, 1) == 0) and np.abs(x).max() < 2 ** 31):
                raise SystemExit(f"{tr.id}: samples are not whole counts; cannot store as int32")
            tr.data = x.astype(np.int32)
        out.append(tr)
    out.sort()
    return out


def natural_frequency(stages):
    """For a sensor without a name: the corner of a geophone (2 zeros at 0, 2 poles)."""
    if len(stages) == 1:
        s = stages[0]
        if len(s["zeros"]) == 2 and len(s["poles"]) == 2 and all(z == [0.0, 0.0] for z in s["zeros"]):
            p = complex(*s["poles"][0])
            return abs(p) if s["hertz"] else abs(p) / (2 * np.pi)
    return None


def channel_info(ch_inv, cha_id, t0, gap):
    net, sta, loc, cha = cha_id.split(".")
    ch = ch_inv.select(network=net, station=sta, location=loc, channel=cha, time=t0)[0][0][0]
    resp = ch.response
    sens = resp.instrument_sensitivity
    stages = []
    for s in resp.response_stages:
        if type(s).__name__ != "PolesZerosResponseStage":
            continue
        if not s.pz_transfer_function_type.startswith("LAPLACE"):
            raise SystemExit(f"{cha_id}: digital PolesZeros stage; parseResponse would misread it")
        stages.append({
            "hertz": s.pz_transfer_function_type == "LAPLACE (HERTZ)",
            "normFactor": float(s.normalization_factor),
            "zeros": [[float(complex(z).real), float(complex(z).imag)] for z in s.zeros],
            "poles": [[float(complex(p).real), float(complex(p).imag)] for p in s.poles],
        })
    sensor = ""
    if ch.sensor is not None:
        desc, model = ch.sensor.description or "", ch.sensor.model or ""
        if model and model.lower() not in desc.lower():
            # e.g. N4: description "Velocity Sensor", model "STS-2", maker "STRECKEISEN"
            sensor = " ".join(v for v in (ch.sensor.manufacturer, model) if v)
            sensor += f" ({desc.lower()})" if desc else ""
        else:
            sensor = desc
    if not sensor:
        fn = natural_frequency(stages)
        sensor = ("not named in the metadata; its poles are those of a "
                  f"{fn:.1f} Hz geophone" if fn else "not named in the metadata")
    info = {
        "net": net, "sta": sta, "loc": loc, "cha": cha,
        "lat": float(ch.latitude), "lon": float(ch.longitude),
        "elevM": float(ch.elevation), "depthM": float(ch.depth),
        "sampleRate": float(ch.sample_rate),
        "kind": "pressure" if cha[1] == "D" else "seismic",
        "sensitivity": float(sens.value), "sensitivityFreq": float(sens.frequency),
        "units": sens.input_units.upper(),
        "sensor": sensor,
        "gapFraction": gap,
        "response": {"sensitivity": float(sens.value), "sensitivityFreq": float(sens.frequency),
                     "inputUnits": sens.input_units, "stages": stages},
    }
    return info


def gap_fraction(st, w1, w2, fs):
    expected = (w2 - w1) * fs + 1
    have = sum(tr.stats.npts for tr in st)
    return round(max(0.0, 1.0 - have / expected), 4)


def write_if_changed(path, data):
    """Write bytes only when they differ (keeps file times quiet). Returns True if written."""
    if os.path.exists(path):
        with open(path, "rb") as f:
            if f.read() == data:
                return False
    with open(path, "wb") as f:
        f.write(data)
    return True


def dumps(obj):
    return (json.dumps(obj, indent=1, ensure_ascii=False) + "\n").encode("utf-8")


def wrap(text, indent="  ", hang=None):
    return textwrap.fill(text, width=90, initial_indent=indent,
                         subsequent_indent=indent if hang is None else hang,
                         break_long_words=False, break_on_hyphens=False)


def today():
    return _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%d")


# ---------------------------------------------------------------- launches


def pad_t0(ev, chans_raw):
    """T0 from the 1R pad seismometers, as proof.py's onset_t0 computes it.
    Returns (T0, note for launch.json)."""
    chans = []
    for net, sta, loc, cha in chans_raw:
        c = proof.load_channel(ev, net, sta, loc, cha)
        if c and "tr" in c:
            c["d_pad"] = proof.km(*ev["pad"], c["lat"], c["lon"])
            c["label"] = f"{sta} {cha}"
            chans.append(c)
    r = proof.onset_t0(ev, chans)
    if not r:
        raise SystemExit(f"{ev['t0']}: no onset on the 1R pad seismometers")
    t0, how = r[0], r[1]
    print(f"  onset_t0: {t0} ({how})")
    names = how.split("(")[1].split(")")[0].split(", ")
    spread = how.rsplit("spread ", 1)[1]
    off = t0 - ev["t0"]
    note = (f"GCAT gives liftoff only to the minute ({ev['t0'].strftime('%H:%M')} UTC). T0 is "
            f"taken from the 1R pad seismometers ({' and '.join(names)}): at each, the onset of "
            "the air wave minus the travel time of sound from the pad (distance / 0.34 km/s); "
            f"T0 is the median, the GCAT minute {off:+.1f} s (the stations give {spread}). The "
            "air wave builds up slowly, so T0 is good to about 5 s.")
    return t0, note


LANDING_WORDS = {"RTLS": "on land at {zone}", "ASDS": "on the droneship {zone}",
                 "EXP": "expended (no landing; {zone})"}


def landings_for(L, t0):
    """Booster landings from launches.json; touchdown times for land landings from the LL2
    development server's timeline, matched as proof.process_event does."""
    boosters = L.get("boosters") or []
    lz_idx = [i for i, b in enumerate(boosters)
              if b.get("landing_type") == "RTLS" and b.get("landing_abbrev") in proof.LANDING_ZONES]
    times = []
    if lz_idx and L["source"] == "ll2":
        times, _ = proof.ll2_landing_times(L)
    out = []
    for i, b in enumerate(boosters):
        t = None
        if i in lz_idx and times:
            k = lz_idx.index(i)
            t = iso(t0 + times[min(k, len(times) - 1)][1])
        out.append({"type": b.get("landing_type"), "zone": b.get("landing_abbrev"),
                    "lat": b.get("landing_lat"), "lon": b.get("landing_lon"), "time": t})
    return out


# ---------------------------------------------------------------- one sample


def make_sample(spec, launches):
    slug = spec["slug"]
    L = proof.find_launch(launches, spec["net"])
    site = L["site"]
    group = spec["group"]
    ev = {"t0": UTCDateTime(spec["net"]), "pre": 300.0, "post": PROOF_POST[group],
          "pad": (L["pad"]["lat"], L["pad"]["lon"])}
    print(f"\n{slug}: {L['name']}  {spec['net']}")

    # channels, as Stage 0 chose them (the first alternative with data)
    chans, missing, raw_1r = [], [], []
    t1, t2 = ev["t0"] - ev["pre"] - proof.FETCH_PAD, ev["t0"] + ev["post"] + proof.FETCH_PAD
    for alts in proof.STATIONS[group]:
        got, tried = None, []
        for net, sta, loc, cha in alts:
            assert net not in proof.EXCLUDED_NETWORKS
            r = fetch_channel(ev, net, sta, loc, cha)
            if "st" in r:
                got = (net, sta, r["loc"], cha, r)
                break
            tried.append((net, sta, r.get("loc", loc), cha, r["missing"]))
        if got:
            note = ""
            if tried:
                note = ("used instead of " + " and ".join(f"{n}.{s}.{lc}.{c}" for n, s, lc, c, _ in tried)
                        + " (gaps or no data at this time)")
            chans.append((got, note))
            if got[0] == "1R":
                raw_1r.append((got[0], got[1], got[2], got[3]))
        else:
            net, sta, loc, cha, why = tried[0]
            missing.append(missing_entry(net, sta, loc, cha, why, t1, t2))
    for net, sta, cha, reason in LEFT_OUT.get(slug, []):
        missing.append(missing_entry(net, sta, "*", cha, reason, t1, t2))

    # T0
    t0_note = None
    if L["source"] == "gcat":
        t0_est, t0_note = pad_t0(ev, raw_1r)
        t0_iso = iso(t0_est, 1)
        t0 = UTCDateTime(t0_iso)
        print(f"  T0 from the pad seismometers: {t0_iso}")
    else:
        t0, t0_iso = ev["t0"], spec["net"]
    w1, w2 = t0 - PRE, t0 + POST[site]

    # waveforms and stations.json
    st_all, infos, invs = Stream(), [], {}
    for (net, sta, loc, cha, r), note in chans:
        invs[f"{net}.{sta}.{loc}.{cha}"] = r["inv"]
        st = trim_raw(r["st"], w1, w2)
        cid = f"{net}.{sta}.{loc}.{cha}"
        fs = st[0].stats.sampling_rate
        info = channel_info(r["inv"], cid, t0, gap_fraction(st, w1, w2, fs))
        notes = []
        if info["depthM"] >= 50:
            notes.append(f"borehole sensor, {info['depthM']:.0f} m deep")
        if note:
            notes.append(note)
        if (slug, cid) in CHANNEL_NOTES:
            notes.append(CHANNEL_NOTES[(slug, cid)])
        if notes:
            info["note"] = "; ".join(notes)
        infos.append(info)
        st_all += st
        print(f"  {cid:<18} {fs:5.0f} sps  {len(st)} segment(s)  gap {100 * info['gapFraction']:.2f}%")
    for m in missing:
        print(f"  missing {m['net']}.{m['sta']}.{m['loc']}.{m['cha']}: {m['reason']}")

    d = os.path.join(OUT, slug)
    os.makedirs(d, exist_ok=True)
    buf = io.BytesIO()
    st_all.write(buf, format="MSEED", encoding="STEIM2", reclen=4096, byteorder=">")
    write_if_changed(os.path.join(d, "waveforms.mseed"), buf.getvalue())
    write_if_changed(os.path.join(d, "stations.json"), dumps({"channels": infos, "missing": missing}))

    # launch.json
    landings = landings_for(L, t0)
    launch = {
        "id": L["id"], "name": L["name"], "t0": t0_iso, "t0Precision": L.get("net_precision"),
    }
    if t0_note:
        launch["t0Note"] = t0_note
    launch.update({
        "site": site,
        "pad": {"name": L["pad"]["name"], "code": L["pad"].get("code"),
                "lat": L["pad"]["lat"], "lon": L["pad"]["lon"]},
        "vehicle": L["vehicle"], "provider": L["provider"],
        "landings": landings, "source": L["source"], "sample": slug,
        "title": spec["title"], "blurb": spec["blurb"],
    })
    if spec.get("landingNote"):
        launch["landingNote"] = spec["landingNote"]
    elif any(lg["type"] == "RTLS" and lg["time"] is None for lg in landings):
        raise SystemExit(f"{slug}: a land landing without a time needs a landingNote")
    launch["credits"] = ["gcat", "ll2"] if L["source"] == "gcat" else ["ll2"]
    write_if_changed(os.path.join(d, "launch.json"), dumps(launch))

    # ABOUT.txt
    write_about(d, spec, L, launch, infos, missing, site)
    size = sum(file_size(os.path.join(d, f)) for f in os.listdir(d))
    print(f"  {size / 1e6:.2f} MB")
    return {"slug": slug, "t0": t0, "site": site, "infos": infos, "invs": invs,
            "launch": launch}


def write_about(d, spec, L, launch, infos, missing, site):
    post = int(POST[site] / 60)
    lines = [
        f"RocketRumble offline sample: {spec['slug']}",
        "",
        wrap(f"{spec['title']}. {spec['blurb']}", ""),
        "",
        "What this is",
        "  Raw records from seismometers and pressure (infrasound) sensors around one launch,",
        "  for the Launch Explorer to use without asking the data centers. waveforms.mseed",
        "  holds counts as the data centers sent them (no instrument response removed), gaps",
        "  left as gaps, miniSEED 2 with STEIM2 compression in 4096-byte records.",
        "  stations.json gives each channel's place, sensor, sensitivity and response (poles",
        "  and zeros), and the channels with no data. launch.json describes the launch.",
    ]
    if any(i["net"] == "1R" for i in infos):
        lines += ["  The 1R records arrive as 32-bit floats holding whole numbers of counts; they",
                  "  are stored here as 32-bit integers, without loss."]
    lines += [
        "",
        "Window",
        f"  T0 - 6 min to T0 + {post} min. The app shows T0 - 5 to T0 + {post - 1} min; the extra",
        "  minute at each end lets its filters settle.",
        "",
        "Launch",
        wrap(f"{L['name']} ({L['vehicle']}, {L['provider']}), pad {L['pad']['name']}."),
        f"  Liftoff (T0): {launch['t0']}.",
    ]
    if L["source"] == "gcat":
        lines += [
            "  Launch time from GCAT (J. McDowell, planet4589.org/space/gcat), CC-BY 4.0:",
            f"  {L['net']}, to the minute.",
            wrap(launch["t0Note"]),
            "  Booster landings (zones) from The Space Devs' Launch Library 2",
            "  (thespacedevs.com), which lists this launch's landings.",
        ]
    else:
        lines += [
            "  Launch record: The Space Devs' Launch Library 2 (thespacedevs.com), launch",
            f"  {L['id']}, read from the development server",
            "  (lldev.thespacedevs.com, API 2.3.0).",
        ]
    for lg in launch["landings"]:
        where = LANDING_WORDS.get(lg["type"], lg["type"] + " {zone}").format(zone=lg["zone"] or "?")
        when = (f"touchdown {lg['time']} (LL2 timeline)" if lg["time"] else
                "touchdown time unknown")
        lines.append(f"  Booster {where}, {when}.")
    if not launch["landings"]:
        lines.append("  No booster landing.")
    if launch.get("landingNote"):
        lines.append(wrap(launch["landingNote"]))
    lines += ["", "Channels"]
    for i in infos:
        lines.append(wrap(f"{i['net']}.{i['sta']}.{i['loc']}.{i['cha']}  {i['kind']}, "
                          f"{i['sampleRate']:g} samples/s, {i['sensor']}" +
                          (f"; {i['note']}" if i.get("note") else ""), hang="      "))
    for m in missing:
        lines.append(wrap(f"{m['net']}.{m['sta']}.{m['loc']}.{m['cha']}  missing: {m['reason']}",
                          hang="      "))
    lines += ["", "Networks (please cite)"]
    for net in sorted({i["net"] for i in infos}):
        name, doi, center = NETWORKS[net]
        lines.append(wrap(f"{net}  {name}. https://doi.org/{doi}. Data from {center} "
                          f"({proof.CENTERS[center].replace('/fdsnws', '')}).", hang="      "))
    lines += ["", "Made with",
              f"  python tools/samples/make_sample.py --only {spec['slug']}"]
    body = "\n".join(lines)
    path = os.path.join(d, "ABOUT.txt")
    date = today()
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            old = f.read()
        head, _, tail = old.rpartition("\n  on ")
        if head == body:
            date = tail.strip()
    write_if_changed(path, (body + f"\n  on {date}\n").encode("utf-8"))


# ---------------------------------------------------------------- index and checks


def file_size(path):
    """Bytes as committed: text files counted with LF line ends, so a Windows checkout
    (core.autocrlf, CRLF on disk) gives the same index.json."""
    with open(path, "rb") as f:
        data = f.read()
    return len(data) if path.endswith(".mseed") else len(data.replace(b"\r\n", b"\n"))


def write_index():
    entries = []
    for spec in SAMPLES:
        d = os.path.join(OUT, spec["slug"])
        lp = os.path.join(d, "launch.json")
        if not os.path.exists(lp):
            print(f"index.json: {spec['slug']} not made yet; left out")
            continue
        with open(lp, encoding="utf-8") as f:
            launch = json.load(f)
        entries.append({"slug": spec["slug"], "title": spec["title"], "site": launch["site"],
                        "t0": launch["t0"], "name": launch["name"], "blurb": spec["blurb"],
                        "sizeBytes": sum(file_size(os.path.join(d, p)) for p in os.listdir(d))})
    path = os.path.join(OUT, "index.json")
    generated = _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
        if old.get("samples") == entries:
            generated = old.get("generated", generated)
    write_if_changed(path, dumps({"generated": generated, "samples": entries}))
    total = sum(e["sizeBytes"] for e in entries)
    print(f"\nindex.json: {len(entries)} samples, {total / 1e6:.2f} MB in all")


def response_check(res):
    """Full response removal against a single gain, per channel and band (see docstring)."""
    out = []
    st_all, t0, site = res["st"], res["t0"], res["site"]
    a, b = CHECK_WIN[site]
    for info in res["infos"]:
        cid = f"{info['net']}.{info['sta']}.{info['loc']}.{info['cha']}"
        st = st_all.select(id=cid).copy()
        st.merge(method=1, fill_value=None)
        tr = st[0]
        if np.ma.isMaskedArray(tr.data):
            x = tr.data.astype(float)
            tr.data = x.filled(np.ma.median(x))
        tr.data = tr.data.astype(float)
        tr.detrend("demean")
        tr.detrend("linear")
        tr.taper(0.05)
        inv = res["invs"][cid]
        nyq = tr.stats.sampling_rate / 2.0
        full = tr.copy()
        full.remove_response(inventory=inv, output="DEF" if info["kind"] == "pressure" else "VEL",
                             pre_filt=(0.01, 0.02, 0.8 * nyq, 0.9 * nyq), water_level=None)
        gain = tr.copy()
        gain.data = gain.data / info["sensitivity"]
        for lo, hi in CHECK_BANDS:
            vals = {}
            for name, x in (("Full", full), ("Gain", gain)):
                y = x.copy()
                y.filter("bandpass", freqmin=lo, freqmax=min(hi, 0.9 * nyq), corners=4,
                         zerophase=False)
                t = y.times() + (y.stats.starttime - t0)
                seg = y.data[(t >= a) & (t <= b)]
                vals["rms" + name] = sig(float(np.sqrt(np.mean(seg ** 2))))
                vals["peak" + name] = sig(float(np.max(np.abs(seg))))
            out.append({"sample": res["slug"], "id": cid, "band": [lo, hi],
                        "windowStart": iso(t0 + a, 1 if t0.microsecond else 0),
                        "windowEnd": iso(t0 + b, 1 if t0.microsecond else 0), **vals})
    return out


def write_check(entries_by_slug):
    old = {}
    if os.path.exists(CHECK_FILE):
        with open(CHECK_FILE, encoding="utf-8") as f:
            for e in json.load(f)["entries"]:
                old.setdefault(e["sample"], []).append(e)
    old.update(entries_by_slug)
    entries = [e for s in SAMPLES for e in old.get(s["slug"], [])]
    note = ("Made by tools/samples/make_sample.py from the samples' waveforms.mseed and "
            "stations.json responses (ObsPy). Each channel: gaps filled with the median, "
            "demean, linear detrend, 5% Hann taper. Full: ObsPy remove_response to Pa "
            "(pressure) or m/s (seismic) with pre_filt (0.01, 0.02, 0.8 x Nyquist, 0.9 x "
            "Nyquist) Hz and no water level, as tools/stage0/proof.py does. Gain: counts / "
            "the overall sensitivity (InstrumentSensitivity). Both then band-passed with "
            "ObsPy filter('bandpass', corners=4, zerophase=False): a causal Butterworth "
            "band-pass from a 4-pole low-pass prototype (scipy iirfilter N=4, second-order "
            "sections), run once forward from the start of the sample. RMS and peak (largest "
            "absolute value) over windowStart..windowEnd (T0 - 4 min to T0 + 19 min at "
            "Vandenberg, T0 + 24 min at the Cape), in Pa or m/s.")
    os.makedirs(FIXTURES, exist_ok=True)
    write_if_changed(CHECK_FILE, dumps({"note": note, "entries": entries}))
    print(f"\nresponse check: {len(entries)} entries")
    for e in entries:
        for k in ("rms", "peak"):
            full, gain = e[k + "Full"], e[k + "Gain"]
            if full and abs(gain / full - 1) > 0.10:
                print(f"  {e['sample']:<15} {e['id']:<18} {e['band'][0]:g}-{e['band'][1]:g} Hz "
                      f"{k}: gain/full = {gain / full:.3f}")


def check_expected(slugs):
    if not os.path.exists(EXPECTED_FILE):
        print("no tests/fixtures/samples-expected.json; not checked")
        return
    with open(EXPECTED_FILE, encoding="utf-8") as f:
        exp = json.load(f)
    bad = 0
    for slug in slugs:
        with open(os.path.join(OUT, slug, "stations.json"), encoding="utf-8") as f:
            s = json.load(f)
        got = {"channels": [f"{c['net']}.{c['sta']}.{c['loc']}.{c['cha']}" for c in s["channels"]],
               "missing": [f"{c['net']}.{c['sta']}.{c['loc']}.{c['cha']}" for c in s["missing"]]}
        for k in ("channels", "missing"):
            if sorted(got[k]) != sorted(exp.get(slug, {}).get(k, [])):
                bad += 1
                print(f"  {slug} {k}: expected {exp.get(slug, {}).get(k)}, got {got[k]}")
    print("samples-expected.json: " + ("all match" if not bad else f"{bad} differences"))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", nargs="*", help="sample slugs to make")
    args = ap.parse_args()
    known = [s["slug"] for s in SAMPLES]
    for s in args.only or []:
        if s not in known:
            raise SystemExit(f"unknown sample {s}; known: {', '.join(known)}")
    with open(proof.LAUNCHES, encoding="utf-8") as f:
        launches = json.load(f)["launches"]
    checks, done = {}, []
    for spec in SAMPLES:
        if args.only and spec["slug"] not in args.only:
            continue
        res = make_sample(spec, launches)
        # re-read what was written, so the check sees exactly what the browser gets
        res["st"] = read(os.path.join(OUT, spec["slug"], "waveforms.mseed"))
        checks[spec["slug"]] = response_check(res)
        done.append(spec["slug"])
    write_index()
    write_check(checks)
    check_expected(done)
    print(f"\n{proof.NREQ} requests")


if __name__ == "__main__":
    main()
