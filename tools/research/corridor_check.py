"""Corridor check: which seismometers between Santa Maria and Oxnard have data at the
fall 2026 Vandenberg launches, and which saw the LZ-4 flyback booms (research track, D11).

What it does
------------
1. Stations. Queries the FDSN station services (format=text, level=channel) for velocity
   channels HH?, BH? and EH? in the box 34.0-35.1 N, 118.9-120.8 W with an epoch in the
   season (2026-09-01 to 2026-11-30): SCEDC for CI, NCEDC for PG, BK and NC, EarthScope for
   every other network. Networks are taken from their home center only (D2). Raspberry
   Shake (AM) and EarthScope's synthetic network SY are dropped. A station that EarthScope
   lists but its home center does not (stale copy) is dropped and noted. One more
   EarthScope query lists the other networks in the box (no velocity channel), and one
   gets SB.CPSLO (pressure and seismic, just north of the box) for the map.
   For each station: coordinates, channels, whether it was operating on 2026-09-01, and
   the distances to SLC-4E and LZ-4. The vertical channel used is HHZ, else EHZ, else BHZ.
2. Launches. Every Vandenberg launch in tools/stage0/data/launches.json from 2026-09-01:
   19 Falcon 9 (3 with the booster landing at LZ-4) and 2 missile tests from GCAT
   (liftoff to the minute only).
3. Availability service (cross-check). One request each to SCEDC (all CI stations) and
   NCEDC (PG): the archived time spans for Sep-Nov 2026; one more to NCEDC for the PG
   stations' extent since 2024 (when they last sent data). EarthScope's service is retired.
   SCEDC's index ended on 2026-09-28 when this was run (it answered with an empty table for
   later dates although the data were there), so it cannot decide October and November.
4. Data check (decides the grid). For each launch and data center, one POST to the
   dataselect service for T0 - 6 min to T0 + 21 min of every station's vertical channel.
   Coverage of T0 - 5 min to T0 + 20 min decides each cell:
   yes (at most 1 s missing), gap (some data), no (none), flat (data, but constant).
   Where the main channel is not "yes", a second POST tries the station's other vertical
   channels (BHZ for broadbands) and the better answer is kept.
   Also per cell: the background noise, RMS of 1-10 Hz over the 3 min before T0, in nm/s
   (counts divided by the channel's scalar sensitivity; approximate, no full response).
   A station has data for "most" launches when the data are complete at >= 16 of the 19
   Falcon 9 launches; "usable" also needs the flyback boom seen at >= 2 LZ-4 launches.
5. Booms at the LZ-4 launches. Booster landing time from the LL2 development server's
   timeline (lldev.thespacedevs.com; never the production server, D8). On the data from
   step 4, band-pass 1-10 Hz and compute, as in tools/stage0/proof.py:
   - noise = RMS of T0 - 180 s to T0;
   - boom: SNR10 = largest 10 s RMS in landing - 40 s + d_LZ / 0.34 km/s, +-60 s, over
     the noise RMS; also the time of that 10 s window against the prediction;
   - ascent rumble: SNR10 in T0 + d_pad / 0.35 - 10 s to T0 + d_pad / 0.18 + 60 s, cut
     where the boom window starts;
   - control: SNR10 in a 120 s stretch of noise only (T0 - 300 s to T0 - 180 s). It shows
     how spiky the background is: a boom SNR10 near the control value means nothing.
   "Seen" (automatic) = SNR10 >= 3 and at least twice the control. Then by eye: the
   script draws, per LZ-4 launch, a record section and a plot aligned on the predicted
   boom (in noise units) in .cache/figures/ (not for the repo). Where the eye differs
   from the rule, BOOM_EYE records the verdict and why; boom_seen is the final verdict.
   No ascent-boom timing for the droneship launches: that needs trajectories.
6. Writes tools/research/data/corridor-availability.json (with the pilot short list,
   PILOT, a judgment from these results) and Markdown tables for planning/corridor-check.md
   in .cache/tables.md.

The map (planning/img/research/corridor-map.png) is drawn by corridor_map.py from the JSON.

How to run
----------
Use the rocketrumble conda env (ObsPy, numpy, scipy, matplotlib, requests):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/corridor_check.py
    ... corridor_check.py --offline     # no requests: rebuild everything from the cache
    ... corridor_check.py --refresh     # fetch everything again
    ... corridor_check.py --no-figures  # skip the record sections

Request budget: about 500 for the whole job (0.2 s between requests). A full run from an
empty cache makes about 85 requests (5 station, 3 availability, 63 dataselect POSTs plus
about 12 follow-up POSTs, 3 LL2) and downloads about 250 MB of miniSEED (the CI POSTs are
about 10 MB each); it takes about 15 minutes. On 2026-11-30 the script made 82 requests
(96 in all, with the first probes and the map's 3 downloads; about 270 MB). Downloads are cached in
tools/research/.cache/ (git-ignored); every request sent is logged in
.cache/requests.log. With --offline anything missing from the cache is reported as
"not checked".

No Raspberry Shake data (network AM, D5). Requests carry no personal details.
"""

import argparse
import hashlib
import io
import json
import os
import sys
import time
import urllib.parse
from collections import Counter, defaultdict
from datetime import datetime, timezone

if os.name == "nt":
    # Run without "conda activate": let scipy find its DLLs (as in tools/stage0/proof.py).
    _libbin = os.path.join(sys.prefix, "Library", "bin")
    if os.path.isdir(_libbin) and _libbin not in os.environ.get("PATH", ""):
        os.environ["PATH"] = _libbin + os.pathsep + os.environ.get("PATH", "")
        os.add_dll_directory(_libbin)

import numpy as np  # noqa: E402
import requests  # noqa: E402
from obspy import UTCDateTime, read  # noqa: E402
from obspy.geodetics import gps2dist_azimuth  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(HERE, ".cache")
HTTP_CACHE = os.path.join(CACHE, "http")
FIGS = os.path.join(CACHE, "figures")
LOG = os.path.join(CACHE, "requests.log")
OUT = os.path.join(HERE, "data", "corridor-availability.json")
LAUNCHES = os.path.join(ROOT, "tools", "stage0", "data", "launches.json")

