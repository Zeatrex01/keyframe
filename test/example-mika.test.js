// Mika in examples/showcase/mika: an anime girl, a painted rig, an emotion set, a wave and the
// short reactions (tilt, nod, shy, giggle, cheer, talk, pout).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileSkeleton, sample } from '../src/engine/index.js';
import { showcaseGates, apart } from './helpers/showcase.js';

const { skeleton } = showcaseGates('mika');
const model = compileSkeleton(skeleton);
const pose = (clip, time) => sample(model, clip, [time])[0];
const end = clip => model.animations.get(clip).duration;
const slot = (clip, t, name) => pose(clip, t).slots.find(s => s.name === name).attachment;
const REACTIONS = ['wave', 'tilt', 'look_around', 'nod', 'shy', 'giggle', 'cheer', 'pout'];
// effects are see-through at rest, so where they wait does not count
const FX = new Set(['question', 'sweat', 'note', 'heart', 'anger', 'sparkle1', 'sparkle2', 'zzz', 'tearL', 'tearR']);
const atRest = p => ({ bones: p.bones.filter(b => !FX.has(b.name)) });

test('mika: each way in ends on the pose its loop starts from, and to_idle ends on idle', () => {
  for (const [into, loop] of [['happy_in', 'happy'], ['surprised_in', 'surprised'], ['to_idle', 'idle']]) {
    const { worst, where } = apart(pose(into, end(into)), pose(loop, 0));
    assert.ok(worst < 0.5, `${into} ends ${worst.toFixed(2)} away from ${loop} (${where})`);
  }
});

test('mika: every reaction starts and ends on the rest pose, so it plays from idle and back', () => {
  for (const clip of REACTIONS) for (const t of [0, end(clip)]) {
    const { worst, where } = apart(atRest(pose(clip, t)), atRest(pose('idle', 0)));
    assert.ok(worst < 0.5, `${clip} @${t}s is ${worst.toFixed(2)} away from idle (${where})`);
  }
});

test('mika: the wave raises the arm with the open hand, the cheer both fists, and both come back', () => {
  assert.equal(slot('wave', 0, 'handR'), 'handR'); assert.equal(slot('wave', 0.5, 'handR'), 'handR_open'); assert.equal(slot('wave', end('wave'), 'handR'), 'handR');
  const up = (clip, bone, t) => pose(clip, t).bones.find(b => b.name === bone).worldY - pose(clip, 0).bones.find(b => b.name === bone).worldY;
  assert.ok(up('wave', 'forearmR', 0.5) > 60, 'the forearm is not raised for the wave');
  for (const side of ['L', 'R']) {
    assert.equal(slot('cheer', 0.6, 'hand' + side), 'hand' + side + '_fist');
    assert.ok(up('cheer', 'hand' + side, 0.6) > 150, `the ${side} fist is not up in the cheer`);
  }
});

test('mika: no lash is drawn over a lid (each lid draws its own lash line)', () => {
  for (const clip of model.animations.keys()) for (let t = 0; t <= end(clip) + 1e-6; t += 1 / 30) for (const side of ['L', 'R']) {
    if (slot(clip, t, 'lid' + side)) assert.equal(slot(clip, t, 'lash' + side), null, `${clip} @${t.toFixed(3)}s shows lash${side} under a lid`);
  }
});

test('mika: the face slides against the head in a turn, and the back hair the other way', () => {
  const x = (t, bone) => pose('pout', t).bones.find(b => b.name === bone).x;
  const slide = bone => x(0.6, bone) - x(0, bone);
  assert.ok(slide('face') < -4, `the face slides ${slide('face').toFixed(2)}: it does not turn away in the pout`);
  assert.ok(slide('fringe') < -2 && slide('fringe') > slide('face'), 'the fringe does not follow the face part of the way');
  assert.ok(slide('hairBack') > 1.5, `the back hair slides ${slide('hairBack').toFixed(2)}: it does not move against the turn`);
});

test('mika: look_around turns in depth layers, the nose furthest and the back hair against the turn', () => {
  const x = (t, bone) => pose('look_around', t).bones.find(b => b.name === bone).x;
  const slide = bone => x(fr22, bone) - x(0, bone);
  const fr22 = 22 / 30;
  assert.ok(slide('face') > 6, `the face slides ${slide('face').toFixed(2)}: it does not turn`);
  // the features sit on the face bone, so their slides are on top of the face's own
  assert.ok(slide('nose') > 3, 'the nose, the nearest layer, does not travel further than the face');
  assert.ok(slide('fringe') > 2 && slide('fringe') < slide('face'), 'the fringe does not sit between the skull and the face');
  assert.ok(slide('hairBack') < -2, `the back hair slides ${slide('hairBack').toFixed(2)}: it does not move against the turn`);
  assert.ok(slide('eyeR') < slide('eyeL') - 1, 'the far eye does not close in on the nose');
});
