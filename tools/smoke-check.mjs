// Smoke check: open the BUILT site in headless Chrome and use it the way a reader would, at
// both desktop widths, so a broken viewer, a dead link between the apps or blank equations
// stop a pull request or a deploy (R4 P-16). tools/site-check.mjs looks at every page; this
// one goes deeper on a few.
//
//   C:/Users/williagp/anaconda3/Scripts/mkdocs build --strict -d site   (or any folder)
//   node tools/smoke-check.mjs [site] [--only explorer,science]   (default folder: site/,
//                                       which git ignores; --only runs the named groups)
//
// Needs puppeteer-core (once: cd tools/check && npm install) and Google Chrome (set CHROME=
// if it is not in the default place; CI uses /usr/bin/google-chrome). Chrome runs with its
// own temporary profile, removed at the end; each check opens a fresh browser context.
//
// Groups, at 1366 x 800 and 1093 x 614 px (D14):
//   explorer   Launch Explorer ?sample=sda-t1tl-a reaches body[data-app-state="ready"] (60 s;
//              "error" fails at once); the record sections #rs-seismic and #rs-pressure are
//              not blank; ArrowRight on #rs-seismic changes #rs-readout, which gives UTC;
//              #detail-spec-scale says "dB re 1"; #map-tiles-note exists; Space on CI.LOC's
//              Show checkbox changes it and keeps the focus on it (R6-01).
//   day-viewer Station Day Viewer ?sample=sda-t1tl-a&date=2026-10-10&t=07:39:44: ready; the
//              helicorder #heli is not blank; #zoom-wave is shown; ArrowRight on it changes
//              #zoom-readout; #zoom-spec-scale says "dB re 1"; #spec-dayscale exists; pointing
//              at the helicorder fills #heli-readout ("Pointer: …"); "Zoom in" in the launch
//              table brings #zoom-title into the window with #zoom-readout still in it; a click
//              in #zoom-wave puts a time with tenths in #mark-time without moving the page.
//   day-sample Station Day Viewer ?sample=sda-t1tl-a (no t=): opens zoomed on its launch
//              (#zoom-card shown, the address gains t=07:39:44).
//   path       Launch List -> its row link to launch-explorer/?sample=sda-t1tl-a -> the
//              Explorer's a.le-day link with sample=sda-t1tl-a -> the Day Viewer, whose
//              #source-badge reads "Offline sample".
//   keyboard   Launch List: a#skip-upload within 5 Tab presses; Enter on it moves focus into
//              #upload.
//   science    science/sound/: MathJax starts (30 s), draws mjx-container elements whose
//              characters have glyphs (mjx-c::before content), wider than 0, and no
//              .math-notice. A MathJax setting once left every equation blank while every
//              layout check passed.
// At 1093 px only:
//   no-tiles   the Explorer with tile.openstreetmap.org blocked: still ready, with markers.
//
// Each group also fails on a script error, a same-site response of 400 or more, and any
// request to Launch Library 2 (thespacedevs.com, D8) or to the FDSN data centers (SCEDC,
// NCEDC, EarthScope, IRIS): the samples must work offline (D13). Those requests are aborted.
// MathJax (cdn.jsdelivr.net), fonts and map tiles may load.
//
// Prints one line per check; a failed step that later steps need skips them. Exit 0: all
// passed; 1: a check failed or was skipped; 2: setup problem (no built site, no Chrome, no
// puppeteer-core, Chrome did not start).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export const WIDTHS = [[1366, 800], [1093, 614]];
export const SAMPLE = 'sda-t1tl-a';
export const DAY_QUERY = `?sample=${SAMPLE}&date=2026-10-10&t=07:39:44`;
/** CI.LOC's Show checkbox in the Explorer's station table. */
const STATION_BOX = '#station-table input[type="checkbox"][data-key="CI.LOC..HHZ"]';
export const SCIENCE_PAGE = '/science/sound/';
export const FDSN_HOSTS = ['service.scedc.caltech.edu', 'service.ncedc.org', 'service.earthscope.org', 'service.iris.edu'];
/** A canvas counts as drawn when at least this share of its pixels (and 100 pixels) differ
 *  from its most common color. */
