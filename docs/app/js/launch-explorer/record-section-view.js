// The record section: one canvas per kind of sensor (pressure, seismic), traces drawn at
// their distance from the pad against minutes since liftoff. Gray lines: sound leaving the
// pad at T0 at 0.34, 0.31 and 0.28 km/s. Red ticks: the predicted booster boom at each
// station (dashed when the landing time is assumed). Both canvases share the distance axis,
// so a pressure sensor and a seismometer at one site sit at the same height.
//
// Reading it: the mouse (point for the time, click to choose a trace) or the keyboard (R3
// A-05). Each canvas takes the focus (tabindex=0); the arrow keys then move a cursor in time
// and from trace to trace, and Enter chooses the trace at the cursor (record-cursor.js). Both
// write the same readout through onHover.
//
// Each row is labeled twice: its name at the left (over the minutes before liftoff) and its
// sizes ("launch 64 µm/s", "max 380 µm/s") in a column right of the plot, so that no label
// covers a trace after liftoff (row-labels.js). Pointing at either label reads that row.
import { minMaxColumns } from '../lib/signal.js';
import { soundTime } from '../lib/arrivals.js';
import { colors, setupCanvas, timeTicks, fmtAmp, uminus } from './draw.js';
import { cursorKey, readoutText, rowReadoutText } from './record-cursor.js';
import { sizeLines, spreadLabels } from './row-labels.js';

const MARGIN = { left: 44, right: 10, top: 10, bottom: 30 };
/** The size column: its font, line height, and the room for the line from row to label. */
const SIZE_FONT = '10px system-ui, sans-serif';
const SIZE_LINE = 11;
const SIZE_LEAD = 9;

export class RecordSectionView {
  /**
   * @param {{pressure:HTMLCanvasElement, seismic:HTMLCanvasElement}} canvases
   * @param {{onSelect?:(key:string)=>void, onHover?:(text:string)=>void}} [opt] onHover gets
   *   the readout's text ('' when there is nothing to read: the page shows its instructions)
   */
  constructor(canvases, { onSelect = () => {}, onHover = () => {} } = {}) {
    this.canvases = canvases;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.data = null;
    this.selected = null;
    this.cursorSec = null;
    /** The keyboard cursor in each panel: {sec, key (the trace), on (drawn)}. */
    this.kb = {};
    /** Each panel's row labels as drawn, {key, x0, y0, x1, y1} in CSS px, in drawing order. */
    this.labelBoxes = {};
    /** Width of the size column right of the plot (CSS px), the same in both panels. */
    this.sizeCol = 0;
    for (const [kind, cv] of Object.entries(canvases)) {
      if (!cv.hasAttribute('tabindex')) cv.tabIndex = 0;
      cv.addEventListener('click', (e) => {
        const row = this._rowAt(kind, e);
        // The keys carry on from where the mouse clicked.
        const sec = this._secAt(kind, e);
        if (sec != null) this.kb[kind] = { sec, key: row?.key ?? this.kb[kind]?.key ?? null, on: false };
        if (row) this.onSelect(row.key);
      });
      cv.addEventListener('mousemove', (e) => this._hover(kind, e));
      cv.addEventListener('mouseleave', () => {
        // Back to the keyboard cursor's readout if a panel has one, else to the instructions.
        // (The page scrolling under a resting mouse, as after Enter, also fires this, on
        // either panel.)
        const keyed = Object.keys(this.canvases).find((k) => this.kb[k]?.on && document.activeElement === this.canvases[k]);
        if (keyed) this._announce(keyed);
        else this.onHover('');
      });
      cv.addEventListener('focus', () => {
        // Tabbing in shows the cursor at once; a mouse click waits for the first key.
        if (cv.matches(':focus-visible')) this._keyCursor(kind, null);
      });
      cv.addEventListener('blur', () => {
        if (!this.kb[kind]?.on) return;
        this.kb[kind].on = false;
        this.draw();
        this.onHover('');
      });
      cv.addEventListener('keydown', (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (this._keyCursor(kind, e.key, e.shiftKey)) e.preventDefault();
      });
    }
  }

