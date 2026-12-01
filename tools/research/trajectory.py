"""Approximate Falcon 9 ascent trajectories and ascent-boom predictions for the fall 2026
Vandenberg launches (research track, D11). APPROXIMATE, FOR EXPLORATION: no launch
provider trajectory is public, and winds are not modeled.

What it does
------------
1. Launches. The 19 Falcon 9 launches from SLC-4E between 2026-09-01 and 2026-11-30, from
   tools/research/data/corridor-availability.json. For each, the detailed record from the
   Launch Library 2 development server (lldev.thespacedevs.com; never the production
   server, D8): mission orbit, timeline (Max-Q, MECO, stage separation, SES-1, boostback,
   entry burn, landing, SECO-1), booster landing (type, downrange distance, coordinates)
   and flightclub_url. The cache layout is the one corridor_check.py uses, so its three
   LL2 answers are reused.
2. Inclination and launch azimuth. Inclination by launch designator: first GCAT's launch
   list (launch.tsv, column Inc; the copy Stage 0 downloaded, else one download), then
   CelesTrak SATCAT (median payload inclination), else a best guess from the mission type
   (flagged). Launch azimuth (ground-relative, southbound from Vandenberg):
       sin(az_inertial) = cos(i) / cos(lat_pad), az_inertial in the southern half;
       az = atan2(v sin(az_i) - v_rot, v cos(az_i)), v = 7.6 km/s, v_rot = 465.1 m/s cos(lat).
   Doglegs are not modeled (the first stage may fly a different azimuth; the BYU acoustics
   group's JASA EL paper gives 144 deg for 53 deg Starlink launches, where the formula
   gives 135 deg, and 155 deg for a 70 deg NRO launch, where it gives 158 deg).
3. Trajectory model. A point-mass gravity turn over a spherical, non-rotating Earth
   (radius 6371 km), US Standard Atmosphere 1976, thrust along the velocity:
       dv/dt = (F - D) / m - g sin(gamma),   dgamma/dt = -(g / v - v / r) cos(gamma),
       dh/dt = v sin(gamma),                 ds/dt = R v cos(gamma) / r.
   F varies between the sea-level and vacuum thrust of the nine Merlin engines (7607 and
   8227 kN, SpaceX's Falcon 9 page) with the ambient pressure, times a throttle; mass flow
   = F_vac x throttle / (311 s x g0). Drag: diameter 3.7 m, Cd(Mach) from 0.30 (subsonic)
   to 0.60 (Mach 1.2) to 0.25 (hypersonic), a generic launch-vehicle shape.
   Vertical rise until t_kick, then a pitch kick, then the gravity turn. A throttle bucket
   around Max-Q (start and end from the telemetry's events). After the bucket, an extra
   constant pitch rate stands in for the guidance steering a pure gravity turn lacks.
   Calibration: the five free numbers (liftoff mass, kick time, kick angle, bucket
   throttle, extra pitch rate) are fitted (altitude, speed and downrange from T+5 s to
   MECO; RMS misfit about 1 km, 41 m/s, 0.6 km) to public webcast telemetry of two
   Block 5 launches from SLC-4E
   (Telemetry-Data, github.com/shahar603/Telemetry-Data, Unlicense): SAOCOM 1A
   (2018-10-08, booster to LZ-4) for the three LZ-4 launches and Iridium NEXT 8
   (2019-01-11, droneship) for the 16 droneship launches. The fitted values are in
   TEMPLATES; run with --fit to fit them again from the cached telemetry. The model's
   MECO speed is 7-10 % above the telemetry's, and its flight path at MECO is 6-8 deg
   steeper than the angle derived from the telemetry (the altitude and downrange paths
   match). Boom checks on the telemetry paths themselves give the same results.
   Per launch: the template's ascent, with the first stage cut off at LL2's MECO time (the
   LZ-4 launches cut off 8-11 s before SAOCOM 1A did, so they are slower and lower at
   MECO). LL2's Max-Q times (62-64 s for the LZ-4 launches, 67-72 s for the droneship
   launches) are later than the templates' (model 54 and 61 s; telemetry 58 and 61 s);
   changing the liftoff mass to match them makes the gravity turn collapse, so they are
   only reported (max_q_ll2_s next to max_q_model). Expect the early ascent, and so the
   Mach-1 time and boom emission times, to be up to about 10 s early. Then
   the second stage: 3 s coast to separation, coast to SES-1 (LL2, else MECO + 11 s), one
   MVac engine (981 kN, Isp 348 s) on 127 t, gravity turn, until MECO + 60 s.
   Ground track: a great circle from SLC-4E along the launch azimuth.
   Output per launch: t, lat, lon, alt_km, speed, Mach, flight-path angle; the Mach-1
   point; the MECO point; the model's Max-Q.
4. Ascent booms: straight rays, constant speed (the project's first-order geometry).
   At each emission time with Mach > 1 (and altitude <= EMIT_MAX_ALT_KM), rays leave at
   (90 deg - mu) from the velocity, mu = asin(1/M) with M from the local sound speed. They
   are cast straight to a spherical Earth (Earth curvature matters for grazing rays);
   travel time = path length / C_RAY (0.33 km/s; 0.31 and 0.34 km/s for the spread).
   This gives the "straight-ray carpet". Each ray also gets a refraction cutoff flag for a
   windless standard atmosphere: by Snell's law in a spherically stratified atmosphere
   (Bouguer's rule, r cos(elevation) / c constant) a ray reaches the ground only if
   r_s cos(depression) / c(z_s) < (R + z) / c(z) for every height z between the ground
   (or the station's elevation) and the source; in practice its horizontal trace speed
   must exceed about 340 m/s, the sound speed at the ground. These rays form the
   "windless carpet". Rays keep their straight-ray ground points and times (refraction
   bends them; not modeled). WINDS ARE NOT MODELED: winds above about 15 km steer the
   real footprint (BYU acoustics group: westerly upper winds in spring and fall carry
   booms toward land, easterly ones in summer away from it).
   predict_station() solves for the emission times at which a ground point lies on the
   Mach cone (n . v_hat = 1/M; the stationary arrival time), so it is exact for this
   geometry rather than a nearest-carpet-point search. The ground is a sphere at sea
   level for the carpet, and at the station's elevation for station predictions.
   Check against the BYU acoustics group's measurements: with the 144 deg azimuth they
   report for 53 deg Starlink launches, the model's carpet covers southern Ventura County
   (CI.CHK, CI.MOP, CI.CLO, CI.LVY, CI.CHI), near the focal region they found at
   34 deg 12-15 min N; at 155-158 deg (70 deg launches) its edge stays 4-13 km from CI.CHK.
5. Writes tools/research/data/trajectories.json: provenance (sources, assumptions,
   "approximate, for exploration", date), per launch: inputs, inclination and source,
   azimuth, MECO used, Mach-1 point, model Max-Q, a track every 2 s, carpet summary and
   edges, and per corridor station the predicted arrivals, the nearest carpet distances
   and arrival windows.

Functions to import (from tools/research):
    import trajectory as tj
    tj.load(key) -> dict: launch fields plus numpy arrays t, lat, lon, alt_km, speed
        (m/s), mach, gamma_deg, stage, downrange_km; points "mach1", "meco", "max_q_model".
    tj.footprint(key, dt_emit=1.0, dphi_deg=2.0, c_ray=C_RAY, max_alt_km=EMIT_MAX_ALT_KM,
                 z_ground_km=0.0)
        -> dict of numpy arrays, one entry per ground-hitting ray: lat, lon, t_arrival
        (s after T0), t_emit, alt_emit_km, mach, depression_deg, path_km, range_km (from
        the pad), xtrack_km (left of the track positive), stage, reaches (windless cutoff).
    tj.predict_station(key, lat, lon, elev_m=0.0, tol_km=10.0, c_ray=C_RAY)
        -> list of dicts, one per predicted ascent-boom arrival: t_arrival (s after T0),
        t_arrival_c031, t_arrival_c034, t_emit, alt_emit_km, mach, depression_deg,
        path_km, stage, reaches (windless cutoff), kind ("on cone", or "near" with
        near_km when only a carpet point within tol_km exists). Empty outside the carpet.
    tj.nearest_carpet_km(footprint, lat, lon, windless=False) -> km to the nearest carpet
        ground point (None if the carpet is empty).
    tj.arrival_window(key, lat, lon, celerity=(0.31, 0.34), max_alt_km=EMIT_MAX_ALT_KM,
                      supersonic_only=False, elev_m=0.0)
        -> (earliest, latest) s after T0 for sound from any trajectory point below
        max_alt_km (with supersonic_only, Mach > 1 only), straight-line distance over the
        celerity range.
    Launch keys are those of corridor-availability.json (e.g. "2026-11-22T1223").

How to run
----------
Use the rocketrumble conda env (numpy, scipy, requests):

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/research/trajectory.py
    ... trajectory.py --offline   # no requests: everything from the cache
    ... trajectory.py --fit       # fit the two templates again from the cached telemetry

Requests (2026-11-30, 46 in all): 16 LL2 dev records (3 more were in the cache), 6
CelesTrak SATCAT queries, 7 telemetry files and 11 GitHub listings (Telemetry-Data),
FlightClub robots.txt, API root and one result page (checking access; not used: robots.txt
disallows /result), 2 HEAD and 1 download of GCAT's satcat.tsv (19 MB; it stops at
2026-159, so it only gave the earlier NRO batches). GCAT's launch.tsv came from the Stage 0
cache. A run from the cache takes about 5 s.
Every request is logged in tools/research/.cache/requests.log; downloads are cached in
tools/research/.cache/http/ (git-ignored). Requests carry no personal details.
"""

