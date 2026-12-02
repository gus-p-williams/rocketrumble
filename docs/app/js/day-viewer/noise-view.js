// The Station Day Viewer's hourly noise chart, on a <canvas>: how hard the ground (or the
// air) moved in each hour of the day (lib/day-view.js hourlyNoise).
//
// For each hour: a bar up to the median of its 1-minute RMS values (the usual background),
// a whisker from the 10th to the 90th percentile (the quiet and the loud minutes), and a dot
// at the RMS of the whole hour, which a few loud minutes (a launch, a boom, a truck) pull up
// above the bar. The y axis is logarithmic by default (each step up is ten times more), so a
// quiet night and a loud afternoon both fit. Local night (6 PM to 6 AM at the station) is
// shaded, so the daily rhythm of wind, traffic and people shows. Liftoff times (T0) and the
// reader's marks are thin lines. Hours with no data are a short gray dash.
//
// Pointing at an hour shows its numbers in a small box; clicking it (or Enter) calls
// onPickHour with the hour's start. Keyboard: Tab to the chart, left and right choose an
// hour. When the amplitudes are approximate (lib/units.js amplitudeTrust), the tag
// "approx." heads the amplitude axis and follows every value in the box. Ported from the
// Shake project's shake-viewer/noise-view.js.
import { nightSpans, noiseAxis, axisFrac, markHits, localClock } from '../lib/day-view.js';
import { fmtUtc, tzAbbrev, HOUR_MS } from '../lib/day-time.js';
import { formatAmplitude } from '../lib/units.js';
import { tipBlocks, sayBlock, showTip, hideTip } from './mark-tip.js';

const TOP = 22; // the band's label
const LEFT = 66; // amplitude labels
const RIGHT = 12;
const FONT = '11px system-ui, sans-serif';
const HIT_PX = 6; // how close (px) to a mark's line the pointer must be to read it

export class NoiseView {
  /**
   * @param {HTMLCanvasElement} canvas width from the page's CSS (e.g. width: 100%; display:
   *   block); the view sets its height (opt.height)
   * @param {object} [opt]
   * @param {(hourStartMs:number)=>void} [opt.onPickHour] an hour was clicked (or Enter pressed)
   * @param {HTMLElement} [opt.tipEl] the hover box: absolutely positioned, a sibling of the
   *   canvas inside a position: relative wrapper
   * @param {HTMLElement} [opt.liveEl] optional visually hidden status line (aria-live)
   * @param {number} [opt.height=240] CSS px
   */
  constructor(canvas, { onPickHour, tipEl = null, liveEl = null, height = 240 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tip = tipEl;
    this.live = liveEl;
    this.onPickHour = onPickHour || (() => {});
    this.height = height;
    this.d = null; // {startMs, endMs, tz, hours, unit, bandLabel, tag}
    this.flags = [];
    this.marks = [];
    this.gaps = [];
    this.log = true;
    this.hover = -1;
    this.cursor = -1;
    this._frame = 0;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-roledescription', 'chart');
    canvas.setAttribute('aria-label', 'Noise in each hour of the day. Left and right arrows choose an hour; Enter opens it.');
    canvas.style.height = `${height}px`;
    this._readTheme();
    const onTheme = () => { this._readTheme(); this.draw(); };
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onTheme);
    new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    new ResizeObserver(() => this.resize()).observe(canvas);
    this._wire();
    this.resize();
  }

  /**
   * Show a day's hours (or nothing, with null).
   * @param {{startMs:number, endMs:number, tz:string|null, hours:ReturnType<typeof import('../lib/day-view.js').hourlyNoise>,
   *   unit:string, bandLabel:string, tag?:string}|null} d tag: 'approx.' when the amplitudes are
   *   approximate (amplitudeTrust), else ''
   */
  setData(d) {
    this.d = d && d.hours ? { ...d } : null;
    this._nights = this.d ? nightSpans(this.d.startMs, this.d.endMs, this.d.tz) : [];
    this.cursor = -1;
    this._hideTip();
    this.draw();
  }

  /** Launch flags (lib/day-flags.js); only their liftoff (T0) marks are drawn here. */
  setFlags(flags) { this.flags = flags || []; this.draw(); }

  /** The reader's marks: [{id, timeMs, note}]. */
  setMarks(marks) { this.marks = marks || []; this.draw(); }

  /** Stretches with no data, labeled: [{startMs, endMs, label}]. */
  setGaps(spans) { this.gaps = spans || []; this.draw(); }

  /** A logarithmic y axis (true, the default) or a linear one from zero. */
  setLog(on) { this.log = !!on; this.draw(); }

