// One sensor in detail: its band-passed record above, and a spectrogram of the whole record
// below (how loud each frequency is over time), on the same time axis as the record section.
// Marks: sound from the pad (gray) and the predicted boom (red). A cursor follows the sound
// while it plays. The spectrogram's colors are scaled to this view (labels.js SPEC_SCALE), so
// a color bar in dB sits at its right (R4 P-04); the page writes the caption with the unit.
// Both plots keep the bar's room on the right, so their time axes line up.
import { minMaxColumns } from '../lib/signal.js';
import { stft, dbRange, colorBarTicks } from '../lib/spectral.js';
import { colors, setupCanvas, timeTicks, fmtAmp, heat, drawColorBar, COLOR_BAR_SPACE, uminus } from './draw.js';
import { indexRange } from '../lib/arrivals.js';
import { SPEC_SCALE } from './labels.js';

const M = { left: 56, right: 12 + COLOR_BAR_SPACE, top: 8, bottom: 26 };

export class DetailView {
  constructor(waveCanvas, specCanvas) {
    this.wave = waveCanvas;
    this.spec = specCanvas;
    this.d = null;
    this.img = null; // the spectrogram as an offscreen canvas (time x frequency)
    this.cursorSec = null;
  }

  /**
   * @param {object} d
   * @param {number} d.t0Ms
   * @param {number} d.preSec
   * @param {number} d.postSec
   * @param {string} d.label e.g. "SB.CPSLO HDF, 75 km"
   * @param {string} d.unit 'Pa' or 'm/s'
   * @param {string} d.bandLabel
   * @param {{startMs:number, sampleRate:number, data:Float32Array}} d.filtered band-passed
   * @param {{startMs:number, sampleRate:number, data:Float32Array}} d.raw physical, not filtered
   * @param {number[]} d.soundSec arrival times of sound from the pad (0.34, 0.31, 0.28 km/s)
   * @param {Array<{tSec:number, assumed:boolean}>} d.booms
   * @param {string} [d.tag] 'approx.' when the amplitudes are approximate (units.js amplitudeTrust)
   */
  setData(d) {
    this.d = d;
    this.img = makeSpectrogram(d);
    this.draw();
  }

  setCursor(sec) {
    this.cursorSec = sec;
    this.draw();
  }

  /**
   * The spectrogram's color range in dB (lo, hi) and its frequencies in Hz (fLo, fHi); NaN
   * without a spectrogram.
   */
  get colorRange() {
    const m = this.img;
    return m ? { lo: m.lo, hi: m.hi, fLo: m.fLo, fHi: m.fHi } : { lo: NaN, hi: NaN, fLo: NaN, fHi: NaN };
  }

  draw() {
    if (!this.d) return;
    this._drawWave();
    this._drawSpec();
  }

  _x(W) {
    const { preSec, postSec } = this.d;
    const x0 = M.left;
    const x1 = W - M.right;
    return { x0, x1, xOf: (sec) => x0 + ((sec + preSec) / (preSec + postSec)) * (x1 - x0) };
  }

  _marks(ctx, xOf, y0, y1, c) {
    const dashes = [[], [6, 4], [2, 3]];
    ctx.lineWidth = 1;
    this.d.soundSec.forEach((s, i) => {
      ctx.strokeStyle = c.line;
      ctx.setLineDash(dashes[i % 3]);
      vline(ctx, xOf(s), y0, y1);
    });
    ctx.strokeStyle = c.boom;
    ctx.lineWidth = 1.6;
    for (const b of this.d.booms) {
      ctx.setLineDash(b.assumed ? [3, 2] : []);
      vline(ctx, xOf(b.tSec), y0, y1);
    }
    ctx.setLineDash([]);
    if (this.cursorSec != null) {
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.5;
      vline(ctx, xOf(this.cursorSec), y0, y1);
    }
  }

