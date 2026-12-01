// Station Day Viewer: one channel for one UTC day, with every launch of that day on it.
//
// A port of the Shake project's School Shake Viewer (docs/developers/station-day-viewer.md)
// for FDSN stations near Vandenberg and the Cape. Address:
//   ?station=NET.STA.LOC.CHA&date=YYYY-MM-DD   a live day, fetched hour by hour
//   ?sample=<slug>                              an offline sample day (data/day-samples/)
//   &t=HH:MM:SS  zoom there (a launch's T0 zooms to that launch)  &band=<id>  &rows=<min>
// With neither station nor sample, the page waits for a choice.
//
// Pieces: lib/day-view.js (address, pieces, gaps, scale, hourly noise, marks), lib/day-flags.js
// (the launches' marks), lib/day-time.js (UTC days, local time), lib/helicorder.js; views:
// helicorder-view.js, noise-view.js, zoom-view.js; listen: launch-explorer/audio.js.
import { FdsnSource, SampleSource } from '../data/datasource.js';
import { dataCenterFor } from '../lib/fdsn.js';
import { esc, setupEmbed, followDocsTheme, showCredits, showSourceBadge, downloadCsv, downloadText } from '../ui/page.js';
import { BANDS, bandFor, creditItems, CREDITS, dayStationGroups } from '../config.js';
import { normalizeLaunch, explorerHref, landsOnLand, SITES } from '../lib/launch.js';
import { toPhysical } from '../lib/units.js';
import { distanceKm } from '../lib/geo.js';
import { allowedSpeedUps } from '../lib/audify.js';
import { bridgeGaps, restoreGaps } from '../lib/helicorder.js';
import * as DV from '../lib/day-view.js';
import {
  utcDayRange, utcDateOf, addDays, fmtUtc, fmtLocal, fmtWhen, fmtDuration, nearestSite, timeZoneFor,
  tzAbbrev, HOUR_MS, MIN_MS,
} from '../lib/day-time.js';
import {
  dayFlags, flagLegend, collectLaunches, uploadedLaunches, UPLOAD_STORE_KEY, MARK_RANGE_KM,
} from '../lib/day-flags.js';
import { bandpass } from '../launch-explorer/process.js';
import { TraceAudio } from '../launch-explorer/audio.js';
import { HelicorderView } from './helicorder-view.js';
import { NoiseView } from './noise-view.js';
import { ZoomView, fmtValue, bandText } from './zoom-view.js';

const $ = (id) => document.getElementById(id);
const DAY_BASE = new URL('../../data/day-samples/', import.meta.url);
const PARALLEL = 4; // hourly requests in flight at once
const ZOOM_MINUTES = [2, 5, 10, 20, 30, 60];
const SPEED_UPS = [25, 50, 100, 200, 400, 800, 1600];
const KIND_WORDS = { pressure: 'pressure sensor (infrasound microphone or microbarometer)', seismic: 'seismometer, vertical ground velocity' };

const S = {
  dayId: 0, // counts days opened; replies for an older day are dropped
  daySamples: [], // data/day-samples/index.json entries
  sample: null, // the entry when showing an offline sample day
  source: null,
  station: null, // {net, sta, loc, cha} as loaded
  channel: null, // its metadata
  date: null,
  day: null, // {startMs, endMs}
  tz: null,
  site: null,
  pieces: [],
  record: null, // {startMs, sampleRate, data} counts
  phys: null, // {data, unit, approx} or null (counts only)
  raw: null, // {startMs, sampleRate, data}: physical (or counts), not band-passed
  filtered: null, // the same, in the band
  bandId: 'auto',
  rowMin: DV.DEFAULT_ROW_MINUTES,
  gain: 1,
  background: NaN,
  hours: [],
  gaps: [],
  launches: null, // all known launches (once)
  flags: [],
  marks: [], // all of this station's marks
  zoom: null, // {startMs, endMs}
  zoomFlagT0: null, // T0 of the launch zoomed to, if any
  zoomLenMin: 10,
  customZoomMin: null,
  noiseLog: true,
};

const audio = new TraceAudio();
let heli = null;
let noise = null;
let zoomView = null;

main().catch((err) => setStatus(`Something went wrong: ${err.message}`, 'error'));

// ------------------------------------------------------------------ start

async function main() {
  setupEmbed();
  followDocsTheme(() => redrawAll());
  heli = new HelicorderView($('heli'), {
    tipEl: $('heli-tip'),
    liveEl: $('heli-readout'), // the keyboard cursor's time and marks, read aloud
    onPick: (ms) => zoomAt(ms),
    onPickFlag: (flag) => zoomToFlag(flag),
    onPickMark: (mark) => zoomAt(mark.timeMs),
  });
  noise = new NoiseView($('noise'), {
    tipEl: $('noise-tip'),
    liveEl: $('noise-live'),
    onPickHour: (hourStartMs) => zoomAt(hourStartMs + HOUR_MS / 2, 60),
  });
  zoomView = new ZoomView($('zoom-wave'), $('zoom-spec'), {
    onPoint: (p) => zoomReadout(p),
    onPick: (ms) => {
      $('mark-time').value = fmtUtc(ms);
      $('mark-note').focus();
    },
  });
  fillStaticMenus();
  wireControls();

  try {
    S.daySamples = await SampleSource.list({ base: DAY_BASE });
  } catch {
    S.daySamples = [];
  }
  fillSampleList();

  const a = DV.parseDayAddress(location.search);
  if (a.band && (a.band === 'raw' || BANDS.some((b) => b.id === a.band))) S.bandId = a.band;
  if (a.rowMin) S.rowMin = a.rowMin;
  $('band').value = S.bandId;
  $('rows').value = String(S.rowMin);
  const date = a.date ?? addDays(utcDateOf(Date.now()), -1);
  $('pick-date').value = date;
  fillStationMenu(date, a.station);
  if (a.errors.length) showPickError(a.errors.join(' '));
  const len = Number(new URLSearchParams(location.search).get('len'));
  const lenMin = ZOOM_MINUTES.includes(len) ? len : null;
  if (a.sample) await openDay({ sample: a.sample, t: a.t, lenMin });
  else if (a.station && a.date) await openDay({ station: a.station, date: a.date, t: a.t, lenMin });
}

