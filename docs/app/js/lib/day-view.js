// One station's day for the Station Day Viewer: the page's address, station codes, the day
// fetched in hourly pieces and put back together, where things are on the helicorder,
// stretches with no data, the noise in each hour, and the reader's own marks.
//
// A day here is a UTC day (00:00 to 24:00 UTC, always 24 hours), the way seismic data are
// kept; the clock near the station is shown beside it (lib/day-time.js). The record is
// fetched an hour at a time (smaller requests; an hour that fails costs only that hour), and
// assemblePieces lays the hours on one time line, NaN where nothing came.
//
// Noise: how hard the ground (or the air) moved in each hour. For each minute we take the
// RMS (root-mean-square: the typical size of the wiggles, the square root of the mean of the
// squares, after removing the minute's mean). The median of an hour's 60 values is its usual
// background: a single loud minute (a launch, a truck, a gust) hardly moves it. The 10th and
// 90th percentiles show the quiet and the loud minutes. Nights are usually quieter: less
// traffic, less wind, fewer people.
//
// Marks: the reader's own notes on the record (a time and a few words), kept in this browser
// per station and saved as CSV or JSON files. Nothing is uploaded.
//
// Pure functions (no page, no network); tests in tests/day-view.test.js and
// tests/helicorder.test.js. Adapted from the Shake project's lib/day-view.js and
// lib/carpet.js (planning/upstream.md).
import { BANDS } from '../config.js';
import { HOUR_MS, MIN_MS, DAY_MS, isDateStr, addDays, fmtUtc, fmtDuration, tzOffsetMin, tzAbbrev } from './day-time.js';
import { niceStep } from './signal.js';

/** Minutes per helicorder line the page offers. */
export const ROW_MINUTES = Object.freeze([10, 15, 20, 30, 60]);
export const DEFAULT_ROW_MINUTES = 30;

/** Longest note on a mark (characters). */
export const MAX_NOTE = 200;

/** The "format" field of a marks JSON file. */
export const MARKS_FORMAT = 'rocketrumble-day-marks';

const BAND_IDS = [...BANDS.map((b) => b.id), 'raw'];