UA = "RocketRumble-research-corridor/1.0 (python requests)"
SLEEP = 0.2
CENTERS = {
    "SCEDC": "https://service.scedc.caltech.edu/fdsnws",
    "NCEDC": "https://service.ncedc.org/fdsnws",
    "EarthScope": "https://service.earthscope.org/fdsnws",
}
HOME = {"CI": "SCEDC", "PG": "NCEDC", "BK": "NCEDC", "NC": "NCEDC", "CE": "NCEDC"}
EXCLUDED = {"AM": "Raspberry Shake (D5)", "SY": "synthetic seismograms (EarthScope)"}
LL2_DEV = "https://lldev.thespacedevs.com/2.3.0/launches/{id}/?mode=detailed"

BOX = {"minlatitude": 34.0, "maxlatitude": 35.1, "minlongitude": -120.8, "maxlongitude": -118.9}
SEASON = ("2026-09-01T00:00:00", "2026-11-30T23:59:59")
SEP1 = "2026-09-01T00:00:00"
VEL_CHANNELS = "HH?,BH?,EH?"
Z_PREF = ("HHZ", "EHZ", "BHZ")
SLC4E = (34.632, -120.611)
LZ4 = (34.632994, -120.615193)  # LL2 landing location, as in proof.py

PRE, POST = 300.0, 1200.0     # checked window: T0 - 5 min to T0 + 20 min
PAD = 60.0                    # fetched beyond it on each side (filter edges)
BAND = (1.0, 10.0)            # Hz
NOISE = (-180.0, 0.0)         # s after T0
CONTROL = (-300.0, -180.0)    # noise-only stretch for the control SNR10
BOOM_SPEED = 0.34             # km/s
BOOM_LEAD = 40.0              # s: the boom leaves LZ-4 about 40 s before LL2's landing time
BOOM_HALF = 60.0              # s: half-width of the boom window
SEEN_SNR10 = 3.0
MOST = 16                     # "data for most launches": full data at >= 16 of the 19 Falcon 9

# Boom verdicts by eye (record sections and aligned plots in .cache/figures/, 2026-11-30),
# where they differ from the automatic rule. Key: (launch key, station).
BOOM_EYE = {
    ("2026-10-01T1832", "CI.LCP"): (True, "clear impulse at 8.7 min; a local event at T0 - 1.5 min "
                                          "inflates the noise RMS, so SNR10 is only 2.0"),
    ("2026-10-01T1832", "CI.SMW"): (True, "clear impulse 22 s after the prediction; the control is "
                                          "high (burst at T0 - 5 min)"),
    ("2026-10-01T1832", "CI.QLC"): (True, "clear impulse 70 s after the prediction, just outside "
                                          "the window"),
    ("2026-10-01T1832", "CI.STC"): (False, "the spike is 60 s before the boom at its neighbors "
                                           "(MPI, ABL, LMY)"),
    ("2026-10-10T0739", "CI.SES"): (False, "nothing at the boom time; SNR10 comes from unrelated bursts"),
    ("2026-10-10T0739", "CI.LVY"): (True, "weak burst at the same time as at CHI and LMY; the control "
                                          "is high"),
    ("2026-10-10T0739", "CI.CLO"): (True, "weak burst at the same time as at GDF and CVW"),
    ("2026-11-22T1223", "CI.MOP"): (False, "SNR10 comes from a later arrival (+55 s, about 15.8 min "
                                           "after T0, also at GDF, CVW, FMO, CHK); the boom itself is "
                                           "not clear"),
}

# Pilot short list (judgment, from the grid, the boom results and the noise levels): full
# data at every or nearly every fall launch, the flyback boom seen at the LZ-4 launches,
# low noise, spread from the pad to Ventura County. label_offset: map label position (m).
PILOT = [
    ("CI.GATR", "10 km SW of Lompoc; boom SNR10 300 to 460", [-4000, -4500]),
    ("CI.LOC", "6 km N of Lompoc", [3500, 3500]),
    ("SB.VAFB1", "north Vandenberg; quieter than VAFB2, no gaps", [5000, 1500]),
    ("CI.NJQ", "8 km SW of Solvang", [3500, -4500]),
    ("CI.SMW", "7 km N of Santa Maria; quiet", [4000, 3000]),
    ("CI.FIG", "Figueroa Mountain, 20 km NE of Solvang; quiet", [3500, 3500]),
    ("CI.HHL", "20 km N of Santa Barbara", [3000, 4000]),
    ("CI.CRY", "20 km S of New Cuyama; quiet", [3500, 3000]),
    ("CI.RYS", "Ventura County, 24 km NW of Ojai; quiet", [3500, 3500]),
    ("CI.WGR", "Ventura County, 7 km N of Ojai; the quietest there; missed the daytime boom",
     [-3500, 4000]),
    ("CI.GDF", "Ventura County, 9 km N of Fillmore; quiet", [3500, 3500]),
]

SESSION = requests.Session()
SESSION.headers["User-Agent"] = UA
OFFLINE = False
REFRESH = False
NREQ = 0
FETCHED = []  # fetch times (UTC) of the dataselect answers used


# ---------------------------------------------------------------------------- HTTP

class Missing(Exception):
    """--offline and the answer is not in the cache."""


def _key(url, body):
    return os.path.join(HTTP_CACHE, hashlib.sha1((url + "\n" + (body or "")).encode()).hexdigest()[:20])


def fetch(url, body=None, timeout=300):
    """GET (POST when body is given) with a disk cache. Returns (status, bytes): 200 with
    data, or 204/404 with b"" for no data. Other failures raise RuntimeError."""
    global NREQ
    os.makedirs(HTTP_CACHE, exist_ok=True)
    path = _key(url, body)
    if not REFRESH and os.path.exists(path + ".json"):
        with open(path + ".json", encoding="utf-8") as f:
            meta = json.load(f)
        data = b""
        if os.path.exists(path):
            with open(path, "rb") as f:
                data = f.read()
        return meta["status"], data
    if OFFLINE:
        raise Missing(url)
    last = None
    for attempt in range(3):
        try:
            if body is None:
                r = SESSION.get(url, timeout=timeout)
            else:
                r = SESSION.post(url, data=body.encode(), timeout=timeout)
            NREQ += 1
            _log(url, body, r.status_code, len(r.content))
            time.sleep(SLEEP)
        except requests.RequestException as e:
            last = str(e)
            print(f"    request failed ({e}); retrying", file=sys.stderr)
            time.sleep(3 + 5 * attempt)
            continue
        if r.status_code in (429, 500, 502, 503, 504):
            last = f"HTTP {r.status_code}"
            time.sleep(3 + 5 * attempt)
            continue
        if r.status_code in (200, 204, 404):
            data = r.content if r.status_code == 200 else b""
            with open(path, "wb") as f:
                f.write(data)
            with open(path + ".json", "w", encoding="utf-8") as f:
                json.dump({"url": url, "post": body, "status": r.status_code,
                           "fetched_utc": now_iso()}, f, indent=1)
            return r.status_code, data
        last = f"HTTP {r.status_code}: {r.text[:300]}"
        break
    raise RuntimeError(f"failed: {url} ({last})")


