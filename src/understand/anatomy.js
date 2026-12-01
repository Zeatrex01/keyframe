// Legs that a body could not have: a knee that bends the wrong way, a foot turned around, and a foot
// that stands on the ground with its toes in the air. They are errors whatever the motion means, and
// they kept coming back in drawn fighters (a pose writes the knee one way and the foot the other),
// because nothing measured them: the motion checks read rhythm, not anatomy.
//
// A leg is found from the rig: a foot bone (named foot, feet or toe), the bone it hangs from (the
// shin) and the one above that (the thigh), one of the two named like a leg. Hip, knee and ankle
// are the three bones' origins on the posed skeleton.
//
// Where the toes point comes from the foot's own art: the centre of the regions drawn on the foot
// and the bones under it (a boot, a sabaton), seen from the ankle in the setup pose. A foot is drawn
// longer in front of the ankle than behind it, so that centre lies toward the toes. When the art is
// centred on the ankle (or there is none) the foot bone's own direction is used.
//
// FORWARD is read from the setup pose, where the figure stands as drawn: the side of the shin its
// toes are on. Then three things a leg cannot do:
// - knee-backwards: the shin turns FORWARD from the thigh (toward the toes' side) by more than
//   MIN_BEND degrees. A knee only bends back.
// - foot-reversed: the toes sit behind the line of the shin by more than REVERSED degrees. An ankle
//   stops at the toes pointed straight down along the shin.
// - foot-toe-up: a foot near the ground whose toes rise more than TOE_UP degrees above the flat
//   setup foot, for longer than a heel strike lasts. It stands on its heel.
// A mirrored skeleton (a negative scale) turns every side around; the sides are read in its space.
//
// Honesty: a bird's leg or a dog's hind leg bends "backwards" at what reads as a knee. The finding
// says so instead of pretending to know the creature. Pure and isomorphic.

import { compileSkeleton, Pose, regionVertices } from '../engine/index.js';

const FPS = 30;
const FOOT = /foot|feet|toe/i;
const LEG = /leg|thigh|shin|knee|calf|femur|tibia/i;
const NOT_A_FOOT = /target|(^|[_\-.\s])ik([_\-.\s\d]|$)|ctrl|control/i;
/** A knee bent less than this (degrees between thigh and shin) is straight: its side means nothing. */
export const MIN_BEND = 12;
/** Toes this far (degrees) above the flat setup foot, on the ground, are up. */
export const TOE_UP = 30;
/** A heel strike lasts a frame or two; toes up for longer than this is standing on the heel. */
export const TOE_UP_HOLD = 0.12;
/** Toes this far (degrees) behind the line of the shin are turned around: an ankle stops at pointed straight down it. */
export const REVERSED = 20;

const r1 = v => Math.round(v * 10) / 10 + 0;
const r3 = v => Math.round(v * 1000) / 1000 + 0;
const cross = (ax, ay, bx, by) => ax * by - ay * bx;
const toWorld = (b, [x, y]) => [x * b.a + y * b.b + b.worldX, x * b.c + y * b.d + b.worldY];
function toLocal(b, [x, y]) {
  const det = b.a * b.d - b.b * b.c || 1e-9, dx = x - b.worldX, dy = y - b.worldY;
  return [(dx * b.d - dy * b.b) / det, (dy * b.a - dx * b.c) / det];
}
const parentOf = (pose, bone) => (bone.data.parent === null || bone.data.parent === undefined ? null : pose.bones[bone.data.parent]);

