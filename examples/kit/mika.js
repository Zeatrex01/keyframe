// "Mika": the anime portrait (waist up), the studio's default sample. Her art comes from the kit's
// browser drawing (anime.cjs: layered anime parts, both arms on their own bones, a `face` bone
// under the features); this script gives the hair and the head bone lengths, so the readability
// measure knows how far their tips travel, packs the atlas once and then writes her clips through
// the studio.
//
// Clips teach overlap and follow-through (the tails trail the head, a few frames per link),
// secondary action (the tails swing less than the head turns), moving holds (nothing frozen), no
// twinning (left and right offset) and a head turn without 3D: the `face` bone slides the
// features a few units against the head outline, the fringe follows half as far and the back
// hair moves the other way.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAtlas, pack } from './atlas.js';
import { fr, fresh } from './studio.js';
import { finish, rgba } from './showcase.js';

const NAME = 'mika';
const DIR = fileURLToPath(new URL(`../showcase/${NAME}/`, import.meta.url));
const SOURCE = fileURLToPath(new URL('./pack/anime/', import.meta.url));   // the painted rig as anime.cjs writes it
const VIEW = { x: -240, y: -436, width: 480, height: 600 };
const NECK_LIFT = 20;

export function upgrade() {
  if (!fs.existsSync(SOURCE)) throw new Error('The painted rig is not in ' + SOURCE + ': build it first with the browser kit (see README.md).');
  const sk = JSON.parse(fs.readFileSync(path.join(SOURCE, 'anime.json'), 'utf8'));
  const regions = readAtlas(path.join(SOURCE, 'anime.atlas'));
  const lengths = { torso: 300, head: 180, tailL1: 300, tailR1: 300, earL: 130, earR: 130, strand: 40, ribbon: 50, hairBack: 100, fringe: 90 };
  for (const b of sk.bones) if (lengths[b.name]) b.length = lengths[b.name];
  // a slightly bigger head than the drawing's proportions: the face carries the charm
  const head = sk.bones.find(b => b.name === 'head'); head.scaleX = head.scaleY = 1.04;
  // set the head up off the collar, so a neck shows between the chin and the shoulders
  head.y += NECK_LIFT;
  // a light blush is part of her look; the clips raise it
  for (const slot of sk.slots) if (slot.name === 'blushL' || slot.name === 'blushR') slot.color = 'ffffff8c';
  sk.skeleton = { ...sk.skeleton, hash: NAME, x: VIEW.x, y: VIEW.y, width: VIEW.width, height: VIEW.height };
  fs.mkdirSync(DIR, { recursive: true });
  const page = pack([...regions.keys()].map(name => ({ name, image: regions.get(name) })), NAME + '.png');
  fs.writeFileSync(path.join(DIR, NAME + '.png'), page.png);
  fs.writeFileSync(path.join(DIR, NAME + '.atlas'), page.atlas);
  fs.writeFileSync(path.join(DIR, NAME + '.json'), JSON.stringify(sk, null, 1) + '\n');
}

// ── the clips ────────────────────────────────────────────────────────────────
// keys as [frame, value, curve?]; frames at 30 fps
const at = (n, curve) => ({ time: fr(n), ...(curve ? { curve } : {}) });
const rot = keys => ({ rotate: keys.map(([n, value, curve]) => ({ ...at(n, curve), value })) });
const tr = keys => ({ translate: keys.map(([n, x, y, curve]) => ({ ...at(n, curve), x, y })) });
const ty = keys => tr(keys.map(([n, y, curve]) => [n, 0, y, curve]));
const sc = keys => ({ scale: keys.map(([n, v, curve]) => ({ ...at(n, curve), x: v, y: v })) });
const swap = keys => ({ attachment: keys.map(([n, name]) => ({ time: fr(n), name })) });
const fade = keys => ({ rgba: keys.map(([n, a, curve]) => ({ ...at(n, curve), color: rgba(a) })) });
/** The same keys `d` frames later (the first and the last key stay, so a loop keeps its length). */
const late = (keys, d) => keys.map(([n, ...rest], i) => [i === 0 || i === keys.length - 1 ? n : n + d, ...rest]);
/** Bone timelines from several parts, merged per bone. */
const merge = (...parts) => { const out = {}; for (const p of parts) for (const [bone, t] of Object.entries(p)) out[bone] = { ...out[bone], ...t }; return out; };
/** The lids (both eyes); the lash shows only while no lid is down, since every lid draws its own lash line. */
const lids = keys => ({ lidL: swap(keys), lidR: swap(keys), lashL: swap(keys.map(([n, l]) => [n, l ? null : 'lashL'])), lashR: swap(keys.map(([n, l]) => [n, l ? null : 'lashR'])) });
const blush = keys => ({ blushL: fade(keys), blushR: fade(late(keys, 1)) });
/**
 * A 2.5D layered head turn. Every layer of the head sits at its own depth and slides by that much
 * of the face's travel: the nose (nearest) furthest, then the mouth, the eyes on the face bone, the
 * fringe, the ahoge and the side locks, while the ties, the tails and the back hair (behind the
 * skull) slide the other way. The eye on the side she turns toward closes in on the nose, the other
 * opens out a little, and the hair layers arrive a frame or two after the face. `x` is the face's travel in
 * units (positive: toward the viewer's right).
 */
const DEPTH = { nose: 0.5, mouth: 0.22, fringe: 0.72, strand: 0.6, tieL: -0.25, tieR: -0.25, tailL1: -0.3, tailR1: -0.3, hairBack: -0.6 };
const LAG = { mouth: 1, eyeL: 1, eyeR: 1, blushL: 2, blushR: 3, fringe: 1, strand: 2, earL: 1, earR: 1, tieL: 1, tieR: 1, tailL1: 2, tailR1: 2, hairBack: 2 };
const turn = keys => {
  const out = { face: tr(keys) };
  const along = (bone, fx, fy) => { out[bone] = tr(late(keys.map(([n, x, y, c]) => [n, +fx(x).toFixed(2), +(y * fy).toFixed(2), c]), LAG[bone] ?? 0)); };
  for (const [bone, d] of Object.entries(DEPTH)) along(bone, x => x * d, d < 0 ? d * 0.6 : Math.min(1, d));
  // the lock on the far side tucks in behind the cheek, the near one opens out
  along('earL', x => x * (x > 0 ? 0.5 : 0.3), 0.4);
  along('earR', x => x * (x < 0 ? 0.5 : 0.3), 0.4);
  // the far eye travels less (it closes in on the nose), the near eye a little more
  along('eyeL', x => x * (x < 0 ? -0.32 : 0.1), 0);
  along('eyeR', x => x * (x > 0 ? -0.32 : 0.1), 0);
  // the cheek on the far side narrows, so its blush stays on the face
  along('blushL', x => x * (x < 0 ? -0.3 : 0.05), 0);
  along('blushR', x => x * (x > 0 ? -0.3 : 0.05), 0);
  return out;
};
const look = keys => ({ pupilL: tr(keys), pupilR: tr(keys) });
/** A loop's sway: a sine of `amp` over `cycles` periods in L frames, `lag` frames late. */
const swing = (L, amp, lag = 0, cycles = 1) => {
  // shifted so it starts (and so ends) at zero: every loop starts on the rest pose, the lag stays in its shape
  const v = n => +(amp * (Math.sin(2 * Math.PI * cycles * (n - lag) / L) - Math.sin(-2 * Math.PI * cycles * lag / L))).toFixed(2), q = L / (2 * cycles);
  const keys = [[0, v(0)]];
  for (let n = (((lag + q / 2) % q) + q) % q; n < L; n += q) { const m = Math.round(n); if (m > 0 && m < L) keys.push([m, v(n)]); }
  keys.push([L, v(L)]);
  return keys.map(([n, value], i) => [n, value, i === 0 ? 'outSine' : i === keys.length - 2 ? 'inSine' : i < keys.length - 1 ? 'inOutSine' : undefined]);
};
const REST_BLUSH = 0.55;

