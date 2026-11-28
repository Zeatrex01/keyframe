// Paint: the third finish (next to cel and paper). A filled shape is painted the way a background
// painter works: a base laid in from warm light to cool shadow, then many small marks whose tone
// follows the light, and an edge that is never a clean geometric line. Three brushes:
//   stroke  short tapered strokes (earth, bark, cloth, rock faces, mountains)
//   leaf    foliage: the shape is a few clumps, each lit on its own (bright top, dark underside),
//           built from small almond leaves, with leaves over the edge so the silhouette is leaves
//   stone   masonry: courses of stones over dark mortar, each stone lit on its top edge
//   blossom flowering branches: loose clusters of five-petal flowers, each lit on its own, with the
//           sky showing between clusters (the shape is not filled in under them)
//   tile    a tiled roof: columns of round tiles running down the slope over darker pan tiles, each
//           lit on the light's side, with a short shadow where it overlaps the tile below
//   slab    paving: slabs over dark joints, in perspective when depth is more than 0 (rows get
//           shorter and slabs narrower toward the top, joints running to a point above the shape)
// Everything is plain polygons and a clip, so any SVG renderer (and the studio's own) draws it.
// Pure: the caller passes the seeded random source, the SVG element writer and a clip maker.

import { mix } from './style.js';

const r2 = v => Math.round(v * 100) / 100;
// Marks are many and small: one decimal is enough, and keeps a painted part's SVG small.
const r1 = v => Math.round(v * 10) / 10;
const pts = list => list.map(p => `${r1(p[0])},${r1(p[1])}`).join(' ');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** A shape's outline re-cut every `step` units with each point pushed in or out by up to `amount`,
 * so the edge wavers like a painted one. Returns polygon geometry, or the shape when it has no outline. */
export function roughen(g, outline, step, amount, rand) {
  if (!outline || !(amount > 0)) return g;
  const out = [];
  for (let i = 1; i < outline.length; i++) {
    const [ax, ay] = outline[i - 1], [bx, by] = outline[i], seg = Math.hypot(bx - ax, by - ay);
    if (seg < 1e-9) continue;
    const nx = -(by - ay) / seg, ny = (bx - ax) / seg;
    for (let d = 0; d < seg; d += step * (0.6 + rand() * 0.8)) {
      const t = d / seg, k = (rand() - 0.5) * 2 * amount;
      out.push([ax + (bx - ax) * t + nx * k, ay + (by - ay) * t + ny * k]);
    }
  }
  if (out.length < 3) return g;
  const xs = out.map(p => p[0]), ys = out.map(p => p[1]);
  return { kind: 'poly', tag: 'polygon', pts: out, attrs: { points: pts(out) }, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)] };
}

/** One brush mark centred at (x, y), `len` long, turned `a` radians, as polygon points. */
function mark(brush, x, y, len, a, rand) {
  const c = Math.cos(a), s = Math.sin(a);
  const at = (u, v) => [x + u * c - v * s, y + u * s + v * c];
  const h = len / 2;
  if (brush === 'leaf') {
    const w = len * (0.28 + rand() * 0.12);
    return [at(-h, 0), at(-h * 0.45, w * 0.95), at(h * 0.3, w * 0.8), at(h, 0), at(h * 0.3, -w * 0.8), at(-h * 0.45, -w * 0.95)];
  }
  // A tapered stroke: thin at both ends, full in the first third (the brush lands, then lifts).
  const w = len * (0.22 + rand() * 0.12);
  return [at(-h, 0), at(-h * 0.4, w / 2), at(h * 0.5, w * 0.35), at(h, 0), at(h * 0.5, -w * 0.3), at(-h * 0.4, -w / 2)];
}

/** A colour for a mark lit by `t` (-1 away from the light, +1 toward it) plus its own variation. */
function toneOf(fill, warm, cool, t, light, jitter, rand) {
  const k = t * light + (rand() - 0.5) * 2 * jitter;
  return k >= 0 ? mix(fill, warm, Math.min(0.8, k)) : mix(fill, cool, Math.min(0.8, -k));
}

