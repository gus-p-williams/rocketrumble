// The Launch List's pure pieces (tested in tests/launch-list-state.test.js): the filters in
// the page address (lib/url-state.js), the vehicle menu, each launch's station-day link (to
// the bundled sample day when there is one, so no live request is made), and the age of the
// list built with the site.
import { launchDayStation } from '../config.js';
import { dayViewerAddress } from '../lib/day-flags.js';
import { sampleDayFor, dayAddress, stationCode } from '../lib/day-view.js';

/**
 * The filters as they are written in the page address, e.g.
 * '?site=vandenberg&vehicle=Falcon+9+Block+5&from=2026-06-01&land=1'. A filter at its default
 * (empty, or off) is left out, so the plain list keeps the plain address. The site and source
 * values are those of the page's menus (launch-list/index.html; a test keeps them the same).
 */
export const FILTER_SPEC = Object.freeze({
  site: { param: 'site', type: 'enum', values: ['', 'vandenberg', 'cape'], def: '' },
  vehicle: { param: 'vehicle', type: 'string', maxLength: 120, def: '' },
  from: { param: 'from', type: 'date', def: '' },
  to: { param: 'to', type: 'date', def: '' },
  source: { param: 'source', type: 'enum', values: ['', 'll2', 'sample', 'upload'], def: '' },
  land: { param: 'land', type: 'bool', def: false },
});

/**
 * lib/launch.js filterLaunches' argument for a filter state (readState(…, FILTER_SPEC)).
 * @param {{site:string, vehicle:string, from:string, to:string, source:string, land:boolean}} st
 */
export function filtersOf(st) {
  return {
    site: st?.site || undefined,
    vehicle: st?.vehicle || undefined,
    from: st?.from || undefined,
    to: st?.to || undefined,
    source: st?.source || undefined,
    landsOnLand: st?.land === true,
  };
}

/**
 * The vehicle menu: each vehicle in the rows with its number of launches, by name. A vehicle
 * the reader chose (or an address gave) that is not in the rows stays in the menu with 0, so
 * the menu always shows the filter in use (the table then says nothing matches).
 * @param {Array<{vehicle?:string|null}>} rows
 * @param {string} [keep] the vehicle chosen now ('' for all)
 * @returns {{value:string, count:number}[]}
 */
export function vehicleOptions(rows, keep = '') {
  const counts = new Map();
  for (const l of rows ?? []) if (l?.vehicle) counts.set(l.vehicle, (counts.get(l.vehicle) ?? 0) + 1);
  if (keep && !counts.has(keep)) counts.set(keep, 0);
  return [...counts.keys()].sort((a, b) => a.localeCompare(b)).map((value) => ({ value, count: counts.get(value) }));
}

/**
 * A launch's day at its site's usual station (config.js launchDayStation), for the Station
 * Day Viewer. When that station and UTC day are a bundled sample day (data/day-samples/
 * index.json), the link opens the sample with liftoff picked ('?date=…&sample=…&t=…'), so
 * nothing is fetched live (R3 A-08, R4 P-01); otherwise it opens the live day
 * ('?station=…&date=…&t=…').
 * @param {import('../lib/launch.js').Launch} launch
 * @param {Array<{slug:string, net:string, sta:string, loc:string, cha:string, date:string}>} [daySamples]
 *   the index's `samples` ([] when it could not be loaded)
 * @returns {{query:string, code:string, label:string, sample:string|null}|null} null when the
 *   liftoff time cannot be read or no station ran that day. code: 'CI.LOC..HHZ'; label:
 *   'CI.LOC HHZ'; sample: the sample day's slug, or null for a live link.
 */
export function dayLink(launch, daySamples = []) {
  const t0Ms = Date.parse(launch?.t0);
  if (!Number.isFinite(t0Ms)) return null;
  const st = launchDayStation(launch.site, t0Ms);
  if (!st) return null;
  const code = stationCode(st);
  const label = `${st.net}.${st.sta} ${st.cha}`;
  const date = new Date(t0Ms).toISOString().slice(0, 10);
  const day = sampleDayFor(daySamples, st, date);
  if (day) return { query: dayAddress({ sample: day.slug, date: day.date, t: t0Ms }), code, label, sample: day.slug };
  const query = dayViewerAddress(launch, st);
  return query ? { query, code, label, sample: null } : null;
}

/**
 * The fetch date for the status line, with its age in whole UTC calendar days:
 * 'fetched 2026-11-30, 2 days ago' ('today', '1 day ago'). Just the date when the clock is
 * behind it; '' without a readable date.
 * @param {string|null} fetched ISO time (listFreshness(...).fetched)
 * @param {number} nowMs
 */
export function fetchedText(fetched, nowMs) {
  const ms = Date.parse(fetched ?? '');
  if (!Number.isFinite(ms)) return '';
  const date = new Date(ms).toISOString().slice(0, 10);
  if (!Number.isFinite(nowMs)) return `fetched ${date}`;
  const days = Math.round((Date.parse(new Date(nowMs).toISOString().slice(0, 10)) - Date.parse(date)) / 86400000);
  if (days < 0) return `fetched ${date}`;
  const ago = days === 0 ? 'today' : days === 1 ? '1 day ago' : `${days} days ago`;
  return `fetched ${date}, ${ago}`;
}
