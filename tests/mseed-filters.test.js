// miniSEED parsing (data/mseed.js) and the display filter (data/filters.js) on made-up records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniseedBuffer } from './helpers/mseed.js';

// The seisplotjs bundle registers a web component when loaded; stub it for node.
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { define() {}, get() {} };
const { parseMiniseed } = await import('../docs/app/js/data/mseed.js');
const { filteredData } = await import('../docs/app/js/data/filters.js');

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

test('filteredData: band-pass removes a steady offset and keeps gaps as gaps', () => {
  const sr = 100;
  const data = Float32Array.from({ length: 3000 }, (_, i) => 5000 + 100 * Math.sin(2 * Math.PI * 3 * (i / sr)));
  for (let i = 1000; i < 1100; i++) data[i] = NaN;
  const out = filteredData({ sampleRate: sr, data }, { lo: 1, hi: 10 });
  assert.ok(Number.isNaN(out[1050]));
  let peak = 0;
  for (let i = 1500; i < 2900; i++) peak = Math.max(peak, Math.abs(out[i]));
  assert.ok(peak > 80 && peak < 120, `3 Hz passes at about its size: ${peak}`);
  const demeaned = filteredData({ sampleRate: sr, data }, {});
  assert.ok(Math.abs(demeaned[2000]) < 200, 'no band: mean removed only');
});
