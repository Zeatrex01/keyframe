// The drawing-technique library: one classification of every card, cards that point at real
// studio settings, and the learning side (style_guide { learn }) that keeps numbers, rules and
// lessons per user, outside every project, so they win the next time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../src/mcp/server.js';
import { FAMILIES, TECHNIQUES, LEARNING, techniqueOf, withLearned, techniqueIndex } from '../src/art/techniques.js';
import { STYLE_PRESETS } from '../src/art/style.js';

function studio() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-tech-'));
  const library = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-tech-lib-'));
  const previous = process.env.KS_LIBRARY; process.env.KS_LIBRARY = library;
  const sent = [];
  const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m) });
  let id = 0;
  const call = async (name, args = {}) => {
    await wire.handle({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args } });
    const r = sent.find(m => m.id === id).result;
    const body = r.structuredContent ?? JSON.parse(r.content?.find(c => c.type === 'text')?.text ?? 'null');
    return { error: r.isError ? body.error : null, body };
  };
  return { dir, library, call, cleanup: () => {
    if (previous === undefined) delete process.env.KS_LIBRARY; else process.env.KS_LIBRARY = previous;
    for (const d of [dir, library]) fs.rmSync(d, { recursive: true, force: true });
  } };
}

test('every card sits in one known family, with rules and a check, and every family has cards', () => {
  const ids = TECHNIQUES.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  for (const t of TECHNIQUES) {
    assert.ok(Object.hasOwn(FAMILIES, t.family), `${t.id}: family ${t.family}`);
    assert.ok(t.name && t.summary && t.when, `${t.id}: name, summary, when`);
    assert.ok(t.rules.length >= 2, `${t.id}: rules`);
    assert.ok(t.check.length >= 1, `${t.id}: a check`);
    for (const r of t.related ?? []) assert.ok(techniqueOf(r), `${t.id}: related ${r} exists`);
  }
  for (const family of Object.keys(FAMILIES)) assert.ok(TECHNIQUES.some(t => t.family === family), `${family} has a card`);
  // the looks, depth tricks and form rules the studio teaches are all there
  for (const id of ['clean', 'cartoon', 'anime-cel', 'papercraft', 'pixel-art', 'painted-light', 'layered-turn', 'layered-scene', 'volume-light', 'measure-first', 'views', 'silhouette', 'proportions-anime', 'proportions-character', 'sprites']) {
    assert.ok(techniqueOf(id), `card ${id}`);
  }
  assert.ok(LEARNING.length >= 4 && LEARNING.some(s => /measure/i.test(s)) && LEARNING.some(s => /learn/.test(s)));
});

test('a preset a card names is a real preset, and a tool a card names is a real tool', async () => {
  const { TOOLS } = await import('../src/mcp/server.js');
  const tools = new Set(TOOLS.map(t => t.name));
  for (const t of TECHNIQUES) {
    for (const line of t.studio ?? []) {
      for (const [, preset] of line.matchAll(/preset: "([a-z-]+)"/g)) assert.ok(Object.hasOwn(STYLE_PRESETS, preset), `${t.id}: preset ${preset}`);
      for (const [, tool] of line.matchAll(/\b([a-z]+_[a-z_]+)\b/g)) assert.ok(tools.has(tool), `${t.id}: tool ${tool}`);
    }
  }
});

test('learned numbers win, learned rules and checks are added, lessons are listed', () => {
  const base = techniqueOf('anime-cel');
  const card = withLearned(base, { id: 'anime-cel', numbers: { shadowBand: 0.22 }, rules: ['Rims at 0.4 toward white.', base.rules[0]], lessons: [{ lesson: 'rim too bright', source: 'a pick', at: '2026-11-28' }] });
  assert.equal(card.numbers.shadowBand, 0.22);
  assert.deepEqual(card.numbers.tonesPerElement, base.numbers.tonesPerElement, 'the other numbers stay');
  assert.equal(card.rules.length, base.rules.length + 1, 'a rule already there is not repeated');
  assert.equal(card.lessons.length, 1);
  assert.equal(card.learned, true);
  assert.equal(withLearned(base, null), base);
  const index = techniqueIndex([{ id: 'ink-wash', family: 'look', summary: 'Ink wash.' }]);
  assert.ok(index.look.techniques.some(l => l.startsWith('ink-wash:') && l.endsWith('(learned)')));
});

test('style_guide serves the index and a card, and learns into the per-user library', async () => {
  const s = studio();
  try {
    const index = (await s.call('style_guide', { techniques: true })).body;
    assert.deepEqual(Object.keys(index.families), Object.keys(FAMILIES));
    assert.ok(index.families.look.techniques.some(l => l.startsWith('pixel-art:')));
    assert.ok(index.learning.length >= 4);

    const card = (await s.call('style_guide', { technique: 'Proportions Anime' })).body.technique;
    assert.equal(card.id, 'proportions-anime');
    assert.ok(card.numbers.neckToFace);

    const unknown = await s.call('style_guide', { technique: 'sculpting' });
    assert.equal(unknown.error?.code, 'unknown-technique');

    // learning on a built-in card: measured numbers and a lesson, with what was studied
    const learned = await s.call('style_guide', { learn: { technique: 'proportions-anime', source: 'three anime key-visual references, measured', numbers: { neckToFace: [0.25, 0.3] }, lesson: 'A neck at half the face height read as a giraffe; cut it to a third.' } });
    assert.equal(learned.error, null, JSON.stringify(learned.error));
    assert.deepEqual(learned.body.card.numbers.neckToFace, [0.25, 0.3]);
    const file = path.join(s.library, 'techniques', 'proportions-anime.json');
    assert.ok(fs.existsSync(file), 'kept in the per-user library');
    assert.ok(!fs.readdirSync(s.dir).some(n => /technique/.test(n)), 'nothing written into the project');
    const again = (await s.call('style_guide', { technique: 'proportions-anime' })).body.technique;
    assert.deepEqual(again.numbers.neckToFace, [0.25, 0.3], 'the learned numbers win next time');
    assert.equal(again.lessons[0].lesson.startsWith('A neck'), true);
    assert.ok(again.sources.some(x => /measured/.test(x)));

    // a new card needs its family, name, summary and rules; and it shows in the index
    const half = await s.call('style_guide', { learn: { technique: 'ink-wash', source: 'sumi-e references', rules: ['One wet stroke per form.'] } });
    assert.equal(half.error?.code, 'bad-argument');
    const made = await s.call('style_guide', { learn: { technique: 'ink-wash', family: 'look', name: 'Ink wash', summary: 'Wet black ink in a few strokes, grey by dilution.', source: 'sumi-e references', rules: ['One wet stroke per form.', 'Three greys at most.'] } });
    assert.equal(made.error, null, JSON.stringify(made.error));
    assert.equal(made.body.created, true);
    const index2 = (await s.call('style_guide', { techniques: true })).body;
    assert.ok(index2.families.look.techniques.some(l => l.startsWith('ink-wash:') && l.endsWith('(learned)')));

    // learning needs a source and something learned
    assert.equal((await s.call('style_guide', { learn: { technique: 'pixel-art', rules: ['x'] } })).error?.code, 'bad-argument');
    assert.equal((await s.call('style_guide', { learn: { technique: 'pixel-art', source: 'a sprite' } })).error?.code, 'nothing-learned');
    // a built-in card keeps its family
    const moved = await s.call('style_guide', { learn: { technique: 'pixel-art', family: 'nonsense', source: 'a sprite', rules: ['x'] } });
    assert.equal(moved.error?.code, 'bad-argument');
  } finally { s.cleanup(); }
});
