// Gate for the ready-made motions (src/deliver/starter-motions.js, write_animation { starter }):
// every motion a figure build offers passes the studio's own action and anatomy checks as written,
// a cycle closes on itself, a walk always has a foot on the ground, and what a build cannot do is
// refused with what it can.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../src/mcp/server.js';
import { actionFindings } from '../src/understand/actions.js';
import { backwardKnees, reversedFeet, toesUp } from '../src/understand/anatomy.js';
import { compileSkeleton, sample } from '../src/engine/index.js';
import { starterMotion, rigRoles } from '../src/deliver/starter-motions.js';

function studio() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-starter-'));
  const sent = [];
  const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m), all: true });
  const call = async (name, args) => {
    sent.length = 0;
    await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
    const r = sent[0].result;
    return r.structuredContent ?? JSON.parse(r.content.find(c => c.type === 'text').text);
  };
  return { dir, call, close: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const OFFERS = { upper: ['idle', 'wave', 'punch'], side: ['idle', 'walk', 'run', 'jump', 'wave', 'punch'], adult: ['idle', 'wave', 'punch'] };
const LOOPS = new Set(['idle', 'walk', 'run']);

test('every motion each figure build offers is clean on the studio\'s own checks, and a cycle closes', async () => {
  const s = studio();
  try {
    for (const [build, motions] of Object.entries(OFFERS)) {
      const drawn = await s.call('draw_rig', { name: build, parts: [{ name: 'me', component: { component: 'figure', build }, at: [0, 0] }] });
      assert.equal(drawn.error, undefined, JSON.stringify(drawn.error));
      for (const m of motions) {
        const done = await s.call('write_animation', { from: `${build}.json`, animation: m, starter: m });
        assert.equal(done.error, undefined, `${build} ${m}: ${JSON.stringify(done.error)}`);
        assert.equal(done.starter.loop, LOOPS.has(m), `${build} ${m} loop`);
        const sk = JSON.parse(fs.readFileSync(path.join(s.dir, done.file), 'utf8'));
        assert.deepEqual(actionFindings(sk, m).map(f => f.code), [], `${build} ${m}: action checks`);
        assert.deepEqual([...backwardKnees(sk, m), ...reversedFeet(sk, m), ...toesUp(sk, m, { locomotion: m === 'walk' || m === 'run' })], [], `${build} ${m}: anatomy`);
        assert.equal(done.conventions, undefined, `${build} ${m}: conventions ${JSON.stringify(done.conventions)}`);
        const model = compileSkeleton(sk), [start, end] = sample(model, m, [0, done.duration]);
        for (const b of start.bones) {
          const e = end.bones.find(x => x.name === b.name);
          assert.ok(Math.hypot(e.worldX - b.worldX, e.worldY - b.worldY) < 0.5, `${build} ${m}: ${b.name} ends where it starts`);
        }
      }
    }
    // A walk always has a foot down: at every frame one foot is within 2% of the height of the ground.
    const sk = JSON.parse(fs.readFileSync(path.join(s.dir, 'side_v2.json'), 'utf8'));
    const model = compileSkeleton(sk), H = sk.skeleton.height;
    const frames = sample(model, 'walk', Array.from({ length: 61 }, (_, i) => i / 60));
    const feet = ['footFront', 'footBack'], ground = Math.min(...frames.flatMap(f => feet.map(n => f.bones.find(b => b.name === n).worldY)));
    for (const [i, f] of frames.entries()) assert.ok(feet.some(n => f.bones.find(b => b.name === n).worldY <= ground + H * 0.02), `a foot is down at frame ${i}`);
    // What a build cannot do is refused, with what it can.
    const walk = await s.call('write_animation', { from: 'adult.json', animation: 'walk', starter: 'walk' });
    assert.match(walk.error.message, /cannot walk.*It can: idle, wave, punch/);
    const legless = await s.call('write_animation', { from: 'upper.json', animation: 'run', starter: 'run' });
    assert.match(legless.error.message, /two legs/);
    const both = await s.call('write_animation', { from: 'upper.json', animation: 'x', starter: 'idle', clip: { bones: {} } });
    assert.match(both.error.message, /not both/);
  } finally { s.close(); }
});

test('bones are found by role, with a prefix and with any proportions; a rig without them is told what is missing', () => {
  const bone = (name, parent, x, y) => ({ name, parent, x, y });
  const sk = { skeleton: { height: 400 }, bones: [bone('root'), bone('kid_body', 'root', 0, 200),
    bone('kid_thighL', 'kid_body', 20, 0), bone('kid_shinL', 'kid_thighL', 0, -100), bone('kid_footL', 'kid_shinL', 0, -100),
    bone('kid_thighR', 'kid_body', -20, 0), bone('kid_shinR', 'kid_thighR', 0, -100), bone('kid_footR', 'kid_shinR', 0, -100),
    bone('kid_upperArmR', 'kid_body', -40, 150), bone('kid_forearmR', 'kid_upperArmR', 0, -60), bone('kid_handR', 'kid_forearmR', 0, -50),
    bone('kid_head', 'kid_body', 0, 180)] };
  const roles = rigRoles(sk);
  assert.equal(roles.kind, 'front');
  assert.equal(roles.body, 'kid_body');
  assert.equal(roles.arms[0].out, -1, 'the right arm hangs on the -x side');
  const { clip } = starterMotion(sk, 'wave');
  assert.ok(clip.bones.kid_upperArmR.rotate.some(k => k.value <= -140), 'the arm rises out to its own side');
  assert.throws(() => starterMotion({ bones: [bone('root'), bone('a', 'root', 0, 0)] }, 'wave'), /no a body bone/);
  assert.throws(() => starterMotion(sk, 'dance'), /starter is one of/);
});
