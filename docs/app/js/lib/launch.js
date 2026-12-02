// Launch records shared by the Launch List, the Launch Explorer and the build script
// (tools/launches/fetch-recent.mjs): the schema, the site tables, reading Launch Library 2
// records and uploaded lists, matching, export, and the Explorer's #launch=… address.
// Pure: no DOM and no network, so node --test runs it (tests/launch.test.js, upload.test.js).
//
// API (details in the JSDoc below):
//   SITES, LL2_LOCATIONS, PADS, LANDING_ZONES, TIME_ZONES      tables
//   normalizeLaunch(obj, defaults?)       -> Launch (throws Error on a bad record)
//   fromLL2(record)                       -> Launch (LL2 2.3.0, mode=detailed)
//   landsOnLand(launch)                   -> true if a booster comes back to land (a sonic boom near the pad)
//   landingSummary(launch)                -> "LZ-4, land", "droneship", "expended; LZ-2, land", "none", "unknown"
//   matchLaunch(row, known, tolSec=120)   -> {launch, dtSec} | null
//   mergeLaunches(base, extra, tolSec)    -> one list, newest first; extra (samples) replace matching base rows
//   filterLaunches(launches, filters)     -> the rows that pass the Launch List's filters
//   listSource(launch)                    -> 'sample' for an offline sample, else launch.source
//   parseUpload(text, opts)               -> {format, launches, errors, skipped, needsYear, year}
//   parseLocalTime(text, year?)           -> {t0, precision, hasYear} (spreadsheet times like "29 Nov, 8:47am MST")
//   toCsv(launches), toJson(launches, extra?)   export text (both read back by parseUpload)
//   exportCredits(launches)               -> credit lines an export must carry (LL2; GCAT with license and precision)
//   listFreshness(provenance, nowMs)      -> age and coverage of the built list (stale, partial, problems, summary)
//   encodeLaunchHash(launch), decodeLaunchHash(value)   the Explorer's #launch=<value>
//   explorerHref(launch, known)           -> "?sample=<slug>" | "?launch=<id>" | "#launch=<value>"
//   toIsoUtc(x), durationSec(s), padCode(name), siteFromText(s)   helpers

/**
 * One launch, as every app and data file in RocketRumble stores it.
 * @typedef {object} Launch
 * @property {string} id            LL2 launch id (UUID), "gcat:<tag>" for GCAT, or "upload:<row>"
 * @property {string} name          for example "Falcon 9 Block 5 | NROL-136"
 * @property {string} t0            liftoff, ISO 8601 UTC ending in Z (fractional seconds allowed)
 * @property {string|null} t0Precision  LL2 net_precision abbreviation: "SEC", "MIN", … or null
 * @property {'vandenberg'|'cape'} site
 * @property {{name: string, lat: number, lon: number}} pad   name is a short code like "SLC-4E"
 * @property {string|null} vehicle   for example "Falcon 9 Block 5"
 * @property {string|null} provider  for example "SpaceX"
 * @property {Landing[]} landings    one per booster that has a landing record (may be empty)
 * @property {'ll2'|'gcat'|'upload'|'sample'} source
 * Optional: status (LL2 status abbreviation such as "Success"), t0Note, landingNote, sample
 * (slug of an offline sample), title, blurb, credits (samples), padAssumed (true when the pad
 * is the site's main pad because the list did not say), matchedId (an uploaded row's matching
 * launch), row (the uploaded file's row number).
 */

/**
 * A booster's landing.
 * @typedef {object} Landing
 * @property {string|null} type   LL2 landing type: "RTLS" back to land, "ASDS" droneship,
 *                                "EXP" expended, "OCEAN" soft splash, …
 * @property {string|null} zone   LL2 landing-location abbreviation: "LZ-4", "OCISLY", "ATL", …
 * @property {number|null} lat
 * @property {number|null} lon    null when unknown (droneships move)
 * @property {string|null} time   touchdown, ISO UTC, or null when unknown
 */

// ------------------------------------------------------------------------------- tables

/** Pads by short code (LL2 pad coordinates, 2026-11-30). */
export const PADS = {
  'SLC-4E': { site: 'vandenberg', lat: 34.632, lon: -120.611 },
  'SLC-6': { site: 'vandenberg', lat: 34.5815, lon: -120.6262 },
  'SLC-2W': { site: 'vandenberg', lat: 34.7556, lon: -120.6224 },
  'SLC-3E': { site: 'vandenberg', lat: 34.64, lon: -120.5895 },
  'SLC-8': { site: 'vandenberg', lat: 34.57635, lon: -120.63245 },
  'SLC-40': { site: 'cape', lat: 28.5619, lon: -80.5774 },
  'SLC-41': { site: 'cape', lat: 28.58341, lon: -80.583036 },
  'SLC-37B': { site: 'cape', lat: 28.5317, lon: -80.56495 },
  'SLC-46': { site: 'cape', lat: 28.4584, lon: -80.5284 },
  'SLC-20': { site: 'cape', lat: 28.512222, lon: -80.558861 },
  'LC-36A': { site: 'cape', lat: 28.470556, lon: -80.542194 },
  'LC-36B': { site: 'cape', lat: 28.470556, lon: -80.542194 },
  'LC-39A': { site: 'cape', lat: 28.608227, lon: -80.604282 },
  'LC-39B': { site: 'cape', lat: 28.627112, lon: -80.621015 },
};

const pad = (name) => ({ name, lat: PADS[name].lat, lon: PADS[name].lon });

/** LL2 locations we use (D4): id -> site, name and main pad. */
export const LL2_LOCATIONS = {
  11: { site: 'vandenberg', name: 'Vandenberg SFB', mainPad: pad('SLC-4E') },
  12: { site: 'cape', name: 'Cape Canaveral SFS', mainPad: pad('SLC-40') },
  27: { site: 'cape', name: 'Kennedy Space Center', mainPad: pad('LC-39A') },
};

/** The two sites. mainPad is the pad assumed when a list names only the site. */
export const SITES = {
  vandenberg: {
    name: 'Vandenberg SFB',
    short: 'Vandenberg',
    ll2Locations: [11],
    mainPad: pad('SLC-4E'),
  },
  cape: {
    name: 'Cape Canaveral and Kennedy Space Center',
    short: 'Cape',
    ll2Locations: [12, 27],
    mainPad: pad('SLC-40'),
    // Main pad by LL2 location: Cape Canaveral SFS (12) and Kennedy Space Center (27).
    mainPads: { 12: pad('SLC-40'), 27: pad('LC-39A') },
  },
};

