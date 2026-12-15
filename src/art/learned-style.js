// Lessons into the guide: the numbers learned on a look card (style_guide { learn }) that name a
// guide setting change the guide made from that card's preset, so the next drawing carries them.
//
// A learned number names a setting in one of two ways: a dotted path ("cel.shadow") or a name the
// built-in card maps (anime-cel: shadowBand -> cel.shadow). A [min, max] range pulls the preset's
// value into the range; a single number replaces it. Anything else stays advice on the card. A
// value the guide would refuse is skipped and reported, never thrown: one bad lesson must not stop
// every project from starting a guide.
//
// Applied only when a guide is made (style_guide { preset }, or the default of a project with no
// guide yet): a saved guide is the project's art direction and is never changed behind its back.
//
// Pure (layer `art`): the caller reads the learned cards.

import { techniqueOf } from './techniques.js';
import { validateStyle } from './style.js';

const GROUPS = ['cel', 'paper', 'paint', 'light', 'stroke', 'radius'];
const round = v => Math.round(v * 1000) / 1000;

/** The guide setting a learned number names on this card, or null. */
function settingOf(name, base) {
  const path = name.includes('.') ? name : base?.settings?.[name];
  if (!path) return null;
  const [group, key, ...more] = path.split('.');
  return GROUPS.includes(group) && key && !more.length ? [group, key] : null;
}

/**
 * Fold the learned look cards into a guide made from a preset.
 * @param {object} style a guide straight from presetStyle (validated or not)
 * @param {object[]} learned the learned cards (core/techniques.js listLearned)
 * @returns {{ style: object, lessons: Array<{ technique: string, setting: string, from: number|undefined, to: number, source: string|null }>,
 *   skipped: Array<{ technique: string, number: string, why: string }> }}
 */
export function applyLearned(style, learned = []) {
  let out = style;
  const lessons = [], skipped = [];
  for (const card of learned) {
    const base = techniqueOf(card?.id);
    const preset = base?.preset ?? null;
    if (!preset || preset !== style.preset || !card.numbers) continue;
    const source = card.sources?.at(-1) ?? null;
    for (const [name, value] of Object.entries(card.numbers)) {
      const setting = settingOf(name, base);
      if (!setting || typeof value === 'string') continue;
      const [group, key] = setting;
      const from = out[group]?.[key];
      let to;
      if (Array.isArray(value)) {
        if (typeof from !== 'number') { skipped.push({ technique: card.id, number: name, why: `${group}.${key} has no value to pull into [${value.join(', ')}]` }); continue; }
        to = Math.min(Math.max(from, Math.min(...value)), Math.max(...value));
      } else to = value;
      if (to === from) continue;
      const next = { ...out, [group]: { ...(out[group] ?? {}), [key]: round(to) } };
      try { validateStyle(next); } catch (err) { skipped.push({ technique: card.id, number: name, why: err.details?.problems?.join(' ') ?? err.message }); continue; }
      out = next;
      lessons.push({ technique: card.id, setting: `${group}.${key}`, ...(from === undefined ? {} : { from }), to: round(to), source });
    }
  }
  return { style: lessons.length ? { ...out, lessons } : out, lessons, skipped };
}
