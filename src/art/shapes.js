// Parametric drawing: a part described as a few short shapes that use the style guide by name,
// turned into one clean SVG. An AI writes
//
//   { box: [220, 80], shapes: [{ rect: [0, 0, 220, 80], r: 'pill', fill: 'primary', shine: true },
//                             { text: 'PLAY', at: [110, 54], size: 'md' }] }
//
// instead of the SVG itself: a tenth of the tokens, and every part follows the same palette,
// stroke weights, radii and light. Shapes: rect, circle, ellipse, path, poly, line, star, text
// (the built-in stroke font) and icon (the glyph family). Paint: fill and stroke by role
// ("primary", "primary-20", "#rrggbb", "none"), sw (thin, regular, bold or a number), dash ([on, off]
// lengths, a dashed outline), and the
// light of the guide: shade (top-lit gradient), shine (a highlight), shadow (a drop shadow).
// Two finishes change how a filled shape is painted: cel (anime colouring: hard bands of shadow,
// highlight and rim light cut from the shape itself by the light's direction, painted inside a clip
// of the shape) and paper (a piece of cut paper: a soft lifted shadow, a die-cut border, fibre
// grain, scissor facets and creases); a third, paint (src/art/paint.js), paints the shape with brush
// marks the way a background painter does. Each comes from the guide (cel, paper, paint) or the shape.
// blur (a softness in the part's units) makes a shape soft: haze, a light shaft, a glow, or
// something out of focus in front of the action.
// Pure and isomorphic.

import { StudioError } from '../shared/errors.js';
import { colorOf, weightOf, radiusOf, lighten, darken, mix, multiply, CEL_DEFAULTS, PAPER_DEFAULTS, PAINT_DEFAULTS, finishProblems } from './style.js';
import { paintedBody, roughen } from './paint.js';
import { pathPoints } from '../engine/svg.js';
import { layoutText, strokesPath } from './font.js';
import { GLYPHS, GLYPH_NAMES } from './glyphs.js';

export const SHAPE_KINDS = Object.freeze(['rect', 'circle', 'ellipse', 'path', 'poly', 'line', 'star', 'text', 'icon']);
const r2 = v => Math.round(v * 100) / 100;
/** How much darker than its fill a tinted outline is. */
const TINT = 0.25;
const esc = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const nums = (v, n, label) => {
  if (!Array.isArray(v) || v.length !== n || !v.every(Number.isFinite)) throw new StudioError('bad-argument', `${label} is ${n} numbers.`, { value: v });
  return v;
};

/** The geometry of a shape as SVG element text (without paint), and its box. */
function geometry(s, style, where) {
  const kind = SHAPE_KINDS.find(k => s[k] !== undefined);
  if (!kind) throw new StudioError('bad-argument', `${where} names no shape: one of ${SHAPE_KINDS.join(', ')}.`, { shape: s });
  if (kind === 'rect') {
    const [x, y, w, h] = nums(s.rect, 4, `${where}.rect [x, y, w, h]`);
    const r = Math.min(radiusOf(style, s.r), w / 2, h / 2);
    return { kind, tag: 'rect', attrs: { x, y, width: w, height: h, ...(r > 0 ? { rx: r2(r) } : {}) }, box: [x, y, w, h], r };
  }
  if (kind === 'circle') { const [cx, cy, r] = nums(s.circle, 3, `${where}.circle [cx, cy, r]`); return { kind, tag: 'circle', attrs: { cx, cy, r }, box: [cx - r, cy - r, 2 * r, 2 * r] }; }
  if (kind === 'ellipse') { const [cx, cy, rx, ry] = nums(s.ellipse, 4, `${where}.ellipse [cx, cy, rx, ry]`); return { kind, tag: 'ellipse', attrs: { cx, cy, rx, ry }, box: [cx - rx, cy - ry, 2 * rx, 2 * ry] }; }
  if (kind === 'line') { const [x1, y1, x2, y2] = nums(s.line, 4, `${where}.line [x1, y1, x2, y2]`); return { kind, tag: 'line', attrs: { x1, y1, x2, y2 }, box: [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)] }; }
  if (kind === 'path') {
    if (typeof s.path !== 'string' || !/^[\sMmLlHhVvCcSsQqTtAaZz0-9.,eE+-]+$/.test(s.path)) throw new StudioError('bad-argument', `${where}.path is SVG path data.`, { path: s.path });
    return { kind, tag: 'path', attrs: { d: s.path }, box: s.bbox ?? null };
  }
  if (kind === 'poly' || kind === 'star') {
    let pts;
    if (kind === 'star') {
      const [cx, cy, r] = nums(s.star, 3, `${where}.star [cx, cy, r]`);
      const n = Math.max(3, Math.min(16, Math.round(s.points ?? 5))), inner = r * (s.inner ?? 0.46);
      pts = Array.from({ length: n * 2 }, (_, i) => { const a = (-90 + i * 180 / n) * Math.PI / 180, rr = i % 2 ? inner : r; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
    } else {
      const flat = Array.isArray(s.poly?.[0]) ? s.poly.flat() : s.poly;
      if (!Array.isArray(flat) || flat.length < 6 || flat.length % 2 || !flat.every(Number.isFinite)) throw new StudioError('bad-argument', `${where}.poly is three or more [x, y] points.`, { poly: s.poly });
      pts = []; for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
    }
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return { kind, tag: 'polygon', pts, attrs: { points: pts.map(p => p.map(r2).join(',')).join(' ') }, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)] };
  }
  return { kind };
}

