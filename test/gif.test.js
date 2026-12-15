// Gate for src/render/gif.js and the GIF that export_art writes beside a clip: the bytes are read
// back by an independent GIF decoder (below), so a broken LZW, palette or frame header fails here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { encodeGif, lzw, quantize, parseHex } from '../src/render/gif.js';
import { createServer } from '../src/mcp/server.js';

/** A plain GIF89a reader: the global palette, the loop extension and every frame as RGBA. */
function decodeGif(bytes) {
  const b = Buffer.from(bytes);
  assert.equal(b.toString('latin1', 0, 6), 'GIF89a');
  const width = b.readUInt16LE(6), height = b.readUInt16LE(8), packed = b[10];
  let p = 13;
  const palette = [];
  if (packed & 0x80) { const n = 2 << (packed & 7); for (let i = 0; i < n; i++) palette.push([b[p + 3 * i], b[p + 3 * i + 1], b[p + 3 * i + 2]]); p += 3 * n; }
  const frames = [];
  let loops = false, gce = null;
  const blocks = () => { const parts = []; while (b[p]) { parts.push(b.subarray(p + 1, p + 1 + b[p])); p += 1 + b[p]; } p++; return Buffer.concat(parts); };
  while (p < b.length) {
    const kind = b[p++];
    if (kind === 0x3b) break;
    if (kind === 0x21) {
      const label = b[p++];
      if (label === 0xff) { const head = b.subarray(p + 1, p + 1 + b[p]).toString('latin1'); p += 1 + b[p]; if (head === 'NETSCAPE2.0') loops = true; blocks(); }
      else if (label === 0xf9) { const d = blocks(); gce = { disposal: (d[0] >> 2) & 7, transparent: d[0] & 1 ? d[3] : null, delay: d.readUInt16LE(1) }; }
      else blocks();
    } else if (kind === 0x2c) {
      const w = b.readUInt16LE(p + 4), h = b.readUInt16LE(p + 6); p += 9;
      const min = b[p++];
      const indices = unlzw(blocks(), min, w * h);
      const data = new Uint8Array(w * h * 4);
      indices.forEach((ix, i) => { if (ix === gce?.transparent) return; data.set([...palette[ix], 255], i * 4); });
      frames.push({ width: w, height: h, data, indices, ...gce });
    } else throw new Error(`unknown block 0x${kind.toString(16)} at ${p - 1}`);
  }
  return { width, height, palette, loops, frames };
}

function unlzw(data, min, count) {
  const clear = 1 << min, eoi = clear + 1;
  let size = min + 1, dict = [], prev = null, bit = 0;
  const reset = () => { dict = Array.from({ length: clear }, (_, i) => [i]); dict.push(null, null); size = min + 1; prev = null; };
  reset();
  const out = [];
  while (out.length < count) {
    let code = 0;
    for (let i = 0; i < size; i++, bit++) code |= ((data[bit >> 3] >> (bit & 7)) & 1) << i;
    if (code === clear) { reset(); continue; }
    if (code === eoi) break;
    let entry;
    if (code < dict.length && dict[code]) entry = dict[code];
    else if (code === dict.length && prev) entry = [...prev, prev[0]];
    else throw new Error(`bad code ${code}`);
    out.push(...entry);
    if (prev) dict.push([...prev, entry[0]]);
    prev = entry;
    if (dict.length === (1 << size) && size < 12) size++;
  }
  return out;
}

const image = (w, h, fn) => { const data = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(fn(x, y), (y * w + x) * 4); return { width: w, height: h, data }; };

test('LZW round-trips long, repetitive and noisy runs, past the 4096-code table reset', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) >>> 24;
  for (const run of [[0], new Array(5000).fill(3), Array.from({ length: 40000 }, rnd), Array.from({ length: 9000 }, (_, i) => (i * 7) % 256)]) {
    assert.deepEqual(unlzw(lzw(Uint8Array.from(run)), 8, run.length), [...run]);
  }
});

