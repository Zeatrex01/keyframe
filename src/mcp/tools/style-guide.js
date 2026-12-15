// style_guide — the art direction of the project: one guide every drawn part follows.

import fs from 'node:fs';
import { projectOf } from '../project.js';
import { snapshot } from '../../core/backup.js';
import { StudioError } from '../../shared/errors.js';
import { STYLE_PRESETS, validateStyle, styleSummary, contrast, colorOf } from '../../art/style.js';
import { projectStyle, learnedPresetStyle } from '../style-file.js';
import { FAMILIES, LEARNING, techniqueOf, techniqueIndex, withLearned } from '../../art/techniques.js';
import { listLearned, readLearned, learnTechnique } from '../../core/techniques.js';
import { mergeStyle as merged, styleChoices } from '../choices.js';

/** What an art director checks first: text that cannot be read on its fill. */
function warnings(style) {
  const out = [];
  for (const [a, b] of [['text', 'primary'], ['text', 'secondary'], ['text', 'danger'], ['textDark', 'panel'], ['text', 'surface']]) {
    if (!style.palette[a] || !style.palette[b]) continue;
    const ratio = contrast(colorOf(style, a), colorOf(style, b));
    if (ratio < 3) out.push(`${a} on ${b} has a contrast of ${ratio.toFixed(1)}:1; labels need 3:1 (4.5:1 for small text). An outline helps (type.outline).`);
  }
  return out;
}

