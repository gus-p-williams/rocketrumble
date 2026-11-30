// FDSN web services: which data center serves a network, and parsers and request builders
// for the station and dataselect services. Pure functions (strings in, plain objects out),
// so they run in node tests.
//
// Routing (decision D2): SCEDC serves network CI; NCEDC serves BK, NC, PG and CE; EarthScope
// serves the rest. Network AM (Raspberry Shake) is refused (decision D5).
import { gapFraction } from './signal.js';

/**
 * @typedef {Object} DataCenter
 * @property {string} id    'SCEDC' | 'NCEDC' | 'EarthScope'
 * @property {string} name  shown in messages, e.g. "SCEDC could not be reached"
 * @property {string} base  FDSN root; services are <base>/station/1/query and
 *                          <base>/dataselect/1/query
 */

/** The three FDSN data centers the apps use. */
export const DATA_CENTERS = Object.freeze({
  SCEDC: Object.freeze({ id: 'SCEDC', name: 'SCEDC', base: 'https://service.scedc.caltech.edu/fdsnws' }),
  NCEDC: Object.freeze({ id: 'NCEDC', name: 'NCEDC', base: 'https://service.ncedc.org/fdsnws' }),
  EarthScope: Object.freeze({ id: 'EarthScope', name: 'EarthScope', base: 'https://service.earthscope.org/fdsnws' }),
});

const NCEDC_NETS = new Set(['BK', 'NC', 'PG', 'CE']);

/**
 * The data center that serves a network's waveforms and metadata.
 * @param {string} net network code, e.g. "CI"
 * @returns {DataCenter}
 * @throws for network AM, which the apps never use (decision D5)
 */
export function dataCenterFor(net) {
  const code = String(net || '').toUpperCase();
  if (code === 'AM') throw new Error('Network AM is not used by these apps (decision D5).');
  if (code === 'CI') return DATA_CENTERS.SCEDC;
  if (NCEDC_NETS.has(code)) return DATA_CENTERS.NCEDC;
  return DATA_CENTERS.EarthScope;
}

/**
 * @typedef {Object} StationChannel
 * @property {string} loc
 * @property {string} cha
 * @property {number} sampleRate
 * @property {number} [depthM]       sensor depth below the surface, m (a borehole sensor is deep)
 * @property {number} [azimuth]      degrees clockwise from north that a positive count moves
 * @property {number} [dip]          degrees down from horizontal (-90 = vertical, up is positive)
 * @property {number} [sensitivity]  counts per unit (see units), at sensitivityFreq
 * @property {number} [sensitivityFreq] Hz
 * @property {string} [units]        upper case: "M/S" (velocity), "M", "M/S**2", "PA" (pressure), ...
 * @property {string} [sensor]       instrument description
 */

/**
 * @typedef {Object} Station
 * @property {string} net
 * @property {string} sta
 * @property {number} lat
 * @property {number} lon
 * @property {number} elevM
 * @property {StationChannel[]} channels
 */

/** ISO time without the trailing "Z", as FDSN services expect. */
export function fdsnTime(ms) {
  return new Date(ms).toISOString().replace('Z', '');
}

/**
 * FDSN station service, format=text, level=channel -> Station[]
 *
 * Columns: Network | Station | Location | Channel | Latitude | Longitude |
 * Elevation | Depth | Azimuth | Dip | SensorDescription | Scale | ScaleFreq |
 * ScaleUnits | SampleRate | StartTime | EndTime. "Scale" is the overall
 * sensitivity: how many counts the digitizer records per unit of the measured
 * quantity (m/s of ground velocity, Pa of air pressure, ...) at ScaleFreq.
 */
export function parseStationText(text) {
  const byKey = new Map();
  const num = (s) => (s === undefined || s.trim() === '' ? undefined : Number(s));
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const f = line.split('|');
    if (f.length < 15) continue;
    const [net, sta, loc, cha, lat, lon, elev] = f.map((s) => s.trim());
    const key = `${net}.${sta}`;
    if (!byKey.has(key)) {
      byKey.set(key, { net, sta, lat: Number(lat), lon: Number(lon), elevM: Number(elev),
        channels: [] });
    }
    byKey.get(key).channels.push({
      loc, cha, sampleRate: Number(f[14]), depthM: num(f[7]),
      azimuth: num(f[8]), dip: num(f[9]), sensor: f[10]?.trim() || undefined,
      sensitivity: num(f[11]), sensitivityFreq: num(f[12]),
      units: f[13]?.trim().toUpperCase() || undefined,
    });
  }
  return [...byKey.values()];
}

/** "NET.STA.LOC.CHA" (LOC may be empty: "CI.LOC..HHZ"). */
export const channelKey = (x) => `${x.net}.${x.sta}.${x.loc ?? ''}.${x.cha}`;

/**
 * Does a channel or trace `x` answer a request? Location '*' matches any location; '' and
 * '--' both mean the empty location.
 * @param {{net:string, sta:string, loc?:string, cha:string}} req
 * @param {{net:string, sta:string, loc?:string, cha:string}} x
 */
export function matchesRequest(req, x) {
  const loc = (l) => (l === '--' ? '' : (l ?? ''));
  return req.net === x.net && req.sta === x.sta && req.cha === x.cha &&
    (req.loc === '*' || loc(req.loc) === loc(x.loc));
}

/**
 * Sort rank of a location code when a request says '*' and several match: '00' first, then
 * '' (empty), then the rest in alphabetical order. Use as a tie-breaker.
 */
export function compareLocations(a, b) {
  const rank = (l) => (l === '00' ? 0 : l === '' ? 1 : 2);
  return rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0);
}

/**
 * Answer channel requests from a set of traces (all cut to the same window).
 * Each request gets at most one trace: the one with its location, or for location '*' the
 * one with the most samples (ties: compareLocations). A trace with no data at all (only NaN)
 * does not count. Each trace returned gets gapFraction (share of NaN).
 * @param {Array<{net:string, sta:string, loc:string, cha:string}>} requests
 * @param {import('./signal.js').Trace[]} traces
 * @returns {Array<import('./signal.js').Trace|null>} one per request, in the same order
 *   (null: no data for it)
 */
export function chooseTraces(requests, traces) {
  const usable = traces.map((t) => {
    const gaps = gapFraction(t.data);
    return { t, gaps, good: Math.round(t.data.length * (1 - gaps)) };
  }).filter((x) => x.good > 0);
  return requests.map((req) => {
    const hits = usable.filter((x) => matchesRequest(req, x.t))
      .sort((a, b) => b.good - a.good || compareLocations(a.t.loc, b.t.loc));
    return hits.length ? { ...hits[0].t, gapFraction: hits[0].gaps } : null;
  });
}

/**
 * Body for an FDSN dataselect POST request (one line per channel). An empty location
 * becomes "--"; wildcards such as "*" pass through.
 * @param {Array<{net:string, sta:string, loc:string, cha:string}>} reqs
 */
export function dataselectPostBody(reqs, startMs, endMs) {
  const t0 = fdsnTime(startMs);
  const t1 = fdsnTime(endMs);
  return reqs.map((r) => `${r.net} ${r.sta} ${r.loc || '--'} ${r.cha} ${t0} ${t1}`).join('\n') + '\n';
}