/** Foliage: clumps inside the shape, each lit on its own, made of leaves; leaves over the edge. */
function foliage({ box, size, fill, warm, cool, paint, u, rand, el, outline, cx, cy, hw, hh }) {
  const [bx, by, bw, bh] = box;
  // Clumps about four leaves across, scattered over the shape (kept inside its oval).
  const cr = size * 3, want = clamp(Math.round((bw * bh) / (cr * cr * 2.4)), 3, 10), clumps = [];
  for (let tries = 0; clumps.length < want && tries < want * 20; tries++) {
    const x = bx + rand() * bw, y = by + rand() * bh;
    if (((x - cx) / hw) ** 2 + ((y - cy) / hh) ** 2 > 0.75) continue;
    clumps.push({ x, y, r: cr * (0.8 + rand() * 0.5) });
  }
  clumps.sort((p, q) => p.y - q.y);   // the higher clumps are further back
  const out = [], shade = [];
  const lightOf = (x, y, c) => {
    const global = clamp(((x - cx) / hw) * u[0] + ((y - cy) / hh) * u[1], -1, 1);
    const local = clamp(((x - c.x) / c.r) * u[0] + ((y - c.y) / c.r) * u[1], -1, 1);
    return global * 0.3 + local * 0.7;
  };
  const leaf = (x, y, len, a, t) => out.push(el('polygon', { points: pts(mark('leaf', x, y, len, a, rand)), fill: toneOf(fill, warm, cool, t, paint.light, paint.tone, rand) }));
  // Leaves over the shape's edge first (furthest back), pointing outward, so the silhouette is leaves.
  if (outline) {
    let run = 0, count = 0;
    for (let i = 1; i < outline.length && count < 100; i++) {
      const [ax, ay] = outline[i - 1], [qx, qy] = outline[i], seg = Math.hypot(qx - ax, qy - ay);
      for (; run < seg && count < 100; run += size * (0.55 + rand() * 0.45), count++) {
        const t = run / seg, x = ax + (qx - ax) * t, y = ay + (qy - ay) * t;
        const ox = (x - cx) / hw, oy = (y - cy) / hh, d = Math.hypot(ox, oy) || 1;
        leaf(x + (ox / d) * size * rand() * 0.3, y + (oy / d) * size * rand() * 0.3, size * (0.7 + rand() * 0.5), Math.atan2(oy, ox) + (rand() - 0.5) * 1.4, clamp(ox / d * u[0] + oy / d * u[1], -1, 1) * 0.6 - 0.3);
      }
      run -= seg;
    }
  }
  for (const c of clumps) {
    // A clump: a dark body (its shadow side), a ring of leaves around it so its edge is leaves, then
    // leaves massed on the lit side, darkest first, so the light side is a bright painted mass.
    shade.push(el('circle', { cx: r2(c.x), cy: r2(c.y), r: r2(c.r * 1.05), fill: mix(fill, cool, 0.45), 'fill-opacity': 0.55 }));
    out.push(el('circle', { cx: r2(c.x), cy: r2(c.y), r: r2(c.r * 0.92), fill: toneOf(fill, warm, cool, -0.55, paint.light, paint.tone * 0.5, rand) }));
    const ring = Math.round((2 * Math.PI * c.r) / (size * 0.75));
    for (let k = 0; k < ring; k++) {
      const a = (k / ring) * Math.PI * 2 + rand() * 0.2, d = c.r * (0.88 + rand() * 0.16);
      leaf(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, size * (0.7 + rand() * 0.5), a + (rand() - 0.5) * 1.2, lightOf(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, c));
    }
    const n = Math.round(clamp(paint.density, 0.05, 1) * 42 * (c.r / cr) ** 2), leaves = [];
    for (let tries = 0; leaves.length < n && tries < n * 4; tries++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * c.r * 0.9;
      const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      const t = lightOf(x, y, c);
      if (rand() > 0.3 + 0.7 * (t + 1) / 2) continue;   // leaves crowd toward the light
      leaves.push({ x, y, t, len: size * (0.8 + rand() * 0.6), a: rand() * Math.PI * 2 });
    }
    leaves.sort((p, q) => p.t - q.t);
    for (const m of leaves) leaf(m.x, m.y, m.len, m.a, m.t);
  }
  return { shade: shade.join(''), leaves: out.join('') };
}

/** Masonry: courses of stones over dark mortar; each stone has its own tone, a lit top edge and a
 * shaded bottom edge, and the whole wall is lit from the light's side. */
