// View settings in the page address (the query string), so a view can be bookmarked or
// shared, and the browser's Back and Forward buttons step through the reader's changes.
// Pure functions (tested in tests/url-state.test.js), plus two small helpers for the page.
//
// A spec names each setting and how it is written:
//
//   const SPEC = {
//     site: { param: 'site', type: 'enum', values: ['', 'vandenberg', 'cape'], def: '' },
//     from: { param: 'from', type: 'date', def: '' },
//     land: { param: 'land', type: 'bool', def: false },
//     rows: { param: 'rows', type: 'int', min: 10, max: 60, def: 30 },
//     sta:  { param: 'sta', type: 'string', pattern: /^[\w.*-]+$/, def: '' },
//   };
//
// readState(search, SPEC) gives every setting (the default when a value is missing or
// unreadable, never an error); writeState(search, SPEC, state) gives a new query string with
// the settings that differ from their default, and every other parameter (sample=, launch=,
// station=, ...) kept as it was, in its place. Defaults are left out, so a plain view keeps a
// plain address.
//
// Page use:
//   const st = readState(location.search, SPEC);           // on load and on 'popstate'
//   saveState(SPEC, st, { push: true });                   // after a change by the reader
//   window.addEventListener('popstate', () => apply(readState(location.search, SPEC)));
// Push one history entry per deliberate change (a menu choice, a checkbox); replace instead
// of pushing while the reader is still typing (a date box's 'input' events).

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** One raw address value -> the setting's value, or undefined when it can't be read. */
function readValue(raw, s) {
  if (raw == null) return undefined;
  const v = raw.trim();
  switch (s.type) {
    case 'bool':
      if (/^(1|true|yes|on)$/i.test(v)) return true;
      if (/^(0|false|no|off)$/i.test(v)) return false;
      return undefined;
    case 'int': case 'number': {
      if (v === '') return undefined;
      const n = Number(v);
      if (!Number.isFinite(n) || (s.type === 'int' && !Number.isInteger(n))) return undefined;
      if ((s.min != null && n < s.min) || (s.max != null && n > s.max)) return undefined;
      if (s.values && !s.values.includes(n)) return undefined;
      return n;
    }
    case 'date':
      if (!DATE_RE.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) return undefined;
      return v;
    case 'enum':
      return s.values.includes(v) ? v : undefined;
    case 'list': {
      // comma-separated; each item must match s.pattern (if given); empty -> []
      const items = v === '' ? [] : v.split(',').map((x) => x.trim()).filter(Boolean);
      if (s.pattern && !items.every((x) => s.pattern.test(x))) return undefined;
      return items;
    }
    default: // 'string'
      if (s.pattern && !s.pattern.test(v)) return undefined;
      if (s.maxLength && v.length > s.maxLength) return undefined;
      return v;
  }
}

/** A setting's value -> its address text, or null to leave it out (the default). */
function writeValue(value, s) {
  if (value === undefined || value === null) return null;
  const same = s.type === 'list'
    ? Array.isArray(value) && Array.isArray(s.def) && value.length === s.def.length
      && value.every((x, i) => x === s.def[i])
    : value === s.def;
  if (same) return null;
  switch (s.type) {
    case 'bool': return value ? '1' : '0';
    case 'list': return value.join(',');
    default: return String(value);
  }
}

const paramOf = (key, s) => s.param ?? key;

/**
 * Every setting in the spec, read from a query string. Missing or unreadable values give
 * the default (a copy, for lists).
 * @param {string|URLSearchParams} search e.g. location.search ('?a=1&b=2' or 'a=1&b=2')
 * @param {Record<string, {param?:string, type?:string, def:any, values?:any[], min?:number,
 *   max?:number, pattern?:RegExp, maxLength?:number}>} spec
 * @returns {Record<string, any>}
 */
export function readState(search, spec) {
  let p;
  try {
    p = search instanceof URLSearchParams ? search : new URLSearchParams(String(search ?? ''));
  } catch {
    p = new URLSearchParams();
  }
  const out = {};
  for (const [key, s] of Object.entries(spec)) {
    const v = readValue(p.get(paramOf(key, s)), s);
    out[key] = v === undefined ? (Array.isArray(s.def) ? [...s.def] : s.def) : v;
  }
  return out;
}

/**
 * The query string for `state` (settings at their default left out), keeping every
 * parameter the spec does not own as it was. Settings missing from `state` keep their
 * current address value.
 * @param {string|URLSearchParams} search the current query string
 * @param {object} spec as for readState
 * @param {Record<string, any>} state
 * @returns {string} '' or '?...'
 */
export function writeState(search, spec, state) {
  const p = new URLSearchParams(search instanceof URLSearchParams ? search : String(search ?? ''));
  for (const [key, s] of Object.entries(spec)) {
    if (!(key in state)) continue;
    const name = paramOf(key, s);
    const text = writeValue(state[key], s);
    if (text === null) p.delete(name);
    else p.set(name, text);
  }
  // commas, dots, colons and dashes stay readable
  const q = p.toString().replace(/%2C/gi, ',').replace(/%3A/gi, ':');
  return q ? `?${q}` : '';
}

/** True when two states agree on every setting of the spec. */
export function sameState(a, b, spec) {
  return Object.keys(spec).every((k) => {
    const x = a?.[k];
    const y = b?.[k];
    return Array.isArray(x) || Array.isArray(y)
      ? Array.isArray(x) && Array.isArray(y) && x.length === y.length && x.every((v, i) => v === y[i])
      : x === y;
  });
}

/**
 * Write `state` into the page address: a new history entry when `push` is true (a
 * deliberate change), else the current entry is replaced. Nothing happens when the address
 * would not change. The part after '#' is kept.
 * @returns {boolean} whether the address changed
 */
export function saveState(spec, state, { push = false } = {}) {
  const q = writeState(location.search, spec, state);
  if (q === location.search || (q === '' && location.search === '?')) return false;
  const url = `${location.pathname}${q}${location.hash}`;
  if (push) history.pushState(null, '', url);
  else history.replaceState(null, '', url);
  return true;
}
