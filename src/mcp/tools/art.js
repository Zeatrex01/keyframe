// critique_art and export_art: the art director's check of a drawing, and the drawing made usable
// outside the studio (game engines, web pages, design tools).

import fs from 'node:fs';
import path from 'node:path';
import { projectOf } from '../project.js';
import { StudioError } from '../../shared/errors.js';
import { critiqueArt } from '../../art/critique-art.js';
import { layoutText, strokesPath } from '../../art/font.js';
import { colorOf, readableOn } from '../../art/style.js';
import { drawingSvg } from '../../render/compose-svg.js';
import { exportDrawing, exportClip, EXPORT_KINDS } from '../../render/export-art.js';
import { rasterizeSvg } from '../../engine/svg.js';
import { encodePng, decodePng } from '../../render/png.js';
import { parseAtlas } from '../../engine/index.js';
import { projectStyle } from '../style-file.js';
import { webPlayerFiles } from '../../deliver/web-player.js';
import { bandOf } from '../../render/stack.js';
import { pixelOptions, paletteFiles } from '../../render/pixel.js';
import { parseHex } from '../../render/gif.js';
import { readDrawing, directionChoices } from '../choices.js';
import { STAGES } from '../../art/stages.js';

/** The Godot node that draws an exported sprite stack (shipped in the add-on, copied beside the export). */
const STACK_NODE = new URL('../../../integrations/godot/addons/keyframe/keyframe_stack.gd', import.meta.url);
const STACK_SHADOWS = new URL('../../../integrations/godot/addons/keyframe/keyframe_stack_shadows.gd', import.meta.url);

const KINDS = [...EXPORT_KINDS, 'web'];

/** Read a parts document the studio drew. */

/**
 * What a drawing looks like: the whole drawing assembled on the surface colour at the top, then
 * every part and state side by side, each named underneath. One PNG an agent can look at.
 */
