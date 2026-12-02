// The Station Day Viewer's hourly pieces meet without a hole (R5-06, planning/appfix-notes.md).
// A data center that cuts records to the times asked for (EarthScope does) sends no sample
// before the start asked for. When the samples sit more than half a step after the whole
// second (IU.DWPF.32.BDF on 2026-11-29: 40 per second, 21 ms after), the sample nearest the
// hour is the last one of the hour before, 4 ms before the hour, and that hour's cut leaves it
// out (it rounds to the point after its last). So each hour began with one NaN: invisible on
// the trace and too short for the gap note, but every spectrogram window holding it was blank,
// an 8 to 10 s stripe at each hour in the zoom. Here a made-up data center cuts like
// EarthScope; no live data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniseedBuffer, fakeResponse } from './helpers/mseed.js';

globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { define() {}, get() {} };
const { FdsnSource } = await import('../docs/app/js/data/fdsn-source.js');
const { hourPieces, assemblePieces, noDataSpans } = await import('../docs/app/js/lib/day-view.js');
const { stft } = await import('../docs/app/js/lib/spectral.js');
const { stftLength } = await import('../docs/app/js/day-viewer/zoom-view.js');

const HOUR = 3600000;
const T15 = Date.UTC(2026, 10, 29, 15); // 2026-11-29 15:00 UTC
const T16 = T15 + HOUR;
const SR = 40;
const DT = 1000 / SR;
const STA = { net: 'IU', sta: 'DWPF', loc: '32', cha: 'BDF' };

/**
 * A data center (EarthScope, network IU) with one channel: sample k at t0 + k / SR holds the
 * value k (so each sample's place can be checked); samples where missing(k) never came. It
 * answers a dataselect request with only the samples at or after the start asked for and
 * before the end, the way EarthScope cuts its records.
 */
function trimmingCenter({ t0, nSamples, missing = () => false }) {
  const fetch = async (url, init = {}) => {
    const [, , , , a, b] = init.body.trim().split(' ');
    const from = Date.parse(`${a}Z`);
    const to = Date.parse(`${b}Z`);
    const k0 = Math.max(0, Math.ceil((from - t0) / DT));
    const k1 = Math.min(nSamples, Math.ceil((to - t0) / DT));
    const runs = [];
    for (let k = k0; k < k1; k++) {
      if (missing(k)) continue;
      const last = runs[runs.length - 1];
      if (last && last.end === k) last.end++;
      else runs.push({ start: k, end: k + 1 });
    }
    if (!runs.length) return fakeResponse('', { status: 204 });
    return fakeResponse(miniseedBuffer(runs.map((r) => ({
      ...STA, sampleRate: SR, startMs: t0 + r.start * DT,
      data: Array.from({ length: r.end - r.start }, (_, i) => r.start + i),
    }))));
  };
  return { fetch };
}

/** Two hours (15:00 to 17:00) fetched and put together the way the Day Viewer does it. */
async function twoHours(center) {
  const source = new FdsnSource({ fetch: center.fetch });
  const pieces = hourPieces(T15, T15 + 2 * HOUR).map((p) => ({ ...p, trace: null }));
  for (const p of pieces) p.trace = (await source.getWaveforms([STA], p.startMs, p.endMs)).traces[0] ?? null;
  return { pieces, rec: assemblePieces(pieces, T15, T15 + 2 * HOUR) };
}

/** Every point of the record holds the sample nearest to it, or NaN if that one never came. */
function assertNearest(rec, t0, missing = () => false) {
  let wrong = 0;
  let first = '';
  for (let i = 0; i < rec.data.length; i++) {
    const k = Math.round((rec.startMs + i * DT - t0) / DT);
    const v = rec.data[i];
    const ok = missing(k) ? Number.isNaN(v) : v === k;
    if (!ok && !wrong++) first = `point ${i} (${new Date(rec.startMs + i * DT).toISOString()}): ${v}, expected ${missing(k) ? 'NaN' : k}`;
  }
  assert.equal(wrong, 0, `${wrong} points wrong, first ${first}`);
}

test('hourly pieces meet without a hole when the samples sit 21 ms after the second', async () => {
  const t0 = T15 - 60000 + 21; // data from 14:59:00.021, one sample every 25 ms
  const { pieces, rec } = await twoHours(trimmingCenter({ t0, nSamples: (2 * HOUR + 120000) / DT }));
  for (const p of pieces) {
    assert.equal(p.trace.startMs, p.startMs, 'each piece is still cut at its hour');
    assert.equal(p.trace.data.length, HOUR / DT);
  }
  assert.equal(rec.sampleRate, SR);
  assert.equal(rec.data.length, (2 * HOUR) / DT);
  const seam = (T16 - T15) / DT;
  assert.equal(rec.data[seam], Math.round((T16 - t0) / DT), '16:00:00 holds the sample at 15:59:59.996');
  assert.equal(rec.data[0], Math.round((T15 - t0) / DT), '15:00:00 holds the sample at 14:59:59.996');
  assertNearest(rec, t0);

  // The zoom 15:57:30 to 16:02:30, as the zoom view computes its spectrogram: no blank column.
  const i0 = (T16 - 150000 - T15) / DT;
  const i1 = (T16 + 150000 - T15) / DT;
  const s = stft(rec.data.subarray(i0, i1), SR, { nfft: stftLength(SR, null, 300000), overlap: 0.75, fMin: 0, fMax: SR / 2 });
  assert.ok(s.nT > 100);
  assert.equal(s.power.filter(Number.isNaN).length, 0, 'no blank column at the seam');
});

test('samples 4 ms after the second (the nearest one is in the same hour) meet as before', async () => {
  const t0 = T15 - 60000 + 4;
  const { rec } = await twoHours(trimmingCenter({ t0, nSamples: (2 * HOUR + 120000) / DT }));
  assertNearest(rec, t0);
});

test('a real gap across the seam stays a gap, exactly as long as the samples missing', async () => {
  const t0 = T15 - 60000 + 21;
  const time = (k) => t0 + k * DT;
  const missing = (k) => time(k) >= T16 - 45000 && time(k) < T16 + 45000; // 90 s around 16:00
  const { rec } = await twoHours(trimmingCenter({ t0, nSamples: (2 * HOUR + 120000) / DT, missing }));
  assertNearest(rec, t0, missing);
  assert.equal(rec.data.filter(Number.isNaN).length, 90000 / DT);
  const spans = noDataSpans(rec.data, rec.sampleRate, rec.startMs);
  assert.equal(spans.length, 1, 'the gap note shows it');
  assert.equal(spans[0].endMs - spans[0].startMs, 90000);
  assert.ok(Math.abs(spans[0].startMs - (T16 - 45000)) <= DT && Math.abs(spans[0].endMs - (T16 + 45000)) <= DT);
});
