// Screenshots for the Start here pages (docs/start/): two reference images of the apps,
// made from the offline samples, so no data center is called.
//
//   docs/start/img/sda-t1tl-a-record-section.png   Launch Explorer, ?sample=sda-t1tl-a:
//       the record section (the band and scale note, both panels with their axes, the legend)
//   docs/start/img/ci-loc-day.png                  Station Day Viewer, ?sample=sda-t1tl-a:
//       the helicorder of CI.LOC's whole day (launch at 07:39:44 UTC), with its legend
//
//   node tools/start/screenshots.mjs
//
// Needs puppeteer-core (once: cd tools/check && npm install) and Google Chrome (set CHROME=
// if it is not in the default place). No build: it serves docs/ directly (the apps live in
// docs/app/). Chrome runs headless with its own temporary profile, at 1366 x 800 px in the
// light color scheme, and every request that does not go to the local server is refused
// (map tiles included), so the script also works offline.
//
// Re-run it after any change to the apps' interface (layout, labels, colors, plots) and check
// the two images: the Start here pages show them as what a student will see.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DOCS = path.join(ROOT, 'docs');
const OUT = path.join(DOCS, 'start', 'img');
const CHECK_PKG = path.join(ROOT, 'tools/check/package.json');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// The guide pages show the images at about half their width. The record section is taken at
// pixel ratio 2, so its small labels stay sharp; the helicorder at 1 (at 2 it is about 700 KB).
const VIEWPORT = { width: 1366, height: 800 };
const TIMEOUT_MS = 60000;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain',
  '.csv': 'text/csv', '.woff2': 'font/woff2', '.mseed': 'application/octet-stream' };

let puppeteer;
try {
  puppeteer = createRequire(CHECK_PKG)('puppeteer-core');
} catch {
  console.error('puppeteer-core is not installed. Once: cd tools/check && npm install');
  process.exit(2);
}
if (!fs.existsSync(CHROME)) {
  console.error(`Google Chrome not found at ${CHROME}. Set CHROME= to its path.`);
  process.exit(2);
}

class ShotError extends Error {}

// A tiny static server over docs/.
const server = http.createServer((req, res) => {
  let f = path.join(DOCS, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(DOCS) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

/** Open an app page, refusing outside requests and failing on script errors. */
async function openPage(browser, url, deviceScaleFactor) {
  const page = await browser.newPage();
  await page.setViewport({ ...VIEWPORT, deviceScaleFactor });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.split('\n')[0]));
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().startsWith(BASE) || r.url().startsWith('data:') ? r.continue() : r.abort()));
  await page.goto(BASE + url, { waitUntil: 'load', timeout: TIMEOUT_MS });
  return { page, errors };
}

/** Wait for a condition in the page, with a clear message when it never comes. */
async function waitFor(page, what, fn, ...args) {
  try {
    await page.waitForFunction(fn, { timeout: TIMEOUT_MS, polling: 100 }, ...args);
  } catch {
    const status = await page.$eval('#status', (el) => el.textContent.trim()).catch(() => '(no #status)');
    throw new ShotError(`${page.url()}: timed out waiting for ${what}. Page status: "${status}"`);
  }
}

/** Fail clearly when a selector the crop needs is missing. */
async function need(page, selectors) {
  for (const s of selectors) {
    if (!(await page.$(s))) throw new ShotError(`${page.url()}: selector ${s} not found (did the app's page change?)`);
  }
}

/** In the page: true once a canvas has been drawn on (not one flat color). */
function canvasDrawn(sel) {
  const cv = document.querySelector(sel);
  if (!cv || !cv.width || !cv.height) return false;
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  for (let i = 4; i < d.length; i += 4 * 97) {
    if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) return true;
  }
  return false;
}

/** Two animation frames: anything scheduled with requestAnimationFrame has been drawn. */
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

async function save(page, name, clip, errors) {
  if (errors.length) throw new ShotError(`${page.url()}: script error: ${errors[0]}`);
  const file = path.join(OUT, name);
  const r = (v) => Math.round(v);
  await page.screenshot({ path: file, clip: { x: r(clip.x), y: r(clip.y), width: r(clip.width), height: r(clip.height) },
    captureBeyondViewport: true });
  return file;
}

// --- a. Launch Explorer: the record section of SDA T1TL-A --------------------------------------
async function recordSection(browser) {
  const { page, errors } = await openPage(browser, '/app/launch-explorer/?sample=sda-t1tl-a', 2);
  await need(page, ['#workspace', '#rs-card', '#rs-legend', '.le-panels', '#rs-pressure', '#rs-seismic', '#rs-key', '#credits']);
  // render() fills the credits last, after the record section; the status clears when the
  // sample has loaded.
  await waitFor(page, 'the record section', () => !document.querySelector('#workspace').hidden
    && document.querySelector('#status').textContent.trim() === ''
    && document.querySelector('#credits').textContent.trim() !== ''
    && document.querySelector('#rs-legend').textContent.trim() !== '');
  await waitFor(page, 'both record-section panels to be drawn', (f) => {
    const drawn = new Function(`return (${f})`)();
    return drawn('#rs-pressure') && drawn('#rs-seismic');
  }, canvasDrawn.toString());
  await settle(page);
  const clip = await page.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    const card = box('#rs-card');
    const top = box('#rs-legend').top - 8;
    const bottom = box('#rs-key').bottom + 8;
    return { x: card.left + scrollX, y: top + scrollY, width: card.width, height: bottom - top };
  });
  const file = await save(page, 'sda-t1tl-a-record-section.png', clip, errors);
  await page.close();
  return file;
}

// --- b. Station Day Viewer: CI.LOC's whole day, with the legend of the marks above it ---------
// (A crop to the launch's lines alone loses the UTC and local-time headings and the minute
// axis; the whole day also shows the launch beside a day of ordinary noise.)
async function dayHelicorder(browser) {
  const { page, errors } = await openPage(browser, '/app/day-viewer/?sample=sda-t1tl-a', 1);
  await need(page, ['#workspace', '#day-card', '#heli-legend', '#heli', '#credits']);
  // The status clears and the credits are written once the day is filtered and laid out; the
  // helicorder then draws on the next animation frame.
  await waitFor(page, 'the helicorder', () => !document.querySelector('#workspace').hidden
    && document.querySelector('#status').textContent.trim() === ''
    && document.querySelector('#credits').textContent.trim() !== ''
    && document.querySelector('#heli-legend').textContent.trim() !== ''
    && parseFloat(document.querySelector('#heli').style.height) > 200);
  await waitFor(page, 'the helicorder to be drawn', (f) => new Function(`return (${f})`)()('#heli'), canvasDrawn.toString());
  await settle(page);
  const clip = await page.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    const card = box('#day-card');
    const top = box('#heli-legend').top - 8;
    const bottom = box('#heli').bottom + 8;
    return { x: card.left + scrollX, y: top + scrollY, width: card.width, height: bottom - top };
  });
  const file = await save(page, 'ci-loc-day.png', clip, errors);
  await page.close();
  return file;
}

fs.mkdirSync(OUT, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'rocketrumble-screenshots-'));
let code = 0;
let browser;
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: profile });
  for (const make of [recordSection, dayHelicorder]) {
    const file = await make(browser);
    console.log(`${path.relative(ROOT, file).replace(/\\/g, '/')}  ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  }
} catch (err) {
  console.error(err instanceof ShotError ? err.message : err);
  code = 1;
} finally {
  await browser?.close();
  server.close();
  // Chrome on Windows can hold its profile files for a moment after closing.
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left in the temp folder */ }
}
process.exit(code);