export const brief = {
  name: NAME, title: 'Mika', kind: 'Character', principles: 'character',
  subject: 'An original anime girl cut at the waist, the portrait a game shows in dialogue and menus: twin tails, sailor uniform, a face rig with lids, brows, blush and mouth shapes, a face bone for small head turns, and two arms with three hand shapes.',
  intent: 'A dialogue portrait that is never frozen and reads cute at a glance. She breathes, sways and blinks, the eyes lead and the head follows, and every reaction uses the body: shoulders, arms, a tilt of the head; the hair always arrives after the head that moves it.',
  display: { width: 320, pixelsPerUnit: 0.8 },
  teaches: ['overlap and follow-through', 'secondary action', 'anticipation', 'moving holds', 'no twinning', 'eyes lead the head'],
  preview: { clip: 'wave', time: fr(17), viewport: { x: -300, y: -330, width: 600, height: 450 } },
  clips: [
    { name: 'idle', seconds: 4, loop: true, track: 0, does: 'breath, a slow sway, the head drifting on its own period; the eyes glance aside and the face follows them, a blink and a double blink; tails, locks and the ahoge trail behind' },
    { name: 'happy_in', seconds: 0.6, loop: false, track: 0, does: 'a blink and a dip, then a snap up past the pose into an eye smile and a head tilt, the arms open a little; the tails follow late' },
    { name: 'happy', seconds: 2.4, loop: true, track: 0, does: 'a light bounce with a held beat, the head rocks out of step, a heart floats up, the tails swing behind' },
    { name: 'surprised_in', seconds: 0.4, loop: false, track: 0, does: 'a startled blink and a dip, then up with wide eyes, small pupils, raised brows, an open mouth and the shoulders drawn in' },
    { name: 'surprised', seconds: 2, loop: true, track: 0, does: 'the surprise held alive: the body rises and settles, the eyes stay wide, the hair keeps moving' },
    { name: 'wave', seconds: 1.2, loop: false, track: 0, does: 'a small backswing, the arm swings up with an overshoot, the open hand waves three times flapping late, the head tilts toward it with an eye smile, and down' },
    { name: 'to_idle', seconds: 0.4, loop: false, track: 0, does: 'a blink covers the change, everything settles back to the rest pose' },
    { name: 'tilt', seconds: 1.6, loop: false, track: 0, does: '"huh?": the eyes look up first, the head tilts after them with a small overshoot, one brow rises, a question mark pops, the ahoge boings; back to rest' },
    { name: 'nod', seconds: 1.2, loop: false, track: 0, does: 'two quick nods with an eye smile, the face dipping further than the outline, the ahoge and tails bouncing late' },
    { name: 'shy', seconds: 2.4, loop: false, track: 0, does: 'she looks away and down, the shoulders rise and the arms draw in, the blush deepens, a sweat drop, a wavy mouth, a peek back, then rest' },
    { name: 'giggle', seconds: 1.6, loop: false, track: 0, does: 'eyes closed in a smile, quick small shoulder bounces, the mouth between a cat smile and a laugh, a note floats up; the tails shake late' },
    { name: 'cheer', seconds: 1.6, loop: false, track: 0, does: '"yay!": a dip, both fists shoot up with an overshoot (the left a frame late), two bounces with an eye smile and a laugh, sparkles, and back down' },
    { name: 'look_around', seconds: 2.6, loop: false, track: 0, does: 'a 2.5D layered look: the eyes lead to one side, the head turns after them with every layer at its own depth (nose, face, fringe, locks, back hair), a blink covers the swing to the other side, a held look there, then back to rest' },
    { name: 'talk', seconds: 2.4, loop: true, track: 0, does: 'mouth shapes in an uneven rhythm, small head bobs, the brows lifting on the stressed words, a blink, a small hand gesture; loops at rest for a dialogue line' },
    { name: 'pout', seconds: 2, loop: false, track: 0, does: '"hmph!": she turns her face away with closed eyes and the chin up, angry brows, a pout and an anger mark, the arms pulled in, then a sideways peek and back' },
  ],
};

const IDLE_LIDS = [[0, null], [26, 'lid_half'], [27, 'lid_closed'], [29, 'lid_half'], [30, null], [100, 'lid_half'], [101, 'lid_closed'], [102, 'lid_half'], [103, null], [106, 'lid_closed'], [108, null]];
// the happy pose every happy clip meets: up, tilted, arms a little open
const H = { torso: 6, head: 6, arm: 6, fore: 8, brow: 3 };

