// lib/day-flags.js: the Station Day Viewer's launch flags (liftoff, sound from the pad,
// booster boom markers), its legend and hover hits, the uploaded list, merging the Launch
// List's sources, and the viewer's address for a launch. Uses the real offline samples.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  UPLOAD_STORE_KEY, MARK_RANGE_KM, launchMarks, dayFlags, flagLegend, flagHits,
  uploadedLaunches, collectLaunches, dayViewerAddress,
} from '../docs/app/js/lib/day-flags.js';
import { normalizeLaunch } from '../docs/app/js/lib/launch.js';
import { distanceKm } from '../docs/app/js/lib/geo.js';
import { utcDayRange, SITE_TIME_ZONES } from '../docs/app/js/lib/day-time.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);
const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), 'utf8'));

// The samples as the Launch List reads them (raw launch.json, then normalizeLaunch).
const rawSample = (slug) => readJson(`../docs/app/data/samples/${slug}/launch.json`);
const sample = (slug) => {
  const raw = rawSample(slug);
  return normalizeLaunch({ ...raw, sample: slug }, { source: raw.source ?? 'sample' });
};
const station = (slug, code) => {
  const c = readJson(`../docs/app/data/samples/${slug}/stations.json`).channels
    .find((x) => [x.net, x.sta, x.loc, x.cha].join('.') === code);
  assert.ok(c, `${code} in ${slug}/stations.json`);
  return c;
};
const recentRaw = readJson('../docs/app/data/launches/recent.json').launches;

const SDA = sample('sda-t1tl-a');
const ROMAN = sample('fh-roman');
const STARLINK = sample('starlink-17-45');
const CREW = sample('crew-12');
const LOC = station('sda-t1tl-a', 'CI.LOC..HHZ'); // 34.690735, -120.446901
const CPSLO = station('sda-t1tl-a', 'SB.CPSLO.00.HDF');
const DWPF = station('crew-12', 'IU.DWPF.32.BDF');
const LA = SITE_TIME_ZONES.vandenberg;
const NY = SITE_TIME_ZONES.cape;
const kinds = (flag) => flag.marks.map((m) => m.kind);
const ms = (iso) => Date.parse(iso);

test('the upload key is the Launch List\'s', () => {
  assert.equal(UPLOAD_STORE_KEY, 'rocketrumble.launchList.upload');
});

test('SDA T1TL-A at CI.LOC: liftoff, sound from the pad, the LZ-4 boom marker', () => {
  const f = launchMarks(SDA, LOC, { tz: LA });
  const t0 = ms('2026-10-10T07:39:44Z');
  const dPad = distanceKm(34.632, -120.611, LOC.lat, LOC.lon); // SLC-4E
  const dLz = distanceKm(34.632994, -120.615193, LOC.lat, LOC.lon); // LZ-4
  near(dPad, 16.37, 0.01, 'pad distance');
  near(dLz, 16.68, 0.01, 'LZ-4 distance');
  assert.equal(f.id, 'da43dc2c-00af-4cc1-8ef1-90a60b2eb9e5');
  assert.equal(f.title, 'SDA T1TL-A');
  assert.equal(f.name, 'Falcon 9 Block 5 | SDA Tranche 1 Transport Layer A');
  assert.equal(f.site, 'vandenberg');
  assert.equal(f.t0Ms, t0);
  near(f.dPadKm, dPad, 1e-9, 'dPadKm');
  assert.deepEqual(kinds(f), ['t0', 'sound', 'boom']);

  const [lift, sound, boom] = f.marks;
  assert.equal(lift.timeMs, t0);
  assert.equal(lift.label, 'Liftoff (T0)');
  assert.deepEqual(lift.tip, [
    'Falcon 9 Block 5 | SDA Tranche 1 Transport Layer A',
    'Liftoff 07:39:44 UTC (12:39:44 AM PDT) from SLC-4E',
    '16.4 km from this station',
  ]);

  near(sound.timeMs, t0 + (dPad / 0.34) * 1000, 1, 'sound time');
  near((sound.timeMs - t0) / 1000, 48.14, 0.01, 'sound travel time (s)');
  assert.equal(sound.label, 'Sound from the pad');
  assert.equal(sound.assumed, false);
  assert.equal(sound.tip[0], 'Sound from the pad: expected 07:40:32 UTC (12:40:32 AM PDT)');
  assert.match(sound.tip[1], /^The pad is 16\.4 km away: 48 s at 0\.34 km\/s/);
  assert.match(sound.tip[2], /later or not at all/);

  const landing = ms('2026-10-10T07:47:03Z');
  near(boom.timeMs, landing - 40000 + (dLz / 0.34) * 1000, 1, 'boom marker');
  near((boom.timeMs - landing) / 1000, 9.05, 0.01, 'boom marker after landing (s)');
  assert.equal(boom.zone, 'LZ-4');
  assert.equal(boom.assumed, false);
  near(boom.dKm, dLz, 1e-9, 'boom dKm');
  assert.equal(boom.label, 'Booster boom (LZ-4)');
  assert.deepEqual(boom.tip, [
    'Booster boom from LZ-4: marker 07:47:12 UTC (12:47:12 AM PDT)',
    'Landing 07:47:03 UTC − 40 s + 16.7 km at 0.34 km/s',
    'The boom usually comes within about 30 s of the marker, before or after it',
  ]);
});

