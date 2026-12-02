// The record section's keyboard cursor and readout (R3 A-05):
// docs/app/js/launch-explorer/record-cursor.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cursorKey, readoutText, inLaunchWindow, utcClock, STEP_SEC, BIG_STEP_SEC } from '../docs/app/js/launch-explorer/record-cursor.js';
import { phaseWindows } from '../docs/app/js/lib/arrivals.js';

const W = { preSec: 300, postSec: 1500, rows: 4 };

test('cursorKey: Left and Right step in time, to whole steps, inside the window', () => {
  assert.deepEqual(cursorKey({ sec: 0, idx: 1 }, 'ArrowRight', W), { sec: STEP_SEC, idx: 1, select: false });
  assert.deepEqual(cursorKey({ sec: 0, idx: 1 }, 'ArrowLeft', W), { sec: -STEP_SEC, idx: 1, select: false });
  assert.equal(cursorKey({ sec: 12.3, idx: 0 }, 'ArrowRight', W).sec, 15, 'to the next whole step');
  assert.equal(cursorKey({ sec: 12.3, idx: 0 }, 'ArrowLeft', W).sec, 10);
  assert.equal(cursorKey({ sec: 0, idx: 0 }, 'ArrowRight', { ...W, shift: true }).sec, BIG_STEP_SEC, 'Shift: a bigger step');
  assert.equal(cursorKey({ sec: 1498, idx: 0 }, 'ArrowRight', W).sec, 1500, 'not past the end');
  assert.equal(cursorKey({ sec: -299, idx: 0 }, 'ArrowLeft', { ...W, shift: true }).sec, -300, 'not before the start');
  assert.equal(cursorKey({ sec: 100, idx: 0 }, 'Home', W).sec, -300);
  assert.equal(cursorKey({ sec: 100, idx: 0 }, 'End', W).sec, 1500);
});

test('cursorKey: Up and Down move between traces; Enter selects; other keys are left alone', () => {
  assert.equal(cursorKey({ sec: 0, idx: 1 }, 'ArrowUp', W).idx, 0);
  assert.equal(cursorKey({ sec: 0, idx: 0 }, 'ArrowUp', W).idx, 0, 'stays on the first trace');
  assert.equal(cursorKey({ sec: 0, idx: 3 }, 'ArrowDown', W).idx, 3, 'stays on the last trace');
  assert.deepEqual(cursorKey({ sec: 30, idx: 2 }, 'Enter', W), { sec: 30, idx: 2, select: true });
  assert.equal(cursorKey({ sec: 30, idx: 0 }, 'Enter', { ...W, rows: 0 }).select, false, 'no trace, nothing to select');
  assert.equal(cursorKey({ sec: 0, idx: 0 }, 'Tab', W), null);
  assert.equal(cursorKey({ sec: 0, idx: 0 }, ' ', W), null);
  assert.equal(cursorKey({ sec: NaN, idx: 9 }, 'ArrowDown', W).idx, 3, 'a bad start is put back in range');
});

// SDA T1TL-A: liftoff 07:39:44 UTC; CI.LOC 16 km from the pad, LZ-4 landing at T0 + 450 s.
const T0 = Date.parse('2026-10-10T07:39:44Z');
const WIN = phaseWindows(16.04, [{ zone: 'LZ-4', tSec: 450, assumed: false }], { 'LZ-4': 9.5 });
const ROW = { label: 'CI.LOC HHZ', dPad: 16.04, win: WIN };

test('readoutText: the time after liftoff and in UTC, the trace, and inside the launch window the apparent speed', () => {
  assert.equal(readoutText(79, ROW, { how: 'mouse', t0Ms: T0 }),
    '+1.32 min (+79 s) after liftoff, 07:41:03 UTC · CI.LOC HHZ, 16.0 km; apparent speed from the pad 0.20 km/s. Click for its spectrogram.');
  assert.match(readoutText(79, ROW, { how: 'key', t0Ms: T0 }), /Enter opens its spectrogram below\.$/);
  assert.equal(readoutText(-90, null, { t0Ms: T0 }), '−1.50 min (−90 s) after liftoff, 07:38:14 UTC');
  assert.equal(readoutText(-90, null), '−1.50 min (−90 s) after liftoff', 'no liftoff time, no UTC');
  assert.notEqual(readoutText(0, ROW, { how: 'key', t0Ms: T0 }), readoutText(STEP_SEC, ROW, { how: 'key', t0Ms: T0 }), 'a step changes the text');
});

test('readoutText: no apparent speed before the launch window, at T0 + 5 s, after it, or in a boom window', () => {
  for (const sec of [-90, 0, 5, WIN.launch[0] - 1, WIN.launch[1] + 1, 300, 470, WIN.booms[0].to + 10]) {
    assert.doesNotMatch(readoutText(sec, ROW, { t0Ms: T0 }), /km\/s/, `no speed at T0 + ${sec} s`);
  }
  assert.match(readoutText(WIN.launch[0] + 1, ROW, { t0Ms: T0 }), /apparent speed from the pad/);
  assert.match(readoutText(WIN.launch[1] - 1, ROW, { t0Ms: T0 }), /apparent speed from the pad/);
  assert.doesNotMatch(readoutText(79, { label: 'CI.LOC HHZ', dPad: 16.04 }, { t0Ms: T0 }), /km\/s/, 'no windows, no speed');
  assert.doesNotMatch(readoutText(79, ROW, { t0Ms: T0 }), /from the pad at T0/, 'the old wording is gone');
});

test('inLaunchWindow: inside the launch window, after liftoff, and in no boom window', () => {
  const win = { launch: [-5, 100], booms: [{ from: 90, to: 200 }] };
  assert.equal(inLaunchWindow(50, win), true);
  assert.equal(inLaunchWindow(-2, win), false, 'before liftoff');
  assert.equal(inLaunchWindow(0, win), false, 'at liftoff');
  assert.equal(inLaunchWindow(95, win), false, 'in a boom window');
  assert.equal(inLaunchWindow(150, win), false);
  assert.equal(inLaunchWindow(50, null), false);
  assert.equal(inLaunchWindow(NaN, win), false);
});

test('utcClock: UTC to the nearest whole second', () => {
  assert.equal(utcClock(T0 + 79000), '07:41:03');
  assert.equal(utcClock(T0 + 79600), '07:41:04', 'rounded, not cut');
  assert.equal(utcClock(Date.parse('2026-10-10T23:59:59.7Z')), '00:00:00');
});