export const clips = {
  idle: {
    bones: merge(
      { torso: { ...ty([[0, 0, 'inOutSine'], [54, 2.6, 'inOutSine'], [64, 3, 'inOutSine'], [120, 0]]), ...rot(swing(120, 0.9)) } },
      { head: rot(swing(120, 1.6, 8)) },
      turn([[0, 0, 0], [46, 0, 0, 'inOutCubic'], [54, 5, 0, 'inOutSine'], [84, 5.8, 0.4, 'inOutCubic'], [94, 0, 0]]),
      look([[0, 0, 0], [42, 0, 0, 'outCubic'], [46, 2.6, 0, 'inOutSine'], [84, 2.4, 0.4, 'inOutCubic'], [90, 0, 0]]),
      { armR: rot([[0, 0, 'inOutSine'], [60, 2, 'inOutSine'], [120, 0]]), armL: rot([[0, 0, 'inOutSine'], [62, -1.8, 'inOutSine'], [120, 0]]),
        forearmR: rot([[0, 0, 'inOutSine'], [66, 2.4, 'inOutSine'], [120, 0]]), forearmL: rot([[0, 0, 'inOutSine'], [68, -2.2, 'inOutSine'], [120, 0]]),
        tailL1: rot(swing(120, 1.4, 14)), tailR1: rot(swing(120, 1.2, 18)),
        earL: rot(swing(120, 1.6, 12)), earR: rot(swing(120, 1.4, 15)), strand: rot(swing(120, 6, 16, 2)), ribbon: rot(swing(120, 2, 10)) }),
    slots: lids(IDLE_LIDS),
  },
  happy_in: {
    bones: {
      torso: ty([[0, 0, 'inQuad'], [4, -5, 'outBack'], [10, 9, 'inOutSine'], [15, 5.5, 'outSine'], [18, H.torso]]),
      head: rot([[0, 0, 'inQuad'], [4, -2, 'outBack'], [11, 8, 'inOutSine'], [18, H.head]]),
      armR: rot([[0, 0, 'inQuad'], [4, -2, 'outBack'], [11, 8, 'inOutSine'], [18, H.arm]]), armL: rot([[0, 0, 'inQuad'], [5, 2, 'outBack'], [12, -8, 'inOutSine'], [18, -H.arm]]),
      forearmR: rot([[0, 0, 'outCubic'], [6, -2, 'inOutSine'], [13, 10, 'inOutSine'], [18, H.fore]]), forearmL: rot([[0, 0, 'outCubic'], [7, 2, 'inOutSine'], [14, -10, 'inOutSine'], [18, -H.fore]]),
      browL: ty([[0, 0, 'inQuad'], [4, -2, 'outCubic'], [10, 4, 'inOutSine'], [18, H.brow]]), browR: ty([[0, 0, 'inQuad'], [5, -2, 'outCubic'], [11, 4.4, 'inOutSine'], [18, H.brow]]),
      tailL1: rot([[0, 0, 'outSine'], [6, -2, 'inOutQuad'], [13, 4, 'inOutSine'], [16, -1, 'outSine'], [18, 0]]),
      tailR1: rot([[0, 0, 'outSine'], [7, -1.6, 'inOutCubic'], [14, 3.2, 'inOutSine'], [16, -0.6, 'outSine'], [18, 0]]),
      earL: rot([[0, 0, 'outQuad'], [5, -3, 'inOutSine'], [12, 5, 'outSine'], [18, 0]]), earR: rot([[0, 0, 'outQuad'], [6, -2.5, 'inOutSine'], [13, 4.4, 'outSine'], [18, 0]]),
      strand: rot([[0, 0, 'outCubic'], [6, -8, 'inOutSine'], [13, 10, 'outBack'], [18, 0]]),
    },
    slots: { ...lids([[0, null], [2, 'lid_closed'], [5, 'lid_happy']]), mouth: swap([[0, 'mouth_neutral'], [5, 'mouth_smile']]), ...blush([[0, REST_BLUSH], [5, REST_BLUSH, 'outSine'], [13, 1]]) },
  },
  happy: {
    bones: merge({
      torso: { ...ty([[0, H.torso, 'outQuad'], [10, 10, 'inOutSine'], [22, H.torso], [26, 6.4, 'outQuad'], [36, 10, 'inOutSine'], [48, H.torso], [52, 6.4, 'outQuad'], [62, 8.5, 'inOutSine'], [72, H.torso]]), ...rot(swing(72, 1.2)) },
      head: rot([[0, H.head, 'inOutSine'], [20, 9, 'inOutQuad'], [50, 4, 'inOutSine'], [72, H.head]]),
      armR: rot([[0, H.arm, 'inOutSine'], [14, 9, 'outSine'], [42, 5, 'inOutSine'], [72, H.arm]]), armL: rot([[0, -H.arm, 'inOutSine'], [16, -8.5, 'outSine'], [44, -5, 'inOutSine'], [72, -H.arm]]),
      forearmR: rot([[0, H.fore, 'inOutSine'], [18, 12, 'inOutSine'], [46, 7, 'inOutSine'], [72, H.fore]]), forearmL: rot([[0, -H.fore, 'inOutSine'], [20, -11, 'inOutSine'], [48, -7, 'inOutSine'], [72, -H.fore]]),
      browL: ty([[0, H.brow, 'outSine'], [12, 5, 'inOutSine'], [40, 2.5, 'inOutSine'], [72, H.brow]]), browR: ty([[0, H.brow, 'outSine'], [13, 5.4, 'inOutSine'], [42, 2.6, 'inOutSine'], [72, H.brow]]),
      tailL1: rot(swing(72, 2, 4, 2)), tailR1: rot(swing(72, 1.8, 6, 2)),
      earL: rot(swing(72, 2.6, 4)), earR: rot(swing(72, 2.4, 7)), strand: rot(swing(72, 7, 6, 2)), ribbon: rot(swing(72, 3, 4, 2)),
      heart: { ...tr([[0, 0, 0], [20, 0, 0, 'outSine'], [64, 0, 16]]), ...sc([[0, 0.6], [20, 0.6, 'outBack'], [28, 1, 'inOutSine'], [64, 1.05]]) },
    }),
    slots: { ...lids([[0, 'lid_happy']]), mouth: swap([[0, 'mouth_smile']]), ...blush([[0, 1], [72, 1]]),
      heart: fade([[0, 0], [20, 0, 'outBack'], [26, 1], [54, 1, 'inQuad'], [64, 0]]) },
  },
  surprised_in: {
    bones: {
      torso: ty([[0, 0, 'inQuad'], [2, -3, 'outBack'], [6, 10, 'inOutSine'], [9, 7, 'outSine'], [12, 8]]),
      head: rot([[0, 0, 'inQuad'], [2, 1.5, 'outExpo'], [6, -4, 'inOutSine'], [12, -3]]),
      eyeL: sc([[0, 1, 'inQuad'], [2, 0.97, 'outBack'], [6, 1.08, 'inOutSine'], [12, 1.06]]), eyeR: sc([[0, 1, 'inQuad'], [3, 0.97, 'outBack'], [7, 1.09, 'inOutSine'], [12, 1.07]]),
      pupilL: sc([[0, 1, 'outQuad'], [6, 0.8, 'inOutSine'], [12, 0.86]]), pupilR: sc([[0, 1, 'outQuad'], [7, 0.8, 'inOutSine'], [12, 0.87]]),
      browL: ty([[0, 0, 'inQuad'], [2, -2, 'outBack'], [6, 9, 'inOutSine'], [12, 7]]), browR: ty([[0, 0, 'inQuad'], [3, -2, 'outBack'], [7, 8.5, 'inOutSine'], [12, 7.5]]),
      armR: rot([[0, 0, 'outCubic'], [5, -5, 'inOutSine'], [12, -3.5]]), armL: rot([[0, 0, 'outCubic'], [6, 5, 'inOutSine'], [12, 3.5]]),
      forearmR: rot([[0, 0, 'outCubic'], [6, -8, 'inOutSine'], [12, -6]]), forearmL: rot([[0, 0, 'outCubic'], [7, 8, 'inOutSine'], [12, 6]]),
      tailL1: rot([[0, 0, 'outSine'], [4, 1, 'inOutQuad'], [8, -4, 'inOutSine'], [12, 1]]),
      tailR1: rot([[0, 0, 'outSine'], [4, 0.8, 'inOutCubic'], [9, -3.4, 'inOutSine'], [12, 0.8]]),
      earL: rot([[0, 0, 'outQuad'], [4, 2, 'inOutSine'], [9, -5, 'outSine'], [12, -3]]), earR: rot([[0, 0, 'outQuad'], [5, 2, 'inOutSine'], [10, -4.5, 'outSine'], [12, -3.5]]),
      strand: rot([[0, 0, 'outQuad'], [5, 5, 'inOutSine'], [9, -12, 'outBack'], [12, -8]]),
    },
    slots: { ...lids([[0, null], [1, 'lid_closed'], [3, null]]), mouth: swap([[0, 'mouth_neutral'], [3, 'mouth_o']]), handR: swap([[0, 'handR'], [4, 'handR_open']]), handL: swap([[0, 'handL'], [5, 'handL_open']]) },
  },
  surprised: {
    bones: {
      torso: ty([[0, 8, 'inOutSine'], [18, 11, 'outSine'], [25, 11, 'inOutQuad'], [60, 8]]),
      head: rot([[0, -3, 'inOutSine'], [24, -0.5, 'inOutQuad'], [44, -2, 'inOutSine'], [60, -3]]),
      eyeL: sc([[0, 1.06, 'inOutSine'], [22, 1.09, 'inOutSine'], [60, 1.06]]), eyeR: sc([[0, 1.07, 'inOutSine'], [24, 1.1, 'inOutSine'], [60, 1.07]]),
      pupilL: sc([[0, 0.86, 'inOutSine'], [30, 0.9, 'inOutSine'], [60, 0.86]]), pupilR: sc([[0, 0.87, 'inOutSine'], [32, 0.91, 'inOutSine'], [60, 0.87]]),
      browL: ty([[0, 7, 'inOutSine'], [21, 9.5, 'outSine'], [40, 6.5, 'inOutSine'], [60, 7]]), browR: ty([[0, 7.5, 'inOutSine'], [23, 10, 'outSine'], [42, 7, 'inOutSine'], [60, 7.5]]),
      armR: rot([[0, -3.5, 'inOutSine'], [26, -2, 'inOutQuad'], [60, -3.5]]), armL: rot([[0, 3.5, 'inOutSine'], [28, 2, 'inOutQuad'], [60, 3.5]]),
      forearmR: rot([[0, -6, 'inOutSine'], [24, -4, 'inOutSine'], [60, -6]]), forearmL: rot([[0, 6, 'inOutSine'], [26, 4, 'inOutSine'], [60, 6]]),
      tailL1: rot([[0, 1, 'inOutSine'], [22, -1.5, 'inOutQuad'], [44, 2, 'inOutSine'], [60, 1]]),
      tailR1: rot([[0, 0.8, 'inOutSine'], [23, -1.2, 'inOutCubic'], [45, 1.6, 'inOutSine'], [60, 0.8]]),
      earL: rot([[0, -3, 'inOutSine'], [24, -0.5, 'inOutSine'], [60, -3]]), earR: rot([[0, -3.5, 'inOutSine'], [26, -1, 'inOutQuad'], [60, -3.5]]),
      strand: rot([[0, -8, 'inOutSine'], [22, -2, 'outQuad'], [40, -10, 'inOutSine'], [60, -8]]),
    },
    slots: { ...lids([[0, null]]), mouth: swap([[0, 'mouth_o']]), handR: swap([[0, 'handR_open']]), handL: swap([[0, 'handL_open']]) },
  },
  wave: {
    bones: {
      armR: rot([[0, 0, 'inQuad'], [3, -6, 'outBack'], [11, 116, 'inOutSine'], [20, 108, 'inOutSine'], [28, 112, 'inQuad'], [36, 0]]),
      forearmR: rot([[0, 0, 'inOutSine'], [4, 4, 'outCubic'], [12, 70, 'inOutSine'], [16, 48, 'inOutSine'], [20, 78, 'inOutSine'], [24, 50, 'inOutSine'], [28, 68, 'inQuart'], [36, 0]]),
      handR: rot([[0, 0], [12, 0, 'outQuad'], [15, -16, 'inOutSine'], [19, 15, 'inOutSine'], [23, -13, 'inOutSine'], [27, 12, 'inOutSine'], [31, 0], [36, 0]]),
      armL: rot([[0, 0, 'inOutSine'], [12, -3, 'outSine'], [28, -2.5, 'inOutSine'], [36, 0]]),
      head: rot([[0, 0, 'inOutSine'], [6, 1, 'inOutCubic'], [14, -6, 'outSine'], [28, -5, 'inOutSine'], [36, 0]]),
      torso: rot([[0, 0, 'inOutSine'], [10, 2.2, 'outSine'], [28, 2.6, 'inOutSine'], [36, 0]]),
      tailL1: rot([[0, 0, 'inOutSine'], [9, 1.5, 'inOutSine'], [17, -2.4, 'inOutSine'], [30, -1.5, 'inOutSine'], [36, 0]]),
      tailR1: rot([[0, 0, 'inOutSine'], [10, 1.2, 'inOutCubic'], [18, -2, 'inOutSine'], [31, -1.2, 'inOutSine'], [36, 0]]),
      earL: rot([[0, 0, 'outSine'], [9, 2, 'inOutSine'], [17, -4, 'inOutSine'], [36, 0]]), earR: rot([[0, 0, 'outSine'], [10, 2.4, 'inOutSine'], [18, -4.6, 'inOutSine'], [36, 0]]),
      strand: rot([[0, 0, 'outSine'], [10, 6, 'inOutQuad'], [18, -8, 'outBack'], [36, 0]]),
    },
    slots: {
      handR: swap([[0, 'handR'], [7, 'handR_open'], [31, 'handR']]),
      ...lids([[0, null], [8, 'lid_closed'], [10, 'lid_happy'], [29, 'lid_closed'], [31, null]]),
      mouth: swap([[0, 'mouth_neutral'], [9, 'mouth_smile'], [32, 'mouth_neutral']]), ...blush([[0, REST_BLUSH], [10, REST_BLUSH, 'inOutSine'], [16, 0.9], [30, 0.9, 'inOutSine'], [36, REST_BLUSH]]),
    },
  },
  to_idle: {
    bones: {
      torso: ty([[0, H.torso, 'inQuad'], [4, -2, 'outBack'], [9, 1, 'inOutSine'], [12, 0]]),
      head: rot([[0, H.head, 'inOutSine'], [5, -1, 'outSine'], [12, 0]]),
      armR: rot([[0, H.arm, 'outQuad'], [7, -1, 'inOutSine'], [12, 0]]), armL: rot([[0, -H.arm, 'outQuad'], [8, 1, 'inOutSine'], [12, 0]]),
      forearmR: rot([[0, H.fore, 'outQuad'], [8, -1, 'inOutSine'], [12, 0]]), forearmL: rot([[0, -H.fore, 'outQuad'], [9, 1, 'inOutSine'], [12, 0]]),
      browL: ty([[0, H.brow, 'outCubic'], [6, -1, 'inOutSine'], [12, 0]]), browR: ty([[0, H.brow, 'outCubic'], [7, -1, 'inOutSine'], [12, 0]]),
      tailL1: rot([[0, 0, 'outSine'], [6, 2, 'inOutSine'], [10, -1, 'outSine'], [12, 0]]), tailR1: rot([[0, 0, 'outSine'], [7, 1.6, 'inOutQuad'], [11, -0.8, 'outSine'], [12, 0]]),
      earL: rot([[0, 0, 'outQuad'], [6, 3, 'inOutSine'], [12, 0]]), strand: rot([[0, 0, 'outQuad'], [5, 6, 'inOutSine'], [10, -3, 'outSine'], [12, 0]]),
    },
    slots: { ...lids([[0, 'lid_closed'], [4, null]]), mouth: swap([[0, 'mouth_neutral']]), ...blush([[0, 1, 'outQuad'], [7, REST_BLUSH]]) },
  },
  tilt: {
    bones: merge(
      look([[0, 0, 0], [4, 0, 0, 'outCubic'], [8, -3, 2.4, 'inOutSine'], [38, -2.8, 2, 'inOutCubic'], [44, 0, 0]]),
      turn([[0, 0, 0], [8, 0, 0, 'inOutSine'], [16, -4.5, 0.6, 'inOutSine'], [36, -4, 0.5, 'inOutCubic'], [46, 0, 0]]),
      { head: rot([[0, 0, 'inQuad'], [6, -1.5, 'outBack'], [14, 11, 'inOutSine'], [36, 10, 'inOutCubic'], [46, 0]]),
        torso: { ...rot([[0, 0, 'inOutSine'], [10, -1.5, 'inOutSine'], [36, -1.2, 'inOutSine'], [46, 0]]), ...ty([[0, 0, 'inOutSine'], [12, 1.5, 'inOutSine'], [36, 1.2, 'inOutSine'], [46, 0]]) },
        armR: rot([[0, 0, 'inOutSine'], [14, -1.5, 'inOutSine'], [38, -1.2, 'inOutSine'], [48, 0]]), armL: rot([[0, 0, 'inOutSine'], [15, -1.4, 'inOutSine'], [38, -1, 'inOutSine'], [48, 0]]),
        browL: ty([[0, 0, 'inQuad'], [10, 4, 'outBack'], [38, 3.5, 'inOutSine'], [46, 0]]), browR: ty([[0, 0, 'inOutSine'], [12, 1, 'outSine'], [38, 0.8, 'inOutSine'], [46, 0]]),
        tailL1: rot([[0, 0, 'inOutSine'], [10, 1.5, 'inOutSine'], [20, -5, 'inOutSine'], [30, -3.5, 'inOutSine'], [40, 1.5, 'inOutSine'], [48, 0]]),
        tailR1: rot([[0, 0, 'inOutSine'], [12, 1, 'inOutSine'], [22, -4, 'inOutSine'], [32, -2.6, 'inOutSine'], [42, 1, 'inOutSine'], [48, 0]]),
        earL: rot([[0, 0, 'inOutSine'], [12, 1, 'inOutSine'], [22, -4, 'inOutSine'], [40, 2, 'inOutSine'], [48, 0]]), earR: rot([[0, 0, 'inOutSine'], [13, 1.2, 'inOutSine'], [24, -3.5, 'inOutSine'], [41, 1.6, 'inOutSine'], [48, 0]]),
        strand: rot([[0, 0, 'inOutSine'], [8, 6, 'inOutSine'], [18, -14, 'outBack'], [26, 6, 'inOutSine'], [34, -3, 'inOutSine'], [44, 4, 'inOutSine'], [48, 0]]),
        question: { ...tr([[0, 0, -6], [12, 0, -6, 'outBack'], [18, 0, 0, 'inOutSine'], [42, 0, 6]]), ...sc([[0, 0.4], [12, 0.4, 'outBack'], [18, 1, 'inOutSine'], [42, 1.05]]) } }),
    slots: { ...lids([[0, null], [30, 'lid_half'], [31, 'lid_closed'], [33, null]]), mouth: swap([[0, 'mouth_neutral'], [12, 'mouth_o'], [38, 'mouth_neutral']]),
      question: fade([[0, 0], [12, 0, 'outBack'], [16, 1], [36, 1, 'inQuad'], [42, 0]]) },
  },
  nod: {
    bones: merge(
      turn([[0, 0, 0, 'inQuad'], [5, 0, -5, 'outSine'], [10, 0, 0.8, 'inOutSine'], [15, 0, -4, 'outSine'], [21, 0, 0.6, 'inOutSine'], [28, 0, 0]]),
      { head: { ...ty([[0, 0, 'inQuad'], [5, -3, 'outSine'], [10, 0.5, 'inOutSine'], [15, -2.5, 'outSine'], [21, 0.4, 'inOutSine'], [28, 0]]), ...rot([[0, 0, 'inOutSine'], [8, 2, 'inOutSine'], [24, 1.5, 'inOutSine'], [34, 0]]) },
        torso: ty([[0, 0, 'inQuad'], [6, -1.5, 'outSine'], [11, 0.6, 'inOutSine'], [16, -1.2, 'outSine'], [22, 0.4, 'inOutSine'], [30, 0]]),
        armR: rot([[0, 0, 'inOutSine'], [7, 1.2, 'inOutSine'], [17, 1, 'inOutSine'], [30, 0]]), armL: rot([[0, 0, 'inOutSine'], [8, -1, 'inOutSine'], [18, -1.2, 'inOutSine'], [31, 0]]),
        strand: rot([[0, 0, 'inOutSine'], [7, -10, 'outBack'], [12, 8, 'inOutSine'], [17, -8, 'outBack'], [23, 6, 'inOutSine'], [30, -2, 'inOutSine'], [36, 0]]),
        tailL1: rot([[0, 0, 'inOutSine'], [8, 1.5, 'inOutSine'], [13, -1, 'inOutSine'], [18, 1.2, 'inOutSine'], [26, -0.6, 'inOutSine'], [36, 0]]),
        tailR1: rot([[0, 0, 'inOutSine'], [9, -1.2, 'inOutSine'], [14, 0.8, 'inOutSine'], [19, -1, 'inOutSine'], [27, 0.5, 'inOutSine'], [36, 0]]),
        earL: rot([[0, 0, 'inOutSine'], [7, -2, 'inOutSine'], [12, 1.4, 'inOutSine'], [17, -1.6, 'inOutSine'], [24, 1, 'inOutSine'], [36, 0]]), earR: rot([[0, 0, 'inOutSine'], [8, 2, 'inOutSine'], [13, -1.4, 'inOutSine'], [18, 1.6, 'inOutSine'], [25, -1, 'inOutSine'], [36, 0]]) }),
    slots: { ...lids([[0, null], [3, 'lid_closed'], [5, 'lid_happy'], [24, 'lid_closed'], [26, null]]), mouth: swap([[0, 'mouth_neutral'], [5, 'mouth_smile'], [26, 'mouth_neutral']]) },
  },
  shy: {
    bones: merge(
      turn([[0, 0, 0, 'inOutSine'], [6, 0.6, 0, 'inOutCubic'], [16, -8, -3, 'inOutSine'], [56, -7.2, -2.6, 'inOutCubic'], [66, 0, 0]]),
      look([[0, 0, 0], [4, 0, 0, 'outCubic'], [8, -3, -2, 'inOutSine'], [44, -2.8, -1.8, 'inOutCubic'], [48, 2, 0, 'inOutSine'], [56, 1.8, 0.2, 'inOutCubic'], [62, 0, 0]]),
      { head: rot([[0, 0, 'inOutSine'], [8, -1, 'inOutCubic'], [18, 7, 'inOutSine'], [54, 6, 'inOutCubic'], [66, 0]]),
        torso: { ...ty([[0, 0, 'inOutSine'], [8, -1, 'inOutSine'], [18, 2.5, 'inOutSine'], [54, 2, 'inOutSine'], [66, 0]]), ...rot([[0, 0, 'inOutSine'], [20, -1.2, 'inOutSine'], [34, 1, 'inOutSine'], [48, -0.8, 'inOutSine'], [66, 0]]) },
        armR: rot([[0, 0, 'inOutSine'], [16, -4, 'inOutSine'], [54, -3.5, 'inOutSine'], [66, 0]]), armL: rot([[0, 0, 'inOutSine'], [18, 4, 'inOutSine'], [54, 3.4, 'inOutSine'], [68, 0]]),
        forearmR: rot([[0, 0, 'inOutSine'], [18, -7, 'inOutSine'], [36, -5, 'inOutSine'], [54, -6, 'inOutSine'], [66, 0]]), forearmL: rot([[0, 0, 'inOutSine'], [20, 7, 'inOutSine'], [38, 5.4, 'inOutSine'], [56, 6, 'inOutSine'], [68, 0]]),
        browL: { ...ty([[0, 0, 'inOutSine'], [16, 2, 'inOutSine'], [56, 2, 'inOutSine'], [66, 0]]), ...rot([[0, 0, 'inOutSine'], [16, 8, 'inOutSine'], [56, 7, 'inOutSine'], [66, 0]]) },
        browR: { ...ty([[0, 0, 'inOutSine'], [17, 2, 'inOutSine'], [56, 2.2, 'inOutSine'], [66, 0]]), ...rot([[0, 0, 'inOutSine'], [17, -8, 'inOutSine'], [56, -7, 'inOutSine'], [66, 0]]) },
        tailL1: rot([[0, 0, 'inOutSine'], [12, -1, 'inOutSine'], [22, 3, 'inOutSine'], [36, 1.5, 'inOutSine'], [50, 2.5, 'inOutSine'], [62, -1, 'inOutSine'], [72, 0]]),
        tailR1: rot([[0, 0, 'inOutSine'], [13, -0.8, 'inOutSine'], [23, 2.4, 'inOutSine'], [37, 1.2, 'inOutSine'], [51, 2, 'inOutSine'], [63, -0.8, 'inOutSine'], [72, 0]]),
        earL: rot([[0, 0, 'inOutSine'], [12, -1.5, 'inOutSine'], [22, 3, 'inOutSine'], [60, 2, 'inOutSine'], [72, 0]]), earR: rot([[0, 0, 'inOutSine'], [13, -1.2, 'inOutSine'], [24, 3.4, 'inOutSine'], [61, 1.8, 'inOutSine'], [72, 0]]),
        strand: rot([[0, 0, 'inOutSine'], [10, -4, 'inOutSine'], [20, 8, 'outBack'], [36, 4, 'inOutSine'], [52, 6, 'inOutSine'], [64, -3, 'inOutSine'], [72, 0]]),
        sweat: tr([[0, 0, 4], [20, 0, 4, 'inSine'], [58, 0, -8]]) }),
    slots: { ...lids([[0, null], [10, 'lid_closed'], [12, null], [34, 'lid_closed'], [36, null], [64, 'lid_closed'], [66, null]]),
      mouth: swap([[0, 'mouth_neutral'], [12, 'mouth_wavy'], [60, 'mouth_neutral']]), ...blush([[0, REST_BLUSH, 'inOutSine'], [18, 1], [56, 1, 'inOutSine'], [70, REST_BLUSH]]),
      sweat: fade([[0, 0], [20, 0, 'outBack'], [24, 1], [50, 1, 'inQuad'], [58, 0]]) },
  },
  giggle: {
    bones: {
      torso: ty([[0, 0, 'inQuad'], [4, -2, 'outQuad'], [8, 3, 'inOutSine'], [11, 1], [14, 3.4, 'inOutSine'], [17, 1.2], [20, 3.2, 'inOutSine'], [23, 1], [26, 3, 'inOutSine'], [29, 1.2], [32, 2.6, 'inOutSine'], [38, 1.5, 'inOutSine'], [48, 0]]),
      head: rot([[0, 0, 'inOutSine'], [6, -1, 'inOutSine'], [14, 6, 'inOutSine'], [36, 5, 'inOutCubic'], [48, 0]]),
      armR: rot([[0, 0, 'inOutSine'], [8, 2, 'inOutSine'], [14, 1, 'inOutSine'], [20, 2.4, 'inOutSine'], [26, 1, 'inOutSine'], [32, 2, 'inOutSine'], [48, 0]]),
      armL: rot([[0, 0, 'inOutSine'], [9, -2.2, 'inOutSine'], [15, -1, 'inOutSine'], [21, -2.2, 'inOutSine'], [27, -1.2, 'inOutSine'], [33, -1.8, 'inOutSine'], [48, 0]]),
      browL: ty([[0, 0, 'inOutSine'], [8, 3, 'inOutSine'], [36, 2.4, 'inOutSine'], [46, 0]]), browR: ty([[0, 0, 'inOutSine'], [9, 3.2, 'inOutSine'], [37, 2.6, 'inOutSine'], [47, 0]]),
      tailL1: rot([[0, 0, 'inOutSine'], [6, 1, 'inOutSine'], [12, -1.5, 'inOutSine'], [18, 1.2, 'inOutSine'], [24, -1.4, 'inOutSine'], [30, 1, 'inOutSine'], [36, -0.8, 'inOutSine'], [48, 0]]),
      tailR1: rot([[0, 0, 'inOutSine'], [7, -0.8, 'inOutSine'], [13, 1.2, 'inOutSine'], [19, -1, 'inOutSine'], [25, 1.2, 'inOutSine'], [31, -0.8, 'inOutSine'], [37, 0.6, 'inOutSine'], [48, 0]]),
      earL: rot([[0, 0, 'inOutSine'], [8, -2, 'inOutSine'], [16, 2, 'inOutSine'], [24, -1.6, 'inOutSine'], [32, 1.4, 'inOutSine'], [48, 0]]), earR: rot([[0, 0, 'inOutSine'], [9, 1.8, 'inOutSine'], [17, -2, 'inOutSine'], [25, 1.5, 'inOutSine'], [33, -1.2, 'inOutSine'], [48, 0]]),
      strand: rot([[0, 0, 'inOutSine'], [6, 6, 'inOutSine'], [12, -6, 'inOutSine'], [18, 6, 'inOutSine'], [24, -5, 'inOutSine'], [30, 4, 'inOutSine'], [40, -2, 'inOutSine'], [48, 0]]),
      note: tr([[0, 0, -4], [6, 0, -4, 'outSine'], [38, 6, 18]]),
    },
    slots: { ...lids([[0, null], [3, 'lid_closed'], [5, 'lid_happy'], [38, 'lid_closed'], [40, null]]),
      mouth: swap([[0, 'mouth_neutral'], [5, 'mouth_cat'], [10, 'mouth_laugh'], [14, 'mouth_cat'], [18, 'mouth_laugh'], [22, 'mouth_cat'], [28, 'mouth_laugh'], [34, 'mouth_cat'], [40, 'mouth_neutral']]),
      ...blush([[0, REST_BLUSH, 'inOutSine'], [10, 0.95], [36, 0.95, 'inOutSine'], [46, REST_BLUSH]]), note: fade([[0, 0], [6, 0, 'outSine'], [10, 1], [32, 1, 'inQuad'], [38, 0]]) },
  },
  cheer: {
    bones: merge(
      turn([[0, 0, 0, 'inOutSine'], [6, 0, -1.5, 'inOutSine'], [14, 0, 2, 'inOutSine'], [34, 0, 1.6, 'inOutSine'], [44, 0, 0]]),
      { torso: ty([[0, 0, 'inQuad'], [6, -6, 'outBack'], [13, 12, 'inOutSine'], [20, 8, 'inOutSine'], [26, 11, 'inOutSine'], [34, 8, 'inOutSine'], [44, -1, 'inOutSine'], [48, 0]]),
        head: rot([[0, 0, 'inOutSine'], [6, 2, 'inOutSine'], [14, -4, 'inOutSine'], [30, -3, 'inOutSine'], [44, 0]]),
        armR: rot([[0, 0, 'inQuad'], [6, -4, 'outBack'], [14, 128, 'inOutSine'], [22, 122, 'inOutSine'], [30, 127, 'inOutSine'], [36, 120, 'inQuad'], [46, 0]]),
        forearmR: rot([[0, 0, 'inOutSine'], [6, 4, 'outBack'], [14, 40, 'inOutSine'], [22, 48, 'inOutSine'], [30, 40, 'inOutSine'], [36, 44, 'inQuad'], [46, 0]]),
        armL: rot([[0, 0, 'inQuad'], [7, 4, 'outBack'], [15, -126, 'inOutSine'], [23, -120, 'inOutSine'], [31, -125, 'inOutSine'], [37, -118, 'inQuad'], [47, 0]]),
        forearmL: rot([[0, 0, 'inOutSine'], [7, -4, 'outBack'], [15, -42, 'inOutSine'], [23, -48, 'inOutSine'], [31, -40, 'inOutSine'], [37, -44, 'inQuad'], [47, 0]]),
        browL: ty([[0, 0, 'inOutSine'], [8, -1, 'inOutSine'], [14, 5, 'inOutSine'], [36, 4, 'inOutSine'], [46, 0]]), browR: ty([[0, 0, 'inOutSine'], [9, -1, 'inOutSine'], [15, 5.4, 'inOutSine'], [37, 4.2, 'inOutSine'], [47, 0]]),
        tailL1: rot([[0, 0, 'inOutSine'], [8, -3, 'inOutSine'], [16, 6, 'inOutSine'], [24, -3, 'inOutSine'], [32, 4, 'inOutSine'], [40, -2, 'inOutSine'], [48, 0]]),
        tailR1: rot([[0, 0, 'inOutSine'], [9, 2.6, 'inOutSine'], [17, -5, 'inOutSine'], [25, 2.6, 'inOutSine'], [33, -3.4, 'inOutSine'], [41, 1.6, 'inOutSine'], [48, 0]]),
        earL: rot([[0, 0, 'inOutSine'], [8, -3, 'inOutSine'], [16, 4, 'inOutSine'], [26, -2, 'inOutSine'], [36, 2, 'inOutSine'], [48, 0]]), earR: rot([[0, 0, 'inOutSine'], [9, 3, 'inOutSine'], [17, -4, 'inOutSine'], [27, 2, 'inOutSine'], [37, -2, 'inOutSine'], [48, 0]]),
        strand: rot([[0, 0, 'inOutSine'], [7, 8, 'inOutSine'], [15, -14, 'outBack'], [23, 8, 'inOutSine'], [31, -8, 'inOutSine'], [40, 4, 'inOutSine'], [48, 0]]),
        ribbon: rot([[0, 0, 'inOutSine'], [8, -4, 'inOutSine'], [16, 5, 'inOutSine'], [26, -3, 'inOutSine'], [36, 2, 'inOutSine'], [48, 0]]),
        sparkle1: sc([[0, 0.4], [12, 0.4, 'outBack'], [16, 1.1, 'inOutSine'], [34, 0.8]]), sparkle2: sc([[0, 0.4], [16, 0.4, 'outBack'], [20, 1.1, 'inOutSine'], [36, 0.8]]) }),
    slots: { handR: swap([[0, 'handR'], [10, 'handR_fist'], [40, 'handR']]), handL: swap([[0, 'handL'], [11, 'handL_fist'], [41, 'handL']]),
      ...lids([[0, null], [5, 'lid_closed'], [8, 'lid_happy'], [40, 'lid_closed'], [42, null]]), mouth: swap([[0, 'mouth_neutral'], [8, 'mouth_laugh'], [40, 'mouth_neutral']]),
      ...blush([[0, REST_BLUSH, 'inOutSine'], [12, 1], [38, 1, 'inOutSine'], [46, REST_BLUSH]]),
      sparkle1: fade([[0, 0], [12, 0, 'outSine'], [15, 1], [28, 1, 'inQuad'], [34, 0]]), sparkle2: fade([[0, 0], [16, 0, 'outSine'], [19, 1], [30, 1, 'inQuad'], [36, 0]]) },
  },
  look_around: {
    bones: merge(
      look([[0, 0, 0], [3, 0, 0, 'outCubic'], [7, 3, 0.3, 'inOutSine'], [30, 2.6, 0.2, 'inOutCubic'], [36, -3, 0.3, 'inOutSine'], [60, -2.6, 0.2, 'inOutCubic'], [68, 0, 0]]),
      turn([[0, 0, 0], [5, 0, 0, 'inOutCubic'], [15, 9, 0.6, 'inOutSine'], [30, 8.2, 0.4, 'inOutCubic'], [44, -9, 0.6, 'inOutSine'], [60, -8.2, 0.4, 'inOutCubic'], [72, 0, 0]]),
      { head: rot([[0, 0, 'inOutSine'], [7, 0.5, 'inOutSine'], [16, -2.4, 'inOutSine'], [30, -2, 'inOutCubic'], [45, 2.6, 'inOutSine'], [60, 2.2, 'inOutCubic'], [72, 0]]),
        torso: { ...rot([[0, 0, 'inOutSine'], [18, -0.8, 'inOutSine'], [32, -0.6, 'inOutSine'], [48, 0.8, 'inOutSine'], [62, 0.6, 'inOutSine'], [76, 0]]), ...ty([[0, 0, 'inOutSine'], [20, 1.6, 'inOutSine'], [40, 0.4, 'inOutSine'], [56, 1.8, 'inOutSine'], [78, 0]]) },
        armR: rot([[0, 0, 'inOutSine'], [20, -1.4, 'inOutSine'], [50, 1.2, 'inOutSine'], [78, 0]]), armL: rot([[0, 0, 'inOutSine'], [22, -1.2, 'inOutSine'], [52, 1.4, 'inOutSine'], [78, 0]]),
        browL: ty([[0, 0, 'inOutSine'], [14, 2, 'inOutSine'], [30, 1.6, 'inOutSine'], [44, 2.4, 'inOutSine'], [60, 2, 'inOutSine'], [72, 0]]), browR: ty([[0, 0, 'inOutSine'], [15, 2.2, 'inOutSine'], [31, 1.8, 'inOutSine'], [45, 2.2, 'inOutSine'], [61, 1.8, 'inOutSine'], [73, 0]]),
        tailL1: rot([[0, 0, 'inOutSine'], [18, 3.5, 'inOutSine'], [32, 2.4, 'inOutSine'], [48, -3.5, 'inOutSine'], [62, -2.4, 'inOutSine'], [76, 0]]),
        tailR1: rot([[0, 0, 'inOutSine'], [20, 3, 'inOutSine'], [34, 2, 'inOutSine'], [50, -3.2, 'inOutSine'], [64, -2, 'inOutSine'], [78, 0]]),
        earL: rot([[0, 0, 'inOutSine'], [17, 3, 'inOutSine'], [31, 2, 'inOutSine'], [47, -3, 'inOutSine'], [61, -2, 'inOutSine'], [75, 0]]), earR: rot([[0, 0, 'inOutSine'], [18, 2.6, 'inOutSine'], [32, 1.8, 'inOutSine'], [48, -2.8, 'inOutSine'], [62, -1.8, 'inOutSine'], [76, 0]]),
        strand: rot([[0, 0, 'inOutSine'], [10, 6, 'inOutSine'], [20, -8, 'inOutSine'], [30, 3, 'inOutSine'], [40, -6, 'inOutSine'], [50, 8, 'inOutSine'], [62, -3, 'inOutSine'], [78, 0]]) }),
    slots: { ...lids([[0, null], [34, 'lid_half'], [35, 'lid_closed'], [37, 'lid_half'], [38, null]]), mouth: swap([[0, 'mouth_neutral']]) },
  },
  talk: {
    bones: merge(
      turn([[0, 0, 0, 'inOutSine'], [10, 0, -1.2, 'inOutSine'], [20, 0, 0.6, 'inOutSine'], [34, 0, -1, 'inOutSine'], [48, 2.6, 0.5, 'inOutSine'], [60, 0, -0.8, 'inOutSine'], [72, 0, 0]]),
      { head: rot(swing(72, 1.6, 0, 2)), torso: { ...ty([[0, 0, 'inOutSine'], [36, 2.5, 'inOutSine'], [72, 0]]), ...rot(swing(72, 0.8, 6)) },
        browL: ty([[0, 0, 'inOutSine'], [14, 3, 'inOutSine'], [22, 3, 'inOutSine'], [28, 0.5, 'inOutSine'], [36, 3.5, 'inOutSine'], [50, 0.5, 'inOutSine'], [72, 0]]),
        browR: ty([[0, 0, 'inOutSine'], [15, 2.6, 'inOutSine'], [23, 2.6, 'inOutSine'], [29, 0.6, 'inOutSine'], [37, 3.2, 'inOutSine'], [51, 0.4, 'inOutSine'], [72, 0]]),
        armR: rot(swing(72, 1.2, 8)), forearmR: rot([[0, 0, 'inOutSine'], [16, 6, 'inOutSine'], [30, 2, 'inOutSine'], [46, 5, 'inOutSine'], [72, 0]]), armL: rot(swing(72, -1, 12)),
        tailL1: rot(swing(72, 1.4, 6, 2)), tailR1: rot(swing(72, 1.2, 8, 2)),
        earL: rot(swing(72, 1.6, 6)), earR: rot(swing(72, 1.4, 9)), strand: rot(swing(72, 5, 6, 2)) }),
    slots: { ...lids([[0, null], [44, 'lid_half'], [45, 'lid_closed'], [47, null]]),
      mouth: swap([[0, 'mouth_neutral'], [4, 'mouth_talk'], [8, 'mouth_neutral'], [11, 'mouth_talk'], [16, 'mouth_o'], [20, 'mouth_talk'], [24, 'mouth_neutral'], [30, 'mouth_talk'], [34, 'mouth_o'], [38, 'mouth_talk'], [42, 'mouth_neutral'], [50, 'mouth_talk'], [54, 'mouth_o'], [58, 'mouth_talk'], [62, 'mouth_neutral']]) },
  },
  pout: {
    bones: merge(
      turn([[0, 0, 0, 'inQuad'], [6, 1, 0, 'outBack'], [14, -9, 1.5, 'inOutSine'], [42, -8.2, 1.2, 'inOutCubic'], [54, 0, 0]]),
      look([[0, 0, 0], [40, 0, 0, 'outCubic'], [44, 3, 0, 'inOutSine'], [50, 2.6, 0, 'inOutCubic'], [56, 0, 0]]),
      { head: rot([[0, 0, 'inQuad'], [6, 1.5, 'outBack'], [14, -6, 'inOutSine'], [42, -5, 'inOutCubic'], [54, 0]]),
        torso: { ...rot([[0, 0, 'inOutSine'], [8, -1.5, 'inOutSine'], [42, -1.2, 'inOutSine'], [54, 0]]), ...ty([[0, 0, 'inQuad'], [6, -2, 'outBack'], [14, 3, 'inOutSine'], [42, 2.5, 'inOutSine'], [54, 0]]) },
        armR: rot([[0, 0, 'inOutSine'], [12, -5, 'inOutSine'], [42, -4.5, 'inOutSine'], [54, 0]]), armL: rot([[0, 0, 'inOutSine'], [13, 5, 'inOutSine'], [42, 4.5, 'inOutSine'], [55, 0]]),
        forearmR: rot([[0, 0, 'inOutSine'], [12, -12, 'inOutSine'], [42, -11, 'inOutSine'], [54, 0]]), forearmL: rot([[0, 0, 'inOutSine'], [13, 12, 'inOutSine'], [42, 11, 'inOutSine'], [55, 0]]),
        browL: rot([[0, 0, 'inOutSine'], [10, -10, 'outBack'], [46, -9, 'inOutSine'], [54, 0]]), browR: rot([[0, 0, 'inOutSine'], [11, 10, 'outBack'], [46, 9, 'inOutSine'], [55, 0]]),
        tailL1: rot([[0, 0, 'inOutSine'], [10, 2, 'inOutSine'], [18, -4, 'inOutSine'], [28, 1.5, 'inOutSine'], [40, -1, 'inOutSine'], [52, 2, 'inOutSine'], [60, 0]]),
        tailR1: rot([[0, 0, 'inOutSine'], [11, 1.6, 'inOutSine'], [19, -3.4, 'inOutSine'], [29, 1.2, 'inOutSine'], [41, -0.8, 'inOutSine'], [53, 1.6, 'inOutSine'], [60, 0]]),
        earL: rot([[0, 0, 'inOutSine'], [10, 2, 'inOutSine'], [20, -3, 'inOutSine'], [50, 1, 'inOutSine'], [60, 0]]), earR: rot([[0, 0, 'inOutSine'], [11, 2.2, 'inOutSine'], [21, -2.6, 'inOutSine'], [51, 1.2, 'inOutSine'], [60, 0]]),
        strand: rot([[0, 0, 'inOutSine'], [8, 6, 'inOutSine'], [16, -10, 'outBack'], [26, 4, 'inOutSine'], [40, -2, 'inOutSine'], [52, 3, 'inOutSine'], [60, 0]]),
        anger: sc([[0, 0.5], [12, 0.5, 'outBack'], [16, 1.1, 'inOutSine'], [22, 0.95, 'inOutSine'], [28, 1.1, 'inOutSine'], [34, 0.95, 'inOutSine'], [40, 1]]) }),
    slots: { ...lids([[0, null], [8, 'lid_closed'], [42, 'lid_half'], [52, null]]), mouth: swap([[0, 'mouth_neutral'], [8, 'mouth_pout'], [50, 'mouth_neutral']]),
      ...blush([[0, REST_BLUSH, 'inOutSine'], [14, 0.9], [44, 0.9, 'inOutSine'], [56, REST_BLUSH]]), anger: fade([[0, 0], [12, 0, 'outBack'], [15, 1], [40, 1, 'inQuad'], [46, 0]]) },
  },
};

