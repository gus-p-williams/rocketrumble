// Launch flags for the Station Day Viewer: where, on one station's day of data, to look for
// each launch. Pure: no DOM and no network, so node --test runs it (tests/day-flags.test.js).
//
// A launch can leave up to three kinds of marks at a station (the physics is in
// lib/arrivals.js, the same as the Launch Explorer's):
// - Liftoff (T0): the moment the rocket leaves the pad.
// - Sound from the pad: sound leaves the pad at T0 and travels at about 0.34 km/s, the speed
//   of sound near the ground, so it reaches a station d km away d / 0.34 s later. Wind and
//   temperature bend sound, so it often comes later than this, or not at all.
// - Booster boom: a booster that flies back to a landing zone on land makes a sonic boom
//   while it is still supersonic, about 40 s before touchdown, so the marker is
//   landing - 40 s + d / 0.34 km/s, with d the distance to the landing zone. It is a
//   prediction, not a bound: in the samples the boom came within about 30 s of it, before or
//   after (9 to 33 s after at SDA T1TL-A, 2 to 22 s before at NROL-179; R5-01).
//   An unknown landing time is assumed to be T0 + 7.5 min, and the mark says so. Boosters
//   that land on a droneship far out at sea, or are not recovered, make no boom near the pad.
//
// Each mark carries a short label (for the legend) and a few plain tip lines (for hover).
// The launches come from the Launch List's sources: the build's recent list, the offline
// samples, and a list the reader uploaded, which stays in this browser (decision D8).
//
// API:
//   UPLOAD_STORE_KEY                        sessionStorage key of the Launch List's upload
//   MARK_RANGE_KM                           sound and boom marks only for stations this near
//   launchMarks(launch, station, {tz})      -> one launch's flag: {id, name, title, site, t0Ms, dPadKm, marks}
//   dayFlags(launches, station, dayStartMs, dayEndMs, {tz})  -> the flags with a mark in the day
//   flagLegend(flags)                       -> legend items for the kinds of marks present
//   flagHits(flags, ms, tolMs)              -> the marks near a time, nearest first
//   uploadedLaunches(storageValue, known)   -> the uploaded list's launches
//   collectLaunches({recent, samples, upload})  -> one list, each launch once
//   dayViewerAddress(launch, station)       -> '?station=CI.LOC..HHZ&date=2026-10-10&t=07:39:44'
import { landLandings, geometry, soundTime, boomTimes } from './arrivals.js';
import { fmtWhen, fmtUtc, fmtDuration, utcDateOf, DAY_MS } from './day-time.js';
import { normalizeLaunch, mergeLaunches, matchLaunch, parseUpload, padCode } from './launch.js';
import { EXPLORER, launchDayStation } from '../config.js';

/** Where the Launch List keeps an uploaded list in sessionStorage: JSON {text, filename, year}. */
export const UPLOAD_STORE_KEY = 'rocketrumble.launchList.upload';

/**
 * Sound and boom marks are drawn only at stations this close to the pad (km). Farther away
 * (a Cape launch seen from Vandenberg, 3700 km) a mark hours after liftoff would mislead:
 * such a station gets the liftoff mark only.
 */
export const MARK_RANGE_KM = 600;

const SPEED = EXPLORER.boomSpeed; // km/s
const LEAD = EXPLORER.boomLeadSec; // s
const ASSUMED = EXPLORER.assumedLandingSec; // s

const finite = (x) => typeof x === 'number' && Number.isFinite(x);
const km = (d) => `${d.toFixed(1)} km`;
const speedText = `${SPEED.toFixed(2)} km/s`;
// Predicted times are shown to the nearest second.
const roundS = (ms) => Math.round(ms / 1000) * 1000;

/** The short title of a launch: its title, else the mission after ' | ' in the name. */
function launchTitle(launch) {
  if (launch.title) return String(launch.title);
  const name = String(launch.name ?? '');
  const i = name.indexOf(' | ');
  return i >= 0 && name.slice(i + 3).trim() ? name.slice(i + 3).trim() : name;
}

