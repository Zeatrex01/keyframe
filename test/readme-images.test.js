// Gate: the README is a short front page. Every picture and link it shows exists, docs/screenshots
// holds only pictures the README shows, and the details live in docs/setup.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readme = readFileSync(join(root, 'README.md'), 'utf8');
const local = [...readme.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]).filter((src) => !/^https?:/.test(src));

test('every local picture in the README exists', () => {
  assert.ok(local.length > 0, 'the README shows pictures');
  for (const src of local) assert.ok(existsSync(join(root, src)), `README shows ${src}, which is missing`);
});

test('docs/screenshots holds only pictures the README shows', () => {
  for (const file of readdirSync(join(root, 'docs/screenshots'))) {
    assert.ok(local.includes(`docs/screenshots/${file}`), `docs/screenshots/${file} is not shown in the README`);
  }
});

test('every local link in the README resolves', () => {
  const links = [...readme.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)].map((m) => m[1]).filter((href) => !/^(https?:|mailto:)/.test(href));
  assert.ok(links.length > 0, 'the README links its documents');
  for (const href of links) assert.ok(existsSync(join(root, href)), `README links ${href}, which is missing`);
});

test('the README stays a front page; the details live in docs/setup.md', () => {
  const lines = readme.split('\n').length;
  assert.ok(lines <= 150, `README is ${lines} lines; move details to docs/`);
  assert.ok(readme.includes('docs/setup.md'), 'README points to docs/setup.md');
});
