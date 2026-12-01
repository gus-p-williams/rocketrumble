// Air-to-ground coupling at one site: how much ground motion a push of air makes, where a
// pressure sensor and a seismometer sit together. Pure functions, tested with node --test.
//
// The method of tools/stage0/coupling.py (planning/stage0-report.md section 8):
// 1. Find the largest pressure swing in a window (the launch or the boom), at time tP.
// 2. Take the largest ground velocity within +-5 s of tP: the same arrival, not some other
//    burst elsewhere in the window.
// 3. The seismic noise just before: the 99.5th percentile of |v| from 65 to 15 s before tP.
// 4. The ground peak counts only if it is at least 3 times that noise. Then the ratio
//    (m/s per Pa) measures the coupling. If not, the seismometer did not clearly feel the air
//    wave, and the ratio is only an upper bound: "below the seismic noise (at most ...)".
// 5. The waveform correlation within the +-5 s (largest |r| over lags up to +-1 s) says how
//    much the ground's shaking looks like the pressure record.
import { peakIn } from './arrivals.js';

export const COUPLING = Object.freeze({
  halfSec: 5, // measure the ground peak within +-5 s of the pressure peak
  noiseSec: Object.freeze([-65, -15]), // noise window before the pressure peak
  noisePercentile: 99.5,
  minSnr: 3, // ground peak / noise needed for a ratio
  maxLagSec: 1, // correlation lags
});

/**
 * The q-th percentile of |x| over data[i0..i1), skipping NaN (linear interpolation between
 * the sorted values, as numpy's default). NaN if there are no values.
 */
export function percentileAbs(data, i0, i1, q) {
  const v = [];
  for (let i = Math.max(0, i0); i < Math.min(data.length, i1); i++) {
    if (!Number.isNaN(data[i])) v.push(Math.abs(data[i]));
  }
  if (!v.length) return NaN;
  v.sort((a, b) => a - b);
  const pos = (q / 100) * (v.length - 1);
  const k = Math.floor(pos);
  return k + 1 < v.length ? v[k] + (pos - k) * (v[k + 1] - v[k]) : v[k];
}

/** Pearson correlation of two equal-length arrays (NaN pairs skipped); NaN if undefined. */
export function correlation(a, b) {
  let n = 0; let sa = 0; let sb = 0;
  for (let i = 0; i < a.length; i++) {
    if (Number.isNaN(a[i]) || Number.isNaN(b[i])) continue;
    n++; sa += a[i]; sb += b[i];
  }
  if (n < 3) return NaN;
  const ma = sa / n; const mb = sb / n;
  let cab = 0; let caa = 0; let cbb = 0;
  for (let i = 0; i < a.length; i++) {
    if (Number.isNaN(a[i]) || Number.isNaN(b[i])) continue;
    const x = a[i] - ma; const y = b[i] - mb;
    cab += x * y; caa += x * x; cbb += y * y;
  }
  return caa > 0 && cbb > 0 ? cab / Math.sqrt(caa * cbb) : NaN;
}

/** Largest |correlation| of a and b shifted against each other by up to maxLag samples. */
export function maxAbsCorrelation(a, b, maxLag) {
  const n = Math.min(a.length, b.length);
  let best = NaN;
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    const x = a.subarray(Math.max(0, lag), n + Math.min(0, lag));
    const y = b.subarray(Math.max(0, -lag), n - Math.max(0, lag));
    if (x.length <= 10) continue;
    const r = Math.abs(correlation(x, y));
    if (Number.isFinite(r) && (Number.isNaN(best) || r > best)) best = r;
  }
  return best;
}

/**
 * Samples of trace at the times of another record's samples (linear interpolation), so two
 * sensors with different sample rates can be correlated.
 * @param {{startMs:number, sampleRate:number, data:ArrayLike<number>}} trace
 * @param {number} startMs time of the first output sample
 * @param {number} sampleRate of the output
 * @param {number} n output length
 */
export function sampleAt(trace, startMs, sampleRate, n) {
  const out = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    const x = ((startMs + (j / sampleRate) * 1000 - trace.startMs) / 1000) * trace.sampleRate;
    const i = Math.floor(x);
    if (i < 0 || i + 1 >= trace.data.length) { out[j] = NaN; continue; }
    const f = x - i;
    out[j] = trace.data[i] * (1 - f) + trace.data[i + 1] * f;
  }
  return out;
}

/**
 * Coupling in one window (s after T0): the pressure peak, the ground peak within +-5 s of it,
 * the ground noise before, and their ratio when the ground peak beats the noise.
 * @param {{startMs:number, sampleRate:number, data:Float32Array}} p pressure, Pa (band-passed)
 * @param {{startMs:number, sampleRate:number, data:Float32Array}} v ground velocity, m/s (same band)
 * @param {number} t0Ms
 * @param {number} fromSec
 * @param {number} toSec
 * @param {Partial<typeof COUPLING>} [opt]
 * @returns {{tSec:number, pPeak:number, vPeak:number, vNoise:number, snr:number,
 *   seen:boolean, ratio:number, cc:number}} ratio = vPeak / pPeak in m/s per Pa: the
 *   coupling when `seen`, otherwise an upper bound. NaN where there is no data.
 */
export function couplingIn(p, v, t0Ms, fromSec, toSec, opt = {}) {
  const o = { ...COUPLING, ...opt };
  const pk = peakIn(p, t0Ms, fromSec, toSec);
  const tSec = pk.tSec;
  if (!(pk.peak > 0) || Number.isNaN(tSec)) {
    return { tSec: NaN, pPeak: NaN, vPeak: NaN, vNoise: NaN, snr: NaN, seen: false, ratio: NaN, cc: NaN };
  }
  const vPeak = peakIn(v, t0Ms, tSec - o.halfSec, tSec + o.halfSec).peak;
  const at = (sec) => Math.round(((t0Ms + sec * 1000 - v.startMs) / 1000) * v.sampleRate);
  const vNoise = percentileAbs(v.data, at(tSec + o.noiseSec[0]), at(tSec + o.noiseSec[1]), o.noisePercentile);
  const snr = vNoise > 0 ? vPeak / vNoise : NaN;
  // Correlation within +-halfSec, the ground record put on the pressure record's samples.
  const i0 = Math.max(0, Math.round(((t0Ms + (tSec - o.halfSec) * 1000 - p.startMs) / 1000) * p.sampleRate));
  const i1 = Math.min(p.data.length, Math.round(((t0Ms + (tSec + o.halfSec) * 1000 - p.startMs) / 1000) * p.sampleRate));
  const pSeg = p.data.subarray(i0, i1);
  const vSeg = sampleAt(v, p.startMs + (i0 / p.sampleRate) * 1000, p.sampleRate, pSeg.length);
  const cc = maxAbsCorrelation(pSeg, vSeg, Math.round(o.maxLagSec * p.sampleRate));
  return { tSec, pPeak: pk.peak, vPeak, vNoise, snr, seen: snr >= o.minSnr, ratio: vPeak / pk.peak, cc };
}