def fetched_at(url, body=None):
    p = _key(url, body) + ".json"
    if os.path.exists(p):
        with open(p, encoding="utf-8") as f:
            return json.load(f).get("fetched_utc")
    return None


def _log(url, body, status, size):
    os.makedirs(CACHE, exist_ok=True)
    lines = 0 if body is None else len([x for x in body.splitlines() if x.strip()])
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(f"{now_iso()}\t{'POST' if body else 'GET'}\t{status}\t{size}\t{url}\t{lines}\n")


def logged_requests():
    if not os.path.exists(LOG):
        return 0
    with open(LOG, encoding="utf-8") as f:
        return sum(1 for line in f if line.strip())


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def station_query(center, **params):
    url = CENTERS[center] + "/station/1/query?" + urllib.parse.urlencode(params, safe="?,*")
    status, data = fetch(url)
    rows = []
    for line in data.decode("utf-8", "replace").splitlines():
        if line.strip() and not line.startswith("#"):
            rows.append([x.strip() for x in line.split("|")])
    return url, rows


# ---------------------------------------------------------------------------- helpers

def km(a, b):
    return gps2dist_azimuth(a[0], a[1], b[0], b[1])[0] / 1000.0


def fnum(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return None


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)))) if len(x) else float("nan")


def short_name(name):
    n = name.split("|", 1)[-1].strip()
    for a, b in (("Starlink Group ", "Starlink "), (" (Dedicated SSO Rideshare)", ""),
                 ("SDA Tranche 1 Transport Layer A", "SDA T1TL-A")):
        n = n.replace(a, b)
    return n


# ---------------------------------------------------------------------------- 1. stations

def get_stations():
    """Velocity stations in the box with an epoch in the season, from their home center."""
    season = {"starttime": SEASON[0], "endtime": SEASON[1]}
    common = dict(sta="*", loc="*", cha=VEL_CHANNELS, level="channel", format="text", **BOX, **season)
    queries = {}
    rows_by_center = {}
    queries["SCEDC"], rows_by_center["SCEDC"] = station_query("SCEDC", net="CI", **common)
    queries["NCEDC"], rows_by_center["NCEDC"] = station_query("NCEDC", net="PG,BK,NC", **common)
    queries["EarthScope"], rows_by_center["EarthScope"] = station_query("EarthScope", net="*", **common)

    chans = defaultdict(list)  # (net, sta) -> rows
    listed = defaultdict(set)  # (net, sta) -> centers listing it
    for center, rows in rows_by_center.items():
        for r in rows:
            net = r[0]
            listed[(net, r[1])].add(center)
            if net in EXCLUDED or HOME.get(net, "EarthScope") != center:
                continue
            chans[(net, r[1])].append({
                "loc": r[2], "cha": r[3], "lat": fnum(r[4]), "lon": fnum(r[5]),
                "elev": fnum(r[6]), "sensor": r[10], "scale": fnum(r[11]),
                "scale_freq": fnum(r[12]), "scale_units": r[13], "sps": fnum(r[14]),
                "start": r[15][:19], "end": (r[16][:19] or None)})
    dropped = []
    for (net, sta), centers in sorted(listed.items()):
        if net in EXCLUDED:
            dropped.append({"station": f"{net}.{sta}", "reason": EXCLUDED[net]})
        elif (net, sta) not in chans:
            home = HOME.get(net, "EarthScope")
            dropped.append({"station": f"{net}.{sta}",
                            "reason": f"listed by {', '.join(sorted(centers))} but not by its "
                                      f"home center {home} for the season (stale copy)"})
    stations = []
    for (net, sta), rows in sorted(chans.items()):
        zs = [r for r in rows if r["cha"].endswith("Z")]
        by_cha = {}
        for c in Z_PREF:
            cand = [r for r in zs if r["cha"] == c]
            if cand:  # latest epoch; location "" or "00" first
                cand.sort(key=lambda r: (r["start"], r["loc"] in ("", "00", "01")))
                by_cha[c] = cand[-1]
        if not by_cha:
            continue
        main = by_cha[next(c for c in Z_PREF if c in by_cha)]
        on_sep1 = any(r["start"] <= SEP1 and (r["end"] is None or r["end"] > SEP1) for r in zs)
        pos = (main["lat"], main["lon"])
        stations.append({
            "id": f"{net}.{sta}", "net": net, "sta": sta, "center": HOME.get(net, "EarthScope"),
            "lat": main["lat"], "lon": main["lon"], "elev_m": main["elev"],
            "channels": sorted({r["cha"] for r in rows}),
            "z_channels": [{"loc": r["loc"], "cha": c, "sps": r["sps"], "scale": r["scale"],
                            "scale_units": r["scale_units"]} for c, r in by_cha.items()],
            "main": {"loc": main["loc"], "cha": main["cha"], "sps": main["sps"],
                     "sensor": main["sensor"], "scale": main["scale"],
                     "scale_units": main["scale_units"]},
            "operating_2026_09_01": on_sep1,
            "epoch_start": min(r["start"] for r in zs),
            "km_slc4e": round(km(SLC4E, pos), 1), "km_lz4": round(km(LZ4, pos), 1),
        })
    stations.sort(key=lambda s: s["km_slc4e"])

    # Other networks in the box (any channel), to say what was left out and why
    url_all, rows_all = station_query("EarthScope", net="*", sta="*", level="station", format="text",
                                      **BOX, **season)
    others = Counter(r[0] for r in rows_all if (r[0], r[1]) not in chans)
    # SB.CPSLO: co-located pressure and seismic sensor just north of the box (for the map)
    url_cp, rows_cp = station_query("EarthScope", net="SB", sta="CPSLO", loc="*", cha="HDF,HHZ",
                                    level="channel", format="text", **season)
    cp = rows_cp[0] if rows_cp else None
    ref = []
    if cp:
        p = (fnum(cp[4]), fnum(cp[5]))
        ref.append({"id": "SB.CPSLO", "lat": p[0], "lon": p[1],
                    "channels": sorted({r[2] + "." + r[3] for r in rows_cp}),
                    "km_slc4e": round(km(SLC4E, p), 1), "km_lz4": round(km(LZ4, p), 1),
                    "note": "infrasound (HDF) and seismometer (HHZ) together; just north of the box"})
    queries["EarthScope (all networks, station level)"] = url_all
    queries["EarthScope (SB.CPSLO)"] = url_cp
    return stations, dropped, dict(others), ref, queries


