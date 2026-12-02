// The Station Day Viewer's 24-hour helicorder, on a <canvas>.
//
// A UTC day of one channel cut into lines and read like a book: left to right, then the next
// line down (lib/helicorder.js explains the drum and pen). Each line's start is written down
// the left in UTC and, when the station is near a launch site, down the right in local time;
// the axis under the lines counts minutes into each line.
//
// Drawn on it:
// - each launch's marks (lib/day-flags.js): liftoff (T0) as a flag on a stem; when the sound
//   from the pad should arrive, a small downward triangle; when the booster's sonic boom
//   should arrive, a diamond (hollow, on a dashed line, when the landing time is assumed);
// - the reader's own marks: a thin line with a dot on top;
// - stretches with no data: the line is left empty, with a label where it fits;
// - what the zoom panel shows: the yellow box.
// Pointing at a line shows the time there (UTC and local) in a small label by the pointer and
// in the readout under the plot (liveEl), so a time such as 16:22 UTC is found without
// counting along the line. Pointing at a mark (within 7 px) shows what it is in a small box
// (mark-tip.js) instead; clicking it calls onPickFlag or onPickMark. Clicking anywhere else on
// a line calls onPick with that moment. Keyboard: Tab to the plot; the arrows move a cursor (left and right one minute,
// Shift five; up and down one line); Home and End; Enter picks what is under the cursor.
//
// A day at 200 samples/s is 17 million samples, far more than the screen has pixels, so each
// pixel column draws a line from the lowest to the highest value in it. The lines are drawn
// once per size, theme, record, scale and line length into an off-screen canvas; the marks,
// pointer and zoom box are drawn over it on every frame. Ported from the Shake project's
// shake-viewer/helicorder-view.js.
import { helicorderRows, rowColumns, penOffset } from '../lib/helicorder.js';
import {
  helicorderLayout, timeAtPoint, pointAtTime, spanSegments, markHits, localClock, zoneHeading,
  DEFAULT_ROW_MINUTES,
} from '../lib/day-view.js';
import { fmtUtc, fmtLocal, fmtWhen, HOUR_MS, MIN_MS } from '../lib/day-time.js';
import { niceStep } from '../lib/signal.js';
import { tipBlocks, sayBlock, showTip, hideTip } from './mark-tip.js';

const HIT_PX = 7; // how close (px) to a mark the pointer must be to read it
const KEY_TOL_MS = 30000; // the keyboard cursor reads a mark within half a minute
const FONT = '11px system-ui, sans-serif';
const EMPTY_HEIGHT = 160;

