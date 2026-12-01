// Air-to-ground coupling (docs/app/js/lib/coupling.js), the method of tools/stage0/coupling.py:
// the ground peak within +-5 s of the pressure peak, a ratio only when it beats the seismic
// noise before it by 3, otherwise an upper bound. Checked on made-up records and against
// M1's reference values in planning/stage0-report.md section 8 (SB.CPSLO, boom window).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSample } from './support/samples.js';
import { processTrace } from '../docs/app/js/launch-explorer/process.js';
import { couplingIn, percentileAbs, correlation, maxAbsCorrelation, sampleAt } from '../docs/app/js/lib/coupling.js';
import { landLandings, geometry, phaseWindows } from '../docs/app/js/lib/arrivals.js';
import { EXPLORER } from '../docs/app/js/config.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);

test('percentileAbs matches numpy (linear interpolation), skipping NaN', () => {
  const x = Float32Array.from({ length: 200 }, (_, i) => (i % 2 ? -1 : 1) * (i + 1));
  near(percentileAbs(x, 0, 200, 99.5), 199.005, 1e-3, 'np.percentile(1..200, 99.5)');
  near(percentileAbs(x, 0, 200, 50), 100.5, 1e-9, 'median');
  const g = Float32Array.from([NaN, 3, NaN, -4]);
  assert.equal(percentileAbs(g, 0, 4, 100), 4);
  assert.ok(Number.isNaN(percentileAbs(new Float32Array(3).fill(NaN), 0, 3, 50)));
});

test('correlation and the best lag', () => {
  const a = Float32Array.from({ length: 300 }, (_, i) => Math.sin(i / 7) + 0.3 * Math.sin(i / 2.3));
  near(correlation(a, a), 1, 1e-9, 'self');
  near(correlation(a, a.map((v) => -2 * v)), -1, 1e-9, 'flipped and scaled');
  const shifted = Float32Array.from({ length: 300 }, (_, i) => -0.5 * (Math.sin((i - 4) / 7) + 0.3 * Math.sin((i - 4) / 2.3)));
  assert.ok(maxAbsCorrelation(a, shifted, 2) < 0.97, 'lag 4 not reached with 2');
  near(maxAbsCorrelation(a, shifted, 5), 1, 0.01, 'lag 4 found with 5');
  const tr = { startMs: 1000, sampleRate: 10, data: Float32Array.from([0, 10, 20, 30]) };
  assert.deepEqual([...sampleAt(tr, 1050, 20, 4)], [5, 10, 15, 20]);
});

// A made-up boom: a 0.5 s N-wave in pressure at T0 + 100 s, and the ground following it.
function synthetic({ coupling = 0.4e-6, noise = 0.02e-6, lagSec = 0.1 } = {}) {
  const sr = 100;
  const t0Ms = Date.UTC(2026, 5, 19, 8, 50, 45);
  const n = 200 * sr;
  const nwave = (t) => (t >= 0 && t < 0.5 ? 2 * (1 - 4 * t) : 0); // +2 Pa to -2 Pa
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const p = { startMs: t0Ms, sampleRate: sr, data: Float32Array.from({ length: n }, (_, i) => nwave(i / sr - 100)) };
  const v = { startMs: t0Ms, sampleRate: sr,
    data: Float32Array.from({ length: n }, (_, i) => coupling * nwave(i / sr - 100 - lagSec) + noise * rand()) };
  return { p, v, t0Ms };
}

test('couplingIn: a clear arrival gives the ratio; correlation high', () => {
  const { p, v, t0Ms } = synthetic();
  const c = couplingIn(p, v, t0Ms, 50, 150);
  near(c.tSec, 100, 0.011, 'pressure peak time');
  near(c.pPeak, 2, 1e-6, 'pressure peak');
  near(c.ratio, 0.4e-6, 0.01e-6, 'm/s per Pa');
  assert.ok(c.seen && c.snr > 10, `seen, snr ${c.snr}`);
  assert.ok(c.cc > 0.95, `correlation ${c.cc}`);
});

