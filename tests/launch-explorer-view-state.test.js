// The Launch Explorer's view in the address (R3 A-06) and its day links (R3 A-08):
// docs/app/js/launch-explorer/view-state.js, with lib/url-state.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  viewSpec, showParam, selectionFrom, autoDetailKey, detailParam, dayLinkFor, isChannelKey, NONE,
} from '../docs/app/js/launch-explorer/view-state.js';
import { readState, writeState } from '../docs/app/js/lib/url-state.js';
import { parseDayAddress } from '../docs/app/js/lib/day-view.js';
import { BANDS } from '../docs/app/js/config.js';

const SPEC = viewSpec(BANDS.map((b) => b.id));
const DAY_SAMPLES = JSON.parse(fs.readFileSync(new URL('../docs/app/data/day-samples/index.json', import.meta.url), 'utf8')).samples;
const SAMPLES = JSON.parse(fs.readFileSync(new URL('../docs/app/data/samples/index.json', import.meta.url), 'utf8')).samples;

test('view settings: defaults leave the address as it was; other parameters and the hash part are kept', () => {
  const st = readState('?sample=sda-t1tl-a', SPEC);
  assert.deepEqual(st, { band: 'auto', scale: 'launch', detail: '', show: [] });
  assert.equal(writeState('?sample=sda-t1tl-a', SPEC, st), '?sample=sda-t1tl-a');
  assert.equal(writeState('?launch=abc-123&embed=1', SPEC, st), '?launch=abc-123&embed=1');
  assert.equal(writeState('', SPEC, st), '', 'an uploaded launch (#launch=) keeps a bare query');
});

test('view settings: written and read back', () => {
  const st = { band: '0.5-5', scale: 'own', detail: 'SB.CPSLO..HHZ', show: ['CI.LOC..HHZ', 'SB.CPSLO..HDF'] };
  const q = writeState('?sample=nrol-179', SPEC, st);
  assert.equal(q, '?sample=nrol-179&band=0.5-5&scale=own&detail=SB.CPSLO..HHZ&show=CI.LOC..HHZ,SB.CPSLO..HDF');
  assert.deepEqual(readState(q, SPEC), st);
  assert.equal(new URLSearchParams(q).get('sample'), 'nrol-179');
});

test('view settings: unreadable values fall back to the defaults', () => {
  const st = readState('?sample=x&band=2-20&scale=big&detail=<script>&show=CI.LOC..HHZ,../../etc', SPEC);
  assert.deepEqual(st, { band: 'auto', scale: 'launch', detail: '', show: [] });
  assert.equal(isChannelKey('IU.DWPF.32.BDF'), true);
  assert.equal(isChannelKey('1R.BHP1.00.EHZ'), true);
  assert.equal(isChannelKey('CI.LOC.HHZ'), false, 'three parts are not a channel key');
});

test('showParam: the default selection is left out; nothing shown is written "none"', () => {
  const order = ['CI.GATR..HHZ', 'CI.LOC..HHZ', 'SB.CPSLO..HDF', 'IU.DWPF.10.HHZ'];
  const defaults = ['CI.LOC..HHZ', 'CI.GATR..HHZ'];
  assert.deepEqual(showParam(new Set(['CI.GATR..HHZ', 'CI.LOC..HHZ']), defaults, order), [], 'same set, any order');
  assert.deepEqual(showParam(['SB.CPSLO..HDF', 'CI.LOC..HHZ'], defaults, order), ['CI.LOC..HHZ', 'SB.CPSLO..HDF'], 'table order');
  assert.deepEqual(showParam([], defaults, order), [NONE]);
  assert.deepEqual(showParam(['CI.GATR..HHZ', 'CI.LOC..HHZ', 'XX.GONE..HHZ'], defaults, order), [], 'keys not in the table are left out');
});

