// A part from the artist's own picture: a PNG (or a rectangle cut from one sheet of parts) becomes
// one SVG part that embeds it (<image>, drawn by engine/svg.js), so it goes through the atlas, the
// contact sheet, the exports and the stages like any drawn part. One rig unit is one pixel unless
// the part gives its own size.
//
// Node only (layer `render`): decodes and encodes PNG.

import { StudioError } from '../shared/errors.js';
import { decodePng, encodePng } from './png.js';

const MAX_SIDE = 4096;

/**
 * @param {Uint8Array} bytes the PNG file
 * @param {{ crop?: number[], file?: string }} [options] crop: [x, y, w, h] in the picture's pixels
 * @returns {{ svg: string, size: [number, number] }}
 */
export function pngPartSvg(bytes, { crop, file = 'the picture' } = {}) {
  let img;
  try { img = decodePng(bytes); } catch (err) { throw new StudioError('bad-argument', `${file} is not a PNG the studio can read: ${err.message}`, { file }); }
  if (crop !== undefined) {
    const ok = Array.isArray(crop) && crop.length === 4 && crop.every(Number.isInteger) && crop[0] >= 0 && crop[1] >= 0 && crop[2] > 0 && crop[3] > 0
      && crop[0] + crop[2] <= img.width && crop[1] + crop[3] <= img.height;
    if (!ok) throw new StudioError('bad-argument', `crop is [x, y, w, h] in whole pixels inside ${file} (${img.width} x ${img.height}).`, { crop, size: [img.width, img.height] });
    const [x, y, w, h] = crop, data = new Uint8Array(w * h * 4);
    for (let row = 0; row < h; row++) data.set(img.data.subarray(((y + row) * img.width + x) * 4, ((y + row) * img.width + x + w) * 4), row * w * 4);
    img = { width: w, height: h, data };
  }
  if (img.width > MAX_SIDE || img.height > MAX_SIDE) throw new StudioError('bad-argument', `${file} is ${img.width} x ${img.height}; a part is at most ${MAX_SIDE} pixels a side (crop it, or scale it down first).`, { file });
  let seen = false;
  for (let i = 3; i < img.data.length && !seen; i += 4) seen = img.data[i] > 0;
  if (!seen) throw new StudioError('bad-argument', `${file}${crop ? ` at crop [${crop.join(', ')}]` : ''} is fully transparent.`, { file, ...(crop ? { crop } : {}) });
  const uri = `data:image/png;base64,${Buffer.from(encodePng(img)).toString('base64')}`;
  const { width: w, height: h } = img;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><image width="${w}" height="${h}" href="${uri}"/></svg>`, size: [w, h] };
}
