// docs/app/js/day-viewer/day-text.js and mark-tip.js: the Station Day Viewer's words from small
// rules (D9): the mark form (time to a tenth, the ±, the view's channel, unit and band;
// R5-05d), the note after a click in the zoom (R5-05c), the pads in the summary (R5-08), what
// to say when a data center failed (R5-03), and one minus sign on the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MINUS, withMinus, readClock, readUncertainty, markContext, contextText, pickedWords, padDistanceText,
  channelErrorText, pieceFailed, noRecordText,
} from '../docs/app/js/day-viewer/day-text.js';
import { tipBlocks } from '../docs/app/js/day-viewer/mark-tip.js';
import { makeMark, markPickLine } from '../docs/app/js/lib/day-view.js';

test('the minus sign: U+2212 before numbers shown on the page; ranges, dates and codes kept', () => {
  assert.equal(MINUS, '−');
  assert.equal(withMinus('-1.99 µm/s'), '−1.99 µm/s');
  assert.equal(withMinus('34.6907, -120.4469'), '34.6907, −120.4469');
  assert.equal(withMinus('UTC -7 h (±-0.5)'), 'UTC −7 h (±−0.5)');
  assert.equal(withMinus('-.5 Pa'), '−.5 Pa');
  for (const keep of ['1-10 Hz', '2026-10-10', 'SLC-4E', 'LC-39A', 'boom 2nd-arrival', 'no data']) assert.equal(withMinus(keep), keep);
});

test('the mark form: a time on the day in UTC, with or without seconds and tenths', () => {
  assert.deepEqual(readClock('07:47:20.3'), { sec: 7 * 3600 + 47 * 60 + 20.3 });
  assert.deepEqual(readClock(' 07:47:20 '), { sec: 7 * 3600 + 47 * 60 + 20 });
  assert.deepEqual(readClock('7:47'), { sec: 7 * 3600 + 47 * 60 });
  assert.deepEqual(readClock('23:59:59.96'), { sec: 86399.96 });
  for (const bad of ['', '24:00', '07:60', '07:47:60', '07:47:2', '7.47', '07:47:20,3', 'noon']) {
    assert.match(readClock(bad).error ?? '', /HH:MM:SS in UTC.*07:47:20\.3/, bad);
  }
});

test('the ±: seconds, 0 or more (a comma read as a point); nothing else', () => {
  assert.deepEqual([readUncertainty('1'), readUncertainty('0'), readUncertainty(' 0.5 '), readUncertainty('2,5')],
    [{ sec: 1 }, { sec: 0 }, { sec: 0.5 }, { sec: 2.5 }]);
  for (const bad of ['', ' ', '-1', 'one', '1 s']) assert.match(readUncertainty(bad).error ?? '', /± in seconds/, bad);
});