import argparse
import hashlib
import json
import math
import os
import statistics
import sys
import time
from datetime import datetime, timezone

if os.name == "nt":
    # Run without "conda activate": let scipy find its DLLs (as in corridor_check.py).
    _libbin = os.path.join(sys.prefix, "Library", "bin")
    if os.path.isdir(_libbin) and _libbin not in os.environ.get("PATH", ""):
        os.environ["PATH"] = _libbin + os.pathsep + os.environ.get("PATH", "")
        os.add_dll_directory(_libbin)

import numpy as np  # noqa: E402
import requests  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(HERE, ".cache")
HTTP_CACHE = os.path.join(CACHE, "http")
LOG = os.path.join(CACHE, "requests.log")
OUT = os.path.join(HERE, "data", "trajectories.json")
CORRIDOR = os.path.join(HERE, "data", "corridor-availability.json")
LAUNCHES = os.path.join(ROOT, "tools", "stage0", "data", "launches.json")
GCAT_STAGE0 = os.path.join(ROOT, "tools", "stage0", ".cache", "gcat", "launch.tsv")

UA = "RocketRumble-research/1.0 (python requests)"
SLEEP = 0.2
LL2_DEV = "https://lldev.thespacedevs.com/2.3.0/launches/{id}/?mode=detailed"
GCAT_LAUNCH = "https://planet4589.org/space/gcat/tsv/launch/launch.tsv"
CELESTRAK_SATCAT = "https://celestrak.org/satcat/records.php?INTDES={intdes}&FORMAT=JSON"
TELEMETRY = "https://raw.githubusercontent.com/shahar603/Telemetry-Data/master/{name}/JSON/{file}"

ACCESS_DATE = "2026-11-30"
SLC4E = (34.632, -120.611)
LZ4 = (34.632994, -120.615193)

# Best guesses where no catalog has the inclination (flagged in the output).
GUESS_INC = {
    "2026-262": (70.0, "best guess: NRO Starshield batches C1-C4 (2025-058, 2025-213, 2026-011, "
                       "2026-141) are all at 70.0 deg in GCAT satcat; no catalog entry for "
                       "2026-262 on 2026-11-30 (CelesTrak SATCAT: no records)"),
}

# --- physics -----------------------------------------------------------------------
G0 = 9.80665
MU = 3.986004418e14          # m^3/s^2
RE = 6371.0e3                # m, spherical Earth for dynamics and geometry
RE_KM = RE / 1000.0
V_ORBIT = 7600.0             # m/s, orbital speed for the azimuth correction
V_EQ = 465.1                 # m/s, Earth's rotation speed at the equator

F_SL = 7607e3                # N, nine Merlin 1D, sea level (SpaceX Falcon 9 page)
F_VAC = 8227e3               # N, vacuum (SpaceX Falcon 9 page)
ISP_VAC = 311.0              # s, Merlin 1D vacuum (widely quoted)
MDOT_FULL = F_VAC / (ISP_VAC * G0)
AREA = math.pi * (3.7 / 2) ** 2
CD_MACH = np.array([0.0, 0.6, 0.8, 0.95, 1.05, 1.2, 1.5, 2.0, 3.0, 5.0, 10.0])
CD_VAL = np.array([0.30, 0.30, 0.33, 0.45, 0.58, 0.60, 0.52, 0.42, 0.32, 0.26, 0.25])
S2_F = 981e3                 # N, MVac (SpaceX Falcon 9 page)
S2_ISP = 348.0               # s, MVac (widely quoted)
S2_MASS = 127e3              # kg, second stage with propellant, fairing and a ~10 t payload
SEP_COAST = 3.0              # s, MECO to stage separation
SES_DELAY = 11.0             # s, MECO to SES-1 when LL2 has no SES-1
S2_SPAN = 60.0               # s, second stage modeled until MECO + 60 s
DT = 0.1                     # s, integration step

# Booms
C_RAY = 0.33                 # km/s, constant ray speed for travel times
C_SPREAD = (0.31, 0.34)      # km/s, sensitivity
EMIT_MAX_ALT_KM = 80.0       # no boom emission counted above this altitude
WINDOW_CELERITY = (0.25, 0.34)  # km/s, "any path" window: ducted (stratospheric, thermospheric) to direct

# Templates: gravity-turn parameters fitted to webcast telemetry on 2026-11-30 (run --fit to
# redo; about 3 min each). m0 (kg), t_kick (s), kick (deg), throttle in the bucket, extra
# pitch rate after the bucket (deg/s; negative = pitches up: the RTLS flight is lofted).
# Bucket, Max-Q and MECO times are from the telemetry's events.json. Fit: altitude, speed
# and downrange from T+5 s to MECO; RMS misfits in fit_rms. The model's MECO speed is 7-10 %
# above the telemetry's (SAOCOM 1A 1794 vs 1637 m/s; Iridium NEXT 8 2049 vs 1896 m/s).
TEMPLATES = {
    "RTLS": {"name": "SAOCOM 1A", "date": "2018-10-08", "landing": "LZ-4",
             "bucket": (52.0, 79.0), "max_q": 58.0, "meco": 142.0,
             "m0": 570624.7, "t_kick": 10.80, "kick": 0.3550, "throttle": 0.8174, "pitch_rate": -0.1834,
             "fit_rms": {"alt_km": 0.97, "speed_m_s": 41.1, "downrange_km": 0.50}},
    "ASDS": {"name": "Iridium NEXT 8", "date": "2019-01-11", "landing": "droneship",
             "bucket": (55.0, 76.0), "max_q": 61.0, "meco": 150.0,
             "m0": 589306.7, "t_kick": 8.91, "kick": 0.1712, "throttle": 0.8354, "pitch_rate": -0.0386,
             "fit_rms": {"alt_km": 1.23, "speed_m_s": 41.8, "downrange_km": 0.64}},
}

SESSION = requests.Session()
SESSION.headers["User-Agent"] = UA
OFFLINE = False
NREQ = 0


# ---------------------------------------------------------------------------- HTTP

class Missing(Exception):
    """--offline and the answer is not in the cache."""


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _key(url, body=None):
    """Cache path; the same layout as corridor_check.py, so its LL2 answers are reused."""
    return os.path.join(HTTP_CACHE, hashlib.sha1((url + "\n" + (body or "")).encode()).hexdigest()[:20])


def _log(url, body, status, size, method=None):
    """One tab-separated line per request sent, as in corridor_check.py."""
    os.makedirs(CACHE, exist_ok=True)
    lines = 0 if body is None else len([x for x in body.splitlines() if x.strip()])
    method = method or ("POST" if body else "GET")
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(f"{now_iso()}\t{method}\t{status}\t{size}\t{url}\t{lines}\n")


