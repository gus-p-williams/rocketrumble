// The Launch List's pure pieces (docs/app/js/launch-list/list-state.js): its filters in the
// page address, the vehicle menu, each launch's station-day link (the bundled sample day when
// there is one, R3 A-08 / R4 P-01) and the age of the built list in the status line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FILTER_SPEC, filtersOf, vehicleOptions, dayLink, fetchedText } from '../docs/app/js/launch-list/list-state.js';
import { readState, writeState } from '../docs/app/js/lib/url-state.js';
import { filterLaunches } from '../docs/app/js/lib/launch.js';

const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), 'utf8'));
const DAY_SAMPLES = readJson('../docs/app/data/day-samples/index.json').samples;
const PAGE = fs.readFileSync(new URL('../docs/app/launch-list/index.html', import.meta.url), 'utf8');

const DEFAULTS = { site: '', vehicle: '', from: '', to: '', source: '', land: false };
const launch = (t0, site, extra = {}) => ({ id: t0, name: `x ${t0}`, t0, site, pad: { name: 'SLC-4E' }, landings: [], source: 'll2', ...extra });

// --- the filters in the address --------------------------------------------------------------

test('filters: a plain address is the plain list, and the plain list a plain address', () => {
  assert.deepEqual(readState('', FILTER_SPEC), DEFAULTS);
  assert.equal(writeState('', FILTER_SPEC, DEFAULTS), '');
  // Show all keeps the other parameters (embed in a docs page)
  assert.equal(writeState('?embed&site=cape&land=1', FILTER_SPEC, DEFAULTS), '?embed=');
});

test('filters: every filter written and read back', () => {
  const st = { site: 'vandenberg', vehicle: 'Falcon 9 Block 5', from: '2026-06-01', to: '2026-10-31', source: 'sample', land: true };
  const q = writeState('', FILTER_SPEC, st);
  assert.equal(q, '?site=vandenberg&vehicle=Falcon+9+Block+5&from=2026-06-01&to=2026-10-31&source=sample&land=1');
  assert.deepEqual(readState(q, FILTER_SPEC), st);
});

test('filters: unreadable values give the default, never an error', () => {
  const st = readState('?site=mars&from=2026-13-40&to=yesterday&source=gcat&land=maybe&vehicle=' + 'x'.repeat(200), FILTER_SPEC);
  assert.deepEqual(st, DEFAULTS);
});

