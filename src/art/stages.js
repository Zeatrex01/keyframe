// The stages of a drawing, the way an artist builds one: a rough draft of the construction lines,
// the forms blocked in one grey (does the silhouette read?), flat colour, then the finished detail
// (the guide's light, cel bands, paper, paint, shine). Each stage is the same parametric shapes
// painted with less; the last one is the drawing itself.
//
// Pure (layer `art`): what each stage keeps and what it leaves out.

export const STAGES = Object.freeze(['draft', 'shape', 'colour', 'detail']);

/** The construction-line ink of the draft and the value of the blocked-in forms. */
export const SKETCH = '#6f86b6';
export const FORM = '#aeb3bf';
export const FORM_LINE = '#5d6372';

const FINISHES = ['cel', 'paper', 'paint'];

/**
 * The guide one stage is drawn in: every stage before detail drops the guide's finishes and light.
 * @param {object} style @param {string} stage
 */
export function stageStyle(style, stage) {
  if (stage === 'detail') return style;
  const out = { ...style, light: { ...style.light, shade: 0, shine: 0, shadow: 0 } };
  for (const key of FINISHES) if (out[key]) out[key] = { ...out[key], auto: false };
  return out;
}

/**
 * One stage of a list of shapes.
 * @param {object[]} shapes the shapes as drawn (src/art/shapes.js)
 * @param {string} stage
 * @returns {object[]}
 */
export function stageShapes(shapes, stage) {
  if (stage === 'detail' || !Array.isArray(shapes)) return shapes;
  return shapes.map(s => {
    if (!s || typeof s !== 'object') return s;
    const { grad, blur, ...plain } = s;
    const out = { ...plain, cel: false, paper: false, paint: false, shine: false, shadow: false, shade: false };
    const isText = s.text !== undefined || s.icon !== undefined;   // filled glyphs: their fill is their ink
    const isLine = s.line !== undefined;
    if (stage === 'draft') {
      if (isText) return { ...out, fill: SKETCH, color: SKETCH };
      return { ...out, fill: isLine ? s.fill : 'none', stroke: SKETCH, sw: 'thin' };
    }
    if (stage === 'shape') {
      if (isText) return { ...out, fill: FORM_LINE, color: FORM_LINE };
      if (isLine) return { ...out, stroke: FORM_LINE };
      return { ...out, ...(s.fill === 'none' ? {} : { fill: FORM }), stroke: FORM_LINE, sw: s.sw ?? 'regular' };
    }
    return out;   // colour: the fills and lines as drawn, flat
  });
}
