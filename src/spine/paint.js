// Weight painting: bind a mesh to a chain of bones, with smooth falloff between them.
//
// Since 2026-11-12 painting weights is the studio's job, so a body, a tail or a
// ribbon can bend instead of being cut into rigid pieces.
//
// What it does, in order:
//   1. Finds the attachment. A region can be turned into a grid mesh first (`grid: [cols, rows]`):
//      the picture is the same, it just gets vertices that can bend.
//   2. Takes every vertex to the world, in the setup pose.
//   3. Gives each vertex a raw weight per bone from its distance to that bone's segment
//      (origin to tip): w = 1 / (d + soft)^falloff. Near a joint two bones share it; far from
//      every bone but one, that bone owns it.
//   4. Smooths the weights over the mesh's own edges (each pass mixes a vertex with its
//      neighbours), so the bend spreads over a band instead of folding at one row of vertices.
//   5. Keeps the strongest `maxInfluences` per vertex, drops crumbs, sums each vertex to 1.
//   6. Writes each influence's position in its bone's own space, derived from the vertex's world
//      point. Because every influence points at the same world point and the weights sum to 1,
//      the setup pose is unchanged by construction; this is measured and refused if not.
//
// Pure: the caller passes the setup-pose bones (poseSetup from the runtime).

import { StudioError } from '../shared/errors.js';
import { skinsOf } from './check.js';
import { decodeVertices, encodeVertices, isWeighted, signature, MAX_GPU_INFLUENCES } from './weights.js';
import { deformAnimation } from './weight-repair.js';

export const PAINT_MARKER = '_kfPaint';
export const PAINT_MODES = Object.freeze(['distance', 'hinge', 'bisector']);
export const HINGE_PROFILES = Object.freeze(['smoothstep', 'linear']);
const round = (v, digits = 4) => Math.round(v * 10 ** digits) / 10 ** digits;
const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const linearstep = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));

/** The attachment a request names, by skin, slot and attachment; ambiguity is refused. */
export function findAttachment(sk, { skin, slot, attachment }) {
  if (!slot || !attachment) throw new StudioError('bad-argument', 'Name the slot and the attachment to paint.');
  const found = [];
  for (const s of skinsOf(sk)) {
    if (skin && s.name !== skin) continue;
    const a = s.attachments?.[slot]?.[attachment];
    if (a) found.push({ skin: s.name, slot, attachment, value: a });
  }
  if (!found.length) throw new StudioError('attachment-not-found', `No attachment "${attachment}" in slot "${slot}"${skin ? ` of skin "${skin}"` : ''}.`, { slot, attachment, skin: skin ?? null });
  if (found.length > 1) throw new StudioError('attachment-ambiguous', `"${slot}/${attachment}" exists in ${found.length} skins (${found.map(f => f.skin).join(', ')}); name the skin.`, { skins: found.map(f => f.skin) });
  return found[0];
}

const worldOf = (bone, x, y) => ({ x: bone.matrix.a * x + bone.matrix.b * y + bone.worldX, y: bone.matrix.c * x + bone.matrix.d * y + bone.worldY });
function toBone(bone, p) {
  const { a, b, c, d } = bone.matrix, det = a * d - b * c;
  if (!(Math.abs(det) > 1e-12)) throw new StudioError('degenerate-bone', `Bone "${bone.name}" has a zero scale in the setup pose; a position in its space is undefined.`, { bone: bone.name });
  const dx = p.x - bone.worldX, dy = p.y - bone.worldY;
  return { x: (d * dx - b * dy) / det, y: (a * dy - c * dx) / det };
}

/**
 * A region as a grid mesh: (cols+1) x (rows+1) vertices, the hull first in order around the edge
 * (Spine requires it), then the inner vertices. Local positions in the slot bone's space, exactly
 * where the region's corners and inner points are drawn.
 */
