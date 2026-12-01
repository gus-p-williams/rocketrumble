// Launch List: recent launches at Vandenberg and the Cape (data/launches/recent.json, written
// when the site is built: tools/launches/fetch-recent.mjs), the offline samples, and lists
// the reader adds. An added list is read in this browser and never sent anywhere (D8); it is
// kept in this tab's sessionStorage so it survives a visit to the Explorer and back.
// Each row opens the Launch Explorer (addresses: lib/launch.js explorerHref), and the launch's
// day at one station in the Station Day Viewer (lib/day-flags.js dayViewerAddress).
import { esc, setupEmbed, followDocsTheme, showCredits, downloadText } from '../ui/page.js';
import { CREDITS } from '../config.js';
import {
  SITES, normalizeLaunch, mergeLaunches, filterLaunches, parseUpload, landingSummary,
  landsOnLand, explorerHref, listSource, toCsv, toJson,
} from '../lib/launch.js';
import { dayViewerAddress } from '../lib/day-flags.js';

const EXPLORER = '../launch-explorer/';
const DAY_VIEWER = '../day-viewer/';
const STORE_KEY = 'rocketrumble.launchList.upload';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const FORMAT_NAMES = {
  csv: 'our CSV columns',
  json: 'JSON',
  spreadsheet: 'spreadsheet form, local times',
};

const $ = (id) => document.getElementById(id);
const S = {
  recent: [],        // from recent.json
  provenance: null,
  samples: [],       // sample launches (with .sample = slug)
  known: [],         // recent + samples, one row per launch
  upload: null,      // {text, filename, year, result}
  shown: [],         // rows passing the filters
};

const byNewest = (a, b) => Date.parse(b.t0) - Date.parse(a.t0);
const allRows = () => [...S.known, ...(S.upload?.result.launches ?? [])].sort(byNewest);

// ------------------------------------------------------------------------- loading

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

async function loadRecent() {
  const d = await getJson('../data/launches/recent.json');
  S.provenance = d.provenance ?? null;
  S.recent = [];
  for (const raw of d.launches ?? []) {
    try { S.recent.push(normalizeLaunch(raw, { source: 'll2' })); } catch { /* skip a bad record */ }
  }
}

async function loadSamples() {
  const index = await getJson('../data/samples/index.json');
  const got = await Promise.all((index.samples ?? []).map(async (s) => {
    try {
      const raw = await getJson(`../data/samples/${encodeURIComponent(s.slug)}/launch.json`);
      return normalizeLaunch({ ...raw, sample: s.slug, title: raw.title ?? s.title }, { source: raw.source ?? 'sample' });
    } catch {
      return null;
    }
  }));
  S.samples = got.filter(Boolean);
}

// ----------------------------------------------------------------------- the table

function filters() {
  return {
    site: $('f-site').value || undefined,
    vehicle: $('f-vehicle').value || undefined,
    from: $('f-from').value || undefined,
    to: $('f-to').value || undefined,
    source: $('f-source').value || undefined,
    landsOnLand: $('f-land').checked,
  };
}

function fillVehicles(rows) {
  const sel = $('f-vehicle');
  const keep = sel.value;
  const counts = new Map();
  for (const l of rows) if (l.vehicle) counts.set(l.vehicle, (counts.get(l.vehicle) ?? 0) + 1);
  const names = [...counts.keys()].sort((a, b) => a.localeCompare(b));
  sel.innerHTML = '<option value="">All vehicles</option>' +
    names.map((v) => `<option value="${esc(v)}">${esc(v)} (${counts.get(v)})</option>`).join('');
  sel.value = names.includes(keep) ? keep : '';
}

function timeCell(l) {
  const date = l.t0.slice(0, 10);
  const time = l.t0.slice(11, 19);
  if (!l.t0Precision || l.t0Precision === 'SEC') return `${date} ${time}`;
  const why = l.t0Note || (l.t0Precision === 'MIN' ? 'Known only to the minute.' : `Precision: ${l.t0Precision}.`);
  return `${date} ${time}<span class="approx" title="${esc(why)}">~<span class="visually-hidden"> (approximate)</span></span>`;
}

