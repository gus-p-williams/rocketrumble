// The helicorder's geometry (lib/helicorder.js and the geometry in lib/day-view.js): a day
// cut into lines, a pixel column's lowest and highest value, the pen, gaps bridged for a
// filter, a point on the plot to a moment and back, spans across lines, the zoom window,
// and the layout at each line length. Small made-up records with known answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bridgeGaps, restoreGaps, helicorderRows, rowColumns, penOffset } from '../docs/app/js/lib/helicorder.js';
import {
  timeAtPoint, pointAtTime, spanSegments, zoomWindow, helicorderLayout, markHits, ROW_MINUTES,
} from '../docs/app/js/lib/day-view.js';

const DAY = Date.parse('2026-10-10T00:00:00Z');
const MIN = 60000;

test('bridgeGaps draws a straight line across each gap and remembers where it was', () => {
  const { filled, gaps } = bridgeGaps([0, 2, NaN, NaN, NaN, 10, 10, NaN, 4]);
  assert.deepEqual(gaps, [[2, 5], [7, 8]]);
  assert.deepEqual(Array.from(filled), [0, 2, 4, 6, 8, 10, 10, 7, 4]);
  const back = restoreGaps(Float32Array.from(filled), gaps);
  assert.ok(Number.isNaN(back[2]) && Number.isNaN(back[4]) && Number.isNaN(back[7]));
  assert.equal(back[5], 10);
});

test('bridgeGaps holds the nearest value at the ends; all missing gives zeros', () => {
  const { filled, gaps } = bridgeGaps([NaN, NaN, 5, 6, NaN]);
  assert.deepEqual(gaps, [[0, 2], [4, 5]]);
  assert.deepEqual(Array.from(filled), [5, 5, 5, 6, 6]);
  assert.deepEqual(Array.from(bridgeGaps([NaN, NaN]).filled), [0, 0]);
});

test('helicorderRows: a UTC day in 30-minute lines, and in 20-minute lines', () => {
  const rows = helicorderRows(DAY, DAY + 86400e3, 1800);
  assert.equal(rows.length, 48);
  assert.equal(rows[0].startMs, DAY);
  assert.equal(rows[1].startMs - rows[0].startMs, 1800e3);
  assert.equal(rows.at(-1).endMs, DAY + 86400e3);
  assert.equal(helicorderRows(DAY, DAY + 86400e3, 1200).length, 72);
  // a span that is not a whole number of lines: the last line is short
  const short = helicorderRows(0, 2.5 * 1800e3, 1800);
  assert.equal(short.length, 3);
  assert.equal(short[2].endMs - short[2].startMs, 900e3);
});

test('rowColumns: lowest and highest per column, NaN outside the record and in gaps', () => {
  // 1 sample per second, 20 s of data starting 5 s after the line starts
  const data = Float32Array.from({ length: 20 }, (_, i) => i);
  data[12] = NaN;
  const row = { startMs: 0, endMs: 40e3 };
  const { min, max } = rowColumns(data, 1, 5e3, row, 8); // 5 s per column
  assert.ok(Number.isNaN(min[0]) && Number.isNaN(max[0]), 'before the record');
  assert.equal(min[1], 0);
  assert.equal(max[1], 4);
  assert.equal(min[3], 10, 'the missing sample is skipped');
  assert.equal(max[3], 14);
  assert.equal(min[4], 15);
  assert.equal(max[4], 19);
  assert.ok(Number.isNaN(min[5]) && Number.isNaN(min[7]), 'after the record');
  // a column of nothing but missing samples has no line
  const gap = Float32Array.from({ length: 10 }, (_, i) => (i >= 5 ? NaN : 1));
  const g = rowColumns(gap, 1, 0, { startMs: 0, endMs: 10e3 }, 2);
  assert.equal(g.max[0], 1);
  assert.ok(Number.isNaN(g.max[1]));
});

test('rowColumns on a big record: a 200 samples/s hour across 1000 columns keeps the peaks', () => {
  const sr = 200;
  const data = new Float32Array(3600 * sr);
  data[123456] = 5e-6; // one spike, as from a boom
  data[654321] = -3e-6;
  const { min, max } = rowColumns(data, sr, DAY, { startMs: DAY, endMs: DAY + 3600e3 }, 1000);
  const col = (i) => Math.floor((i / data.length) * 1000);
  assert.equal(max[col(123456)], Math.fround(5e-6));
  assert.equal(min[col(654321)], Math.fround(-3e-6));
  assert.equal(max[col(123456) + 1], 0, 'the next column is quiet');
});

test('penOffset: units per line spacing, clipped so a big burst spills over at most 1.5 lines', () => {
  assert.equal(penOffset(50, 100), 0.5);
  assert.equal(penOffset(-1e6, 100), -1.5);
  assert.equal(penOffset(1e6, 100, 2), 2);
  assert.equal(penOffset(2e-7, 4e-7), 0.5, 'm/s works the same');
});