function masonry({ box, size, fill, warm, cool, paint, u, rand, el, cx, cy, hw, hh }) {
  const [bx, by, bw, bh] = box;
  const out = [el('rect', { x: bx, y: by, width: bw, height: bh, fill: mix(fill, cool, 0.55), 'fill-opacity': 0.85 })];
  const rowH = size * 0.78, gap = Math.max(1, size * 0.09);
  let row = 0, count = 0;
  for (let y = by; y < by + bh && count < 260; y += rowH, row++) {
    for (let x = bx - (row % 2 ? size * 0.5 : size * (0.1 + rand() * 0.3)); x < bx + bw && count < 260; count++) {
      const w = size * (0.8 + rand() * 0.8), h = rowH - gap, j = () => (rand() - 0.5) * gap * 1.4;
      const x0 = x + gap / 2, y0 = y + gap / 2, x1 = x + w - gap / 2, y1 = y0 + h;
      const quad = [[x0 + j(), y0 + j()], [x1 + j(), y0 + j()], [x1 + j(), y1 + j()], [x0 + j(), y1 + j()]];
      const t = clamp(((x + w / 2 - cx) / hw) * u[0] + ((y + h / 2 - cy) / hh) * u[1], -1, 1);
      const body = toneOf(fill, warm, cool, t, paint.light, paint.tone, rand);
      out.push(el('polygon', { points: pts(quad), fill: body }));
      // The lit top edge and the shaded underside of the stone (light from above).
      const lip = Math.max(0.8, h * 0.2);
      out.push(el('polygon', { points: pts([quad[0], quad[1], [quad[1][0], quad[1][1] + lip], [quad[0][0], quad[0][1] + lip]]), fill: mix(body, warm, 0.35), 'fill-opacity': 0.8 }));
      out.push(el('polygon', { points: pts([[quad[3][0], quad[3][1] - lip], [quad[2][0], quad[2][1] - lip], quad[2], quad[3]]), fill: mix(body, cool, 0.35), 'fill-opacity': 0.8 }));
      x += w;
    }
  }
  return out.join('');
}

/** Blossom: loose clusters of small five-petal flowers inside the shape; nothing is laid under the
 * clusters, so what is behind shows between them. Each cluster has a faint shaded core, and its
 * flowers crowd and brighten toward the light. */
function blossom({ box, size, fill, warm, cool, paint, u, rand, el, cx, cy, hw, hh }) {
  const [bx, by, bw, bh] = box;
  const cr = size * 2.6, want = clamp(Math.round((bw * bh) / (cr * cr * 2.2)), 2, 12), clumps = [];
  for (let tries = 0; clumps.length < want && tries < want * 20; tries++) {
    const x = bx + rand() * bw, y = by + rand() * bh;
    if (((x - cx) / hw) ** 2 + ((y - cy) / hh) ** 2 > 0.8) continue;
    clumps.push({ x, y, r: cr * (0.7 + rand() * 0.5) });
  }
  clumps.sort((p, q) => p.y - q.y);
  const out = [];
  for (const c of clumps) {
    out.push(el('circle', { cx: r2(c.x), cy: r2(c.y), r: r2(c.r * 0.6), fill: mix(fill, cool, 0.5), 'fill-opacity': 0.18 }));
    const n = Math.round(clamp(paint.density, 0.05, 1) * 22 * (c.r / cr) ** 2), flowers = [];
    for (let k = 0; k < n; k++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * c.r;
      const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      const global = clamp(((x - cx) / hw) * u[0] + ((y - cy) / hh) * u[1], -1, 1);
      const local = clamp(((x - c.x) / c.r) * u[0] + ((y - c.y) / c.r) * u[1], -1, 1);
      flowers.push({ x, y, t: global * 0.3 + local * 0.7, r: size * (0.4 + rand() * 0.25), turn: rand() * Math.PI });
    }
    flowers.sort((p, q) => p.t - q.t);
    for (const f of flowers) {
      const body = toneOf(fill, warm, cool, f.t, paint.light, paint.tone, rand);
      for (let p = 0; p < 5; p++) {
        const a = f.turn + p * Math.PI * 2 / 5;
        out.push(el('polygon', { points: pts(mark('leaf', f.x + Math.cos(a) * f.r * 0.55, f.y + Math.sin(a) * f.r * 0.55, f.r * 1.1, a, rand)), fill: body }));
      }
      out.push(el('circle', { cx: r1(f.x), cy: r1(f.y), r: r1(Math.max(0.5, f.r * 0.2)), fill: mix(fill, cool, 0.55) }));
    }
  }
  return out.join('');
}

/** A tiled roof: columns of round (barrel) tiles over the darker pan tiles between them. Each barrel
 * is lit on the light's side and casts a short shadow on the tile below where it overlaps it; the
 * courses line up across the roof, and every tile has its own tone. */
