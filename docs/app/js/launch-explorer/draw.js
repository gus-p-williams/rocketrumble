// Small drawing helpers shared by the Launch Explorer's canvases: theme colors (CSS
// variables, so light and dark both work), sharp canvases on high-density screens, time
// ticks, amplitude labels, and the spectrogram's color scale and color bar. The Station Day
// Viewer uses them too (day-viewer/zoom-view.js), so a change here touches both apps.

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

/**
 * A number or text for display with the true minus sign (U+2212): -5 -> '−5'. Displayed text
 * only; CSV and JSON exports and addresses keep the ASCII '-'.
 * @param {number|string} v
 */
export function uminus(v) {
  return String(v).replace(/-/g, '−');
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
  const round = (x) => uminus(String(Number(x.toPrecision(digits))));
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

/** Space to keep right of a spectrogram for drawColorBar (CSS px): the bar, ticks and labels. */
export const COLOR_BAR_SPACE = 52;

/**
 * A vertical color bar for a spectrogram: the color scale from lo (bottom) to hi (top) dB,
 * with round-number ticks on its right and "dB" above it. The full unit (psdUnitLabel in
 * lib/spectral.js) and whether the scale belongs to this view or to the whole day go in a
 * caption beside the plot (HTML), where there is room for words.
 * @param {CanvasRenderingContext2D} ctx in CSS pixels (setupCanvas)
 * @param {{x:number, y:number, h:number, w?:number}} r the bar: left, top, height, width (default 10)
 * @param {{lo:number, hi:number, ticks?:number[], title?:string}} scale ticks: colorBarTicks(lo, hi)
 */
export function drawColorBar(ctx, r, { lo, hi, ticks = [], title = 'dB' }) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo || r.h < 8) return;
  const c = colors();
  const w = r.w ?? 10;
  const n = Math.max(2, Math.round(r.h));
  for (let i = 0; i < n; i++) {
    const [R, G, B] = heat(1 - i / (n - 1));
    ctx.fillStyle = `rgb(${R},${G},${B})`;
    ctx.fillRect(r.x, r.y + (i * r.h) / n, w, r.h / n + 0.5);
  }
  ctx.strokeStyle = c.muted;
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, w - 1, r.h - 1);
  ctx.fillStyle = c.muted;
  ctx.font = '10px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (const v of ticks) {
    if (v < lo || v > hi) continue;
    const y = r.y + (1 - (v - lo) / (hi - lo)) * r.h;
    ctx.beginPath();
    ctx.moveTo(r.x + w, y);
    ctx.lineTo(r.x + w + 3, y);
    ctx.stroke();
    const label = String(Math.round(v * 10) / 10).replace('-', '−');
    ctx.fillText(label, r.x + w + 5, Math.max(r.y + 4, Math.min(r.y + r.h - 4, y)));
  }
  if (title) {
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'center';
    ctx.fillText(title, r.x + w / 2, r.y - 2);
  }
}