/** The legs of a rig: foot, shin and thigh bones, with where the toes point in the foot's own space. */
function legsOf(pose) {
  const out = [];
  for (const foot of pose.bones) {
    const name = foot.data.name;
    if (!FOOT.test(name) || NOT_A_FOOT.test(name)) continue;
    const shin = parentOf(pose, foot);
    if (!shin || FOOT.test(shin.data.name)) continue;             // a toe under a foot: the foot is the leg's end
    const thigh = parentOf(pose, shin);
    if (!thigh || !parentOf(pose, thigh)) continue;               // the root is not a thigh
    if (!LEG.test(shin.data.name) && !LEG.test(thigh.data.name)) continue;
    // The art on the foot and on the bones under it, as one area-weighted centre.
    const under = new Set([foot]);
    for (const b of pose.bones) { let p = parentOf(pose, b); while (p) { if (p === foot) { under.add(b); break; } p = parentOf(pose, p); } }
    let sx = 0, sy = 0, sa = 0, width = 0;
    for (const slot of pose.slots) {
      const att = slot.attachment, bone = pose.bones[slot.data.bone];
      if (!att || att.type !== 'region' || !under.has(bone)) continue;
      const q = regionVertices(bone, att);
      const area = Math.abs(att.width * att.scaleX * att.height * att.scaleY);
      if (!(area > 0)) continue;
      const cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4;
      sx += cx * area; sy += cy * area; sa += area;
      width = Math.max(width, Math.abs(att.width * att.scaleX), Math.abs(att.height * att.scaleY));
    }
    let toe = [1, 0], from = 'bone';
    if (sa > 0) {
      const local = toLocal(foot, [sx / sa, sy / sa]);
      if (Math.hypot(local[0], local[1]) > Math.max(1, width * 0.12)) { toe = local; from = 'art'; }
    }
    out.push({ foot, shin, thigh, toe, from });
  }
  return out;
}

/** The pose at every sampled time of a clip, the setup pose first (time null). */
function* poses(model, pose, name) {
  pose.setupPose(); pose.updateWorld();
  yield null;
  const anim = model.animations.get(name);
  if (!anim || !(anim.duration > 0)) return;
  const steps = Math.max(2, Math.min(300, Math.ceil(anim.duration * FPS)));
  for (let i = 0; i <= steps; i++) {
    const time = anim.duration * i / steps;
    pose.apply(anim, time).updateWorld();
    yield time;
  }
}

function build(sk) {
  let model;
  try { model = compileSkeleton(sk); } catch { return null; }
  const pose = new Pose(model).updateWorld();
  const legs = legsOf(pose);
  return legs.length ? { model, pose, legs } : null;
}

