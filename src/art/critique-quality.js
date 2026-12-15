// Quality measures for the art critique (src/art/critique-art.js) that hold in any style. The
// other checks ask whether a drawing follows its style guide; these ask whether it will work.
//
//   joints  a part that turns must turn on its own art, on a point its parent covers too, or it
//           swings around a far hinge, or opens a gap at the joint, the first time it moves
//   values  a drawing that is nearly one value (light to dark) reads as a blob in greyscale, at a
//           distance or small, whatever its colours
//
// Each finding names what was measured and the fix. Pure and isomorphic: it reads the parts
// document and draws with the studio's own renderer.

import { rasterizeSvg } from '../engine/svg.js';

const r1 = v => Math.round(v * 10) / 10;
const SAMPLE = 128;
/** The value spread (10th to 90th percentile of luminance, 0..1) below which a drawing is one value. */
export const FLAT_VALUES = 0.12;

/** A part drawn small enough to sample, with the scale from rig units to its pixels. */
function drawn(part, cache) {
  if (cache.has(part.name)) return cache.get(part.name);
  const k = SAMPLE / Math.max(part.size[0], part.size[1], 1);
  let img = null;
  try { img = rasterizeSvg(part.svg, { width: Math.max(1, Math.round(part.size[0] * k)), height: Math.max(1, Math.round(part.size[1] * k)) }); } catch { img = null; }
  // A picture this renderer cannot draw here (no PNG decoder in a page) is not judged as empty.
  if (img?.skipped?.some(x => x.startsWith('<image>'))) img = null;
  const out = img && { img, k };
  cache.set(part.name, out);
  return out;
}

/** Whether a part's art covers a point of the drawing (rig units, y up), looking a few pixels around it. */
function covers(part, point, cache) {
  const d = drawn(part, cache);
  if (!d) return true;                                  // nothing to judge: no finding
  const { img } = d;
  const u = (point[0] - (part.at[0] - part.size[0] / 2)) * img.width / part.size[0];
  const v = ((part.at[1] + part.size[1] / 2) - point[1]) * img.height / part.size[1];
  const r = Math.max(1.5, Math.min(img.width, img.height) * 0.03);
  for (let y = Math.floor(v - r); y <= Math.ceil(v + r); y++) for (let x = Math.floor(u - r); x <= Math.ceil(u + r); x++) {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height || Math.hypot(x + 0.5 - u, y + 0.5 - v) > r) continue;
    if (img.data[(y * img.width + x) * 4 + 3] >= 128) return true;
  }
  return false;
}

/**
 * @param {{ parts: Array<{ name: string, svg: string, at: number[], size: number[], pivot?: number[], parent?: string, hidden?: boolean, blend?: string }> }} doc
 * @param {(check: string, level: string, part: string|null, message: string, fix: string) => void} add
 */
export function qualityFindings(doc, add) {
  const cache = new Map();
  const byName = new Map(doc.parts.map(p => [p.name, p]));
  const art = p => !p.hidden && p.blend !== 'additive' && p.blend !== 'screen' && Array.isArray(p.at) && Array.isArray(p.size);
  // joints
  for (const p of doc.parts) {
    const q = p.parent ? byName.get(p.parent) : null;
    if (!art(p) || !Array.isArray(p.pivot)) continue;
    const at = `(${r1(p.pivot[0])}, ${r1(p.pivot[1])})`;
    // A pivot on the part's own centre turns it in place (an eye, a wheel): only a joint off the
    // centre has to sit on the art.
    const offCentre = Math.hypot(p.pivot[0] - p.at[0], p.pivot[1] - p.at[1]) > 0.1 * Math.max(...p.size);
    if (offCentre && !covers(p, p.pivot, cache)) {
      add('joints', 'warn', p.name, `turns on a point off its own art ${at}: it swings around a far hinge instead of turning at the joint.`, 'put the pivot on the art where the part joins its parent (the shoulder end of an arm, the hip end of a leg), or extend the art over it.');
      continue;
    }
    if (q && art(q) && !covers(q, p.pivot, cache)) add('joints', 'warn', p.name, `joins ${q.name} at a point ${q.name} does not cover ${at}: a gap opens at the joint as soon as ${p.name} turns.`, `overlap the two at the joint: extend ${q.name}'s art over the pivot (round its end), or move the pivot onto ${q.name}.`);
  }
  // values: luminance of every part's opaque pixels, weighted by the area they stand for
  const shown = doc.parts.filter(art);
  if (shown.length >= 2) {
    const bins = new Float64Array(101);
    let total = 0;
    for (const p of shown) {
      const d = drawn(p, cache);
      if (!d) continue;
      const { img } = d, w = (p.size[0] * p.size[1]) / (img.width * img.height);
      for (let i = 0; i < img.data.length; i += 4) {
        if (img.data[i + 3] < 200) continue;
        const l = (0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]) / 255;
        bins[Math.round(l * 100)] += w; total += w;
      }
    }
    const pct = q => { let acc = 0; for (let b = 0; b <= 100; b++) { acc += bins[b]; if (acc >= q * total) return b / 100; } return 1; };
    const spread = total ? pct(0.9) - pct(0.1) : 1;
    if (total && spread < FLAT_VALUES) add('values', 'info', null, `the drawing is nearly one value: 80% of it lies within ${Math.round(spread * 100)}% of the light-to-dark range, so in greyscale, small or far away it reads as one shape.`, 'separate the big shapes by value, not only by hue: one clearly lighter, one clearly darker (a palette role\'s -20 / +20 tones).');
  }
}
