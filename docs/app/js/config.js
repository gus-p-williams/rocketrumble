// Project-wide settings for the RocketRumble apps: stations near each launch site, the bands,
// sound speeds and windows of the Launch Explorer, and the credits every data page shows.
//
// Stations and their dates come from the Stage 0 inventory (planning/sensors.md,
// tools/stage0/data/inventory.json); the defaults are those of planning/stage0-report.md
// section 6. Network AM is never used (decision D5).

/**
 * Seismic networks we use, with their DOIs (FDSN network registry, checked 2026-11-30) and
 * the data center that serves their waveforms (decision D2).
 */
export const NETWORKS = {
  CI: { name: 'Southern California Seismic Network', doi: '10.7914/SN/CI', center: 'SCEDC (Caltech)' },
  BK: { name: 'Berkeley Digital Seismograph Network', doi: '10.7932/BDSN', center: 'NCEDC (Berkeley)' },
  NC: { name: 'USGS Northern California Seismic Network', doi: '10.7914/SN/NC', center: 'NCEDC (Berkeley)' },
  PG: { name: 'Central Coast Seismic Network, PG&E', doi: null, center: 'NCEDC (Berkeley)' },
  SB: { name: 'UC Santa Barbara Engineering Seismology Network', doi: '10.7914/SN/SB', center: 'EarthScope' },
  IU: { name: 'Global Seismograph Network (GSN, IRIS/USGS)', doi: '10.7914/SN/IU', center: 'EarthScope' },
  N4: { name: 'Central and Eastern US Network', doi: '10.7914/SN/N4', center: 'EarthScope' },
  '1R': { name: 'Seismo Acoustic Study of Rocket Launches from Kennedy Space Center (2016 to 2023)',
    doi: '10.7914/SN/1R_2018', center: 'EarthScope' },
};

/**
 * DOIs of the data centers themselves (each resolves to its center, checked 2026-12-02). A
 * network with no DOI of its own is cited by name, its FDSN registry entry and the DOI of
 * the center that serves it (creditItems; R4 P-13).
 */
export const CENTER_DOIS = {
  'SCEDC (Caltech)': '10.7909/C3WD3xH1',
  'NCEDC (Berkeley)': '10.7932/NCEDC',
};

/** Credits for the launch data and the map (decisions D2, D8, D10). */
export const CREDITS = {
  ll2: { text: 'Launch times, pads and booster landings: The Space Devs, Launch Library 2.',
    url: 'https://thespacedevs.com/llapi' },
  gcat: { text: 'Launch time from GCAT (J. McDowell, planet4589.org/space/gcat), CC-BY 4.0.',
    url: 'https://planet4589.org/space/gcat/' },
  osm: { text: 'Map tiles and map data © OpenStreetMap contributors (the tiles load from tile.openstreetmap.org, outside this site).',
    url: 'https://www.openstreetmap.org/copyright' },
};

/**
 * Credit items for showCredits() (ui/page.js): each network shown (with its DOI), then the
 * launch-data sources (the launch's `credits`, or LL2), then the map.
 * @param {string[]} nets network codes shown on the page
 * @param {string[]} [launchCredits] e.g. ['gcat', 'll2']
 */
export function creditItems(nets, launchCredits = ['ll2']) {
  const items = [];
  for (const code of [...new Set(nets)].sort()) {
    const n = NETWORKS[code];
    if (!n) {
      // A network typed in by hand (Station Day Viewer): point to its entry in the FDSN
      // registry, which gives its name, operator and DOI.
      items.push({ text: `Network ${code}: its name, operator and DOI are in the FDSN network registry.`,
        url: `https://www.fdsn.org/networks/detail/${encodeURIComponent(code)}/` });
      continue;
    }
    if (n.doi) {
      items.push({ text: `${code}: ${n.name}, via ${n.center}.`, doi: n.doi });
      continue;
    }
    // No DOI registered for the network (PG, checked 2026-12-02): cite it by name, with its
    // FDSN registry entry and the DOI of the data center that serves it (R4 P-13).
    const centerDoi = CENTER_DOIS[n.center];
    items.push({
      text: `${code}: ${n.name}, via ${n.center} (the network has no DOI${centerDoi ? '; the data center\'s' : ''}).`,
      doi: centerDoi,
      url: `https://www.fdsn.org/networks/detail/${encodeURIComponent(code)}/`,
    });
  }
  for (const k of launchCredits) if (CREDITS[k]) items.push(CREDITS[k]);
  items.push(CREDITS.osm);
  return items;
}

