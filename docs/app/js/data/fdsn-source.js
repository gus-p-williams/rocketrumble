// Live data: station metadata and waveforms from the FDSN data centers (decision D2):
// SCEDC for network CI, NCEDC for BK, NC, PG and CE, EarthScope for the rest (lib/fdsn.js
// dataCenterFor). All three allow requests from any web page (CORS), so this runs entirely
// in the browser.
//
// Requests are grouped by data center: one station request and one dataselect request per
// center, all centers at once. A center that fails or is slow does not stop the others; its
// channels go to `missing` with the reason. No requested channel is ever dropped silently.
import {
  dataCenterFor, parseStationText, dataselectPostBody, fdsnTime, matchesRequest, compareLocations,
  chooseTraces, channelKey,
} from '../lib/fdsn.js';
import { channelKind } from '../lib/units.js';
import { parseMiniseed } from './mseed.js';

/**
 * @typedef {Object} Channel
 * @property {string} net
 * @property {string} sta
 * @property {string} loc   '' for the empty location
 * @property {string} cha
 * @property {number} lat
 * @property {number} lon
 * @property {number} elevM
 * @property {number} [depthM]
 * @property {number} sampleRate
 * @property {number} [sensitivity]      counts per unit at sensitivityFreq
 * @property {number} [sensitivityFreq]  Hz
 * @property {string} [units]            e.g. "M/S", "PA" (upper case)
 * @property {string} [sensor]
 * @property {'pressure'|'seismic'} kind
 */

/** @typedef {{net:string, sta:string, loc:string, cha:string, reason:string}} Missing */

/** A whole data center failed; the message is a short reason in plain words. */
class CenterFailed extends Error {}

/**
 * Fetch `url` and read its body with `read`, all within timeoutMs. Resolves to null when the
 * service says "no data" (204 or 404).
 */
async function fetchBody(fetchFn, url, opts, timeoutMs, read) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, { ...opts, signal: ctrl.signal });
    if (res.status === 204 || res.status === 404) return null;
    if (!res.ok) throw new CenterFailed(`it answered ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`);
    return await read(res);
  } catch (err) {
    if (err instanceof CenterFailed) throw err;
    if (ctrl.signal.aborted || err?.name === 'AbortError') {
      throw new CenterFailed(`no answer within ${timeoutMs >= 1000 ? `${Math.round(timeoutMs / 1000)} s` : `${timeoutMs} ms`}`);
    }
    throw new CenterFailed(err instanceof TypeError ? 'network blocked or offline?' : String(err?.message || err));
  } finally {
    clearTimeout(timer);
  }
}

/** Requests grouped by data center: [[center, requests], ...]. Throws for network AM. */
function byCenter(requests) {
  const groups = new Map();
  for (const r of requests) {
    const c = dataCenterFor(r.net);
    (groups.get(c) ?? groups.set(c, []).get(c)).push(r);
  }
  return [...groups];
}

const uniq = (xs) => [...new Set(xs)].join(',');
const miss = ({ net, sta, loc, cha }, reason) => ({ net, sta, loc, cha, reason });
const dedupe = (list, key) => {
  const seen = new Set();
  return list.filter((x) => !seen.has(key(x)) && seen.add(key(x)));
};

export class FdsnSource {
  /**
   * @param {object} [opt]
   * @param {(url:string, init?:object) => Promise<Response>} [opt.fetch] replacement for the
   *   browser's fetch (node tests)
   * @param {number} [opt.stationTimeoutMs] default 45 s
   * @param {number} [opt.dataselectTimeoutMs] default 90 s
   */
  constructor({ fetch: fetchFn, stationTimeoutMs = 45000, dataselectTimeoutMs = 90000 } = {}) {
    this.name = 'Live data';
    this.live = true;
    this._fetch = fetchFn || ((url, init) => fetch(url, init));
    this.stationTimeoutMs = stationTimeoutMs;
    this.dataselectTimeoutMs = dataselectTimeoutMs;
  }

