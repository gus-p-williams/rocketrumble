"""Stage 0 station inventory: seismic and pressure sensors near the launch sites.

What it does
------------
1. Queries the FDSN station services of SCEDC, NCEDC and EarthScope (format=text,
   level=channel, includerestricted=true) around Vandenberg SFB and Cape Canaveral / KSC:
   pressure channels (?D?) within 2.5 deg of both sites; seismic channels (HH?, BH?, EH?,
   SH?, HN?, EN?) within 1.0 deg of Vandenberg and 2.0 deg of the Cape.
2. Keeps channels active at any time from 2016-01-01 to now, drops Raspberry Shake
   (network AM, decision D5), and merges the three centers (CI from SCEDC, BK/NC/BP from
   NCEDC, everything else from EarthScope when it lists it).
3. Classifies each channel: infrasound (?DF), barometer (?DO, ?DI and other true pressure
   channels), hydrophone (?DH, sea-floor pressure gauges), seismic-velocity, seismic-accel.
   Temperature and state-of-health channels that share the D code are dropped.
4. Computes the great-circle distance (km) from each station to every pad at its site.
5. Tests whether the data are open: one 60 s dataselect request per tested station (a
   pressure channel if it has one, else a vertical seismic channel). 200 with data = open;
   401/403 = restricted; 204/404 = no data, retried at a second time and at the other
   centers that list the network. If none returns data:
   - NCEDC/SCEDC stations: the availability service says what is archived (event-triggered
     strong-motion stations have only short records) and one request is made inside it;
   - temporary-network stations within 30 km of a pad: up to two liftoff times from GCAT
     (Jonathan McDowell's launch log) are tried, because campaign stations near the pads
     may hold data only around launches;
   - EarthScope's StationXML restriction flags decide "restricted" (EarthScope answers 204,
     not 401/403, for restricted data).
   Stations tested: all with a pressure channel, all seismic within 60 km of a pad (200 km
   at the Cape), and a sample of the others.
6. Checks completeness: stations within that range listed by any center (any channel)
   that the channel queries missed are listed as "unmatched_stations".
7. Looks up each network's name, dates and DOI (FDSN network registry, EarthScope network
   service) and the full station lists of the temporary networks.
8. Writes tools/stage0/data/inventory.json (one record per channel, plus network and test
   details) and prints a short summary.

How to run
----------
    python tools/stage0/inventory.py            # use cached answers where present
    python tools/stage0/inventory.py --refresh  # query every service again
    python tools/stage0/inventory.py --tables   # also print Markdown tables (sensors.md)
    python tools/stage0/inventory.py --offline  # no requests: rebuild from the cache only

Standard library only (works in the base Anaconda env or the rocketrumble env); uses
certifi for TLS certificates when it is installed (see SSL_CONTEXT).
Downloads are cached in tools/stage0/.cache/inventory/ (git-ignored); dataselect and
availability answers are kept in dataselect_tests.json there. A full run without the cache
makes about 330 requests (plus one 14 MB GCAT download) and takes 5 to 10 minutes.
"""

import argparse
import json
import math
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache", "inventory")
OUT = os.path.join(HERE, "data", "inventory.json")

UA = "RocketRumble-stage0-inventory/1.0 (python urllib)"
GENERATED = datetime.now(timezone.utc).replace(microsecond=0, tzinfo=None)
# "Now" is midnight UTC today, so test times (and their cached answers) hold all day.
NOW = GENERATED.replace(hour=0, minute=0, second=0)
WINDOW_START = datetime(2016, 1, 1)

CENTERS = {
    "SCEDC": "https://service.scedc.caltech.edu/fdsnws",
    "NCEDC": "https://service.ncedc.org/fdsnws",
    "EarthScope": "https://service.earthscope.org/fdsnws",
}
# Home data center for networks that more than one center lists (decision D2).
HOME = {"CI": "SCEDC", "BK": "NCEDC", "NC": "NCEDC", "BP": "NCEDC"}

SITES = {
    "Vandenberg": {
        "center": (34.632, -120.611),  # SLC-4E
        "pressure_radius": 2.5,
        "seismic_radius": 1.0,
        "near_km": 60,  # stations tested and tabled
        "pads": {
            "SLC-4E": (34.632, -120.611),
            "SLC-6": (34.5815, -120.6262),
            "SLC-2W": (34.7556, -120.6224),
            "SLC-8": (34.57635, -120.63245),
            "LZ-4": (34.633, -120.615),
        },
    },
    "Cape": {
        "center": (28.56, -80.58),
        "pressure_radius": 2.5,
        "seismic_radius": 2.0,
        "near_km": 200,
        "pads": {
            "LC-39A": (28.60823, -80.60428),
            "LC-39B": (28.62711, -80.62102),
            "SLC-40": (28.56194, -80.57736),
            "SLC-41": (28.58341, -80.58304),
            "LC-36": (28.47056, -80.54219),
            "SLC-37B": (28.5317, -80.56495),
        },
    },
}

# Launch-site codes in Jonathan McDowell's GCAT launch log (launch.tsv, column Launch_Site)
GCAT_URL = "https://planet4589.org/space/gcat/tsv/launch/launch.tsv"
GCAT_SITES = {"Vandenberg": {"V", "VS", "VSFB", "VSFBS"}, "Cape": {"CC", "KSC"}}

