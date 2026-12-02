// Launch Explorer: one rocket launch on the pressure sensors and seismometers around its
// pad. Opened as
//   ?sample=<slug>    an offline sample (docs/app/data/samples/<slug>/; always works)
//   ?launch=<id>      a launch from the Launch List (data/launches/recent.json, or a sample's
//                     launch record), with live data from the FDSN data centers
//   #launch=<code>    a launch from a list uploaded in the Launch List. It is after the "#",
//                     so it never leaves the browser (decision D8).
// Without any of these the page offers the samples.
//
// The view (band, scale, the sensor in detail, the stations shown) is kept in the address as
// well (view-state.js): &band=0.5-5&scale=own&detail=SB.CPSLO..HHZ&show=..., so a bookmark or
// a shared link opens the same view, and Back and Forward step through the reader's changes
// without fetching again what is already loaded (R3 A-06).
//
// Data go through a DataSource (js/data/datasource.js). Counts become pascals or m/s with a
// single gain, then each record is band-passed (process.js). How far to trust those
// amplitudes comes from lib/units.js amplitudeTrust: live data are approximate, and say so
// ("approx.") wherever an amplitude is shown (R4 P-03). Arrival times come from
// lib/arrivals.js. Views: record-section-view.js, detail-view.js (spectrogram), audio.js
// (listen), coupling-view.js; the map is ui/map-view.js. body[data-app-state] tells the
// browser checks when the page is loading, ready or showing an error (ui/page.js setAppState).
import { FdsnSource, SampleSource } from '../data/datasource.js';
import { MapView } from '../ui/map-view.js';
import { esc, showCredits, showSourceBadge, csvRow, downloadCsv, setAppState } from '../ui/page.js';
import * as launchLib from '../lib/launch.js';
import { allowedSpeedUps } from '../lib/audify.js';
import { amplitudeTrust, SINGLE_GAIN_NOTE } from '../lib/units.js';
import { readState, saveState } from '../lib/url-state.js';
import { couplingIn, COUPLING } from '../lib/coupling.js';
import { readingNotes, legendItems } from '../lib/reading.js';
import {
  stationsAt, STATIONS, BANDS, bandFor, EXPLORER, COUPLING_PAIRS, creditItems,
} from '../config.js';
import {
  landLandings, geometry, boomTimes, phaseWindows, peakIn, rmsIn, distanceAxis, soundTime,
} from '../lib/arrivals.js';
import { physical, bandpass } from './process.js';
import { RecordSectionView } from './record-section-view.js';
import { DetailView } from './detail-view.js';
import { CouplingView } from './coupling-view.js';
import { TraceAudio } from './audio.js';
import { fmtAmp, fmtSci, uminus } from './draw.js';
import { noRecordsMessage, missingWhy } from './failures.js';
import { viewSpec, showParam, selectionFrom, autoDetailKey, detailParam, dayLinkFor } from './view-state.js';
import { withTag, jointTag, calibrationText, spectrogramCaption } from './labels.js';

const $ = (id) => document.getElementById(id);
const MARGIN_SEC = 60; // fetched beyond the plot on each side, for the filters to settle
const SITE_ZONE = { vandenberg: 'America/Los_Angeles', cape: 'America/New_York' };
const SITE_NAME = { vandenberg: 'Vandenberg SFB, California', cape: 'Cape Canaveral and Kennedy Space Center, Florida' };
// Pressure noise (RMS, 0.5-5 Hz, the 3 min before liftoff) below this: the sensor may not be
// working. Working sensors in the samples read 3 to 150 mPa; N4.060A at Crew-12, dead in
// Stage 0, reads 0.5 mPa.
const QUIET_PA = 0.002;
/** The legend's words for the highlighted trace (orange; amber in the dark theme). */
const SELECTED_NOTE = 'highlighted trace: the sensor open in the panel below (spectrogram and sound)';
/** The view settings kept in the address (view-state.js). */
const VIEW = viewSpec(BANDS.map((b) => b.id));

const S = {
  launch: null,
  site: null,
  t0Ms: 0,
  preSec: EXPLORER.preSec,
  postSec: 1500,
  source: null,
  live: false,
  sampleSlug: null,
  samples: [], // index.json entries
  sampleLaunches: null, // [{slug, launch}] once loaded
  chans: new Map(), // key -> channel state (see addChannel)
  selected: new Set(),
  defaultSelected: new Set(), // shown when the address does not say (view-state.js)
  daySamples: [], // data/day-samples/index.json entries, for the day links
  landings: [],
  bandId: 'auto',
  scaleMode: 'launch',
  detailKey: null,
  couplingIdx: 0,
  failed: false, // an error message replaced the view
};

const keyOf = (c) => `${c.net}.${c.sta}.${c.loc ?? ''}.${c.cha}`;
const labelOf = (c) => `${c.net}.${c.sta} ${c.cha}`;

let map = null;
let rs = null;
let detail = null;
let coupling = null;
const audio = new TraceAudio();
let readoutHelp = '';

// ------------------------------------------------------------------ start

main().catch((err) => fail(`Something went wrong: ${err.message}`));

async function main() {
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  try {
    S.samples = await SampleSource.list();
  } catch {
    S.samples = [];
  }
  fillSampleList();
  const slug = params.get('sample');
  const id = params.get('launch');
  const code = hash.get('launch');
  if (!slug && !id && !code) { setAppState('ready', 'choose a launch'); return; } // the chooser stays
  setAppState('loading');
  setStatus('Loading the launch…');
  try {
    if (slug) {
      S.source = new SampleSource(slug);
      S.launch = await S.source.getLaunch();
      S.sampleSlug = slug;
    } else if (id) {
      S.launch = await findLaunch(id);
      S.source = new FdsnSource();
    } else {
      S.launch = decodeHash(code);
      S.source = new FdsnSource();
    }
  } catch (err) {
    fail(err.message);
    return;
  }
  S.live = !!S.source.live;
  await start();
}

function decodeHash(code) {
  const fn = launchLib.decodeLaunchHash;
  if (typeof fn !== 'function') throw new Error('This page cannot read uploaded launches.');
  const l = fn(code);
  if (!l || !l.t0 || !l.pad) throw new Error('The launch in this address could not be read. Open it again from the Launch List.');
  return l;
}

async function sampleLaunches() {
  S.sampleLaunches ||= Promise.all(S.samples.map(async (s) => ({
    slug: s.slug, launch: await new SampleSource(s.slug).getLaunch().catch(() => null),
  })));
  return S.sampleLaunches;
}

/** A launch by id: from the recent list, else from a sample's record. */
async function findLaunch(id) {
  try {
    const res = await fetch('../data/launches/recent.json');
    if (res.ok) {
      const recent = await res.json();
      const l = (recent.launches || []).find((x) => x.id === id);
      if (l) return l;
    }
  } catch { /* fall through to the samples */ }
  const s = (await sampleLaunches()).find((x) => x.launch?.id === id);
  if (s) return s.launch;
  throw new Error(`Launch ${id} is not in the list of recent launches. Choose one in the Launch List, or an offline sample below.`);
}

