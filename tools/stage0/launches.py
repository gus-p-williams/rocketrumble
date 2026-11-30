"""Stage 0 launch history: Vandenberg SFB and Cape Canaveral / KSC since 2016-01-01.

What it does
------------
Builds one list of launches (liftoff time, pad, vehicle, booster landings) from:

1. Launch Library 2 (LL2, The Space Devs), API 2.3.0, **development server**
   (lldev.thespacedevs.com, no rate limit). It only holds a rolling window of about one year
   (on 2026-11-30 its oldest launch was 2025-11-30), so it supplies full detail for that window.
2. LL2 **production server** (ll.thespacedevs.com), at most 3 requests per run, in this order:
   - 2 requests (landings endpoint, mode=normal): every booster landing at the land landing
     zones LZ-1 + LZ-2, and LZ-4 + LZ-40 (all years, one page each). These are the "return to
     launch site" (RTLS) landings before the dev window. A landing record has no launch id, so
     its liftoff time is taken as the booster's previous_flight_date + turn_around_time (or
     first_launch_date on a first flight); inside the dev window this reproduced every LL2 net
     exactly. The landing is then attached to the GCAT launch at that time.
   - 1 request: launches of the last 60 days (mode=detailed), to update the dev server's stale
     statuses. On 2026-11-30 this request failed (HTTP 504 from Cloudflare) and was not
     repeated, so the dev data stand for the recent launches too.
3. GCAT (J. McDowell, planet4589.org/space/gcat), launch.tsv: the launch list before the dev
   window (times, pads, vehicles), and a cross-check of LL2 liftoff times. GCAT pad codes are
   mapped to LL2 pads (dev /pads/) for names and coordinates; others use GCAT lp.tsv.
   Provider codes are named from GCAT orgs.tsv.

LL2 records are kept when their status is Success, Failure, Partial Failure (or In Flight /
Deployed, which also mean liftoff happened); Go, TBD, TBC and Hold are dropped. GCAT records
are orbital and suborbital launches from the two sites (pad explosions, pad aborts and
non-launches excluded); ICBM/missile-defense tests are kept and flagged by their GCAT
launch code.

Output
------
- tools/stage0/data/launches.json  {"provenance": ..., "crosscheck": ..., "launches": [...]}
- tools/stage0/data/launches.csv   one row per launch (the Launch List upload format example):
  time_utc, site, pad, pad_lat, pad_lon, vehicle, name, landing_types, landing_locations

How to run
----------
    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/stage0/launches.py
    (standard library only; any Python 3.9+)

Options: --no-prod (no production requests; cached production pages are still used),
--max-prod N (allow at most N production requests this run, N <= 3), --refresh (re-fetch the
dev pages and GCAT instead of using the cache).

Request budget
--------------
Raw pages are cached in tools/stage0/.cache/ (git-ignored); a re-run with a warm cache makes
no requests. Production (anonymous limit: 15 calls per hour per IP) is capped at
MAX_PROD_REQUESTS = 3 per run and stops at the first error (errors are not cached). The
landing pages are fetched once; the recent-update request is keyed by its start date, so a
re-run (on any day, while it has not yet succeeded) makes 1 production request. The dev server
takes 6 requests (2 launch pages, 1 window probe, 3 pad lists), GCAT 3 downloads.
"""

import argparse
import csv
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

UA = "rocketrumble-stage0/0.1"
DEV = "https://lldev.thespacedevs.com/2.3.0"
PROD = "https://ll.thespacedevs.com/2.3.0"
GCAT_LAUNCH = "https://planet4589.org/space/gcat/tsv/launch/launch.tsv"
GCAT_LP = "https://planet4589.org/space/gcat/tsv/tables/lp.tsv"
GCAT_ORGS = "https://planet4589.org/space/gcat/tsv/tables/orgs.tsv"

HERE = Path(__file__).resolve().parent
CACHE = HERE / ".cache"
DATA = HERE / "data"

START = "2016-01-01"
LOCATIONS = {11: "vandenberg", 12: "cape", 27: "cape"}
# LL2 landing locations on land at our sites (config/landing_locations, checked 2026-11-30)
LAND_ZONES = {4: "LZ-1", 5: "LZ-2", 7: "LZ-4", 62: "LZ-40"}
KEEP_STATUS = {"Success", "Failure", "Partial Failure", "In Flight", "Deployed"}
MAX_PROD_REQUESTS = 3
RECENT_DAYS = 60
MATCH_WINDOW_S = 600  # GCAT cross-check: same site, liftoff within +-10 min

