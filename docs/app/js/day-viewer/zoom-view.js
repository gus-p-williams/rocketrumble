// The Station Day Viewer's zoom panel: a few minutes of the day up close.
//
// Above: the record in the chosen band (the Launch Explorer's band-pass, run forward in time
// only, so nothing is smeared to before an arrival). Below: a spectrogram of the same
// minutes, how loud each frequency is over time. The spectrogram is never band-passed: it
// always shows every frequency, and the trace's band is marked by two dashed lines (the rule
// of the School Shake Viewer in the Shake project, its decision D44). Its frequency axis is
// linear or logarithmic. A color bar on its right gives the colors in dB: scaled to this
// view (the loudest point here is the brightest), or one scale for the whole day, set by
// the page (setDayScale), so two hours can be compared. Launch marks and the reader's own
// marks are vertical lines on both; a cursor follows the sound while it plays.
//
// Pointer: moving over either plot reports the time and the trace's value (and, over the
// spectrogram, the frequency and its level); a click picks that time. Keyboard (R3 A-07):
// both plots take focus; left and right move a time cursor (Shift: bigger steps; Home and
// End: the window's ends), up and down move a frequency cursor on the spectrogram, Enter
// picks the cursor's time as a click does, Escape hides the cursor.
import { minMaxColumns } from '../lib/signal.js';
import { stft, dbRange, colorBarTicks, psdUnitLabel } from '../lib/spectral.js';
import { colors, setupCanvas, fmtAmp, heat, drawColorBar, COLOR_BAR_SPACE } from '../launch-explorer/draw.js';
import { fmtUtc, fmtLocal, tzAbbrev, tzOffsetMin } from '../lib/day-time.js';
import { markTimeText } from '../lib/day-view.js';
import { withMinus } from './day-text.js';

const M = { left: 62, right: COLOR_BAR_SPACE + 8, top: 18, bottom: 32 };
const TICK_STEPS_S = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
const KEY_STEPS_S = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const SPEC_ROWS = 220;

/**
 * Tick times (ms) for a time axis from startMs to endMs: a round step giving about `target`
 * ticks, on whole multiples of the step (so 07:40:00, 07:42:00, ...).
 * @returns {{step:number, ticks:number[]}} step in s
 */
export function timeTicks(startMs, endMs, target = 8) {
  const span = (endMs - startMs) / 1000;
  const step = TICK_STEPS_S.find((s) => span / s <= target) ?? 3600;
  const ticks = [];
  for (let t = Math.ceil(startMs / (step * 1000)) * step * 1000; t <= endMs; t += step * 1000) ticks.push(t);
  return { step, ticks };
}

/**
 * Where a frequency sits on the spectrogram's axis, as a fraction from the bottom (0) to the
 * top (1). Linear: 0 Hz to fHi. Logarithmic: fLo to fHi.
 */
export function freqToFrac(f, { log, fLo, fHi }) {
  if (log) return (Math.log10(Math.max(f, fLo)) - Math.log10(fLo)) / (Math.log10(fHi) - Math.log10(fLo));
  return f / fHi;
}

/** The inverse of freqToFrac. */
export function fracToFreq(u, { log, fLo, fHi }) {
  if (log) return 10 ** (Math.log10(fLo) + u * (Math.log10(fHi) - Math.log10(fLo)));
  return u * fHi;
}

/** ', approx.' after a value when tag is 'approx.' (lib/units.js amplitudeTrust), else nothing. */
const tagged = (text, tag) => (tag && text !== '–' ? `${text}, ${tag}` : text);

/**
 * An amplitude with its unit (counts when the record could not be converted), and the
 * amplitude tag after it ("370 nm/s, approx."; counts are never tagged: nothing was
 * converted). A negative value has a real minus sign ("−1.2 µm/s").
 * @param {number} v
 * @param {string} unit 'Pa', 'm/s' or 'counts'
 * @param {number} [digits=2]
 * @param {string} [tag] '' or 'approx.' (amplitudeTrust(...).tag)
 */
export const fmtValue = (v, unit, digits = 2, tag = '') => withMinus(unit === 'counts'
  ? (Number.isFinite(v) ? `${Number(v.toPrecision(digits))} counts` : '–') : tagged(fmtAmp(v, unit, digits), tag));