/** One CSV line; quotes a field that holds a quote, comma or line break (as ui/page.js csvRow). */
const csvRow = (values) => values.map((v) => {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(',');

/** A bit of what the reader typed, for an error message. */
const show = (s) => {
  const t = String(s);
  return t.length > 40 ? `${t.slice(0, 40)}…` : t;
};

const pad2 = (n) => String(n).padStart(2, '0');

/** ISO 8601 in UTC, without '.000' when the time is on a whole second: '2026-10-10T07:39:44Z'. */
export function isoUtc(ms) {
  return new Date(Math.round(ms)).toISOString().replace('.000Z', 'Z');
}

// --- Times written by people ---------------------------------------------------------------

const ISO_RE = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i;

/**
 * Read a full time such as '2026-10-10T07:39:44Z', '2026-10-10 07:39:44.250Z' or
 * '2026-10-10T00:39:44-07:00'. The time zone (Z or an offset) is required: without it a
 * browser would read the time in the reader's own zone.
 * @returns {{ms:number}|{error:string}}
 */
export function readIsoTime(text) {
  const s = String(text ?? '').trim();
  const m = ISO_RE.exec(s);
  if (!m || !isDateStr(m[1])) return { error: `"${show(s)}" is not a time written like 2026-10-10T07:39:44Z` };
  if (!m[6]) return { error: `"${show(s)}" has no time zone: end it with Z for UTC (or an offset such as -07:00)` };
  const hh = Number(m[2]);
  const mm = Number(m[3]);
  const ss = m[4] ? Number(m[4]) : 0;
  if (hh > 23 || mm > 59 || ss > 59) return { error: `"${show(s)}" is not a real clock time` };
  const frac = m[5] ? Math.round(Number(`0${m[5]}`) * 1000) : 0;
  let off = 0;
  if (m[6].toUpperCase() !== 'Z') {
    const z = m[6].replace(':', '');
    off = (z[0] === '-' ? -1 : 1) * (Number(z.slice(1, 3)) * 60 + Number(z.slice(3, 5)));
  }
  return { ms: Date.parse(`${m[1]}T00:00:00Z`) + ((hh * 60 + mm - off) * 60 + ss) * 1000 + frac };
}

/** 'HH:MM:SS' UTC, with '.sss' only when the time is not on a whole second. */
function clockUtc(ms) {
  const r = Math.round(ms);
  return r % 1000 ? new Date(r).toISOString().slice(11, 23) : fmtUtc(r);
}

/**
 * The local wall clock at ms in an IANA zone, 12-hour: '12:30 AM', '12:30:05 AM' with
 * seconds, '5 PM' without minutes.
 * @param {number} ms
 * @param {string} tz e.g. 'America/Los_Angeles'
 * @param {{seconds?: boolean, minutes?: boolean}} [opt]
 */
export function localClock(ms, tz, { seconds = false, minutes = true } = {}) {
  const d = new Date(ms + tzOffsetMin(ms, tz) * MIN_MS);
  const h = d.getUTCHours();
  const ap = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 || 12;
  if (!minutes) return `${h12} ${ap}`;
  return `${h12}:${pad2(d.getUTCMinutes())}${seconds ? `:${pad2(d.getUTCSeconds())}` : ''} ${ap}`;
}

/** Local date and 24-hour time with the zone, for CSV files: '2026-10-10 00:39 PDT'. */
export function localStamp(ms, tz, { seconds = false } = {}) {
  const s = new Date(Math.round(ms) + tzOffsetMin(ms, tz) * MIN_MS).toISOString();
  return `${s.slice(0, 10)} ${s.slice(11, seconds ? 19 : 16)} ${tzAbbrev(ms, tz)}`;
}

/**
 * The heading over the local-time labels: 'Pacific time (PDT)'; on the day the clocks
 * change, 'Pacific time (PDT, then PST)'. Empty when tz is null (UTC only).
 */
export function zoneHeading(startMs, endMs, tz) {
  if (!tz) return '';
  const a = tzAbbrev(startMs, tz);
  const b = tzAbbrev(endMs - 1, tz);
  let name = null;
  try {
    name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longGeneric' })
      .formatToParts(new Date(startMs)).find((p) => p.type === 'timeZoneName')?.value ?? null;
  } catch { name = null; }
  const generic = name && / Time$/.test(name) ? name.replace(/ Time$/, ' time') : 'Local time';
  return `${generic} (${a === b ? a : `${a}, then ${b}`})`;
}

/** The UTC moment a local clock in tz reads `hour`:00 on the local date 'YYYY-MM-DD'. */
function localToUtc(dateStr, hour, tz) {
  const naive = Date.parse(`${dateStr}T00:00:00Z`) + hour * HOUR_MS;
  let t = naive;
  // the offset at the answer can differ from the first guess's near a clock change
  for (let i = 0; i < 3; i++) t = naive - tzOffsetMin(t, tz) * MIN_MS;
  return t;
}

/**
 * The local nights inside [startMs, endMs): from fromHour (6 PM) to toHour (6 AM) on the
 * local clock, as UTC spans. None when tz is null.
 * @returns {{startMs:number, endMs:number}[]}
 */
export function nightSpans(startMs, endMs, tz, { fromHour = 18, toHour = 6 } = {}) {
  if (!tz || !(endMs > startMs)) return [];
  const localDate = (ms) => new Date(ms + tzOffsetMin(ms, tz) * MIN_MS).toISOString().slice(0, 10);
  const out = [];
  const last = localDate(endMs);
  for (let d = addDays(localDate(startMs), -1); d <= last; d = addDays(d, 1)) {
    const a = Math.max(startMs, localToUtc(d, fromHour, tz));
    const b = Math.min(endMs, localToUtc(addDays(d, 1), toHour, tz));
    if (b > a) out.push({ startMs: a, endMs: b });
  }
  return out;
}

// --- Station codes -------------------------------------------------------------------------

/**
 * A channel's code: 'CI.LOC..HHZ' (an empty location code between the two dots; '--' is
 * written as empty).
 * @param {{net:string, sta:string, loc?:string, cha:string}} s
 */
export function stationCode({ net, sta, loc, cha }) {
  return `${net}.${sta}.${loc === '--' ? '' : (loc ?? '')}.${cha}`;
}

/**
 * The bundled sample day (docs/app/data/day-samples/index.json) for a station on a UTC day,
 * or null: links from the other apps then open the sample (?sample=<slug>) instead of
 * fetching the same day live (R3 A-08, R4 P-01). Location '' and '--' are the same; a
 * station whose loc is '*' (any) matches on net, sta and cha.
 * @param {Array<{slug:string, net:string, sta:string, loc:string, cha:string, date:string}>} samples
 *   the index's `samples`
 * @param {{net:string, sta:string, loc?:string, cha:string}|string} station or a code 'CI.LOC..HHZ'
 * @param {string} date 'YYYY-MM-DD' (UTC)
 */
export function sampleDayFor(samples, station, date) {
  const st = typeof station === 'string' ? parseStationCode(station).station : station;
  if (!st || !Array.isArray(samples)) return null;
  const locOf = (x) => (x == null || x === '--' ? '' : String(x));
  return samples.find((s) => s.date === date && s.net === st.net && s.sta === st.sta && s.cha === st.cha
    && (st.loc === '*' || locOf(s.loc) === locOf(st.loc))) ?? null;
}

/**
 * Read a station code typed by a person: 'CI.LOC..HHZ', 'CI.LOC.--.HHZ', 'SB.VAFB1.01.HHZ',
 * lower case, or with spaces ('CI LOC HHZ', 'CI LOC 00 HHZ'). Three parts (no location
 * code) give loc '*': any location. Network AM (Raspberry Shake) is refused (decision D5).
 * @returns {{station:{net:string, sta:string, loc:string, cha:string}}|{error:string}}
 */
export function parseStationCode(text) {
  const s = String(text ?? '').trim().toUpperCase();
  if (!s) return { error: 'Type a station code, for example CI.LOC..HHZ.' };
  const parts = /\s/.test(s) ? s.split(/\s+/) : s.split('.');
  let net;
  let sta;
  let loc;
  let cha;
  if (parts.length === 4) [net, sta, loc, cha] = parts;
  else if (parts.length === 3) { [net, sta, cha] = parts; loc = '*'; }
  else {
    return { error: `"${show(text)}" is not a station code: write NET.STA.LOC.CHA, for example CI.LOC..HHZ (the location code may be empty).` };
  }
  if (loc === '--') loc = '';
  if (!/^[A-Z0-9]{1,2}$/.test(net)) return { error: `The network code "${show(net)}" should be 1 or 2 letters or digits, like CI or SB.` };
  if (net === 'AM') {
    return { error: 'Network AM is Raspberry Shake\'s network, and Raspberry Shake stations are not used here (decision D5). Choose a station from another network.' };
  }
  if (!/^[A-Z0-9]{1,5}$/.test(sta)) return { error: `The station code "${show(sta)}" should be 1 to 5 letters or digits, like LOC or VAFB1.` };
  if (loc !== '*' && !/^[A-Z0-9]{0,2}$/.test(loc)) return { error: `The location code "${show(loc)}" should be empty or 1 or 2 letters or digits, like 00 or 01.` };
  if (!/^[A-Z0-9]{3}$/.test(cha)) return { error: `The channel code "${show(cha)}" should be 3 letters or digits, like HHZ or HDF.` };
  return { station: { net, sta, loc, cha } };
}

// --- The page's address --------------------------------------------------------------------

/**
 * Read the viewer's address (the part after '?'): station=NET.STA.LOC.CHA, date=YYYY-MM-DD,
 * sample=<slug>, t=HH:MM[:SS] (UTC on that date) or a full ISO time with a zone, band=<one
 * of config.js BANDS, or raw>, rows=<minutes per line>. Anything unreadable is left null with
 * a plain-words entry in `errors`; this never throws. View settings: scale=day (the
 * spectrogram's colors set once from the whole day; else each view scales its own) and
 * flog=1 (the spectrogram's frequency axis logarithmic). A full ISO t with no date is kept and
 * date stays null (the page can take the day from t).
 * @param {string|URLSearchParams} search e.g. location.search
 * @returns {{station:{net:string, sta:string, loc:string, cha:string}|null, date:string|null,
 *   sample:string|null, t:number|null, band:string|null, rowMin:number|null, dayScale:boolean,
 *   logFreq:boolean, errors:string[]}}
 */
export function parseDayAddress(search) {
  const out = { station: null, date: null, sample: null, t: null, band: null, rowMin: null,
    dayScale: false, logFreq: false, errors: [] };
  let p;
  try {
    p = search instanceof URLSearchParams ? search : new URLSearchParams(String(search ?? ''));
  } catch {
    out.errors.push('The page address could not be read.');
    return out;
  }
  const get = (k) => {
    const v = p.get(k);
    return v == null || v.trim() === '' ? null : v.trim();
  };

  const st = get('station');
  if (st != null) {
    const r = parseStationCode(st);
    if (r.station) out.station = r.station;
    else out.errors.push(`station: ${r.error}`);
  }

  const date = get('date');
  if (date != null) {
    if (isDateStr(date)) out.date = date;
    else out.errors.push(`date: "${show(date)}" is not a date written YYYY-MM-DD, like 2026-10-10.`);
  }

  const sample = get('sample');
  if (sample != null) {
    if (/^[\w-]+$/.test(sample)) out.sample = sample;
    else out.errors.push(`sample: "${show(sample)}" is not a sample name (letters, digits and dashes).`);
  }

  // a '+' in an offset arrives as a space (form encoding): put it back
  const t = get('t')?.replace(/ (\d{2}:?\d{2})$/, '+$1') ?? null;
  if (t != null) {
    const clock = /^(\d{1,2}):(\d{2})(?::(\d{2})(\.\d{1,3})?)?$/.exec(t);
    if (clock) {
      const [hh, mm, ss] = [clock[1], clock[2], clock[3] ?? '0'].map(Number);
      if (hh > 23 || mm > 59 || ss > 59) out.errors.push(`t: "${show(t)}" is not a clock time (HH:MM or HH:MM:SS, UTC).`);
      else if (!out.date) out.errors.push(`t: the time ${t} needs a date (date=YYYY-MM-DD).`);
      else {
        const frac = clock[4] ? Math.round(Number(`0${clock[4]}`) * 1000) : 0;
        out.t = Date.parse(`${out.date}T00:00:00Z`) + ((hh * 60 + mm) * 60 + ss) * 1000 + frac;
      }
    } else {
      const r = readIsoTime(t);
      if (r.error) out.errors.push(`t: ${r.error}.`);
      else if (out.date) {
        const start = Date.parse(`${out.date}T00:00:00Z`);
        if (r.ms >= start && r.ms < start + DAY_MS) out.t = r.ms;
        else out.errors.push(`t: ${isoUtc(r.ms)} is not on the day shown (${out.date}, UTC).`);
      } else out.t = r.ms;
    }
  }

  const band = get('band');
  if (band != null) {
    if (BAND_IDS.includes(band)) out.band = band;
    else out.errors.push(`band: "${show(band)}" is not one of the bands (${BAND_IDS.join(', ')}).`);
  }

  const rows = get('rows');
  if (rows != null) {
    const n = Number(rows);
    if (ROW_MINUTES.includes(n)) out.rowMin = n;
    else out.errors.push(`rows: "${show(rows)}" is not a choice of minutes per line (${ROW_MINUTES.join(', ')}).`);
  }

  const scale = get('scale');
  if (scale != null) {
    if (scale === 'day' || scale === 'view') out.dayScale = scale === 'day';
    else out.errors.push(`scale: "${show(scale)}" is not day or view.`);
  }
  const flog = get('flog');
  if (flog != null) {
    if (flog === '1' || flog === '0') out.logFreq = flog === '1';
    else out.errors.push(`flog: "${show(flog)}" is not 1 (log frequency axis) or 0.`);
  }
  return out;
}

/**
 * The viewer's address for these choices (only the fields given), e.g.
 * '?station=CI.LOC..HHZ&date=2026-10-10&t=07:39:44&band=1-10&rows=30'. t is written HH:MM:SS
 * UTC when it falls on `date` (a full ISO time otherwise). parseDayAddress reads it back.
 * @param {{station?:object|string|null, date?:string|null, sample?:string|null, t?:number|null,
 *   band?:string|null, rowMin?:number|null, dayScale?:boolean, logFreq?:boolean}} x
 *   dayScale and logFreq are written only when true (scale=day, flog=1)
 * @returns {string} '' when nothing is given
 */
export function dayAddress({ station, date, sample, t, band, rowMin, dayScale, logFreq } = {}) {
  const parts = [];
  // dots, dashes, stars and colons stay readable
  const add = (k, v) => parts.push(`${k}=${encodeURIComponent(String(v)).replace(/%3A/gi, ':')}`);
  if (station) add('station', typeof station === 'string' ? station : stationCode(station));
  if (date) add('date', date);
  if (sample) add('sample', sample);
  if (Number.isFinite(t)) {
    const start = date && isDateStr(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
    add('t', t >= start && t < start + DAY_MS ? clockUtc(t) : isoUtc(t));
  }
  if (band) add('band', band);
  if (rowMin != null) add('rows', rowMin);
  if (dayScale) add('scale', 'day');
  if (logFreq) add('flog', 1);
  return parts.length ? `?${parts.join('&')}` : '';
}

// --- The day in hourly pieces ---------------------------------------------------------------

/**
 * Consecutive pieces of pieceMs from startMs to endMs (the last may be shorter): the requests
 * that fetch a day.
 * @returns {{startMs:number, endMs:number}[]}
 */
export function hourPieces(startMs, endMs, pieceMs = HOUR_MS) {
  const out = [];
  if (!(pieceMs > 0)) return out;
  for (let t = startMs; t < endMs; t += pieceMs) out.push({ startMs: t, endMs: Math.min(endMs, t + pieceMs) });
  return out;
}

const rateKey = (r) => Number(r).toPrecision(6);

/**
 * Put fetched pieces back on one time line from startMs to endMs: sample i is at
 * startMs + i / sampleRate, NaN where nothing came. Each trace's samples are placed by
 * rounding (trace.startMs - startMs) * rate / 1000. Where pieces overlap (a data center sends
 * whole records, which can reach past the hour asked for), a later piece only fills samples
 * that are still NaN. If the pieces' sample rates differ, the most common rate is used and
 * the other pieces are left out and counted in `ignored`.
 * @param {Array<{startMs:number, endMs:number, trace:{startMs:number, sampleRate:number,
 *   data:ArrayLike<number>}|null}>} pieces
 * @param {number} startMs
 * @param {number} endMs
 * @returns {{startMs:number, sampleRate:number, data:Float32Array, ignored:number}|null}
 *   null when no piece has data
 */
export function assemblePieces(pieces, startMs, endMs) {
  const withData = (pieces || []).filter((p) => p?.trace?.data?.length > 0 && p.trace.sampleRate > 0 &&
    Number.isFinite(p.trace.startMs));
  if (!withData.length) return null;
  const counts = new Map();
  for (const p of withData) {
    const k = rateKey(p.trace.sampleRate);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let best = null;
  let bestN = 0;
  for (const [k, c] of counts) if (c > bestN) { best = k; bestN = c; }
  const rate = withData.find((p) => rateKey(p.trace.sampleRate) === best).trace.sampleRate;
  const n = Math.max(0, Math.round(((endMs - startMs) * rate) / 1000));
  const data = new Float32Array(n).fill(NaN);
  let ignored = 0;
  for (const { trace } of withData) {
    if (rateKey(trace.sampleRate) !== best) { ignored++; continue; }
    const off = Math.round(((trace.startMs - startMs) * rate) / 1000);
    const src = trace.data;
    const a = Math.max(0, -off);
    const b = Math.min(src.length, n - off);
    for (let i = a; i < b; i++) {
      const k = off + i;
      if (data[k] !== data[k]) data[k] = src[i]; // only where still NaN
    }
  }
  return { startMs, sampleRate: rate, data, ignored };
}

// --- The helicorder's geometry --------------------------------------------------------------

/**
 * The helicorder's layout at a canvas width: margins, line spacing and height. Lines get
 * closer as there are more of them, so a day at 30 or 60 minutes per line fits a laptop
 * screen (1366 x 768) and one at 10 minutes (144 lines, 8 px apart) scrolls but stays
 * readable. Time labels are written every `labelEvery` lines, a step that keeps them on
 * the hour pattern (every 20 min at 10 min per line, every hour at 20).
 * @param {{width:number, rowMin:number, tz?:string|null, rowCount?:number}} a
 * @returns {{w:number, left:number, right:number, top:number, bottom:number, plotW:number,
 *   rowH:number, rowMs:number, height:number, labelEvery:number}}
 */
export function helicorderLayout({ width, rowMin, tz = null, rowCount }) {
  const rows = rowCount ?? Math.ceil(1440 / rowMin);
  const rowH = Math.max(8, Math.min(24, Math.round(560 / Math.max(1, rows))));
  const left = 46;
  const right = tz ? 66 : 10;
  const top = 26;
  const bottom = 24;
  const w = Math.max(300, width || 0);
  const perHour = 60 / rowMin;
  let every = Math.max(1, Math.ceil(12 / rowH));
  if (Number.isInteger(perHour)) {
    while (every < rows && (every < perHour ? perHour % every : every % perHour)) every++;
  }
  return {
    w, left, right, top, bottom, plotW: w - left - right, rowH, rowMs: rowMin * MIN_MS,
    height: top + rows * rowH + bottom, labelEvery: every,
  };
}

/**
 * Which line and moment of a helicorder a point on it is. Lines are `rows` (from
 * helicorderRows), each `rowMs` long, drawn `rowH` px apart from `top`, across `plotW` px from
 * `left`. Returns null outside the lines or past the end of a short last line.
 * @returns {{row:number, ms:number}|null}
 */
export function timeAtPoint(x, y, { left, top, plotW, rowH, rowMs, rows }) {
  const i = Math.floor((y - top) / rowH);
  if (i < 0 || i >= rows.length || x < left - 2 || x > left + plotW + 2) return null;
  const f = Math.min(1, Math.max(0, (x - left) / plotW));
  const ms = rows[i].startMs + f * rowMs;
  return ms < rows[i].endMs ? { row: i, ms } : null;
}

/**
 * The line a moment falls on, and how far across it (0..1), or null. A moment at the very end
 * of a line is drawn at the start of the next.
 * @returns {{row:number, f:number}|null}
 */
export function pointAtTime(ms, rows, rowMs) {
  for (let i = 0; i < rows.length; i++) {
    if (ms >= rows[i].startMs && ms < rows[i].endMs) return { row: i, f: (ms - rows[i].startMs) / rowMs };
  }
  return null;
}

/**
 * The parts of each line a span covers: [{row, f0, f1}] with f0..f1 the fractions of a full
 * line (a moment, endMs null or not after startMs, has f0 === f1). Spans are [start, end).
 */
export function spanSegments(startMs, endMs, rows, rowMs) {
  const out = [];
  if (endMs == null || endMs <= startMs) {
    const p = pointAtTime(startMs, rows, rowMs);
    return p ? [{ row: p.row, f0: p.f, f1: p.f }] : [];
  }
  rows.forEach((r, row) => {
    const a = Math.max(startMs, r.startMs);
    const b = Math.min(endMs, r.endMs);
    if (b > a) out.push({ row, f0: (a - r.startMs) / rowMs, f1: (b - r.startMs) / rowMs });
  });
  return out;
}

/**
 * A zoom window of spanSec centered on a moment, kept inside [lo, hi) (the day shown).
 * @returns {{startMs:number, endMs:number}}
 */
export function zoomWindow(centerMs, spanSec, lo, hi) {
  const span = Math.min(spanSec * 1000, hi - lo);
  let startMs = Math.round(centerMs - span / 2);
  startMs = Math.max(lo, Math.min(startMs, hi - span));
  return { startMs, endMs: startMs + span };
}

/**
 * Items near a moment: those with |timeMs - ms| <= tolMs, nearest first (ties in the order
 * given). Works for the reader's marks and for launch marks alike.
 * @template {{timeMs:number}} T
 * @param {T[]} items
 * @returns {T[]}
 */
export function markHits(items, ms, tolMs) {
  return (items || []).map((it, i) => ({ it, i, d: Math.abs(it.timeMs - ms) }))
    .filter((x) => x.d <= tolMs)
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map((x) => x.it);
}

/**
 * Where a mark's symbol is drawn on a helicorder whose lines are rowH px apart. Each symbol is
 * centered on its own line's trace and stays inside that line's band (the rowH px around the
 * trace), so it never reaches the line above or below and reads as part of its own line. No
 * stem or pole: a stem crossing into the next line made the symbol read as that line's.
 * - 't0' (liftoff): a pennant pointing right, its point at the moment (so it covers none of
 *   what the launch makes after T0, and never the sound mark of a station near the pad);
 * - 'sound': a triangle pointing down, centered on the moment;
 * - 'boom': a diamond, centered on the moment;
 * - 'mark' (one of the reader's marks): a dot, centered on the moment.
 * Size: 0.7 of the line spacing, 6 px on the closest lines (8 px apart), 12 px at most; a
 * mark under the pointer or of the selected launch (emph) is drawn bigger, up to the band
 * less 1 px (room for the symbol's 1 px outline). A symbol at the very start or end of a line
 * is moved in to stay between bounds.minX and bounds.maxX (markBounds: clear of the time
 * labels at either side).
 * @param {'t0'|'sound'|'boom'|'mark'} kind
 * @param {number} x the moment, px
 * @param {number} yc the line's trace (its band's center), px
 * @param {number} rowH line spacing, px
 * @param {boolean} [emph]
 * @param {{minX?:number, maxX?:number}} [bounds]
 * @returns {{size:number, x0:number, x1:number, y0:number, y1:number}} the symbol's height
 *   and its box, px
 */
export function markSymbol(kind, x, yc, rowH, emph = false, { minX = -Infinity, maxX = Infinity } = {}) {
  const base = Math.max(6, Math.min(12, Math.round(rowH * 0.7)));
  const size = emph ? Math.max(base, Math.min(rowH - 1, Math.round(base * 1.4))) : base;
  const h = kind === 'mark' ? Math.round(size * 0.84) : size; // a dot looks bigger than its box
  const w = kind === 't0' ? Math.round(size * 1.3) : kind === 'sound' ? Math.round(size * 1.2) : h;
  let x0 = kind === 't0' ? x - w : x - w / 2;
  x0 = Math.max(minX, Math.min(maxX - w, x0));
  return { size: h, x0, x1: x0 + w, y0: yc - h / 2, y1: yc + h / 2 };
}

/**
 * Where the marks' symbols may reach across the helicorder: 4 px past either end of the
 * lines, clear of the time labels written 6 px from them.
 * @param {{left:number, plotW:number}} L
 * @returns {{minX:number, maxX:number}}
 */
export function markBounds({ left, plotW }) {
  return { minX: left - 4, maxX: left + plotW + 4 };
}

/**
 * The marks under a point of the helicorder, nearest first (ties in the order given): those on
 * the point's own line (the band it is in) whose symbol, as drawn emphasized (markSymbol), is
 * within padPx of it across, or whose moment is within minPx. Nothing on a neighboring line
 * is ever under the point, so a click there picks that line's moment.
 * @template {{timeMs:number, kind:'t0'|'sound'|'boom'|'mark'}} T
 * @param {number} x
 * @param {number} y px on the canvas
 * @param {T[]} items
 * @param {{left:number, top:number, plotW:number, rowH:number, rowMs:number, rows:Array<{startMs:number, endMs:number}>}} L
 * @param {{minPx?:number, padPx?:number}} [opt]
 * @returns {T[]}
 */
export function marksAtPoint(x, y, items, { left, top, plotW, rowH, rowMs, rows }, { minPx = 7, padPx = 2 } = {}) {
  const i = Math.floor((y - top) / rowH);
  const row = rows?.[i];
  if (!row) return [];
  const bounds = markBounds({ left, plotW });
  return (items || []).map((it, k) => {
    if (!(it.timeMs >= row.startMs && it.timeMs < row.endMs)) return null;
    const mx = left + ((it.timeMs - row.startMs) / rowMs) * plotW;
    const s = markSymbol(it.kind, mx, 0, rowH, true, bounds);
    if (x < Math.min(s.x0 - padPx, mx - minPx) || x > Math.max(s.x1 + padPx, mx + minPx)) return null;
    return { it, k, d: Math.abs(x - (s.x0 + s.x1) / 2) };
  }).filter(Boolean)
    .sort((a, b) => a.d - b.d || a.k - b.k)
    .map((h) => h.it);
}

// --- No data ---------------------------------------------------------------------------------

/**
 * Stretches with no data, at least minMs long, as [{startMs, endMs}] in time order: before
 * the record starts (from opt.startMs), runs of NaN inside it, and after it ends (up to
 * opt.endMs). Touching pieces are joined.
 * @param {ArrayLike<number>} data NaN where missing
 * @param {number} sampleRate
 * @param {number} dataStartMs time of data[0]
 * @param {{minMs?:number, startMs?:number, endMs?:number}} [opt] minMs default 1 minute;
 *   startMs and endMs: the span shown (default: the record's)
 */
export function noDataSpans(data, sampleRate, dataStartMs, { minMs = 60000, startMs, endMs } = {}) {
  const dataEndMs = dataStartMs + (data.length / sampleRate) * 1000;
  const from = startMs ?? dataStartMs;
  const to = endMs ?? dataEndMs;
  const raw = [];
  if (from < dataStartMs) raw.push([from, dataStartMs]);
  let gap = -1; // index where the current run of missing samples began
  for (let i = 0; i <= data.length; i++) {
    const missing = i < data.length && data[i] !== data[i];
    if (missing && gap < 0) gap = i;
    else if (!missing && gap >= 0) {
      raw.push([dataStartMs + (gap / sampleRate) * 1000, dataStartMs + (i / sampleRate) * 1000]);
      gap = -1;
    }
  }
  if (dataEndMs < to) raw.push([dataEndMs, to]);
  const out = [];
  for (const [a0, b0] of raw.sort((x, y) => x[0] - y[0])) {
    const a = Math.max(a0, from);
    const b = Math.min(b0, to);
    if (b <= a) continue;
    const last = out[out.length - 1];
    if (last && a <= last.endMs + 1) last.endMs = Math.max(last.endMs, b);
    else out.push({ startMs: a, endMs: b });
  }
  return out.filter((s) => s.endMs - s.startMs >= minMs);
}

/**
 * A stretch with no data in words: 'no data 03:10–04:25 UTC (1 h 15 min)'. Seconds are
 * written only when an end is not on a whole minute; the end of the day is 24:00.
 */
export function gapLabel({ startMs, endMs }) {
  const a = Math.round(startMs / 1000) * 1000;
  const b = Math.round(endMs / 1000) * 1000;
  const seconds = a % MIN_MS !== 0 || b % MIN_MS !== 0;
  const end = b > a && b % DAY_MS === 0 ? (seconds ? '24:00:00' : '24:00') : fmtUtc(b, { seconds });
  return `no data ${fmtUtc(a, { seconds })}–${end} UTC (${fmtDuration((b - a) / 1000)})`;
}

// --- Noise levels ----------------------------------------------------------------------------

/** Median of the finite values (NaN if none). From Shake's lib/carpet.js. */
export function medianOf(values) {
  const v = Array.from(values).filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * Noise level per step: the RMS of each `windowSec` window (its mean removed), then the
 * median of the windows in each step of `perStep` windows. A window with less than half its
 * samples is NaN; so is a step with no good window. From Shake's lib/carpet.js.
 * @param {ArrayLike<number>} data (already filtered to the band you want)
 * @param {number} sampleRate
 * @param {number} windowSec e.g. 60
 * @param {number} perStep e.g. 60 (one level per hour)
 * @returns {Float64Array} one value per step
 */
export function stepLevels(data, sampleRate, windowSec, perStep) {
  const w = Math.round(windowSec * sampleRate);
  const nWin = Math.floor(data.length / w);
  const rms = new Float64Array(nWin);
  for (let k = 0; k < nWin; k++) {
    let s = 0;
    let n = 0;
    for (let i = k * w; i < (k + 1) * w; i++) if (!Number.isNaN(data[i])) { s += data[i]; n++; }
    const mean = n ? s / n : 0;
    let ss = 0;
    for (let i = k * w; i < (k + 1) * w; i++) if (!Number.isNaN(data[i])) ss += (data[i] - mean) ** 2;
    rms[k] = n >= w / 2 ? Math.sqrt(ss / n) : NaN;
  }
  const out = new Float64Array(Math.floor(nWin / perStep));
  for (let s = 0; s < out.length; s++) out[s] = medianOf(rms.subarray(s * perStep, (s + 1) * perStep));
  return out;
}

/**
 * The background of a record: the median of its 1-minute RMS values, in the record's units
 * (Pa or m/s). NaN with less than a minute of data.
 */
export function backgroundLevel(data, sampleRate) {
  const nWin = Math.floor(data.length / (60 * sampleRate));
  if (nWin < 1) return NaN;
  return stepLevels(data, sampleRate, 60, nWin)[0];
}

/**
 * How many units (Pa or m/s) move the helicorder's pen by one line spacing. With gain 1 the
 * usual background fills about a tenth of the space between lines, and a burst ten times
 * louder spills onto its neighbors. Gain 2 draws everything twice as big.
 */
export function countsPerLine(background, gain = 1) {
  const bg = Number.isFinite(background) && background > 0 ? background : 1;
  return (3.5 * bg) / 0.12 / gain;
}

/** The q-quantile (0..1) of sorted values, interpolating between neighbors; NaN if none. */
function quantileSorted(v, q) {
  if (!v.length) return NaN;
  const pos = q * (v.length - 1);
  const i = Math.floor(pos);
  const f = pos - i;
  return i + 1 < v.length ? v[i] + f * (v[i + 1] - v[i]) : v[i];
}

/**
 * The q-quantile (0..1) of the finite values, interpolating between neighbors (as numpy's
 * default): q = 0.5 is the median, 0.1 the 10th percentile. NaN if there are none.
 */
export function quantile(values, q) {
  return quantileSorted(Float64Array.from(Array.from(values).filter(Number.isFinite)).sort(), q);
}

/**
 * Noise in each hour of a day, for the hourly noise chart.
 * - rms: the RMS of the hour's samples after removing the hour's mean.
 * - median, p10, p90: the median and the 10th and 90th percentiles of the hour's 1-minute
 *   RMS values (each minute's own mean removed; a minute with under half its samples is
 *   left out).
 * - coverage: the share of the hour's samples that are there (0..1).
 * Hours with no data have NaN for rms, median, p10 and p90. Two passes over the record, so
 * a day at 200 samples/s (17 million samples) takes a fraction of a second.
 * @param {ArrayLike<number>} data the record (Pa or m/s, band-passed), NaN where missing
 * @param {number} sampleRate
 * @param {number} dataStartMs time of data[0]
 * @param {number} dayStartMs start of the first hour
 * @param {{hours?:number, windowSec?:number}} [opt]
 * @returns {Array<{startMs:number, endMs:number, rms:number, median:number, p10:number,
 *   p90:number, coverage:number}>}
 */
export function hourlyNoise(data, sampleRate, dataStartMs, dayStartMs, { hours = 24, windowSec = 60 } = {}) {
  const sr = sampleRate;
  const perHour = Math.round(3600 * sr);
  const w = Math.max(1, Math.round(windowSec * sr));
  const len = data.length;
  const out = [];
  for (let h = 0; h < hours; h++) {
    const startMs = dayStartMs + h * HOUR_MS;
    const i0 = Math.round(((startMs - dataStartMs) * sr) / 1000);
    const i1 = i0 + perHour;
    let nH = 0;
    let sumH = 0;
    let ssH = 0;
    const mins = [];
    for (let a = i0; a < i1; a += w) {
      const lo = Math.max(0, a);
      const hi = Math.min(len, a + w, i1);
      let n = 0;
      let s = 0;
      for (let i = lo; i < hi; i++) {
        const v = data[i];
        if (v === v) { s += v; n++; } // v === v is false only for NaN
      }
      if (!n) continue;
      const m = s / n;
      let ss = 0;
      for (let i = lo; i < hi; i++) {
        const v = data[i];
        if (v === v) ss += (v - m) * (v - m);
      }
      if (n >= w / 2) mins.push(Math.sqrt(ss / n));
      // add this minute to the hour: the squares about the hour's mean are the minute's own
      // plus the shift between the two means (the parallel form of the variance)
      if (nH) {
        const d = m - sumH / nH;
        ssH += ss + (d * d * nH * n) / (nH + n);
      } else ssH = ss;
      nH += n;
      sumH += s;
    }
    const sorted = Float64Array.from(mins).sort();
    out.push({
      startMs,
      endMs: startMs + HOUR_MS,
      rms: nH ? Math.sqrt(ssH / nH) : NaN,
      median: quantileSorted(sorted, 0.5),
      p10: quantileSorted(sorted, 0.1),
      p90: quantileSorted(sorted, 0.9),
      coverage: Math.min(1, nH / perHour),
    });
  }
  return out;
}

const num4 = (v) => (Number.isFinite(v) ? String(Number(v.toPrecision(4))) : '');

/** The columns of the hourly noise CSV. */
export const NOISE_CSV_HEADER = 'hour_start_utc,hour_start_local,station,band,unit,rms,median_1min_rms,p10_1min_rms,p90_1min_rms,coverage,calibration';

/**
 * The hourly noise as CSV lines: the header, then one row per hour (UTC start in ISO 8601;
 * local start as '2026-10-10 00:00 PDT', empty when tz is null; numbers to 4 significant
 * digits, empty where there is no value).
 * @param {object} a
 * @param {object|string} a.station {net, sta, loc, cha} or a code
 * @param {string} [a.date] the UTC day (not needed: each hour carries its time)
 * @param {string} a.bandLabel e.g. '1–10 Hz'
 * @param {string} a.unit 'Pa' or 'm/s'
 * @param {ReturnType<typeof hourlyNoise>} a.hours
 * @param {string|null} [a.tz]
 * @param {string} [a.calibration] how far to trust the amplitudes (units.js amplitudeTrust:
 *   its notes, joined), repeated on every row so a row copied elsewhere keeps it
 * @returns {string[]}
 */
export function hourlyNoiseCsv({ station, bandLabel = '', unit = '', hours = [], tz = null, calibration = '' }) {
  const code = typeof station === 'string' ? station : station ? stationCode(station) : '';
  const lines = [NOISE_CSV_HEADER];
  for (const h of hours) {
    lines.push(csvRow([isoUtc(h.startMs), tz ? localStamp(h.startMs, tz) : '', code, bandLabel, unit,
      num4(h.rms), num4(h.median), num4(h.p10), num4(h.p90), num4(h.coverage), calibration]));
  }
  return lines;
}

/**
 * The noise chart's y axis for these hours: log (decades, with 2 and 5 between when the
 * range is short) or linear from 0. Null when no hour has a value.
 * @param {ReturnType<typeof hourlyNoise>} hours
 * @param {boolean} [log=true]
 * @returns {{log:boolean, lo:number, hi:number, ticks:number[]}|null}
 */
export function noiseAxis(hours, log = true) {
  const vals = [];
  for (const h of hours || []) for (const v of [h.p10, h.median, h.p90, h.rms]) if (Number.isFinite(v) && (!log || v > 0)) vals.push(v);
  if (!vals.length) return null;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  if (log) {
    const e0 = Math.floor(Math.log10(min));
    const e1 = Math.max(e0 + 1, Math.ceil(Math.log10(max)));
    const ticks = [];
    for (let e = e0; e <= e1; e++) {
      ticks.push(10 ** e);
      if (e1 - e0 <= 2 && e < e1) ticks.push(2 * 10 ** e, 5 * 10 ** e);
    }
    return { log: true, lo: 10 ** e0, hi: 10 ** e1, ticks: ticks.map((t) => Number(t.toPrecision(12))) };
  }
  const hi = max > 0 ? max * 1.1 : 1;
  const step = niceStep(hi, 4);
  const ticks = [];
  for (let k = 0; k * step <= hi * (1 + 1e-9); k++) ticks.push(Number((k * step).toPrecision(12)));
  return { log: false, lo: 0, hi, ticks };
}

/** Where a value sits on a noise axis, 0 (bottom) to 1 (top), not clipped. */
export function axisFrac(v, axis) {
  if (axis.log) return (Math.log10(v) - Math.log10(axis.lo)) / (Math.log10(axis.hi) - Math.log10(axis.lo));
  return (v - axis.lo) / (axis.hi - axis.lo);
}

// --- The reader's marks ------------------------------------------------------------------------

/** A note's words, safe to keep: control characters become spaces, spaces tidied, at most MAX_NOTE. */
export function cleanNote(s) {
  // eslint-disable-next-line no-control-regex
  return String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim()
    .slice(0, MAX_NOTE).trim();
}

let markCount = 0;
/** A new mark id, unique in this browser. */
export function newMarkId() {
  markCount += 1;
  return `m${Date.now().toString(36)}${markCount.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

/** Longest unit or band text on a mark (characters). */
const MAX_FIELD = 24;
const cleanField = (s) => cleanNote(s).slice(0, MAX_FIELD).trim();
/** A channel with its location code, as the group writes it: 'HHZ', '00.HDF' ('' when unknown). */
const cleanChan = (s) => String(s ?? '').toUpperCase().replace(/^(--)?\./, '').replace(/[^A-Z0-9.]/g, '').slice(0, 8);

/**
 * A pick's uncertainty in seconds: a number >= 0, to 0.1 s, or null (unknown). Reads numbers
 * and text such as '1', '1.5 s', '± 2'.
 */
export function cleanUncertainty(u) {
  if (u == null || u === '') return null;
  const n = typeof u === 'number' ? u : Number(String(u).trim().replace(/^±\s*/, '').replace(/\s*s$/i, ''));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 10) / 10;
}

/**
 * A mark from its fields, checked: {id, timeMs (to 0.1 s), note (cleaned), uncSec (s, to
 * 0.1, or null), unit ('m/s', 'Pa' …), band ('1–10 Hz', 'raw' …), chan ('HHZ', '00.HDF')}.
 * Unit, band and channel are those of the view the mark was made on ('' when unknown, as in
 * marks saved before they were kept). A new id when none (or an unusable one) is given. Null
 * when timeMs is not a number.
 * @param {{id?:string, timeMs:number, note?:string, uncSec?:number|string|null, unit?:string,
 *   band?:string, chan?:string}} m
 * @returns {{id:string, timeMs:number, note:string, uncSec:number|null, unit:string,
 *   band:string, chan:string}|null}
 */
export function makeMark({ id, timeMs, note = '', uncSec = null, unit = '', band = '', chan = '' } = {}) {
  if (typeof timeMs !== 'number' || !Number.isFinite(timeMs)) return null;
  const cleanId = typeof id === 'string' ? id.replace(/[^\w-]/g, '').slice(0, 40) : '';
  return {
    id: cleanId || newMarkId(), timeMs: Math.round(timeMs / 100) * 100, note: cleanNote(note),
    uncSec: cleanUncertainty(uncSec), unit: cleanField(unit), band: cleanField(band), chan: cleanChan(chan),
  };
}

/** A mark's time in ISO 8601 UTC, to a tenth of a second: '2026-10-10T07:47:20.3Z'. */
export function markIso(ms) {
  return `${new Date(Math.round(ms / 100) * 100).toISOString().slice(0, 21)}Z`;
}

/** A mark's time of day in UTC, to a tenth of a second: '07:47:20.3'. */
export function markTimeText(ms) {
  return markIso(ms).slice(11, 21);
}

/** {netSta, chan} of a station given as an object or a code 'CI.LOC..HHZ'. */
function stationParts(station) {
  if (!station) return { netSta: '', chan: '' };
  if (typeof station === 'string') {
    const p = station.split('.');
    if (p.length < 4) return { netSta: p.slice(0, 2).join('.'), chan: cleanChan(p[2] || '') };
    const loc = p[2] === '--' ? '' : p[2];
    return { netSta: `${p[0]}.${p[1]}`, chan: cleanChan(loc ? `${loc}.${p[3]}` : p[3]) };
  }
  const loc = station.loc === '--' || station.loc === '*' ? '' : (station.loc ?? '');
  return { netSta: `${station.net}.${station.sta}`, chan: cleanChan(loc ? `${loc}.${station.cha}` : station.cha) };
}

/**
 * A mark as one pick line in the group's format (docs/start/how-we-work.md):
 * '2026-10-10T07:47:20.3Z ± 1 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom peak'. The mark's own
 * channel wins over the station's; '± ? s' when the uncertainty is unknown; an empty unit,
 * band or note is left out.
 * @param {{timeMs:number, note?:string, uncSec?:number|null, unit?:string, band?:string, chan?:string}} mark
 * @param {{net:string, sta:string, loc?:string, cha:string}|string} station or a code 'CI.LOC..HHZ'
 */
export function markPickLine(mark, station) {
  const st = stationParts(station);
  const unc = mark.uncSec == null ? '?' : String(mark.uncSec);
  return [`${markIso(mark.timeMs)} ± ${unc} s`, st.netSta, mark.chan || st.chan, mark.unit, mark.band, mark.note]
    .filter((x) => x).join(', ');
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** The same mark: same time and note, and the same channel unless one of them has none (an old mark). */
const sameMark = (a, b) => a.timeMs === b.timeMs && a.note === b.note && (!a.chan || !b.chan || a.chan === b.chan);
const byTime = (a, b) => a.timeMs - b.timeMs || cmp(a.chan || '', b.chan || '') || cmp(a.note, b.note);

/**
 * Marks merged with more marks, sorted by time. An incoming mark with the same time, note and
 * channel as one already there is the same mark (files keep no ids, so opening a file twice
 * adds nothing; a mark saved before channels were kept matches any channel); a new mark whose
 * id is taken gets a new id.
 * @param {Array<{id:string, timeMs:number, note:string, chan?:string}>} existing
 * @param {Array<{id:string, timeMs:number, note:string, chan?:string}>} incoming
 */
export function mergeMarks(existing = [], incoming = []) {
  const out = [...existing];
  const ids = new Set(out.map((m) => m.id));
  for (const m of incoming) {
    if (out.some((x) => sameMark(x, m))) continue;
    const mark = ids.has(m.id) ? { ...m, id: newMarkId() } : m;
    ids.add(mark.id);
    out.push(mark);
  }
  return out.sort(byTime);
}

/** Where a station's marks are kept in localStorage (all days together): 'rocketrumble.dayViewer.marks.CI.LOC'. */
export function marksStorageKey({ net, sta }) {
  return `rocketrumble.dayViewer.marks.${net}.${sta}`;
}

const codeOf = (station) => (typeof station === 'string' ? station : station ? stationCode(station) : '');

/** The version of the marks JSON this page writes (it reads 1 and 2). */
export const MARKS_VERSION = 2;

/**
 * The marks as a JSON file (no ids; times in UTC, to 0.1 s): {format: 'rocketrumble-day-marks',
 * version: 2, station: 'CI.LOC..HHZ', marks: [{time, uncertainty_s, channel, unit, band, note}]}.
 * Version 1 (before D9) had only time and note.
 */
export function marksToJson({ station, marks = [] }) {
  const st = stationParts(station);
  return {
    format: MARKS_FORMAT,
    version: MARKS_VERSION,
    station: codeOf(station),
    marks: [...marks].sort(byTime).map((m) => ({
      time: markIso(m.timeMs), uncertainty_s: m.uncSec ?? null, channel: m.chan || st.chan,
      unit: m.unit || '', band: m.band || '', note: m.note,
    })),
  };
}

/** The first row of a marks CSV. */
export const MARKS_CSV_HEADER = 'time_utc,uncertainty_s,station,channel,unit,band,note,time_local,credit';

/**
 * The marks as CSV lines, one pick per row in the group's order (docs/start/how-we-work.md):
 * 'time_utc,uncertainty_s,station,channel,unit,band,note,time_local,credit' (UTC to 0.1 s;
 * local empty when tz is null; credit: the data's citation, config.js dataCredit, repeated on
 * every row so a row copied elsewhere keeps it, as in the Launch Explorer's CSV). Before D9
 * the columns were 'time_utc,time_local,station,note'; parseMarksFile reads both.
 */
export function marksToCsv({ station, marks = [], tz = null, credit = '' }) {
  const st = stationParts(station);
  return [MARKS_CSV_HEADER,
    ...[...marks].sort(byTime).map((m) => csvRow([
      markIso(m.timeMs), m.uncSec ?? '', st.netSta, m.chan || st.chan, m.unit || '', m.band || '', m.note,
      tz ? localStamp(m.timeMs, tz, { seconds: true }) : '', credit,
    ]))];
}

/** CSV text as records, each with the line it starts on (quoted fields may hold commas, quotes and line breaks). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else {
        if (c === '\n') line++;
        field += c;
      }
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push({ line: rowLine, fields: row });
      row = [];
      field = '';
      line++;
      rowLine = line;
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push({ line: rowLine, fields: row }); }
  return rows;
}

function marksFromJson(text) {
  let obj;
  try { obj = JSON.parse(text); } catch {
    return { marks: [], errors: ['The file starts like JSON but could not be read as JSON.'] };
  }
  const list = Array.isArray(obj) ? obj : obj?.marks;
  if (!Array.isArray(list)) return { marks: [], errors: ['This JSON file has no "marks" list.'] };
  if (!Array.isArray(obj) && obj.format != null && obj.format !== MARKS_FORMAT) {
    return { marks: [], errors: [`This JSON file is not a marks file (its format is "${show(obj.format)}").`] };
  }
  if (!Array.isArray(obj) && obj.version != null && obj.version !== 1 && obj.version !== 2) {
    return { marks: [], errors: [`This marks file is version ${show(obj.version)}; this page reads versions 1 and 2.`] };
  }
  const marks = [];
  const errors = [];
  list.forEach((item, i) => {
    const time = item && typeof item === 'object' ? item.time ?? item.time_utc : undefined;
    if (time == null) { errors.push(`Mark ${i + 1}: no time.`); return; }
    const r = readIsoTime(time);
    if (r.error) { errors.push(`Mark ${i + 1}: ${r.error}.`); return; }
    const text = (k) => (typeof item[k] === 'string' ? item[k] : '');
    marks.push(makeMark({
      timeMs: r.ms, note: text('note'), uncSec: item.uncertainty_s ?? item.uncertainty ?? null,
      unit: text('unit'), band: text('band'), chan: text('channel'),
    }));
  });
  return { marks: marks.sort(byTime), errors };
}

function marksFromCsv(text) {
  const rows = parseCsv(text).filter((r) => r.fields.some((f) => f.trim() !== '') && !/^\s*#/.test(r.fields[0]));
  if (!rows.length) return { marks: [], errors: ['The file has no rows.'] };
  const head = rows[0].fields.map((f) => f.trim().toLowerCase());
  const timeCol = head.includes('time_utc') ? head.indexOf('time_utc') : head.indexOf('time');
  const noteCol = head.indexOf('note');
  const col = (...names) => head.findIndex((h) => names.includes(h));
  const uncCol = col('uncertainty_s', 'uncertainty');
  const chanCol = col('channel');
  const unitCol = col('unit');
  const bandCol = col('band');
  if (timeCol < 0) return { marks: [], errors: ['The first row needs a column named time_utc (or time), and one named note.'] };
  const marks = [];
  const errors = [];
  for (const { line, fields } of rows.slice(1)) {
    const cell = (fields[timeCol] ?? '').trim();
    if (!cell) { errors.push(`Row ${line}: no time.`); continue; }
    const r = readIsoTime(cell);
    if (r.error) { errors.push(`Row ${line}: ${r.error}.`); continue; }
    const at = (c) => (c >= 0 ? fields[c] ?? '' : '');
    marks.push(makeMark({
      timeMs: r.ms, note: at(noteCol), uncSec: at(uncCol).trim() || null, unit: at(unitCol), band: at(bandCol),
      chan: at(chanCol),
    }));
  }
  return { marks: marks.sort(byTime), errors };
}

/**
 * Read a marks file: our JSON (marksToJson, versions 1 and 2), or CSV whose first row names a
 * time column (time_utc or time) and a note column (note), and optionally uncertainty_s,
 * channel, unit and band (both CSV layouts this page has written). Times are ISO 8601 with Z or an offset. Rows
 * that can't be read are listed in `errors` with their row (CSV line, counting the header as
 * 1) or mark number; the rest are read. Ids in a file are ignored: every mark read gets a
 * new id.
 * @param {string} text
 * @returns {{marks:Array<{id:string, timeMs:number, note:string}>, errors:string[]}}
 */
export function parseMarksFile(text) {
  const s = String(text ?? '').replace(/^﻿/, '');
  if (!s.trim()) return { marks: [], errors: ['The file is empty.'] };
  const first = s.trimStart()[0];
  return first === '{' || first === '[' ? marksFromJson(s) : marksFromCsv(s);
}