  _drawWave() {
    const cv = this.wave;
    const ctx = setupCanvas(cv);
    const c = colors();
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const { x0, x1, xOf } = this._x(W);
    const y0 = M.top;
    const y1 = H - 6;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    const { t0Ms, preSec, postSec, filtered: tr, unit } = this.d;
    const nCols = Math.max(1, Math.round(x1 - x0));
    const [i0, i1] = indexRange(tr, t0Ms, -preSec, postSec);
    let peak = 0;
    for (let i = i0; i < i1; i++) { const a = Math.abs(tr.data[i]); if (a > peak) peak = a; }
    const iStart = ((t0Ms - preSec * 1000 - tr.startMs) / 1000) * tr.sampleRate;
    const perCol = ((preSec + postSec) * tr.sampleRate) / nCols;
    const { min, max } = minMaxColumns(tr.data, Math.round(iStart), Math.round(iStart + perCol * nCols), nCols);
    const ym = (y0 + y1) / 2;
    const k = peak > 0 ? (y1 - y0) / 2 / peak : 0;
    ctx.strokeStyle = c.grid;
    vline(ctx, x0, y0, y1);
    hline(ctx, x0, x1, ym);
    this._marks(ctx, xOf, y0, y1, c);
    ctx.strokeStyle = unit === 'Pa' ? c.pressure : c.trace;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let col = 0; col < nCols; col++) {
      if (Number.isNaN(min[col])) continue;
      const x = x0 + col + 0.5;
      ctx.moveTo(x, ym - max[col] * k);
      ctx.lineTo(x, Math.max(ym - min[col] * k, ym - max[col] * k + 1));
    }
    ctx.stroke();
    ctx.fillStyle = c.muted;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`±${fmtAmp(peak, unit)}`, x0 - 4, y0 + 6);
    if (this.d.tag) ctx.fillText(this.d.tag, x0 - 4, y0 + 18);
    ctx.fillText('0', x0 - 4, ym);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = c.text;
    ctx.fillText(`${this.d.label} · ${this.d.bandLabel}`, x0 + 4, y0);
  }

  _drawSpec() {
    const cv = this.spec;
    const ctx = setupCanvas(cv);
    const c = colors();
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const { x0, x1, xOf } = this._x(W);
    const y0 = M.top;
    const y1 = H - M.bottom;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    const img = this.img;
    ctx.font = '10px system-ui, sans-serif';
    if (!img) {
      ctx.fillStyle = c.muted;
      ctx.textAlign = 'center';
      ctx.fillText('Not enough data for a spectrogram', (x0 + x1) / 2, (y0 + y1) / 2);
      return;
    }
    // The image covers the record's own times; place it on the window's time axis.
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img.canvas, xOf(img.tFirst), y0, xOf(img.tLast) - xOf(img.tFirst), y1 - y0);
    // Frequency axis (log).
    const yOfF = (f) => y1 - ((Math.log10(f) - Math.log10(img.fLo)) / (Math.log10(img.fHi) - Math.log10(img.fLo))) * (y1 - y0);
    ctx.fillStyle = c.muted;
    ctx.strokeStyle = c.grid;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const f of [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]) {
      if (f < img.fLo || f > img.fHi) continue;
      const y = yOfF(f);
      ctx.fillText(`${f}`, x0 - 4, y);
      hline(ctx, x0 - 2, x0, y);
    }
    ctx.save();
    ctx.translate(10, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('Hz', 0, 0);
    ctx.restore();
    this._marks(ctx, xOf, y0, y1, c);
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const m of timeTicks(this.d.preSec, this.d.postSec)) ctx.fillText(uminus(m), xOf(m * 60), y1 + 3);
    ctx.fillText('minutes since liftoff', (x0 + x1) / 2, y1 + 13);
    ctx.strokeStyle = c.grid;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1);
    drawColorBar(ctx, { x: x1 + 8, y: y0 + 12, h: y1 - y0 - 12, w: 10 },
      { lo: img.lo, hi: img.hi, ticks: colorBarTicks(img.lo, img.hi), title: 'dB' });
  }
}

/** The spectrogram picture of d.raw over the window, or null. */
function makeSpectrogram(d) {
  const tr = d.raw;
  const [i0, i1] = indexRange(tr, d.t0Ms, -d.preSec, d.postSec);
  const seg = tr.data.subarray(i0, i1);
  const sr = tr.sampleRate;
  const nfft = sr >= 150 ? 1024 : sr >= 75 ? 512 : 256;
  const s = stft(seg, sr, { nfft, overlap: 0.75, fMin: 0, fMax: 0.9 * sr / 2 });
  if (!s.nT || !s.nF) return null;
  const fLo = Math.max(0.05, 2 * s.df);
  const fHi = 0.9 * sr / 2;
  const { lo, hi } = dbRange(s.power, SPEC_SCALE);
  const rows = 160;
  const canvas = document.createElement('canvas');
  canvas.width = s.nT;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  const im = ctx.createImageData(s.nT, rows);
  for (let r = 0; r < rows; r++) {
    const f = 10 ** (Math.log10(fHi) - (r / (rows - 1)) * (Math.log10(fHi) - Math.log10(fLo)));
    const k = Math.max(0, Math.min(s.nF - 1, Math.round(f / s.df) - Math.round(s.freqs[0] / s.df)));
    for (let t = 0; t < s.nT; t++) {
      const db = s.power[t * s.nF + k];
      const p = (r * s.nT + t) * 4;
      if (!Number.isFinite(db)) { im.data[p + 3] = 0; continue; }
      const [R, G, B] = heat((db - lo) / (hi - lo));
      im.data[p] = R; im.data[p + 1] = G; im.data[p + 2] = B; im.data[p + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  const segStartSec = (tr.startMs - d.t0Ms) / 1000 + i0 / sr;
  const half = s.hop / sr / 2;
  return { canvas, fLo, fHi, lo, hi, tFirst: segStartSec + s.times[0] - half,
    tLast: segStartSec + s.times[s.nT - 1] + half };
}

function vline(ctx, x, y0, y1) {
  ctx.beginPath();
  ctx.moveTo(Math.round(x) + 0.5, y0);
  ctx.lineTo(Math.round(x) + 0.5, y1);
  ctx.stroke();
}

function hline(ctx, x0, x1, y) {
  ctx.beginPath();
  ctx.moveTo(x0, Math.round(y) + 0.5);
  ctx.lineTo(x1, Math.round(y) + 0.5);
  ctx.stroke();
}