export function gridFromRegion(region, cols, rows) {
  const w = region.width, h = region.height;
  if (!(w > 0 && h > 0)) throw new StudioError('bad-region', 'The region has no width or height to grid.');
  const sx = region.scaleX ?? 1, sy = region.scaleY ?? 1, r = (region.rotation ?? 0) * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
  const local = (u, v) => { const x = (u - 0.5) * w * sx, y = (0.5 - v) * h * sy; return { x: (region.x ?? 0) + x * cos - y * sin, y: (region.y ?? 0) + x * sin + y * cos }; };
  const key = (i, j) => `${i},${j}`, order = [];
  for (let i = 0; i <= cols; i++) order.push([i, 0]);
  for (let j = 1; j <= rows; j++) order.push([cols, j]);
  for (let i = cols - 1; i >= 0; i--) order.push([i, rows]);
  for (let j = rows - 1; j >= 1; j--) order.push([0, j]);
  const hull = order.length;
  for (let j = 1; j < rows; j++) for (let i = 1; i < cols; i++) order.push([i, j]);
  const index = new Map(order.map(([i, j], k) => [key(i, j), k]));
  const uvs = [], points = [], triangles = [];
  for (const [i, j] of order) { const u = i / cols, v = j / rows; uvs.push(round(u, 6), round(v, 6)); points.push(local(u, v)); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = index.get(key(i, j)), b = index.get(key(i + 1, j)), c = index.get(key(i + 1, j + 1)), d = index.get(key(i, j + 1));
    triangles.push(a, b, c, a, c, d);
  }
  return { uvs, points, triangles, hull };
}

// Distance from a point to a bone's segment in the world (a bone without length is a point).
function segmentDistance(p, s) {
  const dx = s.tx - s.x, dy = s.ty - s.y, len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - s.x) * dx + (p.y - s.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (s.x + t * dx), p.y - (s.y + t * dy));
}

function projectSegment(p, s) {
  const dx = s.tx - s.x, dy = s.ty - s.y, len2 = dx * dx + dy * dy;
  const t = ((p.x - s.x) * dx + (p.y - s.y) * dy) / len2;
  const c = Math.max(0, Math.min(1, t));
  return { t, c, d: Math.hypot(p.x - (s.x + c * dx), p.y - (s.y + c * dy)) };
}

// Non-degenerate chain segments for hinge/bisector modes: a zero-length interior bone points to the
// next bone; a zero-length tip bone (a hand or foot set by click) reaches along its own direction to the
// farthest vertex in front of it, so the last joint still gets its band.
function chainSegments(segments, world) {
  const out = segments.map((s, k) => {
    const len = Math.hypot(s.tx - s.x, s.ty - s.y);
    if (len > 1e-3) return { x: s.x, y: s.y, tx: s.tx, ty: s.ty, len };
    if (k + 1 < segments.length) {
      const n = segments[k + 1], nlen = Math.hypot(n.x - s.x, n.y - s.y);
      if (nlen > 1e-3) return { x: s.x, y: s.y, tx: n.x, ty: n.y, len: nlen };
      return { x: s.x, y: s.y, tx: s.tx, ty: s.ty, len };
    }
    const dl = Math.hypot(s.dx, s.dy);
    if (dl > 1e-9) {
      const ux = s.dx / dl, uy = s.dy / dl;
      const reach = Math.max(...world.map(p => (p.x - s.x) * ux + (p.y - s.y) * uy));
      if (reach > 1e-3) return { x: s.x, y: s.y, tx: s.x + ux * reach, ty: s.y + uy * reach, len: reach };
    }
    return { x: s.x, y: s.y, tx: s.tx, ty: s.ty, len };
  });
  return out.every(s => s.len > 1e-3) ? out : null;
}

// Hinge and bisector read `bones` as one chain from root to tip. Listed in another order, the same chain is
// put root first; bones that are not on one parent line (siblings, two limbs) are refused, because the
// arc along the chain would mean nothing.
function chainOrder(sk, chosen, boneIndex) {
  const parentOf = i => (sk.bones[i].parent == null ? -1 : boneIndex.get(sk.bones[i].parent) ?? -1);
  const depth = i => { let d = 0; for (let p = parentOf(i); p >= 0; p = parentOf(p)) d++; return d; };
  const isAncestor = (a, b) => { for (let p = parentOf(b); p >= 0; p = parentOf(p)) if (p === a) return true; return false; };
  const order = chosen.map((i, k) => ({ i, k, d: depth(i) })).sort((a, b) => a.d - b.d).map(e => e.k);
  for (let j = 1; j < order.length; j++) {
    const a = chosen[order[j - 1]], b = chosen[order[j]];
    if (!isAncestor(a, b)) return { order: null, broken: [sk.bones[a].name, sk.bones[b].name] };
  }
  return { order };
}

