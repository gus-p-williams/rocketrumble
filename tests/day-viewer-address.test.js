// docs/app/js/day-viewer/view-address.js: the Station Day Viewer's address as the page reads
// and writes it (zoom length, launch zooms, sample days with a date and a time, R3 A-08; the
// spectrogram's settings, R4 P-04).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAddress, viewAddress, ZOOM_MINUTES } from '../docs/app/js/day-viewer/view-address.js';

const SAMPLES = [
  { slug: 'sda-t1tl-a', title: 'CI.LOC on Oct 10, 2026 (SDA T1TL-A)', date: '2026-10-10', net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' },
  { slug: 'fh-roman', title: 'IU.DWPF pressure on Aug 30, 2026', date: '2026-08-30', net: 'IU', sta: 'DWPF', loc: '32', cha: 'BDF' },
];
const day = (d) => Date.parse(`${d}T00:00:00Z`);

test('a sample day with its date and a time opens with the zoom at that time', () => {
  const a = readAddress('?sample=sda-t1tl-a&date=2026-10-10&t=07:39:44', SAMPLES);
  assert.deepEqual(a.errors, []);
  assert.equal(a.sample, 'sda-t1tl-a');
  assert.equal(a.entry.slug, 'sda-t1tl-a');
  assert.equal(new Date(a.t).toISOString(), '2026-10-10T07:39:44.000Z');
  assert.equal(a.lenMin, null);
});

test('a sample day needs no date: a clock time is read on the sample\'s day', () => {
  const a = readAddress('?sample=fh-roman&t=13:20&len=10', SAMPLES);
  assert.deepEqual(a.errors, []);
  assert.equal(a.date, '2026-08-30');
  assert.equal(new Date(a.t).toISOString(), '2026-08-30T13:20:00.000Z');
  assert.equal(a.lenMin, 10);
});

test('a date that is not the sample\'s day is reported, and its time not used', () => {
  const a = readAddress('?sample=sda-t1tl-a&date=2026-10-11&t=07:39:44', SAMPLES);
  assert.equal(a.sample, 'sda-t1tl-a');
  assert.equal(a.t, null);
  assert.equal(a.errors.length, 1);
  assert.match(a.errors[0], /2026-10-11 is not the day of the offline sample "sda-t1tl-a", which is 2026-10-10/);
});

test('an unknown sample, a live day, view settings and len', () => {
  const unknown = readAddress('?sample=nope&t=07:00', SAMPLES);
  assert.equal(unknown.entry, null);
  assert.ok(unknown.errors.some((e) => /needs a date/.test(e)));
  const live = readAddress('?station=CI.LOC..HHZ&date=2026-10-10&t=07:40:00&len=5&scale=day&flog=1&band=raw', SAMPLES);
  assert.deepEqual(live.errors, []);
  assert.equal(live.entry, null);
  assert.deepEqual([live.lenMin, live.dayScale, live.logFreq, live.band], [5, true, true, 'raw']);
  assert.equal(readAddress('?station=CI.LOC..HHZ&date=2026-10-10&len=12', SAMPLES).lenMin, 12,
    'a length made with Zoom in or out is kept (a bookmark reopens it)');
  for (const bad of ['0', '-5', '2.5', '1441', 'ten']) {
    assert.equal(readAddress(`?station=CI.LOC..HHZ&date=2026-10-10&len=${bad}`, SAMPLES).lenMin, null, bad);
  }
  assert.deepEqual(ZOOM_MINUTES, [2, 5, 10, 20, 30, 60]);
});

test('viewAddress: defaults left out; a launch zoom as its T0, any other as its middle and len', () => {
  const station = { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' };
  const base = { station, date: '2026-10-10', dayStartMs: day('2026-10-10'), bandId: 'auto', rowMin: 30 };
  assert.equal(viewAddress(base), '?station=CI.LOC..HHZ&date=2026-10-10');
  const t0 = Date.parse('2026-10-10T07:39:44Z');
  const launch = viewAddress({ ...base, zoom: { startMs: t0 - 120000, endMs: t0 + 600000 }, zoomFlagT0: t0 });
  assert.equal(launch, '?station=CI.LOC..HHZ&date=2026-10-10&t=07:39:44');
  const other = viewAddress({
    ...base, zoom: { startMs: t0, endMs: t0 + 300000 }, bandId: 'raw', rowMin: 15, dayScale: true, logFreq: true,
  });
  assert.equal(other, '?station=CI.LOC..HHZ&date=2026-10-10&t=07:42:14&band=raw&rows=15&scale=day&flog=1&len=5');
  // a launch the evening before: its zoom is written at the day's start
  const eve = viewAddress({
    ...base, zoom: { startMs: base.dayStartMs, endMs: base.dayStartMs + 600000 }, zoomFlagT0: base.dayStartMs - 60000,
  });
  assert.match(eve, /&t=00:00:00$/);
});

test('viewAddress for a sample day: its date only with a time; read back the same', () => {
  const v = { sample: 'sda-t1tl-a', date: '2026-10-10', dayStartMs: day('2026-10-10'), bandId: 'auto', rowMin: 30 };
  assert.equal(viewAddress(v), '?sample=sda-t1tl-a');
  const t = Date.parse('2026-10-10T07:47:20Z');
  const q = viewAddress({ ...v, zoom: { startMs: t - 150000, endMs: t + 150000 }, dayScale: true });
  assert.equal(q, '?date=2026-10-10&sample=sda-t1tl-a&t=07:47:20&scale=day&len=5');
  const a = readAddress(q, SAMPLES);
  assert.deepEqual(a.errors, []);
  assert.deepEqual([a.sample, a.t, a.lenMin, a.dayScale, a.logFreq], ['sda-t1tl-a', t, 5, true, false]);
});
