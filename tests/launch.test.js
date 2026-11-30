// The launch schema and helpers (docs/app/js/lib/launch.js): LL2 records, matching, the
// Explorer's address. Uploads are in upload.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SITES, LANDING_ZONES, PADS, toIsoUtc, durationSec, padCode, siteFromText, normalizeLaunch,
  fromLL2, landsOnLand, landingSummary, matchLaunch, mergeLaunches, filterLaunches, listSource,
  encodeLaunchHash, decodeLaunchHash, explorerHref,
} from '../docs/app/js/lib/launch.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const page = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/ll2-launches.json'), 'utf8'));
const ll2 = page.results.map(fromLL2);
const byName = (s) => ll2.find((l) => l.name.includes(s));

test('site tables', () => {
  assert.deepEqual(SITES.vandenberg.ll2Locations, [11]);
  assert.deepEqual(SITES.cape.ll2Locations, [12, 27]);
  assert.deepEqual(SITES.vandenberg.mainPad, { name: 'SLC-4E', lat: 34.632, lon: -120.611 });
  assert.deepEqual(SITES.cape.mainPads[12], { name: 'SLC-40', lat: 28.5619, lon: -80.5774 });
  assert.deepEqual(SITES.cape.mainPads[27], { name: 'LC-39A', lat: 28.608227, lon: -80.604282 });
  assert.equal(LANDING_ZONES['LZ-4'].lat, 34.632994);
  assert.equal(LANDING_ZONES['LZ-40'].lon, -80.575262);
  for (const [code, p] of Object.entries(PADS)) assert.ok(p.site in SITES, code);
});

test('toIsoUtc reads ISO times as UTC and keeps fractions', () => {
  assert.equal(toIsoUtc('2026-11-22T12:23:56Z'), '2026-11-22T12:23:56Z');
  assert.equal(toIsoUtc('2026-11-22 12:23:56'), '2026-11-22T12:23:56Z');
  assert.equal(toIsoUtc('2026-11-22T12:23:56.250Z'), '2026-11-22T12:23:56.25Z');
  assert.equal(toIsoUtc('2026-11-22T04:23:56-08:00'), '2026-11-22T12:23:56Z');
  assert.equal(toIsoUtc('2026-11-22T12:23'), '2026-11-22T12:23:00Z');
  assert.equal(toIsoUtc(Date.UTC(2026, 0, 3, 2, 9, 16)), '2026-01-03T02:09:16Z');
  assert.equal(toIsoUtc('2026-02-30T00:00:00Z'), null);
  assert.equal(toIsoUtc('2026-13-01T00:00:00Z'), null);
  assert.equal(toIsoUtc('next Tuesday'), null);
});

test('durationSec reads LL2 timeline offsets', () => {
  assert.equal(durationSec('PT7M19S'), 439);
  assert.equal(durationSec('P0D'), 0);
  assert.equal(durationSec('-PT38M'), -2280);
  assert.equal(durationSec('PT4H57M31S'), 17851);
  assert.equal(durationSec('P1DT1S'), 86401);
  assert.equal(durationSec('PT'), null);
  assert.equal(durationSec(''), null);
});

test('padCode and siteFromText', () => {
  assert.equal(padCode('Space Launch Complex 4E'), 'SLC-4E');
  assert.equal(padCode('Launch Complex 39A'), 'LC-39A');
  assert.equal(padCode('slc 40'), 'SLC-40');
  assert.equal(padCode('LF23'), 'LF23');
  assert.deepEqual(siteFromText('Vandenberg SFB'), { site: 'vandenberg', location: 11 });
  assert.deepEqual(siteFromText('Cape Canaveral Space Force Station'), { site: 'cape', location: 12 });
  assert.deepEqual(siteFromText('Kennedy Space Center'), { site: 'cape', location: 27 });
  assert.deepEqual(siteFromText('cape'), { site: 'cape', location: 12 });
  assert.equal(siteFromText('Starbase, Texas'), null);
  assert.equal(siteFromText(''), null);
});

test('fromLL2: pad, vehicle, provider, precision and status', () => {
  const l = byName('NROL-136');
  assert.equal(l.id, '951a341f-236b-42fe-a667-4ab2fcf36eac');
  assert.equal(l.t0, '2026-11-22T12:23:56Z');
  assert.equal(l.t0Precision, 'SEC');
  assert.equal(l.site, 'vandenberg');
  assert.deepEqual(l.pad, { name: 'SLC-4E', lat: 34.632, lon: -120.611 });
  assert.equal(l.vehicle, 'Falcon 9 Block 5');
  assert.equal(l.provider, 'SpaceX');
  assert.equal(l.source, 'll2');
  assert.equal(l.status, 'Success');
  assert.equal(byName('Artemis II').pad.name, 'LC-39B');
  assert.equal(byName('Artemis II').site, 'cape');
  assert.equal(byName('BlueBird 7').t0Precision, 'MIN');
  assert.equal(byName('USSF-380').status, 'Go');
});