# ---------------------------------------------------------------------------- 2. launches

def get_launches():
    with open(LAUNCHES, encoding="utf-8") as f:
        data = json.load(f)
    out = []
    for L in data["launches"]:
        if L.get("site") != "vandenberg" or L["net"] < "2026-09-01":
            continue
        boosters = L.get("boosters") or []
        rtls = [b for b in boosters if b.get("landing_type") == "RTLS"]
        landing = (rtls[0].get("landing_abbrev") if rtls else
                   ("droneship" if any(b.get("landing_type") == "ASDS" for b in boosters) else None))
        sn = short_name(L["name"])
        falcon = "Falcon 9" in L["name"]
        mmdd = L["net"][5:10]
        out.append({
            "key": L["net"][:16].replace(":", ""), "label": f"{mmdd} {sn}",
            "short": mmdd if falcon else f"{mmdd} {sn.split()[0]}",
            "name": L["name"], "t0": L["net"], "t0_precision": L.get("net_precision"),
            "source": "LL2" if L.get("source") == "ll2" else "GCAT",
            "ll2_id": L["id"] if L.get("source") == "ll2" else None,
            "pad": L["pad"]["code"], "pad_lat": L["pad"]["lat"], "pad_lon": L["pad"]["lon"],
            "vehicle": L.get("vehicle"), "kind": L.get("kind") or "orbital",
            "landing": landing,
        })
    return out


# ---------------------------------------------------------------------------- 3. availability service

def merge_spans(spans, tol=0.5):
    spans = sorted(spans)
    out = []
    for a, b in spans:
        if out and a - out[-1][1] <= tol:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out


def get_availability(stations):
    """{(net, sta): {"spans": [[t1, t2], ...] (UTCDateTime timestamps), "latest": iso}} per
    center that runs the service, plus the request URLs."""
    res, urls = {}, {}
    for center in ("SCEDC", "NCEDC"):
        sel = [s for s in stations if s["center"] == center]
        if not sel:
            continue
        params = {"net": ",".join(sorted({s["net"] for s in sel})),
                  "sta": ",".join(s["sta"] for s in sel),
                  "cha": ",".join(sorted({s["main"]["cha"] for s in sel})),
                  "start": "2026-09-01T00:00:00", "end": "2026-12-01T00:00:00", "format": "text"}
        if center == "SCEDC":
            params["loc"] = "*"
        url = CENTERS[center] + "/availability/1/query?" + urllib.parse.urlencode(params, safe="*,")
        urls[center] = url
        try:
            status, data = fetch(url)
        except (Missing, RuntimeError) as e:
            print(f"  availability {center}: {e}", file=sys.stderr)
            continue
        latest = None
        spans = defaultdict(list)
        mains = {(s["net"], s["sta"]): s["main"]["cha"] for s in sel}
        for line in data.decode("utf-8", "replace").splitlines():
            if not line.strip() or line.startswith("#"):
                continue
            tok = line.split()
            times = [t for t in tok if len(t) >= 19 and t[4] == "-" and "T" in t]
            if len(times) < 2 or (tok[0], tok[1]) not in mains or tok[3] != mains[(tok[0], tok[1])]:
                continue
            a, b = UTCDateTime(times[0]).timestamp, UTCDateTime(times[1]).timestamp
            spans[(tok[0], tok[1])].append((a, b))
            latest = max(latest or b, b)
        for s in sel:
            k = (s["net"], s["sta"])
            res[k] = {"spans": merge_spans(spans.get(k, []), tol=0.6)}
        res[("_latest", center)] = str(UTCDateTime(latest))[:19] if latest else None
        if center == "NCEDC":
            # when did each station last send data? (extent since 2024)
            q = {k: v for k, v in params.items() if k not in ("start", "end")}
            q.update(start="2024-01-01T00:00:00", end="2026-12-01T00:00:00")
            url2 = CENTERS[center] + "/availability/1/extent?" + urllib.parse.urlencode(q, safe="*,")
            urls[center + " extent since 2024"] = url2
            try:
                status2, data2 = fetch(url2)
                for line in data2.decode("utf-8", "replace").splitlines():
                    tok = line.split()
                    times = [t for t in tok if len(t) >= 19 and t[4] == "-" and "T" in t]
                    if line.startswith("#") or len(times) < 2:
                        continue
                    k = (tok[0], tok[1])
                    if k in res:
                        res[k]["extent_since_2024"] = [times[0][:19], times[1][:19]]
            except (Missing, RuntimeError) as e:
                print(f"  availability extent {center}: {e}", file=sys.stderr)
    return res, urls


def avail_cell(av, k, t0):
    """yes / gap / no for T0 - 5 to T0 + 20 min from availability spans."""
    w1, w2 = t0.timestamp - PRE, t0.timestamp + POST
    cov = sum(max(0.0, min(b, w2) - max(a, w1)) for a, b in av[k]["spans"])
    miss = (w2 - w1) - cov
    return "yes" if miss <= 1.0 else ("gap" if cov > 0 else "no")


# ---------------------------------------------------------------------------- 4. data check

def ds_body(sel, t1, t2, which):
    """POST body for dataselect: one line per station (which: 'main' or a channel code)."""
    lines = []
    for s, cha in sel:
        loc = s["main"]["loc"] if cha == s["main"]["cha"] else next(
            z["loc"] for z in s["z_channels"] if z["cha"] == cha)
        lines.append(f"{s['net']} {s['sta']} {loc or '--'} {cha} {t1} {t2}")
    return "\n".join(lines) + "\n"


