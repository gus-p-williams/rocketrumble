#!/usr/bin/env node
// Build-time fetch of recent launches (D8): Launch Library 2 (API 2.3.0), the last ~12 months
// at Vandenberg (LL2 location 11) and the Cape (12, 27), written to
// docs/app/data/launches/recent.json for the Launch List and the Launch Explorer.
//
//   node tools/launches/fetch-recent.mjs [--server prod|dev|<base URL>] [--out <file>] [--months 12]
//
// --server prod (the default) is what the Pages build uses. The production server allows about
// 15 requests an hour per IP, so a run makes at most 3 requests (pages of 100, mode=detailed,
// newest first) and never one per launch. The committed snapshot is made with --server dev
// (lldev.thespacedevs.com: no rate limit, but days behind); its provenance says so.
//
// Landing times come from each record's timeline (mode=detailed has it in the list), via
// fromLL2 in docs/app/js/lib/launch.js. Launches whose status is not final (for example "Go"
// on a lagging server) are left out.
//
// If anything fails (network, HTTP 429 or another error, bad JSON, zero launches) the script
// prints a warning, leaves the existing file as it is and exits 0, so the build keeps the
// committed snapshot. No dependencies; Node 22 or later.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fromLL2 } from '../../docs/app/js/lib/launch.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const SERVERS = {
  prod: 'https://ll.thespacedevs.com',
  dev: 'https://lldev.thespacedevs.com',
};
export const DEFAULT_OUT = path.join(ROOT, 'docs/app/data/launches/recent.json');
export const MAX_REQUESTS = 3;
const USER_AGENT = 'rocketrumble-build/1.0';
const KEEP_STATUS = new Set(['Success', 'Failure', 'Partial Failure', 'In Flight']);

const CREDIT = 'Launch list: The Space Devs, Launch Library 2 (https://thespacedevs.com/llapi)';
const TERMS = 'The Space Devs terms of use: free to use and share; "Please refrain from forwarding ' +
  'it without adding value"; attribution encouraged; 100% accuracy not guaranteed ' +
  '(https://github.com/TheSpaceDevs/Tutorials/blob/main/faqs/faq_TSD.md#terms-of-use).';
const DEV_NOTE = 'Made from the LL2 development server (lldev.thespacedevs.com): no rate limit, ' +
  'but it lags production by days, so the newest launches may be missing. The Pages build ' +
  'refreshes this file from the production server when it can.';

/** The first request: previous launches at our three locations since `since`, newest first. */
export function firstUrl(base, since) {
  return `${base}/2.3.0/launches/previous/?location__ids=11,12,27&net__gte=${since}` +
    '&mode=detailed&limit=100&ordering=-net';
}

/** "YYYY-MM-DD", `months` months before `now` (UTC). */
export function sinceDate(now, months) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, now.getUTCDate()));
  return d.toISOString().slice(0, 10);
}

/** The text of recent.json: provenance, then one launch per line (small diffs). */
export function formatRecent(provenance, launches) {
  return `{\n"provenance": ${JSON.stringify(provenance, null, 1)},\n"launches": [\n` +
    launches.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n}\n';
}

/**
 * Fetch and write. Returns {ok: true, count, requests, out} or {ok: false, reason, requests}
 * (the file is then untouched).
 */