  /**
   * Metadata of the requested channels, as they were at atMs. With location '*', every
   * matching location is returned (getWaveforms then keeps one of them).
   * @param {Array<{net:string, sta:string, loc:string, cha:string}>} requests
   * @param {number} atMs
   * @returns {Promise<{channels: Channel[], missing: Missing[]}>} in request order
   */
  async getChannels(requests, atMs) {
    const results = await Promise.all(byCenter(requests).map(async ([center, reqs]) => {
      const q = new URLSearchParams({
        net: uniq(reqs.map((r) => r.net)), sta: uniq(reqs.map((r) => r.sta)), cha: uniq(reqs.map((r) => r.cha)),
        level: 'channel', format: 'text', startbefore: fdsnTime(atMs), endafter: fdsnTime(atMs),
      });
      if (!reqs.some((r) => r.loc === '*')) q.set('loc', uniq(reqs.map((r) => r.loc || '--')));
      try {
        const text = await fetchBody(this._fetch, `${center.base}/station/1/query?${q}`, {},
          this.stationTimeoutMs, (res) => res.text());
        return { reqs, center, all: text ? flatChannels(parseStationText(text)) : [] };
      } catch (err) {
        return { reqs, failed: `${center.name} could not be reached (${err.message})` };
      }
    }));
    const channels = [];
    const missing = [];
    for (const req of requests) {
      const r = results.find((x) => x.reqs.includes(req));
      if (r.failed) { missing.push(miss(req, r.failed)); continue; }
      const hits = r.all.filter((c) => matchesRequest(req, c)).sort((a, b) => compareLocations(a.loc, b.loc));
      if (hits.length) channels.push(...hits);
      else missing.push(miss(req, `not in ${r.center.name}'s station list for this time`));
    }
    return { channels: dedupe(channels, channelKey), missing: dedupe(missing, (m) => `${channelKey(m)}|${m.reason}`) };
  }

  /**
   * Waveforms (raw counts) of the requested channels, cut and padded to [startMs, endMs].
   * With location '*', the location with the most samples is kept.
   * @param {Array<{net:string, sta:string, loc:string, cha:string}>} requests
   * @param {number} startMs
   * @param {number} endMs
   * @returns {Promise<{traces: import('../lib/signal.js').Trace[], missing: Missing[]}>}
   *   in request order; each trace has gapFraction (share of NaN)
   */
  async getWaveforms(requests, startMs, endMs) {
    const results = await Promise.all(byCenter(requests).map(async ([center, reqs]) => {
      let buf;
      try {
        buf = await fetchBody(this._fetch, `${center.base}/dataselect/1/query`, {
          method: 'POST',
          body: dataselectPostBody(dedupe(reqs, channelKey), startMs, endMs),
          headers: { 'Content-Type': 'text/plain' },
        }, this.dataselectTimeoutMs, (res) => res.arrayBuffer());
      } catch (err) {
        return { reqs, failed: `${center.name} could not be reached (${err.message})` };
      }
      let traces;
      try {
        traces = buf ? parseMiniseed(buf, { fromMs: startMs, toMs: endMs }) : [];
      } catch (err) {
        return { reqs, failed: `${center.name} sent data that could not be read (${err.message})` };
      }
      return { reqs, center, chosen: chooseTraces(reqs, traces) };
    }));
    const traces = [];
    const missing = [];
    for (const req of requests) {
      const r = results.find((x) => x.reqs.includes(req));
      const t = r.failed ? null : r.chosen[r.reqs.indexOf(req)];
      if (t) traces.push(t);
      else missing.push(miss(req, r.failed || `no data at ${r.center.name} for this time`));
    }
    return { traces: dedupe(traces, channelKey), missing: dedupe(missing, (m) => `${channelKey(m)}|${m.reason}`) };
  }
}

/** Station[] (fdsn.js) -> one flat Channel per channel. */
function flatChannels(stations) {
  const out = [];
  for (const s of stations) {
    for (const c of s.channels) {
      const ch = {
        net: s.net, sta: s.sta, loc: c.loc === '--' ? '' : c.loc, cha: c.cha,
        lat: s.lat, lon: s.lon, elevM: s.elevM, depthM: c.depthM,
        sampleRate: c.sampleRate, sensitivity: c.sensitivity, sensitivityFreq: c.sensitivityFreq,
        units: c.units, sensor: c.sensor,
      };
      ch.kind = channelKind(ch);
      out.push(ch);
    }
  }
  return out;
}