function fillSampleList() {
  const ul = $('sample-list');
  if (!S.samples.length) {
    ul.innerHTML = '<li>The offline samples could not be loaded.</li>';
    return;
  }
  ul.innerHTML = S.samples.map((s) => `<li><a href="?sample=${encodeURIComponent(s.slug)}"><strong>${esc(s.title)}</strong></a>
    <span class="hint">${esc(new Date(s.t0).toISOString().slice(0, 10))}, ${s.site === 'cape' ? 'Cape Canaveral' : 'Vandenberg'}</span>
    <br>${esc(s.blurb || '')}</li>`).join('');
}

async function start() {
  const L = S.launch;
  S.site = L.site;
  S.t0Ms = Date.parse(L.t0);
  S.postSec = EXPLORER.postSec[S.site] ?? 1500;
  S.landings = landLandings(L, { assumedLandingSec: EXPLORER.assumedLandingSec });
  $('chooser').hidden = true;
  $('workspace').hidden = false;
  showSummary();
  const daySamples = loadDaySamples();
  await showSourceSwitch();

  map = new MapView($('map'), { onStationClick: (staKey) => chooseStation(staKey), onTileError: tilesFailed });
  readoutHelp = $('rs-readout').textContent.replace(/\s+/g, ' ').trim();
  rs = new RecordSectionView({ pressure: $('rs-pressure'), seismic: $('rs-seismic') }, {
    onSelect: (key) => { setDetail(key); saveView(); revealDetail(); },
    onHover: (t) => { $('rs-readout').textContent = t || readoutHelp; },
  });
  detail = new DetailView($('detail-wave'), $('detail-spec'));
  coupling = new CouplingView($('coupling-canvas'));
  setupControls();

  // Channels: what the sample holds, or the site's stations that were running at T0.
  try {
    if (S.live) await liveChannels(); else await sampleChannels();
  } catch (err) {
    fail(`Could not get the station list: ${err.message}`);
    return;
  }
  S.defaultSelected = new Set(S.selected);
  applyView(readState(location.search, VIEW));
  S.daySamples = await daySamples;
  drawMap();
  fillStationTable();
  await loadWaveforms(S.live ? toLoad() : [...S.chans.keys()]);
  const ok = finishStatus();
  render();
  if (ok) setAppState('ready');
  window.addEventListener('popstate', onPopState);
  let lastWidth = $('workspace').clientWidth;
  new ResizeObserver(debounce(() => {
    const w = $('workspace').clientWidth;
    if (w === lastWidth) return; // heights change when traces are added; only widths matter
    lastWidth = w;
    map?.invalidate();
    render();
  }, 150)).observe($('workspace'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => render());
}

// ------------------------------------------------------------------ channels

function candidateFor(c) {
  return (STATIONS[S.site] || []).find((x) => x.net === c.net && x.sta === c.sta && x.cha === c.cha) || null;
}

/**
 * @param {object} meta the channel (net, sta, loc, cha; lat, lon and more when known)
 * @param {'available'|'missing'} status
 * @param {string} [reason] why it is missing
 * @param {{failure?:string, status?:number}|null} [miss] its Missing entry: failure says that
 *   its data center failed as a whole (failures.js)
 */
function addChannel(meta, status, reason = '', miss = null) {
  const key = keyOf(meta);
  const cand = candidateFor(meta);
  const lat = Number.isFinite(meta.lat) ? meta.lat : cand?.lat;
  const lon = Number.isFinite(meta.lon) ? meta.lon : cand?.lon;
  const kind = meta.kind || cand?.kind || (meta.cha?.[1] === 'D' ? 'pressure' : 'seismic');
  const ch = { key, meta: { ...meta, lat, lon }, kind, cand, status, reason, raw: null, phys: null,
    cache: new Map(), gap: 0, quiet: false, note: meta.note || cand?.note || '' };
  setFailure(ch, miss);
  ch.geom = Number.isFinite(lat) ? geometry(S.launch, { lat, lon }, S.landings) : null;
  S.chans.set(key, ch);
  return ch;
}

async function sampleChannels() {
  const { channels, missing } = await S.source.getChannels();
  for (const c of channels) {
    const ch = addChannel(c, 'available');
    if (!ch.cand || ch.cand.def) S.selected.add(ch.key); // e.g. IU.DWPF's borehole BHZ starts hidden
  }
  for (const m of missing || []) addChannel(m, 'missing', m.reason || 'no data', m);
}

async function liveChannels() {
  setStatus('Asking the data centers which stations were running at liftoff…');
  const cands = stationsAt(S.site, S.t0Ms);
  const reqs = cands.map(({ net, sta, loc, cha }) => ({ net, sta, loc, cha }));
  const { channels, missing } = await S.source.getChannels(reqs, S.t0Ms);
  const got = new Set();
  for (const c of channels) {
    const cand = cands.find((x) => x.net === c.net && x.sta === c.sta && x.cha === c.cha);
    if (!cand || got.has(`${c.net}.${c.sta}.${c.cha}`)) continue;
    got.add(`${c.net}.${c.sta}.${c.cha}`);
    const ch = addChannel(c, 'available');
    if (cand.def) S.selected.add(ch.key);
  }
  for (const m of missing || []) {
    if (got.has(`${m.net}.${m.sta}.${m.cha}`)) continue;
    const cand = cands.find((x) => x.net === m.net && x.sta === m.sta && x.cha === m.cha);
    got.add(`${m.net}.${m.sta}.${m.cha}`);
    const { reason, failure, status, ...where } = m;
    addChannel({ ...cand, ...where }, 'missing', reason || 'no station metadata for this time', { failure, status });
  }
  for (const c of cands) {
    if (got.has(`${c.net}.${c.sta}.${c.cha}`)) continue;
    addChannel(c, 'missing', 'not listed by its data center for this time');
  }
}

/** The channels the view needs loaded: those shown, their coupling partners and the detail. */
function toLoad() {
  const load = [...S.selected];
  for (const k of couplingPartners()) if (!load.includes(k)) load.push(k);
  if (S.detailKey && !load.includes(S.detailKey)) load.push(S.detailKey);
  return load;
}

/** The bundled station days (data/day-samples/index.json), for the day links; [] if none. */
async function loadDaySamples() {
  try {
    const res = await fetch('../data/day-samples/index.json');
    return res.ok ? (await res.json()).samples || [] : [];
  } catch {
    return [];
  }
}

/** Keys of the seismometers that pair with a shown pressure sensor (coupling panel). */
function couplingPartners() {
  const out = [];
  for (const p of COUPLING_PAIRS.filter((x) => x.site === S.site)) {
    const pr = findChan(p.station, p.pressure);
    const se = findChan(p.station, p.seismic);
    if (pr && se && S.selected.has(pr.key)) out.push(se.key);
  }
  return out;
}

function findChan(station, cha) {
  for (const ch of S.chans.values()) {
    if (`${ch.meta.net}.${ch.meta.sta}` === station && ch.meta.cha === cha) return ch;
  }
  return null;
}

async function loadWaveforms(keys) {
  const need = keys.map((k) => S.chans.get(k)).filter((ch) => ch && ch.status === 'available');
  if (!need.length) return;
  for (const ch of need) ch.status = 'loading';
  setAppState('loading');
  fillStationTable();
  setStatus(S.live
    ? `Loading ${need.length} record${need.length > 1 ? 's' : ''} from the data centers (this can take a minute)…`
    : 'Loading the offline sample…');
  const fromMs = S.t0Ms - (S.preSec + MARGIN_SEC) * 1000;
  const toMs = S.t0Ms + (S.postSec + MARGIN_SEC) * 1000;
  let result;
  try {
    result = await S.source.getWaveforms(need.map((ch) => ({ net: ch.meta.net, sta: ch.meta.sta, loc: ch.meta.loc ?? '', cha: ch.meta.cha })), fromMs, toMs);
  } catch (err) {
    for (const ch of need) { ch.status = 'missing'; ch.reason = err.message; setFailure(ch, { failure: 'error' }); }
    setStatus(`The records could not be loaded: ${err.message}`, true);
    fillStationTable();
    return;
  }
  const traces = Array.isArray(result) ? result : result.traces || [];
  const missing = Array.isArray(result) ? [] : result.missing || [];
  for (const tr of traces) {
    const ch = need.find((c) => keyOf(c.meta) === keyOf(tr))
      || need.find((c) => c.meta.net === tr.net && c.meta.sta === tr.sta && c.meta.cha === tr.cha);
    if (!ch || ch.raw) continue;
    acceptTrace(ch, tr);
  }
  for (const m of missing) {
    const ch = need.find((c) => c.meta.net === m.net && c.meta.sta === m.sta && c.meta.cha === m.cha);
    if (ch && !ch.raw) { ch.status = 'missing'; ch.reason = m.reason || 'no data'; setFailure(ch, m); }
  }
  for (const ch of need) {
    if (ch.status === 'loading') { ch.status = 'missing'; ch.reason = 'no data returned for this time'; }
  }
  const bad = need.filter((ch) => ch.status === 'missing').length;
  setStatus(bad ? `${need.length - bad} of ${need.length} records loaded; the others are listed with the stations.` : '');
  fillStationTable();
  drawMap();
}

function acceptTrace(ch, tr) {
  const [a, b] = windowIndexes(tr);
  let nan = 0;
  for (let i = a; i < b; i++) if (Number.isNaN(tr.data[i])) nan++;
  const n = Math.max(1, b - a);
  if (nan >= n) { ch.status = 'missing'; ch.reason = 'no data inside the window'; return; }
  const phys = physical(tr, ch.meta);
  if (!phys) { ch.status = 'missing'; ch.reason = `its units (${ch.meta.units || 'unknown'}) are not pressure or velocity`; return; }
  ch.raw = tr;
  ch.phys = { ...tr, data: phys.data, unit: phys.unit, approx: phys.approx };
  ch.gap = nan / n;
  ch.status = 'shown';
  if (ch.kind === 'pressure') {
    const q = bandpass(ch.phys.data, tr.sampleRate, { lo: 0.5, hi: 5 });
    const noise = rmsIn({ ...tr, data: q }, S.t0Ms, -180, 0);
    ch.quiet = Number.isFinite(noise) && noise < QUIET_PA;
  }
}

/** After the first load: say so plainly when nothing could be shown. True when something can be. */
function finishStatus() {
  const all = [...S.chans.values()];
  if (all.some((ch) => ch.status === 'shown')) return true;
  if (!S.selected.size && all.some((ch) => ch.status === 'available')) {
    setStatus('No station is shown (the address says none): tick one in the list beside the map.');
    return true;
  }
  const failed = noRecordsMessage(all.filter((ch) => ch.status === 'missing').map(missEntry));
  if (failed) {
    fail(failed);
  } else if (all.some((ch) => ch.status === 'available')) {
    fail('None of the default stations has data for this launch. Tick other stations in the list beside the map.');
  } else {
    fail('No station has data for this launch. The offline samples in the Launch List always work.');
  }
  return false;
}

/**
 * A channel's data-center failure, from its Missing entry (data/fdsn-source.js): failure
 * 'network', 'http' (with status, the HTTP code), 'timeout' or 'unreadable'; none for a
 * plain "no data" answer.
 */
function setFailure(ch, m) {
  ch.failure = m?.failure || '';
  ch.failStatus = Number.isFinite(m?.status) ? m.status : undefined;
}

/** A missing channel as failures.js reads it. */
function missEntry(ch) {
  return { failure: ch.failure, status: ch.failStatus, reason: ch.reason };
}

function windowIndexes(tr) {
  const at = (ms) => Math.round(((ms - tr.startMs) / 1000) * tr.sampleRate);
  const a = Math.max(0, at(S.t0Ms - S.preSec * 1000));
  const b = Math.min(tr.data.length, at(S.t0Ms + S.postSec * 1000));
  return [a, b];
}

/** The band used for a channel kind (the 'auto' choice depends on site and kind). */
function bandOf(kind) {
  return bandFor(S.bandId, S.site, kind);
}

/**
 * How far to trust a channel's amplitudes in a band, or in the raw record (band null): the
 * "approx." tag and its notes (lib/units.js amplitudeTrust, with config.js's station note
 * for a geophone's corner). Cached per band.
 */
function trustOf(ch, band) {
  ch.trust ||= new Map();
  const k = band ? band.id : 'raw';
  if (!ch.trust.has(k)) ch.trust.set(k, amplitudeTrust(ch.meta, band, { note: ch.cand?.note || ch.note }));
  return ch.trust.get(k);
}

/** A channel band-passed (cached). zeroPhase: forward and backward, for the coupling panel. */
function processed(ch, band, { zeroPhase = false } = {}) {
  const key = `${band.id}${zeroPhase ? '/zero-phase' : ''}`;
  if (!ch.cache.has(key)) {
    ch.cache.set(key, { ...ch.phys, data: bandpass(ch.phys.data, ch.phys.sampleRate, band, { zeroPhase }) });
  }
  return ch.cache.get(key);
}

// ------------------------------------------------------------------ summary

function fmtUtc(ms) {
  const d = new Date(ms);
  const iso = d.toISOString();
  const frac = d.getUTCMilliseconds() ? iso.slice(19, 21) : '';
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)}${frac} UTC`;
}

function fmtLocal(ms) {
  try {
    // (dateStyle and timeZoneName cannot be combined, so the fields are listed.)
    return new Intl.DateTimeFormat('en-US', { timeZone: SITE_ZONE[S.site], year: 'numeric', month: 'short',
      day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(ms));
  } catch {
    return '';
  }
}

function fmtOffset(sec) {
  const m = Math.floor(Math.abs(sec) / 60);
  const s = Math.round(Math.abs(sec) - 60 * m);
  return `${m} min ${s} s`;
}

function showSummary() {
  const L = S.launch;
  $('launch-title').textContent = L.name;
  document.title = `${L.title || L.name}: Launch Explorer`;
  const rows = [];
  let prec = '';
  if (L.t0Note) prec = ' <span class="le-flag">refined: see the note below</span>';
  else if (L.t0Precision && L.t0Precision !== 'SEC') {
    prec = ` <span class="le-flag">known only to the ${esc(precisionWord(L.t0Precision))}: arrival times may be off</span>`;
  }
  rows.push(['Liftoff (T0)', `${esc(fmtUtc(S.t0Ms))} <span class="hint">(${esc(fmtLocal(S.t0Ms))} at the site)</span>${prec}`]);
  const padNote = L.padAssumed ? ' <span class="le-flag">assumed: the uploaded row gave only the site</span>' : '';
  const padName = L.pad.code && L.pad.code !== L.pad.name ? `${L.pad.code} (${L.pad.name})` : L.pad.name;
  rows.push(['Pad', `${esc(padName)}, ${esc(SITE_NAME[S.site] || S.site)} <span class="hint">(${L.pad.lat.toFixed(3)}°, ${L.pad.lon.toFixed(3)}°)</span>${padNote}`]);
  rows.push(['Rocket', esc([L.vehicle, L.provider].filter(Boolean).join(', ') || 'not given')]);
  rows.push(['Booster landing', landingText(L)]);
  const src = { ll2: 'Launch Library 2', gcat: 'GCAT', upload: 'your uploaded list', sample: 'an offline sample' }[L.source] || L.source || '';
  rows.push(['Launch data from', esc(src) + (S.sampleSlug ? ' <span class="hint">(offline sample)</span>' : '')]);
  const dl = $('launch-summary');
  dl.innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('');
  dl.hidden = false;
  const notes = [L.t0Note, L.landingNote, L.blurb].filter(Boolean);
  if (notes.length) {
    $('launch-notes').textContent = notes.join(' ');
    $('launch-notes').hidden = false;
  }
}

function precisionWord(p) {
  return { MIN: 'minute', HR: 'hour', HOUR: 'hour', DAY: 'day', M: 'month', MONTH: 'month' }[String(p).toUpperCase()] || String(p).toLowerCase();
}

function landingText(L) {
  const all = L.landings || [];
  if (!all.length) return 'none listed';
  return all.map((l) => {
    const type = { RTLS: 'on land', ASDS: 'on a droneship at sea', EXP: 'expended (not recovered)', OCEAN: 'in the ocean' }[l.type] || esc(l.type || '');
    const land = S.landings.find((x) => x.zone === l.zone);
    let when = '';
    if (land) {
      when = land.assumed
        ? ` <span class="le-flag">time unknown: assumed ${fmtOffset(land.tSec)} after liftoff</span>`
        : `, ${fmtOffset(land.tSec)} after liftoff`;
    }
    return `${l.zone ? `${esc(l.zone)} ` : ''}${type}${when}`;
  }).join('; ');
}

async function showSourceSwitch() {
  showSourceBadge($('source-badge'), S.source);
  $('source-badge').hidden = false;
  const a = $('source-switch');
  if (S.sampleSlug && S.launch.id) {
    a.href = `?launch=${encodeURIComponent(S.launch.id)}`;
    a.textContent = 'Try live data';
    a.hidden = false;
    return;
  }
  const same = (await sampleLaunches()).find((x) => x.launch && (x.launch.id === S.launch.id
    || Math.abs(Date.parse(x.launch.t0) - S.t0Ms) < 120000));
  if (same) {
    a.href = `?sample=${encodeURIComponent(same.slug)}`;
    a.textContent = 'Use the offline sample';
    a.hidden = false;
  }
}

// ------------------------------------------------------------------ station table and map

function statusText(ch) {
  switch (ch.status) {
    case 'missing': return `<span class="le-bad">not available: ${esc(ch.reason)}</span>`;
    case 'loading': return 'loading…';
    case 'available': return S.selected.has(ch.key) ? 'waiting' : 'not loaded';
    default: {
      const bits = [S.selected.has(ch.key) ? 'shown' : 'hidden'];
      if (ch.gap > 0.005) bits.push(`<span class="le-warn">gaps: ${(100 * ch.gap).toFixed(0)}% missing</span>`);
      if (ch.quiet) bits.push('<span class="le-warn">very quiet before liftoff: the sensor may not be working</span>');
      // Amplitudes: approximate for live data (one sensitivity; the general note is under
      // the table), or for a sample whose response is far from flat in this band.
      const trust = trustOf(ch, bandOf(ch.kind));
      if (trust.approx) {
        const own = trust.notes.filter((n) => n !== SINGLE_GAIN_NOTE);
        bits.push(`<span class="le-warn" title="${esc(trust.notes.join(' '))}">units approx.</span>${own.length ? ` <span class="le-warn">${esc(own.join(' '))}</span>` : ''}`);
      }
      return bits.join('; ');
    }
  }
}

/** Channels nearest first; those without data after the rest. */
function sortedChans() {
  const rank = (ch) => (ch.status === 'missing' ? 1 : 0);
  return [...S.chans.values()].sort((a, b) => rank(a) - rank(b)
    || (a.geom?.dPad ?? 1e9) - (b.geom?.dPad ?? 1e9) || a.key.localeCompare(b.key));
}

function fillStationTable() {
  const tbody = $('station-table').querySelector('tbody');
  // The rows are rebuilt, which would drop the keyboard focus (R6-01: Space on a Show box
  // sent it to the page). Note what had it, by channel key, and put it back.
  const active = document.activeElement;
  const had = active && tbody.contains(active) && active.closest('tr')?.dataset.key
    ? { key: active.closest('tr').dataset.key, what: active.matches('a.le-day') ? 'a.le-day' : 'input[type="checkbox"]' }
    : null;
  tbody.innerHTML = sortedChans().map((ch) => {
    const m = ch.meta;
    const dis = ch.status === 'missing' ? ' disabled' : '';
    const on = S.selected.has(ch.key) && ch.status !== 'missing' ? ' checked' : '';
    const sym = ch.kind === 'pressure' ? '<span class="le-key le-key-p" aria-hidden="true">●</span>' : '<span class="le-key le-key-s" aria-hidden="true">▲</span>';
    const sensor = [ch.kind, m.sensor].filter(Boolean).join(': ');
    return `<tr data-key="${esc(ch.key)}" class="${ch.status === 'missing' ? 'le-missing' : ''}">
      <td><input type="checkbox" data-key="${esc(ch.key)}" aria-label="Show ${esc(labelOf(m))}"${on}${dis}></td>
      <td>${sym} <strong>${esc(labelOf(m))}</strong>${m.loc ? ` <span class="hint">loc ${esc(m.loc)}</span>` : ''}${ch.note ? `<br><span class="hint">${esc(ch.note)}</span>` : ''}${dayLink(ch)}</td>
      <td class="le-sensor">${esc(sensor)}</td>
      <td class="num">${ch.geom ? ch.geom.dPad.toFixed(0) : '–'}</td>
      <td>${statusText(ch)}</td></tr>`;
  }).join('');
  if (had) {
    const el = [...tbody.rows].find((tr) => tr.dataset.key === had.key)?.querySelector(had.what);
    if (el && !el.disabled) el.focus({ preventScroll: true });
  }
  const units = $('units-note');
  const single = sortedChans().some((ch) => ch.status === 'shown' && trustOf(ch, bandOf(ch.kind)).notes.includes(SINGLE_GAIN_NOTE));
  units.hidden = !single;
  units.textContent = single ? `Units marked "approx.": ${SINGLE_GAIN_NOTE.replace(/^Approximate:\s*/, '')}` : '';
  const miss = sortedChans().filter((ch) => ch.status === 'missing');
  const note = $('missing-note');
  note.hidden = !miss.length;
  const why = missingWhy(miss.map(missEntry));
  note.textContent = miss.length
    ? `Not available for this launch: ${miss.map((ch) => labelOf(ch.meta)).join(', ')}. ${why}`
    : '';
}

/**
 * A link to this station's whole UTC day in the Station Day Viewer, opening at liftoff with
 * the launch flagged: the bundled day sample when there is one for this channel and day
 * (view-state.js dayLinkFor), else the live day.
 */
function dayLink(ch) {
  if (ch.status === 'missing') return '';
  const m = ch.meta;
  const link = dayLinkFor(S.launch, { net: m.net, sta: m.sta, loc: m.loc ?? '', cha: m.cha }, S.daySamples);
  if (!link) return '';
  return `<br><a class="le-day" href="${esc(link.href)}">this station's day${link.sample ? ' (offline sample)' : ''}</a>`;
}

