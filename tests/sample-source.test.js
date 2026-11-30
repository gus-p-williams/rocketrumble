// The offline source (data/sample-source.js) and sourceFromUrl (data/datasource.js), on a
// made-up sample served by a fake fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniseedBuffer, fakeResponse } from './helpers/mseed.js';

globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { define() {}, get() {} };
const { SampleSource } = await import('../docs/app/js/data/sample-source.js');
const { FdsnSource, sourceFromUrl } = await import('../docs/app/js/data/datasource.js');

const BASE = new URL('https://example.invalid/app/data/samples/');
const T0 = Date.UTC(2026, 9, 10, 7, 39, 44);
const FROM = T0 - 360000; // the sample's window: T0 - 6 min ...
const TO = T0 + 1260000; // ... to T0 + 21 min

const LAUNCH = { id: 'x1', name: 'Falcon 9 | Made-up', t0: new Date(T0).toISOString(), site: 'vandenberg',
  pad: { name: 'SLC-4E', lat: 34.632, lon: -120.611 }, landings: [] };
const chan = (net, sta, loc, cha, kind, extra = {}) => ({ net, sta, loc, cha, lat: 35, lon: -120.6, elevM: 100, depthM: 0,
  sampleRate: 100, sensitivity: kind === 'pressure' ? 12121.7 : 3.1e8, sensitivityFreq: 1, units: kind === 'pressure' ? 'PA' : 'M/S',
  sensor: 'Sensor', kind, gapFraction: 0, response: { sensitivity: 1, sensitivityFreq: 1, inputUnits: 'M/S', stages: [] }, ...extra });
const STATIONS = {
  channels: [chan('CI', 'LOC', '', 'HHZ', 'seismic'), chan('SB', 'CPSLO', '00', 'HDF', 'pressure', { note: 'infrasound' }),
    chan('SB', 'CPSLO', '01', 'HHZ', 'seismic')],
  missing: [{ net: 'CI', sta: 'NJQ', loc: '', cha: 'HHZ', reason: 'no data at SCEDC for this time' }],
};
const wave = (net, sta, loc, cha, fromMs = FROM) => ({ net, sta, loc, cha, sampleRate: 100, startMs: fromMs,
  data: Array.from({ length: Math.round((TO - fromMs) / 10) }, (_, i) => (i % 20) - 10) });
const MSEED = miniseedBuffer([wave('CI', 'LOC', '', 'HHZ'), wave('SB', 'CPSLO', '00', 'HDF'), wave('SB', 'CPSLO', '01', 'HHZ', T0)]);

function site() {
  const files = {
    'index.json': JSON.stringify({ samples: [{ slug: 'made-up', title: 'Made-up launch', site: 'vandenberg',
      t0: LAUNCH.t0, name: LAUNCH.name, blurb: 'Test', sizeBytes: MSEED.byteLength }] }),
    'made-up/launch.json': JSON.stringify(LAUNCH),
    'made-up/stations.json': JSON.stringify(STATIONS),
    'made-up/waveforms.mseed': MSEED,
  };
  const calls = [];
  const fetch = async (url) => {
    const rel = String(url).slice(BASE.href.length);
    calls.push(rel);
    return rel in files ? fakeResponse(files[rel]) : fakeResponse('not found', { status: 404 });
  };
  return { fetch, calls };
}

const keys = (xs) => xs.map((x) => `${x.net}.${x.sta}.${x.loc}.${x.cha}`);

test('list() reads index.json; getLaunch() the sample\'s launch', async () => {
  const s = site();
  const list = await SampleSource.list({ base: BASE, fetch: s.fetch });
  assert.deepEqual(list.map((x) => x.slug), ['made-up']);
  const src = new SampleSource('made-up', { base: BASE, fetch: s.fetch });
  assert.equal(src.name, 'Offline sample');
  assert.equal(src.live, false);
  assert.deepEqual(await src.getLaunch(), LAUNCH);
  await src.getLaunch();
  assert.equal(s.calls.filter((c) => c === 'made-up/launch.json').length, 1, 'read once');
});

