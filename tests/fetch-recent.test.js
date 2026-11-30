// tools/launches/fetch-recent.mjs: writes recent.json from LL2 pages, at most 3 requests,
// and keeps the old file on any failure. No real network: a fake fetch, and a refused
// localhost port for the command line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fetchRecent, firstUrl, sinceDate, MAX_REQUESTS } from '../tools/launches/fetch-recent.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, '../tools/launches/fetch-recent.mjs');
const page = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/ll2-launches.json'), 'utf8'));
const quiet = { log: () => {}, warn: () => {} };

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
  assert.equal(d.provenance.note, undefined); // production: no dev note
});

test('failures keep the old file: 429, other HTTP errors, network, bad JSON, zero launches', async () => {
  const cases = {
    'HTTP 429': fakeFetch([429]),
    'HTTP 504': fakeFetch([504]),
    'network': fakeFetch([new TypeError('fetch failed')]),
    'bad JSON': fakeFetch(['<html>busy</html>']),
    'no results': fakeFetch([{ detail: 'x' }]),
    'zero launches': fakeFetch([{ count: 0, next: null, results: [] }]),
    'second page fails': fakeFetch([{ ...page, next: 'https://x/next' }, 429]),
  };
  for (const [name, fetchImpl] of Object.entries(cases)) {
    const out = tmpFile();
    const warnings = [];
    const r = await fetchRecent({ out, fetchImpl, log: () => {}, warn: (m) => warnings.push(m) });
    assert.equal(r.ok, false, name);
    assert.equal(fs.readFileSync(out, 'utf8'), '{"old": true}\n', name);
    assert.match(warnings.join('\n'), /Keeping .* as it is/, name);
  }
  const out = tmpFile();
  const r = await fetchRecent({ server: 'nowhere', out, fetchImpl: fakeFetch([page]), ...quiet });
  assert.equal(r.ok, false);
  assert.equal(r.requests, 0);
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
