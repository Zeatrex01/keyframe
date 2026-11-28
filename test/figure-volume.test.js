// Bold volume on the side figure (src/art/figure-volume.js): opt-in; hard cel bands from one key
// light in front and above replace the painted soft shading; the far limbs sink into the shade;
// the chin casts a shadow on the chest; a soft contact shadow sits on the ground.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { componentParts } from '../src/art/components.js';
import { renderShapes } from '../src/art/shapes.js';
import { presetStyle, validateStyle, colorOf } from '../src/art/style.js';
import { rasterizeSvg } from '../src/engine/svg.js';
import { isStudioError } from '../src/shared/errors.js';

const style = validateStyle(presetStyle('clean'));
const fighter = extra => componentParts({ component: 'figure', build: 'side', h: 300, bare: true, wear: ['shirt', 'trousers', 'boots'], skin: '#e2b088', shirt: '#f4f1ea', pants: '#2e3a5a', shoes: '#2a2226', ...extra }, style, 'f');
const luma = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return 0.3 * r + 0.59 * g + 0.11 * b; };
const named = (parts, n) => parts.find(p => p.name === n);

test('without volume the figure is drawn as before', () => {
  const parts = fighter();
  assert.ok(!named(parts, 'groundShadow') && !named(parts, 'chinShadow'));
  assert.ok(parts.every(p => p.shapes.every(s => !s.cel)));
});

test('bold: every part is cel-lit from the front and above, the soft painted shading is gone', () => {
  const plain = fighter(), bold = fighter({ volume: 'bold' });
  for (const p of bold.filter(x => !['groundShadow', 'chinShadow'].includes(x.name))) {
    const base = p.shapes[0];
    if (typeof base.fill !== 'string' || !/^#/.test(base.fill)) continue;
    assert.equal(base.cel?.from, 45, `${p.name} is lit by the key light`);
    assert.ok(base.cel.shadow > 0.3 && base.cel.deep > 0, `${p.name} has a wide shadow and a deep band`);
    assert.ok(!p.shapes.slice(1).some(s => s.stroke === false && /^#/.test(s.fill ?? '') && luma(s.fill) < luma(base.fill) - 4), `${p.name}: no painted soft shadow left`);
  }
  assert.ok(named(plain, 'shirt').shapes.length > named(bold, 'shirt').shapes.length, 'the shirt lost its painted shadows');
  // skin keeps a warm shadow, cloth a cool one
  assert.notEqual(named(bold, 'handFront').shapes[0].cel.tint, named(bold, 'shirt').shapes[0].cel.tint);
});

test('bold: the far limbs are deeper than the near ones; chin and ground shadows sit where they belong', () => {
  const bold = fighter({ volume: 'bold' }), plain = fighter();
  const gap = parts => luma(colorOf(style, named(parts, 'trouserFront').shapes[0].fill)) - luma(colorOf(style, named(parts, 'trouserBack').shapes[0].fill));
  assert.ok(gap(bold) > gap(plain) + 3, `far trouser deeper (${gap(bold).toFixed(1)} vs ${gap(plain).toFixed(1)})`);
  assert.equal(bold[0].name, 'groundShadow', 'the contact shadow is behind everything');
  assert.ok(bold[0].shapes[0].opacity > 0 && bold[0].shapes[0].opacity < 0.5);
  const chin = bold.findIndex(p => p.name === 'chinShadow');
  assert.ok(chin > bold.findIndex(p => p.name === 'shirt') && chin < bold.findIndex(p => p.name === 'head'), 'over the shirt, under the head');
  const none = fighter({ volume: { ground: 0, chin: false, far: 0 } });
  assert.ok(!named(none, 'groundShadow') && !named(none, 'chinShadow'));
});

test('bold: drawn, the side away from the light is darker', () => {
  const thigh = named(fighter({ volume: 'bold' }), 'thighFront');
  const img = rasterizeSvg(renderShapes({ box: thigh.box, shapes: thigh.shapes }, style).svg, { scale: 4 });
  const at = (fx, fy) => { const x = Math.round(fx * img.width), y = Math.round(fy * img.height), o = (y * img.width + x) * 4; return 0.3 * img.data[o] + 0.59 * img.data[o + 1] + 0.11 * img.data[o + 2]; };
  // the light comes from the front (+x) and above: the back-lower side is in shadow
  assert.ok(at(0.2, 0.6) < at(0.75, 0.3) - 10, `back ${at(0.2, 0.6).toFixed(0)} vs front ${at(0.75, 0.3).toFixed(0)}`);
});

test('volume settings are checked', () => {
  for (const bad of [{ shadow: 2 }, { tint: 'violet' }, 'soft', { from: 'top' }]) {
    assert.throws(() => fighter({ volume: bad }), e => isStudioError(e) && e.code === 'bad-argument', JSON.stringify(bad));
  }
});