/** '1–10 Hz', '0.5–5 Hz'. */
export const bandText = (b) => `${b.lo}–${b.hi} Hz`;

/** A frequency to three digits: '0.0488 Hz', '4.25 Hz', '12.5 Hz'. */
export const fmtHz = (f) => `${Number(f.toPrecision(3))} Hz`;

/** A level in dB with a real minus sign: '−142'. */
const fmtDb = (db) => `${Math.round(db)}`.replace('-', '−');

/**
 * The keyboard cursor's step through a zoom window of spanMs: a round number of seconds
 * (1, 2, 5, 10, 15, 30 s, 1, 2, 5, 10 min), about 1/120 of the window, or 1/12 with Shift.
 * A 10-minute window: 5 s, Shift 1 min.
 * @param {number} spanMs
 * @param {boolean} [big] Shift held
 * @returns {number} ms
 */
export function keyStepMs(spanMs, big = false) {
  const want = spanMs / 1000 / (big ? 12 : 120);
  return (KEY_STEPS_S.find((s) => s >= want) ?? KEY_STEPS_S[KEY_STEPS_S.length - 1]) * 1000;
}

/**
 * Where the time cursor goes for a key: ArrowLeft and ArrowRight one step (keyStepMs; Shift a
 * bigger one), landing on whole multiples of the step; Home and End the window's ends. A
 * cursor not yet placed starts from the window's middle. Null for any other key.
 * @param {string} key KeyboardEvent.key
 * @param {{ms:number|null, startMs:number, endMs:number, shift?:boolean}} at
 * @returns {number|null}
 */
export function keyTime(key, { ms, startMs, endMs, shift = false }) {
  const from = ms ?? (startMs + endMs) / 2;
  const clamp = (t) => Math.max(startMs, Math.min(endMs, t));
  if (key === 'Home') return startMs;
  if (key === 'End') return endMs;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
  const step = keyStepMs(endMs - startMs, shift);
  const dir = key === 'ArrowRight' ? 1 : -1;
  const onGrid = Math.round(from / step) * step;
  // on the grid: the next grid point that way; off it: the first one that way
  const next = Math.abs(onGrid - from) < 1 ? onGrid + dir * step
    : (dir > 0 ? Math.ceil(from / step) : Math.floor(from / step)) * step;
  return clamp(next);
}

/**
 * Where the frequency cursor goes for a key, as a fraction of the axis (freqToFrac): ArrowUp
 * and ArrowDown move it by 1/40 of the axis (Shift: 1/8), within 0 to 1. Null for any other key.
 * @param {string} key
 * @param {number} u the fraction now
 * @param {boolean} [shift]
 * @returns {number|null}
 */
export function keyFreqFrac(key, u, shift = false) {
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return null;
  const step = shift ? 1 / 8 : 1 / 40;
  return Math.max(0, Math.min(1, u + (key === 'ArrowUp' ? step : -step)));
}

/**
 * A spectrogram's level (dB) at a moment and a frequency: the column nearest in time, the two
 * nearest frequency steps blended (as the picture is drawn). NaN outside the spectrogram or
 * in a gap.
 * @param {{nT:number, nF:number, power:ArrayLike<number>, freqs:ArrayLike<number>, df:number,
 *   t0Ms:number, hopMs:number, tFirstMs:number, tLastMs:number}} s the zoom's STFT
 *   (column t is centered at t0Ms + t * hopMs)
 * @param {number} ms
 * @param {number} f Hz
 */
export function stftDbAt(s, ms, f) {
  if (!s || !s.nT || !s.nF || ms < s.tFirstMs || ms > s.tLastMs) return NaN;
  if (f < s.freqs[0] - 1e-9 || f > s.freqs[s.nF - 1] + 1e-9) return NaN;
  const t = Math.max(0, Math.min(s.nT - 1, Math.round((ms - s.t0Ms) / s.hopMs)));
  const kf = Math.max(0, Math.min(s.nF - 1, (f - s.freqs[0]) / s.df));
  const ka = Math.floor(kf);
  const kb = Math.min(s.nF - 1, ka + 1);
  const a = s.power[t * s.nF + ka];
  const b = s.power[t * s.nF + kb];
  return a + (b - a) * (kf - ka);
}

