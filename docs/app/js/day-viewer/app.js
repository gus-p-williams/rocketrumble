// Station Day Viewer: one channel for one UTC day, with every launch of that day on it.
//
// A port of the Shake project's School Shake Viewer (docs/developers/station-day-viewer.md)
// for FDSN stations near Vandenberg and the Cape. Address:
//   ?station=NET.STA.LOC.CHA&date=YYYY-MM-DD   a live day, fetched hour by hour
//   ?sample=<slug>[&date=<its day>]             an offline sample day (data/day-samples/)
//   &t=HH:MM:SS  zoom there (a launch's T0 zooms to that launch)  &len=<min, or 12m28s>
//   &band=<id>  &rows=<min>  &scale=day (one color scale all day)  &flog=1 (log frequency axis)
// With neither station nor sample, the page waits for a choice; a sample day without t opens
// zoomed on its launch. view-address.js reads and writes it; each change the reader makes is
// one entry in the browser's history, and Back and Forward restore it. A live day that also
// comes with the site is offered offline at once, while it loads.
//
// Zooming in (a launch's or a mark's Zoom in, a click or Enter on the helicorder, a click on
// the hourly noise) brings the zoom panel into view; after Enter on the helicorder the focus
// moves to the zoom's trace, so the arrow keys go on there. A click on the zoom puts its time in
// "Your marks" without moving the page, and says so under the trace; Enter there also moves
// the focus to the form.
//
// Pieces: lib/day-view.js (address, pieces, gaps, scale, hourly noise, marks), lib/day-flags.js
// (the launches' marks), lib/day-time.js (UTC days, local time), lib/helicorder.js; views:
// helicorder-view.js, noise-view.js, zoom-view.js; words: day-text.js; listen:
// launch-explorer/audio.js.
import { FdsnSource, SampleSource } from '../data/datasource.js';
import { dataCenterFor } from '../lib/fdsn.js';
import {
  esc, setupEmbed, followDocsTheme, showCredits, showSourceBadge, downloadCsv, downloadText, setAppState,
} from '../ui/page.js';
import { BANDS, bandFor, creditItems, CREDITS, dayStationGroups, dataCredit } from '../config.js';
import { normalizeLaunch, explorerHref, landsOnLand, SITES } from '../lib/launch.js';
import { toPhysical, amplitudeTrust } from '../lib/units.js';
import { dayDbRange } from '../lib/spectral.js';
import { distanceKm } from '../lib/geo.js';
import { allowedSpeedUps } from '../lib/audify.js';
import { bridgeGaps, restoreGaps } from '../lib/helicorder.js';
import * as DV from '../lib/day-view.js';
import {
  utcDayRange, utcDateOf, addDays, fmtUtc, fmtLocal, fmtDuration, nearestSite, timeZoneFor,
  tzAbbrev, HOUR_MS, MIN_MS,
} from '../lib/day-time.js';
import {
  dayFlags, flagLegend, collectLaunches, uploadedLaunches, UPLOAD_STORE_KEY, MARK_RANGE_KM,
} from '../lib/day-flags.js';
import { bandpass } from '../launch-explorer/process.js';
import { TraceAudio } from '../launch-explorer/audio.js';
import { HelicorderView } from './helicorder-view.js';
import { NoiseView } from './noise-view.js';
import { ZoomView, fmtValue, bandText, readoutText, specScaleText } from './zoom-view.js';
import { readAddress, viewAddress, sameDay, sampleFlag, ZOOM_MINUTES } from './view-address.js';
import {
  withMinus, readClock, readUncertainty, markContext, contextText, pickedWords, padDistanceText,
  channelErrorText, pieceFailed, noRecordText,
} from './day-text.js';

const $ = (id) => document.getElementById(id);
const DAY_BASE = new URL('../../data/day-samples/', import.meta.url);
const PARALLEL = 4; // hourly requests in flight at once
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
  trust: null, // how far to trust the amplitudes in this band (lib/units.js amplitudeTrust)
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
  zoomLenMin: 10, // the menu's length
  customZoom: null, // {sec, label}: a length not in the menu (a launch's, or one from the address)
  noiseLog: true,
  dayScale: false, // the spectrogram's colors: one scale all day (else each view its own)
  logFreq: false, // the spectrogram's frequency axis: log (else linear)
  offer: null, // the bundled sample day of the live day asked for, if there is one
  pushNext: false, // the next address change is the reader's: a new history entry
  restoring: false, // Back or Forward is being applied: no new history entries
};

