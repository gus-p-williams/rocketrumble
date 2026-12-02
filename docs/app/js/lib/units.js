// From digitizer counts to physical units: ground velocity (m/s) or air pressure (Pa).
// Pure functions.
//
// A sensor turns ground motion or a pressure change into a voltage, and the digitizer turns
// the voltage into whole numbers ("counts"). The station metadata gives the overall
// sensitivity: how many counts one unit (one m/s, one Pa) makes, at one reference frequency.
// Dividing by it gives physical units.
//
// That single number is exact only inside the sensor's flat band (for a broadband
// seismometer, roughly 0.01–40 Hz; for a 1 Hz geophone, about 1–40 Hz; for an infrasound
// sensor, roughly 0.02 Hz up to a few tens of Hz), which covers launch rumble and sonic
// booms. Outside it, the full instrument response would be needed (see response.js).

import { bandResponse } from './response.js';

/** Canonical units string: "M/S", "M", "M/S**2", "PA" (or the input upper-cased). */
function canon(units) {
  return String(units || '').toUpperCase().replace(/\s+/g, '').replace('M/S^2', 'M/S**2')
    .replace('M/S/S', 'M/S**2');
}

/** Pascals per one of these pressure units (null: not a pressure unit). */
function pascalsPer(u) {
  if (/^(PA|PASCALS?|PASCAL\(S\))$/.test(u)) return 1;
  if (/^(HPA|MBAR|MILLIBARS?|MILLIBAR\(S\))$/.test(u)) return 100;
  if (/^(KPA|KILOPASCALS?)$/.test(u)) return 1000;
  return null;
}

/**
 * What a channel's sensitivity describes.
 * @param {{sensitivity?:number, sensitivityFreq?:number, units?:string}} ch
 * @returns {{kind:'velocity'|'displacement'|'acceleration'|'pressure'|null, countsPerUnit:number|null,
 *   freqHz:number|null, units:string}} for pressure, countsPerUnit is counts per Pa
 */
export function sensitivityInfo(ch) {
  const u = canon(ch?.units);
  const s = Math.abs(Number(ch?.sensitivity));
  const perPa = pascalsPer(u);
  const kind = u === 'M/S' ? 'velocity' : u === 'M' ? 'displacement'
    : u === 'M/S**2' ? 'acceleration' : perPa ? 'pressure' : null;
  const ok = Number.isFinite(s) && s > 0;
  return {
    kind: kind && ok ? kind : null,
    countsPerUnit: ok ? (perPa ? s / perPa : s) : null,
    freqHz: Number.isFinite(Number(ch?.sensitivityFreq)) ? Number(ch.sensitivityFreq) : null,
    units: u,
  };
}

/**
 * Counts per (m/s) of ground velocity, or null if the channel can't give velocity.
 *
 * Some short-period stations describe their sensitivity in counts per metre of
 * displacement at a reference frequency f, although the sensor itself measures
 * velocity. A wave with displacement amplitude D has velocity amplitude
 * 2πf·D, so the velocity sensitivity is the displacement one divided by 2πf.
 * That conversion is right at f and close to it within the flat band; it is
 * flagged as approximate.
 *
 * Accelerometers (m/s²) return null: their counts need integrating, not just
 * dividing, to become velocity. Pressure sensors return null too.
 * @returns {{countsPerMps:number, approx:boolean}|null}
 */
export function velocitySensitivity(ch) {
  const info = sensitivityInfo(ch);
  if (info.kind === 'velocity') return { countsPerMps: info.countsPerUnit, approx: false };
  if (info.kind === 'displacement' && info.freqHz > 0) {
    return { countsPerMps: info.countsPerUnit / (2 * Math.PI * info.freqHz), approx: true };
  }
  return null;
}

/**
 * 'pressure' for an infrasound sensor or barometer (the channel code's second letter is D,
 * as in HDF or BDF, or the units are a pressure), else 'seismic'.
 * @param {{cha:string, units?:string}} ch
 */
export function channelKind(ch) {
  return String(ch?.cha ?? '')[1]?.toUpperCase() === 'D' || pascalsPer(canon(ch?.units)) ? 'pressure' : 'seismic';
}

/**
 * The physical quantity a channel records, from its metadata.
 * - kind, unit: what the stated sensitivity measures: 'pressure' ('Pa'), 'velocity'
 *   ('m/s'), 'displacement' ('m'), 'acceleration' ('m/s²'), or null (unit null) when the
 *   units are unknown or the sensitivity is missing.
 * - countsPerUnit: counts per one `unit` (hPa and mbar are turned into counts per Pa).
 * - approx: true when toPhysical's result is only approximate (a displacement
 *   sensitivity turned into velocity at its reference frequency).
 * @param {{sensitivity?:number, sensitivityFreq?:number, units?:string}} ch
 * @returns {{kind:'pressure'|'velocity'|'displacement'|'acceleration'|null, unit:string|null,
 *   countsPerUnit:number|null, approx:boolean}}
 */
