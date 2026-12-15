// Gate for the stages of a drawing (src/art/stages.js, src/render/stages.js, draw_rig { stages }):
// four files per stage step, each stage adds what the one before left out, and the last stage is the
// drawing itself.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { STAGES, SKETCH, FORM, stageShapes, stageStyle } from '../src/art/stages.js';
import { presetStyle, validateStyle } from '../src/art/style.js';
import { decodePng } from '../src/render/png.js';
import { createServer } from '../src/mcp/server.js';

const shapes = [
  { rect: [0, 0, 100, 40], r: 'pill', fill: 'primary', shine: true, cel: true, shadow: true },
  { text: 'GO', at: [50, 28], size: 'md' },
  { icon: 'play', at: [20, 20], size: 20, fill: 'accent' },
  { line: [0, 0, 10, 10], stroke: 'ink' },
];

test('each stage before detail paints with less; detail is the drawing as given', () => {
  assert.deepEqual(STAGES, ['draft', 'shape', 'colour', 'detail']);
  assert.equal(stageShapes(shapes, 'detail'), shapes);
  const [draft, shape, colour] = ['draft', 'shape', 'colour'].map(s => stageShapes(shapes, s));
  for (const list of [draft, shape, colour]) for (const s of list) assert.deepEqual([s.cel, s.paper, s.paint, s.shine, s.shadow, s.shade], [false, false, false, false, false, false]);
  assert.deepEqual([draft[0].fill, draft[0].stroke, draft[0].sw], ['none', SKETCH, 'thin'], 'draft: construction lines only');
  assert.equal(draft[1].fill, SKETCH, 'text keeps its ink');
  assert.equal(draft[2].fill, SKETCH, 'an icon keeps its ink');
  assert.equal(shape[0].fill, FORM, 'shape: the form in one grey');
  assert.equal(colour[0].fill, 'primary', 'colour: the fill as drawn');
  assert.equal(colour[0].r, 'pill');
  const anime = validateStyle(presetStyle('anime-cel'));
  assert.equal(stageStyle(anime, 'detail'), anime);
  assert.deepEqual([stageStyle(anime, 'colour').cel.auto, anime.cel.auto], [false, true], 'the guide is not changed');
});

test('draw_rig { stages } writes every stage as a file and one strip, in any look', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-stages-'));
  const sent = [];
  const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m), all: true });
  const call = async (name, args) => { sent.length = 0; await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }); const r = sent[0].result; return r.structuredContent ?? JSON.parse(r.content.find(c => c.type === 'text').text); };
  try {
    for (const preset of ['anime-cel', 'papercraft']) {
      await call('style_guide', { preset });
      const done = await call('draw_rig', { name: 'b', stages: true, parts: [
        { name: 'play', component: { component: 'button', label: 'PLAY', icon: 'play' }, at: [0, 0] },
        { name: 'dot', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="#f00"/></svg>', at: [140, 0] },
      ] });
      assert.equal(done.error, undefined, JSON.stringify(done.error));
      assert.equal(done.stages.folder, 'b-stages');
      assert.deepEqual(done.stages.whole, ['dot'], 'a finished SVG part has no stages');
      const folder = path.join(dir, 'b-stages');
      for (const [i, stage] of STAGES.entries()) for (const ext of ['svg', 'png']) assert.ok(fs.existsSync(path.join(folder, `${i + 1}-${stage}.${ext}`)), `${stage}.${ext}`);
      const pngs = STAGES.map((stage, i) => fs.readFileSync(path.join(folder, `${i + 1}-${stage}.png`)));
      for (let i = 1; i < pngs.length; i++) assert.notDeepEqual(pngs[i], pngs[i - 1], `${STAGES[i]} differs from ${STAGES[i - 1]}`);
      const draft = fs.readFileSync(path.join(folder, '1-draft.svg'), 'utf8');
      assert.ok(draft.includes(SKETCH), 'the draft is drawn in sketch ink');
      const strip = decodePng(fs.readFileSync(path.join(folder, 'strip.png')));
      assert.ok(strip.width > strip.height * 3, 'four stages side by side');
    }
    // Without the flag nothing extra is drawn.
    fs.rmSync(path.join(dir, 'b-stages'), { recursive: true });
    const plain = await call('draw_rig', { name: 'c', parts: [{ name: 'play', component: { component: 'button', label: 'GO' }, at: [0, 0] }] });
    assert.equal(plain.stages, undefined);
    assert.ok(!fs.existsSync(path.join(dir, 'c-stages')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
