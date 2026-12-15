// Gate for taking parts out of a drawing (src/art/remove-parts.js, draw_rig { remove }): the rest
// stays as drawn, a component goes whole, and nothing is left hanging or half-drawn.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { removeParts } from '../src/art/remove-parts.js';
import { createServer } from '../src/mcp/server.js';

const doc = { name: 'd', parts: [
  { name: 'body', source: { component: {}, of: 'hero' } }, { name: 'head', parent: 'body', source: { of: 'hero' } },
  { name: 'hat', parent: 'head' }, { name: 'sign' }, { name: 'board', parent: 'sign' },
] };

test('a part, or a component with every piece it drew, comes out; the rest stays in order', () => {
  assert.deepEqual(removeParts(doc, ['board']).doc.parts.map(p => p.name), ['body', 'head', 'hat', 'sign']);
  const { doc: left, removed } = removeParts(doc, ['hero', 'hat']);
  assert.deepEqual(removed, ['body', 'head', 'hat']);
  assert.deepEqual(left.parts.map(p => p.name), ['sign', 'board']);
  assert.equal(doc.parts.length, 5, 'the drawing given is not changed');
});

test('what cannot come out says why', () => {
  assert.throws(() => removeParts(doc, ['head']), /piece of the component "hero"/);
  assert.throws(() => removeParts(doc, ['sign']), /"board" hangs from a part being removed/);
  assert.throws(() => removeParts(doc, ['hero']), /"hat" hangs/);
  assert.throws(() => removeParts(doc, ['cape']), /"cape" is not a part/);
  assert.throws(() => removeParts(doc, ['hero', 'hat', 'sign', 'board']), /at least one part/);
  assert.throws(() => removeParts(null, ['x']), /no drawing/);
});

test('draw_rig { remove } rebuilds the drawing without the part and drops its keys from the clips', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-remove-'));
  const sent = [];
  const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m), all: true });
  const call = async (name, args) => { sent.length = 0; await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }); const r = sent[0].result; return r.structuredContent ?? JSON.parse(r.content.find(c => c.type === 'text').text); };
  try {
    const drawn = await call('draw_rig', { name: 'ui', parts: [
      { name: 'play', component: { component: 'button', label: 'PLAY' }, at: [0, 0] },
      { name: 'dot', box: [20, 20], shapes: [{ circle: [10, 10, 9], fill: 'danger' }], at: [120, 30] },
    ] });
    assert.equal(drawn.error, undefined, JSON.stringify(drawn.error));
    const file = path.join(dir, 'ui.json');
    const sk = JSON.parse(fs.readFileSync(file, 'utf8'));
    sk.animations = { pulse: { bones: { dot: { scale: [{ x: 1, y: 1 }, { time: 0.3, x: 1.4, y: 1.4 }] }, play: { rotate: [{ value: 0 }, { time: 0.3, value: 5 }] } } } };
    fs.writeFileSync(file, JSON.stringify(sk));
    const pngBefore = fs.readFileSync(path.join(dir, 'ui.png'));
    const done = await call('draw_rig', { name: 'ui', remove: ['dot'] });
    assert.equal(done.error, undefined, JSON.stringify(done.error));
    assert.deepEqual(done.removed, ['dot']);
    assert.ok(!done.parts.includes('dot') && done.parts.includes('play'));
    assert.deepEqual(done.dropped, ['pulse: bone dot']);
    const after = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.ok(!after.bones.some(b => b.name === 'dot'));
    assert.ok(after.animations.pulse.bones.play, 'keys on the parts that stay are kept');
    assert.notDeepEqual(fs.readFileSync(path.join(dir, 'ui.png')), pngBefore);
    assert.ok(done.backups.json, 'the files were backed up first');
    // A restyle draws what is left, not what was removed.
    const restyled = await call('draw_rig', { name: 'ui', restyle: true });
    assert.ok(!restyled.parts.includes('dot'));
    const refused = await call('draw_rig', { name: 'ui', remove: ['dot'] });
    assert.match(refused.error.message, /"dot" is not a part/);
    const both = await call('draw_rig', { name: 'ui', remove: ['play'], parts: [{ name: 'play', component: { component: 'button', label: 'GO' }, at: [0, 0] }] });
    assert.equal(both.error.code, 'bad-argument');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