export function physicalUnits(ch) {
  const info = sensitivityInfo(ch);
  const unit = { pressure: 'Pa', velocity: 'm/s', displacement: 'm', acceleration: 'm/s²' }[info.kind] ?? null;
  return {
    kind: info.kind,
    unit,
    countsPerUnit: info.kind ? info.countsPerUnit : null,
    approx: info.kind === 'displacement',
  };
}

/**
 * A trace's data (counts) converted to ground velocity in m/s, or null when the
 * channel's metadata can't give velocity. NaN gaps stay NaN.
 * @param {ArrayLike<number>} data counts
 * @param {object} ch channel metadata (see fdsn.js StationChannel)
 * @returns {{data:Float32Array, approx:boolean}|null}
 */
export function toVelocity(data, ch) {
  const v = velocitySensitivity(ch);
  if (!v) return null;
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = data[i] / v.countsPerMps;
  return { data: out, approx: v.approx };
}

/**
 * A trace's data (counts) in physical units: Pa for pressure sensors, m/s for seismometers
 * (velocity, or displacement sensitivity turned into velocity, approx). Null for
 * accelerometers and for channels without usable metadata. NaN gaps stay NaN.
 * One number (the overall sensitivity) is used, so the result is right in the flat band.
 * @param {ArrayLike<number>} data counts
 * @param {object} ch channel metadata (sensitivity, sensitivityFreq, units)
 * @returns {{data:Float32Array, unit:'Pa'|'m/s', approx:boolean}|null}
 */
export function toPhysical(data, ch) {
  const info = sensitivityInfo(ch);
  if (info.kind === 'pressure') {
    const out = new Float32Array(data.length);
    for (let i = 0; i < data.length; i++) out[i] = data[i] / info.countsPerUnit;
    return { data: out, unit: 'Pa', approx: false };
  }
  const v = toVelocity(data, ch);
  return v ? { data: v.data, unit: 'm/s', approx: v.approx } : null;
}

/** A number as text for people: negative with the minus sign '−' (U+2212), not a hyphen. */
const shown = (n) => String(n).replace(/^-/, '−');

/**
 * `value` in the first unit whose threshold it reaches, to `digits` significant figures, for
 * display ('−' for negative values; files keep plain numbers).
 * @param {Array<[number, string, number]>} units [threshold, label, size of one label unit]
 */
function scaled(value, units, digits) {
  const a = Math.abs(value);
  if (!Number.isFinite(a)) return '–';
  const [, label, size] = units.find(([t]) => a >= t) || units[units.length - 1];
  return `${shown(Number((value / size).toPrecision(digits)))} ${label}`;
}

/**
 * A ground speed in m/s written with a sensible unit, e.g. 3.2e-6 -> "3.2 µm/s".
 * Distant launches move the ground by nanometres to micrometres per second.
 */
export function formatVelocity(mps, digits = 2) {
  return scaled(mps, [[1, 'm/s', 1], [1e-3, 'mm/s', 1e-3], [1e-6, 'µm/s', 1e-6], [1e-9, 'nm/s', 1e-9]], digits);
}

/**
 * An air-pressure change in Pa written with a sensible unit: 0.31 -> "0.31 Pa",
 * 0.012 -> "12 mPa", 1500 -> "1.5 kPa". Pa is kept down to 0.1 Pa (tenths of a pascal are
 * typical for a launch heard 100 km away).
 */
export function formatPressure(pa, digits = 2) {
  return scaled(pa, [[1000, 'kPa', 1000], [0.1, 'Pa', 1], [1e-4, 'mPa', 1e-3], [1e-7, 'µPa', 1e-6]], digits);
}

/** A value in 'Pa', 'm/s' or another unit (counts, ...) written readably. */
export function formatAmplitude(value, unit, digits = 2) {
  if (unit === 'Pa') return formatPressure(value, digits);
  if (unit === 'm/s') return formatVelocity(value, digits);
  if (!Number.isFinite(value)) return '–';
  return `${shown(Number(value.toPrecision(digits)))}${unit ? ` ${unit}` : ''}`;
}

// --- How far to trust amplitudes in physical units (R4 P-03) ---------------------------------

/**
 * What the one-number conversion leaves out, for captions, tooltips and exported files.
 * Live data come with channel metadata only (no poles and zeros), so the apps cannot check
 * the response in the band shown.
 */
export const SINGLE_GAIN_NOTE = 'Approximate: counts divided by one number, the sensitivity in the '
  + 'station metadata. The full instrument response is not removed, so amplitudes can be off by '
  + 'tens of percent, and by more outside the sensor\'s flat band.';

// Short-period sensors (natural frequency in Hz) by model name, for descriptions that give no
// frequency. Makers' data sheets: Mark Products L-4C 1 Hz, L-22D 2 Hz, L-28 4.5 Hz; Geotech
// S-13 1 Hz; Geospace GS-11D 4.5 Hz.
const SHORT_PERIOD_MODELS = [
  [/\bL-?4(?:C|-?3D)?\b/i, 1], [/\bL-?22(?:D|E)?\b/i, 2], [/\bL-?28\b/i, 4.5],
  [/\bS-?13\b/i, 1], [/\bGS-?11D?\b/i, 4.5],
];