def fetch(url, timeout=120):
    """GET with a disk cache. Returns (status, bytes). Statuses other than 200, 204 and 404
    raise RuntimeError; with --offline a missing answer raises Missing."""
    global NREQ
    os.makedirs(HTTP_CACHE, exist_ok=True)
    path = _key(url)
    if os.path.exists(path + ".json"):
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
            r = SESSION.get(url, timeout=timeout)
            NREQ += 1
            _log(url, None, r.status_code, len(r.content))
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
                json.dump({"url": url, "post": None, "status": r.status_code,
                           "fetched_utc": now_iso()}, f, indent=1)
            return r.status_code, data
        last = f"HTTP {r.status_code}: {r.text[:300]}"
        break
    raise RuntimeError(f"failed: {url} ({last})")


def fetched_at(url):
    p = _key(url) + ".json"
    if os.path.exists(p):
        with open(p, encoding="utf-8") as f:
            return json.load(f).get("fetched_utc")
    return None


# ---------------------------------------------------------------------------- atmosphere

# US Standard Atmosphere 1976, 0 to 86 km: base geopotential heights (m), temperatures (K),
# lapse rates (K/m), pressures (Pa).
_HB = [0.0, 11000.0, 20000.0, 32000.0, 47000.0, 51000.0, 71000.0, 84852.0]
_TB = [288.15, 216.65, 216.65, 228.65, 270.65, 270.65, 214.65, 186.946]
_LB = [-0.0065, 0.0, 0.0010, 0.0028, 0.0, -0.0028, -0.0020, 0.0]
_PB = [101325.0, 22632.06, 5474.889, 868.0187, 110.9063, 66.93887, 3.956420, 0.3734]
_R0 = 6356766.0
_GMR = G0 * 0.0289644 / 8.31432


def atmosphere(z_m):
    """US Standard Atmosphere 1976 at geometric height z (m): (T K, p Pa, rho kg/m3, c m/s).
    Above 86 km: T held at 186.9 K, pressure decays with a 6 km scale height."""
    z = max(z_m, 0.0)
    h = _R0 * z / (_R0 + z)
    i = 7
    for k in range(7, -1, -1):
        if h >= _HB[k]:
            i = k
            break
    dh = h - _HB[i]
    tb, lb, pb = _TB[i], _LB[i], _PB[i]
    if i == 7:
        t = tb
        p = pb * math.exp(-dh / 6000.0)
    else:
        t = tb + lb * dh
        p = pb * math.exp(-_GMR * dh / tb) if lb == 0.0 else pb * (tb / t) ** (_GMR / lb)
    rho = p * 0.0289644 / (8.31432 * t)
    return t, p, rho, 20.0468 * math.sqrt(t)


def sound_speed_km(z_km):
    """Sound speed (km/s) at height z (km); scalar or array."""
    zs = np.atleast_1d(np.asarray(z_km, dtype=float))
    out = np.array([atmosphere(z * 1000.0)[3] / 1000.0 for z in zs])
    return out if np.ndim(z_km) else float(out[0])


# Table for the refraction cutoff: (R + z) / c(z) on a 25 m grid, 0 to 120 km.
_ZT = np.arange(0.0, 120.0001, 0.025)
_FT = (RE_KM + _ZT) / sound_speed_km(_ZT)
_FT_PREFIX_MIN = np.minimum.accumulate(_FT)


def _invariant_min(z_low_km, z_src_km):
    """min over z in [z_low, z_src] of (R + z) / c(z)."""
    i0 = int(np.clip(np.searchsorted(_ZT, z_low_km), 0, len(_ZT) - 1))
    i1 = int(np.clip(np.searchsorted(_ZT, z_src_km, side="right"), i0 + 1, len(_ZT)))
    return float(_FT[i0:i1].min())


def reaches_ground(z_src_km, depression_rad, z_ground_km=0.0):
    """Windless refraction cutoff (Snell's law, spherical layers): True if a ray leaving
    height z_src with this depression angle (below the local horizontal) reaches z_ground."""
    zs = np.atleast_1d(np.asarray(z_src_km, dtype=float))
    dep = np.atleast_1d(np.asarray(depression_rad, dtype=float))
    zs, dep = np.broadcast_arrays(zs, dep)
    p = (RE_KM + zs) * np.cos(dep) / sound_speed_km_vec(zs)
    if z_ground_km <= 0.0:
        idx = np.clip(np.searchsorted(_ZT, zs, side="right") - 1, 0, len(_ZT) - 1)
        lim = _FT_PREFIX_MIN[idx]
    else:
        lim = np.array([_invariant_min(z_ground_km, z) for z in zs])
    out = (dep > 0) & (p < lim)
    return out if np.ndim(z_src_km) or np.ndim(depression_rad) else bool(out[0])


def sound_speed_km_vec(z_km):
    """Sound speed (km/s) by table lookup (fast, for arrays)."""
    return (RE_KM + np.asarray(z_km)) / np.interp(z_km, _ZT, _FT)


# ---------------------------------------------------------------------------- geometry

def ecef(lat, lon, alt_km=0.0):
    """Spherical-Earth Cartesian coordinates (km)."""
    la, lo = np.radians(lat), np.radians(lon)
    r = RE_KM + np.asarray(alt_km)
    return np.stack([r * np.cos(la) * np.cos(lo), r * np.cos(la) * np.sin(lo), r * np.sin(la)], axis=-1)


def enu_basis(lat, lon):
    la, lo = np.radians(lat), np.radians(lon)
    e = np.stack([-np.sin(lo), np.cos(lo), np.zeros_like(lo)], axis=-1)
    n = np.stack([-np.sin(la) * np.cos(lo), -np.sin(la) * np.sin(lo), np.cos(la)], axis=-1)
    u = np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], axis=-1)
    return e, n, u


def latlon(xyz):
    xyz = np.asarray(xyz)
    r = np.linalg.norm(xyz, axis=-1)
    return np.degrees(np.arcsin(xyz[..., 2] / r)), np.degrees(np.arctan2(xyz[..., 1], xyz[..., 0]))


def destination(lat, lon, az_deg, dist_km):
    """Great-circle destination and the track's forward azimuth there."""
    la1, lo1, az = math.radians(lat), math.radians(lon), math.radians(az_deg)
    d = np.asarray(dist_km) / RE_KM
    la2 = np.arcsin(math.sin(la1) * np.cos(d) + math.cos(la1) * np.sin(d) * math.cos(az))
    lo2 = lo1 + np.arctan2(math.sin(az) * np.sin(d) * math.cos(la1), np.cos(d) - math.sin(la1) * np.sin(la2))
    # forward azimuth at the destination = back azimuth from there + 180
    y = np.sin(lo1 - lo2) * math.cos(la1)
    x = np.cos(la2) * math.sin(la1) - np.sin(la2) * math.cos(la1) * np.cos(lo1 - lo2)
    az2 = (np.degrees(np.arctan2(y, x)) + 180.0) % 360.0
    return np.degrees(la2), np.degrees(lo2), az2


def gc_km(lat1, lon1, lat2, lon2):
    la1, lo1, la2, lo2 = map(np.radians, (lat1, lon1, lat2, lon2))
    a = np.sin((la2 - la1) / 2) ** 2 + np.cos(la1) * np.cos(la2) * np.sin((lo2 - lo1) / 2) ** 2
    return 2 * RE_KM * np.arcsin(np.sqrt(np.clip(a, 0, 1)))


def launch_azimuth(inc_deg, lat_deg=SLC4E[0]):
    """Southbound launch azimuth (deg): (ground-relative, inertial). None if the
    inclination cannot be reached directly from this latitude."""
    s = math.cos(math.radians(inc_deg)) / math.cos(math.radians(lat_deg))
    if abs(s) > 1:
        return None, None
    az_i = 180.0 - math.degrees(math.asin(s))          # southern half
    v_rot = V_EQ * math.cos(math.radians(lat_deg))
    east = V_ORBIT * math.sin(math.radians(az_i)) - v_rot
    north = V_ORBIT * math.cos(math.radians(az_i))
    return math.degrees(math.atan2(east, north)) % 360.0, az_i


# ---------------------------------------------------------------------------- ascent model

