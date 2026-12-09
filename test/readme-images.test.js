// Gate: every picture the README shows exists, and docs/screenshots holds only pictures the
// README shows, so an old screenshot cannot linger in the repository after it is replaced.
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
