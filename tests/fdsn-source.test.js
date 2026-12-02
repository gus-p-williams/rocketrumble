// The live source (data/fdsn-source.js) against a fake fetch: requests grouped per data
// center, no-data answers, a center that fails or is slow, and location '*'.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniseedBuffer, fakeResponse } from './helpers/mseed.js';

globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { define() {}, get() {} };
const { FdsnSource } = await import('../docs/app/js/data/fdsn-source.js');
const { fdsnTime } = await import('../docs/app/js/lib/fdsn.js');

const SCEDC = 'https://service.scedc.caltech.edu/fdsnws';
const NCEDC = 'https://service.ncedc.org/fdsnws';
const ES = 'https://service.earthscope.org/fdsnws';
const T0 = Date.UTC(2026, 9, 10, 7, 39, 44);
const FROM = T0 - 300000;
const TO = T0 + 1200000;

const HEADER = '#Network | Station | Location | Channel | Latitude | Longitude | Elevation | Depth | Azimuth | Dip | SensorDescription | Scale | ScaleFreq | ScaleUnits | SampleRate | StartTime | EndTime';
const row = (net, sta, loc, cha, sens, units, sr = 100) =>
  `${net}|${sta}|${loc}|${cha}|35.0|-120.5|100.0|1.5|0|-90|Sensor ${cha}|${sens}|1.0|${units}|${sr}|2020-01-01T00:00:00|`;
const wave = (net, sta, loc, cha, { sr = 100, fromMs = FROM, toMs = TO } = {}) => ({
  net, sta, loc, cha, sampleRate: sr, startMs: fromMs,
  data: Array.from({ length: Math.round(((toMs - fromMs) / 1000) * sr) }, (_, i) => (i % 50) - 25),
});

/** A made-up FDSN world: per data center, station rows, waveforms and how it behaves. */
function world({ behave = {}, extra = [] } = {}) {
  const centers = {
    [SCEDC]: { rows: [row('CI', 'LOC', '', 'HHZ', 3.1e8, 'M/S'), row('CI', 'NJQ', '', 'HHZ', 6.3e8, 'M/S')],
      waves: [wave('CI', 'LOC', '', 'HHZ')] },
    [NCEDC]: { rows: [row('BK', 'PABC', '00', 'HHZ', 3.1e8, 'M/S')],
      waves: [wave('BK', 'PABC', '00', 'HHZ', { fromMs: T0 })] }, // starts at T0: 5 of 25 min missing
    [ES]: { rows: [row('SB', 'CPSLO', '00', 'HDF', 12121.7, 'PA'), row('SB', 'CPSLO', '01', 'HHZ', 3.15e8, 'M/S'),
      row('SB', 'CPSLO', '00', 'HHZ', 1, 'M/S'), row('N4', '060A', 'EP', 'BDF', 1e4, 'PA', 40),
      row('N4', '060A', '32', 'BDF', 1e4, 'PA', 40), row('X1', 'TIE', '', 'HHZ', 1, 'M/S'), row('X1', 'TIE', '00', 'HHZ', 1, 'M/S')],
    waves: [wave('SB', 'CPSLO', '00', 'HDF'), wave('SB', 'CPSLO', '01', 'HHZ'),
      wave('N4', '060A', 'EP', 'BDF', { sr: 40, fromMs: T0 }), wave('N4', '060A', '32', 'BDF', { sr: 40 }),
      wave('X1', 'TIE', '', 'HHZ'), wave('X1', 'TIE', '00', 'HHZ')] },
  };
  for (const w of extra) centers[w.base].waves.push(w.wave);
  const calls = [];
  const fetch = async (url, init = {}) => {
    const base = Object.keys(centers).find((b) => url.startsWith(b));
    calls.push({ base, url, method: init.method || 'GET', body: init.body });
    const how = behave[base];
    if (how === 'offline') throw new TypeError('Failed to fetch');
    if (how === 'slow') {
      return new Promise((_, reject) => init.signal.addEventListener('abort',
        () => reject(new DOMException('The operation was aborted.', 'AbortError'))));
    }
    if (how === '503') return fakeResponse('busy', { status: 503, statusText: 'Service Unavailable' });
    if (how === 'nodata') return fakeResponse('', { status: 204 });
    if (how === 'junk') return fakeResponse(url.includes('/station/') ? HEADER : 'Error 400: not miniSEED');
    const c = centers[base];
    if (url.includes('/station/1/query')) return fakeResponse([HEADER, ...c.rows].join('\n'));
    const lines = init.body.trim().split('\n').map((l) => l.split(' '));
    const hits = c.waves.filter((w) => lines.some(([n, s, l, ch]) => n === w.net && s === w.sta && ch === w.cha &&
      (l === '*' || (l === '--' ? '' : l) === w.loc)));
    return hits.length ? fakeResponse(miniseedBuffer(hits)) : fakeResponse('', { status: 204 });
  };
  return { fetch, calls };
}