function drawMap() {
  if (!map) return;
  const L = S.launch;
  map.showPad({ name: L.pad.code || L.pad.name, lat: L.pad.lat, lon: L.pad.lon });
  map.showLandingZones(S.landings.map((l) => ({ zone: l.zone, lat: l.lat, lon: l.lon,
    label: `${l.zone}: booster landing${l.assumed ? ' (time assumed)' : ''}` })));
  const bySta = new Map();
  for (const ch of S.chans.values()) {
    if (!ch.geom) continue;
    const k = `${ch.meta.net}.${ch.meta.sta}`;
    const s = bySta.get(k) || { key: k, label: k, lat: ch.meta.lat, lon: ch.meta.lon, kinds: new Set(), states: [], reasons: [] };
    s.kinds.add(ch.kind);
    s.states.push(ch.status === 'missing' ? 'missing' : S.selected.has(ch.key) ? 'shown' : 'hidden');
    if (ch.status === 'missing' && ch.reason && !s.reasons.includes(ch.reason)) s.reasons.push(ch.reason);
    bySta.set(k, s);
  }
  const list = [...bySta.values()].map((s) => {
    const state = s.states.includes('shown') ? 'shown' : s.states.every((x) => x === 'missing') ? 'missing' : 'hidden';
    const why = s.reasons.join('; ') || 'none for this launch';
    const note = state === 'missing' ? (/^no data\b/i.test(why) ? why : `not available: ${why}`)
      : state === 'hidden' ? 'hidden: click to show it' : '';
    return { key: s.key, label: s.label, lat: s.lat, lon: s.lon, kind: s.kinds.size > 1 ? 'both' : [...s.kinds][0], state, note };
  });
  map.showStations(list);
  if (!map._fitted) {
    map.fitTo([{ lat: L.pad.lat, lon: L.pad.lon }, ...list.filter((s) => s.state !== 'missing')]);
    map._fitted = true;
  }
}

