// The Station Day Viewer's address (the part after '?'), as the page reads and writes it.
//
// lib/day-view.js parseDayAddress and dayAddress know the fields; this adds what belongs to
// the page: the zoom's length (len: whole minutes, or minutes and seconds such as 12m28s),
// how a zoom is written (a launch's zoom as its T0, any other as its middle and length), the
// offline sample days, whose address needs no date (?sample=sda-t1tl-a) but may carry one
// with a time (?sample=sda-t1tl-a&date=2026-10-10&t=07:39:44, as the other apps link to it),
// as long as the date is the sample's day, and which day an address names (sameDay: Back and
// Forward within one day only change the view). A sample day's address without a time opens
// zoomed on the sample's launch (sampleFlag).
import { parseDayAddress, dayAddress, DEFAULT_ROW_MINUTES } from '../lib/day-view.js';

/** The zoom lengths offered (minutes); a launch's own length is offered beside them. */
export const ZOOM_MINUTES = Object.freeze([2, 5, 10, 20, 30, 60]);

const MIN_MS = 60000;
const MAX_LEN_SEC = 1440 * 60;

/**
 * Read len: whole minutes ('12', as older addresses have it), or seconds with or without
 * minutes ('12m28s', '748s', '12m28.4s', '45s'). Null when absent or unreadable, or outside
 * 1 s to 24 h.
 * @param {string|null} text
 * @returns {number|null} seconds
 */