/** Booster landing zones on land (LL2 landing locations). */
export const LANDING_ZONES = {
  'LZ-4': { name: 'Landing Zone 4', site: 'vandenberg', lat: 34.632994, lon: -120.615193 },
  'LZ-1': { name: 'Landing Zone 1', site: 'cape', lat: 28.485712, lon: -80.542963 },
  'LZ-2': { name: 'Landing Zone 2', site: 'cape', lat: 28.48775, lon: -80.544964 },
  'LZ-40': { name: 'Landing Zone 40', site: 'cape', lat: 28.563438, lon: -80.575262 },
};

/** US time-zone abbreviations -> hours from UTC. The abbreviation fixes the offset (PDT = -7). */
export const TIME_ZONES = {
  UTC: 0, GMT: 0, Z: 0,
  PST: -8, PDT: -7,
  MST: -7, MDT: -6,
  CST: -6, CDT: -5,
  EST: -5, EDT: -4,
  AKST: -9, AKDT: -8,
  HST: -10,
};

/**
 * Zone names without standard/daylight ("PT", "ET"): standard offset in hours; daylight time
 * (one hour more) is decided from the date by the US rule (TIME_ZONES fixes it instead).
 */
export const GENERIC_ZONES = { PT: -8, MT: -7, CT: -6, ET: -5, AKT: -9 };

/**
 * Is a local wall time in US daylight saving time? Since 2007: from 2:00 on the second Sunday
 * of March to 2:00 on the first Sunday of November.
 * @param {number} y year @param {number} m month 0-11 @param {number} d day @param {number} h hour
 */
export function usDaylightTime(y, m, d, h) {
  const nthSunday = (month, n) => 1 + ((7 - new Date(Date.UTC(y, month, 1)).getUTCDay()) % 7) + 7 * (n - 1);
  const t = Date.UTC(y, m, d, h);
  return t >= Date.UTC(y, 2, nthSunday(2, 2), 2) && t < Date.UTC(y, 10, nthSunday(10, 1), 2);
}

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

// ------------------------------------------------------------------------------ helpers

/**
 * ISO 8601 UTC ("2026-11-22T12:23:56Z", or with ".5" etc. when there is a fraction).
 * Accepts a Date, epoch milliseconds, or a string "YYYY-MM-DD[T ]HH:MM[:SS[.fff]][Z|±HH:MM]";
 * a string without a zone is read as UTC. Returns null when it cannot be read.
 */
export function toIsoUtc(x) {
  let ms;
  if (x instanceof Date) ms = x.getTime();
  else if (typeof x === 'number') ms = x;
  else if (typeof x === 'string') {
    const m = x.trim().match(
      /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?)?\s*(Z|UTC|[+-]\d{2}:?\d{2})?$/i);
    if (!m) return null;
    const [, y, mo, d, h = '0', mi = '0', s = '0', frac = '', zone = 'Z'] = m;
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59 || +s > 60) return null;
    ms = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) + Math.round(Number(frac || 0) * 1000);
    if (new Date(Date.UTC(+y, +mo - 1, +d)).getUTCDate() !== +d) return null;
    if (/^[+-]/.test(zone)) {
      const z = zone.replace(':', '');
      const sign = z[0] === '-' ? -1 : 1;
      ms -= sign * (Number(z.slice(1, 3)) * 60 + Number(z.slice(3, 5))) * 60000;
    }
  } else return null;
  if (!Number.isFinite(ms)) return null;
  const iso = new Date(ms).toISOString(); // always has .sss
  return iso.replace(/\.000Z$/, 'Z').replace(/(\.\d*?)0+Z$/, '$1Z');
}

