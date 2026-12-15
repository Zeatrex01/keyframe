// A part's SVG as a plain, safe tree the page can rebuild element by element: the live drawing
// board shows each part being drawn (its outlines traced, then its fills), so the page needs the
// shapes themselves, not a picture of them.
//
// Only what the studio's rasterizer draws survives: shapes, groups, gradients and their
// geometry and paint attributes, clip paths, and the one filter it draws (a soft shape: a <filter>
// holding a single <feGaussianBlur>, src/art/shapes.js `blur`). Everything else is dropped (scripts, event handlers, links,
// linked images, foreignObject, external url() references), so the page can create the elements with
// setAttribute and nothing in a part can run. One image is kept: an <image> whose href is an
// embedded PNG (data:image/png;base64, nothing else), the artist's own picture as a part
// (render/png-part.js); a PNG cannot run anything. Ids are prefixed per part, so two parts on one
// board never share a gradient by accident. Pure and isomorphic.

import { parseXml } from '../engine/svg.js';

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const CONTAINERS = new Set(['g', 'defs', 'clipPath']);
const PAINT_SERVERS = new Set(['linearGradient', 'radialGradient', 'stop']);
// The blur the rasterizer draws (src/engine/svg.js): a filter whose only primitive is one Gaussian blur.
const FILTERS = new Set(['filter', 'feGaussianBlur']);
// The artist's picture: an <image> holding an embedded PNG (href checked by pngHref).
const IMAGES = new Set(['image']);
export const SAFE_TAGS = Object.freeze([...SHAPES, ...CONTAINERS, ...PAINT_SERVERS, ...FILTERS, ...IMAGES]);
const PNG_HREF = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_HREF = 8_000_000;
/** An image's href when it is an embedded PNG, else null. */
const pngHref = v => { const t = String(v ?? '').replace(/\s+/g, ''); return t.length <= MAX_HREF && PNG_HREF.test(t) ? t : null; };

const GEOMETRY = ['d', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'points', 'fx', 'fy', 'offset'];
const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'fill-opacity', 'stroke-opacity',
  'opacity', 'fill-rule', 'clip-rule', 'clip-path', 'filter', 'stop-color', 'stop-opacity', 'display', 'visibility'];
const OTHER = ['transform', 'gradientUnits', 'gradientTransform', 'spreadMethod', 'clipPathUnits', 'filterUnits', 'stdDeviation', 'id',
  'preserveAspectRatio', 'image-rendering'];
export const SAFE_ATTRIBUTES = Object.freeze([...GEOMETRY, ...PAINT, ...OTHER]);
const ALLOWED = new Set(SAFE_ATTRIBUTES);

// A value is plain text of numbers, words and the few functions SVG paint and transforms use.
// url() only as a reference inside the same part (#id); nothing that can name a script or a file.
const FUNCTIONS = /\b([a-z-]+)\s*\(/gi;
const KNOWN_FUNCTIONS = new Set(['url', 'rgb', 'rgba', 'hsl', 'hsla', 'matrix', 'translate', 'rotate', 'scale', 'skewx', 'skewy']);
const MAX_VALUE = 20000;

function safeValue(name, value) {
  const v = String(value).trim();
  if (!v || v.length > MAX_VALUE || /[<>\\`]|javascript:|data:|expression/i.test(v)) return null;
  for (const m of v.matchAll(FUNCTIONS)) if (!KNOWN_FUNCTIONS.has(m[1].toLowerCase())) return null;
  for (const m of v.matchAll(/url\(\s*(['"]?)([^)'"]*)\1\s*\)/gi)) if (!/^#[\w.-]+$/.test(m[2])) return null;
  if (name === 'id' && !/^[\w.-]{1,64}$/.test(v)) return null;
  return v;
}

/** `style="fill: red; stroke-width: 2"` as attributes (only the allowed paint properties). */
function styleAttributes(style) {
  const out = {};
  for (const decl of String(style ?? '').split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const key = decl.slice(0, i).trim().toLowerCase(), value = decl.slice(i + 1).trim();
    if (PAINT.includes(key)) out[key] = value;
  }
  return out;
}

/**
 * The safe tree of one part's SVG.
 * @param {string} svg  one SVG document
 * @param {string} [prefix] prefix for every id and every url(#id) reference (the part's name)
 * @returns {{ viewBox: number[], children: SafeNode[], shapes: number }}
 * @typedef {{ tag: string, attrs: Record<string, string>, children: SafeNode[] }} SafeNode
 */
export function safeTree(svg, prefix = '') {
  const root = parseXml(svg);
  const vb = String(root.attrs.viewBox ?? '').trim().split(/[\s,]+/).map(Number);
  const w = parseFloat(root.attrs.width), h = parseFloat(root.attrs.height);
  const viewBox = vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0 ? vb : [0, 0, w > 0 ? w : 100, h > 0 ? h : 100];
  const pre = prefix ? `${String(prefix).replace(/[^\w.-]/g, '_')}-` : '';
  let shapes = 0;
  /** @type {Record<string, string>} */
  const rootPaint = {};
  for (const [k, v] of Object.entries({ ...Object.fromEntries(Object.entries(root.attrs).filter(([k]) => PAINT.includes(k))), ...styleAttributes(root.attrs.style) })) {
    const safe = safeValue(k, v);
    if (safe !== null) rootPaint[k] = safe;
  }
  const walk = node => {
    const tag = node.tag;
    if (!SHAPES.has(tag) && !CONTAINERS.has(tag) && !PAINT_SERVERS.has(tag) && !FILTERS.has(tag) && !IMAGES.has(tag)) return null;
    // An image is kept only with an embedded PNG; its href is checked here, not as a plain value.
    const href = IMAGES.has(tag) ? pngHref(node.attrs.href ?? node.attrs['xlink:href']) : null;
    if (IMAGES.has(tag) && !href) return null;
    // A filter is kept only as the one blur the rasterizer draws; any other filter is dropped whole.
    if (tag === 'filter' && !(node.children.length === 1 && node.children[0].tag === 'feGaussianBlur')) return null;
    if (tag === 'feGaussianBlur' && node.children.length) return null;
    /** @type {Record<string, string>} */
    const attrs = {};
    const merged = { ...node.attrs, ...styleAttributes(node.attrs.style) };
    for (const [k, v] of Object.entries(merged)) {
      if (!ALLOWED.has(k)) continue;
      let safe = safeValue(k, v);
      if (safe === null) continue;
      if (pre && k === 'id') safe = pre + safe;
      if (pre && safe.includes('url(')) safe = safe.replace(/url\(\s*(['"]?)#([\w.-]+)\1\s*\)/g, `url(#${pre}$2)`);
      attrs[k] = safe;
    }
    if (href) attrs.href = href;
    if (SHAPES.has(tag) || IMAGES.has(tag)) shapes++;
    const children = SHAPES.has(tag) || IMAGES.has(tag) ? [] : node.children.map(walk).filter(Boolean);
    return { tag, attrs, children };
  };
  const children = root.children.map(walk).filter(Boolean);
  const wrapped = Object.keys(rootPaint).length ? [{ tag: 'g', attrs: rootPaint, children }] : children;
  return { viewBox, children: wrapped, shapes };
}