def integrate(m0, t_kick, kick_deg, throttle, bucket, t_meco, t_ses=None, t_end=None, dt=DT,
              pitch_rate=0.0):
    """Gravity-turn ascent (see the module docstring), with an extra constant pitch-down
    rate pitch_rate (deg/s) for the first stage after the throttle bucket (it stands in for
    the guidance steering a pure gravity turn lacks). Returns a dict of numpy arrays:
    t (s), alt_km, s_km (ground distance from the pad), speed (m/s), gamma_deg, mach,
    q_pa, stage, mass_kg. The first stage burns to t_meco; with t_end, the second stage
    follows (coast to t_ses, then MVac) until t_end."""
    v, gam, h, s, m, t = 0.5, math.pi / 2, 0.0, 0.0, m0, 0.0
    kicked = False
    t_end = t_meco if t_end is None else t_end
    t_ses = t_meco + SES_DELAY if t_ses is None else t_ses
    rows = []
    stage = 1
    omega = math.radians(pitch_rate)

    def deriv(t, v, gam, h, m, stage):
        _, p, rho, c = atmosphere(h)
        if stage == 1:
            thr = throttle if bucket[0] <= t < bucket[1] else 1.0
            force = (F_VAC - (F_VAC - F_SL) * p / 101325.0) * thr
            mdot = MDOT_FULL * thr
        else:
            force = S2_F if t >= t_ses else 0.0
            mdot = force / (S2_ISP * G0)
        mach = v / c
        drag = 0.5 * rho * v * v * float(np.interp(mach, CD_MACH, CD_VAL)) * AREA
        r = RE + h
        g = MU / (r * r)
        dv = (force - drag) / m - g * math.sin(gam)
        dgam = 0.0 if not kicked else -(g / v - v / r) * math.cos(gam)
        if stage == 1 and t >= bucket[1]:
            dgam -= omega
        return dv, dgam, v * math.sin(gam), RE * v * math.cos(gam) / r, -mdot, mach, 0.5 * rho * v * v

    while t <= t_end + 1e-9:
        if stage == 1 and t >= t_meco - 1e-9:
            stage, m = 2, S2_MASS
        if not kicked and t >= t_kick:
            kicked, gam = True, math.radians(90.0 - kick_deg)
        k1 = deriv(t, v, gam, h, m, stage)
        rows.append((t, h, s, v, gam, k1[5], k1[6], stage, m))
        # midpoint (RK2) step
        vm, gm, hm, mm = v + 0.5 * dt * k1[0], gam + 0.5 * dt * k1[1], h + 0.5 * dt * k1[2], m + 0.5 * dt * k1[4]
        k2 = deriv(t + 0.5 * dt, vm, gm, hm, mm, stage)
        v += dt * k2[0]
        gam += dt * k2[1]
        h += dt * k2[2]
        s += dt * k2[3]
        m += dt * k2[4]
        t = round(t + dt, 6)
        if h < -0.5 or v <= 0:
            break
    a = np.array(rows)
    return {"t": a[:, 0], "alt_km": a[:, 1] / 1000.0, "s_km": a[:, 2] / 1000.0, "speed": a[:, 3],
            "gamma_deg": np.degrees(a[:, 4]), "mach": a[:, 5], "q_pa": a[:, 6],
            "stage": a[:, 7].astype(int), "mass_kg": a[:, 8]}


def max_q(tr, stage1_only=True):
    sel = tr["stage"] == 1 if stage1_only else slice(None)
    i = int(np.argmax(np.where(sel, tr["q_pa"], -1)))
    return {"t": float(tr["t"][i]), "alt_km": float(tr["alt_km"][i]),
            "q_kpa": float(tr["q_pa"][i] / 1000.0), "mach": float(tr["mach"][i])}


def telemetry(kind):
    """Cached webcast telemetry (analysed.json) of a template launch."""
    name = TEMPLATES[kind]["name"].replace(" ", "%20")
    status, raw = fetch(TELEMETRY.format(name=name, file="analysed.json"))
    d = json.loads(raw.decode("utf-8"))
    return {k: np.asarray(d[k], dtype=float) for k in ("time", "velocity", "altitude",
                                                       "downrange_distance", "angle")}


def fit_template(kind, verbose=True):
    """Fit m0, t_kick, kick and the bucket throttle to the template's telemetry up to MECO."""
    from scipy.optimize import minimize
    T = TEMPLATES[kind]
    tel = telemetry(kind)
    sel = (tel["time"] >= 5) & (tel["time"] <= T["meco"] - 1)
    tt, hh, vv = tel["time"][sel], tel["altitude"][sel], tel["velocity"][sel]

    ss = tel["downrange_distance"][sel]

    def cost(x):
        m0, tk, kick, thr, om = x
        if not (400e3 < m0 < 800e3 and 3 < tk < 40 and 0.01 < kick < 10 and 0.4 < thr <= 1.0
                and -0.2 < om < 1.0):
            return 1e6
        tr = integrate(m0, tk, kick, thr, T["bucket"], T["meco"], pitch_rate=om)
        if tr["t"][-1] < T["meco"] - 1:
            return 1e6
        hm = np.interp(tt, tr["t"], tr["alt_km"])
        vm = np.interp(tt, tr["t"], tr["speed"])
        sm = np.interp(tt, tr["t"], tr["s_km"])
        return float(np.mean(((hm - hh) / 1.0) ** 2 + ((vm - vv) / 30.0) ** 2 + ((sm - ss) / 1.0) ** 2))

    best = None
    for x0 in ([580e3, 12.0, 0.2, 0.85, 0.1], [600e3, 20.0, 0.5, 0.75, 0.2], [560e3, 8.0, 0.15, 0.9, 0.05]):
        r = minimize(cost, x0, method="Nelder-Mead",
                     options={"xatol": 1e-4, "fatol": 1e-5, "maxiter": 1500})
        if best is None or r.fun < best.fun:
            best = r
    m0, tk, kick, thr, om = best.x
    tr = integrate(m0, tk, kick, thr, T["bucket"], T["meco"], pitch_rate=om)
    hm = np.interp(tt, tr["t"], tr["alt_km"])
    vm = np.interp(tt, tr["t"], tr["speed"])
    sm = np.interp(tt, tr["t"], tr["s_km"])
    rms = {"alt_km": float(np.sqrt(np.mean((hm - hh) ** 2))), "speed_m_s": float(np.sqrt(np.mean((vm - vv) ** 2))),
           "downrange_km": float(np.sqrt(np.mean((sm - ss) ** 2)))}
    out = {"m0": float(m0), "t_kick": float(tk), "kick": float(kick), "throttle": float(thr),
           "pitch_rate": float(om), "fit_rms": rms}
    if verbose:
        mq = max_q(tr)
        print(f"  {kind} {T['name']}: m0 {m0 / 1e3:.1f} t, kick {kick:.3f} deg at {tk:.1f} s, "
              f"bucket throttle {thr:.2f}, pitch rate {om:.3f} deg/s; RMS {rms['alt_km']:.2f} km, "
              f"{rms['speed_m_s']:.0f} m/s, {rms['downrange_km']:.1f} km; "
              f"model Max-Q {mq['t']:.0f} s (telemetry {T['max_q']:.0f} s); MECO "
              f"{tr['alt_km'][-1]:.1f} km {tr['speed'][-1]:.0f} m/s {tr['gamma_deg'][-1]:.1f} deg "
              f"{tr['s_km'][-1]:.1f} km downrange (telemetry {np.interp(T['meco'], tel['time'], tel['altitude']):.1f} km "
              f"{np.interp(T['meco'], tel['time'], tel['velocity']):.0f} m/s "
              f"{np.interp(T['meco'], tel['time'], tel['angle']):.1f} deg "
              f"{np.interp(T['meco'], tel['time'], tel['downrange_distance']):.1f} km)")
    return out


# ---------------------------------------------------------------------------- inputs

def iso_duration(s):
    """'PT8M23S' -> 503.0 s (as in corridor_check.py)."""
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


TIMELINE_KEYS = {
    "Max-Q": "max_q", "MECO": "meco", "Stage 2 Separation": "stage_sep", "SES-1": "ses1",
    "Booster Boostback Burn Startup": "boostback_start", "Booster Boostback Burn Shutdown": "boostback_end",
    "Entry Burn Startup": "entry_start", "Entry Burn Shutdown": "entry_end",
    "Stage 1 Landing Burn": "landing_burn", "Stage 1 Landing": "landing", "SECO-1": "seco1",
}