/** ISO 8601 duration ("PT7M19S", "-PT38M", "P0D", "P1DT2H") -> seconds; null if unreadable. */
export function durationSec(s) {
  if (typeof s !== 'string') return null;
  const m = s.trim().match(
    /^(-)?P(-)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
  if (!m || s.trim() === 'P' || /T$/.test(s.trim())) return null;
  const [, neg1, neg2, d = 0, h = 0, mi = 0, sec = 0] = m;
  const total = Number(d) * 86400 + Number(h) * 3600 + Number(mi) * 60 + Number(sec);
  return (neg1 || neg2 ? -1 : 1) * total;
}

/** LL2 pad name -> short code: "Space Launch Complex 4E" -> "SLC-4E", "Launch Complex 39A" -> "LC-39A". */
export function padCode(name) {
  const s = String(name ?? '').trim();
  const m = s.match(/^(Space Launch Complex|Launch Complex)\s+(\S+)$/i);
  if (m) return (/^space/i.test(m[1]) ? 'SLC-' : 'LC-') + m[2].toUpperCase();
  const c = s.match(/^(S?LC)[\s-]*(\w+)$/i);
  if (c) return `${c[1].toUpperCase()}-${c[2].toUpperCase()}`;
  return s;
}

/**
 * Our site from free text: a key ("vandenberg", "cape") or a name such as "Vandenberg SFB",
 * "Cape Canaveral Space Force Station" or "Kennedy Space Center". Returns {site, location}
 * (location = LL2 location id) or null when the text names some other place.
 */
export function siteFromText(s) {
  const t = String(s ?? '').trim().toLowerCase();
  if (!t) return null;
  if (t === 'vandenberg' || /vandenberg|\bvsfb\b/.test(t)) return { site: 'vandenberg', location: 11 };
  if (/kennedy|\bksc\b/.test(t)) return { site: 'cape', location: 27 };
  if (t === 'cape' || /cape canaveral|\bccsfs\b|\bccafs\b/.test(t)) return { site: 'cape', location: 12 };
  return null;
}

const numOrNull = (x) => {
  if (x === null || x === undefined || x === '') return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};
const strOrNull = (x) => (x === null || x === undefined || String(x).trim() === '' ? null : String(x).trim());
const msOf = (iso) => Date.parse(iso);

// ------------------------------------------------------------------------ normalizing

const OPTIONAL = ['status', 't0Note', 'landingNote', 'sample', 'title', 'blurb', 'credits',
  'padAssumed', 'matchedId', 'row'];

/** A landing in the schema, filling a land zone's coordinates when missing. */
function normalizeLanding(l) {
  if (!l || typeof l !== 'object') throw new Error('a landing is not an object {type, zone, lat, lon, time}');
  const zone = strOrNull(l.zone ?? l.location ?? l.abbrev);
  const lz = zone && LANDING_ZONES[zone.toUpperCase()];
  let lat = numOrNull(l.lat);
  let lon = numOrNull(l.lon);
  if ((lat === null || lon === null) && lz) ({ lat, lon } = lz);
  const time = l.time ? toIsoUtc(String(l.time)) : null;
  if (l.time && !time) throw new Error(`landing time "${l.time}" is not an ISO date and time`);
  return {
    type: strOrNull(l.type)?.toUpperCase() ?? null,
    zone: lz ? zone.toUpperCase() : zone,
    lat, lon, time,
  };
}

/**
 * Check and tidy a launch record into the schema. Accepts our schema plus a few aliases
 * (net or time_utc for t0, net_precision for t0Precision, a pad code as a string). A pad
 * given by code only takes its coordinates from PADS; with no usable pad, the site's main
 * pad is used and padAssumed set. Throws an Error with a short message when the record
 * has no readable liftoff time or is not at Vandenberg or the Cape.
 * @param {object} obj
 * @param {{source?: string}} [defaults]
 * @returns {Launch}
 */
export function normalizeLaunch(obj, defaults = {}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('not a launch record');
  const rawT0 = obj.t0 ?? obj.net ?? obj.time_utc;
  if (rawT0 === undefined || rawT0 === null || rawT0 === '') throw new Error('no liftoff time (t0)');
  const t0 = toIsoUtc(String(rawT0));
  if (!t0) throw new Error(`liftoff time "${rawT0}" is not an ISO date and time in UTC`);

  const siteText = obj.site ?? '';
  const found = SITES[siteText] ? { site: siteText } : siteFromText(siteText);
  if (!found) {
    throw new Error(siteText ? `site "${siteText}" is not Vandenberg or the Cape` : 'no site');
  }
  const site = found.site;

  // Pad: an object {name, lat, lon}, or a code string with pad_lat/pad_lon beside it.
  let padIn = obj.pad;
  if (typeof padIn === 'string' || padIn === undefined || padIn === null) {
    padIn = { name: padIn, lat: obj.pad_lat, lon: obj.pad_lon };
  }
  let padName = strOrNull(padIn.name ?? padIn.code);
  if (padName) padName = padCode(padName);
  let lat = numOrNull(padIn.lat ?? padIn.latitude);
  let lon = numOrNull(padIn.lon ?? padIn.longitude);
  let padAssumed = obj.padAssumed === true || obj.padAssumed === 'true' || obj.padAssumed === 'yes';
  if (padName && PADS[padName] && PADS[padName].site !== site) {
    throw new Error(`pad ${padName} is not at ${SITES[site].name}`);
  }
  if (padName && (lat === null || lon === null) && PADS[padName]) ({ lat, lon } = PADS[padName]);
  if (lat !== null && lon !== null && !(lat === 0 && lon === 0)) {
    // Coordinates must be at the site (within 60 km of its main pad).
    const m = SITES[site].mainPad;
    const km = Math.hypot((lat - m.lat) * 110.6, (lon - m.lon) * 111.3 * Math.cos((m.lat * Math.PI) / 180));
    if (km > 60) throw new Error(`the pad's coordinates (${lat}, ${lon}) are ${Math.round(km)} km from ${SITES[site].name}`);
  }
  if (lat === null || lon === null || (lat === 0 && lon === 0)) {
    const main = (found.location && SITES[site].mainPads?.[found.location]) || SITES[site].mainPad;
    padName = main.name;
    ({ lat, lon } = main);
    padAssumed = true;
  }

  const landings = (Array.isArray(obj.landings) ? obj.landings : []).map(normalizeLanding);
  const precision = obj.t0Precision ?? obj.t0_precision ?? obj.net_precision?.abbrev ?? obj.net_precision;
  const vehicle = strOrNull(obj.vehicle);
  const out = {
    id: strOrNull(obj.id) ?? (obj.row != null ? `upload:${obj.row}` : `upload:${t0}`),
    name: strOrNull(obj.name) ?? strOrNull(obj.title) ?? `${vehicle ?? 'Launch'} ${t0.slice(0, 16).replace('T', ' ')}`,
    t0,
    t0Precision: typeof precision === 'string' && precision.trim() ? precision.trim().toUpperCase() : null,
    site,
    pad: { name: padName, lat, lon },
    vehicle,
    provider: strOrNull(obj.provider),
    landings,
    source: obj.source ?? defaults.source ?? 'upload',
  };
  for (const k of OPTIONAL) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '' && k !== 'padAssumed') out[k] = obj[k];
  }
  if (padAssumed) out.padAssumed = true;
  return out;
}

// --------------------------------------------------------------------------------- LL2

/** Timeline landing events (not burns) -> [{name, sec}]. */
function landingEvents(timeline) {
  const out = [];
  for (const item of timeline ?? []) {
    const name = item?.type?.abbrev ?? '';
    if (/landing/i.test(name) && !/burn/i.test(name)) {
      const sec = durationSec(item.relative_time);
      if (sec !== null) out.push({ name, sec });
    }
  }
  return out;
}

/**
 * A Launch from an LL2 API 2.3.0 launch record (mode=detailed). Pad coordinates from the
 * pad; booster landings from rocket.launcher_stage[].landing; landing times = T0 + the
 * timeline's landing event ("Stage 1 Landing" for a core, "Boosters Landing" for side
 * boosters; with one landing booster, its only landing event), as tools/stage0/proof.py
 * reads them. Landing time is null when the timeline has no such event or the booster
 * was expended. site is null for a location other than 11, 12 or 27.
 * @returns {Launch}
 */