/**
 * The networks' credits as one line of text, for a file a reader saves (the Day Viewer's
 * marks CSV): "CI: Southern California Seismic Network, via SCEDC (Caltech). doi:10.7914/SN/CI".
 * @param {string[]} nets network codes
 */
export function dataCredit(nets) {
  return creditItems(nets, []).filter((it) => it !== CREDITS.osm)
    .map((it) => [it.text, it.doi ? `doi:${it.doi}` : '', !it.doi && it.url ? it.url : ''].filter(Boolean).join(' '))
    .join(' ');
}

// Station candidates for the Launch Explorer. One entry per channel; `epochs` gives the
// location code in use over a span of dates (end null: still running). `def`: shown by
// default. `kind`: 'pressure' (infrasound microphone or microbarometer) or 'seismic'
// (vertical velocity). Coordinates are from the station services.
const ch = (net, sta, cha, kind, lat, lon, epochs, extra = {}) =>
  ({ net, sta, cha, kind, lat, lon, epochs, ...extra });
const ep = (loc, start, end = null) => ({ loc, start, end });

/** Vandenberg SFB: many seismic stations, one infrasound sensor (SB.CPSLO, 75 km). */
const VANDENBERG = [
  ch('CI', 'GATR', 'HHZ', 'seismic', 34.55266, -120.50235, [ep('', '2008-07-02')], { def: true }),
  ch('CI', 'LOC', 'HHZ', 'seismic', 34.690735, -120.446901, [ep('', '2014-06-19')], { def: true }),
  ch('SB', 'VAFB2', 'HHZ', 'seismic', 34.8449, -120.5831, [ep('01', '2020-12-18')], { def: true }),
  ch('SB', 'VAFB1', 'HHZ', 'seismic', 34.8579, -120.5986, [ep('01', '2020-12-18')]),
  ch('CI', 'LCP', 'HHZ', 'seismic', 34.73551, -120.27996, [ep('', '2001-11-14')], { def: true }),
  ch('CI', 'NJQ', 'HHZ', 'seismic', 34.53412, -120.17737, [ep('', '2001-11-20')], { def: true }),
  ch('BK', 'PABC', 'HHZ', 'seismic', 35.15879, -120.64003, [ep('00', '2021-08-12')], { def: true }),
  ch('SB', 'CPSLO', 'HDF', 'pressure', 35.3021, -120.6672, [ep('00', '2020-01-24')], { def: true }),
  ch('SB', 'CPSLO', 'HHZ', 'seismic', 35.302109, -120.66716, [ep('01', '2017-09-01')], { def: true }),
  ch('NC', 'PTQ', 'EHZ', 'seismic', 34.581875, -120.573975, [ep('', '1981-10-14', '2025-04-17')],
    { note: '1 Hz geophone (L-4C): weak below 1 Hz' }),
  ch('NC', 'PML', 'EHZ', 'seismic', 34.894722, -120.609268, [ep('02', '1986-12-18', '2025-04-17')],
    { note: '1 Hz geophone (L-4C): weak below 1 Hz' }),
  ch('CI', 'SQC', 'HHZ', 'seismic', 34.866469, -120.294393, [ep('', '2022-07-21')]),
  ch('CI', 'SMW', 'HHZ', 'seismic', 35.01108, -120.40997, [ep('', '2008-12-09')]),
  ch('CI', 'BUE', 'HHZ', 'seismic', 34.612987, -120.196793, [ep('', '2022-06-01')]),
  ch('CI', 'RSI', 'HHZ', 'seismic', 34.85191, -120.20868, [ep('', '2017-05-02')]),
  ch('CI', 'GFS', 'HHZ', 'seismic', 34.476604, -120.214358, [ep('', '2022-06-23')]),
  ch('NC', 'PBIB', 'EHZ', 'seismic', 35.161415, -120.475174, [ep('', '2012-06-18', '2020-10-01'), ep('01', '2020-11-20')],
    { note: '1 Hz geophone (L-4C): weak below 1 Hz' }),
  ch('CI', 'SYN', 'HHZ', 'seismic', 34.60723, -120.0696, [ep('', '2014-08-05')]),
  ch('SB', 'DBR1', 'HHZ', 'seismic', 35.1877, -120.8113, [ep('01', '2018-12-06')]),
  ch('CI', 'MAN', 'HHZ', 'seismic', 34.8937, -120.08073, [ep('', '2022-10-28')]),
  ch('CI', 'FIG', 'HHZ', 'seismic', 34.72832, -119.98803, [ep('', '2001-02-02')]),
  ch('CI', 'SYP', 'HHZ', 'seismic', 34.52775, -119.97834, [ep('', '2001-06-14')]),
];

