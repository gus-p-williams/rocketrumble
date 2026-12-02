// View settings in the page address (docs/app/js/lib/url-state.js): read with defaults, never
// an error; written without the defaults, other parameters kept in place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readState, writeState, sameState } from '../docs/app/js/lib/url-state.js';

const SPEC = {
  site: { param: 'site', type: 'enum', values: ['', 'vandenberg', 'cape'], def: '' },
  from: { type: 'date', def: '' },
  land: { type: 'bool', def: false },
  rows: { param: 'rows', type: 'int', min: 10, max: 60, def: 30 },
  gain: { type: 'number', def: 1 },
  sta: { type: 'string', pattern: /^[\w.*-]+$/, def: '' },
  shown: { param: 'ch', type: 'list', pattern: /^[\w.-]+$/, def: [] },
};

test('readState: defaults when the address says nothing', () => {
  assert.deepEqual(readState('', SPEC), { site: '', from: '', land: false, rows: 30, gain: 1, sta: '', shown: [] });
  assert.deepEqual(readState(new URLSearchParams(''), SPEC), readState('?', SPEC));
});

test('readState: every type read; unreadable values fall back to the default', () => {
  const s = readState('?site=cape&from=2026-10-01&land=1&rows=15&gain=2.5&sta=CI.LOC..HHZ&ch=CI.LOC..HHZ,SB.CPSLO.00.HDF', SPEC);
  assert.deepEqual(s, { site: 'cape', from: '2026-10-01', land: true, rows: 15, gain: 2.5, sta: 'CI.LOC..HHZ',
    shown: ['CI.LOC..HHZ', 'SB.CPSLO.00.HDF'] });
  const bad = readState('?site=mars&from=2026-13-45&land=maybe&rows=7&gain=abc&sta=<b>&ch=ok,<x>', SPEC);
  assert.deepEqual(bad, readState('', SPEC));
  assert.equal(readState('?rows=15.5', SPEC).rows, 30, 'an int must be whole');
  assert.equal(readState('?land=0', SPEC).land, false);
  assert.equal(readState('?land=true', SPEC).land, true);
  assert.deepEqual(readState('?ch=', SPEC).shown, [], 'an empty list');
});

test('readState: list defaults are copies (changing one does not change the spec)', () => {
  const spec = { shown: { type: 'list', def: ['a'] } };
  const s = readState('', spec);
  s.shown.push('b');
  assert.deepEqual(spec.shown.def, ['a']);
});

test('writeState: defaults left out, other parameters kept where they were', () => {
  assert.equal(writeState('?sample=sda-t1tl-a', SPEC, readState('', SPEC)), '?sample=sda-t1tl-a');
  assert.equal(writeState('?sample=sda-t1tl-a&site=cape', SPEC, { site: '' }), '?sample=sda-t1tl-a', 'back to the default');
  assert.equal(writeState('', SPEC, { site: 'vandenberg', land: true, rows: 60 }), '?site=vandenberg&land=1&rows=60');
  assert.equal(writeState('?launch=abc&embed=1', SPEC, { sta: 'CI.LOC..HHZ', shown: ['a.b', 'c.d'] }),
    '?launch=abc&embed=1&sta=CI.LOC..HHZ&ch=a.b,c.d', 'dots and commas stay readable');
  assert.equal(writeState('?site=cape&rows=15', SPEC, { land: true }), '?site=cape&rows=15&land=1',
    'settings missing from the state keep their address value');
  assert.equal(writeState('', SPEC, {}), '');
});

test('writeState then readState gives the same state', () => {
  const states = [
    { site: 'cape', from: '2026-01-31', land: true, rows: 10, gain: 0.5, sta: 'IU.DWPF.32.BDF', shown: ['x'] },
    { site: '', from: '', land: false, rows: 30, gain: 1, sta: '', shown: [] },
    { site: 'vandenberg', from: '', land: false, rows: 60, gain: 1e-3, sta: 'SB.*', shown: ['a', 'b', 'c'] },
  ];
  for (const st of states) {
    const q = writeState('?sample=x', SPEC, st);
    assert.ok(sameState(readState(q, SPEC), st, SPEC), q);
    assert.ok(q.startsWith('?sample=x'), q);
  }
});

test('sameState compares lists by value', () => {
  assert.ok(sameState({ shown: ['a', 'b'] }, { shown: ['a', 'b'] }, { shown: {} }));
  assert.ok(!sameState({ shown: ['a'] }, { shown: ['a', 'b'] }, { shown: {} }));
  assert.ok(!sameState({ site: 'cape' }, { site: '' }, { site: {} }));
});