function siteCell(l) {
  const site = SITES[l.site]?.short ?? l.site;
  const pad = esc(l.pad?.name ?? '?');
  const assumed = l.padAssumed
    ? ` <span class="muted" title="${esc(l.landingNote ?? 'The list did not name the pad: the site\'s main pad is assumed.')}">(assumed)</span>`
    : '';
  return `${esc(site)} · ${pad}${assumed}`;
}

function sourceCell(l) {
  const kind = listSource(l);
  if (kind === 'sample') return '<span class="badge sample">Sample</span>';
  if (kind === 'upload') {
    const how = l.matchedId ? 'matched' : l.padAssumed ? 'pad assumed' : 'not matched';
    return `<span class="badge upload" title="${esc(l.landingNote ?? '')}">Uploaded</span> ` +
      `<span class="muted">row ${esc(l.row ?? '?')}: ${how}</span>`;
  }
  return kind === 'gcat' ? 'GCAT' : 'LL2';
}

/** The launch's day at its site's usual station (Station Day Viewer), or a dash. */
function dayCell(l) {
  let q = null;
  try { q = dayViewerAddress(l); } catch { /* no station that day */ }
  if (!q) return '<span class="muted">–</span>';
  const code = new URLSearchParams(q).get('station') ?? '';
  const [net, sta, , cha] = code.split('.');
  return `<a href="${esc(DAY_VIEWER + q)}" title="The whole UTC day at ${esc(code)}, with this launch flagged">${esc(`${net}.${sta} ${cha}`)}</a>`;
}