/**
 * The caption under the spectrogram (#zoom-spec-scale): the colors' unit and range, and
 * whether they are scaled to this view or the same all day.
 * @param {{unit:string, tag?:string, lo:number, hi:number, scope:'view'|'day'}} s
 *   unit of the record ('Pa', 'm/s', 'counts'); tag 'approx.' or ''
 */
export function specScaleText({ unit, tag = '', lo, hi, scope }) {
  const u = `${psdUnitLabel(unit)}${tag && unit !== 'counts' ? `, ${tag}` : ''}`;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return `Colors: power per hertz in ${u}.`;
  const range = `${fmtDb(lo)} (dark) to ${fmtDb(hi)} (bright)`;
  return scope === 'day'
    ? `Colors: power per hertz in ${u}, ${range}: the same scale all day, set once from the `
      + 'whole day, so the colors of different hours can be compared.'
    : `Colors: power per hertz in ${u}, ${range}: scaled to this view (its loudest point is `
      + 'the brightest), so the same color can mean a different level in another view.';
}

/**
 * The zoom readout's words for a point (pointer or keyboard cursor): the time in UTC (to a
 * tenth of a second, as a click puts it in "Your marks") and local time, the trace's value,
 * and over the spectrogram the frequency and its level.
 * @param {{ms:number, value:number, freq?:number|null, db?:number}} p
 * @param {{tz:string|null, unit:string, tag?:string}} o
 */
export function readoutText(p, { tz, unit, tag = '' }) {
  const v = Number.isFinite(p.value) ? fmtValue(p.value, unit, 3, tag) : 'no data';
  // local time from the same instant, rounded to the tenth shown: 07:47:36.97 reads
  // 07:47:37.0 UTC (12:47:37 AM PDT), not 12:47:36
  const t = Math.round(p.ms / 100) * 100;
  const utc = `${markTimeText(t)} UTC`;
  let text = `${tz ? `${utc} (${fmtLocal(t, tz)})` : utc} · trace ${v}`;
  if (p.freq != null && Number.isFinite(p.freq)) {
    const level = Number.isFinite(p.db)
      ? `${fmtDb(p.db)} ${psdUnitLabel(unit)}${tag && unit !== 'counts' ? `, ${tag}` : ''}` : 'no data';
    text += ` · at ${fmtHz(p.freq)}: ${level}`;
  }
  return text;
}

/** Day Viewer colors: the shared ones plus the marks (css/day-viewer.css). */
export function dvColors() {
  const s = getComputedStyle(document.documentElement);
  const v = (name, fallback) => s.getPropertyValue(name).trim() || fallback;
  return {
    ...colors(),
    pressure: v('--pressure', '#1d4ed8'),
    t0: v('--dv-t0', '#15803d'),
    sound: v('--dv-sound', '#6b7480'),
    boom: v('--dv-boom', '#c0262d'),
    mark: v('--dv-mark', '#7c3aed'),
    edge: v('--dv-edge', '#ffffff'),
  };
}

export class ZoomView {
  /**
   * @param {HTMLCanvasElement} waveCanvas
   * @param {HTMLCanvasElement} specCanvas
   * @param {object} [opt]
   * @param {(info:{ms:number, value:number, freq:number|null, db:number, keyboard:boolean}|null)=>void} [opt.onPoint]
   *   the pointer moved over a plot, or the keyboard cursor moved (keyboard: true); freq and
   *   db only over the spectrogram; null when the pointer leaves
   * @param {(ms:number, how:{keyboard:boolean})=>void} [opt.onPick] a click on a plot
   *   (keyboard false), or Enter on one (keyboard true)
   * @param {(nfft:number)=>({lo:number, hi:number}|null)} [opt.dayRange] the whole day's color
   *   range for this window length (lib/spectral.js dayDbRange), used while setDayScale(true)
   */
  constructor(waveCanvas, specCanvas, { onPoint = () => {}, onPick = () => {}, dayRange = () => null } = {}) {
    this.wave = waveCanvas;
    this.spec = specCanvas;
    this.onPoint = onPoint;
    this.dayRange = dayRange;
    this.d = null;
    this.s = null; // the spectrogram's numbers (STFT), for this window
    this.img = null; // its picture for the current axis and colors
    this.imgKey = '';
    this.logFreq = false;
    this.dayScale = false;
    this.cursorMs = null; // the sound's cursor
    this.keyMs = null; // the keyboard's time cursor
    this.keyU = null; // the keyboard's frequency cursor, as a fraction of the axis
    this.keyOn = null; // the plot that has the keyboard cursor
    this.flags = [];
    this.marks = [];
    for (const cv of [waveCanvas, specCanvas]) {
      cv.tabIndex = 0;
      cv.addEventListener('mousemove', (e) => {
        const ms = this._timeAt(cv, e);
        if (ms == null) { onPoint(null); return; }
        const freq = cv === specCanvas ? this._freqAt(e) : null;
        onPoint(this._info(ms, freq, false));
      });
      cv.addEventListener('mouseleave', () => onPoint(null));
      cv.addEventListener('click', (e) => {
        const ms = this._timeAt(cv, e);
        if (ms != null) onPick(ms, { keyboard: false });
      });
      cv.addEventListener('keydown', (e) => this._key(cv, e, onPick));
      cv.addEventListener('blur', (e) => {
        // moving between the two plots keeps the cursor; leaving them hides it
        if (e.relatedTarget === waveCanvas || e.relatedTarget === specCanvas) return;
        this._clearKey();
      });
    }
    if (typeof ResizeObserver === 'function') {
      this._ro = new ResizeObserver(() => this.draw());
      this._ro.observe(waveCanvas);
    }
  }

