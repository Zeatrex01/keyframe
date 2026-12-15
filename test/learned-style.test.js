// Gate for lessons reaching the drawing (src/art/learned-style.js, mcp/style-file.js): a number
// learned on a look card that names a guide setting changes the next guide made from that card's
// preset, the drawing made with it, and the answers say which lesson did it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyLearned } from '../src/art/learned-style.js';
import { presetStyle, validateStyle } from '../src/art/style.js';
import { createServer } from '../src/mcp/server.js';

const card = (id, numbers) => ({ id, numbers, sources: ['a critique'] });

test('no lessons, no change: the guide is the preset as it was', () => {
  const style = presetStyle('anime-cel');
  const done = applyLearned(style, []);
  assert.equal(done.style, style);
  assert.deepEqual([done.lessons, done.skipped], [[], []]);
});

test('a learned number named for a setting changes the guide of that card\'s preset only', () => {
  const learned = [card('anime-cel', { shadow: 0.18, faceShadow: [0.05, 0.1], note: 'text' })];
  const cel = applyLearned(presetStyle('anime-cel'), learned);
  assert.equal(cel.style.cel.shadow, 0.18);
  assert.deepEqual(cel.lessons, [{ technique: 'anime-cel', setting: 'cel.shadow', from: 0.24, to: 0.18, source: 'a critique' }]);
  assert.deepEqual(cel.style.lessons, cel.lessons, 'the guide carries where its values came from');
  assert.doesNotThrow(() => validateStyle(cel.style));
  assert.equal(applyLearned(presetStyle('clean'), learned).lessons.length, 0, 'an anime lesson leaves the clean look alone');
});

test('a range pulls the preset value into it; a dotted path names any setting; a bad value is skipped, not thrown', () => {
  assert.equal(applyLearned(presetStyle('anime-cel'), [card('anime-cel', { shadowBand: [0.1, 0.2] })]).style.cel.shadow, 0.2);
  assert.equal(applyLearned(presetStyle('anime-cel'), [card('anime-cel', { shadowBand: [0.2, 0.3] })]).lessons.length, 0, 'already inside: nothing to do');
  assert.equal(applyLearned(presetStyle('clean'), [card('clean', { 'stroke.bold': 3.5 })]).style.stroke.bold, 3.5);
  const bad = applyLearned(presetStyle('anime-cel'), [card('anime-cel', { shadow: 5, rim: 0.1 })]);
  assert.equal(bad.style.cel.shadow, 0.24);
  assert.equal(bad.style.cel.rim, 0.1, 'the good number still lands');
  assert.equal(bad.skipped[0].number, 'shadow');
  assert.match(bad.skipped[0].why, /cel\.shadow must be 0-0\.9/);
});

function studio(library) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-lesson-'));
  const sent = [];
  const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m), all: true });
  const call = async (name, args) => {
    const previous = process.env.KS_LIBRARY; process.env.KS_LIBRARY = library;
    try {
      sent.length = 0;
      await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
    } finally { process.env.KS_LIBRARY = previous; }
    const r = sent[0].result;
    return r.structuredContent ?? JSON.parse(r.content.find(c => c.type === 'text').text);
  };
  return { dir, call };
}

test('learn, then the next guide and the next drawing carry the lesson, and say so', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-lesson-lib-'));
  const empty = path.join(root, 'empty'), taught = path.join(root, 'taught');
  const draw = { name: 'b', parts: [{ name: 'play', component: { component: 'button', label: 'PLAY' }, at: [0, 0] }] };
  try {
    const before = studio(empty), after = studio(taught);
    const learned = await after.call('style_guide', { learn: { technique: 'anime-cel', source: 'a critique of the hero', numbers: { shadow: 0.5 }, lesson: 'the shadow band read too thin; widened it' } });
    assert.equal(learned.learned, 'anime-cel');
    for (const s of [before, after]) assert.equal((await s.call('style_guide', { preset: 'anime-cel' })).error, undefined);
    const guide = await after.call('style_guide', { preset: 'anime-cel' });
    assert.deepEqual(guide.lessons.map(l => [l.setting, l.to]), [['cel.shadow', 0.5]]);
    assert.equal(JSON.parse(fs.readFileSync(path.join(after.dir, 'keyframe.style.json'), 'utf8')).cel.shadow, 0.5);
    const plain = await before.call('draw_rig', draw), shaded = await after.call('draw_rig', draw);
    assert.equal(plain.lessons, undefined);
    assert.deepEqual(shaded.lessons, ['cel.shadow 0.5 (anime-cel: a critique of the hero)']);
    assert.notDeepEqual(fs.readFileSync(path.join(after.dir, 'b.png')), fs.readFileSync(path.join(before.dir, 'b.png')), 'the lesson changes the pixels');
    // An explicit setting wins over the lesson, and the guide stops claiming it.
    const set = await after.call('style_guide', { preset: 'anime-cel', set: { cel: { shadow: 0.3 } } });
    assert.equal(set.lessons, undefined);
    assert.equal(JSON.parse(fs.readFileSync(path.join(after.dir, 'keyframe.style.json'), 'utf8')).cel.shadow, 0.3);
    for (const s of [before, after]) fs.rmSync(s.dir, { recursive: true, force: true });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
