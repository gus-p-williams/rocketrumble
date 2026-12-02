// Frequencies in a record (ground motion or air pressure): a small FFT, the amplitude spectrum and the
// spectrogram (short-time FFT). Pure functions on plain arrays, no browser APIs,
// so they run in node --test. NaN marks a missing sample, as everywhere in lib/.
//
// The big idea (Fourier): any wiggle can be built by adding sine waves of
// different frequencies. The FFT finds how much of each frequency is in a
// record. A spectrogram does that again and again in short, overlapping
// windows, so you can see the notes change with time: the rocket's rumble and a sonic
// boom arrive as bright columns, and a far-away launch is a low rumble because its high
// notes faded on the way.

/** Smallest power of 2 that is >= n (the FFT below needs a power-of-2 length). */
export function nextPow2(n) {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/**
 * Hann window: a smooth bump, 0 at both ends and 1 in the middle. Multiplying a
 * piece of record by it fades the ends to zero, so the FFT doesn't "hear" the
 * sudden start and stop of the piece as extra high notes (spectral leakage).
 * @param {number} n length
 * @returns {Float64Array}
 */
export function hann(n) {
  const w = new Float64Array(n);
  if (n === 1) { w[0] = 1; return w; }
  for (let i = 0; i < n; i++) w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
  return w;
}

/**
 * Fast Fourier Transform, in place (radix-2, iterative Cooley-Tukey).
 *
 * Input: a complex signal as two arrays, real parts `re` and imaginary parts
 * `im` (all zeros for a seismogram). Output, in the same arrays: X[k] for
 * k = 0..n-1, where X[k] says how much of the frequency k / n cycles per
 * sample is in the signal:  X[k] = sum over t of x[t] * e^(-2*pi*i*k*t/n).
 *
 * Doing that sum directly takes n*n steps. The FFT gets the same answer in
 * about n*log2(n) steps by splitting the problem in half again and again
 * (even samples, odd samples), solving the halves and combining them with
 * "butterflies". For n = 1024 that is ~10 000 steps instead of ~1 000 000.
 * @param {Float64Array} re real parts (length a power of 2)
 * @param {Float64Array} im imaginary parts (same length)
 */
export function fft(re, im) {
  const n = re.length;
  if (im.length !== n) throw new Error('fft: re and im must have the same length');
  if (n === 0 || (n & (n - 1)) !== 0) throw new Error(`fft: length ${n} is not a power of 2`);

  // 1. Put the samples in "bit-reversed" order (for n = 8, index 1 = 001
  //    swaps with 4 = 100). After this, each pair of neighbours is one
  //    2-point FFT waiting to be done, and so on up the levels.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit; // add 1 to j, counting with the bits reversed
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }

  // 2. Combine small FFTs into bigger ones: size 2, 4, 8, ... n. In each block,
  //    the top half (a) and bottom half (b) become a + w*b and a - w*b, where
  //    w = e^(-2*pi*i*j/size) is a "twiddle factor" (a point on the unit circle).
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    const angleStep = (-2 * Math.PI) / size;
    for (let j = 0; j < half; j++) {
      const wr = Math.cos(angleStep * j);
      const wi = Math.sin(angleStep * j);
      for (let start = 0; start < n; start += size) {
        const a = start + j;
        const b = a + half;
        const tr = wr * re[b] - wi * im[b]; // w * x[b], complex multiply
        const ti = wr * im[b] + wi * re[b];
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
}

/**
 * Decibels: 10 * log10(power). Every 10 dB is 10 times more power, so a
 * colour scale in dB can show quiet noise and a loud launch on one picture.
 * `tiny` keeps log10(0) from being -Infinity.
 * @param {number} power
 * @param {number} [tiny=1e-20]
 */
export function toDb(power, tiny = 1e-20) {
  return 10 * Math.log10(power + tiny);
}

/** Mean of the non-NaN values in data[i0..i1), and how many there were. */
function meanOfGood(data, i0, i1) {
  let sum = 0;
  let count = 0;
  for (let i = i0; i < i1; i++) {
    const v = data[i];
    if (!Number.isNaN(v)) { sum += v; count++; }
  }
  return { mean: count ? sum / count : 0, count };
}

/**
 * Amplitude spectrum of a whole record: how big each frequency is.
 *
 * Steps: remove the mean, fade the ends with a Hann window, pad with zeros to
 * a power of 2, FFT, keep the positive frequencies (0 up to the Nyquist
 * frequency, sampleRate / 2; the negative ones are a mirror image).
 *
 * Scaled so that a steady sine wave of amplitude A shows a peak of about A
 * (up to ~15% lower when its frequency falls between two bins).
 *
 * Missing samples (NaN): if at most `maxGapFraction` (10%) of the record is
 * missing, the gaps are set to zero after the mean is removed, so they add no
 * notes of their own, only make the peaks a little smaller. If more is
 * missing, the spectrum would mostly describe the gaps, so this throws an Error
 * instead; the caller should show a message (or use stft, which skips gappy
 * windows).
 * @param {ArrayLike<number>} data
 * @param {number} sampleRate samples per second
 * @param {{taper?: 'hann'|'none', maxGapFraction?: number}} [opt]
 * @returns {{freqs: Float64Array, amp: Float64Array, df: number, nfft: number, gapFraction: number}}
 */
export function amplitudeSpectrum(data, sampleRate, opt = {}) {
  const { taper = 'hann', maxGapFraction = 0.1 } = opt;
  const n = data.length;
  if (n < 2) throw new Error('amplitudeSpectrum: need at least 2 samples');
  const { mean, count } = meanOfGood(data, 0, n);
  const gapFraction = 1 - count / n;
  if (gapFraction > maxGapFraction) {
    throw new Error(`Too much of this record is missing (${Math.round(gapFraction * 100)}%) for a spectrum`);
  }
  const nfft = nextPow2(n);
  const re = new Float64Array(nfft); // zero-padded beyond n
  const im = new Float64Array(nfft);
  const w = taper === 'hann' ? hann(n) : new Float64Array(n).fill(1);
  let wSum = 0;
  for (let i = 0; i < n; i++) {
    const v = data[i];
    re[i] = Number.isNaN(v) ? 0 : (v - mean) * w[i];
    wSum += w[i];
  }
  fft(re, im);
  const nF = nfft / 2 + 1;
  const df = sampleRate / nfft;
  const freqs = new Float64Array(nF);
  const amp = new Float64Array(nF);
  for (let k = 0; k < nF; k++) {
    freqs[k] = k * df;
    // x2 because the energy is shared with the mirror-image negative frequency;
    // 0 Hz and the Nyquist frequency have no mirror twin.
    const twoSided = k === 0 || k === nfft / 2 ? 1 : 2;
    amp[k] = (twoSided * Math.hypot(re[k], im[k])) / wSum;
  }
  return { freqs, amp, df, nfft, gapFraction };
}

/**
 * Default spectrogram settings, by length of record.
 *
 * - `short`: up to 10 minutes, e.g. a minute around a sonic boom at 100
 *   samples/s. 2.56 s windows (256 samples) give 0.39 Hz frequency steps, and
 *   75% overlap (a new column every 0.64 s) makes the picture smooth. Up to 25 Hz:
 *   above that, launches far from the sensor are mostly below the noise.
 * - `long`: a whole launch window (about 25 to 30 minutes). 10.24 s windows
 *   (1024 samples at 100 samples/s) give 0.1 Hz steps, fine enough for the
 *   0.1-1 Hz notes of infrasound, and a column every 2.56 s still gives ~600
 *   columns for 26 minutes. From 0.1 Hz (below that, wind and ocean noise) to 25 Hz.
 */
export const STFT_PRESETS = Object.freeze({
  short: Object.freeze({ windowSec: 2.56, overlap: 0.75, fMin: 0, fMax: 25 }),
  long: Object.freeze({ windowSec: 10.24, overlap: 0.75, fMin: 0.1, fMax: 25 }),
});

/**
 * The preset that suits a record: `long` for records longer than 10 minutes,
 * `short` otherwise. fMax never goes above the Nyquist frequency.
 * @param {number} sampleRate
 * @param {number} durationSec
 */
export function suggestStft(sampleRate, durationSec) {
  const p = durationSec > 600 ? STFT_PRESETS.long : STFT_PRESETS.short;
  return { ...p, fMax: Math.min(p.fMax, sampleRate / 2) };
}

/**
 * stft()'s window length, FFT length and frequency step (Hz) for these settings.
 * @param {number} sampleRate
 * @param {{nfft?: number, windowSec?: number}} [opt] as for stft()
 */
export function stftSize(sampleRate, opt = {}) {
  const { windowSec = STFT_PRESETS.short.windowSec } = opt;
  const nwin = Math.max(2, Math.round(opt.nfft ?? windowSec * sampleRate));
  const nfft = nextPow2(nwin);
  return { nwin, nfft, df: sampleRate / nfft };
}

/**
 * An fMin for stft() that makes the spectrogram reach down to f Hz: the frequency step
 * at or just below f, never 0 Hz (the record's mean). Use it when a band edge at f will be
 * drawn on the picture: stft() keeps only steps at or above fMin, so with fMin = f the
 * picture can stop a step above f (fMin 0.02 Hz with steps of 0.0195 Hz starts at 0.039 Hz).
 * @param {number} f Hz
 * @param {number} sampleRate
 * @param {{nfft?: number, windowSec?: number}} [opt] as for stft()
 */
export function fMinReaching(f, sampleRate, opt = {}) {
  const { df } = stftSize(sampleRate, opt);
  return Math.max(1, Math.floor(f / df + 1e-9)) * df;
}

/**
 * Spectrogram (short-time FFT): the record is cut into overlapping windows;
 * each window gets its own power spectrum, one column of the picture.
 *
 * Window length: `nfft` samples if given, else `windowSec` (default 2.56 s;
 * see STFT_PRESETS). If that is not a power of 2, the window is zero-padded up
 * to one. Step between windows: `hop` samples if given, else
 * window length x (1 - overlap) (overlap default 0.75).
 *
 * Each window has its own mean removed and a Hann taper. Power is a one-sided
 * power spectral density (units² per Hz, e.g. counts²/Hz), so a steady noise
 * level reads the same whatever the window length. Returned in dB (toDb).
 * A window with any missing sample gives a column of NaN ("no data").
 *
 * @param {ArrayLike<number>} data
 * @param {number} sampleRate
 * @param {{nfft?: number, windowSec?: number, hop?: number, overlap?: number,
 *   fMin?: number, fMax?: number}} [opt] fMin/fMax keep only that band (Hz)
 * @returns {{nT: number, nF: number, times: Float64Array, freqs: Float64Array,
 *   power: Float32Array, dbMin: number, dbMax: number, nwin: number, nfft: number,
 *   hop: number, df: number, sampleRate: number}}
 *   times: seconds from data[0] to each window's centre; power: dB, row t (time)
 *   holds nF values, so power[t * nF + f] is time t, frequency freqs[f].
 */
export function stft(data, sampleRate, opt = {}) {
  const { overlap = 0.75 } = opt;
  const { nwin, nfft, df } = stftSize(sampleRate, opt);
  const hop = Math.max(1, Math.round(opt.hop ?? nwin * (1 - overlap)));
  const kMin = Math.max(0, Math.ceil((opt.fMin ?? 0) / df - 1e-9));
  const kMax = Math.min(nfft / 2, Math.floor((opt.fMax ?? sampleRate / 2) / df + 1e-9));
  const nF = Math.max(0, kMax - kMin + 1);
  const nT = data.length >= nwin ? Math.floor((data.length - nwin) / hop) + 1 : 0;

  const times = new Float64Array(nT);
  const freqs = new Float64Array(nF);
  for (let f = 0; f < nF; f++) freqs[f] = (kMin + f) * df;
  const power = new Float32Array(nT * nF);

  const w = hann(nwin);
  let w2 = 0;
  for (let i = 0; i < nwin; i++) w2 += w[i] * w[i];
  const scale = 1 / (sampleRate * w2); // turns |X|^2 into power per Hz
  const re = new Float64Array(nfft);
  const im = new Float64Array(nfft);
  let dbMin = Infinity;
  let dbMax = -Infinity;

  for (let t = 0; t < nT; t++) {
    const s = t * hop;
    times[t] = (s + (nwin - 1) / 2) / sampleRate; // centre of the window
    const { mean, count } = meanOfGood(data, s, s + nwin);
    if (count < nwin) { power.fill(NaN, t * nF, (t + 1) * nF); continue; } // a gap: no data
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < nwin; i++) re[i] = (data[s + i] - mean) * w[i];
    fft(re, im);
    for (let f = 0; f < nF; f++) {
      const k = kMin + f;
      const twoSided = k === 0 || k === nfft / 2 ? 1 : 2;
      const db = toDb(twoSided * scale * (re[k] * re[k] + im[k] * im[k]));
      power[t * nF + f] = db;
      if (db < dbMin) dbMin = db;
      if (db > dbMax) dbMax = db;
    }
  }
  if (dbMin === Infinity) { dbMin = NaN; dbMax = NaN; }
  return { nT, nF, times, freqs, power, dbMin, dbMax, nwin, nfft, hop, df, sampleRate };
}

/**
 * A colour range for showing a spectrogram: from a low percentile of the dB
 * values (so a few near-silent pixels don't stretch the scale) up to the
 * loudest pixel, but never more than `maxRangeDb` deep. NaN values are skipped.
 * @param {ArrayLike<number>} db e.g. stft(...).power
 * @param {{lowPercentile?: number, maxRangeDb?: number}} [opt]
 * @returns {{lo: number, hi: number}} NaN if there are no values
 */
export function dbRange(db, opt = {}) {
  const { lowPercentile = 5, maxRangeDb = 80 } = opt;
  const vals = [];
  for (let i = 0; i < db.length; i++) if (Number.isFinite(db[i])) vals.push(db[i]);
  if (!vals.length) return { lo: NaN, hi: NaN };
  vals.sort((a, b) => a - b);
  const hi = vals[vals.length - 1];
  const p = vals[Math.min(vals.length - 1, Math.floor((lowPercentile / 100) * vals.length))];
  const lo = Math.max(p, hi - maxRangeDb);
  return { lo: lo < hi ? lo : hi - 1, hi };
}

// --- Color scale: one range for a whole day, and the color bar's ticks ---

/**
 * The unit of a spectrogram's colors for a record in `unit`: power per hertz in decibels
 * relative to one unit squared per hertz. 'Pa' -> 'dB re 1 Pa²/Hz', 'm/s' -> 'dB re 1
 * (m/s)²/Hz', anything else (counts) -> 'dB re 1 count²/Hz'.
 * @param {string|null} unit
 */
export function psdUnitLabel(unit) {
  if (unit === 'Pa') return 'dB re 1 Pa²/Hz';
  if (unit === 'm/s') return 'dB re 1 (m/s)²/Hz';
  return 'dB re 1 count²/Hz';
}

/**
 * Tick values for a color bar from lo to hi dB: about `target` round numbers (steps of 1, 2,
 * 5 or 10 times a power of ten) inside the range. Empty when the range is not usable.
 * @param {number} lo
 * @param {number} hi
 * @param {number} [target=5]
 * @returns {number[]}
 */
export function colorBarTicks(lo, hi, target = 5) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return [];
  const raw = (hi - lo) / Math.max(1, target);
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  const step = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9 * step; v += step) {
    out.push(Number(v.toPrecision(12)) + 0); // + 0 turns -0 into 0
  }
  return out;
}

