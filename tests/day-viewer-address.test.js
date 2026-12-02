// docs/app/js/day-viewer/view-address.js: the Station Day Viewer's address as the page reads
// and writes it (zoom length, launch zooms, sample days with a date and a time, R3 A-08; the
// spectrogram's settings, R4 P-04; the exact zoom length, R5-08; the day an address names,
// R6-02; a sample day's own launch, start-notes 5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readAddress, viewAddress, readLen, lenText, sameDay, sampleFlag, ZOOM_MINUTES,
} from '../docs/app/js/day-viewer/view-address.js';
import { zoomWindow } from '../docs/app/js/lib/day-view.js';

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

// R5-08: a zoom of 12 min 28 s was written len=12, so a reload showed a window 14 s off.
test('len: minutes and seconds written exactly, read back; old whole-minute addresses still read', () => {
  assert.deepEqual([readLen('12'), readLen('12m28s'), readLen('748s'), readLen('12m28.4s'), readLen('45s'), readLen('2m')],
    [720, 748, 748, 748.4, 45, 120]);
  for (const bad of ['', '0', '0s', '-5', '2.5', '12m28', 'm', 's', '1441', '1440m1s', 'ten']) assert.equal(readLen(bad), null, bad);
  assert.equal(readLen('1440'), 86400);
  assert.deepEqual([lenText(720), lenText(748), lenText(748.37), lenText(45), lenText(3600)], ['12', '12m28s', '12m28.4s', '45s', '60']);
  for (const sec of [60, 120, 600, 748, 748.4, 1007.6, 45, 3600]) assert.equal(readLen(lenText(sec)), sec, String(sec));
  const a = readAddress('?station=CI.LOC..HHZ&date=2026-10-10&t=07:44:58&len=12m28s', SAMPLES);
  assert.deepEqual([a.lenSec, a.lenMin], [748, 748 / 60]);
  assert.deepEqual([readAddress('?station=CI.LOC..HHZ&date=2026-10-10&len=5', SAMPLES).lenSec,
    readAddress('?station=CI.LOC..HHZ&date=2026-10-10', SAMPLES).lenSec], [300, null]);
});

test('a zoom that is not a whole number of minutes reopens exactly (the launch zoom moved Later)', () => {
  const dayStartMs = day('2026-10-10');
  const station = { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' };
  const base = { station, date: '2026-10-10', dayStartMs, bandId: 'auto', rowMin: 30 };
  const t0 = Date.parse('2026-10-10T07:39:44Z');
  // the launch's window, 12 min 28 s, moved half its length later; and one with a boom's fraction of a second
  for (const zoom of [{ startMs: t0 + 254000, endMs: t0 + 254000 + 748000 },
    { startMs: t0 + 254000.4, endMs: t0 + 254000.4 + 1007613.7 }]) {
    const q = viewAddress({ ...base, zoom });
    const a = readAddress(q, SAMPLES);
    const back = zoomWindow(a.t, a.lenSec, dayStartMs, dayStartMs + 86400000);
    assert.ok(Math.abs(back.startMs - zoom.startMs) <= 100 && Math.abs(back.endMs - zoom.endMs) <= 100,
      `${q}: ${JSON.stringify(back)} vs ${JSON.stringify(zoom)}`);
  }
  assert.equal(viewAddress({ ...base, zoom: { startMs: t0 + 254000, endMs: t0 + 254000 + 748000 } }),
    '?station=CI.LOC..HHZ&date=2026-10-10&t=07:50:12&len=12m28s');
});

// R6-02: Back and Forward kept the day shown when only the location code differed.
test('sameDay: the same live day needs the same location code; a sample day its slug', () => {
  const shown = { sample: null, station: { net: 'IU', sta: 'DWPF', loc: '32', cha: 'BDF' }, date: '2026-08-30' };
  const at = (q) => readAddress(q, SAMPLES);
  assert.equal(sameDay(at('?station=IU.DWPF.32.BDF&date=2026-08-30&t=11:30'), shown), true);
  assert.equal(sameDay(at('?station=IU.DWPF.31.BDF&date=2026-08-30&t=11:30'), shown), false, 'another location code');
  assert.equal(sameDay(at('?station=IU.DWPF..BDF&date=2026-08-30'), shown), false, 'an empty location code');
  assert.equal(sameDay(at('?station=IU.DWPF.BDF&date=2026-08-30'), shown), false, 'any location (*) is loaded afresh');
  assert.equal(sameDay(at('?station=IU.DWPF.32.BDF&date=2026-08-31'), shown), false, 'another day');
  assert.equal(sameDay(at('?station=IU.DWPF.32.BDH&date=2026-08-30'), shown), false, 'another channel');
  assert.equal(sameDay(at('?sample=fh-roman'), shown), false, 'the sample of the same day is another source');
  const empty = { sample: null, station: { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' }, date: '2026-10-10' };
  assert.equal(sameDay(at('?station=CI.LOC..HHZ&date=2026-10-10'), empty), true);
  assert.equal(sameDay(at('?station=CI.LOC.--.HHZ&date=2026-10-10'), empty), true, "'--' is the empty code");
  assert.equal(sameDay(at('?station=CI.LOC.00.HHZ&date=2026-10-10'), empty), false);
  const sample = { sample: 'sda-t1tl-a', station: empty.station, date: '2026-10-10' };
  assert.equal(sameDay(at('?sample=sda-t1tl-a&date=2026-10-10&t=16:22:02&len=10'), sample), true);
  assert.equal(sameDay(at('?sample=fh-roman'), sample), false);
  assert.equal(sameDay(at('?station=CI.LOC..HHZ&date=2026-10-10'), sample), false, 'the live day is another source');
  assert.equal(sameDay(at('?sample=sda-t1tl-a'), null), false);
});

// start-notes 5: a sample day opens zoomed on its launch.
test('sampleFlag: the sample\'s own launch among the day\'s flags', () => {
  const entry = { slug: 'fh-roman', launch: 'fh-roman', date: '2026-08-30' };
  const flags = [{ id: 'a', t0Ms: Date.parse('2026-08-30T03:00:00Z') }, { id: 'b', t0Ms: Date.parse('2026-08-30T11:26:04Z') }];
  const launches = [{ name: 'Starlink', t0: '2026-08-30T03:00:00Z' }, { name: 'FH Roman', t0: '2026-08-30T11:26:04Z', sample: 'fh-roman' }];
  assert.equal(sampleFlag(entry, flags, launches)?.id, 'b');
  assert.equal(sampleFlag(entry, [flags[1]], [])?.id, 'b', 'the only flag of the day');
  assert.equal(sampleFlag(entry, flags, []), null, 'several, none known to be the sample\'s');
  assert.equal(sampleFlag(entry, [], launches), null);
  assert.equal(sampleFlag(null, flags, launches), null);
});