export default {
  name: 'style_guide',
  tier: 'core',
  writes: true,
  summary: 'Art direction (palette, strokes, radii, light, cel/paper, type, sizes) and the technique library (read, learn).',
  description: `The art-direction step before drawing, and the first step of a project: draw one sample (draw_rig), then \`compare: { file, options: [{ preset }, { preset, set }, ...] }\` draws it in 2-4 style directions, numbered side by side, without changing the guide. Show that picture to the person and wait for their pick; then set the pick with \`lock: true\`. A locked guide is the project's style: every later drawing follows it, and \`preset\` or \`set\` are refused until the person asks for a change (\`unlock: true\`). The guide lives in <project>/keyframe.style.json and every part drawn with \`shapes\` or a \`component\` in draw_rig follows it by name: fill "primary", sw "bold", r "md". With no arguments it returns the guide (or the default preset while the project has none). \`preset\` starts the guide from one of: ${Object.entries(STYLE_PRESETS).map(([k, v]) => `${k} (${v.note})`).join(' ')} \`set\` changes parts of it: { palette: { primary: "#4cc461", ... }, stroke: { thin, regular, bold, color: a role, #rrggbb, "tint" (a shade darker than each fill) or "none" }, radius: { sm, md, lg, pill }, light: { from: top | top-left | top-right | left | right, shade 0-1, shine 0-1, shadow units, shadowAlpha 0-1 }, cel: { auto (every filled shape), shadow 0-0.9 (band width, a fraction of each shape's smaller side), deep 0-1 (a darker band inside it), highlight 0-0.5, rim 0-0.2 (back-light at the dark edge), tint #rrggbb (the shadow multiplies the fill by it, so shadows shift hue instead of going grey), strength 0-1 }, paper: { auto, lift units (the soft shadow a piece casts), liftAlpha, edge units (a white die-cut border), color, grain 0-1, cut units (scissor facets), fold degrees (a crease) }, grid, type: { size: { sm, md, lg }, weight: bold | regular, case: upper | none, outline }, sizes: { button: [w, h], icon, ... }, note }. Palette roles are your own words too (brand, gold). After a change, draw_rig { name, restyle: true } redraws a drawing with it. The answer warns when a label colour cannot be read on its fill.

The technique library: every look, depth trick, form rule and output the studio knows, as cards in four families (${Object.keys(FAMILIES).join(', ')}). \`techniques: true\` returns the index and the learning steps; \`technique: "<id>"\` returns one card (rules, measured numbers, the studio settings that do it, how to check it, sources, lessons). Read the cards that fit before drawing; their numbers win over guesses. \`learn: { technique, source, rules?, numbers?, check?, lesson?, summary?, when? }\` keeps what was learned from a reference, a critique or a pick on that card, per user, so every later project starts from it: \`source\` says what was studied, \`numbers\` are measured ({ name: number | [min, max] }), a \`lesson\` is what was off and how it was fixed. A new card also needs { family, name, summary, rules }. A learned number that names a guide setting (a dotted path such as "cel.shadow", or a name the look card maps, such as anime-cel's shadowBand) changes the next guide made from that card's preset (\`preset\`, or the default of a project with no guide yet), so the next drawing carries it; a [min, max] pulls the preset's value into the range. Saved guides are not changed; the answers of style_guide and draw_rig list the lessons in play.`,
  inputSchema: {
    type: 'object', additionalProperties: false,
    properties: {
      preset: { type: 'string', enum: Object.keys(STYLE_PRESETS), short: 'start from a preset', description: 'Start the guide (or start it again) from a preset.' },
      set: { type: 'object', short: 'change parts of the guide', description: 'The settings to change; the rest stays.' },
      name: { type: 'string', short: 'guide name', description: 'A name for the guide (the art direction of this project).' },
      techniques: { type: 'boolean', short: 'technique index', description: 'true returns the drawing-technique library: every family with one line per card, and the learning steps.' },
      technique: { type: 'string', short: 'card id', description: 'The id of a technique card (from the index): its rules, numbers, studio settings, checks, sources and lessons.' },
      compare: { type: 'object', short: 'a drawing in 2-4 styles, to choose', description: '{ file: "<name>.parts.json", options: [{ preset?, set?, label? }, ...] }: 2-4 style directions of one drawing, numbered side by side in .keyframe/art/<name>-styles.png. Changes nothing.' },
      lock: { type: 'boolean', short: 'make this the project style', description: 'true: the guide this call writes is the project\'s chosen style; later preset or set changes are refused until unlock.' },
      unlock: { type: 'boolean', short: 'allow changing a locked style', description: 'true: the person asked to change the chosen style; this call may change it (lock: true locks it again).' },
      learn: { type: 'object', short: 'save a lesson', description: 'What was learned, kept on a card per user: { technique (id), source (what was studied), rules?, numbers? (measured: { name: number | [min, max] }), check?, lesson? (what was off and the fix), summary?, when? }; a new card also needs { family, name, summary, rules }.' },
    },
  },
  run({ preset, set, name, techniques, technique, learn, compare, lock, unlock }, { session }) {
    if (learn) {
      const known = Boolean(techniqueOf(learn.technique));
      const { card, created } = learnTechnique(learn, { known, families: Object.keys(FAMILIES) });
      return { learned: card.id, created, card: withLearned(techniqueOf(card.id), card),
        next: 'The card now carries it for every project; read it with style_guide { technique } before the next drawing of this kind.' };
    }
    if (technique) {
      const card = withLearned(techniqueOf(technique), readLearned(technique));
      if (!card) throw new StudioError('unknown-technique', `No technique "${technique}" in the library.`, { available: [...Object.values(techniqueIndex(listLearned())).flatMap(f => f.techniques.map(t => t.split(':')[0]))] });
      return { technique: card };
    }
    if (techniques) return { families: techniqueIndex(listLearned()), learning: LEARNING, next: 'style_guide { technique: "<id>" } for a card; style_guide { learn } to keep what a reference or a critique taught.' };
    const project = projectOf(session);
    const current = projectStyle(project.dir);
    if (compare) {
      const chosen = styleChoices(project, compare, current.style);
      const png = fs.readFileSync(project.resolve(chosen.picture));
      return { image: { data: Buffer.from(png).toString('base64'), mimeType: 'image/png' },
        meta: { ...chosen, ...(current.style.locked ? { locked: current.style.locked, note: 'The project already has a locked style; changing it needs the person\'s word (unlock: true).' } : {}) } };
    }
    const locked = current.style.locked && !unlock;
    if (locked && (preset || set)) throw new StudioError('style-locked', 'The project\'s style was chosen and locked; draw in it. Change it only when the person asks: the same call with unlock: true.', { locked: current.style.locked });
    if (!preset && !set && !name && !lock && !unlock) {
      return { file: project.rel(current.file), saved: current.saved, guide: styleSummary(current.style), palette: current.style.palette, ...(warnings(current.style).length ? { warnings: warnings(current.style) } : {}),
        ...(current.style.lessons?.length ? { lessons: current.style.lessons } : {}),
        ...(current.style.locked ? { locked: current.style.locked } : {}),
        next: current.style.locked ? 'draw_rig with shapes or a component: the project style is chosen.' : 'Choose the style first: draw one sample with draw_rig, then style_guide { compare } to show 2-4 directions and let the person pick; then style_guide { preset, set, lock: true }.' };
    }
    // A new guide takes the lessons learned for its preset; explicit `set` changes come after them.
    const fresh = preset ? learnedPresetStyle(preset, name ?? current.style.name) : null;
    let guide = fresh ? fresh.style : current.style;
    if (set) {
      if (typeof set !== 'object' || Array.isArray(set)) throw new StudioError('bad-argument', 'set is an object of settings.', {});
      guide = merged(guide, set);
    }
    if (name) guide = { ...guide, name };
    const checked = validateStyle(guide);
    // A lesson stays listed only while the guide still holds its value (a later `set` wins).
    const kept = (checked.lessons ?? []).filter(l => { const [group, key] = l.setting.split('.'); return checked[group]?.[key] === l.to; });
    const { lessons: _old, locked: _was, ...rest } = checked;
    const keepLock = lock || (current.style.locked && !unlock);
    const style = { ...rest, ...(kept.length ? { lessons: kept } : {}), ...(keepLock ? { locked: lock ? { at: new Date().toISOString().slice(0, 10) } : current.style.locked } : {}) };
    const backup = fs.existsSync(current.file) ? snapshot(project.dir, current.file, project.rel(current.file)) : null;
    fs.writeFileSync(current.file, `${JSON.stringify(style, null, 1)}\n`);
    return {
      file: project.rel(current.file), guide: styleSummary(style), palette: style.palette,
      ...(backup ? { backup } : {}), ...(warnings(style).length ? { warnings: warnings(style) } : {}),
      ...(kept.length ? { lessons: kept } : {}), ...(fresh?.skipped.length ? { lessonsSkipped: fresh.skipped } : {}), ...(style.locked ? { locked: style.locked } : {}),
      next: 'draw_rig with shapes or a component; draw_rig { name, restyle: true } redraws an existing drawing in this guide.',
    };
  },
};