function fillStaticMenus() {
  $('band').innerHTML = [...BANDS.map((b) => `<option value="${esc(b.id)}">${esc(b.label)}</option>`),
    '<option value="raw">Unfiltered (no band-pass)</option>'].join('');
  $('rows').innerHTML = DV.ROW_MINUTES.map((m) => `<option value="${m}">${m} min</option>`).join('');
  fillZoomMenu();
}

function fillZoomMenu() {
  const opts = ZOOM_MINUTES.map((m) => `<option value="${m}">${m} min</option>`);
  if (S.customZoomMin) opts.unshift(`<option value="custom">${S.customZoomMin} min (this launch)</option>`);
  $('zoom-len').innerHTML = opts.join('');
  $('zoom-len').value = S.customZoomMin ? 'custom' : String(S.zoomLenMin);
}

function fillSampleList() {
  const ul = $('day-samples');
  if (!S.daySamples.length) {
    $('samples-box').hidden = true;
    return;
  }
  ul.innerHTML = S.daySamples.map((s) => {
    const mb = s.sizeBytes ? ` (${(s.sizeBytes / 1e6).toFixed(1)} MB)` : '';
    return `<li><a href="?sample=${encodeURIComponent(s.slug)}"><strong>${esc(s.title)}</strong></a>${esc(mb)}.
      ${esc(s.blurb ?? '')}</li>`;
  }).join('');
}

/** The station menu: the picker's groups for that day (location codes depend on the date). */
function fillStationMenu(date, want = null) {
  const sel = $('pick-station');
  const old = want ? DV.stationCode(want) : sel.value;
  const groups = dayStationGroups(utcDayRange(date) ? date : utcDateOf(Date.now()));
  sel.innerHTML = groups.map((g) => `<optgroup label="${esc(g.label)}">${g.stations.map((s) => {
    const code = DV.stationCode(s);
    const what = s.kind === 'pressure' ? 'pressure' : 'seismic';
    return `<option value="${esc(code)}">${esc(`${s.net}.${s.sta} ${s.cha} (${what})${s.note ? ` · ${s.note}` : ''}`)}</option>`;
  }).join('')}</optgroup>`).join('');
  if (old && [...sel.options].some((o) => o.value === old)) {
    sel.value = old;
    if (want) $('pick-text').value = '';
  } else if (want) {
    $('pick-text').value = DV.stationCode(want); // not in the menu: shown as typed
  }
}

function wireControls() {
  $('pick-date').addEventListener('change', () => fillStationMenu($('pick-date').value));
  // A station chosen from the menu wins over one typed before (or copied from the address).
  $('pick-station').addEventListener('change', () => { $('pick-text').value = ''; });
  $('pick-form').addEventListener('submit', (e) => {
    e.preventDefault();
    showPickError('');
    const date = $('pick-date').value;
    if (!utcDayRange(date)) { showPickError('Choose a day.'); return; }
    let station;
    const typed = $('pick-text').value.trim();
    if (typed) {
      const r = DV.parseStationCode(typed);
      if (r.error) { showPickError(r.error); return; }
      station = r.station;
    } else {
      station = DV.parseStationCode($('pick-station').value).station;
    }
    if (!station) { showPickError('Choose a station or type a channel.'); return; }
    if (Date.parse(`${date}T00:00:00Z`) > Date.now()) { showPickError('That day has not happened yet.'); return; }
    location.search = DV.dayAddress({ station, date });
  });
  $('band').addEventListener('change', async () => {
    S.bandId = $('band').value;
    if (S.record) await applyBand();
    updateAddress();
  });
  $('rows').addEventListener('change', () => {
    S.rowMin = Number($('rows').value);
    heli.setRowMinutes(S.rowMin);
    updateAddress();
  });
  $('size-down').addEventListener('click', () => setGain(S.gain / 1.5));
  $('size-up').addEventListener('click', () => setGain(S.gain * 1.5));
  $('zoom-len').addEventListener('change', () => {
    const v = $('zoom-len').value;
    if (v === 'custom') return;
    S.zoomLenMin = Number(v);
    S.customZoomMin = null;
    fillZoomMenu();
    if (S.zoom) zoomAt((S.zoom.startMs + S.zoom.endMs) / 2);
  });
  $('zoom-prev').addEventListener('click', () => slideZoom(-0.5));
  $('zoom-next').addEventListener('click', () => slideZoom(0.5));
  $('speedup').addEventListener('change', () => { audio.stop(); audioNote(); });
  $('play').addEventListener('click', togglePlay);
  for (const r of document.querySelectorAll('input[name="freq-axis"]')) {
    r.addEventListener('change', () => zoomView.setLogFreq(r.value === 'log' && r.checked));
  }
  for (const r of document.querySelectorAll('input[name="noise-axis"]')) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      S.noiseLog = r.value === 'log';
      noise.setLog(S.noiseLog);
    });
  }
  $('noise-csv').addEventListener('click', downloadNoise);
  $('mark-form').addEventListener('submit', (e) => { e.preventDefault(); addMarkFromForm(); });
  $('marks-csv').addEventListener('click', () => saveMarksFile('csv'));
  $('marks-json').addEventListener('click', () => saveMarksFile('json'));
  $('marks-file').addEventListener('change', loadMarksFile);
  $('marks-list').addEventListener('click', onMarksListClick);
  $('launch-table').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-flag]');
    if (b) zoomToFlag(S.flags[Number(b.dataset.flag)]);
  });
  $('gap-note').addEventListener('click', (e) => {
    if (e.target.closest('#retry-hours')) retryMissing();
  });
}

