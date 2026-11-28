// The art direction of a project: one style guide every drawn part follows, so the parts of a UI
// pack or a character look like one hand drew them.
//
//   <project>/keyframe.style.json
//
// A guide names colours by role (primary, surface, ink, text...), stroke weights, corner radii,
// the light (where it comes from, how much shade and shine), the outline (a colour, "tint" for an
// edge a shade darker than each fill, or "none"), the spacing grid, the type and the
// standard sizes. Shapes and components (src/art/shapes.js, components.js) take these by name, so
// an AI writes "fill: primary, r: md" instead of colours and numbers, and a change to the guide
// restyles every part drawn from it. Pure: the tool reads and writes the file.

import { StudioError } from '../shared/errors.js';

export const STYLE_FORMAT = 'keyframe-style';
export const STYLE_FILE = 'keyframe.style.json';
const HEX = /^#[0-9a-f]{6}$/i;
const ROLE = /^[a-z][a-zA-Z0-9]{0,23}$/;

/** Ready-made guides: a starting point the art director adjusts, never a fixed look. */
export const STYLE_PRESETS = Object.freeze({
  clean: {
    note: 'Refined and calm: no dark outline, only a thin edge a shade darker than each fill; form from shape, colour and a soft top light; gentle radii, a light drop shadow, plain capitals without an outline.',
    palette: {
      primary: '#3f7cf4', secondary: '#8a6cf0', accent: '#f4b23e', danger: '#ec5f5f', reward: '#f4b23e',
      surface: '#272c42', surfaceAlt: '#373d5c', panel: '#fbfaf7', ink: '#1d2233', text: '#ffffff', textDark: '#262b3d', muted: '#9aa0b5', skin: '#f2c8a6',
    },
    stroke: { thin: 1, regular: 1.5, bold: 2, color: 'tint' },
    radius: { sm: 6, md: 12, lg: 20, pill: 999 },
    shape: 'soft',
    light: { from: 'top', shade: 0.14, shine: 0.22, shadow: 4, shadowAlpha: 0.16 },
    grid: 4,
    type: { size: { sm: 16, md: 24, lg: 34 }, weight: 'bold', case: 'upper', outline: false },
    sizes: { button: [200, 64], buttonSmall: [110, 48], icon: 48, panel: [420, 300], bar: [300, 20], toggle: [72, 40] },
  },
  'casual-game': {
    note: 'Chunky cartoon game UI (optional, never the default): thick dark outline, pill and soft corners, light from the top, a glossy shine.',
    palette: {
      primary: '#4cc461', secondary: '#4d9cf0', accent: '#ffc83d', danger: '#f0524d', reward: '#ffb627',
      surface: '#3b3f6b', surfaceAlt: '#525791', panel: '#f4ecdf', ink: '#1e1b33', text: '#ffffff', textDark: '#2c2846', muted: '#a6a3c2', skin: '#f6c9a0',
    },
    stroke: { thin: 3, regular: 5, bold: 8, color: 'ink' },
    radius: { sm: 8, md: 18, lg: 30, pill: 999 },
    shape: 'rounded',
    light: { from: 'top', shade: 0.28, shine: 0.45, shadow: 6, shadowAlpha: 0.35 },
    grid: 4,
    type: { size: { sm: 18, md: 28, lg: 40 }, weight: 'bold', case: 'upper', outline: true },
    sizes: { button: [220, 80], buttonSmall: [120, 56], icon: 64, panel: [420, 300], bar: [300, 36], toggle: [96, 52] },
  },
  'flat-web': {
    note: 'Clean web UI: no outline, small radii, flat fills with a soft shadow, sentence case.',
    palette: {
      primary: '#3b6cf6', secondary: '#7a5af8', accent: '#f5a524', danger: '#e5484d', reward: '#f5a524',
      surface: '#ffffff', surfaceAlt: '#f1f3f8', panel: '#ffffff', ink: '#1c2033', text: '#ffffff', textDark: '#1c2033', muted: '#8b90a5', skin: '#f1c7a6',
    },
    stroke: { thin: 1.5, regular: 2, bold: 3, color: 'none' },
    radius: { sm: 6, md: 10, lg: 16, pill: 999 },
    shape: 'soft',
    light: { from: 'top', shade: 0, shine: 0, shadow: 3, shadowAlpha: 0.15 },
    grid: 4,
    type: { size: { sm: 14, md: 18, lg: 26 }, weight: 'regular', case: 'none', outline: false },
    sizes: { button: [180, 48], buttonSmall: [96, 36], icon: 32, panel: [400, 280], bar: [280, 12], toggle: [52, 30] },
  },
  'dark-sci': {
    note: 'Sci-fi HUD: sharp corners, thin bright lines on dark panels, glow instead of shadow.',
    palette: {
      primary: '#21d4c4', secondary: '#7b61ff', accent: '#ffd23f', danger: '#ff4f6d', reward: '#ffd23f',
      surface: '#121a2b', surfaceAlt: '#1c2740', panel: '#0e1524', ink: '#05080f', text: '#e8fbff', textDark: '#05080f', muted: '#5f7290', skin: '#d8b49a',
    },
    stroke: { thin: 2, regular: 3, bold: 5, color: 'primary' },
    radius: { sm: 2, md: 4, lg: 8, pill: 999 },
    shape: 'sharp',
    light: { from: 'top', shade: 0.15, shine: 0.2, shadow: 0, shadowAlpha: 0 },
    grid: 4,
    type: { size: { sm: 14, md: 20, lg: 30 }, weight: 'regular', case: 'upper', outline: false },
    sizes: { button: [200, 56], buttonSmall: [110, 44], icon: 48, panel: [420, 300], bar: [300, 14], toggle: [72, 36] },
  },
  'anime-cel': {
    note: 'Light anime cel shading: bright flats, one hard hue-shifted shadow band and a small highlight per shape, thin coloured line art.',
    palette: {
      primary: '#5b8cff', secondary: '#ff7eb6', accent: '#ffd35c', danger: '#ff5d6c', reward: '#ffcf4a',
      surface: '#f3f5ff', surfaceAlt: '#e3e8ff', panel: '#ffffff', ink: '#3a3550', text: '#ffffff', textDark: '#2e2a44', muted: '#a39fc0',
      skin: '#ffe2d0', blush: '#ff9fae', hair: '#8a6ad6', eye: '#4f86e8',
    },
    stroke: { thin: 0.8, regular: 1.2, bold: 1.8, color: 'tint' },
    radius: { sm: 6, md: 12, lg: 20, pill: 999 },
    shape: 'soft',
    light: { from: 'top-left', shade: 0, shine: 0, shadow: 0, shadowAlpha: 0 },
    cel: { auto: true, shadow: 0.24, deep: 0, highlight: 0.06, rim: 0, tint: '#b48ab4', strength: 0.45 },
    grid: 4,
    type: { size: { sm: 16, md: 24, lg: 34 }, weight: 'bold', case: 'upper', outline: false },
    sizes: { button: [200, 64], buttonSmall: [110, 48], icon: 48, panel: [420, 300], bar: [300, 20], toggle: [72, 40] },
  },
  papercraft: {
    note: 'Cut paper: flat craft colours, no outline, each piece lifted by a soft shadow, fine fibre grain.',
    palette: {
      primary: '#e8684a', secondary: '#4f9d8f', accent: '#f2c14e', danger: '#d9534f', reward: '#f2c14e',
      surface: '#f3e7d3', surfaceAlt: '#e6d5b8', panel: '#fffaf0', ink: '#3b2f2a', text: '#ffffff', textDark: '#3b2f2a', muted: '#a8998a', skin: '#f6d2b5',
    },
    stroke: { thin: 1, regular: 1.5, bold: 2, color: 'none' },
    radius: { sm: 3, md: 6, lg: 10, pill: 999 },
    shape: 'soft',
    light: { from: 'top-left', shade: 0, shine: 0, shadow: 0, shadowAlpha: 0 },
    paper: { auto: true, lift: 3, liftAlpha: 0.22, edge: 0, color: '#fffdf8', grain: 0.5, cut: 0, fold: null },
    grid: 4,
    type: { size: { sm: 16, md: 24, lg: 34 }, weight: 'bold', case: 'upper', outline: false },
    sizes: { button: [200, 64], buttonSmall: [110, 48], icon: 48, panel: [420, 300], bar: [300, 20], toggle: [72, 40] },
  },
});
export const DEFAULT_PRESET = 'clean';

