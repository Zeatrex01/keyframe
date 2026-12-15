// Ready-made motions: an idle, a walk, a run, a jump, a wave and a punch, built for the rig at
// hand instead of stored as clips. Bones are found by role from their names (body, head,
// upperArm / forearm / hand, thigh / shin / foot, each with a side: L / R, Left / Right, or Front /
// Back for a figure in profile; a prefix such as "hero_" is allowed), and every move is in
// degrees or in fractions of the rig's own height, so the same motion fits any size, any
// proportions and a rig built from the artist's own pictures.
//
// What a build can do depends on its bones: a waist-up figure has no legs to walk on, and a figure
// facing out cannot step in 2D without foreshortening; those are refused with what the rig has.
// Each clip is written to pass the studio's own action checks (src/understand/actions.js): an
// idle breathes, a walk bobs twice a cycle with legs that never stop mid-swing, a run leaves the
// ground, a jump crouches, rises a third of the height and falls fastest at the ground, a wave
// rises to the face and swings, a punch winds up, lands in a few frames and holds the hit.
//
// Pure: returns a clip; writing it goes through write_animation's proven path.

import { compileSkeleton, Pose } from '../engine/index.js';
import { StudioError } from '../shared/errors.js';

export const STARTERS = Object.freeze(['idle', 'walk', 'run', 'jump', 'wave', 'punch']);

const LIMB = /^(.*?)(upperArm|forearm|hand|thigh|shin|foot)(L|R|Left|Right|Front|Back)$/i;
const ROLE = { upperarm: 'upper', forearm: 'fore', hand: 'hand', thigh: 'thigh', shin: 'shin', foot: 'foot' };
const r1 = v => Math.round(v * 10) / 10;

/**
 * The figure's bones by role, and which way each side swings outward.
 * @param {object} sk skeleton JSON
 */
export function rigRoles(sk) {
  const names = (sk?.bones ?? []).map(b => b.name);
  const body = names.find(n => /(^|_)(body|torso|hips|pelvis)$/i.test(n));
  const head = names.find(n => /(^|_)head$/i.test(n));
  /** @type {Record<string, Record<string, string>>} */
  const sides = {};
  for (const n of names) {
    const m = LIMB.exec(n);
    if (!m) continue;
    const side = m[3].length === 1 ? m[3].toUpperCase() : m[3][0].toUpperCase() + m[3].slice(1).toLowerCase();
    (sides[side] ??= {})[ROLE[m[2].toLowerCase()]] = n;
  }
  const profile = 'Front' in sides || 'Back' in sides;
  // Where each limb sits in the setup pose: +1 when its side is to the right of the body (+x).
  let world = new Map();
  try {
    const pose = new Pose(compileSkeleton(sk)).updateWorld();
    world = new Map(pose.bones.map(b => [b.data.name, [b.worldX, b.worldY]]));
  } catch { /* the sides keep +1 / -1 by their letter */ }
  const bx = world.get(body)?.[0] ?? 0;
  const chain = (side, parts) => {
    const s = sides[side];
    if (!s || !parts.every(p => s[p])) return null;
    const x = world.get(s[parts[0]])?.[0];
    const out = Number.isFinite(x) && Math.abs(x - bx) > 1e-6 ? Math.sign(x - bx) : /^(L|Left)$/.test(side) ? 1 : -1;
    return { side, out, hip: Number.isFinite(x) ? x - bx : 0, ...Object.fromEntries(parts.map(p => [p, s[p]])) };
  };
  const pairs = profile ? ['Front', 'Back'] : ['R', 'L', 'Right', 'Left'];
  const arms = pairs.map(s => chain(s, ['upper', 'fore', 'hand'])).filter(Boolean);
  const legs = pairs.map(s => chain(s, ['thigh', 'shin', 'foot'])).filter(Boolean);
  const ys = [...world.values()].map(p => p[1]);
  const H = Number(sk?.skeleton?.height) > 0 ? Number(sk.skeleton.height) : (ys.length ? Math.max(...ys) - Math.min(...ys) : 100) || 100;
  const kind = legs.length >= 2 ? (profile ? 'side' : 'front') : 'bust';
  return { body, head, arms, legs, H, kind };
}

