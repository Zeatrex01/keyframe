// Gate for clean edges in delivered art (src/art/shapes.js `bleed`, src/render/export-art.js
// SPRITE_BORDER): a component's parts reach past their box by what their outlines and shadows add,
// so no part comes out of the rasteriser with its outline cut flat at the edge; and a trimmed
// sprite keeps a clear border, so no drawn pixel sits on the texture's edge.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { presetStyle } from '../src/art/style.js';
import { expandParts } from '../src/art/draw-spec.js';
import { rasterizeSvg, svgSize as sizeOf } from '../src/engine/svg.js';

const svgSize = svg => { const { width, height } = sizeOf(svg); return [width, height]; };
import { decodePng } from '../src/render/png.js';
import { exportDrawing, SPRITE_BORDER } from '../src/render/export-art.js';
import { buildSvgRig } from '../src/render/svg-rig.js';

const style = presetStyle('clean');
const figure = () => expandParts([{ name: 'guy', component: { component: 'figure', build: 'side', bare: true, h: 175, wear: ['armour', 'shirt', 'trousers', 'boots', { hair: 'long' }, 'cap', 'shades', 'beard'] }, at: [0, 0] }], style).parts;
const car = () => expandParts([{ name: 'car', component: { component: 'vehicle', body: 'sedan', color: '#d8443a' }, at: [0, 0] }], style).parts;

/** The strongest alpha on the picture's outermost rows and columns. */
function edgeAlpha(img) {
  let most = 0;
  const at = (x, y) => img.data[(y * img.width + x) * 4 + 3];
  for (let x = 0; x < img.width; x++) most = Math.max(most, at(x, 0), at(x, img.height - 1));
  for (let y = 0; y < img.height; y++) most = Math.max(most, at(0, y), at(img.width - 1, y));
  return most;
}

test('no part of a figure or a vehicle is cut flat at its box', () => {
  for (const parts of [figure(), car()]) {
    for (const p of parts) {
      for (const [name, svg] of [[p.name, p.svg], ...Object.entries(p.states ?? {}).map(([k, v]) => [`${p.name}_${k}`, v])]) {
        const [w, h] = svgSize(svg);
        const img = rasterizeSvg(svg, { width: Math.max(1, Math.round(w * 2)), height: Math.max(1, Math.round(h * 2)) });
        assert.ok(edgeAlpha(img) <= 40, `${name}: drawn up to its edge (alpha ${edgeAlpha(img)}), so its outline is cut`);
      }
    }
  }
});

test('the box stays put: bleeding grows the picture the same on every side', () => {
  const plain = expandParts([{ name: 'b', shapes: [{ rect: [0, 0, 20, 10] }], box: [20, 10], at: [5, 5] }], style).parts[0];
  assert.deepEqual(svgSize(plain.svg), [20, 10], 'a plain shapes part (a tile) keeps its exact box');
  const head = figure().find(p => p.name === 'guy_head') ?? figure().find(p => /head/.test(p.name));
  const vb = head.svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  assert.ok(vb[0] < 0 && vb[1] < 0 && Math.abs(vb[0] - vb[1]) < 1e-9, 'the viewBox starts the same distance before the box on both axes');
});

test('a trimmed sprite keeps a clear border and its origin', () => {
  const doc = buildSvgRig({ name: 'car', parts: car() }).document;
  const { files, manifest } = exportDrawing(doc, { scales: [1], kinds: ['sprite'] });
  const img = decodePng(files['sprite@1x.png']);
  assert.equal(edgeAlpha(img), 0, 'nothing drawn on the outermost pixels');
  // The border is exactly SPRITE_BORDER: the drawing starts on the next row and column.
  let top = img.height, left = img.width;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4 + 3] > 0) { top = Math.min(top, y); left = Math.min(left, x); }
  assert.equal(top, SPRITE_BORDER);
  assert.equal(left, SPRITE_BORDER);
  // The origin is where the car stands: the wheels' lowest drawn row sits on it.
  const [, oy] = manifest.sprite['1x'].origin;
  assert.ok(oy > img.height * 0.7 && oy < img.height, `origin row ${oy} is near the bottom of a ${img.height} px car`);
});