/**
 * A click on a station's map marker (or Enter on it, R3 A-04): a shown station opens in
 * the detail plot; a hidden one is shown first (its default channels, or all of them),
 * loading its records if needed; a station without data says why.
 */
async function chooseStation(staKey) {
  const chans = sortedChans().filter((ch) => `${ch.meta.net}.${ch.meta.sta}` === staKey);
  const usable = chans.filter((ch) => ch.status !== 'missing');
  if (!usable.length) {
    const why = [...new Set(chans.map((ch) => ch.reason).filter(Boolean))].join('; ');
    setStatus(`${staKey} has no data for this launch${why ? ` (${why})` : ''}.`);
    return;
  }
  let shown = usable.filter((ch) => S.selected.has(ch.key));
  if (!shown.length) {
    const defaults = usable.filter((ch) => !ch.cand || ch.cand.def);
    shown = defaults.length ? defaults : usable;
    for (const ch of shown) S.selected.add(ch.key);
    await loadWaveforms([...shown.map((ch) => ch.key), ...couplingPartners()]);
  }
  const ready = shown.filter((ch) => ch.status === 'shown');
  const pick = ready.find((ch) => ch.kind === 'pressure') || ready[0];
  if (pick) {
    audio.stop();
    S.detailKey = pick.key;
  }
  fillStationTable();
  drawMap();
  render();
  settle();
  saveView();
  if (pick) {
    $('detail-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Keyboard and screen-reader users go where the page went (the marker's map pane
    // otherwise leaves focus on <body>).
    $('detail-title').focus({ preventScroll: true });
  }
  else setStatus(`${staKey}: no record could be loaded. The reason is in the station table.`);
}

// ------------------------------------------------------------------ controls

function setupControls() {
  $('band').innerHTML = BANDS.map((b) => `<option value="${esc(b.id)}">${esc(b.label)}</option>`).join('');
  $('band').value = S.bandId;
  $('band').addEventListener('change', () => { S.bandId = $('band').value; fillStationTable(); render(); saveView(); });
  $('scale').addEventListener('change', () => { S.scaleMode = $('scale').value; render(); saveView(); });
  $('station-table').addEventListener('change', async (e) => {
    const key = e.target?.dataset?.key;
    if (!key) return;
    if (e.target.checked) S.selected.add(key); else S.selected.delete(key);
    const ch = S.chans.get(key);
    if (e.target.checked && ch?.status === 'available') await loadWaveforms([key, ...couplingPartners()]);
    fillStationTable();
    drawMap();
    render();
    settle();
    saveView();
  });
  $('detail-select').addEventListener('change', () => { setDetail($('detail-select').value); saveView(); });
  $('speedup').addEventListener('change', () => { audio.stop(); audioNote(); });
  $('play').addEventListener('click', togglePlay);
  $('coupling-select').addEventListener('change', () => { S.couplingIdx = Number($('coupling-select').value); renderCoupling(); });
  $('download-table').addEventListener('click', downloadTable);
}

/**
 * After a trace is chosen in the record section (a click, or Enter): bring the sensor panel
 * into view if it is not all on the screen, scrolling as little as possible (start-notes 3).
 * The focus stays where it was (on the record section).
 */
function revealDetail() {
  const card = $('detail-card');
  if (card.hidden) return;
  const r = card.getBoundingClientRect();
  if (r.top >= 0 && r.bottom <= window.innerHeight) return;
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  card.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'nearest' });
}