def ll2_record(ll2_id):
    status, raw = fetch(LL2_DEV.format(id=ll2_id))
    if status != 200:
        raise RuntimeError(f"LL2 dev: HTTP {status} for {ll2_id}")
    return json.loads(raw.decode("utf-8"))


def _gcat_launch_inc():
    """Launch designator -> (inc, mission) from GCAT launch.tsv; also the source and date."""
    if os.path.exists(GCAT_STAGE0):
        with open(GCAT_STAGE0, encoding="utf-8", errors="replace") as f:
            text = f.read()
        src = "GCAT launch.tsv (Stage 0 copy, tools/stage0/.cache/gcat/)"
    else:
        _, raw = fetch(GCAT_LAUNCH, timeout=300)
        text = raw.decode("utf-8", "replace")
        src = "GCAT launch.tsv"
    lines = text.splitlines()
    hdr = lines[0].lstrip("#").split("\t")
    updated = next((x.strip("# ").strip() for x in lines[:3] if x.startswith("# Updated")), None)
    out = {}
    for line in lines[1:]:
        if line.startswith("#"):
            continue
        f = dict(zip(hdr, [x.strip() for x in line.split("\t")]))
        try:
            out[f["Launch_Tag"]] = (float(f["Inc"]), f.get("Mission"))
        except (KeyError, ValueError):
            continue
    return out, src, updated


def _celestrak_inc(intdes):
    url = CELESTRAK_SATCAT.format(intdes=intdes)
    status, raw = fetch(url)
    try:
        recs = json.loads(raw.decode("utf-8"))
    except ValueError:
        return None, url
    incs = [r["INCLINATION"] for r in recs if r.get("OBJECT_TYPE") == "PAY" and r.get("INCLINATION") is not None]
    return (float(statistics.median(incs)) if incs else None), url


def launch_inputs():
    """Per-launch inputs for the 19 fall 2026 Falcon 9 launches."""
    with open(CORRIDOR, encoding="utf-8") as f:
        corr = json.load(f)
    with open(LAUNCHES, encoding="utf-8") as f:
        desig = {L["id"]: L.get("launch_designator") for L in json.load(f)["launches"]}
    gcat, gcat_src, gcat_updated = _gcat_launch_inc()
    out = []
    for L in corr["launches"]:
        if not L.get("ll2_id") or "Falcon 9" not in L["name"]:
            continue
        rec = ll2_record(L["ll2_id"])
        tl = {}
        for item in rec.get("timeline") or []:
            k = TIMELINE_KEYS.get((item.get("type") or {}).get("abbrev"))
            if k and k not in tl:
                tl[k] = iso_duration(item.get("relative_time"))
        landing = []
        for ls in (rec.get("rocket") or {}).get("launcher_stage") or []:
            la = ls.get("landing") or {}
            loc = la.get("landing_location") or {}
            landing.append({"type": (la.get("type") or {}).get("abbrev"), "location": loc.get("abbrev"),
                            "downrange_km": la.get("downrange_distance"),
                            "lat": loc.get("latitude"), "lon": loc.get("longitude")})
        d = rec.get("launch_designator") or desig.get(L["ll2_id"])
        inc, src, flag = None, None, None
        if d in gcat:
            inc, src = gcat[d][0], f"{gcat_src}, {gcat_updated}; mission '{gcat[d][1]}'"
        else:
            ci, url = _celestrak_inc(d)
            if ci is not None:
                inc, src = ci, f"CelesTrak SATCAT, median payload inclination ({url})"
            elif d in GUESS_INC:
                inc, src = GUESS_INC[d]
                flag = "guess"
        az, az_i = launch_azimuth(inc) if inc is not None else (None, None)
        mission = rec.get("mission") or {}
        out.append({
            "key": L["key"], "label": L["label"], "name": L["name"], "t0": L["t0"],
            "ll2_id": L["ll2_id"], "designator": d, "landing": L["landing"],
            "mission_orbit": (mission.get("orbit") or {}).get("name"),
            "mission_type": mission.get("type"),
            "flightclub_url": rec.get("flightclub_url"),
            "timeline_s": tl, "booster_landing": landing,
            "inclination_deg": inc, "inclination_source": src, "inclination_flag": flag,
            "azimuth_deg": None if az is None else round(az, 2),
            "azimuth_inertial_deg": None if az_i is None else round(az_i, 2),
            "ll2_fetched_utc": fetched_at(LL2_DEV.format(id=L["ll2_id"])),
        })
    return out


# ---------------------------------------------------------------------------- trajectories

def template_for(inp):
    return "RTLS" if inp["landing"] == "LZ-4" else "ASDS"


def build(inp):
    """Trajectory dict for one launch (inputs from launch_inputs())."""
    kind = template_for(inp)
    tp = TEMPLATES[kind]
    tl = inp["timeline_s"]
    t_meco = tl.get("meco") or tp["meco"]
    m0, bucket = tp["m0"], tp["bucket"]
    t_ses = tl.get("ses1") or (t_meco + SES_DELAY)
    tr = integrate(m0, tp["t_kick"], tp["kick"], tp["throttle"], bucket, t_meco, t_ses=t_ses,
                   t_end=t_meco + S2_SPAN, pitch_rate=tp["pitch_rate"])
    az = inp["azimuth_deg"]
    lat, lon, az_loc = destination(SLC4E[0], SLC4E[1], az, tr["s_km"])
    out = dict(inp)
    out.update(tr)
    out.update({"inputs": inp, "lat": lat, "lon": lon, "track_az": az_loc, "downrange_km": tr["s_km"],
                "template": kind, "m0_kg": m0, "bucket_s": bucket, "meco_used_s": t_meco,
                "ses1_used_s": t_ses})
    sup = np.nonzero(tr["mach"] >= 1.0)[0]
    out["mach1"] = _point(out, int(sup[0])) if len(sup) else None
    im = int(np.nonzero(tr["stage"] == 1)[0][-1])
    out["meco"] = _point(out, im)
    out["max_q_model"] = max_q(tr)
    return out


def _point(tr, i):
    return {"t": round(float(tr["t"][i]), 1), "lat": round(float(tr["lat"][i]), 4),
            "lon": round(float(tr["lon"][i]), 4), "alt_km": round(float(tr["alt_km"][i]), 2),
            "downrange_km": round(float(tr["s_km"][i]), 2), "speed_m_s": round(float(tr["speed"][i]), 1),
            "mach": round(float(tr["mach"][i]), 3), "gamma_deg": round(float(tr["gamma_deg"][i]), 2)}


_LOADED = {}


def _templates_from(data):
    for kind, fitted in (data.get("templates") or {}).items():
        if TEMPLATES[kind]["m0"] is None:
            TEMPLATES[kind].update({k: fitted[k] for k in ("m0", "t_kick", "kick", "throttle",
                                                            "pitch_rate", "fit_rms")})


def load(key):
    """Trajectory dict for a launch key (e.g. '2026-11-22T1223'). Inputs and template fits
    come from trajectories.json when it exists (fast, offline), else from the sources."""
    if key in _LOADED:
        return _LOADED[key]
    inp = None
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            data = json.load(f)
        _templates_from(data)
        if key in data.get("launches", {}):
            inp = data["launches"][key]["inputs"]
    if inp is None:
        inp = next((x for x in launch_inputs() if x["key"] == key), None)
        if inp is None:
            raise KeyError(key)
    for kind, tp in TEMPLATES.items():
        if tp["m0"] is None:
            tp.update(fit_template(kind, verbose=False))
    _LOADED[key] = build(inp)
    return _LOADED[key]


def _state_vectors(tr, idx):
    """Positions (km, Earth-centered) and unit velocity and up vectors at sample indices."""
    lat, lon, alt = tr["lat"][idx], tr["lon"][idx], tr["alt_km"][idx]
    P = ecef(lat, lon, alt)
    e, n, u = enu_basis(lat, lon)
    az = np.radians(tr["track_az"][idx])[:, None]
    g = np.radians(tr["gamma_deg"][idx])[:, None]
    V = np.cos(g) * (np.sin(az) * e + np.cos(az) * n) + np.sin(g) * u
    return P, V / np.linalg.norm(V, axis=1)[:, None], u