const audio = new TraceAudio();
let heli = null;
let noise = null;
let zoomView = null;
let zoomHint = ''; // the zoom readout's words when nothing is pointed at (from the page)

main().catch((err) => setStatus(`Something went wrong: ${err.message}`, 'error'));

// ------------------------------------------------------------------ start

async function main() {
  setAppState('loading');
  setupEmbed();
  followDocsTheme(() => redrawAll());
  heli = new HelicorderView($('heli'), {
    tipEl: $('heli-tip'),
    liveEl: $('heli-readout'), // the pointer's or the keyboard cursor's time (and marks)
    // to the second (a pixel of the helicorder is a few seconds), so the address stays short
    // Enter (keyboard) also moves the focus to the zoom's trace; a click leaves it
    onPick: (ms, how) => zoomByReader(() => zoomAt(Math.round(ms / 1000) * 1000), how),
    onPickFlag: (flag, mark, how) => zoomByReader(() => zoomToFlag(flag), how),
    onPickMark: (mark, how) => zoomByReader(() => zoomAt(mark.timeMs), how),
  });
  noise = new NoiseView($('noise'), {
    tipEl: $('noise-tip'),
    liveEl: $('noise-live'),
    onPickHour: (hourStartMs) => zoomByReader(() => zoomAt(hourStartMs + HOUR_MS / 2, 3600)),
  });
  // a click on the zoom's plots, or Enter on them, puts that time in "Your marks"
  zoomView = new ZoomView($('zoom-wave'), $('zoom-spec'), {
    onPoint: (p) => zoomReadout(p),
    onPick: (ms, how) => pickTime(ms, !!how?.keyboard),
    dayRange: (nfft) => dayRangeFor(nfft),
  });
  zoomHint = $('zoom-readout').textContent.replace(/\s+/g, ' ').trim();
  fillStaticMenus();
  wireControls();

  try {
    S.daySamples = await SampleSource.list({ base: DAY_BASE });
  } catch {
    S.daySamples = [];
  }
  fillSampleList();

  const a = readAddress(location.search, S.daySamples);
  readViewSettings(a);
  const date = a.date ?? addDays(utcDateOf(Date.now()), -1);
  $('pick-date').value = date;
  fillStationMenu(date, a.station);
  if (a.errors.length) showPickError(a.errors.join(' '));
  if (a.sample) await openDay({ sample: a.sample, t: a.t, lenSec: a.lenSec });
  else if (a.station && a.date) await openDay({ station: a.station, date: a.date, t: a.t, lenSec: a.lenSec });
  else setAppState(a.errors.length ? 'error' : 'ready', a.errors.join(' ')); // the picker alone
}

/** The view's settings from the address (band, lines, the spectrogram's scale and axis), onto the page. */
function readViewSettings(a) {
  S.bandId = a.band && (a.band === 'raw' || BANDS.some((b) => b.id === a.band)) ? a.band : 'auto';
  S.rowMin = a.rowMin ?? DV.DEFAULT_ROW_MINUTES;
  S.dayScale = !!a.dayScale;
  S.logFreq = !!a.logFreq;
  $('band').value = S.bandId;
  $('rows').value = String(S.rowMin);
  $('spec-dayscale').checked = S.dayScale;
  for (const r of document.querySelectorAll('input[name="freq-axis"]')) r.checked = r.value === (S.logFreq ? 'log' : 'linear');
  zoomView.setLogFreq(S.logFreq);
  zoomView.setDayScale(S.dayScale);
}

/**
 * Run a change the reader asked for (a band, a zoom, a setting): the address it leaves is a
 * new entry in the browser's history, so Back undoes it. Changes the page makes by itself
 * (opening the day, restoring the zoom) only rewrite the address.
 */
async function asked(fn) {
  S.pushNext = true;
  try {
    await fn();
  } finally {
    S.pushNext = false;
  }
}

/**
 * A zoom the reader asked for (asked), then the zoom panel brought into view (revealZoom).
 * Asked by keyboard on the helicorder (how.keyboard), the focus then moves to the zoom's
 * trace, which the scroll has brought into view, so the next arrow key moves its cursor.
 */
async function zoomByReader(fn, how = null) {
  await asked(fn);
  revealZoom();
  if (how?.keyboard && S.zoom && !$('zoom-card').hidden) $('zoom-wave').focus({ preventScroll: true });
}