/**
 * Cape Canaveral and Kennedy Space Center: no open seismometer near the pads today, so
 * pressure first (IU.DWPF 98 km, N4.060A 176 km, N4.656A 206 km). In 2018 to 2021 network 1R
 * had seismometers 1 to 11 km from the pads.
 */
const CAPE = [
  ch('IU', 'DWPF', 'BDF', 'pressure', 28.1103, -81.4327, [ep('32', '2018-12-08')], { def: true }),
  ch('IU', 'DWPF', 'BHZ', 'seismic', 28.1103, -81.4327, [ep('00', '1999-04-28')],
    { note: 'borehole sensor, 162 m deep: barely feels the air waves' }),
  ch('N4', '060A', 'BDF', 'pressure', 27.0361, -80.3618, [ep('EP', '2014-02-04', '2019-03-14'), ep('32', '2019-03-14')], { def: true }),
  ch('N4', '060A', 'HHZ', 'seismic', 27.0361, -80.3618, [ep('', '2014-02-04', '2019-03-14'), ep('00', '2019-03-14')], { def: true }),
  ch('N4', '656A', 'BDF', 'pressure', 29.3689, -82.5348, [ep('EP', '2013-12-20', '2019-03-11'), ep('32', '2019-03-11')], { def: true }),
  ch('N4', '656A', 'HHZ', 'seismic', 29.3689, -82.5348, [ep('', '2013-12-20', '2019-03-11'), ep('00', '2019-03-11')], { def: true }),
  ch('1R', 'BHP1', 'EHZ', 'seismic', 28.573462, -80.572349, [ep('00', '2018-08-10', '2020-01-31')], { def: true, note: '2 Hz geophone: weak below 2 Hz' }),
  ch('1R', 'BHP2', 'EHZ', 'seismic', 28.574257, -80.572877, [ep('00', '2018-10-16', '2021-02-06')], { def: true, note: '2 Hz geophone: weak below 2 Hz' }),
  ch('1R', 'BHP3', 'EHZ', 'seismic', 28.573795, -80.572479, [ep('00', '2018-10-16', '2019-02-05')], { def: true, note: '2 Hz geophone: weak below 2 Hz' }),
  ch('1R', 'BHP4', 'EHZ', 'seismic', 28.5738, -80.572463, [ep('00', '2018-10-16', '2021-02-06')], { def: true, note: '2 Hz geophone: weak below 2 Hz' }),
  ch('1R', 'BHP6', 'EHZ', 'seismic', 28.573281, -80.572152, [ep('00', '2018-10-16', '2021-02-28')], { def: true, note: '2 Hz geophone: weak below 2 Hz' }),
  ch('1R', 'FIREP', 'EHZ', 'seismic', 28.550034, -80.618477, [ep('00', '2019-02-13', '2021-02-06')], { def: true, note: '2 Hz geophone: weak below 2 Hz' }),
  ch('1R', 'TANKP', 'EHZ', 'seismic', 28.516966, -80.636707, [ep('00', '2019-02-13', '2021-02-06')], { def: true, note: '2 Hz geophone: weak below 2 Hz' }),
];