/** Unit vector, or null when too short to have a direction. */
const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-6 ? [x / l, y / l] : null; };
/** Signed angle in degrees from u to v (counter-clockwise positive), both unit vectors. */
const turn = (u, v) => Math.atan2(cross(u[0], u[1], v[0], v[1]), u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI;
/** +1 or -1: whether the foot's world space is mirrored (a flipped skeleton turns every side around). */
const handed = b => Math.sign(b.a * b.d - b.b * b.c) || 1;

/** Thigh, shin and toe directions of one leg in the current pose; null when a part has no length. */
function measure(leg) {
  const thigh = unit(leg.shin.worldX - leg.thigh.worldX, leg.shin.worldY - leg.thigh.worldY);
  const shin = unit(leg.foot.worldX - leg.shin.worldX, leg.foot.worldY - leg.shin.worldY);
  const tip = toWorld(leg.foot, leg.toe);
  const T = [tip[0] - leg.foot.worldX, tip[1] - leg.foot.worldY];
  const toe = unit(T[0], T[1]);
  if (!thigh || !shin || !toe) return null;
  return { A: [leg.foot.worldX, leg.foot.worldY], T, knee: turn(thigh, shin), ankle: turn(shin, toe), hand: handed(leg.foot) };
}

// FORWARD: the side of the shin the toes are on in the setup pose (the figure stands as drawn), as
// +1 (counter-clockwise from the shin) or -1. A knee bends the other way: the shin turns BACK from
// the thigh. A foot keeps its toes on the forward side of the shin: pointed straight down along the
// shin at most, never past it.
function forwardOf(legs) {
  return new Map(legs.map(leg => { const m = measure(leg); return [leg, m && Math.abs(m.ankle) > 20 && Math.abs(m.ankle) < 160 ? Math.sign(m.ankle) * m.hand : 0]; }));
}

/**
 * Knees that bend forward (the shin turns toward the toes' side of the thigh), in the setup pose
 * (time null) and through a clip.
 * @param {object} sk  skeleton JSON
 * @param {string} name  the clip
 * @returns {Array<{ foot: string, knee: string, thigh: string, bend: number, time: number|null, frames: number }>}
 */
export function backwardKnees(sk, name) {
  const built = build(sk);
  if (!built) return [];
  const { model, pose, legs } = built;
  const forward = forwardOf(legs);
  const worst = new Map();
  for (const time of poses(model, pose, name)) {
    for (const leg of legs) {
      const m = measure(leg), f = forward.get(leg);
      if (!m || !f) continue;
      const bend = m.knee * f * m.hand;                  // > 0: the shin turns forward, the wrong way
      if (bend < MIN_BEND) continue;
      const w = worst.get(leg) ?? { bend: 0, time: null, frames: 0 };
      w.frames++;
      if (bend > w.bend) { w.bend = bend; w.time = time; }
      worst.set(leg, w);
    }
  }
  return [...worst].map(([leg, w]) => ({ foot: leg.foot.data.name, knee: leg.shin.data.name, thigh: leg.thigh.data.name,
    bend: r1(w.bend), time: w.time === null ? null : r3(w.time), frames: w.frames }));
}

/**
 * Feet turned around: toes that point behind the shin (more than REVERSED degrees past straight
 * down along it), which no ankle does.
 * @param {object} sk  skeleton JSON
 * @param {string} name  the clip
 * @returns {Array<{ foot: string, past: number, time: number|null, frames: number, toeFrom: 'art'|'bone' }>}
 */
export function reversedFeet(sk, name) {
  const built = build(sk);
  if (!built) return [];
  const { model, pose, legs } = built;
  const forward = forwardOf(legs);
  const worst = new Map();
  for (const time of poses(model, pose, name)) {
    for (const leg of legs) {
      const m = measure(leg), f = forward.get(leg);
      if (!m || !f) continue;
      const side = m.ankle * f * m.hand;                 // 90 standing flat, 180 pointed along the shin
      const past = side >= 0 ? 0 : -side;                // degrees the toes sit behind the shin line
      if (past < REVERSED) continue;
      const w = worst.get(leg) ?? { past: 0, time: null, frames: 0 };
      w.frames++;
      if (past > w.past) { w.past = past; w.time = time; }
      worst.set(leg, w);
    }
  }
  return [...worst].map(([leg, w]) => ({ foot: leg.foot.data.name, past: r1(w.past), time: w.time === null ? null : r3(w.time),
    frames: w.frames, toeFrom: leg.from }));
}

const elevation = T => Math.atan2(T[1], Math.abs(T[0]) || 1e-9) * 180 / Math.PI;

/**
 * Feet that stand on the ground with their toes up: more than TOE_UP degrees above the flat setup
 * foot, near the ground, for longer than a heel strike (longer still in a walk or run).
 * @param {object} sk  skeleton JSON
 * @param {string} name  the clip
 * @param {{ locomotion?: boolean }} [options]
 * @returns {Array<{ foot: string, angle: number, from: number, to: number }>}
 */
export function toesUp(sk, name, { locomotion = false } = {}) {
  const built = build(sk);
  if (!built) return [];
  const { model, pose, legs } = built;
  const flat = new Map(legs.map(leg => [leg, measure(leg)]));
  const ys = pose.bones.map(b => b.worldY);
  const height = Number(sk?.skeleton?.height) > 0 ? Number(sk.skeleton.height) : Math.max(1, Math.max(...ys) - Math.min(...ys));
  const tol = Math.max(2, height * 0.04);
  const frames = [];
  for (const time of poses(model, pose, name)) {
    if (time === null) continue;
    frames.push({ time, legs: legs.map(leg => { const m = measure(leg), f = flat.get(leg);
      return m && f ? { y: m.A[1], up: elevation(m.T) - elevation(f.T) } : { y: Infinity, up: 0 }; }) });
  }
  if (frames.length < 2) return [];
  const ground = Math.min(...frames.flatMap(f => f.legs.map(l => l.y)), ...legs.map(l => l.foot.worldY));
  const hold = locomotion ? 0.2 : TOE_UP_HOLD;
  const on = (f, li) => f.legs[li].y <= ground + tol && f.legs[li].up > TOE_UP;
  const out = [];
  legs.forEach((leg, li) => {
    let best = null;
    for (let i = 0; i < frames.length;) {
      if (!on(frames[i], li)) { i++; continue; }
      let j = i;
      while (j + 1 < frames.length && on(frames[j + 1], li)) j++;
      const span = frames[j].time - frames[i].time;
      const angle = Math.max(...frames.slice(i, j + 1).map(f => f.legs[li].up));
      if (span >= hold && (!best || angle > best.angle)) best = { foot: leg.foot.data.name, angle: r1(angle), from: r3(frames[i].time), to: r3(frames[j].time) };
      i = j + 1;
    }
    if (best) out.push(best);
  });
  return out;
}
