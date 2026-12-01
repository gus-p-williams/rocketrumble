// Small drawing helpers shared by the Launch Explorer's canvases: theme colors (CSS
// variables, so light and dark both work), sharp canvases on high-density screens, time
// ticks, amplitude labels and the spectrogram's color scale.

/** Colors from the page's CSS variables (css/launch-explorer.css), read at draw time. */
export function colors() {
  const s = getComputedStyle(document.documentElement);
  const v = (name, fallback) => s.getPropertyValue(name).trim() || fallback;
  return {
    bg: v('--trace-bg', '#ffffff'),
    text: v('--text', '#111827'),
    muted: v('--muted', '#5b6472'),
    grid: v('--grid', '#e8ebef'),
    trace: v('--trace', '#1f2937'),
    pressure: v('--le-pressure', '#1d63c8'),
    seismic: v('--le-seismic', '#1f2937'),
    accent: v('--le-select', '#b45309'),
    boom: v('--le-boom', '#c0262d'),
    line: v('--le-line', '#9aa3ae'),
    window: v('--le-window', 'rgba(29, 99, 200, 0.08)'),
  };
}

/**
 * Size a canvas's backing store to its CSS size times the device pixel ratio and return a
 * context scaled so that drawing uses CSS pixels.
 * @param {HTMLCanvasElement} cv
 */
export function setupCanvas(cv) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(cv.clientWidth * dpr));
  const h = Math.max(1, Math.round(cv.clientHeight * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Whole minutes to label between -preSec and postSec: every 1, 2 or 5 min. */
export function timeTicks(preSec, postSec) {
  const span = (preSec + postSec) / 60;
  const step = span <= 8 ? 1 : span <= 16 ? 2 : 5;
  const out = [];
  for (let m = Math.ceil(-preSec / 60 / step) * step; m <= postSec / 60; m += step) out.push(m);
  return out;
}

/**
 * An amplitude with a sensible unit: pressure in Pa or mPa, ground velocity in µm/s or nm/s.
 * @param {number} v value in Pa or m/s
 * @param {string} unit 'Pa' or 'm/s'
 */
export function fmtAmp(v, unit, digits = 2) {
  if (!Number.isFinite(v)) return '–';
  const a = Math.abs(v);
  const round = (x) => Number(x.toPrecision(digits));
  if (unit === 'Pa') return a >= 1 || a === 0 ? `${round(v)} Pa` : `${round(v * 1000)} mPa`;
  if (a >= 1e-3) return `${round(v * 1000)} mm/s`;
  if (a >= 1e-6 || a === 0) return `${round(v * 1e6)} µm/s`;
  return `${round(v * 1e9)} nm/s`;
}

/** A number in scientific notation for tables, e.g. 3.1 × 10⁻⁷. */
export function fmtSci(v, digits = 2) {
  if (!Number.isFinite(v) || v === 0) return '–';
  const e = Math.floor(Math.log10(Math.abs(v)));
  const m = v / 10 ** e;
  const sup = String(e).replace(/[-0-9]/g, (ch) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(ch)]);
  return `${Number(m.toPrecision(digits))} × 10${sup}`;
}

// A perceptually even dark-to-bright color scale (close to "magma"), 0 = quiet, 1 = loud.
const STOPS = [
  [0.0, [0, 0, 4]], [0.13, [28, 16, 68]], [0.25, [79, 18, 123]], [0.38, [129, 37, 129]],
  [0.5, [181, 54, 122]], [0.63, [229, 80, 100]], [0.75, [251, 135, 97]],
  [0.88, [254, 194, 135]], [1.0, [252, 253, 191]],
];

/** RGB of the color scale at u (0..1). */
export function heat(u) {
  const x = Math.max(0, Math.min(1, u));
  for (let i = 1; i < STOPS.length; i++) {
    if (x <= STOPS[i][0]) {
      const [xa, ca] = STOPS[i - 1];
      const [xb, cb] = STOPS[i];
      const f = (x - xa) / (xb - xa);
      return ca.map((v, k) => Math.round(v + f * (cb[k] - v)));
    }
  }
  return STOPS[STOPS.length - 1][1];
}
