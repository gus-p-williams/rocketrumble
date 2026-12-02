// The record section's size labels, right of the plot:
// docs/app/js/launch-explorer/row-labels.js (and the readout for them, record-cursor.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sizeLines, spreadLabels } from '../docs/app/js/launch-explorer/row-labels.js';
import { rowReadoutText } from '../docs/app/js/launch-explorer/record-cursor.js';

test('sizeLines: one line per size, the tag kept on the last', () => {
  assert.deepEqual(sizeLines('launch 64 µm/s · max 380 µm/s'), ['launch 64 µm/s', 'max 380 µm/s']);
  assert.deepEqual(sizeLines('launch 64 µm/s · max 380 µm/s, approx.'), ['launch 64 µm/s', 'max 380 µm/s, approx.']);
  assert.deepEqual(sizeLines('max 380 µm/s'), ['max 380 µm/s']);
  assert.deepEqual(sizeLines(''), []);
  assert.deepEqual(sizeLines(undefined), []);
});

const overlaps = (ys, hs, gap) => ys.some((y, i) => ys.some((z, j) => i !== j
  && Math.abs(y - z) < (hs[i] + hs[j]) / 2 + gap - 1e-9));

test('spreadLabels: labels far apart stay at their rows', () => {
  assert.deepEqual(spreadLabels([{ y: 50, h: 22 }, { y: 120, h: 22 }, { y: 300, h: 11 }], { top: 0, bottom: 400, gap: 3 }), [50, 120, 300]);
});

test('spreadLabels: close rows (13 and 16 km, 15 px apart) are spread evenly about them, in order', () => {
  const ys = spreadLabels([{ y: 60, h: 22 }, { y: 45, h: 22 }], { top: 0, bottom: 400, gap: 3 });
  assert.ok(ys[1] < ys[0], 'the upper row keeps the upper label');
  assert.equal(ys[0] - ys[1], 25, 'one label height and the gap apart');
  assert.equal((ys[0] + ys[1]) / 2, 52.5, 'centered on the two rows');
});

test('spreadLabels: a chain of close rows never overlaps, and stays inside the column', () => {
  const items = [10, 14, 18, 22, 26, 200, 205, 395].map((y) => ({ y, h: 22 }));
  const ys = spreadLabels(items, { top: 2, bottom: 398, gap: 3 });
  assert.equal(overlaps(ys, items.map((it) => it.h), 3), false);
  for (const y of ys) assert.ok(y - 11 >= 2 - 1e-9 && y + 11 <= 398 + 1e-9, `inside: ${y}`);
  const sorted = [...ys].sort((a, b) => a - b);
  assert.deepEqual(ys, sorted, 'order kept');
});

test('spreadLabels: mixed heights and the same wanted place', () => {
  const items = [{ y: 100, h: 11 }, { y: 100, h: 22 }, { y: 100, h: 11 }];
  const ys = spreadLabels(items, { top: 0, bottom: 400, gap: 2 });
  assert.equal(overlaps(ys, items.map((it) => it.h), 2), false);
  assert.ok(ys[0] < ys[1] && ys[1] < ys[2], 'ties keep the given order');
});

test('rowReadoutText: the row and its sizes on one line', () => {
  const row = { label: 'CI.LOC HHZ', dPad: 16.43, scaleNote: 'launch 64 µm/s · max 380 µm/s' };
  assert.equal(rowReadoutText(row),
    'CI.LOC HHZ, 16.4 km: launch 64 µm/s · max 380 µm/s (the largest swings in its launch window and in the whole record). Click for its spectrogram.');
  assert.match(rowReadoutText({ ...row, scaleNote: 'max 380 µm/s' }, { how: 'key' }),
    /: max 380 µm\/s \(the largest swing in the whole record\)\. Enter opens its spectrogram below\.$/);
});