const HIST_LO = -500; // dB; values outside [HIST_LO, HIST_HI) are counted in the end bins
const HIST_HI = 300;
const HIST_STEP = 0.1;

/**
 * One color range for a whole record (a day): the "same color scale all day" setting, so a
 * spectrogram of any part of the day, drawn with the same settings, keeps the meaning of its
 * colors. Compare dbRange, which scales one picture to itself.
 *
 * The record is cut into windows that do not overlap (one FFT per window: a day at 100
 * samples/s and 512-sample windows is about 17 000 FFTs), in pieces of `chunkSec` so the
 * whole spectrogram is never held at once. Every window's power spectrum (dB, as in stft:
 * same nfft, fMin and fMax as the pictures that will use the range) goes into a histogram of
 * 0.1 dB steps. The bottom is the `lowPercentile` of all those values; the top is the loudest
 * level reached in at least `topWindows` windows (default 3: each window's loudest pixel,
 * the third highest of those), so a single spike or glitch, which fills one or two windows,
 * cannot set the scale for the whole day, while a launch or an earthquake, which lasts for
 * many windows, does. The two are at most `maxRangeDb` apart. Windows with a gap are skipped
 * (as stft does).
 * @param {ArrayLike<number>} data the whole record (e.g. 24 h)
 * @param {number} sampleRate
 * @param {{nfft?: number, windowSec?: number, fMin?: number, fMax?: number,
 *   lowPercentile?: number, topWindows?: number, maxRangeDb?: number, chunkSec?: number}} [opt]
 * @returns {{lo: number, hi: number, windows: number}} lo and hi NaN when no window is whole
 */