/** A shape's outline as polylines, for a dashed stroke; null for a shape that has none here (a path). */
function outlineOf(g) {
  const oval = (cx, cy, rx, ry, a0 = 0, a1 = 2 * Math.PI, n = 72) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + (a1 - a0) * i / n;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
  if (g.kind === 'line') return [[[g.attrs.x1, g.attrs.y1], [g.attrs.x2, g.attrs.y2]]];
  if (g.kind === 'circle') return [oval(g.attrs.cx, g.attrs.cy, g.attrs.r, g.attrs.r)];
  if (g.kind === 'ellipse') return [oval(g.attrs.cx, g.attrs.cy, g.attrs.rx, g.attrs.ry)];
  if (g.kind === 'poly' || g.kind === 'star') return [[...g.pts, g.pts[0]]];
  if (g.kind === 'rect') {
    const [x, y, w, h] = g.box, r = g.r ?? 0, q = Math.PI / 2;
    if (!(r > 0)) return [[[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]];
    // Clockwise from the top left, each corner a quarter of an ellipse.
    const pts = [...oval(x + w - r, y + r, r, r, -q, 0, 8), ...oval(x + w - r, y + h - r, r, r, 0, q, 8),
      ...oval(x + r, y + h - r, r, r, q, 2 * q, 8), ...oval(x + r, y + r, r, r, 2 * q, 3 * q, 8)];
    return [[...pts, pts[0]]];
  }
  return null;
}

/** Unit vector pointing toward the light, in SVG space (y down). */
function towardLight(from) {
  const named = { top: 90, 'top-left': 127, 'top-right': 53, left: 180, right: 0 };
  const deg = typeof from === 'number' ? from : named[from] ?? 90, a = deg * Math.PI / 180;
  return [Math.cos(a), -Math.sin(a)];
}

/** A small seeded random generator (mulberry32), so a drawing is the same every time. */
function seeded(seed) {
  let t = seed >>> 0;
  return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}

/** The box of a shape, measured from its path when it has none. */
function boxOfGeometry(g) {
  if (g.box) return g.box;
  if (g.kind !== 'path') return null;
  const pts = pathPoints(g.attrs.d, 8).flatMap(sub => sub.points);
  if (!pts.length) return null;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

/** A finish (cel or paper) for one shape: the guide's settings under the shape's own, or null. */
function finishOf(key, asked, style, where) {
  const guide = style[key], defaults = key === 'cel' ? CEL_DEFAULTS : key === 'paint' ? PAINT_DEFAULTS : PAPER_DEFAULTS;
  if (asked === false || (asked === undefined && !guide?.auto)) return null;
  if (asked !== undefined && asked !== true && (typeof asked !== 'object' || Array.isArray(asked))) throw new StudioError('bad-argument', `${where}.${key} is true, false or an object of ${key} settings.`, { [key]: asked });
  const o = { ...defaults, ...(guide ?? {}), ...(typeof asked === 'object' ? asked : {}) };
  const problems = finishProblems(key, o);
  if (problems.length) throw new StudioError('bad-argument', `${where}: ${problems.join(' ')}`, { problems });
  return o;
}

/** A shape's outline cut into straight scissor facets about `len` long, each corner nudged a little. */
function facets(g, len, rand) {
  const line = outlineOf(g)?.[0];
  if (!line) return g;
  const pts = [], corners = g.kind === 'poly' || g.kind === 'star';
  let next = 0, run = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], seg = Math.hypot(bx - ax, by - ay);
    if (corners) { pts.push([ax, ay]); next = run + len * (0.7 + rand() * 0.6); }
    while (next < run + seg) { const t = (next - run) / seg; pts.push([ax + (bx - ax) * t, ay + (by - ay) * t]); next += len * (0.7 + rand() * 0.6); }
    run += seg;
  }
  if (pts.length < 3) return g;
  const jitter = len * 0.08;
  const moved = pts.map(([x, y]) => [x + (rand() - 0.5) * 2 * jitter, y + (rand() - 0.5) * 2 * jitter]);
  const xs = moved.map(p => p[0]), ys = moved.map(p => p[1]);
  return { kind: 'poly', tag: 'polygon', pts: moved, attrs: { points: moved.map(p => p.map(r2).join(',')).join(' ') }, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)] };
}