/**
 * The natural (corner) frequency in Hz of a short-period sensor (a geophone) named in a
 * text: a sensor description from the station metadata ("Mark Products L-4C"), or a note
 * such as config.js's "1 Hz geophone (L-4C): weak below 1 Hz" or a sample's "its poles are
 * those of a 2.0 Hz geophone". A frequency written next to "geophone" or "short period" wins;
 * else a known model. Null for broadband sensors, pressure sensors and unknown text.
 * @param {string|null|undefined} text
 * @returns {number|null}
 */
export function sensorCornerHz(text) {
  const s = String(text ?? '');
  if (!s) return null;
  if (/geophone|short[- ]?period/i.test(s)) {
    const m = /(\d+(?:\.\d+)?)\s*-?\s*Hz/i.exec(s);
    const f = m ? Number(m[1]) : NaN;
    if (f >= 0.5 && f <= 30) return f;
  }
  for (const [re, f] of SHORT_PERIOD_MODELS) if (re.test(s)) return f;
  return null;
}

/**
 * A geophone's output relative to its flat level at f Hz: a mass on a spring with natural
 * frequency f0 and damping h (0.7 is usual) gives (f/f0)² / sqrt((1 − (f/f0)²)² + (2h f/f0)²)
 * for ground velocity. About 1 well above f0; 0.71 at f0; falling as f² below it (a 2 Hz
 * geophone gives about a quarter at 1 Hz).
 * @param {number} f Hz
 * @param {number} f0 Hz
 * @param {number} [h=0.7]
 */
export function geophoneGain(f, f0, h = 0.7) {
  const x = f / f0;
  return (x * x) / Math.sqrt((1 - x * x) ** 2 + (2 * h * x) ** 2);
}

const pct = (x) => `${Math.round(100 * x)}%`;
const hz = (f) => `${Number(Number(f).toPrecision(3))} Hz`;

/**
 * How far to trust a channel's amplitudes in Pa or m/s in a band (R4 P-03).
 *
 * - A channel with its full response (the offline samples carry poles and zeros): the
 *   response is checked across the band; within 0.7 to 1.4 of the stated sensitivity at both
 *   edges the amplitudes count as checked, otherwise a note says how far off and which way.
 * - A channel without (live data): amplitudes are approximate (SINGLE_GAIN_NOTE). If the
 *   sensor is a geophone (sensorCornerHz of the metadata's description or of `note`) and the
 *   band reaches below its corner, a note says how much too small they are at the band's
 *   lower edge.
 * - A displacement sensitivity turned into velocity (physicalUnits(...).approx) is
 *   approximate too.
 * No band (the raw record, every frequency): approximate, since one number is right only in
 * the sensor's flat band.
 *
 * Show `tag` beside every amplitude unit (axis labels, readouts: "µm/s, approx.") and the
 * notes in a caption or tooltip and in exported files.
 * @param {{response?:{stages?:Array, sensitivity?:number}, sensor?:string, units?:string,
 *   sensitivity?:number, sensitivityFreq?:number}|null} meta channel metadata
 * @param {{lo:number, hi:number}|null} band Hz
 * @param {{note?:string}} [extra] e.g. config.js's station note
 * @returns {{approx:boolean, checked:boolean, tag:string, cornerHz:number|null, notes:string[]}}
 */
export function amplitudeTrust(meta, band, extra = {}) {
  const notes = [];
  let approx = false;
  let checked = false;
  const resp = meta?.response;
  const cornerHz = sensorCornerHz(meta?.sensor) ?? sensorCornerHz(extra.note);
  const hasBand = band && Number.isFinite(band.lo) && Number.isFinite(band.hi);
  if (resp?.stages?.length && resp.sensitivity > 0) {
    if (!hasBand) {
      approx = true;
      notes.push('The raw record holds every frequency; one sensitivity is right only in the sensor\'s flat band.');
    } else {
      const b = bandResponse(resp, band.lo, band.hi);
      if (b.worst >= 0.7 && b.worst <= 1.4) checked = true;
      else {
        approx = true;
        notes.push(`At ${hz(b.worstHz)} this sensor gives ${pct(b.worst)} of its stated sensitivity, `
          + `so amplitudes there look too ${b.worst < 1 ? 'small' : 'big'}.`);
      }
    }
  } else {
    approx = true;
    notes.push(SINGLE_GAIN_NOTE);
    if (cornerHz && (!hasBand || band.lo < cornerHz)) {
      const at = hasBand ? band.lo : cornerHz / 2;
      notes.push(`This sensor is a ${hz(cornerHz)} geophone: at ${hz(at)} it gives about `
        + `${pct(geophoneGain(at, cornerHz))} of its stated sensitivity, so amplitudes `
        + `${hasBand ? `in the ${hz(band.lo).replace(' Hz', '')}–${hz(band.hi)} band` : `below ${hz(cornerHz)}`} are too small.`);
    }
  }
  if (meta && physicalUnits(meta).approx) {
    approx = true;
    notes.push('The metadata give a displacement sensitivity at one frequency; it is turned into velocity at that frequency.');
  }
  return { approx, checked, tag: approx ? 'approx.' : '', cornerHz, notes };
}
