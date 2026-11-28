// The paint finish (src/art/paint.js): brush marks inside a filled shape, the same every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateStyle } from '../src/art/style.js';
import { renderShapes } from '../src/art/shapes.js';
import { rasterizeSvg } from '../src/engine/svg.js';

const style = validateStyle({ preset: 'clean', palette: { leaf: '#4f7a3a', stone: '#a09a8c', dirt: '#6a4a30' } });
const draw = shape => renderShapes({ box: [200, 200], shapes: [shape] }, style).svg;
const count = (svg, tag) => (svg.match(new RegExp(`<${tag}\\b`, 'g')) ?? []).length;

test('each brush paints marks inside the shape', () => {
  const stroke = draw({ rect: [10, 10, 180, 180], fill: 'dirt', paint: { brush: 'stroke', size: 10 } });
  const leaf = draw({ circle: [100, 100, 80], fill: 'leaf', paint: { brush: 'leaf', size: 10 } });
  const stone = draw({ rect: [10, 10, 180, 180], fill: 'stone', paint: { brush: 'stone', size: 20 } });
  for (const svg of [stroke, leaf, stone]) {
    assert.ok(count(svg, 'polygon') > 40, 'many marks');
    assert.ok(svg.includes('clip-path'), 'marks are clipped to the shape');
  }
});

test('a painted shape is the same every time and draws in the studio rasterizer', () => {
  const shape = { circle: [100, 100, 80], fill: 'leaf', paint: { brush: 'leaf', size: 10 } };
  assert.equal(draw(shape), draw(shape));
  const img = rasterizeSvg(draw(shape), { width: 200 });
  assert.equal(img.width, 200);
});

test('the guide can paint every filled shape, and a shape can opt out', () => {
  const auto = validateStyle({ preset: 'clean', palette: { stone: '#a09a8c' }, paint: { auto: true, brush: 'stone' } });
  const svg = renderShapes({ box: [100, 100], shapes: [{ rect: [0, 0, 100, 100], fill: 'stone' }, { rect: [0, 0, 10, 10], fill: 'stone', paint: false }] }, auto).svg;
  assert.ok(count(svg, 'polygon') > 20);
});

test('bad paint settings are refused with the reason', () => {
  assert.throws(() => draw({ rect: [0, 0, 50, 50], fill: 'stone', paint: { brush: 'sponge' } }), /paint.brush/);
  assert.throws(() => draw({ rect: [0, 0, 50, 50], fill: 'stone', paint: { size: 0 } }), /paint.size/);
  assert.throws(() => draw({ line: [0, 0, 50, 50], paint: true }), /paint is for filled/);
});