test('fromLL2: landings and landing times from the timeline', () => {
  // Falcon 9 to LZ-4: "Stage 1 Landing" at PT7M34S.
  assert.deepEqual(byName('NROL-136').landings, [
    { type: 'RTLS', zone: 'LZ-4', lat: 34.632994, lon: -120.615193, time: '2026-11-22T12:31:30Z' }]);
  // Droneship: no coordinates.
  assert.deepEqual(byName('Starlink Group 17-45').landings, [
    { type: 'ASDS', zone: 'OCISLY', lat: null, lon: null, time: '2026-06-25T03:38:57Z' }]);
  // Falcon Heavy: core expended (no time), both side boosters at "Boosters Landing" PT7M40S.
  const fh = byName('Nancy Grace Roman').landings;
  assert.equal(fh.length, 3);
  assert.equal(fh[0].type, 'EXP');
  assert.equal(fh[0].time, null);
  assert.deepEqual(fh.slice(1).map((x) => [x.type, x.zone, x.time]), [
    ['RTLS', 'LZ-40', '2026-08-30T11:33:44Z'], ['RTLS', 'LZ-2', '2026-08-30T11:33:44Z']]);
  // New Glenn: its one landing core uses the only landing event ("Boosters Landing").
  assert.equal(byName('BlueBird 7').landings[0].time, '2026-04-19T11:34:23Z');
  // No reusable stage, and a record with an empty timeline.
  assert.deepEqual(byName('Artemis II').landings, []);
  assert.deepEqual(byName('Amazon Leo').landings, []);
  // CSG-3's timeline has no Liftoff entry; the landing still counts from T0 (8:23).
  assert.equal(byName('CSG-3').landings[0].time, '2026-01-03T02:17:39Z');
});

test('fromLL2: a record without timeline leaves landing times null', () => {
  const r = structuredClone(page.results.find((x) => x.name.includes('NROL-136')));
  delete r.timeline;
  assert.equal(fromLL2(r).landings[0].time, null);
  r.pad.location.id = 143; // Starbase: not ours
  assert.equal(fromLL2(r).site, null);
});

test('landsOnLand and landingSummary', () => {
  assert.equal(landsOnLand(byName('NROL-136')), true);
  assert.equal(landsOnLand(byName('Nancy Grace Roman')), true);
  assert.equal(landsOnLand(byName('Starlink Group 17-45')), false);
  assert.equal(landsOnLand(byName('Artemis II')), false);
  assert.equal(landingSummary(byName('NROL-136')), 'LZ-4, land');
  assert.equal(landingSummary(byName('Starlink Group 17-45')), 'droneship');
  assert.equal(landingSummary(byName('Nancy Grace Roman')), 'expended; LZ-40, land; LZ-2, land');
  assert.equal(landingSummary(byName('Artemis II')), 'none');
  assert.equal(landingSummary({ source: 'upload', landings: [] }), 'unknown');
});

test('normalizeLaunch: aliases, pad lookup, assumed pad and errors', () => {
  const a = normalizeLaunch({ net: '2026-03-01 10:00:00', site: 'Kennedy Space Center', vehicle: 'X' });
  assert.equal(a.t0, '2026-03-01T10:00:00Z');
  assert.equal(a.site, 'cape');
  assert.equal(a.pad.name, 'LC-39A');
  assert.equal(a.padAssumed, true);
  assert.equal(a.source, 'upload');
  assert.equal(a.name, 'X 2026-03-01 10:00');
  const b = normalizeLaunch({ t0: '2026-03-01T10:00:00Z', site: 'vandenberg', pad: 'SLC-6', source: 'll2' });
  assert.deepEqual(b.pad, { name: 'SLC-6', lat: 34.5815, lon: -120.6262 });
  assert.equal(b.padAssumed, undefined);
  assert.equal(b.source, 'll2');
  const c = normalizeLaunch({ t0: '2026-03-01T10:00:00Z', site: 'cape', landings: [{ type: 'rtls', zone: 'lz-1' }] });
  assert.deepEqual(c.landings, [{ type: 'RTLS', zone: 'LZ-1', lat: 28.485712, lon: -80.542963, time: null }]);
  assert.throws(() => normalizeLaunch({ site: 'cape' }), /no liftoff time/);
  assert.throws(() => normalizeLaunch({ t0: 'soon', site: 'cape' }), /not an ISO date/);
  assert.throws(() => normalizeLaunch({ t0: '2026-03-01T10:00:00Z', site: 'Wallops' }), /not Vandenberg or the Cape/);
  assert.throws(() => normalizeLaunch({ t0: '2026-03-01T10:00:00Z' }), /no site/);
});