function roofTiles({ box, size, fill, warm, cool, paint, u, rand, el, cx, cy, hw, hh }) {
  const [bx, by, bw, bh] = box;
  const out = [el('rect', { x: bx, y: by, width: bw, height: bh, fill: mix(fill, cool, 0.35) })];
  const colW = size, tileH = size * 1.25, barrel = colW * 0.62;
  const side = u[0] >= 0 ? 1 : -1;   // which flank of a barrel faces the light
  let count = 0;
  for (let x = bx - rand() * colW; x < bx + bw && count < 1600; x += colW) {
    const x0 = x + (colW - barrel) / 2, x1 = x0 + barrel, w = x1 - x0;
    for (let y = by; y < by + bh && count < 1600; y += tileH, count++) {
      const t = clamp(((x + colW / 2 - cx) / hw) * u[0] + ((y + tileH / 2 - cy) / hh) * u[1], -1, 1);
      const body = toneOf(fill, warm, cool, t, paint.light, paint.tone, rand);
      const y1 = y + tileH, lip = w * 0.22;
      // The barrel, its lit flank, its shaded flank, then its shadow on the course below.
      out.push(el('polygon', { points: pts([[x0, y], [x1, y], [x1, y1 - lip], [x1 - lip, y1], [x0 + lip, y1], [x0, y1 - lip]]), fill: body }));
      const a = side > 0 ? x1 - w * 0.42 : x0 + w * 0.12, b = a + w * 0.3;
      out.push(el('polygon', { points: pts([[a, y], [b, y], [b, y1 - lip], [a, y1 - lip * 0.6]]), fill: mix(body, warm, 0.5), 'fill-opacity': 0.7 }));
      const c = side > 0 ? x0 : x1 - w * 0.28;
      out.push(el('polygon', { points: pts([[c, y], [c + w * 0.28, y], [c + w * 0.28, y1 - lip * 0.4], [c, y1 - lip]]), fill: mix(body, cool, 0.45), 'fill-opacity': 0.65 }));
      out.push(el('polygon', { points: pts([[x0 + lip, y1], [x1 - lip, y1], [x1 + w * 0.12, y1 + tileH * 0.16], [x0 + w * 0.1, y1 + tileH * 0.16]]), fill: mix(fill, cool, 0.7), 'fill-opacity': 0.5 }));
    }
  }
  return out.join('');
}

/** Paving: slabs over dark joints. depth 0 lays them flat on; depth 1 is a floor seen at a low angle:
 * rows shorten toward the top and the joints run toward a point above the shape's middle. */
function paving({ box, size, fill, warm, cool, paint, u, rand, el, cx, cy, hw, hh }) {
  const [bx, by, bw, bh] = box;
  const out = [el('rect', { x: bx, y: by, width: bw, height: bh, fill: mix(fill, cool, 0.45), 'fill-opacity': 0.9 })];
  const depth = clamp(paint.depth ?? 0, 0, 1), frontH = size * (depth > 0 ? 0.55 : 0.75);
  const scaleAt = y => 1 - depth * 0.78 * (by + bh - y) / bh;
  const sx = (X, s) => cx + (X - cx) * s;
  let count = 0;
  for (let y1 = by + bh, row = 0; y1 > by && count < 400; row++) {
    const s1 = scaleAt(y1), h = Math.max(1.5, frontH * s1), y0 = y1 - h, s0 = scaleAt(y0);
    const gap = Math.max(0.6, size * 0.05 * s1), shift = (row % 2 ? 0.5 : 0) + (rand() - 0.5) * 0.3;
    // The slab columns in floor units (at the front row's scale), wide enough to cover the shape.
    const reach = hw / Math.max(0.2, s0) + size;
    for (let X = cx - reach + shift * size; X < cx + reach && count < 400; count++) {
      const w = size * (0.85 + rand() * 0.5);
      const xa = X, xb = X + w;
      const quad = [[sx(xa, s0) + gap / 2, y0 + gap / 2], [sx(xb, s0) - gap / 2, y0 + gap / 2], [sx(xb, s1) - gap / 2, y1 - gap / 2], [sx(xa, s1) + gap / 2, y1 - gap / 2]];
      X += w;
      if (quad[1][0] < bx || quad[0][0] > bx + bw) continue;
      const t = clamp(((quad[0][0] + quad[2][0]) / 2 - cx) / hw * u[0] + ((y0 + y1) / 2 - cy) / hh * u[1], -1, 1);
      const body = toneOf(fill, warm, cool, t, paint.light, paint.tone, rand);
      out.push(el('polygon', { points: pts(quad), fill: body }));
      // The far edge catches the light; the near edge is in its own small shadow.
      const lip = Math.max(0.5, h * 0.12);
      out.push(el('polygon', { points: pts([quad[0], quad[1], [quad[1][0], quad[1][1] + lip], [quad[0][0], quad[0][1] + lip]]), fill: mix(body, warm, 0.3), 'fill-opacity': 0.6 }));
      out.push(el('polygon', { points: pts([[quad[3][0], quad[3][1] - lip], [quad[2][0], quad[2][1] - lip], quad[2], quad[3]]), fill: mix(body, cool, 0.3), 'fill-opacity': 0.55 }));
    }
    y1 = y0;
  }
  return out.join('');
}

