// Gate for src/understand/anatomy.js and its findings in critique_animation: a knee that bends the
// wrong way, a foot turned around, and a foot standing on its heel. Each check fires on the broken
// leg and stays quiet on the sound one, a mirrored skeleton included.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backwardKnees, reversedFeet, toesUp } from '../src/understand/anatomy.js';
import { critiqueAnimation } from '../src/understand/critique.js';

// One leg facing +x: the thigh and shin hang straight down from the hips, the foot points forward
// with its art in front of the ankle (as a drawn foot is).
const leg = ({ mirror = false, footArtX = 9, footArt = true } = {}) => ({
  skeleton: { height: 200 },
  bones: [
    { name: 'root', ...(mirror ? { scaleX: -1 } : {}) },
    { name: 'hips', parent: 'root', y: 100 },
    { name: 'thigh', parent: 'hips', rotation: -90, length: 45 },
    { name: 'shin', parent: 'thigh', x: 45, length: 45 },
    { name: 'foot', parent: 'shin', x: 45, rotation: 90, length: 0 },
  ],
  slots: [
    { name: 'thigh', bone: 'thigh', attachment: 'thigh' },
    { name: 'shin', bone: 'shin', attachment: 'shin' },
    ...(footArt ? [{ name: 'foot', bone: 'foot', attachment: 'foot' }] : []),
  ],
  skins: [{ name: 'default', attachments: {
    thigh: { thigh: { x: 22, width: 46, height: 16 } },
    shin: { shin: { x: 22, width: 46, height: 14 } },
    ...(footArt ? { foot: { foot: { x: footArtX, y: -2, width: 26, height: 9 } } } : {}),
  } }],
  animations: {},
});
const clip = (sk, name, bones) => ({ ...sk, animations: { [name]: { bones } } });
const rotate = (times, values) => ({ rotate: times.map((time, i) => ({ time, value: values[i] })) });

test('a knee that bends back is sound; one that bends toward the toes is flagged', () => {
  const sound = clip(leg(), 'crouch', { shin: rotate([0, 0.5, 1], [0, -70, 0]) });
  assert.deepEqual(backwardKnees(sound, 'crouch'), []);
  const broken = clip(leg(), 'crouch', { shin: rotate([0, 0.5, 1], [0, 70, 0]) });
  const found = backwardKnees(broken, 'crouch');
  assert.equal(found.length, 1);
  assert.equal(found[0].knee, 'shin');
  assert.ok(found[0].bend > 60 && found[0].bend <= 70, JSON.stringify(found));
  assert.equal(found[0].time, 0.5);
  // A slight wobble under the threshold is a straight leg, whatever its side.
  assert.deepEqual(backwardKnees(clip(leg(), 'idle', { shin: rotate([0, 1], [0, 8]) }), 'idle'), []);
});

test('a mirrored skeleton is measured in its own space', () => {
  assert.deepEqual(backwardKnees(clip(leg({ mirror: true }), 'crouch', { shin: rotate([0, 0.5, 1], [0, -70, 0]) }), 'crouch'), []);
  assert.equal(backwardKnees(clip(leg({ mirror: true }), 'crouch', { shin: rotate([0, 0.5, 1], [0, 70, 0]) }), 'crouch').length, 1);
});

test('a setup pose drawn with the knee bent toward the toes is caught in the setup pose itself', () => {
  const sk = leg();
  sk.bones.find(b => b.name === 'shin').rotation = 40;   // the knee bent toward the toes
  sk.bones.find(b => b.name === 'foot').rotation = 50;   // the foot still pointing forward
  const found = backwardKnees({ ...sk, animations: { idle: { bones: {} } } }, 'idle');
  assert.equal(found.length, 1);
  assert.equal(found[0].time, null);
  assert.equal(found[0].bend, 40);
});

test('a foot turned around is flagged; a foot pointed down the shin is not', () => {
  assert.deepEqual(reversedFeet(clip(leg(), 'kick', { foot: rotate([0, 0.5, 1], [0, -80, 0]) }), 'kick'), [], 'pointed toes');
  const turned = reversedFeet(clip(leg(), 'kick', { foot: rotate([0, 0.5, 1], [0, -150, 0]) }), 'kick');
  assert.equal(turned.length, 1);
  assert.equal(turned[0].foot, 'foot');
  assert.equal(turned[0].toeFrom, 'art');
  // The art sits 12.5 degrees below the foot bone: the setup ankle is 77.5, turned 150 it is 72.5 past the shin.
  assert.equal(turned[0].past, 72.5);
});