export function fromLL2(r) {
  const p = r.pad ?? {};
  const locId = p.location?.id;
  const loc = LL2_LOCATIONS[locId];
  const conf = r.rocket?.configuration ?? {};
  const t0 = toIsoUtc(r.net);
  const events = landingEvents(r.timeline);
  const stages = (r.rocket?.launcher_stage ?? []).filter((s) => s?.landing &&
    (s.landing.attempt || s.landing.type?.abbrev));
  const trying = stages.filter((s) => s.landing.attempt && s.landing.type?.abbrev !== 'EXP');
  const landings = stages.map((s) => {
    const ld = s.landing;
    const ll = ld.landing_location ?? {};
    const type = ld.type?.abbrev ?? null;
    let time = null;
    if (t0 && ld.attempt && type !== 'EXP' && events.length) {
      const side = /strap|side|booster/i.test(s.type ?? '');
      const mine = events.filter((e) => (side ? /booster|side/i : /stage 1|first stage|core|center/i).test(e.name));
      const ev = mine[0] ?? (trying.length === 1 ? events[0] : null);
      if (ev) time = toIsoUtc(msOf(t0) + ev.sec * 1000);
    }
    const zone = strOrNull(ll.abbrev) ?? strOrNull(ll.name);
    const lz = zone && LANDING_ZONES[zone];
    return {
      type,
      zone,
      lat: numOrNull(ll.latitude) ?? lz?.lat ?? null,
      lon: numOrNull(ll.longitude) ?? lz?.lon ?? null,
      time,
    };
  });
  const out = {
    id: r.id,
    name: r.name,
    t0,
    t0Precision: r.net_precision?.abbrev ?? null,
    site: loc?.site ?? null,
    pad: { name: padCode(p.name), lat: numOrNull(p.latitude), lon: numOrNull(p.longitude) },
    vehicle: conf.full_name || conf.name || null,
    provider: r.launch_service_provider?.name ?? null,
    landings,
    source: 'll2',
  };
  if (r.status?.abbrev) out.status = r.status.abbrev;
  return out;
}

// ------------------------------------------------------------------- reading the list

/** True when a booster comes back to land (RTLS or an LZ): a sonic boom near the pad. */
export function landsOnLand(launch) {
  return (launch.landings ?? []).some((l) => l.type === 'RTLS' || (l.zone && l.zone in LANDING_ZONES));
}

/** One landing in words: "LZ-4, land", "droneship", "expended", "ocean". */
export function landingLabel(l) {
  if (l.type === 'RTLS' || (l.zone && l.zone in LANDING_ZONES)) return l.zone ? `${l.zone}, land` : 'land';
  if (l.type === 'ASDS') return 'droneship';
  if (l.type === 'EXP') return 'expended';
  if (l.type === 'OCEAN') return 'ocean';
  return (l.type ?? l.zone ?? 'unknown').toLowerCase();
}

/**
 * The Launch List's "booster landing" cell: the landings in words, "none" when the launch
 * has no landing records, or "unknown" for an uploaded row that matched no known launch.
 */
export function landingSummary(launch) {
  const ls = launch.landings ?? [];
  if (!ls.length) return launch.source === 'upload' && !launch.matchedId ? 'unknown' : 'none';
  return ls.map(landingLabel).join('; ');
}

/**
 * The known launch that a row (an uploaded launch) is: the same id, else the nearest one at
 * the same site within toleranceSec of its liftoff time.
 * @param {{id?: string, t0: string, site?: string}} row
 * @param {Launch[]} known
 * @returns {{launch: Launch, dtSec: number} | null}  dtSec = row t0 minus known t0
 */
export function matchLaunch(row, known, toleranceSec = 120) {
  const t = msOf(row.t0);
  const byId = row.id && !String(row.id).startsWith('upload:') && known.find((k) => k.id === row.id);
  if (byId) return { launch: byId, dtSec: (t - msOf(byId.t0)) / 1000 };
  if (!Number.isFinite(t)) return null;
  let best = null;
  for (const k of known) {
    if (row.site && k.site && row.site !== k.site) continue;
    const dt = (t - msOf(k.t0)) / 1000;
    if (Math.abs(dt) <= toleranceSec && (!best || Math.abs(dt) < Math.abs(best.dtSec))) best = { launch: k, dtSec: dt };
  }
  return best;
}

const newestFirst = (a, b) => msOf(b.t0) - msOf(a.t0);

/**
 * One list from the build's list (base) and extra launches (the offline samples), newest
 * first. An extra launch replaces a base launch with the same id, or at the same site within
 * toleranceSec, so a sample is listed once (as a sample).
 */
export function mergeLaunches(base, extra = [], toleranceSec = 120) {
  const kept = base.filter((b) => !extra.some((e) => e.id === b.id ||
    (e.site === b.site && Math.abs(msOf(e.t0) - msOf(b.t0)) <= toleranceSec * 1000)));
  return [...extra, ...kept].sort(newestFirst);
}

/**
 * Where a row of the Launch List comes from: 'sample' for an offline sample (a sample keeps
 * its own source, 'll2' or 'gcat', and is marked by its `sample` slug), else launch.source.
 */
export function listSource(l) {
  return l.sample && l.source !== 'upload' ? 'sample' : l.source;
}

/**
 * The Launch List's filters. Every filter is optional:
 * site ('vandenberg'|'cape'), vehicle (exact name), from and to (dates "YYYY-MM-DD", UTC,
 * inclusive), landsOnLand (true: only launches whose booster comes back to land), source
 * ('ll2'|'gcat'|'sample'|'upload', as listSource gives it).
 */
export function filterLaunches(launches, f = {}) {
  const from = f.from ? msOf(`${f.from}T00:00:00Z`) : -Infinity;
  const to = f.to ? msOf(`${f.to}T00:00:00Z`) + 86400000 : Infinity;
  return launches.filter((l) => {
    const t = msOf(l.t0);
    return (!f.site || l.site === f.site) &&
      (!f.vehicle || l.vehicle === f.vehicle) &&
      (!f.source || listSource(l) === f.source) &&
      (!f.landsOnLand || landsOnLand(l)) &&
      t >= from && t < to;
  });
}

// --------------------------------------------------------------------------- uploading

/** Split CSV or TSV text into records [{line, cells}], honoring quotes. */
function parseDelimited(text, delim) {
  const records = [];
  let cells = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else {
        if (c === '\n') line++;
        cell += c;
      }
    } else if (c === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (c === delim) {
      cells.push(cell); cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      cells.push(cell);
      records.push({ line: start, cells });
      cells = []; cell = '';
      line++;
      start = line;
    } else cell += c;
  }
  if (cell !== '' || cells.length) { cells.push(cell); records.push({ line: start, cells }); }
  return records.filter((r) => r.cells.some((c) => c.trim() !== ''));
}

const headerKey = (h) => String(h).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const splitList = (s) => (s == null || String(s).trim() === '' ? [] : String(s).split(';').map((x) => x.trim()));

