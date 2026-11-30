// The record section: one canvas per kind of sensor (pressure, seismic), traces drawn at
// their distance from the pad against minutes since liftoff. Gray lines: sound leaving the
// pad at T0 at 0.34, 0.31 and 0.28 km/s. Red ticks: the predicted booster boom at each
// station (dashed when the landing time is assumed). Both canvases share the distance axis,
// so a pressure sensor and a seismometer at one site sit at the same height.
import { minMaxColumns } from '../lib/signal.js';
import { soundTime } from '../lib/arrivals.js';
import { colors, setupCanvas, timeTicks, fmtAmp } from './draw.js';

const MARGIN = { left: 44, right: 10, top: 10, bottom: 30 };

export class RecordSectionView {
  /**
   * @param {{pressure:HTMLCanvasElement, seismic:HTMLCanvasElement}} canvases
   * @param {{onSelect?:(key:string)=>void, onHover?:(text:string)=>void}} [opt]
   */
  constructor(canvases, { onSelect = () => {}, onHover = () => {} } = {}) {
    this.canvases = canvases;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.data = null;
    this.selected = null;
    this.cursorSec = null;
    for (const [kind, cv] of Object.entries(canvases)) {
      cv.addEventListener('click', (e) => {
        const row = this._rowAt(kind, e);
        if (row) this.onSelect(row.key);
      });
      cv.addEventListener('mousemove', (e) => this._hover(kind, e));
      cv.addEventListener('mouseleave', () => this.onHover(''));
    }
  }

  /**
   * @param {object} d
   * @param {number} d.preSec seconds shown before T0
   * @param {number} d.postSec seconds shown after T0
   * @param {{log:boolean, lo:number, hi:number, pos:(km:number)=>number, ticks:number[]}} d.axis
   * @param {number[]} d.speeds km/s
   * @param {Array<{tSec:number, zone:string, assumed:boolean}>} d.landings
   * @param {number} d.t0Ms
   * @param {number} d.clip
   * @param {Array<{key:string, label:string, kind:'pressure'|'seismic', dPad:number,
   *   trace:{startMs:number, sampleRate:number, data:Float32Array}, unit:string,
   *   scale:number, scaleNote:string, booms:Array<{tSec:number, assumed:boolean}>}>} d.rows
   */
  setData(d) {
    this.data = d;
    this.draw();
  }

  select(key) {
    this.selected = key;
    this.draw();
  }

  draw() {
    if (!this.data) return;
    for (const [kind, cv] of Object.entries(this.canvases)) this._drawPanel(kind, cv);
  }

  _rows(kind) {
    return this.data.rows.filter((r) => r.kind === kind).sort((a, b) => a.dPad - b.dPad);
  }

  _geom(cv) {
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const { preSec, postSec, axis } = this.data;
    const x0 = MARGIN.left;
    const x1 = W - MARGIN.right;
    const y0 = MARGIN.top;
    const y1 = H - MARGIN.bottom;
    const xOf = (sec) => x0 + ((sec + preSec) / (preSec + postSec)) * (x1 - x0);
    const secOf = (x) => ((x - x0) / (x1 - x0)) * (preSec + postSec) - preSec;
    const yOf = (km) => y0 + ((axis.pos(km) - axis.lo) / (axis.hi - axis.lo)) * (y1 - y0);
    return { W, H, x0, x1, y0, y1, xOf, secOf, yOf };
  }

  _half(rows, g) {
    // Room for one trace: a share of the plot height, at least 12 px.
    const n = Math.max(1, rows.length);
    return Math.max(12, Math.min(34, (g.y1 - g.y0) / (2.2 * n + 2)));
  }

  _drawPanel(kind, cv) {
    const ctx = setupCanvas(cv);
    const c = colors();
    const g = this._geom(cv);
    const { axis, speeds, landings, preSec, postSec, clip } = this.data;
    const rows = this._rows(kind);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, g.W, g.H);
    ctx.font = '11px system-ui, sans-serif';

