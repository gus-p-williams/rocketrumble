// tools/launches/fetch-recent.mjs: writes recent.json from LL2 pages, at most 3 requests; keeps
// the old file when nothing comes back, and merges the pages that did come back into it when a
// later page fails. No real network: a fake fetch, and a refused localhost port for the command
// line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fetchRecent, firstUrl, formatRecent, sinceDate, withLimit, MAX_REQUESTS } from '../tools/launches/fetch-recent.mjs';
import { fromLL2 } from '../docs/app/js/lib/launch.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, '../tools/launches/fetch-recent.mjs');
const page = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/ll2-launches.json'), 'utf8'));
const quiet = { log: () => {}, warn: () => {}, retryDelayMs: 0 };

function tmpFile(content = '{"old": true}\n') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-fetch-'));
  const file = path.join(dir, 'recent.json');
  if (content !== null) fs.writeFileSync(file, content);
  return file;
}

/** A fake fetch serving `pages` in turn; records the URLs asked for. */
function fakeFetch(pages) {
  const calls = [];
  const fn = async (url, opts) => {
    calls.push({ url, opts });
    const p = pages[Math.min(calls.length - 1, pages.length - 1)];
    if (p instanceof Error) throw p;
    if (typeof p === 'number') return new Response('{"detail": "nope"}', { status: p });
    return new Response(typeof p === 'string' ? p : JSON.stringify(p), { status: 200 });
  };
  fn.calls = calls;
  return fn;
}

test('the first request: our three locations, detailed, newest first, since 12 months', () => {
  assert.equal(sinceDate(new Date('2026-11-30T12:00:00Z'), 12), '2025-11-30');
  assert.equal(sinceDate(new Date('2026-03-31T12:00:00Z'), 1), '2026-03-03'); // Feb has 28 days
  const u = firstUrl('https://ll.thespacedevs.com', '2025-11-30');
  assert.equal(u, 'https://ll.thespacedevs.com/2.3.0/launches/previous/?location__ids=11,12,27' +
    '&net__gte=2025-11-30&mode=detailed&limit=100&ordering=-net');
  assert.equal(withLimit(u, 50), u.replace('limit=100', 'limit=50'));
  assert.equal(withLimit('https://x/?offset=100&limit=100', 50), 'https://x/?offset=100&limit=50');
  assert.equal(withLimit('https://x/?offset=100', 50), 'https://x/?offset=100&limit=50');
});

test('writes recent.json: provenance, final statuses only, newest first', async () => {
  const out = tmpFile();
  const fetchImpl = fakeFetch([page]);
  const r = await fetchRecent({ server: 'dev', out, fetchImpl, now: new Date('2026-11-30T12:00:00Z'), ...quiet });
  assert.equal(r.ok, true);
  assert.equal(fetchImpl.calls.length, 1);
  assert.match(fetchImpl.calls[0].url, /^https:\/\/lldev\.thespacedevs\.com\/2\.3\.0\/launches\/previous\/\?location__ids=11,12,27&net__gte=2025-11-30/);
  assert.equal(fetchImpl.calls[0].opts.headers['User-Agent'], 'rocketrumble-build/1.0');
  const d = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(d.provenance.server, 'dev');
  assert.equal(d.provenance.requests, 1);
  assert.equal(d.provenance.count, page.results.length - 1); // USSF-380 is still "Go"
  assert.equal(d.provenance.dropped.status, 1);
  assert.match(d.provenance.credit, /The Space Devs, Launch Library 2/);
  assert.match(d.provenance.note, /development server/);
  assert.match(d.provenance.terms, /adding value/);
  assert.equal(d.launches.length, d.provenance.count);
  assert.ok(d.launches.every((l, i) => i === 0 || l.t0 <= d.launches[i - 1].t0));
  assert.ok(d.launches.every((l) => l.source === 'll2' && l.status !== 'Go'));
  assert.equal(d.launches[0].name.includes('NG-25'), true);
  assert.equal(d.launches[0].landings[0].time, '2026-11-29T15:55:12Z');
  assert.equal(d.provenance.first, d.launches.at(-1).t0);
});