export function dayDbRange(data, sampleRate, opt = {}) {
  const { lowPercentile = 20, topWindows = 3, maxRangeDb = 60, chunkSec = 3600 } = opt;
  const { nwin } = stftSize(sampleRate, opt);
  const sOpt = { nfft: opt.nfft, windowSec: opt.windowSec, fMin: opt.fMin, fMax: opt.fMax, hop: nwin };
  const chunk = nwin * Math.max(1, Math.floor((chunkSec * sampleRate) / nwin));
  const nBins = Math.round((HIST_HI - HIST_LO) / HIST_STEP);
  const hist = new Float64Array(nBins);
  const loudest = [];   // each whole window's loudest pixel
  let total = 0;
  let windows = 0;
  const slice = (a, b) => (typeof data.subarray === 'function' ? data.subarray(a, b) : Array.prototype.slice.call(data, a, b));
  for (let i0 = 0; i0 + nwin <= data.length; i0 += chunk) {
    const s = stft(slice(i0, Math.min(data.length, i0 + chunk)), sampleRate, sOpt);
    for (let t = 0; t < s.nT; t++) {
      if (!Number.isFinite(s.power[t * s.nF])) continue; // a window with a gap
      windows++;
      let top = -Infinity;
      for (let f = 0; f < s.nF; f++) {
        const v = s.power[t * s.nF + f];
        if (!Number.isFinite(v)) continue;
        if (v > top) top = v;
        const k = Math.min(nBins - 1, Math.max(0, Math.floor((v - HIST_LO) / HIST_STEP)));
        hist[k]++;
        total++;
      }
      if (top > -Infinity) loudest.push(top);
    }
  }
  if (!total) return { lo: NaN, hi: NaN, windows: 0 };
  const at = (pct) => {
    const want = Math.min(total - 1, Math.floor((pct / 100) * total));
    let c = 0;
    for (let k = 0; k < nBins; k++) {
      c += hist[k];
      if (c > want) return HIST_LO + (k + 0.5) * HIST_STEP;
    }
    return HIST_HI;
  };
  loudest.sort((a, b) => b - a);
  const hi = loudest[Math.min(loudest.length, Math.max(1, topWindows)) - 1];
  const lo = Math.max(at(lowPercentile), hi - maxRangeDb);
  return { lo: lo < hi ? lo : hi - 1, hi, windows };
}