    // Grid and axes.
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const m of timeTicks(preSec, postSec)) {
      const x = Math.round(g.xOf(m * 60)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, g.y0); ctx.lineTo(x, g.y1); ctx.stroke();
      ctx.fillText(String(m), x, g.y1 + 4);
    }
    ctx.fillText('minutes since liftoff', (g.x0 + g.x1) / 2, g.y1 + 16);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const km of axis.ticks) {
      const y = Math.round(g.yOf(km)) + 0.5;
      ctx.beginPath(); ctx.moveTo(g.x0, y); ctx.lineTo(g.x1, y); ctx.stroke();
      ctx.fillText(String(km), g.x0 - 4, y);
    }
    ctx.save();
    ctx.translate(11, (g.y0 + g.y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(`km from the pad${axis.log ? ' (log)' : ''}`, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0);
    ctx.clip();

    // Liftoff and landing times.
    ctx.strokeStyle = c.text;
    ctx.globalAlpha = 0.6;
    line(ctx, g.xOf(0), g.y0, g.xOf(0), g.y1);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = c.boom;
    ctx.setLineDash([2, 4]);
    for (const l of landings) line(ctx, g.xOf(l.tSec), g.y0, g.xOf(l.tSec), g.y1);
    ctx.setLineDash([]);

    // Sound from the pad.
    const dashes = [[], [6, 4], [2, 3]];
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.2;
    const dTop = axis.log ? 10 ** axis.hi : axis.hi;
    speeds.forEach((v, i) => {
      ctx.setLineDash(dashes[i % dashes.length]);
      ctx.beginPath();
      const steps = axis.log ? 60 : 2;
      for (let k = 0; k <= steps; k++) {
        const d = axis.log ? 0.5 * (dTop / 0.5) ** (k / steps) : (k / steps) * dTop;
        const x = g.xOf(soundTime(d, v));
        const y = g.yOf(d);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Traces.
    const half = this._half(rows, g);
    const nCols = Math.max(1, Math.round(g.x1 - g.x0));
    for (const r of rows) {
      const y = g.yOf(r.dPad);
      const sel = r.key === this.selected;
      const tr = r.trace;
      const secAtCol0 = -preSec;
      const secPerCol = (preSec + postSec) / nCols;
      const i0 = ((this.data.t0Ms + secAtCol0 * 1000 - tr.startMs) / 1000) * tr.sampleRate;
      const perCol = secPerCol * tr.sampleRate;
      const { min, max } = minMaxColumns(tr.data, Math.round(i0), Math.round(i0 + perCol * nCols), nCols);
      const k = r.scale > 0 ? half / r.scale : 0;
      const lim = clip * half;
      ctx.strokeStyle = sel ? c.accent : kind === 'pressure' ? c.pressure : c.trace;
      ctx.lineWidth = sel ? 1.4 : 1;
      ctx.beginPath();
      for (let col = 0; col < nCols; col++) {
        if (Number.isNaN(min[col])) continue;
        const x = g.x0 + col + 0.5;
        const ya = y - Math.max(-lim, Math.min(lim, max[col] * k));
        const yb = y - Math.max(-lim, Math.min(lim, min[col] * k));
        ctx.moveTo(x, ya);
        ctx.lineTo(x, Math.max(yb, ya + 1));
      }
      ctx.stroke();
      // Predicted booms.
      ctx.strokeStyle = c.boom;
      ctx.lineWidth = 2;
      for (const b of r.booms) {
        ctx.setLineDash(b.assumed ? [3, 2] : []);
        line(ctx, g.xOf(b.tSec), y - 1.15 * half, g.xOf(b.tSec), y + 1.15 * half);
      }
      ctx.setLineDash([]);
    }

    // Labels on top, with a soft background.
    ctx.textBaseline = 'bottom';
    for (const r of rows) {
      const y = g.yOf(r.dPad) - 2;
      const sel = r.key === this.selected;
      ctx.font = `${sel ? '600 ' : ''}11px system-ui, sans-serif`;
      label(ctx, `${r.label} · ${r.dPad.toFixed(0)} km`, g.x0 + 4, y, 'left', c, sel ? c.accent : c.text);
      ctx.font = '10px system-ui, sans-serif';
      label(ctx, r.scaleNote, g.x1 - 4, y, 'right', c, c.muted);
    }
    if (!rows.length) {
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillStyle = c.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`No ${kind} sensor shown for this launch`, (g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2);
    }

    // Cursor while listening.
    if (this.cursorSec != null) {
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.5;
      line(ctx, g.xOf(this.cursorSec), g.y0, g.xOf(this.cursorSec), g.y1);
    }
    ctx.restore();
    ctx.strokeStyle = c.grid;
    ctx.strokeRect(g.x0 + 0.5, g.y0 + 0.5, g.x1 - g.x0 - 1, g.y1 - g.y0 - 1);
  }

  setCursor(sec) {
    this.cursorSec = sec;
    this.draw();
  }

  _rowAt(kind, e) {
    if (!this.data) return null;
    const cv = this.canvases[kind];
    const g = this._geom(cv);
    const rect = cv.getBoundingClientRect();
    const y = e.clientY - rect.top;
    let best = null;
    let bestD = Infinity;
    for (const r of this._rows(kind)) {
      const d = Math.abs(g.yOf(r.dPad) - y);
      if (d < bestD) { best = r; bestD = d; }
    }
    return bestD <= Math.max(18, this._half(this._rows(kind), g)) ? best : null;
  }

  _hover(kind, e) {
    if (!this.data) return;
    const cv = this.canvases[kind];
    const g = this._geom(cv);
    const rect = cv.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < g.x0 || x > g.x1) { this.onHover(''); return; }
    const sec = g.secOf(x);
    const row = this._rowAt(kind, e);
    const t = `${sec >= 0 ? '+' : '−'}${Math.abs(sec / 60).toFixed(2)} min (${sec >= 0 ? '+' : '−'}${Math.abs(sec).toFixed(0)} s) after liftoff`;
    if (!row) { this.onHover(t); return; }
    const v = row.dPad / Math.max(sec, 1e-6);
    const speed = sec > 0 ? `; from the pad at T0 that is ${v.toFixed(2)} km/s` : '';
    this.onHover(`${t} · ${row.label}, ${row.dPad.toFixed(1)} km${speed}. Click for its spectrogram.`);
  }
}

function line(ctx, xa, ya, xb, yb) {
  ctx.beginPath();
  ctx.moveTo(xa, ya);
  ctx.lineTo(xb, yb);
  ctx.stroke();
}

function label(ctx, text, x, y, align, c, color) {
  ctx.textAlign = align;
  const w = ctx.measureText(text).width;
  const xa = align === 'left' ? x - 2 : x - w - 2;
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = c.bg;
  ctx.fillRect(xa, y - 12, w + 4, 13);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export { fmtAmp };
