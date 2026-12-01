// Uploaded launch lists (parseUpload in docs/app/js/lib/launch.js): our CSV, JSON, and the
// spreadsheet form with local times and no year; matching to known launches; export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromLL2, parseUpload, parseLocalTime, toCsv, toJson, explorerHref } from '../docs/app/js/lib/launch.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name) => fs.readFileSync(path.join(here, 'fixtures', name), 'utf8');
const known = JSON.parse(fixture('ll2-launches.json')).results.map(fromLL2);
const knownBy = (s) => known.find((l) => l.name.includes(s));

// ------------------------------------------------------------------ local times

test('parseLocalTime: the zone abbreviation fixes the offset (DST)', () => {
  assert.equal(parseLocalTime('29 Nov, 8:47am MST', 2026).t0, '2026-11-29T15:47:00Z');
  assert.equal(parseLocalTime('19 Jun, 1:50am PDT', 2026).t0, '2026-06-19T08:50:00Z');
  assert.equal(parseLocalTime('22 Nov, 4:23am PST', 2026).t0, '2026-11-22T12:23:00Z');
  assert.equal(parseLocalTime('30 Aug, 7:26am EDT', 2026).t0, '2026-08-30T11:26:00Z');
  assert.equal(parseLocalTime('13 Feb, 5:15am EST', 2026).t0, '2026-02-13T10:15:00Z');
  assert.equal(parseLocalTime('13 Feb, 4:15am CST', 2026).t0, '2026-02-13T10:15:00Z');
  assert.equal(parseLocalTime('13 Feb, 5:15am CDT', 2026).t0, '2026-02-13T10:15:00Z');
  assert.equal(parseLocalTime('13 Feb, 7:15am MDT', 2026).t0, '2026-02-13T13:15:00Z');
  assert.equal(parseLocalTime('13 Feb, 10:15 UTC', 2026).t0, '2026-02-13T10:15:00Z');
  assert.equal(parseLocalTime('13 Feb, 10:15am GMT', 2026).t0, '2026-02-13T10:15:00Z');
  // The same clock time an hour apart in PST and PDT.
  const pst = Date.parse(parseLocalTime('1 Mar, 8:00am PST', 2026).t0);
  const pdt = Date.parse(parseLocalTime('1 Mar, 8:00am PDT', 2026).t0);
  assert.equal(pst - pdt, 3600000);
});

test('parseLocalTime: crossing UTC midnight and the year', () => {
  assert.equal(parseLocalTime('2 Jan, 6:09pm PST', 2026).t0, '2026-01-03T02:09:00Z');
  assert.equal(parseLocalTime('31 Dec, 9:30pm EST', 2026).t0, '2027-01-01T02:30:00Z');
  assert.equal(parseLocalTime('1 Jan, 12:05am PST', 2026).t0, '2026-01-01T08:05:00Z');
  assert.equal(parseLocalTime('1 Jan, 12:05pm PST', 2026).t0, '2026-01-01T20:05:00Z');
});

test('parseLocalTime: other forms, seconds and precision', () => {
  assert.deepEqual(parseLocalTime('Nov 29, 8:47am MST', 2026), { t0: '2026-11-29T15:47:00Z', precision: 'MIN', hasYear: false });
  assert.deepEqual(parseLocalTime('29 November 2025, 8:47 a.m. MST', 2026), { t0: '2025-11-29T15:47:00Z', precision: 'MIN', hasYear: true });
  assert.deepEqual(parseLocalTime('2026-11-29 08:47:23 MST'), { t0: '2026-11-29T15:47:23Z', precision: 'SEC', hasYear: true });
  assert.equal(parseLocalTime('29 Nov, 20:47 EST', 2026).t0, '2026-11-30T01:47:00Z');
  assert.equal(parseLocalTime('29 Nov 8:47pm PST', 2026).t0, '2026-11-30T04:47:00Z');
});

