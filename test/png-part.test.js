// Gate for a rig made from the artist's own PNG art (engine/svg.js <image>, render/png-part.js,
// draw_rig parts { png }): the pixels arrive in the atlas as painted, cut from a sheet or whole.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { encodePng, decodePng, decodePngDataUri } from '../src/render/png.js';
import { rasterizeSvg, setImageDecoder } from '../src/engine/svg.js';
import { pngPartSvg } from '../src/render/png-part.js';
import { safeTree } from '../src/render/svg-safe.js';
import { createServer } from '../src/mcp/server.js';

/** A sheet: a red block (body) at 0,0 40x60 and a blue block (arm) at 50,0 20x40, clear elsewhere. */
function sheet() {
  const W = 80, H = 64, data = new Uint8Array(W * H * 4);
  const fill = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) data.set(c, (y * W + x) * 4); };
  fill(0, 0, 40, 60, [220, 40, 40, 255]);
  fill(50, 0, 20, 40, [40, 80, 220, 255]);
  return encodePng({ width: W, height: H, data });
}
const uriOf = bytes => `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`;
const count = (img, c) => { let n = 0; for (let i = 0; i < img.data.length; i += 4) if (img.data[i] === c[0] && img.data[i + 1] === c[1] && img.data[i + 2] === c[2] && img.data[i + 3] === 255) n++; return n; };

test('an embedded PNG is drawn: nearest keeps pixels exact, bilinear blends, the box is kept by meet', () => {
  const two = encodePng({ width: 2, height: 1, data: Uint8Array.from([255, 0, 0, 255, 0, 0, 255, 255]) });
  const doc = attrs => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 2"><image width="4" height="2" href="${uriOf(two)}" ${attrs}/></svg>`;
  const exact = rasterizeSvg(doc('preserveAspectRatio="none" image-rendering="pixelated"'), { width: 4, height: 2 });
  assert.deepEqual(exact.skipped, []);
  assert.deepEqual([...exact.data.slice(0, 4)], [255, 0, 0, 255]);
  assert.deepEqual([...exact.data.slice(12, 16)], [0, 0, 255, 255]);
  const smooth = rasterizeSvg(doc('preserveAspectRatio="none"'), { width: 4, height: 2 });
  assert.ok(smooth.data[4] > 0 && smooth.data[6] > 0, 'the middle mixes red and blue');
  // meet: a 2:1 picture in a 4:2 box fills it; in a 4:4 box it is centred with clear bands.
  const tall = rasterizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><image width="4" height="4" href="${uriOf(two)}" image-rendering="pixelated"/></svg>`, { width: 4, height: 4 });
  assert.equal(tall.data[3], 0, 'top row clear');
  assert.equal(tall.data[4 * 4 + 3], 255, 'second row painted');
  setImageDecoder(null);
  try { assert.match(rasterizeSvg(doc(''), { width: 4, height: 2 }).skipped.join(), /not drawn here/); } finally { setImageDecoder(decodePngDataUri); }
});

test('the safe tree keeps an embedded PNG and drops every other image', () => {
  const png = uriOf(encodePng({ width: 1, height: 1, data: Uint8Array.from([1, 2, 3, 255]) }));
  const kept = safeTree(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><image width="1" height="1" xlink:href="${png}" onload="x()"/></svg>`);
  assert.deepEqual(kept.children, [{ tag: 'image', attrs: { width: '1', height: '1', href: png }, children: [] }]);
  for (const href of ['data:image/svg+xml;base64,PHN2Zy8+', 'javascript:alert(1)', 'https://example.com/a.png', 'art/a.png'])
    assert.deepEqual(safeTree(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><image width="1" height="1" href="${href}"/></svg>`).children, [], href);
});

test('a part cut from a sheet holds exactly those pixels; a bad crop or an empty one is refused', () => {
  const { svg, size } = pngPartSvg(sheet(), { crop: [50, 0, 20, 40] });
  assert.deepEqual(size, [20, 40]);
  const img = rasterizeSvg(svg, { width: 20, height: 40 });
  assert.equal(count(img, [40, 80, 220]), 20 * 40);
  assert.throws(() => pngPartSvg(sheet(), { crop: [70, 0, 20, 40] }), /inside the picture/);
  assert.throws(() => pngPartSvg(sheet(), { crop: [72, 0, 8, 8] }), /fully transparent/);
  assert.throws(() => pngPartSvg(Uint8Array.from([1, 2, 3])), /not a PNG/);
});

test('draw_rig builds a rig from PNG parts: one atlas pixel per picture pixel, sources kept', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-png-'));
  const sent = [];
  const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m), all: true });
  const call = async (name, args) => { sent.length = 0; await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }); const r = sent[0].result; return r.structuredContent ?? (r.content.find(c => c.type === 'text') ? JSON.parse(r.content.find(c => c.type === 'text').text) : r); };
  try {
    fs.mkdirSync(path.join(dir, 'art'));
    fs.writeFileSync(path.join(dir, 'art', 'hero.png'), sheet());
    const done = await call('draw_rig', { name: 'hero', parts: [
      { name: 'body', png: { file: 'art/hero.png', crop: [0, 0, 40, 60] }, at: [0, 30] },
      { name: 'arm', png: { file: 'art/hero.png', crop: [50, 0, 20, 40] }, at: [26, 40], pivot: [26, 58], parent: 'body' },
    ] });
    assert.equal(done.error, undefined, JSON.stringify(done.error));
    assert.deepEqual(done.parts, ['body', 'arm']);
    assert.deepEqual(done.bones, ['root', 'body < root', 'arm < body']);
    const page = decodePng(fs.readFileSync(path.join(dir, 'hero.png')));
    assert.equal(count(page, [220, 40, 40]), 40 * 60, 'the body, pixel for pixel');
    assert.equal(count(page, [40, 80, 220]), 20 * 40, 'the arm, pixel for pixel');
    const parts = JSON.parse(fs.readFileSync(path.join(dir, 'hero.parts.json'), 'utf8'));
    assert.deepEqual(parts.parts.find(p => p.name === 'arm').source, { png: 'art/hero.png', crop: [50, 0, 20, 40] });
    assert.deepEqual(parts.parts.find(p => p.name === 'arm').size, [20, 40], 'one rig unit per pixel');
    await call('critique_art', { file: 'hero.parts.json' });
    const sheetFile = fs.readdirSync(dir, { recursive: true }).find(f => /hero.*sheet.*\.png$|critique.*hero.*\.png$/i.test(String(f)));
    assert.ok(sheetFile, `a contact sheet is written (${fs.readdirSync(dir, { recursive: true }).join(', ')})`);
    const contact = decodePng(fs.readFileSync(path.join(dir, String(sheetFile))));
    assert.ok(count(contact, [220, 40, 40]) > 40 * 60, 'the picture is drawn on the contact sheet (assembled and alone)');
    const feed = fs.readFileSync(path.join(dir, '.keyframe', 'draw-feed.jsonl'), 'utf8');
    assert.ok(!feed.includes('data:image/png'), 'the live feed does not carry the pictures');
    const missing = await call('draw_rig', { name: 'x', parts: [{ name: 'a', png: 'art/none.png', at: [0, 0] }] });
    assert.match(missing.error.message, /no art\/none\.png/);
    const both = await call('draw_rig', { name: 'x', parts: [{ name: 'a', png: 'art/hero.png', shapes: [], box: [1, 1], at: [0, 0] }] });
    assert.match(both.error.message, /png is the whole part/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
