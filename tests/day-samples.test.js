// The Station Day Viewer's offline sample days (docs/app/data/day-samples/, made by
// tools/samples/make_day_sample.py), read as the app reads them: the index matches the
// folders and their sizes, each file holds exactly its channel for the whole UTC day at the
// listed rate, the metadata has the launch samples' fields, the launch falls in the day, and
// what the day shows (pinned from the script's Python check, printed in each ABOUT.txt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SAMPLES, fetchFile } from './support/samples.js';
import { NETWORKS, EXPLORER } from '../docs/app/js/config.js';
import { rms } from '../docs/app/js/lib/signal.js';
import { processTrace } from '../docs/app/js/launch-explorer/process.js';
import { landLandings, geometry, boomTimes, peakIn, loudestIn } from '../docs/app/js/lib/arrivals.js';

const { SampleSource } = await import('../docs/app/js/data/sample-source.js');
const { parseMiniseed } = await import('../docs/app/js/data/mseed.js');

const DAYS = new URL('../docs/app/data/day-samples/', import.meta.url);
const dir = (slug) => fileURLToPath(new URL(`${slug}/`, DAYS));
const FILES = ['stations.json', 'waveforms.mseed', 'ABOUT.txt'];
const DAY_MS = 86400000;
const id = (c) => `${c.net}.${c.sta}.${c.loc}.${c.cha}`;
const index = JSON.parse(fs.readFileSync(new URL('index.json', DAYS), 'utf8'));
const readJson = (path) => JSON.parse(fs.readFileSync(path, 'utf8'));
const launchOf = (slug) => readJson(fileURLToPath(new URL(`${slug}/launch.json`, SAMPLES)));
const source = (slug) => new SampleSource(slug, { base: DAYS, fetch: fetchFile });

/** Bytes as committed: text files with LF line ends (as make_sample.py's file_size). */
function committedSize(path) {
  const b = fs.readFileSync(path);
  return path.endsWith('.mseed') ? b.length : b.toString('latin1').replace(/\r\n/g, '\n').length;
}

/** The whole UTC day of a sample's channel, as the viewer loads it (NaN in gaps). */
async function loadDay(entry) {
  const src = source(entry.slug);
  const { channels, missing } = await src.getChannels();
  const dayMs = Date.parse(`${entry.date}T00:00:00Z`);
  const { traces, missing: notLoaded } = await src.getWaveforms(channels, dayMs, dayMs + DAY_MS);
  return { channels, missing, notLoaded, dayMs, ch: channels[0], tr: traces[0] };
}

