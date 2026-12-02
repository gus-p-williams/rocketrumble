// The record section's keyboard cursor and readout (R3 A-05):
// docs/app/js/launch-explorer/record-cursor.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cursorKey, readoutText, STEP_SEC, BIG_STEP_SEC } from '../docs/app/js/launch-explorer/record-cursor.js';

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

test('readoutText: the time, the trace and the apparent speed, as the mouse readout gives', () => {
  const row = { label: 'CI.LOC HHZ', dPad: 16.04 };
  assert.equal(readoutText(47, row, 'mouse'),
    '+0.78 min (+47 s) after liftoff · CI.LOC HHZ, 16.0 km; from the pad at T0 that is 0.34 km/s. Click for its spectrogram.');
  assert.match(readoutText(47, row, 'key'), /Enter opens its spectrogram below\.$/);
  assert.equal(readoutText(-90, null), '−1.50 min (−90 s) after liftoff');
  assert.doesNotMatch(readoutText(-90, row), /km\/s/, 'no speed before liftoff');
  assert.notEqual(readoutText(0, row, 'key'), readoutText(STEP_SEC, row, 'key'), 'a step changes the text');
});