/** A tip line for a liftoff time known only roughly, or null when known to the second. */
function precisionLine(launch) {
  const p = launch.t0Precision ? String(launch.t0Precision).toUpperCase() : null;
  if (!p || p === 'SEC') return null;
  if (launch.t0Note) return String(launch.t0Note);
  return p === 'MIN'
    ? 'Liftoff time known only to the minute: these marks may be up to a minute off'
    : `Liftoff time known only roughly (precision ${p}): these marks may be far off`;
}

/**
 * One launch's marks at one station: liftoff (T0), sound from the pad, and a booster boom
 * marker for each booster landing on land. A station without coordinates, or farther than
 * MARK_RANGE_KM from the pad, gets the liftoff mark only.
 * @param {import('./launch.js').Launch} launch
 * @param {{lat:number, lon:number}} station (net, sta, … are ignored)
 * @param {{tz?: string|null}} [opt] time zone shown beside UTC in the tips (null: UTC only)
 * @returns {{id:string, name:string, title:string, site:string, t0Ms:number, dPadKm:number|null,
 *   marks:Array<{kind:'t0'|'sound'|'boom', timeMs:number, assumed:boolean, zone?:string,
 *   dKm:number|null, label:string, tip:string[]}>}}
 */
export function launchMarks(launch, station, { tz = null } = {}) {
  const t0Ms = Date.parse(launch.t0);
  const name = String(launch.name ?? '');
  const padName = launch.pad?.name ? padCode(launch.pad.name) : 'the pad';
  const hasXY = finite(station?.lat) && finite(station?.lon) &&
    finite(launch.pad?.lat) && finite(launch.pad?.lon);
  const landings = landLandings(launch, { assumedLandingSec: ASSUMED });
  const geo = hasXY ? geometry(launch, station, landings) : null;
  const dPad = geo && finite(geo.dPad) ? geo.dPad : null;
  const near = dPad !== null && dPad <= MARK_RANGE_KM;
  const marks = [];
  const flag = { id: flagId(launch), name, title: launchTitle(launch), site: launch.site, t0Ms, dPadKm: dPad, marks };
  if (!Number.isFinite(t0Ms)) return flag;

  // Liftoff.
  const t0Tip = [name, `Liftoff ${fmtWhen(t0Ms, tz)} from ${padName}`];
  if (launch.padAssumed) t0Tip.push(`The list did not name the pad: ${padName}, the site's main pad, is assumed`);
  if (dPad !== null) {
    t0Tip.push(near ? `${km(dPad)} from this station`
      : `${km(dPad)} from this station: too far for sound marks`);
  }
  const rough = precisionLine(launch);
  if (rough) t0Tip.push(rough);
  if (launch.source === 'upload') t0Tip.push(`From your uploaded list${launch.row != null ? ` (row ${launch.row})` : ''}`);
  marks.push({ kind: 't0', timeMs: t0Ms, assumed: false, dKm: dPad, label: 'Liftoff (T0)', tip: t0Tip });
  if (!near) return flag;

  // Sound from the pad.
  const travel = soundTime(dPad, SPEED);
  const soundMs = t0Ms + travel * 1000;
  marks.push({
    kind: 'sound', timeMs: soundMs, assumed: false, dKm: dPad, label: 'Sound from the pad',
    tip: [
      `Sound from the pad: expected ${fmtWhen(roundS(soundMs), tz)}`,
      `The pad is ${km(dPad)} away: ${fmtDuration(travel)} at ${speedText}, the speed of sound near the ground`,
      'Sound often arrives later or not at all: wind and temperature bend it',
    ],
  });

  // Booster booms, one per landing on land.
  const booms = boomTimes(landings, geo.dLz, { boomSpeed: SPEED, boomLeadSec: LEAD });
  booms.forEach((b, i) => {
    const d = geo.dLz[b.zone];
    const timeMs = t0Ms + b.tSec * 1000;
    const landMs = t0Ms + landings[i].tSec * 1000;
    const tip = [
      `Booster boom from ${b.zone}: marker ${fmtWhen(roundS(timeMs), tz)}`,
      `Landing ${fmtWhen(roundS(landMs), null)}${b.assumed ? ' (assumed)' : ''} − ${LEAD} s + ${km(d)} at ${speedText}`,
      'The boom usually comes within about 30 s of the marker, before or after it',
    ];
    if (b.assumed) tip.push(`Landing time unknown: assumed ${ASSUMED / 60} min after liftoff`);
    marks.push({
      kind: 'boom', timeMs, assumed: b.assumed, zone: b.zone, dKm: d,
      label: `Booster boom (${b.zone}${b.assumed ? ', assumed' : ''})`, tip,
    });
  });
  return flag;
}