  /**
   * @param {object} d
   * @param {number} d.startMs window start (UTC ms)
   * @param {number} d.endMs window end
   * @param {string|null} d.tz the site's time zone, or null
   * @param {{startMs:number, sampleRate:number, data:Float32Array}} d.filtered the day, band-passed
   * @param {{startMs:number, sampleRate:number, data:Float32Array}} d.raw the day, not band-passed
   * @param {string} d.unit 'Pa', 'm/s' or 'counts'
   * @param {string} [d.tag] 'approx.' when amplitudes are approximate (amplitudeTrust), else ''
   * @param {'pressure'|'seismic'} d.kind
   * @param {{lo:number, hi:number}|null} d.band null: unfiltered
   * @param {string} d.label e.g. "CI.LOC HHZ"
   */
  setData(d) {
    const nfft = stftLength(d.raw.sampleRate, d.band, d.endMs - d.startMs);
    const sameSpec = this.d && this.d.raw === d.raw && this.d.startMs === d.startMs && this.d.endMs === d.endMs
      && this.nfft === nfft;
    this.d = d;
    if (!sameSpec) {
      this.nfft = nfft;
      this.s = computeStft(d.raw, d.startMs, d.endMs, nfft);
      this.img = null;
    }
    if (this.keyMs != null) this.keyMs = Math.max(d.startMs, Math.min(d.endMs, this.keyMs));
    this.draw();
  }

  setFlags(flags) { this.flags = flags ?? []; this.draw(); }
  setMarks(marks) { this.marks = marks ?? []; this.draw(); }
  setLogFreq(on) { this.logFreq = !!on; this.img = null; this.draw(); }
  setCursor(ms) { this.cursorMs = ms; this.draw(); }

  /** One color scale for the whole day (true; from opt.dayRange) or each view its own (false). */
  setDayScale(on) { this.dayScale = !!on; this.img = null; this.draw(); }

  /**
   * The spectrogram's colors now: {lo, hi} in dB and scope 'day' (the whole day's range) or
   * 'view' (this window's own); null when there is no spectrogram.
   * @returns {{lo:number, hi:number, scope:'view'|'day'}|null}
   */
  colorScale() {
    if (!this.s) return null;
    if (this.dayScale) {
      const r = this.dayRange(this.nfft);
      if (r && Number.isFinite(r.lo) && Number.isFinite(r.hi) && r.hi > r.lo) return { lo: r.lo, hi: r.hi, scope: 'day' };
    }
    return { lo: this.s.lo, hi: this.s.hi, scope: 'view' };
  }

  draw() {
    if (!this.d || !this.wave.clientWidth) return;
    this._drawWave();
    this._drawSpec();
  }

  _x(W) {
    const { startMs, endMs } = this.d;
    const x0 = M.left;
    const x1 = W - M.right;
    return { x0, x1, xOf: (ms) => x0 + ((ms - startMs) / (endMs - startMs)) * (x1 - x0) };
  }

