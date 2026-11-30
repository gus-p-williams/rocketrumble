// Skeleton checks: every page in mkdocs.yml's nav exists, and the placeholder app is there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('every page named in the mkdocs nav exists', () => {
  const yml = fs.readFileSync(path.join(root, 'mkdocs.yml'), 'utf8');
  const nav = yml.slice(yml.indexOf('\nnav:'));
  const pages = [...nav.matchAll(/:\s*([\w/.-]+\.md)\s*$/gm)].map((m) => m[1]);
  assert.ok(pages.length >= 6, `expected the six sections, found ${pages.length}`);
  for (const p of pages) assert.ok(fs.existsSync(path.join(root, 'docs', p)), `missing docs/${p}`);
});

test('the apps folder has its placeholder page', () => {
  assert.ok(fs.existsSync(path.join(root, 'docs/app/index.html')));
});