/**
 * Polylines cut into dashes [on, off] along their length, as SVG path data.
 * @param {number[][][]} lines
 * @param {number[]} dash
 */
function dashPath(lines, [on, off]) {
  let d = '';
  for (const line of lines) {
    let drawing = true, left = on, down = false;
    for (let i = 1; i < line.length; i++) {
      let [ax, ay] = line[i - 1];
      const [bx, by] = line[i];
      let seg = Math.hypot(bx - ax, by - ay);
      while (seg > 1e-9) {
        if (drawing && !down) { d += `M${r2(ax)} ${r2(ay)}`; down = true; }
        const step = Math.min(left, seg), k = step / seg;
        ax += (bx - ax) * k; ay += (by - ay) * k; seg -= step; left -= step;
        if (drawing) d += `L${r2(ax)} ${r2(ay)}`;
        if (left <= 1e-9) { drawing = !drawing; left = drawing ? on : off; down = false; }
      }
    }
  }
  return d;
}

const fail = (where, message) => { throw new StudioError('bad-argument', `${where}: ${message}`, { where }); };

/**
 * A filled shape with its finish: paper underneath (lifted shadow, die-cut border), then the body
 * (flat, or cel bands clipped to the shape), then grain and creases clipped to it, then the outline.
 * @returns {string} SVG element text
 */