PRESSURE_CHANNELS = "?D?"
SEISMIC_CHANNELS = "HH?,BH?,EH?,SH?,HN?,EN?"
EXCLUDED_NETWORKS = {"AM"}  # Raspberry Shake (D5)

PRESSURE_UNITS = {"PA", "HPA", "KPA", "MBAR", "BAR", "PASCAL", "PASCALS", "MILLIBAR"}
NON_PRESSURE_UNITS = {"DEGC", "C", "CELSIUS", "K", "%", "S", "V", "A", "VOLTS", "AMPERES"}
PRESSURE_WORDS = ("PRESS", "BAROM", "INFRAS", "MICROBAR", "HYDROPH", "SETRA",
                  "PAROSCI", "CHAPARRAL", "HYPERION")
SOH_WORDS = ("DATA-GAP", "DATA GAP", "LATENCY", "DUTY", "TEMPERATURE")
SEISMIC_PREF = ["HH", "BH", "EH", "SH", "HN", "EN"]

N_REQUESTS = {"station": 0, "dataselect": 0, "other": 0}
OFFLINE = False  # --offline: answer from the cache only

# NCEDC's TLS chain ends at Sectigo's Public Server Authentication Root E46. With Python's
# default (Windows) store, verification often fails with "unable to get issuer certificate"
# (seen 2026-11-30); certifi's bundle has that root and always worked. Use it when it is
# installed (it is in Anaconda); otherwise fall back to the default store.
try:
    import certifi
    SSL_CONTEXT = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    SSL_CONTEXT = ssl.create_default_context()


# --------------------------------------------------------------------------- HTTP
def _cache_path(name):
    os.makedirs(CACHE, exist_ok=True)
    return os.path.join(CACHE, name)


def http_get(url, kind="other", timeout=180):
    """Return (status, bytes). Network errors give status None."""
    if OFFLINE:
        return None, b"offline: not in the cache"
    N_REQUESTS[kind] += 1
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(3):  # NCEDC sometimes fails TLS verification once; retry
        try:
            with urllib.request.urlopen(req, timeout=timeout, context=SSL_CONTEXT) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as e:
            if attempt == 2:
                print(f"  ! {url[:90]}...: {e}", file=sys.stderr)
                return None, str(e).encode()
            time.sleep(3 * (attempt + 1))
    return None, b""


def cached_get(url, name, refresh, kind="other"):
    """GET with a file cache. Returns (status, text)."""
    path = _cache_path(name)
    meta = path + ".status"
    if not refresh and os.path.exists(path) and os.path.exists(meta):
        with open(meta) as f:
            status = int(f.read().strip() or 0) or None
        with open(path, "rb") as f:
            return status, f.read().decode("utf-8", "replace")
    status, body = http_get(url, kind)
    time.sleep(0.2)
    if status in (200, 204, 404):  # cache only definite answers
        with open(path, "wb") as f:
            f.write(body)
        with open(meta, "w") as f:
            f.write(str(status))
    return status, body.decode("utf-8", "replace")


def station_url(center, **params):
    return CENTERS[center] + "/station/1/query?" + urllib.parse.urlencode(params, safe="?,*")


# ---------------------------------------------------------------------- helpers
def parse_time(s):
    s = (s or "").strip()
    if not s:
        return None
    s = s.replace("Z", "")
    if "." in s:
        s = s.split(".")[0]
    try:
        t = datetime.strptime(s, "%Y-%m-%dT%H:%M:%S")
    except ValueError:
        t = datetime.strptime(s[:10], "%Y-%m-%d")
    return None if t.year >= 2500 else t  # 2599/3000 = open-ended


def fmt_day(t):
    return t.strftime("%Y-%m-%d") if t else None


def iso(t):
    return t.strftime("%Y-%m-%dT%H:%M:%S")