export const STATIONS = { vandenberg: VANDENBERG, cape: CAPE };

/**
 * The candidate channels of a site that were running at a time, each with the location code
 * of that date: [{net, sta, loc, cha, kind, lat, lon, def, note}].
 * @param {'vandenberg'|'cape'} site
 * @param {number} atMs
 */
export function stationsAt(site, atMs) {
  const day = new Date(atMs).toISOString().slice(0, 10);
  const out = [];
  for (const c of STATIONS[site] || []) {
    const e = c.epochs.find((x) => x.start <= day && (!x.end || day < x.end));
    if (!e) continue;
    const { epochs, ...rest } = c;
    out.push({ ...rest, loc: e.loc, def: !!c.def });
  }
  return out;
}

/** Band-pass choices. 'auto': 1–10 Hz, except 0.5–5 Hz for pressure at the Cape. */
export const BANDS = [
  { id: 'auto', label: 'Suggested (1–10 Hz; Cape pressure 0.5–5 Hz)' },
  { id: '1-10', label: '1–10 Hz', lo: 1, hi: 10 },
  { id: '0.5-5', label: '0.5–5 Hz', lo: 0.5, hi: 5 },
  { id: '0.05-1', label: '0.05–1 Hz (slow waves; ocean noise on seismometers)', lo: 0.05, hi: 1 },
];

/** The band actually used for a channel kind at a site when the choice is 'auto'. */
export function bandFor(bandId, site, kind) {
  if (bandId !== 'auto') return BANDS.find((b) => b.id === bandId);
  const id = site === 'cape' && kind === 'pressure' ? '0.5-5' : '1-10';
  return BANDS.find((b) => b.id === id);
}

/** Launch Explorer constants (planning/stage0-report.md section 6; decision D13). */
export const EXPLORER = {
  preSec: 300, // window starts 5 min before liftoff
  postSec: { vandenberg: 1200, cape: 1500 }, // and ends 20 (Vandenberg) or 25 (Cape) min after
  speeds: [0.34, 0.31, 0.28], // km/s, sound from the pad at liftoff
  boomSpeed: 0.34, // km/s
  boomLeadSec: 40, // the boom leaves the landing zone about 40 s before touchdown
  assumedLandingSec: 450, // landing time when unknown: T0 + 7.5 min, labeled "assumed"
  clip: 1.6, // traces scaled to their launch-window peak are clipped at 1.6 x that peak
};

/**
 * The Vandenberg corridor's pilot short list (planning/corridor-check.md section 5): 11
 * seismometers from the pad to Ventura County with complete data at the fall 2026 launches
 * and the LZ-4 boom at nearly every one. km: distance from SLC-4E.
 */