/**
 * A spreadsheet time such as "29 Nov, 8:47am MST", "Nov 29 2026, 20:47 EST" or
 * "2026-11-29 8:47 am MST" -> UTC. The zone abbreviation (TIME_ZONES) fixes the offset.
 * Without a year in the text, `year` is used (it must then be given).
 * @returns {{t0: string, precision: 'SEC'|'MIN', hasYear: boolean}}  throws Error if unreadable
 */
export function parseLocalTime(text, year) {
  const s = String(text ?? '').trim().replace(/\s+/g, ' ')
    .replace(/^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/i, '') // "Sat 29 Nov, …"
    .replace(/^(\d{1,2})-([A-Za-z]{3,9})\b-?/, '$1 $2 '); // "29-Nov, …" or "29-Nov-2026 …"
  if (!s) throw new Error('no date and time');
  // am/pm needs its "m", so the P of "PST" is not read as pm.
  const time = '(\\d{1,2})(?::(\\d{2}))?(?::(\\d{2}))?\\s*(?:([ap])\\.?\\s*m\\.?)?';
  const zone = '(?:\\s*([A-Za-z]{1,4}))?';
  const forms = [
    // 29 Nov, 8:47am MST   29 November 2026 8:47 am MST
    { re: new RegExp(`^(\\d{1,2})\\s*([A-Za-z]{3,9})\\.?(?:,?\\s*(\\d{4}))?\\s*,?\\s*(?:at\\s+)?${time}${zone}$`, 'i'), d: 1, m: 2, y: 3, t: 4 },
    // Nov 29, 8:47am MST   Nov 29 2026, 8:47am MST
    { re: new RegExp(`^([A-Za-z]{3,9})\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\s*,?\\s*(?:at\\s+)?${time}${zone}$`, 'i'), d: 2, m: 1, y: 3, t: 4 },
    // 2026-11-29 8:47am MST
    { re: new RegExp(`^(\\d{4})-(\\d{1,2})-(\\d{1,2})\\s*,?\\s*(?:T|at\\s+)?${time}${zone}$`, 'i'), d: 3, m: 2, y: 1, t: 4, numericMonth: true },
  ];
  let g = null;
  let form = null;
  for (const f of forms) {
    g = s.match(f.re);
    if (g) { form = f; break; }
  }
  if (!g) throw new Error(`cannot read "${s}" as a date and time (example: 29 Nov, 8:47am MST)`);
  const day = Number(g[form.d]);
  let month;
  if (form.numericMonth) month = Number(g[form.m]) - 1;
  else {
    month = MONTHS[g[form.m].slice(0, 3).toLowerCase()];
    if (month === undefined) throw new Error(`unknown month "${g[form.m]}"`);
  }
  const hasYear = g[form.y] !== undefined;
  const y = hasYear ? Number(g[form.y]) : Number(year);
  if (!Number.isInteger(y) || y < 1900 || y > 2200) throw new Error('no year: give the year');
  let hour = Number(g[form.t]);
  const minute = g[form.t + 1] === undefined ? null : Number(g[form.t + 1]);
  const second = g[form.t + 2] === undefined ? null : Number(g[form.t + 2]);
  const ampm = g[form.t + 3]?.toLowerCase();
  const zoneAbbr = g[form.t + 4]?.toUpperCase();
  if (minute === null && !ampm) throw new Error(`cannot read the time in "${s}"`);
  if (ampm) {
    if (hour < 1 || hour > 12) throw new Error(`hour ${hour} is not 1 to 12 in "${s}"`);
    hour = (hour % 12) + (ampm === 'p' ? 12 : 0);
  } else if (hour > 23) throw new Error(`hour ${hour} is not 0 to 23 in "${s}"`);
  if ((minute ?? 0) > 59 || (second ?? 0) > 59) throw new Error(`cannot read the time in "${s}"`);
  if (!zoneAbbr) throw new Error(`no time zone in "${s}" (add one such as PST or EDT)`);
  if (!(zoneAbbr in TIME_ZONES) && !(zoneAbbr in GENERIC_ZONES)) {
    throw new Error(`unknown time zone "${zoneAbbr}" (use PST, PDT, MST, MDT, CST, CDT, EST, EDT, PT, ET or UTC)`);
  }
  if (new Date(Date.UTC(y, month, day)).getUTCDate() !== day || day < 1) {
    throw new Error(`no such date: ${day} ${Object.keys(MONTHS)[month] ?? month}`);
  }
  const offset = zoneAbbr in TIME_ZONES ? TIME_ZONES[zoneAbbr]
    : GENERIC_ZONES[zoneAbbr] + (usDaylightTime(y, month, day, hour) ? 1 : 0);
  const ms = Date.UTC(y, month, day, hour, minute ?? 0, second ?? 0) - offset * 3600000;
  return { t0: toIsoUtc(ms), precision: second === null ? 'MIN' : 'SEC', hasYear };
}

/** Our CSV row (cells by header key) -> a raw launch object for normalizeLaunch. */
function fromOurCsv(get) {
  const types = splitList(get('landingtypes'));
  const zones = splitList(get('landinglocations'));
  const times = splitList(get('landingtimes'));
  const lats = splitList(get('landinglats'));
  const lons = splitList(get('landinglons'));
  const n = Math.max(types.length, zones.length, times.length);
  const landings = [];
  for (let i = 0; i < n; i++) {
    landings.push({ type: types[i], zone: zones[i], time: times[i] || null, lat: lats[i], lon: lons[i] });
  }
  return {
    id: get('id'),
    t0: get('timeutc') ?? get('t0') ?? get('net'),
    t0Precision: get('t0precision'),
    site: get('site'),
    pad: { name: get('pad'), lat: get('padlat'), lon: get('padlon') },
    padAssumed: /^(yes|true|1)$/i.test(get('padassumed') ?? ''),
    vehicle: get('vehicle'),
    name: get('name'),
    provider: get('provider'),
    status: get('status'),
    ...(get('t0note') ? { t0Note: get('t0note') } : {}),
    landings,
  };
}