test('couplingIn: ground peak below 3 x noise is an upper bound, not a ratio', () => {
  const { p, v, t0Ms } = synthetic({ coupling: 0.02e-6, noise: 0.1e-6 });
  const c = couplingIn(p, v, t0Ms, 50, 150);
  assert.equal(c.seen, false);
  assert.ok(c.snr < 3, `snr ${c.snr}`);
  near(c.ratio, c.vPeak / c.pPeak, 1e-15, 'bound = ground peak / pressure peak');
  // A burst elsewhere in the window does not count: only +-5 s around the pressure peak.
  const { p: p2, v: v2 } = synthetic();
  for (let i = 120 * 100; i < 121 * 100; i++) v2.data[i] += 50e-6;
  near(couplingIn(p2, v2, t0Ms, 50, 150).ratio, 0.4e-6, 0.01e-6, 'burst 20 s later ignored');
  // No pressure data in the window: everything NaN.
  assert.ok(Number.isNaN(couplingIn(p, v, t0Ms, 300, 400).ratio));
});

/** The boom window at SB.CPSLO for a sample, and its two records band-passed (zero phase). */
async function cpslo(slug, band) {
  const s = await loadSample(slug);
  const pc = s.channel('SB.CPSLO.00.HDF');
  const vc = s.channel('SB.CPSLO.01.HHZ');
  const lands = landLandings(s.launch, EXPLORER);
  const { dPad, dLz } = geometry(s.launch, pc, lands);
  const [boom] = phaseWindows(dPad, lands, dLz).booms;
  const opt = { zeroPhase: true };
  const p = processTrace(s.byId.get('SB.CPSLO.00.HDF'), pc, band, opt);
  const v = processTrace(s.byId.get('SB.CPSLO.01.HHZ'), vc, band, opt);
  return couplingIn(p, v, s.t0Ms, boom.from, boom.to);
}

// planning/stage0-report.md section 8, tools/stage0/coupling.py (full response removal in
// ObsPy, zero-phase filters): ratio in µm/s per Pa, ground peak / noise, max |correlation|.
const NROL179 = [
  { band: { lo: 0.5, hi: 5 }, ratio: 0.36, snr: 7.2, cc: 0.68 },
  { band: { lo: 1, hi: 10 }, ratio: 0.86, snr: 7.3, cc: 0.45 },
  { band: { lo: 2, hi: 8 }, ratio: 0.95, snr: 5.3, cc: 0.73 },
];
const SDA = [
  { band: { lo: 0.5, hi: 5 }, bound: 0.37 },
  { band: { lo: 1, hi: 10 }, bound: 0.47 },
  { band: { lo: 2, hi: 8 }, bound: 0.49 },
];

test('NROL-179 at SB.CPSLO: the boom couples at 0.36 / 0.86 / 0.95 µm/s per Pa (Stage 0 §8)', async () => {
  for (const ref of NROL179) {
    const c = await cpslo('nrol-179', ref.band);
    const what = `${ref.band.lo}-${ref.band.hi} Hz`;
    near(c.tSec / 60, 10.67, 0.05, `${what}: boom time (min)`);
    assert.ok(c.seen, `${what}: the seismometer sees the boom (snr ${c.snr})`);
    near(c.ratio * 1e6, ref.ratio, 0.05 * ref.ratio, `${what}: µm/s per Pa`);
    near(c.snr, ref.snr, 0.1 * ref.snr, `${what}: ground peak / noise`);
    near(c.cc, ref.cc, 0.05, `${what}: correlation`);
  }
});

test('SDA T1TL-A at SB.CPSLO: the boom is below the seismic noise in every band (Stage 0 §8)', async () => {
  for (const ref of SDA) {
    const c = await cpslo('sda-t1tl-a', ref.band);
    const what = `${ref.band.lo}-${ref.band.hi} Hz`;
    assert.equal(c.seen, false, `${what}: below the noise (snr ${c.snr})`);
    near(c.ratio * 1e6, ref.bound, 0.1 * ref.bound, `${what}: upper bound, µm/s per Pa`);
  }
});
