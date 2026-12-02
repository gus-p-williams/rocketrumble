"""Reference numbers behind the Start here answer keys, computed as the apps compute them.

What it is
----------
The Start here exercises ask students to read times and sizes off the Launch Explorer's
record section for the offline samples. This script computes the numbers the answer keys
quote, from the same files and with the same processing as the app, so the keys can be
checked and rebuilt when a sample changes.

It reads only the bundled samples, docs/app/data/samples/<slug>/ (waveforms.mseed,
stations.json, launch.json, and index.json for the list). No network requests.

How to run
----------
With the rocketrumble conda env (ObsPy, numpy, scipy), from the repo root:

    C:\\Users\\williagp\\anaconda3\\envs\\rocketrumble\\python.exe tools/start/reference_picks.py
    ... reference_picks.py --sample sda-t1tl-a --sample artemis-ii   # some samples
    ... reference_picks.py --markdown                                # Markdown tables
    ... reference_picks.py --json picks.json                         # every number, as JSON

Processing (as the Launch Explorer: launch-explorer/app.js and process.js, lib/units.js,
lib/signal.js, lib/arrivals.js, config.js)
--------------------------------------------------------------------------------------
- Each channel is put on the app's time grid: T0 - 6 min to T0 + 21 min (Vandenberg) or
  T0 + 26 min (the Cape), the plot window plus the 60 s margin the app fetches; samples
  sit at round((time - grid start) x rate), gaps are NaN.
- Counts / the channel's overall sensitivity: m/s for seismometers, Pa for pressure.
- The "Suggested" band: 1-10 Hz, but 0.5-5 Hz for pressure sensors at the Cape (the upper
  edge capped at 0.9 x Nyquist). Each gap-free stretch on its own: remove the mean, remove
  the least-squares line, cosine taper over the first and last 30 s, then a Butterworth
  band-pass run forward only (causal) from rest. The app's filter (seisplotjs/OregonDSP
  createButterworth(4, BAND_PASS, ...)) is a 4-pole prototype turned into an 8-pole band-pass
  (four second-order sections, bilinear with pre-warped corners): the same as scipy
  butter(4, [lo, hi], 'bandpass') and ObsPy bandpass(corners=4, zerophase=False). Checked
  on impulse responses to 1e-7. The app filters in 32-bit floats, this script in 64.
- Distances: the app's haversine on a 6371 km sphere (lib/geo.js).
- Sound lines: distance from the pad / 0.34, 0.31, 0.28 km/s.
- Boom marker (lib/arrivals.js): landing - 40 s + distance to the landing zone / 0.34 km/s,
  for landings on land (RTLS or a zone named LZ-...); landing time unknown: T0 + 7.5 min.
- The app's own windows (phaseWindows) and its station CSV columns are reproduced too:
  launch window d/0.35 - 10 s to d/0.18 + 60 s (cut where a boom window starts), boom window
  landing + d/0.35 - 45 s to landing + d/0.28 + 30 s (+120 s when the landing is assumed);
  launch_window_peak = largest |x| in the launch window, max_peak = largest |x| from T0 - 5 min
  to the end of the plot.

Reference picks (this script's definitions, for the answer keys)
----------------------------------------------------------------
- Noise: RMS of the band-passed record from T0 - 5 min to T0 (the first minute of the
  grid is the taper and the filter's start-up). Noise peak/RMS: the largest |x| in that
  window over its RMS, the size of the biggest swing with no signal (about 4 to 6 for
  ordinary noise). A peak SNR near that value is not a detection.
- Launch onset (k = 3, 5, 10): the first sample with |x| > k x noise RMS from
  d/0.34 - 15 s to the end of the launch peak window. A single noise spike can set it off
  (see noise peak/RMS), and so can ground-borne waves from the launch that arrive before
  the sound (CI.GATR, from about T0 + 10 s).
- Launch peak: the largest |x| from d/0.34 - 10 s to T0 + 6.5 min at Vandenberg; at the
  Cape to the later of T0 + 6.5 min and d/0.16 (the slowest arrivals seen there). Either
  way it ends where the app's boom window starts. SNR = peak / noise RMS; apparent speed =
  d / peak time.
- Front: the first sample at or above both 10% of the peak and the largest |x| in the noise
  window, from the start of the onset search ("none": the peak is no bigger than the
  noise's own largest swing). One noise spike cannot set it off, and it is close to where
  a step or spike becomes plain on a plot scaled to the peak (the record section).
- Boom (each landing on land): onset (k = 3, 5, 10), front, peak, time and SNR in
  marker - 40 s to marker + 120 s. (The marker is good to about +-35 s: at NROL-179 the
  booms reach the near stations up to 22 s before it, at SDA T1TL-A up to 33 s after.)
- Cape: also the direct window (d/0.34 - 10 s to d/0.29) and the late window (apparent
  speeds 0.29 to 0.16 km/s from the pad, d/0.29 to d/0.16, cut where a boom window starts).
- Vandenberg: also the largest |x| from T0 + 7.5 to 10 min (where a boom from LZ-4 would
  be; the check for launches without one), and the "late" window from T0 + 6.5 min to the
  app's boom window (at most T0 + 10 min): at SB.CPSLO (75 km) the launch's pressure goes
  on growing after 6.5 min and peaks near T0 + 8 min (Stage 0).
- SNR10 (each window): the largest RMS over 10 s / noise RMS, as in Stage 0. Less touchy
  than the peak to single spikes; the noise window's own SNR10 is the baseline (about 1.1
  to 2).
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from obspy import read
from scipy import signal

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / 'docs' / 'app' / 'data' / 'samples'

# config.js EXPLORER and app.js
PRE_SEC = 300
POST_SEC = {'vandenberg': 1200, 'cape': 1500}
MARGIN_SEC = 60
SPEEDS = (0.34, 0.31, 0.28)
BOOM_SPEED = 0.34
BOOM_LEAD_SEC = 40
ASSUMED_LANDING_SEC = 450
TAPER_SEC = 30
EARTH_RADIUS_KM = 6371.0

# This script's reference picks
KS = (3, 5, 10)
NOISE_WIN = (-300.0, 0.0)
LAUNCH_END_SEC = 390.0        # T0 + 6.5 min
ONSET_LEAD_SEC = 15.0         # onset search starts at d/0.34 - 15 s
PEAK_LEAD_SEC = 10.0          # launch peak search starts at d/0.34 - 10 s
BOOM_BEFORE_SEC = 40.0        # boom search: marker - 40 s ...
FRONT_FRACTION = 0.1          # front: first |x| >= 10% of the peak (and >= the noise's largest |x|)
BOOM_AFTER_SEC = 120.0        # ... to marker + 120 s
DIRECT_SLOW = 0.29            # Cape direct window ends at d/0.29
LATE_SLOW = 0.16              # Cape late window ends at d/0.16
NO_BOOM_WIN = (450.0, 600.0)  # Vandenberg: T0 + 7.5 to 10 min
SNR10_SEC = 10.0              # SNR10: largest 10 s RMS / noise RMS (as Stage 0)


def js_round(x: float) -> int:
    """Math.round: halves go up."""
    return math.floor(x + 0.5)


def parse_ms(iso: str) -> float:
    """ISO time ('...Z') to ms since 1970, like Date.parse."""
    return datetime.fromisoformat(iso.replace('Z', '+00:00')).timestamp() * 1000.0


def distance_km(lat1, lon1, lat2, lon2) -> float:
    """lib/geo.js distanceKm: haversine on a 6371 km sphere."""
    r = math.pi / 180
    dlat = (lat2 - lat1) * r
    dlon = (lon2 - lon1) * r
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1 * r) * math.cos(lat2 * r) * math.sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))


def band_for(site: str, kind: str) -> tuple[float, float]:
    """config.js bandFor('auto', ...)."""
    return (0.5, 5.0) if site == 'cape' and kind == 'pressure' else (1.0, 10.0)


def land_landings(launch: dict, t0_ms: float) -> list[dict]:
    """lib/arrivals.js landLandings."""
    out = []
    for lnd in launch.get('landings') or []:
        zone = lnd.get('zone') or ''
        on_land = lnd.get('type') == 'RTLS' or zone.upper().startswith('LZ-')
        lat, lon = lnd.get('lat'), lnd.get('lon')
        if not on_land or lat is None or lon is None:
            continue
        known = bool(lnd.get('time'))
        t = (parse_ms(lnd['time']) - t0_ms) / 1000 if known else ASSUMED_LANDING_SEC
        out.append({'zone': zone or 'landing zone', 'lat': lat, 'lon': lon, 'tSec': t, 'assumed': not known})
    return out


def phase_windows(d_pad: float, landings: list[dict], d_lz: dict) -> dict:
    """lib/arrivals.js phaseWindows."""
    booms = []
    for lnd in landings:
        d = d_lz[lnd['zone']]
        frm = lnd['tSec'] + d / 0.35 - 45
        to = lnd['tSec'] + d / 0.28 + (120 if lnd['assumed'] else 30)
        same = next((b for b in booms if abs(b['from'] - frm) < 5), None)
        if same:
            same['to'] = max(same['to'], to)
            same['zone'] += f" + {lnd['zone']}"
        else:
            booms.append({'zone': lnd['zone'], 'from': frm, 'to': to})
    end = d_pad / 0.18 + 60
    for b in booms:
        end = min(end, b['from'])
    return {'launch': [d_pad / 0.35 - 10, end], 'booms': booms}


# ------------------------------------------------------------------ waveforms

def grid_trace(traces, win_start_ms: float, win_end_ms: float) -> dict | None:
    """data/mseed.js parseMiniseed + sample-source.js getWaveforms: one evenly sampled array
    on [win_start, win_end), gaps NaN. Two placements, as in the app (first on the record's
    own start, then on the window)."""
    segs = []
    for tr in sorted(traces, key=lambda t: t.stats.starttime):
        segs.append({'startMs': round(tr.stats.starttime.timestamp * 1000),
                     'sr': float(tr.stats.sampling_rate), 'data': tr.data.astype(np.float64)})
    if not segs:
        return None

    def merge(segs, start=None, end=None):
        sr = segs[0]['sr']
        dt = 1000 / sr
        start = min(s['startMs'] for s in segs) if start is None else start
        end = max(s['startMs'] + len(s['data']) * dt for s in segs) if end is None else end
        n = max(0, js_round((end - start) / dt))
        out = np.full(n, np.nan)
        for s in segs:
            if abs(s['sr'] - sr) / sr > 0.001:
                continue
            off = js_round((s['startMs'] - start) / dt)
            a, b = max(0, off), min(n, off + len(s['data']))
            if b > a:
                out[a:b] = s['data'][a - off:b - off]
        return {'startMs': start, 'sr': sr, 'data': out}

    whole = merge(segs)
    return merge([whole], win_start_ms, win_end_ms)


def counts_per_unit(ch: dict) -> tuple[str | None, float | None, bool]:
    """lib/units.js toPhysical: (unit, counts per unit, approx) or (None, None, False)."""
    u = str(ch.get('units') or '').upper().replace(' ', '')
    s = abs(float(ch.get('sensitivity') or 0))
    if not (s > 0 and math.isfinite(s)):
        return None, None, False
    per_pa = {'PA': 1, 'PASCAL': 1, 'PASCALS': 1, 'HPA': 100, 'MBAR': 100, 'MILLIBAR': 100,
              'MILLIBARS': 100, 'KPA': 1000, 'KILOPASCAL': 1000, 'KILOPASCALS': 1000}.get(u)
    if per_pa:
        return 'Pa', s / per_pa, False
    if u == 'M/S':
        return 'm/s', s, False
    f = ch.get('sensitivityFreq')
    if u == 'M' and f and f > 0:
        return 'm/s', s / (2 * math.pi * f), True
    return None, None, False


def contiguous_runs(x: np.ndarray) -> list[tuple[int, int]]:
    good = ~np.isnan(x)
    if not good.any():
        return []
    edges = np.diff(np.concatenate(([0], good.astype(np.int8), [0])))
    return list(zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1)))


def bandpass(x: np.ndarray, sr: float, lo: float, hi: float) -> np.ndarray:
    """launch-explorer/process.js bandpass (causal)."""
    out = np.full(len(x), np.nan)
    hi = min(hi, 0.9 * sr / 2)
    sos = signal.butter(4, [lo, hi], 'bandpass', fs=sr, output='sos') if lo < hi else None
    for a, b in contiguous_runs(x):
        seg = x[a:b].copy()
        seg -= seg.mean()
        i = np.arange(len(seg), dtype=np.float64)
        n = len(seg)
        denom = n * (i * i).sum() - i.sum() ** 2
        slope = 0.0 if denom == 0 else (n * (i * seg).sum() - i.sum() * seg.sum()) / denom
        seg -= (seg.sum() - slope * i.sum()) / n + slope * i
        if n > 10 and sos is not None:
            w = math.floor(n * min(0.5, TAPER_SEC * sr / n))
            if w > 0:
                f = 0.5 * (1 - np.cos(np.pi * np.arange(w) / w))
                seg[:w] *= f
                seg[n - w:] *= f[::-1]
            seg = signal.sosfilt(sos, seg)
        out[a:b] = seg
    return out


class Rec:
    """A band-passed record on the app's grid, with the app's window helpers (arrivals.js)."""

    def __init__(self, data, start_ms, sr, t0_ms):
        self.x, self.start_ms, self.sr, self.t0_ms = data, start_ms, sr, t0_ms
        self.ax = np.abs(data)

    def idx(self, sec):
        n = len(self.x)
        return max(0, min(n, js_round(((self.t0_ms + sec * 1000) - self.start_ms) / 1000 * self.sr)))

    def t_of(self, i):
        return (self.start_ms + i / self.sr * 1000 - self.t0_ms) / 1000

    def peak(self, frm, to):
        """peakIn: (peak, seconds after T0); (0, None) if no data."""
        i0, i1 = self.idx(frm), self.idx(to)
        seg = self.ax[i0:i1]
        if i1 <= i0 or np.all(np.isnan(seg)):
            return 0.0, None
        k = int(np.nanargmax(seg))
        return float(seg[k]), self.t_of(i0 + k)

    def rms(self, frm, to):
        """rmsIn."""
        seg = self.x[self.idx(frm):self.idx(to)]
        seg = seg[~np.isnan(seg)]
        return float(np.sqrt(np.mean(seg * seg))) if len(seg) else float('nan')

    def onset(self, thr, frm, to, inclusive=False):
        """First time |x| > thr (>= if inclusive) in [frm, to), or None."""
        i0, i1 = self.idx(frm), self.idx(to)
        seg = self.ax[i0:i1]
        hit = np.flatnonzero(seg >= thr if inclusive else seg > thr)
        return self.t_of(i0 + int(hit[0])) if len(hit) else None

    def loudest(self, frm, to, win_sec=10.0):
        """loudestIn: the largest RMS over a sliding win_sec window (NaN as 0), and its
        centre (s after T0); (nan, None) if the window is too short."""
        i0, i1 = self.idx(frm), self.idx(to)
        w = max(1, js_round(win_sec * self.sr))
        if i1 - i0 < w:
            return float('nan'), None
        sq = np.nan_to_num(self.x[i0:i1]) ** 2
        c = np.concatenate(([0.0], np.cumsum(sq)))
        sums = c[w:] - c[:-w]
        k = int(np.argmax(sums))
        return float(np.sqrt(sums[k] / w)), self.t_of(i0 + k + (w - 1) / 2)

    def front(self, peak, peak_sec, frm, floor):
        """First time |x| >= max(FRONT_FRACTION x peak, floor) from frm to the peak, or None
        (also None when the peak is below floor, the noise window's largest |x|)."""
        if not peak or peak_sec is None or peak < floor:
            return None
        return self.onset(max(FRONT_FRACTION * peak, floor), frm, peak_sec + 1 / self.sr, inclusive=True)


# ------------------------------------------------------------------ one sample

def analyse(slug: str) -> dict:
    folder = SAMPLES / slug
    launch = json.loads((folder / 'launch.json').read_text(encoding='utf-8'))
    stations = json.loads((folder / 'stations.json').read_text(encoding='utf-8'))
    st = read(str(folder / 'waveforms.mseed'))
    site = launch['site']
    t0_ms = parse_ms(launch['t0'])
    win_start = t0_ms - (PRE_SEC + MARGIN_SEC) * 1000
    win_end = t0_ms + (POST_SEC[site] + MARGIN_SEC) * 1000
    pad = launch['pad']
    landings = land_landings(launch, t0_ms)
    channels = []
    for ch in stations['channels']:
        cid = f"{ch['net']}.{ch['sta']}.{ch.get('loc') or ''}.{ch['cha']}"
        row = {'id': cid, 'net': ch['net'], 'sta': ch['sta'], 'loc': ch.get('loc') or '',
               'cha': ch['cha'], 'kind': ch['kind'], 'sampleRate': ch['sampleRate'],
               'lat': ch['lat'], 'lon': ch['lon'], 'note': ch.get('note')}
        d_pad = distance_km(pad['lat'], pad['lon'], ch['lat'], ch['lon'])
        d_lz = {l['zone']: distance_km(l['lat'], l['lon'], ch['lat'], ch['lon']) for l in landings}
        row.update({'dPadKm': d_pad, 'dLzKm': d_lz,
                    'soundSec': {f'{v:.2f}': d_pad / v for v in SPEEDS}})
        traces = [tr for tr in st if (tr.stats.network, tr.stats.station, tr.stats.location,
                                      tr.stats.channel) == (ch['net'], ch['sta'], ch.get('loc') or '', ch['cha'])]
        g = grid_trace(traces, win_start, win_end)
        unit, cpu, approx = counts_per_unit(ch)
        if g is None or unit is None:
            row['status'] = 'no data' if g is None else 'no physical units'
            channels.append(row)
            continue
        lo, hi = band_for(site, ch['kind'])
        hi_used = min(hi, 0.9 * g['sr'] / 2)
        rec = Rec(bandpass(g['data'] / cpu, g['sr'], lo, hi), g['startMs'], g['sr'], t0_ms)
        noise = rec.rms(*NOISE_WIN)
        npk, _ = rec.peak(*NOISE_WIN)
        row.update({'status': 'shown', 'unit': unit, 'approx': approx, 'band': [lo, hi_used],
                    'gapFraction': float(np.mean(np.isnan(g['data'][rec.idx(-PRE_SEC):rec.idx(POST_SEC[site])]))),
                    'noiseRms': noise, 'noisePeakFactor': npk / noise if noise > 0 else None,
                    'noiseSnr10': rec.loudest(*NOISE_WIN)[0] / noise if noise > 0 else None})

        def snr(p):
            return p / noise if noise > 0 else None

        def snr10(a, b):
            r, t = rec.loudest(a, b, SNR10_SEC)
            return (r / noise if noise > 0 and math.isfinite(r) else None), t

        # the app's windows and CSV peaks
        pw = phase_windows(d_pad, landings, d_lz)
        boom_from = min((b['from'] for b in pw['booms']), default=math.inf)
        row['app'] = {'launchWindow': pw['launch'], 'boomWindows': pw['booms'],
                      'launchWindowPeak': rec.peak(*pw['launch'])[0],
                      'maxPeak': rec.peak(-PRE_SEC, POST_SEC[site])[0]}

        # launch
        direct = d_pad / 0.34
        if site == 'cape':
            end = min(max(LAUNCH_END_SEC, d_pad / LATE_SLOW), boom_from)
        else:
            end = min(LAUNCH_END_SEC, boom_from)
        pk, pt = rec.peak(direct - PEAK_LEAD_SEC, end)
        row['launch'] = {'onsetFrom': direct - ONSET_LEAD_SEC, 'peakFrom': direct - PEAK_LEAD_SEC, 'to': end,
                         'onsetSec': {str(k): rec.onset(k * noise, direct - ONSET_LEAD_SEC, end) for k in KS},
                         'frontSec': rec.front(pk, pt, direct - ONSET_LEAD_SEC, npk),
                         'peak': pk, 'peakSec': pt, 'snr': snr(pk),
                         'apparentKmS': d_pad / pt if pt and pt > 0 else None}
        row['launch']['snr10'], row['launch']['snr10Sec'] = snr10(direct - PEAK_LEAD_SEC, end)

        # booms
        row['booms'] = []
        for lnd in landings:
            marker = lnd['tSec'] - BOOM_LEAD_SEC + d_lz[lnd['zone']] / BOOM_SPEED
            a, b = marker - BOOM_BEFORE_SEC, marker + BOOM_AFTER_SEC
            bp, bt = rec.peak(a, b)
            row['booms'].append({'zone': lnd['zone'], 'assumed': lnd['assumed'], 'landingSec': lnd['tSec'],
                                 'markerSec': marker, 'from': a, 'to': b,
                                 'onsetSec': {str(k): rec.onset(k * noise, a, b) for k in KS},
                                 'frontSec': rec.front(bp, bt, a, npk),
                                 'peak': bp, 'peakSec': bt, 'snr': snr(bp)})
            row['booms'][-1]['snr10'], row['booms'][-1]['snr10Sec'] = snr10(a, b)

        # Cape: direct and late windows; Vandenberg: T0 + 7.5 to 10 min
        if site == 'cape':
            dto = min(d_pad / DIRECT_SLOW, boom_from)
            lto = min(d_pad / LATE_SLOW, boom_from)
            for name, a, b in (('direct', direct - PEAK_LEAD_SEC, dto), ('late', d_pad / DIRECT_SLOW, lto)):
                p, t = rec.peak(a, b) if b > a else (0.0, None)
                row[name] = {'from': a, 'to': b, 'peak': p, 'peakSec': t, 'snr': snr(p) if t is not None else None,
                             'apparentKmS': d_pad / t if t and t > 0 else None}
                row[name]['snr10'], row[name]['snr10Sec'] = snr10(a, b) if b > a else (None, None)
        else:
            a, b = LAUNCH_END_SEC, min(NO_BOOM_WIN[1], boom_from)
            p, t = rec.peak(a, b)
            row['lateLaunch'] = {'from': a, 'to': b, 'peak': p, 'peakSec': t, 'snr': snr(p),
                                 'apparentKmS': d_pad / t if t and t > 0 else None}
            row['lateLaunch']['snr10'], row['lateLaunch']['snr10Sec'] = snr10(a, b)
            p, t = rec.peak(*NO_BOOM_WIN)
            row['noBoomWindow'] = {'from': NO_BOOM_WIN[0], 'to': NO_BOOM_WIN[1], 'peak': p, 'peakSec': t,
                                   'snr': snr(p)}
            row['noBoomWindow']['snr10'], row['noBoomWindow']['snr10Sec'] = snr10(*NO_BOOM_WIN)
        channels.append(row)
    return {'slug': slug, 'title': launch.get('title') or launch['name'], 'name': launch['name'],
            'site': site, 't0': launch['t0'], 't0Ms': t0_ms, 'pad': pad, 'landings': landings,
            'landingsAll': launch.get('landings') or [], 'channels': channels,
            'missing': stations.get('missing') or []}


# ------------------------------------------------------------------ output

def utc(t0_ms: float, sec) -> str:
    if sec is None:
        return ''
    tenths = js_round((t0_ms / 1000 + sec) * 10)
    whole, frac = divmod(tenths, 10)
    return datetime.fromtimestamp(whole, timezone.utc).strftime('%H:%M:%S') + f'.{frac}'


def fs(sec, digits=1) -> str:
    return 'none' if sec is None else f'{sec:.{digits}f}'


def fst(t0_ms, sec) -> str:
    return 'none' if sec is None else f'{sec:.1f} ({utc(t0_ms, sec)})'


def famp(v, unit) -> str:
    """lib/units.js formatAmplitude, 3 significant figures."""
    if v is None or not math.isfinite(v):
        return '-'
    steps = ([(1, 'm/s', 1), (1e-3, 'mm/s', 1e-3), (1e-6, 'µm/s', 1e-6), (1e-9, 'nm/s', 1e-9)] if unit == 'm/s'
             else [(1000, 'kPa', 1000), (0.1, 'Pa', 1), (1e-4, 'mPa', 1e-3), (1e-7, 'µPa', 1e-6)])
    a = abs(v)
    _, label, size = next((s for s in steps if a >= s[0]), steps[-1])
    return f'{float(f"{v / size:.3g}"):g} {label}'


def fsnr(v) -> str:
    return '-' if v is None else f'{v:.1f}'


def table(head, rows, markdown):
    if markdown:
        lines = ['| ' + ' | '.join(head) + ' |', '|' + '|'.join('---' for _ in head) + '|']
        lines += ['| ' + ' | '.join(r) + ' |' for r in rows]
        return '\n'.join(lines)
    widths = [max(len(str(x)) for x in col) for col in zip(head, *rows)]
    fmt = lambda r: '  '.join(str(x).ljust(w) for x, w in zip(r, widths)).rstrip()
    return '\n'.join([fmt(head), fmt(['-' * w for w in widths])] + [fmt(r) for r in rows])


def report(s: dict, markdown: bool) -> str:
    t0 = s['t0Ms']
    shown = [c for c in s['channels'] if c.get('status') == 'shown']
    h = '## ' if markdown else '=== '
    h3 = '### ' if markdown else '--- '
    out = [f"{h}{s['title']} ({s['slug']})", '',
           f"{s['name']}. Site {s['site']}, pad {s['pad'].get('code') or s['pad'].get('name')}. "
           f"T0 {s['t0']}."]
    for lnd in s['landingsAll']:
        out.append(f"Landing: {lnd.get('type')} {lnd.get('zone')}, "
                   f"{'touchdown ' + lnd['time'] if lnd.get('time') else 'touchdown time unknown'}"
                   f"{'' if lnd.get('lat') is not None else ' (no coordinates: not on land)'}.")
    if any(l['assumed'] for l in s['landings']):
        out.append('Landing time unknown: markers use the assumed T0 + 7.5 min, as the app does.')
    out.append('Times are seconds after T0 (UTC in brackets). SNR = peak |x| / noise RMS (T0 - 5 min to T0); '
               'SNR10 = largest 10 s RMS / noise RMS.')
    out.append('')

    zones = [l['zone'] for l in s['landings']]
    out += [h3 + 'Stations and noise', '']
    rows = []
    for c in s['channels']:
        if c.get('status') != 'shown':
            rows.append([c['id'], c['kind'], '', fs(c['dPadKm']), *[fs(c['dLzKm'][z]) for z in zones],
                         '', '', '', '', c.get('status', '')])
            continue
        rows.append([c['id'], c['kind'], f"{c['band'][0]:g}-{c['band'][1]:g}", fs(c['dPadKm']),
                     *[fs(c['dLzKm'][z]) for z in zones], fst(t0, c['soundSec']['0.34']),
                     famp(c['noiseRms'], c['unit']), fsnr(c['noisePeakFactor']), fsnr(c['noiseSnr10']),
                     f"{famp(c['app']['launchWindowPeak'], c['unit'])} / {famp(c['app']['maxPeak'], c['unit'])}"])
    out += [table(['Channel', 'Kind', 'Band Hz', 'km pad', *[f'km {z}' for z in zones], 'Sound 0.34 km/s',
                   'Noise RMS', 'Noise peak/RMS', 'Noise SNR10', 'App CSV: launch-window / max peak'], rows,
                  markdown), '']

    out += [h3 + 'Launch', '']
    rows = []
    for c in shown:
        L = c['launch']
        on = L['onsetSec']
        on5, pt = on['5'], L['peakSec']
        extra = []
        if s['site'] == 'vandenberg':
            nb = c['noBoomWindow']
            ll = c['lateLaunch']
            extra = [f"{fsnr(ll['snr'])} at {fs(ll['peakSec'])} ({fs(ll['from'], 0)}-{fs(ll['to'], 0)})",
                     f"{fsnr(nb['snr'])} at {fs(nb['peakSec'])}", fsnr(nb['snr10'])]
        rows.append([c['id'], f"{fs(L['onsetFrom'])}-{fs(L['to'])}", fs(on['3']), fst(t0, on5), fs(on['10']),
                     fst(t0, L['frontSec']), famp(L['peak'], c['unit']), fst(t0, pt), fsnr(L['snr']),
                     fsnr(L['snr10']),
                     '-' if L['apparentKmS'] is None else f"{L['apparentKmS']:.3f}",
                     '-' if on5 is None or pt is None else f'{pt - on5:.1f}', *extra])
    head = ['Channel', 'Search s', 'Onset k=3', 'Onset k=5', 'Onset k=10', 'Front', 'Peak',
            'Peak at', 'SNR', 'SNR10', 'km/s at peak', 'Peak - onset(5) s']
    if s['site'] == 'vandenberg':
        head += ['Late: SNR at s (window)', 'SNR T0+7.5-10 min', 'SNR10 T0+7.5-10 min']
    out += [table(head, rows, markdown), '']

    for zi, z in enumerate(zones):
        out += [h3 + f'Boom from {z}', '']
        rows = []
        for c in shown:
            B = c['booms'][zi]
            on = B['onsetSec']
            on5, pt = on['5'], B['peakSec']
            rows.append([c['id'], fst(t0, B['markerSec']) + (' assumed' if B['assumed'] else ''),
                         fs(on['3']), fst(t0, on5), fs(on['10']), fst(t0, B['frontSec']),
                         famp(B['peak'], c['unit']), fst(t0, pt), fsnr(B['snr']), fsnr(B['snr10']),
                         '-' if on5 is None or pt is None else f'{pt - on5:.1f}',
                         '-' if pt is None else f"{pt - B['markerSec']:+.1f}"])
        out += [table(['Channel', 'Marker', 'Onset k=3', 'Onset k=5', 'Onset k=10', 'Front', 'Peak',
                       'Peak at', 'SNR', 'SNR10', 'Peak - onset(5) s', 'Peak - marker s'], rows, markdown), '']

    if s['site'] == 'cape':
        out += [h3 + 'Cape: direct (d/0.34 - 10 s to d/0.29) and late (0.29 to 0.16 km/s) windows', '']
        rows = []
        for c in shown:
            D, La = c['direct'], c['late']
            rows.append([c['id'], f"{fs(D['from'], 0)}-{fs(D['to'], 0)}", famp(D['peak'], c['unit']),
                         fst(t0, D['peakSec']), fsnr(D['snr']), fsnr(D['snr10']),
                         f"{fs(La['from'], 0)}-{fs(La['to'], 0)}", famp(La['peak'], c['unit']),
                         fst(t0, La['peakSec']), fsnr(La['snr']), fsnr(La['snr10']),
                         '-' if La['apparentKmS'] is None else f"{La['apparentKmS']:.3f}"])
        out += [table(['Channel', 'Direct s', 'Peak', 'Peak at', 'SNR', 'SNR10', 'Late s', 'Peak', 'Peak at',
                       'SNR', 'SNR10', 'km/s at late peak'], rows, markdown), '']

    notes = [f"{c['id']}: {c['note']}" for c in s['channels'] if c.get('note')]
    miss = [f"{m['net']}.{m['sta']}.{m.get('loc', '')}.{m['cha']}: {m['reason']}" for m in s['missing']]
    if miss:
        out += ['Missing channels:', *[f'- {m}' for m in miss], '']
    if notes:
        out += ['Notes:', *[f'- {n}' for n in notes], '']
    return '\n'.join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--sample', action='append', help='sample slug (repeatable; default: all)')
    ap.add_argument('--markdown', action='store_true', help='print Markdown tables')
    ap.add_argument('--json', metavar='PATH', help='write every number to this JSON file')
    args = ap.parse_args(argv)
    index = json.loads((SAMPLES / 'index.json').read_text(encoding='utf-8'))
    slugs = args.sample or [s['slug'] for s in index['samples']]
    unknown = [s for s in slugs if not (SAMPLES / s / 'launch.json').exists()]
    if unknown:
        ap.error(f"unknown sample(s): {', '.join(unknown)}")
    results = [analyse(s) for s in slugs]
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    print('\n\n'.join(report(r, args.markdown) for r in results))
    if args.json:
        def clean(o):  # JSON has no NaN or infinity: write null
            if isinstance(o, dict):
                return {k: clean(v) for k, v in o.items()}
            if isinstance(o, (list, tuple)):
                return [clean(v) for v in o]
            if isinstance(o, (float, np.floating)):
                return float(o) if math.isfinite(o) else None
            return o
        Path(args.json).write_text(json.dumps({'samples': clean(results)}, indent=1), encoding='utf-8')
        print(f'Wrote {args.json}', file=sys.stderr)


if __name__ == '__main__':
    main()