export const MIN_INK = 0.001;
const READY_MS = 60000;
const FIRST_STATE_MS = 15000;  // no data-app-state at all by then: the app never started
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.xml': 'application/xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.csv': 'text/csv',
  '.txt': 'text/plain', '.mseed': 'application/octet-stream', '.ico': 'image/x-icon', '.map': 'application/json' };
const DEFAULT_CHROME = {
  win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  linux: '/usr/bin/google-chrome',
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
}[process.platform];

/**
 * What a request is, for the rules above: 'inline' (data:, blob:), 'site' (the local server),
 * 'll2', 'fdsn', 'tiles' (OpenStreetMap) or 'other' (allowed: MathJax, fonts).
 */
export function requestKind(url, base) {
  if (/^(data|blob|about):/i.test(url)) return 'inline';
  if (url === base || url.startsWith(`${base}/`)) return 'site';
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return 'other';
  }
  if (host === 'thespacedevs.com' || host.endsWith('.thespacedevs.com')) return 'll2';
  if (FDSN_HOSTS.includes(host)) return 'fdsn';
  if (host === 'tile.openstreetmap.org' || host.endsWith('.tile.openstreetmap.org')) return 'tiles';
  return 'other';
}

/**
 * Share of pixels whose RGBA differs from the most common one (0 = blank or a flat fill).
 * Pure and self-contained: it also runs inside the page (via its source text).
 * @param {Uint8ClampedArray|Uint8Array|number[]} rgba
 */