/** Back or Forward: show what the address says (the same day), or load it afresh (another day). */
async function restoreAddress() {
  const a = readAddress(location.search, S.daySamples);
  const shown = { sample: S.sample?.slug ?? null, station: S.station, date: S.date };
  if (!S.record || !sameDay(a, shown)) {
    location.reload();
    return;
  }
  S.restoring = true;
  try {
    const { bandId, rowMin } = S;
    readViewSettings(a);
    if (S.rowMin !== rowMin) heli.setRowMinutes(S.rowMin);
    if (S.bandId !== bandId) await applyBand();
    if (a.t != null) zoomFromAddress(a.t, a.lenSec);
    else if (S.sample) zoomToSample(); // as the address opens it
    else closeZoom();
    renderSpecScale();
  } finally {
    S.restoring = false;
  }
}

function fillStaticMenus() {
  $('band').innerHTML = [...BANDS.map((b) => `<option value="${esc(b.id)}">${esc(b.label)}</option>`),
    '<option value="raw">Unfiltered (no band-pass)</option>'].join('');
  $('rows').innerHTML = DV.ROW_MINUTES.map((m) => `<option value="${m}">${m} min</option>`).join('');
  fillZoomMenu();
}

function fillZoomMenu() {
  const opts = ZOOM_MINUTES.map((m) => `<option value="${m}">${m} min</option>`);
  const c = S.customZoom;
  if (c) opts.unshift(`<option value="custom">${esc(fmtDuration(c.sec))}${c.label ? ` (${esc(c.label)})` : ''}</option>`);
  $('zoom-len').innerHTML = opts.join('');
  $('zoom-len').value = c ? 'custom' : String(S.zoomLenMin);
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
  $('band').addEventListener('change', () => asked(async () => {
    S.bandId = $('band').value;
    if (S.record) await applyBand();
    updateAddress();
  }));
  $('rows').addEventListener('change', () => asked(() => {
    S.rowMin = Number($('rows').value);
    heli.setRowMinutes(S.rowMin);
    updateAddress();
  }));
  $('size-down').addEventListener('click', () => setGain(S.gain / 1.5));
  $('size-up').addEventListener('click', () => setGain(S.gain * 1.5));
  $('zoom-len').addEventListener('change', () => asked(() => {
    const v = $('zoom-len').value;
    if (v === 'custom') return;
    S.zoomLenMin = Number(v);
    S.customZoom = null;
    fillZoomMenu();
    if (S.zoom) zoomAt((S.zoom.startMs + S.zoom.endMs) / 2);
  }));
  $('zoom-prev').addEventListener('click', () => asked(() => slideZoom(-0.5)));
  $('zoom-next').addEventListener('click', () => asked(() => slideZoom(0.5)));
  $('speedup').addEventListener('change', () => { audio.stop(); audioNote(); });
  $('play').addEventListener('click', togglePlay);
  for (const r of document.querySelectorAll('input[name="freq-axis"]')) {
    r.addEventListener('change', () => asked(() => {
      if (!r.checked) return;
      S.logFreq = r.value === 'log';
      zoomView.setLogFreq(S.logFreq);
      updateAddress();
    }));
  }
  $('spec-dayscale').addEventListener('change', () => asked(async () => {
    S.dayScale = $('spec-dayscale').checked;
    if (S.dayScale) await prepareDayRange();
    zoomView.setDayScale(S.dayScale);
    renderSpecScale();
    updateAddress();
  }));
  for (const r of document.querySelectorAll('input[name="noise-axis"]')) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      S.noiseLog = r.value === 'log';
      noise.setLog(S.noiseLog);
    });
  }
  $('noise-csv').addEventListener('click', downloadNoise);
  $('zoom-picked').addEventListener('click', (e) => {
    if (e.target.closest('#go-marks')) goToMarkForm();
  });
  $('mark-form').addEventListener('submit', (e) => { e.preventDefault(); addMarkFromForm(); });
  $('marks-csv').addEventListener('click', () => saveMarksFile('csv'));
  $('marks-json').addEventListener('click', () => saveMarksFile('json'));
  $('marks-file').addEventListener('change', loadMarksFile);
  $('marks-list').addEventListener('click', onMarksListClick);
  $('launch-table').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-flag]');
    if (b) zoomByReader(() => zoomToFlag(S.flags[Number(b.dataset.flag)]));
  });
  $('gap-note').addEventListener('click', (e) => {
    if (e.target.closest('#retry-hours')) retryMissing();
  });
  window.addEventListener('popstate', () => {
    restoreAddress().catch((err) => setStatus(`Something went wrong: ${err.message}`, 'error'));
  });
}

// ------------------------------------------------------------------ loading a day