test('tips show UTC only without a time zone', () => {
  const f = launchMarks(SDA, LOC);
  assert.equal(f.marks[0].tip[1], 'Liftoff 07:39:44 UTC from SLC-4E');
  assert.equal(f.marks[2].tip[0], 'Booster boom from LZ-4: marker 07:47:12 UTC');
});

test('a landing on land without a time is assumed at T0 + 7.5 min, and says so', () => {
  const noTime = { ...SDA, landings: [{ ...SDA.landings[0], time: null }] };
  const f = launchMarks(noTime, LOC, { tz: LA });
  const boom = f.marks.find((m) => m.kind === 'boom');
  const dLz = distanceKm(34.632994, -120.615193, LOC.lat, LOC.lon);
  near(boom.timeMs, f.t0Ms + (450 - 40 + dLz / 0.34) * 1000, 1, 'assumed boom marker');
  assert.equal(boom.assumed, true);
  assert.equal(boom.label, 'Booster boom (LZ-4, assumed)');
  assert.ok(boom.tip.includes('Landing time unknown: assumed 7.5 min after liftoff'));
  assert.match(boom.tip[1], /^Landing 07:47:14 UTC \(assumed\) − 40 s/);
});

test('a droneship landing (Starlink 17-45) and an expended booster get no boom mark', () => {
  const f = launchMarks(STARLINK, LOC);
  assert.deepEqual(kinds(f), ['t0', 'sound']);
  assert.equal(f.title, 'Starlink 17-45');
  // Even with a landing time (as LL2 gives it in the recent list): still no boom.
  const fromList = normalizeLaunch(recentRaw.find((r) => r.id === STARLINK.id), { source: 'll2' });
  assert.ok(fromList.landings[0].time);
  assert.deepEqual(kinds(launchMarks(fromList, LOC)), ['t0', 'sound']);
  // Falcon Heavy Roman: the core was expended, the two side boosters landed at LZ-40 and LZ-2.
  const fh = launchMarks(ROMAN, DWPF);
  assert.deepEqual(fh.marks.filter((m) => m.kind === 'boom').map((m) => m.zone), ['LZ-40', 'LZ-2']);
});

test('Crew-12 (SLC-40, LZ-40) at IU.DWPF, 98 km away, in Eastern time', () => {
  const f = launchMarks(CREW, DWPF, { tz: NY });
  const dPad = distanceKm(28.561941, -80.577357, DWPF.lat, DWPF.lon);
  const dLz = distanceKm(28.563438, -80.575262, DWPF.lat, DWPF.lon);
  near(f.dPadKm, dPad, 1e-9, 'pad distance');
  near(dPad, 98, 1, 'about 98 km');
  const t0 = ms('2026-02-13T10:15:56Z');
  const [, sound, boom] = f.marks;
  near(sound.timeMs, t0 + (dPad / 0.34) * 1000, 1, 'sound time');
  near(boom.timeMs, ms('2026-02-13T10:23:38Z') - 40000 + (dLz / 0.34) * 1000, 1, 'boom marker');
  assert.equal(boom.label, 'Booster boom (LZ-40)');
  assert.equal(f.marks[0].tip[1], 'Liftoff 10:15:56 UTC (5:15:56 AM EST) from SLC-40');
  assert.match(boom.tip[0], /^Booster boom from LZ-40: marker \d\d:\d\d:\d\d UTC \(\d+:\d\d:\d\d AM EST\)$/);
});

