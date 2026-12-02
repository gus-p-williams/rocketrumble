// The Station Day Viewer's logic (docs/app/js/lib/day-view.js): the page's address, station
// codes, the day fetched in hourly pieces and put back together, stretches with no data,
// the noise in each hour and its CSV, local time on the plots, and the reader's marks
// (made, merged, saved and read back as JSON and CSV).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as DV from '../docs/app/js/lib/day-view.js';
import { HOUR_MS, MIN_MS, DAY_MS } from '../docs/app/js/lib/day-time.js';

const LA = 'America/Los_Angeles';
const NY = 'America/New_York';
const utc = (s) => Date.parse(s);
const DAY = utc('2026-10-10T00:00:00Z');
const T0 = utc('2026-10-10T07:39:44Z'); // SDA T1TL-A from Vandenberg
const LOC = { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' };

// --- the address -----------------------------------------------------------------------------

test('address: every field read, and written back the same', () => {
  const a = DV.parseDayAddress('?station=CI.LOC..HHZ&date=2026-10-10&t=07:39:44&band=1-10&rows=30');
  assert.deepEqual(a, { station: LOC, date: '2026-10-10', sample: null, t: T0, band: '1-10', rowMin: 30,
    dayScale: false, logFreq: false, errors: [] });
  assert.equal(DV.dayAddress(a), '?station=CI.LOC..HHZ&date=2026-10-10&t=07:39:44&band=1-10&rows=30');
  const xs = [
    { station: LOC, date: '2026-10-10', sample: null, t: T0, band: '1-10', rowMin: 30 },
    { station: { net: 'SB', sta: 'VAFB1', loc: '01', cha: 'HHZ' }, date: '2026-10-10', sample: 'sda-t1tl-a', t: null, band: 'raw', rowMin: 10 },
    { station: { net: 'IU', sta: 'DWPF', loc: '32', cha: 'BDF' }, date: '2026-02-13', sample: null, t: utc('2026-02-13T10:15:56.250Z'), band: '0.5-5', rowMin: null },
    { station: null, date: '2026-10-10', sample: null, t: DAY, band: 'auto', rowMin: 60 },
    { station: { net: 'CI', sta: 'LOC', loc: '*', cha: 'HHZ' }, date: null, sample: null, t: null, band: null, rowMin: null },
    { station: null, date: null, sample: null, t: null, band: '0.05-1', rowMin: 15 },
  ].map((x, i) => ({ ...x, dayScale: i % 2 === 1, logFreq: i % 3 === 2 }));
  for (const x of xs) {
    const s = DV.dayAddress(x);
    assert.deepEqual(DV.parseDayAddress(s), { ...x, errors: [] }, s);
  }
  assert.match(DV.dayAddress(xs[1]), /&scale=day$/, 'the day color scale');
  assert.match(DV.dayAddress(xs[2]), /&flog=1$/, 'a log frequency axis');
  assert.deepEqual(DV.parseDayAddress('?scale=view&flog=0'), { ...DV.parseDayAddress(''), dayScale: false, logFreq: false });
  assert.equal(DV.parseDayAddress('?scale=week&flog=yes').errors.length, 2, 'unreadable view settings are named');
  assert.match(DV.dayAddress(xs[2]), /t=10:15:56\.250(&|$)/, 'milliseconds only when there are some');
  assert.equal(DV.dayAddress({}), '');
  assert.equal(DV.dayAddress({ station: 'CI.LOC..HHZ' }), '?station=CI.LOC..HHZ', 'a code as text');
});

test('address: forms people type, and the location code written as --', () => {
  const a = DV.parseDayAddress('station=ci.loc.--.hhz&date=2026-10-10&t=07:39');
  assert.deepEqual(a.station, LOC);
  assert.equal(a.t, utc('2026-10-10T07:39:00Z'));
  assert.equal(DV.parseDayAddress(new URLSearchParams('t=2026-10-10T00:39:44-07:00&date=2026-10-10')).t, T0, 'an offset');
  // '+' in an offset arrives as a space when the address is not encoded
  assert.equal(DV.parseDayAddress('date=2026-10-10&t=2026-10-10T08:39:44+01:00').t, T0);
  assert.equal(DV.parseDayAddress('date=2026-10-10&t=2026-10-10T07:39:44Z').t, T0);
  const noDate = DV.parseDayAddress('t=2026-10-10T07:39:44Z');
  assert.equal(noDate.t, T0, 'a full time without a date is kept');
  assert.equal(noDate.date, null);
  assert.deepEqual(DV.parseDayAddress('station=&date=').errors, [], 'empty fields are not given');
  assert.deepEqual(DV.parseDayAddress('launch=abc&foo=1').errors, [], 'other fields are left to the page');
});

test('address: anything unreadable is null with a reason, and nothing throws', () => {
  const bad = DV.parseDayAddress('?station=CI.LOC&date=2026-02-30&sample=../x&t=25:00&band=2-20&rows=7');
  assert.deepEqual([bad.station, bad.date, bad.sample, bad.t, bad.band, bad.rowMin], [null, null, null, null, null, null]);
  assert.equal(bad.errors.length, 6);
  for (const [i, field] of ['station', 'date', 'sample', 't', 'band', 'rows'].entries()) assert.match(bad.errors[i], new RegExp(`^${field}: `));
  assert.match(DV.parseDayAddress('t=07:39').errors[0], /needs a date/);
  assert.match(DV.parseDayAddress('date=2026-10-10&t=2026-10-11T07:39:44Z').errors[0], /not on the day shown/);
  assert.match(DV.parseDayAddress('date=2026-10-10&t=2026-10-10T07:39:44').errors[0], /no time zone/);
  assert.match(DV.parseDayAddress('station=AM.R0000.00.EHZ').errors[0], /Raspberry Shake/);
  assert.doesNotThrow(() => DV.parseDayAddress(undefined));
  assert.doesNotThrow(() => DV.parseDayAddress('%%%&&&=='));
});

// --- station codes ----------------------------------------------------------------------------

test('station codes: written, and read in the forms people type', () => {
  assert.equal(DV.stationCode(LOC), 'CI.LOC..HHZ');
  assert.equal(DV.stationCode({ net: 'SB', sta: 'VAFB1', loc: '01', cha: 'HHZ' }), 'SB.VAFB1.01.HHZ');
  assert.equal(DV.stationCode({ ...LOC, loc: '--' }), 'CI.LOC..HHZ');
  assert.equal(DV.stationCode({ net: 'CI', sta: 'LOC', cha: 'HHZ' }), 'CI.LOC..HHZ');
  const ok = {
    'CI.LOC..HHZ': LOC,
    'CI.LOC.--.HHZ': LOC,
    'ci.loc..hhz': LOC,
    '  CI.LOC..HHZ ': LOC,
    'SB.VAFB1.01.HHZ': { net: 'SB', sta: 'VAFB1', loc: '01', cha: 'HHZ' },
    'CI LOC HHZ': { ...LOC, loc: '*' },
    'CI LOC 00 HHZ': { ...LOC, loc: '00' },
    'CI.LOC.HHZ': { ...LOC, loc: '*' },
    'IU.DWPF.32.BDF': { net: 'IU', sta: 'DWPF', loc: '32', cha: 'BDF' },
    '1R.BHP1.00.EHZ': { net: '1R', sta: 'BHP1', loc: '00', cha: 'EHZ' },
  };
  for (const [text, station] of Object.entries(ok)) assert.deepEqual(DV.parseStationCode(text), { station }, text);
  const bad = {
    '': /Type a station code/,
    'CI.LOC': /NET\.STA\.LOC\.CHA/,
    'CI.LOC.00.HHZ.X': /NET\.STA\.LOC\.CHA/,
    'CIX.LOC..HHZ': /network code/,
    'CI.TOOLONG..HHZ': /station code/,
    'CI.LOC.000.HHZ': /location code/,
    'CI.LOC..HZ': /channel code/,
    'CI..HHZ': /station code/,
    'AM.R1234.00.EHZ': /Raspberry Shake.*D5/,
    'am r1234 ehz': /Raspberry Shake/,
  };
  for (const [text, re] of Object.entries(bad)) {
    const r = DV.parseStationCode(text);
    assert.equal(r.station, undefined, text);
    assert.match(r.error, re, text);
  }
});

// --- the day in hourly pieces ------------------------------------------------------------------

test('hourPieces: a day in 24 hours; a short last piece', () => {
  const p = DV.hourPieces(DAY, DAY + DAY_MS);
  assert.equal(p.length, 24);
  assert.deepEqual(p[0], { startMs: DAY, endMs: DAY + HOUR_MS });
  assert.equal(p[23].endMs, DAY + DAY_MS);
  assert.deepEqual(DV.hourPieces(0, 150, 60), [{ startMs: 0, endMs: 60 }, { startMs: 60, endMs: 120 }, { startMs: 120, endMs: 150 }]);
  assert.deepEqual(DV.hourPieces(0, 100, 0), []);
});

test('assemblePieces: hours laid on one line, a missing hour NaN, overlaps and offsets', () => {
  const sr = 10;
  const start = DAY;
  const end = DAY + 3 * HOUR_MS;
  const hour = (h, value, { offsetMs = 0, extra = 0, rate = sr } = {}) => ({
    startMs: start + h * HOUR_MS, endMs: start + (h + 1) * HOUR_MS,
    trace: { startMs: start + h * HOUR_MS + offsetMs, sampleRate: rate, data: new Float32Array(3600 * rate + extra).fill(value) },
  });
  const pieces = [hour(0, 1, { extra: 50 }), { ...hour(1, 0), trace: null }, hour(2, 3, { offsetMs: -2000 })];
  const r = DV.assemblePieces(pieces, start, end);
  assert.equal(r.startMs, start);
  assert.equal(r.sampleRate, sr);
  assert.equal(r.data.length, 3 * 3600 * sr);
  assert.equal(r.ignored, 0);
  assert.equal(r.data[0], 1);
  // hour 0 sent 5 s too much: it fills the start of the missing hour 1
  assert.equal(r.data[3600 * sr + 49], 1);
  assert.ok(Number.isNaN(r.data[3600 * sr + 50]), 'the missing hour is NaN');
  // hour 2 starts 2 s early (whole records): 20 samples land in hour 1's gap
  assert.equal(r.data[2 * 3600 * sr - 20], 3);
  assert.ok(Number.isNaN(r.data[2 * 3600 * sr - 21]));
  assert.equal(r.data.at(-21), 3);
  assert.ok(Number.isNaN(r.data.at(-20)), 'and its last 2 s are missing');
  assert.ok(Number.isNaN(r.data[2 * 3600 * sr - 1 - 3600 * sr / 2]), 'the middle of hour 1');
  // the later piece only fills NaN: where hour 0 and an overlapping piece both have data, hour 0 stays
  const over = DV.assemblePieces([hour(0, 1, { extra: 100 }), hour(1, 2, { offsetMs: -5000 })], start, start + 2 * HOUR_MS);
  assert.equal(over.data[3600 * sr + 99], 1);
  assert.equal(over.data[3600 * sr + 100], 2);
  // NaN inside an earlier piece is filled by a later one
  const holey = hour(0, 1);
  holey.trace.data[10] = NaN;
  const fill = { startMs: start, endMs: start + 2000, trace: { startMs: start, sampleRate: sr, data: new Float32Array(20).fill(9) } };
  const f = DV.assemblePieces([holey, fill], start, start + HOUR_MS);
  assert.equal(f.data[10], 9);
  assert.equal(f.data[11], 1);
});

test('assemblePieces: a piece at another sample rate is left out and counted; no data at all is null', () => {
  const sr = 100;
  const mk = (h, rate) => ({ startMs: DAY + h * HOUR_MS, endMs: DAY + (h + 1) * HOUR_MS,
    trace: { startMs: DAY + h * HOUR_MS, sampleRate: rate, data: new Float32Array(10).fill(h + 1) } });
  const r = DV.assemblePieces([mk(0, 40), mk(1, sr), mk(2, sr)], DAY, DAY + 3 * HOUR_MS);
  assert.equal(r.sampleRate, sr);
  assert.equal(r.ignored, 1);
  assert.ok(Number.isNaN(r.data[0]));
  assert.equal(r.data[3600 * sr], 2);
  // a trace that starts between samples is placed at the nearest one
  const between = { startMs: DAY, endMs: DAY + HOUR_MS, trace: { startMs: DAY + 26, sampleRate: sr, data: Float32Array.of(5) } };
  assert.equal(DV.assemblePieces([between], DAY, DAY + HOUR_MS).data[3], 5);
  assert.equal(DV.assemblePieces([], DAY, DAY + HOUR_MS), null);
  assert.equal(DV.assemblePieces([{ startMs: DAY, endMs: DAY + HOUR_MS, trace: null }], DAY, DAY + HOUR_MS), null);
  assert.equal(DV.assemblePieces([{ startMs: DAY, endMs: DAY + HOUR_MS, trace: { startMs: DAY, sampleRate: sr, data: new Float32Array(0) } }], DAY, DAY + HOUR_MS), null);
});

// --- no data -------------------------------------------------------------------------------------

test('noDataSpans: missing samples, and the parts of the day before and after the record', () => {
  const sr = 1;
  const t0 = DAY + 5 * HOUR_MS; // the record starts at 05:00 UTC
  const data = new Float32Array(10 * 3600).fill(1); // 05:00 to 15:00
  data.fill(NaN, 3600, 3600 + 1800); // 06:00-06:30 missing
  data.fill(NaN, 7200, 7200 + 30); // a half-minute gap: too short to label
  assert.deepEqual(DV.noDataSpans(data, sr, t0, { startMs: DAY, endMs: DAY + DAY_MS }), [
    { startMs: DAY, endMs: t0 },
    { startMs: t0 + HOUR_MS, endMs: t0 + 1.5 * HOUR_MS },
    { startMs: t0 + 10 * HOUR_MS, endMs: DAY + DAY_MS },
  ]);
  assert.equal(DV.noDataSpans(data, sr, t0, { minMs: 20000 }).length, 2, 'the half minute, with a lower limit');
  // a record that starts late and then has a gap: one stretch
  const d2 = new Float32Array(3600).fill(1);
  d2.fill(NaN, 0, 600);
  assert.deepEqual(DV.noDataSpans(d2, sr, DAY + 600000, { startMs: DAY, endMs: DAY + 4200000 }),
    [{ startMs: DAY, endMs: DAY + 1200000 }]);
  assert.deepEqual(DV.noDataSpans(new Float32Array(100).fill(2), 1, DAY), [], 'a full record');
});

test('gapLabel: UTC times, an en dash and the length; seconds only when needed; midnight is 24:00', () => {
  assert.equal(DV.gapLabel({ startMs: utc('2026-10-10T03:10:00Z'), endMs: utc('2026-10-10T04:25:00Z') }), 'no data 03:10–04:25 UTC (1 h 15 min)');
  assert.equal(DV.gapLabel({ startMs: utc('2026-10-10T22:00:00Z'), endMs: DAY + DAY_MS }), 'no data 22:00–24:00 UTC (2 h)');
  assert.equal(DV.gapLabel({ startMs: utc('2026-10-10T03:10:12.4Z'), endMs: utc('2026-10-10T03:12:00Z') }), 'no data 03:10:12–03:12:00 UTC (1 min 48 s)');
  assert.equal(DV.gapLabel({ startMs: DAY, endMs: DAY + DAY_MS }), 'no data 00:00–24:00 UTC (24 h)');
});

// --- noise ---------------------------------------------------------------------------------------

test('hourlyNoise: a sine of amplitude A has RMS A/√2 in every minute and hour, whatever its offset', () => {
  const sr = 20;
  const A = 3e-6; // m/s
  const n = 3 * 3600 * sr;
  const data = new Float32Array(n);
  // 1 Hz: whole cycles in every minute; an offset of 5e-6 is removed
  for (let i = 0; i < n; i++) data[i] = 5e-6 + A * Math.sin((2 * Math.PI * i) / sr);
  const hours = DV.hourlyNoise(data, sr, DAY, DAY, { hours: 3 });
  assert.equal(hours.length, 3);
  for (const h of hours) {
    for (const k of ['rms', 'median', 'p10', 'p90']) assert.ok(Math.abs(h[k] / (A / Math.SQRT2) - 1) < 1e-4, `${k} ${h[k]}`);
    assert.equal(h.coverage, 1);
    assert.equal(h.endMs - h.startMs, HOUR_MS);
  }
  assert.equal(hours[1].startMs, DAY + HOUR_MS);
});

test('hourlyNoise: loud minutes move the 90th percentile and the hour\'s RMS, not the median; gaps', () => {
  const sr = 10;
  const data = new Float32Array(2 * 3600 * sr);
  // a square wave of ±a has RMS a: background ±1, then 7 loud minutes of ±10 in hour 0
  for (let i = 0; i < data.length; i++) data[i] = (i % 2 ? 1 : -1) * (i >= 600 * sr && i < 1020 * sr ? 10 : 1);
  data.fill(NaN, 3600 * sr, 3600 * sr + 1800 * sr); // the first half of hour 1 is missing
  data.fill(NaN, 3600 * sr + 1800 * sr + 100, 3600 * sr + 1800 * sr + 400); // and 30 s of the next minute
  const [h0, h1] = DV.hourlyNoise(data, sr, DAY, DAY, { hours: 2 });
  assert.equal(h0.median, 1);
  assert.equal(h0.p10, 1);
  // 7 of 60 minutes at 10: the 90th percentile (53.1 of 59 steps up the sorted list) is loud
  assert.ok(Math.abs(h0.p90 - 10) < 1e-9, `p90 ${h0.p90}`);
  assert.ok(Math.abs(h0.rms - Math.sqrt((53 * 1 + 7 * 100) / 60)) < 1e-9, `rms ${h0.rms}`);
  assert.ok(h0.rms > 3 * h0.median, 'the dot sits well above the bar');
  assert.ok(Math.abs(h1.coverage - (1800 * sr - 300) / (3600 * sr)) < 1e-12);
  assert.equal(h1.median, 1);
  assert.equal(h1.rms, 1);
  // an hour with nothing, and hours before and after the record
  const empty = DV.hourlyNoise(new Float32Array(3600 * sr).fill(NaN), sr, DAY, DAY, { hours: 1 })[0];
  for (const k of ['rms', 'median', 'p10', 'p90']) assert.ok(Number.isNaN(empty[k]), k);
  assert.equal(empty.coverage, 0);
  const late = DV.hourlyNoise(new Float32Array(3600 * sr).fill(2), sr, DAY + HOUR_MS, DAY, { hours: 3 });
  assert.equal(late[0].coverage, 0);
  assert.equal(late[1].coverage, 1);
  assert.equal(late[1].rms, 0, 'a steady value has no wiggle');
  assert.equal(late[2].coverage, 0);
});

test('hourlyNoise: a minute with under half its samples is left out of the percentiles', () => {
  const sr = 10;
  const data = new Float32Array(3600 * sr);
  for (let i = 0; i < data.length; i++) data[i] = i % 2 ? 1 : -1;
  // minute 0 keeps only 200 of 600 samples, and they are loud
  for (let i = 0; i < 600; i++) data[i] = i < 200 ? (i % 2 ? 50 : -50) : NaN;
  const [h] = DV.hourlyNoise(data, sr, DAY, DAY, { hours: 1 });
  assert.equal(h.p90, 1, 'the loud short minute is not counted as a minute');
  assert.ok(h.rms > 1, 'but its samples are in the hour');
});

test('hourlyNoise: a day at 200 samples/s (17 million samples) in well under a second', () => {
  const sr = 200;
  const data = new Float32Array(86400 * sr);
  for (let i = 0; i < data.length; i++) data[i] = ((i % 7) - 3) * 1e-8;
  const t = performance.now();
  const hours = DV.hourlyNoise(data, sr, DAY, DAY);
  const ms = performance.now() - t;
  assert.equal(hours.length, 24);
  assert.ok(ms < 900, `${ms.toFixed(0)} ms`);
});

test('background level and the pen scale (units per line)', () => {
  const sr = 10;
  const data = new Float32Array(2 * 3600 * sr);
  for (let i = 0; i < data.length; i++) data[i] = (i % 2 ? 1 : -1) * (i < 3600 * sr ? 1 : 3) * 1e-7;
  const bg = DV.backgroundLevel(data, sr);
  assert.ok(bg >= 1e-7 * 0.999 && bg <= 3e-7 * 1.001, String(bg));
  assert.ok(Number.isNaN(DV.backgroundLevel(new Float32Array(30 * sr), sr)), 'less than a minute');
  assert.ok(Math.abs(DV.countsPerLine(2e-7, 1) - (3.5 * 2e-7) / 0.12) < 1e-18);
  assert.equal(DV.countsPerLine(2, 2), DV.countsPerLine(2, 1) / 2);
  assert.equal(DV.countsPerLine(NaN), DV.countsPerLine(1));
  assert.equal(DV.medianOf([3, NaN, 1, 2]), 2);
  assert.equal(DV.medianOf([4, 1, 3, 2]), 2.5);
  assert.ok(Number.isNaN(DV.medianOf([])));
  assert.deepEqual(Array.from(DV.stepLevels(Float32Array.from({ length: 1200 }, (_, i) => (i % 2 ? 2 : -2)), 10, 60, 1)), [2, 2]);
  assert.equal(DV.quantile([1, 2, 3, 4, 5], 0.1), 1.4);
  assert.equal(DV.quantile([5, 1, NaN, 3], 0.5), 3);
});

test('hourly noise CSV: header, UTC and local start, 4 significant digits, empty for no data', () => {
  const hours = [
    { startMs: DAY + 7 * HOUR_MS, endMs: DAY + 8 * HOUR_MS, rms: 1.23456e-7, median: 9.87654e-8, p10: 5e-8, p90: 2.000049e-7, coverage: 0.958333 },
    { startMs: DAY + 8 * HOUR_MS, endMs: DAY + 9 * HOUR_MS, rms: NaN, median: NaN, p10: NaN, p90: NaN, coverage: 0 },
  ];
  const lines = DV.hourlyNoiseCsv({ station: LOC, date: '2026-10-10', bandLabel: '1–10 Hz', unit: 'm/s', hours, tz: LA });
  assert.equal(lines[0], 'hour_start_utc,hour_start_local,station,band,unit,rms,median_1min_rms,p10_1min_rms,p90_1min_rms,coverage,calibration');
  assert.equal(lines[1], '2026-10-10T07:00:00Z,2026-10-10 00:00 PDT,CI.LOC..HHZ,1–10 Hz,m/s,1.235e-7,9.877e-8,5e-8,2e-7,0.9583,');
  assert.equal(lines[2], '2026-10-10T08:00:00Z,2026-10-10 01:00 PDT,CI.LOC..HHZ,1–10 Hz,m/s,,,,,0,');
  const noTz = DV.hourlyNoiseCsv({ station: 'IU.DWPF.32.BDF', bandLabel: 'raw, unfiltered', unit: 'Pa', hours: hours.slice(0, 1), tz: null,
    calibration: 'Approximate: one sensitivity, no full response' });
  assert.equal(noTz[1], '2026-10-10T07:00:00Z,,IU.DWPF.32.BDF,"raw, unfiltered",Pa,1.235e-7,9.877e-8,5e-8,2e-7,0.9583,'
    + '"Approximate: one sensitivity, no full response"', 'a comma is quoted; the calibration note on every row');
  assert.equal(lines.length, 3);
});

test('the noise axis: decades on a log axis, nice steps from zero on a linear one', () => {
  const hours = [{ p10: 2e-8, median: 5e-8, p90: 1.2e-7, rms: 6e-8 }, { p10: NaN, median: NaN, p90: NaN, rms: NaN }];
  const log = DV.noiseAxis(hours, true);
  assert.deepEqual(log, { log: true, lo: 1e-8, hi: 1e-6, ticks: [1e-8, 2e-8, 5e-8, 1e-7, 2e-7, 5e-7, 1e-6] });
  assert.equal(DV.axisFrac(1e-7, log), 0.5);
  const wide = DV.noiseAxis([{ p10: 1e-9, median: 1e-8, p90: 1e-6, rms: 1e-6 }], true);
  assert.deepEqual(wide.ticks, [1e-9, 1e-8, 1e-7, 1e-6], 'decades only over a wide range');
  const lin = DV.noiseAxis(hours, false);
  assert.equal(lin.lo, 0);
  assert.equal(lin.ticks[0], 0);
  assert.ok(lin.hi >= 1.2e-7 && lin.ticks.at(-1) <= lin.hi);
  assert.equal(DV.axisFrac(lin.hi / 2, lin), 0.5);
  assert.equal(DV.noiseAxis([{ rms: NaN }], true), null);
});

// --- local time on the plots --------------------------------------------------------------------

test('local clock, stamps and the heading over the local labels', () => {
  assert.equal(DV.localClock(utc('2026-10-10T07:30:00Z'), LA), '12:30 AM');
  assert.equal(DV.localClock(T0, LA, { seconds: true }), '12:39:44 AM');
  assert.equal(DV.localClock(utc('2026-10-10T19:00:00Z'), LA), '12:00 PM');
  assert.equal(DV.localClock(utc('2026-10-11T00:00:00Z'), LA, { minutes: false }), '5 PM');
  assert.equal(DV.localStamp(T0, LA), '2026-10-10 00:39 PDT');
  assert.equal(DV.localStamp(T0, LA, { seconds: true }), '2026-10-10 00:39:44 PDT');
  assert.equal(DV.localStamp(utc('2026-02-13T10:15:56Z'), NY), '2026-02-13 05:15 EST');
  assert.equal(DV.zoneHeading(DAY, DAY + DAY_MS, LA), 'Pacific time (PDT)');
  assert.equal(DV.zoneHeading(utc('2026-02-13T00:00:00Z'), utc('2026-02-14T00:00:00Z'), NY), 'Eastern time (EST)');
  // the clocks go back at 09:00 UTC on November 1, 2026 in California
  assert.equal(DV.zoneHeading(utc('2026-11-01T00:00:00Z'), utc('2026-11-02T00:00:00Z'), LA), 'Pacific time (PDT, then PST)');
  assert.equal(DV.zoneHeading(DAY, DAY + DAY_MS, null), '');
});

test('local nights (6 PM to 6 AM) inside a UTC day', () => {
  const iso = (spans) => spans.map((s) => [new Date(s.startMs).toISOString().slice(11, 16), new Date(s.endMs).toISOString().slice(11, 16)]);
  // Vandenberg in October (PDT, UTC-7): one night, 01:00 to 13:00 UTC
  assert.deepEqual(iso(DV.nightSpans(DAY, DAY + DAY_MS, LA)), [['01:00', '13:00']]);
  // the Cape in February (EST, UTC-5): the end of one night and the start of the next
  const feb = utc('2026-02-13T00:00:00Z');
  assert.deepEqual(iso(DV.nightSpans(feb, feb + DAY_MS, NY)), [['00:00', '11:00'], ['23:00', '00:00']]);
  // the night the clocks go back is 13 hours long
  const nov = DV.nightSpans(utc('2026-11-01T00:00:00Z'), utc('2026-11-02T00:00:00Z'), LA);
  assert.deepEqual(nov.map((s) => (s.endMs - s.startMs) / HOUR_MS), [13]);
  assert.deepEqual(DV.nightSpans(DAY, DAY + DAY_MS, null), []);
});

test('readIsoTime: Z or an offset required, real clock times only', () => {
  assert.equal(DV.readIsoTime('2026-10-10T07:39:44Z').ms, T0);
  assert.equal(DV.readIsoTime('2026-10-10 07:39:44Z').ms, T0);
  assert.equal(DV.readIsoTime('2026-10-10T07:39:44.250Z').ms, T0 + 250);
  assert.equal(DV.readIsoTime('2026-10-10T00:39:44-07:00').ms, T0);
  assert.equal(DV.readIsoTime('2026-10-10T00:39:44-0700').ms, T0);
  assert.equal(DV.readIsoTime('2026-10-10T07:39Z').ms, T0 - 44000);
  assert.match(DV.readIsoTime('2026-10-10T07:39:44').error, /no time zone/);
  assert.match(DV.readIsoTime('2026-10-10T24:00:00Z').error, /not a real clock time/);
  assert.match(DV.readIsoTime('2026-02-30T07:00:00Z').error, /not a time/);
  assert.match(DV.readIsoTime('yesterday').error, /not a time/);
  assert.equal(DV.isoUtc(T0), '2026-10-10T07:39:44Z');
  assert.equal(DV.isoUtc(T0 + 5), '2026-10-10T07:39:44.005Z');
});

// --- the reader's marks ----------------------------------------------------------------------------

test('makeMark: tenths of a second, a cleaned note, a new id unless one is given', () => {
  const m = DV.makeMark({ timeMs: T0 + 0.6, note: '  first\nboom?\u0007  heard   outside ' });
  assert.equal(m.timeMs, T0);
  assert.equal(DV.makeMark({ timeMs: T0 + 349 }).timeMs, T0 + 300, 'to 0.1 s, not truncated to whole seconds');
  assert.equal(DV.makeMark({ timeMs: T0 + 351 }).timeMs, T0 + 400);
  assert.deepEqual([m.uncSec, m.unit, m.band, m.chan], [null, '', '', ''], 'old marks: the new fields empty');
  assert.equal(m.note, 'first boom? heard outside');
  assert.match(m.id, /^m[0-9a-z]+$/);
  assert.notEqual(DV.makeMark({ timeMs: 1 }).id, DV.makeMark({ timeMs: 1 }).id);
  assert.equal(DV.makeMark({ id: 'abc', timeMs: 1 }).id, 'abc');
  assert.equal(DV.makeMark({ timeMs: 1, note: 'x'.repeat(500) }).note.length, DV.MAX_NOTE);
  assert.equal(DV.makeMark({ timeMs: 1 }).note, '');
  assert.equal(DV.makeMark({ timeMs: NaN }), null);
  assert.equal(DV.makeMark({ timeMs: '2026-10-10T07:39:44Z' }), null, 'times are numbers (ms)');
  assert.equal(DV.makeMark({}), null);
  assert.equal(DV.marksStorageKey(LOC), 'rocketrumble.dayViewer.marks.CI.LOC');
});

test('makeMark: uncertainty in s (to 0.1, never negative), unit, band and channel of the view', () => {
  const m = DV.makeMark({ timeMs: T0, uncSec: 1.26, unit: 'm/s', band: '1–10 Hz', chan: '00.hdf', note: 'boom peak' });
  assert.deepEqual([m.uncSec, m.unit, m.band, m.chan], [1.3, 'm/s', '1–10 Hz', '00.HDF']);
  assert.equal(DV.cleanUncertainty('± 2 s'), 2);
  assert.equal(DV.cleanUncertainty('0.25'), 0.3);
  assert.equal(DV.cleanUncertainty(0), 0, 'zero is a value, not "unknown"');
  for (const bad of [-1, 'soon', '', null, undefined, NaN]) assert.equal(DV.cleanUncertainty(bad), null, String(bad));
  assert.equal(DV.makeMark({ timeMs: T0, chan: '--.HHZ' }).chan, 'HHZ', 'no location code: just the channel');
  assert.equal(DV.makeMark({ timeMs: T0, unit: 'x'.repeat(100) }).unit.length, 24);
});

test('mark times to a tenth of a second, and a mark as a pick line in the group\'s format', () => {
  assert.equal(DV.markIso(T0 + 30), '2026-10-10T07:39:44.0Z');
  assert.equal(DV.markIso(T0 + 3260), '2026-10-10T07:39:47.3Z');
  assert.equal(DV.markIso(T0 + 59960), '2026-10-10T07:40:44.0Z', 'rounding carries into the minute');
  assert.equal(DV.markTimeText(T0 + 3260), '07:39:47.3');
  const m = DV.makeMark({ timeMs: T0 + 3260, uncSec: 1, unit: 'm/s', band: '1–10 Hz', note: 'boom peak' });
  assert.equal(DV.markPickLine(m, LOC), '2026-10-10T07:39:47.3Z ± 1 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom peak');
  assert.equal(DV.markPickLine(m, 'CI.LOC..HHZ'), '2026-10-10T07:39:47.3Z ± 1 s, CI.LOC, HHZ, m/s, 1–10 Hz, boom peak');
  const cpslo = { net: 'SB', sta: 'CPSLO', loc: '00', cha: 'HDF' };
  assert.equal(DV.markPickLine(DV.makeMark({ timeMs: T0, uncSec: 0.5, unit: 'Pa', band: '1–10 Hz', note: 'x' }), cpslo),
    '2026-10-10T07:39:44.0Z ± 0.5 s, SB.CPSLO, 00.HDF, Pa, 1–10 Hz, x');
  assert.equal(DV.markPickLine(DV.makeMark({ timeMs: T0, chan: 'HHN', note: 'old' }), LOC),
    '2026-10-10T07:39:44.0Z ± ? s, CI.LOC, HHN, old', 'the mark\'s own channel wins; unknowns left out or "?"');
});

test('mergeMarks: sorted by time; the same time and note is the same mark; ids stay unique', () => {
  const a = DV.makeMark({ timeMs: T0 + 60000, note: 'rumble' });
  const b = DV.makeMark({ timeMs: T0, note: 'liftoff felt' });
  const merged = DV.mergeMarks([a], [b]);
  assert.deepEqual(merged.map((m) => m.note), ['liftoff felt', 'rumble']);
  const again = DV.mergeMarks(merged, [DV.makeMark({ timeMs: T0, note: 'liftoff felt' }), DV.makeMark({ timeMs: T0, note: 'liftoff felt' })]);
  assert.equal(again.length, 2, 'a file opened twice adds nothing');
  assert.equal(again[0].id, b.id, 'the mark already there keeps its id');
  assert.equal(DV.mergeMarks(merged, [DV.makeMark({ timeMs: T0, note: 'something else' })]).length, 3, 'other words: another mark');
  const clash = DV.mergeMarks([a], [{ ...b, id: a.id }]);
  assert.equal(clash.length, 2);
  assert.notEqual(clash[0].id, clash[1].id);
  assert.deepEqual(DV.mergeMarks(), []);
  assert.equal(merged.length, 2);
  assert.notEqual(merged, [a], 'a new array');
});

test('marks as JSON: no ids, UTC times; read back as the same marks with new ids', () => {
  const marks = [
    DV.makeMark({ timeMs: T0 + 125, note: 'boom, "sharp"', uncSec: 2, unit: 'm/s', band: '1–10 Hz', chan: 'HHZ' }),
    DV.makeMark({ timeMs: T0 - 60000, note: 'wind' }),
  ];
  const json = DV.marksToJson({ station: LOC, marks });
  assert.deepEqual(json, {
    format: 'rocketrumble-day-marks', version: 2, station: 'CI.LOC..HHZ',
    marks: [
      { time: '2026-10-10T07:38:44.0Z', uncertainty_s: null, channel: 'HHZ', unit: '', band: '', note: 'wind' },
      { time: '2026-10-10T07:39:44.1Z', uncertainty_s: 2, channel: 'HHZ', unit: 'm/s', band: '1–10 Hz', note: 'boom, "sharp"' },
    ],
  });
  const back = DV.parseMarksFile(JSON.stringify(json, null, 2));
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.marks.map(({ timeMs, note, uncSec, unit, band }) => ({ timeMs, note, uncSec, unit, band })), [
    { timeMs: T0 - 60000, note: 'wind', uncSec: null, unit: '', band: '' },
    { timeMs: T0 + 100, note: 'boom, "sharp"', uncSec: 2, unit: 'm/s', band: '1–10 Hz' },
  ]);
  assert.ok(back.marks.every((m) => !marks.some((x) => x.id === m.id)), 'new ids');
  assert.equal(DV.mergeMarks(marks, back.marks).length, 2, 'merging them back adds nothing');
});