// Continuous arc-coordinate hinge weights: rigid proximal/distal links with a smooth band at each joint.
function hingeWeights(world, chain, hingeBlend, hingeProfile) {
  const ramp = hingeProfile === 'linear' ? linearstep : smoothstep;
  if (chain.length === 2) {
    const [s0, s1] = chain;
    const band = Math.max(1, Math.min(s0.len, s1.len) * 0.08);
    const half = Math.max(0.5, hingeBlend * Math.min(s0.len, s1.len));
    return world.map(p => {
      const u = projectSegment(p, s0), l = projectSegment(p, s1);
      const ownLower = smoothstep(-band, band, u.d - l.d);
      const arc = Math.min(1, u.t) * s0.len * (1 - ownLower) + (s0.len + Math.max(0, l.t) * s1.len) * ownLower;
      const distal = ramp(s0.len - half, s0.len + half, arc);
      return [1 - distal, distal];
    });
  }
  const cum = [0];
  for (let k = 0; k < chain.length - 1; k++) cum.push(cum[k] + chain[k].len);
  const band = Math.max(1, Math.min(...chain.map(s => s.len)) * 0.08);
  const halves = chain.slice(1).map((s, j) => Math.max(0.5, hingeBlend * Math.min(chain[j].len, s.len)));
  return world.map(p => {
    const proj = chain.map(s => projectSegment(p, s));
    const minD = Math.min(...proj.map(q => q.d));
    const rawOwn = proj.map(q => Math.exp(-(q.d - minD) / band));
    const ownSum = rawOwn.reduce((a, b) => a + b, 0);
    let arc = 0;
    for (let k = 0; k < chain.length; k++) {
      const localT = k === 0 ? Math.min(1, proj[k].t) : k === chain.length - 1 ? Math.max(0, proj[k].t) : proj[k].c;
      arc += (rawOwn[k] / ownSum) * (cum[k] + localT * chain[k].len);
    }
    const steps = halves.map((half, j) => ramp(cum[j + 1] - half, cum[j + 1] + half, arc));
    const w = chain.map((_, k) => (k === 0 ? 1 - steps[0] : k === chain.length - 1 ? steps[steps.length - 1] : Math.max(0, steps[k - 1] - steps[k])));
    const sum = w.reduce((a, b) => a + b, 0);
    return sum > 0 ? w.map(v => v / sum) : w.map((_, k) => (k === 0 ? 1 : 0));
  });
}

// Bisector-plane hinge weights for a bent 2-bone limb: separates upper and lower links cleanly across a fold.
function bisectorWeights(world, chain, hingeBlend, hingeProfile) {
  const [s0, s1] = chain;
  const bx = (s0.tx - s0.x) / s0.len + (s1.tx - s1.x) / s1.len;
  const by = (s0.ty - s0.y) / s0.len + (s1.ty - s1.y) / s1.len;
  const norm = Math.hypot(bx, by);
  if (norm <= 1e-3) return hingeWeights(world, chain, hingeBlend, hingeProfile);
  const ramp = hingeProfile === 'linear' ? linearstep : smoothstep;
  const band = Math.max(0.5, hingeBlend * Math.min(s0.len, s1.len) * (norm / 2));
  return world.map(p => {
    const signed = ((p.x - s1.x) * bx + (p.y - s1.y) * by) / norm;
    const distal = ramp(-band, band, signed);
    return [1 - distal, distal];
  });
}

/**
 * Paint one attachment. Returns the new attachment and a report; the skeleton is not touched.
 * @param {object} sk parsed skeleton
 * @param {object} request { skin?, slot, attachment, bones: string[], grid?: [cols, rows], mode?, hingeBlend?, hingeProfile?, falloff?, smooth?, maxInfluences? }
 * @param {{ setupBones: Array }} options the bones of poseSetup(data), in the skeleton's order
 */
