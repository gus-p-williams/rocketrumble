// What the Explorer says when a data center failed as a whole (R5-03). The FDSN source
// (js/data/fdsn-source.js) marks each Missing entry from such a center with `failure`:
//   'network'     the request never got an answer (network blocked, or offline)
//   'http'        the center answered with an error; `status` is the HTTP code
//   'timeout'     no answer in time
//   'unreadable'  the answer could not be read
// and a reason in plain words that names the center ("SCEDC answered with an error (HTTP
// 500)"). Entries without `failure` are plain "no data" answers. Pure functions, tested in
// tests/launch-explorer-failures.test.js.

/** A reason for a failure that came without one (the center unnamed). */
function fallbackReason({ failure, status }) {
  switch (failure) {
    case 'network': return 'a data center could not be reached (network blocked or offline?)';
    case 'http': return `a data center answered with an error${Number.isFinite(status) ? ` (HTTP ${status})` : ''}`;
    case 'timeout': return 'a data center did not answer in time';
    case 'unreadable': return 'a data center sent data that could not be read';
    default: return 'a data center failed';
  }
}

/**
 * The failures among Missing entries (or channels holding the same fields), one per reason.
 * @param {Array<{failure?:string, status?:number, reason?:string}>} entries
 * @returns {Array<{failure:string, status?:number, reason:string}>}
 */
export function centerFailures(entries) {
  const out = [];
  const seen = new Set();
  for (const m of entries || []) {
    if (!m?.failure) continue;
    const reason = (m.reason || '').trim() || fallbackReason(m);
    if (seen.has(reason)) continue;
    seen.add(reason);
    out.push({ failure: m.failure, ...(Number.isFinite(m.status) ? { status: m.status } : {}), reason });
  }
  return out;
}

/**
 * The reasons in one phrase, centers that failed the same way named together: "SCEDC,
 * EarthScope and NCEDC answered with an error (HTTP 500); IRIS did not answer within 90 s".
 * A reason is "<center> <what happened>" (fdsn-source.js); the center is its first word.
 * @param {Array<{reason:string}>} fails centerFailures(...)
 */
export function joinReasons(fails) {
  const groups = new Map(); // what happened -> centers
  for (const { reason } of fails) {
    const at = reason.indexOf(' ');
    const [who, what] = at > 0 ? [reason.slice(0, at), reason.slice(at + 1)] : ['', reason];
    if (!groups.has(what)) groups.set(what, []);
    if (!groups.get(what).includes(who)) groups.get(what).push(who);
  }
  const and = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
  return [...groups].map(([what, who]) => `${and(who)} ${what}`.trim()).join('; ');
}

/** What to do next, after the failures; withSamples: also point to the offline samples. */
function advice(fails, withSamples = true) {
  const network = fails.length && fails.every((f) => f.failure === 'network');
  const first = network ? 'Check the connection, then try again' : 'Try again later';
  return withSamples ? `${first}, or open an offline sample from the Launch List.` : `${first.toLowerCase()}.`;
}

/**
 * The page's message when no record could be shown because data centers failed; '' when
 * none failed (then the stations simply had no data).
 * @param {Array<{failure?:string, status?:number, reason?:string}>} entries
 */
export function noRecordsMessage(entries) {
  const fails = centerFailures(entries);
  if (!fails.length) return '';
  return `No records could be loaded: ${joinReasons(fails)}. ${advice(fails)}`;
}

/**
 * The note under the station table on why the listed stations are not available.
 * @param {Array<{failure?:string, status?:number, reason?:string}>} missing the missing channels
 */
export function missingWhy(missing) {
  const quiet = 'Stations go quiet for many reasons (power, a full disk, maintenance); the data centers simply have no record for these times.';
  const fails = centerFailures(missing);
  if (!fails.length) return quiet;
  const what = joinReasons(fails);
  const others = (missing || []).some((m) => !m?.failure)
    ? ' The others have no record for these times (stations go quiet for many reasons: power, a full disk, maintenance).'
    : '';
  return `${what[0].toUpperCase()}${what.slice(1)}: ${advice(fails, false)}${others}`;
}