def km(lat1, lon1, lat2, lon2):
    """Great-circle distance in km (haversine, R = 6371 km)."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(math.sqrt(a))


def is_temporary(net):
    return net[0].isdigit() or net[0] in "XYZ"


def fnum(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return None


def parse_text(text):
    """Parse an FDSN station text answer at level=channel into a list of epoch dicts."""
    rows = []
    for line in text.splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        f = [x.strip() for x in line.split("|")]
        if len(f) < 17:
            continue
        rows.append({
            "net": f[0], "sta": f[1], "loc": f[2], "cha": f[3],
            "lat": fnum(f[4]), "lon": fnum(f[5]), "elev": fnum(f[6]),
            "sensor": f[10], "units": f[13], "sps": fnum(f[14]),
            "start": parse_time(f[15]), "end": parse_time(f[16]),
        })
    return rows


def classify(cha, units, sensor, sps):
    """Return (kind, note) for a channel; kind None means drop it.

    Pressure channels (instrument code D) are kept only if they measure pressure at
    1 sample/s or faster: temperature and state-of-health channels that reuse the D code,
    bell-jar (inside a seismometer), vacuum (strainmeter Pirani) and borehole pore-pressure
    gauges, and slow channels
    (strainmeter barometers, well levels) are dropped.
    """
    inst, orient = cha[1], cha[2]
    if inst != "D":
        return ("seismic-accel" if inst in "NG" else "seismic-velocity"), None
    u, d = units.strip().upper(), sensor.upper()
    if u in NON_PRESSURE_UNITS or "BELLJAR" in d or "PIRANI" in d or "VACUUM" in d:
        return None, None
    if sps is not None and sps < 1:
        return None, None
    if any(w in d for w in SOH_WORDS) and u not in PRESSURE_UNITS:
        return None, None
    if orient == "D":  # down hole: pore pressure in a borehole, or a sea-floor gauge
        if "DEEP-SEA" in d or "DIFFERENTIAL" in d:
            return "hydrophone", "sea-floor differential pressure gauge"
        return None, None
    hint = u in PRESSURE_UNITS or any(w in d for w in PRESSURE_WORDS)
    if orient not in "OIFHU" and not hint:
        return None, None
    if orient == "F":
        return "infrasound", None
    if orient == "H" or "HYDROPH" in d:
        return "hydrophone", None
    if orient.isdigit() and (sps or 0) >= 10:
        return "infrasound", "numbered element of a microphone array (not coded ?DF)"
    return "barometer", None


# ------------------------------------------------------------------------ query
def query_site(site, cfg, refresh):
    """All channel epochs around one site, from all three centers."""
    lat, lon = cfg["center"]
    epochs = []
    for center in CENTERS:
        for group, chans, radius in (("pressure", PRESSURE_CHANNELS, cfg["pressure_radius"]),
                                     ("seismic", SEISMIC_CHANNELS, cfg["seismic_radius"])):
            params = dict(latitude=lat, longitude=lon, maxradius=radius, channel=chans,
                          level="channel", format="text", includerestricted="true")
            status, text = cached_get(station_url(center, **params),
                                      f"sta_{site}_{center}_{group}.txt", refresh, "station")
            if status == 400:  # service without includerestricted
                params.pop("includerestricted")
                status, text = cached_get(station_url(center, **params),
                                          f"sta_{site}_{center}_{group}_nr.txt", refresh,
                                          "station")
            if status not in (200, 204, 404):
                print(f"  ! {center} {site} {group}: HTTP {status}", file=sys.stderr)
                continue
            for r in parse_text(text):
                if r["net"] in EXCLUDED_NETWORKS:
                    continue
                r["center"] = center
                r["group"] = group
                epochs.append(r)
    return epochs


def merge_channels(site, cfg, epochs):
    """One record per channel; metadata from the network's home center."""
    listed = {}  # net -> set of centers listing it
    for e in epochs:
        listed.setdefault(e["net"], set()).add(e["center"])

    def home(net):
        c = listed[net]
        if net in HOME and HOME[net] in c:
            return HOME[net]
        if "EarthScope" in c:
            return "EarthScope"
        return sorted(c)[0]

    chans = {}
    for e in epochs:
        if e["center"] != home(e["net"]):
            continue
        key = (e["net"], e["sta"], e["loc"], e["cha"])
        ch = chans.setdefault(key, {"epochs": {}})
        ch["epochs"][(e["start"], e["end"])] = e  # same epoch from both groups
    records = []
    for (net, sta, loc, cha), ch in chans.items():
        eps = sorted(ch["epochs"].values(), key=lambda e: e["start"] or datetime.min)
        # active at any time 2016-01-01 .. now
        if not any((e["end"] is None or e["end"] > WINDOW_START) and
                   (e["start"] is None or e["start"] < NOW) for e in eps):
            continue
        last = eps[-1]
        kind, note = classify(cha, last["units"], last["sensor"], last["sps"])
        if kind is None:
            continue
        start = min(e["start"] for e in eps if e["start"])
        end = None if any(e["end"] is None for e in eps) else max(e["end"] for e in eps)
        if end and end > NOW:  # planned end dates (e.g. 2038) mean "still running"
            end = None
        pads = {p: round(km(last["lat"], last["lon"], *ll), 1) for p, ll in cfg["pads"].items()}
        near = min(pads, key=pads.get)
        records.append({
            "site": site, "dc": home(net), "net": net, "sta": sta, "loc": loc, "cha": cha,
            "lat": last["lat"], "lon": last["lon"], "elev": last["elev"], "sps": last["sps"],
            "sensor": last["sensor"], "start": fmt_day(start), "end": fmt_day(end),
            "kind": kind, "pad": near, "pad_km": pads[near], "pads_km": pads, "open": None,
            "_epochs": [(e["start"], e["end"]) for e in eps],
        })
        if note:
            records[-1]["note"] = note
    return records, {n: sorted(c) for n, c in listed.items()}


# ----------------------------------------------------------------- open test
def pick_test_channel(chs):
    pres = [c for c in chs if c["kind"] in ("infrasound", "barometer", "hydrophone")]
    if pres:
        order = {"infrasound": 0, "barometer": 1, "hydrophone": 2}
        return sorted(pres, key=lambda c: (order[c["kind"]], -(c["sps"] or 0),
                                           c["end"] is not None))[0]

    def rank(c):
        band = c["cha"][:2]
        return (c["cha"][2] != "Z", c["end"] is not None,
                SEISMIC_PREF.index(band) if band in SEISMIC_PREF else 9, c["loc"])
    return sorted(chs, key=rank)[0]