def coverage(st, w1, w2):
    """Union of trace spans inside [w1, w2]: (covered s, list of holes > 1 s)."""
    spans = merge_spans([(tr.stats.starttime.timestamp,
                          tr.stats.endtime.timestamp + tr.stats.delta) for tr in st], tol=0.6)
    cov, holes, cur = 0.0, [], w1
    for a, b in spans:
        a2, b2 = max(a, w1), min(b, w2)
        if b2 <= a2:
            continue
        if a2 - cur > 1.0:
            holes.append((cur, a2))
        cov += b2 - a2
        cur = max(cur, b2)
    if w2 - cur > 1.0:
        holes.append((cur, w2))
    return cov, holes


def prep_trace(st, t0):
    """Merged trace with gaps filled by the median, demeaned, detrended, tapered."""
    st = st.copy()
    st.merge(method=1, fill_value=None)
    tr = st[0]
    x = tr.data
    if np.ma.isMaskedArray(x):
        x = x.astype(float).filled(float(np.ma.median(x)))
    tr.data = np.asarray(x, dtype=float)
    tr.detrend("demean")
    tr.detrend("linear")
    tr.taper(0.03)
    return tr


def band(tr):
    out = tr.copy()
    nyq = out.stats.sampling_rate / 2.0
    out.filter("bandpass", freqmin=BAND[0], freqmax=min(BAND[1], 0.9 * nyq), corners=4,
               zerophase=True)
    return out


def snr10(tr, t0, w, noise_rms):
    """(SNR10, time after T0 of the centre of the largest 10 s RMS) in window w."""
    t = tr.times() + (tr.stats.starttime - t0)
    seg = tr.data[(t >= w[0]) & (t <= w[1])]
    tt = t[(t >= w[0]) & (t <= w[1])]
    n10 = max(1, int(10 * tr.stats.sampling_rate))
    if not noise_rms or len(seg) <= n10:
        return float("nan"), None
    mov = np.sqrt(np.convolve(seg ** 2, np.ones(n10) / n10, mode="valid"))
    i = int(np.argmax(mov))
    return float(mov[i] / noise_rms), float(tt[i] + 5.0)


def check_launch(L, stations, keep_traces):
    """Grid cells for one launch: {station id: cell}. Also returns band-passed traces."""
    t0 = UTCDateTime(L["t0"])
    t1 = (t0 - PRE - PAD).strftime("%Y-%m-%dT%H:%M:%S")
    t2 = (t0 + POST + PAD).strftime("%Y-%m-%dT%H:%M:%S")
    w1, w2 = t0.timestamp - PRE, t0.timestamp + POST
    cells, traces = {}, {}

    def evaluate(s, st):
        """(cell, (band-passed trace, noise RMS) or None)."""
        if not st:
            return {"status": "no", "coverage": 0.0}, None
        cov, holes = coverage(st, w1, w2)
        frac = cov / (w2 - w1)
        cell = {"status": "yes" if (w2 - w1) - cov <= 1.0 else ("gap" if cov > 0 else "no"),
                "coverage": round(frac, 4)}
        if holes:
            cell["holes_s"] = [[round(a - t0.timestamp), round(b - t0.timestamp)] for a, b in holes[:6]]
        kept = None
        if cov > 0:
            tr = prep_trace(st, t0)
            raw = st.copy().merge(method=1, fill_value=None)[0].data
            if np.ma.isMaskedArray(raw):
                raw = raw.compressed()
            if len(raw) and np.ptp(raw) == 0:
                cell["status"] = "flat"
            bt = band(tr)
            tt = bt.times() + (bt.stats.starttime - t0)
            nz = bt.data[(tt >= NOISE[0]) & (tt < NOISE[1])]
            scale = next((z["scale"] for z in s["z_channels"] if z["cha"] == st[0].stats.channel),
                         s["main"]["scale"])
            if len(nz) > 100 and scale:
                cell["noise_nm_s"] = round(rms(nz) / scale * 1e9, 1)
            if keep_traces and cell["status"] in ("yes", "gap"):
                kept = (bt, rms(nz) if len(nz) > 100 else None)
        return cell, kept

    for center in ("SCEDC", "NCEDC", "EarthScope"):
        sel = [s for s in stations if s["center"] == center]
        if not sel:
            continue
        body = ds_body([(s, s["main"]["cha"]) for s in sel], t1, t2, "main")
        try:
            status, raw = fetch(CENTERS[center] + "/dataselect/1/query", body)
            FETCHED.append(fetched_at(CENTERS[center] + "/dataselect/1/query", body))
        except Missing:
            for s in sel:
                cells[s["id"]] = {"status": "not checked"}
            continue
        except RuntimeError as e:
            print(f"  {L['label']} {center}: {e}", file=sys.stderr)
            for s in sel:
                cells[s["id"]] = {"status": "error", "note": str(e)[:200]}
            continue
        allst = read(io.BytesIO(raw)) if raw else None
        for s in sel:
            st = allst.select(network=s["net"], station=s["sta"], channel=s["main"]["cha"]) if allst else None
            if st:
                st = st.select(location=s["main"]["loc"]) or st
            cell, kept = evaluate(s, st)
            cells[s["id"]] = dict(cell, channel=s["main"]["cha"])
            if kept:
                traces[s["id"]] = kept
        # second try: other vertical channels where the main one is not complete
        retry = [(s, z["cha"]) for s in sel if cells[s["id"]]["status"] in ("no", "gap", "flat")
                 for z in s["z_channels"] if z["cha"] != s["main"]["cha"]]
        if retry:
            body2 = ds_body(retry, t1, t2, "alt")
            try:
                status2, raw2 = fetch(CENTERS[center] + "/dataselect/1/query", body2)
                st2 = read(io.BytesIO(raw2)) if raw2 else None
            except (Missing, RuntimeError):
                st2 = None
            for s, cha in retry:
                sub = st2.select(network=s["net"], station=s["sta"], channel=cha) if st2 else None
                cell, kept = evaluate(s, sub)
                alt = dict(cell, channel=cha)
                order = {"yes": 3, "gap": 2, "flat": 1, "no": 0}
                if order.get(alt["status"], 0) > order.get(cells[s["id"]]["status"], 0) or (
                        alt["status"] == cells[s["id"]]["status"] == "gap"
                        and alt["coverage"] > cells[s["id"]]["coverage"]):
                    alt["note"] = f"{s['main']['cha']} {cells[s['id']]['status']}; {cha} used"
                    cells[s["id"]] = alt
                    if kept:
                        traces[s["id"]] = kept
    return cells, traces


# ---------------------------------------------------------------------------- 5. booms

