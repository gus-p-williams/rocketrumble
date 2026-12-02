// Page helpers shared by every RocketRumble app page (docs/app/<slug>/index.html): credits,
// data-source badge, HTML escaping, CSV and text downloads, embed mode and the docs'
// light/dark switch. No config import: callers pass what to show.
//
// The top bar is NOT built here: its links are plain href attributes in each page's HTML,
// so tests/doc-links.test.js checks them (this comment avoids quoted hrefs for the same
// reason). The convention:
//
//   header.topbar
//     div.brand          a.home "RocketRumble · All apps" -> ../../apps/ (same tab), then the h1
//     nav.topbar-right   app-specific controls first (e.g. the source badge), then
//                        "Guide ↗"          -> ../../apps/<slug>/ (new tab)
//                        "About the data ↗" -> ../../stations/ (new tab)
//                        each new-tab link ends in span.visually-hidden " (opens in a new tab)"
//   footer.credits#credits   filled by showCredits() on pages that show real data
//
// Embed mode (?embed=1, or inside an iframe; see setupEmbed): app.css hides .topbar, .credits
// and .standalone-only, and shows .embed-only. Links written by this module assume the page
// is at docs/app/<slug>/index.html (two folders below the site root).
//
// API:
//   esc(s)                       HTML-escape any value for innerHTML text or attributes.
//   setupEmbed()                 Add body.embed when the page has ?embed or is in an iframe; returns true if so.
//   followDocsTheme(onChange)    Inside a docs page, follow its light/dark switch; onChange() redraws.
//   showCredits(el, items)       Fill the credits footer: items [{text, doi?, url?}], then "About the data".
//   showSourceBadge(el, source)  Label a DataSource as "Live data" or "Offline sample".
//   csvRow(values)               One CSV line; quotes fields that contain a quote, comma or newline.
//   downloadCsv(filename, lines) Save lines (strings) as a .csv file on the reader's device.
//   downloadText(filename, text, mimeType)  Save any text (JSON, ...) as a file.
//   setAppState(state, detail)   body[data-app-state]: loading, ready or error (for tools/smoke-check.mjs).

/** HTML-escape a value (text or attribute). */
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const NEW_TAB = '<span class="visually-hidden"> (opens in a new tab)</span>';

/** Embed mode: ?embed in the address, or the page is inside an iframe. Adds body.embed. */
export function setupEmbed() {
  const embedded = new URLSearchParams(location.search).has('embed') || window.parent !== window;
  if (embedded) document.body.classList.add('embed');
  return embedded;
}

/**
 * In a docs page (same site), follow the docs' light/dark switch instead of the device:
 * sets data-theme on <html> (app.css honors it) and calls onChange() after each switch.
 */
export function followDocsTheme(onChange = () => {}) {
  try {
    if (window.parent === window) return;
    const body = window.parent.document.body;
    const apply = () => {
      const scheme = body.getAttribute('data-md-color-scheme');
      if (!scheme) return;
      document.documentElement.dataset.theme = scheme === 'slate' ? 'dark' : 'light';
      onChange();
    };
    apply();
    new MutationObserver(apply).observe(body, { attributes: true, attributeFilter: ['data-md-color-scheme'] });
  } catch { /* another site: keep following the device */ }
}

/** An outside link that opens in a new tab. Only http(s) addresses become links. */
function outLink(url, label) {
  if (!/^https?:\/\//i.test(String(url))) return esc(label);
  return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}${NEW_TAB}</a>`;
}

/**
 * Credits footer: one line per item, then "About the data".
 * @param {HTMLElement} el
 * @param {Array<{text:string, doi?:string, url?:string}>} items text is shown as is
 *   (escaped); a DOI becomes a link to https://doi.org/<doi>; a url, a link named by its host
 */
export function showCredits(el, items = []) {
  const parts = items.map((it) => {
    let s = esc(it.text ?? '');
    if (it.doi) s += ` ${outLink(`https://doi.org/${it.doi}`, `doi:${it.doi}`)}`;
    if (it.url) {
      let host = it.url;
      try { host = new URL(it.url).host.replace(/^www\./, ''); } catch { /* keep the address */ }
      s += ` ${outLink(it.url, host)}`;
    }
    return `<span class="credit">${s}</span>`;
  });
  el.innerHTML = `${parts.join(' ')}
    <a href="../../stations/" target="_blank" rel="noopener">About the data ↗${NEW_TAB}</a>`;
}

/** Badge showing where the data comes from (a DataSource: live or offline sample). */
export function showSourceBadge(el, source) {
  el.textContent = source.live ? 'Live data' : 'Offline sample';
  el.className = `badge ${source.live ? 'live' : 'offline'}`;
}

/** One CSV line from values (null/undefined -> empty). */
export function csvRow(values) {
  return values.map((v) => {
    const s = v == null ? '' : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',');
}

/**
 * Save text as a file (made in the browser; nothing is sent anywhere). The link is put in
 * the page for the click and its address kept for a minute: Safari on iPhones asks
 * "Download?" first and needs the file still there when the reader answers.
 */
export function downloadText(filename, text, mimeType = 'text/plain') {
  const blob = new Blob([text], { type: mimeType });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** Save lines (strings, e.g. from csvRow) as a .csv file. */
export function downloadCsv(filename, lines) {
  downloadText(filename, lines.join('\n') + '\n', 'text/csv');
}

/**
 * Tell the browser checks (tools/smoke-check.mjs) where the page is: 'loading', 'ready'
 * (the main view is drawn and can be used) or 'error' (a message is shown). Sets
 * data-app-state on <body>; `detail` (a few words) goes in data-app-detail.
 * @param {'loading'|'ready'|'error'} state
 * @param {string} [detail]
 */
export function setAppState(state, detail = '') {
  document.body.dataset.appState = state;
  if (detail) document.body.dataset.appDetail = String(detail).slice(0, 200);
  else delete document.body.dataset.appDetail;
}
