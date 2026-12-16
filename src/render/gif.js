// An animated GIF of rendered frames, without a dependency: the format every chat, page and
// issue tracker plays, so a clip can be shown to someone who has no engine and no studio.
//
// One palette for the whole clip (no colour flickers between frames): the exact colours when the
// frames use 255 or fewer (pixel art, flat fills), else a median cut of all the frames' colours.
// GIF transparency is all or nothing, so a pixel is clear below half alpha; with `background` the
// frames are laid on that colour instead and nothing is clear (soft edges stay soft).
//
// Pure: frames in ({ width, height, data: RGBA }), bytes out.

import { StudioError } from '../shared/errors.js';

const CLEAR = 255;   // the palette index of a clear pixel

/**
 * The colour of a #rrggbb string as [r, g, b], or null.
 * @param {unknown} hex
 * @returns {[number, number, number] | null}
 */
export function parseHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ''));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}

/** Lay a frame on a solid colour: every pixel opaque. */
function flatten(img, [br, bg, bb]) {
  const data = new Uint8Array(img.data.length);
  for (let i = 0; i < data.length; i += 4) {
    const a = img.data[i + 3] / 255;
    data[i] = Math.round(img.data[i] * a + br * (1 - a));
    data[i + 1] = Math.round(img.data[i + 1] * a + bg * (1 - a));
    data[i + 2] = Math.round(img.data[i + 2] * a + bb * (1 - a));
    data[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data };
}

/** Median cut of a 15-bit colour histogram into at most `max` colours. */
function medianCut(hist, max) {
  let boxes = [[]];
  for (let k = 0; k < hist.length; k++) if (hist[k]) boxes[0].push(k);
  const ch = (k, c) => (k >> (10 - 5 * c)) & 31;
  const range = box => [0, 1, 2].map(c => { let lo = 31, hi = 0; for (const k of box) { const v = ch(k, c); if (v < lo) lo = v; if (v > hi) hi = v; } return hi - lo; });
  while (boxes.length < max) {
    // Split the box whose widest channel, weighted by how many pixels it holds, is the largest.
    let best = -1, score = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const n = box.reduce((s, k) => s + hist[k], 0);
      const s = Math.max(...range(box)) * Math.sqrt(n);
      if (s > score) { score = s; best = i; }
    });
    if (best < 0) break;
    const box = boxes[best], r = range(box), c = r.indexOf(Math.max(...r));
    box.sort((a, b) => ch(a, c) - ch(b, c));
    const total = box.reduce((s, k) => s + hist[k], 0);
    let acc = 0, cut = 1;
    for (let i = 0; i < box.length - 1; i++) { acc += hist[box[i]]; if (acc >= total / 2) { cut = i + 1; break; } }
    boxes = [...boxes.slice(0, best), box.slice(0, cut), box.slice(cut), ...boxes.slice(best + 1)];
  }
  return boxes.map(box => {
    let n = 0, r = 0, g = 0, b = 0;
    for (const k of box) { const w = hist[k]; n += w; r += w * ((ch(k, 0) << 3) | 4); g += w * ((ch(k, 1) << 3) | 4); b += w * ((ch(k, 2) << 3) | 4); }
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  });
}

/**
 * One palette for every frame, and each frame as palette indices (CLEAR for a clear pixel).
 * @param {Array<{ width: number, height: number, data: Uint8Array }>} images
 * @returns {{ palette: number[][], indexed: Uint8Array[] }}
 */
