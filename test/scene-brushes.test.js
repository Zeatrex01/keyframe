// Roof tiles and paving: two paint brushes for buildings and courtyards (src/art/paint.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateStyle } from '../src/art/style.js';
import { renderShapes } from '../src/art/shapes.js';
import { rasterizeSvg } from '../src/engine/svg.js';

const style = validateStyle({ preset: 'clean', palette: { roof: '#5e5856', floor: '#8d8476' } });
const draw = shape => renderShapes({ box: [300, 200], shapes: [shape] }, style).svg;
/** The four-point polygons of an SVG (slabs and tile bodies are quads), as point lists. */
const quads = svg => [...svg.matchAll(/<polygon points="([^"]+)"/g)].map(m => m[1].split(' ').map(p => p.split(',').map(Number))).filter(q => q.length === 4);
const width = q => Math.max(...q.map(p => p[0])) - Math.min(...q.map(p => p[0]));
const midY = q => q.reduce((s, p) => s + p[1], 0) / 4;

test('tile paints round tiles in columns, lit on the side the light comes from', () => {
  const right = draw({ rect: [0, 0, 300, 200], fill: 'roof', paint: { brush: 'tile', size: 12, from: 'right' } });
  const left = draw({ rect: [0, 0, 300, 200], fill: 'roof', paint: { brush: 'tile', size: 12, from: 'left' } });
  const bodies = [...right.matchAll(/<polygon points="([^"]+)"/g)].filter(m => m[1].split(' ').length === 6);
  assert.ok(bodies.length > 200, `many tiles (${bodies.length})`);
  assert.ok(right.includes('clip-path'), 'tiles are clipped to the roof');
  // The lit flank (the polygon right after each tile body) sits on the light's side of the tile.
  const flankSide = svg => {
    const m = svg.match(/<polygon points="([^"]+)" fill="[^"]+"\/><polygon points="([^"]+)" fill="[^"]+" fill-opacity="0.7"/);
    const cx = t => { const p = t.split(' ').map(q => Number(q.split(',')[0])); return p.reduce((a, b) => a + b, 0) / p.length; };
    return Math.sign(cx(m[2]) - cx(m[1]));
  };
  assert.equal(flankSide(right), 1, 'lit from the right: the right flank is lit');
  assert.equal(flankSide(left), -1, 'lit from the left: the left flank is lit');
  assert.equal(rasterizeSvg(right, { width: 300 }).width, 300);
});

test('slab with depth narrows and shortens the slabs toward the top; without depth it does not', () => {
  const rowWidths = svg => {
    const qs = quads(svg).filter(q => width(q) > 8);
    const ys = qs.map(midY), top = Math.min(...ys), bottom = Math.max(...ys);
    const avg = list => list.reduce((s, q) => s + width(q), 0) / list.length;
    return { top: avg(qs.filter(q => midY(q) < top + 12)), bottom: avg(qs.filter(q => midY(q) > bottom - 12)) };
  };
  const deep = rowWidths(draw({ rect: [0, 0, 300, 200], fill: 'floor', paint: { brush: 'slab', size: 50, depth: 0.9 } }));
  const flat = rowWidths(draw({ rect: [0, 0, 300, 200], fill: 'floor', paint: { brush: 'slab', size: 50 } }));
  assert.ok(deep.top < deep.bottom * 0.6, `far slabs are narrower (${deep.top.toFixed(1)} vs ${deep.bottom.toFixed(1)})`);
  assert.ok(flat.top > flat.bottom * 0.8, `flat paving keeps its size (${flat.top.toFixed(1)} vs ${flat.bottom.toFixed(1)})`);
});

test('a painted roof or floor is the same every time, and a bad depth is refused', () => {
  const shape = { rect: [0, 0, 300, 200], fill: 'floor', paint: { brush: 'slab', size: 40, depth: 0.5 } };
  assert.equal(draw(shape), draw(shape));
  assert.throws(() => draw({ ...shape, paint: { brush: 'slab', depth: 2 } }), /paint.depth/);
  assert.throws(() => draw({ ...shape, paint: { brush: 'shingle' } }), /tile, slab/);
});

test('blossom paints five-petal flowers and leaves the gaps open (no fill under the clusters)', () => {
  const svg = draw({ ellipse: [150, 100, 140, 90], fill: 'roof', paint: { brush: 'blossom', size: 10 } });
  const petals = [...svg.matchAll(/<polygon points="([^"]+)"/g)].length, centres = (svg.match(/<circle /g) ?? []).length;
  assert.ok(petals > 100, `many petals (${petals})`);
  assert.equal(petals % 5, 0, 'petals come in fives');
  assert.ok(!/<ellipse(?![^>]*fill="none")/.test(svg), 'the shape itself is not laid in under the flowers');
  assert.ok(centres > petals / 5, 'every flower has a centre (plus one shaded core per cluster)');
  const img = rasterizeSvg(svg, { width: 300 });
  let open = 0;
  for (let y = 30; y < 170; y += 4) for (let x = 60; x < 240; x += 4) if (img.data[(y * 300 + x) * 4 + 3] === 0) open++;
  assert.ok(open > 20, `gaps inside the shape stay see-through (${open} samples)`);
});
