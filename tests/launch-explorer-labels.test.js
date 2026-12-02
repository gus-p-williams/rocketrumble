// Words beside the Launch Explorer's numbers: the "approx." tag (R4 P-03), the CSV's
// calibration column and the spectrogram's color-bar caption (R4 P-04):
// docs/app/js/launch-explorer/labels.js, with lib/units.js amplitudeTrust.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withTag, jointTag, calibrationText, spectrogramCaption, SPEC_SCALE } from '../docs/app/js/launch-explorer/labels.js';
import { amplitudeTrust, SINGLE_GAIN_NOTE } from '../docs/app/js/lib/units.js';
import { dbRange } from '../docs/app/js/lib/spectral.js';

const LIVE = { units: 'M/S', sensitivity: 6.3e8, sensitivityFreq: 1 };

test('withTag and jointTag', () => {
  assert.equal(withTag('3.1 µm/s', 'approx.'), '3.1 µm/s, approx.');
  assert.equal(withTag('3.1 µm/s', ''), '3.1 µm/s');
  assert.equal(withTag('–', 'approx.'), '–', 'no value, no tag');
  assert.equal(jointTag({ tag: '' }, { tag: 'approx.' }), 'approx.', 'a ratio is approximate when either side is');
  assert.equal(jointTag({ tag: '' }, { tag: '' }), '');
});

test('calibrationText: live channels approximate with the notes; a checked response says so', () => {
  const live = calibrationText(amplitudeTrust(LIVE, { lo: 1, hi: 10 }));
  assert.ok(live.startsWith('approx. '));
  assert.ok(live.includes(SINGLE_GAIN_NOTE));
  const geo = calibrationText(amplitudeTrust(LIVE, { lo: 1, hi: 10 }, { note: '2 Hz geophone: weak below 2 Hz' }));
  assert.match(geo, /2 Hz geophone/);
  assert.match(calibrationText({ approx: false, checked: true, notes: [] }), /^checked: /);
  assert.equal(calibrationText(null), '');
});

test('spectrogramCaption: the unit and how the colors are scaled', () => {
  const pa = spectrogramCaption({ unit: 'Pa', lo: -61.6, hi: -12.2 });
  assert.match(pa, /dB re 1 Pa²\/Hz/);
  assert.match(pa, /top \(−12 dB\) is its loudest point/);
  assert.match(pa, new RegExp(`bottom \\(−62 dB\\) the ${SPEC_SCALE.lowPercentile}th percentile`));
  assert.match(pa, new RegExp(`at most ${SPEC_SCALE.maxRangeDb} dB below the top`));
  assert.doesNotMatch(pa, /approx/);
  const ms = spectrogramCaption({ unit: 'm/s', lo: -170, hi: -120, approx: true });
  assert.match(ms, /dB re 1 \(m\/s\)²\/Hz, approx\./);
  assert.match(spectrogramCaption({ unit: 'Pa', lo: NaN, hi: NaN }), /not enough data/);
});

test('SPEC_SCALE: the range dbRange gives with it is at most maxRangeDb deep', () => {
  const db = Float32Array.from({ length: 1000 }, (_, i) => -150 + i * 0.1); // -150 .. -50 dB
  const { lo, hi } = dbRange(db, SPEC_SCALE);
  assert.ok(Math.abs(hi - -50.1) < 1e-3);
  assert.ok(hi - lo <= SPEC_SCALE.maxRangeDb + 1e-9);
});