export class HelicorderView {
  /**
   * @param {HTMLCanvasElement} canvas width from the page's CSS (e.g. width: 100%; display:
   *   block); the view sets its height from the number of lines
   * @param {object} [opt]
   * @param {(ms:number, how:{keyboard:boolean})=>void} [opt.onPick] a click (or Enter) on the
   *   record, not on a flag or a mark; keyboard true for Enter
   * @param {(flag:object, mark:object, how:{keyboard:boolean})=>void} [opt.onPickFlag] a click
   *   (or Enter) on a launch's flag
   * @param {(mark:object, how:{keyboard:boolean})=>void} [opt.onPickMark] a click (or Enter) on
   *   one of the reader's marks
   * @param {HTMLElement} [opt.tipEl] the hover box: absolutely positioned, a sibling of the
   *   canvas inside a position: relative wrapper
   * @param {HTMLElement} [opt.liveEl] optional status line (aria-live) under the plot: the
   *   time under the pointer (not read aloud) or the keyboard cursor (read aloud); its first
   *   words come back when the pointer leaves
   */
  constructor(canvas, { onPick, onPickFlag, onPickMark, tipEl = null, liveEl = null } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tip = tipEl;
    this.live = liveEl;
    this.hint = liveEl ? liveEl.textContent.replace(/\s+/g, ' ').trim() : '';
    this.onPick = onPick || (() => {});
    this.onPickFlag = onPickFlag || (() => {});
    this.onPickMark = onPickMark || (() => {});
    this.day = null; // {startMs, endMs, tz, data, sampleRate, dataStartMs, unit, kind}
    this.rowMin = DEFAULT_ROW_MINUTES;
    this.unitsPerLine = 1;
    this.rows = [];
    this.flags = [];
    this.marks = [];
    this.gaps = [];
    this.zoom = null;
    this.selected = null; // {type: 'flag'|'mark', id}
    this.hits = []; // marks under the pointer or cursor, drawn emphasized
    this.hoverMs = null;
    this.cursorMs = null;
    this.keyboard = false;
    this._items = null;
    this._labels = null;
    this._image = null;
    this._frame = 0;

    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-roledescription', 'helicorder');
    canvas.setAttribute('aria-label', '24-hour helicorder. Arrow keys move a cursor (Shift: 5 minutes); Enter zooms in on that moment, or on the launch flag or your mark under the cursor.');
    this._readTheme();
    const onTheme = () => { this._readTheme(); this._image = null; this.draw(); };
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onTheme);
    new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    new ResizeObserver(() => this.resize()).observe(canvas);
    this._wire();
    this.resize();
  }

  /**
   * Show a day of record (or nothing, with null).
   * @param {{startMs:number, endMs:number, tz:string|null, data:Float32Array, sampleRate:number,
   *   dataStartMs:number, unit:string, kind:'pressure'|'seismic'}|null} d data in Pa or m/s,
   *   band-passed, NaN where missing
   */
  setDay(d) {
    this.day = d ? { ...d } : null;
    this._rebuildRows();
    if (this.cursorMs != null && (!this.day || this.cursorMs < this.day.startMs || this.cursorMs >= this.day.endMs)) this.cursorMs = null;
    this.hits = [];
    this._hideTip();
    this._image = null;
    this.resize();
  }

  /** Minutes per line (lays out the day; see lib/day-view.js ROW_MINUTES). */
  setRowMinutes(min) {
    if (!(min > 0)) return;
    this.rowMin = min;
    this._rebuildRows();
    this._image = null;
    this.resize();
  }

  /** The pen's scale: how many units (Pa or m/s) move it one line spacing (countsPerLine). */
  setScale(unitsPerLine) {
    this.unitsPerLine = unitsPerLine > 0 && Number.isFinite(unitsPerLine) ? unitsPerLine : 1;
    this._image = null;
    this.draw();
  }

  /** Launch flags from lib/day-flags.js dayFlags: [{id, name, title, t0Ms, marks: [...]}]. */
  setFlags(flags) {
    this.flags = flags || [];
    this._items = null;
    this._refreshHits();
    this.draw();
  }

  /** The reader's marks: [{id, timeMs, note}]. */
  setMarks(marks) {
    this.marks = marks || [];
    this._items = null;
    this._refreshHits();
    this.draw();
  }

  /** Stretches with no data, labeled: [{startMs, endMs, label}] (lib/day-view.js noDataSpans, gapLabel). */
  setGaps(spans) {
    this.gaps = spans || [];
    this.draw();
  }

  /** What the zoom panel shows, as a yellow box; null for none. */
  setZoom(win) {
    this.zoom = win || null;
    this.draw();
  }

  /** The flag or mark selected in the page, drawn emphasized: {type: 'flag'|'mark', id} or null. */
  setSelected(sel) {
    this.selected = sel || null;
    this.draw();
  }

  // --- layout ----------------------------------------------------------------------------
  _rebuildRows() {
    this.rows = this.day ? helicorderRows(this.day.startMs, this.day.endMs, this.rowMin * 60) : [];
    this._labels = null;
  }

  _layout() {
    const L = helicorderLayout({
      width: this.canvas.clientWidth, rowMin: this.rowMin, tz: this.day?.tz ?? null, rowCount: this.rows.length,
    });
    return { ...L, rows: this.rows };
  }

  /** Resize the canvas to its width and the day's lines, then redraw. */
  resize() {
    const L = this._layout();
    const h = this.day ? L.height : EMPTY_HEIGHT;
    if (this.canvas.style.height !== `${h}px`) this.canvas.style.height = `${h}px`;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const H = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
      this._image = null;
    }
    this.draw();
  }

  _readTheme() {
    const s = getComputedStyle(this.canvas);
    const v = (name, fallback) => s.getPropertyValue(name).trim() || fallback;
    this._col = {
      bg: v('--trace-bg', '#ffffff'), trace: v('--trace', '#1f2937'), pressure: v('--pressure', '#1d4ed8'),
      text: v('--text', '#111827'), muted: v('--muted', '#5b6472'), grid: v('--grid', '#e8ebef'),
      border: v('--border', '#d9dde3'), t0: v('--dv-t0', '#15803d'), sound: v('--dv-sound', '#0e7490'),
      boom: v('--dv-boom', '#c0262d'), mark: v('--dv-mark', '#7c3aed'), gap: v('--dv-gap', '#6b7280'),
      // the zoom box: a see-through yellow fill (the record shows through) and a yellow edge
      zoomFill: v('--dv-zoom-fill', 'rgba(250, 204, 21, 0.22)'), zoom: v('--dv-zoom', '#eab308'),
    };
  }

  /** Each line's labels (UTC on the left, local on the right) and the headings, made once per day and line length. */
  _rowLabels() {
    if (this._labels) return this._labels;
    const tz = this.day?.tz ?? null;
    this._labels = {
      rows: this.rows.map((r) => ({
        utc: fmtUtc(r.startMs, { seconds: false }),
        local: tz ? localClock(r.startMs, tz) : '',
        onHour: r.startMs % HOUR_MS === 0,
      })),
      zone: this.day ? zoneHeading(this.day.startMs, this.day.endMs, tz) : '',
    };
    return this._labels;
  }

  // --- drawing ---------------------------------------------------------------------------
  /** Redraw on the next animation frame (several calls in a row draw once). */
  draw() {
    if (this._frame) return;
    this._frame = requestAnimationFrame(() => { this._frame = 0; this._draw(); });
  }

  /** The record's lines, drawn once per size, theme, record, scale and line length. */
  _traceImage(L) {
    const key = `${this.canvas.width}x${this.canvas.height}`;
    if (this._image?.key === key) return this._image.canvas;
    const dpr = window.devicePixelRatio || 1;
    const off = document.createElement('canvas');
    off.width = this.canvas.width;
    off.height = this.canvas.height;
    const g = off.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { data, dataStartMs, sampleRate, kind } = this.day;
    const nCols = Math.max(10, Math.round(L.plotW));
    g.strokeStyle = kind === 'pressure' ? this._col.pressure : this._col.trace;
    g.lineWidth = 1;
    if (data?.length) {
      this.rows.forEach((row, i) => {
        // a short last line is drawn at the same scale as the others
        const cols = Math.max(1, Math.round((nCols * (row.endMs - row.startMs)) / L.rowMs));
        const { min, max } = rowColumns(data, sampleRate, dataStartMs, row, cols);
        const yc = L.top + i * L.rowH + L.rowH / 2;
        g.beginPath();
        for (let c = 0; c < cols; c++) {
          if (Number.isNaN(min[c])) continue;
          const x = L.left + c + 0.5;
          const y1 = yc - penOffset(max[c], this.unitsPerLine) * L.rowH;
          const y2 = yc - penOffset(min[c], this.unitsPerLine) * L.rowH;
          g.moveTo(x, y1);
          g.lineTo(x, Math.max(y2, y1 + 1));
        }
        g.stroke();
      });
    }
    this._image = { key, canvas: off };
    return off;
  }

  _xOf(L, f) { return L.left + f * L.plotW; }

  /** Launch marks and the reader's marks as one list for hit tests: [{type, flag?, mark, timeMs}]. */
  _hitItems() {
    if (!this._items) {
      this._items = [
        ...this.flags.flatMap((flag) => (flag.marks || []).map((mark) => ({ type: 'flag', flag, mark, timeMs: mark.timeMs }))),
        ...this.marks.map((mark) => ({ type: 'mark', mark, timeMs: mark.timeMs })),
      ];
    }
    return this._items;
  }

  _isSelected(type, id) { return this.selected?.type === type && this.selected.id === id; }

  /** A launch mark is emphasized while its launch is selected or it is under the pointer. */
  _emphFlagMark(flag, mark) {
    return this._isSelected('flag', flag.id) || this.hits.some((h) => h.type === 'flag' && h.mark === mark);
  }

  _emphMark(mark) {
    return this._isSelected('mark', mark.id) || this.hits.some((h) => h.type === 'mark' && h.mark === mark);
  }

  /** A label on one line, with a halo so it reads over the record. */
  _label(x, y, text, color, align = 'left') {
    const { ctx } = this;
    ctx.save();
    ctx.font = FONT;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = this._col.bg;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  _draw() {
    const { ctx } = this;
    const dpr = window.devicePixelRatio || 1;
    const L = this._layout();
    const W = this.canvas.clientWidth;
    const H = this.canvas.clientHeight;
    const col = this._col;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = col.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.font = FONT;
    if (!this.day) {
      ctx.fillStyle = col.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No record yet: choose a station and a day.', W / 2, H / 2);
      return;
    }
    const labels = this._rowLabels();
    const tz = this.day.tz;

    // headings over the time labels
    ctx.font = `600 ${FONT}`;
    ctx.fillStyle = col.muted;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'right';
    ctx.fillText('UTC', L.left - 6, 13);
    if (tz && labels.zone) ctx.fillText(labels.zone, W - 4, 13);
    ctx.font = FONT;

    // faint baselines, and each line's start: UTC on the left, local time on the right
    ctx.textBaseline = 'middle';
    this.rows.forEach((row, i) => {
      const yc = Math.round(L.top + i * L.rowH + L.rowH / 2) + 0.5;
      ctx.strokeStyle = col.grid;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(L.left, yc); ctx.lineTo(L.left + L.plotW, yc); ctx.stroke();
      if (i % L.labelEvery) return;
      const lab = labels.rows[i];
      ctx.fillStyle = lab.onHour ? col.text : col.muted;
      ctx.textAlign = 'right';
      ctx.fillText(lab.utc, L.left - 6, yc);
      if (tz) {
        ctx.textAlign = 'left';
        ctx.fillText(lab.local, L.left + L.plotW + 6, yc);
      }
    });

    // no data: the line is left empty (its baseline wiped)
    const gapSegs = this.gaps.map((g) => ({ g, segs: spanSegments(g.startMs, g.endMs, this.rows, L.rowMs) }));
    ctx.fillStyle = col.bg;
    for (const { segs } of gapSegs) {
      for (const s of segs) {
        const yc = L.top + s.row * L.rowH + L.rowH / 2;
        ctx.fillRect(this._xOf(L, s.f0), yc - 1.5, (s.f1 - s.f0) * L.plotW, 3);
      }
    }

    ctx.drawImage(this._traceImage(L), 0, 0, W, H);

    // the labels of the stretches with no data, on their widest line where they fit
    for (const { g, segs } of gapSegs) {
      if (!segs.length) continue;
      const s = segs.reduce((a, b) => (b.f1 - b.f0 > a.f1 - a.f0 + 1e-9 ? b : a));
      const width = (s.f1 - s.f0) * L.plotW;
      const text = [g.label, 'no data'].find((t) => t && ctx.measureText(t).width + 10 <= width);
      if (text) this._label(this._xOf(L, s.f0) + 5, L.top + s.row * L.rowH + L.rowH / 2, text, col.gap);
    }

    // what the zoom panel shows
    if (this.zoom) {
      for (const s of spanSegments(this.zoom.startMs, this.zoom.endMs, this.rows, L.rowMs)) {
        const x = this._xOf(L, s.f0);
        const y = L.top + s.row * L.rowH - 2;
        const w = Math.max(3, (s.f1 - s.f0) * L.plotW);
        ctx.fillStyle = col.zoomFill;
        ctx.fillRect(x, y, w, L.rowH + 4);
        ctx.strokeStyle = col.zoom;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, L.rowH + 4);
      }
    }

    // the reader's marks: a thin line through the row, a dot on top
    for (const m of this.marks) {
      const p = pointAtTime(m.timeMs, this.rows, L.rowMs);
      if (!p) continue;
      const emph = this._emphMark(m);
      const x = Math.round(this._xOf(L, p.f)) + 0.5;
      const y0 = L.top + p.row * L.rowH;
      ctx.strokeStyle = col.mark;
      ctx.lineWidth = emph ? 2.5 : 1.5;
      ctx.beginPath(); ctx.moveTo(x, y0 - 2); ctx.lineTo(x, y0 + L.rowH + 2); ctx.stroke();
      ctx.fillStyle = col.mark;
      ctx.strokeStyle = col.bg;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y0 - 2, emph ? 4.5 : 3, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    }

    // launch marks: sound and booms first, liftoff flags on top
    const order = { sound: 0, boom: 1, t0: 2 };
    const launchMarks = this.flags.flatMap((flag) => (flag.marks || []).map((mark) => ({ flag, mark })))
      .sort((a, b) => (order[a.mark.kind] ?? 0) - (order[b.mark.kind] ?? 0));
    for (const { flag, mark } of launchMarks) {
      const p = pointAtTime(mark.timeMs, this.rows, L.rowMs);
      if (!p) continue;
      this._drawLaunchMark(mark, Math.round(this._xOf(L, p.f)) + 0.5, L.top + p.row * L.rowH, L.rowH,
        this._emphFlagMark(flag, mark));
    }

    // pointer (dashed) and keyboard cursor
    for (const [ms, dashed] of [[this.hoverMs, true], [this.cursorMs, false]]) {
      if (ms == null) continue;
      const p = pointAtTime(ms, this.rows, L.rowMs);
      if (!p) continue;
      const x = Math.round(this._xOf(L, p.f)) + 0.5;
      const y0 = L.top + p.row * L.rowH;
      ctx.strokeStyle = col.text;
      ctx.lineWidth = dashed ? 1 : 2;
      ctx.setLineDash(dashed ? [2, 2] : []);
      ctx.beginPath(); ctx.moveTo(x, y0 - 4); ctx.lineTo(x, y0 + L.rowH + 4); ctx.stroke();
      ctx.setLineDash([]);
    }

    // the time under the pointer (or the keyboard cursor), unless a mark's box says more
    const at = this.hoverMs ?? this.cursorMs;
    if (at != null && !this.hits.length) this._timeLabel(L, at, W);

    // minutes into each line
    const rowMin = L.rowMs / MIN_MS;
    const step = niceStep(rowMin, 7);
    const yAxis = L.top + this.rows.length * L.rowH + 4;
    ctx.fillStyle = col.muted;
    ctx.strokeStyle = col.border;
    ctx.lineWidth = 1;
    ctx.textBaseline = 'top';
    for (let m = 0; m <= rowMin + 1e-9; m += step) {
      const x = Math.round(this._xOf(L, m / rowMin)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, yAxis - 4); ctx.lineTo(x, yAxis); ctx.stroke();
      ctx.textAlign = m === 0 ? 'left' : m >= rowMin - 1e-9 ? 'right' : 'center';
      ctx.fillText(m >= rowMin - 1e-9 ? `${m} min` : String(m), x, yAxis + 1);
    }
  }

  /**
   * The time at ms in a small label beside its line's top, right of the moment (left of it
   * near the right edge): '16:22:10 UTC · 9:22:10 AM PDT'.
   */
  _timeLabel(L, ms, W) {
    const p = pointAtTime(ms, this.rows, L.rowMs);
    if (!p) return;
    const { ctx } = this;
    const col = this._col;
    const tz = this.day.tz;
    const s = Math.round(ms / 1000) * 1000; // to the second, as the readout
    const text = `${fmtUtc(s)} UTC${tz ? ` · ${fmtLocal(s, tz)}` : ''}`;
    ctx.save();
    ctx.font = FONT;
    const w = Math.ceil(ctx.measureText(text).width) + 10;
    const h = 16;
    const x = this._xOf(L, p.f);
    const y0 = L.top + p.row * L.rowH;
    let bx = x + 7;
    if (bx + w > W - 2) bx = x - 7 - w;
    let by = y0 - h - 3;
    if (by < 1) by = y0 + L.rowH + 3;
    ctx.fillStyle = col.bg;
    ctx.strokeStyle = col.border;
    ctx.lineWidth = 1;
    ctx.fillRect(Math.round(bx), Math.round(by), w, h);
    ctx.strokeRect(Math.round(bx) + 0.5, Math.round(by) + 0.5, w - 1, h - 1);
    ctx.fillStyle = col.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, Math.round(bx) + 5, Math.round(by) + h / 2 + 0.5);
    ctx.restore();
  }

  /** One launch mark at x on the line whose top is y0. */
  _drawLaunchMark(mark, x, y0, rowH, emph) {
    const { ctx } = this;
    const col = this._col;
    const k = emph ? 1.5 : 1;
    ctx.save();
    if (mark.kind === 't0') {
      // a flag: stem through the line, pennant on top
      ctx.strokeStyle = col.t0;
      ctx.lineWidth = emph ? 3 : 2;
      ctx.beginPath(); ctx.moveTo(x, y0 - 8 * k); ctx.lineTo(x, y0 + rowH + 3); ctx.stroke();
      ctx.fillStyle = col.t0;
      ctx.strokeStyle = col.bg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y0 - 8 * k); ctx.lineTo(x + 10 * k, y0 - 4.5 * k); ctx.lineTo(x, y0 - 1 * k);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (mark.kind === 'sound') {
      // a thin line through the line, a small triangle pointing down onto it
      ctx.strokeStyle = col.sound;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = emph ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + rowH); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col.sound;
      ctx.strokeStyle = col.bg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 5 * k, y0 - 4 * k); ctx.lineTo(x + 5 * k, y0 - 4 * k); ctx.lineTo(x, y0 + 3 * k);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (mark.kind === 'boom') {
      // a diamond on a line through the row; hollow on a dashed line when the landing time is assumed
      ctx.strokeStyle = col.boom;
      ctx.lineWidth = emph ? 2 : 1.25;
      if (mark.assumed) ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + rowH + 2); ctx.stroke();
      ctx.setLineDash([]);
      const r = 5 * k;
      ctx.beginPath();
      ctx.moveTo(x, y0 - 1 - r); ctx.lineTo(x + r, y0 - 1); ctx.lineTo(x, y0 - 1 + r); ctx.lineTo(x - r, y0 - 1);
      ctx.closePath();
      if (mark.assumed) {
        ctx.fillStyle = col.bg;
        ctx.fill();
        ctx.strokeStyle = col.boom;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = col.boom;
        ctx.fill();
        ctx.strokeStyle = col.bg;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // --- the marks under a moment, and the box that says what they are -----------------------
  /** The marks under moment ms on its line, nearest first: within HIT_PX, or minTolMs for the keyboard cursor. */
  _hitsAt(ms, minTolMs = 0) {
    if (!this.day || ms == null) return [];
    const L = this._layout();
    const p = pointAtTime(ms, this.rows, L.rowMs);
    if (!p) return [];
    const row = this.rows[p.row];
    const onRow = this._hitItems().filter((it) => it.timeMs >= row.startMs && it.timeMs < row.endMs);
    return markHits(onRow, ms, Math.max(minTolMs, (HIT_PX * L.rowMs) / L.plotW));
  }

  /** Where a mark is drawn, for placing the box. */
  _anchor(ms) {
    const L = this._layout();
    const p = pointAtTime(ms, this.rows, L.rowMs);
    if (!p) return null;
    const y0 = L.top + p.row * L.rowH;
    return { x: this._xOf(L, p.f), top: y0 - 9, bottom: y0 + L.rowH + 3, width: this.canvas.clientWidth };
  }

  _hideTip() { hideTip(this.tip); }

  /** Keep only hits whose marks are still shown. */
  _refreshHits() {
    const items = this._hitItems();
    this.hits = this.hits.filter((h) => items.some((it) => it.mark === h.mark));
    if (!this.hits.length) this._hideTip();
  }

  /** Show what is at moment ms (pointer or cursor): the marks there, if any. */
  _explain(ms) {
    const before = this.hits;
    this.hits = this._hitsAt(ms, this.keyboard ? KEY_TOL_MS : 0);
    if (this.hits.length) showTip(this.tip, tipBlocks(this.hits, this.day.tz), this._anchor(this.hits[0].timeMs));
    else this._hideTip();
    this.canvas.style.cursor = this.hits.length && !this.keyboard ? 'pointer' : '';
    if (before.length !== this.hits.length || before.some((h, i) => h.mark !== this.hits[i]?.mark)) this.draw();
  }

  _say(ms) {
    if (!this.live) return;
    this.live.setAttribute('aria-live', 'polite');
    const p = pointAtTime(ms, this.rows, this._layout().rowMs);
    const marks = this.hits.length ? `. ${tipBlocks(this.hits, this.day.tz).map(sayBlock).join('. ')}` : '';
    this.live.textContent = p ? `${fmtWhen(ms, this.day.tz, { seconds: false })}, line ${p.row + 1} of ${this.rows.length}${marks}` : '';
  }

  /**
   * The readout under the plot for the pointer: the time there and what a click does (not
   * read aloud: it changes with every move); its first words when ms is null.
   */
  _sayPointer(ms) {
    if (!this.live) return;
    this.live.setAttribute('aria-live', 'off');
    const p = ms == null ? null : pointAtTime(ms, this.rows, this._layout().rowMs);
    if (!p) { this.live.textContent = this.hint; return; }
    const hit = this.hits[0]?.type;
    const what = hit === 'flag' ? 'click to zoom in on this launch' : hit === 'mark' ? 'click to zoom in on your mark' : 'click to zoom in here';
    // to the second, as a click zooms there (UTC and local from the same instant)
    const s = Math.round(ms / 1000) * 1000;
    this.live.textContent = `Pointer: ${fmtWhen(s, this.day.tz)}, line ${p.row + 1} of ${this.rows.length} · ${what}`;
  }

  /** A click or Enter at ms: the mark there, or the moment. */
  _use(ms) {
    const hit = this._hitsAt(ms, this.keyboard ? KEY_TOL_MS : 0)[0];
    const how = { keyboard: this.keyboard };
    if (hit?.type === 'flag') this.onPickFlag(hit.flag, hit.mark, how);
    else if (hit?.type === 'mark') this.onPickMark(hit.mark, how);
    else this.onPick(ms, how);
  }

  // --- interaction -----------------------------------------------------------------------
  _hit(e) {
    const r = this.canvas.getBoundingClientRect();
    return timeAtPoint(e.clientX - r.left, e.clientY - r.top, this._layout());
  }

  _wire() {
    const c = this.canvas;
    let down = null;
    c.addEventListener('pointerdown', (e) => {
      if (this.day) down = { x: e.clientX, y: e.clientY };
    });
    c.addEventListener('pointerup', (e) => {
      if (!down || !this.day) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8;
      down = null;
      if (moved) return; // a drag, not a click
      const hit = this._hit(e);
      if (!hit) return;
      this.keyboard = false;
      this.cursorMs = null;
      this._use(hit.ms);
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.day || e.pointerType === 'touch') return;
      const hit = this._hit(e);
      const ms = hit ? hit.ms : null;
      if (ms === this.hoverMs) return;
      this.hoverMs = ms;
      this.keyboard = false;
      if (ms == null) {
        this.hits = [];
        this._hideTip();
        c.style.cursor = '';
      } else this._explain(ms);
      this._sayPointer(ms);
      this.draw();
    });
    c.addEventListener('pointerleave', () => {
      this.hoverMs = null;
      if (this.cursorMs == null) { this.hits = []; this._hideTip(); this._sayPointer(null); }
      c.style.cursor = '';
      this.draw();
    });
    c.addEventListener('keydown', (e) => {
      if (!this.day) return;
      const { startMs, endMs } = this.day;
      const rowMs = this.rowMin * MIN_MS;
      let ms = this.cursorMs ?? (this.zoom ? (this.zoom.startMs + this.zoom.endMs) / 2 : startMs);
      const k = e.key;
      if (k === 'ArrowLeft') ms -= (e.shiftKey ? 5 : 1) * MIN_MS;
      else if (k === 'ArrowRight') ms += (e.shiftKey ? 5 : 1) * MIN_MS;
      else if (k === 'ArrowUp') ms -= rowMs;
      else if (k === 'ArrowDown') ms += rowMs;
      else if (k === 'Home') ms = startMs;
      else if (k === 'End') ms = endMs - MIN_MS;
      else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        this.keyboard = true;
        this.cursorMs = Math.max(startMs, Math.min(endMs - 1, ms));
        this._use(this.cursorMs);
        this.draw();
        return;
      } else if (k === 'Escape') {
        if (this.cursorMs == null) return;
        this.cursorMs = null;
        this.hits = [];
        this._hideTip();
        this.draw();
        return;
      } else return;
      e.preventDefault();
      this.keyboard = true;
      this.cursorMs = Math.max(startMs, Math.min(endMs - 1, ms));
      this._explain(this.cursorMs);
      this._say(this.cursorMs);
      this.draw();
    });
    c.addEventListener('blur', () => {
      if (this.cursorMs == null) return;
      this.cursorMs = null;
      this.hits = [];
      this._hideTip();
      if (this.hoverMs == null) this._sayPointer(null);
      this.draw();
    });
  }
}