/**
 * Cel shading (anime colouring): hard-edged bands of flat tone instead of a gradient. Sizes are
 * fractions of each shape's smaller side. shadow: the shadow band on the side away from the light;
 * deep: a second, darker band inside it (a fraction of the shadow); highlight: a light band on the
 * lit edge; rim: a thin back-light at the dark edge. The shadow tone multiplies the fill by `tint`
 * (a cool violet by default, so shadows shift in hue instead of turning grey) at `strength`.
 * `auto` cels every filled shape; a shape opts out with cel: false.
 */
export const CEL_DEFAULTS = Object.freeze({ auto: false, shadow: 0.26, deep: 0, highlight: 0.06, rim: 0, tint: '#b48ab4', strength: 0.5 });
/**
 * Paper (cut paper and papercraft): every shape a piece of paper laid on the one under it.
 * lift: the soft shadow it casts (units), liftAlpha its strength; edge: a cut white border (units,
 * a sticker or die-cut look); color: the paper of that border; grain: paper fibre speckles 0-1;
 * cut: scissor facets, the length of one straight cut (units, 0 is a smooth edge); fold: the angle
 * of a crease across the piece (degrees, or a list). `auto` makes every filled shape paper.
 */
export const PAPER_DEFAULTS = Object.freeze({ auto: false, lift: 3, liftAlpha: 0.22, edge: 0, color: '#fffdf8', grain: 0.5, cut: 0, fold: null });
/**
 * Paint (a background painter's finish, src/art/paint.js): the base laid in from warm light to cool
 * shadow, then brush marks inside it whose tone follows the light. brush: stroke, leaf, blossom
 * (flower clusters), stone, tile (a tiled roof) or slab (paving);
 * size: one mark (units); density: marks 0-1; tone: each mark's own variation 0-1; light: how far
 * the lit side warms and the far side cools 0-1; edge: how far the outline wavers (units, 0 keeps
 * it clean); warm / cool: the light's and the shadow's colour; depth: slab paving seen at a low
 * angle 0-1 (0 is flat on). `auto` paints every filled shape.
 */