def iso_duration(s):
    """'PT8M23S' -> 503.0 s (as in proof.py)."""
    if not s:
        return None
    sign = -1 if "-" in s else 1
    s = s.replace("-", "").lstrip("P").replace("T", "")
    total, num = 0.0, ""
    for ch in s:
        if ch.isdigit() or ch == ".":
            num += ch
        else:
            total += float(num) * {"D": 86400, "H": 3600, "M": 60, "S": 1}[ch]
            num = ""
    return sign * total


def landing_time(L):
    """Booster landing, s after T0, from the LL2 dev timeline. (value, note)."""
    if not L.get("ll2_id"):
        return None, "no LL2 record"
    try:
        status, raw = fetch(LL2_DEV.format(id=L["ll2_id"]))
    except (Missing, RuntimeError) as e:
        return None, f"LL2 dev: {e}"
    if status != 200:
        return None, f"LL2 dev: HTTP {status}"
    rec = json.loads(raw.decode("utf-8"))
    for item in rec.get("timeline") or []:
        name = (item.get("type") or {}).get("abbrev") or ""
        if "Landing" in name and "Burn" not in name:
            return iso_duration(item.get("relative_time")), f"LL2 dev timeline ({name})"
    return None, "LL2 dev: no landing in the timeline"


def boom_results(L, stations, traces):
    t0 = UTCDateTime(L["t0"])
    tl, note = landing_time(L)
    out = {"landing_s": tl, "landing_source": note, "stations": {}}
    if tl is None:
        return out
    pad = (L["pad_lat"], L["pad_lon"])
    for s in stations:
        if s["id"] not in traces:
            continue
        bt, noise = traces[s["id"]]
        if not noise:
            continue
        d_lz, d_pad = km(LZ4, (s["lat"], s["lon"])), km(pad, (s["lat"], s["lon"]))
        pred = tl - BOOM_LEAD + d_lz / BOOM_SPEED
        wb = (pred - BOOM_HALF, pred + BOOM_HALF)
        wl = (d_pad / 0.35 - 10.0, min(d_pad / 0.18 + 60.0, wb[0]))
        b10, bt_pk = snr10(bt, t0, wb, noise)
        l10, lt_pk = snr10(bt, t0, wl, noise)
        c10, _ = snr10(bt, t0, CONTROL, noise)
        thresh = max(SEEN_SNR10, 2.0 * (c10 if np.isfinite(c10) else 1.0))
        out["stations"][s["id"]] = {
            "km_lz4": round(d_lz, 1), "km_pad": round(d_pad, 1),
            "boom_pred_s": round(pred, 1), "boom_snr10": round(b10, 1),
            "boom_peak_s": None if bt_pk is None else round(bt_pk, 1),
            "boom_seen_auto": bool(np.isfinite(b10) and b10 >= thresh),
            "rumble_window_s": [round(wl[0]), round(wl[1])], "rumble_snr10": round(l10, 1),
            "rumble_peak_s": None if lt_pk is None else round(lt_pk, 1),
            "rumble_seen_auto": bool(np.isfinite(l10) and l10 >= thresh and wl[1] > wl[0] + 20),
            "control_snr10": round(c10, 1),
        }
        r = out["stations"][s["id"]]
        eye = BOOM_EYE.get((L["key"], s["id"]))
        r["boom_seen"] = eye[0] if eye else r["boom_seen_auto"]
        if eye:
            r["boom_eye_note"] = eye[1]
    return out


def plot_section(L, stations, traces, boom, path):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    t0 = UTCDateTime(L["t0"])
    tl = boom["landing_s"]
    rows = [s for s in stations if s["id"] in traces]
    rows.sort(key=lambda s: s["km_lz4"])
    fig, ax = plt.subplots(figsize=(11, 0.28 * len(rows) + 1.5))
    for i, s in enumerate(rows):
        bt, noise = traces[s["id"]]
        t = bt.times() + (bt.stats.starttime - t0)
        sel = (t >= -PRE) & (t <= POST)
        x = bt.data[sel]
        scale = np.percentile(np.abs(x), 99.9) or 1.0
        ax.plot(t[sel] / 60, i + 0.45 * np.clip(x / scale, -1, 1), lw=0.3, color="k")
        r = boom["stations"].get(s["id"], {})
        mark = "*" if r.get("boom_seen_auto") else ""
        ax.text(-9.9, i, f"{s['id']} {s['km_lz4']:.0f} km  {r.get('boom_snr10', '')}{mark}",
                ha="left", va="center", fontsize=6)
        if tl is not None:
            p = r.get("boom_pred_s")
            if p is not None:
                ax.plot([(p - BOOM_HALF) / 60, (p + BOOM_HALF) / 60], [i - 0.45, i - 0.45],
                        color="r", lw=1.2)
        ax.plot([s["km_slc4e"] / 0.34 / 60], [i + 0.45], "|", color="b", ms=4)
    ax.set_yticks([])
    ax.set_xlim(-10, 20)
    ax.set_xlabel("minutes after T0")
    ax.set_title(f"{L['label']}: 1-10 Hz, each trace scaled to its 99.9th percentile. "
                 f"Red: boom window; blue tick: sound from the pad at 0.34 km/s", fontsize=8)
    fig.tight_layout()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fig.savefig(path, dpi=110)
    plt.close(fig)