test('marks as CSV: one pick per row in the group\'s order, local time last, quoted notes; read back the same', () => {
  const marks = [
    DV.makeMark({ timeMs: T0 + 250, note: 'liftoff, felt "a rumble"', uncSec: 1, unit: 'm/s', band: '1–10 Hz', chan: 'HHZ' }),
    DV.makeMark({ timeMs: T0 + 400000, note: '' }),
  ];
  const credit = 'CI: Southern California Seismic Network, via SCEDC (Caltech). doi:10.7914/SN/CI';
  const lines = DV.marksToCsv({ station: LOC, marks, tz: LA, credit });
  assert.deepEqual(lines, [
    'time_utc,uncertainty_s,station,channel,unit,band,note,time_local,credit',
    `2026-10-10T07:39:44.3Z,1,CI.LOC,HHZ,m/s,1–10 Hz,"liftoff, felt ""a rumble""",2026-10-10 00:39:44 PDT,"${credit}"`,
    `2026-10-10T07:46:24.0Z,,CI.LOC,HHZ,,,,2026-10-10 00:46:24 PDT,"${credit}"`, // quoted: it holds commas
  ]);
  assert.equal(DV.MARKS_CSV_HEADER, lines[0]);
  assert.equal(DV.marksToCsv({ station: LOC, marks, tz: null })[1], '2026-10-10T07:39:44.3Z,1,CI.LOC,HHZ,m/s,1–10 Hz,"liftoff, felt ""a rumble""",,');
  assert.equal(DV.marksToCsv({ station: { net: 'SB', sta: 'CPSLO', loc: '00', cha: 'HDF' }, marks: [marks[1]] })[1],
    '2026-10-10T07:46:24.0Z,,SB.CPSLO,00.HDF,,,,,', 'the location code goes with the channel');
  const fields = ({ timeMs, note, uncSec, unit, band, chan }) => ({ timeMs, note, uncSec, unit, band, chan });
  for (const eol of ['\n', '\r\n']) {
    const back = DV.parseMarksFile(`\ufeff${lines.join(eol)}${eol}`);
    assert.deepEqual(back.errors, []);
    assert.deepEqual(back.marks.map(fields), marks.map((m) => fields({ ...m, chan: 'HHZ' })));
  }
});