/** What each kind of figure can do: a bust has no legs; a figure facing out cannot step in 2D. */
const CAN = { side: STARTERS, front: ['idle', 'wave', 'punch'], bust: ['idle', 'wave', 'punch'] };

const key = (time, value, curve) => ({ time: r1(time * 1000) / 1000, value: r1(value), ...(curve ? { curve } : {}) });
const move = (time, x, y, curve) => ({ time: r1(time * 1000) / 1000, x: r1(x), y: r1(y), ...(curve ? { curve } : {}) });
/** Rotate keys from [time, value] pairs, every key with the same curve. */
const turns = (pairs, curve) => pairs.map(([t, v]) => key(t, v, curve));

/**
 * A ready-made motion for this rig.
 * @param {object} sk skeleton JSON (the base the clip goes on)
 * @param {string} motion one of STARTERS
 * @returns {{ clip: object, loop: boolean, plant?: any[], rig: string, bones: string[] }}
 */
export function starterMotion(sk, motion) {
  if (!STARTERS.includes(motion)) throw new StudioError('bad-argument', `starter is one of ${STARTERS.join(', ')}.`, { starter: motion, available: STARTERS });
  const R = rigRoles(sk);
  const missing = [];
  if (!R.body) missing.push('a body bone (body, torso, hips)');
  if (!R.arms.length && motion !== 'idle' && !['walk', 'run', 'jump'].includes(motion)) missing.push('an arm: upperArm, forearm and hand with a side (L/R or Front/Back)');
  if (['walk', 'run', 'jump'].includes(motion) && R.legs.length < 2) missing.push('two legs: thigh, shin and foot on each side');
  if (motion === 'wave' && !R.head) missing.push('a head bone');
  if (missing.length) throw new StudioError('bad-argument', `The rig has no ${missing.join(', nor ')}, so it cannot ${motion}.`, { starter: motion, missing, kind: R.kind });
  if (!CAN[R.kind].includes(motion)) {
    const why = R.kind === 'bust' ? 'a waist-up figure has no legs to move on' : 'a figure facing out cannot step or crouch in 2D without foreshortening (draw build: side to walk, run and jump)';
    throw new StudioError('bad-argument', `This rig cannot ${motion}: ${why}. It can: ${CAN[R.kind].join(', ')}.`, { starter: motion, kind: R.kind, available: CAN[R.kind] });
  }
  const make = { idle, walk, run, jump, wave, punch }[motion];
  const { clip, loop, plant } = make(R);
  return { clip, loop, ...(plant ? { plant } : {}), rig: R.kind, bones: Object.keys(clip.bones) };
}

/**
 * A figure facing out shifts its weight instead of bending its knees (a knee bend there is toward
 * the viewer, which 2D cannot show): the body turns, the thighs turn back so the legs stay upright,
 * and the body rises by what the turn lifts the low hip, so the foot under it stays on the ground
 * and the other one lifts a little. Adds the keys to `bones`; pairs are [time, degrees, curve].
 */
function shiftWeight(R, bones, pairs) {
  const half = Math.max(...R.legs.map(l => Math.abs(l.hip ?? 0)), 0);
  bones[R.body] = { ...(bones[R.body] ?? {}), rotate: pairs.map(([t, v, c]) => key(t, v, c)),
    translate: pairs.map(([t, v, c]) => move(t, 0, half * Math.abs(Math.sin(v * Math.PI / 180)), c)) };
  for (const l of R.legs) bones[l.thigh] = { rotate: pairs.map(([t, v, c]) => key(t, -v, c)) };
}