/**
 * Open a day: {sample, t} for an offline sample day, {station, date, t} for a live one.
 */
async function openDay(spec) {
  const myId = ++S.dayId;
  setAppState('loading');
  audio.stop();
  Object.assign(S, { zoom: null, zoomFlagT0: null, customZoom: null, record: null, flags: [], sample: null });
  fillZoomMenu();
  $('workspace').hidden = true;
  showOfflineOffer(spec);
  try {
    if (spec.sample) await loadSample(spec.sample, myId);
    else await loadLive(spec.station, spec.date, myId);
  } catch (err) {
    if (myId !== S.dayId) return;
    setStatus(err.message, 'error'); // a bundled copy of the day stays offered under it
    return;
  }
  if (myId !== S.dayId) return;
  if (!(await showDay(myId)) || myId !== S.dayId) return;
  if (spec.t != null) zoomFromAddress(spec.t, spec.lenSec);
  else if (S.sample) zoomToSample(); // a sample day opens on its launch
  readyWhenDrawn(myId);
}

/** Zoom to the sample day's own launch (view-address.js sampleFlag), if it is on the day. */
function zoomToSample() {
  const flag = sampleFlag(S.sample, S.flags, S.launches);
  if (flag) zoomToFlag(flag);
  else closeZoom();
}

/** The helicorder draws on the next animation frame: the page is ready just after it. */
function readyWhenDrawn(myId) {
  requestAnimationFrame(() => {
    if (myId === S.dayId && S.record) setAppState('ready');
  });
}

/**
 * A live day asked for that also comes with the site (R3 A-08): offer the offline copy at
 * once, before any request to the data center has come back, and keep loading the live day.
 */
function showOfflineOffer(spec) {
  S.offer = spec.station ? DV.sampleDayFor(S.daySamples, spec.station, spec.date) : null;
  const el = $('offline-offer');
  el.hidden = !S.offer;
  if (!S.offer) return;
  el.innerHTML = `This day also comes with the site as an offline sample day:
    <a id="offline-link" href="${esc(offlineHref(spec))}">open the offline copy</a>
    (it opens at once, with no data center needed).`;
}

/** The offered sample day's address, with the view shown now (or the time asked for, before the day is shown). */
function offlineHref(spec = null) {
  const o = S.offer;
  const v = {
    sample: o.slug, date: o.date, dayStartMs: Date.parse(`${o.date}T00:00:00Z`), zoom: S.zoom, zoomFlagT0: S.zoomFlagT0,
    bandId: S.bandId, rowMin: S.rowMin, dayScale: S.dayScale, logFreq: S.logFreq,
  };
  if (!S.zoom && spec?.t != null) {
    // written back as it was asked: a time and a length, or a time alone (a launch, or the default length)
    v.zoom = { startMs: spec.t - (spec.lenSec ?? 0) * 500, endMs: spec.t + (spec.lenSec ?? 0) * 500 };
    v.zoomFlagT0 = spec.lenSec ? null : spec.t;
  }
  return viewAddress(v);
}

/** Zoom to the time in the address: a launch's T0 (without len) opens that launch's window. */
function zoomFromAddress(t, lenSec) {
  const flag = S.flags.find((f) => Math.abs(f.t0Ms - t) <= 2 * MIN_MS);
  if (flag && !lenSec) zoomToFlag(flag);
  else zoomAt(t, lenSec);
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
  if (!ch) throw new Error(channelErrorText({ code, date, missing: missing[0] ?? null, offer: !!S.offer }));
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
 * Fetch the pieces that have no data yet (or only `only`), PARALLEL at a time. Each keeps why
 * it has none: `reason` in words and, when the data center failed (day-text.js pieceFailed,
 * data/fdsn-source.js), `failure`.
 */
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
        p.failure = p.trace ? null : (r.missing[0]?.failure ?? null);
      } catch (err) {
        p.reason = err.message;
        p.failure = 'network';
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
  for (const p of failed) Object.assign(p, { reason: null, failure: null });
  setAppState('loading');
  setStatus(`Trying ${failed.length} hour${failed.length > 1 ? 's' : ''} again…`);
  await fetchPieces(S.pieces, myId, (done) => setStatus(`Trying again: ${done} of ${S.pieces.length} hours…`), failed);
  if (myId !== S.dayId) return;
  const zoom = S.zoom;
  if (!(await showDay(myId))) return;
  if (zoom) showZoom(zoom);
  readyWhenDrawn(myId);
}

/**
 * Put the pieces together, convert, find gaps, flags and marks, and draw everything.
 * @returns {Promise<boolean>} false when there is nothing to show (or another day was opened)
 */