const R = (net, sta, loc, cha) => ({ net, sta, loc, cha });
const VANDENBERG = [R('CI', 'LOC', '', 'HHZ'), R('BK', 'PABC', '00', 'HHZ'), R('SB', 'CPSLO', '00', 'HDF'), R('SB', 'CPSLO', '01', 'HHZ')];
const keys = (xs) => xs.map((x) => `${x.net}.${x.sta}.${x.loc}.${x.cha}`);

test('getChannels: one station request per data center, channels in request order', async () => {
  const w = world();
  const src = new FdsnSource({ fetch: w.fetch });
  assert.equal(src.name, 'Live data');
  assert.equal(src.live, true);
  const { channels, missing } = await src.getChannels(VANDENBERG, T0);
  assert.deepEqual(missing, []);
  assert.deepEqual(keys(channels), ['CI.LOC..HHZ', 'BK.PABC.00.HHZ', 'SB.CPSLO.00.HDF', 'SB.CPSLO.01.HHZ']);
  assert.equal(w.calls.length, 3);
  assert.deepEqual(w.calls.map((c) => c.base).sort(), [ES, NCEDC, SCEDC].sort());
  const es = new URL(w.calls.find((c) => c.base === ES).url);
  assert.equal(es.pathname, '/fdsnws/station/1/query');
  assert.deepEqual(Object.fromEntries(es.searchParams), {
    net: 'SB', sta: 'CPSLO', cha: 'HDF,HHZ', loc: '00,01', level: 'channel', format: 'text',
    startbefore: fdsnTime(T0), endafter: fdsnTime(T0),
  });
  assert.equal(new URL(w.calls.find((c) => c.base === SCEDC).url).searchParams.get('loc'), '--');
  const hdf = channels[2];
  assert.deepEqual(hdf, {
    net: 'SB', sta: 'CPSLO', loc: '00', cha: 'HDF', lat: 35, lon: -120.5, elevM: 100, depthM: 1.5,
    sampleRate: 100, sensitivity: 12121.7, sensitivityFreq: 1, units: 'PA', sensor: 'Sensor HDF', kind: 'pressure',
  });
  assert.equal(channels[0].kind, 'seismic');
});

test('getWaveforms: one dataselect POST per center; traces cut and padded to the window, with gapFraction', async () => {
  const w = world();
  const { traces, missing } = await new FdsnSource({ fetch: w.fetch }).getWaveforms(VANDENBERG, FROM, TO);
  assert.deepEqual(missing, []);
  assert.deepEqual(keys(traces), keys(VANDENBERG));
  assert.equal(w.calls.length, 3);
  assert.ok(w.calls.every((c) => c.method === 'POST' && c.url.endsWith('/dataselect/1/query')));
  assert.equal(w.calls.find((c) => c.base === SCEDC).body,
    `CI LOC -- HHZ ${fdsnTime(FROM - 1000)} ${fdsnTime(TO)}\n`, 'asked from a second early (LEAD_MS), still cut at FROM');
  assert.equal(w.calls.find((c) => c.base === ES).body.trim().split('\n').length, 2);
  for (const t of traces) {
    assert.equal(t.startMs, FROM);
    assert.equal(t.data.length, 150000);
    assert.ok(t.data instanceof Float32Array);
  }
  assert.equal(traces[0].gapFraction, 0);
  assert.ok(Math.abs(traces[1].gapFraction - 0.2) < 1e-9, 'PABC starts at T0: 5 of 25 minutes missing');
  assert.ok(Number.isNaN(traces[1].data[0]));
});

test('no data (204) and channels not in the station list go to missing, with a reason', async () => {
  const w = world();
  const src = new FdsnSource({ fetch: w.fetch });
  const reqs = [R('CI', 'NJQ', '', 'HHZ'), R('CI', 'XYZ', '', 'HHZ')];
  const ch = await src.getChannels(reqs, T0);
  assert.deepEqual(keys(ch.channels), ['CI.NJQ..HHZ']);
  assert.deepEqual(ch.missing, [{ ...reqs[1], reason: "not in SCEDC's station list for this time" }]);
  const wf = await src.getWaveforms(reqs, FROM, TO);
  assert.deepEqual(wf.traces, []);
  assert.deepEqual(wf.missing, reqs.map((r) => ({ ...r, reason: 'no data at SCEDC for this time' })));
});

test('a center that cannot be reached or fails does not stop the others; the reason says which (R5-03)', async () => {
  for (const [how, want] of [
    ['offline', { reason: 'NCEDC could not be reached (network blocked or offline?)', failure: 'network' }],
    ['503', { reason: 'NCEDC answered with an error (HTTP 503)', failure: 'http', status: 503 }],
  ]) {
    const w = world({ behave: { [NCEDC]: how } });
    const src = new FdsnSource({ fetch: w.fetch, retryMs: 0 });
    const wf = await src.getWaveforms(VANDENBERG, FROM, TO);
    assert.deepEqual(keys(wf.traces), ['CI.LOC..HHZ', 'SB.CPSLO.00.HDF', 'SB.CPSLO.01.HHZ'], how);
    assert.deepEqual(wf.missing, [{ ...VANDENBERG[1], ...want }], how);
    const ch = await src.getChannels(VANDENBERG, T0);
    assert.equal(ch.channels.length, 3, how);
    assert.deepEqual(ch.missing, [{ ...VANDENBERG[1], ...want }], how);
  }
});