export async function fetchRecent({
  server = 'prod',
  out = DEFAULT_OUT,
  months = 12,
  now = new Date(),
  fetchImpl = globalThis.fetch,
  warn = console.warn,
  log = console.log,
  timeoutMs = 120000,
} = {}) {
  const base = SERVERS[server] ?? String(server).replace(/\/+$/, '');
  const serverName = SERVERS[server] ? server : base;
  let requests = 0;
  const fail = (reason) => {
    warn(`fetch-recent: ${reason}. Keeping ${path.relative(process.cwd(), out) || out} as it is.`);
    return { ok: false, reason, requests };
  };
  if (!/^https?:\/\//.test(base)) return fail(`unknown server "${server}"`);

  const since = sinceDate(now, months);
  const first = firstUrl(base, since);
  const records = [];
  let url = first;
  let listed = null;
  try {
    while (url && requests < MAX_REQUESTS) {
      requests++;
      log(`fetch-recent: GET ${url}`);
      const res = await fetchImpl(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        return fail(`HTTP ${res.status}${res.status === 429 ? ' (rate limit reached)' : ''} from ${url}`);
      }
      let data;
      try {
        data = JSON.parse(await res.text());
      } catch (e) {
        return fail(`bad JSON from ${url} (${e.message})`);
      }
      if (!data || !Array.isArray(data.results)) return fail(`no "results" list in the reply from ${url}`);
      records.push(...data.results);
      listed ??= Number.isFinite(data.count) ? data.count : null;
      url = data.next || null;
    }
  } catch (e) {
    return fail(`request failed (${e.cause?.code ?? e.name}: ${e.message})`);
  }
  const truncated = Boolean(url);

  const hasTimeline = records.some((r) => Array.isArray(r.timeline));
  if (records.length && !hasTimeline) {
    warn('fetch-recent: the list has no timeline in mode=detailed; landing times are left null.');
  }
  const seen = new Set();
  const dropped = { status: 0, site: 0, duplicate: 0 };
  const launches = [];
  for (const r of records) {
    if (seen.has(r.id)) { dropped.duplicate++; continue; }
    seen.add(r.id);
    let l;
    try {
      l = fromLL2(r);
    } catch {
      dropped.site++;
      continue;
    }
    if (!l.site || !l.t0 || l.pad.lat === null) { dropped.site++; continue; }
    if (!KEEP_STATUS.has(l.status)) { dropped.status++; continue; }
    launches.push(l);
  }
  launches.sort((a, b) => Date.parse(b.t0) - Date.parse(a.t0));
  if (!launches.length) return fail(`zero launches from ${first}`);

  const provenance = {
    source: 'Launch Library 2 (The Space Devs), API 2.3.0',
    server: serverName,
    serverUrl: base,
    fetched: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    requests,
    query: first,
    since,
    count: launches.length,
    first: launches[launches.length - 1].t0,
    last: launches[0].t0,
    listedByLL2: listed,
    truncated,
    dropped,
    landingTimes: hasTimeline
      ? 'T0 plus the landing event in each launch\'s timeline (mode=detailed); null when absent'
      : 'not available: the list had no timeline',
    credit: CREDIT,
    terms: TERMS,
  };
  if (serverName === 'dev') provenance.note = DEV_NOTE;
  if (truncated) {
    warn(`fetch-recent: more than ${MAX_REQUESTS} pages; kept the newest ${launches.length} launches.`);
  }

  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tmp = `${out}.tmp`;
  fs.writeFileSync(tmp, formatRecent(provenance, launches));
  fs.renameSync(tmp, out);
  log(`fetch-recent: wrote ${launches.length} launches (${provenance.first} to ${provenance.last}) ` +
    `from ${serverName} in ${requests} request(s) to ${out}`);
  return { ok: true, count: launches.length, requests, out };
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const [key, inline] = a.split('=', 2);
    const val = () => (inline !== undefined ? inline : argv[++i]);
    if (key === '--server') opts.server = val();
    else if (key === '--out') opts.out = path.resolve(val());
    else if (key === '--months') opts.months = Number(val());
    else if (key === '--help' || key === '-h') opts.help = true;
    else throw new Error(`unknown option ${a}`);
  }
  if (opts.months !== undefined && !(opts.months > 0 && opts.months <= 24)) {
    throw new Error('--months must be 1 to 24');
  }
  return opts;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`fetch-recent: ${e.message}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log('node tools/launches/fetch-recent.mjs [--server prod|dev|<base URL>] [--out <file>] [--months 12]');
    return;
  }
  delete opts.help;
  try {
    await fetchRecent(opts);
  } catch (e) {
    console.warn(`fetch-recent: unexpected error (${e.message}); the existing file is kept.`);
  }
  process.exitCode = 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}