test('marks files saved before D9 (whole seconds, no uncertainty, unit or band) still load', () => {
  const oldCsv = 'time_utc,time_local,station,note\n2026-10-10T07:39:44Z,2026-10-10 00:39:44 PDT,CI.LOC..HHZ,"boom, sharp"\n';
  const a = DV.parseMarksFile(oldCsv);
  assert.deepEqual(a.errors, []);
  assert.deepEqual(a.marks.map(({ timeMs, note, uncSec, unit, band, chan }) => [timeMs, note, uncSec, unit, band, chan]),
    [[T0, 'boom, sharp', null, '', '', '']]);
  const oldJson = { format: 'rocketrumble-day-marks', version: 1, station: 'CI.LOC..HHZ', marks: [{ time: '2026-10-10T07:39:44.125Z', note: 'x' }] };
  const b = DV.parseMarksFile(JSON.stringify(oldJson));
  assert.deepEqual(b.errors, []);
  assert.deepEqual(b.marks.map((m) => [m.timeMs, m.note, m.uncSec]), [[T0 + 100, 'x', null]]);
  assert.equal(DV.markPickLine(b.marks[0], 'CI.LOC..HHZ'), '2026-10-10T07:39:44.1Z ± ? s, CI.LOC, HHZ, x');
});

test('marks from a CSV made by hand: a time column, a note column, rows that can\'t be read listed', () => {
  const text = [
    'Note,Time,extra',
    'first,2026-10-10T07:39:44Z,x',
    'local but with an offset,2026-10-10T00:41:00-07:00,',
    'no zone,2026-10-10 07:42:00,',
    '',
    '"two',
    'lines",2026-10-10T07:43:00Z,',
    'bad,soon,',
    'blank time,,',
  ].join('\n');
  const { marks, errors } = DV.parseMarksFile(text);
  assert.deepEqual(marks.map((m) => m.note), ['first', 'local but with an offset', 'two lines']);
  assert.equal(marks[1].timeMs, utc('2026-10-10T07:41:00Z'));
  assert.equal(errors.length, 3);
  assert.match(errors[0], /^Row 4: .*no time zone/);
  assert.match(errors[1], /^Row 8: .*"soon"/);
  assert.match(errors[2], /^Row 9: no time/);
  // only a time column: notes are empty
  assert.deepEqual(DV.parseMarksFile('time_utc\n2026-10-10T07:39:44Z\n').marks.map((m) => [m.timeMs, m.note]), [[T0, '']]);
  assert.match(DV.parseMarksFile('when,note\n2026-10-10T07:39:44Z,x').errors[0], /time_utc/);
  assert.match(DV.parseMarksFile('').errors[0], /empty/);
});