/** The arm that waves or punches: the near (front) arm in profile, the figure's right facing out. */
const leadArm = R => R.arms.find(a => a.side === 'Front') ?? R.arms.find(a => a.out < 0) ?? R.arms[0];

// ---------------------------------------------------------------- the motions

function idle(R) {
  const { H } = R, bones = {};
  const legs = R.legs.length >= 2;
  // Breathing: the chest rises (no legs), the body settles a little into the knees (in profile), or
  // the weight shifts from foot to foot (facing out).
  if (R.kind === 'front') shiftWeight(R, bones, [[0, 0, 'smooth'], [1, 1.5, 'smooth'], [2, 0]]);
  else bones[R.body] = { translate: [move(0, 0, 0, 'smooth'), move(1, 0, legs ? -0.012 * H : 0.015 * H, 'smooth'), move(2, 0, 0)] };
  if (R.head) bones[R.head] = { rotate: turns([[0, 0], [1.15, R.kind === 'side' ? -2 : 2], [2, 0]], 'smooth') };
  for (const a of R.arms) {
    const s = R.kind === 'side' ? (a.side === 'Front' ? 1 : -1) : a.out;
    bones[a.upper] = { rotate: turns([[0, 0], [1.1, 3 * s], [2, 0]], 'smooth') };
    bones[a.fore] = { rotate: turns([[0, 0], [1.2, 4 * s], [2, 0]], 'smooth') };
  }
  return { clip: { bones }, loop: true, plant: R.kind === 'side' ? R.legs.map(l => l.foot) : undefined };
}

/** One leg through a cycle: [phase, thigh, shin] from its front contact; the other leg half a cycle on. */
function cycle(R, table, duration, extra) {
  const bones = {};
  R.legs.slice(0, 2).forEach((leg, i) => {
    const offset = leg.side === 'Back' || i === 1 ? 0.5 : 0;
    const at = table.map(([p, thigh, shin]) => [((p + offset) % 1) * duration, thigh, shin]).sort((a, b) => a[0] - b[0]);
    // The loop closes on the value the cycle has at its start (between its last and first keys).
    if (at[0][0] > 0) {
      const last = at.at(-1), next = at[0], span = duration - last[0] + next[0], k = (duration - last[0]) / span;
      at.unshift([0, last[1] + (next[1] - last[1]) * k, last[2] + (next[2] - last[2]) * k]);
    }
    at.push([duration, at[0][1], at[0][2]]);
    bones[leg.thigh] = { rotate: at.map(([t, v]) => key(t, v, 'smooth')) };
    bones[leg.shin] = { rotate: at.map(([t, , v]) => key(t, v, 'smooth')) };
  });
  extra(bones);
  return bones;
}

function walk(R) {
  const { H } = R, T = 1;
  // [phase, thigh, shin], + swings the leg forward (the figure faces +x), a negative shin bends the knee.
  const leg = [[0, 24, -4], [0.125, 14, -14], [0.25, 2, -6], [0.375, -12, -4], [0.5, -22, -12], [0.625, -12, -48], [0.75, 8, -52], [0.875, 26, -18]];
  const bones = cycle(R, leg, T, b => {
    // Lowest on each contact, highest on each passing pose: two bobs a cycle.
    b[R.body] = { translate: [0, 0.25, 0.5, 0.75, 1].map((t, i) => move(t * T, 0, i % 2 ? 0.012 * H : -0.018 * H, 'smooth')), rotate: turns([[0, -2], [0.25, -1], [0.5, -2], [0.75, -1], [1, -2]], 'smooth') };
    // Arms swing against the legs.
    for (const a of R.arms) {
      const s = a.side === 'Back' ? 1 : -1;
      b[a.upper] = { rotate: turns([[0, 18 * s], [0.5, -18 * s], [1, 18 * s]], 'smooth') };
      b[a.fore] = { rotate: turns([[0, 12], [0.25, 20], [0.5, 12], [0.75, 20], [1, 12]], 'smooth') };
    }
    if (R.head) b[R.head] = { rotate: turns([[0, 1], [0.25, 0], [0.5, 1], [0.75, 0], [1, 1]], 'smooth') };
  });
  return { clip: { bones }, loop: true };
}