/**
 * Read an uploaded launch list in the browser (never sent anywhere: D8). Three formats:
 *  - 'csv': our CSV (the columns of toCsv; time_utc and site are required), comma or tab;
 *  - 'json': an array of launches in the schema, or {launches: [...]};
 *  - 'spreadsheet': columns "Date & time", "Mission", "Provider", "Result", "Launch site",
 *    "Rocket" (comma or tab), times like "29 Nov, 8:47am MST" in local time, usually with no
 *    year: `year` is used (rows that would fall after `now` go in the year before), defaulting
 *    to the current year, and needsYear is set so the page can ask. Sites are names; rows
 *    from other sites are skipped.
 * Each row is matched to a known launch (same id, or same site within toleranceSec): a
 * matched row gets its pad and landings when it lacks them, and matchedId. An unmatched row
 * without a pad gets the site's main pad (padAssumed). Every row gets source 'upload' and
 * row = its line in the file (JSON: its position, from 1).
 * @param {string} text
 * @param {{filename?: string, year?: number|string, known?: Launch[], toleranceSec?: number, now?: Date}} [opts]
 * @returns {{format: 'csv'|'json'|'spreadsheet'|null, launches: Launch[],
 *   errors: {row: number, message: string}[], skipped: {row: number, message: string}[],
 *   needsYear: boolean, year: number|null}}
 */
export function parseUpload(text, opts = {}) {
  const { filename = '', known = [], toleranceSec = 120, now = new Date() } = opts;
  const yearGiven = opts.year !== undefined && opts.year !== null && String(opts.year).trim() !== '';
  const year = yearGiven ? Number(opts.year) : now.getUTCFullYear();
  // The latest a launch can be: today (one day of slack for time zones), or the end of `year`.
  const latestMs = Math.min(now.getTime() + 86400000, Date.UTC(year + 1, 0, 1) + 86400000);
  const result = { format: null, launches: [], errors: [], skipped: [], needsYear: false, year: null };
  const body = String(text ?? '').replace(/^﻿/, '');
  if (!body.trim()) {
    result.errors.push({ row: 0, message: 'The file is empty.' });
    return result;
  }

  // Raw rows: {row, obj} or {row, error} or {row, skip}.
  const raw = [];
  const trimmed = body.trim();
  if (/\.json$/i.test(filename) || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    result.format = 'json';
    let data;
    try {
      data = JSON.parse(trimmed);
    } catch (e) {
      result.errors.push({ row: 0, message: `Not valid JSON: ${e.message}` });
      return result;
    }
    const list = Array.isArray(data) ? data : data?.launches;
    if (!Array.isArray(list)) {
      result.errors.push({ row: 0, message: 'JSON must be a list of launches, or {"launches": [...]}.' });
      return result;
    }
    list.forEach((obj, i) => raw.push({ row: i + 1, obj }));
  } else {
    const firstLine = trimmed.split(/\r?\n/, 1)[0];
    const tabs = (firstLine.match(/\t/g) || []).length;
    const commas = (firstLine.match(/,/g) || []).length;
    const records = parseDelimited(body, tabs > 0 && tabs >= commas ? '\t' : ',');
    const header = records.shift();
    const keys = header.cells.map(headerKey);
    const col = (k) => keys.indexOf(k);
    const getter = (cells) => (k) => {
      const i = col(k);
      return i < 0 ? undefined : strOrNull(cells[i]) ?? undefined;
    };
    if (col('timeutc') >= 0 || col('t0') >= 0) {
      result.format = 'csv';
      if (col('site') < 0) {
        result.errors.push({ row: header.line, message: 'The header has no "site" column.' });
        return result;
      }
      for (const r of records) raw.push({ row: r.line, obj: fromOurCsv(getter(r.cells)) });
    } else if ((col('datetime') >= 0 || col('dateandtime') >= 0) && col('launchsite') >= 0) {
      result.format = 'spreadsheet';
      for (const r of records) {
        const get = getter(r.cells);
        const siteText = get('launchsite');
        const found = siteFromText(siteText);
        if (!siteText) { raw.push({ row: r.line, error: 'no launch site' }); continue; }
        if (!found) {
          raw.push({ row: r.line, skip: `"${siteText}" is not Vandenberg or the Cape` });
          continue;
        }
        let when;
        try {
          const text = get('datetime') ?? get('dateandtime');
          when = parseLocalTime(text, year);
          // No year in the text: the row goes in `year` (the year of the newest launch), or
          // the year before if that would put it after today (a list across New Year).
          if (!when.hasYear && Date.parse(when.t0) > latestMs) when = parseLocalTime(text, year - 1);
        } catch (e) {
          raw.push({ row: r.line, error: e.message });
          continue;
        }
        if (!when.hasYear) result.needsYear = true;
        // The pad named in the site text, if any ("SLC-4E, Vandenberg SFB").
        const padInText = siteText.match(/\b(S?LC)[\s-]?(\d+[A-Z]?)\b/i);
        const padName = padInText ? padCode(`${padInText[1]}-${padInText[2]}`) : null;
        raw.push({
          row: r.line,
          obj: {
            t0: when.t0,
            t0Precision: when.precision,
            site: found.site,
            pad: padName && PADS[padName]?.site === found.site ? padName : null,
            location: found.location,
            name: get('mission'),
            provider: get('provider'),
            status: get('result'),
            vehicle: get('rocket'),
          },
        });
      }
      if (result.needsYear) result.year = year;
    } else {
      result.errors.push({
        row: header.line,
        message: 'Unrecognized columns. Use the template (time_utc, site, pad, …), JSON, ' +
          'or a spreadsheet with "Date & time", "Mission", "Provider", "Result", "Launch site" and "Rocket".',
      });
      return result;
    }
  }

  for (const r of raw) {
    if (r.error) { result.errors.push({ row: r.row, message: r.error }); continue; }
    if (r.skip) { result.skipped.push({ row: r.row, message: r.skip }); continue; }
    try {
      result.launches.push(resolveUpload(r.obj, r.row, known, toleranceSec));
    } catch (e) {
      const msg = e.message;
      if (/is not Vandenberg or the Cape/.test(msg)) result.skipped.push({ row: r.row, message: msg });
      else result.errors.push({ row: r.row, message: msg });
    }
  }
  return result;
}

