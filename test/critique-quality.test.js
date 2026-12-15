// Gate for the critique's quality measures (src/art/critique-quality.js): a joint off the art or
// uncovered by its parent, and a drawing of one value, are found; the studio's own figures and a
// rig made from PNG art are not flagged.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodePng, decodePngDataUri } from '../src/render/png.js';
import { setImageDecoder } from '../src/engine/svg.js';
import { pngPartSvg } from '../src/render/png-part.js';
import { qualityFindings } from '../src/art/critique-quality.js';
import { expandParts } from '../src/art/draw-spec.js';
import { buildSvgRig } from '../src/render/svg-rig.js';
import { presetStyle } from '../src/art/style.js';

const box = (w, h, fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${fill}"/></svg>`;
const joints = doc => run(doc).filter(f => f.check === 'joints');
const run = doc => { const out = []; qualityFindings(doc, (check, level, part, message) => out.push({ check, level, part, message })); return out; };

test('a joint off the part\'s own art, or on a point its parent does not cover, is found', () => {
  const body = { name: 'body', svg: box(40, 100, '#3060c0'), at: [0, 50], size: [40, 100] };
  const good = { name: 'arm', parent: 'body', svg: box(10, 60, '#f0c0a0'), at: [15, 60], size: [10, 60], pivot: [15, 85] };
  assert.deepEqual(run({ parts: [body, good] }), []);
  // The pivot hangs in the air above the arm: it swings around a far hinge.
  const far = { ...good, pivot: [15, 110] };
  assert.match(run({ parts: [body, far] }).find(f => f.check === 'joints').message, /no art covers/);
  // The arm hangs beside the body, its shoulder end outside it: a gap opens.
  const beside = { ...good, at: [30, 60], pivot: [30, 85] };
  assert.match(run({ parts: [body, beside] }).find(f => f.check === 'joints').message, /body does not cover/);
  // A sash the body carries covers the joint: no gap shows.
  const sash = { name: 'sash', parent: 'body', svg: box(20, 30, '#a03030'), at: [30, 80], size: [20, 30] };
  assert.deepEqual(joints({ parts: [body, sash, beside] }), []);
  // A face riding on the head (turning where it turns), or an eye turning on its own centre, has no joint.
  const head = { ...body, name: 'head', pivot: [0, -30] };
  assert.deepEqual(joints({ parts: [head, { name: 'face', parent: 'head', svg: box(10, 10, '#000'), at: [50, 200], size: [10, 10], pivot: [0, -30] }]}), []);
  assert.deepEqual(joints({ parts: [head, { name: 'eye', parent: 'head', svg: box(10, 10, '#000'), at: [50, 200], size: [10, 10], pivot: [50, 200] }]}), []);
});

test('a drawing of one value is found; light and dark shapes are not', () => {
  const a = { name: 'a', svg: box(50, 50, '#808080'), at: [0, 0], size: [50, 50] };
  const b = { name: 'b', svg: box(50, 50, '#7a8a7a'), at: [60, 0], size: [50, 50] };
  assert.equal(run({ parts: [a, b] }).find(f => f.check === 'values')?.level, 'info');
  assert.equal(run({ parts: [a, { ...b, svg: box(50, 50, '#202020') }] }).filter(f => f.check === 'values').length, 0);
});

test('a picture the renderer cannot draw is not judged as empty', () => {
  const W = 30, data = new Uint8Array(W * W * 4).fill(255);
  const { svg, size } = pngPartSvg(encodePng({ width: W, height: W, data }));
  const doc = { parts: [{ name: 'torso', svg, size, at: [0, 0] }, { name: 'arm', parent: 'torso', svg, size, at: [20, 0], pivot: [8, 0] }] };
  setImageDecoder(null);
  try { assert.deepEqual(run(doc), []); } finally { setImageDecoder(decodePngDataUri); }
});

test('the studio\'s figures and a rig from PNG art pass', () => {
  const style = presetStyle('clean');
  for (const build of ['upper', 'side', 'adult', 'kid']) {
    const { parts } = expandParts([{ name: 'me', component: { component: 'figure', build }, at: [0, 0] }], style);
    const doc = buildSvgRig({ name: build, parts }).document;
    assert.deepEqual(run(doc), [], build);
  }
  const W = 30, data = new Uint8Array(W * W * 4).fill(255);
  const { svg, size } = pngPartSvg(encodePng({ width: W, height: W, data }));
  const doc = { parts: [{ name: 'torso', svg, size, at: [0, 0] }, { name: 'arm', parent: 'torso', svg, size, at: [20, 0], pivot: [8, 0] }] };
  assert.deepEqual(run(doc).filter(f => f.check === 'joints'), []);
});
