// miniSEED parsing (data/mseed.js) and the Launch Explorer's band-pass (launch-explorer/process.js)
// on made-up records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniseedBuffer } from './helpers/mseed.js';

// The seisplotjs bundle registers a web component when loaded; stub it for node.
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { define() {}, get() {} };
const { parseMiniseed } = await import('../docs/app/js/data/mseed.js');
const { bandpass } = await import('../docs/app/js/launch-explorer/process.js');

const T0 = Date.UTC(2026, 9, 10, 7, 39, 44);

test('parseMiniseed: one trace per channel, cut and padded to a window', () => {
  const buf = miniseedBuffer([
    { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ', sampleRate: 100, startMs: T0, data: Array.from({ length: 300 }, (_, i) => i) },
    { net: 'SB', sta: 'CPSLO', loc: '00', cha: 'HDF', sampleRate: 40, startMs: T0, data: Array.from({ length: 80 }, () => 7) },
  ]);
  const all = parseMiniseed(buf);
  assert.deepEqual(all.map((t) => [t.net, t.sta, t.loc, t.cha, t.sampleRate, t.startMs, t.data.length]), [
    ['CI', 'LOC', '', 'HHZ', 100, T0, 300], ['SB', 'CPSLO', '00', 'HDF', 40, T0, 80]]);
  const cut = parseMiniseed(buf, { fromMs: T0 - 1000, toMs: T0 + 2000 });
  const loc = cut.find((t) => t.sta === 'LOC');
  assert.equal(loc.startMs, T0 - 1000);
  assert.equal(loc.data.length, 300);
  assert.ok(Number.isNaN(loc.data[99]), 'padded before the record');
  assert.equal(loc.data[100], 0);
  assert.equal(loc.data[299], 199, 'cut at the window end');
  assert.deepEqual(parseMiniseed(new ArrayBuffer(0)), []);
});

test('bandpass: removes a steady offset and a trend, passes the band, keeps gaps as gaps', () => {
  const sr = 100;
  const n = 12000; // 2 min
  const data = Float32Array.from({ length: n }, (_, i) => 5000 + 3 * i + 100 * Math.sin(2 * Math.PI * 3 * (i / sr)));
  for (let i = 1000; i < 1100; i++) data[i] = NaN;
  const out = bandpass(data, sr, { lo: 1, hi: 10 });
  assert.ok(Number.isNaN(out[1050]), 'the gap stays a gap');
  let peak = 0;
  for (let i = 5000; i < 9000; i++) peak = Math.max(peak, Math.abs(out[i]));
  assert.ok(peak > 80 && peak < 120, `3 Hz passes at about its size: ${peak}`);
  const slow = Float32Array.from({ length: n }, (_, i) => 100 * Math.sin(2 * Math.PI * 0.05 * (i / sr)));
  let left = 0;
  const outSlow = bandpass(slow, sr, { lo: 1, hi: 10 });
  for (let i = 5000; i < 9000; i++) left = Math.max(left, Math.abs(outSlow[i]));
  assert.ok(left < 2, `0.05 Hz is removed: ${left}`);
});
