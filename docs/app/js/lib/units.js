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

/**
 * `value` in the first unit whose threshold it reaches, to `digits` significant figures.
 * @param {Array<[number, string, number]>} units [threshold, label, size of one label unit]
 */
function scaled(value, units, digits) {
  const a = Math.abs(value);
  if (!Number.isFinite(a)) return '–';
  const [, label, size] = units.find(([t]) => a >= t) || units[units.length - 1];
  return `${Number((value / size).toPrecision(digits))} ${label}`;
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
  return `${Number(value.toPrecision(digits))}${unit ? ` ${unit}` : ''}`;
}