test('selectionFrom: defaults, none, or the listed keys that exist', () => {
  const usable = ['CI.GATR..HHZ', 'CI.LOC..HHZ', 'SB.CPSLO..HDF'];
  const defaults = new Set(['CI.LOC..HHZ']);
  assert.deepEqual([...selectionFrom([], defaults, usable)], ['CI.LOC..HHZ']);
  assert.deepEqual([...selectionFrom([NONE], defaults, usable)], []);
  assert.deepEqual([...selectionFrom(['SB.CPSLO..HDF', 'XX.GONE..HHZ'], defaults, usable)], ['SB.CPSLO..HDF']);
  // and round trip through showParam
  for (const sel of [[], ['CI.GATR..HHZ'], ['CI.LOC..HHZ'], usable]) {
    const back = selectionFrom(showParam(sel, defaults, usable), defaults, usable);
    assert.deepEqual([...back].sort(), [...sel].sort());
  }
});

test('autoDetailKey and detailParam: the automatic choice stays out of the address', () => {
  const chans = [
    { key: 'CI.GATR..HHZ', kind: 'seismic' }, { key: 'SB.CPSLO..HDF', kind: 'pressure' }, { key: 'IU.DWPF.32.BDF', kind: 'pressure' },
  ];
  assert.equal(autoDetailKey(chans, ['CI.GATR..HHZ', 'SB.CPSLO..HDF']), 'SB.CPSLO..HDF', 'the nearest shown pressure sensor');
  assert.equal(autoDetailKey(chans, ['CI.GATR..HHZ']), 'CI.GATR..HHZ', 'else the nearest shown sensor');
  assert.equal(autoDetailKey(chans, []), 'CI.GATR..HHZ', 'else the nearest with a record');
  assert.equal(autoDetailKey([], []), null);
  assert.equal(detailParam('SB.CPSLO..HDF', 'SB.CPSLO..HDF'), '');
  assert.equal(detailParam('CI.GATR..HHZ', 'SB.CPSLO..HDF'), 'CI.GATR..HHZ');
  assert.equal(detailParam(null, 'SB.CPSLO..HDF'), '');
});

test('dayLinkFor: a bundled day sample opens offline, at liftoff (R3 A-08)', () => {
  const launch = { t0: SAMPLES.find((s) => s.slug === 'sda-t1tl-a').t0, site: 'vandenberg' };
  const loc = dayLinkFor(launch, { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' }, DAY_SAMPLES);
  assert.equal(loc.sample, 'sda-t1tl-a');
  assert.match(loc.href, /^\.\.\/day-viewer\/\?/);
  assert.match(loc.href, /[?&]sample=sda-t1tl-a(&|$)/);
  const parsed = parseDayAddress(loc.href.slice(loc.href.indexOf('?')));
  assert.equal(parsed.sample, 'sda-t1tl-a');
  assert.equal(parsed.date, '2026-10-10');
  assert.equal(parsed.t, Date.parse('2026-10-10T07:39:44Z'), 'the launch time is kept');

  const roman = { t0: SAMPLES.find((s) => s.slug === 'fh-roman').t0, site: 'cape' };
  const dwpf = dayLinkFor(roman, { net: 'IU', sta: 'DWPF', loc: '32', cha: 'BDF' }, DAY_SAMPLES);
  assert.match(dwpf.href, /[?&]sample=fh-roman(&|$)/);
  // The borehole seismometer at the same station has no day sample: the live day.
  const bhz = dayLinkFor(roman, { net: 'IU', sta: 'DWPF', loc: '10', cha: 'BHZ' }, DAY_SAMPLES);
  assert.equal(bhz.sample, null);
  assert.doesNotMatch(bhz.href, /sample=/);
  assert.match(bhz.href, /station=IU\.DWPF\.10\.BHZ&date=2026-08-30&t=/);
});

test('dayLinkFor: another day, no samples or no time give the live day or nothing', () => {
  const other = { t0: '2026-06-19T08:50:45Z', site: 'vandenberg' };
  const link = dayLinkFor(other, { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' }, DAY_SAMPLES);
  assert.equal(link.sample, null);
  assert.match(link.href, /^\.\.\/day-viewer\/\?station=CI\.LOC\.\.HHZ&date=2026-06-19&t=08:50:45/);
  assert.equal(dayLinkFor(other, { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' }, undefined).sample, null);
  assert.equal(dayLinkFor({ t0: 'not a time' }, { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' }, DAY_SAMPLES), null);
});