function finishedShape({ s, g, box, cel, paper, paint, style, rand, fill, sw, ink, tinted, opacity, el, newId, defs }) {
  const out = [];
  const [bx, by, bw, bh] = box, small = Math.max(1, Math.min(bw, bh));
  const u = towardLight((cel ?? paper ?? paint)?.from ?? style.light.from);
  const shift = (k, extra = {}) => el(g.tag, { ...g.attrs, ...extra, transform: `translate(${r2(u[0] * k)} ${r2(u[1] * k)})` });
  const clipOf = (inner) => { const id = newId(); defs.push(`<clipPath id="${id}">${inner}</clipPath>`); return `url(#${id})`; };
  const shapeClip = () => clipOf(el(g.tag, { ...g.attrs }));
  const edge = paper?.edge ?? 0;
  if (paper && paper.lift > 0 && paper.liftAlpha > 0) {
    // The piece lifted off the one under it: three soft copies, away from the light, widening.
    for (const k of [1, 0.66, 0.33]) {
      const a = r2(paper.liftAlpha / 3);
      out.push(el(g.tag, { ...g.attrs, fill: ink, 'fill-opacity': a, stroke: ink, 'stroke-opacity': a, 'stroke-width': r2(edge * 2 + paper.lift * k * 0.9), 'stroke-linejoin': 'round',
        transform: `translate(${r2(-u[0] * paper.lift * (0.5 + k * 0.5))} ${r2(-u[1] * paper.lift * (0.5 + k * 0.5))})` }));
    }
  }
  if (edge > 0) out.push(el(g.tag, { ...g.attrs, fill: paper.color, stroke: paper.color, 'stroke-width': r2(edge * 2), 'stroke-linejoin': 'round' }));
  if (paint) out.push(paintedBody({ g, box, paint, fill, u, rand, el, clipOf, outline: outlineOf(g)?.[0] ?? null }));
  else if (cel) {
    // Bands from the dark edge inward: rim light, deep shadow, shadow; then the lit fill, then the
    // highlight on the lit edge. Each band is the shape moved toward the light, inside the shape.
    const shadowTone = multiply(fill, mix('#ffffff', cel.tint, cel.strength));
    const bands = [];
    const shadow = cel.shadow * small;
    if (cel.rim > 0) bands.push({ to: cel.rim * small, color: mix(fill, '#ffffff', 0.4) });
    if (cel.deep > 0) bands.push({ to: Math.max(cel.rim * small + 0.5, shadow * cel.deep), color: multiply(shadowTone, mix('#ffffff', cel.tint, cel.strength * 0.8)) });
    if (shadow > 0) bands.push({ to: Math.max(shadow, (bands[bands.length - 1]?.to ?? 0) + 0.5), color: shadowTone });
    const first = bands.length ? bands[0].color : fill;
    out.push(el(g.tag, { ...g.attrs, fill: first }));
    const inside = [];
    bands.forEach((b, k) => inside.push(shift(b.to, { fill: bands[k + 1]?.color ?? fill })));
    if (cel.highlight > 0) {
      const lit = bands.length ? clipOf(shift(bands[bands.length - 1].to)) : null;
      const hl = [el(g.tag, { ...g.attrs, fill: mix(fill, '#fffaf0', 0.5) }), shift(-cel.highlight * small, { fill })];
      inside.push(lit ? `<g clip-path="${lit}">${hl.join('')}</g>` : hl.join(''));
    }
    if (inside.length) out.push(`<g clip-path="${shapeClip()}">${inside.join('')}</g>`);
  } else out.push(el(g.tag, { ...g.attrs, fill }));
  if (paper && (paper.grain > 0 || paper.fold !== null)) {
    const inside = [];
    if (paper.grain > 0) {
      // Paper fibre: a fixed scatter of faint light and dark specks, more on a bigger piece.
      const count = Math.min(140, Math.round(bw * bh / 70 * paper.grain));
      for (let n = 0; n < count; n++) {
        const light = rand() < 0.5;
        inside.push(el('circle', { cx: bx + rand() * bw, cy: by + rand() * bh, r: r2(0.3 + rand() * 0.6), fill: light ? '#ffffff' : darken(fill, 0.35), 'fill-opacity': r2(0.08 + rand() * 0.1) }));
      }
    }
    const folds = paper.fold === null ? [] : Array.isArray(paper.fold) ? paper.fold : [paper.fold];
    const cx = bx + bw / 2, cy = by + bh / 2, far = (bw + bh) * 2;
    for (const deg of folds) {
      // A crease through the middle: the side turned from the light a little darker, a pale ridge.
      const a = deg * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), nx = -dy, ny = dx;
      const away = nx * u[0] + ny * u[1] > 0 ? -1 : 1;
      const quad = [[cx - dx * far, cy - dy * far], [cx + dx * far, cy + dy * far], [cx + dx * far + nx * far * away, cy + dy * far + ny * far * away], [cx - dx * far + nx * far * away, cy - dy * far + ny * far * away]];
      inside.push(el('polygon', { points: quad.map(p => p.map(r2).join(',')).join(' '), fill: '#000000', 'fill-opacity': 0.09 }));
      inside.push(el('line', { x1: cx - dx * far, y1: cy - dy * far, x2: cx + dx * far, y2: cy + dy * far, stroke: '#ffffff', 'stroke-opacity': 0.35, 'stroke-width': r2(Math.max(0.6, small * 0.012)) }));
    }
    if (inside.length) out.push(`<g clip-path="${shapeClip()}">${inside.join('')}</g>`);
  }
  // The outline last, over the bands, as the line art of the shape.
  const strokeColor = s.stroke === false ? 'none' : s.stroke !== undefined ? colorOf(style, s.stroke)
    : tinted ? darken(fill, TINT) : colorOf(style, style.stroke.color === 'none' ? 'none' : style.stroke.color);
  if (strokeColor !== 'none' && sw > 0) out.push(el(g.tag, { ...g.attrs, fill: 'none', stroke: strokeColor, 'stroke-width': sw, 'stroke-linejoin': 'round', ...(g.kind === 'path' ? { 'stroke-linecap': 'round' } : {}) }));
  return `<g${opacity !== undefined ? ` opacity="${opacity}"` : ''}>${out.join('')}</g>`;
}