// Before writing: drop the channels too small to see at the display size (the rig carries them in
// every clip by the same helpers, a nod has no use for the back hair's sideways slide) and vary
// the in-and-out eases of the hair and the limbs, so the clips do not all breathe on one curve.
const SMALLEST = 2.6;   // units: 2 screen pixels at 0.8 pixels per unit, and a little room
const EASES = ['inOutSine', 'inOutQuad', 'inOutSine', 'inOutCubic'];
export function polish(all, sk) {
  const length = Object.fromEntries(sk.bones.map(b => [b.name, b.length || 30]));
  const out = {};
  for (const [name, clip] of Object.entries(all)) {
    const bones = {};
    Object.keys(clip.bones).forEach((bone, b) => {
      const t = {};
      for (const [channel, keys] of Object.entries(clip.bones[bone])) {
        const travel = channel === 'rotate' ? (Math.max(...keys.map(k => k.value)) - Math.min(...keys.map(k => k.value))) * Math.PI / 180 * length[bone]
          : channel === 'translate' ? Math.max(...keys.map(k => Math.hypot(k.x - keys[0].x, k.y - keys[0].y)))
          : (Math.max(...keys.map(k => k.x)) - Math.min(...keys.map(k => k.x))) * length[bone];
        if (travel < SMALLEST) {   // too small to see: drop the motion, keep a pose it holds
          const first = keys[0], still = channel === 'rotate' ? first.value === 0 : channel === 'translate' ? !first.x && !first.y : first.x === 1 && first.y === 1;
          if (!still) t[channel] = [{ time: 0, ...Object.fromEntries(Object.entries(first).filter(([k]) => k !== 'time' && k !== 'curve')) }];
          continue;
        }
        t[channel] = keys.map((k, i) => (k.curve === 'inOutSine' && !/^(face|head|torso|look)$/.test(bone) ? { ...k, curve: EASES[(b + i) % EASES.length] } : k));
      }
      if (Object.keys(t).length) bones[bone] = t;
    });
    out[name] = { ...clip, bones };
  }
  return out;
}

export async function build() {
  if (!fs.existsSync(path.join(DIR, NAME + '.json'))) upgrade();
  fresh(DIR, NAME);
  await finish(DIR, NAME, brief, polish(clips, JSON.parse(fs.readFileSync(path.join(DIR, NAME + '.json'), 'utf8'))), { viewport: VIEW, strip: { width: 200, columns: 6 } });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { if (process.argv[2] === '--upgrade') upgrade(); await build(); }