export function inkFraction(rgba) {
  const n = Math.floor(rgba.length / 4);
  if (!n) return 0;
  const counts = new Map();
  for (let i = 0; i < n * 4; i += 4) {
    const k = rgba[i] * 16777216 + rgba[i + 1] * 65536 + rgba[i + 2] * 256 + rgba[i + 3];
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let top = 0;
  for (const c of counts.values()) if (c > top) top = c;
  return (n - top) / n;
}

/** A failed check, with the reason to print. */
class Fail extends Error {}
const fail = (reason) => { throw new Fail(reason); };
const reasonOf = (e) => (e instanceof Fail ? e.message : `${e?.name ?? 'Error'}: ${String(e?.message ?? e).split('\n')[0]}`);
const pct = (x) => `${(100 * x).toFixed(1)}%`;

/** Serve the built site on a free local port. */
function serve(site) {
  const server = http.createServer((req, res) => {
    let f = path.join(site, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!f.startsWith(site) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  }).listen(0, '127.0.0.1');
  return new Promise((ok) => server.once('listening', () => ok(server)));
}

// ------------------------------------------------------------------- page helpers

/** Wait for body[data-app-state] to be "ready"; fail at once on "error". */
async function waitReady(page, what) {
  const read = () => page.evaluate(() => ({
    state: document.body?.dataset.appState ?? null,
    detail: document.body?.dataset.appDetail ?? '',
  }));
  const t0 = Date.now();
  let s = await read();
  while (Date.now() - t0 < READY_MS) {
    if (s.state === 'ready') return;
    if (s.state === 'error') fail(`${what} reports an error${s.detail ? `: ${s.detail}` : ''}`);
    if (s.state === null && Date.now() - t0 > FIRST_STATE_MS) {
      fail(`${what}: <body> has no data-app-state after ${FIRST_STATE_MS / 1000} s (the app did not start, or does not set it)`);
    }
    await new Promise((ok) => setTimeout(ok, 200));
    s = await read();
  }
  fail(`${what}: data-app-state is "${s.state}" after ${READY_MS / 1000} s, not "ready"`);
}

/** Open `url` (site-relative) and wait until the app is ready. */
async function openApp(s, url, what) {
  await s.page.goto(s.base + url, { waitUntil: 'domcontentloaded', timeout: READY_MS });
  await waitReady(s.page, what);
}

/** Share of a canvas's pixels that are drawn (see inkFraction). */
async function canvasInk(page, sel) {
  const r = await page.evaluate(`(() => {
    const inkFraction = ${inkFraction.toString()};
    const c = document.querySelector(${JSON.stringify(sel)});
    if (!c) return { error: 'missing' };
    if (!(c instanceof HTMLCanvasElement)) return { error: 'not a <canvas>' };
    if (!c.width || !c.height) return { error: 'its size is 0' };
    const ctx = c.getContext('2d');
    if (!ctx) {
      const blank = document.createElement('canvas');
      blank.width = c.width; blank.height = c.height;
      return { fraction: c.toDataURL() === blank.toDataURL() ? 0 : 1, n: c.width * c.height };
    }
    return { fraction: inkFraction(ctx.getImageData(0, 0, c.width, c.height).data), n: c.width * c.height };
  })()`);
  if (r.error) fail(`${sel}: ${r.error}`);
  if (r.fraction < MIN_INK || r.fraction * r.n < 100) fail(`${sel} is blank (${pct(r.fraction)} of its pixels drawn)`);
  return `${sel} ${pct(r.fraction)}`;
}

/** Focus `sel`, press `key`, and wait (2 s) for the text of `readout` to change. */
async function keyChangesText(page, sel, key, readout) {
  const focused = await page.evaluate((q) => {
    const el = document.querySelector(q);
    if (!el) return 'missing';
    el.focus();
    return document.activeElement === el ? 'ok' : 'cannot take focus (no tabindex?)';
  }, sel);
  if (focused !== 'ok') fail(`${sel} ${focused}`);
  const text = () => page.evaluate((q) => document.querySelector(q)?.textContent ?? null, readout);
  const before = await text();
  if (before === null) fail(`${readout} is missing`);
  await page.keyboard.press(key);
  const t0 = Date.now();
  let after = await text();
  while (after === before && Date.now() - t0 < 2000) {
    await new Promise((ok) => setTimeout(ok, 100));
    after = await text();
  }
  if (after === before) fail(`${readout} did not change after ${key} (still "${before.trim().slice(0, 80)}")`);
  return `"${after.trim().slice(0, 60)}"`;
}

/**
 * Focus the checkbox `sel`, press Space, wait for the page to be ready again, and check that
 * the box changed and still has the focus (the table is rebuilt after a change: R6-01).
 */
async function checkboxKeepsFocus(page, sel) {
  const state = () => page.evaluate((q) => {
    const el = document.querySelector(q);
    const a = document.activeElement;
    return el ? { checked: el.checked, focused: a === el, on: a ? `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ''}` : 'nothing' } : null;
  }, sel);
  const ok = await page.evaluate((q) => { const el = document.querySelector(q); el?.focus(); return Boolean(el) && document.activeElement === el; }, sel);
  if (!ok) fail(`${sel} is missing or cannot take focus`);
  const before = await state();
  await page.keyboard.press('Space');
  const t0 = Date.now();
  let after = await state();
  while (after?.checked === before.checked && Date.now() - t0 < 2000) {
    await new Promise((r) => setTimeout(r, 100));
    after = await state();
  }
  await waitReady(page, 'the Launch Explorer');
  after = await state();
  if (!after) fail(`${sel} is gone after Space`);
  if (after.checked === before.checked) fail(`Space did not change ${sel}`);
  if (!after.focused) fail(`focus moved to ${after.on}`);
  await page.keyboard.press('Space'); // put the station back
  await waitReady(page, 'the Launch Explorer');
  return `${after.checked ? 'checked' : 'unchecked'}, focus kept`;
}

/** Poll `fn` (a page function's result) every 100 ms for up to ms until ok(result). */
async function until(fn, ok, ms = 3000) {
  const t0 = Date.now();
  let r = await fn();
  while (!ok(r) && Date.now() - t0 < ms) {
    await new Promise((res) => setTimeout(res, 100));
    r = await fn();
  }
  return r;
}

/** Day Viewer: the mouse over the helicorder writes its time into #heli-readout. */
async function heliPointer(page) {
  await page.evaluate(() => document.getElementById('heli')?.scrollIntoView({ block: 'center' }));
  const heli = await page.$('#heli');
  if (!heli) fail('#heli is missing');
  const box = await heli.boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.3);
  const t = await until(() => page.evaluate(() => document.getElementById('heli-readout')?.textContent.trim() ?? null),
    (x) => x === null || x.startsWith('Pointer:'));
  if (t === null) fail('#heli-readout is missing');
  if (!t.startsWith('Pointer:')) fail(`#heli-readout says "${t.slice(0, 80)}"`);
  return `"${t.slice(0, 50)}"`;
}

/** Day Viewer: after a click on `sel` (from the top of the page), #zoom-title and #zoom-readout are in the window. */
async function zoomInView(page, sel) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const btn = await page.$(sel);
  if (!btn) fail(`${sel} is missing`);
  await btn.click();
  const where = () => page.evaluate(() => {
    const t = document.getElementById('zoom-title')?.getBoundingClientRect();
    const r = document.getElementById('zoom-readout')?.getBoundingClientRect();
    return t && r ? { top: Math.round(t.top), bottom: Math.round(r.bottom), h: window.innerHeight } : null;
  });
  const r = await until(where, (x) => !x || (x.top >= 0 && x.bottom <= x.h));
  if (!r) fail('#zoom-title or #zoom-readout is missing');
  if (r.top < 0 || r.bottom > r.h) fail(`#zoom-title at ${r.top} px, #zoom-readout ends at ${r.bottom} px, window ${r.h} px high`);
  return `title at ${r.top} px, readout ends at ${r.bottom} of ${r.h} px`;
}

