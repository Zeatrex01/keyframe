// Layered 2.5D depth, written as one number per layer instead of hand-placed keys.
//
// A bone's translate may be given as a request instead of keys:
//   bones: { nose: { translate: { parallax: 'face', depth: 0.5 } } }
// The bone then slides `depth` times as far as the named bone does in this clip: a layer that sits
// in front of the turning plane moves more (depth above the plane's own share), one behind it less,
// and one on the far side of the turn's centre moves the other way (negative depth). This is how a
// head made of flat layers turns (Live2D's angle parameters, Spine's 2.5D face rigs): one control
// moves, every layer follows by its depth. `delay` (seconds) lets soft layers such as hair arrive a
// frame or two late; `axes` limits the slide to x or y. The result is baked to ordinary translate
// keys here, so the delivery carries plain Spine data and nothing at runtime.
//
// Pure: no I/O. The only input is the clip as written.

import { StudioError } from '../shared/errors.js';
import { valueAt } from './follow.js';
import { fitKeys } from '../understand/track.js';

const fail = (where, message) => { throw new StudioError('bad-animation', `${where}: ${message}`, { where }); };
const KNOWN = ['parallax', 'depth', 'delay', 'axes'];

export const isParallax = value => value !== null && typeof value === 'object' && !Array.isArray(value) && 'parallax' in value;

// The last key time anywhere in the clip.
function durationOf(node) {
  let end = 0;
  const walk = value => { if (Array.isArray(value)) value.forEach(walk); else if (value && typeof value === 'object') { if (typeof value.time === 'number') end = Math.max(end, value.time); Object.values(value).forEach(walk); } };
  walk(node);
  return end;
}

/**
 * Replace every parallax request in `animation.bones` with translate keys. Mutates `animation`.
 * @returns {Array<object>} one report per layer: its leader, depth, delay and keys
 */
export function bakeParallax(animation, { fps = 30 } = {}) {
  const bones = animation.bones ?? {};
  const requests = [];
  for (const [bone, channels] of Object.entries(bones)) {
    if (!channels || typeof channels !== 'object' || Array.isArray(channels)) continue;
    for (const [channel, value] of Object.entries(channels)) if (isParallax(value)) {
      if (channel !== 'translate') fail(`bones/${bone}/${channel}`, 'only translate takes a parallax request; write keys here.');
      requests.push(bone);
    }
  }
  if (!requests.length) return [];
  const duration = durationOf(animation), reports = [], state = new Map();

  const bake = bone => {
    const where = `bones/${bone}/translate`;
    if (state.get(bone) === 'done') return;
    if (state.get(bone) === 'baking') fail(where, 'parallax layers follow each other in a circle.');
    state.set(bone, 'baking');
    const request = bones[bone].translate;
    for (const key of Object.keys(request)) if (!KNOWN.includes(key)) fail(where, `"${key}" is not part of a parallax request (${KNOWN.join(', ')}).`);
    const { parallax: leaderName, depth, delay = 0, axes = 'xy' } = request;
    if (typeof leaderName !== 'string' || !leaderName) fail(where, 'parallax names the bone whose slide this layer follows (the face, a look control, a camera).');
    if (leaderName === bone) fail(where, 'a layer cannot follow itself.');
    if (typeof depth !== 'number' || !Number.isFinite(depth) || Math.abs(depth) > 4) fail(where, 'depth is a number from -4 to 4: 1 moves with the leader, 0.5 half as far, 0 stays, below 0 the other way.');
    if (typeof delay !== 'number' || !(delay >= 0 && delay <= 1)) fail(where, 'delay is 0 to 1 seconds (a frame or two, 0.03 to 0.07, for hair).');
    if (!['x', 'y', 'xy'].includes(axes)) fail(where, 'axes is x, y or xy.');
    const leader = bones[leaderName]?.translate;
    if (leader === undefined) fail(where, `"${leaderName}" has no translate keys in this clip to follow.`);
    if (isParallax(leader)) bake(leaderName);
    const keys = bones[leaderName].translate;
    if (!Array.isArray(keys) || !keys.length) fail(where, `"${leaderName}" translate has no keys.`);
    const kx = axes === 'y' ? 0 : depth, ky = axes === 'x' ? 0 : depth;
    let baked;
    if (!(delay > 0)) {
      // Same times and eases as the leader, every value scaled; Spine's absolute curve handles too.
      baked = keys.map((k, i) => {
        const x = (k.x ?? 0) * kx, y = (k.y ?? 0) * ky, out = { time: k.time ?? 0, x: +x.toFixed(3), y: +y.toFixed(3) };
        if (Array.isArray(k.curve)) {
          // Spine's absolute form: [cx1, cy1, cx2, cy2] for x, then the same for y; values scale.
          const c = k.curve.slice();
          for (const j of [1, 3]) if (c[j] !== undefined) c[j] *= kx;
          for (const j of [5, 7]) if (c[j] !== undefined) c[j] *= ky;
          out.curve = c.map(v => +v.toFixed(4));
        } else if (k.curve !== undefined) out.curve = k.curve;
        return out;
      });
    } else {
      // A late layer: sampled `delay` behind the leader (around the seam of a loop), refitted to keys.
      if (!(duration > 0)) fail(where, 'a delayed layer needs a leader that moves: no key in this clip is later than 0.');
      const lx = t => valueAt(keys, 'x', 0, t), ly = t => valueAt(keys, 'y', 1, t);
      const loops = Math.abs(lx(0) - lx(duration)) < 1e-6 && Math.abs(ly(0) - ly(duration)) < 1e-6;
      const back = t => { const u = t - delay; return u >= 0 ? u : loops ? u + duration : 0; };
      const count = Math.round(duration * fps) + 1, samples = [];
      for (let i = 0; i < count; i++) { const t = i / fps, b = back(t); samples.push({ time: +t.toFixed(4), x: lx(b) * kx, y: ly(b) * ky }); }
      const peak = Math.max(...samples.map(s => Math.max(Math.abs(s.x), Math.abs(s.y))));
      baked = ((peak < 0.01 ? null : fitKeys(samples, ['x', 'y'], Math.max(0.02, peak * 0.02), fps)) ?? [{ time: 0, x: 0, y: 0 }]).map(k => ({
        time: k.time, x: +(k.x ?? 0).toFixed(3), y: +(k.y ?? 0).toFixed(3), ...(k.curve ? { curve: { handles: k.curve } } : k.ease && k.ease !== 'linear' ? { curve: k.ease } : {}) }));
    }
    bones[bone].translate = baked;
    reports.push({ where, follows: leaderName, depth, ...(delay > 0 ? { delay } : {}), ...(axes !== 'xy' ? { axes } : {}), keys: baked.length });
    state.set(bone, 'done');
  };
  for (const bone of requests) bake(bone);
  return reports;
}
