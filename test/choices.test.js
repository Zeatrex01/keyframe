// Gate for show-and-choose and the single sprite (src/mcp/choices.js, style_guide { compare, lock },
// critique_art { options }, export_art kind sprite): the style directions and the drawing directions
// come back as one numbered picture and change nothing; a locked style refuses changes until
// unlock; the whole drawing exports as one trimmed picture with the rig's origin in its pixels.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../src/mcp/server.js';
import { decodePng } from '../src/render/png.js';

const box = (name, w, h, fill, at, extra = {}) => ({ name, box: [w, h], at, shapes: [{ rect: [0, 0, w, h], fill }], ...extra });

function studio() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-choices-'));
  const sent = [];
  const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m), all: true });
  const call = async (name, args) => {
    sent.length = 0;
    await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
    const r = sent[0].result;
    const body = r.structuredContent ?? JSON.parse(r.content.find(c => c.type === 'text').text);
    return { ...body, isError: Boolean(r.isError), images: r.content.filter(c => c.type === 'image').length };
  };
  return { dir, call };
}

test('a drawing shown in style directions, then the pick locked as the project style', async () => {
  const { dir, call } = studio();
  try {
    await call('draw_rig', { name: 'house', parts: [box('walls', 100, 60, 'primary', [0, 30]), box('door', 20, 30, 'secondary', [0, 15], { parent: 'walls' })] });
    const before = fs.existsSync(path.join(dir, 'keyframe.style.json'));
    const shown = await call('style_guide', { compare: { file: 'house.parts.json', options: [{ preset: 'clean' }, { preset: 'papercraft' }, { preset: 'clean', set: { palette: { primary: '#30a050' } }, label: 'green' }] } });
    assert.equal(shown.isError, false);
    assert.equal(shown.images, 1, 'the picture comes back to look at');
    assert.deepEqual(shown.options.map(o => o.label), ['1 clean', '2 papercraft', '3 green']);
    assert.match(shown.ask, /Wait for the answer/);
    const png = decodePng(fs.readFileSync(path.join(dir, shown.picture)));
    assert.ok(png.width > png.height * 2, 'three cells side by side');
    assert.equal(fs.existsSync(path.join(dir, 'keyframe.style.json')), before, 'comparing writes no guide');
    // Too few or too many options, or an option with nothing in it, are refused.
    assert.equal((await call('style_guide', { compare: { file: 'house.parts.json', options: [{ preset: 'clean' }] } })).isError, true);
    assert.equal((await call('style_guide', { compare: { file: 'house.parts.json', options: [{}, { preset: 'clean' }] } })).isError, true);

    const locked = await call('style_guide', { preset: 'papercraft', lock: true });
    assert.ok(locked.locked?.at, 'the pick is locked');
    const refused = await call('style_guide', { set: { palette: { primary: '#000000' } } });
    assert.equal(refused.isError, true);
    assert.equal(refused.error?.code ?? refused.code, 'style-locked');
    assert.equal((await call('style_guide', { preset: 'clean' })).isError, true);
    assert.ok((await call('style_guide', {})).locked, 'reading the guide says it is locked');
    // A name change keeps the lock; the person's unlock lets a change through and drops it.
    assert.ok((await call('style_guide', { name: 'town' })).locked);
    const changed = await call('style_guide', { preset: 'clean', unlock: true });
    assert.equal(changed.isError, false);
    assert.equal(changed.locked, undefined);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('rough directions of one subject shown side by side at the draft stage', async () => {
  const { dir, call } = studio();
  try {
    await call('draw_rig', { name: 'wide', parts: [box('walls', 160, 60, 'primary', [0, 30])] });
    await call('draw_rig', { name: 'tall', parts: [box('walls', 50, 160, 'primary', [0, 80])] });
    const shown = await call('critique_art', { file: 'wide.parts.json', options: ['tall.parts.json'] });
    assert.equal(shown.isError, false);
    assert.equal(shown.stage, 'draft');
    assert.deepEqual(shown.options.map(o => o.file), ['wide.parts.json', 'tall.parts.json']);
    assert.ok(fs.existsSync(path.join(dir, shown.picture)));
    assert.equal((await call('critique_art', { file: 'wide.parts.json', options: [] })).isError, true);
    assert.equal((await call('critique_art', { file: 'wide.parts.json', options: ['tall.parts.json'], stage: 'paint' })).isError, true);
    // Without options it is the critique, as before.
    assert.ok((await call('critique_art', { file: 'wide.parts.json' })).verdict);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the whole drawing exports as one trimmed sprite with the origin in its pixels', async () => {
  const { dir, call } = studio();
  try {
    await call('draw_rig', { name: 'car', parts: [
      box('body', 100, 40, 'primary', [0, 30]),
      box('wheel', 20, 20, 'secondary', [-30, 10], { parent: 'body', pivot: [-30, 10] }),
      // A clear 40 x 40 box with a 10 x 10 light in its middle: the sprite is trimmed to the light.
      { name: 'light', parent: 'body', box: [40, 40], at: [0, 70], shapes: [{ rect: [15, 15, 10, 10], fill: 'secondary' }] },
      box('ghost', 400, 400, 'secondary', [0, 0], { hidden: true }),
    ] });
    const out = await call('export_art', { file: 'car.parts.json', kinds: ['sprite'], scales: [2] });
    assert.equal(out.isError, false);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'car-export', 'sprite@2x.json'), 'utf8'));
    const png = decodePng(fs.readFileSync(path.join(dir, 'car-export', 'sprite@2x.png')));
    // The wheel's bottom (y 0) to the light's top (y 75), 100 wide: 200 x 150 px at 2x; the clear
    // top of the light's box is trimmed away and the hidden part is left out.
    // (an outline adds a pixel or two on each side).
    assert.ok(png.width >= 200 && png.width <= 206 && png.height >= 150 && png.height <= 156, `${png.width} x ${png.height}`);
    assert.deepEqual(meta.size, [png.width, png.height]);
    assert.ok(Math.abs(meta.origin[0] - png.width / 2) <= 1 && Math.abs(meta.origin[1] - png.height) <= 3, `origin ${meta.origin}: the bottom middle, after the trim`);
    // Pixel art: every pixel fully opaque or clear.
    await call('export_art', { file: 'car.parts.json', kinds: ['sprite'], pixels: 48, pixel: { colors: 4 } });
    const sprite = fs.readdirSync(path.join(dir, 'car-export', 'pixel')).find(f => /^sprite@.*\.png$/.test(f));
    const px = decodePng(fs.readFileSync(path.join(dir, 'car-export', 'pixel', sprite)));
    for (let i = 3; i < px.data.length; i += 4) assert.ok(px.data[i] === 0 || px.data[i] === 255);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