test('flat colours keep their exact values; clear pixels stay clear', () => {
  const colours = [[255, 0, 0, 255], [0, 128, 255, 255], [0, 0, 0, 0]];
  const frames = [0, 1, 2].map(f => image(12, 8, (x, y) => colours[(x + y + f) % 3]));
  const gif = decodeGif(encodeGif(frames, { frameMs: 100, loop: true }));
  assert.equal(gif.frames.length, 3);
  assert.ok(gif.loops);
  gif.frames.forEach((g, i) => {
    assert.equal(g.delay, 10, 'hundredths of a second');
    assert.equal(g.disposal, 2, 'each frame replaces the last');
    assert.deepEqual([...g.data], [...frames[i].data]);
  });
});

test('a full-colour gradient is cut to one shared palette that stays close', () => {
  const frames = [0, 40].map(s => image(64, 64, (x, y) => [x * 4, y * 4, (x + y + s) % 256, 255]));
  const { palette } = quantize(frames);
  assert.ok(palette.length <= 255);
  const gif = decodeGif(encodeGif(frames, { loop: false }));
  assert.equal(gif.loops, false, 'a one-shot carries no loop extension');
  let err = 0, n = 0;
  gif.frames.forEach((g, i) => { for (let k = 0; k < g.data.length; k += 4) { for (let c = 0; c < 3; c++) err += Math.abs(g.data[k + c] - frames[i].data[k + c]); n += 3; } });
  assert.ok(err / n < 6, `mean error ${err / n}`);
});

test('a background lays soft edges on a colour, with nothing clear', () => {
  const frame = image(4, 1, x => [255, 255, 255, [0, 64, 192, 255][x]]);
  const gif = decodeGif(encodeGif([frame], { background: '#000000' }));
  assert.equal(gif.frames[0].transparent, null);
  assert.deepEqual([0, 1, 2, 3].map(x => gif.frames[0].data[x * 4]), [0, 64, 192, 255]);
  assert.equal(parseHex('202028').join(), '32,32,40');
  assert.throws(() => encodeGif([frame], { background: 'grey' }), /background/);
});

test('export_art writes the clip as a GIF that plays its frames at the clip timing', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-gif-'));
  const sent = [];
  const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m), all: true });
  const call = async (name, args) => { sent.length = 0; await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }); const r = sent[0].result; return r.structuredContent ?? JSON.parse(r.content.find(c => c.type === 'text').text); };
  try {
    const drawn = await call('draw_rig', { name: 'b', parts: [{ name: 'play', component: { component: 'button', label: 'PLAY' }, at: [0, 0] }] });
    assert.equal(drawn.error, undefined, JSON.stringify(drawn.error));
    const file = path.join(dir, 'b.json');
    const sk = JSON.parse(fs.readFileSync(file, 'utf8'));
    sk.animations = { bounce: { bones: { play: { scale: [{ x: 1, y: 1 }, { time: 0.25, x: 0.4, y: 0.4 }, { time: 0.5, x: 1, y: 1 }] } } } };
    fs.writeFileSync(file, JSON.stringify(sk));
    const e = await call('export_art', { file: 'b.parts.json', kinds: ['clip'], animation: 'bounce', fps: 12, size: 64, loop: true });
    assert.equal(e.error, undefined, JSON.stringify(e.error));
    const gif = decodeGif(fs.readFileSync(path.join(dir, 'b-export', 'clip-bounce.gif')));
    assert.equal(gif.frames.length, e.clip.frames);
    assert.ok(gif.loops);
    assert.equal(gif.width, 64);
    // The button shrinks: the middle frame covers far fewer pixels than the first.
    const opaque = f => { let n = 0; for (let i = 3; i < f.data.length; i += 4) if (f.data[i]) n++; return n; };
    assert.ok(opaque(gif.frames[3]) < opaque(gif.frames[0]) * 0.6, `${opaque(gif.frames[3])} vs ${opaque(gif.frames[0])}`);
    const on = await call('export_art', { file: 'b.parts.json', kinds: ['clip'], animation: 'bounce', fps: 12, size: 64, background: '#202028' });
    assert.equal(on.error, undefined);
    const flat = decodeGif(fs.readFileSync(path.join(dir, 'b-export', 'clip-bounce.gif')));
    assert.equal(flat.frames[0].transparent, null, 'a background leaves nothing clear');
    const bad = await call('export_art', { file: 'b.parts.json', kinds: ['clip'], animation: 'bounce', background: 'grey' });
    assert.equal(bad.error.code, 'bad-argument');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