/** Day Viewer: a click in the zoomed trace fills #mark-time to a tenth of a second and leaves the page where it was. */
async function zoomClickMarks(page) {
  await page.evaluate(() => document.getElementById('zoom-title')?.scrollIntoView({ block: 'start' }));
  await new Promise((res) => setTimeout(res, 300));
  const wave = await page.$('#zoom-wave');
  if (!wave) fail('#zoom-wave is missing');
  const y0 = await page.evaluate(() => window.scrollY);
  const box = await wave.boundingBox();
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5);
  const r = await until(() => page.evaluate(() => ({
    y: window.scrollY, t: document.getElementById('mark-time')?.value ?? null,
    picked: document.getElementById('zoom-picked')?.textContent.trim() ?? '',
  })), (x) => /\d\.\d$/.test(x.t || ''));
  if (r.t === null) fail('#mark-time is missing');
  if (!/\d\.\d$/.test(r.t)) fail(`#mark-time is "${r.t}", not a time with tenths`);
  if (Math.abs(r.y - y0) > 2) fail(`the page moved ${Math.round(r.y - y0)} px`);
  if (!r.picked) fail('#zoom-picked says nothing');
  return `#mark-time ${r.t}`;
}

/** Wait (10 s) for the text of `sel` to contain `want`. */
async function textContains(page, sel, want) {
  try {
    await page.waitForFunction((q, w) => document.querySelector(q)?.textContent.includes(w), { timeout: 10000 }, sel, want);
  } catch {
    const t = await page.evaluate((q) => document.querySelector(q)?.textContent ?? null, sel);
    fail(t === null ? `${sel} is missing` : `${sel} does not say "${want}" (it says "${t.trim().slice(0, 80)}")`);
  }
  return null;
}

async function exists(page, sel) {
  if (!(await page.$(sel))) fail(`${sel} is missing`);
  return null;
}

async function visible(page, sel) {
  const r = await page.evaluate((q) => {
    const el = document.querySelector(q);
    if (!el) return 'missing';
    const st = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (el.closest('[hidden]') || st.display === 'none' || st.visibility === 'hidden') return 'hidden';
    return box.width > 0 && box.height > 0 ? 'ok' : `${Math.round(box.width)} x ${Math.round(box.height)} px`;
  }, sel);
  if (r !== 'ok') fail(`${sel} is not shown (${r})`);
  return null;
}

/** Follow the first link matching `sel` whose resolved href contains `part`. */
async function followLink(s, sel, part) {
  const links = await s.page.$$(sel);
  let link = null;
  for (const a of links) {
    if ((await a.evaluate((el) => el.href)).includes(part)) { link = a; break; }
  }
  if (!link) fail(`no ${sel} link with "${part}" in its address (${links.length} ${sel} links on the page)`);
  const { href, target } = await link.evaluate((el) => ({ href: el.href, target: el.target }));
  if (target && target !== '_self') {
    // Opens a new tab: follow the address in this one, so the request rules still apply.
    await s.page.goto(href, { waitUntil: 'domcontentloaded', timeout: READY_MS });
    return `${href.slice(s.base.length)} (opens a new tab; followed here)`;
  }
  await Promise.all([
    s.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: READY_MS }),
    link.click(),
  ]);
  return href.slice(s.base.length);
}