export function readLen(text) {
  const s = String(text ?? '').trim();
  let sec = null;
  if (/^\d+$/.test(s)) sec = Number(s) * 60;
  else {
    const m = /^(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?$/.exec(s);
    if (m && (m[1] != null || m[2] != null)) sec = Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
  }
  if (sec == null || !Number.isFinite(sec)) return null;
  sec = Math.round(sec * 10) / 10;
  return sec >= 1 && sec <= MAX_LEN_SEC ? sec : null;
}

/**
 * Write a zoom length for len (readLen reads it back): whole minutes as a number ('12'),
 * anything else as minutes and seconds to a tenth ('12m28s', '45s', '12m28.4s').
 * @param {number} sec
 */
export function lenText(sec) {
  const tenths = Math.round(sec * 10);
  if (tenths % 600 === 0) return String(tenths / 600);
  const m = Math.floor(tenths / 600);
  const s = (tenths - m * 600) / 10;
  return `${m ? `${m}m` : ''}${s}s`;
}

/**
 * Read the page's address: parseDayAddress, plus `lenSec` (the zoom's length in seconds, to a
 * tenth: a menu length, a launch's or one made with Earlier and Later; else null), `lenMin`
 * (the same in minutes, perhaps fractional; null with it) and `entry` (the offline sample day
 * named by sample=, from the index, or null). For a sample day, a clock time t with no date is
 * read on the sample's day; a date that is not the sample's day is reported in `errors` and
 * its t dropped (the sample is still the day to show).
 * @param {string|URLSearchParams} search e.g. location.search
 * @param {Array<{slug:string, date:string, title?:string}>} [samples] data/day-samples/index.json's samples
 * @returns {ReturnType<typeof parseDayAddress> & {lenSec:number|null, lenMin:number|null, entry:object|null}}
 */
export function readAddress(search, samples = []) {
  const p = new URLSearchParams(search instanceof URLSearchParams ? search : String(search ?? ''));
  let a = parseDayAddress(p);
  const entry = a.sample ? (samples.find((s) => s.slug === a.sample) ?? null) : null;
  if (entry && !a.date) {
    const withDate = new URLSearchParams(p);
    withDate.set('date', entry.date);
    a = parseDayAddress(withDate);
  } else if (entry && a.date !== entry.date) {
    a.errors.push(`date: ${a.date} is not the day of the offline sample "${entry.slug}", which is `
      + `${entry.date}, so the sample day is shown without the time in the address.`);
    a.t = null;
  }
  const lenSec = readLen(p.get('len'));
  return { ...a, lenSec, lenMin: lenSec == null ? null : lenSec / 60, entry };
}

/**
 * The page's address for what it shows, for readAddress to read back. Settings at their
 * defaults are left out (band auto, DEFAULT_ROW_MINUTES, each view scaling its own colors,
 * a linear frequency axis). A launch's zoom is written as its T0 (kept inside the day for a
 * launch the evening before), so the link reopens that launch's window; any other zoom as
 * its middle (to a tenth of a second) and its length (len, lenText), so a reload shows the
 * same window. A sample day's address carries its date only with a time.
 * @param {object} v
 * @param {string|null} [v.sample] the offline sample's slug, or null for a live day
 * @param {{net:string, sta:string, loc:string, cha:string}} [v.station] the live day's channel
 * @param {string} v.date 'YYYY-MM-DD'
 * @param {number} v.dayStartMs
 * @param {{startMs:number, endMs:number}|null} [v.zoom]
 * @param {number|null} [v.zoomFlagT0] T0 of the launch zoomed to, if any
 * @param {string} [v.bandId] 'auto' (default), a config.js BANDS id, or 'raw'
 * @param {number} [v.rowMin] minutes per line
 * @param {boolean} [v.dayScale] the same color scale all day
 * @param {boolean} [v.logFreq] the log frequency axis
 * @returns {string} '?...'
 */
export function viewAddress(v) {
  let t;
  if (v.zoom) {
    t = v.zoomFlagT0 != null ? Math.max(v.zoomFlagT0, v.dayStartMs)
      : Math.round((v.zoom.startMs + v.zoom.endMs) / 2 / 100) * 100;
  }
  const extra = {
    t,
    band: v.bandId && v.bandId !== 'auto' ? v.bandId : undefined,
    rowMin: v.rowMin && v.rowMin !== DEFAULT_ROW_MINUTES ? v.rowMin : undefined,
    dayScale: !!v.dayScale,
    logFreq: !!v.logFreq,
  };
  let q = v.sample
    ? dayAddress({ sample: v.sample, date: t != null ? v.date : undefined, ...extra })
    : dayAddress({ station: v.station, date: v.date, ...extra });
  if (v.zoom && v.zoomFlagT0 == null) q += `&len=${lenText((v.zoom.endMs - v.zoom.startMs) / 1000)}`;
  return q;
}

const locOf = (loc) => (loc == null || loc === '--' ? '' : String(loc));

/**
 * Whether an address (readAddress) names the day shown, so Back and Forward only change the
 * view (band, lines, zoom) instead of loading it again: the same sample day; or, for a live
 * day, the same date, network, station, location code and channel ('' and '--' are the same
 * location; '*', any location, is not the same as the one shown).
 * @param {{sample?:string|null, station?:{net:string, sta:string, loc?:string, cha:string}|null, date?:string|null}} a
 * @param {{sample?:string|null, station?:{net:string, sta:string, loc?:string, cha:string}|null, date?:string|null}|null} shown
 *   the day shown: sample its slug (or null for a live day), station as loaded
 * @returns {boolean}
 */
export function sameDay(a, shown) {
  if (!a || !shown) return false;
  if (a.sample || shown.sample) return !!a.sample && a.sample === shown.sample;
  const x = a.station;
  const y = shown.station;
  if (!x || !y || !a.date || a.date !== shown.date) return false;
  if (x.loc === '*') return false;
  return x.net === y.net && x.sta === y.sta && x.cha === y.cha && locOf(x.loc) === locOf(y.loc);
}

/**
 * The launch a sample day is about, among the day's flags (lib/day-flags.js dayFlags): the
 * flag of the launch whose `sample` slug is the entry's `launch`, else the day's only flag;
 * null when there is none (or several and none is the sample's).
 * @param {{launch?:string}|null} entry the day sample's index entry
 * @param {Array<{t0Ms:number, name?:string}>} flags
 * @param {Array<{sample?:string, t0:string, name?:string}>} [launches] every launch known
 */
export function sampleFlag(entry, flags, launches = []) {
  if (!entry || !flags?.length) return null;
  const l = entry.launch ? (launches ?? []).find((x) => x?.sample === entry.launch) : null;
  const t0 = l ? Date.parse(l.t0) : NaN;
  const own = Number.isFinite(t0) ? flags.find((f) => f.t0Ms === t0) : null;
  return own ?? (flags.length === 1 ? flags[0] : null);
}