test('a point on the helicorder to a moment and back, and spans across lines', () => {
  const rowMs = 30 * MIN;
  const rows = helicorderRows(DAY, DAY + 2.5 * rowMs, rowMs / 1000); // a short last line
  const L = { left: 46, top: 26, plotW: 1000, rowH: 12, rowMs, rows };
  assert.deepEqual(timeAtPoint(46 + 250, 26 + 12 + 3, L), { row: 1, ms: DAY + rowMs + rowMs / 4 });
  assert.equal(timeAtPoint(46 + 900, 26 + 2 * 12 + 3, L), null, 'past the end of the short line');
  assert.equal(timeAtPoint(46, 10, L), null, 'the heading strip above the lines');
  assert.equal(timeAtPoint(10, 30, L), null, 'the labels to the left');
  assert.equal(timeAtPoint(46 + 999, 30, L).row, 0, 'just inside the right edge');
  assert.equal(timeAtPoint(46 + 1001, 30, L), null, 'the end of a line belongs to the next line');
  assert.equal(timeAtPoint(46 - 1, 30, L).ms, DAY, 'a pixel left of the plot counts as the start');
  assert.deepEqual(pointAtTime(DAY + rowMs * 1.5, rows, rowMs), { row: 1, f: 0.5 });
  assert.deepEqual(pointAtTime(DAY + rowMs, rows, rowMs), { row: 1, f: 0 }, 'the end of a line is the start of the next');
  assert.equal(pointAtTime(DAY + 3 * rowMs, rows, rowMs), null);
  assert.equal(pointAtTime(DAY - 1, rows, rowMs), null);
  // a span from the middle of line 0 to a quarter into line 2
  assert.deepEqual(spanSegments(DAY + rowMs / 2, DAY + rowMs * 2.25, rows, rowMs), [
    { row: 0, f0: 0.5, f1: 1 }, { row: 1, f0: 0, f1: 1 }, { row: 2, f0: 0, f1: 0.25 },
  ]);
  // a moment: f0 === f1; a moment outside the day: nothing
  assert.deepEqual(spanSegments(DAY + rowMs / 4, null, rows, rowMs), [{ row: 0, f0: 0.25, f1: 0.25 }]);
  assert.deepEqual(spanSegments(DAY - 5000, null, rows, rowMs), []);
  // a point and back again
  for (const ms of [DAY + 12345, DAY + rowMs + 999999, DAY + 2 * rowMs + 60000]) {
    const p = pointAtTime(ms, rows, rowMs);
    const back = timeAtPoint(L.left + p.f * L.plotW, L.top + p.row * L.rowH + 1, L);
    assert.ok(Math.abs(back.ms - ms) < 1e-6, String(ms));
  }
});

test('zoom window: centered, kept inside the day', () => {
  assert.deepEqual(zoomWindow(1000000, 300, 0, 86400000), { startMs: 850000, endMs: 1150000 });
  assert.deepEqual(zoomWindow(10000, 300, 0, 86400000), { startMs: 0, endMs: 300000 });
  assert.deepEqual(zoomWindow(86399000, 300, 0, 86400000), { startMs: 86100000, endMs: 86400000 });
  assert.deepEqual(zoomWindow(500, 3600, 0, 1000), { startMs: 0, endMs: 1000 }, 'longer than the day');
});

test('layout: lines closer when there are more; every choice fits or scrolls readably', () => {
  const seen = ROW_MINUTES.map((rowMin) => ({ rowMin, ...helicorderLayout({ width: 1200, rowMin, tz: 'America/Los_Angeles' }) }));
  for (const L of seen) {
    assert.ok(L.rowH >= 8 && L.rowH <= 24, `${L.rowMin} min: ${L.rowH} px`);
    assert.equal(L.height, L.top + Math.ceil(1440 / L.rowMin) * L.rowH + L.bottom);
    assert.equal(L.plotW, 1200 - L.left - L.right);
    assert.equal(L.rowMs, L.rowMin * MIN);
    // labels land on whole hours or divide the hour evenly
    const perHour = 60 / L.rowMin;
    assert.ok(perHour % L.labelEvery === 0 || L.labelEvery % perHour === 0, `${L.rowMin} min: every ${L.labelEvery}`);
    assert.ok(L.labelEvery * L.rowH >= 12, 'labels do not overlap');
  }
  const by = Object.fromEntries(seen.map((L) => [L.rowMin, L]));
  assert.ok(by[30].height < 700 && by[60].height < 700, 'a laptop screen holds the day at 30 and 60 min per line');
  assert.ok(by[10].rowH <= by[30].rowH && by[30].rowH <= by[60].rowH);
  assert.equal(by[30].labelEvery, 1);
  assert.equal(by[20].labelEvery, 3, '20-min lines: a label every hour');
  // no local time: a narrow right margin
  assert.ok(helicorderLayout({ width: 1200, rowMin: 30 }).right < by[30].right);
});

test('markHits: within reach, nearest first, ties in order', () => {
  const items = [{ timeMs: 100 }, { timeMs: 160 }, { timeMs: 130 }, { timeMs: 70 }];
  assert.deepEqual(markHits(items, 130, 30).map((x) => x.timeMs), [130, 100, 160]);
  assert.deepEqual(markHits(items, 85, 15).map((x) => x.timeMs), [100, 70], 'a tie keeps the order given');
  assert.deepEqual(markHits(items, 1000, 30), []);
  assert.deepEqual(markHits(null, 0, 1), []);
});