test('a station far from the pad gets the liftoff mark only', () => {
  const f = launchMarks(CREW, LOC); // the Cape seen from Vandenberg, about 3700 km
  assert.ok(f.dPadKm > MARK_RANGE_KM);
  assert.deepEqual(kinds(f), ['t0']);
  assert.match(f.marks[0].tip.at(-1), /too far for sound marks/);
  // No station coordinates: liftoff only, no distance.
  const g = launchMarks(SDA, {});
  assert.deepEqual(kinds(g), ['t0']);
  assert.equal(g.dPadKm, null);
});

test('the title, the id and rough liftoff times', () => {
  const raw = {
    t0: '2026-11-01T12:00:00Z', t0Precision: 'MIN', site: 'vandenberg',
    name: 'Falcon 9 Block 5 | Example', pad: { name: 'SLC-4E', lat: 34.632, lon: -120.611 }, landings: [],
  };
  const f = launchMarks(raw, LOC);
  assert.equal(f.title, 'Example');
  assert.equal(f.id, launchMarks({ ...raw }, LOC).id, 'stable id without launch.id');
  assert.match(f.id, /2026-11-01T12:00:00Z/);
  assert.match(f.marks[0].tip.at(-1), /known only to the minute/);
  assert.equal(launchMarks({ ...raw, name: 'NoBar' }, LOC).title, 'NoBar');
  assert.ok(!launchMarks(SDA, LOC).marks[0].tip.some((s) => /minute/.test(s)));
});

test('dayFlags: the launches with a mark in the day, sorted by liftoff', () => {
  const day = utcDayRange('2026-10-10');
  const list = [SDA, STARLINK, CREW, ROMAN];
  const flags = dayFlags(list, LOC, day.startMs, day.endMs, { tz: LA });
  assert.deepEqual(flags.map((f) => f.title), ['SDA T1TL-A']);
  assert.equal(flags[0].marks.length, 3);
  // Bad records are skipped, not thrown on; a launch listed twice is flagged once.
  const bad = [{ ...SDA, t0: 'nope' }, { ...SDA, id: 'x', pad: { name: 'SLC-4E', lat: null, lon: null } }, null];
  assert.equal(dayFlags([...bad, SDA, SDA], LOC, day.startMs, day.endMs).length, 1);
  // Two launches that day: sorted by liftoff.
  const later = { ...SDA, id: 'later', name: 'Later | Two', title: undefined, t0: '2026-10-10T20:00:00Z', landings: [] };
  const earlier = { ...SDA, id: 'earlier', name: 'Earlier | One', title: undefined, t0: '2026-10-10T01:00:00Z', landings: [] };
  assert.deepEqual(dayFlags([later, SDA, earlier], LOC, day.startMs, day.endMs).map((f) => f.title), ['One', 'SDA T1TL-A', 'Two']);
});

test('a launch at 23:58 UTC is in its own day, and in the next only through marks after midnight', () => {
  const late = {
    ...SDA, id: 'late', title: 'Late', t0: '2026-10-10T23:58:00Z',
    landings: [{ type: 'RTLS', zone: 'LZ-4', lat: 34.632994, lon: -120.615193, time: '2026-10-11T00:05:20Z' }],
  };
  const d10 = utcDayRange('2026-10-10');
  const d11 = utcDayRange('2026-10-11');
  const d12 = utcDayRange('2026-10-12');
  assert.equal(dayFlags([late], LOC, d10.startMs, d10.endMs).length, 1);
  const next = dayFlags([late], LOC, d11.startMs, d11.endMs);
  assert.equal(next.length, 1);
  assert.deepEqual(kinds(next[0]), ['t0', 'sound', 'boom'], 'the flag keeps all its marks');
  // At CI.LOC (16 km) the sound arrives at 23:58:48, before midnight: only the boom is in the day.
  const inDay = next[0].marks.filter((m) => m.timeMs >= d11.startMs && m.timeMs < d11.endMs);
  assert.deepEqual(inDay.map((m) => m.kind), ['boom']);
  // At SB.CPSLO (75 km) the sound arrives after midnight too.
  const far = dayFlags([late], CPSLO, d11.startMs, d11.endMs)[0];
  assert.deepEqual(far.marks.filter((m) => m.timeMs >= d11.startMs).map((m) => m.kind), ['sound', 'boom']);
  assert.equal(dayFlags([late], LOC, d12.startMs, d12.endMs).length, 0);
  // Without a boom, every mark at CI.LOC is before midnight: not in the next day.
  const noBoom = { ...late, landings: [] };
  assert.equal(dayFlags([noBoom], LOC, d11.startMs, d11.endMs).length, 0);
  assert.equal(dayFlags([noBoom], CPSLO, d11.startMs, d11.endMs).length, 1);
});

