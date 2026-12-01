// Times for the Station Day Viewer: UTC days, and the local time at the launch sites.
//
// Seismic data are kept in UTC, so a day here is a UTC day (00:00 to 24:00 UTC, always 24
// hours). The clock on the wall near the station is shown beside it: Pacific time at
// Vandenberg (8 hours behind UTC in winter, 7 in summer) and Eastern time at the Cape (5 or
// 4). Pure functions; the zone rules come from the browser's Intl (Node has them too).
import { distanceKm } from './geo.js';

export const MIN_MS = 60000;
export const HOUR_MS = 3600000;
export const DAY_MS = 86400000;

/** IANA time zones of the two sites. */
export const SITE_TIME_ZONES = Object.freeze({
  vandenberg: 'America/Los_Angeles',
  cape: 'America/New_York',
});

/** Where the sites are (for the zone of a station typed in by hand). */
const SITE_POINTS = { vandenberg: [34.632, -120.611], cape: [28.562, -80.577] };

/** A station within this distance of a site shows that site's local time. */
export const LOCAL_TIME_KM = 600;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Is s a real calendar date written YYYY-MM-DD? */
export function isDateStr(s) {
  const m = typeof s === 'string' && s.match(DATE_RE);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** The UTC day 'YYYY-MM-DD' as {startMs, endMs} (end exclusive), or null if not a date. */
export function utcDayRange(dateStr) {
  if (!isDateStr(dateStr)) return null;
  const startMs = Date.parse(`${dateStr}T00:00:00Z`);
  return { startMs, endMs: startMs + DAY_MS };
}

/** 'YYYY-MM-DD' of the UTC day holding ms. */
export function utcDateOf(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The date n days after dateStr (n may be negative). */
export function addDays(dateStr, n) {
  return utcDateOf(Date.parse(`${dateStr}T00:00:00Z`) + n * DAY_MS);
}

/** 'HH:MM:SS' (or 'HH:MM') in UTC, 24-hour. */
export function fmtUtc(ms, { seconds = true } = {}) {
  const s = new Date(ms).toISOString();
  return seconds ? s.slice(11, 19) : s.slice(11, 16);
}

const fmtCache = new Map();
function formatter(tz, seconds) {
  const key = `${tz}|${seconds}`;
  if (!fmtCache.has(key)) {
    fmtCache.set(key, new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hour: 'numeric', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}),
      hour12: true, timeZoneName: 'short',
    }));
  }
  return fmtCache.get(key);
}

/** The zone's short name at ms: 'PDT', 'PST', 'EDT', 'EST' (or 'GMT-7' where Intl has none). */
export function tzAbbrev(ms, tz) {
  return formatter(tz, false).formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName')?.value ?? '';
}

/** Minutes the zone is ahead of UTC at ms (negative in the US: PDT is -420). */
export function tzOffsetMin(ms, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / MIN_MS);
}

/** Local wall time at ms: '12:39:44 AM PDT' (or '12:39 AM PDT' without seconds). */
export function fmtLocal(ms, tz, { seconds = true } = {}) {
  return formatter(tz, seconds).format(new Date(ms)).replace(/ /g, ' ');
}

/** '07:39:44 UTC (12:39:44 AM PDT)'; just the UTC part when tz is null. */
export function fmtWhen(ms, tz, { seconds = true } = {}) {
  const utc = `${fmtUtc(ms, { seconds })} UTC`;
  return tz ? `${utc} (${fmtLocal(ms, tz, { seconds })})` : utc;
}

/** A duration in words: '45 s', '2 min 17 s', '1 h 5 min'. */
export function fmtDuration(sec) {
  const s = Math.round(Math.abs(sec));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
  const m = Math.round(s / 60);
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/**
 * The launch site a station is near ('vandenberg' or 'cape'), within LOCAL_TIME_KM, or null.
 * @param {{lat:number, lon:number}} station
 */
export function nearestSite(station) {
  if (!Number.isFinite(station?.lat) || !Number.isFinite(station?.lon)) return null;
  let best = null;
  let bestKm = Infinity;
  for (const [site, [lat, lon]] of Object.entries(SITE_POINTS)) {
    const d = distanceKm(station.lat, station.lon, lat, lon);
    if (d < bestKm) { best = site; bestKm = d; }
  }
  return bestKm <= LOCAL_TIME_KM ? best : null;
}

/** The time zone shown beside UTC for a station: its site's, or null (UTC only). */
export function timeZoneFor(station) {
  const site = nearestSite(station);
  return site ? SITE_TIME_ZONES[site] : null;
}
