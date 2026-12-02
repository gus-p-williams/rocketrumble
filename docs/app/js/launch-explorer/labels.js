// Words that go with the Explorer's numbers: the "approx." tag beside amplitude units
// (R4 P-03), the calibration column of the downloaded table, and the caption of the
// spectrogram's color bar (R4 P-04). Pure functions, tested in
// tests/launch-explorer-labels.test.js. How far to trust each channel's amplitudes comes
// from lib/units.js amplitudeTrust.
import { psdUnitLabel } from '../lib/spectral.js';

/**
 * How the detail spectrogram sets its colors (lib/spectral.js dbRange): the top is the
 * loudest point of the picture, the bottom the 20th percentile of its points, but never
 * more than 60 dB below the top.
 */
export const SPEC_SCALE = Object.freeze({ lowPercentile: 20, maxRangeDb: 60 });

/**
 * An amplitude text with the trust tag after it: ('3.1 µm/s', 'approx.') -> '3.1 µm/s, approx.'.
 * No tag, or no value ('–'), gives the text as it is.
 * @param {string} text
 * @param {string} [tag] amplitudeTrust(...).tag
 */
export function withTag(text, tag) {
  return tag && text && text !== '–' ? `${text}, ${tag}` : text;
}

/**
 * The tag for a value made from two channels (a ratio): 'approx.' when either one is.
 * @param {...{tag?:string}|null} trusts
 */
export function jointTag(...trusts) {
  return trusts.some((t) => t?.tag) ? 'approx.' : '';
}

/**
 * The downloaded table's calibration column for one channel in one band: how far to trust
 * its amplitudes. Written on every row, so a row copied elsewhere keeps it.
 * @param {{approx:boolean, checked:boolean, notes:string[]}|null} trust amplitudeTrust(...)
 * @returns {string}
 */
export function calibrationText(trust) {
  if (!trust) return '';
  if (trust.checked && !trust.approx) {
    return 'checked: the full response is within 70-140% of the stated sensitivity at the band edges';
  }
  return ['approx.', ...(trust.notes || [])].join(' ');
}

const dB = (v) => String(Math.round(v)).replace('-', '−');

/**
 * The caption beside the spectrogram's color bar: the unit, and how the colors are scaled.
 * @param {{unit:string, lo:number, hi:number, approx?:boolean}} s unit 'Pa' or 'm/s'; lo, hi
 *   the dB at the bottom and top of the color bar
 * @returns {string}
 */
export function spectrogramCaption({ unit, lo, hi, approx = false }) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return 'There is not enough data here for a spectrogram.';
  const { lowPercentile, maxRangeDb } = SPEC_SCALE;
  const unitText = `${psdUnitLabel(unit)}${approx ? ', approx. (one sensitivity for every frequency, right only in the sensor\'s flat band)' : ''}`;
  return `Color bar: power per hertz in ${unitText}. The colors are scaled to this view: the top `
    + `(${dB(hi)} dB) is its loudest point, the bottom (${dB(lo)} dB) the ${lowPercentile}th percentile of `
    + `its points, at most ${maxRangeDb} dB below the top. So a color can stand for a different level `
    + 'on another sensor; the waveform above gives the sizes.';
}