test('what a mark takes from the view, and the words beside the form', () => {
  const loc = { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' };
  const dwpf = { net: 'IU', sta: 'DWPF', loc: '32', cha: 'BDF' };
  assert.deepEqual(markContext(loc, 'm/s', { lo: 1, hi: 10 }), { chan: 'HHZ', unit: 'm/s', band: '1–10 Hz' });
  assert.deepEqual(markContext(dwpf, 'Pa', { lo: 0.5, hi: 5 }), { chan: '32.BDF', unit: 'Pa', band: '0.5–5 Hz' });
  assert.deepEqual(markContext({ ...loc, loc: '--' }, 'counts', null), { chan: 'HHZ', unit: 'counts', band: 'raw' });
  assert.equal(contextText(markContext(dwpf, 'Pa', { lo: 0.5, hi: 5 })), '32.BDF · Pa · 0.5–5 Hz');
  assert.equal(contextText(markContext(loc, 'm/s', null)), 'HHZ · m/s · unfiltered (raw)');
  // a mark made with them reads as a pick in the group's format
  const m = makeMark({ timeMs: Date.parse('2026-10-10T07:47:20.34Z'), note: 'boom peak', uncSec: 1, ...markContext(loc, 'm/s', { lo: 1, hi: 10 }) });
  assert.equal(markPickLine(m, loc), '2026-10-10T07:47:20.3Z ± 1 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom peak');
});

test('the note under the zoom after a click', () => {
  const w = pickedWords('07:44:10.3');
  assert.equal(`${w.before}${w.link}${w.after}`, '07:44:10.3 UTC is in Your marks below: add the ± and a note, then Add the mark.');
});

test('the summary\'s pad: the day\'s launches\' own pads, else the site\'s main pad', () => {
  // FH Roman flew from LC-39A; the Cape's main pad is SLC-40 (R5-08)
  assert.equal(padDistanceText([{ dPadKm: 98.2, padName: 'LC-39A' }], { name: 'SLC-40', dKm: 97.6 }), '98 km from LC-39A');
  assert.equal(padDistanceText([{ dPadKm: 98.2, padName: 'LC-39A' }, { dPadKm: 97.6, padName: 'SLC-40' }, { dPadKm: 98.2, padName: 'LC-39A' }], null),
    '98 km from LC-39A, 98 km from SLC-40');
  assert.equal(padDistanceText([], { name: 'SLC-4E', dKm: 16.4 }), '16 km from SLC-4E');
  assert.equal(padDistanceText([{ dPadKm: null, padName: 'SLC-4E' }, { dPadKm: 5, padName: null }], { name: 'SLC-4E', dKm: 16.4 }), '16 km from SLC-4E');
  assert.equal(padDistanceText([], null), '');
});

test('a live day that did not open: a failed center is not the reader\'s mistake (R5-03)', () => {
  const base = { code: 'CI.LOC..HHZ', date: '2026-11-22' };
  const net = { reason: 'SCEDC could not be reached (network blocked or offline?)', failure: 'network' };
  assert.equal(channelErrorText({ ...base, missing: net }),
    'CI.LOC..HHZ on 2026-11-22: SCEDC could not be reached (network blocked or offline?). Try again later.');
  const http = { reason: 'SCEDC answered with an error (HTTP 500)', failure: 'http', status: 500 };
  assert.equal(channelErrorText({ ...base, missing: http, offer: true }),
    'CI.LOC..HHZ on 2026-11-22: SCEDC answered with an error (HTTP 500). Try again later, or open the offline copy offered below.');
  assert.doesNotMatch(channelErrorText({ ...base, missing: { reason: 'SCEDC did not answer within 45 s', failure: 'timeout' } }), /Check the code/);
  // the center answered: the channel is not there that day
  assert.equal(channelErrorText({ ...base, missing: { reason: "not in SCEDC's station list for this time" } }),
    "CI.LOC..HHZ on 2026-11-22: not in SCEDC's station list for this time. Check the code and the day, or pick a station from the list.");
  assert.match(channelErrorText(base), /: not found\. Check the code and the day/);
});

test('hours that failed are worth trying again; "no data" is not', () => {
  assert.equal(pieceFailed({ trace: {}, failure: 'network' }), false);
  assert.equal(pieceFailed({ trace: null, reason: 'SCEDC answered with an error (HTTP 503)', failure: 'http' }), true);
  assert.equal(pieceFailed({ trace: null, reason: 'no data at SCEDC for this time' }), false);
  assert.equal(pieceFailed({ trace: null, reason: 'Failed to fetch' }), true, 'an older reason without failure');
  assert.equal(pieceFailed({ trace: null, reason: null }), false);
  const failed = { trace: null, reason: 'SCEDC could not be reached (network blocked or offline?)', failure: 'network' };
  const none = { trace: null, reason: 'no data at SCEDC for this time' };
  const base = { code: 'CI.LOC..HHZ', date: '2026-11-22' };
  assert.equal(noRecordText({ ...base, pieces: [failed, { ...failed }] }),
    'CI.LOC..HHZ on 2026-11-22 could not be loaded: SCEDC could not be reached (network blocked or offline?). Try again later.');
  assert.match(noRecordText({ ...base, pieces: [failed, none], offer: true }),
    /1 of 2 hours failed \(SCEDC could not be reached.*\) and the center had no data for the others\. Try again later, or open the offline copy offered below\.$/);
  assert.equal(noRecordText({ ...base, pieces: [none, none] }),
    'No data for CI.LOC..HHZ on 2026-11-22 (no data at SCEDC for this time). Try another day or station.');
});

test('the helicorder\'s box for a mark of the reader\'s: time to a tenth, note, and what it was picked with', () => {
  const t = Date.parse('2026-10-10T07:47:20.3Z');
  const m = makeMark({ timeMs: t, note: 'boom peak', uncSec: 0.5, chan: 'HHZ', unit: 'm/s', band: '1–10 Hz' });
  assert.deepEqual(tipBlocks([{ type: 'mark', mark: m }], 'America/Los_Angeles'),
    [['Your mark, 07:47:20.3 UTC (12:47:20 AM PDT)', 'boom peak', '± 0.5 s, HHZ, m/s, 1–10 Hz']]);
  // local time from the tenth shown (a mark read from a file may hold milliseconds)
  assert.equal(tipBlocks([{ type: 'mark', mark: { timeMs: Date.parse('2026-10-10T07:47:36.97Z'), note: 'n' } }], 'America/Los_Angeles')[0][0],
    'Your mark, 07:47:37.0 UTC (12:47:37 AM PDT)');
  // a mark saved before the ± and the view were kept
  assert.deepEqual(tipBlocks([{ type: 'mark', mark: { timeMs: t - 300, note: 'old' } }], null),
    [['Your mark, 07:47:20.0 UTC', 'old']]);
});