  resize() {
    if (this.canvas.style.height !== `${this.height}px`) this.canvas.style.height = `${this.height}px`;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const H = Math.max(1, Math.round(this.height * dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.draw();
  }

  _readTheme() {
    const s = getComputedStyle(this.canvas);
    const v = (name, fallback) => s.getPropertyValue(name).trim() || fallback;
    this._col = {
      bg: v('--trace-bg', '#ffffff'), text: v('--text', '#111827'), muted: v('--muted', '#5b6472'),
      grid: v('--grid', '#e8ebef'), border: v('--border', '#d9dde3'), bar: v('--dv-bar', '#64748b'),
      rms: v('--dv-rms', v('--accent', '#c2410c')), night: v('--dv-night', 'rgba(37, 99, 235, 0.07)'),
      t0: v('--dv-t0', '#15803d'), mark: v('--dv-mark', '#7c3aed'), gap: v('--dv-gap', '#6b7280'),
    };
  }

  get _geom() {
    const w = this.canvas.clientWidth;
    const h = this.height;
    const bottom = this.d?.tz ? 36 : 22;
    const plotW = Math.max(10, w - LEFT - RIGHT);
    const plotH = Math.max(10, h - TOP - bottom);
    const span = this.d ? this.d.endMs - this.d.startMs : 24 * HOUR_MS;
    return { w, h, bottom, plotW, plotH, span, barW: (plotW * HOUR_MS) / span };
  }

  _xOf(G, ms) { return LEFT + ((ms - this.d.startMs) / G.span) * G.plotW; }

  /** Redraw on the next animation frame. */
  draw() {
    if (this._frame) return;
    this._frame = requestAnimationFrame(() => { this._frame = 0; this._draw(); });
  }

  _draw() {
    const { ctx } = this;
    const dpr = window.devicePixelRatio || 1;
    const G = this._geom;
    const col = this._col;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = col.bg;
    ctx.fillRect(0, 0, G.w, G.h);
    ctx.font = FONT;
    const axis = this.d ? noiseAxis(this.d.hours, this.log) : null;
    if (!this.d || !axis) {
      ctx.fillStyle = col.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.d ? 'No data in this day.' : 'No record yet.', G.w / 2, G.h / 2);
      return;
    }
    const { startMs, endMs, tz, hours, unit, bandLabel, tag } = this.d;
    const base = TOP + G.plotH;
    const yOf = (v) => base - Math.max(0, Math.min(1, axisFrac(v, axis))) * G.plotH;

    // local night, lightly shaded and labeled
    for (const n of this._nights) {
      const x0 = this._xOf(G, n.startMs);
      const x1 = this._xOf(G, n.endMs);
      ctx.fillStyle = col.night;
      ctx.fillRect(x0, TOP, x1 - x0, G.plotH);
      const text = [`night at the station (6 PM–6 AM ${tzAbbrev(n.startMs, tz)})`, 'night'].find((t) => ctx.measureText(t).width + 8 <= x1 - x0);
      if (text) {
        ctx.fillStyle = col.muted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(text, x0 + 4, TOP + 3);
      }
    }

    // the band, over the plot
    ctx.fillStyle = col.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${bandLabel ? `${bandLabel} · ` : ''}bar: median 1-minute RMS · whisker: 10th to 90th percentile · dot: RMS of the hour`, LEFT, TOP - 7);

    // y grid and amplitude labels, headed by the amplitude tag
    ctx.textAlign = 'right';
    if (tag && unit !== 'counts') ctx.fillText(tag, LEFT - 6, TOP - 7);
    ctx.textBaseline = 'middle';
    for (const t of axis.ticks) {
      const y = Math.round(yOf(t)) + 0.5;
      ctx.strokeStyle = col.grid;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(LEFT, y); ctx.lineTo(LEFT + G.plotW, y); ctx.stroke();
      ctx.fillStyle = col.muted;
      ctx.fillText(t === 0 ? '0' : formatAmplitude(t, unit, 2), LEFT - 6, y);
    }

    // the hours
    hours.forEach((h, i) => {
      const x = this._xOf(G, h.startMs);
      const xc = x + G.barW / 2;
      const sel = i === this.hover || i === this.cursor;
      if (!Number.isFinite(h.median) && !Number.isFinite(h.rms)) { // no data: a short gray dash
        ctx.fillStyle = col.border;
        ctx.fillRect(x + G.barW * 0.25, base - 2, G.barW * 0.5, 2);
        return;
      }
      const fade = h.coverage < 0.5 ? 0.5 : 1; // an hour with less than half its data is drawn faint
      if (Number.isFinite(h.median)) {
        const y = yOf(h.median);
        ctx.globalAlpha = 0.55 * fade; // light enough for the whisker to read over it
        ctx.fillStyle = col.bar;
        ctx.fillRect(x + G.barW * 0.14, y, G.barW * 0.72, base - y);
      }
      ctx.globalAlpha = fade;
      if (Number.isFinite(h.p10) && Number.isFinite(h.p90)) {
        const y10 = Math.round(yOf(h.p10)) + 0.5;
        const y90 = Math.round(yOf(h.p90)) + 0.5;
        const cap = G.barW * 0.18;
        ctx.strokeStyle = col.text;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(xc, y10); ctx.lineTo(xc, y90);
        ctx.moveTo(xc - cap, y10); ctx.lineTo(xc + cap, y10);
        ctx.moveTo(xc - cap, y90); ctx.lineTo(xc + cap, y90);
        ctx.stroke();
      }
      if (Number.isFinite(h.rms) && (!this.log || h.rms > 0)) {
        ctx.fillStyle = col.rms;
        ctx.strokeStyle = col.bg;
        ctx.beginPath(); ctx.arc(xc, yOf(h.rms), sel ? 4 : 3, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (sel) {
        ctx.strokeStyle = col.text;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.75, TOP + 0.75, G.barW - 1.5, G.plotH - 1.5);
      }
    });

    // liftoff times and the reader's marks: thin lines, with a pennant or a dot on top
    for (const flag of this.flags) {
      for (const m of flag.marks || []) {
        if (m.kind !== 't0' || m.timeMs < startMs || m.timeMs >= endMs) continue;
        const x = Math.round(this._xOf(G, m.timeMs)) + 0.5;
        ctx.strokeStyle = col.t0;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, TOP); ctx.lineTo(x, base); ctx.stroke();
        ctx.fillStyle = col.t0;
        ctx.strokeStyle = col.bg;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, TOP); ctx.lineTo(x + 9, TOP + 4); ctx.lineTo(x, TOP + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    for (const m of this.marks) {
      if (m.timeMs < startMs || m.timeMs >= endMs) continue;
      const x = Math.round(this._xOf(G, m.timeMs)) + 0.5;
      ctx.strokeStyle = col.mark;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, TOP); ctx.lineTo(x, base); ctx.stroke();
      ctx.fillStyle = col.mark;
      ctx.beginPath(); ctx.arc(x, TOP + 2, 2.5, 0, 2 * Math.PI); ctx.fill();
    }

    // runs of hours with no data, labeled in the middle (shortened to fit)
    for (const g of this.gaps) {
      const x0 = Math.max(LEFT, this._xOf(G, g.startMs));
      const x1 = Math.min(LEFT + G.plotW, this._xOf(G, g.endMs));
      const text = [g.label, 'no data'].find((t) => t && ctx.measureText(t).width + 8 <= x1 - x0);
      if (!text) continue;
      ctx.fillStyle = col.gap;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, (x0 + x1) / 2, TOP + G.plotH * 0.6);
    }

    // x axis: UTC hours, with the local hour beneath
    const every = G.barW < 30 ? 3 : 2;
    ctx.textBaseline = 'top';
    ctx.strokeStyle = col.border;
    ctx.lineWidth = 1;
    for (let t = startMs; t <= endMs; t += every * HOUR_MS) {
      const x = Math.round(this._xOf(G, t)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base + 4); ctx.stroke();
      ctx.textAlign = t === startMs ? 'left' : t >= endMs ? 'right' : 'center';
      ctx.fillStyle = col.text;
      ctx.fillText(t >= endMs && t % (24 * HOUR_MS) === 0 ? '24:00' : fmtUtc(t, { seconds: false }), x, base + 5);
      if (tz) {
        ctx.fillStyle = col.muted;
        ctx.fillText(localClock(t, tz, { minutes: false }), x, base + 19);
      }
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = col.text;
    ctx.fillText('UTC', LEFT - 6, base + 5);
    if (tz) {
      ctx.fillStyle = col.muted;
      ctx.fillText(tzAbbrev(startMs, tz), LEFT - 6, base + 19);
    }
  }

  // --- the box and the hour under the pointer --------------------------------------------
  /** The box's lines for hour i: when, the median, the quiet to loud minutes, the hour's RMS, how much data. */
  _hourBlock(i) {
    const { tz, unit, tag } = this.d;
    const h = this.d.hours[i];
    // a value, then the tag ("66 mPa, approx."); a range carries the tag once, at its end
    const f = (v, withTag = true) => {
      const text = formatAmplitude(v, unit, 2);
      return withTag && tag && unit !== 'counts' && text !== '–' ? `${text}, ${tag}` : text;
    };
    const utc = `${fmtUtc(h.startMs, { seconds: false })}–${fmtUtc(h.endMs, { seconds: false }).replace(/^00:00$/, '24:00')} UTC`;
    const when = tz ? `${utc} (${localClock(h.startMs, tz)}–${localClock(h.endMs, tz)} ${tzAbbrev(h.startMs, tz)})` : utc;
    if (!Number.isFinite(h.rms)) return [when, 'No data in this hour'];
    const lines = [when];
    if (Number.isFinite(h.median)) {
      lines.push(`Median 1-minute RMS: ${f(h.median)}`);
      lines.push(`Quiet to loud minutes (10th to 90th percentile): ${f(h.p10, false)} to ${f(h.p90)}`);
    }
    lines.push(`RMS of the whole hour: ${f(h.rms)}`);
    lines.push(`Data: ${Math.round(h.coverage * 100)}% of the hour`);
    return lines;
  }

  /** Marks within HIT_PX of moment ms: liftoff times and the reader's marks. */
  _marksAt(ms) {
    const G = this._geom;
    const items = [
      ...this.flags.flatMap((flag) => (flag.marks || []).filter((m) => m.kind === 't0')
        .map((mark) => ({ type: 'flag', flag, mark, timeMs: mark.timeMs }))),
      ...this.marks.map((mark) => ({ type: 'mark', mark, timeMs: mark.timeMs })),
    ];
    return markHits(items, ms, (HIT_PX * G.span) / G.plotW);
  }

  _showHour(i, ms) {
    if (!this.d || i < 0) { this._hideTip(); return; }
    const G = this._geom;
    const marks = ms == null ? [] : this._marksAt(ms);
    const blocks = [...tipBlocks(marks, this.d.tz), this._hourBlock(i)];
    const x = ms == null ? LEFT + (i + 0.5) * G.barW : this._xOf(G, ms);
    showTip(this.tip, blocks, { x, top: TOP, bottom: TOP + 30, width: G.w });
  }

  _hideTip() { hideTip(this.tip); }

  /** The hour (index) and moment under the pointer, or {i: -1}. */
  _at(e) {
    if (!this.d) return { i: -1 };
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const G = this._geom;
    if (x < LEFT || x > LEFT + G.plotW || y < TOP - 4 || y > G.h) return { i: -1 };
    const ms = this.d.startMs + ((x - LEFT) / G.plotW) * G.span;
    const i = this.d.hours.findIndex((h) => ms >= h.startMs && ms < h.endMs);
    return { i, ms };
  }

  _pick(i) {
    if (!this.d || i < 0 || i >= this.d.hours.length) return;
    this.onPickHour(this.d.hours[i].startMs);
  }

  _wire() {
    const c = this.canvas;
    let down = null;
    c.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    c.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8;
      down = null;
      if (!moved) this._pick(this._at(e).i);
    });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const at = this._at(e);
      if (at.i !== this.hover) { this.hover = at.i; this.draw(); }
      c.style.cursor = at.i >= 0 ? 'pointer' : '';
      if (at.i < 0) this._hideTip(); else this._showHour(at.i, at.ms);
    });
    c.addEventListener('pointerleave', () => { this.hover = -1; this._hideTip(); this.draw(); });
    c.addEventListener('keydown', (e) => {
      if (!this.d) return;
      const n = this.d.hours.length;
      let i = this.cursor < 0 ? 0 : this.cursor;
      if (e.key === 'ArrowLeft') i = Math.max(0, i - 1);
      else if (e.key === 'ArrowRight') i = Math.min(n - 1, this.cursor < 0 ? 0 : i + 1);
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = n - 1;
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._pick(i); return; }
      else return;
      e.preventDefault();
      this.cursor = i;
      const h = this.d.hours[i];
      const inHour = [
        ...this.flags.flatMap((flag) => (flag.marks || []).filter((m) => m.kind === 't0')
          .map((mark) => ({ type: 'flag', flag, mark, timeMs: mark.timeMs }))),
        ...this.marks.map((mark) => ({ type: 'mark', mark, timeMs: mark.timeMs })),
      ].filter((it) => it.timeMs >= h.startMs && it.timeMs < h.endMs).sort((a, b) => a.timeMs - b.timeMs);
      const blocks = [...tipBlocks(inHour, this.d.tz), this._hourBlock(i)];
      showTip(this.tip, blocks, { x: LEFT + (i + 0.5) * this._geom.barW, top: TOP, bottom: TOP + 30, width: this._geom.w });
      if (this.live) this.live.textContent = blocks.map(sayBlock).join('. ');
      this.draw();
    });
    c.addEventListener('blur', () => { this.cursor = -1; this._hideTip(); this.draw(); });
  }
}