def test_times(ch):
    """Two times (60 s windows) inside the channel's active epochs, 2016 or later."""
    spans = []
    for s, e in ch["_epochs"]:
        s = max(s or WINDOW_START, WINDOW_START)
        e = min(e or NOW, NOW)
        if e > s:
            spans.append((s, e))
    if not spans:
        return []
    times = []
    s, e = spans[-1]
    if e >= NOW - timedelta(days=1):  # still running: test about 40 days ago
        times.append(max(s, NOW - timedelta(days=40)).replace(hour=12, minute=0, second=0))
    times.append(s + (e - s) / 2)
    if len(spans) > 1:
        s0, e0 = spans[len(spans) // 2 - 1]
        times.append(s0 + (e0 - s0) / 2)
    else:
        times.append(s + (e - s) / 4)
    out = []
    for t in times:
        t = t.replace(microsecond=0)
        if all(abs((t - u).total_seconds()) > 3600 for u in out):
            out.append(t)
    return out[:2]


def dataselect(center, ch, t, refresh, cache, seconds=60):
    url = (CENTERS[center] + "/dataselect/1/query?" + urllib.parse.urlencode({
        "net": ch["net"], "sta": ch["sta"], "loc": ch["loc"] or "--", "cha": ch["cha"],
        "starttime": iso(t), "endtime": iso(t + timedelta(seconds=seconds))}))
    if not refresh and url in cache:
        return cache[url]
    status, body = http_get(url, "dataselect", timeout=120)
    time.sleep(0.2)
    ok = status == 200 and len(body) >= 64 and body[6:7] in (b"D", b"R", b"Q", b"M")
    res = {"status": status, "bytes": len(body) if status == 200 else 0, "data": ok}
    if status is not None:
        cache[url] = res
    return res


def test_station(chs, listed, restricted_meta, refresh, cache, launches=()):
    ch = pick_test_channel(chs)
    tries = []
    verdict = None
    centers = [ch["dc"]] + [c for c in listed.get(ch["net"], []) if c != ch["dc"]]
    times = test_times(ch)
    plan = [(ch["dc"], t) for t in times] + [(c, times[0]) for c in centers[1:] if times]
    for center, t in plan:
        r = dataselect(center, ch, t, refresh, cache)
        tries.append({"dc": center, "time": iso(t), "status": r["status"], "bytes": r["bytes"]})
        if r["data"]:
            verdict = True
            break
        if r["status"] in (401, 403):
            verdict = False
            break
    note = ""
    avail = None
    if verdict is None and ch["dc"] in ("NCEDC", "SCEDC") and times:
        # No data at the tested times: ask the availability service what is archived.
        avail = availability(ch, refresh, cache)
        if avail and avail["earliest"]:
            r = dataselect(ch["dc"], ch, avail["earliest"] + timedelta(seconds=1), refresh, cache)
            tries.append({"dc": ch["dc"], "time": iso(avail["earliest"]), "status": r["status"],
                          "bytes": r["bytes"]})
            if r["data"]:
                verdict = True
            if avail["spans"] is not None and avail["spans"] < 50:
                note = (f"short records only ({avail['spans']} time spans, "
                        f"{fmt_day(avail['earliest'])} to {fmt_day(avail['latest'])}); "
                        "probably event-triggered")
        elif avail is not None:
            note = "no waveforms archived since 2016 (availability service)"
    if verdict is None and is_temporary(ch["net"]) and launches and ch["pad_km"] <= 30:
        # Campaign stations near the pads may hold data only around launches: try up to
        # two liftoff times (GCAT) inside the channel's epochs, nearest pad first.
        cands = [(t, pad) for t, site, pad in launches if site == ch["site"] and
                 any((s or WINDOW_START) <= t <= (e or NOW) for s, e in ch["_epochs"])]
        same = [c for c in cands if c[1] == ch["pad"]]
        pick = (same or cands)
        pick = [pick[i] for i in sorted({len(pick) // 2, 0})] if pick else []
        for t, pad in pick:
            r = dataselect(ch["dc"], ch, t - timedelta(seconds=30), refresh, cache, seconds=120)
            tries.append({"dc": ch["dc"], "time": iso(t - timedelta(seconds=30)),
                          "status": r["status"], "bytes": r["bytes"], "launch": pad})
            if r["data"]:
                verdict = True
                note = f"data found at a launch ({pad} {iso(t)}), not at the default times"
                break
        else:
            if pick:
                note = f"no data at {len(pick)} launch times or the default times"
    meta = restricted_meta.get((ch["net"], ch["sta"]))
    if verdict is None and meta == "restricted":
        verdict = False
        note = "no data returned; StationXML marks it restricted" + (f" ({note})" if note else "")
    elif verdict is None and not note:
        note = "no data at the tested times"
    elif verdict is False:
        note = "restricted (HTTP %s)" % tries[-1]["status"]
    out = {"net": ch["net"], "sta": ch["sta"], "loc": ch["loc"], "cha": ch["cha"],
           "open": verdict, "meta": meta, "note": note, "tries": tries}
    if avail is not None:
        out["avail"] = {"spans": avail["spans"], "earliest": avail["earliest"] and
                        iso(avail["earliest"]), "latest": avail["latest"] and iso(avail["latest"])}
    return out


def availability(ch, refresh, cache):
    """fdsnws-availability extent for one channel since 2016 (NCEDC and SCEDC run it;
    EarthScope retired its service). Returns None if the service gives no answer.
    Answers are kept in the test cache under a key without the end time."""
    key = f"availability {ch['dc']} {ch['net']}.{ch['sta']}.{ch['loc']}.{ch['cha']} 2016-"
    if not refresh and key in cache:
        c = cache[key]
        return {"spans": c["spans"],
                "earliest": c["earliest"] and datetime.fromisoformat(c["earliest"]),
                "latest": c["latest"] and datetime.fromisoformat(c["latest"])}
    params = {"net": ch["net"], "sta": ch["sta"], "cha": ch["cha"],
              "start": "2016-01-01T00:00:00", "end": iso(NOW), "format": "text"}
    if ch["loc"]:  # NCEDC answers 204 to loc=-- here, so leave a blank location out
        params["loc"] = ch["loc"]
    url = CENTERS[ch["dc"]] + "/availability/1/extent?" + urllib.parse.urlencode(params)
    status, body = http_get(url, "other")
    time.sleep(0.2)
    text = body.decode("utf-8", "replace")
    if status in (204, 404):
        res = {"spans": 0, "earliest": None, "latest": None}
    elif status != 200 or text.startswith("Error"):
        return None
    else:
        res = parse_availability(text)
    cache[key] = {"spans": res["spans"], "earliest": res["earliest"] and iso(res["earliest"]),
                  "latest": res["latest"] and iso(res["latest"])}
    return res


def parse_availability(text):
    """Total time spans and earliest/latest times from an availability extent answer."""
    spans, times = 0, []
    for line in text.splitlines():
        if line.startswith("#") or not line.strip():
            continue
        toks = line.split()
        found = re.findall(r"\d{4}[-/]\d{2}[-/]\d{2}[T ]\d{2}:\d{2}:\d{2}", line)
        times += [datetime.strptime(t.replace("/", "-").replace(" ", "T"), "%Y-%m-%dT%H:%M:%S")
                  for t in found[:2]]
        spans = spans + int(toks[-2]) if spans is not None and toks[-2].isdigit() else None
    return {"spans": spans, "earliest": min(times) if times else None,
            "latest": max(times) if times else None}


def gcat_launches(refresh):
    """(liftoff time, site, pad) for launches from our sites since 2016, from GCAT."""
    status, text = cached_get(GCAT_URL, "gcat_launch.tsv", refresh)
    if status != 200:
        return []
    def norm(p):  # "SLC-40", "LC40" -> "LC40"
        p = re.sub(r"[^A-Z0-9]", "", p.upper())
        return p[1:] if p.startswith("SLC") else p
    pads = {norm(p): p for cfg in SITES.values() for p in cfg["pads"]}
    months = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov "
                                                "Dec".split())}
    out = []
    for line in text.splitlines():
        if line.startswith("#"):
            continue
        f = line.split("\t")
        if len(f) < 13:
            continue
        site = next((k for k, codes in GCAT_SITES.items() if f[11].strip() in codes), None)
        m = re.match(r"(\d{4}) (\w{3})\s+(\d+) (\d{2})(\d{2})(?::(\d{2}))?", f[2].strip())
        if not site or not m or int(m.group(1)) < 2016:
            continue
        t = datetime(int(m.group(1)), months[m.group(2)], int(m.group(3)), int(m.group(4)),
                     int(m.group(5)), int(m.group(6) or 0))
        pad = pads.get(norm(f[12]), f[12].strip())
        out.append((t, site, pad))
    return sorted(out)


# ---------------------------------------------------------- network details
def restriction_flags(site, cfg, refresh):
    """EarthScope StationXML: (net, sta) -> 'restricted' | 'open' (any epoch since 2016)."""
    lat, lon = cfg["center"]
    url = station_url("EarthScope", latitude=lat, longitude=lon,
                      maxradius=max(cfg["pressure_radius"], cfg["seismic_radius"]),
                      level="station", format="xml", includerestricted="true",
                      endafter="2016-01-01T00:00:00")
    status, text = cached_get(url, f"stationxml_{site}_EarthScope.xml", refresh, "station")
    flags, dois = {}, {}
    if status != 200:
        return flags, dois
    root = ET.fromstring(text.encode("utf-8"))
    ns = {"s": "http://www.fdsn.org/xml/station/1"}
    alt = "{http://www.iris.edu/xml/station/1/iris}alternateNetworkCodes"
    for net in root.findall("s:Network", ns):
        code = net.get("code")
        for ident in net.findall("s:Identifier", ns):
            if ident.get("type", "").upper() == "DOI":
                dois[(code, net.get("startDate", "")[:10])] = ident.text
        for sta in net.findall("s:Station", ns):
            rs = (sta.get("restrictedStatus") or "").lower()
            codes = sta.get(alt) or ""
            restricted = rs in ("closed", "partial") or ".RESTRICTED" in codes.split(",")
            key = (code, sta.get("code"))
            if restricted:
                flags[key] = "restricted"
            else:
                flags.setdefault(key, "open")
    return flags, dois


def network_details(nets_by_site, records, listed_all, xml_dois, refresh):
    """Name, dates, DOI and serving center per network epoch; station lists of temp nets."""
    status, text = cached_get("https://www.fdsn.org/ws/networks/1/query?format=json",
                              "fdsn_networks.json", refresh)
    registry = json.loads(text)["networks"] if status == 200 else []
    codes = sorted({n for nets in nets_by_site.values() for n in nets})
    temps = [c for c in codes if is_temporary(c)]
    es_net = {}
    if temps:
        st, txt = cached_get(station_url("EarthScope", network=",".join(temps), level="network",
                                         format="text", includerestricted="true"),
                             "net_temp_EarthScope.txt", refresh, "station")
        for line in txt.splitlines():
            if line.startswith("#") or not line.strip():
                continue
            f = [x.strip() for x in line.split("|")]
            es_net.setdefault(f[0], []).append(
                {"name": f[1], "start": f[2][:10], "end": f[3][:10], "stations": f[4]})
        st, txt = cached_get(station_url("EarthScope", network=",".join(temps), level="station",
                                         format="text", includerestricted="true"),
                             "sta_temp_EarthScope.txt", refresh, "station")
        temp_stations = []
        for line in txt.splitlines():
            if line.startswith("#") or not line.strip():
                continue
            f = [x.strip() for x in line.split("|")]
            temp_stations.append({"net": f[0], "sta": f[1], "lat": fnum(f[2]), "lon": fnum(f[3]),
                                  "site_name": f[5], "start": f[6][:10], "end": f[7][:10]})
    else:
        temp_stations = []

    def reg_entry(code, day):
        cands = [r for r in registry if r["fdsn_code"] == code]
        if not is_temporary(code):
            return cands[0] if cands else None
        for r in cands:
            if r["start_date"] <= day <= (r["end_date"] or "9999"):
                return r
        return None

    nets = {}
    for rec in records:
        code = rec["net"]
        ent = reg_entry(code, rec["start"] or "2016-01-01")
        key = code if not is_temporary(code) else f"{code}_{(ent or {}).get('start_date', rec['start'])[:4]}"
        rec["netkey"] = key
        if key in nets:
            continue
        doi = (ent or {}).get("doi") or ""
        if not doi:
            for (c, sd), d in xml_dois.items():
                if c == code and (ent is None or sd[:4] == key[-4:] or not is_temporary(code)):
                    doi = d
        n = {"code": code, "name": (ent or {}).get("name", ""), "doi": doi or None,
             "start": (ent or {}).get("start_date"), "end": (ent or {}).get("end_date"),
             "dc": rec["dc"], "listed_by": listed_all.get(code, [])}
        if is_temporary(code):
            for e in es_net.get(code, []):
                if n["start"] and e["start"][:4] == n["start"][:4]:
                    n.update(es_start=e["start"], es_end=e["end"], total_stations=e["stations"])
            n["stations"] = station_list(temp_stations, code, n.get("es_start") or n["start"],
                                         n.get("es_end") or n["end"])
        nets[key] = n
    # other epochs of the same temporary codes, kept only if they have stations near a site
    for code in temps:
        for e in es_net.get(code, []):
            if any(v["code"] == code and (v.get("es_start") or "")[:4] == e["start"][:4]
                   for v in nets.values()):
                continue
            sl = station_list(temp_stations, code, e["start"], e["end"])
            if not any(s["pad_km"] <= 200 for s in sl):
                continue
            ent = reg_entry(code, e["start"])
            nets[f"{code}_{e['start'][:4]}"] = {
                "code": code, "name": e["name"], "doi": (ent or {}).get("doi") or None,
                "start": e["start"], "end": e["end"], "dc": "EarthScope",
                "total_stations": e["stations"], "stations": sl,
                "note": "no seismic or pressure channels in the search"}
    # registered networks named after a launch site, with no station metadata yet
    words = ("KENNEDY", "CANAVERAL", "VANDENBERG")
    for ent in registry:
        if (ent["start_date"] or "") >= "2016" and any(w in (ent["name"] or "").upper()
                                                       for w in words):
            key = f"{ent['fdsn_code']}_{ent['start_date'][:4]}"
            if key not in nets:
                nets[key] = {"code": ent["fdsn_code"], "name": ent["name"],
                             "doi": ent["doi"] or None, "start": ent["start_date"],
                             "end": ent["end_date"], "dc": None, "stations": [],
                             "note": "in the FDSN registry; no station metadata at EarthScope"}
    return nets, registry


def nearest_pad(lat, lon):
    best = (None, None, 1e9)
    for site, cfg in SITES.items():
        for pad, ll in cfg["pads"].items():
            d = km(lat, lon, *ll)
            if d < best[2]:
                best = (site, pad, d)
    return best


def station_list(temp_stations, code, start, end):
    """Stations of one temporary-network epoch, one entry per station, nearest pad first."""
    out = {}
    for s in temp_stations:
        if s["net"] != code or not (start or "") <= s["start"] <= (end or "9999"):
            continue
        o = out.setdefault(s["sta"], dict(s))
        o["start"], o["end"] = min(o["start"], s["start"]), max(o["end"], s["end"])
    res = []
    for o in out.values():
        site, pad, d = nearest_pad(o["lat"], o["lon"])
        res.append({"sta": o["sta"], "lat": o["lat"], "lon": o["lon"], "start": o["start"],
                    "end": o["end"], "pad": pad, "pad_km": round(d, 1)})
    return sorted(res, key=lambda r: r["pad_km"])


def completeness_check(records, refresh):
    """Stations near the pads (any channel) that the channel queries did not return."""
    have = {(r["net"], r["sta"]) for r in records}
    missing = []
    for site, cfg in SITES.items():
        lat, lon = cfg["center"]
        radius = round(cfg["near_km"] / 111.2 + 0.1, 2)
        for center in CENTERS:
            st, txt = cached_get(station_url(center, latitude=lat, longitude=lon,
                                             maxradius=radius, level="station", format="text",
                                             endafter="2016-01-01T00:00:00",
                                             includerestricted="true"),
                                 f"check_{site}_{center}.txt", refresh, "station")
            for line in txt.splitlines() if st == 200 else []:
                if line.startswith("#") or not line.strip():
                    continue
                f = [x.strip() for x in line.split("|")]
                if f[0] in EXCLUDED_NETWORKS or f[0] == "SY" or (f[0], f[1]) in have:
                    continue
                s, pad, d = nearest_pad(fnum(f[2]), fnum(f[3]))
                if d <= cfg["near_km"] and not any(m["net"] == f[0] and m["sta"] == f[1]
                                                   for m in missing):
                    missing.append({"site": site, "net": f[0], "sta": f[1], "listed_by": center,
                                    "site_name": f[5], "start": f[6][:10], "end": f[7][:10],
                                    "pad": pad, "pad_km": round(d, 1)})
    return sorted(missing, key=lambda m: (m["site"], m["pad_km"]))


# ------------------------------------------------------------------- summary
def station_rows(records, site):
    by = {}
    for r in records:
        if r["site"] == site:
            by.setdefault((r["net"], r["sta"]), []).append(r)
    return by


def chan_summary(chs, kinds):
    groups = {}
    for c in chs:
        if c["kind"] in kinds:
            sps = c["sps"]
            sps = int(sps) if sps and sps == int(sps) else sps
            groups.setdefault((c["cha"][:2] + "?" if c["kind"].startswith("seismic") else c["cha"],
                               sps), None)
    return ", ".join(f"{k} {s}" for k, s in sorted(groups))


def print_summary(records, tests, nets, tables):
    for site, cfg in SITES.items():
        by = station_rows(records, site)
        pres = {k: v for k, v in by.items()
                if any(c["kind"] in ("infrasound", "barometer", "hydrophone") for c in v)}
        near = {k: v for k, v in by.items() if v[0]["pad_km"] <= cfg["near_km"] and
                any(c["kind"].startswith("seismic") for c in v)}
        n_open = sum(1 for k in by if tests.get(f"{k[0]}.{k[1]}", {}).get("open") is True)
        n_closed = sum(1 for k in by if tests.get(f"{k[0]}.{k[1]}", {}).get("open") is False)
        print(f"\n== {site}: {len(by)} stations, {sum(1 for r in records if r['site'] == site)} "
              f"channels; {len(pres)} with pressure; {len(near)} seismic within "
              f"{cfg['near_km']} km; tested open {n_open}, restricted {n_closed}")
        for title, group, kinds in (
                ("pressure", pres, ("infrasound", "barometer", "hydrophone")),
                (f"seismic <= {cfg['near_km']} km", near, ("seismic-velocity", "seismic-accel"))):
            rows = sorted(group.items(), key=lambda kv: kv[1][0]["pad_km"])
            if tables:
                print(f"\n| Station | Channels (sps) | km | Nearest pad | Dates | Center | Open |")
                print("| --- | --- | --- | --- | --- | --- | --- |")
            else:
                print(f"  -- {title} (nearest first)")
            for (net, sta), chs in rows:
                t = tests.get(f"{net}.{sta}")
                op = "untested" if not t else {True: "yes", False: "no", None: "?"}[t["open"]]
                kc = [c for c in chs if c["kind"] in kinds]
                start = min(c["start"] for c in kc)
                end = None if any(c["end"] is None for c in kc) else max(c["end"] for c in kc)
                dates = f"{start[:7]} to {end[:7] if end else 'now'}"
                line = (f"{net}.{sta}", chan_summary(chs, kinds), f"{chs[0]['pad_km']:.0f}",
                        chs[0]["pad"], dates, chs[0]["dc"], op)
                if tables:
                    print("| " + " | ".join(line) + " |")
                elif title == "pressure" or rows.index(((net, sta), chs)) < 30:
                    print("   {:<11} {:<34} {:>5} km {:<7} {:<22} {:<10} {}".format(*line))
    temps = {k: v for k, v in nets.items() if is_temporary(v["code"])}
    print("\n== temporary networks")
    for k, v in sorted(temps.items()):
        print(f"  {k}: {v['name']} {v.get('es_start') or v['start']} to "
              f"{v.get('es_end') or v['end']}, DOI {v['doi']}, {v.get('total_stations', '?')} "
              f"stations {v.get('note', '')}")
    print(f"\nrequests made this run: {N_REQUESTS}")


# ---------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--refresh", action="store_true", help="ignore the cache")
    ap.add_argument("--tables", action="store_true", help="print Markdown tables")
    ap.add_argument("--no-test", action="store_true", help="skip the dataselect tests")
    ap.add_argument("--offline", action="store_true",
                    help="make no requests; use cached answers only (uncached tests give null)")
    args = ap.parse_args()
    global OFFLINE
    OFFLINE = args.offline

    records, listed_all, nets_by_site, flags, xml_dois = [], {}, {}, {}, {}
    for site, cfg in SITES.items():
        print(f"querying stations near {site} ...")
        epochs = query_site(site, cfg, args.refresh)
        recs, listed = merge_channels(site, cfg, epochs)
        records += recs
        nets_by_site[site] = sorted({r["net"] for r in recs})
        for n, c in listed.items():
            listed_all.setdefault(n, set()).update(c)
        f, d = restriction_flags(site, cfg, args.refresh)
        flags.update(f)
        xml_dois.update(d)
    listed_all = {n: sorted(c) for n, c in listed_all.items()}

    # ----- which stations to test
    tests_path = _cache_path("dataselect_tests.json")
    cache = {}
    if os.path.exists(tests_path) and not args.refresh:
        with open(tests_path) as f:
            cache = json.load(f)
    tests = {}
    launches = [] if args.no_test else gcat_launches(args.refresh)
    if not args.no_test:
        for site, cfg in SITES.items():
            by = station_rows(records, site)
            must, rest = [], []
            per_temp = {}
            for key, chs in sorted(by.items(), key=lambda kv: kv[1][0]["pad_km"]):
                has_p = any(c["kind"] in ("infrasound", "barometer", "hydrophone") for c in chs)
                near = chs[0]["pad_km"] <= cfg["near_km"]
                if has_p or near:
                    must.append(key)
                elif is_temporary(key[0]):
                    per_temp.setdefault(key[0], []).append(key)
                else:
                    rest.append(key)
            sample = rest[::max(1, len(rest) // 8)][:8]
            for keys in per_temp.values():  # temporary networks further out: up to 5 each
                sample += keys[::max(1, len(keys) // 5)][:5]
            print(f"testing {len(must)} + {len(sample)} sampled stations at {site} ...")
            for key in must + sample:
                tests[f"{key[0]}.{key[1]}"] = test_station(by[key], listed_all, flags,
                                                           args.refresh, cache, launches)
                with open(tests_path, "w") as f:
                    json.dump(cache, f)
    for r in records:
        t = tests.get(f"{r['net']}.{r['sta']}")
        r["open"] = t["open"] if t else None

    nets, _ = network_details(nets_by_site, records, listed_all, xml_dois, args.refresh)
    unmatched = completeness_check(records, args.refresh)

    # ----- write
    out_records = []
    for r in sorted(records, key=lambda r: (r["site"], r["pad_km"], r["net"], r["sta"],
                                            r["loc"], r["cha"])):
        r = dict(r)
        r.pop("_epochs")
        out_records.append(r)
    doc = {
        "generated": iso(GENERATED) + "Z",
        "script": "tools/stage0/inventory.py",
        "query": {"pressure_channels": PRESSURE_CHANNELS, "seismic_channels": SEISMIC_CHANNELS,
                  "window": ["2016-01-01", "now"], "excluded_networks": sorted(EXCLUDED_NETWORKS),
                  "centers": CENTERS,
                  "sites": {s: {k: v for k, v in c.items()} for s, c in SITES.items()}},
        "networks": nets,
        "tests": tests,
        "unmatched_stations": unmatched,
        "channels": out_records,
    }
    blob = json.dumps(doc, separators=(",", ":"))
    if len(blob) > 1_000_000:  # keep stations within 60 km plus all pressure stations
        keep = {(r["net"], r["sta"]) for r in out_records
                if r["pad_km"] <= 60 or r["kind"] in ("infrasound", "barometer", "hydrophone")}
        doc["channels"] = [r for r in out_records if (r["net"], r["sta"]) in keep]
        doc["trimmed"] = "channels limited to stations within 60 km plus all pressure stations"
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("{\n")
        items = list(doc.items())
        for i, (k, v) in enumerate(items):
            sep = "," if i < len(items) - 1 else ""
            if k == "channels":
                f.write(f'"{k}":[\n' + ",\n".join(json.dumps(r, separators=(",", ":"))
                                                  for r in v) + f"\n]{sep}\n")
            else:
                f.write(f'"{k}":' + json.dumps(v, separators=(",", ":")) + f"{sep}\n")
        f.write("}\n")
    print(f"wrote {os.path.relpath(OUT)}: {len(doc['channels'])} channels, "
          f"{os.path.getsize(OUT) / 1e3:.0f} kB")
    print_summary(records, tests, nets, args.tables)
    if unmatched:
        print(f"\nstations near the pads with none of the searched channels: {len(unmatched)}")
        for m in unmatched:
            print(f"  {m['site']:<10} {m['net']}.{m['sta']:<7} {m['pad_km']:>6.1f} km  "
                  f"{m['start']} to {m['end'] or 'now'}  ({m['listed_by']}: {m['site_name']})")


if __name__ == "__main__":
    main()