function run(R) {
  const { H } = R, T = 0.6;
  // The thigh swings as a pendulum (a run's legs never pause mid-swing): back to -40 at toe-off,
  // forward to 56 before contact; the shin folds the heel up on the way through.
  const thigh = p => 8 + 48 * Math.cos(2 * Math.PI * (p - 0.85));
  const leg = [[0, -10], [0.1, -28], [0.2, -12], [0.3, -22], [0.42, -100], [0.56, -92], [0.7, -40], [0.85, -12]].map(([p, shin]) => [p, thigh(p), shin]);
  const bones = cycle(R, leg, T, b => {
    // Down on each load, up in each flight; the trunk leans into the run.
    b[R.body] = { translate: [[0.1, -0.03], [0.35, 0.045], [0.6, -0.03], [0.85, 0.045]].map(([p, y]) => move(p * T, 0, y * H, 'smooth')), rotate: turns([[0, -7], [0.5 * T, -7], [T, -7]]) };
    b[R.body].translate.unshift(move(0, 0, -0.012 * H, 'smooth'));
    b[R.body].translate.push(move(T, 0, -0.012 * H));
    for (const a of R.arms) {
      const s = a.side === 'Back' ? 1 : -1;
      b[a.upper] = { rotate: turns([[0, 40 * s], [0.5 * T, -40 * s], [T, 40 * s]], 'smooth') };
      b[a.fore] = { rotate: turns([[0, 85], [0.5 * T, 85], [T, 85]]) };
    }
    if (R.head) b[R.head] = { rotate: turns([[0, 6], [T, 6]]) };
  });
  return { clip: { bones }, loop: true };
}

function jump(R) {
  const { H } = R, side = R.kind === 'side', bones = {};
  // Crouch (0-0.2), rise slowing into the apex (0.5), fall fastest at the ground (0.8), squash, recover.
  bones[R.body] = { translate: [move(0, 0, 0, 'outQuad'), move(0.2, 0, -0.07 * H, 'outQuad'), move(0.5, 0, 0.36 * H, 'inQuad'), move(0.8, 0, 0), move(0.833, 0, -0.05 * H, 'inOutSine'), move(1.1, 0, 0)] };
  for (const leg of R.legs) {
    const s = side ? 1 : leg.out;
    // Tucked in the air; straight again before the ground.
    bones[leg.thigh] = { rotate: turns([[0, 0], [0.2, 0], [0.32, side ? 0 : 0], [0.5, side ? 35 : 8 * s], [0.72, 0], [1.1, 0]], 'inOutSine') };
    bones[leg.shin] = { rotate: turns([[0, 0], [0.2, 0], [0.5, side ? -60 : 0], [0.72, 0], [1.1, 0]], 'inOutSine') };
  }
  for (const a of R.arms) {
    const s = side ? 1 : a.out;
    bones[a.upper] = { rotate: turns([[0, 0], [0.2, side ? -35 : 15 * s], [0.45, side ? 140 : 70 * s], [0.8, side ? 20 : 25 * s], [1.1, 0]], 'inOutSine') };
    bones[a.fore] = { rotate: turns([[0, 0], [0.2, side ? 20 : 10 * s], [0.45, side ? 10 : 20 * s], [1.1, 0]], 'inOutSine') };
  }
  if (R.head) bones[R.head] = { rotate: turns([[0, 0], [0.2, side ? -6 : 0], [0.5, side ? 4 : 0], [0.9, side ? -4 : 0], [1.1, 0]], 'inOutSine') };
  const plant = R.legs.flatMap(l => [{ bone: l.foot, from: 0, to: 0.2 }, { bone: l.foot, from: 0.8, to: 1.1 }]);
  return { clip: { bones }, loop: false, plant };
}