  /**
   * Move the keyboard cursor of a panel with a key (null: just show it) and update the
   * readout; Enter chooses the trace at the cursor. Returns false for keys it does not use.
   */
  _keyCursor(kind, key, shift = false) {
    if (!this.data) return false;
    const rows = this._rows(kind);
    const st = this.kb[kind] || { sec: 0, key: null, on: false };
    let idx = rows.findIndex((r) => r.key === st.key);
    if (idx < 0) idx = Math.max(0, rows.findIndex((r) => r.key === this.selected));
    let next = { sec: st.sec, idx, select: false };
    if (key != null) {
      next = cursorKey({ sec: st.sec, idx }, key, { shift, preSec: this.data.preSec, postSec: this.data.postSec, rows: rows.length });
      if (!next) return false;
    }
    this.kb[kind] = { sec: next.sec, key: rows[next.idx]?.key ?? null, on: true };
    if (next.select) this.onSelect(rows[next.idx].key);
    this.draw();
    this._announce(kind);
    return true;
  }

  /** The readout for a panel's keyboard cursor. */
  _announce(kind) {
    const st = this.kb[kind];
    if (!st || !this.data) return;
    const row = this._rows(kind).find((r) => r.key === st.key) || null;
    this.onHover(readoutText(st.sec, row, { how: 'key', t0Ms: this.data.t0Ms }));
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
   *   scale:number, scaleNote:string, booms:Array<{tSec:number, assumed:boolean}>,
   *   win:{launch:[number, number], booms:Array<{from:number, to:number}>}}>} d.rows win: the
   *   launch and boom windows (lib/arrivals.js phaseWindows), for the readout's apparent speed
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
    this.sizeCol = this._sizeColumn();
    for (const [kind, cv] of Object.entries(this.canvases)) this._drawPanel(kind, cv);
  }

  /** The size column's width: the widest size line of any row, and the room for its line. */
  _sizeColumn() {
    const rows = this.data.rows || [];
    if (!rows.length) return 0;
    const ctx = Object.values(this.canvases)[0].getContext('2d');
    ctx.save();
    ctx.font = SIZE_FONT;
    let w = 0;
    for (const r of rows) for (const t of sizeLines(r.scaleNote)) w = Math.max(w, ctx.measureText(t).width);
    ctx.restore();
    return Math.ceil(SIZE_LEAD + w + 3);
  }

  _rows(kind) {
    return this.data.rows.filter((r) => r.kind === kind).sort((a, b) => a.dPad - b.dPad);
  }

  _geom(cv) {
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const { preSec, postSec, axis } = this.data;
    const x0 = MARGIN.left;
    const x1 = W - Math.max(MARGIN.right, this.sizeCol);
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
      ctx.fillText(uminus(m), x, g.y1 + 4);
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

    // Labels on top, with a soft background. Their boxes are kept: pointing at a label reads
    // its own row, even where a nearer trace runs under it (rows 13 and 16 km apart overlap).
    ctx.textBaseline = 'bottom';
    const boxes = [];
    for (const r of rows) {
      const y = g.yOf(r.dPad) - 2;
      const sel = r.key === this.selected;
      ctx.font = `${sel ? '600 ' : ''}11px system-ui, sans-serif`;
      boxes.push({ key: r.key, ...label(ctx, `${r.label} · ${r.dPad.toFixed(0)} km`, g.x0 + 4, y, 'left', c, sel ? c.accent : c.text) });
    }
    this.labelBoxes[kind] = boxes;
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
    // The keyboard cursor: a dashed line at its time and a ring on its trace.
    const kb = this.kb[kind];
    if (kb?.on) {
      const x = Math.round(g.xOf(kb.sec)) + 0.5;
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      line(ctx, x, g.y0, x, g.y1);
      ctx.setLineDash([]);
      const row = rows.find((r) => r.key === kb.key);
      if (row) {
        const y = g.yOf(row.dPad);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, 2 * Math.PI);
        ctx.stroke();
        line(ctx, g.x0, y, g.x0 + 10, y);
        line(ctx, g.x1 - 10, y, g.x1, y);
      }
    }
    ctx.restore();
    ctx.strokeStyle = c.grid;
    ctx.strokeRect(g.x0 + 0.5, g.y0 + 0.5, g.x1 - g.x0 - 1, g.y1 - g.y0 - 1);
    this._drawSizes(ctx, c, g, rows, boxes);
  }

  /**
   * The sizes, right of the plot: each row's lines beside it, spread apart where rows are
   * close, with a line from the row's end to its label. Their boxes join the label boxes.
   */
  _drawSizes(ctx, c, g, rows, boxes) {
    if (!rows.length) return;
    const items = rows.map((r) => ({ r, lines: sizeLines(r.scaleNote), y: g.yOf(r.dPad) }));
    const ys = spreadLabels(items.map((it) => ({ y: it.y, h: it.lines.length * SIZE_LINE })),
      { top: 2, bottom: g.H - 2, gap: 3 });
    const xText = g.x1 + SIZE_LEAD;
    ctx.font = SIZE_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    items.forEach((it, i) => {
      const sel = it.r.key === this.selected;
      const h = it.lines.length * SIZE_LINE;
      const top = ys[i] - h / 2;
      ctx.strokeStyle = sel ? c.accent : c.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(g.x1, it.y);
      ctx.lineTo(g.x1 + 3, it.y);
      ctx.lineTo(xText - 2, ys[i]);
      ctx.stroke();
      ctx.fillStyle = sel ? c.accent : c.muted;
      it.lines.forEach((t, k) => ctx.fillText(t, xText, top + SIZE_LINE * (k + 0.5)));
      boxes.push({ key: it.r.key, x0: g.x1 + 1, y0: top, x1: g.W, y1: top + h });
    });
  }

  setCursor(sec) {
    this.cursorSec = sec;
    this.draw();
  }

  /**
   * The trace under the mouse: the row whose label is there (the label drawn last, on top,
   * wins), else the trace nearest in distance, if close enough.
   */
  _rowAt(kind, e) {
    if (!this.data) return null;
    const cv = this.canvases[kind];
    const g = this._geom(cv);
    const y = e.clientY - cv.getBoundingClientRect().top;
    const hit = this._labelRowAt(kind, e);
    if (hit) return hit;
    let best = null;
    let bestD = Infinity;
    for (const r of this._rows(kind)) {
      const d = Math.abs(g.yOf(r.dPad) - y);
      if (d < bestD) { best = r; bestD = d; }
    }
    return bestD <= Math.max(18, this._half(this._rows(kind), g)) ? best : null;
  }

  /** The row whose label (its name, or its sizes) is under the mouse; the one drawn last wins. */
  _labelRowAt(kind, e) {
    const rect = this.canvases[kind].getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const boxes = this.labelBoxes[kind] || [];
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) {
        const hit = this._rows(kind).find((r) => r.key === b.key);
        if (hit) return hit;
      }
    }
    return null;
  }

  /** Seconds after liftoff under the mouse, or null outside the plot. */
  _secAt(kind, e) {
    if (!this.data) return null;
    const cv = this.canvases[kind];
    const g = this._geom(cv);
    const x = e.clientX - cv.getBoundingClientRect().left;
    return x < g.x0 || x > g.x1 ? null : g.secOf(x);
  }

  _hover(kind, e) {
    if (!this.data) return;
    const sec = this._secAt(kind, e);
    if (sec == null) {
      // Outside the time axis: the size column's labels read their row.
      const row = this._labelRowAt(kind, e);
      this.onHover(row ? rowReadoutText(row, { how: 'mouse' }) : '');
      return;
    }
    this.onHover(readoutText(sec, this._rowAt(kind, e), { how: 'mouse', t0Ms: this.data.t0Ms }));
  }
}

function line(ctx, xa, ya, xb, yb) {
  ctx.beginPath();
  ctx.moveTo(xa, ya);
  ctx.lineTo(xb, yb);
  ctx.stroke();
}

/** A label on a soft background; returns its box {x0, y0, x1, y1} (CSS px). */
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
  return { x0: xa, y0: y - 12, x1: xa + w + 4, y1: y + 1 };
}

export { fmtAmp };