test('flagLegend lists only the kinds present, in order', () => {
  const sda = launchMarks(SDA, LOC);
  const star = launchMarks(STARLINK, LOC);
  const assumed = launchMarks({ ...SDA, id: 'a', landings: [{ ...SDA.landings[0], time: null }] }, LOC);
  assert.deepEqual(flagLegend([]), []);
  assert.deepEqual(flagLegend([star]).map((x) => x.kind), ['t0', 'sound']);
  assert.deepEqual(flagLegend([sda]).map((x) => [x.kind, x.assumed]), [['t0', false], ['sound', false], ['boom', false]]);
  assert.deepEqual(flagLegend([assumed]).map((x) => [x.kind, x.assumed]), [['t0', false], ['sound', false], ['boom', true]]);
  assert.deepEqual(flagLegend([assumed, sda]).map((x) => [x.kind, x.assumed]),
    [['t0', false], ['sound', false], ['boom', false], ['boom', true]]);
  const boom = flagLegend([sda]).find((x) => x.kind === 'boom');
  assert.equal(boom.text, 'Booster boom marker: landing − 40 s + distance at 0.34 km/s, a prediction: the boom usually comes within about 30 s of it, before or after');
  assert.doesNotMatch(boom.text, /earliest/, 'R5-01: booms come before the marker too');
  for (const x of flagLegend([assumed, sda])) assert.ok(x.label && x.text);
  assert.deepEqual(flagLegend([launchMarks(CREW, LOC)]).map((x) => x.kind), ['t0']);
});

test('flagHits: the marks near a time, nearest first', () => {
  const sda = launchMarks(SDA, LOC);
  const other = launchMarks({ ...SDA, id: 'other', t0: '2026-10-10T07:40:20Z', landings: [] }, LOC);
  const [lift, sound] = sda.marks;
  const at = sound.timeMs + 5000; // 5 s after SDA's sound, 53 s after its liftoff
  const hits = flagHits([sda, other], at, 60000);
  // other: liftoff 07:40:20 (17 s before), sound 07:41:08 (31 s after)
  assert.deepEqual(hits.map((h) => [h.flag.id, h.mark.kind]), [
    [sda.id, 'sound'], ['other', 't0'], ['other', 'sound'], [sda.id, 't0'],
  ]);
  assert.equal(hits[0].mark, sound);
  assert.equal(hits[0].flag, sda);
  assert.deepEqual(flagHits([sda], lift.timeMs, 0).map((h) => h.mark.kind), ['t0']);
  assert.deepEqual(flagHits([sda], lift.timeMs - 1, 0), []);
  assert.deepEqual(flagHits([], 0, 1e9), []);
});

const TEMPLATE = fs.readFileSync(new URL('../docs/app/data/launches/template.csv', import.meta.url), 'utf8');

test('uploadedLaunches reads the Launch List\'s stored upload, and never throws', () => {
  const value = JSON.stringify({ text: TEMPLATE, filename: 'template.csv', year: null });
  const got = uploadedLaunches(value);
  assert.equal(got.length, 1);
  assert.equal(got[0].source, 'upload');
  assert.equal(got[0].t0, '2026-11-22T12:23:56Z');
  assert.equal(got[0].pad.name, 'SLC-4E');
  assert.equal(got[0].landings[0].zone, 'LZ-4');
  // Matched to a known launch (NROL-136 is in the recent list).
  const known = collectLaunches({ recent: recentRaw });
  const matched = uploadedLaunches(value, known);
  assert.equal(matched[0].matchedId, '951a341f-236b-42fe-a667-4ab2fcf36eac');
  // A row with only a time and a site, flagged at the site's main pad.
  const csv = 'time_utc,site,name\n2026-10-12T03:00:00Z,vandenberg,Mystery | Test\n';
  const one = uploadedLaunches(JSON.stringify({ text: csv, filename: 'x.csv', year: null }));
  assert.equal(one.length, 1);
  assert.equal(one[0].padAssumed, true);
  const t0Tip = launchMarks(one[0], LOC).marks[0].tip;
  assert.ok(t0Tip.some((s) => /assumed/.test(s)));
  assert.ok(t0Tip.some((s) => /uploaded list \(row 2\)/.test(s)));
  // Junk.
  for (const junk of [null, undefined, '', 'not json', '{"text": 5}', '[1, 2]', 'null',
    JSON.stringify({ text: 'a,b\n1,2\n' }), JSON.stringify({ text: '' }),
    JSON.stringify({ text: 'time_utc,site\nnope,vandenberg\n' })]) {
    assert.deepEqual(uploadedLaunches(junk), [], `junk: ${junk}`);
  }
});

