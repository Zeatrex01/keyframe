// A drawing as the parts that drew it (the shapes and components given to draw_rig), so it can be
// drawn again: in a changed style guide (restyle), stage by stage, or in another style to compare.
// A part given as finished SVG or as a picture comes back as it is.
//
// Pure and isomorphic (layer `art`).

/** @param {{ parts: any[] }} doc the parts document draw_rig wrote */
export function sourcesOf(doc) {
  const out = [];
  for (const p of doc.parts) {
    const { svg, states, source, size, ...placed } = p;
    if (source?.of && !source.component) continue;              // drawn with its component
    if (source?.component) out.push({ name: p.name, component: source.component, at: source.at ?? p.at, ...(source.pivot ? { pivot: source.pivot } : {}), ...(source.parent ? { parent: source.parent } : {}) });
    else if (source?.shapes) out.push({ ...placed, box: source.box, shapes: source.shapes, ...(source.states ? { states: source.states } : {}) });
    else out.push(p);
  }
  return out;
}
