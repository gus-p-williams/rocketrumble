// Offline data bundled with the site (docs/app/data/samples/<slug>/), for networks that
// block the data centers, and so every app works without them. One launch per sample:
//
//   samples/index.json          {"samples": [{slug, title, site, t0, name, blurb, sizeBytes}]}
//   samples/<slug>/launch.json   the launch (id, name, t0, site, pad, landings, ...)
//   samples/<slug>/stations.json {"channels": [Channel + gapFraction + response + note?],
//                                 "missing": [{net, sta, loc, cha, reason}]}
//   samples/<slug>/waveforms.mseed  raw counts for the launch window
//   samples/<slug>/ABOUT.txt     where the data came from
//
// Same getChannels / getWaveforms as FdsnSource (fdsn-source.js).
import { matchesRequest, compareLocations, chooseTraces, channelKey } from '../lib/fdsn.js';
import { mergeSegments } from '../lib/signal.js';
import { parseMiniseed } from './mseed.js';

const BASE = new URL('../../data/samples/', import.meta.url);
const NOT_IN_SAMPLE = 'not in this sample';

async function readJson(fetchFn, url) {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Offline sample file missing: ${url}`);
  return res.json();
}

export class SampleSource {
  /**
   * @param {string} slug the sample's folder name
   * @param {{base?: URL, fetch?: (url: URL) => Promise<Response>}} [opt]
   *   base: folder holding index.json and the sample folders;
   *   fetch: replacement for the browser's fetch (node tests read files)
   */
  constructor(slug, { base = BASE, fetch: fetchFn } = {}) {
    this.name = 'Offline sample';
    this.live = false;
    this.slug = slug;
    this.base = base;
    this.root = new URL(`${encodeURIComponent(slug)}/`, base);
    this._fetch = fetchFn || ((url) => fetch(url));
    this._launch = null;
    this._stations = null;
    this._traces = null;
  }

  /** The samples listed in index.json: [{slug, title, site, t0, name, blurb, sizeBytes}]. */
  static async list({ base = BASE, fetch: fetchFn } = {}) {
    const index = await readJson(fetchFn || ((url) => fetch(url)), new URL('index.json', base));
    return index.samples || [];
  }

  /** The launch object of this sample (launch.json). */
  async getLaunch() {
    this._launch ||= readJson(this._fetch, new URL('launch.json', this.root));
    this._launch.catch(() => { this._launch = null; });
    return this._launch;
  }

  async _stationsFile() {
    this._stations ||= readJson(this._fetch, new URL('stations.json', this.root));
    this._stations.catch(() => { this._stations = null; });
    return this._stations;
  }

  /**
   * Channels of this sample (stations.json), each with gapFraction, response and maybe a
   * note. With no requests, all of them, plus the file's own missing list. With requests,
   * those that match (location '*': every matching location), and every other request in
   * `missing` ('not in this sample', or the reason the file gives). atMs is ignored: the
   * sample is for one launch.
   * @param {Array<{net:string, sta:string, loc:string, cha:string}>} [requests]
   * @param {number} [atMs]
   * @returns {Promise<{channels: object[], missing: Array<{net, sta, loc, cha, reason}>}>}
   */
  async getChannels(requests, atMs) {
    const file = await this._stationsFile();
    const all = file.channels || [];
    const fileMissing = file.missing || [];
    if (!requests) return { channels: [...all], missing: [...fileMissing] };
    const channels = [];
    const missing = [];
    for (const req of requests) {
      const hits = all.filter((c) => matchesRequest(req, c)).sort((a, b) => compareLocations(a.loc, b.loc));
      if (hits.length) { channels.push(...hits); continue; }
      const known = fileMissing.find((m) => matchesRequest(req, m));
      missing.push({ net: req.net, sta: req.sta, loc: req.loc, cha: req.cha, reason: known?.reason || NOT_IN_SAMPLE });
    }
    const seen = new Set();
    return { channels: channels.filter((c) => !seen.has(channelKey(c)) && seen.add(channelKey(c))), missing };
  }

  /** Every trace in waveforms.mseed, parsed once. */
  async _allTraces() {
    this._traces ||= (async () => {
      const res = await this._fetch(new URL('waveforms.mseed', this.root));
      if (!res.ok) throw new Error(`Offline sample file missing: ${new URL('waveforms.mseed', this.root)}`);
      return parseMiniseed(await res.arrayBuffer());
    })();
    this._traces.catch(() => { this._traces = null; });
    return this._traces;
  }

  /**
   * Waveforms (raw counts) cut and padded to [startMs, endMs], like FdsnSource.
   * @param {Array<{net:string, sta:string, loc:string, cha:string}>} requests
   * @param {number} startMs
   * @param {number} endMs
   * @returns {Promise<{traces: import('../lib/signal.js').Trace[], missing: Array<{net, sta, loc, cha, reason}>}>}
   */
  async getWaveforms(requests, startMs, endMs) {
    const all = await this._allTraces();
    const cut = all.filter((t) => requests.some((r) => matchesRequest(r, t)))
      .map((t) => ({ net: t.net, sta: t.sta, loc: t.loc, cha: t.cha, ...mergeSegments([t], startMs, endMs) }));
    const chosen = chooseTraces(requests, cut);
    const traces = [];
    const missing = [];
    requests.forEach((req, i) => {
      if (chosen[i]) { traces.push(chosen[i]); return; }
      const inFile = all.some((t) => matchesRequest(req, t));
      missing.push({ net: req.net, sta: req.sta, loc: req.loc, cha: req.cha,
        reason: inFile ? 'no data in this sample for this time' : NOT_IN_SAMPLE });
    });
    const seen = new Set();
    return { traces: traces.filter((t) => !seen.has(channelKey(t)) && seen.add(channelKey(t))), missing };
  }
}