test('getChannels: all channels and the file\'s missing list; or just the requested ones', async () => {
  const s = site();
  const src = new SampleSource('made-up', { base: BASE, fetch: s.fetch });
  const all = await src.getChannels();
  assert.deepEqual(keys(all.channels), ['CI.LOC..HHZ', 'SB.CPSLO.00.HDF', 'SB.CPSLO.01.HHZ']);
  assert.equal(all.channels[1].note, 'infrasound');
  assert.deepEqual(all.missing, STATIONS.missing);
  const some = await src.getChannels([{ net: 'SB', sta: 'CPSLO', loc: '*', cha: 'HHZ' },
    { net: 'CI', sta: 'NJQ', loc: '', cha: 'HHZ' }, { net: 'CI', sta: 'GATR', loc: '', cha: 'HHZ' }], T0);
  assert.deepEqual(keys(some.channels), ['SB.CPSLO.01.HHZ']);
  assert.deepEqual(some.missing.map((m) => m.reason), ['no data at SCEDC for this time', 'not in this sample']);
});

test('getWaveforms: cut and padded to the window; channels not in the file are missing', async () => {
  const s = site();
  const src = new SampleSource('made-up', { base: BASE, fetch: s.fetch });
  const from = T0 - 300000;
  const to = T0 + 1200000;
  const reqs = [{ net: 'SB', sta: 'CPSLO', loc: '00', cha: 'HDF' }, { net: 'SB', sta: 'CPSLO', loc: '01', cha: 'HHZ' },
    { net: 'CI', sta: 'GATR', loc: '', cha: 'HHZ' }, { net: 'CI', sta: 'LOC', loc: '*', cha: 'HHZ' }];
  const { traces, missing } = await src.getWaveforms(reqs, from, to);
  assert.deepEqual(keys(traces), ['SB.CPSLO.00.HDF', 'SB.CPSLO.01.HHZ', 'CI.LOC..HHZ']);
  for (const t of traces) {
    assert.equal(t.startMs, from);
    assert.equal(t.data.length, 150000);
  }
  assert.equal(traces[0].gapFraction, 0);
  assert.ok(Math.abs(traces[1].gapFraction - 0.2) < 1e-9, 'starts at T0: 5 of 25 minutes missing');
  assert.deepEqual(missing, [{ net: 'CI', sta: 'GATR', loc: '', cha: 'HHZ', reason: 'not in this sample' }]);
  // Parsed once: a second call does not fetch the file again.
  const again = await src.getWaveforms([reqs[0]], T0, T0 + 60000);
  assert.equal(again.traces[0].data.length, 6000);
  assert.equal(s.calls.filter((c) => c === 'made-up/waveforms.mseed').length, 1);
  // A window where a channel has no data at all.
  const early = await src.getWaveforms([reqs[1]], FROM, T0 - 60000);
  assert.deepEqual(early.missing.map((m) => m.reason), ['no data in this sample for this time']);
});

test('a missing sample folder gives a clear error', async () => {
  const s = site();
  const src = new SampleSource('nope', { base: BASE, fetch: s.fetch });
  await assert.rejects(src.getLaunch(), /Offline sample file missing/);
  await assert.rejects(src.getWaveforms([], 0, 1), /Offline sample file missing/);
});

test('sourceFromUrl: ?sample=<slug> is the offline sample, anything else live data', () => {
  const s = sourceFromUrl('?sample=sda-t1tl-a&embed=1');
  assert.ok(s instanceof SampleSource);
  assert.equal(s.slug, 'sda-t1tl-a');
  assert.ok(sourceFromUrl('') instanceof FdsnSource);
  assert.ok(sourceFromUrl('?source=sample') instanceof FdsnSource);
  assert.ok(sourceFromUrl('?sample=../../etc') instanceof FdsnSource, 'odd slugs are ignored');
});
