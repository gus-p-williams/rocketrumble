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
// Production sometimes answers page 1 and then times out on page 2 (HTTP 504). So:
// - a page that fails with HTTP 5xx or a timeout is tried once more, in pages of 50, if one of
//   the 3 requests is left (never after HTTP 429);
// - when the fetch stops before LL2's last page (a page failed, or the requests ran out), the
//   pages that came back are merged into the existing file: fetched records win (by id) and
//   cover the span from their oldest launch to now; the existing file supplies the launches
//   before that, inside the window. The provenance says which pages came from which server and
//   when ("pages", "failed", "parts") and names any span neither covers ("gaps").
//
// If nothing usable comes back (the first page fails, bad JSON, zero launches) the script
// prints a warning, leaves the existing file as it is and exits 0, so the build keeps the
// committed snapshot.
//
// Then it reports on the file now on disk (R4 P-11), with no further request: one line
// (listFreshness in launch.js: count, span, fetch time and age, server, complete or partial,
// stale) and whether this run's fetch succeeded, was partial or failed, and why. In GitHub
// Actions it also adds a "Launch list" section to the job summary ($GITHUB_STEP_SUMMARY) and
// one warning annotation per problem. No dependencies; Node 22 or later.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fromLL2, listFreshness } from '../../docs/app/js/lib/launch.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const SERVERS = {
  prod: 'https://ll.thespacedevs.com',
  dev: 'https://lldev.thespacedevs.com',
};
export const DEFAULT_OUT = path.join(ROOT, 'docs/app/data/launches/recent.json');
export const MAX_REQUESTS = 3;
export const PAGE_LIMIT = 100;
export const RETRY_LIMIT = 50;
const RETRY_DELAY_MS = 15000;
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
    `&mode=detailed&limit=${PAGE_LIMIT}&ordering=-net`;
}

/** `url` with its page size set to `limit` (LL2's next links carry limit and offset). */
export function withLimit(url, limit) {
  if (/[?&]limit=\d+/.test(url)) return url.replace(/([?&])limit=\d+/, `$1limit=${limit}`);
  return `${url}${url.includes('?') ? '&' : '?'}limit=${limit}`;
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

const isoSec = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const newestFirst = (a, b) => Date.parse(b.t0) - Date.parse(a.t0);
const usable = (l) => Boolean(l && l.id && l.site && l.t0 && Number.isFinite(Date.parse(l.t0)) &&
  Number.isFinite(l.pad?.lat) && KEEP_STATUS.has(l.status));

/** {count, first (oldest t0), last (newest t0)} of launches sorted newest first. */
const span = (ls) => ({ count: ls.length, first: ls.at(-1)?.t0 ?? null, last: ls[0]?.t0 ?? null });

/** The existing file, if it is a launch list; otherwise null. */
function readEarlier(file) {
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    return d && Array.isArray(d.launches) ? d : null;
  } catch {
    return null;
  }
}

/**
 * What the earlier file adds to a fetch that stopped early: its launches older than
 * `coveredFrom` (ms) and inside the window, the parts they came from, and the spans no source
 * covers. `ids`: every record id the fetch returned (fetched records win).
 */
function mergeEarlier(earlier, { ids, coveredFrom, sinceMs }) {
  const ep = earlier?.provenance ?? {};
  const kept = (earlier?.launches ?? []).filter((l) => usable(l) && !ids.has(l.id) &&
    Date.parse(l.t0) >= sinceMs && Date.parse(l.t0) <= coveredFrom).sort(newestFirst);

  // The earlier file's own parts (if it was itself merged), clipped to what is kept.
  const eparts = Array.isArray(ep.parts) && ep.parts.length
    ? ep.parts
    : [{ server: ep.server ?? null, fetched: ep.fetched ?? null }];
  const groups = eparts.map(() => []);
  for (const l of kept) {
    const t = Date.parse(l.t0);
    const i = eparts.findIndex((p) => !(t < Date.parse(p.first)) && !(t > Date.parse(p.last)));
    groups[i < 0 ? eparts.length - 1 : i].push(l);
  }
  const parts = eparts.map((p, i) => ({
    source: 'earlier file',
    server: p.server ?? null,
    fetched: p.fetched ?? null,
    pages: p.pages ?? null,
    ...span(groups[i]),
  })).filter((p) => p.count);

  // Spans with no source: the earlier file's own gaps, and the time between the earlier fetch
  // and the oldest launch fetched now.
  const gaps = [];
  for (const g of Array.isArray(ep.gaps) ? ep.gaps : []) {
    const from = Math.max(Date.parse(g.from), sinceMs);
    const to = Math.min(Date.parse(g.to), coveredFrom);
    if (from < to) gaps.push({ from: isoSec(from), to: isoSec(to) });
  }
  const upTo = earlier ? Date.parse(ep.fetched) : NaN;
  const from = Number.isFinite(upTo) ? Math.max(upTo, sinceMs) : sinceMs;
  if (from < coveredFrom) gaps.push({ from: isoSec(from), to: isoSec(coveredFrom) });
  return { kept, parts, gaps };
}

