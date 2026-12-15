// Taking parts out of a drawing (draw_rig { remove }): the rest is kept as it is.
//
// A name is a part or a component (a figure, a button): a component goes with every piece it drew,
// so restyle never brings half of it back. A piece inside a component cannot go alone (restyle
// would draw it again); a part that others hang from cannot go while they stay.
//
// Pure (layer `art`): works on the parts document draw_rig keeps.

import { StudioError } from '../shared/errors.js';

/**
 * @param {{ parts: Array<{ name: string, parent?: string|null, source?: { of?: string, component?: object } }> } | null} doc
 * @param {string[]} names parts or components to take out
 * @returns {{ doc: object, removed: string[] }} the drawing without them, and every part that went
 */
export function removeParts(doc, names) {
  if (!doc) throw new StudioError('bad-argument', 'There is no drawing of that name to remove parts from.', {});
  if (!Array.isArray(names) || !names.length || !names.every(n => typeof n === 'string' && n)) throw new StudioError('bad-argument', 'remove is a list of part names.', { remove: names });
  const components = new Set(doc.parts.map(p => p.source?.of).filter(Boolean));
  const available = [...new Set([...doc.parts.filter(p => !p.source?.of || p.source.of === p.name).map(p => p.name), ...components])];
  const gone = new Set();
  for (const n of names) {
    const matched = doc.parts.filter(p => p.name === n || p.source?.of === n);
    if (!matched.length) throw new StudioError('bad-argument', `"${n}" is not a part of the drawing.`, { part: n, available });
    const piece = matched.find(p => p.name === n && p.source?.of && p.source.of !== n);
    if (piece && !components.has(n)) {
      throw new StudioError('bad-argument', `"${n}" is a piece of the component "${piece.source.of}": remove "${piece.source.of}", or draw it again without that piece.`, { part: n, component: piece.source.of });
    }
    for (const p of matched) gone.add(p.name);
  }
  const hanging = doc.parts.filter(p => !gone.has(p.name) && p.parent && gone.has(p.parent));
  if (hanging.length) {
    throw new StudioError('bad-argument', `${hanging.map(p => `"${p.name}"`).join(', ')} hang${hanging.length === 1 ? 's' : ''} from a part being removed: remove ${hanging.length === 1 ? 'it' : 'them'} too, or draw ${hanging.length === 1 ? 'it' : 'them'} again with another parent.`,
      { parts: hanging.map(p => p.name), parents: [...new Set(hanging.map(p => p.parent))] });
  }
  const parts = doc.parts.filter(p => !gone.has(p.name));
  if (!parts.length) throw new StudioError('bad-argument', 'A drawing keeps at least one part; to start over, draw it again without merge.', {});
  return { doc: { ...doc, parts }, removed: doc.parts.filter(p => gone.has(p.name)).map(p => p.name) };
}