test('marks from JSON: other files refused in plain words; bad marks listed by number; ids ignored', () => {
  assert.match(DV.parseMarksFile('{nope').errors[0], /could not be read as JSON/);
  assert.match(DV.parseMarksFile('{"format":"uhsn-notes","marks":[]}').errors[0], /not a marks file/);
  assert.match(DV.parseMarksFile('{"format":"rocketrumble-day-marks","version":3,"marks":[]}').errors[0], /version 3; this page reads versions 1 and 2/);
  assert.deepEqual(DV.parseMarksFile('{"format":"rocketrumble-day-marks","version":2,"marks":[]}').errors, []);
  assert.match(DV.parseMarksFile('{"notes":[]}').errors[0], /no "marks" list/);
  const r = DV.parseMarksFile(JSON.stringify({ format: 'rocketrumble-day-marks', version: 1, marks: [
    { id: 'keep-me', time: '2026-10-10T07:39:44Z', note: 'ok' }, { time: 'later' }, null, { note: 'no time' },
    { time: '2026-10-10T07:40:00+00:00', note: 7 },
  ] }));
  assert.deepEqual(r.marks.map((m) => [m.timeMs, m.note]), [[T0, 'ok'], [utc('2026-10-10T07:40:00Z'), '']]);
  assert.notEqual(r.marks[0].id, 'keep-me');
  assert.deepEqual(r.errors.map((e) => e.slice(0, 7)), ['Mark 2:', 'Mark 3:', 'Mark 4:']);
  // a bare list of marks is read too
  assert.equal(DV.parseMarksFile('[{"time":"2026-10-10T07:39:44Z","note":"x"}]').marks.length, 1);
});