// ------------------------------------------------------------------ loading a day

/**
 * Open a day: {sample, t} for an offline sample day, {station, date, t} for a live one.
 */
async function openDay(spec) {
  const myId = ++S.dayId;
  audio.stop();
  Object.assign(S, { zoom: null, zoomFlagT0: null, customZoomMin: null, record: null, flags: [], sample: null });
  fillZoomMenu();
  $('workspace').hidden = true;
  try {
    if (spec.sample) await loadSample(spec.sample, myId);
    else await loadLive(spec.station, spec.date, myId);
  } catch (err) {
    if (myId !== S.dayId) return;
    setStatus(err.message, 'error');
    const code = spec.station ? DV.stationCode(spec.station) : null;
    const offline = code && S.daySamples.find((s) => s.station === code && s.date === spec.date);
    if (offline) {
      $('status').insertAdjacentHTML('beforeend', ` This day also comes with the site:
        <a href="?sample=${encodeURIComponent(offline.slug)}">open the offline copy</a>.`);
    }
    return;
  }
  if (myId !== S.dayId) return;
  await showDay(myId);
  if (myId !== S.dayId) return;
  if (spec.t != null) {
    const flag = S.flags.find((f) => Math.abs(f.t0Ms - spec.t) <= 2 * MIN_MS);
    if (flag && !spec.lenMin) zoomToFlag(flag);
    else zoomAt(spec.t, spec.lenMin);
  }
}

async function loadSample(slug, myId) {
  const entry = S.daySamples.find((s) => s.slug === slug);
  if (!entry) throw new Error(`There is no offline sample day called "${slug}". Pick one below.`);
  setStatus(`Opening the offline sample day ${entry.title}…`);
  const source = new SampleSource(slug, { base: DAY_BASE });
  const { channels } = await source.getChannels();
  const ch = channels[0];
  if (!ch) throw new Error('The sample day has no channel in its stations.json.');
  const day = utcDayRange(entry.date);
  const r = await source.getWaveforms([{ net: ch.net, sta: ch.sta, loc: ch.loc, cha: ch.cha }], day.startMs, day.endMs);
  if (myId !== S.dayId) return;
  Object.assign(S, {
    sample: entry, source, channel: ch, station: { net: ch.net, sta: ch.sta, loc: ch.loc, cha: ch.cha },
    date: entry.date, day,
    pieces: [{ ...day, trace: r.traces[0] ?? null, reason: r.missing[0]?.reason ?? null }],
  });
}

async function loadLive(req, date, myId) {
  const day = utcDayRange(date);
  if (!day) throw new Error('The address has no readable day.');
  const code = DV.stationCode(req);
  const center = dataCenterFor(req.net); // throws for network AM
  const source = new FdsnSource();
  setStatus(`Asking ${center.name} about ${code}…`);
  const { channels, missing } = await source.getChannels([req], day.startMs + DAY_MS_HALF);
  if (myId !== S.dayId) return;
  const ch = channels.find((c) => req.loc === '*' || c.loc === (req.loc ?? '')) ?? channels[0];
  if (!ch) {
    throw new Error(`${code} on ${date}: ${missing[0]?.reason ?? 'not found'}. Check the code and the day, or pick a station from the list.`);
  }
  const station = { net: ch.net, sta: ch.sta, loc: ch.loc, cha: ch.cha };
  const pieces = DV.hourPieces(day.startMs, day.endMs).map((p) => ({ ...p, trace: null, reason: null }));
  Object.assign(S, { source, channel: ch, station, date, day, pieces });
  const perHourMb = (ch.sampleRate * 3600 * 1.5) / 1e6;
  setStatus(`Loading ${DV.stationCode(station)} from ${center.name}: 0 of ${pieces.length} hours (about ${perHourMb.toFixed(1)} MB each)…`);
  await fetchPieces(pieces, myId, (done) => {
    setStatus(`Loading ${DV.stationCode(station)} from ${center.name}: ${done} of ${pieces.length} hours…`);
  });
}

const DAY_MS_HALF = 12 * HOUR_MS;

/**
 * A piece that failed (the data center could not be reached, or answered with an error), as
 * opposed to one it answered "no data" for: only failures are worth trying again.
 */
const pieceFailed = (p) => !p.trace && !!p.reason && !/^no data\b/i.test(p.reason);