async function showDay(myId) {
  const rec = DV.assemblePieces(S.pieces, S.day.startMs, S.day.endMs);
  const code = DV.stationCode(S.station);
  if (!rec) {
    setStatus(noRecordText({ code, date: S.date, pieces: S.pieces, offer: !!S.offer }), 'error');
    return false;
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
  if (myId !== S.dayId) return false;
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
  if (myId !== S.dayId) return false;
  setStatus('');
  $('pick-date').value = S.date; // the picker shows the day shown
  fillStationMenu(S.date, S.station);
  updateAddress();
  return true;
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
  S.trust = amplitudeTrust(S.channel, band, { note: stationNote() });
  heli.setDay({
    startMs: S.day.startMs, endMs: S.day.endMs, tz: S.tz, data: S.filtered.data,
    sampleRate: rec.sampleRate, dataStartMs: rec.startMs, unit: unitNow(), kind: S.channel.kind,
  });
  heli.setScale(scaleNow());
  heli.setMarks(dayMarks());
  renderHeliScale();
  renderTrust();
  noise.setData({
    startMs: S.day.startMs, endMs: S.day.endMs, tz: S.tz, hours: S.hours, unit: unitNow(), bandLabel: bandLabel(),
    tag: tagNow(),
  });
  noise.setMarks(dayMarks());
  renderLegend();
  renderMarkContext();
  if (S.zoom) showZoom(S.zoom);
  setStatus('');
}

const unitNow = () => (S.phys ? S.phys.unit : 'counts');
const bandLabel = () => (bandNow() ? bandText(bandNow()) : 'unfiltered');

/** 'approx.' beside amplitudes in Pa or m/s that are approximate in this band (P-03); '' for counts or checked ones. */
const tagNow = () => (S.phys ? (S.trust?.tag ?? '') : '');

/** config.js's note on this station, if it has one (it may name a geophone and its corner). */
function stationNote() {
  const st = S.station;
  for (const g of dayStationGroups(S.date)) {
    const s = g.stations.find((x) => x.net === st.net && x.sta === st.sta && x.cha === st.cha);
    if (s?.note) return s.note;
  }
  return '';
}

/** How far to trust the amplitudes, in words: under the day's summary, and in the hourly noise CSV. */
function trustText() {
  if (!S.phys) return 'Counts: the metadata give no sensitivity, so the record is not converted.';
  if (S.trust.checked) {
    return `Checked: in the ${bandLabel()} band the sensor's full response, stored with this sample day, `
      + 'stays within 0.7 to 1.4 times the one sensitivity used, so the amplitudes shown there are not marked approximate.';
  }
  return S.trust.notes.join(' ');
}

/** The caption under the day's summary: why amplitudes are marked "approx." (or why they are not). */
function renderTrust() {
  const el = $('trust-note');
  el.hidden = !S.phys;
  if (!S.phys) return;
  const text = trustText().replace(/^(Approximate|Checked): /, '');
  const lower = `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  el.textContent = S.trust.approx ? `Amplitudes marked "approx." are approximate: ${lower}` : `Amplitudes checked: ${lower}`;
}

function scaleNow() {
  const per = DV.countsPerLine(S.background, S.gain);
  return Number.isFinite(per) && per > 0 ? per : 1;
}

/** The helicorder's scale in words, beside its Size buttons: how big a wiggle reaches the next line. */
function renderHeliScale() {
  const el = $('heli-scale');
  el.textContent = S.record ? `Line spacing: ${fmtValue(scaleNow(), unitNow(), 2, tagNow())}` : '';
  el.title = 'A wiggle this big reaches the next line.';
}

function setGain(g) {
  S.gain = Math.max(1 / 30, Math.min(30, g));
  if (!S.record) return;
  heli.setScale(scaleNow());
  renderHeliScale();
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
  const latLon = withMinus(`${ch.lat.toFixed(4)}, ${ch.lon.toFixed(4)}`);
  if (site) {
    // the pads of the day's launches from this site (FH Roman flew from LC-39A, not the main pad)
    const pads = S.flags.filter((f) => f.site === S.site).map((f) => ({ dPadKm: f.dPadKm, padName: launchOf(f)?.pad?.name ?? null }));
    const p = site.mainPad;
    const far = padDistanceText(pads, { name: p.name, dKm: distanceKm(ch.lat, ch.lon, p.lat, p.lon) });
    rows.push(['Where', `${latLon} · ${far} (${site.name})`]);
  } else {
    rows.push(['Where', `${latLon} · far from both launch sites, so times are UTC only`]);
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
    : `${unit === 'Pa' ? 'pascals (air pressure)' : 'meters per second (ground velocity)'}: counts divided by the sensor's sensitivity`]);
  if (S.tz) rows.push(['Local time', `${tzAbbrev(S.day.startMs, S.tz)} at 00:00 UTC; the day starts at ${fmtLocal(S.day.startMs, S.tz, { seconds: false })} local time`]);
  $('day-summary').innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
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

/**
 * The launch flags' names in this page (lib/day-flags.js names them for what they predict):
 * flags are the page's predictions, "marks" only the reader's own.
 */
const FLAG_NAMES = {
  't0|false': 'Liftoff flag (T0)',
  'sound|false': 'Sound flag (sound from the pad)',
  'boom|false': "Boom flag (the booster's sonic boom)",
  'boom|true': 'Boom flag (landing time assumed)',
};

function renderLegend() {
  const items = flagLegend(S.flags).map((e) => ({
    cls: `dv-sym-${e.kind}${e.assumed ? ' assumed' : ''}`,
    label: FLAG_NAMES[`${e.kind}|${!!e.assumed}`] ?? e.label,
    text: stripLabel(e.text, e.label),
  }));
  if (dayMarks().length) items.push({ cls: 'dv-sym-mark', label: 'Your mark', text: 'a time you noted (see Your marks)' });
  if (S.gaps.length) items.push({ cls: 'dv-sym-gap', label: 'No data', text: 'nothing for these minutes: none was recorded, or the hour could not be loaded (see under the plot)' });
  if (S.zoom) items.push({ cls: 'dv-sym-zoom', label: 'Zoom box', text: 'the minutes shown in the zoom panel' });
  $('heli-legend').innerHTML = items.map((it) => `<li><span class="dv-sym ${esc(it.cls)}" aria-hidden="true"></span>
    <span><strong>${esc(it.label)}</strong>${it.text && it.text !== it.label ? `: ${esc(it.text)}` : ''}</span></li>`).join('');
  $('heli-legend').hidden = !items.length;
}

/** A legend text that starts with its label ("Booster boom flag: ...") is shown without it. */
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
  showCredits($('credits'), items);
  if (S.sample) {
    // where the sample day's data came from: its ABOUT.txt, linked (relative to /app/day-viewer/)
    const href = `../data/day-samples/${encodeURIComponent(S.sample.slug)}/ABOUT.txt`;
    const html = `<span class="credit" id="sample-about">Offline sample day ${esc(S.sample.title)}: see its
      <a href="${esc(href)}" target="_blank" rel="noopener">ABOUT.txt ↗<span class="visually-hidden"> (opens in a
      new tab)</span></a> for where the data came from.</span> `;
    const about = $('credits').querySelector('a[href="../../stations/"]');
    if (about) about.insertAdjacentHTML('beforebegin', html);
    else $('credits').insertAdjacentHTML('beforeend', html);
  }
}

/**
 * Write what is shown into the address (view-address.js). A change the reader asked for
 * (asked) gets a new history entry; anything else rewrites the current one.
 */
function updateAddress() {
  if (!S.station || !S.day) return;
  const q = viewAddress({
    sample: S.sample?.slug ?? null, station: S.station, date: S.date, dayStartMs: S.day.startMs,
    zoom: S.zoom, zoomFlagT0: S.zoomFlagT0, bandId: S.bandId, rowMin: S.rowMin, dayScale: S.dayScale, logFreq: S.logFreq,
  });
  const push = S.pushNext && !S.restoring;
  S.pushNext = false; // one entry per change, however many times it writes the address
  if (S.offer) $('offline-link')?.setAttribute('href', offlineHref());
  if (q === location.search) return;
  try {
    if (push) history.pushState(null, '', q);
    else history.replaceState(null, '', q);
  } catch { /* file: pages */ }
}

function setStatus(text, kind = '') {
  const el = $('status');
  el.textContent = text;
  el.className = `status ${kind}`.trim();
  if (kind === 'error') setAppState('error', text);
}

function showPickError(text) {
  $('pick-error').textContent = text;
  $('pick-error').hidden = !text;
}

// ------------------------------------------------------------------ zoom

/**
 * Zoom on a moment: lenSec long (a menu length, or any other, kept beside the menu's), or the
 * menu's length when null.
 */
function zoomAt(ms, lenSec = null) {
  if (!S.record) return;
  S.zoomFlagT0 = null;
  heli.setSelected(null);
  let sec = S.zoomLenMin * 60;
  S.customZoom = null;
  if (lenSec != null) {
    sec = lenSec;
    if (ZOOM_MINUTES.includes(lenSec / 60)) S.zoomLenMin = lenSec / 60;
    else S.customZoom = { sec: lenSec, label: '' };
  }
  fillZoomMenu();
  showZoom(DV.zoomWindow(ms, sec, S.day.startMs, S.day.endMs));
}

/** Zoom to a launch: from 2 min before T0 to 3 min after its last mark, inside the day. */
function zoomToFlag(flag) {
  if (!flag || !S.record) return;
  const last = Math.max(...flag.marks.map((m) => m.timeMs));
  let startMs = Math.max(S.day.startMs, flag.t0Ms - 2 * MIN_MS);
  let endMs = Math.min(S.day.endMs, Math.max(last + 3 * MIN_MS, startMs + 5 * MIN_MS));
  if (endMs - startMs < 5 * MIN_MS) startMs = Math.max(S.day.startMs, endMs - 5 * MIN_MS);
  S.customZoom = { sec: (endMs - startMs) / 1000, label: 'this launch' };
  fillZoomMenu();
  S.zoomFlagT0 = flag.t0Ms;
  heli.setSelected({ type: 'flag', id: flag.id });
  showZoom({ startMs, endMs });
}

/**
 * Bring the zoom panel into view after a zoom the reader asked for: its heading at the top of
 * the window, unless the whole panel is already in view (zoomByReader moves the focus).
 */
function revealZoom() {
  const card = $('zoom-card');
  if (card.hidden || !S.zoom) return;
  const r = card.getBoundingClientRect();
  if (r.top >= 0 && r.bottom <= window.innerHeight) return;
  let smooth = true;
  try { smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* old browser */ }
  $('zoom-title').scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
}

/** Close the zoom panel (Back to an address without a zoom). */
function closeZoom() {
  if (!S.zoom) return;
  audio.stop();
  Object.assign(S, { zoom: null, zoomFlagT0: null, customZoom: null });
  fillZoomMenu();
  heli.setSelected(null);
  heli.setZoom(null);
  $('zoom-card').hidden = true;
  renderLegend();
  updateAddress();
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
    startMs: win.startMs, endMs: win.endMs, tz, filtered: S.filtered, raw: S.raw, unit: unitNow(), tag: tagNow(),
    kind: S.channel.kind, band: bandNow(), label: `${S.station.net}.${S.station.sta} ${S.station.cha}`,
  });
  renderSpecScale();
  heli.setZoom(win);
  renderLegend();
  fillSpeedups(S.record.sampleRate);
  audioNote();
  $('zoom-prev').disabled = win.startMs <= S.day.startMs;
  $('zoom-next').disabled = win.endMs >= S.day.endMs;
  updateAddress();
}