// ------------------------------------------------------------------ rendering

function render() {
  if (!S.launch || !rs) return;
  renderReading();
  // The sensor in detail is chosen first: the record section highlights it (in the
  // selection color, explained in the legend) from the first drawing, not only after a
  // later redraw (a window resize once turned a trace orange "by itself").
  renderDetailOptions();
  renderSection();
  renderDetail();
  renderCoupling();
  renderCredits();
}

function shownChans() {
  return sortedChans().filter((ch) => ch.status === 'shown' && S.selected.has(ch.key) && ch.geom);
}

function rowFor(ch) {
  const band = bandOf(ch.kind);
  const tr = processed(ch, band);
  const { dPad, dLz } = ch.geom;
  const win = phaseWindows(dPad, S.landings, dLz);
  const launchPeak = peakIn(tr, S.t0Ms, win.launch[0], win.launch[1]).peak;
  const maxPeak = peakIn(tr, S.t0Ms, -S.preSec, S.postSec).peak;
  const scale = S.scaleMode === 'launch' && launchPeak > 0 ? launchPeak : maxPeak;
  const unit = ch.phys.unit;
  const scaleNote = withTag(S.scaleMode === 'launch'
    ? `launch ${fmtAmp(launchPeak, unit)} · max ${fmtAmp(maxPeak, unit)}`
    : `max ${fmtAmp(maxPeak, unit)}`, trustOf(ch, band).tag);
  return { key: ch.key, label: labelOf(ch.meta), kind: ch.kind, dPad, trace: tr, unit, scale, scaleNote,
    booms: boomTimes(S.landings, dLz, EXPLORER), band, launchPeak, maxPeak, win };
}

