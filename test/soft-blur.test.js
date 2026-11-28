// Gate: a shape can be soft. `blur` on a shape becomes an SVG Gaussian blur, and the studio's own
// rasterizer draws it (haze, light shafts, out-of-focus depth) instead of skipping it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderShapes } from '../src/art/shapes.js';
import { validateStyle, presetStyle } from '../src/art/style.js';
import { rasterizeSvg, gaussianBlur } from '../src/engine/svg.js';

const style = validateStyle(presetStyle('clean'));
const square = extra => ({ box: [100, 100], shapes: [{ rect: [30, 30, 40, 40], fill: '#ff0000', stroke: false, shade: false, ...extra }] });
const alphaAt = (img, x, y) => img.data[(y * img.width + x) * 4 + 3];

test('a blurred shape spreads past its edge and softens inside it; a sharp one does not', () => {
  const sharp = rasterizeSvg(renderShapes(square({}), style).svg);
  const soft = rasterizeSvg(renderShapes(square({ blur: 6 }), style).svg);
  assert.deepEqual(soft.skipped, []);
  assert.equal(alphaAt(sharp, 26, 50), 0);
  assert.ok(alphaAt(soft, 26, 50) > 40, 'light spills a few units past the edge');
  assert.ok(alphaAt(soft, 31, 50) < 200, 'the edge itself is soft');
  assert.ok(alphaAt(soft, 50, 50) > 245, 'the middle stays solid');
  // the colour is kept (premultiplied blur, unpremultiplied out)
  const i = (50 * 100 + 27) * 4;
  assert.deepEqual([soft.data[i], soft.data[i + 1], soft.data[i + 2]], [255, 0, 0]);
});

test('the blur is in the part\'s units: drawn twice as big, it spreads twice as far', () => {
  const svg = renderShapes(square({ blur: 4 }), style).svg;
  const one = rasterizeSvg(svg, { scale: 1 }), two = rasterizeSvg(svg, { scale: 2 });
  for (const d of [2, 4]) assert.ok(Math.abs(alphaAt(one, 30 - d, 50) - alphaAt(two, 60 - 2 * d, 100)) < 20);
});

test('a filter that is not one Gaussian blur is named as skipped; a bad blur is refused', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><filter id="f"><feOffset dx="1"/></filter></defs><rect width="5" height="5" filter="url(#f)"/></svg>';
  assert.match(rasterizeSvg(svg).skipped.join(' '), /feGaussianBlur/);
  assert.throws(() => renderShapes(square({ blur: -2 }), style), /blur/);
  assert.throws(() => renderShapes(square({ blur: 'lots' }), style), /blur/);
});

test('gaussianBlur keeps the total amount of paint', () => {
  const w = 40, h = 30, px = new Float32Array(w * h * 4);
  px[(15 * w + 20) * 4 + 3] = 1; px[(15 * w + 20) * 4] = 1;
  gaussianBlur(px, w, h, 3);
  let a = 0; for (let i = 3; i < px.length; i += 4) a += px[i];
  assert.ok(Math.abs(a - 1) < 1e-3);
  assert.ok(px[(15 * w + 20) * 4 + 3] < 0.1);
});