  _timeAt(cv, e) {
    if (!this.d) return null;
    const r = cv.getBoundingClientRect();
    const { x0, x1 } = this._x(cv.clientWidth);
    const x = e.clientX - r.left;
    if (x < x0 || x > x1) return null;
    return this.d.startMs + ((x - x0) / (x1 - x0)) * (this.d.endMs - this.d.startMs);
  }

  /** The frequency under the pointer on the spectrogram, or null off its plot. */
  _freqAt(e) {
    if (!this.s) return null;
    const r = this.spec.getBoundingClientRect();
    const y0 = M.top;
    const y1 = this.spec.clientHeight - M.bottom;
    const y = e.clientY - r.top;
    if (y < y0 || y > y1) return null;
    return fracToFreq((y1 - y) / (y1 - y0), this._axis());
  }

  _valueAt(ms) {
    const tr = this.d.filtered;
    const i = Math.round(((ms - tr.startMs) / 1000) * tr.sampleRate);
    return i >= 0 && i < tr.data.length ? tr.data[i] : NaN;
  }

  /** What onPoint reports for a moment (and a frequency on the spectrogram). */
  _info(ms, freq, keyboard) {
    return {
      ms, value: this._valueAt(ms), freq: freq ?? null,
      db: freq != null && this.s ? stftDbAt(this.s, ms, freq) : NaN, keyboard,
    };
  }