test('matchLaunch: same site within 2 minutes, nearest wins, id first', () => {
  const nrol = byName('NROL-136');
  assert.equal(matchLaunch({ t0: '2026-11-22T12:23:00Z', site: 'vandenberg' }, ll2).launch, nrol);
  assert.equal(matchLaunch({ t0: '2026-11-22T12:25:56Z', site: 'vandenberg' }, ll2).dtSec, 120);
  assert.equal(matchLaunch({ t0: '2026-11-22T12:25:57Z', site: 'vandenberg' }, ll2), null);
  assert.equal(matchLaunch({ t0: '2026-11-22T12:23:56Z', site: 'cape' }, ll2), null);
  assert.equal(matchLaunch({ t0: '2026-11-22T12:30:00Z', site: 'vandenberg' }, ll2, 600).launch, nrol);
  assert.equal(matchLaunch({ id: nrol.id, t0: '2020-01-01T00:00:00Z' }, ll2).launch, nrol);
});

test('mergeLaunches puts samples in place of the same launch; filterLaunches', () => {
  // Samples keep their own source (ll2, gcat) and carry a slug.
  const sample = { ...byName('NROL-136'), sample: 'nrol-136' };
  assert.equal(listSource(sample), 'sample');
  assert.equal(listSource(byName('NROL-136')), 'll2');
  assert.equal(listSource({ source: 'upload', sample: 'x' }), 'upload');
  const old = { ...byName('CSG-3'), id: 'gcat:2019-036', t0: '2019-06-25T06:30:00Z', source: 'gcat', sample: 'stp-2' };
  const all = mergeLaunches(ll2, [sample, old]);
  assert.equal(all.length, ll2.length + 1);
  assert.equal(all.filter((l) => l.name.includes('NROL-136')).length, 1);
  assert.equal(all.find((l) => l.name.includes('NROL-136')).sample, 'nrol-136');
  assert.equal(all.at(-1).sample, 'stp-2'); // newest first
  assert.equal(filterLaunches(all, { site: 'cape' }).every((l) => l.site === 'cape'), true);
  // NG-25, NROL-136, Roman, NROL-179, Crew-12, CSG-3, and the fake sample (a CSG-3 copy).
  assert.equal(filterLaunches(all, { landsOnLand: true }).length, 7);
  assert.equal(filterLaunches(all, { vehicle: 'Falcon Heavy' }).length, 1);
  assert.equal(filterLaunches(all, { from: '2026-11-22', to: '2026-11-22' }).length, 1);
  assert.equal(filterLaunches(all, { source: 'sample' }).length, 2);
});

test('the Explorer address: ?sample, ?launch, #launch round trip', () => {
  const nrol = byName('NROL-136');
  assert.equal(explorerHref(nrol), `?launch=${nrol.id}`);
  assert.equal(explorerHref({ ...nrol, source: 'sample', sample: 'nrol-136' }), '?sample=nrol-136');
  const up = normalizeLaunch({ t0: '2026-03-01T10:00:00Z', site: 'cape', name: 'Mine “quoted” ✓', row: 4 });
  const href = explorerHref(up);
  assert.match(href, /^#launch=[A-Za-z0-9_-]+$/);
  const { row, ...withoutRow } = up; // the address leaves out the row number
  assert.equal(row, 4);
  assert.deepEqual(decodeLaunchHash(href), withoutRow);
  assert.equal(decodeLaunchHash(encodeLaunchHash(nrol)).t0, nrol.t0);
  assert.deepEqual(decodeLaunchHash(`launch=${encodeLaunchHash(nrol)}`), nrol);
  // An uploaded row matched to a known launch opens that launch.
  assert.equal(explorerHref({ ...up, matchedId: nrol.id }, ll2), `?launch=${nrol.id}`);
  assert.throws(() => decodeLaunchHash('#launch=not-base64!'), /cannot be read/);
  assert.throws(() => decodeLaunchHash(''), /no launch/);
});

test('the offline samples read as launches and open as ?sample=', (t) => {
  const dir = path.join(here, '../docs/app/data/samples');
  if (!fs.existsSync(path.join(dir, 'index.json'))) return t.skip('no samples yet');
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  for (const s of index.samples) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, s.slug, 'launch.json'), 'utf8'));
    const l = normalizeLaunch({ ...raw, sample: s.slug });
    assert.equal(l.sample, s.slug);
    assert.equal(l.site, s.site, s.slug);
    assert.match(l.pad.name, /^S?LC-/, s.slug);
    assert.equal(l.padAssumed, undefined, s.slug);
    assert.equal(listSource(l), 'sample');
    assert.equal(explorerHref(l), `?sample=${s.slug}`);
  }
});