export const PAINT_DEFAULTS = Object.freeze({ auto: false, brush: 'stroke', size: 6, density: 0.6, tone: 0.18, light: 0.3, edge: 0, warm: '#ffe6b0', cool: '#3c3f6e', depth: 0 });
export const PAINT_BRUSHES = Object.freeze(['stroke', 'leaf', 'blossom', 'stone', 'tile', 'slab']);
export const LIGHT_FROM = Object.freeze(['top', 'top-left', 'top-right', 'left', 'right']);

const clone = v => JSON.parse(JSON.stringify(v));

/** A guide from a preset, with a name. */
export function presetStyle(preset = DEFAULT_PRESET, name = preset) {
  const base = STYLE_PRESETS[preset];
  if (!base) throw new StudioError('bad-argument', `No style preset "${preset}". Presets: ${Object.keys(STYLE_PRESETS).join(', ')}.`, { preset });
  return { format: STYLE_FORMAT, version: 1, name, preset, ...clone(base) };
}

/**
 * Check a guide and fill what it leaves out from its preset; throws with every problem.
 * @param {object} guide
 */
export function validateStyle(guide) {
  if (!guide || typeof guide !== 'object') throw new StudioError('bad-argument', 'A style guide is an object.', {});
  const base = presetStyle(STYLE_PRESETS[guide.preset] ? guide.preset : DEFAULT_PRESET, guide.name ?? 'style');
  const problems = [];
  const out = { ...base, ...guide, format: STYLE_FORMAT, version: 1 };
  for (const key of ['palette', 'stroke', 'radius', 'light', 'type', 'sizes']) out[key] = { ...base[key], ...(guide[key] ?? {}) };
  out.type.size = { ...base.type.size, ...(guide.type?.size ?? {}) };
  for (const [key, defaults] of /** @type {Array<[string, object]>} */ ([['cel', CEL_DEFAULTS], ['paper', PAPER_DEFAULTS], ['paint', PAINT_DEFAULTS]])) {
    if (base[key] || guide[key]) out[key] = { ...defaults, ...(base[key] ?? {}), ...(guide[key] ?? {}) };
    if (out[key]) problems.push(...finishProblems(key, out[key]));
  }
  for (const [role, value] of Object.entries(out.palette)) {
    if (!ROLE.test(role)) problems.push(`palette role "${role}" must be a short camelCase word.`);
    if (typeof value !== 'string' || !HEX.test(value)) problems.push(`palette.${role} must be a #rrggbb colour.`);
  }
  for (const key of ['thin', 'regular', 'bold']) if (!(out.stroke[key] >= 0 && out.stroke[key] <= 40)) problems.push(`stroke.${key} must be 0-40.`);
  if (out.stroke.color !== 'none' && out.stroke.color !== 'tint' && !out.palette[out.stroke.color] && !HEX.test(out.stroke.color)) problems.push(`stroke.color "${out.stroke.color}" is not a palette role, a colour or none.`);
  for (const [k, v] of Object.entries(out.radius)) if (!(v >= 0)) problems.push(`radius.${k} must be 0 or more.`);
  for (const k of ['shade', 'shine', 'shadowAlpha']) if (!(out.light[k] >= 0 && out.light[k] <= 1)) problems.push(`light.${k} must be 0-1.`);
  if (!(out.light.shadow >= 0 && out.light.shadow <= 40)) problems.push('light.shadow must be 0-40 (units the shadow falls).');
  if (!LIGHT_FROM.includes(out.light.from)) problems.push(`light.from must be ${LIGHT_FROM.join(', ')}.`);
  if (!(out.grid >= 1 && out.grid <= 64)) problems.push('grid must be 1-64.');
  for (const [k, v] of Object.entries(out.type.size)) if (!(v > 0 && v <= 200)) problems.push(`type.size.${k} must be 1-200.`);
  if (!['upper', 'none'].includes(out.type.case)) problems.push('type.case must be upper or none.');
  for (const [k, v] of Object.entries(out.sizes)) if (!(typeof v === 'number' ? v > 0 : Array.isArray(v) && v.length === 2 && v.every(n => n > 0))) problems.push(`sizes.${k} must be a number or [w, h].`);
  if (problems.length) throw new StudioError('bad-style', `The style guide has problems: ${problems.join(' ')}`, { problems });
  return out;
}

