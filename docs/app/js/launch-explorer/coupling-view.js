// Air and ground at one site: the pressure record (Pa) above the vertical ground velocity
// (µm/s) from the seismometer beside it, on one time axis, with the launch and boom windows
// shaded. The peaks and their ratio go in a table (app.js). Amplitudes that are only
// approximate (live data: one sensitivity, R4 P-03) carry "approx." under their scale.
import { minMaxColumns } from '../lib/signal.js';
import { indexRange } from '../lib/arrivals.js';
import { colors, setupCanvas, timeTicks, fmtAmp, uminus } from './draw.js';

const M = { left: 64, right: 12, top: 8, bottom: 28, gap: 14 };

export class CouplingView {
  constructor(canvas) {
    this.cv = canvas;
    this.d = null;
  }

  /**
   * @param {object} d
   * @param {number} d.t0Ms
   * @param {number} d.preSec
   * @param {number} d.postSec
   * @param {{label:string, unit:string, trace:object, tag?:string}} d.pressure band-passed, Pa;
   *   tag 'approx.' when its amplitudes are approximate
   * @param {{label:string, unit:string, trace:object, tag?:string}} d.seismic band-passed, m/s
   * @param {Array<{name:string, from:number, to:number}>} d.windows s after T0
   * @param {number[]} [d.marks] pressure peaks where the coupling was measured (s after T0)
   */
  setData(d) {
    this.d = d;
    this.draw();
  }

  clear() {
    this.d = null;
    const ctx = setupCanvas(this.cv);
    ctx.clearRect(0, 0, this.cv.clientWidth, this.cv.clientHeight);
  }

  draw() {
    if (!this.d) return;
    const cv = this.cv;
    const ctx = setupCanvas(cv);
    const c = colors();
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const { t0Ms, preSec, postSec, windows } = this.d;
    const x0 = M.left;
    const x1 = W - M.right;
    const xOf = (sec) => x0 + ((sec + preSec) / (preSec + postSec)) * (x1 - x0);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    const hEach = (H - M.top - M.bottom - M.gap) / 2;
    const panels = [
      { ...this.d.pressure, y0: M.top, color: c.pressure },
      { ...this.d.seismic, y0: M.top + hEach + M.gap, color: c.trace },
    ];
    ctx.font = '10px system-ui, sans-serif';
    for (const p of panels) {
      const y0 = p.y0;
      const y1 = y0 + hEach;
      // windows
      for (const w of windows) {
        ctx.fillStyle = c.window;
        ctx.fillRect(xOf(w.from), y0, xOf(w.to) - xOf(w.from), hEach);
      }
      const tr = p.trace;
      const nCols = Math.max(1, Math.round(x1 - x0));
      const [i0, i1] = indexRange(tr, t0Ms, -preSec, postSec);
      let peak = 0;
      for (let i = i0; i < i1; i++) { const a = Math.abs(tr.data[i]); if (a > peak) peak = a; }
      const iStart = ((t0Ms - preSec * 1000 - tr.startMs) / 1000) * tr.sampleRate;
      const perCol = ((preSec + postSec) * tr.sampleRate) / nCols;
      const { min, max } = minMaxColumns(tr.data, Math.round(iStart), Math.round(iStart + perCol * nCols), nCols);
      const ym = (y0 + y1) / 2;
      const k = peak > 0 ? hEach / 2 / peak : 0;
      ctx.strokeStyle = c.grid;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, hEach - 1);
      ctx.strokeStyle = c.pressure;
      ctx.globalAlpha = 0.6;
      for (const m of this.d.marks || []) {
        const x = Math.round(xOf(m)) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = p.color;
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
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`±${fmtAmp(peak, p.unit)}`, x0 - 4, y0 + 7);
      if (p.tag) ctx.fillText(p.tag, x0 - 4, y0 + 19);
      ctx.fillText('0', x0 - 4, ym);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = c.text;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(p.label, x0 + 4, y0 + 2);
      ctx.font = '10px system-ui, sans-serif';
    }
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const yAxis = H - M.bottom + 3;
    for (const m of timeTicks(preSec, postSec)) ctx.fillText(uminus(m), xOf(m * 60), yAxis);
    ctx.fillText('minutes since liftoff (shaded: launch and boom windows)', (x0 + x1) / 2, yAxis + 11);
  }
}