  /** Keyboard on a plot: move the cursors, pick the cursor's time, or hide the cursors. */
  _key(cv, e, onPick) {
    if (!this.d || e.altKey || e.ctrlKey || e.metaKey) return;
    const onSpec = cv === this.spec && !!this.s;
    const { startMs, endMs } = this.d;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.keyMs ??= (startMs + endMs) / 2;
      onPick(this.keyMs, { keyboard: true });
      return;
    }
    if (e.key === 'Escape') {
      if (this.keyMs == null) return;
      this._clearKey();
      this.onPoint(null);
      return;
    }
    let ms = keyTime(e.key, { ms: this.keyMs, startMs, endMs, shift: e.shiftKey });
    let u = this.keyU ?? (onSpec ? this._bandFrac() : null);
    if (ms == null) {
      if (!onSpec) return;
      u = keyFreqFrac(e.key, u, e.shiftKey);
      if (u == null) return;
      ms = this.keyMs ?? (startMs + endMs) / 2;
    }
    e.preventDefault();
    this.keyMs = ms;
    this.keyOn = cv;
    if (onSpec) this.keyU = u;
    this.draw();
    this.onPoint(this._info(ms, onSpec ? fracToFreq(this.keyU, this._axis()) : null, true));
  }

  /** The frequency cursor's start: the middle of the trace's band (or of the axis). */
  _bandFrac() {
    const b = this.d.band;
    if (!b || !this.s) return 0.5;
    const axis = this._axis();
    return Math.max(0, Math.min(1, freqToFrac(Math.sqrt(b.lo * Math.min(b.hi, axis.fHi)), axis)));
  }

  _clearKey() {
    if (this.keyMs == null && this.keyOn == null) return;
    this.keyMs = null;
    this.keyU = null;
    this.keyOn = null;
    this.draw();
  }

  /** Vertical lines for the launch marks and the reader's marks (and the play and keyboard cursors). */
  _lines(ctx, xOf, y0, y1, c, labels) {
    const { startMs, endMs } = this.d;
    const inside = (t) => t >= startMs && t <= endMs;
    ctx.lineWidth = 1.2;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    let labelRow = 0;
    for (const f of this.flags) {
      for (const m of f.marks) {
        if (!inside(m.timeMs)) continue;
        const color = c[m.kind] ?? c.line;
        ctx.strokeStyle = color;
        ctx.setLineDash(m.kind === 'sound' ? [5, 4] : m.assumed ? [3, 3] : []);
        vline(ctx, xOf(m.timeMs), y0, y1);
        if (labels) {
          ctx.setLineDash([]);
          ctx.fillStyle = color;
          ctx.textAlign = 'left';
          const text = m.kind === 't0' ? 'T0' : m.kind === 'sound' ? 'sound' : `boom${m.zone ? ` ${m.zone}` : ''}`;
          ctx.fillText(text, xOf(m.timeMs) + 3, 2 + (labelRow++ % 2) * 11);
        }
      }
    }
    ctx.setLineDash([2, 2]);
    for (const mk of this.marks) {
      if (!inside(mk.timeMs)) continue;
      ctx.strokeStyle = c.mark;
      vline(ctx, xOf(mk.timeMs), y0, y1);
      if (labels) {
        ctx.fillStyle = c.mark;
        ctx.textAlign = 'left';
        ctx.fillText(`✎ ${truncate(mk.note, 24)}`, xOf(mk.timeMs) + 3, 2 + (labelRow++ % 2) * 11);
      }
    }
    ctx.setLineDash([]);
    if (this.cursorMs != null && inside(this.cursorMs)) {
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.5;
      vline(ctx, xOf(this.cursorMs), y0, y1);
    }
    if (this.keyMs != null && this.keyOn && inside(this.keyMs)) haloLine(ctx, c, () => vline(ctx, xOf(this.keyMs), y0, y1));
  }

  _drawWave() {
    const cv = this.wave;
    const ctx = setupCanvas(cv);
    const c = dvColors();
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const { x0, x1, xOf } = this._x(W);
    const y0 = M.top;
    const y1 = H - 6;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    const { startMs, endMs, filtered: tr, unit, kind, tag = '' } = this.d;
    const nCols = Math.max(1, Math.round(x1 - x0));
    const iA = ((startMs - tr.startMs) / 1000) * tr.sampleRate;
    const iB = ((endMs - tr.startMs) / 1000) * tr.sampleRate;
    const { min, max } = minMaxColumns(tr.data, Math.round(iA), Math.round(iB), nCols);
    let peak = 0;
    for (let col = 0; col < nCols; col++) {
      if (Number.isFinite(max[col])) peak = Math.max(peak, Math.abs(max[col]), Math.abs(min[col]));
    }
    const ym = (y0 + y1) / 2;
    const k = peak > 0 ? (y1 - y0) / 2 / peak : 0;
    ctx.strokeStyle = c.grid;
    vline(ctx, x0, y0, y1);
    hline(ctx, x0, x1, ym);
    this._lines(ctx, xOf, y0, y1, c, true);
    ctx.strokeStyle = kind === 'pressure' ? c.pressure : c.trace;
    ctx.lineWidth = 1;
    ctx.beginPath();
    let any = false;
    for (let col = 0; col < nCols; col++) {
      if (Number.isNaN(min[col])) continue;
      any = true;
      const x = x0 + col + 0.5;
      ctx.moveTo(x, ym - max[col] * k);
      ctx.lineTo(x, Math.max(ym - min[col] * k, ym - max[col] * k + 1));
    }
    ctx.stroke();
    ctx.fillStyle = c.muted;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    if (any) {
      ctx.fillText(`±${fmtValue(peak, unit)}`, x0 - 4, y0 + 6);
      // the amplitude tag under the peak's value (the margin is too narrow for both on one line)
      if (tag && unit !== 'counts') ctx.fillText(tag, x0 - 4, y0 + 18);
    }
    ctx.fillText('0', x0 - 4, ym);
    if (!any) {
      ctx.textAlign = 'center';
      ctx.fillText('No data in these minutes', (x0 + x1) / 2, ym - 12);
    }
  }

  _axis() {
    const s = this.s;
    // The log axis starts two frequency steps up (the lowest steps hold the record's slow
    // drift), but never above the trace's lower band edge, so that edge is always drawn.
    const lo = this.d.band?.lo;
    const fLo = Math.max(s.df, Math.min(Math.max(0.05, 2 * s.df), lo ? lo * 0.9 : Infinity));
    return { log: this.logFreq, fLo, fHi: s.fHi };
  }

  _drawSpec() {
    const cv = this.spec;
    const ctx = setupCanvas(cv);
    const c = dvColors();
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const { x0, x1, xOf } = this._x(W);
    const y0 = M.top;
    const y1 = H - M.bottom;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.font = '10px system-ui, sans-serif';
    const s = this.s;
    if (!s) {
      ctx.fillStyle = c.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Not enough data for a spectrogram', (x0 + x1) / 2, (y0 + y1) / 2);
      this._timeAxis(ctx, xOf, x0, x1, y1, c);
      return;
    }
    const axis = this._axis();
    const scale = this.colorScale();
    const key = `${axis.log}|${axis.fLo}|${scale.lo}|${scale.hi}`;
    if (!this.img || this.imgKey !== key) {
      this.img = specImage(s, axis, scale);
      this.imgKey = key;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.img, xOf(s.tFirstMs), y0, xOf(s.tLastMs) - xOf(s.tFirstMs), y1 - y0);
    const yOfF = (f) => y1 - freqToFrac(f, axis) * (y1 - y0);
    // frequency axis
    ctx.fillStyle = c.muted;
    ctx.strokeStyle = c.grid;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const f of freqTicks(axis)) {
      const y = yOfF(f);
      ctx.fillText(`${f}`, x0 - 4, y);
      hline(ctx, x0 - 3, x0, y);
    }
    ctx.save();
    ctx.translate(12, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('frequency (Hz)', 0, 0);
    ctx.restore();
    // the trace's band: two dashed edges (nothing dimmed)
    const band = this.d.band;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (band) {
      ctx.strokeStyle = c.edge;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      for (const f of [band.lo, Math.min(band.hi, axis.fHi)]) {
        if (f < (axis.log ? axis.fLo : 0) || f > axis.fHi) continue;
        hline(ctx, x0, x1, yOfF(f));
      }
      ctx.setLineDash([]);
    }
    this._lines(ctx, xOf, y0, y1, c, false);
    // the keyboard's frequency cursor
    if (this.keyOn === cv && this.keyU != null) {
      haloLine(ctx, c, () => hline(ctx, x0, x1, y1 - this.keyU * (y1 - y0)));
    }
    const label = `Trace above: ${band ? bandText(band) : 'unfiltered'} · the spectrogram shows every frequency`;
    ctx.fillStyle = c.text;
    ctx.fillText(label, x0 + 2, 3);
    this._timeAxis(ctx, xOf, x0, x1, y1, c);
    ctx.strokeStyle = c.grid;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1);
    // the color bar, in dB (the unit and the scale's scope are in the caption under the plot)
    drawColorBar(ctx, { x: x1 + 8, y: y0, h: y1 - y0, w: 10 },
      { lo: scale.lo, hi: scale.hi, ticks: colorBarTicks(scale.lo, scale.hi), title: 'dB' });
  }

  _timeAxis(ctx, xOf, x0, x1, y1, c) {
    const { startMs, endMs, tz } = this.d;
    const { step, ticks } = timeTicks(startMs, endMs, Math.max(4, Math.floor((x1 - x0) / 90)));
    ctx.fillStyle = c.muted;
    ctx.strokeStyle = c.grid;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const t of ticks) {
      ctx.beginPath();
      ctx.moveTo(Math.round(xOf(t)) + 0.5, y1);
      ctx.lineTo(Math.round(xOf(t)) + 0.5, y1 + 3);
      ctx.stroke();
      ctx.fillText(fmtUtc(t, { seconds: step < 60 }), xOf(t), y1 + 4);
    }
    let caption = 'time (UTC)';
    if (tz) {
      const off = tzOffsetMin(startMs, tz) / 60;
      caption += ` · local ${tzAbbrev(startMs, tz)} = UTC ${off < 0 ? '−' : '+'} ${Math.abs(off)} h`;
    }
    ctx.fillText(caption, (x0 + x1) / 2, y1 + 17);
  }
}