/**
 * One part's shapes as an SVG document.
 * @param {{ box: number[], shapes: object[], bleed?: boolean }} spec  box: [w, h] of the part's drawing space; bleed: the picture reaches past the box by what its outlines, shadows and overhanging shapes add
 * @param {object} style  a validated style guide
 * @returns {{ svg: string, missing: string[], texts: object[] }}  texts: each text's size (and the size asked
 *   for, when it was set smaller to fit), its ink box and the frame it sits in, in the part's units
 */
export function renderShapes(spec, style) {
  const [W, H] = nums(spec?.box, 2, 'box [w, h]');
  if (!(W > 0 && H > 0)) throw new StudioError('bad-argument', 'box must be positive.', { box: spec.box });
  if (!Array.isArray(spec.shapes) || !spec.shapes.length || spec.shapes.length > 80) throw new StudioError('bad-argument', 'shapes is a list of 1-80 shapes.', {});
  const defs = [], body = [], missing = [], texts = [], frames = [];
  let gid = 0;
  const lightDx = style.light.from === 'top-left' ? 0.5 : style.light.from === 'top-right' ? -0.5 : 0;
  const gradient = (top, bottom) => {
    const id = `g${++gid}`;
    defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`);
    return `url(#${id})`;
  };
  const el = (tag, attrs) => `<${tag}${Object.entries(attrs).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => ` ${k}="${esc(typeof v === 'number' ? r2(v) : v)}"`).join('')}/>`;
  spec.shapes.forEach((s, i) => {
    const start = body.length;
    drawShape(s, i);
    if (s?.blur === undefined || s.blur === 0) return;
    // Soft: everything this shape drew, blurred together (haze, light, out-of-focus depth).
    if (!(typeof s.blur === 'number' && s.blur > 0 && s.blur <= Math.max(W, H))) fail(`shapes[${i}]`, 'blur is a softness in the part\'s units, more than 0.');
    const id = `f${++gid}`;
    defs.push(`<filter id="${id}"><feGaussianBlur stdDeviation="${r2(s.blur)}"/></filter>`);
    body.splice(start, body.length - start, `<g filter="url(#${id})">${body.slice(start).join('')}</g>`);
  });
  function drawShape(s, i) {
    const where = `shapes[${i}]`;
    if (!s || typeof s !== 'object') throw new StudioError('bad-argument', `${where} is not a shape.`, {});
    const g = geometry(s, style, where);
    const opacity = s.opacity !== undefined ? Math.max(0, Math.min(1, Number(s.opacity))) : undefined;
    const tinted = style.stroke.color === 'tint';
    const ink = colorOf(style, style.stroke.color === 'none' || tinted ? 'ink' : style.stroke.color);
    const sw = weightOf(style, s.sw ?? 'regular');

    if (g.kind === 'text') {
      const size = typeof s.size === 'number' ? s.size : style.type.size[s.size ?? 'md'];
      if (!(size > 0)) throw new StudioError('bad-argument', `${where}.size is sm, md, lg or a number.`, { size: s.size });
      const [x, y] = nums(s.at, 2, `${where}.at [x, y] (baseline)`);
      const align = s.align ?? 'middle';
      const outline = s.outline ?? style.type.outline;
      const strokeOf = k => k * (style.type.weight === 'bold' ? 0.2 : 0.13) * (s.weight === 'thin' ? 0.7 : 1);
      const outlineOf = k => (outline ? Math.max(strokeOf(k) * 0.55, style.stroke.regular * 0.6) : 0);
      const lay = k => layoutText(s.text, { size: k, upper: style.type.case === 'upper', align, x, y });
      // The frame the text sits in: the last filled shape drawn under its middle, else the part's box.
      const mid = [x, y - size / 2];
      const frame = [...frames].reverse().find(f => mid[0] >= f[0] && mid[0] <= f[2] && mid[1] >= f[1] && mid[1] <= f[3]) ?? [0, 0, W, H];
      // Text never spills out of its frame: it is set smaller until its ink fits, with a margin.
      let laid = lay(size), k = size;
      const room = kk => {
        const pad = Math.max(kk * 0.25, style.stroke.thin);
        return align === 'middle' ? 2 * Math.min(x - frame[0], frame[2] - x) - 2 * pad : align === 'end' ? x - frame[0] - pad : frame[2] - x - pad;
      };
      const inkWidth = (l, kk) => l.bounds[2] - l.bounds[0] + strokeOf(kk) + 2 * outlineOf(kk);
      for (let i = 0; i < 4 && s.fit !== false && laid.strokes.length && inkWidth(laid, k) > room(k) && room(k) > 0; i++) {
        k = Math.max(size * 0.3, k * room(k) / inkWidth(laid, k) * 0.99);
        laid = lay(k);
      }
      missing.push(...laid.missing);
      const d = strokesPath(laid.strokes);
      if (!d) return;
      const w = strokeOf(k);
      const half = w / 2 + outlineOf(k);
      texts.push({ text: String(s.text), align, size: r2(k), asked: r2(size),
        ink: [laid.bounds[0] - half, laid.bounds[1] - half, laid.bounds[2] + half, laid.bounds[3] + half].map(r2), frame: frame.map(r2), box: [W, H] });
      const color = colorOf(style, s.color ?? s.fill ?? 'text');   // fill is the text's colour too, as on every other shape
      const line = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity };
      if (outline) {
        const ow = outlineOf(k);
        if (style.light.shadow > 0) body.push(el('path', { d, ...line, stroke: ink, 'stroke-width': w + ow * 2, transform: `translate(${r2(lightDx * k * 0.12)} ${r2(k * 0.12)})` }));
        body.push(el('path', { d, ...line, stroke: ink, 'stroke-width': w + ow * 2 }));
      }
      body.push(el('path', { d, ...line, stroke: color, 'stroke-width': w }));
      return;
    }

    if (g.kind === 'icon') {
      const glyph = GLYPHS[s.icon];
      if (!glyph) throw new StudioError('bad-argument', `${where}.icon "${s.icon}" is not in the icon family: ${GLYPH_NAMES.join(', ')}.`, { icon: s.icon });
      const [x, y, size] = nums(s.box ?? [0, 0, Math.min(W, H)], 3, `${where}.box [x, y, size]`);
      const k = size / 64, t = `translate(${r2(x)} ${r2(y)}) scale(${r2(k * 1000) / 1000})`;
      const fill = colorOf(style, s.fill ?? 'accent');
      const holes = (glyph.details ?? []).filter(d => d.tone === 'hole').map(d => d.d).join('');
      const d = glyph.body + holes;
      // A small icon keeps a thinner outline, so the outline never swallows the glyph.
      const iconSw = s.sw === undefined && size < 48 ? Math.min(sw, style.stroke.thin) : sw;
      const strokeW = (s.stroke === false || style.stroke.color === 'none' ? 0 : iconSw) / k;
      const paint = s.shade ?? style.light.shade > 0 ? gradient(lighten(fill, style.light.shade * 0.5), darken(fill, style.light.shade * 0.6)) : fill;
      const parts = [];
      if (s.shadow && style.light.shadow > 0) parts.push(el('path', { d, fill: ink, 'fill-opacity': style.light.shadowAlpha, 'fill-rule': 'evenodd', transform: `translate(${r2(lightDx * style.light.shadow / k)} ${r2(style.light.shadow / k)})` }));
      parts.push(el('path', { d, fill: paint, 'fill-rule': 'evenodd', ...(strokeW > 0 ? { stroke: tinted ? darken(fill, TINT) : ink, 'stroke-width': strokeW, 'stroke-linejoin': 'round' } : {}) }));
      for (const det of glyph.details ?? []) {
        if (det.tone === 'hole') continue;
        if (det.tone.endsWith('line')) {
          const c = det.tone === 'lightline' ? colorOf(style, 'text') : ink;
          parts.push(el('path', { d: det.d, fill: 'none', stroke: c, 'stroke-width': Math.max(strokeW, sw / k) * 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
        } else {
          const c = det.tone === 'ink' ? ink : det.tone === 'dark' ? darken(fill, 0.22) : lighten(fill, 0.6);
          parts.push(el('path', { d: det.d, fill: c, ...(det.tone === 'ink' ? {} : { 'fill-opacity': det.tone === 'light' ? 0.85 : 1 }) }));
        }
      }
      body.push(`<g transform="${t}"${opacity !== undefined ? ` opacity="${opacity}"` : ''}>${parts.join('')}</g>`);
      return;
    }

    const fillName = s.fill ?? (g.kind === 'line' ? 'none' : 'primary');
    const finishable = g.kind !== 'line' && s.fill !== 'none' && ['rect', 'circle', 'ellipse', 'poly', 'star', 'path'].includes(g.kind);
    const cel = finishable ? finishOf('cel', s.cel, style, where) : (s.cel && s.cel !== false ? fail(where, 'cel paints filled rect, circle, ellipse, poly, star and path shapes.') : null);
    const paper = finishable ? finishOf('paper', s.paper, style, where) : (s.paper && s.paper !== false ? fail(where, 'paper is for filled rect, circle, ellipse, poly, star and path shapes.') : null);
    const painted = finishable ? finishOf('paint', s.paint, style, where) : (s.paint && s.paint !== false ? fail(where, 'paint is for filled rect, circle, ellipse, poly, star and path shapes.') : null);
    if (cel || paper || painted) {
      const rand = seeded(i * 7919 + Math.round(W * 31 + H * 17));
      const geo = paper && paper.cut > 0 && s.dash === undefined ? facets(g, paper.cut, rand)
        : painted && painted.edge > 0 && s.dash === undefined ? roughen(g, outlineOf(g)?.[0], painted.size, painted.edge, rand) : g;
      const box = boxOfGeometry(geo);
      if (!box) fail(where, 'a path with cel or paper needs a box it can be measured from.');
      body.push(finishedShape({ s, g: geo, box, cel, paper, paint: painted, style, rand, fill: colorOf(style, fillName), sw, ink, tinted, opacity, el, newId: () => `c${++gid}`, defs }));
      if (geo.box) frames.push([geo.box[0], geo.box[1], geo.box[0] + geo.box[2], geo.box[1] + geo.box[3]]);
      return;
    }
    const fill = g.kind === 'line' ? 'none' : colorOf(style, fillName);
    // A filled box text may sit in (and be fitted to); a frame inside the stroke.
    if (fill !== 'none' && g.box && (g.kind === 'rect' || g.kind === 'circle' || g.kind === 'ellipse')) {
      const [bx, by, bw, bh] = g.box, inset = s.stroke === 'none' ? 0 : sw / 2;
      frames.push([bx + inset, by + inset, bx + bw - inset, by + bh - inset]);
    }
    // A tinted outline is the fill a shade darker (an unfilled shape takes a soft ink line).
    const strokeColor = s.stroke === false ? 'none' : s.stroke !== undefined ? colorOf(style, s.stroke)
      : tinted ? (fill !== 'none' ? darken(fill, TINT) : mix(ink, '#ffffff', 0.55)) : colorOf(style, style.stroke.color === 'none' ? 'none' : style.stroke.color);
    const shaded = fill !== 'none' && (s.shade ?? style.light.shade > 0) && !s.grad;
    const paint = s.grad ? gradient(colorOf(style, s.grad[0]), colorOf(style, s.grad[1]))
      : shaded ? gradient(lighten(fill, style.light.shade * 0.5), darken(fill, style.light.shade * 0.6)) : fill;
    if (s.shadow && style.light.shadow > 0 && g.kind !== 'line') {
      body.push(el(g.tag, { ...g.attrs, fill: ink, 'fill-opacity': style.light.shadowAlpha, transform: `translate(${r2(lightDx * style.light.shadow)} ${style.light.shadow})` }));
    }
    // A dashed outline ("where it was", a dotted guide): the shape filled without a stroke, then its
    // outline cut into dashes, so any renderer draws it without dash support.
    const dash = s.dash === undefined ? null : nums(s.dash, 2, `${where}.dash [on, off]`);
    if (dash && !(dash[0] > 0 && dash[1] > 0)) throw new StudioError('bad-argument', `${where}.dash [on, off] are two lengths above 0.`, { dash: s.dash });
    const outline = dash ? outlineOf(g) : null;
    if (dash && !outline) throw new StudioError('bad-argument', `${where}.dash works on line, rect, circle, ellipse, poly and star.`, { shape: g.kind });
    if (dash) {
      if (fill !== 'none') body.push(el(g.tag, { ...g.attrs, fill: paint, opacity }));
      if (strokeColor !== 'none' && sw > 0) body.push(el('path', { d: dashPath(outline, dash), fill: 'none', opacity, stroke: strokeColor, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    } else body.push(el(g.tag, {
      ...g.attrs, fill: paint, opacity,
      ...(strokeColor !== 'none' && sw > 0 ? { stroke: strokeColor, 'stroke-width': sw, 'stroke-linejoin': 'round', ...(g.kind === 'line' || g.kind === 'path' ? { 'stroke-linecap': 'round' } : {}) } : {}),
    }));
    // The shine: a soft highlight across the top, inside the outline.
    if (s.shine && g.box && style.light.shine > 0 && (g.kind === 'rect' || g.kind === 'circle' || g.kind === 'ellipse')) {
      const [x, y, w, h] = g.box, inset = sw / 2 + Math.max(2, Math.min(w, h) * 0.06);
      const hw = w - inset * 2, hh = Math.max(2, h * 0.32);
      if (hw > 4) {
        const attrs = g.kind === 'rect'
          ? { x: x + inset, y: y + inset, width: hw, height: hh, rx: r2(Math.max(0, Math.min((g.r ?? 0) - inset, hh / 2))) }
          : { cx: x + w / 2 - lightDx * w * 0.12, cy: y + inset + hh / 2, rx: hw * 0.36, ry: hh / 2 };
        body.push(el(g.kind === 'rect' ? 'rect' : 'ellipse', { ...attrs, fill: '#ffffff', 'fill-opacity': r2(style.light.shine * 0.75) }));
      }
    }
  }
  // `bleed`: the picture reaches past the box by what an outline, a drop shadow, a paper lift or a
  // blur adds, so a rasteriser never cuts them flat at the box's edge. The box stays where it is
  // (the viewBox grows the same on every side, so the art's centre does not move).
  const b = spec.bleed ? bleedOf(spec.shapes, style, W, H) : 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r2(-b)} ${r2(-b)} ${r2(W + 2 * b)} ${r2(H + 2 * b)}" width="${r2(W + 2 * b)}" height="${r2(H + 2 * b)}">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${body.join('')}</svg>`;
  return { svg, missing: [...new Set(missing)], texts };
}

/**
 * How far a list of shapes can paint outside its box, in the box's units: half the widest outline,
 * a drop shadow's offset, a paper lift and its soft edge, three times a blur, and one unit more.
 */
function bleedOf(shapes, style, W, H) {
  const paperGuide = style.paper ?? {};
  let most = 0;
  for (const s of shapes) {
    if (!s || typeof s !== 'object') continue;
    // A shape drawn past the box (an armour plate wider than the limb's box) bleeds that far too.
    let over = 0;
    try {
      const box = boxOfGeometry(geometry(s, style, 'shape'));
      if (box) over = Math.max(0, -box[0], -box[1], box[0] + box[2] - W, box[1] + box[3] - H);
    } catch { over = 0; }
    let w = over;
    try { w += weightOf(style, s.sw ?? 'bold') / 2; } catch { /* a weight it cannot name adds nothing */ }
    if (s.shadow && style.light.shadow > 0) w += style.light.shadow;
    const paper = s.paper === false ? null : s.paper && typeof s.paper === 'object' ? { ...paperGuide, ...s.paper } : s.paper === true || paperGuide.auto ? paperGuide : null;
    if (paper && paper.lift > 0) w += paper.lift * 1.5 + (paper.edge ?? 0) * 2;
    if (typeof s.blur === 'number' && s.blur > 0) w += s.blur * 3;
    most = Math.max(most, w);
  }
  return Math.ceil(most + 1);
}