/**
 * Fetch and write. Returns {ok: true, count, requests, out, complete, stoppedBy} or
 * {ok: false, reason, requests} (the file is then untouched). stoppedBy: why a fetch that
 * stopped before LL2's last page stopped (null when complete).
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
  retryDelayMs = RETRY_DELAY_MS,
} = {}) {
  const base = SERVERS[server] ?? String(server).replace(/\/+$/, '');
  const serverName = SERVERS[server] ? server : base;
  let requests = 0;
  const fail = (reason) => {
    warn(`fetch-recent: ${reason}. Keeping ${path.relative(process.cwd(), out) || out} as it is.`);
    return { ok: false, reason, requests };
  };
  if (!/^https?:\/\//.test(base)) return fail(`unknown server "${server}"`);

  /** One page: {data}, or {reason, retry} (retry: worth one more try). */
  async function getPage(url) {
    let text;
    try {
      const res = await fetchImpl(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        const reason = `HTTP ${res.status}${res.status === 429 ? ' (rate limit reached)' : ''}`;
        return { reason, retry: res.status >= 500 };
      }
      text = await res.text();
    } catch (e) {
      return { reason: `request failed (${e.cause?.code ?? e.name}: ${e.message})`, retry: e.name === 'TimeoutError' };
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { reason: `bad JSON (${e.message})`, retry: false };
    }
    if (!data || !Array.isArray(data.results)) return { reason: 'no "results" list in the reply', retry: false };
    return { data };
  }

  const since = sinceDate(now, months);
  const sinceMs = Date.parse(`${since}T00:00:00Z`);
  const first = firstUrl(base, since);
  const records = [];
  const pages = [];   // the pages that came back
  const failed = [];  // every request that did not
  let url = first;
  let page = 1;
  let listed = null;
  let retried = false;
  let stopped = null; // the failure that ended the fetch
  while (url && requests < MAX_REQUESTS) {
    requests++;
    log(`fetch-recent: GET ${url}`);
    const r = await getPage(url);
    if (r.reason) {
      failed.push({ page, url, reason: r.reason, at: isoSec(Date.now()) });
      if (r.retry && !retried && requests < MAX_REQUESTS) {
        retried = true;
        warn(`fetch-recent: ${r.reason} from ${url}; trying page ${page} again in pages of ${RETRY_LIMIT}.`);
        if (retryDelayMs > 0) await new Promise((ok) => setTimeout(ok, retryDelayMs));
        url = withLimit(url, RETRY_LIMIT);
        continue;
      }
      stopped = failed.at(-1);
      break;
    }
    pages.push({ page, url, fetched: isoSec(Date.now()), records: r.data.results.length });
    records.push(...r.data.results);
    listed ??= Number.isFinite(r.data.count) ? r.data.count : null;
    url = r.data.next || null;
    page++;
  }
  if (!pages.length) return fail(`${stopped.reason} from ${stopped.url}`);
  const complete = !url;          // reached LL2's last page
  const truncated = !complete && !stopped;  // the requests ran out

  const hasTimeline = records.some((r) => Array.isArray(r.timeline));
  if (records.length && !hasTimeline) {
    warn('fetch-recent: the list has no timeline in mode=detailed; landing times are left null.');
  }
  const seen = new Set();
  const dropped = { status: 0, site: 0, duplicate: 0 };
  let launches = [];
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
  launches.sort(newestFirst);
  if (!launches.length) return fail(`zero launches from ${first}`);

  const fetched = isoSec(Date.now());
  const notes = serverName === 'dev' ? [DEV_NOTE] : [];
  let parts = null;
  let gaps = [];
  let why = null;
  if (!complete) {
    // Stopped early: the fetched pages cover their oldest launch to now; the existing file
    // supplies what is older.
    const nets = records.map((r) => Date.parse(r.net)).filter(Number.isFinite);
    const coveredFrom = nets.length ? Math.min(...nets) : Date.parse(launches.at(-1).t0);
    const earlier = readEarlier(out);
    const m = mergeEarlier(earlier, { ids: seen, coveredFrom, sinceMs });
    const pageList = pages.map((p) => p.page);
    parts = [{ source: 'this fetch', server: serverName, fetched, pages: pageList, ...span(launches) }, ...m.parts];
    launches = launches.concat(m.kept).sort(newestFirst);
    gaps = m.gaps;

    why = stopped ? `page ${stopped.page} failed (${stopped.reason})` : `the ${MAX_REQUESTS} requests ran out`;
    let text = `This fetch stopped early: ${why}. Launches from ${isoSec(coveredFrom)} on come from ` +
      `${serverName} (page${pageList.length > 1 ? 's' : ''} ${pageList.join(', ')}, fetched ${fetched}).`;
    if (m.kept.length) {
      text += ` The ${m.kept.length} older launches are kept from the earlier file (` + m.parts.map((p) =>
        `${p.count} from ${p.server ?? 'an unknown server'}, fetched ${p.fetched ?? 'at an unknown time'}`).join('; ') + ').';
    } else if (!earlier) {
      text += ' There was no earlier file to keep older launches from.';
    }
    if (gaps.length) {
      text += ` Launches between ${gaps.map((g) => `${g.from} and ${g.to}`).join(', and between ')} may be missing.`;
    }
    notes.push(text);
    warn(`fetch-recent: ${text}`);
  }

  const provenance = {
    source: 'Launch Library 2 (The Space Devs), API 2.3.0',
    server: serverName,
    serverUrl: base,
    fetched,
    requests,
    query: first,
    since,
    ...span(launches),
    listedByLL2: listed,
    complete,
    truncated,
    pages,
    ...(failed.length ? { failed } : {}),
    ...(parts ? { parts } : {}),
    ...(gaps.length ? { gaps } : {}),
    dropped,
    landingTimes: hasTimeline
      ? 'T0 plus the landing event in each launch\'s timeline (mode=detailed); null when absent'
      : 'not available: the list had no timeline',
    credit: CREDIT,
    terms: TERMS,
  };
  if (notes.length) provenance.note = notes.join(' ');

  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tmp = `${out}.tmp`;
  fs.writeFileSync(tmp, formatRecent(provenance, launches));
  fs.renameSync(tmp, out);
  log(`fetch-recent: wrote ${launches.length} launches (${provenance.first} to ${provenance.last}) ` +
    `from ${serverName} in ${requests} request(s) to ${out}`);
  return { ok: true, count: launches.length, requests, out, complete, stoppedBy: why };
}

