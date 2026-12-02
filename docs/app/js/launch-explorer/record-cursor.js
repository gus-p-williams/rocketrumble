// The record section by keyboard (R3 A-05): a cursor that the arrow keys move in time and
// from trace to trace, and the readout under the plots (the same words for the mouse and the
// keys). Pure functions, tested in tests/launch-explorer-cursor.test.js; record-section-view.js
// draws the cursor and listens for the keys.

/** Left and Right move the cursor this many seconds; with Shift, BIG_STEP_SEC. */
export const STEP_SEC = 5;
export const BIG_STEP_SEC = 60;

/**
 * Where a key moves the cursor.
 * - ArrowLeft, ArrowRight: STEP_SEC earlier or later (Shift: BIG_STEP_SEC), to the next
 *   whole step, inside the window;
 * - Home, End: the start or end of the window;
 * - ArrowUp, ArrowDown: the trace above or below (nearer to or farther from the pad);
 * - Enter: choose the trace at the cursor (select is true when there is one).
 * Other keys give null, so the page keeps its usual behavior for them (Tab, Space, ...).
 * @param {{sec:number, idx:number}} at the cursor: seconds after liftoff, and a row index
 * @param {string} key KeyboardEvent.key
 * @param {{shift?:boolean, preSec:number, postSec:number, rows:number}} o rows: traces in the panel
 * @returns {{sec:number, idx:number, select:boolean}|null}
 */
export function cursorKey(at, key, { shift = false, preSec, postSec, rows }) {
  const clampSec = (s) => Math.max(-preSec, Math.min(postSec, s));
  const clampIdx = (i) => Math.max(0, Math.min(Math.max(0, rows - 1), i));
  const step = shift ? BIG_STEP_SEC : STEP_SEC;
  let sec = Number.isFinite(at?.sec) ? clampSec(at.sec) : 0;
  let idx = clampIdx(Number.isFinite(at?.idx) ? at.idx : 0);
  switch (key) {
    case 'ArrowRight': sec = clampSec(Math.floor(sec / step + 1e-9) * step + step); break;
    case 'ArrowLeft': sec = clampSec(Math.ceil(sec / step - 1e-9) * step - step); break;
    case 'Home': sec = -preSec; break;
    case 'End': sec = postSec; break;
    case 'ArrowUp': idx = clampIdx(idx - 1); break;
    case 'ArrowDown': idx = clampIdx(idx + 1); break;
    case 'Enter': return { sec, idx, select: rows > 0 };
    default: return null;
  }
  return { sec, idx, select: false };
}

/**
 * True when sec is inside a trace's launch window (lib/arrivals.js phaseWindows) and in no
 * boom window: the only times when an apparent speed from the pad means anything. Before
 * the window no sound from the pad can have arrived; a boom comes from the landing zone.
 * @param {number} sec seconds after liftoff
 * @param {{launch:[number, number], booms?:Array<{from:number, to:number}>}|null|undefined} win
 */
export function inLaunchWindow(sec, win) {
  if (!win?.launch || !(sec > 0)) return false;
  const [from, to] = win.launch;
  if (!(sec >= from && sec <= to)) return false;
  return !(win.booms || []).some((b) => sec >= b.from && sec <= b.to);
}

/** UTC clock time to the whole second, e.g. '07:41:03'. */
export function utcClock(ms) {
  return new Date(Math.round(ms / 1000) * 1000).toISOString().slice(11, 19);
}

/**
 * The readout for a moment on the record section: the time after liftoff and in UTC (to the
 * whole second, as a pick is written) and, with a trace, its name and distance. Inside the
 * trace's launch window only, the apparent speed from the pad (distance ÷ time since
 * liftoff): not the sound's speed along its path, which may have started high up and later.
 * @param {number} sec seconds after liftoff
 * @param {{label:string, dPad:number, win?:{launch:[number, number], booms?:Array<{from:number, to:number}>}}|null} row
 *   the trace there, if any; win: its windows (phaseWindows), without which no speed is given
 * @param {{how?:'mouse'|'key', t0Ms?:number}} [opt] how: how to open the trace (a click, or
 *   Enter); t0Ms: liftoff (ms since 1970), for the UTC time
 * @returns {string}
 */
export function readoutText(sec, row, { how = 'mouse', t0Ms = NaN } = {}) {
  const sign = sec >= 0 ? '+' : '−';
  const utc = Number.isFinite(t0Ms) ? `, ${utcClock(t0Ms + sec * 1000)} UTC` : '';
  const t = `${sign}${Math.abs(sec / 60).toFixed(2)} min (${sign}${Math.abs(sec).toFixed(0)} s) after liftoff${utc}`;
  if (!row) return t;
  const speed = inLaunchWindow(sec, row.win) ? `; apparent speed from the pad ${(row.dPad / sec).toFixed(2)} km/s` : '';
  const open = how === 'key' ? 'Enter opens its spectrogram below.' : 'Click for its spectrogram.';
  return `${t} · ${row.label}, ${row.dPad.toFixed(1)} km${speed}. ${open}`;
}

/**
 * The readout for a row's size label (right of the plot): the row and its sizes on one line,
 * and what they are.
 * @param {{label:string, dPad:number, scaleNote:string}} row scaleNote: "launch 64 µm/s · max
 *   380 µm/s" (launch scale) or "max 380 µm/s" (each trace to its own peak)
 * @param {{how?:'mouse'|'key'}} [opt]
 * @returns {string}
 */
export function rowReadoutText(row, { how = 'mouse' } = {}) {
  const what = /^launch\b/.test(row.scaleNote || '')
    ? 'the largest swings in its launch window and in the whole record'
    : 'the largest swing in the whole record';
  const open = how === 'key' ? 'Enter opens its spectrogram below.' : 'Click for its spectrogram.';
  return `${row.label}, ${row.dPad.toFixed(1)} km: ${row.scaleNote} (${what}). ${open}`;
}