def _xtrack(lat, lon, az):
    """Signed distance (km) from the launch great circle; left of the track > 0."""
    e, n, u = enu_basis(np.array(SLC4E[0]), np.array(SLC4E[1]))
    a = math.radians(az)
    d = math.sin(a) * e + math.cos(a) * n
    N = np.cross(u, d)
    X = ecef(lat, lon, 0.0) / RE_KM
    return RE_KM * np.arcsin(np.clip(X @ N, -1, 1))


# ---------------------------------------------------------------------------- booms

_FP_FIELDS = ("lat", "lon", "t_arrival", "t_emit", "alt_emit_km", "mach", "depression_deg", "path_km",
              "range_km", "xtrack_km", "stage", "reaches")


def footprint(key, dt_emit=1.0, dphi_deg=2.0, c_ray=C_RAY, max_alt_km=EMIT_MAX_ALT_KM, z_ground_km=0.0):
    """Straight-ray ascent-boom carpet on a sphere of radius R + z_ground: one entry per ray
    that hits the ground (fields in the module docstring)."""
    tr = load(key)
    t = tr["t"]
    step = max(int(round(dt_emit / DT)), 1)
    idx = np.nonzero((tr["mach"] > 1.0) & (tr["alt_km"] <= max_alt_km))[0][::step]
    if len(idx) == 0:
        return {k: np.array([]) for k in _FP_FIELDS}
    P, V, U = _state_vectors(tr, idx)
    M = tr["mach"][idx]
    cos_t = 1.0 / M
    sin_t = np.sqrt(1.0 - cos_t ** 2)
    e1 = U - (U * V).sum(1)[:, None] * V
    e1 /= np.linalg.norm(e1, axis=1)[:, None]
    e2 = np.cross(V, e1)
    phi = np.radians(np.arange(0.0, 360.0, dphi_deg))
    Nr = (cos_t[:, None, None] * V[:, None, :]
          + sin_t[:, None, None] * (np.cos(phi)[None, :, None] * e1[:, None, :]
                                    + np.sin(phi)[None, :, None] * e2[:, None, :]))
    Rg = RE_KM + z_ground_km
    b = (P[:, None, :] * Nr).sum(-1)
    c = (P * P).sum(-1)[:, None] - Rg ** 2
    disc = b * b - c
    s = -b - np.sqrt(np.where(disc > 0, disc, np.nan))
    ok = np.isfinite(s) & (s > 0)
    ii, jj = np.nonzero(ok)
    G = P[ii] + s[ii, jj][:, None] * Nr[ii, jj]
    glat, glon = latlon(G)
    dep = -np.arcsin(np.clip((Nr[ii, jj] * U[ii]).sum(-1), -1, 1))
    alt = tr["alt_km"][idx][ii]
    return {
        "lat": glat, "lon": glon,
        "t_arrival": t[idx][ii] + s[ii, jj] / c_ray,
        "t_emit": t[idx][ii], "alt_emit_km": alt, "mach": M[ii],
        "depression_deg": np.degrees(dep), "path_km": s[ii, jj],
        "range_km": gc_km(SLC4E[0], SLC4E[1], glat, glon),
        "xtrack_km": _xtrack(glat, glon, tr["azimuth_deg"]),
        "stage": tr["stage"][idx][ii],
        "reaches": reaches_ground(alt, dep, z_ground_km),
    }


def _arrival(te, alt, mach, stage, dep, dist, reaches, c_ray, kind="on cone", near_km=None):
    a = {"kind": kind, "t_emit": round(te, 1), "alt_emit_km": round(alt, 2), "mach": round(mach, 2),
         "stage": int(stage), "depression_deg": round(math.degrees(dep), 2), "path_km": round(dist, 1),
         "t_arrival": round(te + dist / c_ray, 1),
         "t_arrival_c031": round(te + dist / C_SPREAD[0], 1),
         "t_arrival_c034": round(te + dist / C_SPREAD[1], 1),
         "reaches": bool(reaches)}
    if near_km is not None:
        a["near_km"] = round(near_km, 1)
    return a


_FINE_FP = {}


def predict_station(key, lat, lon, elev_m=0.0, tol_km=10.0, c_ray=C_RAY, max_alt_km=EMIT_MAX_ALT_KM):
    """Predicted ascent-boom arrivals at a ground point (fields in the module docstring).
    Exact roots of n . v_hat = 1/M along the trajectory; if there are none, the nearest
    point of the sea-level carpet within tol_km ("near"); else an empty list."""
    tr = load(key)
    idx = np.nonzero((tr["mach"] > 1.0) & (tr["alt_km"] <= max_alt_km))[0]
    if len(idx) == 0:
        return []
    P, V, U = _state_vectors(tr, idx)
    z_st = elev_m / 1000.0
    S = ecef(lat, lon, z_st)
    D = S[None, :] - P
    d = np.linalg.norm(D, axis=1)
    nh = D / d[:, None]
    f = (nh * V).sum(1) - 1.0 / tr["mach"][idx]
    out = []
    # roots only between consecutive samples (no jump across the MECO gap)
    contiguous = np.diff(idx) == 1
    roots = np.nonzero((np.sign(f[:-1]) * np.sign(f[1:]) < 0) & contiguous)[0]
    for r in roots:
        w = f[r] / (f[r] - f[r + 1])

        def lin(a):
            return float(a[r] + w * (a[r + 1] - a[r]))
        te, dist, alt = lin(tr["t"][idx]), lin(d), lin(tr["alt_km"][idx])
        dep = -math.asin(max(-1.0, min(1.0, lin((nh * U).sum(1)))))
        # line of sight: the straight path must not cross the Earth before the station
        n0 = nh[r] + w * (nh[r + 1] - nh[r])
        n0 /= np.linalg.norm(n0)
        P0 = P[r] + w * (P[r + 1] - P[r])
        bb = float(P0 @ n0)
        cc = float(P0 @ P0) - (RE_KM + z_st - 0.05) ** 2
        disc = bb * bb - cc
        blocked = disc > 0 and (-bb - math.sqrt(disc)) < dist - 1.0
        if blocked or dep <= 0:
            continue
        out.append(_arrival(te, alt, lin(tr["mach"][idx]), tr["stage"][idx][r], dep, dist,
                            reaches_ground(alt, dep, z_st), c_ray))
    if out or tol_km <= 0:
        return out
    ck = (key, c_ray, max_alt_km)
    if ck not in _FINE_FP:          # sea-level carpet, 0.5 s and 1 deg steps (cached)
        _FINE_FP[ck] = footprint(key, dt_emit=0.5, dphi_deg=1.0, c_ray=c_ray, max_alt_km=max_alt_km)
    fp = _FINE_FP[ck]
    if len(fp["lat"]) == 0:
        return []
    dd = gc_km(lat, lon, fp["lat"], fp["lon"])
    j = int(np.argmin(dd))
    if dd[j] > tol_km:
        return []
    return [_arrival(float(fp["t_emit"][j]), float(fp["alt_emit_km"][j]), float(fp["mach"][j]),
                     fp["stage"][j], math.radians(float(fp["depression_deg"][j])), float(fp["path_km"][j]),
                     fp["reaches"][j], c_ray, kind="near", near_km=float(dd[j]))]


def nearest_carpet_km(fp, lat, lon, windless=False):
    """Distance (km) from a point to the nearest carpet ground point (None if none)."""
    sel = fp["reaches"] if windless else np.ones(len(fp["lat"]), bool)
    if not np.any(sel):
        return None
    return float(gc_km(lat, lon, fp["lat"][sel], fp["lon"][sel]).min())


def arrival_window(key, lat, lon, celerity=C_SPREAD, max_alt_km=EMIT_MAX_ALT_KM, supersonic_only=False,
                   elev_m=0.0):
    """(earliest, latest) arrival (s after T0) of sound from any trajectory point below
    max_alt_km: straight-line distance over the celerity range (km/s)."""
    tr = load(key)
    sel = tr["alt_km"] <= max_alt_km
    if supersonic_only:
        sel = sel & (tr["mach"] > 1.0)
    idx = np.nonzero(sel)[0]
    P = ecef(tr["lat"][idx], tr["lon"][idx], tr["alt_km"][idx])
    d = np.linalg.norm(ecef(lat, lon, elev_m / 1000.0)[None, :] - P, axis=1)
    te = tr["t"][idx]
    return float((te + d / max(celerity)).min()), float((te + d / min(celerity)).max())