// ---------------------------------------------------------------------- the checks

/** Each flow: [name, steps, options]; a step is [label, fn(s), {required}]. A required
 *  step that fails skips the rest of its flow. */
function flows(w) {
  const explorer = `/app/launch-explorer/?sample=${SAMPLE}`;
  const list = [
    ['explorer', [
      ['opens the sample and is ready', (s) => openApp(s, explorer, 'the Launch Explorer'), { required: true }],
      ['record sections drawn', async (s) => `${await canvasInk(s.page, '#rs-seismic')}, ${await canvasInk(s.page, '#rs-pressure')}`],
      ['ArrowRight on #rs-seismic changes #rs-readout', (s) => keyChangesText(s.page, '#rs-seismic', 'ArrowRight', '#rs-readout')],
      ['#rs-readout gives the time in UTC', (s) => textContains(s.page, '#rs-readout', ' UTC')],
      ['#detail-spec-scale says "dB re 1"', (s) => textContains(s.page, '#detail-spec-scale', 'dB re 1')],
      ['#map-tiles-note exists', (s) => exists(s.page, '#map-tiles-note')],
      ['Space on a station\'s Show checkbox keeps focus on it (R6-01)', (s) => checkboxKeepsFocus(s.page, STATION_BOX)],
    ]],
    ['day viewer', [
      ['opens the sample day and is ready', (s) => openApp(s, `/app/day-viewer/${DAY_QUERY}`, 'the Station Day Viewer'), { required: true }],
      ['helicorder drawn', (s) => canvasInk(s.page, '#heli')],
      ['#zoom-wave shown', (s) => visible(s.page, '#zoom-wave')],
      ['ArrowRight on #zoom-wave changes #zoom-readout', (s) => keyChangesText(s.page, '#zoom-wave', 'ArrowRight', '#zoom-readout')],
      ['#zoom-spec-scale says "dB re 1"', (s) => textContains(s.page, '#zoom-spec-scale', 'dB re 1')],
      ['#spec-dayscale exists', (s) => exists(s.page, '#spec-dayscale')],
      ['pointing at the helicorder reads its time in #heli-readout', (s) => heliPointer(s.page)],
      ['"Zoom in" brings the zoom and its readout into the window', (s) => zoomInView(s.page, '#launch-table button[data-flag]')],
      ['a click in the zoom fills the mark time (tenths) without moving the page', (s) => zoomClickMarks(s.page)],
    ]],
    ['day sample', [
      ['opens the sample day without t= and is ready', (s) => openApp(s, `/app/day-viewer/?sample=${SAMPLE}`, 'the Station Day Viewer'), { required: true }],
      ['it opens zoomed on its launch', async (s) => {
        await visible(s.page, '#zoom-card');
        const q = await s.page.evaluate(() => location.search);
        if (!q.includes('t=07:39:44') && !q.includes('t=07%3A39%3A44')) fail(`the address is ${q}, without t=07:39:44`);
        return q;
      }],
    ]],
    ['path', [
      ['Launch List is ready', (s) => openApp(s, '/app/launch-list/', 'the Launch List'), { required: true }],
      ['its row link opens the Explorer with the sample', async (s) => {
        const to = await followLink(s, 'a', `launch-explorer/?sample=${SAMPLE}`);
        await waitReady(s.page, 'the Launch Explorer');
        return to;
      }, { required: true }],
      ['the Explorer\'s day link opens the Day Viewer, ready', async (s) => {
        const to = await followLink(s, 'a.le-day', `sample=${SAMPLE}`);
        await waitReady(s.page, 'the Station Day Viewer');
        return to;
      }, { required: true }],
      ['#source-badge reads "Offline sample"', async (s) => {
        const t = await s.page.evaluate(() => document.getElementById('source-badge')?.textContent ?? null);
        if (t === null) fail('#source-badge is missing');
        if (!t.includes('Offline sample')) fail(`#source-badge reads "${t.trim()}"`);
        return null;
      }],
    ]],
    ['keyboard', [
      ['Launch List is ready', (s) => openApp(s, '/app/launch-list/', 'the Launch List'), { required: true }],
      ['a#skip-upload within 5 Tab presses', async (s) => {
        await s.page.bringToFront();
        const seen = [];
        for (let i = 1; i <= 5; i++) {
          await s.page.keyboard.press('Tab');
          const a = await s.page.evaluate(() => {
            const el = document.activeElement;
            return { skip: el?.tagName === 'A' && el.id === 'skip-upload', name: el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}` : 'nothing' };
          });
          if (a.skip) return `Tab ${i}`;
          seen.push(a.name);
        }
        return fail(`not reached; focus went ${seen.join(', ')}`);
      }, { required: true }],
      ['Enter on it moves focus into #upload', async (s) => {
        await s.page.keyboard.press('Enter');
        try {
          await s.page.waitForFunction(() => document.getElementById('upload')?.contains(document.activeElement), { timeout: 2000 });
        } catch {
          const where = await s.page.evaluate(() => {
            const el = document.activeElement;
            if (!document.getElementById('upload')) return '#upload is missing';
            return `focus is on ${el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}` : 'nothing'}`;
          });
          fail(where);
        }
        return null;
      }],
    ]],
    ['science', [
      ['equations drawn on science/sound/', async (s) => {
        await s.page.goto(s.base + SCIENCE_PAGE, { waitUntil: 'domcontentloaded', timeout: READY_MS });
        try {
          // (a predicate that returns a promise would be awaited: return a boolean)
          await s.page.waitForFunction(() => Boolean(window.MathJax?.startup?.promise), { timeout: 30000 });
          await s.page.evaluate(() => window.MathJax.startup.promise);
          await s.page.waitForFunction(() => document.querySelector('mjx-container, .math-notice'), { timeout: 30000 });
        } catch {
          const n = await s.page.evaluate(() => document.querySelectorAll('.arithmatex').length);
          fail(`MathJax did not start in 30 s (${n} equations not drawn; is cdn.jsdelivr.net reachable?)`);
        }
        const r = await s.page.evaluate(() => {
          // The equations as drawn, not MathJax's hidden copies for screen readers.
          const boxes = [...document.querySelectorAll('mjx-container')].filter((b) => !b.closest('mjx-assistive-mml'));
          const c = boxes.map((b) => b.querySelector(':scope > mjx-math mjx-c')).find(Boolean);
          return {
            n: boxes.length,
            marked: document.querySelectorAll('.arithmatex').length,
            glyph: c ? getComputedStyle(c, '::before').content : null,
            width: boxes[0] ? boxes[0].getBoundingClientRect().width : 0,
            notice: document.querySelector('.math-notice')?.textContent ?? null,
          };
        });
        if (r.notice !== null) fail(`the page shows its math notice: "${r.notice.trim().slice(0, 80)}"`);
        if (!r.n) fail(`no mjx-container (${r.marked} equations marked by arithmatex)`);
        if (r.glyph === null) fail('no mjx-c character in the equations (not CommonHTML output?)');
        if (['none', 'normal', '""', "''", ''].includes(r.glyph)) fail(`equations are blank: mjx-c::before content is ${r.glyph || 'empty'}`);
        if (!(r.width > 0)) fail('the first equation is 0 px wide');
        return `${r.n} equations`;
      }],
    ]],
  ];
  if (w === WIDTHS.at(-1)[0]) {
    list.push(['no tiles', [
      ['the Explorer is ready with map tiles blocked', (s) => openApp(s, explorer, 'the Launch Explorer'), { required: true }],
      ['the map has markers', async (s) => {
        const r = await s.page.evaluate(() => ({
          markers: document.querySelectorAll('.leaflet-marker-icon').length,
          note: (() => { const n = document.getElementById('map-tiles-note'); return n ? !n.hidden : null; })(),
        }));
        if (!r.markers) fail('no Leaflet markers (.leaflet-marker-icon)');
        return `${r.markers} markers${r.note === null ? '' : `; #map-tiles-note ${r.note ? 'shown' : 'hidden'}`}`;
      }],
    ], { blockTiles: true }]);
  }
  return list;
}

