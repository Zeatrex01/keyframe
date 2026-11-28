// Bold volume for the side-view figure: the look of an arcade fighter drawn in 2D. Every part is
// lit by one key light from the front and above: the painted soft shading is replaced by hard cel
// bands cut from the part itself (a wide shadow, a deep shadow inside it, a thin highlight), the
// shadows shift hue instead of going grey, the far arm and leg sink a step into the shade, the
// chin casts a shadow on the chest and a soft contact shadow sits on the ground.
//
//   { component: 'figure', build: 'side', volume: 'bold' }            the defaults below
//   { ..., volume: { shadow: 0.36, far: 0.5, ground: 0 } }           any of them changed
//
// Pure and isomorphic: parts in, parts out (src/art/figure-side.js calls it last).

import { mix, multiply } from './style.js';
import { StudioError } from '../shared/errors.js';

export const VOLUME_DEFAULTS = Object.freeze({
  shadow: 0.42,     // width of the shadow band, a fraction of each part's smaller side
  deep: 0.45,       // the deep band inside the shadow, a fraction of the shadow
  highlight: 0.08,  // the lit edge
  tint: '#9d8cc8',  // cloth and leather shadows multiply toward this cool violet
  skinTint: '#c99aa6',   // skin shadows stay warm
  strength: 0.6,
  from: 45,         // the key light, degrees (90 from above, 0 from the front: the figure faces +x)
  far: 0.4,         // the far arm and leg, toward a cool shade (0 keeps them as drawn)
  chin: true,       // the chin's shadow on the chest
  ground: 0.28,     // opacity of the contact shadow (0 for none)
});

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const luma = h => { const [r, g, b] = rgb(h); return 0.3 * r + 0.59 * g + 0.11 * b; };
const skinLike = h => { const [r, , b] = rgb(h); return r > 150 && r - b > 45; };
const r2 = v => Math.round(v * 100) / 100;

/** The volume settings: 'bold' or an object over the defaults; null for none. */
export function volumeOf(v) {
  if (v === undefined || v === null || v === false) return null;
  if (v === true || v === 'bold') return { ...VOLUME_DEFAULTS };
  if (typeof v !== 'object' || Array.isArray(v)) throw new StudioError('bad-argument', 'volume is "bold" or an object of settings.', { volume: v });
  const out = { ...VOLUME_DEFAULTS, ...v };
  for (const k of ['shadow', 'deep', 'highlight', 'strength', 'far', 'ground']) {
    if (!Number.isFinite(out[k]) || out[k] < 0 || out[k] > 1) throw new StudioError('bad-argument', `volume.${k} is a number from 0 to 1.`, { volume: v });
  }
  for (const k of ['tint', 'skinTint']) if (!HEX.test(out[k])) throw new StudioError('bad-argument', `volume.${k} is a #rrggbb colour.`, { volume: v });
  if (!Number.isFinite(out.from)) throw new StudioError('bad-argument', 'volume.from is an angle in degrees.', { volume: v });
  return out;
}

/**
 * The parts with bold volume.
 * @param {any[]} parts  the figure's parts, back to front
 * @param {ReturnType<typeof volumeOf>} v
 * @param {{ hex: (c: string) => string, chest: string, head: { at: number[], w: number, h: number } }} ctx
 */
export function withVolume(parts, v, { hex, chest, head }) {
  const out = parts.map(part => {
    if (!part.shapes?.length) return part;
    const far = v.far > 0 && /Back$/.test(part.name);
    let shapes = part.shapes.map(s => {
      const f = typeof s.fill === 'string' && s.fill !== 'none' ? hex(s.fill) : null;
      return f && HEX.test(f) ? { ...s, fill: far ? mix(f, multiply(f, '#8f8fb8'), v.far) : f } : { ...s };
    });
    const base = shapes[0].fill;
    if (typeof base === 'string' && HEX.test(base)) {
      // the soft painted shading goes: flat shapes darker than the base, with no line of their own
      shapes = [shapes[0], ...shapes.slice(1).filter(s => !(s.stroke === false && typeof s.fill === 'string' && HEX.test(s.fill) && luma(s.fill) < luma(base) - 4))];
      shapes[0] = { ...shapes[0], shade: false, cel: { shadow: v.shadow, deep: v.deep, highlight: v.highlight, rim: 0, tint: skinLike(base) ? v.skinTint : v.tint, strength: v.strength, from: v.from } };
    }
    return { ...part, shapes };
  });
  if (v.chin) {
    // Under the jaw, on the chest: a crescent following the chin line.
    const w = r2(head.w * 0.58), h = r2(head.h * 0.13);
    const tone = multiply(chest, mix('#ffffff', skinLike(chest) ? v.skinTint : v.tint, v.strength));
    const i = out.findIndex(p => p.name === 'head');
    out.splice(i < 0 ? out.length : i, 0, { name: 'chinShadow', parent: 'body', box: [w, h],
      offset: [r2(head.at[0] + head.w * 0.1), r2(head.at[1] - head.h * 0.44)],
      shapes: [{ path: `M0 ${r2(h * 0.15)} Q${r2(w * 0.5)} ${r2(h * 1.15)} ${w} 0 Q${r2(w * 0.9)} ${r2(h * 0.85)} ${r2(w * 0.5)} ${r2(h * 0.95)} Q${r2(w * 0.15)} ${r2(h * 0.85)} 0 ${r2(h * 0.15)} Z`, fill: tone, stroke: false, shade: false }] });
  }
  if (v.ground > 0) {
    const w = r2(head.w * 2.1), h = r2(head.h * 0.18);
    out.unshift({ name: 'groundShadow', box: [w, h], offset: [r2(head.w * 0.05), r2(h * 0.25)],
      shapes: [{ ellipse: [r2(w / 2), r2(h / 2), r2(w / 2 - 1), r2(h / 2 - 1)], fill: '#3a3050', stroke: false, shade: false, opacity: v.ground }] });
  }
  return out;
}
