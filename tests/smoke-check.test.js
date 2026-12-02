// tools/smoke-check.mjs: the pure parts (which requests it allows or stops, and when a canvas
// counts as drawn). Importing it starts no browser; the browser run itself is
// `node tools/smoke-check.mjs site` after a build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestKind, inkFraction, FDSN_HOSTS, MIN_INK } from '../tools/smoke-check.mjs';

const BASE = 'http://127.0.0.1:5173';

test('requests: the local site, Launch Library 2, the data centers, map tiles and the rest', () => {
  assert.equal(requestKind(`${BASE}/app/launch-list/`, BASE), 'site');
  assert.equal(requestKind(BASE, BASE), 'site');
  assert.equal(requestKind('http://127.0.0.1:51730/app/', BASE), 'other'); // another port is not the site
  assert.equal(requestKind('https://ll.thespacedevs.com/2.3.0/launches/previous/', BASE), 'll2');
  assert.equal(requestKind('https://lldev.thespacedevs.com/2.3.0/launches/', BASE), 'll2');
  assert.equal(requestKind('https://thespacedevs.com/llapi', BASE), 'll2');
  for (const host of FDSN_HOSTS) {
    assert.equal(requestKind(`https://${host}/fdsnws/dataselect/1/query?net=CI`, BASE), 'fdsn', host);
  }
  assert.deepEqual(FDSN_HOSTS, ['service.scedc.caltech.edu', 'service.ncedc.org', 'service.earthscope.org', 'service.iris.edu']);
  assert.equal(requestKind('https://tile.openstreetmap.org/9/80/200.png', BASE), 'tiles');
  assert.equal(requestKind('https://a.tile.openstreetmap.org/9/80/200.png', BASE), 'tiles');
  assert.equal(requestKind('https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-mml-chtml.js', BASE), 'other');
  assert.equal(requestKind('data:image/png;base64,AAAA', BASE), 'inline');
  assert.equal(requestKind('blob:http://127.0.0.1:5173/1234', BASE), 'inline');
});

test('a canvas is drawn when pixels differ from its most common color', () => {
  const px = (n, rgba) => Array.from({ length: n }, () => rgba).flat();
  assert.equal(inkFraction([]), 0);
  assert.equal(inkFraction(px(1000, [0, 0, 0, 0])), 0);              // never drawn
  assert.equal(inkFraction(px(1000, [255, 255, 255, 255])), 0);      // a flat fill only
  assert.equal(inkFraction([...px(990, [255, 255, 255, 255]), ...px(10, [20, 40, 200, 255])]), 0.01);
  assert.equal(inkFraction([...px(10, [1, 2, 3, 255]), ...px(990, [0, 0, 0, 0])]), 0.01); // background is the majority
  assert.ok(MIN_INK > 0 && MIN_INK < 0.01);
});