# ---------------------------------------------------------------------------- output

EDGE_MAX_RANGE_KM = 400.0    # straight-ray edges in the JSON stop at this range from the pad


def _r(x, n):
    return None if x is None else round(float(x), n)


def carpet_summary(fp, sel):
    if not np.any(sel):
        return {"rays": 0}
    g = {k: v[sel] for k, v in fp.items()}
    return {
        "rays": int(sel.sum()),
        "t_emit_s": [_r(g["t_emit"].min(), 1), _r(g["t_emit"].max(), 1)],
        "alt_emit_km": [_r(g["alt_emit_km"].min(), 1), _r(g["alt_emit_km"].max(), 1)],
        "range_km": [_r(g["range_km"].min(), 1), _r(g["range_km"].max(), 1)],
        "xtrack_km": [_r(g["xtrack_km"].min(), 1), _r(g["xtrack_km"].max(), 1)],
        "t_arrival_s": [_r(g["t_arrival"].min(), 1), _r(g["t_arrival"].max(), 1)],
        "depression_deg": [_r(g["depression_deg"].min(), 1), _r(g["depression_deg"].max(), 1)],
    }


def carpet_edges(fp, sel, dt=2.0):
    """Per emission time (every dt s): the ground points farthest left and right of the
    track (and the nearest to the pad), for drawing the carpet outline."""
    rows = {"t_emit": [], "left": [], "right": [], "near": []}
    if not np.any(sel):
        return rows
    te = fp["t_emit"][sel]
    times = np.unique(np.round(te, 1))
    keep = times[np.isclose(np.mod(times - times[0], dt), 0, atol=0.06) |
                 np.isclose(np.mod(times - times[0], dt), dt, atol=0.06)]
    for t in keep:
        m = np.nonzero(sel & np.isclose(fp["t_emit"], t, atol=0.06))[0]
        if len(m) == 0:
            continue
        rows["t_emit"].append(round(float(t), 1))
        for name, j in (("left", m[np.argmax(fp["xtrack_km"][m])]), ("right", m[np.argmin(fp["xtrack_km"][m])]),
                        ("near", m[np.argmin(fp["range_km"][m])])):
            rows[name].append([round(float(fp["lat"][j]), 4), round(float(fp["lon"][j]), 4),
                               round(float(fp["t_arrival"][j]), 1)])
    return rows


def track_json(tr, dt=2.0):
    step = int(round(dt / DT))
    i = np.arange(0, len(tr["t"]), step)
    im = int(np.nonzero(tr["stage"] == 1)[0][-1])
    i = np.unique(np.concatenate([i, [im, len(tr["t"]) - 1]]))
    return {"t": [round(float(x), 1) for x in tr["t"][i]],
            "lat": [round(float(x), 4) for x in tr["lat"][i]],
            "lon": [round(float(x), 4) for x in tr["lon"][i]],
            "alt_km": [round(float(x), 2) for x in tr["alt_km"][i]],
            "downrange_km": [round(float(x), 2) for x in tr["s_km"][i]],
            "speed_m_s": [round(float(x), 1) for x in tr["speed"][i]],
            "mach": [round(float(x), 3) for x in tr["mach"][i]],
            "gamma_deg": [round(float(x), 2) for x in tr["gamma_deg"][i]],
            "stage": [int(x) for x in tr["stage"][i]]}


def provenance():
    return {
        "generated_utc": now_iso(), "script": "tools/research/trajectory.py",
        "status": "approximate, for exploration",
        "access_date": ACCESS_DATE,
        "sources": [
            {"name": "Launch Library 2 (The Space Devs), API 2.3.0, development server",
             "url": "https://lldev.thespacedevs.com/2.3.0/launches/{id}/?mode=detailed",
             "use": "timeline (Max-Q, MECO, SES-1, landing), mission orbit, booster landing, flightclub_url"},
            {"name": "GCAT (J. McDowell), launch.tsv, CC-BY 4.0",
             "url": "https://planet4589.org/space/gcat/tsv/launch/launch.tsv",
             "use": "inclination by launch designator (16 of 19 launches)"},
            {"name": "CelesTrak SATCAT", "url": "https://celestrak.org/satcat/records.php?INTDES=<designator>&FORMAT=JSON",
             "use": "inclination for 2026-227 and 2026-231; cross-check of 2026-200, 2026-206, 2026-214"},
            {"name": "GCAT satcat.tsv, CC-BY 4.0", "url": "https://planet4589.org/space/gcat/tsv/cat/satcat.tsv",
             "use": "earlier NRO Starshield batches (C1-C4 at 70.0 deg): basis of the guess for 2026-262"},
            {"name": "Telemetry-Data (webcast telemetry of SpaceX launches), Unlicense",
             "url": "https://github.com/shahar603/Telemetry-Data",
             "use": "SAOCOM 1A and Iridium NEXT 8 (Block 5, SLC-4E): template fits (altitude, speed, downrange, events)"},
            {"name": "SpaceX, Falcon 9 vehicle page", "url": "https://www.spacex.com/vehicles/falcon-9/",
             "use": "thrust (7607 kN sea level, 8227 kN vacuum; MVac 981 kN), diameter 3.7 m"},
            {"name": "U.S. Standard Atmosphere, 1976 (NOAA/NASA/USAF)",
             "use": "temperature and sound speed, 0-86 km"},
            {"name": "BYU acoustics group, Falcon 9 ascent sonic boom measurements in Ventura County, "
                     "California, JASA Express Lett. 6(3), 033601 (2026)",
             "url": "https://doi.org/10.1121/10.0043007",
             "use": "published azimuths (144 deg for 53 deg Starlink; 155 deg for NROL-186) as a check; "
                    "winds below 15 km and azimuth decide land impact"},
        ],
        "sources_checked_not_used": [
            {"name": "FlightClub.io (flightclub_url in LL2 records)", "url": "https://flightclub.io/",
             "finding": "browser app (JavaScript); robots.txt disallows /result, /earth, /run-simulation and "
                        "/build for all agents; the API (api.flightclub.io, v3) has no public documentation "
                        "or terms we could find; the terms page renders only in the browser. Not used."},
            {"name": "Department of the Air Force, Final EIS, Authorizing Changes to the Falcon Launch "
                     "Program at Vandenberg SFB (October 2025), and Record of Decision",
             "url": "https://www.vandenberg.spaceforce.mil/Portals/18/documents/Environmental/"
                    "2025 - 10 - EIS  Authorizing Changes to the Falcon Launch Program at Vandenberg "
                    "Space Force Base California.pdf",
             "finding": "sonic boom modeling with PCBoom (per the ROD); the site refused automated "
                        "access (HTTP 403) on 2026-11-30; not read"},
            {"name": "Department of the Air Force, SEA for Falcon 9 launch and boost-back at VSFB (2018)",
             "url": "https://www.vandenberg.spaceforce.mil/Portals/18/documents/Environmental/"
                    "EIAP-2018-01-31_SEA_Falcon9_Launch-Boost-back.pdf",
             "finding": "found by search; not read (same site)"},
            {"name": "BYU acoustics group, Modeling seasonal variation in rocket ascent sonic booms, "
                     "189th ASA meeting (abstract), and its popular version on acoustics.org",
             "url": "https://doi.org/10.1121/10.0040322",
             "finding": "PCBoom with 5.5 years of radiosondes for a coastal trajectory: upper winds "
                        "(above about 16 km) from the west in spring and fall make land booms likely, "
                        "from the east in summer rare. Context only."},
        ],
        "assumptions": [
            "Point-mass gravity turn over a spherical, non-rotating Earth (R = 6371 km); thrust along "
            "the velocity; an extra constant pitch-down rate after the throttle bucket.",
            "Five ascent numbers (liftoff mass, kick time and angle, bucket throttle, extra pitch "
            "rate) fitted to webcast telemetry of one RTLS and one droneship Block 5 launch from "
            "SLC-4E; per launch the first stage cuts off at LL2's MECO time. LL2's Max-Q times are "
            "6-10 s later than the model's: the early ascent may run up to about 10 s early.",
            "Second stage: generic (981 kN, Isp 348 s, 127 t), gravity turn, until MECO + 60 s.",
            "Ground track: great circle from SLC-4E at the launch azimuth computed from the "
            "inclination (Earth-rotation corrected, v = 7.6 km/s); doglegs not modeled.",
            "Booms: straight rays at (90 deg - mu) from the velocity, mu = asin(1/M) with the local "
            "sound speed; constant ray speed 0.33 km/s (0.31-0.34 for the spread); emission at "
            "Mach > 1 and altitude <= 80 km; ground = sphere at sea level (stations: their elevation).",
            "Windless refraction cutoff: Snell's law in a spherically stratified US Standard "
            "Atmosphere; ground points keep their straight-ray positions and times.",
            "No winds, no real weather, no terrain, no boom strength (overpressure) or focusing.",
        ],
        "constants": {"C_RAY_km_s": C_RAY, "C_SPREAD_km_s": list(C_SPREAD),
                      "EMIT_MAX_ALT_KM": EMIT_MAX_ALT_KM, "WINDOW_CELERITY_km_s": list(WINDOW_CELERITY),
                      "V_ORBIT_m_s": V_ORBIT, "S2_SPAN_s": S2_SPAN, "EDGE_MAX_RANGE_KM": EDGE_MAX_RANGE_KM},
    }


