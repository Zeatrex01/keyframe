// The learned side of the drawing-technique library (art/techniques.js holds the built-in cards):
// numbers, rules, checks and lessons the studio learned from references, critiques and picks,
// kept per user so they travel from project to project. One JSON file per card.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { userDataBase, APP_NAME } from './app-paths.js';
import { slugOf } from './motions.js';
import { StudioError } from '../shared/errors.js';

const MAX_LIST = 40;
const MAX_TEXT = 400;

/** The folder: $KS_LIBRARY/techniques when the library is moved (gates do), else the per-user data folder. */
export function techniquesDir(env = process.env) {
  return path.resolve(env.KS_LIBRARY ? path.join(env.KS_LIBRARY, 'techniques') : path.join(userDataBase(process.platform, env, os.homedir()), APP_NAME, 'techniques'));
}

const text = (v, what) => {
  if (typeof v !== 'string' || !v.trim()) throw new StudioError('bad-argument', `${what} is a sentence.`, { [what]: v });
  if (v.length > MAX_TEXT) throw new StudioError('bad-argument', `${what} is at most ${MAX_TEXT} characters; split it into rules.`, { length: v.length });
  return v.trim();
};
const texts = (v, what) => {
  if (v === undefined) return [];
  const list = Array.isArray(v) ? v : [v];
  if (list.length > MAX_LIST) throw new StudioError('bad-argument', `At most ${MAX_LIST} ${what} at once.`, { count: list.length });
  return list.map(x => text(x, what));
};
function numbersOf(v) {
  if (v === undefined) return {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new StudioError('bad-argument', 'numbers is an object: { name: number | [min, max] | "text" }.', {});
  const out = {};
  for (const [k, n] of Object.entries(v)) {
    const ok = (typeof n === 'number' && Number.isFinite(n)) || (Array.isArray(n) && n.length === 2 && n.every(x => typeof x === 'number' && Number.isFinite(x))) || (typeof n === 'string' && n.length <= 80);
    if (!ok) throw new StudioError('bad-argument', `numbers.${k} is a number, a [min, max] pair or a short text.`, { [k]: n });
    out[k] = n;
  }
  return out;
}

/** Every learned card, oldest first. @param {{ env?: NodeJS.ProcessEnv }} [options] */
export function listLearned({ env } = {}) {
  const dir = techniquesDir(env);
  let names = [];
  try { names = fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort(); } catch { return []; }
  return names.map(n => { try { return JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); } catch { return null; } }).filter(Boolean);
}

/** The learned card of one technique, or null. @param {string} id @param {{ env?: NodeJS.ProcessEnv }} [options] */
export function readLearned(id, { env } = {}) {
  try { return JSON.parse(fs.readFileSync(path.join(techniquesDir(env), `${slugOf(id)}.json`), 'utf8')); } catch { return null; }
}

/**
 * Learn into a card: what was studied (`source`) is required, and at least one of rules, numbers,
 * check or lesson. A card that does not exist yet also needs `family`, `name` and `summary`
 * (`known` says whether a built-in card of that id exists). Learning again adds to the card.
 * @param {any} learn @param {{ env?: NodeJS.ProcessEnv, known?: boolean, families?: string[], now?: Date }} [options]
 */
export function learnTechnique(learn, { env, known = false, families = [], now = new Date() } = {}) {
  if (!learn || typeof learn !== 'object' || Array.isArray(learn)) throw new StudioError('bad-argument', 'learn is an object: { technique, source, rules?, numbers?, check?, lesson? }.', {});
  const id = slugOf(learn.technique);
  if (!id) throw new StudioError('bad-argument', 'learn.technique names the card (an existing id, or a new one in letters and digits).', { technique: learn.technique });
  const source = text(learn.source, 'source');
  const rules = texts(learn.rules, 'rules'), check = texts(learn.check, 'check'), numbers = numbersOf(learn.numbers);
  const lesson = learn.lesson === undefined ? null : text(learn.lesson, 'lesson');
  if (!rules.length && !check.length && !lesson && !Object.keys(numbers).length) {
    throw new StudioError('nothing-learned', 'Say what was learned: rules, numbers (measured from the reference), check or a lesson (what was off and how it was fixed).', { technique: id });
  }
  const before = readLearned(id, { env });
  if (!known && !before) {
    if (!families.includes(learn.family)) throw new StudioError('bad-argument', `A new technique needs a family: ${families.join(', ')}.`, { family: learn.family });
    text(learn.name, 'name'); text(learn.summary, 'summary');
    if (!rules.length) throw new StudioError('bad-argument', 'A new technique needs at least one rule.', { technique: id });
  }
  if (learn.family !== undefined && families.length && !families.includes(learn.family)) throw new StudioError('bad-argument', `family is one of: ${families.join(', ')}.`, { family: learn.family });
  const card = before ?? { id, ...(known ? {} : { family: learn.family }) };
  // A built-in card keeps its name and family; its summary and `when` may be sharpened.
  for (const key of known ? ['summary', 'when'] : ['name', 'summary', 'when']) if (learn[key] !== undefined) card[key] = text(learn[key], key);
  if (learn.family !== undefined && !known) card.family = learn.family;
  const add = (key, list) => { if (list.length) card[key] = [...(card[key] ?? []), ...list.filter(x => !(card[key] ?? []).includes(x))]; };
  add('rules', rules); add('check', check); add('sources', [source]);
  if (Object.keys(numbers).length) card.numbers = { ...card.numbers, ...numbers };
  if (lesson) card.lessons = [...(card.lessons ?? []), { lesson, source, at: now.toISOString().slice(0, 10) }];
  card.updated = now.toISOString();
  const dir = techniquesDir(env);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.json`);
  fs.writeFileSync(file, `${JSON.stringify(card, null, 1)}\n`);
  return { card, file, created: !before };
}