/** One uploaded row -> a Launch: normalize, match to a known launch, fill pad and landings. */
function resolveUpload(obj, row, known, toleranceSec) {
  const src = { ...obj, row, source: 'upload' };
  delete src.sample; // an uploaded row is never itself a sample; matching links it to one
  delete src.matchedId;
  const hadPad = hasPad(src);
  const hadLandings = Array.isArray(src.landings) && src.landings.length > 0;
  // A site name that is a location (Kennedy Space Center) picks that location's main pad.
  if (!hadPad && src.location == null) {
    const f = siteFromText(src.site);
    if (f) src.location = f.location;
  }
  const site = SITES[src.site] ? src.site : siteFromText(src.site)?.site;
  if (!hadPad && site && src.location != null) {
    const main = SITES[site].mainPads?.[src.location] ?? SITES[site].mainPad;
    src.pad = { ...main };
  }
  delete src.location;
  const launch = normalizeLaunch(src, { source: 'upload' });
  launch.source = 'upload';
  if (!hadPad) launch.padAssumed = true;

  const m = matchLaunch(launch, known, toleranceSec);
  if (m) {
    const k = m.launch;
    launch.matchedId = k.id;
    const filled = [];
    if (!hadPad || launch.padAssumed) {
      launch.pad = { ...k.pad };
      delete launch.padAssumed;
      if (k.padAssumed) launch.padAssumed = true;
      filled.push('pad');
    }
    if (!hadLandings) {
      launch.landings = (k.landings ?? []).map((l) => ({ ...l }));
      filled.push('landings');
    }
    if (!launch.vehicle && k.vehicle) launch.vehicle = k.vehicle;
    if (!launch.provider && k.provider) launch.provider = k.provider;
    const dt = Math.round(m.dtSec);
    const when = dt === 0 ? 'same liftoff time'
      : `this row's time is ${Math.abs(dt)} s ${dt > 0 ? 'later' : 'earlier'}`;
    launch.landingNote = filled.length
      ? `${filled.join(' and ').replace(/^p/, 'P').replace(/^l/, 'L')} from the matching launch in our list: ${k.name} (${when}).`
      : `Matches ${k.name} in our list (${when}).`;
  } else if (launch.padAssumed) {
    launch.landingNote = `No launch in our list within ${Math.round(toleranceSec / 60)} min: ` +
      `the pad is assumed to be ${launch.pad.name}, the site's main pad, and the landings are unknown.`;
  }
  return launch;
}

function hasPad(obj) {
  const p = obj.pad;
  if (!p) return false;
  if (typeof p === 'string') return p.trim() !== '' && (PADS[padCode(p)] !== undefined || (numOrNull(obj.pad_lat) !== null && numOrNull(obj.pad_lon) !== null));
  const name = strOrNull(p.name ?? p.code);
  const hasXY = numOrNull(p.lat ?? p.latitude) !== null && numOrNull(p.lon ?? p.longitude) !== null;
  return hasXY || (name !== null && PADS[padCode(name)] !== undefined);
}

// ------------------------------------------------------------------------------ export

/** Columns of our CSV (toCsv writes them all; parseUpload needs only time_utc and site). */
export const CSV_COLUMNS = ['time_utc', 'site', 'pad', 'pad_lat', 'pad_lon', 'vehicle', 'name',
  'landing_types', 'landing_locations', 'landing_times', 'landing_lats', 'landing_lons',
  'id', 'provider', 't0_precision', 'status', 'pad_assumed', 'source', 't0_note', 'credit'];

/**
 * GCAT, the launch log behind our older launches (decision D10): the citation its author
 * asks for, the release we read and its license (planning/launch-sources.md, 2026-11-30).
 */
export const GCAT_CREDIT = Object.freeze({
  short: 'GCAT release 1.8.9 (J. McDowell, planet4589.org/space/gcat), CC BY 4.0',
  citation: 'McDowell, Jonathan C., 2020. General Catalog of Artificial Space Objects, Release 1.8.9, '
    + 'https://planet4589.org/space/gcat',
  license: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)',
  precision: 'GCAT times are first motion; where t0_precision is MIN, GCAT gives only the minute '
    + '(the liftoff is somewhere inside it).',
  changes: 'Changed by RocketRumble: sites, pads and landings put in our schema; where a launch has a '
    + 't0Note, T0 was refined from seismic records as it says.',
});

const LL2_CREDIT = 'Launch Library 2, The Space Devs (https://thespacedevs.com/llapi): launch times, pads and landings.';

/** True when a launch's time or record comes from GCAT. */
function fromGcat(l) {
  return l.source === 'gcat' || (Array.isArray(l.credits) && l.credits.includes('gcat'));
}

/** True when a launch's record comes from Launch Library 2. */
function fromLl2(l) {
  return l.source === 'll2' || (Array.isArray(l.credits) && l.credits.includes('ll2'));
}

/** One CSV row's credit cell. */
function rowCredit(l) {
  const bits = [];
  if (fromGcat(l)) bits.push(`Liftoff from ${GCAT_CREDIT.short}${l.t0Precision === 'MIN' ? `, given to the minute${l.t0Note ? ' (see t0_note)' : ''}` : ''}`);
  if (fromLl2(l)) bits.push('Launch Library 2 (The Space Devs)');
  if (l.source === 'upload') bits.push('your own list');
  return bits.join('; ');
}

/**
 * The credits an export of these launches must carry (decisions D2 and D10; R4 P-12): Launch
 * Library 2 whenever one of its launches is in; GCAT's citation, license, time precision and
 * our changes whenever a GCAT launch is in; a line for uploaded rows.
 * @param {Launch[]} launches
 * @returns {string[]}
 */
export function exportCredits(launches) {
  const out = [];
  if (launches.some(fromLl2)) out.push(LL2_CREDIT);
  if (launches.some(fromGcat)) {
    out.push(`Launches with source gcat (or gcat among their credits): ${GCAT_CREDIT.citation}. `
      + `License: ${GCAT_CREDIT.license}. ${GCAT_CREDIT.precision} ${GCAT_CREDIT.changes}`);
  }
  if (launches.some((l) => l.source === 'upload')) out.push('Rows with source upload come from the reader\'s own list.');
  return out;
}

const csvField = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const join = (ls, f) => (ls.length ? ls.map((l) => f(l) ?? '').join(';') : '');

/** Our CSV text (header + one line per launch, "\n" line ends). */
export function toCsv(launches) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const l of launches) {
    const ls = l.landings ?? [];
    lines.push([
      l.t0, l.site, l.pad?.name, l.pad?.lat, l.pad?.lon, l.vehicle, l.name,
      join(ls, (x) => x.type), join(ls, (x) => x.zone), join(ls, (x) => x.time),
      join(ls, (x) => x.lat), join(ls, (x) => x.lon),
      l.id, l.provider, l.t0Precision, l.status, l.padAssumed ? 'yes' : '', l.source, l.t0Note, rowCredit(l),
    ].map(csvField).join(','));
  }
  return lines.join('\n') + '\n';
}