def plot_aligned(L, stations, traces, boom, path):
    """Traces aligned on the predicted boom time, in units of the noise RMS (clipped at
    +-15), so a boom shows as a vertical line of impulses and its size against the noise
    can be judged by eye. Gray lines: the +-60 s boom window."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    t0 = UTCDateTime(L["t0"])
    rows = [s for s in stations if s["id"] in boom["stations"]]
    rows.sort(key=lambda s: s["km_lz4"])
    fig, ax = plt.subplots(figsize=(9, 0.26 * len(rows) + 1.4))
    for i, s in enumerate(rows):
        bt, noise = traces[s["id"]]
        r = boom["stations"][s["id"]]
        t = bt.times() + (bt.stats.starttime - t0) - r["boom_pred_s"]
        sel = (t >= -180) & (t <= 180)
        ax.plot(t[sel], i + 0.45 * np.clip(bt.data[sel] / noise, -15, 15) / 15, lw=0.3, color="k")
        ax.text(-232, i, f"{s['id']} {s['km_lz4']:.0f} km  {r['boom_snr10']} / {r['control_snr10']}",
                ha="left", va="center", fontsize=6)
    for x in (-BOOM_HALF, BOOM_HALF):
        ax.axvline(x, color="0.6", lw=0.8)
    ax.set_yticks([])
    ax.set_xlim(-235, 180)
    ax.set_xlabel("s after the predicted boom (landing - 40 s + d / 0.34 km/s)")
    ax.set_title(f"{L['label']}: 1-10 Hz in units of noise RMS, clipped at 15. "
                 "Labels: boom SNR10 / control SNR10", fontsize=8)
    fig.tight_layout()
    fig.savefig(path, dpi=110)
    plt.close(fig)


# ---------------------------------------------------------------------------- 6. output

def summarize(stations, launches, grid):
    falcon = [L for L in launches if L["kind"] != "missile"]
    for s in stations:
        g = grid[s["id"]]
        s["summary"] = {
            "falcon9_yes": sum(g[L["key"]]["status"] == "yes" for L in falcon),
            "falcon9_gap": sum(g[L["key"]]["status"] == "gap" for L in falcon),
            "falcon9_total": len(falcon),
            "all_yes": sum(g[L["key"]]["status"] == "yes" for L in launches),
            "all_total": len(launches),
            "missing": [L["short"] for L in launches if g[L["key"]]["status"] != "yes"],
        }
        noises = [g[L["key"]].get("noise_nm_s") for L in launches if g[L["key"]].get("noise_nm_s")]
        s["summary"]["noise_median_nm_s"] = round(float(np.median(noises)), 1) if noises else None
        n, tot = s["summary"]["falcon9_yes"], len(falcon)
        s["summary"]["class"] = ("most" if n >= MOST else ("gappy" if n + s["summary"]["falcon9_gap"] > 0 else "none"))


def summarize_booms(stations, booms):
    for s in stations:
        rs = [b["stations"][s["id"]] for b in booms.values() if s["id"] in b["stations"]]
        m = s["summary"]
        m["lz4_launches_with_data"] = len(rs)
        m["lz4_booms_seen"] = sum(r["boom_seen"] for r in rs)
        m["usable"] = bool(m["class"] == "most" and m["lz4_booms_seen"] >= 2)


def markdown(stations, launches, grid, booms, av):
    """Tables for planning/corridor-check.md: launches, the station summary (data, noise
    and boom SNR10 in one row), the pilot short list, and the full boom tables."""
    out = ["Launches", "",
           "| Key | Launch | T0 (UTC) | Booster |", "| --- | --- | --- | --- |"]
    for L in launches:
        land = {"LZ-4": "LZ-4 (flyback boom)", "droneship": "droneship"}.get(L["landing"], "none (missile test)")
        prec = "" if L["t0_precision"] == "SEC" else f" (to the {L['t0_precision'].lower()}, {L['source']})"
        out.append(f"| {L['short']} | {L['name'].split('|')[-1].strip()} ({L['vehicle']}) | "
                   f"{L['t0'][:19].replace('T', ' ')}{prec} | {land} |")
    bkeys = list(booms)
    bhead = " / ".join(next(x["short"] for x in launches if x["key"] == k) for k in bkeys)
    out += ["", "Stations", "",
            f"| Station | km | Ch. | Complete (of 19 F9) | Not complete | Noise (nm/s) | Boom SNR10 {bhead} |",
            "| --- | --- | --- | --- | --- | --- | --- |"]
    for s in stations:
        m = s["summary"]
        miss = []
        for L in launches:
            c = grid[s["id"]][L["key"]]
            if c["status"] != "yes":
                miss.append(L["short"] + ("" if c["status"] == "no" else f" ({c['status']})"))
        if len(miss) == len(launches):
            miss_s = "all"
        elif len(miss) > 8:
            miss_s = f"all but {', '.join(L['short'] for L in launches if grid[s['id']][L['key']]['status'] == 'yes')}"
        else:
            miss_s = ", ".join(miss) or "-"
        bs = []
        for k in bkeys:
            r = booms[k]["stations"].get(s["id"])
            if r is None:
                bs.append("-")
                continue
            v = f"{r['boom_snr10']:.0f}" if r["boom_snr10"] >= 10 else f"{r['boom_snr10']:.1f}"
            v = v if r["boom_seen"] else f"({v})"
            bs.append(v + ("e" if r.get("boom_eye_note") else ""))
        noise = m["noise_median_nm_s"]
        noise_s = "-" if noise is None else (f"{noise:.0f}" if noise >= 10 else f"{noise:.1f}")
        out.append(f"| {s['id']} | {s['km_slc4e']:.0f} | {s['main']['cha']} | {m['falcon9_yes']} | {miss_s} | "
                   f"{noise_s} | {' / '.join(bs)} |")
    out += ["", "Pilot short list", "",
            "| Station | km | Complete (of 19) | Booms seen (of LZ-4 launches with data) | Noise (nm/s) | Why |",
            "| --- | --- | --- | --- | --- | --- |"]
    by_id = {s["id"]: s for s in stations}
    for sid, why, _ in PILOT:
        s = by_id[sid]
        m = s["summary"]
        out.append(f"| {sid} | {s['km_slc4e']:.0f} | {m['falcon9_yes']} | {m['lz4_booms_seen']} of "
                   f"{m['lz4_launches_with_data']} | {m['noise_median_nm_s']:.0f} | {why} |")
    for key, b in booms.items():
        L = next(x for x in launches if x["key"] == key)
        out.append(f"\n{L['label']} landing T0 + {b['landing_s']} s ({b['landing_source']})\n")
        out.append("| Station | km LZ-4 | Boom predicted / peak (s) | Boom SNR10 | Control | Seen | Rumble SNR10 | Rumble seen |")
        out.append("| --- | --- | --- | --- | --- | --- | --- | --- |")
        for sid, r in sorted(b["stations"].items(), key=lambda kv: kv[1]["km_lz4"]):
            out.append(f"| {sid} | {r['km_lz4']:.0f} | {r['boom_pred_s']:.0f} / {r['boom_peak_s'] or '-'} | "
                       f"{r['boom_snr10']} | {r['control_snr10']} | {('yes' if r['boom_seen'] else 'no') + (' (eye)' if r.get('boom_eye_note') else '')} | "
                       f"{r['rumble_snr10']} | {'yes' if r['rumble_seen_auto'] else 'no'} |")
    return "\n".join(out)


def main():
    global OFFLINE, REFRESH
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--offline", action="store_true", help="no requests; rebuild from the cache")
    ap.add_argument("--refresh", action="store_true", help="fetch everything again")
    ap.add_argument("--no-figures", action="store_true", help="skip the record sections")
    args = ap.parse_args()
    OFFLINE, REFRESH = args.offline, args.refresh and not args.offline

    print("1. stations")
    stations, dropped, others, ref, station_urls = get_stations()
    print(f"   {len(stations)} velocity stations: {dict(Counter(s['net'] for s in stations))}; "
          f"dropped {len(dropped)}; other networks in the box {others}")

    print("2. launches")
    launches = get_launches()
    print(f"   {len(launches)} launches, {sum(L['landing'] == 'LZ-4' for L in launches)} with an LZ-4 landing")

    print("3. availability services")
    av, av_urls = get_availability(stations)
    for c in ("SCEDC", "NCEDC"):
        print(f"   {c}: latest time in the index {av.get(('_latest', c))}")
    for s in stations:
        ext = av.get((s["net"], s["sta"]), {}).get("extent_since_2024")
        if ext or s["center"] == "NCEDC":
            s["availability_extent_since_2024"] = ext
            print(f"   {s['id']}: data since 2024 (extent) {ext}")

    print("4. data check (dataselect)")
    grid = {s["id"]: {} for s in stations}
    booms, traces_lz = {}, {}
    for L in launches:
        lz = L["landing"] == "LZ-4"
        cells, traces = check_launch(L, stations, keep_traces=lz)
        t0 = UTCDateTime(L["t0"])
        for s in stations:
            c = cells.get(s["id"], {"status": "not checked"})
            k = (s["net"], s["sta"])
            if k in av:
                latest = av.get(("_latest", s["center"]))
                if latest and UTCDateTime(latest) >= t0 + POST:
                    c["availability_service"] = avail_cell(av, k, t0)
                else:
                    c["availability_service"] = "index ends before this launch"
            grid[s["id"]][L["key"]] = c
        n = Counter(c["status"] for c in cells.values())
        print(f"   {L['label']:<28} {dict(n)}  (requests so far {NREQ})")
        if lz:
            traces_lz[L["key"]] = traces

    print("5. booms at the LZ-4 launches")
    for L in launches:
        if L["landing"] != "LZ-4":
            continue
        b = boom_results(L, stations, traces_lz.get(L["key"], {}))
        booms[L["key"]] = b
        seen = [k for k, r in b["stations"].items() if r["boom_seen_auto"]]
        print(f"   {L['label']}: landing {b['landing_s']} s; boom SNR10 >= 3 (auto) at {len(seen)} "
              f"of {len(b['stations'])} stations")
        if not args.no_figures and b["landing_s"] is not None:
            plot_section(L, stations, traces_lz[L["key"]], b, os.path.join(FIGS, f"{L['key']}_section.png"))
            plot_aligned(L, stations, traces_lz[L["key"]], b, os.path.join(FIGS, f"{L['key']}_aligned.png"))

    summarize(stations, launches, grid)
    summarize_booms(stations, booms)

    # agreement between the availability service and dataselect, where both answer
    agree = Counter()
    for s in stations:
        for L in launches:
            c = grid[s["id"]][L["key"]]
            a = c.get("availability_service")
            if a in ("yes", "gap", "no") and c["status"] in ("yes", "gap", "no"):
                agree[(s["center"], "same" if a == c["status"] else f"service {a}, data {c['status']}")] += 1

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    result = {
        "provenance": {
            "generated_utc": now_iso(), "script": "tools/research/corridor_check.py",
            "data_fetched_utc": [min(f for f in FETCHED if f), max(f for f in FETCHED if f)]
            if any(FETCHED) else None,
            "box": BOX, "season": SEASON, "channels": VEL_CHANNELS,
            "vertical_preference": list(Z_PREF),
            "checked_window_s": [-PRE, POST], "fetched_window_s": [-PRE - PAD, POST + PAD],
            "cell_rule": "yes: at most 1 s missing in T0-5 to T0+20 min; gap: some data; no: none; "
                         "flat: data but constant",
            "station_services": station_urls,
            "availability_services": av_urls,
            "availability_index_latest": {c: av.get(("_latest", c)) for c in ("SCEDC", "NCEDC")},
            "availability_vs_dataselect": {f"{k[0]}: {k[1]}": v for k, v in sorted(agree.items())},
            "dataselect": {c: CENTERS[c] + "/dataselect/1/query (POST, one per launch)" for c in CENTERS},
            "launch_list": "tools/stage0/data/launches.json (Launch Library 2 dev server; GCAT for "
                           "the two missile tests)",
            "landing_times": "LL2 dev server timeline (lldev.thespacedevs.com)",
            "boom_method": {"band_hz": BAND, "noise_s": NOISE, "control_s": CONTROL,
                            "boom_window": "landing - 40 s + d_LZ4 / 0.34 km/s +- 60 s",
                            "rumble_window": "T0 + d_pad/0.35 - 10 s to T0 + d_pad/0.18 + 60 s, "
                                             "cut at the boom window",
                            "seen_auto": "SNR10 >= 3 and >= 2 x control SNR10"},
            "noise": "RMS of 1-10 Hz counts over T0-180 to T0, divided by the channel's scalar "
                     "sensitivity (approximate; no full response removal)",
            "requests_logged_total": logged_requests(),
            "excluded_networks": EXCLUDED,
        },
        "reference_points": {"SLC-4E": SLC4E, "LZ-4": LZ4},
        "reference_stations": ref,
        "dropped_stations": dropped,
        "other_networks_in_box": others,
        "launches": launches,
        "stations": stations,
        "grid": grid,
        "booms": booms,
        "boom_eye_overrides": [{"launch": k[0], "station": k[1], "seen": v[0], "note": v[1]}
                               for k, v in BOOM_EYE.items()],
        "pilot_short_list": [{"id": i, "why": w, "label_offset": o} for i, w, o in PILOT],
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=1)
    md = markdown(stations, launches, grid, booms, av)
    with open(os.path.join(CACHE, "tables.md"), "w", encoding="utf-8") as f:
        f.write(md)
    print(f"\nwrote {os.path.relpath(OUT, ROOT)}; tables in .cache/tables.md")
    print(f"requests this run: {NREQ}; logged in total: {logged_requests()}")
    print("availability service vs dataselect:", dict(agree))
    cls = Counter(s["summary"]["class"] for s in stations)
    print("stations by class:", dict(cls))


if __name__ == "__main__":
    main()