function renderSection() {
  const rows = shownChans().map(rowFor);
  const axis = distanceAxis(rows.map((r) => r.dPad));
  rs.selected = S.detailKey;
  rs.setData({ preSec: S.preSec, postSec: S.postSec, t0Ms: S.t0Ms, axis, speeds: EXPLORER.speeds,
    landings: S.landings, clip: S.scaleMode === 'launch' ? EXPLORER.clip : 1, rows });
  const n = { pressure: rows.filter((r) => r.kind === 'pressure').length, seismic: rows.filter((r) => r.kind === 'seismic').length };
  for (const kind of ['pressure', 'seismic']) {
    const cv = $(`rs-${kind}`);
    const h = Math.max(240, Math.min(560, 110 + 44 * Math.max(n.pressure, n.seismic)));
    cv.style.height = `${h}px`;
  }
  rs.draw();
  renderKey();
  const bands = [...new Set(rows.map((r) => `${r.kind} ${r.band.lo}–${r.band.hi} Hz`))];
  let boom = '';
  if (S.landings.length) {
    const assumed = S.landings.some((l) => l.assumed);
    boom = `Red ticks: the boom predicted at landing − 40 s + distance from ${S.landings.map((l) => l.zone).join(' and ')} ÷ 0.34 km/s${assumed ? ', with the landing time <strong>assumed</strong> at T0 + 7.5 min (it is not known)' : ''}; the boom usually comes within about 30 s of its tick, before or after it.`;
  }
  $('rs-legend').innerHTML = `${boom} Band: ${esc(bands.join('; ') || 'none')}. ${S.scaleMode === 'launch' ? `Each trace is scaled to its largest swing in its launch window; louder parts (often the boom) are clipped at ${EXPLORER.clip}×.` : 'Each trace is scaled to its largest swing in the whole window.'}`;
}

/** "What you're seeing": bullets for this launch (lib/reading.js). */
function renderReading() {
  const stations = [...S.chans.values()].filter((ch) => ch.status !== 'missing' && ch.geom)
    .map((ch) => ({ net: ch.meta.net, sta: ch.meta.sta, kind: ch.kind, dPad: ch.geom.dPad }));
  // The texts are ours (lib/reading.js), with <strong> only; nothing from the data goes in.
  $('reading-list').innerHTML = readingNotes(S.launch, stations).map((n) => `<li>${n.html}</li>`).join('');
}

/** The legend under the plots: a sample of each mark drawn, in the canvas's colors. */
function renderKey() {
  const color = { liftoff: '--text', sound: '--le-line', boom: '--le-boom', landing: '--le-boom' };
  $('rs-key').innerHTML = legendItems(EXPLORER.speeds, S.landings).map((it) => {
    const dash = it.dash.length ? ` stroke-dasharray="${it.dash.join(' ')}"` : '';
    const style = `stroke: var(${color[it.mark]}); stroke-width: ${it.mark === 'boom' ? 2 : 1.4}`;
    const sample = it.mark === 'sound'
      ? `<svg width="34" height="14" aria-hidden="true"><line x1="1" y1="7" x2="33" y2="7" style="${style}"${dash}/></svg>`
      : `<svg width="14" height="16" aria-hidden="true"><line x1="7" y1="1" x2="7" y2="15" style="${style}"${dash}${it.mark === 'liftoff' ? ' opacity="0.6"' : ''}/></svg>`;
    return `<li>${sample}<span>${esc(it.label)}</span></li>`;
  }).join('') + (S.detailKey ? `<li id="rs-key-selected"><svg width="34" height="14" aria-hidden="true"><polyline points="1,7 5,3 9,11 13,4 17,10 21,5 25,9 29,6 33,7" fill="none" style="stroke: var(--le-select); stroke-width: 1.4"/></svg><span>${esc(SELECTED_NOTE)}</span></li>` : '');
}

/** Channels that can be shown in detail (they have a record), nearest first. */
function detailChoices() {
  return sortedChans().filter((ch) => ch.status === 'shown' && ch.geom);
}

/** The sensor shown in detail when the reader has not chosen one (view-state.js). */
function autoDetail() {
  return autoDetailKey(detailChoices(), S.selected);
}

function renderDetailOptions() {
  const sel = $('detail-select');
  const opts = detailChoices();
  if (!opts.length) { sel.innerHTML = ''; return; }
  if (!S.detailKey || !opts.find((ch) => ch.key === S.detailKey)) S.detailKey = autoDetail();
  sel.innerHTML = opts.map((ch) => `<option value="${esc(ch.key)}">${esc(labelOf(ch.meta))} (${ch.kind}, ${ch.geom.dPad.toFixed(0)} km)</option>`).join('');
  sel.value = S.detailKey;
}

function setDetail(key) {
  if (!S.chans.get(key)?.phys) return;
  audio.stop();
  S.detailKey = key;
  $('detail-select').value = key;
  rs.select(key);
  renderDetail();
}