export function quantize(images) {
  const exact = new Map();
  let tooMany = false;
  const hist = new Uint32Array(32768);
  for (const img of images) {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const rgb = d[i] << 16 | d[i + 1] << 8 | d[i + 2];
      if (!tooMany && !exact.has(rgb)) { if (exact.size === CLEAR) tooMany = true; else exact.set(rgb, exact.size); }
      hist[(d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3]++;
    }
  }
  const indexed = [];
  if (!tooMany) {
    const palette = [...exact.keys()].map(rgb => [rgb >> 16 & 255, rgb >> 8 & 255, rgb & 255]);
    for (const img of images) {
      const d = img.data, out = new Uint8Array(img.width * img.height);
      for (let p = 0, i = 0; p < out.length; p++, i += 4) out[p] = d[i + 3] < 128 ? CLEAR : exact.get(d[i] << 16 | d[i + 1] << 8 | d[i + 2]);
      indexed.push(out);
    }
    return { palette, indexed };
  }
  const palette = medianCut(hist, CLEAR);
  const near = new Int16Array(32768).fill(-1);
  const nearest = k => {
    if (near[k] >= 0) return near[k];
    const r = (k >> 10 << 3) | 4, g = ((k >> 5 & 31) << 3) | 4, b = ((k & 31) << 3) | 4;
    let best = 0, dist = Infinity;
    palette.forEach(([pr, pg, pb], i) => { const d = (pr - r) ** 2 * 2 + (pg - g) ** 2 * 4 + (pb - b) ** 2 * 3; if (d < dist) { dist = d; best = i; } });
    return (near[k] = best);
  };
  for (const img of images) {
    const d = img.data, out = new Uint8Array(img.width * img.height);
    for (let p = 0, i = 0; p < out.length; p++, i += 4) out[p] = d[i + 3] < 128 ? CLEAR : nearest((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3);
    indexed.push(out);
  }
  return { palette, indexed };
}

/** GIF's variable-width LZW of one frame's indices (8-bit minimum code size), as bytes. */
export function lzw(indices, minCodeSize = 8) {
  const clear = 1 << minCodeSize, eoi = clear + 1;
  const out = [];
  let acc = 0, bits = 0, size = minCodeSize + 1, next = eoi + 1;
  let table = new Map();
  const emit = code => {
    acc |= code << bits; bits += size;
    while (bits >= 8) { out.push(acc & 255); acc >>>= 8; bits -= 8; }
  };
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], key = prefix << 8 | k;
    const found = table.get(key);
    if (found !== undefined) { prefix = found; continue; }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      table = new Map(); size = minCodeSize + 1; next = eoi + 1;
    } else {
      if (next >= (1 << size)) size++;
      table.set(key, next++);
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) out.push(acc & 255);
  return Uint8Array.from(out);
}

/**
 * An animated GIF.
 * @param {Array<{ width: number, height: number, data: Uint8Array }>} images  the frames, all one size
 * @param {{ frameMs?: number, loop?: boolean, background?: string }} [options]
 *   frameMs: how long each frame shows (GIF counts in hundredths, at least 2); loop: cycle forever,
 *   else play once; background: #rrggbb behind every frame (no clear pixels)
 * @returns {Uint8Array}
 */
export function encodeGif(images, { frameMs = 1000 / 24, loop = true, background } = {}) {
  if (!images.length) throw new StudioError('bad-argument', 'A GIF needs at least one frame.', {});
  const { width, height } = images[0];
  if (images.some(i => i.width !== width || i.height !== height)) throw new StudioError('bad-argument', 'Every GIF frame has the same size.', {});
  if (width > 65535 || height > 65535) throw new StudioError('bad-argument', 'A GIF is at most 65535 px a side.', { width, height });
  let frames = images;
  if (background !== undefined) {
    const rgb = parseHex(background);
    if (!rgb) throw new StudioError('bad-argument', 'background is a colour like #202028.', { background });
    frames = images.map(img => flatten(img, rgb));
  }
  const { palette, indexed } = quantize(frames);
  const clear = background === undefined;
  const bytes = [];
  const u16 = v => bytes.push(v & 255, v >> 8 & 255);
  const text = s => { for (const c of s) bytes.push(c.charCodeAt(0)); };
  text('GIF89a');
  u16(width); u16(height);
  bytes.push(0xf7, CLEAR, 0);   // a global table of 256 colours; the background is the clear index
  for (let i = 0; i < 256; i++) bytes.push(...(palette[i] ?? [0, 0, 0]));
  if (loop) { bytes.push(0x21, 0xff, 11); text('NETSCAPE2.0'); bytes.push(3, 1, 0, 0, 0); }
  const delay = Math.max(2, Math.round(frameMs / 10));
  for (const idx of indexed) {
    // Each frame replaces the last whole (disposal 2), so a clear pixel never shows the frame before.
    bytes.push(0x21, 0xf9, 4, (2 << 2) | (clear ? 1 : 0)); u16(delay); bytes.push(CLEAR, 0);
    bytes.push(0x2c); u16(0); u16(0); u16(width); u16(height); bytes.push(0);
    bytes.push(8);
    const data = lzw(idx, 8);
    for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); bytes.push(n); for (let j = 0; j < n; j++) bytes.push(data[i + j]); }
    bytes.push(0);
  }
  bytes.push(0x3b);
  return Uint8Array.from(bytes);
}
