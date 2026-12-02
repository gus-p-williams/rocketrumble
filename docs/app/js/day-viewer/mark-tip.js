// The small box that says what a mark is, on the helicorder and the hourly noise chart.
// Pointing at a mark (or moving the keyboard cursor onto it) shows, for a launch mark, its
// own tip lines from lib/day-flags.js (when liftoff was, when the sound or the booster's
// boom should arrive and why), and for one of the reader's marks, its time and note. The
// page provides the box: an absolutely positioned <div> beside the canvas, inside a wrapper
// with position: relative. Adapted from the Shake project's shake-viewer/mark-tip.js.
import { fmtLocal } from '../lib/day-time.js';
import { markTimeText } from '../lib/day-view.js';

const MAX_BLOCKS = 3;

/**
 * The box's text for these hits, one block of lines per mark (up to three, then
 * 'and N more'). The first line of each block is drawn bold.
 * - a launch mark {type: 'flag', flag, mark}: the mark's tip lines; sound and boom marks get
 *   the launch's name first (the liftoff tip already starts with it).
 * - a reader's mark {type: 'mark', mark}: 'Your mark, 07:41:02.3 UTC (12:41:02 AM PDT)', then
 *   its note, then what it was picked with ('± 1 s, HHZ, m/s, 1–10 Hz') when it says.
 * @param {Array<{type:'flag', flag:{name:string}, mark:{kind:string, tip?:string[], label?:string}}
 *   |{type:'mark', mark:{timeMs:number, note:string, uncSec?:number|null, chan?:string, unit?:string, band?:string}}>} hits
 * @param {string|null} tz the zone shown beside UTC (null: UTC only)
 * @returns {string[][]}
 */
export function tipBlocks(hits, tz) {
  const blocks = hits.slice(0, MAX_BLOCKS).map((h) => {
    if (h.type === 'mark') return markBlock(h.mark, tz);
    const tip = h.mark.tip?.length ? h.mark.tip : [h.mark.label ?? ''];
    return h.mark.kind === 't0' ? [...tip] : [h.flag.name, ...tip].filter(Boolean);
  });
  if (hits.length > MAX_BLOCKS) blocks.push([`and ${hits.length - MAX_BLOCKS} more`]);
  return blocks;
}

/** A reader's mark in the box: its time, its note, and the ± and view it was picked with. */
function markBlock(m, tz) {
  const t = Math.round(m.timeMs / 100) * 100; // local time from the tenth shown
  const utc = `${markTimeText(t)} UTC`;
  const lines = [`Your mark, ${tz ? `${utc} (${fmtLocal(t, tz)})` : utc}`, m.note || '(no note)'];
  const how = [m.uncSec != null ? `± ${m.uncSec} s` : '', m.chan, m.unit, m.band].filter(Boolean);
  if (how.length) lines.push(how.join(', '));
  return lines;
}

/** A block as one line of text, for a screen reader. */
export const sayBlock = (lines) => lines.join(', ');

/**
 * Fill the box and place it by a mark: centered on x, just above `top` if there is room,
 * otherwise just below `bottom`; kept inside the plot's width.
 * @param {HTMLElement|null} tip
 * @param {string[][]} blocks from tipBlocks (or any lines); empty hides the box
 * @param {{x:number, top:number, bottom:number, width:number}|null} at px in the wrapper
 */
export function showTip(tip, blocks, at) {
  if (!tip) return;
  if (!at || !blocks.length) { tip.hidden = true; return; }
  tip.replaceChildren(...blocks.map((lines) => {
    const div = document.createElement('div');
    lines.forEach((text, i) => {
      if (i) div.append(document.createElement('br'));
      if (i === 0) {
        const b = document.createElement('b');
        b.textContent = text;
        div.append(b);
      } else div.append(text);
    });
    return div;
  }));
  tip.hidden = false;
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  const above = at.top - 8 - h;
  tip.style.left = `${Math.round(Math.max(2, Math.min(at.width - w - 2, at.x - w / 2)))}px`;
  tip.style.top = `${Math.round(above >= 2 ? above : at.bottom + 8)}px`;
}

/** Hide the box. */
export function hideTip(tip) {
  if (tip) tip.hidden = true;
}