/** launch.id, or a key made from the liftoff time and the name. */
function flagId(launch) {
  return launch.id ? String(launch.id) : `t0:${launch.t0}|${launch.name ?? ''}`;
}

/**
 * The flags of one station's day: every launch with at least one mark in
 * [dayStartMs, dayEndMs), so a launch late the day before whose sound or boom arrives after
 * midnight is included. Each flag keeps all its marks. Sorted by liftoff; launches without
 * a readable liftoff time or pad position are skipped; a launch listed twice (same id) once.
 * @param {import('./launch.js').Launch[]} launches
 * @param {{lat:number, lon:number}} station
 * @param {number} dayStartMs
 * @param {number} dayEndMs exclusive
 * @param {{tz?: string|null}} [opt]
 * @returns {ReturnType<typeof launchMarks>[]}
 */
export function dayFlags(launches, station, dayStartMs, dayEndMs, { tz = null } = {}) {
  const out = [];
  const seen = new Set();
  for (const launch of launches ?? []) {
    if (!launch || typeof launch !== 'object') continue;
    const t0Ms = Date.parse(launch.t0);
    if (!Number.isFinite(t0Ms) || !finite(launch.pad?.lat) || !finite(launch.pad?.lon)) continue;
    // Marks come after liftoff, within an hour at stations in range: a quick cut first.
    if (t0Ms >= dayEndMs || t0Ms < dayStartMs - DAY_MS) continue;
    const flag = launchMarks(launch, station, { tz });
    if (seen.has(flag.id)) continue;
    if (flag.marks.some((m) => m.timeMs >= dayStartMs && m.timeMs < dayEndMs)) {
      seen.add(flag.id);
      out.push(flag);
    }
  }
  return out.sort((a, b) => a.t0Ms - b.t0Ms);
}

const LEGEND = [
  { kind: 't0', assumed: false, label: 'Liftoff (T0)',
    text: 'Liftoff (T0): the moment the rocket leaves the pad' },
  { kind: 'sound', assumed: false, label: 'Sound from the pad',
    text: `Sound from the pad: liftoff + distance at ${speedText}, the speed of sound near the ground (sound often comes later, or not at all)` },
  { kind: 'boom', assumed: false, label: 'Booster boom',
    text: `Booster boom marker: landing − ${LEAD} s + distance at ${speedText}, a prediction: the boom usually comes within about 30 s of it, before or after` },
  { kind: 'boom', assumed: true, label: 'Booster boom (landing time assumed)',
    text: `Booster boom marker with the landing time unknown: landing assumed ${ASSUMED / 60} min after liftoff, so the boom may come well before or after it` },
];

/**
 * The legend for a set of flags: one item per kind of mark present, in the order liftoff,
 * sound, boom, boom with an assumed landing time.
 * @param {ReturnType<typeof launchMarks>[]} flags
 * @returns {Array<{kind:'t0'|'sound'|'boom', assumed:boolean, label:string, text:string}>}
 */
export function flagLegend(flags) {
  const marks = (flags ?? []).flatMap((f) => f.marks ?? []);
  return LEGEND.filter((item) => marks.some((m) => m.kind === item.kind && !!m.assumed === item.assumed))
    .map((item) => ({ ...item }));
}

/**
 * The marks within tolMs of a time (a hover), nearest first.
 * @param {ReturnType<typeof launchMarks>[]} flags
 * @param {number} ms
 * @param {number} tolMs
 * @returns {Array<{flag:object, mark:object}>}
 */