/** A GitHub Actions workflow command's message, escaped (%, CR, LF). */
const ghEscape = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

/**
 * What the build log says about the launch list after a run (R4 P-11). Pure.
 * @param {object|null} provenance  provenance of the file now on disk (null: none readable)
 * @param {{ok: boolean, complete?: boolean, count?: number, requests?: number,
 *   stoppedBy?: string|null, reason?: string}|null} result  this run's fetchRecent result
 * @param {number} nowMs
 * @returns {{line: string, run: 'succeeded'|'partial'|'failed', problems: string[],
 *   markdown: string, annotations: string[]}}  line: one line for the log; problems: this
 *   run's own problem, then the list's (listFreshness); markdown: the job-summary section;
 *   annotations: one ::warning line per problem
 */
export function buildSummary(provenance, result, nowMs) {
  const f = provenance
    ? listFreshness(provenance, nowMs)
    : { summary: 'no readable list on disk', problems: ['There is no readable launch list on disk: the Launch List will show no recent launches.'] };
  const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  let run;
  let runText;
  let own = null;
  if (result?.ok && result.complete) {
    run = 'succeeded';
    runText = `fetch succeeded (${plural(result.count, 'launch', 'launches')}, ${plural(result.requests, 'request', 'requests')})`;
  } else if (result?.ok) {
    run = 'partial';
    const why = result.stoppedBy ?? 'it stopped before the last page';
    runText = `fetch was partial (${why}); the pages that came back were merged into the earlier list`;
    own = `This build's fetch from Launch Library 2 was partial: ${why}.`;
  } else {
    run = 'failed';
    const why = result?.reason ?? 'unknown reason';
    runText = `fetch failed (${why}); the existing file was kept`;
    own = `This build's fetch from Launch Library 2 failed (${why}): the site keeps the list it had.`;
  }
  const problems = [...(own ? [own] : []), ...f.problems];
  const line = `Launch list: ${f.summary}. This run: ${runText}.`;
  const markdown = `### Launch list\n\n${line}\n\n` +
    (problems.length ? problems.map((p) => `- ${p}`).join('\n') : 'No problems.') + '\n';
  const annotations = problems.map((p) => `::warning title=Launch list::${ghEscape(p)}`);
  return { line, run, problems, markdown, annotations };
}

/**
 * Print buildSummary for the file at `out` (read again from disk: no request), and in GitHub
 * Actions its annotations and job-summary section.
 */
export function report(out, result, { env = process.env, nowMs = Date.now(), log = console.log } = {}) {
  let provenance = null;
  try {
    provenance = JSON.parse(fs.readFileSync(out, 'utf8')).provenance ?? null;
  } catch { /* no readable file: buildSummary says so */ }
  const s = buildSummary(provenance, result, nowMs);
  log(s.line);
  for (const p of s.problems) log(`  - ${p}`);
  if (env.GITHUB_ACTIONS === 'true') for (const a of s.annotations) log(a);
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `${s.markdown}\n`);
  return s;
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
  let result;
  try {
    result = await fetchRecent(opts);
  } catch (e) {
    console.warn(`fetch-recent: unexpected error (${e.message}); the existing file is kept.`);
    result = { ok: false, reason: `unexpected error: ${e.message}` };
  }
  try {
    report(opts.out ?? DEFAULT_OUT, result);
  } catch (e) {
    console.warn(`fetch-recent: could not write the summary (${e.message}).`);
  }
  process.exitCode = 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}