/**
 * The zoom's readout: what is under the pointer or the keyboard cursor. The keyboard's is
 * read aloud (politely); the pointer's is not, or every move of the mouse would be.
 */
function zoomReadout(p) {
  const el = $('zoom-readout');
  el.setAttribute('aria-live', p?.keyboard ? 'polite' : 'off');
  el.textContent = p ? readoutText(p, { tz: S.tz, unit: unitNow(), tag: tagNow() }) : zoomHint;
}

/**
 * A click (or Enter) on the zoom: its time, to a tenth of a second, into the mark form, and a
 * note under the trace saying so. A click leaves the page where it is (the form is further
 * down, and nothing is saved until "Add the mark"); Enter also moves the focus to the form's
 * next empty field, which brings it into view.
 */
function pickTime(ms, keyboard) {
  $('mark-time').value = DV.markTimeText(ms);
  $('mark-error').hidden = true;
  const w = pickedWords(DV.markTimeText(ms));
  const el = $('zoom-picked');
  el.innerHTML = `${esc(w.before)}<button type="button" id="go-marks" class="link">${esc(w.link)}</button>${esc(w.after)}`;
  if (keyboard) focusMarkForm();
}

/** The mark form's next field to fill: the ± if it is empty, else the note. */
function focusMarkForm() {
  ($('mark-unc').value.trim() === '' ? $('mark-unc') : $('mark-note')).focus();
}