/** What is wrong with a cel, paper or paint block (shared by the guide and by one shape's own settings). */
export function finishProblems(key, o) {
  const problems = [], known = Object.keys(key === 'cel' ? CEL_DEFAULTS : key === 'paint' ? PAINT_DEFAULTS : PAPER_DEFAULTS);
  for (const k of Object.keys(o)) if (!known.includes(k) && k !== 'from') problems.push(`${key}.${k} is not a ${key} setting (${known.join(', ')}).`);
  const range = (k, lo, hi) => { if (o[k] !== undefined && !(typeof o[k] === 'number' && o[k] >= lo && o[k] <= hi)) problems.push(`${key}.${k} must be ${lo}-${hi}.`); };
  if (o.auto !== undefined && typeof o.auto !== 'boolean') problems.push(`${key}.auto is true or false.`);
  if (key === 'cel') {
    range('shadow', 0, 0.9); range('deep', 0, 1); range('highlight', 0, 0.5); range('rim', 0, 0.2); range('strength', 0, 1);
    if (o.tint !== undefined && !HEX.test(o.tint)) problems.push('cel.tint must be a #rrggbb colour.');
  } else if (key === 'paint') {
    range('size', 1, 200); range('density', 0, 1); range('tone', 0, 1); range('light', 0, 1); range('edge', 0, 100); range('depth', 0, 1);
    if (o.brush !== undefined && !PAINT_BRUSHES.includes(o.brush)) problems.push(`paint.brush is ${PAINT_BRUSHES.join(', ')}.`);
    for (const k of ['warm', 'cool']) if (o[k] !== undefined && !HEX.test(o[k])) problems.push(`paint.${k} must be a #rrggbb colour.`);
  } else {
    range('lift', 0, 40); range('liftAlpha', 0, 1); range('edge', 0, 20); range('grain', 0, 1); range('cut', 0, 80);
    if (o.color !== undefined && !HEX.test(o.color)) problems.push('paper.color must be a #rrggbb colour.');
    const folds = o.fold === null || o.fold === undefined ? [] : Array.isArray(o.fold) ? o.fold : [o.fold];
    if (folds.length > 4 || !folds.every(Number.isFinite)) problems.push('paper.fold is an angle in degrees, or up to four.');
  }
  if (o.from !== undefined && !LIGHT_FROM.includes(o.from) && !Number.isFinite(o.from)) problems.push(`${key}.from is ${LIGHT_FROM.join(', ')} or an angle in degrees (90 is from the top).`);
  return problems;
}

// ---------------------------------------------------------------- colours

