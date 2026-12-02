// The Station Day Viewer's address (the part after '?'), as the page reads and writes it.
//
// lib/day-view.js parseDayAddress and dayAddress know the fields; this adds what belongs to
// the page: the zoom's length (len, minutes), how a zoom is written (a launch's zoom as its
// T0, any other as its middle and length), and the offline sample days, whose address needs
// no date (?sample=sda-t1tl-a) but may carry one with a time
// (?sample=sda-t1tl-a&date=2026-10-10&t=07:39:44, as the other apps link to it), as long as
// the date is the sample's day.
import { parseDayAddress, dayAddress, DEFAULT_ROW_MINUTES } from '../lib/day-view.js';

/** The zoom lengths offered (minutes); a launch's own length is offered beside them. */
export const ZOOM_MINUTES = Object.freeze([2, 5, 10, 20, 30, 60]);

const MIN_MS = 60000;

/**
 * Read the page's address: parseDayAddress, plus `lenMin` (the zoom's length in whole
 * minutes, 1 to 1440: a menu length, or one made with Zoom in or out; else null) and `entry` (the offline sample day named by sample=, from the
 * index, or null). For a sample day, a clock time t with no date is read on the sample's
 * day; a date that is not the sample's day is reported in `errors` and its t dropped (the
 * sample is still the day to show).
 * @param {string|URLSearchParams} search e.g. location.search
 * @param {Array<{slug:string, date:string, title?:string}>} [samples] data/day-samples/index.json's samples
 * @returns {ReturnType<typeof parseDayAddress> & {lenMin:number|null, entry:object|null}}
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
  const len = Number(p.get('len'));
  return { ...a, lenMin: Number.isInteger(len) && len >= 1 && len <= 1440 ? len : null, entry };
}

/**
 * The page's address for what it shows, for readAddress to read back. Settings at their
 * defaults are left out (band auto, DEFAULT_ROW_MINUTES, each view scaling its own colors,
 * a linear frequency axis). A launch's zoom is written as its T0 (kept inside the day for a
 * launch the evening before), so the link reopens that launch's window; any other zoom as
 * its middle (whole seconds) and len. A sample day's address carries its date only with a
 * time.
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
      : Math.round((v.zoom.startMs + v.zoom.endMs) / 2 / 1000) * 1000;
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
  if (v.zoom && v.zoomFlagT0 == null) q += `&len=${Math.round((v.zoom.endMs - v.zoom.startMs) / MIN_MS)}`;
  return q;
}