test('filters: the page\'s site and source menus offer exactly the values the address takes', () => {
  const options = (id) => {
    const sel = PAGE.match(new RegExp(`<select id="${id}">([\\s\\S]*?)</select>`));
    assert.ok(sel, `menu ${id} in index.html`);
    return [...sel[1].matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
  };
  assert.deepEqual(options('f-site'), FILTER_SPEC.site.values);
  assert.deepEqual(options('f-source'), FILTER_SPEC.source.values);
});

test('filters: the state becomes filterLaunches\' argument', () => {
  assert.deepEqual(filtersOf(DEFAULTS), {
    site: undefined, vehicle: undefined, from: undefined, to: undefined, source: undefined, landsOnLand: false,
  });
  const rows = [
    launch('2026-10-10T07:39:44Z', 'vandenberg', { vehicle: 'Falcon 9 Block 5', landings: [{ type: 'RTLS', zone: 'LZ-4' }] }),
    launch('2026-10-01T18:32:00Z', 'vandenberg', { vehicle: 'Falcon 9 Block 5', landings: [{ type: 'ASDS', zone: 'OCISLY' }] }),
    launch('2026-08-30T11:26:04Z', 'cape', { vehicle: 'Falcon Heavy' }),
  ];
  assert.equal(filterLaunches(rows, filtersOf(DEFAULTS)).length, 3);
  const st = { ...DEFAULTS, site: 'vandenberg', land: true, from: '2026-10-10', to: '2026-10-10' };
  assert.deepEqual(filterLaunches(rows, filtersOf(st)).map((l) => l.t0), ['2026-10-10T07:39:44Z']);
  assert.deepEqual(filterLaunches(rows, filtersOf({ ...DEFAULTS, vehicle: 'Falcon Heavy' })).map((l) => l.site), ['cape']);
});

// --- the vehicle menu --------------------------------------------------------------------------

test('vehicles: counted and sorted by name; rows without a vehicle left out', () => {
  const rows = [{ vehicle: 'Falcon 9 Block 5' }, { vehicle: 'Falcon Heavy' }, { vehicle: 'Falcon 9 Block 5' }, { vehicle: null }, {}];
  assert.deepEqual(vehicleOptions(rows), [{ value: 'Falcon 9 Block 5', count: 2 }, { value: 'Falcon Heavy', count: 1 }]);
  assert.deepEqual(vehicleOptions(rows, ''), vehicleOptions(rows));
});

test('vehicles: a chosen vehicle no row has stays in the menu with 0 launches', () => {
  // e.g. an address shared from a browser that had an uploaded list
  assert.deepEqual(vehicleOptions([{ vehicle: 'Vulcan VC6L' }], 'Minotaur IV'),
    [{ value: 'Minotaur IV', count: 0 }, { value: 'Vulcan VC6L', count: 1 }]);
  assert.deepEqual(vehicleOptions([], 'Minotaur IV'), [{ value: 'Minotaur IV', count: 0 }]);
});

// --- station-day links -------------------------------------------------------------------------

test('station day: a launch on a bundled sample day opens the sample at liftoff (no live request)', () => {
  const sda = dayLink(launch('2026-10-10T07:39:44Z', 'vandenberg'), DAY_SAMPLES);
  assert.deepEqual(sda, {
    query: '?date=2026-10-10&sample=sda-t1tl-a&t=07:39:44', code: 'CI.LOC..HHZ', label: 'CI.LOC HHZ', sample: 'sda-t1tl-a',
  });
  const roman = dayLink(launch('2026-08-30T11:26:04Z', 'cape'), DAY_SAMPLES);
  assert.deepEqual(roman, {
    query: '?date=2026-08-30&sample=fh-roman&t=11:26:04', code: 'IU.DWPF.32.BDF', label: 'IU.DWPF BDF', sample: 'fh-roman',
  });
});

test('station day: other launches, or no sample list, keep the live link', () => {
  // same station, another day
  assert.deepEqual(dayLink(launch('2026-10-01T18:32:00Z', 'vandenberg'), DAY_SAMPLES), {
    query: '?station=CI.LOC..HHZ&date=2026-10-01&t=18:32:00', code: 'CI.LOC..HHZ', label: 'CI.LOC HHZ', sample: null,
  });
  // a sample's day at the other site's station is not that sample
  assert.equal(dayLink(launch('2026-10-10T20:00:00Z', 'cape'), DAY_SAMPLES).sample, null);
  // the sample index could not be loaded
  assert.equal(dayLink(launch('2026-10-10T07:39:44Z', 'vandenberg'), []).query, '?station=CI.LOC..HHZ&date=2026-10-10&t=07:39:44');
  assert.equal(dayLink(launch('2026-10-10T07:39:44Z', 'vandenberg')).sample, null);
});

test('station day: none when the liftoff time cannot be read', () => {
  assert.equal(dayLink(launch('not a time', 'vandenberg'), DAY_SAMPLES), null);
  assert.equal(dayLink(null, DAY_SAMPLES), null);
});

// --- the list's age in the status line ---------------------------------------------------------

test('fetch date: with its age in UTC calendar days', () => {
  const fetched = '2026-11-30T23:27:48Z';
  assert.equal(fetchedText(fetched, Date.parse('2026-12-02T00:10:00Z')), 'fetched 2026-11-30, 2 days ago');
  assert.equal(fetchedText(fetched, Date.parse('2026-12-01T09:00:00Z')), 'fetched 2026-11-30, 1 day ago');
  assert.equal(fetchedText(fetched, Date.parse('2026-11-30T23:59:00Z')), 'fetched 2026-11-30, today');
  assert.equal(fetchedText(fetched, Date.parse('2026-11-29T12:00:00Z')), 'fetched 2026-11-30'); // clock behind
  assert.equal(fetchedText(null, Date.now()), '');
  assert.equal(fetchedText('soon', Date.now()), '');
});
