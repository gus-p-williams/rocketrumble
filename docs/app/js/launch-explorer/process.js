// From a channel's counts to a band-passed record in pascals or m/s.
//
// 1. Divide by the channel's overall sensitivity (a single gain, lib/units.js). The sensors
//    used here are flat from below 0.5 Hz to above 10 Hz, so one number is enough there:
//    tests/response-check.test.js compares the result with full response removal in ObsPy.
// 2. For each gap-free stretch: remove the mean and the trend, taper the ends over 30 s,
//    and band-pass with a 4-pole Butterworth filter run forward in time only (causal), so
//    no energy is smeared to before an arrival. The samples and the live window start a
//    minute before the plot, so the taper and the filter's start-up stay off the plot.
import { filter } from '../../vendor/seisplotjs.js';
import { contiguousRuns, demean, detrend, taper } from '../lib/signal.js';
import { toPhysical } from '../lib/units.js';

/**
 * Counts to physical units with the channel's single gain.
 * @param {{data:Float32Array}} trace
 * @param {object} channel metadata (sensitivity, units)
 * @returns {{data:Float32Array, unit:string, approx:boolean}|null} null if the metadata
 *   cannot give pressure or velocity (for example an accelerometer)
 */
export function physical(trace, channel) {
  return toPhysical(trace.data, channel);
}

/**
 * Band-passed copy of data (NaN gaps stay NaN; each gap-free stretch is filtered alone).
 * @param {Float32Array} data
 * @param {number} sampleRate
 * @param {{lo:number, hi:number}} band Hz; hi is capped at 0.9 x Nyquist
 * @param {{taperSec?:number}} [opt]
 * @returns {Float32Array}
 */
export function bandpass(data, sampleRate, band, { taperSec = 30 } = {}) {
  const out = new Float32Array(data.length).fill(NaN);
  const hi = Math.min(band.hi, 0.9 * sampleRate / 2);
  for (const [a, b] of contiguousRuns(data)) {
    const seg = Float32Array.from(data.subarray(a, b));
    demean(seg);
    detrend(seg);
    if (seg.length > 10 && band.lo < hi) {
      taper(seg, Math.min(0.5, (taperSec * sampleRate) / seg.length));
      filter.createButterworth(4, filter.BAND_PASS, band.lo, hi, 1 / sampleRate).filterInPlace(seg);
    }
    out.set(seg, a);
  }
  return out;
}

/**
 * A trace in physical units, band-passed: {…trace, data, unit, approx}, or null.
 * @param {{net:string, sta:string, loc:string, cha:string, startMs:number,
 *   sampleRate:number, data:Float32Array}} trace counts
 * @param {object} channel metadata
 * @param {{lo:number, hi:number}} band
 */
export function processTrace(trace, channel, band) {
  const phys = physical(trace, channel);
  if (!phys) return null;
  return { ...trace, data: bandpass(phys.data, trace.sampleRate, band), unit: phys.unit, approx: phys.approx };
}