function render() {
  const rows = allRows();
  S.shown = filterLaunches(rows, filters());
  const tbody = $('launch-table').tBodies[0];
  if (!S.shown.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty">${rows.length
      ? 'No launches match these filters.' : 'No launches to show.'}</td></tr>`;
  } else {
    tbody.innerHTML = S.shown.map((l) => {
      const href = EXPLORER + explorerHref(l, S.known);
      const land = landingSummary(l);
      const cls = listSource(l) === 'upload' ? ' class="uploaded"' : '';
      return `<tr${cls}>
        <td>${timeCell(l)}</td>
        <td class="name"><a href="${esc(href)}">${esc(l.name)}</a></td>
        <td>${esc(l.vehicle ?? '')}</td>
        <td>${siteCell(l)}</td>
        <td${landsOnLand(l) ? ' class="lands"' : ''}>${esc(land)}</td>
        <td>${sourceCell(l)}</td>
        <td>${dayCell(l)}</td>
      </tr>`;
    }).join('');
  }
  const kinds = { ll2: 0, gcat: 0, sample: 0, upload: 0 };
  for (const l of rows) kinds[listSource(l)] = (kinds[listSource(l)] ?? 0) + 1;
  const counts = [`${kinds.ll2} from Launch Library 2`];
  if (kinds.gcat) counts.push(`${kinds.gcat} from GCAT`);
  if (kinds.sample) counts.push(`${kinds.sample} samples`);
  if (kinds.upload) counts.push(`${kinds.upload} uploaded`);
  const fetched = S.provenance?.fetched ? `, list fetched ${S.provenance.fetched.slice(0, 10)}` : '';
  // A build whose fetch stopped early names the spans it could not fill (fetch-recent.mjs).
  const gaps = (Array.isArray(S.provenance?.gaps) ? S.provenance.gaps : [])
    .map((g) => `${String(g.from).slice(0, 10)} to ${String(g.to).slice(0, 10)}`);
  const gapNote = gaps.length
    ? ` Launches from ${gaps.join(' and from ')} may be missing: Launch Library 2 did not answer in full when this site was built.`
    : '';
  setStatus(`Showing ${S.shown.length} of ${rows.length} launches (${counts.join(', ')}${fetched}).${gapNote}`,
    gaps.length ? 'warn' : '');
  $('export-csv').disabled = $('export-json').disabled = !S.shown.length;
  showFooter(rows);
}

function setStatus(text, kind = '') {
  const el = $('list-status');
  el.textContent = text;
  el.className = `status ${kind}`.trim();
}

function showFooter(rows) {
  const date = S.provenance?.fetched?.slice(0, 10);
  const items = [{
    text: `Launch list: The Space Devs, Launch Library 2${date ? `, fetched ${date}` : ''}.`,
    url: CREDITS?.ll2?.url,
  }];
  const gcat = rows.some((l) => l.source === 'gcat' || JSON.stringify(l.credits ?? '').toLowerCase().includes('gcat'));
  if (gcat && CREDITS?.gcat) items.push(CREDITS.gcat);
  if (S.upload?.result.launches.length) items.push({ text: 'Rows marked Uploaded come from your own list, read only in this browser.' });
  showCredits($('credits'), items);
}

// ------------------------------------------------------------------------- export

function stamp() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

function exportCsv() {
  downloadText(`rocketrumble-launches-${stamp()}.csv`, toCsv(S.shown), 'text/csv');
}

function exportJson() {
  const credits = [`Launch list: The Space Devs, Launch Library 2 (${CREDITS?.ll2?.url ?? 'https://thespacedevs.com/llapi'})`];
  if (S.shown.some((l) => l.source === 'gcat' || JSON.stringify(l.credits ?? '').includes('gcat'))) {
    credits.push(CREDITS?.gcat?.text ?? 'Data from GCAT (J. McDowell, planet4589.org/space/gcat), CC-BY 4.0.');
  }
  const extra = {
    exported: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    from: 'RocketRumble Launch List',
    credits,
  };
  if (S.provenance?.fetched) extra.listFetched = S.provenance.fetched;
  downloadText(`rocketrumble-launches-${stamp()}.json`, toJson(S.shown, extra), 'application/json');
}

// ------------------------------------------------------------------------- upload

function readUpload(text, filename, year) {
  const result = parseUpload(text, { filename, year, known: S.known });
  S.upload = { text, filename, year: result.needsYear ? result.year : null, result };
  if (!result.launches.length) S.upload.empty = true;
  save();
  showUpload();
  fillVehicles(allRows());
  render();
}

function save() {
  try {
    if (S.upload && !S.upload.empty) {
      sessionStorage.setItem(STORE_KEY, JSON.stringify({
        text: S.upload.text, filename: S.upload.filename, year: S.upload.year,
      }));
    } else sessionStorage.removeItem(STORE_KEY);
  } catch { /* storage full or blocked: the list stays for this page only */ }
}

function restore() {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (!raw) return;
    const { text, filename, year } = JSON.parse(raw);
    if (typeof text === 'string') readUpload(text, filename ?? 'list', year ?? undefined);
  } catch { /* nothing to restore */ }
}

function removeUpload() {
  S.upload = null;
  save();
  $('upload-file').value = '';
  $('upload-summary').innerHTML = '';
  $('year-row').hidden = true;
  $('remove-upload').hidden = true;
  fillVehicles(allRows());
  render();
}

function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function rowList(items, cls) {
  return `<ul class="${cls}">${items.map((x) =>
    `<li>${x.row ? `Row ${esc(x.row)}: ` : ''}${esc(x.message)}</li>`).join('')}</ul>`;
}

function showUpload() {
  const u = S.upload;
  const r = u.result;
  const out = [];
  if (!r.format) {
    out.push(`<p class="error">Could not read <b>${esc(u.filename)}</b>.</p>`);
  } else if (!r.launches.length) {
    out.push(`<p class="error"><b>${esc(u.filename)}</b> (${esc(FORMAT_NAMES[r.format] ?? r.format)}): no launches added.</p>`);
  } else {
    const matched = r.launches.filter((l) => l.matchedId).length;
    const assumed = r.launches.filter((l) => l.padAssumed).length;
    out.push(`<p><b>${esc(u.filename)}</b> (${esc(FORMAT_NAMES[r.format] ?? r.format)}): ` +
      `${plural(r.launches.length, 'launch', 'launches')} added to the list, marked Uploaded.</p>`);
    const notes = [];
    if (matched) {
      notes.push(`${plural(matched, 'row')} matched a launch in the list within 2 minutes: ` +
        'the pad and landings come from it where your list has none, and the row opens that launch.');
    }
    if (assumed) {
      notes.push(`${plural(assumed, 'row')} matched nothing and named no pad, so the site's ` +
        'main pad is assumed (SLC-4E at Vandenberg, SLC-40 at Cape Canaveral, LC-39A at Kennedy) ' +
        'and the booster landing is unknown.');
    }
    if (notes.length) out.push(`<ul class="notes">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`);
  }
  if (r.skipped.length) {
    out.push(`<p>${plural(r.skipped.length, 'row')} skipped (not Vandenberg or the Cape):</p>`, rowList(r.skipped, 'skipped'));
  }
  if (r.errors.length) {
    out.push(`<p class="error">${plural(r.errors.length, 'row')} could not be read:</p>`, rowList(r.errors, 'errors'));
  }
  $('upload-summary').innerHTML = out.join('');
  $('year-row').hidden = !r.needsYear;
  if (r.needsYear) $('upload-year').value = String(r.year);
  $('remove-upload').hidden = !r.launches.length;
}

