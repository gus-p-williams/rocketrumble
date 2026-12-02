// The helicorder's geometry (lib/helicorder.js and the geometry in lib/day-view.js): a day
// cut into lines, a pixel column's lowest and highest value, the pen, gaps bridged for a
// filter, a point on the plot to a moment and back, spans across lines, the zoom window,
// the layout at each line length, and the marks' symbols and what is under the pointer.
// Small made-up records with known answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bridgeGaps, restoreGaps, helicorderRows, rowColumns, penOffset } from '../docs/app/js/lib/helicorder.js';
import {
  timeAtPoint, pointAtTime, spanSegments, zoomWindow, helicorderLayout, markHits, markSymbol, markBounds,
  marksAtPoint, ROW_MINUTES,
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

// The marks' symbols (markSymbol) and what is under the pointer (marksAtPoint). A reader saw
// the liftoff flag of the Falcon Heavy sample day (IU.DWPF, 2026-08-30) on the wrong line: its
// pennant sat half a line above its own trace and its stem reached into the next line, and a
// click on the stem's foot zoomed to the next line's moment (11:56) instead of the launch.
const KINDS = ['t0', 'sound', 'boom', 'mark'];

test('mark symbols: on their own line\'s trace, inside its band, at every line spacing', () => {
  for (const width of [1300, 1030]) { // the helicorder at 1366 and 1093 px windows
    for (const rowMin of ROW_MINUTES) {
      const L = helicorderLayout({ width, rowMin, tz: 'America/Los_Angeles' });
      const yc = L.top + 5 * L.rowH + L.rowH / 2; // line 6's trace
      const x = L.left + L.plotW / 2;
      for (const kind of KINDS) {
        const plain = markSymbol(kind, x, yc, L.rowH);
        const emph = markSymbol(kind, x, yc, L.rowH, true);
        for (const s of [plain, emph]) {
          const at = `${width} px, ${rowMin} min, ${kind}`;
          assert.equal((s.y0 + s.y1) / 2, yc, `${at}: centered on the trace`);
          // its 1 px outline included, it stays inside its own band
          assert.ok(s.y0 - 0.5 >= yc - L.rowH / 2 && s.y1 + 0.5 <= yc + L.rowH / 2, `${at}: ${s.y0}..${s.y1}`);
          assert.ok(s.size >= (kind === 'mark' ? 5 : 6), `${at}: readable (${s.size} px)`);
          if (kind === 't0') assert.equal(s.x1, x, `${at}: the pennant's point at T0, nothing after it covered`);
          else assert.equal((s.x0 + s.x1) / 2, x, `${at}: centered on the moment`);
        }
        assert.ok(emph.size >= plain.size, 'emphasized: not smaller');
        if (L.rowH >= 12) assert.ok(emph.size > plain.size, `${rowMin} min: emphasized is bigger`);
      }
    }
  }
});

test('mark symbols at the ends of a line stay clear of the time labels', () => {
  const L = helicorderLayout({ width: 1300, rowMin: 30, tz: 'America/Los_Angeles' });
  const b = markBounds(L);
  assert.deepEqual(b, { minX: L.left - 4, maxX: L.left + L.plotW + 4 });
  for (const kind of KINDS) {
    const start = markSymbol(kind, L.left, 50, L.rowH, true, b);
    const end = markSymbol(kind, L.left + L.plotW, 50, L.rowH, true, b);
    assert.ok(start.x0 >= b.minX && end.x1 <= b.maxX, kind);
    assert.equal(start.x1 - start.x0, end.x1 - end.x0, `${kind}: moved, not squeezed`);
  }
  // in the middle of a line, the bounds change nothing
  assert.deepEqual(markSymbol('sound', 500, 50, 12, false, b), markSymbol('sound', 500, 50, 12));
});

test('marksAtPoint: a mark is under the pointer only on its own line, over its symbol', () => {
  const day = Date.parse('2026-08-30T00:00:00Z');
  const at = (hms) => Date.parse(`2026-08-30T${hms}Z`);
  const rowMs = 30 * MIN;
  const L = { ...helicorderLayout({ width: 1300, rowMin: 30, tz: 'America/New_York' }), rows: helicorderRows(day, day + 24 * 60 * MIN, rowMs / 1000) };
  const t0 = { kind: 't0', timeMs: at('11:26:04') };
  const sound = { kind: 'sound', timeMs: at('11:30:52') };
  const boomA = { kind: 'boom', timeMs: at('11:37:47') };
  const boomB = { kind: 'boom', timeMs: at('11:37:51') };
  const mine = { kind: 'mark', timeMs: at('11:35:30') };
  const items = [t0, sound, boomA, boomB, mine];
  const xOf = (ms) => L.left + (((ms - day) % rowMs) / rowMs) * L.plotW;
  const bandTop = (ms) => L.top + Math.floor((ms - day) / rowMs) * L.rowH;
  const trace = (ms) => bandTop(ms) + L.rowH / 2;
  const x = xOf(t0.timeMs);

  // the liftoff flag is on the 11:00 line (line 23), at minute 26
  assert.equal(timeAtPoint(x, trace(t0.timeMs), L).row, 22);
  assert.deepEqual(marksAtPoint(x - 4, trace(t0.timeMs), items, L), [t0], 'over the pennant');
  assert.deepEqual(marksAtPoint(x, trace(t0.timeMs), items, L), [t0], 'at T0 on the trace');
  assert.deepEqual(marksAtPoint(x - 3, bandTop(t0.timeMs) + 0.5, items, L), [t0], 'the top of its band');
  assert.deepEqual(marksAtPoint(x - 3, bandTop(t0.timeMs) + L.rowH - 0.5, items, L), [t0], 'the bottom of its band');
  // just outside its band, nothing: a click there picks that line's moment, as drawn
  assert.deepEqual(marksAtPoint(x - 3, bandTop(t0.timeMs) - 0.5, items, L), [], 'the line above');
  assert.deepEqual(marksAtPoint(x, bandTop(t0.timeMs) + L.rowH + 2, items, L), [], 'the line below (where the old stem ended)');
  assert.equal(timeAtPoint(x, bandTop(t0.timeMs) + L.rowH + 2, L).ms, at('11:56:04'));
  // across: the pennant's width before T0, but only 7 px after it (it covers nothing after T0)
  const reach = markSymbol('t0', x, 0, L.rowH, true).x0 - 2;
  assert.deepEqual(marksAtPoint(reach + 0.5, trace(t0.timeMs), items, L), [t0]);
  assert.deepEqual(marksAtPoint(reach - 1, trace(t0.timeMs), items, L), []);
  assert.deepEqual(marksAtPoint(x + 7, trace(t0.timeMs), items, L), [t0]);
  assert.deepEqual(marksAtPoint(x + 8, trace(t0.timeMs), items, L), []);
  // the sound and the booms are on the 11:30 line; the two booms 4 s apart: nearest first
  assert.deepEqual(marksAtPoint(xOf(sound.timeMs), trace(sound.timeMs), items, L), [sound]);
  assert.deepEqual(marksAtPoint(xOf(boomB.timeMs) + 1, trace(boomB.timeMs), items, L), [boomB, boomA]);
  assert.deepEqual(marksAtPoint(xOf(boomA.timeMs) - 1, trace(boomA.timeMs), items, L), [boomA, boomB]);
  assert.deepEqual(marksAtPoint(xOf(boomA.timeMs), trace(t0.timeMs), items, L), [], 'not from the line above');
  // the reader's own mark, a dot
  assert.deepEqual(marksAtPoint(xOf(mine.timeMs) + 3, trace(mine.timeMs), items, L), [mine]);
  // a mark at the very end of a line is drawn at the start of the next, and found there
  const edge = { kind: 'boom', timeMs: at('12:00:00') };
  assert.deepEqual(marksAtPoint(L.left + 1, trace(edge.timeMs), [edge], L), [edge]);
  assert.deepEqual(marksAtPoint(L.left + L.plotW - 1, trace(at('11:59:59')), [edge], L), []);
  // outside the lines, or no marks
  assert.deepEqual(marksAtPoint(x, L.top - 5, items, L), []);
  assert.deepEqual(marksAtPoint(x, L.top + 48 * L.rowH + 1, items, L), []);
  assert.deepEqual(marksAtPoint(x, trace(t0.timeMs), null, L), []);
});

test('marksAtPoint: the Start here click between the liftoff and sound flags picks the moment', () => {
  // docs/start/compare.md, step 2: CI.LOC on 2026-10-10, 30 min per line, click "about halfway
  // between the liftoff flag (green) and the sound flag (teal triangle), near 07:40:05"
  const day = Date.parse('2026-10-10T00:00:00Z');
  const rowMs = 30 * MIN;
  for (const width of [1300, 1030]) {
    const L = { ...helicorderLayout({ width, rowMin: 30, tz: 'America/Los_Angeles' }), rows: helicorderRows(day, day + 24 * 60 * MIN, rowMs / 1000) };
    const t0 = { kind: 't0', timeMs: Date.parse('2026-10-10T07:39:44Z') };
    const sound = { kind: 'sound', timeMs: Date.parse('2026-10-10T07:40:31Z') };
    const at = Date.parse('2026-10-10T07:40:05Z');
    const x = L.left + (((at - day) % rowMs) / rowMs) * L.plotW;
    const y = L.top + 15 * L.rowH + L.rowH / 2;
    assert.deepEqual(marksAtPoint(x, y, [t0, sound], L), [], `${width} px`);
    assert.ok(Math.abs(timeAtPoint(x, y, L).ms - at) < 1000);
  }
});
