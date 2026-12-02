// The Launch Explorer's view in the page address (R3 A-06), and its links to a station's
// whole day (R3 A-08). Pure functions, tested in tests/launch-explorer-view-state.test.js.
//
// The view is the band, the scale, the sensor shown in detail and the stations shown:
//   ?sample=sda-t1tl-a&band=0.5-5&scale=own&detail=SB.CPSLO..HHZ&show=CI.LOC..HHZ,SB.CPSLO..HDF
// Settings at their default are left out, so the plain address stays plain. lib/url-state.js
// reads and writes them and keeps every other parameter (sample=, launch=, embed=) and the
// #launch= part as they were. A channel is written NET.STA.LOC.CHA, as app.js keys it (an
// empty location code gives two dots).
import { sampleDayFor, dayAddress } from '../lib/day-view.js';
import { dayViewerAddress } from '../lib/day-flags.js';

/** `show` when no station is shown (an empty list would mean "the default stations"). */
export const NONE = 'none';

const KEY_RE = /^[A-Za-z0-9]{1,8}\.[A-Za-z0-9]{1,8}\.[A-Za-z0-9-]{0,2}\.[A-Za-z0-9]{1,3}$/;
const SHOW_RE = new RegExp(`${KEY_RE.source}|^${NONE}$`);

/** True for a channel key as written in the address ('CI.LOC..HHZ'). */
export const isChannelKey = (s) => KEY_RE.test(String(s ?? ''));

/**
 * The address settings (a spec for lib/url-state.js).
 * @param {string[]} bandIds config.js BANDS ids, 'auto' first
 */
export function viewSpec(bandIds) {
  return {
    band: { param: 'band', type: 'enum', values: [...bandIds], def: 'auto' },
    scale: { param: 'scale', type: 'enum', values: ['launch', 'own'], def: 'launch' },
    detail: { param: 'detail', type: 'string', pattern: KEY_RE, def: '' },
    show: { param: 'show', type: 'list', pattern: SHOW_RE, def: [] },
  };
}

/**
 * The `show` setting for a selection: [] (left out of the address) when it is the default
 * selection, [NONE] when nothing is shown, else the shown keys in table order.
 * @param {Iterable<string>} selected keys shown now
 * @param {Iterable<string>} defaults keys shown when the page opens with no `show`
 * @param {string[]} order every key that can be shown, in table order; others are left out
 * @returns {string[]}
 */
export function showParam(selected, defaults, order) {
  const sel = new Set(selected);
  const def = new Set(defaults);
  const a = order.filter((k) => sel.has(k));
  const b = order.filter((k) => def.has(k));
  if (a.length === b.length && a.every((k, i) => k === b[i])) return [];
  return a.length ? a : [NONE];
}

/**
 * The keys to show for an address's `show` setting: the defaults when it is empty, none for
 * [NONE], else the listed keys that can be shown (unknown ones are dropped).
 * @param {string[]} show
 * @param {Iterable<string>} defaults
 * @param {Iterable<string>} usable keys that can be shown
 * @returns {Set<string>}
 */
export function selectionFrom(show, defaults, usable) {
  const ok = new Set(usable);
  if (!show?.length) return new Set([...defaults].filter((k) => ok.has(k)));
  return new Set(show.filter((k) => k !== NONE && ok.has(k)));
}

/**
 * The sensor shown in detail when the reader has not chosen one: the nearest shown pressure
 * sensor, else the nearest shown sensor, else the nearest with a record.
 * @param {Array<{key:string, kind:string}>} chans channels with a record, nearest first
 * @param {Iterable<string>} selected keys shown in the record section
 * @returns {string|null}
 */
export function autoDetailKey(chans, selected) {
  const sel = new Set(selected);
  const pick = chans.find((c) => c.kind === 'pressure' && sel.has(c.key)) || chans.find((c) => sel.has(c.key)) || chans[0];
  return pick?.key ?? null;
}

/** The `detail` setting: '' (left out) when the sensor is the automatic choice. */
export function detailParam(detailKey, autoKey) {
  return detailKey && detailKey !== autoKey ? detailKey : '';
}

/**
 * The Station Day Viewer address (relative to the Explorer's folder) for a channel's UTC day
 * at a launch, with the liftoff time to open at. When a bundled day sample matches the
 * channel and day, the link opens the sample (?sample=<slug>), so an offline launch leads to
 * an offline day; otherwise the live day.
 * @param {{t0:string, site?:string}} launch
 * @param {{net:string, sta:string, loc?:string, cha:string}} station
 * @param {Array<object>} daySamples docs/app/data/day-samples/index.json `.samples` ([] if not loaded)
 * @returns {{href:string, sample:string|null}|null} null when the launch time cannot be read
 */
export function dayLinkFor(launch, station, daySamples = []) {
  const t0Ms = Date.parse(launch?.t0);
  if (!Number.isFinite(t0Ms)) return null;
  const date = new Date(t0Ms).toISOString().slice(0, 10);
  const s = sampleDayFor(daySamples || [], station, date);
  if (s) return { href: `../day-viewer/${dayAddress({ sample: s.slug, date: s.date, t: t0Ms })}`, sample: s.slug };
  let q = null;
  try { q = dayViewerAddress(launch, station); } catch { /* no day */ }
  return q ? { href: `../day-viewer/${q}`, sample: null } : null;
}
