import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sensitivityInfo, velocitySensitivity, toVelocity, formatVelocity, physicalUnits, toPhysical, formatPressure,
  formatAmplitude, channelKind,
} from '../docs/app/js/lib/units.js';

test('velocity channels divide by the sensitivity', () => {
  const ch = { sensitivity: 4.81e8, sensitivityFreq: 1, units: 'M/S' };
  const v = toVelocity(Float32Array.from([4.81e8, -9.62e2, NaN]), ch);
  assert.equal(v.approx, false);
  assert.ok(Math.abs(v.data[0] - 1) < 1e-6);
  assert.ok(Math.abs(v.data[1] + 2e-6) < 1e-12);
  assert.ok(Number.isNaN(v.data[2]));
});

test('displacement sensitivity becomes velocity sensitivity / (2πf), flagged approximate', () => {
  const ch = { sensitivity: 5.54e9, sensitivityFreq: 5, units: 'm' };
  assert.equal(sensitivityInfo(ch).kind, 'displacement');
  const v = velocitySensitivity(ch);
  assert.equal(v.approx, true);
  assert.ok(Math.abs(v.countsPerMps - 5.54e9 / (2 * Math.PI * 5)) < 1);
  assert.deepEqual(physicalUnits(ch), { kind: 'displacement', unit: 'm', countsPerUnit: 5.54e9, approx: true });
  const p = toPhysical([5.54e9 / (2 * Math.PI * 5)], ch);
  assert.equal(p.unit, 'm/s');
  assert.equal(p.approx, true);
  assert.ok(Math.abs(p.data[0] - 1) < 1e-6);
});

test('accelerometers and missing metadata give no velocity', () => {
  assert.equal(velocitySensitivity({ sensitivity: 4e5, sensitivityFreq: 1, units: 'M/S**2' }), null);
  assert.equal(sensitivityInfo({ units: 'M/S**2', sensitivity: 4e5 }).kind, 'acceleration');
  assert.equal(toVelocity([1, 2], { loc: '01', cha: 'EHZ' }), null);
  assert.equal(velocitySensitivity({ units: 'M/S', sensitivity: 0 }), null);
  assert.equal(toPhysical([1, 2], { units: 'M/S**2', sensitivity: 4e5 }), null);
  assert.equal(toPhysical([1, 2], { units: 'V', sensitivity: 4e5 }), null);
  assert.deepEqual(physicalUnits({ units: 'M/S**2', sensitivity: 4e5 }),
    { kind: 'acceleration', unit: 'm/s²', countsPerUnit: 4e5, approx: false });
  assert.deepEqual(physicalUnits({ units: 'COUNTS', sensitivity: 1 }), { kind: null, unit: null, countsPerUnit: null, approx: false });
  assert.deepEqual(physicalUnits({ units: 'PA' }), { kind: null, unit: null, countsPerUnit: null, approx: false });
});

test('pressure: every spelling of pascals, and hPa/mbar are 100 Pa', () => {
  for (const units of ['PA', 'Pa', 'pa', 'PASCAL', 'PASCALS', 'PASCAL(S)', 'Pascal(s)']) {
    assert.deepEqual(physicalUnits({ units, sensitivity: 12121.7, sensitivityFreq: 0.4 }),
      { kind: 'pressure', unit: 'Pa', countsPerUnit: 12121.7, approx: false }, units);
  }
  for (const units of ['HPA', 'hPa', 'MBAR', 'mbar']) {
    const u = physicalUnits({ units, sensitivity: 4e5, sensitivityFreq: 1 });
    assert.equal(u.kind, 'pressure', units);
    assert.ok(Math.abs(u.countsPerUnit - 4e3) < 1e-9, `${units}: counts per Pa`);
  }
  assert.equal(velocitySensitivity({ units: 'PA', sensitivity: 1e4 }), null, 'pressure is not velocity');
});

test('toPhysical: counts to Pa for pressure, m/s for velocity; NaN stays NaN', () => {
  const pa = toPhysical(Float32Array.from([12121.7, -3636.51, NaN]), { units: 'PA', sensitivity: 12121.7, sensitivityFreq: 0.4 });
  assert.equal(pa.unit, 'Pa');
  assert.equal(pa.approx, false);
  assert.ok(pa.data instanceof Float32Array);
  assert.ok(Math.abs(pa.data[0] - 1) < 1e-6);
  assert.ok(Math.abs(pa.data[1] + 0.3) < 1e-6);
  assert.ok(Number.isNaN(pa.data[2]));
  const hpa = toPhysical([400], { units: 'HPA', sensitivity: 4e5 });
  assert.ok(Math.abs(hpa.data[0] - 0.1) < 1e-7, '400 counts at 4e5 counts/hPa = 0.001 hPa = 0.1 Pa');
  const v = toPhysical([3.15e2], { units: 'M/S', sensitivity: 3.15e8 });
  assert.equal(v.unit, 'm/s');
  assert.ok(Math.abs(v.data[0] - 1e-6) < 1e-12);
});

test('channelKind: D as the second letter, or pressure units, means pressure', () => {
  assert.equal(channelKind({ cha: 'HDF' }), 'pressure');
  assert.equal(channelKind({ cha: 'BDF' }), 'pressure');
  assert.equal(channelKind({ cha: 'HHZ', units: 'M/S' }), 'seismic');
  assert.equal(channelKind({ cha: 'EHZ' }), 'seismic');
  assert.equal(channelKind({ cha: 'XYZ', units: 'Pa' }), 'pressure');
});

test('formatVelocity picks a readable unit', () => {
  assert.equal(formatVelocity(3.2e-6), '3.2 µm/s');
  assert.equal(formatVelocity(-4.56e-9), '−4.6 nm/s', 'the minus sign, not a hyphen');
  assert.equal(formatVelocity(0.012), '12 mm/s');
  assert.equal(formatVelocity(2e-12), '0.002 nm/s');
  assert.equal(formatVelocity(NaN), '–');
});

test('formatPressure: Pa down to 0.1 Pa, then mPa', () => {
  assert.equal(formatPressure(0.31), '0.31 Pa');
  assert.equal(formatPressure(0.012), '12 mPa');
  assert.equal(formatPressure(-0.1), '−0.1 Pa');
  assert.equal(formatPressure(2.345), '2.3 Pa');
  assert.equal(formatPressure(1500), '1.5 kPa');
  assert.equal(formatPressure(3e-5), '30 µPa');
  assert.equal(formatPressure(Infinity), '–');
});

test('formatAmplitude by unit', () => {
  assert.equal(formatAmplitude(0.31, 'Pa'), '0.31 Pa');
  assert.equal(formatAmplitude(3.2e-6, 'm/s'), '3.2 µm/s');
  assert.equal(formatAmplitude(12345, 'counts'), '12000 counts');
  assert.equal(formatAmplitude(NaN, 'counts'), '–');
  assert.equal(formatAmplitude(-12345, 'counts'), '−12000 counts');
});