export function flagHits(flags, ms, tolMs) {
  const hits = [];
  for (const flag of flags ?? []) {
    for (const mark of flag.marks ?? []) {
      const dt = Math.abs(mark.timeMs - ms);
      if (dt <= tolMs) hits.push({ flag, mark, dt });
    }
  }
  return hits.sort((a, b) => a.dt - b.dt).map(({ flag, mark }) => ({ flag, mark }));
}

/**
 * The launches of the list uploaded in the Launch List, from its sessionStorage value (the
 * JSON string {text, filename, year} under UPLOAD_STORE_KEY), read with parseUpload in this
 * browser only (D8). [] for no value, bad JSON or a list with no launches; never throws.
 * @param {string|null} storageValue
 * @param {import('./launch.js').Launch[]} [known] launches to match the rows to
 * @returns {import('./launch.js').Launch[]}
 */
export function uploadedLaunches(storageValue, known = []) {
  try {
    if (storageValue === null || storageValue === undefined || storageValue === '') return [];
    const saved = typeof storageValue === 'string' ? JSON.parse(storageValue) : storageValue;
    if (!saved || typeof saved.text !== 'string') return [];
    const result = parseUpload(saved.text, {
      filename: saved.filename ?? 'list', year: saved.year ?? undefined, known,
    });
    return Array.isArray(result.launches) ? result.launches : [];
  } catch {
    return [];
  }
}

/** Records through normalizeLaunch (raw ones as in recent.json or launch.json); bad ones dropped. */
function normalizeAll(list, source) {
  const out = [];
  for (const raw of list ?? []) {
    try { out.push(normalizeLaunch(raw, { source: raw?.source ?? source })); } catch { /* skip a bad record */ }
  }
  return out;
}

/**
 * One list from the Launch List's sources, newest first: the recent list and the offline
 * samples merged as the Launch List merges them (a sample replaces the recent record of the
 * same launch, so it keeps its slug and title), then the uploaded rows that are not already
 * there (an uploaded row matched to a known launch is that launch). Records may be raw (as
 * in recent.json and the samples' launch.json, with `sample` set) or already normalized.
 * @param {{recent?:object[], samples?:object[], upload?:object[]}} sources
 * @returns {import('./launch.js').Launch[]}
 */
export function collectLaunches({ recent = [], samples = [], upload = [] } = {}) {
  const known = mergeLaunches(normalizeAll(recent, 'll2'), normalizeAll(samples, 'sample'));
  const out = [...known];
  for (const row of normalizeAll(upload, 'upload')) {
    if (row.matchedId && known.some((k) => k.id === row.matchedId)) continue;
    if (matchLaunch(row, out)) continue;
    out.push(row);
  }
  return out.sort((a, b) => Date.parse(b.t0) - Date.parse(a.t0));
}

/** URL-encode one part of an address, keeping dots and colons readable. */
const enc = (s) => encodeURIComponent(String(s ?? '')).replace(/%3A/gi, ':');

/**
 * The Station Day Viewer's address (query part) for a launch:
 * '?station=CI.LOC..HHZ&date=2026-10-10&t=07:39:44'. The station is written NET.STA.LOC.CHA
 * (an empty location code gives '..'); without one, the launch's site's first station
 * running that day (config.js launchDayStation). date and t (liftoff) are UTC.
 * @param {import('./launch.js').Launch} launch
 * @param {{net:string, sta:string, loc?:string, cha:string}|string|null} [station]
 *   a station object, or a code 'NET.STA.LOC.CHA'
 * @returns {string|null} null when the liftoff time cannot be read or no station runs that day
 */
export function dayViewerAddress(launch, station = null) {
  const t0Ms = Date.parse(launch?.t0);
  if (!Number.isFinite(t0Ms)) return null;
  const st = station ?? launchDayStation(launch.site, t0Ms);
  if (!st) return null;
  const parts = typeof st === 'string' ? st.split('.') : [st.net, st.sta, st.loc ?? '', st.cha];
  const code = parts.map(enc).join('.');
  return `?station=${code}&date=${utcDateOf(t0Ms)}&t=${enc(fmtUtc(t0Ms))}`;
}