export const CORRIDOR_PILOT = [
  { net: 'CI', sta: 'GATR', loc: '', cha: 'HHZ', lat: 34.55266, lon: -120.50235, km: 13, note: '10 km SW of Lompoc' },
  { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ', lat: 34.690735, lon: -120.446901, km: 16, note: '6 km N of Lompoc' },
  { net: 'SB', sta: 'VAFB1', loc: '01', cha: 'HHZ', lat: 34.8579, lon: -120.5986, km: 25, note: 'north Vandenberg; 200 samples/s' },
  { net: 'CI', sta: 'NJQ', loc: '', cha: 'HHZ', lat: 34.53412, lon: -120.17737, km: 41, note: '8 km SW of Solvang' },
  { net: 'CI', sta: 'SMW', loc: '', cha: 'HHZ', lat: 35.01108, lon: -120.40997, km: 46, note: '7 km N of Santa Maria; quiet' },
  { net: 'CI', sta: 'FIG', loc: '', cha: 'HHZ', lat: 34.72832, lon: -119.98803, km: 58, note: 'Figueroa Mountain; quiet' },
  { net: 'CI', sta: 'HHL', loc: '', cha: 'HHZ', lat: 34.600796, lon: -119.748579, km: 79, note: '20 km N of Santa Barbara' },
  { net: 'CI', sta: 'CRY', loc: '', cha: 'HHZ', lat: 34.77825, lon: -119.6281, km: 92, note: '20 km S of New Cuyama; quiet' },
  { net: 'CI', sta: 'RYS', loc: '', cha: 'HHZ', lat: 34.64341, lon: -119.35224, km: 115, note: 'Ventura County, NW of Ojai; quiet' },
  { net: 'CI', sta: 'WGR', loc: '', cha: 'HHZ', lat: 34.51085, lon: -119.27407, km: 123, note: 'Ventura County, N of Ojai; the quietest there' },
  { net: 'CI', sta: 'GDF', loc: '', cha: 'HHZ', lat: 34.4793, lon: -118.91676, km: 156, note: 'Ventura County, N of Fillmore; quiet' },
].map((s) => ({ ...s, kind: 'seismic' }));

/**
 * Station Day Viewer: the station a launch opens at (the first running that day), per site.
 * Vandenberg: CI.LOC, 16 km from SLC-4E (the offline sample day). The Cape: the pressure
 * sensor at IU.DWPF, 98 km away.
 */
export const DAY_VIEWER = {
  launchStation: {
    vandenberg: ['CI.LOC.HHZ', 'CI.GATR.HHZ', 'SB.VAFB2.HHZ'],
    cape: ['IU.DWPF.BDF', 'N4.060A.BDF', 'N4.656A.BDF'],
  },
};

/**
 * The station picker's groups for a UTC day ('YYYY-MM-DD'): the Launch Explorer's defaults
 * at each site (planning/stage0-report.md section 6) with that day's location codes, then
 * the corridor pilot short list.
 * @returns {Array<{id:string, label:string, stations:Array<{net, sta, loc, cha, kind, lat, lon, note?}>}>}
 */
export function dayStationGroups(dateStr) {
  const atMs = Date.parse(`${dateStr}T12:00:00Z`);
  const defaults = (site) => stationsAt(site, atMs).filter((s) => s.def)
    .map(({ def, ...s }) => s);
  return [
    { id: 'vandenberg', label: 'Vandenberg: the Launch Explorer\'s stations', stations: defaults('vandenberg') },
    { id: 'cape', label: 'Cape: the Launch Explorer\'s stations', stations: defaults('cape') },
    { id: 'corridor', label: 'Vandenberg corridor: pilot short list (to Ventura County)', stations: CORRIDOR_PILOT.map(({ km, ...s }) => s) },
  ];
}

/**
 * The station a launch's day opens at: the first of DAY_VIEWER.launchStation[site] that was
 * running at atMs, with its location code then; null if none.
 * @param {'vandenberg'|'cape'} site
 * @param {number} atMs
 */
export function launchDayStation(site, atMs) {
  const running = stationsAt(site, atMs);
  for (const code of DAY_VIEWER.launchStation[site] ?? []) {
    const [net, sta, cha] = code.split('.');
    const s = running.find((x) => x.net === net && x.sta === sta && x.cha === cha);
    if (s) {
      const { def, ...rest } = s;
      return rest;
    }
  }
  return null;
}

/**
 * Where a pressure sensor and a seismometer sit together (the coupling panel, decision D11).
 * The location code is taken from whatever channel the launch has.
 */
export const COUPLING_PAIRS = [
  { site: 'vandenberg', station: 'SB.CPSLO', pressure: 'HDF', seismic: 'HHZ' },
  { site: 'cape', station: 'IU.DWPF', pressure: 'BDF', seismic: 'BHZ' },
  { site: 'cape', station: 'N4.060A', pressure: 'BDF', seismic: 'HHZ' },
  { site: 'cape', station: 'N4.656A', pressure: 'BDF', seismic: 'HHZ' },
];
