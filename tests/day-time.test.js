// lib/day-time.js: UTC days and the sites' local time (Station Day Viewer).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isDateStr, utcDayRange, utcDateOf, addDays, fmtUtc, fmtLocal, fmtWhen, tzAbbrev, tzOffsetMin,
  fmtDuration, nearestSite, timeZoneFor, SITE_TIME_ZONES, DAY_MS,
} from '../docs/app/js/lib/day-time.js';
import { dayStationGroups, launchDayStation, CORRIDOR_PILOT } from '../docs/app/js/config.js';

const LA = SITE_TIME_ZONES.vandenberg;
const NY = SITE_TIME_ZONES.cape;

test('UTC days: always 24 hours, real dates only', () => {
  assert.ok(isDateStr('2026-10-10'));
  assert.ok(!isDateStr('2026-02-30'));
  assert.ok(!isDateStr('2026-1-5'));
  assert.ok(!isDateStr(undefined));
  const d = utcDayRange('2026-11-01'); // the clocks change in the US that day; UTC does not
  assert.equal(d.startMs, Date.parse('2026-11-01T00:00:00Z'));
  assert.equal(d.endMs - d.startMs, DAY_MS);
  assert.equal(utcDayRange('nope'), null);
  assert.equal(utcDateOf(Date.parse('2026-10-10T23:59:59Z')), '2026-10-10');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('local time at the sites, with daylight time', () => {
  const t0 = Date.parse('2026-10-10T07:39:44Z'); // SDA T1TL-A
  assert.equal(fmtUtc(t0), '07:39:44');
  assert.equal(fmtUtc(t0, { seconds: false }), '07:39');
  assert.equal(fmtLocal(t0, LA), '12:39:44 AM PDT');
  assert.equal(tzAbbrev(t0, LA), 'PDT');
  assert.equal(tzOffsetMin(t0, LA), -420);
  const winter = Date.parse('2026-02-13T10:15:56Z'); // Crew-12
  assert.equal(fmtLocal(winter, NY), '5:15:56 AM EST');
  assert.equal(tzOffsetMin(winter, NY), -300);
  assert.equal(fmtWhen(t0, LA), '07:39:44 UTC (12:39:44 AM PDT)');
  assert.equal(fmtWhen(t0, null), '07:39:44 UTC');
});

test('durations in words', () => {
  assert.equal(fmtDuration(45.2), '45 s');
  assert.equal(fmtDuration(137), '2 min 17 s');
  assert.equal(fmtDuration(120), '2 min');
  assert.equal(fmtDuration(3900), '1 h 5 min');
});

test('the local zone of a station: its site within 600 km, else none', () => {
  assert.equal(nearestSite({ lat: 34.690735, lon: -120.446901 }), 'vandenberg'); // CI.LOC
  assert.equal(nearestSite({ lat: 28.1103, lon: -81.4327 }), 'cape'); // IU.DWPF
  assert.equal(timeZoneFor({ lat: 34.4793, lon: -118.91676 }), LA); // CI.GDF
  assert.equal(timeZoneFor({ lat: 40.76, lon: -111.85 }), null); // Salt Lake City
  assert.equal(timeZoneFor({}), null);
});

test('station picker groups and the station a launch opens at', () => {
  const g = dayStationGroups('2026-10-10');
  assert.deepEqual(g.map((x) => x.id), ['vandenberg', 'cape', 'corridor']);
  const v = g[0].stations.map((s) => `${s.net}.${s.sta}.${s.loc}.${s.cha}`);
  assert.ok(v.includes('CI.LOC..HHZ') && v.includes('SB.CPSLO.00.HDF') && v.includes('SB.VAFB2.01.HHZ'));
  assert.ok(!v.includes('SB.VAFB1.01.HHZ'), 'VAFB1 is not an Explorer default');
  const c = g[1].stations.map((s) => `${s.net}.${s.sta}.${s.loc}.${s.cha}`);
  assert.ok(c.includes('IU.DWPF.32.BDF'));
  assert.ok(!c.some((x) => x.startsWith('1R.')), 'the 1R pad stations had stopped by 2026');
  assert.equal(g[2].stations.length, 11);
  assert.deepEqual(CORRIDOR_PILOT.map((s) => s.sta),
    ['GATR', 'LOC', 'VAFB1', 'NJQ', 'SMW', 'FIG', 'HHL', 'CRY', 'RYS', 'WGR', 'GDF']);
  assert.ok(g.every((x) => x.stations.every((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon) && s.kind)));

  const v1 = launchDayStation('vandenberg', Date.parse('2026-10-10T07:39:44Z'));
  assert.equal(`${v1.net}.${v1.sta}.${v1.loc}.${v1.cha}`, 'CI.LOC..HHZ');
  const c1 = launchDayStation('cape', Date.parse('2026-08-30T11:26:04Z'));
  assert.equal(`${c1.net}.${c1.sta}.${c1.loc}.${c1.cha}`, 'IU.DWPF.32.BDF');
  const old = launchDayStation('cape', Date.parse('2017-06-01T00:00:00Z')); // before DWPF's BDF
  assert.equal(`${old.net}.${old.sta}.${old.loc}.${old.cha}`, 'N4.060A.EP.BDF');
});
