// Show and choose: the checkpoints where the person, not the agent, decides the direction.
//
//   styles      one drawing drawn in 2-4 style directions, numbered side by side, before the
//               project's style is set (style_guide { compare }); the pick is then locked
//   directions  2-4 drawings of the same subject at one stage (draft by default), numbered side by
//               side, before the chosen one is carried on (critique_art { options })
//
// Neither changes a file the person made: each writes one picture under .keyframe/art/ and answers
// with what to ask. The agent shows the picture, asks, and waits for the pick.
//
// Node-only (layer `mcp`).

import fs from 'node:fs';
import path from 'node:path';
import { StudioError } from '../shared/errors.js';
import { PARTS_FORMAT } from '../render/svg-rig.js';
import { validateStyle } from '../art/style.js';
import { sourcesOf } from '../art/sources.js';
import { STAGES } from '../art/stages.js';
import { stageDrawing, sideBySide } from '../render/stages.js';
import { learnedPresetStyle } from './style-file.js';

/** Merge a change into a guide, one level deep for the grouped settings. */
export function mergeStyle(guide, change) {
  const out = { ...guide, ...change };
  for (const key of ['palette', 'stroke', 'radius', 'light', 'type', 'sizes', 'cel', 'paper', 'paint']) if (change[key]) out[key] = { ...guide[key], ...change[key] };
  if (change.type?.size) out.type.size = { ...guide.type.size, ...change.type.size };
  return out;
}

/** A drawing the studio made, read from the project. */
export function readDrawing(project, file) {
  const abs = project.resolve(file);
  let doc;
  try { doc = JSON.parse(fs.readFileSync(abs, 'utf8')); } catch { throw new StudioError('no-drawing', `${file} is not a drawing (a <name>.parts.json written by draw_rig).`, { file }); }
  if (doc?.format !== PARTS_FORMAT) throw new StudioError('bad-argument', `${file} is not a drawing the studio made.`, { file });
  return { doc, abs };
}

function count(list, what) {
  if (!Array.isArray(list) || list.length < 2 || list.length > 4) throw new StudioError('bad-argument', `Give 2 to 4 ${what} to choose between.`, { count: Array.isArray(list) ? list.length : 0 });
}

function writePicture(project, name, png) {
  const abs = path.join(project.dir, '.keyframe', 'art', `${name}.png`);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, png);
  return project.rel(abs);
}

/**
 * One drawing in several style directions.
 * @param {object} project
 * @param {{ file: string, options: { preset?: string, set?: object, label?: string }[] }} compare
 * @param {object} current the project's guide
 */
export function styleChoices(project, compare, current) {
  if (!compare || typeof compare !== 'object' || typeof compare.file !== 'string') throw new StudioError('bad-argument', 'compare is { file: "<name>.parts.json", options: [{ preset }, { preset, set }, ...] }.', {});
  count(compare.options, 'style options');
  const { doc } = readDrawing(project, compare.file);
  const sources = sourcesOf(doc);
  const options = compare.options.map((o, i) => {
    if (!o || typeof o !== 'object' || (o.preset === undefined && o.set === undefined)) throw new StudioError('bad-argument', `Option ${i + 1} needs a preset, a set, or both.`, { option: i + 1 });
    let guide = o.preset ? learnedPresetStyle(o.preset, current.name).style : current;
    if (o.set) guide = mergeStyle(guide, o.set);
    const style = validateStyle(guide);
    const label = `${i + 1} ${String(o.label ?? o.preset ?? 'custom').slice(0, 24)}`;
    return { n: i + 1, label, option: o, drawing: stageDrawing(doc.name, sources, style, STAGES.at(-1)) };
  });
  const picture = writePicture(project, `${doc.name}-styles`, sideBySide(`${doc.name}-styles`, options, current));
  return {
    picture,
    options: options.map(({ n, label, option }) => ({ ...option, n, label })),
    ask: 'Show this picture to the person and ask which style the project should use (a number, or what to change). Wait for the answer before drawing anything else.',
    then: 'style_guide with the chosen option\'s preset and set, and lock: true. Every later drawing, animation and export of the project uses that guide.',
  };
}

/**
 * Drawings of one subject at one stage, to choose which to carry on.
 * @param {object} project
 * @param {string[]} files the drawings, in order
 * @param {string} stage one of STAGES
 * @param {object} style the project's guide
 */
export function directionChoices(project, files, stage, style) {
  count(files, 'drawings');
  if (!STAGES.includes(stage)) throw new StudioError('bad-argument', `stage is one of ${STAGES.join(', ')}.`, { stage });
  const options = files.map((file, i) => {
    const { doc } = readDrawing(project, file);
    return { n: i + 1, file, label: `${i + 1} ${doc.name}`.slice(0, 28), drawing: stageDrawing(doc.name, sourcesOf(doc), style, stage) };
  });
  const name = `${path.basename(files[0]).replace(/\.parts\.json$/, '')}-directions`;
  const picture = writePicture(project, name, sideBySide(name, options, style));
  return {
    picture, stage,
    options: options.map(({ n, file, label }) => ({ n, file, label })),
    ask: `Show this picture to the person and ask which direction to carry on (a number, or what to change). Wait for the answer before the next stage.`,
    then: 'Carry on the chosen drawing only (draw_rig with merge: true, stages: true to show each stage). If the person said why, keep it with style_guide { learn } so the next drawing starts from it.',
  };
}