async function onFile() {
  const file = $('upload-file').files?.[0];
  if (!file) return;
  if (file.size > MAX_UPLOAD_BYTES) {
    $('upload-summary').innerHTML = `<p class="error">${esc(file.name)} is larger than 5 MB. Split it into smaller lists.</p>`;
    return;
  }
  try {
    readUpload(await file.text(), file.name);
  } catch (err) {
    $('upload-summary').innerHTML = `<p class="error">Could not read ${esc(file.name)}: ${esc(err.message)}</p>`;
  }
}

function onPaste() {
  const text = $('paste-text').value;
  if (!text.trim()) {
    $('upload-summary').innerHTML = '<p class="error">Paste a list first, with its header row.</p>';
    return;
  }
  readUpload(text, 'pasted list');
}

function onYear() {
  const y = Number($('upload-year').value);
  if (!S.upload || !Number.isInteger(y) || y < 1957 || y > 2100) return;
  readUpload(S.upload.text, S.upload.filename, y);
}

// --------------------------------------------------------------------------- start

async function init() {
  setupEmbed();
  followDocsTheme();
  for (const id of ['f-site', 'f-vehicle', 'f-from', 'f-to', 'f-source', 'f-land']) {
    $(id).addEventListener('change', render);
  }
  $('f-reset').addEventListener('click', () => {
    for (const id of ['f-site', 'f-vehicle', 'f-from', 'f-to', 'f-source']) $(id).value = '';
    $('f-land').checked = false;
    render();
  });
  $('export-csv').addEventListener('click', exportCsv);
  $('export-json').addEventListener('click', exportJson);
  $('upload-file').addEventListener('change', onFile);
  $('paste-read').addEventListener('click', onPaste);
  $('upload-year').addEventListener('change', onYear);
  $('remove-upload').addEventListener('click', removeUpload);

  const [recent, samples] = await Promise.allSettled([loadRecent(), loadSamples()]);
  S.known = mergeLaunches(S.recent, S.samples);
  restore();
  fillVehicles(allRows());
  render();
  const problems = [];
  if (recent.status === 'rejected') problems.push('the list of recent launches could not be loaded');
  if (samples.status === 'rejected') problems.push('the offline samples could not be loaded');
  if (problems.length) {
    setStatus(`${$('list-status').textContent} Note: ${problems.join(' and ')}.`, 'warn');
  }
}

init();