test('the toes come from the foot bone when the art does not say where they are', () => {
  const centred = reversedFeet(clip(leg({ footArtX: 0 }), 'kick', { foot: rotate([0, 0.5, 1], [0, -150, 0]) }), 'kick');
  assert.equal(centred[0]?.toeFrom, 'bone');
  assert.equal(reversedFeet(clip(leg({ footArt: false }), 'kick', { foot: rotate([0, 0.5, 1], [0, -150, 0]) }), 'kick')[0]?.toeFrom, 'bone');
});

test('a foot on the ground with its toes up is flagged; a heel strike or a lifted foot is not', () => {
  const held = toesUp(clip(leg(), 'idle', { foot: rotate([0, 0.2, 1, 1.2], [0, 45, 45, 0]) }), 'idle');
  assert.equal(held.length, 1);
  assert.ok(held[0].angle >= 44 && held[0].angle <= 45, JSON.stringify(held));
  assert.ok(held[0].to - held[0].from >= 0.5);
  // Up for a frame or two, as a heel strikes the ground.
  assert.deepEqual(toesUp(clip(leg(), 'idle', { foot: rotate([0, 0.033, 0.066, 0.1, 1], [0, 45, 45, 0, 0]) }), 'idle'), []);
  // Toes up with the foot in the air: a kick, not a stance.
  assert.deepEqual(toesUp(clip(leg(), 'kick', { thigh: rotate([0, 0.2, 0.8, 1], [0, 80, 80, 0]), foot: rotate([0, 0.2, 0.8, 1], [0, 45, 45, 0]) }), 'kick'), []);
  // A walk's contact is allowed a little longer than a stance.
  const contact = clip(leg(), 'walk', { foot: rotate([0, 0.05, 0.2, 0.25], [0, 45, 45, 0]) });
  assert.equal(toesUp(contact, 'walk').length, 1);
  assert.deepEqual(toesUp(contact, 'walk', { locomotion: true }), []);
});

test('critique_animation reports the legs for a figure and leaves a UI part alone', () => {
  const sk = clip(leg(), 'crouch', { shin: rotate([0, 0.5, 1], [0, 70, 0]), foot: rotate([0, 0.5, 1], [0, -150, 0]) });
  const result = critiqueAnimation(sk, 'crouch', { subject: 'character' });
  const codes = result.findings.map(f => f.code);
  assert.ok(codes.includes('knee-backwards') && codes.includes('foot-reversed'), codes.join(', '));
  assert.equal(result.verdict, 'mechanical');
  const knee = result.findings.find(f => f.code === 'knee-backwards');
  assert.equal(knee.params.measure.knee, 'shin');
  assert.match(knee.params.fix, /only bends back/);
  const ui = critiqueAnimation(sk, 'crouch', { subject: 'ui' }).findings.map(f => f.code);
  assert.ok(!ui.includes('knee-backwards') && !ui.includes('foot-reversed'), ui.join(', '));
  const toe = critiqueAnimation(clip(leg(), 'idle', { foot: rotate([0, 0.2, 1, 1.2], [0, 45, 45, 0]) }), 'idle', { subject: 'character' });
  assert.ok(toe.findings.some(f => f.code === 'foot-toe-up'));
});

test('a rig without legs, or a leg that is only a chain of two, has nothing to measure', () => {
  const arm = { skeleton: { height: 100 }, bones: [{ name: 'root' }, { name: 'arm', parent: 'root', length: 40 }, { name: 'hand', parent: 'arm', x: 40 }],
    animations: { wave: { bones: { arm: rotate([0, 1], [0, 90]) } } } };
  assert.deepEqual(backwardKnees(arm, 'wave'), []);
  assert.deepEqual(reversedFeet(arm, 'wave'), []);
  assert.deepEqual(toesUp(arm, 'wave'), []);
  const short = { skeleton: { height: 100 }, bones: [{ name: 'root' }, { name: 'leg', parent: 'root', rotation: -90, length: 40 }, { name: 'foot', parent: 'leg', x: 40, rotation: 90 }],
    animations: { idle: { bones: { leg: rotate([0, 1], [0, 30]) } } } };
  assert.deepEqual(backwardKnees(short, 'idle'), []);
});
