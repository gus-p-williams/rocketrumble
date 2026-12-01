// docs/app/js/day-viewer/zoom-view.js: the pure parts of the zoom panel (the frequency axis,
// time ticks, the spectrogram's window length). The drawing itself is browser code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  freqToFrac, fracToFreq, timeTicks, stftLength, bandText, fmtValue,
} from '../docs/app/js/day-viewer/zoom-view.js';

test('frequency axis: linear from 0 Hz, log from fLo; the two functions invert each other', () => {
  const lin = { log: false, fLo: 0.39, fHi: 50 };
  assert.equal(freqToFrac(0, lin), 0);
  assert.equal(freqToFrac(25, lin), 0.5);
  assert.equal(freqToFrac(50, lin), 1);
  const log = { log: true, fLo: 0.5, fHi: 50 };
  assert.equal(freqToFrac(0.5, log), 0);
  assert.ok(Math.abs(freqToFrac(5, log) - 0.5) < 1e-12); // one decade of two
  assert.equal(freqToFrac(0.1, log), 0); // below the axis: at its foot
  for (const ax of [lin, log]) {
    for (const f of [0.6, 1, 2.5, 10, 49]) assert.ok(Math.abs(fracToFreq(freqToFrac(f, ax), ax) - f) < 1e-9);
  }
});

test('time ticks: a round step, on whole multiples of it', () => {
  const t0 = Date.parse('2026-10-10T07:37:44Z');
  const { step, ticks } = timeTicks(t0, t0 + 12.5 * 60000, 8);
  assert.equal(step, 120);
  assert.equal(new Date(ticks[0]).toISOString(), '2026-10-10T07:38:00.000Z');
  assert.ok(ticks.every((t) => t % 120000 === 0 && t >= t0 && t <= t0 + 12.5 * 60000));
  assert.equal(timeTicks(t0, t0 + 60000, 8).step, 10);
});

test('spectrogram window: about 5 s, longer for the slow band so 0.05 Hz shows', () => {
  const tenMin = 600000;
  assert.equal(stftLength(100, { lo: 1, hi: 10 }, tenMin), 512);
  assert.equal(stftLength(200, null, tenMin), 1024);
  assert.equal(stftLength(25, { lo: 1, hi: 10 }, tenMin), 128);
  // 0.05-1 Hz at 100 samples/s: steps of 100/4096 = 0.024 Hz, at most half of 0.05 Hz
  const n = stftLength(100, { lo: 0.05, hi: 1 }, tenMin);
  assert.equal(n, 4096);
  assert.ok(100 / n <= 0.025);
  assert.ok(20 / stftLength(20, { lo: 0.05, hi: 1 }, tenMin) <= 0.025);
  // a 2-minute window keeps at least 4 windows' worth of data
  assert.ok(stftLength(100, { lo: 0.05, hi: 1 }, 120000) <= (120 * 100) / 4);
});

test('labels: bands and values (counts when the record could not be converted)', () => {
  assert.equal(bandText({ lo: 0.5, hi: 5 }), '0.5–5 Hz');
  assert.equal(fmtValue(1234.5, 'counts'), '1200 counts');
  assert.equal(fmtValue(NaN, 'counts'), '–');
  assert.equal(fmtValue(3.7e-7, 'm/s'), '370 nm/s');
  assert.equal(fmtValue(0.0123, 'Pa'), '12 mPa');
});