export function paintWeights(sk, request, { setupBones }) {
  const { bones: listed, grid, mode = 'distance', hingeBlend = 0.25, hingeProfile = 'smoothstep', falloff = 2.5, maxInfluences = 3 } = request ?? {};
  const smooth = request?.smooth ?? (mode === 'distance' ? 3 : 0);
  if (!Array.isArray(listed) || !listed.length) throw new StudioError('bad-argument', '`bones` lists the bones the mesh bends with (at least one), usually a chain from the root of the part to its tip.');
  if (!PAINT_MODES.includes(mode)) throw new StudioError('bad-argument', `mode must be one of ${PAINT_MODES.join(', ')}; default "distance".`);
  if (mode === 'hinge' && listed.length < 2) throw new StudioError('bad-argument', 'mode "hinge" requires at least 2 bones in `bones`.');
  if (mode === 'bisector' && listed.length !== 2) throw new StudioError('bad-argument', 'mode "bisector" requires exactly 2 bones in `bones` (upper and lower limb).');
  if (!(hingeBlend >= 0.05 && hingeBlend <= 0.8)) throw new StudioError('bad-argument', 'hingeBlend is 0.05 (tight crease) to 0.8 (wide bend); default 0.25.');
  if (!HINGE_PROFILES.includes(hingeProfile)) throw new StudioError('bad-argument', `hingeProfile must be one of ${HINGE_PROFILES.join(', ')}; default "smoothstep".`);
  if (!(falloff >= 0.5 && falloff <= 8)) throw new StudioError('bad-argument', 'falloff is 0.5 (soft, wide blend) to 8 (sharp, short blend); default 2.5.');
  if (!(Number.isInteger(smooth) && smooth >= 0 && smooth <= 20)) throw new StudioError('bad-argument', 'smooth is a number of passes, 0 to 20; default 3 (0 for hinge/bisector).');
  if (!(Number.isInteger(maxInfluences) && maxInfluences >= 1 && maxInfluences <= MAX_GPU_INFLUENCES)) throw new StudioError('bad-argument', `maxInfluences is 1 to ${MAX_GPU_INFLUENCES} (what mobile GPUs skin); default 3.`);
  const boneIndex = new Map(sk.bones.map((b, i) => [b.name, i]));
  let names = listed;
  let chosen = names.map(name => { if (!boneIndex.has(name)) throw new StudioError('unknown-bone', `No bone named "${name}".`, { bone: name }); return boneIndex.get(name); });
  if (new Set(chosen).size !== chosen.length) throw new StudioError('bad-argument', 'A bone is listed twice in `bones`.');
  let reordered = false;
  if (mode !== 'distance') {
    const { order, broken } = chainOrder(sk, chosen, boneIndex);
    if (!order) throw new StudioError('not-a-chain', `mode "${mode}" needs \`bones\` on one parent line from root to tip (an upper arm, its forearm, its hand); "${broken[0]}" is not an ancestor of "${broken[1]}". Use mode "distance" for bones that are not one chain.`, { bones: listed });
    reordered = order.some((k, j) => k !== j);
    chosen = order.map(k => chosen[k]);
    names = order.map(k => names[k]);
  }
  const sameRig = Array.isArray(setupBones) && setupBones.length === sk.bones.length && setupBones.every((b, i) => b?.name === sk.bones[i].name);
  if (!sameRig) throw new StudioError('bone-world-mismatch', 'setupBones must be the setup pose of this skeleton, bone for bone.');

  const target = findAttachment(sk, request);
  const where = { skin: target.skin, slot: target.slot, attachment: target.attachment };
  const type = target.value.type ?? 'region';
  if (type !== 'mesh' && type !== 'region') throw new StudioError('not-paintable', `${target.slot}/${target.attachment} is a ${type}; only meshes and regions (turned into a grid) can be painted.`, where);
  if (type === 'region' && !grid) throw new StudioError('needs-grid', `${target.slot}/${target.attachment} is a flat image (region). Pass grid: [columns, rows] to turn it into a mesh that can bend; more cells along the bend give a smoother curve.`, where);
  if (type === 'mesh' && grid) throw new StudioError('bad-argument', `${target.slot}/${target.attachment} is already a mesh; its own vertices are painted, grid applies to regions only.`, where);
  if (grid && !(Array.isArray(grid) && grid.length === 2 && grid.every(n => Number.isInteger(n) && n >= 1 && n <= 40))) throw new StudioError('bad-argument', 'grid is [columns, rows], each 1 to 40.');
  if (type === 'mesh') {
    const animation = deformAnimation(sk, { skin: target.skin, slot: target.slot, attachment: target.attachment });
    if (animation) throw new StudioError('mesh-has-deform', `${target.slot}/${target.attachment} has deform keys (animation "${animation}"); they are offsets against the current vertices and would be wrong after painting.`, { ...where, animation });
  }
  const slotData = sk.slots.find(s => s.name === target.slot);
  if (!slotData) throw new StudioError('unknown-slot', `No slot named "${target.slot}".`, where);
  const slotBone = setupBones[boneIndex.get(slotData.bone)];

  // 1-2. the vertices in the world, and the mesh they belong to
  let mesh, world;
  if (type === 'region') {
    const g = gridFromRegion(target.value, grid[0], grid[1]);
    world = g.points.map(p => worldOf(slotBone, p.x, p.y));
    const { x, y, rotation, scaleX, scaleY, width, height, ...rest } = target.value;
    mesh = { ...rest, type: 'mesh', uvs: g.uvs, triangles: g.triangles, hull: g.hull, width, height };
  } else {
    const decoded = decodeVertices(target.value);
    if (!decoded) throw new StudioError('mesh-malformed', `The vertices of ${target.slot}/${target.attachment} cannot be decoded.`, where);
    world = decoded.weighted
      ? decoded.vertices.map(v => { const s = v.influences.reduce((a, e) => a + e.weight, 0); let x = 0, y = 0; for (const e of v.influences) { const p = worldOf(setupBones[e.bone], e.x, e.y); x += e.weight * p.x; y += e.weight * p.y; } return { x: x / s, y: y / s }; })
      : decoded.vertices.map(v => worldOf(slotBone, v.x, v.y));
    mesh = structuredClone(target.value);
  }

  // 3. raw weights: inverse distance to each bone segment, or analytical hinge/bisector band
  const segments = chosen.map(i => { const b = setupBones[i], len = sk.bones[i].length ?? 0; return { x: b.worldX, y: b.worldY, tx: b.worldX + b.matrix.a * len, ty: b.worldY + b.matrix.c * len, len, dx: b.matrix.a, dy: b.matrix.c }; });
  let weights;
  if (mode === 'distance') {
    const lengths = segments.map(s => s.len).filter(l => l > 0);
    const span = Math.max(...world.map(p => p.x)) - Math.min(...world.map(p => p.x)) + Math.max(...world.map(p => p.y)) - Math.min(...world.map(p => p.y));
    const soft = Math.max(1, 0.15 * (lengths.length ? lengths.reduce((a, b) => a + b, 0) / lengths.length : span / 4));
    weights = world.map(p => { const raw = segments.map(s => 1 / (segmentDistance(p, s) + soft) ** falloff), sum = raw.reduce((a, b) => a + b, 0); return raw.map(w => w / sum); });
  } else {
    const chain = chainSegments(segments, world);
    if (!chain) throw new StudioError('bad-argument', `mode "${mode}" needs bones that point along the part: a zero-length bone with nothing after it and no art in front of it gives the chain no direction (set its length or use mode "distance").`, where);
    weights = mode === 'bisector'
      ? bisectorWeights(world, chain, hingeBlend, hingeProfile)
      : hingeWeights(world, chain, hingeBlend, hingeProfile);
  }

  // 4. smoothing over the mesh's own edges
  const neighbours = world.map(() => new Set());
  const tri = mesh.triangles;
  for (let t = 0; t + 2 < tri.length; t += 3) for (const [a, b] of [[tri[t], tri[t + 1]], [tri[t + 1], tri[t + 2]], [tri[t + 2], tri[t]]]) { neighbours[a].add(b); neighbours[b].add(a); }
  for (let pass = 0; pass < smooth; pass++) {
    weights = weights.map((w, v) => { const n = [...neighbours[v]]; if (!n.length) return w; return w.map((value, k) => 0.5 * value + 0.5 * n.reduce((a, u) => a + weights[u][k], 0) / n.length); });
  }

  // 5. the strongest few, no crumbs, each vertex sums to 1
  const influences = weights.map(w => {
    let kept = w.map((weight, k) => ({ k, weight })).sort((a, b) => b.weight - a.weight).slice(0, maxInfluences).filter((e, i) => i === 0 || e.weight >= 0.01);
    const sum = kept.reduce((a, e) => a + e.weight, 0);
    kept = kept.map(e => ({ k: e.k, weight: round(e.weight / sum, 5) }));
    const drift = 1 - kept.reduce((a, e) => a + e.weight, 0);
    kept[0].weight = round(kept[0].weight + drift, 5);
    return kept;
  });

  // 6. each influence's position in its bone's space, from the vertex's world point
  const decodedOut = { weighted: true, vertices: influences.map((list, v) => ({ influences: list.map(e => { const bone = setupBones[chosen[e.k]], p = toBone(bone, world[v]); return { bone: chosen[e.k], x: round(p.x), y: round(p.y), weight: e.weight }; }) })) };
  mesh.vertices = encodeVertices(decodedOut);
  if (!isWeighted(mesh)) throw new StudioError('invariant-violation', 'The painted mesh did not come out in the weighted form; nothing was produced.', where);

  // the proof: the setup pose did not move
  let drift = 0;
  decodedOut.vertices.forEach((v, i) => { let x = 0, y = 0; for (const e of v.influences) { const p = worldOf(setupBones[e.bone], e.x, e.y); x += e.weight * p.x; y += e.weight * p.y; } drift = Math.max(drift, Math.hypot(x - world[i].x, y - world[i].y)); });
  if (drift > 0.01) throw new StudioError('setup-moved', `Painting would move a vertex ${drift.toFixed(3)} units in the setup pose; nothing was produced.`, { ...where, drift });

  const owner = names.map((name, k) => ({ bone: name, vertices: influences.filter(list => list[0].k === k).length, share: round(influences.reduce((a, list) => a + (list.find(e => e.k === k)?.weight ?? 0), 0) / influences.length, 3) }));
  const blended = influences.filter(list => list.length > 1).length;
  return {
    target: where,
    attachment: mesh,
    sourceSignature: signature(target.value),
    report: {
      ...where,
      ...(type === 'region' ? { madeMesh: { grid, vertices: world.length, triangles: mesh.triangles.length / 3 } } : { vertices: world.length }),
      bones: owner,
      blendedVertices: blended,
      maxInfluences: Math.max(...influences.map(l => l.length)),
      setupDrift: round(drift, 5),
      settings: mode === 'distance'
        ? { mode, falloff, smooth, maxInfluences }
        : { mode, hingeBlend, hingeProfile, smooth, maxInfluences },
      ...(reordered ? { reordered: { listed, used: names, why: 'hinge and bisector read bones from root to tip' } } : {}),
      ...(owner.some(o => o.share === 0) ? { note: `Some listed bones carry nothing (${owner.filter(o => o.share === 0).map(o => o.bone).join(', ')}): they are far from every vertex. Check the bones sit inside the art.` } : {}),
    },
  };
}