test('a 5xx answer is tried once more; a second success is used, a 4xx is not retried', async () => {
  const calls = [];
  let fails = 1;
  const base = world();
  const fetch = async (url, init) => {
    calls.push(url);
    if (url.startsWith(SCEDC) && fails > 0) { fails -= 1; return fakeResponse('busy', { status: 500 }); }
    return base.fetch(url, init);
  };
  const src = new FdsnSource({ fetch, retryMs: 0 });
  const wf = await src.getWaveforms([VANDENBERG[0]], FROM, TO);
  assert.deepEqual(wf.missing, []);
  assert.deepEqual(keys(wf.traces), ['CI.LOC..HHZ']);
  assert.equal(calls.length, 2, 'one 500, then the retry');
  fails = 5;
  calls.length = 0;
  const again = await src.getWaveforms([VANDENBERG[0]], FROM, TO);
  assert.equal(calls.length, 2, 'only one retry');
  assert.equal(again.missing[0].reason, 'SCEDC answered with an error (HTTP 500)');
  const bad = async (url) => { calls.push(url); return fakeResponse('bad request', { status: 400 }); };
  calls.length = 0;
  const r400 = await new FdsnSource({ fetch: bad, retryMs: 0 }).getChannels([VANDENBERG[0]], T0);
  assert.equal(calls.length, 1, 'a 4xx is the request\'s fault: no retry');
  assert.deepEqual(r400.missing[0], { ...VANDENBERG[0], reason: 'SCEDC answered with an error (HTTP 400)', failure: 'http', status: 400 });
});

test('a center that is too slow times out; the others still answer', async () => {
  const w = world({ behave: { [ES]: 'slow' } });
  const src = new FdsnSource({ fetch: w.fetch, stationTimeoutMs: 40, dataselectTimeoutMs: 60 });
  const wf = await src.getWaveforms(VANDENBERG, FROM, TO);
  assert.deepEqual(keys(wf.traces), ['CI.LOC..HHZ', 'BK.PABC.00.HHZ']);
  assert.deepEqual(wf.missing.map((m) => [m.reason, m.failure]),
    [['EarthScope did not answer within 60 ms', 'timeout'], ['EarthScope did not answer within 60 ms', 'timeout']]);
  const ch = await src.getChannels(VANDENBERG, T0);
  assert.equal(ch.missing.length, 2);
  assert.match(ch.missing[0].reason, /^EarthScope did not answer within 40 ms$/);
});

test('data that is not miniSEED is reported, not thrown', async () => {
  const w = world({ behave: { [SCEDC]: 'junk' } });
  const wf = await new FdsnSource({ fetch: w.fetch }).getWaveforms(VANDENBERG, FROM, TO);
  assert.equal(wf.traces.length, 3);
  assert.match(wf.missing[0].reason, /^SCEDC sent data that could not be read/);
  assert.equal(wf.missing[0].failure, 'unreadable');
});

test('no data (204) is not a failure: no failure field', async () => {
  const w = world({ behave: { [SCEDC]: 'nodata' } });
  const wf = await new FdsnSource({ fetch: w.fetch }).getWaveforms([VANDENBERG[0]], FROM, TO);
  assert.deepEqual(wf.missing, [{ ...VANDENBERG[0], reason: 'no data at SCEDC for this time' }]);
});

test("location '*': the location with the most samples; ties prefer 00, then empty", async () => {
  const w = world();
  const src = new FdsnSource({ fetch: w.fetch });
  const reqs = [R('N4', '060A', '*', 'BDF'), R('X1', 'TIE', '*', 'HHZ')];
  const wf = await src.getWaveforms(reqs, FROM, TO);
  assert.deepEqual(keys(wf.traces), ['N4.060A.32.BDF', 'X1.TIE.00.HHZ']);
  assert.equal(wf.traces[0].sampleRate, 40);
  assert.match(w.calls[0].body, /^N4 060A \* BDF /);
  const ch = await src.getChannels(reqs, T0);
  assert.deepEqual(keys(ch.channels), ['N4.060A.32.BDF', 'N4.060A.EP.BDF', 'X1.TIE.00.HHZ', 'X1.TIE..HHZ'],
    "getChannels returns every location for '*' (00 first, then empty, then the rest)");
  assert.equal(new URL(w.calls.at(-1).url).searchParams.has('loc'), false, 'no loc filter when one request says *');
});

test('network AM is refused (decision D5)', async () => {
  const w = world();
  const src = new FdsnSource({ fetch: w.fetch });
  await assert.rejects(src.getChannels([R('AM', 'R0000', '00', 'HDF')], T0), /D5/);
  await assert.rejects(src.getWaveforms([R('AM', 'R0000', '00', 'HDF')], FROM, TO), /D5/);
  assert.equal(w.calls.length, 0, 'nothing was requested');
});