test('constants the page is written against', () => {
  assert.deepEqual([...DV.ROW_MINUTES], [10, 15, 20, 30, 60]);
  assert.equal(DV.DEFAULT_ROW_MINUTES, 30);
  assert.equal(DV.MAX_NOTE, 200);
  assert.equal(MIN_MS, 60000);
});

// --- sample days ----------------------------------------------------------------------------

test('sampleDayFor: the bundled day for a station and date, else null', () => {
  const samples = JSON.parse(fs.readFileSync(new URL('../docs/app/data/day-samples/index.json', import.meta.url), 'utf8')).samples;
  assert.equal(DV.sampleDayFor(samples, LOC, '2026-10-10')?.slug, 'sda-t1tl-a');
  assert.equal(DV.sampleDayFor(samples, 'CI.LOC..HHZ', '2026-10-10')?.slug, 'sda-t1tl-a', 'a code as text');
  assert.equal(DV.sampleDayFor(samples, { ...LOC, loc: '--' }, '2026-10-10')?.slug, 'sda-t1tl-a', '-- is the empty location');
  assert.equal(DV.sampleDayFor(samples, { ...LOC, loc: '*' }, '2026-10-10')?.slug, 'sda-t1tl-a', 'any location');
  assert.equal(DV.sampleDayFor(samples, 'IU.DWPF.32.BDF', '2026-08-30')?.slug, 'fh-roman');
  assert.equal(DV.sampleDayFor(samples, LOC, '2026-10-11'), null, 'another day');
  assert.equal(DV.sampleDayFor(samples, { ...LOC, cha: 'HNZ' }, '2026-10-10'), null, 'another channel');
  assert.equal(DV.sampleDayFor(samples, 'IU.DWPF.00.BDF', '2026-08-30'), null, 'another location');
  assert.equal(DV.sampleDayFor(null, LOC, '2026-10-10'), null);
});