test('collectLaunches: samples replace their recent records; matching uploads are not doubled', () => {
  const samples = ['sda-t1tl-a', 'fh-roman', 'starlink-17-45', 'crew-12'].map((slug) => ({ ...rawSample(slug), sample: slug }));
  const all = collectLaunches({ recent: recentRaw, samples });
  assert.equal(all.length, recentRaw.length, 'the four samples are all in the recent list');
  const sda = all.filter((l) => l.t0 === '2026-10-10T07:39:44Z');
  assert.equal(sda.length, 1);
  assert.equal(sda[0].sample, 'sda-t1tl-a');
  assert.equal(sda[0].title, 'SDA T1TL-A');
  for (let i = 1; i < all.length; i++) assert.ok(Date.parse(all[i - 1].t0) >= Date.parse(all[i].t0), 'newest first');

  // Upload: one row matching SDA T1TL-A (10 s off), one row nothing matches.
  const csv = 'time_utc,site,name\n2026-10-10T07:39:54Z,vandenberg,SDA again\n2026-10-12T03:00:00Z,vandenberg,Mystery | Test\n';
  const known = collectLaunches({ recent: recentRaw, samples });
  const upload = uploadedLaunches(JSON.stringify({ text: csv, filename: 'u.csv' }), known);
  assert.equal(upload.length, 2);
  const merged = collectLaunches({ recent: recentRaw, samples, upload });
  assert.equal(merged.length, all.length + 1);
  assert.equal(merged.filter((l) => Math.abs(Date.parse(l.t0) - Date.parse(SDA.t0)) < 60000).length, 1);
  assert.ok(merged.some((l) => l.name === 'Mystery | Test' && l.source === 'upload'));
  // An uploaded row matched by time alone (no matchedId) is not doubled either.
  const unmatched = uploadedLaunches(JSON.stringify({ text: csv, filename: 'u.csv' }));
  assert.ok(!unmatched[0].matchedId);
  assert.equal(collectLaunches({ recent: recentRaw, samples, upload: unmatched }).length, all.length + 1);
  // Bad records are dropped.
  assert.equal(collectLaunches({ recent: [{ t0: 'nope' }, ...recentRaw.slice(0, 2)] }).length, 2);
  assert.deepEqual(collectLaunches(), []);
  // The day's flags from the merged list: SDA T1TL-A once, as the sample.
  const day = utcDayRange('2026-10-10');
  const flags = dayFlags(merged, LOC, day.startMs, day.endMs);
  assert.deepEqual(flags.map((f) => f.title), ['SDA T1TL-A']);
});

test('dayViewerAddress: the launch\'s site station, date and liftoff time in UTC', () => {
  assert.equal(dayViewerAddress(SDA), '?station=CI.LOC..HHZ&date=2026-10-10&t=07:39:44');
  assert.equal(dayViewerAddress(ROMAN), '?station=IU.DWPF.32.BDF&date=2026-08-30&t=11:26:04');
  assert.equal(dayViewerAddress(SDA, { net: 'SB', sta: 'CPSLO', loc: '00', cha: 'HDF' }),
    '?station=SB.CPSLO.00.HDF&date=2026-10-10&t=07:39:44');
  assert.equal(dayViewerAddress(SDA, 'CI.GATR..HHZ'), '?station=CI.GATR..HHZ&date=2026-10-10&t=07:39:44');
  // Before any of Vandenberg's day-viewer stations ran (CI.GATR from 2008): none.
  assert.equal(dayViewerAddress({ ...SDA, t0: '2005-01-01T00:00:00Z' }), null);
  assert.equal(dayViewerAddress({ ...SDA, t0: 'nope' }), null);
  // Odd characters are encoded; dots and colons are kept.
  assert.equal(dayViewerAddress(SDA, { net: 'X&Y', sta: 'A B', loc: '', cha: 'HHZ' }),
    '?station=X%26Y.A%20B..HHZ&date=2026-10-10&t=07:39:44');
});