/** "Your marks" in the note under the zoom's trace: go to the form. */
function goToMarkForm() {
  $('marks-card').scrollIntoView({ block: 'start' });
  focusMarkForm();
}

/** Empty the note under the zoom's trace (its line stays, so nothing below it moves). */
function clearPicked() {
  $('zoom-picked').textContent = '';
}

/** The caption under the spectrogram: its colors' unit and range, this view's or the whole day's. */
function renderSpecScale() {
  const sc = S.zoom ? zoomView.colorScale() : null;
  $('zoom-spec-scale').textContent = sc ? specScaleText({ unit: unitNow(), tag: tagNow(), ...sc }) : '';
}

const dayRanges = new WeakMap(); // a day's record (not band-passed) -> Map(window length -> {lo, hi})

/** Set the whole day's color range for the zoom shown, saying so first (a live day takes a second or so). */
async function prepareDayRange() {
  const nfft = zoomView.nfft;
  if (!S.zoom || !S.raw || !nfft || dayRanges.get(S.raw.data)?.has(nfft)) return;
  setStatus('Setting one color scale from the whole day…');
  await new Promise((r) => setTimeout(r, 30)); // let the words show
  dayRangeFor(nfft);
  setStatus('');
}

/**
 * The whole day's color range for spectrograms with nfft-sample windows (lib/spectral.js
 * dayDbRange, the same frequencies as the zoom's pictures), computed once per day and window
 * length: about a fifth of a second for a sample day, a second for a live day at 100
 * samples/s.
 */