export function contactSheet(doc, style, cell = 170) {
  const looks = doc.parts.flatMap(p => [{ p, name: p.name, svg: p.svg }, ...Object.entries(p.states ?? {}).map(([k, svg]) => ({ p, name: `${p.name}_${k}`, svg }))]);
  const cols = Math.min(6, looks.length), rows = Math.ceil(looks.length / cols), label = 22;
  const W = Math.max(cols * cell, 640);
  const whole = drawingSvg(doc, { padding: 6 });
  const k0 = Math.min((W - 40) / whole.size[0], 380 / whole.size[1], 2);
  const head = Math.round(whole.size[1] * k0) + 20 + label;
  const H = head + rows * (cell + label);
  const parts = [{ name: 'sheet_bg', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${colorOf(style, 'surface')}"/></svg>`, at: [W / 2, -H / 2], size: [W, H] }];
  parts.push({ name: 'whole', svg: whole.svg, at: [W / 2, -(10 + whole.size[1] * k0 / 2)], size: [whole.size[0] * k0, whole.size[1] * k0] });
  const ink = colorOf(style, readableOn(style, 'surface'));
  const caption = (text, x, y) => `<path d="${strokesPath(layoutText(text.slice(0, 26), { size: 9, upper: false, x, y }).strokes)}" fill="none" stroke="${ink}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const labels = [caption(`${doc.name} assembled`, W / 2, head - 8)];
  looks.forEach((l, i) => {
    const cx = (i % cols) * (W / cols) + W / cols / 2, top = head + Math.floor(i / cols) * (cell + label);
    const k = Math.min(1, (cell - 20) / Math.max(l.p.size[0], l.p.size[1]));
    parts.push({ name: `c${i}`, svg: l.svg, at: [cx, -(top + cell / 2)], size: [l.p.size[0] * k, l.p.size[1] * k] });
    labels.push(caption(l.name, cx, top + cell + 12));
  });
  const sheet = drawingSvg({ name: 'sheet', parts });
  const svg = sheet.svg.replace('</svg>', `${labels.join('')}</svg>`);
  return encodePng(rasterizeSvg(svg, { width: Math.round(W), height: Math.round(H) }));
}

export const critiqueArtTool = {
  name: 'critique_art',
  tier: 'core',
  writes: true,
  summary: 'The art director\'s check of a drawing against the style guide: palette drift, outline weights, alignment, silhouettes at small size, states too alike, contrast. Writes a contact sheet to look at.',
  description: 'Run after every draw_rig, before animating or exporting: the PROVE step of drawing. With `options` (other drawings of the same subject) it is the choosing step instead: all of them drawn at one stage (default draft), numbered side by side, to show the person and wait for their pick before the next stage. It measures the parts of a drawing (<name>.parts.json) against the project\'s style guide: colours outside the palette and its tones (palette), outline weights off thin/regular/bold after the part\'s scale (stroke), parts that almost line up and corners off the grid (align), parts that blur away at 24 px (silhouette), hover/pressed/disabled looks too close to the normal one (states), parts that melt into the surface colour (contrast); and, in any style, a part that turns off its own art or on a point its parent does not cover, so it swings or opens a gap at the joint (joints), and a drawing of nearly one value, light to dark, that reads as one shape small or in greyscale (values). Each finding names the part, the number measured and the fix. It also draws every part and state side by side on the surface colour, named underneath, into <project>/.keyframe/art/<name>-sheet.png: look at it (an image you can open) before calling the drawing done.',
  inputSchema: {
    type: 'object', required: ['file'], additionalProperties: false,
    properties: {
      file: { type: 'string', short: '<name>.parts.json', description: 'The drawing: the <name>.parts.json draw_rig wrote.' },
      options: { type: 'array', items: { type: 'string' }, short: 'other drawings to choose between', description: 'Other drawings of the same subject (1-3 files): instead of the critique, all of them (file first) are drawn at `stage`, numbered side by side, for the person to choose which to carry on.' },
      stage: { type: 'string', enum: [...STAGES], short: 'stage to compare (draft)', description: 'The stage the options are shown at; default draft.' },
    },
  },
  run({ file, options, stage = 'draft' }, { session }) {
    const project = projectOf(session);
    const { style } = projectStyle(project.dir);
    if (options !== undefined) {
      const chosen = directionChoices(project, [file, ...options], stage, style);
      const png = fs.readFileSync(project.resolve(chosen.picture));
      return { image: { data: Buffer.from(png).toString('base64'), mimeType: 'image/png' }, meta: chosen };
    }
    const { doc } = readDrawing(project, file);
    const result = critiqueArt(doc, style);
    const sheetAbs = path.join(project.dir, '.keyframe', 'art', `${doc.name}-sheet.png`);
    fs.mkdirSync(path.dirname(sheetAbs), { recursive: true });
    const png = contactSheet(doc, style);
    fs.writeFileSync(sheetAbs, png);
    // The sheet comes back as an image: a drawing with no clip is seen here, not with see_animation.
    return {
      image: { data: Buffer.from(png).toString('base64'), mimeType: 'image/png' },
      meta: {
        file, style: style.name, ...result, sheet: project.rel(sheetAbs),
        verdict: result.counts.warn ? `${result.counts.warn} thing${result.counts.warn > 1 ? 's' : ''} to fix before it is done.` : 'Consistent with the style guide. Look at the image (the drawing assembled, then each part and state) before calling it done.',
        next: result.counts.warn ? 'Fix with draw_rig (merge: true for single parts), then critique_art again and look at the image.' : 'write_animation to animate it, or export_art for engines and the web.',
      },
    };
  },
};

export const exportArtTool = {
  name: 'export_art',
  tier: 'core',
  writes: true,
  summary: 'Exports a drawing for engines and the web: trimmed PNGs per part and state with pivots at any scale, a sprite sheet with a JSON map, clean SVG, a clip as PNG frames and a GIF, and a web player.',
  description: `Writes new files into <folder>/<name>-export/ (never touches the drawing or the owner's files; a second export replaces the folder's files): \`sprite\` sprite@<s>x.png and .json, the whole drawing as one trimmed picture (a building, a vehicle, a prop, a background) with the rig's origin in its pixels; \`parts\` png@<s>x/<part>.png, each part and each state at scale s (pixels per rig unit), transparent and trimmed, with parts.json listing for each its trim offset, source size and pivot in pixels so an engine places and turns it like the rig; \`sheet\` <name>@<s>x.png and .json, all of them packed into one sprite sheet with a frame map in the common JSON-hash layout (frame, spriteSourceSize, sourceSize, pivot) that game engines and web libraries read; \`svg\` svg/<part>.svg and <name>.svg, clean SVG with a <g id> per part for web pages and design tools; \`clip\` (with \`animation\`) clip-<anim>/frame_0000.png... and clip-<anim>@sheet.png/.json at \`fps\`, for engines without a skeletal runtime, and clip-<anim>.gif to show the clip anywhere (one palette for every frame; \`background\` lays it on a colour): every clip of the skeleton is framed alike (same size, feet on the same row), the map gives the origin in pixels (meta.origin, each frame's pivot) and whether the clip loops (a loop leaves out its closing copy of the first frame); \`web\` web/keyframe-player.js (the studio's engine as one script: a KeyframePlayer class with play, stop, pause, seek, setSpeed, setLook for drawn states, and start/complete/loop/event listeners, plus a <keyframe-player> element), the skeleton, its atlas and pages, and an index.html showing the snippet, for web games and pages. Kinds: ${KINDS.join(', ')}; default sprite, parts, sheet and svg, and stack when a part has a height band. Scales default [1, 2]; \`pixels\` instead sets the longest side of the whole drawing.
\`pixel\` makes pixel art of the sprite, the parts, the sheet and the clip, into <name>-export/pixel/: every pixel one colour of a palette, fully opaque or clear, no anti-aliasing. { colors: 2-64 (default 16; the palette is found from the drawing and shared by every part and frame), palette: ['rrggbb', ...] (use these colours instead), outline: 'rrggbb' (a one-pixel outline), upscale: 1-8 (each pixel blown up to a block, for crisp display) }. Draw it small: \`pixels\` 32-128 for the drawing, \`size\` 32-128 for clip frames. palette.hex and palette.png list the colours; the maps say filter: nearest (import without smoothing).`,
  inputSchema: {
    type: 'object', required: ['file'], additionalProperties: false,
    properties: {
      file: { type: 'string', short: '<name>.parts.json', description: 'The drawing: the <name>.parts.json draw_rig wrote.' },
      kinds: { type: 'array', items: { type: 'string', enum: KINDS }, short: 'sprite, parts, sheet, svg, clip, web', description: 'What to export; default sprite, parts, sheet and svg.' },
      scales: { type: 'array', items: { type: 'number', minimum: 0.1, maximum: 8 }, short: 'px per unit, e.g. [1, 2, 3]', description: 'Pixels per rig unit, one export each (1x, 2x, 3x). Default [1, 2].' },
      pixels: { type: 'number', minimum: 8, maximum: 8192, short: 'longest side in px (instead of scales)', description: 'Instead of scales: the longest side of the whole drawing in pixels.' },
      animation: { type: 'string', short: 'clip to export (kind clip)', description: 'The animation to export as frames (kind clip). Read from the latest delivery (<name>_v2.json) when there is one.' },
      fps: { type: 'number', minimum: 1, maximum: 60, short: 'clip frames per second (24)', description: 'Frames per second of the clip export; default 24.' },
      size: { type: 'number', minimum: 16, maximum: 2048, short: 'clip frame px (256)', description: 'Square frame size of the clip export in pixels; default 256.' },
      trim: { type: 'boolean', short: 'false: full box', description: 'false keeps every part PNG at its full box, transparent edges included, so tiles, nine-slice panels and frames line up without offsets; default true (trimmed, with trim offsets in parts.json).' },
      padding: { type: 'integer', minimum: 0, maximum: 32, short: 'clear px around each sprite (2)', description: 'Clear pixels around every sprite and clip frame in a sheet, so texture filtering never bleeds a neighbour in; default 2.' },
      turns: { type: 'integer', minimum: 4, maximum: 64, short: 'angles of the pre-turned stack (16)', description: 'How many angles the turn sheet of a stack has (kind stack); default 16.' },
      loop: { type: 'boolean', short: 'clip loops or plays once (auto)', description: 'Whether the clip export cycles (idle, run) or plays once (jump, attack). Default: it loops when it ends where it starts.' },
      pixel: { type: 'object', short: 'pixel art: colors, palette, outline, upscale', description: 'Pixel art of the parts, sheet and clip (see the description): { colors, palette, outline, upscale }.' },
      background: { type: 'string', short: 'GIF bg #rrggbb', description: 'The colour behind the clip\'s GIF, #rrggbb: soft edges stay soft. Without it the GIF is clear where the clip is clear (GIF transparency is all or nothing, so edges are hard).' },
    },
  },
  async run({ file, kinds, scales, pixels, animation, fps, size, padding, loop, turns, pixel, trim, background }, { session }) {
    if (background !== undefined && !parseHex(background)) throw new StudioError('bad-argument', 'background is a colour like #202028.', { background });
    if (pixel) pixelOptions(pixel);
    const project = projectOf(session);
    const { doc, abs } = readDrawing(project, file);
    const stacked = doc.parts.some(p => bandOf(p));
    const wanted = kinds?.length ? kinds : pixel ? ['sprite', 'parts', 'sheet', ...(animation ? ['clip'] : [])] : ['sprite', 'parts', 'sheet', 'svg', ...(stacked ? ['stack'] : []), ...(animation ? ['clip'] : [])];
    if (pixel && wanted.some(k => !['sprite', 'parts', 'sheet', 'clip'].includes(k))) throw new StudioError('bad-argument', 'Pixel art is made of the sprite, the parts, the sheet and clips; export svg, stack and web without `pixel`.', { kinds: wanted });
    if (wanted.includes('stack') && !stacked) throw new StudioError('bad-argument', 'kind stack needs parts drawn with a height band (draw_rig, stack: [from, to]).', {});
    const drawing = wanted.filter(k => EXPORT_KINDS.includes(k) && k !== 'clip');
    const outDir = path.join(path.dirname(abs), `${doc.name}-export`);
    const files = {};
    const out = drawing.length ? exportDrawing(doc, { scales: scales?.length ? scales : [1, 2], kinds: drawing, pixels, padding: padding ?? 2, turns: turns ?? 16, pixel, trim: trim !== false }) : { files: {}, manifest: { scales: [] }, palette: null };
    Object.assign(files, out.files);
    let palette = out.palette;
    if (wanted.includes('stack')) {
      files['godot/keyframe_stack.gd'] = fs.readFileSync(STACK_NODE);
      files['godot/keyframe_stack_shadows.gd'] = fs.readFileSync(STACK_SHADOWS);
    }
    let clip = null, web = null;
    if (wanted.includes('clip') || wanted.includes('web')) {
      if ((doc.kind ?? 'rig') !== 'rig') throw new StudioError('bad-argument', 'An artboard has no skeleton; draw it as a rig to animate it or play it on a page.', {});
      const dir = path.dirname(abs);
      const skeletonFile = [`${doc.name}_v2.json`, `${doc.name}.json`].map(f => path.join(dir, f)).find(f => fs.existsSync(f));
      if (!skeletonFile) throw new StudioError('no-skeleton', `No skeleton for ${doc.name} beside the drawing.`, {});
      const json = JSON.parse(fs.readFileSync(skeletonFile, 'utf8'));
      const atlasFile = [skeletonFile.replace(/\.json$/, '.atlas'), path.join(dir, `${doc.name}.atlas`)].find(f => fs.existsSync(f));
      const atlasText = fs.readFileSync(atlasFile, 'utf8');
      const bytes = Object.fromEntries(parseAtlas(atlasText).pages.map(p => [p.name, fs.readFileSync(path.join(path.dirname(atlasFile), p.name))]));
      if (wanted.includes('clip')) {
        if (!animation) throw new StudioError('bad-argument', 'kind clip needs `animation`.', {});
        const pages = Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, decodePng(v)]));
        const done = await exportClip({ json, atlasText, pages, animation, fps: fps ?? 24, size: size ?? (pixel ? 64 : 256), padding: padding ?? 2, loop, pixel, ...(palette ? { palette } : {}), ...(background !== undefined ? { background } : {}) });
        Object.assign(files, done.files);
        palette ??= done.palette;
        clip = { animation, frames: done.frames, fps: done.fps, loop: done.loop, origin: done.origin, from: project.rel(skeletonFile) };
      }
      if (wanted.includes('web')) {
        for (const [rel, data] of Object.entries(webPlayerFiles({ name: doc.name, skeleton: json, atlasText, pages: bytes }))) files[`web/${rel}`] = data;
        web = { folder: 'web/', clips: Object.keys(json.animations ?? {}), from: project.rel(skeletonFile) };
      }
    }
    // Pixel art goes beside the smooth export, never over it.
    if (pixel) {
      Object.assign(files, paletteFiles(palette ?? [], encodePng));
      for (const rel of Object.keys(files)) { files[`pixel/${rel}`] = files[rel]; delete files[rel]; }
    }
    for (const [rel, data] of Object.entries(files)) {
      const target = path.join(outDir, rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, data);
    }
    const names = Object.keys(files);
    const turnSheet = names.find(n => n.startsWith('turn@') && n.endsWith('.png'));
    const result = {
      folder: project.rel(outDir), files: names.length,
      scales: out.manifest.scales,
      written: names.filter(n => !n.includes('/')).concat([...new Set(names.filter(n => n.includes('/')).map(n => `${n.split('/')[0]}/`))]),
      ...(clip ? { clip } : {}),
      ...(pixel ? { pixel: { folder: 'pixel/', colors: (palette ?? []).length, palette: 'pixel/palette.hex', filter: 'nearest' } } : {}),
      ...(web ? { web } : {}),
      ...(turnSheet ? { stack: { strip: names.filter(n => n.startsWith('stack@') && n.endsWith('.png')), turns: turns ?? 16, godot: 'godot/keyframe_stack.gd', shadows: 'godot/keyframe_stack_shadows.gd' } } : {}),
      next: 'Engines: the sprite sheet and its JSON, or the per-part PNGs with parts.json (pivots in pixels). Web: the SVG files; for animation on a page, the standalone player.',
    };
    // A stack is seen before it is called done: its turn sheet comes back as an image.
    return turnSheet ? { image: { data: Buffer.from(files[turnSheet]).toString('base64'), mimeType: 'image/png' }, meta: result } : result;
  },
};