test('parseLocalTime: readable errors', () => {
  assert.throws(() => parseLocalTime('3 Mar, 9:00am', 2026), /no time zone/);
  assert.throws(() => parseLocalTime('3 Mar, 9:00am XST', 2026), /unknown time zone "XST"/);
  assert.throws(() => parseLocalTime('31 Foo, 9:00am PST', 2026), /unknown month/);
  assert.throws(() => parseLocalTime('30 Feb, 9:00am PST', 2026), /no such date/);
  assert.throws(() => parseLocalTime('3 Mar, 13:00pm PST', 2026), /not 1 to 12/);
  assert.throws(() => parseLocalTime('3 Mar, 9:00am PST'), /no year/);
  assert.throws(() => parseLocalTime('', 2026), /no date and time/);
  assert.throws(() => parseLocalTime('yesterday', 2026), /cannot read/);
});

// -------------------------------------------------------------- spreadsheet form

test('spreadsheet form: format, year asked, rows matched to known launches', () => {
  const now = new Date('2026-11-30T12:00:00Z');
  const r = parseUpload(fixture('upload-spreadsheet.csv'), { filename: 'list.csv', year: 2026, known, now });
  assert.equal(r.format, 'spreadsheet');
  assert.equal(r.needsYear, true);
  assert.equal(r.year, 2026);
  assert.equal(r.launches.length, 10);
  const row = (n) => r.launches.find((l) => l.row === n);

  // MST row at the Cape matches NG-25 (23 s later than the minute given).
  const ng25 = row(2);
  assert.equal(ng25.t0, '2026-11-29T15:47:00Z');
  assert.equal(ng25.t0Precision, 'MIN');
  assert.equal(ng25.source, 'upload');
  assert.equal(ng25.matchedId, knownBy('NG-25').id);
  assert.equal(ng25.pad.name, 'SLC-40');
  assert.equal(ng25.padAssumed, undefined);
  assert.deepEqual(ng25.landings, knownBy('NG-25').landings);
  assert.match(ng25.landingNote, /Pad and landings from the matching launch.*23 s earlier/);
  assert.equal(ng25.name, 'Cygnus CRS-2 NG-25');
  assert.equal(ng25.vehicle, 'Falcon 9');
  assert.equal(ng25.provider, 'SpaceX');
  assert.equal(ng25.status, 'Success');

  // Every known launch in the file is found (PST, EDT, PDT, EST; two cross UTC midnight).
  const expect = { 3: 'NROL-136', 4: 'Nancy Grace Roman', 5: 'NROL-179', 6: 'CSG-3', 7: 'Crew-12', 8: 'Artemis II', 9: 'Starlink Group 17-45' };
  for (const [n, name] of Object.entries(expect)) {
    assert.equal(row(Number(n)).matchedId, knownBy(name).id, `row ${n} should match ${name}`);
    assert.ok(Math.abs(Date.parse(row(Number(n)).t0) - Date.parse(knownBy(name).t0)) < 60000);
  }
  assert.equal(row(6).t0, '2026-01-03T02:09:00Z'); // 2 Jan, 6:09pm PST
  assert.equal(row(9).t0, '2026-06-25T03:30:00Z'); // 24 Jun, 8:30pm PDT
  // Kennedy row matched to Artemis II takes its pad (LC-39B), not the assumed LC-39A.
  assert.equal(row(8).pad.name, 'LC-39B');
  assert.deepEqual(row(8).landings, []);
  assert.equal(row(4).landings.length, 3);

  // No match: the site's main pad is assumed, and said so.
  assert.equal(row(10).matchedId, undefined);
  assert.equal(row(10).pad.name, 'SLC-4E');
  assert.equal(row(10).padAssumed, true);
  assert.match(row(10).landingNote, /assumed to be SLC-4E/);
  assert.equal(row(11).pad.name, 'LC-39A'); // Kennedy Space Center
  assert.equal(row(11).t0, '2025-12-06T02:00:00Z'); // 5 Dec: after "today", so the year before
  assert.equal(row(11).padAssumed, true);

  // Other site skipped; bad rows reported by line.
  assert.deepEqual(r.skipped, [{ row: 12, message: '"Starbase, Texas" is not Vandenberg or the Cape' }]);
  assert.deepEqual(r.errors.map((e) => e.row), [13, 14, 15]);
  assert.match(r.errors[0].message, /unknown month/);
  assert.match(r.errors[1].message, /no time zone/);
  assert.match(r.errors[2].message, /no launch site/);

  // Matched rows open the known launch; unmatched ones carry the launch in the address.
  assert.equal(explorerHref(ng25, known), `?launch=${knownBy('NG-25').id}`);
  assert.match(explorerHref(row(10), known), /^#launch=/);
});

test('spreadsheet form: no year given uses the current year and asks', () => {
  const now = new Date('2031-05-01T00:00:00Z');
  const r = parseUpload(fixture('upload-spreadsheet.csv'), { known, now });
  assert.equal(r.needsYear, true);
  assert.equal(r.year, 2031);
  assert.equal(r.launches[0].t0, '2030-11-29T15:47:00Z'); // 29 Nov 2031 is after "today"
  assert.equal(r.launches.find((l) => l.name === 'Test Flight X').t0, '2031-03-15T17:00:00Z');
  assert.equal(r.launches.filter((l) => l.matchedId).length, 0);
  const thisYear = parseUpload(fixture('upload-spreadsheet.csv'), { known });
  assert.equal(thisYear.year, new Date().getUTCFullYear());
  const explicit = parseUpload(fixture('upload-spreadsheet.csv'), { known, year: '2025' });
  assert.equal(explicit.year, 2025);
  assert.equal(explicit.launches[0].t0, '2025-11-29T15:47:00Z');
});

test('spreadsheet form: tab-separated', () => {
  const r = parseUpload(fixture('upload-spreadsheet.tsv'), { filename: 'list.tsv', year: 2026, known });
  assert.equal(r.format, 'spreadsheet');
  assert.equal(r.launches.length, 2);
  assert.equal(r.launches[1].matchedId, knownBy('NROL-136').id);
  assert.equal(r.skipped.length, 1);
  assert.equal(r.errors.length, 0);
});

// --------------------------------------------------------------------- our CSV

test('our CSV: pads kept, landings read, main pad assumed, rows checked', () => {
  const r = parseUpload(fixture('upload-ours.csv'), { filename: 'launches.csv', known });
  assert.equal(r.format, 'csv');
  assert.equal(r.needsYear, false);
  assert.equal(r.year, null);
  const row = (n) => r.launches.find((l) => l.row === n);
  assert.equal(r.launches.length, 6);
  // Matched by time; its own pad and landings are kept, landing coordinates filled in.
  assert.equal(row(2).matchedId, knownBy('NROL-136').id);
  assert.deepEqual(row(2).landings, [{ type: 'RTLS', zone: 'LZ-4', lat: 34.632994, lon: -120.615193, time: null }]);
  assert.match(row(2).landingNote, /^Matches /);
  assert.deepEqual(row(3).landings.map((l) => l.zone), ['ATL', 'LZ-40', 'LZ-2']);
  // Old launches: no match, pad as given (a silo with its own coordinates).
  assert.equal(row(4).matchedId, undefined);
  assert.equal(row(4).padAssumed, undefined);
  assert.deepEqual(row(5).pad, { name: 'LF23', lat: 34.8556, lon: -120.5969 });
  // No pad: matched launch's pad, or the main pad (assumed).
  assert.equal(row(6).matchedId, knownBy('Starlink Group 17-45').id);
  assert.equal(row(6).pad.name, 'SLC-4E');
  assert.equal(row(6).padAssumed, undefined);
  assert.equal(row(6).landings[0].type, 'ASDS');
  assert.equal(row(7).pad.name, 'SLC-40');
  assert.equal(row(7).padAssumed, true);
  assert.deepEqual(r.skipped.map((s) => s.row), [8]);
  assert.match(r.skipped[0].message, /"starbase" is not Vandenberg or the Cape/);
  assert.deepEqual(r.errors.map((e) => e.row), [9, 10]);
  assert.match(r.errors[0].message, /not an ISO date/);
  assert.match(r.errors[1].message, /no site/);
});

test('the template CSV reads with no errors', () => {
  const text = fs.readFileSync(path.join(here, '../docs/app/data/launches/template.csv'), 'utf8');
  const r = parseUpload(text, { filename: 'template.csv' });
  assert.equal(r.format, 'csv');
  assert.deepEqual(r.errors, []);
  assert.equal(r.launches.length, 1);
  assert.equal(r.launches[0].landings[0].time, '2026-11-22T12:31:30Z');
});

// ------------------------------------------------------------------------- JSON

test('JSON: {launches: [...]} or a list; rows checked', () => {
  const r = parseUpload(fixture('upload-launches.json'), { filename: 'mine.json', known });
  assert.equal(r.format, 'json');
  assert.equal(r.launches.length, 3);
  const [a, b, c] = r.launches;
  assert.equal(a.row, 1);
  assert.equal(a.source, 'upload');
  assert.equal(a.matchedId, knownBy('NROL-136').id); // same id
  assert.equal(b.pad.name, 'LC-39A');
  assert.equal(b.padAssumed, true);
  assert.equal(b.t0, '2026-03-10T12:00:00Z');
  assert.deepEqual(c.pad, { name: 'SLC-41', lat: 28.58341, lon: -80.583036 });
  assert.equal(c.t0, '2026-03-11T12:00:00.25Z');
  assert.deepEqual(r.skipped.map((s) => s.row), [5]);
  assert.deepEqual(r.errors.map((e) => e.row), [4, 6]);
  assert.match(r.errors[0].message, /no liftoff time/);
  assert.match(r.errors[1].message, /landing is not an object/);

  const list = parseUpload(JSON.stringify([{ t0: '2026-03-10T12:00:00Z', site: 'vandenberg' }]));
  assert.equal(list.format, 'json');
  assert.equal(list.launches[0].pad.name, 'SLC-4E');
});

test('unreadable uploads say why', () => {
  assert.match(parseUpload('').errors[0].message, /empty/);
  assert.match(parseUpload('{"launches": [').errors[0].message, /Not valid JSON/);
  assert.match(parseUpload('{"items": []}').errors[0].message, /list of launches/);
  const r = parseUpload('when,where\n1,2\n');
  assert.equal(r.format, null);
  assert.match(r.errors[0].message, /Unrecognized columns/);
});

// ----------------------------------------------------------------------- export

const comparable = (l) => ({
  id: l.id, name: l.name, t0: l.t0, t0Precision: l.t0Precision, site: l.site, pad: l.pad,
  vehicle: l.vehicle, provider: l.provider, landings: l.landings, status: l.status,
});

test('export round trip: CSV', () => {
  const csv = toCsv(known);
  assert.equal(csv.split('\n')[0].split(',')[0], 'time_utc');
  const back = parseUpload(csv, { filename: 'export.csv' });
  assert.equal(back.format, 'csv');
  assert.deepEqual(back.errors, []);
  assert.equal(back.launches.length, known.length);
  back.launches.forEach((l, i) => assert.deepEqual(comparable(l), comparable(known[i]), known[i].name));
  // Read back against the same list, each row matches its launch by id.
  const again = parseUpload(csv, { known });
  assert.ok(again.launches.every((l, i) => l.matchedId === known[i].id));
});

test('export round trip: JSON, with uploaded rows and notes', () => {
  const up = parseUpload(fixture('upload-spreadsheet.csv'), { year: 2026, known }).launches;
  const all = [...known, ...up];
  const json = toJson(all, { exported: '2026-11-30T00:00:00Z' });
  const back = parseUpload(json, { filename: 'export.json' });
  assert.equal(back.format, 'json');
  assert.deepEqual(back.errors, []);
  assert.equal(back.launches.length, all.length);
  back.launches.forEach((l, i) => assert.deepEqual(comparable(l), comparable(all[i]), all[i].name));
  assert.equal(back.launches.at(-1).padAssumed, true);
  // CSV keeps the assumed pad too.
  const csvBack = parseUpload(toCsv(up), {}).launches;
  assert.equal(csvBack.at(-1).padAssumed, true);
  assert.deepEqual(csvBack.map((l) => l.t0), up.map((l) => l.t0));
});

// -------------------------------------------------- review fixes (D2 review, 2026-11-30)

test('parseLocalTime: generic zones (PT, ET) follow the US daylight-time dates', () => {
  // 2026: daylight time from 2:00 on 8 March to 2:00 on 1 November.
  assert.equal(parseLocalTime('4 Jul, 9:00pm PT', 2026).t0, '2026-07-05T04:00:00Z');
  assert.equal(parseLocalTime('4 Jan, 9:00pm PT', 2026).t0, '2026-01-05T05:00:00Z');
  assert.equal(parseLocalTime('8 Mar, 1:30am ET', 2026).t0, '2026-03-08T06:30:00Z');
  assert.equal(parseLocalTime('8 Mar, 3:30am ET', 2026).t0, '2026-03-08T07:30:00Z');
  assert.equal(parseLocalTime('1 Nov, 2:30am ET', 2026).t0, '2026-11-01T07:30:00Z');
  assert.equal(parseLocalTime('15 Jan, 10:00am MT', 2026).t0, '2026-01-15T17:00:00Z');
  assert.equal(parseLocalTime('15 Jul, 10:00am CT', 2026).t0, '2026-07-15T15:00:00Z');
});

test('parseLocalTime: Alaska and Hawaii, a weekday in front, and 29-Nov', () => {
  assert.equal(parseLocalTime('15 Jan, 10:00am HST', 2026).t0, '2026-01-15T20:00:00Z');
  assert.equal(parseLocalTime('15 Jan, 10:00am AKST', 2026).t0, '2026-01-15T19:00:00Z');
  assert.equal(parseLocalTime('Sat 29 Nov, 8:47am MST', 2026).t0, '2026-11-29T15:47:00Z');
  assert.equal(parseLocalTime('Saturday, 29 Nov, 8:47am MST', 2026).t0, '2026-11-29T15:47:00Z');
  assert.equal(parseLocalTime('29-Nov, 8:47am MST', 2026).t0, '2026-11-29T15:47:00Z');
  assert.equal(parseLocalTime('29-Nov-2025 8:47am MST').t0, '2025-11-29T15:47:00Z');
});

test('spreadsheet form: a list across New Year puts December rows in the year before', () => {
  const sheet = 'Date & time,Mission,Provider,Result,Launch site,Rocket\n'
    + '"28 Dec, 4:21pm PST",Late,SpaceX,Success,Vandenberg SFB,Falcon 9\n'
    + '"3 Jan, 9:00am PST",Early,SpaceX,Success,Vandenberg SFB,Falcon 9\n';
  const now = new Date('2026-01-10T00:00:00Z');
  const r = parseUpload(sheet, { now });
  assert.equal(r.year, 2026);
  assert.deepEqual(r.launches.map((l) => l.t0), ['2025-12-29T00:21:00Z', '2026-01-03T17:00:00Z']);
  // An explicit earlier year: every row in it (no row can be after today).
  const r2 = parseUpload(sheet, { now, year: 2024 });
  assert.deepEqual(r2.launches.map((l) => l.t0), ['2024-12-29T00:21:00Z', '2024-01-03T17:00:00Z']);
});

test('uploads: a pad from the other site, or coordinates far away, is an error for that row', () => {
  const csv = 'time_utc,site,pad,pad_lat,pad_lon\n'
    + '2026-03-01T00:00:00Z,vandenberg,SLC-40,,\n'
    + '2026-03-01T00:00:00Z,vandenberg,SLC-4E,28.56,-80.57\n'
    + '2026-03-01T00:00:00Z,cape,SLC-40,,\n';
  const r = parseUpload(csv, {});
  assert.deepEqual(r.errors.map((e) => e.row), [2, 3]);
  assert.match(r.errors[0].message, /SLC-40 is not at Vandenberg/);
  assert.match(r.errors[1].message, /km from Vandenberg/);
  assert.equal(r.launches.length, 1);
  const json = parseUpload(JSON.stringify([{ t0: '2026-03-01T00:00:00Z', site: 'cape', pad: { name: 'SLC-4E' } }]), {});
  assert.equal(json.launches.length, 0);
  assert.match(json.errors[0].message, /SLC-4E is not at/);
});