test('follows next, but makes at most 3 requests', async () => {
  const half = Math.ceil(page.results.length / 2);
  const p1 = { ...page, next: 'https://lldev.thespacedevs.com/next-1', results: page.results.slice(0, half) };
  const p2 = { ...page, next: null, results: page.results.slice(half) };
  const out = tmpFile(null);
  const two = fakeFetch([p1, p2]);
  const r = await fetchRecent({ server: 'dev', out, fetchImpl: two, ...quiet });
  assert.equal(r.ok, true);
  assert.equal(two.calls.length, 2);
  assert.equal(two.calls[1].url, 'https://lldev.thespacedevs.com/next-1');
  assert.equal(JSON.parse(fs.readFileSync(out, 'utf8')).launches.length, page.results.length - 1);

  const endless = fakeFetch([{ ...page, next: 'https://lldev.thespacedevs.com/again' }]);
  const r2 = await fetchRecent({ server: 'prod', out, fetchImpl: endless, ...quiet });
  assert.equal(endless.calls.length, MAX_REQUESTS);
  assert.equal(MAX_REQUESTS, 3);
  assert.equal(r2.ok, true);
  const d = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(d.provenance.truncated, true);
  assert.equal(d.provenance.dropped.duplicate, 2 * page.results.length);
  assert.equal(d.provenance.complete, false);
  assert.doesNotMatch(d.provenance.note, /development server/); // production: no dev note
  assert.match(d.provenance.note, /the 3 requests ran out/);
});

test('failures with nothing fetched keep the old file: 429, other HTTP errors, network, bad JSON, zero launches', async () => {
  const cases = {
    'HTTP 429': fakeFetch([429]),
    'HTTP 504': fakeFetch([504]),
    'network': fakeFetch([new TypeError('fetch failed')]),
    'bad JSON': fakeFetch(['<html>busy</html>']),
    'no results': fakeFetch([{ detail: 'x' }]),
    'zero launches': fakeFetch([{ count: 0, next: null, results: [] }]),
    'timeout, then 504 on the retry': fakeFetch([Object.assign(new Error('aborted'), { name: 'TimeoutError' }), 504]),
  };
  for (const [name, fetchImpl] of Object.entries(cases)) {
    const out = tmpFile();
    const warnings = [];
    const r = await fetchRecent({ out, fetchImpl, log: () => {}, warn: (m) => warnings.push(m), retryDelayMs: 0 });
    assert.equal(r.ok, false, name);
    // 5xx and timeouts are tried once more; 429, refused connections and the rest are not.
    assert.equal(fetchImpl.calls.length, /504|timeout/.test(name) ? 2 : 1, name);
    assert.equal(fs.readFileSync(out, 'utf8'), '{"old": true}\n', name);
    assert.match(warnings.join('\n'), /Keeping .* as it is/, name);
  }
  const out = tmpFile();
  const r = await fetchRecent({ server: 'nowhere', out, fetchImpl: fakeFetch([page]), ...quiet });
  assert.equal(r.ok, false);
  assert.equal(r.requests, 0);
});

// The fixture as two LL2 pages, newest first: page 1 the 6 newest records (one still "Go"),
// down to Starlink 17-45; page 2 the 5 older ones. `next` is shaped like LL2's.
const NOW = new Date('2026-11-30T12:00:00Z');
const NEXT = 'https://ll.thespacedevs.com/2.3.0/launches/previous/?limit=100&location__ids=11%2C12%2C27' +
  '&mode=detailed&net__gte=2025-11-30&offset=100&ordering=-net';
const sorted = [...page.results].sort((a, b) => Date.parse(b.net) - Date.parse(a.net));
const p1 = { count: sorted.length, next: NEXT, previous: null, results: sorted.slice(0, 6) };
const p2 = { count: sorted.length, next: null, previous: NEXT, results: sorted.slice(6) };
const p1Oldest = sorted[5].net; // 2026-06-25T03:30:38Z, Starlink 17-45