/**
 * The spectrogram's window length (samples, a power of 2): about 5 s, the Launch Explorer's
 * choice, which resolves 0.2 to 0.4 Hz. A band reaching lower (0.05–1 Hz, the ocean's slow
 * waves) gets a window long enough for frequency steps of at most half its lower edge, so the
 * slow waves show; never more than a quarter of the window shown, so there are several
 * columns.
 * @param {number} sr samples per second
 * @param {{lo:number, hi:number}|null} band
 * @param {number} spanMs the window shown
 */
export function stftLength(sr, band, spanMs) {
  let nfft = sr >= 150 ? 1024 : sr >= 75 ? 512 : sr >= 30 ? 256 : 128;
  if (band && band.lo < 0.5) {
    const want = 2 ** Math.ceil(Math.log2((2 * sr) / band.lo));
    const most = 2 ** Math.floor(Math.log2(Math.max(2, (spanMs / 1000) * sr / 4)));
    nfft = Math.max(nfft, Math.min(want, most));
  }
  return nfft;
}

/**
 * The STFT of the raw record over [startMs, endMs] with nfft-sample windows, or null. Its
 * own color range (lo, hi) scales the picture to this window; a whole-day range for the same
 * nfft (lib/spectral.js dayDbRange, with fMin 0 and fMax the Nyquist frequency, as here)
 * replaces it when the page asks for one scale all day.
 */