# GCAT launch site codes for our two sites (sites.tsv), and their LL2 location ids
GCAT_SITES = {
    "CC": 12, "CCAFS1": 12, "CCSFS": 12, "SPFLA": 12, "KSC": 27,
    "V": 11, "VS": 11, "VSFB": 11, "VSFBS": 11,
}
# GCAT pad code -> LL2 pad id (pads seen in LL2 for these launch complexes)
GCAT_PAD_TO_LL2 = {
    "LC40": 80, "SLC40": 80, "SLC41": 29, "SLC37B": 38, "LC39A": 87, "LC39B": 4,
    "SLC46": 27, "LC16": 92, "LC36": 121, "SLC36B": 122, "LC36B": 122,  # LL2: New Glenn = 36A
    "SLC4E": 16, "SLC6": 11, "SLC2W": 39, "SLC8": 8, "576E": 55, "SLC3E": 24,
}

MONTHS = {m: i for i, m in enumerate(
    "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), start=1)}

prod_requests = 0
prod_blocked = False
log_fetches = []  # (server, url, cache file, fetched_utc, from_cache)
fetch_errors = []  # {"server", "url", "error", "utc"}


# --------------------------------------------------------------------------- fetching

def http_get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return resp.read()


def cached_json(server, url, name, refresh=False):
    """GET url as JSON, cached in .cache/ll2/<name>.json with the URL and fetch time."""
    global prod_requests, prod_blocked
    path = CACHE / "ll2" / f"{name}.json"
    if path.exists() and not refresh:
        wrap = json.loads(path.read_text(encoding="utf-8"))
        log_fetches.append((server, url, path.name, wrap["fetched_utc"], True))
        return wrap
    if server == "prod":
        if prod_blocked or prod_requests >= MAX_PROD_REQUESTS:
            print(f"  production budget used or blocked; skipping {url}")
            return None
        prod_requests += 1
    print(f"  GET [{server}] {url}")
    try:
        body = http_get(url)
    except (urllib.error.URLError, TimeoutError) as e:
        msg = f"HTTP {e.code}" if isinstance(e, urllib.error.HTTPError) else repr(e)
        print(f"  {msg} for {url}")
        fetch_errors.append({"server": server, "url": url, "error": msg, "utc": now_iso()})
        if server == "prod":
            prod_blocked = True
        return None
    wrap = {"url": url, "fetched_utc": now_iso(), "data": json.loads(body)}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(wrap), encoding="utf-8")
    log_fetches.append((server, url, path.name, wrap["fetched_utc"], False))
    return wrap


def paged(server, first_url, prefix, refresh=False, max_pages=50):
    """Follow `next` links; each page cached under <prefix>_off<offset>."""
    results, wraps, url = [], [], first_url
    for _ in range(max_pages):
        off = int(urllib.parse.parse_qs(urllib.parse.urlparse(url).query).get("offset", ["0"])[0])
        wrap = cached_json(server, url, f"{prefix}_off{off:05d}", refresh)
        if wrap is None:
            break
        wraps.append(wrap)
        results.extend(wrap["data"]["results"])
        url = wrap["data"].get("next")
        if not url:
            break
    return results, wraps


def cached_text(url, name, refresh=False):
    path = CACHE / "gcat" / name
    meta = path.with_suffix(path.suffix + ".fetched")
    if path.exists() and meta.exists() and not refresh:
        log_fetches.append(("gcat", url, name, meta.read_text().strip(), True))
        return path.read_text(encoding="utf-8")
    print(f"  GET [gcat] {url}")
    body = http_get(url).decode("utf-8")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(body, encoding="utf-8")
    meta.write_text(now_iso())
    log_fetches.append(("gcat", url, name, meta.read_text().strip(), False))
    return body


# --------------------------------------------------------------------------- helpers

def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso(s):
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


def iso(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_duration(s):
    """ISO 8601 duration like P40DT3H27M46S -> timedelta."""
    m = re.fullmatch(r"P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?", s or "")
    if not m:
        return None
    d, h, mi, sec = m.groups()
    return timedelta(days=int(d or 0), hours=int(h or 0), minutes=int(mi or 0),
                     seconds=float(sec or 0))


def pad_code(name):
    """'Space Launch Complex 40' -> 'SLC-40', 'Launch Complex 39A' -> 'LC-39A'."""
    m = re.match(r"(Space Launch Complex|Launch Complex)\s+(\S+)", name or "")
    if m:
        return ("SLC-" if m.group(1).startswith("Space") else "LC-") + m.group(2)
    return name


def num(x):
    try:
        return round(float(x), 6)
    except (TypeError, ValueError):
        return None


# --------------------------------------------------------------------------- LL2

def norm_ll2(r):
    pad = r.get("pad") or {}
    loc_id = (pad.get("location") or {}).get("id")
    conf = (r.get("rocket") or {}).get("configuration") or {}
    fams = conf.get("families") or []
    top = [f for f in fams if not f.get("parent")] or fams
    boosters = []
    for st in (r.get("rocket") or {}).get("launcher_stage") or []:
        ld = st.get("landing") or {}
        ll = ld.get("landing_location") or {}
        boosters.append({
            "serial": (st.get("launcher") or {}).get("serial_number"),
            "stage_type": st.get("type"),
            "landing_attempt": ld.get("attempt"),
            "landing_success": ld.get("success"),
            "landing_type": (ld.get("type") or {}).get("abbrev"),
            "landing_location": ll.get("name"),
            "landing_abbrev": ll.get("abbrev"),
            "landing_lat": num(ll.get("latitude")),
            "landing_lon": num(ll.get("longitude")),
        })
    return {
        "id": r["id"],
        "source": "ll2",
        "name": r.get("name"),
        "net": r.get("net"),
        "net_precision": (r.get("net_precision") or {}).get("abbrev"),
        "status": (r.get("status") or {}).get("abbrev"),
        "site": LOCATIONS.get(loc_id),
        "location_id": loc_id,
        "pad": {"id": pad.get("id"), "name": pad.get("name"), "code": pad_code(pad.get("name")),
                "lat": num(pad.get("latitude")), "lon": num(pad.get("longitude"))},
        "vehicle": conf.get("full_name") or conf.get("name"),
        "family": top[0]["name"] if top else None,
        "provider": (r.get("launch_service_provider") or {}).get("name"),
        "launch_designator": r.get("launch_designator"),
        "kind": "suborbital" if ((r.get("mission") or {}).get("orbit") or {}).get("abbrev")
                == "Sub" else "orbital",
        "landings_source": "ll2_launch",
        "boosters": boosters,
        "last_updated": r.get("last_updated"),
    }


def landing_flight_time(rec):
    """Liftoff time of the flight a landing record belongs to (landings carry no launch id)."""
    fs = rec.get("firststage") or {}
    pfd, tat = fs.get("previous_flight_date"), parse_duration(fs.get("turn_around_time"))
    if pfd and tat is not None:
        return parse_iso(pfd) + tat, "previous_flight_date + turn_around_time"
    launcher = fs.get("launcher") or {}
    if fs.get("launcher_flight_number") == 1 and launcher.get("first_launch_date"):
        return parse_iso(launcher["first_launch_date"]), "launcher first_launch_date"
    return None, None


def norm_landing(rec):
    fs = rec.get("firststage") or {}
    ll = rec.get("landing_location") or {}
    t, how = landing_flight_time(rec)
    return {
        "landing_id": rec.get("id"),
        "flight_time": iso(t) if t else None,
        "flight_time_from": how,
        "site": LOCATIONS.get((ll.get("location") or {}).get("id")),
        "booster": {
            "serial": (fs.get("launcher") or {}).get("serial_number"),
            "stage_type": fs.get("type"),
            "flight_number": fs.get("launcher_flight_number"),
            "landing_attempt": rec.get("attempt"),
            "landing_success": rec.get("success"),
            "landing_type": (rec.get("type") or {}).get("abbrev"),
            "landing_location": ll.get("name"),
            "landing_abbrev": ll.get("abbrev"),
            "landing_lat": num(ll.get("latitude")),
            "landing_lon": num(ll.get("longitude")),
        },
        "description": rec.get("description"),
    }


# --------------------------------------------------------------------------- GCAT

def parse_vague(s):
    """GCAT vague date -> (datetime start, precision, uncertain). Precision: SEC, MIN, HR, DAY."""
    s = s.strip()
    unc = s.endswith("?")
    s = s.rstrip("?").rstrip("s").strip()
    m = re.fullmatch(r"(\d{4}) (\w{3}) +(\d{1,2})(?: (\d{2})(\d{2})(?::(\d{2})(?:\.(\d+))?)?)?", s)
    if not m:
        return None, None, unc
    y, mon, d, hh, mm, ss, frac = m.groups()
    if mon not in MONTHS:
        return None, None, unc
    dt = datetime(int(y), MONTHS[mon], int(d), tzinfo=timezone.utc)
    if hh is None:
        return dt, "DAY", unc
    dt += timedelta(hours=int(hh), minutes=int(mm))
    if ss is None:
        return dt, "MIN", unc
    dt += timedelta(seconds=int(ss) + (float("0." + frac) if frac else 0.0))
    return dt, "SEC", unc


def load_gcat(text):
    rows = []
    header = None
    meta = {}
    for line in text.splitlines():
        if line.startswith("#"):
            if header is None:
                header = [h.strip() for h in line.lstrip("#").split("\t")]
            elif "Updated" in line:
                meta["updated"] = line.lstrip("# ").strip()
            continue
        f = [x.strip() for x in line.split("\t")]
        rows.append(dict(zip(header, f)))
    return rows, meta


def gcat_status(code):
    """LaunchCode e.g. OS, OF, MS, OS75, OF40 -> (category letter, LL2-like status or None)."""
    code = (code or "").strip()
    if len(code) < 2:
        return code[:1], None
    cat, rest = code[0], code[1:]
    letter, digits = rest[0], rest[1:]
    if letter == "S":
        return cat, "Partial Failure" if digits else "Success"
    if letter == "F":
        return cat, "Partial Failure" if digits else "Failure"
    if letter == "U":
        return cat, "Unknown"
    return cat, None  # E pad explosion, A pad abort, Z not a launch


def gcat_launches(rows):
    out = []
    for r in rows:
        loc = GCAT_SITES.get(r.get("Launch_Site"))
        if loc is None:
            continue
        dt, prec, unc = parse_vague(r.get("Launch_Date", ""))
        if dt is None or dt < parse_iso(START + "T00:00:00Z"):
            continue
        cat, status = gcat_status(r.get("LaunchCode"))
        out.append({"row": r, "dt": dt, "precision": prec, "uncertain": unc,
                    "location_id": loc, "site": LOCATIONS[loc], "category": cat,
                    "status": status})
    return out


def gcat_name(r):
    """'<LV_Type> | <Flight> / <Mission>' (GCAT's own naming; the two columns vary in use)."""
    parts = []
    for k in ("Flight", "Mission"):
        v = r.get(k)
        if v and v != "-" and v not in parts:
            parts.append(v)
    return f"{r.get('LV_Type')} | {' / '.join(parts)}" if parts else r.get("LV_Type")


def gcat_record(g, ll2_pads, gcat_lp, gcat_orgs):
    r = g["row"]
    pad_id = GCAT_PAD_TO_LL2.get(r.get("Launch_Pad", "").rstrip("?"))
    if pad_id and pad_id in ll2_pads:
        p = ll2_pads[pad_id]
        pad = {"id": pad_id, "name": p["name"], "code": pad_code(p["name"]),
               "lat": num(p["latitude"]), "lon": num(p["longitude"])}
    else:
        code = r.get("Launch_Pad", "").rstrip("?")
        lp = gcat_lp.get((r.get("Launch_Site"), code)) or next(
            (v for (site, c), v in gcat_lp.items()
             if c == code and GCAT_SITES.get(site) == g["location_id"]), None)
        pad = {"id": None, "name": lp["Name"] if lp else r.get("Launch_Pad"),
               "code": r.get("Launch_Pad"),
               "lat": num(lp["Latitude"]) if lp else None,
               "lon": num(lp["Longitude"]) if lp else None}
    return {
        "id": "gcat:" + r["Launch_Tag"],
        "source": "gcat",
        "name": gcat_name(r),
        "net": iso(g["dt"]),
        "net_precision": g["precision"] + ("?" if g["uncertain"] else ""),
        "status": g["status"],
        "site": g["site"],
        "location_id": g["location_id"],
        "pad": pad,
        "vehicle": r.get("LV_Type"),
        "family": None,
        "provider": (gcat_orgs.get(r.get("Agency", "").rstrip("?")) or {}).get("Name")
                    or r.get("Agency"),
        "provider_code": r.get("Agency"),
        "launch_designator": r["Launch_Tag"],
        "kind": {"O": "orbital", "D": "orbital", "N": "orbital", "M": "missile",
                 "L": "missile"}.get(g["category"], "suborbital"),
        "gcat_launch_code": r.get("LaunchCode"),
        "gcat_flight_id": r.get("Flight_ID"),
        "landings_source": "ll2_lz_landings",
        "boosters": [],
    }


# --------------------------------------------------------------------------- matching

def nearest(t, site, pool, key_t, window=MATCH_WINDOW_S):
    best, bd = None, None
    for c in pool.get(site, []):
        d = (t - key_t(c)).total_seconds()
        if abs(d) <= window and (bd is None or abs(d) < abs(bd)):
            best, bd = c, d
    return best, bd


def diff_bins(diffs):
    bins = Counter()
    for d in diffs:
        a = abs(d)
        bins["0 s" if a < 0.5 else "1 s" if a <= 1 else "2-5 s" if a <= 5 else
             "6-60 s" if a <= 60 else ">60 s"] += 1
    return {k: bins[k] for k in ("0 s", "1 s", "2-5 s", "6-60 s", ">60 s") if bins[k]}


def crosscheck(records, gl, label):
    """Compare record liftoff times (LL2) with GCAT. Returns a summary dict.

    A record matches the GCAT launch with the same international designator (LL2
    launch_designator = GCAT Launch_Tag) at the same site, else the nearest GCAT launch at the
    same site within +-10 min.
    """
    pool = defaultdict(list)
    by_tag = {}
    for g in gl:
        pool[g["site"]].append(g)
        by_tag[g["row"]["Launch_Tag"]] = g
    used, rows = set(), []
    for rec in records:
        t = parse_iso(rec["net"])
        g = by_tag.get(rec.get("launch_designator") or "")
        if g is not None and g["site"] == rec["site"]:
            d, how = (t - g["dt"]).total_seconds(), "designator"
        else:
            g, d = nearest(t, rec["site"], pool, lambda c: c["dt"])
            how = "time"
        if g is None:
            rows.append({"id": rec["id"], "name": rec["name"], "net": rec["net"], "gcat": None})
            continue
        used.add(g["row"]["Launch_Tag"])
        rows.append({"id": rec["id"], "name": rec["name"], "net": rec["net"],
                     "gcat": g["row"]["Launch_Tag"], "gcat_date": g["row"]["Launch_Date"],
                     "gcat_precision": g["precision"] + ("?" if g["uncertain"] else ""),
                     "matched_by": how, "diff_s": round(d, 3)})
    matched = [x for x in rows if x["gcat"]]
    sec = [x["diff_s"] for x in matched if x["gcat_precision"] == "SEC"]
    mins = [x["diff_s"] for x in matched if x["gcat_precision"].startswith("MIN")]
    other = [x for x in matched if not (x["gcat_precision"] == "SEC"
                                        or x["gcat_precision"].startswith("MIN"))]
    flagged = []
    for x in matched:
        d, p = x["diff_s"], x["gcat_precision"]
        if p.startswith("SEC") and abs(d) > 5:
            flagged.append(x)
        elif p.startswith("MIN") and not (-5 <= d < 65):
            flagged.append(x)
        elif not (p.startswith("SEC") or p.startswith("MIN")):
            flagged.append(x)
    return {
        "label": label,
        "records": len(rows),
        "matched": len(matched),
        "matched_by": dict(Counter(x["matched_by"] for x in matched)),
        "match_rate": round(len(matched) / len(rows), 4) if rows else None,
        "gcat_precision": dict(Counter(x["gcat_precision"] for x in matched)),
        "diff_bins_gcat_sec": diff_bins(sec),
        "diff_bins_gcat_min_ll2_minus_gcat": dict(Counter(
            "0-59 s (inside GCAT minute)" if 0 <= d < 60 else "outside" for d in mins)),
        "flagged_over_5s": flagged,
        "unmatched": [x for x in rows if not x["gcat"]],
        "other_precision": other,
        "_used_tags": sorted(used),
    }


# --------------------------------------------------------------------------- main

def main():
    global MAX_PROD_REQUESTS, prod_blocked
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--no-prod", action="store_true", help="make no production requests")
    ap.add_argument("--refresh", action="store_true", help="re-fetch dev pages and GCAT")
    ap.add_argument("--max-prod", type=int, default=MAX_PROD_REQUESTS,
                    help=f"production requests allowed this run (at most {MAX_PROD_REQUESTS})")
    args = ap.parse_args()
    MAX_PROD_REQUESTS = max(0, min(args.max_prod, MAX_PROD_REQUESTS))
    if args.no_prod:
        prod_blocked = True
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)

    print("LL2 dev server: launch history window")
    q = (f"location__ids=11,12,27&net__gte={START}&ordering=net&limit=100&mode=detailed")
    dev_raw, dev_wraps = paged("dev", f"{DEV}/launches/previous/?{q}", "dev_launches_previous",
                               args.refresh)
    win = cached_json("dev", f"{DEV}/launches/?ordering=net&limit=1&mode=list",
                      "dev_window_oldest", args.refresh)
    dev_window_start = win["data"]["results"][0]["net"] if win else None
    ll2_pads = {}
    for loc in sorted(LOCATIONS):  # one page each; unordered paging skips pads
        pads_raw, _ = paged("dev", f"{DEV}/pads/?location__id={loc}&ordering=id&limit=100",
                            f"dev_pads_loc{loc}", args.refresh)
        ll2_pads.update({p["id"]: p for p in pads_raw})

    # Landings first: they are the only LL2 source before the dev window. One request per pair
    # of zones keeps each answer under 100 records (one page) and small (mode=normal has every
    # field needed; mode=detailed timed out once, 2026-11-30).
    print("LL2 production: landings at LZ-1, LZ-2 (Cape) and LZ-4, LZ-40")
    land_raw, land_count, land_urls = [], {}, []
    for ids, label in (("4,5", "lz1_lz2"), ("7,62", "lz4_lz40")):
        url = f"{PROD}/landings/?landing_location__ids={ids}&ordering=id&limit=100&mode=normal"
        land_urls.append(url)
        raw, wraps = paged("prod", url, f"prod_landings_{label}", max_pages=2)
        land_raw += raw
        land_count[ids] = wraps[0]["data"]["count"] if wraps else None

    print("LL2 production: recent update")
    since = (today - timedelta(days=RECENT_DAYS)).strftime("%Y-%m-%d")
    q_recent = f"location__ids=11,12,27&net__gte={since}&ordering=net&limit=100&mode=detailed"
    rec_wrap = cached_json("prod", f"{PROD}/launches/previous/?{q_recent}",
                           f"prod_launches_previous_since_{since}")
    prod_recent = rec_wrap["data"]["results"] if rec_wrap else []
    if rec_wrap and rec_wrap["data"].get("next"):
        print("  WARNING: recent update has more than one page; only the first was used")

    print("GCAT launch list")
    gtext = cached_text(GCAT_LAUNCH, "launch.tsv", args.refresh)
    grows, gmeta = load_gcat(gtext)
    lptext = cached_text(GCAT_LP, "lp.tsv", args.refresh)
    lprows, _ = load_gcat(lptext)
    gcat_lp = {(r.get("Site"), r.get("Code")): r for r in lprows}
    orgrows, _ = load_gcat(cached_text(GCAT_ORGS, "orgs.tsv", args.refresh))
    gcat_orgs = {r.get("Code"): r for r in orgrows}
    gl_all = gcat_launches(grows)
    gl = [g for g in gl_all if g["status"] is not None]
    gcat_rows = {g["row"]["Launch_Tag"]: g["row"] for g in gl}

    # ---- merge LL2 (production wins), filter statuses
    merged = {r["id"]: ("dev", r) for r in dev_raw}
    for r in prod_recent:
        merged[r["id"]] = ("prod", r)
    ll2, dropped = [], Counter()
    stale_go = []
    for src, r in merged.values():
        st = (r.get("status") or {}).get("abbrev")
        if st not in KEEP_STATUS:
            dropped[st] += 1
            if st in ("Go", "TBD", "TBC", "Hold") and r["net"] < iso(today - timedelta(days=RECENT_DAYS)):
                stale_go.append((r["net"], r["name"], st))
            continue
        n = norm_ll2(r)
        n["ll2_server"] = src
        if n["site"] is None:
            continue
        ll2.append(n)
    ll2.sort(key=lambda x: x["net"])
    ll2_start = dev_window_start or (ll2[0]["net"] if ll2 else None)

    # ---- landings at land zones -> derived flight times
    landings = [norm_landing(x) for x in land_raw]

    # ---- GCAT cross-check of LL2 window records
    cc_ll2 = crosscheck(ll2, gl, "LL2 launches (dev window + production update) vs GCAT")

    # ---- pre-window records from GCAT
    t0 = parse_iso(ll2_start)
    pre = [gcat_record(g, ll2_pads, gcat_lp, gcat_orgs) for g in gl if g["dt"] < t0]
    # in-window GCAT launches with no LL2 match (kept, flagged)
    used = set(cc_ll2["_used_tags"])
    extra = [gcat_record(g, ll2_pads, gcat_lp, gcat_orgs) for g in gl
             if g["dt"] >= t0 and g["row"]["Launch_Tag"] not in used]
    for e in extra:
        e["note"] = "in the LL2 window but not in LL2"

    # ---- attach LZ landings to pre-window GCAT records; check LL2 window ones
    by_site = defaultdict(list)
    for rec in pre + ll2:
        by_site[rec["site"]].append(rec)
    land_rows = []
    for L in landings:
        if not L["flight_time"] or L["flight_time"] < START or L["flight_time"] > iso(today
                                                                                   + timedelta(days=1)):
            land_rows.append({**L, "match": None})
            continue
        rec, d = nearest(parse_iso(L["flight_time"]), L["site"], by_site,
                         lambda c: parse_iso(c["net"]))
        land_rows.append({**L, "match": rec["id"] if rec else None,
                          "match_diff_s": round(d, 1) if rec else None})
        if rec and rec["source"] == "gcat":
            b = dict(L["booster"])
            gtext = " ".join(str(rec.get(k) or "") for k in ("gcat_flight_id", "name"))
            gtext += " " + " ".join(gcat_rows[rec["launch_designator"]].get(k, "")
                                    for k in ("Flight", "Mission", "FlightCode"))
            b["serial_in_gcat"] = bool(b["serial"]) and b["serial"] in gtext
            rec["boosters"].append(b)
            rec["ll2_net"] = L["flight_time"]  # LL2 liftoff time, from the landing record
    # LZ landings recorded on the LL2 launch itself vs the landings endpoint
    ll2_lz = {(r["id"], b["serial"]) for r in ll2 for b in r["boosters"]
              if b["landing_abbrev"] in LAND_ZONES.values()}
    ep_lz = {(x["match"], x["booster"]["serial"]) for x in land_rows if x["match"]
             and not x["match"].startswith("gcat:")}
    window_landing_check = {
        "ll2_launch_lz_boosters": len(ll2_lz),
        "landings_endpoint_matched_in_window": len(ep_lz),
        "only_on_launch_record": sorted(f"{a} {b}" for a, b in ll2_lz - ep_lz),
        "only_on_landings_endpoint": sorted(f"{a} {b}" for a, b in ep_lz - ll2_lz),
    }

    # cross-check of the derived (pre-window) landing flight times against GCAT
    derived = [{"id": f"landing:{x['landing_id']}", "name": x["booster"]["serial"],
                "net": x["flight_time"], "site": x["site"]}
               for x in land_rows if x["flight_time"] and START <= x["flight_time"] < ll2_start]
    cc_land = crosscheck(derived, gl, "LZ landing flight times (pre-window, derived) vs GCAT")

    launches = sorted(pre + ll2 + extra, key=lambda x: x["net"])
    for rec in launches:
        rec.pop("last_updated", None)

    # ---- write outputs
    DATA.mkdir(parents=True, exist_ok=True)
    fetched = defaultdict(list)
    for server, url, fname, when, from_cache in log_fetches:
        fetched[server].append({"url": url, "cache": fname, "fetched_utc": when})
    prov = {
        "generated_utc": now_iso(),
        "script": "tools/stage0/launches.py",
        "start": START,
        "sites": {"vandenberg": "LL2 location 11 (Vandenberg SFB)",
                  "cape": "LL2 locations 12 (Cape Canaveral SFS) and 27 (Kennedy Space Center)"},
        "sources": [
            {"name": "Launch Library 2 (The Space Devs), API 2.3.0, development server",
             "endpoint": f"{DEV}/launches/previous/?{q}",
             "use": "full launch records (pads, boosters, landings) inside the dev window",
             "window_start": dev_window_start, "records": len(dev_raw),
             "requests": fetched["dev"]},
            {"name": "Launch Library 2, production server, recent update",
             "endpoint": f"{PROD}/launches/previous/?{q_recent}",
             "use": f"statuses and landings of the last {RECENT_DAYS} days (overrides dev)",
             "records": len(prod_recent)},
            {"name": "Launch Library 2, production server, landings at land zones",
             "endpoint": land_urls,
             "use": "RTLS booster landings before the dev window; flight time derived from "
                    "previous_flight_date + turn_around_time",
             "records": len(land_raw), "count_reported": land_count},
            {"name": "GCAT launch list (J. McDowell)", "endpoint": GCAT_LAUNCH,
             "also": [GCAT_LP, GCAT_ORGS], "gcat_updated": gmeta.get("updated"),
             "use": "launches before the dev window; cross-check of LL2 liftoff times",
             "citation": "McDowell, Jonathan C., 2020. General Catalog of Artificial Space "
                         "Objects, https://planet4589.org/space/gcat (CC-BY-4.0)",
             "requests": fetched["gcat"]},
        ],
        "production_requests_this_run": prod_requests,
        "production_requests": fetched["prod"],
        "recent_update": "applied" if rec_wrap else
            "not fetched (budget, --no-prod or an error); dev data stand for recent launches "
            "(on 2026-11-30 the request returned HTTP 504 and was not repeated)",
        "fetch_errors_this_run": fetch_errors,
        "counts": {
            "launches": len(launches),
            "from_ll2": len(ll2), "from_gcat_before_window": len(pre),
            "from_gcat_in_window_not_in_ll2": len(extra),
            "ll2_dropped_by_status": dict(dropped),
            "ll2_stale_not_launched_older_than_update": stale_go,
            "lz_landings": len(land_raw),
        },
        "notes": [
            "LL2 records (source 'll2') carry full booster/landing data (landings_source "
            "'ll2_launch'). GCAT records (source 'gcat') carry only landings at LZ-1/LZ-2/"
            "LZ-4/LZ-40 found on LL2's landings endpoint (landings_source 'll2_lz_landings'); "
            "an empty boosters list there means no land landing, not 'no landing at all'.",
            "GCAT times are first motion; a GCAT time without seconds (net_precision MIN) "
            "means the liftoff was inside that minute. '?' marks an uncertain GCAT time.",
            "GCAT records keep missile and test launches (kind 'missile' or 'suborbital'); "
            "LL2 does not list most of these.",
            "GCAT records with a land landing also carry ll2_net: LL2's liftoff time for that "
            "flight, derived from the landing record (booster previous_flight_date + "
            "turn_around_time, or first_launch_date on a first flight). Inside the dev window "
            "this derivation reproduced every LL2 net exactly.",
        ],
    }
    out = {"provenance": prov,
           "crosscheck": {"ll2_vs_gcat": {k: v for k, v in cc_ll2.items() if k != "_used_tags"},
                          "lz_landing_times_vs_gcat": {k: v for k, v in cc_land.items()
                                                       if k != "_used_tags"},
                          "lz_landings": land_rows,
                          "window_landing_check": window_landing_check},
           "launches": launches}
    (DATA / "launches.json").write_text(json.dumps(out, indent=1, ensure_ascii=False),
                                        encoding="utf-8")
    with open(DATA / "launches.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["time_utc", "site", "pad", "pad_lat", "pad_lon", "vehicle", "name",
                    "landing_types", "landing_locations"])
        for r in launches:
            att = [b for b in r["boosters"] if b.get("landing_attempt") or b.get("landing_type")]
            w.writerow([r["net"], r["site"], r["pad"]["code"], r["pad"]["lat"], r["pad"]["lon"],
                        r["vehicle"], r["name"],
                        ";".join(b.get("landing_type") or "" for b in att),
                        ";".join(b.get("landing_abbrev") or b.get("landing_location") or ""
                                 for b in att)])

    # ---- console summary
    print(f"\nwrote {DATA / 'launches.json'} and launches.csv: {len(launches)} launches "
          f"({len(ll2)} LL2, {len(pre)} GCAT before {ll2_start}, {len(extra)} GCAT-only in window)")
    print(f"production requests this run: {prod_requests}")
    per = Counter((r["net"][:4], r["site"], r["kind"] == "orbital") for r in launches)
    years = sorted({y for y, _, _ in per})
    print("year  vandenberg (orbital + other)  cape (orbital + other)")
    for y in years:
        v, c = [(per[(y, s, True)], per[(y, s, False)]) for s in ("vandenberg", "cape")]
        print(f"{y}  {v[0]:4d} + {v[1]:2d}  {c[0]:4d} + {c[1]:2d}")
    print("net_precision (LL2):", dict(Counter(r["net_precision"] for r in ll2)))
    print("net_precision (GCAT recs):", dict(Counter(r["net_precision"] for r in pre + extra)))
    for c in (cc_ll2, cc_land):
        print(f"{c['label']}: {c['matched']}/{c['records']} matched; "
              f"GCAT SEC diffs {c['diff_bins_gcat_sec']}; "
              f"GCAT MIN {c['diff_bins_gcat_min_ll2_minus_gcat']}; "
              f"flagged {len(c['flagged_over_5s'])}; unmatched {len(c['unmatched'])}")
    rtls = Counter()
    for r in launches:
        for b in r["boosters"]:
            if b.get("landing_type") == "RTLS":
                rtls[(b.get("landing_abbrev"), r["site"])] += 1
    print("RTLS boosters by landing location:", dict(rtls))
    print("window landing check:", {k: (v if isinstance(v, int) else len(v))
                                    for k, v in window_landing_check.items()})
    return 0


if __name__ == "__main__":
    sys.exit(main())