/** A launch for export or the address: schema fields and notes; not row, blurb or title. */
function exportable(l, keepCredits = true) {
  const out = {};
  for (const k of ['id', 'name', 't0', 't0Precision', 'site', 'pad', 'vehicle', 'provider', 'landings', 'source',
    'status', 't0Note', 'landingNote', 'sample', 'padAssumed', 'matchedId']) {
    if (l[k] !== undefined) out[k] = l[k];
  }
  if (keepCredits && l.credits !== undefined) out.credits = l.credits;
  return out;
}

/**
 * JSON text {...extra, credits, launches: [...]}, read back by parseUpload. `credits` is
 * extra.credits followed by exportCredits(launches) (duplicates dropped), so a GCAT launch
 * always travels with its citation, license and time precision.
 */
export function toJson(launches, extra = {}) {
  const credits = [...new Set([...(Array.isArray(extra.credits) ? extra.credits : []), ...exportCredits(launches)])];
  return JSON.stringify({ ...extra, credits, launches: launches.map((l) => exportable(l)) }, null, 1) + '\n';
}

// ------------------------------------------------------------------- the built list's age

/**
 * Days after which the built launch list counts as stale. The Pages build refreshes it every
 * day (decision D8), so three days means about three builds in a row failed to.
 */
export const STALE_AFTER_DAYS = 3;

/**
 * How current and complete the built launch list is (R4 P-11), from the provenance that
 * tools/launches/fetch-recent.mjs writes into recent.json. Pure: the Launch List shows
 * `problems` as a warning, and the build prints `summary` in its Actions log.
 * @param {object|null} prov recent.json's provenance
 * @param {number} [nowMs]
 * @param {{staleDays?: number}} [opt]
 * @returns {{fetched:string|null, ageDays:number|null, server:string|null, count:number|null,
 *   stale:boolean, partial:boolean, dev:boolean, problems:string[], summary:string}}
 *   ageDays to 0.1 day; problems: sentences for the reader (empty when the list is fresh,
 *   complete and from the main server)
 */
export function listFreshness(prov, nowMs = Date.now(), { staleDays = STALE_AFTER_DAYS } = {}) {
  const fetchedMs = Date.parse(prov?.fetched ?? '');
  const fetched = Number.isFinite(fetchedMs) ? new Date(fetchedMs).toISOString().replace(/\.\d+Z$/, 'Z') : null;
  const ageDays = fetched ? Math.max(0, Math.floor(((nowMs - fetchedMs) / 86400000) * 10) / 10) : null;
  const server = prov?.server ?? null;
  const count = Number.isFinite(prov?.count) ? prov.count : null;
  const gaps = Array.isArray(prov?.gaps) ? prov.gaps : [];
  const dev = server === 'dev';
  const stale = ageDays === null || ageDays > staleDays;
  const partial = gaps.length > 0 || prov?.truncated === true || prov?.complete === false;
  const day = (x) => String(x).slice(0, 10);
  const spans = gaps.map((g) => `${day(g.from)} to ${day(g.to)}`);
  const problems = [];
  if (!fetched) problems.push('The launch list has no fetch date, so its age is unknown: recent launches may be missing.');
  else if (stale) {
    problems.push(`The launch list is ${Math.floor(ageDays)} days old (fetched ${day(fetched)}): launches since then `
      + 'are missing. The site is rebuilt every day, so its updates from Launch Library 2 have been failing.');
  }
  if (spans.length) {
    problems.push(`Launches from ${spans.join(' and from ')} may be missing: Launch Library 2 did not answer in full `
      + 'when this list was built.');
  } else if (partial) {
    problems.push('Launch Library 2 did not answer in full when this list was built: some older launches may be missing.');
  }
  if (dev) {
    problems.push('This list came from the Launch Library 2 development server, which lags the main one by days: '
      + 'the newest launches may be missing.');
  }
  const summary = [
    `${count ?? '?'} launches`,
    prov?.first && prov?.last ? `${day(prov.first)} to ${day(prov.last)}` : null,
    fetched ? `fetched ${fetched.replace('T', ' ').replace('Z', ' UTC')} (${ageDays} days old)` : 'no fetch date',
    server ? `from ${server}` : null,
    partial ? `PARTIAL${spans.length ? ` (may be missing: ${spans.join(', ')})` : ''}` : 'complete',
    stale ? 'STALE' : null,
  ].filter(Boolean).join(', ');
  return { fetched, ageDays, server, count, stale, partial, dev, problems, summary };
}

const toB64url = (s) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

/**
 * The value for the Explorer's address ../launch-explorer/#launch=<value>: the launch as
 * JSON in base64url (the part after # never reaches a server: D8).
 */
export function encodeLaunchHash(launch) {
  return toB64url(JSON.stringify({ v: 1, ...exportable(launch, false) }));
}

/**
 * The launch in an Explorer address. Accepts the value, "launch=<value>" or "#launch=<value>"
 * (a whole location.hash). Throws an Error with a short message when it cannot be read.
 * @returns {Launch}
 */
export function decodeLaunchHash(value) {
  let v = String(value ?? '').replace(/^#/, '');
  const m = v.match(/(?:^|&)launch=([^&]*)/);
  if (m) v = m[1];
  v = decodeURIComponent(v);
  if (!v) throw new Error('The address holds no launch.');
  let obj;
  try {
    obj = JSON.parse(fromB64url(v));
  } catch {
    throw new Error('The launch in the address cannot be read (was the link cut short?).');
  }
  delete obj.v;
  return normalizeLaunch(obj, { source: obj.source ?? 'upload' });
}

/**
 * Where a launch opens in the Explorer, relative to ../launch-explorer/:
 * "?sample=<slug>" for a sample, "?launch=<id>" for a launch in our list (an uploaded row
 * matched to one opens that one), otherwise "#launch=<value>".
 * @param {Launch} launch
 * @param {Launch[]} [known]  the list's known launches (to follow matchedId)
 */
export function explorerHref(launch, known = []) {
  if (launch.source !== 'upload') {
    if (launch.sample) return `?sample=${encodeURIComponent(launch.sample)}`;
    if (launch.id && !String(launch.id).startsWith('upload:')) return `?launch=${encodeURIComponent(launch.id)}`;
  } else if (launch.matchedId) {
    const k = known.find((x) => x.id === launch.matchedId && x.source !== 'upload');
    if (k) return explorerHref(k);
  }
  return `#launch=${encodeLaunchHash(launch)}`;
}