/**
 * The painted body of a shape: element text to draw in place of its flat fill.
 * @param {{ g: object, box: number[], paint: object, fill: string, u: number[], rand: () => number,
 *   el: Function, clipOf: Function, outline: Array|null }} o
 *   u: unit vector toward the light (SVG space); outline: the shape's outline as one polyline
 */
export function paintedBody({ g, box, paint, fill, u, rand, el, clipOf, outline }) {
  const [bx, by, bw, bh] = box;
  const cx = bx + bw / 2, cy = by + bh / 2, hw = Math.max(1, bw / 2), hh = Math.max(1, bh / 2);
  const { warm, cool } = paint;
  const size = Math.max(1.5, paint.size);
  const ctx = { box, size, fill, warm, cool, paint, u, rand, el, outline, cx, cy, hw, hh };
  // Blossom lays nothing under its clusters: what is behind the branch shows between them.
  if (paint.brush === 'blossom') return blossom(ctx);
  // The base: foliage starts from its shadow (the gaps between clumps are dark); other brushes from the fill.
  const out = [el(g.tag, { ...g.attrs, fill: paint.brush === 'leaf' ? mix(fill, cool, 0.4) : mix(fill, warm, paint.light * 0.25) })];
  // The base: the fill laid in, then a soft wash of shadow over the far half (two stacked passes).
  const inside = [];
  for (const k of [0.35, 0.7]) {
    inside.push(el(g.tag, { ...g.attrs, fill: mix(fill, cool, paint.light * 0.9), 'fill-opacity': 0.22, transform: `translate(${r2(-u[0] * hw * k)} ${r2(-u[1] * hh * k)})` }));
  }
  const clip = () => clipOf(el(g.tag, { ...g.attrs }));
  if (paint.brush === 'stone' || paint.brush === 'tile' || paint.brush === 'slab') {
    // Stone lays its courses over the wash; tiles and slabs take the wash over them, so the far half
    // of a roof or a floor falls into shadow as one piece.
    const layers = paint.brush === 'stone' ? inside.join('') + masonry(ctx) : (paint.brush === 'tile' ? roofTiles(ctx) : paving(ctx)) + inside.join('');
    out.push(`<g clip-path="${clip()}">${layers}</g>`);
    return out.join('');
  }
  if (paint.brush === 'leaf') {
    const { shade, leaves } = foliage(ctx);
    out.push(`<g clip-path="${clip()}">${inside.join('')}${shade}</g>`, leaves);
    return out.join('');
  }
  // Strokes: more of them on a bigger shape, laid top to bottom so lower marks sit on top.
  const count = Math.min(300, Math.round((bw * bh) / (size * size) * paint.density * 1.2));
  const marks = Array.from({ length: count }, () => ({ x: bx + rand() * bw, y: by + rand() * bh, a: -0.35 + (rand() - 0.5) * 0.7, len: size * (0.7 + rand() * 0.7) }))
    .sort((p, q) => p.y - q.y);
  for (const m of marks) {
    const t = clamp(((m.x - cx) / hw) * u[0] + ((m.y - cy) / hh) * u[1], -1, 1);
    inside.push(el('polygon', { points: pts(mark('stroke', m.x, m.y, m.len, m.a, rand)), fill: toneOf(fill, warm, cool, t, paint.light, paint.tone, rand), 'fill-opacity': r2(0.55 + rand() * 0.35) }));
  }
  out.push(`<g clip-path="${clip()}">${inside.join('')}</g>`);
  return out.join('');
}
