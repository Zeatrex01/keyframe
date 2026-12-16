// The stages of a drawing on disk: draft, shape, colour and detail (src/art/stages.js), each the
// whole drawing assembled as its own SVG and PNG, and one strip of the four side by side to look at.
//
// The stages are drawn again from the drawing's sources (the shapes and components it was made
// of). A part given as finished SVG has no stages and shows whole in every one; the result names it.
//
// Node-free (layer `render`): returns bytes; the caller writes them.

import { STAGES, stageShapes, stageStyle } from '../art/stages.js';
import { expandParts } from '../art/draw-spec.js';
import { colorOf, readableOn } from '../art/style.js';
import { layoutText, strokesPath } from '../art/font.js';
import { validateParts } from './svg-rig.js';
import { drawingSvg } from './compose-svg.js';
import { rasterizeSvg } from '../engine/svg.js';
import { encodePng } from './png.js';

const MAX_SIDE = 1024;
const pngOf = (svg, size, res) => {
  const k = Math.min(res, MAX_SIDE / Math.max(size[0], size[1]));
  return encodePng(rasterizeSvg(svg, { width: Math.max(1, Math.round(size[0] * k)), height: Math.max(1, Math.round(size[1] * k)) }));
};

/**
 * Draw every stage of a drawing.
 * @param {{ name: string, sources: object[], style: object, resolution?: number }} input
 *   sources: the parts as given to draw_rig (shapes, components, or SVG); style: the validated guide
 * @returns {{ files: Record<string, Uint8Array|string>, whole: string[], strip: Uint8Array }}
 *   files: `<n>-<stage>.svg` and `.png`, and `strip.png`; whole: parts that show whole in every stage
 */
export function drawStages({ name, sources, style, resolution = 2 }) {
  /** @type {Record<string, Uint8Array|string>} */
  const files = {};
  const drawings = [];
  const whole = sources.filter(p => p && p.shapes === undefined && p.component === undefined).map(p => p.name);
  STAGES.forEach((stage, i) => {
    const drawing = stageDrawing(name, sources, style, stage);
    const base = `${i + 1}-${stage}`;
    files[`${base}.svg`] = drawing.svg;
    files[`${base}.png`] = pngOf(drawing.svg, drawing.size, resolution);
    drawings.push({ stage, drawing });
  });
  files['strip.png'] = sideBySide(`${name}-stages`, drawings.map(({ stage, drawing }, i) => ({ label: `${i + 1} ${stage}`, drawing })), style);
  return { files, whole, strip: /** @type {Uint8Array} */ (files['strip.png']) };
}

/** One stage of a drawing, assembled: { svg, size }. */
export function stageDrawing(name, sources, style, stage) {
  const expanded = expandParts(sources, stageStyle(style, stage), { shapes: list => stageShapes(list, stage) });
  return drawingSvg({ name, parts: validateParts(expanded.parts) }, { padding: 4 });
}

/**
 * Drawings side by side on the guide's surface colour, each labelled underneath: the stages of
 * one drawing, or the options a person chooses between.
 * @param {string} name
 * @param {{ label: string, drawing: { svg: string, size: number[] } }[]} cells
 * @param {object} style
 */
export function sideBySide(name, cells, style) {
  const drawings = cells;
  const cell = 300, label = 26, gap = 16;
  const W = drawings.length * cell + (drawings.length + 1) * gap, H = cell + label + gap * 2;
  const parts = [{ name: 'strip_bg', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${colorOf(style, 'surface')}"/></svg>`, at: [W / 2, -H / 2], size: [W, H] }];
  const ink = colorOf(style, readableOn(style, 'surface'));
  const caption = (text, x, y) => `<path d="${strokesPath(layoutText(text, { size: 10, upper: false, x, y }).strokes)}" fill="none" stroke="${ink}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const labels = [];
  drawings.forEach(({ label: text, drawing }, i) => {
    const k = Math.min(cell / drawing.size[0], cell / drawing.size[1]);
    const cx = gap + i * (cell + gap) + cell / 2;
    parts.push({ name: `s${i}`, svg: drawing.svg, at: [cx, -(gap + cell / 2)], size: [drawing.size[0] * k, drawing.size[1] * k] });
    labels.push(caption(text, cx, gap + cell + label - 6));
  });
  const sheet = drawingSvg({ name, parts });
  return encodePng(rasterizeSvg(sheet.svg.replace('</svg>', `${labels.join('')}</svg>`), { width: Math.round(W), height: Math.round(H) }));
}