/** Median of the 1-minute RMS over the day. */
function medianMinuteRms(tr) {
  const per = Math.round(60 * tr.sampleRate);
  const v = [];
  for (let k = 0; k + per <= tr.data.length; k += per) {
    const r = rms(tr.data, k, k + per);
    if (Number.isFinite(r)) v.push(r);
  }
  v.sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

test('index.json lists exactly the day folders, each with its files, under 15 MB in all', () => {
  const folders = fs.readdirSync(fileURLToPath(DAYS), { withFileTypes: true })
    .filter((d) => d.isDirectory()).map((d) => d.name).sort();
  assert.deepEqual(index.samples.map((s) => s.slug).sort(), folders);
  assert.deepEqual(index.samples.map((s) => s.slug), ['sda-t1tl-a', 'fh-roman']);
  assert.ok(!Number.isNaN(Date.parse(index.generated)), 'generated is a date');
  let total = 0;
  for (const s of index.samples) {
    const files = fs.readdirSync(dir(s.slug)).sort();
    assert.deepEqual(files, [...FILES].sort(), `${s.slug}: files`);
    const size = files.reduce((n, f) => n + committedSize(dir(s.slug) + f), 0);
    assert.equal(s.sizeBytes, size, `${s.slug}: sizeBytes`);
    total += size;
  }
  assert.ok(total < 15e6, `${total} bytes in all`);
});

for (const s of index.samples) {
  test(`${s.slug}: the index entry describes one channel on one day of its launch`, () => {
    for (const k of ['slug', 'title', 'station', 'net', 'sta', 'loc', 'cha', 'date', 'site',
      'launch', 'blurb', 'sizeBytes', 'sampleRate', 'decimatedFrom']) {
      assert.ok(k in s, `${s.slug}: ${k}`);
    }
    assert.equal(s.station, id(s));
    assert.notEqual(s.net, 'AM');
    assert.match(s.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(s.title && s.blurb, 'title and blurb');
    assert.equal(s.launch, s.slug, 'the day is named after its launch sample');
    const L = launchOf(s.launch);
    assert.equal(s.site, L.site);
    const dayMs = Date.parse(`${s.date}T00:00:00Z`);
    const t0 = Date.parse(L.t0);
    assert.ok(t0 >= dayMs && t0 < dayMs + DAY_MS, `T0 ${L.t0} is on ${s.date}`);
    if (s.decimatedFrom !== null) {
      assert.ok(s.decimatedFrom > s.sampleRate, 'decimated to a lower rate');
      assert.ok(Number.isInteger(s.decimatedFrom / s.sampleRate), 'by a whole factor');
    }
    // the bands the apps use stay below the stored Nyquist frequency
    const minRate = L.site === 'cape' && s.cha[1] === 'D' ? 12.5 : 25;
    assert.ok(s.sampleRate >= minRate, `${s.sampleRate} samples/s`);
  });

  test(`${s.slug}: stations.json has the launch samples' fields and metadata`, async () => {
    const file = readJson(dir(s.slug) + 'stations.json');
    assert.equal(file.channels.length, 1);
    assert.deepEqual(file.missing, []);
    const c = file.channels[0];
    assert.equal(id(c), s.station);
    assert.equal(c.sampleRate, s.sampleRate);
    // the same channel in the launch sample: same fields, same place and response
    const launchFile = readJson(fileURLToPath(new URL(`${s.launch}/stations.json`, SAMPLES)));
    const lc = launchFile.channels.find((x) => id(x) === s.station);
    assert.ok(lc, `${s.station} is in the launch sample too`);
    const keys = (o) => Object.keys(o).filter((k) => k !== 'note').sort();
    assert.deepEqual(keys(c), keys(lc));
    assert.deepEqual(Object.keys(c.response).sort(), Object.keys(lc.response).sort());
    for (const k of keys(c)) {
      if (!['sampleRate', 'gapFraction'].includes(k)) assert.deepEqual(c[k], lc[k], k);
    }
    assert.ok(c.response.stages.length > 0 && c.response.stages.every((st) =>
      typeof st.hertz === 'boolean' && st.normFactor && st.poles.length), 'poles and zeros');
    if (s.decimatedFrom !== null) {
      assert.equal(lc.sampleRate, s.decimatedFrom, 'the launch sample has the native rate');
      assert.match(c.note, /stored at/);
    }
    assert.ok(['pressure', 'seismic'].includes(c.kind));
  });

  test(`${s.slug}: the record is exactly its channel over the whole UTC day`, async () => {
    const bytes = fs.readFileSync(dir(s.slug) + 'waveforms.mseed');
    const traces = parseMiniseed(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
    assert.deepEqual(traces.map(id), [s.station], 'one channel');
    const [t] = traces;
    assert.equal(t.sampleRate, s.sampleRate);
    const dayMs = Date.parse(`${s.date}T00:00:00Z`);
    const dt = 1000 / t.sampleRate;
    assert.ok(Math.abs(t.startMs - dayMs) < dt, `starts ${t.startMs - dayMs} ms from 00:00 UTC`);
    const endMs = t.startMs + t.data.length * dt;
    assert.ok(Math.abs(endMs - (dayMs + DAY_MS)) < dt, `ends ${endMs - dayMs - DAY_MS} ms from 24:00 UTC`);

    const { channels, missing, notLoaded, ch, tr } = await loadDay(s);
    assert.equal(channels.length, 1);
    assert.deepEqual(missing, []);
    assert.deepEqual(notLoaded, []);
    assert.equal(tr.data.length, Math.round(86400 * s.sampleRate));
    let nan = 0;
    for (let i = 0; i < tr.data.length; i++) if (Number.isNaN(tr.data[i])) nan++;
    assert.ok(Math.abs(nan / tr.data.length - ch.gapFraction) < 0.001,
      `gaps ${nan / tr.data.length} against gapFraction ${ch.gapFraction}`);
  });

  test(`${s.slug}: ABOUT.txt names the data center, the network's DOI and the launch`, () => {
    const about = fs.readFileSync(dir(s.slug) + 'ABOUT.txt', 'utf8');
    assert.ok(NETWORKS[s.net], `${s.net} is in config.js NETWORKS`);
    if (NETWORKS[s.net].doi) assert.ok(about.includes(NETWORKS[s.net].doi), `cites ${NETWORKS[s.net].doi}`);
    assert.match(about, s.net === 'CI' ? /SCEDC/ : /EarthScope/);
    assert.ok(about.includes(launchOf(s.launch).t0), 'the launch time');
    assert.match(about, /Launch Library 2/);
    if (s.decimatedFrom !== null) assert.match(about, /Decimation[\s\S]*FIR/);
  });
}

// What the days show, pinned from tools/samples/make_day_sample.py (its "What the day
// shows" check, computed in Python on the stored files with the apps' processing).

test('CI.LOC day: the booster boom is about 1200 times the median 1-minute RMS of the day', async () => {
  const s = index.samples.find((x) => x.slug === 'sda-t1tl-a');
  const { ch, tr } = await loadDay(s);
  const launch = launchOf(s.launch);
  const t0Ms = Date.parse(launch.t0);
  const p = processTrace(tr, ch, { lo: 1, hi: 10 });
  const med = medianMinuteRms(p);
  const lands = landLandings(launch, EXPLORER);
  const { dLz } = geometry(launch, ch, lands);
  const [marker] = boomTimes(lands, dLz, EXPLORER);
  assert.ok(Math.abs(marker.tSec - 448.1) < 0.5, `boom marker T0 + ${marker.tSec} s`);
  const boom = peakIn(p, t0Ms, marker.tSec, marker.tSec + 300);
  // Python: 3.69e-4 m/s at T0 + 473.0 s; median 1-min RMS 3.0e-7 m/s; ratio 1229.
  assert.ok(Math.abs(boom.tSec - 473.0) < 1, `boom peak at T0 + ${boom.tSec} s`);
  const ratio = boom.peak / med;
  assert.ok(Math.abs(ratio / 1229 - 1) < 0.1, `boom / median ${ratio.toFixed(0)}`);
  // and it is the loudest moment of the whole day
  const day = peakIn(p, t0Ms, (Date.parse(`${s.date}T00:01:00Z`) - t0Ms) / 1000,
    (Date.parse(`${s.date}T23:59:00Z`) - t0Ms) / 1000);
  assert.ok(Math.abs(day.tSec - boom.tSec) < 1, `the day's peak at T0 + ${day.tSec} s`);
});

test('IU.DWPF day: the launch arrives late, at about 0.17 km/s, 250 times the median', async () => {
  const s = index.samples.find((x) => x.slug === 'fh-roman');
  const { ch, tr } = await loadDay(s);
  const launch = launchOf(s.launch);
  const t0Ms = Date.parse(launch.t0);
  const p = processTrace(tr, ch, { lo: 0.5, hi: 5 });
  const med = medianMinuteRms(p);
  const lands = landLandings(launch, EXPLORER);
  const { dPad, dLz } = geometry(launch, ch, lands);
  const firstBoom = Math.min(...boomTimes(lands, dLz, EXPLORER).map((b) => b.tSec));
  const due = dPad / 0.34;
  // Python: 1.54 Pa at T0 + 570.1 s in the 5 min after sound from the pad is due (289 s);
  // median 1-min RMS 0.00618 Pa; ratio 250.
  const pk = peakIn(p, t0Ms, due, due + 300);
  assert.ok(Math.abs(pk.tSec - 570.1) < 1, `launch peak at T0 + ${pk.tSec} s`);
  const ratio = pk.peak / med;
  assert.ok(Math.abs(ratio / 250 - 1) < 0.1, `launch / median ${ratio.toFixed(0)}`);
  // The loudest second before the booms: far later than sound straight from the pad.
  const loud = loudestIn(p, t0Ms, due - 10, firstBoom, 1);
  const v = dPad / loud.tSec;
  assert.ok(v > 0.15 && v < 0.2, `apparent speed ${v.toFixed(3)} km/s (loudest at T0 + ${loud.tSec} s)`);
});