/**
 * The painted attachment put in place, with a record so a later rebuild can carry it (or let the base win).
 * @param {object} sk
 * @param {object} result
 * @param {{ baseSkeleton?: object, baseName?: string | null, time?: string | null }} [options]
 */
export function applyPaint(sk, result, { baseSkeleton, baseName = null, time = null } = {}) {
  const out = structuredClone(sk);
  const { skin, slot, attachment } = result.target;
  const place = skinsOf(out).find(s => s.name === skin)?.attachments?.[slot];
  if (!place?.[attachment] || signature(place[attachment]) !== result.sourceSignature) throw new StudioError('stale-paint', `${slot}/${attachment} is not the attachment this paint was computed from; paint again.`, result.target);
  place[attachment] = result.attachment;
  let baseSignature = null;
  if (baseSkeleton) { try { baseSignature = signature(findAttachment(baseSkeleton, result.target).value); } catch { baseSignature = null; } }
  out[PAINT_MARKER] = { ...(out[PAINT_MARKER] ?? {}), [`${skin}/${slot}/${attachment}`]: { baseSignature, base: baseName, bones: result.report.bones.map(b => b.bone), time } };
  return out;
}

/** Carry painted attachments from the previous delivery onto a skeleton rebuilt from the base. */
export function carryPaints(out, previous) {
  const kept = [], dropped = [], records = previous?.[PAINT_MARKER];
  if (!records || typeof records !== 'object') return { kept, dropped };
  const carried = {};
  for (const [key, record] of Object.entries(records)) {
    const [skin, slot, ...rest] = key.split('/'), attachment = rest.join('/');
    const painted = skinsOf(previous).find(s => s.name === skin)?.attachments?.[slot]?.[attachment];
    const fromBase = skinsOf(out).find(s => s.name === skin)?.attachments?.[slot];
    if (!painted || !fromBase?.[attachment]) { dropped.push({ attachment: key, reason: painted ? 'missing-in-base' : 'missing-in-previous' }); continue; }
    if (record?.baseSignature && record.baseSignature !== signature(fromBase[attachment])) { dropped.push({ attachment: key, reason: 'base-changed' }); continue; }
    fromBase[attachment] = structuredClone(painted);
    carried[key] = record;
    kept.push(key);
  }
  if (kept.length) out[PAINT_MARKER] = { ...(out[PAINT_MARKER] ?? {}), ...carried };
  return { kept, dropped };
}
