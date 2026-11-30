// The pure parts of ui/page.js: escaping, CSV rows, credits and the source badge (written into
// plain objects standing in for page elements).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, csvRow, showCredits, showSourceBadge } from '../docs/app/js/ui/page.js';

test('esc escapes HTML special characters', () => {
  assert.equal(esc('<a href="x">Tom & Jerry\'s</a>'), '&#60;a href=&#34;x&#34;&#62;Tom &#38; Jerry&#39;s&#60;/a&#62;');
  assert.equal(esc(42), '42');
});

test('csvRow quotes only when needed', () => {
  assert.equal(csvRow(['CI', 'LOC', '', 1.5, null, undefined]), 'CI,LOC,,1.5,,');
  assert.equal(csvRow(['a,b', 'say "hi"', 'two\nlines']), '"a,b","say ""hi""","two\nlines"');
});

test('showCredits: escaped text, DOI and URL links in new tabs, then About the data', () => {
  const el = { innerHTML: '' };
  showCredits(el, [
    { text: 'CI: Southern California Seismic Network, via SCEDC.', doi: '10.7914/SN/CI' },
    { text: 'PG: Central Coast Seismic Network, PG&E.' },
    { text: 'Launch times: Launch Library 2.', url: 'https://thespacedevs.com/llapi' },
  ]);
  const h = el.innerHTML;
  assert.match(h, /<a href="https:\/\/doi.org\/10.7914\/SN\/CI" target="_blank" rel="noopener">doi:10.7914\/SN\/CI<span class="visually-hidden"> \(opens in a new tab\)<\/span><\/a>/);
  assert.match(h, /PG&#38;E\./);
  assert.match(h, />thespacedevs\.com<span/);
  assert.match(h, /<a href="\.\.\/\.\.\/stations\/" target="_blank" rel="noopener">About the data ↗<span class="visually-hidden"> \(opens in a new tab\)<\/span><\/a>\s*$/);
  // Only http(s) addresses become links.
  showCredits(el, [{ text: 'x', url: 'javascript:alert(1)' }]);
  assert.ok(!el.innerHTML.includes('javascript:'));
});

test('showSourceBadge labels live and offline sources', () => {
  const el = {};
  showSourceBadge(el, { live: true });
  assert.deepEqual(el, { textContent: 'Live data', className: 'badge live' });
  showSourceBadge(el, { live: false });
  assert.deepEqual(el, { textContent: 'Offline sample', className: 'badge offline' });
});