function wave(R) {
  const a = leadArm(R), s = R.kind === 'side' ? 1 : a.out, bones = {};
  // Up beside the face (0.3 s), three swings of the forearm with the hand a beat behind, down again.
  bones[a.upper] = { rotate: turns([[0, 0], [0.3, 150 * s], [1.7, 150 * s], [2, 0]], 'inOutSine') };
  const swings = [[0, 0], [0.3, 20], [0.55, 45], [0.8, -5], [1.05, 45], [1.3, -5], [1.55, 45], [1.7, 20], [2, 0]];
  bones[a.fore] = { rotate: swings.map(([t, v]) => key(t, v * s, 'inOutSine')) };
  bones[a.hand] = { rotate: swings.map(([t, v]) => key(Math.min(2, t ? t + 0.05 : 0), (v - 20) * 0.4 * s, 'inOutSine')) };
  if (R.head) bones[R.head] = { rotate: turns([[0, 0], [0.4, 5 * -s], [1.6, 5 * -s], [2, 0]], 'inOutSine') };
  const lean = [[0, 0, 'inOutSine'], [0.4, 2 * -s, 'inOutSine'], [1.6, 2 * -s, 'inOutSine'], [2, 0]];
  if (R.kind === 'front') shiftWeight(R, bones, lean);
  else bones[R.body] = { rotate: lean.map(([t, v, c]) => key(t, v, c)) };
  return { clip: { bones }, loop: false, plant: R.kind === 'side' ? R.legs.map(l => l.foot) : undefined };
}

function punch(R) {
  const { H } = R, a = leadArm(R), side = R.kind === 'side';
  // Toward +x in profile; out to the lead arm's side facing out.
  const s = side ? 1 : a.out, bones = {};
  // Wind up (0-0.25), strike (0.25-0.33), hold the hit (0.33-0.45), recover (to 0.8).
  const turn = [[0, 0, 'inOutSine'], [0.25, 6 * s, 'inQuad'], [0.33, -12 * s], [0.45, -12 * s, 'inOutSine'], [0.8, 0]];
  if (R.kind === 'front') shiftWeight(R, bones, turn);
  else bones[R.body] = {
    // In profile the body itself travels into the blow (planted feet keep the stance).
    ...(R.kind === 'side' ? { translate: [move(0, 0, 0, 'inOutSine'), move(0.25, -0.025 * H, 0, 'inQuad'), move(0.33, 0.06 * H, 0), move(0.45, 0.06 * H, 0, 'inOutSine'), move(0.8, 0, 0)] } : {}),
    rotate: turn.map(([t, v, c]) => key(t, v, c)),
  };
  // Pulled back (elbow behind, fist by the chest), then out straight at shoulder height.
  bones[a.upper] = { rotate: [key(0, 0, 'inOutSine'), key(0.25, -45 * s, 'inQuad'), key(0.33, 90 * s), key(0.45, 90 * s, 'inOutSine'), key(0.8, 0)] };
  bones[a.fore] = { rotate: [key(0, 0, 'inOutSine'), key(0.25, 60 * s, 'inQuad'), key(0.33, 0), key(0.45, 0, 'inOutSine'), key(0.8, 0)] };
  for (const other of R.arms.filter(o => o !== a)) {
    bones[other.upper] = { rotate: turns([[0, 0], [0.25, 20 * s], [0.33, -25 * s], [0.45, -25 * s], [0.8, 0]], 'inOutSine') };
    bones[other.fore] = { rotate: turns([[0, 0], [0.25, 60 * s], [0.45, 70 * s], [0.8, 0]], 'inOutSine') };
  }
  if (R.head) bones[R.head] = { rotate: turns([[0, 0], [0.25, 4 * s], [0.36, -6 * s], [0.5, -6 * s], [0.8, 0]], 'inOutSine') };
  return { clip: { bones }, loop: false, plant: R.kind === 'side' ? R.legs.map(l => l.foot) : undefined };
}