function renderDetail() {
  const ch = S.chans.get(S.detailKey);
  if (!ch?.phys) { $('detail-card').hidden = true; return; }
  $('detail-card').hidden = false;
  const band = bandOf(ch.kind);
  const { dPad, dLz } = ch.geom;
  detail.setData({
    t0Ms: S.t0Ms, preSec: S.preSec, postSec: S.postSec,
    label: `${labelOf(ch.meta)}, ${dPad.toFixed(0)} km from the pad`,
    unit: ch.phys.unit, bandLabel: `${band.lo}–${band.hi} Hz`,
    filtered: processed(ch, band), raw: ch.phys,
    soundSec: EXPLORER.speeds.map((v) => soundTime(dPad, v)),
    booms: boomTimes(S.landings, dLz, EXPLORER),
    tag: trustOf(ch, band).tag,
  });
  // The spectrogram is not band-passed: its amplitudes are checked over its own frequencies.
  const spec = detail.colorRange;
  const specBand = Number.isFinite(spec.fLo) ? { id: `spec ${spec.fLo}-${spec.fHi}`, lo: spec.fLo, hi: spec.fHi } : null;
  $('detail-spec-scale').textContent = spectrogramCaption({ unit: ch.phys.unit, lo: spec.lo, hi: spec.hi,
    approx: trustOf(ch, specBand).approx });
  fillSpeedups(ch.phys.sampleRate);
  audioNote();
}

function fillSpeedups(sr) {
  const { min, max } = allowedSpeedUps(sr);
  const choices = [50, 100, 200, 400, 800, 1600].filter((k) => k >= min && k <= max);
  const sel = $('speedup');
  const old = Number(sel.value) || 200;
  sel.innerHTML = choices.map((k) => `<option value="${k}">${k}×</option>`).join('');
  sel.value = String(choices.includes(old) ? old : choices.includes(200) ? 200 : choices[0]);
}

function audioNote() {
  const ch = S.chans.get(S.detailKey);
  if (!ch?.phys) return;
  const k = Number($('speedup').value);
  const band = bandOf(ch.kind);
  const secs = (S.preSec + S.postSec) / k;
  $('audio-note').textContent = `Played ${k} times faster: a ${band.lo}–${band.hi} Hz wiggle becomes a ${band.lo * k}–${band.hi * k} Hz sound, and the ${Math.round((S.preSec + S.postSec) / 60)} minutes take ${secs.toFixed(1)} s. The loudest moment is set to full volume, so turn your speakers down first.`;
}

function togglePlay() {
  if (audio.isPlaying) { audio.stop(); return; }
  const ch = S.chans.get(S.detailKey);
  if (!ch?.phys) return;
  const tr = processed(ch, bandOf(ch.kind));
  const k = Number($('speedup').value);
  try {
    audio.play(tr.data, tr.sampleRate, k, {
      dataStartSec: (tr.startMs - S.t0Ms) / 1000,
      fromSec: -S.preSec,
      toSec: S.postSec,
      onTime: (sec) => { detail.setCursor(sec); rs.setCursor(sec); },
      onEnd: () => {
        $('play').textContent = '▶ Listen';
        detail.setCursor(null);
        rs.setCursor(null);
      },
    });
    $('play').textContent = '■ Stop';
  } catch (err) {
    $('audio-note').textContent = err.message;
  }
}

function couplingOptions() {
  return COUPLING_PAIRS.filter((p) => p.site === S.site).map((p) => {
    const pr = findChan(p.station, p.pressure);
    const se = findChan(p.station, p.seismic);
    const ok = pr?.status === 'shown' && se?.status === 'shown';
    let why = '';
    if (!ok) {
      const gone = [pr, se].filter((c) => !c || c.status === 'missing');
      why = gone.length ? 'no data' : 'not loaded: tick it in the station list';
    }
    return { ...p, pr, se, ok, why };
  });
}

function renderCoupling() {
  const opts = couplingOptions();
  const sel = $('coupling-select');
  if (!opts.length) {
    $('coupling-card').hidden = true;
    return;
  }
  $('coupling-card').hidden = false;
  if (!opts[S.couplingIdx]?.ok) {
    const first = opts.findIndex((o) => o.ok);
    if (first >= 0) S.couplingIdx = first;
  }
  sel.innerHTML = opts.map((o, i) => `<option value="${i}">${esc(o.station)} (${esc(o.pressure)} + ${esc(o.seismic)})${o.ok ? '' : `: ${esc(o.why)}`}</option>`).join('');
  sel.value = String(S.couplingIdx);
  const o = opts[S.couplingIdx];
  const tbody = $('coupling-table').querySelector('tbody');
  if (!o?.ok) {
    coupling.clear();
    $('coupling-canvas').hidden = true;
    $('coupling-empty').hidden = false;
    $('coupling-empty').textContent = `${o?.station || 'This site'}: ${o?.why || 'no pair available'}.`;
    tbody.innerHTML = '';
    return;
  }
  $('coupling-canvas').hidden = false;
  $('coupling-empty').hidden = true;
  // One band for both sensors, so the ratio compares like with like, filtered with zero
  // phase so neither record is shifted (as tools/stage0/coupling.py).
  const band = bandOf('pressure');
  const p = processed(o.pr, band, { zeroPhase: true });
  const s = processed(o.se, band, { zeroPhase: true });
  const { dPad, dLz } = o.pr.geom;
  const win = phaseWindows(dPad, S.landings, dLz);
  const windows = [{ name: 'Launch window', from: win.launch[0], to: win.launch[1] },
    ...win.booms.map((b) => ({ name: `Boom window (${b.zone})`, from: b.from, to: b.to }))];
  const results = windows.map((w) => ({ w, c: couplingIn(p, s, S.t0Ms, w.from, w.to) }));
  const tp = trustOf(o.pr, band);
  const ts = trustOf(o.se, band);
  const tr = jointTag(tp, ts);
  coupling.setData({ t0Ms: S.t0Ms, preSec: S.preSec, postSec: S.postSec, windows,
    marks: results.filter((r) => Number.isFinite(r.c.tSec)).map((r) => r.c.tSec),
    pressure: { label: `${labelOf(o.pr.meta)}: pressure, ${band.lo}–${band.hi} Hz`, unit: 'Pa', trace: p, tag: tp.tag },
    seismic: { label: `${labelOf(o.se.meta)}: ground velocity, ${band.lo}–${band.hi} Hz`, unit: o.se.phys.unit, trace: s, tag: ts.tag } });
  tbody.innerHTML = results.map(({ w, c }) => {
    const range = `${uminus((w.from / 60).toFixed(1))} to ${uminus((w.to / 60).toFixed(1))} min`;
    const um = (x) => Number((x * 1e6).toPrecision(2));
    let ratio = '–';
    const approx = tr ? `, ${tr}` : '';
    if (Number.isFinite(c.ratio) && c.seen) {
      ratio = `<strong>${um(c.ratio)} µm/s per Pa</strong>${approx} <span class="hint">(${esc(fmtSci(c.ratio))} m/s per Pa)</span>`;
    } else if (Number.isFinite(c.ratio)) {
      ratio = `<span class="le-bad">below the seismic noise</span> <span class="hint">(at most ${um(c.ratio)} µm/s per Pa${approx})</span>`;
    }
    const snr = Number.isFinite(c.snr) ? ` <span class="hint">(${c.snr.toFixed(1)} × noise)</span>` : '';
    return `<tr><td>${esc(w.name)} <span class="hint">${esc(range)}</span></td>
      <td class="num">${esc(withTag(fmtAmp(c.pPeak, 'Pa'), tp.tag))}${Number.isFinite(c.tSec) ? ` <span class="hint">at ${uminus((c.tSec / 60).toFixed(2))} min</span>` : ''}</td>
      <td class="num">${esc(withTag(fmtAmp(c.vPeak, 'm/s'), ts.tag))}${snr}</td>
      <td class="num">${esc(withTag(fmtAmp(c.vNoise, 'm/s'), ts.tag))}</td>
      <td>${ratio}</td>
      <td class="num">${Number.isFinite(c.cc) ? c.cc.toFixed(2) : '–'}</td></tr>`;
  }).join('');
  // Our own words and numbers only (nothing from the data), so innerHTML is safe; the link
  // follows the guide links' pattern (index.html).
  $('coupling-method').innerHTML = `Each row is one window at this site: the launch window, when sound from the launch can arrive, or a boom window, when the booster's boom can (<a href="../../apps/launch-explorer/#launch-and-boom-windows" target="_blank" rel="noopener">how the windows are set ↗<span class="visually-hidden"> (opens in a new tab)</span></a>). The pressure peak is the largest swing in the window; the ground peak is the largest within ${COUPLING.halfSec} s of it (blue lines). A ratio is given only where the ground peak is at least ${COUPLING.minSnr} times the seismic noise before it: the ${COUPLING.noisePercentile}th percentile of |v| from ${-COUPLING.noiseSec[0]} to ${-COUPLING.noiseSec[1]} s before the pressure peak (about the largest swing in that minute). Otherwise the seismometer did not clearly feel the air wave, and the ratio is only an upper bound. Correlation: how alike the two records are in those ${2 * COUPLING.halfSec} s (1: the same shape; up to ${COUPLING.maxLagSec} s of lag allowed). Both records are band-passed at ${band.lo}–${band.hi} Hz, forward and backward, so neither is shifted in time.${tr ? ' Values marked approx. come from one sensitivity per sensor (live data: the full response is not removed), so the ratio is approximate too.' : ''}`;
}

