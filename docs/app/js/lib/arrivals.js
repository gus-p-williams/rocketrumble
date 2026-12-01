// When the sound of a launch, and of a returning booster, should reach a station.
// Pure functions (no browser APIs), tested with node --test. Times are seconds after
// liftoff (T0); distances are km along the ground.
//
// - Launch: sound leaves the pad at T0 and travels at about 0.34 km/s (the speed of sound
//   near the ground), so it reaches a station d km away at d / 0.34 s. Slower lines (0.31,
//   0.28 km/s) show how much later sound that travels a longer path, or comes from the
//   rocket higher up, can arrive.
// - Booster sonic boom: made during the booster's supersonic descent, so it leaves the
//   landing zone about 40 s before touchdown (Stage 0, decision D13):
//   boom = landing - 40 s + d / 0.34 km/s, with d the distance to the landing zone.
//   If the landing time is unknown, landing = T0 + 7.5 min, labeled "assumed".
// - Windows (as in tools/stage0/proof.py): the launch window runs from d / 0.35 - 10 s to
//   d / 0.18 + 60 s (slow apparent speeds come from sound made high up and downrange), cut
//   where a boom window starts; a boom window runs from landing + d / 0.35 - 45 s to
//   landing + d / 0.28 + 30 s (+ 120 s more when the landing time is assumed).
import { distanceKm } from './geo.js';

export const DEFAULTS = Object.freeze({
  boomSpeed: 0.34, // km/s
  boomLeadSec: 40,
  assumedLandingSec: 450, // T0 + 7.5 min
});

/**
 * Booster landings on land (type RTLS, or a zone named LZ-…) with known coordinates, and
 * their time after T0 in s. A landing without a time gets the assumed time.
 * @param {{t0:string, landings?:Array<{type?:string, zone?:string|null, lat?:number|null,
 *   lon?:number|null, time?:string|null}>}} launch
 * @param {{assumedLandingSec?:number}} [opt]
 * @returns {Array<{zone:string, lat:number, lon:number, tSec:number, assumed:boolean}>}
 */
export function landLandings(launch, { assumedLandingSec = DEFAULTS.assumedLandingSec } = {}) {
  const t0 = Date.parse(launch.t0);
  const out = [];
  for (const l of launch.landings || []) {
    const onLand = l.type === 'RTLS' || /^LZ-/i.test(l.zone || '');
    if (!onLand || !Number.isFinite(l.lat) || !Number.isFinite(l.lon)) continue;
    const t = l.time ? Date.parse(l.time) : NaN;
    const known = Number.isFinite(t);
    out.push({ zone: l.zone || 'landing zone', lat: l.lat, lon: l.lon,
      tSec: known ? (t - t0) / 1000 : assumedLandingSec, assumed: !known });
  }
  return out;
}

/**
 * Distances from a station to the pad and to each landing zone.
 * @returns {{dPad:number, dLz:Object<string, number>}} km
 */
export function geometry(launch, station, landings = landLandings(launch)) {
  const dPad = distanceKm(launch.pad.lat, launch.pad.lon, station.lat, station.lon);
  const dLz = {};
  for (const l of landings) dLz[l.zone] = distanceKm(l.lat, l.lon, station.lat, station.lon);
  return { dPad, dLz };
}

/** Time (s after T0) for sound leaving the pad at T0 to travel dKm at vKmS. */
export function soundTime(dKm, vKmS) {
  return dKm / vKmS;
}

/**
 * Predicted boom arrivals at one station: landing - lead + d / speed, one per landing zone.
 * @returns {Array<{zone:string, tSec:number, assumed:boolean}>}
 */
export function boomTimes(landings, dLz, { boomSpeed = DEFAULTS.boomSpeed, boomLeadSec = DEFAULTS.boomLeadSec } = {}) {
  return landings.map((l) => ({
    zone: l.zone, assumed: l.assumed, tSec: l.tSec - boomLeadSec + dLz[l.zone] / boomSpeed,
  }));
}

/**
 * The launch window and the boom windows at one station (s after T0). Boom windows that
 * start within 5 s of one already kept are merged into it (two boosters landing together).
 * @returns {{launch:[number, number], booms:Array<{zone:string, from:number, to:number}>}}
 */
export function phaseWindows(dPad, landings, dLz) {
  const booms = [];
  for (const l of landings) {
    const d = dLz[l.zone];
    const from = l.tSec + d / 0.35 - 45;
    const to = l.tSec + d / 0.28 + (l.assumed ? 120 : 30);
    const same = booms.find((b) => Math.abs(b.from - from) < 5);
    if (same) { same.to = Math.max(same.to, to); same.zone += ` + ${l.zone}`; } else booms.push({ zone: l.zone, from, to });
  }
  let end = dPad / 0.18 + 60;
  for (const b of booms) end = Math.min(end, b.from);
  return { launch: [dPad / 0.35 - 10, end], booms };
}