function computeStft(raw, startMs, endMs, nfft) {
  const sr = raw.sampleRate;
  const i0 = Math.max(0, Math.round(((startMs - raw.startMs) / 1000) * sr));
  const i1 = Math.min(raw.data.length, Math.round(((endMs - raw.startMs) / 1000) * sr));
  if (i1 - i0 < Math.max(64, nfft)) return null;
  const seg = raw.data.subarray(i0, i1);
  const fHi = sr / 2;
  const s = stft(seg, sr, { nfft, overlap: 0.75, fMin: 0, fMax: fHi });
  if (!s.nT || !s.nF) return null;
  const { lo, hi } = dbRange(s.power, { lowPercentile: 20, maxRangeDb: 60 });
  const segStartMs = raw.startMs + (i0 / sr) * 1000;
  const hopMs = (s.hop / sr) * 1000;
  return {
    ...s, lo, hi, fHi: s.freqs[s.nF - 1],
    t0Ms: segStartMs + s.times[0] * 1000,
    hopMs,
    tFirstMs: segStartMs + s.times[0] * 1000 - hopMs / 2,
    tLastMs: segStartMs + s.times[s.nT - 1] * 1000 + hopMs / 2,
  };
}

/** The spectrogram as a picture (time across, frequency up) for the axis and color range. */
function specImage(s, axis, { lo, hi }) {
  const canvas = document.createElement('canvas');
  canvas.width = s.nT;
  canvas.height = SPEC_ROWS;
  const ctx = canvas.getContext('2d');
  const im = ctx.createImageData(s.nT, SPEC_ROWS);
  for (let r = 0; r < SPEC_ROWS; r++) {
    // Each row at its own frequency, blending the two nearest bins (no blocks on a log axis).
    const f = fracToFreq(1 - r / (SPEC_ROWS - 1), axis);
    const kf = Math.max(0, Math.min(s.nF - 1, (f - s.freqs[0]) / s.df));
    const ka = Math.floor(kf);
    const kb = Math.min(s.nF - 1, ka + 1);
    const w = kf - ka;
    for (let t = 0; t < s.nT; t++) {
      const a = s.power[t * s.nF + ka];
      const b = s.power[t * s.nF + kb];
      const db = a + (b - a) * w;
      const p = (r * s.nT + t) * 4;
      if (!Number.isFinite(db)) { im.data[p + 3] = 0; continue; }
      const [R, G, B] = heat((db - lo) / (hi - lo));
      im.data[p] = R; im.data[p + 1] = G; im.data[p + 2] = B; im.data[p + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  return canvas;
}

/** Frequencies to label on the axis. */
function freqTicks({ log, fLo, fHi }) {
  if (log) return [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].filter((f) => f >= fLo && f <= fHi);
  const step = fHi > 60 ? 20 : fHi > 30 ? 10 : fHi > 12 ? 5 : fHi > 6 ? 2 : 1;
  const out = [];
  for (let f = 0; f <= fHi + 1e-9; f += step) out.push(f);
  return out;
}

const truncate = (s, n) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));

/** The keyboard cursor: a line in the text color on a halo of the background, so it shows on any color. */
function haloLine(ctx, c, stroke) {
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = c.bg;
  ctx.lineWidth = 4;
  stroke();
  ctx.strokeStyle = c.text;
  ctx.lineWidth = 2;
  stroke();
  ctx.restore();
}

function vline(ctx, x, y0, y1) {
  ctx.beginPath();
  ctx.moveTo(Math.round(x) + 0.5, y0);
  ctx.lineTo(Math.round(x) + 0.5, y1);
  ctx.stroke();
}

function hline(ctx, x0, x1, y) {
  if (x1 <= x0) return;
  ctx.beginPath();
  ctx.moveTo(x0, Math.round(y) + 0.5);
  ctx.lineTo(x1, Math.round(y) + 0.5);
  ctx.stroke();
}