function renderCredits() {
  const nets = new Set();
  for (const ch of S.chans.values()) if (ch.status === 'shown') nets.add(ch.meta.net);
  const launchCredits = S.launch.credits || (S.launch.source === 'gcat' ? ['gcat', 'll2'] : S.launch.source === 'upload' ? [] : ['ll2']);
  const items = creditItems([...nets], launchCredits);
  if (S.launch.source === 'upload') items.splice(items.length - 1, 0, { text: 'Launch time and site: from your uploaded list (it stays in this browser).' });
  showCredits($('credits'), items);
}

// ------------------------------------------------------------------ CSV

function downloadTable() {
  const zones = S.landings.map((l) => l.zone);
  const head = ['station', 'channel', 'location', 'kind', 'km_to_pad', ...zones.map((z) => `km_to_${z}`),
    'sound_0.34_s', ...zones.map((z) => `boom_${z}_s`), 'band_hz', 'launch_window_peak', 'max_peak', 'unit', 'status', 'calibration'];
  const lines = [csvRow(head)];
  for (const ch of sortedChans()) {
    if (!ch.geom) continue;
    const { dPad, dLz } = ch.geom;
    const booms = boomTimes(S.landings, dLz, EXPLORER);
    let peaks = ['', '', '', ''];
    let calibration = '';
    if (ch.status === 'shown') {
      const r = rowFor(ch);
      peaks = [`${r.band.lo}-${r.band.hi}`, r.launchPeak.toPrecision(3), r.maxPeak.toPrecision(3), r.unit];
      calibration = calibrationText(trustOf(ch, r.band));
    }
    lines.push(csvRow([`${ch.meta.net}.${ch.meta.sta}`, ch.meta.cha, ch.meta.loc ?? '', ch.kind, dPad.toFixed(1),
      ...zones.map((z) => dLz[z].toFixed(1)), soundTime(dPad, 0.34).toFixed(0),
      ...booms.map((b) => b.tSec.toFixed(0)), ...peaks,
      ch.status === 'missing' ? `not available: ${ch.reason}` : ch.status, calibration]));
  }
  const day = new Date(S.t0Ms).toISOString().slice(0, 10);
  const name = (S.launch.title || S.launch.name).replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  downloadCsv(`${day}-${name}-stations.csv`, lines);
}

// ------------------------------------------------------------------ the address (view-state.js)

/** The view as address settings. */
function currentView() {
  const order = sortedChans().filter((ch) => ch.status !== 'missing').map((ch) => ch.key);
  return { band: S.bandId, scale: S.scaleMode, show: showParam(S.selected, S.defaultSelected, order),
    detail: detailParam(S.detailKey, autoDetail()) };
}

/** After a change by the reader: write the view into the address, one history entry each. */
function saveView() {
  saveState(VIEW, currentView(), { push: true });
}

/** Take the view from the address's settings (on load, and on Back and Forward). */
function applyView(st) {
  S.bandId = st.band;
  S.scaleMode = st.scale;
  $('band').value = S.bandId;
  $('scale').value = S.scaleMode;
  const usable = [...S.chans.values()].filter((ch) => ch.status !== 'missing').map((ch) => ch.key);
  S.selected = selectionFrom(st.show, S.defaultSelected, usable);
  const d = st.detail ? S.chans.get(st.detail) : null;
  S.detailKey = d && d.status !== 'missing' ? d.key : null;
}

/** Back or Forward: the view of that entry; only records not loaded yet are fetched. */
async function onPopState() {
  if (!S.launch || !rs) return;
  audio.stop();
  applyView(readState(location.search, VIEW));
  await loadWaveforms(toLoad());
  fillStationTable();
  drawMap();
  render();
  settle();
}

// ------------------------------------------------------------------ helpers

/** The map tiles (an outside server) did not load: say so, and that the markers still work. */
function tilesFailed() {
  const el = $('map-tiles-note');
  el.textContent = 'The map tiles (OpenStreetMap, from tile.openstreetmap.org, outside this site) could not load, so the map may be blank. The station markers still work: click one, or Tab to it and press Enter, to show it and open its spectrogram below.';
  el.classList.add('le-warn');
}

/** An error message replaces the view (body[data-app-state] = 'error'). */
function fail(text) {
  S.failed = true;
  setStatus(text, true);
  setAppState('error', text);
}

/** After a change: 'ready', unless an error replaced the view and still nothing is shown. */
function settle() {
  if ([...S.chans.values()].some((ch) => ch.status === 'shown')) S.failed = false;
  if (S.failed) setAppState('error', $('status').textContent);
  else setAppState('ready');
}

function setStatus(text, isError = false) {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('error', !!isError);
  el.hidden = !text;
}

function debounce(fn, ms) {
  let t = 0;
  return () => { clearTimeout(t); t = setTimeout(fn, ms); };
}