function dayRangeFor(nfft) {
  const raw = S.raw;
  if (!raw) return null;
  let byLength = dayRanges.get(raw.data);
  if (!byLength) dayRanges.set(raw.data, (byLength = new Map()));
  if (!byLength.has(nfft)) {
    byLength.set(nfft, dayDbRange(raw.data, raw.sampleRate, { nfft, fMin: 0, fMax: raw.sampleRate / 2 }));
  }
  return byLength.get(nfft);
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
    calibration: trustText(),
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

/**
 * The day's marks, each as a pick line in the group's format (lib/day-view.js markPickLine:
 * '2026-10-10T07:47:20.3Z ± 1 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom peak'), local time beside it.
 * Marks saved before the ± and the view were kept read '± ? s' and name the channel shown.
 */
function renderMarks() {
  const list = dayMarks();
  const other = S.marks.length - list.length;
  $('marks-list').innerHTML = list.length
    ? list.map((m) => `<li data-id="${esc(m.id)}"><span class="dv-mark-line">${esc(DV.markPickLine(m, S.station))}</span>
        ${S.tz ? `<span class="dv-mark-time">${esc(fmtLocal(m.timeMs, S.tz))}</span>` : ''}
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
  if (b.dataset.act === 'zoom') zoomByReader(() => zoomAt(m.timeMs));
  if (b.dataset.act === 'delete') {
    // by time, note and channel: ids differ between tabs
    const same = (x) => x.timeMs === m.timeMs && x.note === m.note && (x.chan || '') === (m.chan || '');
    changeMarks((list) => list.filter((x) => !same(x)));
  }
}

/** What a new mark takes from the view: channel, unit and band (day-text.js markContext). */
const contextNow = () => markContext(S.station, unitNow(), bandNow());

/** The view's channel, unit and band, shown beside the mark form (they are not typed). */
function renderMarkContext() {
  $('mark-context').textContent = S.station ? contextText(contextNow()) : '';
}

function addMarkFromForm() {
  $('mark-error').hidden = true;
  const clock = readClock($('mark-time').value);
  if (clock.error) { showMarkError(clock.error); return; }
  const unc = readUncertainty($('mark-unc').value);
  if (unc.error) { showMarkError(unc.error); return; }
  const mark = DV.makeMark({
    timeMs: S.day.startMs + clock.sec * 1000, note: $('mark-note').value, uncSec: unc.sec, ...contextNow(),
  });
  if (!mark.note) { showMarkError('Write a few words for the mark.'); return; }
  changeMarks((list) => DV.mergeMarks(list, [mark]));
  $('mark-note').value = '';
  clearPicked();
}

function showMarkError(text, kind = 'error') {
  $('mark-error').textContent = text;
  $('mark-error').className = `status ${kind}`;
  $('mark-error').hidden = false;
}

function saveMarksFile(kind) {
  if (!S.station) return;
  const base = `rocketrumble-marks-${S.station.net}.${S.station.sta}`;
  // the CSV cites the data on every row (config.js dataCredit), as a hand-in needs
  if (kind === 'csv') {
    downloadCsv(`${base}.csv`, DV.marksToCsv({
      station: DV.stationCode(S.station), marks: S.marks, tz: S.tz, credit: dataCredit([S.station.net]),
    }));
  }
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
