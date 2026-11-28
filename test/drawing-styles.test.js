// Drawing styles: clip paths in the renderer, cel shading and paper finishes on shapes, the
// anime-cel and papercraft presets, and layered 2.5D depth (parallax requests) baked to keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rasterizeSvg } from '../src/engine/svg.js';
import { renderShapes } from '../src/art/shapes.js';
import { presetStyle, validateStyle } from '../src/art/style.js';
import { safeTree } from '../src/render/svg-safe.js';
import { normalizeAnimation } from '../src/deliver/normalize.js';
import { valueAt } from '../src/deliver/follow.js';
import { isStudioError } from '../src/shared/errors.js';

const px = (img, x, y) => Array.from(img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));
const style = name => validateStyle(presetStyle(name));

test('a clip path limits what is drawn to its shape, and nested clips intersect', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20" width="40" height="20">
    <defs><clipPath id="a"><rect x="0" y="0" width="20" height="20"/></clipPath><clipPath id="b"><rect x="10" y="0" width="30" height="20"/></clipPath></defs>
    <rect x="0" y="0" width="40" height="20" fill="#ff0000" clip-path="url(#a)"/>
    <g clip-path="url(#a)"><g clip-path="url(#b)"><rect x="0" y="0" width="40" height="10" fill="#0000ff"/></g></g></svg>`;
  const img = rasterizeSvg(svg);
  assert.deepEqual(img.skipped, []);
  assert.deepEqual(px(img, 5, 15), [255, 0, 0, 255], 'inside the clip');
  assert.equal(px(img, 30, 15)[3], 0, 'outside the clip nothing is drawn');
  assert.deepEqual(px(img, 15, 5), [0, 0, 255, 255], 'where both nested clips cover');
  assert.deepEqual(px(img, 5, 5), [255, 0, 0, 255], 'outside the inner clip the blue is cut away');
  // the clip shapes come through the page's safe tree too
  const tree = safeTree(svg, 'p');
  assert.ok(JSON.stringify(tree).includes('"clipPath"') && JSON.stringify(tree).includes('url(#p-a)'));
});

test('cel shading puts a hard shadow band on the side away from the light, a highlight on the lit edge', () => {
  const st = style('anime-cel');
  const { svg } = renderShapes({ box: [100, 100], shapes: [{ circle: [50, 50, 40], fill: '#ffffff', stroke: false }] }, st);
  assert.match(svg, /clipPath/);
  assert.doesNotMatch(svg, /linearGradient/, 'cel replaces the gradient');
  const img = rasterizeSvg(svg);
  const lum = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
  const dark = px(img, 74, 72), lit = px(img, 45, 45);
  assert.ok(lum(dark) < lum(lit) - 25, `bottom right is in shadow (${dark} vs ${lit})`);
  assert.ok(dark[2] > dark[1], 'the shadow keeps a cool hue shift instead of going grey');
  // a hard band, not a gradient: few distinct tones inside the shape
  // a hard band, not a gradient: almost every pixel is one of a few flat tones (the rest are edges)
  const count = new Map();
  let total = 0;
  for (let y = 15; y < 85; y += 2) for (let x = 15; x < 85; x += 2) { const p = px(img, x, y); if (p[3] === 255) { total++; count.set(p.slice(0, 3).join(), (count.get(p.slice(0, 3).join()) ?? 0) + 1); } }
  const flat = [...count.values()].sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
  assert.ok(flat / total > 0.9, `three flat tones cover ${(flat / total * 100).toFixed(0)}% of the shape`);
  const blue = rasterizeSvg(renderShapes({ box: [100, 100], shapes: [{ circle: [50, 50, 40], fill: '#5b8cff', stroke: false }] }, st).svg);
  assert.ok(lum(px(blue, 27, 22)) > lum(px(blue, 45, 45)) + 20, 'a lighter highlight band on the lit edge');
  // a shape opts out, and a style without auto cel only cels shapes that ask
  assert.doesNotMatch(renderShapes({ box: [100, 100], shapes: [{ circle: [50, 50, 40], cel: false }] }, st).svg, /clipPath/);
  assert.doesNotMatch(renderShapes({ box: [100, 100], shapes: [{ circle: [50, 50, 40] }] }, style('clean')).svg, /clipPath/);
  assert.match(renderShapes({ box: [100, 100], shapes: [{ circle: [50, 50, 40], cel: { shadow: 0.3, deep: 0.4, rim: 0.03 } }] }, style('clean')).svg, /clipPath/);
});

test('the light direction moves the shadow', () => {
  const at = from => {
    const st = validateStyle({ ...presetStyle('anime-cel'), light: { ...presetStyle('anime-cel').light, from } });
    const img = rasterizeSvg(renderShapes({ box: [100, 100], shapes: [{ circle: [50, 50, 40], fill: '#ffffff', stroke: false, cel: { highlight: 0 } }] }, st).svg);
    return [px(img, 16, 50)[0], px(img, 84, 50)[0]];
  };
  const [leftL, rightL] = at('left'), [leftR, rightR] = at('right');
  assert.ok(rightL < leftL, 'light from the left: the right side is darker');
  assert.ok(leftR < rightR, 'light from the right: the left side is darker');
});

test('paper lifts a piece with a soft shadow, adds grain, a die-cut edge and scissor facets', () => {
  const st = style('papercraft');
  const { svg } = renderShapes({ box: [120, 120], shapes: [{ rect: [20, 20, 70, 70], fill: 'primary' }] }, st);
  const img = rasterizeSvg(svg);
  assert.ok(px(img, 93, 60)[3] > 0 && px(img, 93, 60)[3] < 200, 'a soft shadow just outside the lit-away edge');
  assert.equal(px(img, 15, 60)[3], 0, 'no shadow on the side toward the light');
  assert.match(svg, /<circle/, 'grain specks');
  assert.equal(svg, renderShapes({ box: [120, 120], shapes: [{ rect: [20, 20, 70, 70], fill: 'primary' }] }, st).svg, 'the same drawing every time');
  const edged = rasterizeSvg(renderShapes({ box: [120, 120], shapes: [{ rect: [20, 20, 70, 70], fill: 'primary', paper: { edge: 4, lift: 0, grain: 0 } }] }, st).svg);
  assert.deepEqual(px(edged, 18, 50).slice(0, 3), [255, 253, 248], 'a white die-cut border around the piece');
  const cut = renderShapes({ box: [120, 120], shapes: [{ circle: [60, 60, 40], fill: 'primary', paper: { cut: 10, grain: 0 } }] }, st).svg;
  assert.match(cut, /<polygon points/, 'a cut circle becomes straight facets');
  const fold = renderShapes({ box: [120, 120], shapes: [{ rect: [20, 20, 70, 70], fill: 'primary', paper: { fold: 90, grain: 0 } }] }, st).svg;
  assert.match(fold, /<line/, 'a crease line');
  assert.throws(() => renderShapes({ box: [50, 50], shapes: [{ rect: [0, 0, 50, 50], paper: { lift: 99 } }] }, st), e => isStudioError(e) && /paper.lift/.test(e.message));
  assert.throws(() => renderShapes({ box: [50, 50], shapes: [{ rect: [0, 0, 50, 50], cel: { glow: 1 } }] }, st), e => isStudioError(e) && /cel.glow/.test(e.message));
});

test('the guide refuses bad cel and paper settings and names them in its summary', () => {
  assert.throws(() => validateStyle({ preset: 'anime-cel', cel: { shadow: 3 } }), /cel.shadow/);
  assert.throws(() => validateStyle({ preset: 'papercraft', paper: { color: 'white' } }), /paper.color/);
  assert.equal(validateStyle({ preset: 'clean' }).cel, undefined);
  assert.equal(validateStyle({ preset: 'clean', cel: { auto: true } }).cel.shadow, 0.26);
});

const look = { translate: [{ time: 0, x: 0, y: 0, curve: 'inOutSine' }, { time: 0.5, x: 20, y: 4, curve: 'inOutSine' }, { time: 1, x: 0, y: 0 }] };

test('a parallax layer slides its depth times as far as its leader, with the same timing', () => {
  const { animation, layered } = normalizeAnimation({ bones: { look, nose: { translate: { parallax: 'look', depth: 1.2 } }, hairBack: { translate: { parallax: 'look', depth: -0.5 } }, ear: { translate: { parallax: 'look', depth: 0.3, axes: 'x' } } } });
  const at = (bone, t, f) => valueAt(animation.bones[bone].translate, f, f === 'y' ? 1 : 0, t);
  assert.ok(Math.abs(at('nose', 0.5, 'x') - 24) < 1e-6);
  assert.ok(Math.abs(at('hairBack', 0.5, 'x') + 10) < 1e-6, 'a layer behind the turning axis moves the other way');
  assert.ok(Math.abs(at('ear', 0.5, 'y')) < 1e-9 && Math.abs(at('ear', 0.5, 'x') - 6) < 1e-6, 'axes x keeps y still');
  assert.ok(Math.abs(at('nose', 0.25, 'x') - 1.2 * at('look', 0.25, 'x')) < 1e-6, 'the leader\'s ease is kept');
  assert.equal(layered.length, 3);
  for (const key of animation.bones.nose.translate) assert.ok(key.curve === undefined || Array.isArray(key.curve), JSON.stringify(key));
});

test('a delayed layer arrives late and, in a loop, wraps around the seam', () => {
  const { animation } = normalizeAnimation({ bones: { look, fringe: { translate: { parallax: 'look', depth: 1, delay: 0.1 } } } }, { fps: 30 });
  const keys = animation.bones.fringe.translate;
  const x = t => valueAt(keys, 'x', 0, t);
  assert.ok(x(0.5) < 19.5, `still catching up at the leader's peak (${x(0.5)})`);
  assert.ok(Math.abs(x(0.6) - valueAt(look.translate, 'x', 0, 0.5)) < 1.5, 'reaches the peak about 0.1 s later');
  assert.ok(Math.abs(keys[0].x - keys[keys.length - 1].x) < 0.05, 'loops: ends where it starts');
});

test('parallax requests are checked', () => {
  const bad = (request, pattern) => assert.throws(() => normalizeAnimation({ bones: { look, a: { translate: request } } }), e => isStudioError(e) && pattern.test(e.message));
  bad({ parallax: 'missing', depth: 1 }, /no translate keys/);
  bad({ parallax: 'look' }, /depth is a number/);
  bad({ parallax: 'look', depth: 1, delay: 3 }, /delay/);
  bad({ parallax: 'look', depth: 1, axes: 'z' }, /axes/);
  bad({ parallax: 'look', depth: 1, wobble: 1 }, /not part of a parallax request/);
  assert.throws(() => normalizeAnimation({ bones: { look, a: { rotate: { parallax: 'look', depth: 1 } } } }), /only translate/);
  assert.throws(() => normalizeAnimation({ bones: { a: { translate: { parallax: 'b', depth: 1 } }, b: { translate: { parallax: 'a', depth: 1 } } } }), /circle/);
});
