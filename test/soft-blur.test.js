// Gate: a shape can be soft. `blur` on a shape becomes an SVG Gaussian blur, and the studio's own
// rasterizer draws it (haze, light shafts, out-of-focus depth) instead of skipping it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderShapes } from '../src/art/shapes.js';
import { validateStyle, presetStyle } from '../src/art/style.js';
import { rasterizeSvg, gaussianBlur } from '../src/engine/svg.js';
import { safeTree } from '../src/render/svg-safe.js';
import { drawingSvg, partSvg } from '../src/render/compose-svg.js';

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

test('a soft shape stays soft in the whole drawing and in a part on its own (the composed SVG keeps the blur)', () => {
  const svg = renderShapes(square({ blur: 6 }), style).svg;
  const doc = { name: 'haze', parts: [{ name: 'glow', svg, at: [50, 50], size: [100, 100] }, { name: 'box', svg: renderShapes(square({}), style).svg, at: [150, 50], size: [100, 100] }] };
  const whole = drawingSvg(doc).svg;
  assert.match(whole, /<filter id="glow-[\w.-]+"><feGaussianBlur stdDeviation="6"\/><\/filter>/);
  assert.match(whole, /filter="url\(#glow-[\w.-]+\)"/);
  const img = rasterizeSvg(whole);
  assert.deepEqual(img.skipped, []);
  assert.ok(alphaAt(img, 26, 50) > 40, 'the blurred part spills past its edge in the whole drawing');
  assert.equal(alphaAt(img, 126, 50), 0, 'the sharp part next to it stays sharp');
  const alone = rasterizeSvg(partSvg(doc.parts[0]));
  assert.ok(alphaAt(alone, 26, 50) > 40, 'and in the part saved on its own');
});

test('only the one blur the rasterizer draws passes the safe subset; other filters are dropped whole', () => {
  const tags = tree => tree.flatMap(n => [n.tag, ...tags(n.children)]);
  const wrap = defs => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs>${defs}</defs><rect width="5" height="5" filter="url(#f)"/></svg>`;
  const kept = safeTree(wrap('<filter id="f"><feGaussianBlur stdDeviation="2"/></filter>'), 'p').children;
  assert.deepEqual(tags(kept), ['defs', 'filter', 'feGaussianBlur', 'rect']);
  assert.equal(kept[0].children[0].attrs.id, 'p-f');
  assert.equal(kept[0].children[0].children[0].attrs.stdDeviation, '2');
  assert.equal(kept[1].attrs.filter, 'url(#p-f)');
  for (const other of ['<filter id="f"><feOffset dx="1"/></filter>', '<filter id="f"><feGaussianBlur stdDeviation="1"/><feOffset dx="1"/></filter>',
    '<filter id="f"><feImage href="x.png"/></filter>']) {
    assert.deepEqual(tags(safeTree(wrap(other), 'p').children), ['defs', 'rect'], other);
  }
  // A filter that points outside the part is not a reference the page can follow.
  const outside = safeTree('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="5" height="5" filter="url(x.svg#f)"/></svg>').children;
  assert.equal(outside[0].attrs.filter, undefined);
});

test('a blur inside a clip stays inside the clip: clipping comes after the filter', () => {
  const wrap = inner => `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><defs><clipPath id="c"><rect x="40" y="40" width="20" height="20"/></clipPath><filter id="b"><feGaussianBlur stdDeviation="5"/></filter></defs>${inner}</svg>`;
  const shape = '<rect x="40" y="40" width="20" height="20" fill="#ff0000"';
  for (const inner of [`<g clip-path="url(#c)">${shape} filter="url(#b)"/></g>`, `${shape} filter="url(#b)" clip-path="url(#c)"/>`,
    `<g clip-path="url(#c)"><g filter="url(#b)">${shape}/></g></g>`]) {
    const img = rasterizeSvg(wrap(inner));
    assert.deepEqual(img.skipped, []);
    assert.equal(alphaAt(img, 34, 50), 0, `nothing outside the clip: ${inner}`);
    assert.ok(alphaAt(img, 41, 50) > 0 && alphaAt(img, 41, 50) < 200, 'the edge inside the clip is still soft');
    assert.ok(alphaAt(img, 50, 50) > 200, 'the middle stays nearly solid');
  }
  // unclipped, the same blur still spreads past the edge
  assert.ok(alphaAt(rasterizeSvg(wrap(`${shape} filter="url(#b)"/>`)), 34, 50) > 20);
});