const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = rgb => `#${rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
/** Mix two #rrggbb colours: t 0 is a, 1 is b. */
export const mix = (a, b, t) => { const x = toRgb(a), y = toRgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
export const lighten = (c, t) => mix(c, '#ffffff', t);
export const darken = (c, t) => mix(c, '#000000', t);
/** Multiply two colours, as a multiply layer does (a shadow tone that keeps the fill's hue). */
export const multiply = (a, b) => { const y = toRgb(b); return toHex(toRgb(a).map((v, i) => v * y[i] / 255)); };
/** Grey of the same lightness, for a disabled state. */
export const desaturate = (c, t = 1) => { const [r, g, b] = toRgb(c); const l = 0.3 * r + 0.59 * g + 0.11 * b; return mix(c, toHex([l, l, l]), t); };
/** Relative luminance (WCAG), 0 black to 1 white. */
export function luminance(c) {
  const [r, g, b] = toRgb(c).map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/**
 * A colour named by role or written out: "primary", "primary+20" (20% lighter), "primary-30"
 * (30% darker), "primary~" (greyed), "#rrggbb", or "none".
 * @returns {string} #rrggbb or 'none'
 */
export function colorOf(style, value) {
  if (value === undefined || value === null || value === 'none' || value === false) return 'none';
  const text = String(value).trim();
  if (HEX.test(text)) return text.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(text)) return `#${[...text.slice(1)].map(c => c + c).join('')}`.toLowerCase();
  const m = /^([a-zA-Z][a-zA-Z0-9]*)(?:([+-])(\d{1,3}))?(~)?$/.exec(text);
  const base = m && style.palette[m[1]];
  if (!base) throw new StudioError('bad-argument', `"${text}" is not a palette role (${Object.keys(style.palette).join(', ')}), a #rrggbb colour or none.`, { color: text });
  let c = base;
  if (m[2]) c = m[2] === '+' ? lighten(c, Math.min(100, Number(m[3])) / 100) : darken(c, Math.min(100, Number(m[3])) / 100);
  if (m[4]) c = desaturate(c, 0.85);
  return c;
}

/** The text role that reads best on a fill: the light text colour or the dark one. */
export function readableOn(style, fill) {
  const bg = colorOf(style, fill);
  if (bg === 'none') return 'textDark';
  const light = colorOf(style, style.palette.text ? 'text' : '#ffffff'), dark = colorOf(style, style.palette.textDark ? 'textDark' : 'ink');
  return contrast(light, bg) >= contrast(dark, bg) ? (style.palette.text ? 'text' : '#ffffff') : (style.palette.textDark ? 'textDark' : 'ink');
}

/** A stroke weight by name (thin, regular, bold) or number. */
export function weightOf(style, value) {
  if (typeof value === 'number') return value;
  const w = style.stroke[value ?? 'regular'];
  if (w === undefined) throw new StudioError('bad-argument', `"${value}" is not a stroke weight (thin, regular, bold) or a number.`, { weight: value });
  return w;
}

/** A corner radius by name (sm, md, lg, pill) or number. */
export function radiusOf(style, value) {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number') return value;
  const r = style.radius[value];
  if (r === undefined) throw new StudioError('bad-argument', `"${value}" is not a radius (${Object.keys(style.radius).join(', ')}) or a number.`, { radius: value });
  return r;
}

/** The guide in a few lines, for a tool result (what an AI needs to draw with it). */
export function styleSummary(style) {
  return {
    name: style.name, preset: style.preset, note: style.note,
    roles: Object.keys(style.palette),
    stroke: `${style.stroke.thin}/${style.stroke.regular}/${style.stroke.bold} in ${style.stroke.color === 'tint' ? 'a shade darker than each fill' : style.stroke.color}`,
    radius: Object.entries(style.radius).map(([k, v]) => `${k} ${v}`).join(', '),
    light: `from ${style.light.from}, shade ${style.light.shade}, shine ${style.light.shine}, shadow ${style.light.shadow}`,
    ...(style.cel ? { cel: `${style.cel.auto ? 'on every filled shape' : 'on shapes that ask (cel: true)'}: shadow ${style.cel.shadow}, deep ${style.cel.deep}, highlight ${style.cel.highlight}, rim ${style.cel.rim}, tint ${style.cel.tint} at ${style.cel.strength}` } : {}),
    ...(style.paper ? { paper: `${style.paper.auto ? 'every filled shape is paper' : 'shapes that ask (paper: true) are paper'}: lift ${style.paper.lift}, edge ${style.paper.edge}, grain ${style.paper.grain}, cut ${style.paper.cut}` } : {}),
    grid: style.grid,
    type: `${style.type.weight}, ${style.type.case === 'upper' ? 'capitals' : 'as written'}, sizes ${Object.entries(style.type.size).map(([k, v]) => `${k} ${v}`).join(' ')}`,
    sizes: style.sizes,
  };
}
