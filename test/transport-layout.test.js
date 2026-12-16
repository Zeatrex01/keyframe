// Gate for the tidy transport and scroll bars (web/index.html, web/app.css): the clip picker keeps room for
// a clip's name, the rarely used layer, blend and speed controls sit under one "More" button, and the
// page's scroll bars are thin and themed instead of the system's wide grey ones.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (/** @type {string} */ rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const html = read('web/index.html');
const css = read('web/app.css');

/** The markup of one element by id, up to its closing tag (no nesting of the same tag inside). */
const block = (/** @type {string} */ id, /** @type {string} */ tag) => {
  const start = html.indexOf(`id="${id}"`);
  assert.ok(start > 0, `#${id} is in the page`);
  const open = html.lastIndexOf(`<${tag}`, start);
  return html.slice(open, html.indexOf(`</${tag}>`, start) + tag.length + 3);
};

test('layer, blend and speed live under one More button; play, clip, onion skin and loop stay in view', () => {
  const more = block('transportMore', 'details');
  for (const id of ['overlay', 'blend', 'speed']) assert.ok(more.includes(`id="${id}"`), `#${id} is under More`);
  const transport = block('transport', 'div');
  const outside = transport.replace(more, '');
  for (const id of ['play', 'clip', 'onion', 'loop', 'time']) assert.ok(outside.includes(`id="${id}"`), `#${id} stays on the transport`);
  assert.match(more, /data-i18n="stage\.more"/);
  for (const lang of ['en', 'tr']) assert.ok(JSON.parse(read(`locale/${lang}.json`))['stage.more'], `stage.more in ${lang}`);
});

test('the clip picker keeps room for a name; the timeline gets more of a short screen', () => {
  const rule = css.match(/\.transport > \.clip-pick \{([^}]*)\}/);
  assert.ok(rule, 'a rule for the transport\'s clip picker');
  const min = Number(rule[1].match(/min-width:\s*(\d+)px/)?.[1]);
  assert.ok(min >= 100, `min-width ${min}px holds a clip name`);
  const dock = Number(css.match(/\.studio > \.center \.dock \{[^}]*max-height:\s*(\d+)vh/)?.[1]);
  assert.ok(dock >= 40, `the keys dock may take ${dock}vh`);
});

test('scroll bars are thin and in the theme\'s colours', () => {
  assert.match(css, /\* \{[^}]*scrollbar-width:\s*thin/);
  assert.match(css, /scrollbar-color:\s*var\(--line-strong\) transparent/);
});