def main():
    global OFFLINE
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--offline", action="store_true", help="no requests: use only the cache")
    ap.add_argument("--fit", action="store_true", help="fit the two templates again from the telemetry")
    args = ap.parse_args()
    OFFLINE = args.offline

    print("Templates (gravity turn fitted to webcast telemetry):")
    for kind, tp in TEMPLATES.items():
        if args.fit or tp["m0"] is None:
            tp.update(fit_template(kind))
        else:
            print(f"  {kind} {tp['name']}: m0 {tp['m0'] / 1e3:.1f} t, kick {tp['kick']:.3f} deg at "
                  f"{tp['t_kick']:.1f} s, bucket throttle {tp['throttle']:.2f}, pitch rate "
                  f"{tp['pitch_rate']:.3f} deg/s (fitted; --fit to redo)")

    with open(CORRIDOR, encoding="utf-8") as f:
        stations = json.load(f)["stations"]
    inputs = launch_inputs()
    launches = {}
    print(f"\n{'launch':16} {'mission':24} {'inc':>6} {'src':9} {'az':>6} {'MECO':>5} "
          f"{'Mach 1 (t, alt, range)':>24} {'MECO (alt, range, speed, gamma)':>34}")
    for inp in inputs:
        tr = build(inp)
        _LOADED[inp["key"]] = tr
        fp = footprint(inp["key"])
        straight = np.ones(len(fp["lat"]), bool)
        windless = fp["reaches"]
        capped = straight & (fp["range_km"] <= EDGE_MAX_RANGE_KM)
        st_out = {}
        for s in stations:
            arr = predict_station(inp["key"], s["lat"], s["lon"], elev_m=s.get("elev_m") or 0.0)
            w_direct = arrival_window(inp["key"], s["lat"], s["lon"], C_SPREAD, supersonic_only=True,
                                      elev_m=s.get("elev_m") or 0.0)
            w_any = arrival_window(inp["key"], s["lat"], s["lon"], WINDOW_CELERITY,
                                   elev_m=s.get("elev_m") or 0.0)
            st_out[s["id"]] = {
                "km_slc4e": s["km_slc4e"], "elev_m": s.get("elev_m"),
                "xtrack_km": round(float(_xtrack(np.array([s["lat"]]), np.array([s["lon"]]), inp["azimuth_deg"])[0]), 1),
                "arrivals": arr,
                "inside_straight_carpet": any(a["kind"] == "on cone" for a in arr),
                "reaches_windless": any(a["reaches"] for a in arr),
                "nearest_straight_carpet_km": _r(nearest_carpet_km(fp, s["lat"], s["lon"]), 1),
                "nearest_windless_carpet_km": _r(nearest_carpet_km(fp, s["lat"], s["lon"], windless=True), 1),
                "window_direct_s": [round(w_direct[0], 1), round(w_direct[1], 1)],
                "window_any_s": [round(w_any[0], 1), round(w_any[1], 1)],
            }
        tp = TEMPLATES[tr["template"]]
        launches[inp["key"]] = {
            "label": inp["label"], "name": inp["name"], "t0": inp["t0"], "designator": inp["designator"],
            "landing": inp["landing"], "mission_orbit": inp["mission_orbit"],
            "flightclub_url": inp["flightclub_url"],
            "inclination_deg": inp["inclination_deg"], "inclination_source": inp["inclination_source"],
            "inclination_flag": inp["inclination_flag"],
            "azimuth_deg": inp["azimuth_deg"], "azimuth_inertial_deg": inp["azimuth_inertial_deg"],
            "template": f"{tr['template']} ({tp['name']}, {tp['date']})",
            "meco_used_s": tr["meco_used_s"], "ses1_used_s": tr["ses1_used_s"],
            "mach1": tr["mach1"], "meco": tr["meco"],
            "max_q_model": {k: round(v, 2) for k, v in tr["max_q_model"].items()},
            "max_q_ll2_s": inp["timeline_s"].get("max_q"),
            "track": track_json(tr),
            "carpet": {
                "straight": carpet_summary(fp, straight),
                "windless": carpet_summary(fp, windless),
                "edges_straight": carpet_edges(fp, capped),
                "edges_windless": carpet_edges(fp, windless),
                "note": "straight: every ray that hits the ground; windless: those that also pass the "
                        "refraction cutoff; edges_straight stop at %d km from the pad" % EDGE_MAX_RANGE_KM,
            },
            "stations": st_out,
            "inputs": inp,
        }
        m1, me = tr["mach1"], tr["meco"]
        src = ("GCAT" if (inp["inclination_source"] or "").startswith("GCAT") else
               "CelesTrak" if (inp["inclination_source"] or "").startswith("CelesTrak") else
               (inp["inclination_flag"] or "?"))
        print(f"{inp['key']:16} {inp['label'][6:30]:24} {inp['inclination_deg']:6.2f} {src:9} "
              f"{inp['azimuth_deg']:6.1f} {tr['meco_used_s']:5.0f} "
              f"{m1['t']:7.1f} s {m1['alt_km']:5.1f} km {m1['downrange_km']:5.1f} km "
              f"{me['alt_km']:7.1f} km {me['downrange_km']:6.1f} km {me['speed_m_s']:6.0f} m/s {me['gamma_deg']:5.1f}")

    out = {
        "provenance": provenance(),
        "templates": {k: {kk: v[kk] for kk in ("name", "date", "landing", "bucket", "max_q", "meco", "m0",
                                                "t_kick", "kick", "throttle", "pitch_rate", "fit_rms")}
                      for k, v in TEMPLATES.items()},
        "launches": launches,
    }
    out["provenance"]["requests_this_run"] = NREQ
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1)
        f.write("\n")
    print(f"\nwrote {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) / 1e6:.2f} MB); requests this run: {NREQ}")
    summary(launches)


def summary(launches):
    """Stations inside the straight-ray carpet, and those that pass the windless cutoff."""
    print("\nStations on the Mach cone (straight rays) / passing the windless cutoff:")
    for key, L in launches.items():
        inside = [(sid, s) for sid, s in L["stations"].items() if s["inside_straight_carpet"]]
        reach = [sid for sid, s in inside if s["reaches_windless"]]
        near = sorted((s["nearest_windless_carpet_km"], sid) for sid, s in L["stations"].items()
                      if s["nearest_windless_carpet_km"] is not None)[:3]
        print(f"  {key} az {L['azimuth_deg']:5.1f} {L['label'][6:]:22}: {len(inside):2d} on cone, "
              f"{len(reach):2d} windless" + (f" ({', '.join(reach)})" if reach else "")
              + "; nearest windless carpet: "
              + (", ".join(f"{sid} {d:.0f} km" for d, sid in near) if near else "none (empty)"))


if __name__ == "__main__":
    main()
