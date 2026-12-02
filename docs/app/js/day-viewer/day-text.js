// The Station Day Viewer's words that come from small rules: the mark form's time field, the
// context a mark takes from the view (channel, unit, band), the note shown in the zoom after a
// click, the summary's distance to the day's pads, and what to say when a live day could not
// be loaded. Pure functions (no page), so tests/day-viewer-text.test.js can check them.

/** The minus sign shown on the page (U+2212); files and addresses keep ASCII '-'. */
export const MINUS = '−';

/**
 * Text for the page with a real minus sign: '-1.99 µm/s' -> '−1.99 µm/s', 'UTC -7 h' ->
 * 'UTC −7 h'. Only a hyphen before a digit (or a decimal point and a digit) at the start or
 * after a space, '(', '±', '=' or ':' is changed, so ranges ('1-10'), dates and codes stay.
 * @param {string} text
 */
export function withMinus(text) {
  return String(text).replace(/(^|[\s(±=:])-(?=\d|\.\d)/g, `$1${MINUS}`);
}

/**
 * The mark form's time, typed in UTC on the day shown: 'HH:MM', 'HH:MM:SS' or with tenths
 * ('07:47:20.3'; more digits are read and rounded to a tenth by the mark). Hours 0 to 23.
 * @param {string} text
 * @returns {{sec:number}|{error:string}} seconds after midnight UTC
 */
export function readClock(text) {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/.exec(String(text ?? '').trim());
  if (!m || +m[1] > 23 || +m[2] > 59 || Number(m[3] ?? 0) >= 60) {
    return { error: 'Write the time as HH:MM:SS in UTC, with tenths if you have them, for example 07:47:20.3.' };
  }
  return { sec: (+m[1] * 60 + +m[2]) * 60 + Number(m[3] ?? 0) };
}

/**
 * The uncertainty typed in the "±" field: seconds, 0 or more ('1', '0.5', '2,5' with a comma).
 * @param {string} text
 * @returns {{sec:number}|{error:string}}
 */
export function readUncertainty(text) {
  const s = String(text ?? '').trim().replace(',', '.');
  const v = s === '' ? NaN : Number(s);
  if (!Number.isFinite(v) || v < 0) {
    return { error: 'Give the ± in seconds (0 or more): how far off your time could be, for example 1 or 0.5.' };
  }
  return { sec: v };
}

/**
 * What a mark takes from the view it was made in (lib/day-view.js makeMark's chan, unit and
 * band): the channel as location.channel ('HHZ', '32.BDF'), the unit of the values shown
 * ('m/s', 'Pa', or 'counts' when the record could not be converted) and the band ('1–10 Hz',
 * or 'raw' when the trace is not band-passed).
 * @param {{loc?:string, cha:string}} station
 * @param {string} unit
 * @param {{lo:number, hi:number}|null} band
 */
export function markContext(station, unit, band) {
  const loc = station?.loc && station.loc !== '--' ? station.loc : '';
  return {
    chan: station?.cha ? `${loc ? `${loc}.` : ''}${station.cha}` : '',
    unit: unit || '',
    band: band ? `${band.lo}–${band.hi} Hz` : 'raw',
  };
}

/**
 * The context in words beside the mark form: 'HHZ · m/s · 1–10 Hz', 'HHZ · m/s · unfiltered'.
 * @param {{chan:string, unit:string, band:string}} c markContext
 */
export function contextText(c) {
  return [c.chan, c.unit, c.band === 'raw' ? 'unfiltered (raw)' : c.band].filter(Boolean).join(' · ');
}

/**
 * The note shown under the zoom's trace after a click (or Enter) on the zoom: the time is in
 * the mark form, which still needs the ± and a note. The words around the link to the form.
 * @param {string} timeText e.g. '07:44:10.3' (lib/day-view.js markTimeText)
 * @returns {{before:string, link:string, after:string}}
 */
export function pickedWords(timeText) {
  return {
    before: `${timeText} UTC is in `,
    link: 'Your marks',
    after: ' below: add the ± and a note, then Add the mark.',
  };
}

/**
 * The summary's distances to the day's pads: one per pad, in liftoff order ('98 km from
 * LC-39A'), from the flags of the launches shown; the site's main pad when there is none.
 * @param {Array<{dPadKm:number|null, padName?:string|null}>} pads one per flag, its launch's pad name
 * @param {{name:string, dKm:number}|null} mainPad the site's main pad and its distance
 * @returns {string} '' when nothing is known
 */
export function padDistanceText(pads, mainPad) {
  const seen = new Set();
  const parts = [];
  for (const p of pads ?? []) {
    if (!p?.padName || !Number.isFinite(p.dPadKm) || seen.has(p.padName)) continue;
    seen.add(p.padName);
    parts.push(`${p.dPadKm.toFixed(0)} km from ${p.padName}`);
  }
  if (parts.length) return parts.join(', ');
  return mainPad && Number.isFinite(mainPad.dKm) ? `${mainPad.dKm.toFixed(0)} km from ${mainPad.name}` : '';
}

/**
 * Why a live day did not open, in words: the data center's reason, then what to do. A center
 * that failed as a whole (lib's Missing entry has `failure`: network, http, timeout or
 * unreadable) is not the reader's mistake: try again later (or open the offline copy offered
 * under it). A center that answered but has no such channel that day: check the code and the
 * day.
 * @param {{code:string, date:string, missing?:{reason?:string, failure?:string}|null, offer?:boolean}} x
 */
export function channelErrorText({ code, date, missing = null, offer = false }) {
  const reason = missing?.reason || 'not found';
  if (missing?.failure) {
    return `${code} on ${date}: ${reason}. Try again later${offer ? ', or open the offline copy offered below' : ''}.`;
  }
  return `${code} on ${date}: ${reason}. Check the code and the day, or pick a station from the list.`;
}

/**
 * Whether an hour's request failed (the center could not be reached, answered with an error
 * or not in time), as opposed to answering "no data": only failures are worth trying again.
 * @param {{trace?:object|null, reason?:string|null, failure?:string|null}} p
 */
export function pieceFailed(p) {
  if (p.trace) return false;
  if (p.failure) return true;
  return !!p.reason && !/^no data\b/i.test(p.reason);
}

/**
 * Why a live day has nothing to show: every hour failed (try again later), or the center
 * answered but holds nothing for that channel and day.
 * @param {{code:string, date:string, pieces:Array<{trace?:object|null, reason?:string|null, failure?:string|null}>, offer?:boolean}} x
 */
export function noRecordText({ code, date, pieces, offer = false }) {
  const whyOf = (list) => [...new Set(list.map((p) => p.reason).filter(Boolean))].join('; ');
  const failed = pieces.filter(pieceFailed);
  const orOffer = offer ? ', or open the offline copy offered below' : '';
  if (failed.length && failed.length === pieces.length) {
    const why = whyOf(failed);
    return `${code} on ${date} could not be loaded${why ? `: ${why}` : ''}. Try again later${orOffer}.`;
  }
  if (failed.length) {
    return `No data came back for ${code} on ${date}: ${failed.length} of ${pieces.length} hours failed `
      + `(${whyOf(failed)}) and the center had no data for the others. Try again later${orOffer}.`;
  }
  const why = whyOf(pieces);
  return `No data for ${code} on ${date}${why ? ` (${why})` : ''}. Try another day or station.`;
}