// ------------------------------------------------------------------------- running

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--only');
  const only = at < 0 ? null : (args.splice(at, 2)[1] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const site = path.resolve(args[0] || path.join(ROOT, 'site'));
  let puppeteer;
  try {
    puppeteer = createRequire(path.join(ROOT, 'tools/check/package.json'))('puppeteer-core');
  } catch {
    console.error('puppeteer-core is not installed. Once: cd tools/check && npm install');
    return 2;
  }
  if (!fs.existsSync(path.join(site, 'sitemap.xml')) || !fs.existsSync(path.join(site, 'app'))) {
    console.error(`No built site at ${site} (sitemap.xml or app/ missing). Run mkdocs build first.`);
    return 2;
  }
  const chrome = process.env.CHROME || DEFAULT_CHROME;
  if (!chrome || !fs.existsSync(chrome)) {
    console.error(`Google Chrome not found at ${chrome}. Set CHROME= to its path.`);
    return 2;
  }

  const server = await serve(site);
  const base = `http://127.0.0.1:${server.address().port}`;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'rocketrumble-smoke-'));
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: chrome,
      headless: true,
      userDataDir: profile,
      // GitHub's Linux runners: Chrome's sandbox may be unavailable there; the pages are ours.
      args: process.platform === 'linux' && process.env.CI ? ['--no-sandbox'] : [],
    });
  } catch (e) {
    console.error(`Chrome did not start: ${e.message.split('\n')[0]}`);
    server.close();
    fs.rmSync(profile, { recursive: true, force: true });
    return 2;
  }

  const tally = { pass: 0, fail: 0, skip: 0 };
  const others = new Set();
  const say = (kind, label, note) => {
    tally[kind]++;
    console.log(`${{ pass: 'pass', fail: 'FAIL', skip: 'skip' }[kind]}  ${label}${note ? `: ${note}` : ''}`);
  };
  try {
    for (const [w, h] of WIDTHS) {
      for (const [name, steps, opts = {}] of flows(w)) {
        if (only && !only.includes(name.replace(/ /g, '-'))) continue;
        const context = await browser.createBrowserContext();
        const page = await context.newPage();
        page.setDefaultTimeout(30000);
        await page.setViewport({ width: w, height: h });
        const trouble = [];
        await page.setRequestInterception(true);
        page.on('request', (req) => {
          if (req.isInterceptResolutionHandled()) return;
          const url = req.url();
          const kind = requestKind(url, base);
          if (kind === 'll2' || kind === 'fdsn') {
            trouble.push(`request to ${kind === 'll2' ? 'Launch Library 2' : 'a data center'} (aborted): ${url.slice(0, 120)}`);
            req.abort('blockedbyclient');
            return;
          }
          if (kind === 'tiles' && opts.blockTiles) { req.abort('blockedbyclient'); return; }
          if (kind === 'tiles' || kind === 'other') others.add(new URL(url).hostname);
          req.continue();
        });
        page.on('pageerror', (e) => trouble.push(`script error: ${String(e?.message ?? e).split('\n')[0]}`));
        page.on('response', (r) => {
          if (r.status() >= 400 && requestKind(r.url(), base) === 'site') trouble.push(`${r.status()} ${r.url().slice(base.length)}`);
        });

        const s = { page, base };
        let skipped = null;
        try {
          for (const [label, fn, { required = false } = {}] of steps) {
            const full = `${w} ${name}: ${label}`;
            if (skipped) { say('skip', full, skipped); continue; }
            try {
              say('pass', full, (await fn(s)) || '');
            } catch (e) {
              say('fail', full, reasonOf(e));
              if (required) skipped = `"${label}" failed`;
            }
          }
          const more = trouble.length > 4 ? `; and ${trouble.length - 4} more` : '';
          say(trouble.length ? 'fail' : 'pass', `${w} ${name}: no script errors, failed requests or data-center calls`,
            trouble.slice(0, 4).join('; ') + more);
        } finally {
          await context.close().catch(() => {});
        }
      }
    }
  } finally {
    await browser.close().catch(() => {});
    server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  console.log(`${tally.pass + tally.fail + tally.skip} checks: ${tally.pass} passed, ${tally.fail} failed, ` +
    `${tally.skip} skipped.${others.size ? ` Other hosts used: ${[...others].sort().join(', ')}.` : ''}`);
  return tally.fail || tally.skip ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    process.exitCode = await main();
  } catch (e) {
    console.error(`smoke-check: unexpected error: ${e?.stack ?? e}`);
    process.exitCode = 2;
  }
}
