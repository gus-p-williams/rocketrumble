// docs/app/js/day-viewer/zoom-view.js: the pure parts of the zoom panel (the frequency axis,
// time ticks, the spectrogram's window length, the keyboard cursor, the readouts and the
// color scale's caption). The drawing itself is browser code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  freqToFrac, fracToFreq, timeTicks, stftLength, bandText, fmtValue,
  keyStepMs, keyTime, keyFreqFrac, stftDbAt, readoutText, specScaleText,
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

// --- keyboard cursor (R3 A-07), readouts, the color scale's caption (R4 P-03, P-04) ----------

test('keyboard steps: about 1/120 of the window (Shift 1/12), in round seconds', () => {
  assert.equal(keyStepMs(10 * 60000), 5000);
  assert.equal(keyStepMs(10 * 60000, true), 60000);
  assert.equal(keyStepMs(2 * 60000), 1000);
  assert.equal(keyStepMs(2 * 60000, true), 10000);
  assert.equal(keyStepMs(60 * 60000), 30000);
  assert.equal(keyStepMs(60 * 60000, true), 300000);
});

test('keyboard time cursor: starts mid-window, lands on whole steps, stays in the window', () => {
  const startMs = Date.parse('2026-10-10T07:37:44Z');
  const endMs = startMs + 10 * 60000; // 5 s steps, 1 min with Shift
  const mid = (startMs + endMs) / 2; // 07:42:44
  const r1 = keyTime('ArrowRight', { ms: null, startMs, endMs });
  assert.equal(new Date(r1).toISOString(), '2026-10-10T07:42:45.000Z', 'off the grid: the next whole step');
  assert.equal(keyTime('ArrowRight', { ms: r1, startMs, endMs }) - r1, 5000);
  assert.equal(keyTime('ArrowLeft', { ms: r1, startMs, endMs }) - r1, -5000);
  assert.equal(new Date(keyTime('ArrowLeft', { ms: mid, startMs, endMs })).toISOString(), '2026-10-10T07:42:40.000Z');
  assert.equal(new Date(keyTime('ArrowRight', { ms: r1, startMs, endMs, shift: true })).toISOString(),
    '2026-10-10T07:43:00.000Z', 'Shift: to the next whole minute');
  assert.equal(keyTime('Home', { ms: r1, startMs, endMs }), startMs);
  assert.equal(keyTime('End', { ms: r1, startMs, endMs }), endMs);
  assert.equal(keyTime('ArrowRight', { ms: endMs, startMs, endMs }), endMs, 'never past the end');
  assert.equal(keyTime('ArrowLeft', { ms: startMs, startMs, endMs }), startMs, 'never before the start');
  assert.equal(keyTime('ArrowUp', { ms: r1, startMs, endMs }), null);
  assert.equal(keyTime('a', { ms: r1, startMs, endMs }), null);
});

test('keyboard frequency cursor: up and down along the axis, within it', () => {
  assert.equal(keyFreqFrac('ArrowUp', 0.5), 0.525);
  assert.equal(keyFreqFrac('ArrowDown', 0.5), 0.475);
  assert.equal(keyFreqFrac('ArrowUp', 0.5, true), 0.625);
  assert.equal(keyFreqFrac('ArrowUp', 0.99, true), 1);
  assert.equal(keyFreqFrac('ArrowDown', 0.01, true), 0);
  assert.equal(keyFreqFrac('ArrowLeft', 0.5), null);
});

test('stftDbAt: the nearest column in time, frequency blended; NaN outside', () => {
  // 3 columns (centered at 1000, 2000, 3000 ms) x 3 frequencies (0, 1, 2 Hz)
  const s = {
    nT: 3, nF: 3, df: 1, freqs: [0, 1, 2], t0Ms: 1000, hopMs: 1000, tFirstMs: 500, tLastMs: 3500,
    power: [-10, -20, -30, -11, -21, -31, -12, NaN, -32],
  };
  assert.equal(stftDbAt(s, 1000, 0), -10);
  assert.equal(stftDbAt(s, 2400, 1), -21, 'nearest column');
  assert.equal(stftDbAt(s, 1000, 1.5), -25, 'between two frequencies');
  assert.ok(Number.isNaN(stftDbAt(s, 3000, 1)), 'a gap');
  assert.ok(Number.isNaN(stftDbAt(s, 4000, 1)), 'after the spectrogram');
  assert.ok(Number.isNaN(stftDbAt(s, 1000, 2.5)), 'above its top frequency');
  assert.ok(Number.isNaN(stftDbAt(null, 1000, 1)));
});