/** An earlier snapshot from the dev server: every final launch (renamed so we can tell), one
 *  launch older than the window, and one stale record inside page 1's span. */
function earlierSnapshot() {
  const launches = sorted.map(fromLL2).filter((l) => l.status !== 'Go')
    .map((l) => ({ ...l, name: `${l.name} (earlier)` }));
  const stale = { ...launches[0], id: 'stale-id', t0: '2026-10-01T00:00:00Z' };
  const tooOld = { ...launches.at(-1), id: 'too-old', t0: '2025-06-01T00:00:00Z' };
  const all = [...launches, stale, tooOld].sort((a, b) => Date.parse(b.t0) - Date.parse(a.t0));
  return tmpFile(formatRecent({ server: 'dev', fetched: '2026-11-30T23:27:48Z', count: all.length }, all));
}

test('a 504 on page 2: page 1 is merged into the earlier snapshot, and the provenance says how', async () => {
  const out = earlierSnapshot();
  const fetchImpl = fakeFetch([p1, 504, 504]);
  const warnings = [];
  const r = await fetchRecent({ out, fetchImpl, now: NOW, log: () => {}, warn: (m) => warnings.push(m), retryDelayMs: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.complete, false);
  // page 1, page 2, page 2 again in pages of 50 (same offset): 3 requests, no more
  assert.equal(fetchImpl.calls.length, MAX_REQUESTS);
  assert.equal(fetchImpl.calls[1].url, NEXT);
  assert.equal(fetchImpl.calls[2].url, NEXT.replace('limit=100', 'limit=50'));

  const d = JSON.parse(fs.readFileSync(out, 'utf8'));
  const names = d.launches.map((l) => l.name);
  assert.equal(d.launches.length, 10); // 5 final launches on page 1 + 5 older ones kept
  assert.equal(d.provenance.count, 10);
  // fetched records win; the earlier file supplies only what is older than page 1
  for (const l of d.launches) {
    assert.equal(l.name.endsWith('(earlier)'), Date.parse(l.t0) < Date.parse(p1Oldest), l.name);
  }
  assert.ok(!d.launches.some((l) => l.id === 'stale-id'), 'a record inside page 1\'s span that page 1 lacks is dropped');
  assert.ok(!d.launches.some((l) => l.id === 'too-old'), 'launches before the window are dropped');
  assert.ok(!names.some((n) => n.includes('USSF-380')), 'a "Go" launch stays out');
  assert.ok(d.launches.every((l, i) => i === 0 || l.t0 <= d.launches[i - 1].t0));

  const p = d.provenance;
  assert.equal(p.server, 'prod');
  assert.equal(p.requests, 3);
  assert.equal(p.complete, false);
  assert.equal(p.truncated, false);
  assert.deepEqual(p.pages.map((x) => [x.page, x.url, x.records]), [[1, fetchImpl.calls[0].url, 6]]);
  assert.match(p.pages[0].fetched, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.deepEqual(p.failed.map((x) => [x.page, x.reason]), [[2, 'HTTP 504'], [2, 'HTTP 504']]);
  assert.deepEqual(p.parts.map((x) => [x.source, x.server, x.pages, x.count]),
    [['this fetch', 'prod', [1], 5], ['earlier file', 'dev', null, 5]]);
  assert.equal(p.parts[0].first, p1Oldest);
  assert.equal(p.parts[1].fetched, '2026-11-30T23:27:48Z');
  assert.equal(p.parts[1].last, '2026-06-19T08:50:45Z'); // NROL-179
  assert.equal(p.gaps, undefined); // the earlier file reaches past page 1's oldest launch
  assert.match(p.note, /page 2 failed \(HTTP 504\)/);
  assert.match(p.note, /The 5 older launches are kept from the earlier file \(5 from dev, fetched 2026-11-30T23:27:48Z\)/);
  assert.doesNotMatch(p.note, /development server \(lldev/); // this fetch was production
  assert.match(warnings.join('\n'), /trying page 2 again in pages of 50/);
  assert.match(warnings.join('\n'), /stopped early/);
});

test('a 504 on page 2 that the retry gets: complete, and the failure is still recorded', async () => {
  const out = earlierSnapshot();
  const fetchImpl = fakeFetch([p1, 504, p2]);
  const r = await fetchRecent({ out, fetchImpl, now: NOW, ...quiet });
  assert.equal(r.ok, true);
  assert.equal(r.complete, true);
  const d = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(d.launches.length, 10);
  assert.ok(d.launches.every((l) => !l.name.endsWith('(earlier)')), 'nothing from the earlier file');
  assert.equal(d.provenance.complete, true);
  assert.deepEqual(d.provenance.pages.map((x) => [x.page, x.records]), [[1, 6], [2, 5]]);
  assert.match(d.provenance.pages[1].url, /limit=50&.*offset=100/);
  assert.equal(d.provenance.failed.length, 1);
  assert.equal(d.provenance.parts, undefined);
  assert.equal(d.provenance.note, undefined);
});

test('HTTP 429 on page 2: no retry; page 1 is still merged', async () => {
  const out = earlierSnapshot();
  const fetchImpl = fakeFetch([p1, 429]);
  const r = await fetchRecent({ out, fetchImpl, now: NOW, ...quiet });
  assert.equal(r.ok, true);
  assert.equal(fetchImpl.calls.length, 2);
  const d = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(d.launches.length, 10);
  assert.equal(d.provenance.failed[0].reason, 'HTTP 429 (rate limit reached)');
  assert.match(d.provenance.note, /page 2 failed \(HTTP 429/);
});

test('no earlier file: page 1 alone, the missing span named; a later merge keeps that gap', async () => {
  const out = tmpFile(null);
  const r = await fetchRecent({ out, fetchImpl: fakeFetch([p1, 504, 504]), now: NOW, ...quiet });
  assert.equal(r.ok, true);
  const d = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(d.launches.length, 5);
  assert.deepEqual(d.provenance.gaps, [{ from: '2025-11-30T00:00:00Z', to: p1Oldest }]);
  assert.match(d.provenance.note, /no earlier file/);
  assert.match(d.provenance.note, /Launches between 2025-11-30T00:00:00Z and 2026-06-25T03:30:38Z may be missing/);

  // The next build hits the same 504: the gap is still there, and still said.
  const r2 = await fetchRecent({ out, fetchImpl: fakeFetch([p1, 504, 504]), now: NOW, ...quiet });
  assert.equal(r2.ok, true);
  const d2 = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(d2.launches.length, 5);
  assert.deepEqual(d2.provenance.gaps, [{ from: '2025-11-30T00:00:00Z', to: p1Oldest }]);
});

test('command line: a server that does not answer exits 0 and keeps the file', () => {
  const out = tmpFile();
  const run = spawnSync(process.execPath, [script, '--server', 'http://127.0.0.1:9', '--out', out], {
    encoding: 'utf8', timeout: 60000,
  });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stderr, /Keeping .* as it is/);
  assert.equal(fs.readFileSync(out, 'utf8'), '{"old": true}\n');
  const bad = spawnSync(process.execPath, [script, '--bogus'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
});

test('the committed snapshot is in the schema', () => {
  const file = path.join(here, '../docs/app/data/launches/recent.json');
  const d = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(d.provenance.fetched && d.provenance.credit && d.provenance.server);
  assert.equal(d.launches.length, d.provenance.count);
  assert.ok(d.launches.length > 0);
  for (const l of d.launches) {
    assert.match(l.t0, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/, l.name);
    assert.ok(['vandenberg', 'cape'].includes(l.site), l.name);
    assert.ok(Number.isFinite(l.pad.lat) && Number.isFinite(l.pad.lon), l.name);
    assert.ok(Array.isArray(l.landings), l.name);
    assert.equal(l.source, 'll2');
  }
});