/** Index range [i0, i1) of the samples between fromSec and toSec (s after T0). */
export function indexRange(trace, t0Ms, fromSec, toSec) {
  const at = (sec) => Math.round(((t0Ms + sec * 1000) - trace.startMs) / 1000 * trace.sampleRate);
  const n = trace.data.length;
  return [Math.max(0, Math.min(n, at(fromSec))), Math.max(0, Math.min(n, at(toSec)))];
}

/**
 * Largest |value| between fromSec and toSec, and when (s after T0). NaN samples are skipped.
 * @param {{startMs:number, sampleRate:number, data:ArrayLike<number>}} trace
 * @returns {{peak:number, tSec:number}} peak 0 and tSec NaN when the window has no data
 */
export function peakIn(trace, t0Ms, fromSec, toSec) {
  const [i0, i1] = indexRange(trace, t0Ms, fromSec, toSec);
  let peak = 0;
  let at = -1;
  for (let i = i0; i < i1; i++) {
    const v = Math.abs(trace.data[i]);
    if (v > peak) { peak = v; at = i; }
  }
  const tSec = at < 0 ? NaN : (trace.startMs + (at / trace.sampleRate) * 1000 - t0Ms) / 1000;
  return { peak, tSec };
}

/** Root mean square between fromSec and toSec (s after T0), skipping NaN; NaN if empty. */
export function rmsIn(trace, t0Ms, fromSec, toSec) {
  const [i0, i1] = indexRange(trace, t0Ms, fromSec, toSec);
  let s = 0;
  let n = 0;
  for (let i = i0; i < i1; i++) {
    const v = trace.data[i];
    if (!Number.isNaN(v)) { s += v * v; n++; }
  }
  return n ? Math.sqrt(s / n) : NaN;
}

/**
 * Time (s after T0) of the loudest moment between fromSec and toSec: the centre of the
 * largest RMS over a sliding window of winSec (1 s by default). NaN samples count as 0.
 * @returns {{rms:number, tSec:number}}
 */
export function loudestIn(trace, t0Ms, fromSec, toSec, winSec = 1) {
  const [i0, i1] = indexRange(trace, t0Ms, fromSec, toSec);
  const w = Math.max(1, Math.round(winSec * trace.sampleRate));
  if (i1 - i0 < w) return { rms: NaN, tSec: NaN };
  let s = 0;
  const sq = (i) => { const v = trace.data[i]; return Number.isNaN(v) ? 0 : v * v; };
  for (let i = i0; i < i0 + w; i++) s += sq(i);
  let best = s;
  let bestStart = i0;
  for (let i = i0 + w; i < i1; i++) {
    s += sq(i) - sq(i - w);
    if (s > best) { best = s; bestStart = i - w + 1; }
  }
  const mid = bestStart + (w - 1) / 2;
  return { rms: Math.sqrt(best / w), tSec: (trace.startMs + (mid / trace.sampleRate) * 1000 - t0Ms) / 1000 };
}

/**
 * Vertical axis of a record section: distance from the pad, linear, or logarithmic when
 * near and far stations are shown together (the farthest more than 8 times the nearest,
 * as with the 2019 pad seismometers and the far pressure sensors).
 * @param {number[]} dists km
 * @returns {{log:boolean, lo:number, hi:number, pos:(d:number)=>number, ticks:number[]}}
 *   pos(d) maps km to the axis coordinate (km, or log10 km); lo..hi is the axis range
 */
export function distanceAxis(dists) {
  const ds = dists.filter((d) => Number.isFinite(d));
  if (!ds.length) return { log: false, lo: 0, hi: 1, pos: (d) => d, ticks: [] };
  const dMin = Math.min(...ds);
  const dMax = Math.max(...ds);
  const log = dMin > 0 && dMax / dMin > 8;
  if (log) {
    const pos = (d) => Math.log10(Math.max(d, 0.5));
    const half = 0.06 * (pos(dMax) - pos(dMin));
    const lo = pos(dMin) - 2 * half;
    const hi = pos(dMax) + 2 * half;
    const ticks = [1, 2, 5, 10, 20, 50, 100, 200, 500].filter((v) => pos(v) >= lo && pos(v) <= hi);
    return { log, lo, hi, pos, ticks };
  }
  const half = Math.max(2, 0.05 * dMax);
  const lo = Math.max(0, dMin - 2 * half);
  const hi = dMax + 2 * half;
  const step = niceStep(hi - lo);
  const ticks = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(Number(v.toFixed(6)));
  return { log, lo, hi, pos: (d) => d, ticks };
}

function niceStep(span, target = 5) {
  const raw = span / target;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f >= 5 ? 5 : f >= 2 ? 2 : 1) * p;
}