test('readouts: time in UTC (tenths) and local time, the value, and over the spectrogram the level', () => {
  const ms = Date.parse('2026-10-10T07:47:20Z');
  const tz = 'America/Los_Angeles';
  assert.equal(readoutText({ ms, value: 3.1e-6 }, { tz, unit: 'm/s', tag: 'approx.' }),
    '07:47:20.0 UTC (12:47:20 AM PDT) · trace 3.1 µm/s, approx.');
  assert.equal(readoutText({ ms, value: 0.0123, freq: 4.25, db: -41.6 }, { tz: null, unit: 'Pa', tag: '' }),
    '07:47:20.0 UTC · trace 12.3 mPa · at 4.25 Hz: −42 dB re 1 Pa²/Hz');
  assert.equal(readoutText({ ms, value: NaN, freq: 1, db: NaN }, { tz: null, unit: 'm/s', tag: 'approx.' }),
    '07:47:20.0 UTC · trace no data · at 1 Hz: no data');
  assert.match(readoutText({ ms, value: 1, freq: 2, db: -100 }, { tz: null, unit: 'm/s', tag: 'approx.' }),
    /\(m\/s\)²\/Hz, approx\.$/);
  // the tag follows physical units only: counts were not converted
  assert.equal(fmtValue(3.7e-7, 'm/s', 2, 'approx.'), '370 nm/s, approx.');
  assert.equal(fmtValue(1234.5, 'counts', 2, 'approx.'), '1200 counts');
  assert.equal(fmtValue(NaN, 'Pa', 2, 'approx.'), '–');
  // a click puts the readout's time in the marks: tenths, rounded as the mark rounds them
  assert.match(readoutText({ ms: ms + 349, value: 1e-6 }, { tz: null, unit: 'm/s' }), /^07:47:20\.3 UTC · /);
  // local time from the same rounded instant: 07:47:36.97 is 07:47:37.0 UTC, 12:47:37 AM PDT (not :36)
  assert.match(readoutText({ ms: Date.parse('2026-10-10T07:47:36.97Z'), value: 1e-6 }, { tz, unit: 'm/s' }),
    /^07:47:37\.0 UTC \(12:47:37 AM PDT\) · /);
  assert.match(readoutText({ ms: Date.parse('2026-10-10T07:47:36.64Z'), value: 1e-6 }, { tz, unit: 'm/s' }),
    /^07:47:36\.6 UTC \(12:47:36 AM PDT\) · /);
  // negative values and levels with a real minus sign (U+2212), not a hyphen
  assert.equal(fmtValue(-3.7e-7, 'm/s', 2, 'approx.'), '−370 nm/s, approx.');
  assert.equal(fmtValue(-0.5, 'Pa'), '−500 mPa');
  assert.equal(fmtValue(-1234.5, 'counts'), '−1200 counts');
  assert.match(readoutText({ ms, value: -2e-6, freq: 2, db: -120 }, { tz: null, unit: 'm/s' }),
    /trace −2 µm\/s · at 2 Hz: −120 dB/);
});

test('the color scale caption: unit, range, and whether it is this view or the whole day', () => {
  const view = specScaleText({ unit: 'm/s', tag: 'approx.', lo: -161.2, hi: -101.4, scope: 'view' });
  assert.match(view, /^Colors: power per hertz in dB re 1 \(m\/s\)²\/Hz, approx\., −161 \(dark\) to −101 \(bright\)/);
  assert.match(view, /scaled to this view/);
  const day = specScaleText({ unit: 'Pa', tag: '', lo: -40, hi: 20, scope: 'day' });
  assert.match(day, /dB re 1 Pa²\/Hz, −40 \(dark\) to 20 \(bright\): the same scale all day/);
  assert.doesNotMatch(day, /approx/);
  assert.equal(specScaleText({ unit: 'counts', tag: 'approx.', lo: NaN, hi: NaN, scope: 'view' }),
    'Colors: power per hertz in dB re 1 count²/Hz.');
});