/** Fetch the pieces that have no data yet (or only `only`), PARALLEL at a time. */
async function fetchPieces(pieces, myId, onProgress, only = null) {
  const todo = only ?? pieces.filter((p) => !p.trace);
  let next = 0;
  let done = pieces.length - todo.length;
  const worker = async () => {
    while (next < todo.length && myId === S.dayId) {
      const p = todo[next++];
      try {
        const r = await S.source.getWaveforms([S.station], p.startMs, p.endMs);
        p.trace = r.traces[0] ?? null;
        p.reason = p.trace ? null : (r.missing[0]?.reason ?? 'no data');
      } catch (err) {
        p.reason = err.message;
      }
      done++;
      if (myId === S.dayId) onProgress(done);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
}

async function retryMissing() {
  const myId = S.dayId;
  const failed = S.pieces.filter(pieceFailed);
  if (!failed.length || !S.source?.live) return;
  for (const p of failed) p.reason = null;
  setStatus(`Trying ${failed.length} hour${failed.length > 1 ? 's' : ''} again…`);
  await fetchPieces(S.pieces, myId, (done) => setStatus(`Trying again: ${done} of ${S.pieces.length} hours…`), failed);
  if (myId !== S.dayId) return;
  const zoom = S.zoom;
  await showDay(myId);
  if (zoom) showZoom(zoom);
}

/** Put the pieces together, convert, find gaps, flags and marks, and draw everything. */
async function showDay(myId) {
  const rec = DV.assemblePieces(S.pieces, S.day.startMs, S.day.endMs);
  const code = DV.stationCode(S.station);
  if (!rec) {
    const why = [...new Set(S.pieces.map((p) => p.reason).filter(Boolean))].join('; ');
    setStatus(`No data for ${code} on ${S.date}${why ? ` (${why})` : ''}. Try another day or station.`, 'error');
    return;
  }
  S.record = rec;
  S.phys = toPhysical(rec.data, S.channel);
  S.site = nearestSite(S.channel);
  S.tz = timeZoneFor(S.channel);
  S.gaps = DV.noDataSpans(rec.data, rec.sampleRate, rec.startMs, { endMs: S.day.endMs })
    .map((g) => ({ ...g, label: DV.gapLabel(g) }));
  setStatus('Looking up the launches…');
  try {
    S.launches ??= await loadLaunches();
  } catch {
    S.launches = [];
  }
  if (myId !== S.dayId) return;
  S.flags = dayFlags(S.launches, S.channel, S.day.startMs, S.day.endMs, { tz: S.tz });
  loadMarks();
  $('workspace').hidden = false;
  showSourceBadge($('source-badge'), S.source);
  $('source-badge').hidden = false;
  renderSummary();
  renderLaunches();
  renderGaps();
  renderMarks();
  showDayCredits();
  heli.setRowMinutes(S.rowMin);
  heli.setFlags(S.flags);
  heli.setGaps(S.gaps);
  heli.setZoom(null);
  noise.setFlags(S.flags);
  noise.setGaps(S.gaps);
  noise.setLog(S.noiseLog);
  zoomView.setFlags(S.flags);
  $('zoom-card').hidden = true;
  await applyBand();
  if (myId !== S.dayId) return;
  setStatus('');
  $('pick-date').value = S.date; // the picker shows the day shown
  fillStationMenu(S.date, S.station);
  updateAddress();
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/** Every launch the Launch List knows: recent.json, the samples, and an uploaded list. */
async function loadLaunches() {
  const recent = [];
  try {
    const d = await getJson('../data/launches/recent.json');
    for (const raw of d.launches ?? []) {
      try { recent.push(normalizeLaunch(raw, { source: 'll2' })); } catch { /* skip a bad record */ }
    }
  } catch { /* no recent list: samples and uploads only */ }
  let samples = [];
  try {
    const index = await SampleSource.list();
    samples = (await Promise.all(index.map(async (s) => {
      try {
        const raw = await new SampleSource(s.slug).getLaunch();
        return normalizeLaunch({ ...raw, sample: s.slug, title: raw.title ?? s.title }, { source: raw.source ?? 'sample' });
      } catch {
        return null;
      }
    }))).filter(Boolean);
  } catch { /* no samples */ }
  let upload = [];
  try {
    upload = uploadedLaunches(sessionStorage.getItem(UPLOAD_STORE_KEY), collectLaunches({ recent, samples }));
  } catch { /* storage blocked */ }
  return collectLaunches({ recent, samples, upload });
}

// ------------------------------------------------------------------ band, helicorder, noise

function bandNow() {
  if (S.bandId === 'raw') return null;
  return bandFor(S.bandId, S.site ?? 'vandenberg', S.channel?.kind ?? 'seismic');
}

/** The whole day band-passed at once: gaps bridged, filtered, put back (lib/helicorder.js). */
function filterDay(data, sampleRate, band) {
  const { filled, gaps } = bridgeGaps(data);
  const out = bandpass(filled, sampleRate, band, { taperSec: 30 });
  return restoreGaps(out, gaps);
}

async function applyBand() {
  const myId = S.dayId;
  const band = bandNow();
  const rec = S.record;
  const data = S.phys ? S.phys.data : rec.data;
  S.raw = { startMs: rec.startMs, sampleRate: rec.sampleRate, data };
  if (band) {
    setStatus(`Filtering the day (${bandText(band)})…`);
    await new Promise((r) => setTimeout(r, 30)); // let the status show
    if (myId !== S.dayId) return;
    S.filtered = { ...S.raw, data: filterDay(data, rec.sampleRate, band) };
  } else {
    S.filtered = S.raw;
  }
  S.background = DV.backgroundLevel(S.filtered.data, rec.sampleRate);
  S.hours = DV.hourlyNoise(S.filtered.data, rec.sampleRate, rec.startMs, S.day.startMs);
  heli.setDay({
    startMs: S.day.startMs, endMs: S.day.endMs, tz: S.tz, data: S.filtered.data,
    sampleRate: rec.sampleRate, dataStartMs: rec.startMs, unit: unitNow(), kind: S.channel.kind,
  });
  heli.setScale(scaleNow());
  heli.setMarks(dayMarks());
  noise.setData({
    startMs: S.day.startMs, endMs: S.day.endMs, tz: S.tz, hours: S.hours, unit: unitNow(), bandLabel: bandLabel(),
  });
  noise.setMarks(dayMarks());
  renderLegend();
  if (S.zoom) showZoom(S.zoom);
  setStatus('');
}

const unitNow = () => (S.phys ? S.phys.unit : 'counts');
const bandLabel = () => (bandNow() ? bandText(bandNow()) : 'unfiltered');

function scaleNow() {
  const per = DV.countsPerLine(S.background, S.gain);
  return Number.isFinite(per) && per > 0 ? per : 1;
}

function setGain(g) {
  S.gain = Math.max(1 / 30, Math.min(30, g));
  if (S.record) heli.setScale(scaleNow());
}

function redrawAll() {
  heli?.draw();
  noise?.draw();
  zoomView?.draw();
}

// ------------------------------------------------------------------ the page's words

function renderSummary() {
  const ch = S.channel;
  const code = DV.stationCode(S.station);
  const when = new Date(S.day.startMs).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  $('day-title').textContent = `${S.station.net}.${S.station.sta} ${S.station.cha} · ${when} (UTC)`;
  const rows = [];
  rows.push(['Channel', `${code} · ${KIND_WORDS[ch.kind] ?? ch.kind}${ch.sensor ? ` · ${ch.sensor}` : ''}`]);
  const site = S.site ? SITES[S.site] : null;
  if (site) {
    const p = site.mainPad;
    rows.push(['Where', `${ch.lat.toFixed(4)}, ${ch.lon.toFixed(4)} · ${distanceKm(ch.lat, ch.lon, p.lat, p.lon).toFixed(0)} km from ${p.name} (${site.name})`]);
  } else {
    rows.push(['Where', `${ch.lat.toFixed(4)}, ${ch.lon.toFixed(4)} · far from both launch sites, so times are UTC only`]);
  }
  const have = S.record.data.length ? 1 - countNaN(S.record.data) / S.record.data.length : 0;
  let data = `${S.record.sampleRate} samples/s · ${(100 * have).toFixed(1)}% of the day has data`;
  if (S.sample) {
    data += ` · offline sample day${S.sample.decimatedFrom ? `, reduced from ${S.sample.decimatedFrom} samples/s to keep the file small` : ''}`;
  } else {
    data += ` · from ${dataCenterFor(S.station.net).name}`;
  }
  rows.push(['Data', data]);
  const unit = unitNow();
  rows.push(['Units', unit === 'counts'
    ? 'counts (the metadata gives no sensitivity, so the record is not converted)'
    : `${unit === 'Pa' ? 'pascals (air pressure)' : 'meters per second (ground velocity)'}: counts divided by the sensor's sensitivity${S.phys?.approx ? ' (approximate)' : ''}`]);
  if (S.tz) rows.push(['Local time', `${tzAbbrev(S.day.startMs, S.tz)} at 00:00 UTC; the day starts at ${fmtLocal(S.day.startMs, S.tz, { seconds: false })} local time`]);
  $('day-summary').innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');

  const offer = !S.sample && S.daySamples.find((s) => s.station === code && s.date === S.date);
  $('offline-offer').hidden = !offer;
  if (offer) {
    $('offline-offer').innerHTML = `This day also comes with the site as an offline sample:
      <a href="?sample=${encodeURIComponent(offer.slug)}">open the offline copy</a> (no data center needed).`;
  }
}

function countNaN(a) {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== a[i]) n++;
  return n;
}

function launchOf(flag) {
  return S.launches?.find((l) => Date.parse(l.t0) === flag.t0Ms && l.name === flag.name) ?? null;
}

function renderLaunches() {
  const tbody = $('launch-table').tBodies[0];
  const cell = (marks) => (marks.length
    ? marks.map((m) => `${esc(fmtUtc(m.timeMs))}${m.zone ? ` <span class="muted">${esc(m.zone)}</span>` : ''}${m.assumed ? ' <span class="muted">(assumed landing time)</span>' : ''}`).join('<br>')
    : '<span class="muted">–</span>');
  if (!S.flags.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted">No launch in the Launch List this day.</td></tr>';
  } else {
    tbody.innerHTML = S.flags.map((f, i) => {
      const l = launchOf(f);
      const prev = f.t0Ms < S.day.startMs ? ' <span class="muted">(the day before)</span>' : '';
      const name = l ? `<a href="../launch-explorer/${esc(explorerHref(l, S.launches))}" title="Open it in the Launch Explorer">${esc(f.name)}</a>` : esc(f.name);
      const far = Number.isFinite(f.dPadKm) && f.dPadKm > MARK_RANGE_KM;
      const sounds = f.marks.filter((m) => m.kind === 'sound');
      const booms = f.marks.filter((m) => m.kind === 'boom');
      let noBoom = l?.landings?.length ? 'no landing on land' : '–';
      if (l && landsOnLand(l)) noBoom = far ? `too far (over ${MARK_RANGE_KM} km)` : 'landing zone position unknown';
      const soundCell = sounds.length || !far ? cell(sounds) : `<span class="muted">too far (over ${MARK_RANGE_KM} km)</span>`;
      const boomCell = booms.length ? cell(booms) : `<span class="muted">${noBoom}</span>`;
      return `<tr>
        <td>${esc(fmtUtc(f.t0Ms))} UTC${prev}${S.tz ? `<br><span class="muted">${esc(fmtLocal(f.t0Ms, S.tz))}</span>` : ''}</td>
        <td class="dv-name">${name}</td>
        <td class="num">${Number.isFinite(f.dPadKm) ? f.dPadKm.toFixed(1) : '–'}</td>
        <td>${soundCell}</td>
        <td>${boomCell}</td>
        <td><button type="button" data-flag="${i}">Zoom in</button></td>
      </tr>`;
    }).join('');
  }
  const inList = S.launches?.length ? '' : ' The launch list could not be read.';
  $('launches-note').textContent = 'From the Launch List: Launch Library 2 for the last 12 months, the offline samples, ' +
    `and a list you uploaded there (kept in this browser tab). Times in UTC.${inList}`;
}

function renderLegend() {
  const items = flagLegend(S.flags).map((e) => ({ cls: `dv-sym-${e.kind}${e.assumed ? ' assumed' : ''}`, label: e.label, text: e.text }));
  if (dayMarks().length) items.push({ cls: 'dv-sym-mark', label: 'Your mark', text: 'a time you noted (see Your marks)' });
  if (S.gaps.length) items.push({ cls: 'dv-sym-gap', label: 'No data', text: 'nothing for these minutes: none was recorded, or the hour could not be loaded (see under the plot)' });
  if (S.zoom) items.push({ cls: 'dv-sym-zoom', label: 'Zoom box', text: 'the minutes shown in the zoom panel' });
  $('heli-legend').innerHTML = items.map((it) => `<li><span class="dv-sym ${esc(it.cls)}" aria-hidden="true"></span>
    <span><strong>${esc(it.label)}</strong>${it.text && it.text !== it.label ? `: ${esc(stripLabel(it.text, it.label))}` : ''}</span></li>`).join('');
  $('heli-legend').hidden = !items.length;
}

/** A legend text that starts with its label ("Booster boom marker: ...") is shown without it. */
function stripLabel(text, label) {
  const i = text.indexOf(': ');
  return i > 0 && text.startsWith(label.split(' (')[0]) ? text.slice(i + 2) : text;
}

function renderGaps() {
  const failed = S.pieces.filter(pieceFailed);
  const parts = [];
  if (S.gaps.length) {
    const shown = S.gaps.slice(0, 6).map((g) => g.label);
    parts.push(`${esc(shown.join('; '))}${S.gaps.length > 6 ? `; and ${S.gaps.length - 6} more` : ''}.`);
  }
  if (failed.length && S.source?.live) {
    const why = [...new Set(failed.map((p) => p.reason))].join('; ');
    parts.push(`${failed.length} hour${failed.length > 1 ? 's' : ''} could not be loaded (${esc(why)}).
      <button type="button" id="retry-hours">Try ${failed.length > 1 ? 'them' : 'it'} again</button>`);
  }
  $('gap-note').innerHTML = parts.join(' ');
  $('gap-note').hidden = !parts.length;
}

function showDayCredits() {
  const launchCredits = ['ll2'];
  const shown = S.flags.map(launchOf).filter(Boolean);
  if (shown.some((l) => l.source === 'gcat' || JSON.stringify(l.credits ?? '').toLowerCase().includes('gcat'))) launchCredits.push('gcat');
  const items = creditItems([S.station.net], launchCredits).filter((it) => it !== CREDITS.osm);
  if (S.sample) items.push({ text: `Offline sample day ${S.sample.title}: see ABOUT.txt in data/day-samples/${S.sample.slug}/.` });
  showCredits($('credits'), items);
}

function updateAddress() {
  if (!S.station) return;
  // A launch's zoom is written as its T0 (kept inside the day for a launch the evening
  // before), so the link reopens that launch's window; any other zoom as its middle and
  // its length (len, minutes).
  let t;
  if (S.zoom) {
    t = S.zoomFlagT0 != null ? Math.max(S.zoomFlagT0, S.day.startMs)
      : Math.round((S.zoom.startMs + S.zoom.endMs) / 2 / 1000) * 1000;
  }
  const extra = {
    t,
    band: S.bandId !== 'auto' ? S.bandId : undefined,
    rowMin: S.rowMin !== DV.DEFAULT_ROW_MINUTES ? S.rowMin : undefined,
  };
  let q = S.sample ? DV.dayAddress({ sample: S.sample.slug, ...extra }) : DV.dayAddress({ station: S.station, date: S.date, ...extra });
  if (S.zoom && S.zoomFlagT0 == null) q += `&len=${Math.round((S.zoom.endMs - S.zoom.startMs) / MIN_MS)}`;
  try { history.replaceState(null, '', q); } catch { /* file: pages */ }
}

function setStatus(text, kind = '') {
  const el = $('status');
  el.textContent = text;
  el.className = `status ${kind}`.trim();
}

function showPickError(text) {
  $('pick-error').textContent = text;
  $('pick-error').hidden = !text;
}

// ------------------------------------------------------------------ zoom

function zoomAt(ms, minutes = null) {
  if (!S.record) return;
  S.zoomFlagT0 = null;
  heli.setSelected(null);
  const lenMin = minutes ?? S.zoomLenMin;
  if (minutes != null) {
    S.customZoomMin = null;
    S.zoomLenMin = ZOOM_MINUTES.includes(minutes) ? minutes : S.zoomLenMin;
  } else if (S.customZoomMin) {
    S.customZoomMin = null;
  }
  fillZoomMenu();
  showZoom(DV.zoomWindow(ms, lenMin * 60, S.day.startMs, S.day.endMs));
}

/** Zoom to a launch: from 2 min before T0 to 3 min after its last mark, inside the day. */
function zoomToFlag(flag) {
  if (!flag || !S.record) return;
  const last = Math.max(...flag.marks.map((m) => m.timeMs));
  let startMs = Math.max(S.day.startMs, flag.t0Ms - 2 * MIN_MS);
  let endMs = Math.min(S.day.endMs, Math.max(last + 3 * MIN_MS, startMs + 5 * MIN_MS));
  if (endMs - startMs < 5 * MIN_MS) startMs = Math.max(S.day.startMs, endMs - 5 * MIN_MS);
  S.customZoomMin = Math.round((endMs - startMs) / MIN_MS);
  fillZoomMenu();
  S.zoomFlagT0 = flag.t0Ms;
  heli.setSelected({ type: 'flag', id: flag.id });
  showZoom({ startMs, endMs });
}

function slideZoom(frac) {
  if (!S.zoom) return;
  const len = S.zoom.endMs - S.zoom.startMs;
  let startMs = S.zoom.startMs + frac * len;
  startMs = Math.max(S.day.startMs, Math.min(S.day.endMs - len, startMs));
  S.zoomFlagT0 = null;
  showZoom({ startMs, endMs: startMs + len });
}

function showZoom(win) {
  audio.stop();
  S.zoom = win;
  $('zoom-card').hidden = false;
  const tz = S.tz;
  const local = tz ? ` (${fmtLocal(win.startMs, tz, { seconds: false })} – ${fmtLocal(win.endMs, tz, { seconds: false })})` : '';
  $('zoom-title').textContent = `Zoom: ${fmtUtc(win.startMs)} – ${fmtUtc(win.endMs)} UTC${local} · ${fmtDuration((win.endMs - win.startMs) / 1000)}`;
  zoomView.setMarks(dayMarks());
  zoomView.setData({
    startMs: win.startMs, endMs: win.endMs, tz, filtered: S.filtered, raw: S.raw, unit: unitNow(),
    kind: S.channel.kind, band: bandNow(), label: `${S.station.net}.${S.station.sta} ${S.station.cha}`,
  });
  heli.setZoom(win);
  renderLegend();
  fillSpeedups(S.record.sampleRate);
  audioNote();
  $('zoom-prev').disabled = win.startMs <= S.day.startMs;
  $('zoom-next').disabled = win.endMs >= S.day.endMs;
  updateAddress();
}

function zoomReadout(p) {
  if (!p) {
    $('zoom-readout').textContent = 'Point at the trace to read the time and the value; click it to put that time in "Your marks".';
    return;
  }
  const v = Number.isFinite(p.value) ? fmtValue(p.value, unitNow(), 3) : 'no data';
  $('zoom-readout').textContent = `${fmtWhen(p.ms, S.tz)} · ${v}`;
}

function fillSpeedups(sr) {
  const { min, max } = allowedSpeedUps(sr);
  const choices = SPEED_UPS.filter((k) => k >= min && k <= max);
  const sel = $('speedup');
  const old = Number(sel.value) || 200;
  sel.innerHTML = choices.map((k) => `<option value="${k}">${k}×</option>`).join('');
  sel.value = String(choices.includes(old) ? old : choices.includes(200) ? 200 : choices[0]);
}

function audioNote() {
  if (!S.zoom) return;
  const k = Number($('speedup').value);
  const band = bandNow();
  const secs = (S.zoom.endMs - S.zoom.startMs) / 1000 / k;
  const tone = band ? ` a ${band.lo}–${band.hi} Hz wiggle becomes a ${band.lo * k}–${band.hi * k} Hz sound, and` : '';
  $('audio-note').textContent = `Played ${k} times faster:${tone} these ${Math.round((S.zoom.endMs - S.zoom.startMs) / MIN_MS)} minutes take ${secs.toFixed(1)} s. The loudest moment is set to full volume, so turn your speakers down first.`;
}

function togglePlay() {
  if (audio.isPlaying) { audio.stop(); return; }
  if (!S.zoom || !S.filtered) return;
  const tr = S.filtered;
  const k = Number($('speedup').value);
  try {
    audio.play(tr.data, tr.sampleRate, k, {
      dataStartSec: (tr.startMs - S.zoom.startMs) / 1000,
      fromSec: 0,
      toSec: (S.zoom.endMs - S.zoom.startMs) / 1000,
      onTime: (sec) => zoomView.setCursor(S.zoom.startMs + sec * 1000),
      onEnd: () => {
        $('play').textContent = '▶ Listen';
        zoomView.setCursor(null);
      },
    });
    $('play').textContent = '■ Stop';
  } catch (err) {
    $('audio-note').textContent = err.message;
  }
}

// ------------------------------------------------------------------ hourly noise CSV

function downloadNoise() {
  if (!S.hours.length) return;
  const lines = DV.hourlyNoiseCsv({
    station: DV.stationCode(S.station), date: S.date, bandLabel: bandLabel(), unit: unitNow(), hours: S.hours, tz: S.tz,
  });
  downloadCsv(`rocketrumble-noise-${S.station.net}.${S.station.sta}.${S.station.cha}-${S.date}.csv`, lines);
}

// ------------------------------------------------------------------ the reader's marks

function marksKey() {
  return DV.marksStorageKey(S.station);
}

/** This station's marks as stored now ([] if none), or null if storage is blocked. */
function storedMarks() {
  try {
    const raw = localStorage.getItem(marksKey());
    return raw ? DV.parseMarksFile(raw).marks : [];
  } catch {
    return null;
  }
}

function loadMarks() {
  S.marks = storedMarks() ?? [];
}

function saveMarks() {
  try {
    localStorage.setItem(marksKey(), JSON.stringify(DV.marksToJson({ station: DV.stationCode(S.station), marks: S.marks })));
  } catch { /* storage full or blocked: marks last for this page only */ }
}

/**
 * Change the marks: `fn` gets the marks as stored now (another tab may have added some since
 * this page read them), returns the new list, which is saved and drawn.
 */
function changeMarks(fn) {
  S.marks = fn(storedMarks() ?? S.marks);
  saveMarks();
  marksChanged();
}

// Another tab changed this station's marks: show them here too.
window.addEventListener('storage', (e) => {
  if (S.station && e.key === marksKey()) {
    loadMarks();
    marksChanged();
  }
});

const dayMarks = () => (S.day ? S.marks.filter((m) => m.timeMs >= S.day.startMs && m.timeMs < S.day.endMs) : []);

/** Draw the marks everywhere (after a change). */
function marksChanged() {
  renderMarks();
  heli.setMarks(dayMarks());
  noise.setMarks(dayMarks());
  zoomView.setMarks(dayMarks());
  renderLegend();
}

function renderMarks() {
  const list = dayMarks();
  const other = S.marks.length - list.length;
  $('marks-list').innerHTML = list.length
    ? list.map((m) => `<li data-id="${esc(m.id)}"><span class="dv-mark-time">${esc(fmtWhen(m.timeMs, S.tz))}</span>
        <span class="dv-mark-note">${esc(m.note)}</span>
        <button type="button" data-act="zoom">Zoom in</button>
        <button type="button" data-act="delete" aria-label="Delete this mark">Delete</button></li>`).join('')
    : '<li class="muted">No marks on this day yet.</li>';
  if (other > 0) $('marks-list').insertAdjacentHTML('beforeend', `<li class="muted">${other} more on other days at this station (saved with the file).</li>`);
}

function onMarksListClick(e) {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const id = b.closest('li')?.dataset.id;
  const m = S.marks.find((x) => x.id === id);
  if (!m) return;
  if (b.dataset.act === 'zoom') zoomAt(m.timeMs);
  if (b.dataset.act === 'delete') {
    // by time and note: ids differ between tabs
    changeMarks((list) => list.filter((x) => !(x.timeMs === m.timeMs && x.note === m.note)));
  }
}

function addMarkFromForm() {
  $('mark-error').hidden = true;
  const t = $('mark-time').value.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/);
  const note = $('mark-note').value;
  if (!t || +t[1] > 23 || +t[2] > 59 || +(t[3] ?? 0) >= 60) {
    showMarkError('Write the time as HH:MM:SS in UTC, for example 07:47:20.');
    return;
  }
  const timeMs = S.day.startMs + ((+t[1] * 60 + +t[2]) * 60 + Number(t[3] ?? 0)) * 1000;
  const mark = DV.makeMark({ timeMs, note });
  if (!mark.note) { showMarkError('Write a few words for the mark.'); return; }
  changeMarks((list) => DV.mergeMarks(list, [mark]));
  $('mark-note').value = '';
}

function showMarkError(text, kind = 'error') {
  $('mark-error').textContent = text;
  $('mark-error').className = `status ${kind}`;
  $('mark-error').hidden = false;
}

function saveMarksFile(kind) {
  if (!S.station) return;
  const base = `rocketrumble-marks-${S.station.net}.${S.station.sta}`;
  if (kind === 'csv') downloadCsv(`${base}.csv`, DV.marksToCsv({ station: DV.stationCode(S.station), marks: S.marks, tz: S.tz }));
  else downloadText(`${base}.json`, `${JSON.stringify(DV.marksToJson({ station: DV.stationCode(S.station), marks: S.marks }), null, 1)}\n`, 'application/json');
}

async function loadMarksFile() {
  const file = $('marks-file').files?.[0];
  if (!file) return;
  try {
    const { marks, errors } = DV.parseMarksFile(await file.text());
    changeMarks((list) => DV.mergeMarks(list, marks));
    const inDay = marks.filter((m) => m.timeMs >= S.day.startMs && m.timeMs < S.day.endMs).length;
    let msg = `Read ${marks.length} mark${marks.length === 1 ? '' : 's'} from ${file.name} (${inDay} on this day).`;
    if (errors.length) msg += ` Not read: ${errors.slice(0, 3).join('; ')}${errors.length > 3 ? '; …' : ''}`;
    showMarkError(msg, errors.length ? 'warn' : 'ok');
  } catch (err) {
    showMarkError(`That file could not be read (${err.message}).`);
  } finally {
    $('marks-file').value = '';
  }
}
