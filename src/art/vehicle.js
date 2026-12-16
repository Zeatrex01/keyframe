// A vehicle in side view, facing right, drawn from measured numbers and split into swappable kit
// parts: the body shell, the glass, both wheels and one slot for each kind of body kit (front and
// rear bumper, side skirt, fender flares, hood, spoiler, roof, decal, exhaust). Every kit is drawn to
// the landmarks of the body it goes on (the wheel arches, the sill, the deck, the roof), so any kit
// fits any body, and every option of a slot is an attachment of that slot: a game swaps a bumper,
// a spoiler or a rim by switching one attachment on one skeleton.
//
//   { component: 'vehicle', body: 'sedan', color: '#d8443a',
//     kit: { bumperF: 'sport', spoiler: 'wing', rims: 'deep', decal: 'stripes' }, ride: -4 }
//
// One unit is one centimetre (src/art/techniques.js "measure-first").
// The origin is on the ground under the middle of the car. Parts, back to front: shadow, wells (the
// dark inside of the wheel arches), wheelR, wheelF (turning at the hub), exhaust, the body (named as
// the drawing; it carries every other part, so moving it moves the car on its wheels: `ride` lowers
// or lifts it), decal, wear, glass, skirt, flares, bumperR, bumperF, hood, roof, spoiler.
// A slot whose kit is `none` is drawn hidden with its first option, for the game to show.
// Pure: shapes only, rendered by src/art/shapes.js.

import { StudioError } from '../shared/errors.js';
import { colorOf, darken, lighten } from './style.js';

const r2 = v => Math.round(v * 100) / 100;

/**
 * The bodies, measured from real cars (cm): length, wheel diameter, rear and front overhang, sill
 * height, and the side profile from the rear bottom round the roof to the front bottom, each point
 * [x from the rear, y up, corner radius]. glass is the side window outline, pillars the posts that
 * split it; doors the door shut lines [x top, y top, x bottom, y bottom]; handles x; belt the window
 * line; bumper the bumper's top; lightsF and lightsR the lamps; deck where a spoiler stands
 * ([x, y, 'trunk' | 'roof']); roof [from, to, y]; stock the kit it leaves the factory with.
 * A rear door ending over the rear arch is [x, y, 'arch']: its shut line runs round the arch.
 * popups, when present, are pop-up headlights shown raised: { pod: the painted pod on the hood, lamp: its lit face }.
 */
export const VEHICLE_BODIES = Object.freeze({
  sedan: { note: 'Four-door saloon with a trunk.', L: 460, D: 66, oR: 95, oF: 95, sill: 24,
    shell: [[8, 24, 4], [0, 44, 8], [2, 88, 10], [96, 97, 14], [160, 140, 34], [262, 145, 30], [322, 101, 14], [432, 90, 22], [460, 68, 12], [458, 24, 4]],
    glass: [[106, 100, 4], [162, 134, 24], [258, 139, 18], [312, 103, 4]], pillars: [[212, 7]],
    doors: [[316, 101, 318, 30], [214, 99, 214, 28], [122, 99, 'arch']], handles: [292, 190], belt: 99, bumper: 50,
    lightsF: [[428, 86], [450, 82], [458, 70], [432, 72]], lightsR: [[1, 84], [24, 86], [24, 72], [1, 70]], deck: [22, 89, 'trunk'], roof: [175, 250, 143] },
  hatch: { note: 'Small five-door hatchback.', L: 420, D: 62, oR: 72, oF: 88, sill: 22,
    shell: [[8, 22, 4], [0, 44, 8], [6, 96, 8], [44, 136, 18], [100, 145, 26], [214, 146, 30], [290, 100, 14], [396, 86, 22], [420, 64, 12], [418, 22, 4]],
    glass: [[52, 101, 4], [66, 128, 10], [210, 140, 18], [282, 103, 4]], pillars: [[94, 12], [176, 7]],
    doors: [[286, 100, 288, 28], [178, 100, 178, 26], [98, 100, 'arch']], handles: [260, 156], belt: 100, bumper: 48,
    lightsF: [[386, 83], [408, 79], [417, 68], [390, 70]], lightsR: [[4, 94], [20, 97], [18, 78], [3, 78]], deck: [36, 140, 'roof'], roof: [96, 200, 146] },
  coupe: { note: 'Low two-door coupe.', L: 450, D: 66, oR: 95, oF: 95, sill: 22,
    shell: [[8, 22, 4], [0, 44, 8], [3, 86, 10], [80, 94, 16], [168, 130, 38], [252, 134, 28], [314, 96, 14], [428, 84, 24], [450, 62, 12], [448, 22, 4]],
    glass: [[96, 97, 4], [170, 125, 24], [248, 128, 16], [306, 98, 4]], pillars: [[150, 8]],
    doors: [[310, 96, 312, 28], [174, 95, 180, 28]], handles: [196], belt: 95, bumper: 46,
    lightsF: [[420, 80], [442, 76], [449, 66], [424, 68]], lightsR: [[1, 80], [22, 83], [22, 70], [1, 68]], deck: [20, 87, 'trunk'], roof: [182, 240, 133] },
  suv: { note: 'Tall five-door SUV with plastic cladding.', cladding: true, L: 470, D: 74, oR: 100, oF: 90, sill: 34,
    shell: [[8, 34, 5], [0, 58, 8], [4, 118, 10], [14, 166, 16], [60, 175, 24], [300, 175, 32], [346, 121, 14], [446, 108, 18], [470, 82, 12], [466, 34, 5]],
    glass: [[22, 124, 4], [26, 160, 10], [296, 168, 18], [338, 123, 4]], pillars: [[96, 9], [214, 8]],
    doors: [[342, 121, 344, 36], [216, 122, 216, 34], [132, 122, 'arch']], handles: [314, 196], belt: 122, bumper: 64,
    lightsF: [[436, 106], [460, 101], [468, 88], [440, 92]], lightsR: [[3, 116], [16, 116], [16, 92], [2, 92]], deck: [26, 172, 'roof'], roof: [70, 292, 175] },
  pickup: { note: 'Pickup truck: a cab and an open bed.', cladding: true, L: 530, D: 78, oR: 120, oF: 95, sill: 40,
    shell: [[8, 40, 5], [0, 62, 6], [2, 112, 4], [182, 112, 2], [188, 116, 2], [192, 168, 12], [206, 180, 12], [282, 180, 24], [326, 124, 14], [500, 112, 18], [530, 86, 12], [526, 40, 5]],
    glass: [[200, 128, 4], [202, 170, 10], [278, 173, 16], [318, 126, 4]], pillars: [],
    doors: [[322, 124, 324, 42], [196, 124, 196, 42], [12, 110, 12, 46]], handles: [226], belt: 124, bumper: 66,
    lightsF: [[492, 108], [520, 102], [528, 92], [494, 94]], lightsR: [[2, 106], [12, 106], [12, 82], [2, 82]], deck: [34, 112, 'trunk'], roof: [210, 272, 180] },
  van: { note: 'Panel van with a sliding door.', L: 500, D: 66, oR: 100, oF: 80, sill: 30,
    shell: [[8, 30, 5], [0, 54, 8], [2, 186, 14], [22, 200, 18], [360, 200, 34], [426, 121, 16], [480, 104, 18], [500, 78, 12], [496, 30, 5]],
    glass: [[300, 126, 4], [300, 188, 8], [352, 189, 18], [416, 125, 4]], pillars: [],
    doors: [[414, 122, 412, 80], [294, 196, 294, 32], [200, 196, 200, 32]], handles: [384, 280], belt: 124, bumper: 54,
    lightsF: [[470, 102], [492, 98], [498, 86], [472, 88]], lightsR: [[2, 120], [12, 120], [12, 90], [2, 90]], deck: [30, 197, 'roof'], roof: [60, 340, 200] },
  wagon: { note: 'Estate car: a sedan with a long roof.', L: 480, D: 66, oR: 100, oF: 95, sill: 24,
    shell: [[8, 24, 4], [0, 46, 8], [3, 102, 8], [12, 140, 10], [50, 148, 18], [268, 148, 28], [326, 102, 14], [456, 90, 22], [480, 68, 12], [478, 24, 4]],
    glass: [[20, 104, 4], [24, 138, 8], [264, 141, 16], [318, 104, 4]], pillars: [[96, 9], [218, 7]],
    doors: [[322, 102, 324, 28], [220, 102, 220, 26], [134, 102, 'arch']], handles: [296, 196], belt: 102, bumper: 50,
    lightsF: [[452, 86], [472, 82], [479, 70], [456, 72]], lightsR: [[3, 100], [16, 100], [16, 78], [2, 78]], deck: [30, 146, 'roof'], roof: [60, 250, 148] },
  classic: { note: 'Old saloon (1960s-70s): long flat hood and trunk, upright cabin, chrome bumpers.', L: 500, D: 68, oR: 110, oF: 100, sill: 26,
    shell: [[8, 26, 3], [0, 46, 4], [2, 92, 4], [110, 96, 6], [162, 136, 14], [290, 140, 14], [332, 100, 6], [480, 94, 8], [500, 78, 6], [498, 26, 3]],
    glass: [[120, 99, 2], [166, 131, 8], [286, 135, 8], [324, 101, 2]], pillars: [[214, 6]],
    doors: [[328, 100, 330, 30], [216, 99, 216, 28], [134, 99, 'arch']], handles: [302, 196], belt: 99, bumper: 44,
    lightsF: [[486, 91], [498, 89], [499, 76], [488, 76]], lightsR: [[1, 88], [14, 90], [14, 72], [1, 72]], deck: [30, 94, 'trunk'], roof: [180, 280, 139],
    stock: { bumperF: 'chrome', bumperR: 'chrome', rims: 'whitewall' } },
  muscle: { note: 'Old muscle coupe: long hood, fastback roof.', L: 480, D: 70, oR: 100, oF: 100, sill: 24,
    shell: [[8, 24, 3], [0, 46, 5], [2, 90, 6], [110, 94, 10], [178, 130, 24], [262, 133, 16], [316, 98, 8], [462, 92, 10], [480, 72, 6], [478, 24, 3]],
    glass: [[122, 97, 2], [182, 125, 14], [258, 127, 10], [308, 99, 2]], pillars: [[196, 6]],
    doors: [[312, 98, 314, 28], [200, 96, 204, 26]], handles: [222], belt: 96, bumper: 44,
    lightsF: [[466, 89], [478, 87], [479, 76], [468, 76]], lightsR: [[1, 86], [16, 88], [16, 74], [1, 74]], deck: [24, 91, 'trunk'], roof: [190, 250, 132],
    stock: { bumperF: 'chrome', bumperR: 'chrome', rims: 'steel' } },
  gt: { note: 'Low, wide race coupe (GT).', L: 455, D: 68, oR: 100, oF: 90, sill: 14,
    shell: [[8, 14, 4], [0, 40, 8], [2, 82, 8], [100, 90, 14], [178, 118, 36], [250, 121, 24], [306, 86, 14], [425, 70, 24], [455, 44, 10], [452, 14, 4]],
    glass: [[114, 92, 4], [180, 114, 20], [246, 116, 14], [298, 88, 4]], pillars: [[164, 9]],
    doors: [[300, 87, 302, 20], [176, 92, 180, 20]], handles: [206], belt: 90, bumper: 36,
    lightsF: [[430, 68], [450, 58], [454, 48], [432, 54]], lightsR: [[1, 78], [20, 80], [20, 68], [1, 66]], deck: [24, 83, 'trunk'], roof: [186, 240, 120],
    stock: { bumperF: 'race', bumperR: 'race', rims: 'deep', skirt: 'race' } },
  boxy: { note: '1970s family saloon: square, upright, flat panels, square lamps, chrome bumpers.', L: 420, D: 60, oR: 88, oF: 78, sill: 24,
    shell: [[8, 24, 2], [0, 40, 3], [2, 86, 3], [88, 90, 4], [130, 132, 8], [262, 134, 8], [300, 92, 4], [400, 88, 4], [418, 86, 3], [420, 70, 3], [418, 24, 2]],
    glass: [[96, 93, 2], [134, 127, 4], [258, 129, 4], [292, 94, 2]], pillars: [[196, 6]],
    doors: [[296, 92, 298, 28], [198, 91, 198, 26], [112, 91, 'arch']], handles: [272, 176], belt: 91, bumper: 44,
    lightsF: [[404, 84], [416, 83], [417, 73], [404, 73]], lightsR: [[1, 82], [14, 84], [14, 70], [1, 70]], deck: [20, 88, 'trunk'], roof: [150, 250, 133],
    stock: { bumperF: 'chrome', bumperR: 'chrome', rims: 'hubcap' } },
  pony: { note: '1960s fastback muscle car: long hood, short deck, roof sloping down to the tail.', L: 465, D: 70, oR: 85, oF: 105, sill: 24,
    shell: [[8, 24, 3], [0, 46, 5], [2, 92, 6], [50, 98, 10], [176, 128, 22], [236, 130, 16], [300, 97, 8], [446, 92, 8], [462, 90, 6], [465, 74, 4], [463, 24, 3]],
    glass: [[120, 99, 2], [178, 123, 12], [232, 125, 10], [292, 98, 2]], pillars: [[196, 6]],
    doors: [[296, 97, 298, 28], [198, 95, 202, 26]], handles: [220], belt: 96, bumper: 44,
    lightsF: [[448, 89], [458, 88], [460, 77], [448, 77]], lightsR: [[1, 88], [16, 90], [16, 76], [1, 76]], deck: [22, 93, 'trunk'], roof: [184, 232, 129],
    stock: { bumperF: 'chrome', bumperR: 'chrome', rims: 'steel' } },
  wedge: { note: '1980s wedge sports coupe with pop-up headlights (shown raised).', L: 430, D: 62, oR: 90, oF: 95, sill: 20,
    shell: [[8, 20, 3], [0, 40, 5], [2, 88, 6], [84, 96, 10], [160, 124, 22], [238, 126, 16], [292, 90, 8], [420, 66, 6], [430, 50, 4], [428, 20, 3]],
    glass: [[94, 98, 2], [164, 119, 14], [234, 121, 10], [286, 92, 2]], pillars: [[150, 6]],
    doors: [[288, 91, 290, 24], [170, 96, 176, 24]], handles: [190], belt: 94, bumper: 42,
    lightsF: [[414, 58], [427, 54], [428, 48], [416, 50]], lightsR: [[1, 84], [18, 86], [18, 74], [1, 72]], deck: [20, 89, 'trunk'], roof: [170, 230, 125],
    popups: { pod: [[366, 77], [398, 71], [398, 81], [370, 86]], lamp: [[394, 72], [398, 71], [398, 81], [394, 82]] } },
  tuner: { note: '1980s-90s rear-drive sports coupe: long hood, short deck, low, wide flares.', L: 445, D: 64, oR: 85, oF: 90, sill: 18,
    shell: [[8, 18, 3], [0, 38, 5], [2, 84, 6], [70, 92, 10], [150, 122, 24], [226, 124, 16], [284, 90, 8], [420, 76, 8], [445, 58, 6], [443, 18, 3]],
    glass: [[84, 95, 2], [154, 117, 14], [222, 119, 10], [276, 92, 2]], pillars: [[140, 6]],
    doors: [[280, 90, 282, 22], [160, 92, 164, 22]], handles: [182], belt: 92, bumper: 40,
    lightsF: [[404, 75], [426, 71], [430, 63], [406, 66]], lightsR: [[1, 80], [20, 82], [20, 70], [1, 68]], deck: [18, 85, 'trunk'], roof: [160, 220, 123],
    stock: { flares: 'wide' } },
  cruiser: { note: '1960s long, low hardtop with chrome trim: a lowrider feel.', L: 540, D: 66, oR: 120, oF: 105, sill: 18,
    shell: [[8, 18, 3], [0, 36, 4], [2, 80, 4], [130, 84, 6], [190, 118, 14], [318, 121, 14], [362, 86, 6], [520, 80, 6], [536, 78, 4], [540, 64, 4], [538, 18, 3]],
    glass: [[140, 87, 2], [194, 114, 8], [314, 116, 8], [354, 88, 2]], pillars: [],
    doors: [[358, 86, 360, 22], [252, 85, 252, 22], [150, 85, 'arch']], handles: [332, 226], belt: 85, bumper: 40,
    lightsF: [[522, 77], [535, 76], [537, 66], [522, 66]], lightsR: [[1, 76], [18, 78], [18, 66], [1, 64]], deck: [24, 81, 'trunk'], roof: [210, 310, 120],
    stock: { bumperF: 'chrome', bumperR: 'chrome', rims: 'wire', decal: 'pinstripe' } },
});

/** The kit slots and the options of each; the first option of a slot is its stock part. */
export const VEHICLE_KITS = Object.freeze({
  bumperF: ['stock', 'sport', 'race', 'offroad', 'chrome'],
  bumperR: ['stock', 'sport', 'race', 'offroad', 'chrome'],
  skirt: ['sport', 'race'],
  flares: ['bolt', 'wide'],
  hood: ['scoop', 'bulge', 'blower'],
  spoiler: ['lip', 'wing', 'gt'],
  roof: ['rack', 'lightbar', 'box'],
  decal: ['stripes', 'number', 'twotone', 'pinstripe'],
  exhaust: ['stock', 'twin', 'race'],
  rims: ['hubcap', 'steel', 'sport', 'mesh', 'deep', 'offroad', 'whitewall', 'wire'],
  glass: ['clear', 'dark'],
  wear: ['rust', 'primer', 'dirt'],
});
/** Slots worn unless the kit says `none`: the rest are drawn hidden until chosen. */
const STOCK = Object.freeze({ bumperF: 'stock', bumperR: 'stock', exhaust: 'stock', rims: 'sport', glass: 'clear' });

// ---- geometry, in car coordinates: x from the rear, y up from the ground ----

/** A closed outline with rounded corners ([x, y, r] points) as a dense list of points. */
function rounded(points) {
  const out = [], n = points.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0] = points[i], p = points[(i + n - 1) % n], q = points[(i + 1) % n];
    if (!(r > 0)) { out.push([x, y]); continue; }
    const toward = (a, d) => { const dx = a[0] - x, dy = a[1] - y, l = Math.hypot(dx, dy) || 1, t = Math.min(d, l / 2); return [x + dx / l * t, y + dy / l * t]; };
    const a = toward(p, r), b = toward(q, r);
    for (let s = 0; s <= 6; s++) {
      const t = s / 6, u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * x + t * t * b[0], u * u * a[1] + 2 * u * t * y + t * t * b[1]]);
    }
  }
  return out;
}

/** Points on a circle from angle a0 to a1 (degrees, counter-clockwise, 0 to the right). */
const arc = (cx, cy, r, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

/** The part of a polygon below (keep 'below') or above a level line (Sutherland-Hodgman). */
function clipY(poly, level, keep = 'below') {
  const inside = p => (keep === 'below' ? p[1] <= level : p[1] >= level);
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) { const t = (level - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, level]); }
  }
  return out;
}

/** The part of a polygon left (keep 'left') or right of an upright line. */
function clipX(poly, at, keep = 'left') {
  return clipY(poly.map(([x, y]) => [y, x]), at, keep === 'left' ? 'below' : 'above').map(([y, x]) => [x, y]);
}

/** Where a level line crosses a polygon: [left, right], or null. */
function spanAt(poly, y) {
  const xs = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
  }
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
}

/** The highest point of a polygon over x. */
function topAt(poly, x) {
  let top = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a[0] <= x) !== (b[0] <= x)) { const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); top = top === null ? y : Math.max(top, y); }
  }
  return top;
}

/** The measured body with its derived landmarks: axles, arches, the full outline with the arches cut in. */
function measure(kind) {
  const b = VEHICLE_BODIES[kind];
  const R = b.D / 2, Ra = R + 5, xr = b.oR, xf = b.L - b.oF;
  // The arch meets the sill where the arch circle crosses it.
  const half = Math.sqrt(Math.max(0, Ra * Ra - (b.sill - R) ** 2)), a0 = Math.asin(Math.max(-1, Math.min(1, (b.sill - R) / Ra))) * 180 / Math.PI;
  const archOver = x => arc(x, R, Ra, 180 - a0, a0, 22);   // from the rear foot of the arch over the top to the front foot
  // The top of the profile, then back along the bottom: front bumper foot, front arch, sill, rear arch.
  const top = rounded(b.shell);
  const iFront = top.length - 1;
  const outline = [...top.slice(0, iFront + 1), [xf + half, b.sill], ...archOver(xf).reverse().slice(1, -1), [xf - half, b.sill], [xr + half, b.sill], ...archOver(xr).reverse().slice(1, -1), [xr - half, b.sill]];
  return { ...b, R, Ra, xr, xf, half, archTop: R + Ra, outline, archOver, roofTop: Math.max(...b.shell.map(p => p[1])) };
}

// ---- parts: shapes in car coordinates, then placed in each part's own box ----

/**
 * A part from items in car coordinates: { poly } (closed), { line } (open), { circle: [x, y, r] },
 * { text, at: [x, y], size }, each with its paint. Every option of a slot gets the same box, so the
 * attachments sit where they were drawn.
 * @param {string} name @param {Record<string, any[]>} options @param {number} L @param {object} [extra]
 * @returns {any}
 */
function place(name, options, L, extra = {}) {
  const lists = Object.values(options);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x, y, pad = 0) => { x0 = Math.min(x0, x - pad); x1 = Math.max(x1, x + pad); y0 = Math.min(y0, y - pad); y1 = Math.max(y1, y + pad); };
  for (const items of lists) for (const it of items) {
    if (it.poly || it.line) for (const [x, y] of it.poly ?? it.line) grow(x, y, 3);
    else if (it.circle) grow(it.circle[0], it.circle[1], it.circle[2] + 3);
    else if (it.ellipse) { grow(it.ellipse[0] - it.ellipse[2], it.ellipse[1] - it.ellipse[3], 8); grow(it.ellipse[0] + it.ellipse[2], it.ellipse[1] + it.ellipse[3], 8); }
    else if (it.text) grow(it.at[0], it.at[1], it.size);
  }
  const W = r2(x1 - x0), H = r2(y1 - y0), lx = x => r2(x - x0), ly = y => r2(y1 - y);
  const shapesOf = items => items.map(({ poly, line, circle, ellipse, text, at, size, ...paint }) => {
    if (poly || line) {
      const pts = poly ?? line;
      const d = `M${pts.map(([x, y]) => `${lx(x)} ${ly(y)}`).join(' L')}${poly ? ' Z' : ''}`;
      const xs = pts.map(p => lx(p[0])), ys = pts.map(p => ly(p[1]));
      const bx = Math.min(...xs), by = Math.min(...ys);
      return { path: d, bbox: [bx, by, Math.max(...xs) - bx, Math.max(...ys) - by], ...(line ? { fill: 'none' } : {}), ...paint };
    }
    if (circle) return { circle: [lx(circle[0]), ly(circle[1]), circle[2]], ...paint };
    if (ellipse) return { ellipse: [lx(ellipse[0]), ly(ellipse[1]), ellipse[2], ellipse[3]], ...paint };
    return { text, at: [lx(at[0]), ly(at[1])], size, ...paint };
  });
  const [first, ...rest] = Object.entries(options);
  return {
    name, box: [W, H], offset: [r2((x0 + x1) / 2 - L / 2), r2((y0 + y1) / 2)],
    shapes: shapesOf(first[1]),
    ...(rest.length ? { states: Object.fromEntries(rest.map(([k, items]) => [k, { box: [W, H], shapes: shapesOf(items) }])) } : {}),
    ...extra,
  };
}

const flat = { stroke: false, shade: false };
const DARK = '#24262c', TRIM = '#2e3138', CHROME = '#d9dee5', LAMP = '#fff2c6', TAIL = '#d8343c', GLASS = '#2b3a52';

/** One wheel: tyre, sidewall, brake, rim in a style, hub. */
function wheelItems(cx, R, rim) {
  const tyre = { circle: [cx, R, R], fill: '#26282d', sw: 'thin' };
  const wall = { circle: [cx, R, R * 0.86], fill: '#31343a', ...flat };
  const rr = rim === 'deep' ? R * 0.72 : rim === 'offroad' || rim === 'whitewall' || rim === 'wire' ? R * 0.56 : R * 0.64;
  /** @type {any[]} */
  const items = [tyre, wall];
  if (rim === 'offroad') {
    // Chunky tread blocks round the tyre.
    for (let i = 0; i < 16; i++) { const a = i * 22.5; const p = arc(cx, R, R + 1.5, a - 5, a + 5, 2), q = arc(cx, R, R - 3, a + 5, a - 5, 2); items.push({ poly: [...p, ...q], fill: '#26282d', ...flat }); }
  }
  items.push({ circle: [cx, R, rr], fill: '#3a3e46', ...flat });
  items.push({ circle: [cx, R, rr * 0.55], fill: '#6c7079', ...flat });   // the brake disc behind the spokes
  const spokes = (n, w, from, to, fill) => {
    for (let i = 0; i < n; i++) {
      const a = 90 + i * 360 / n, ca = Math.cos(a * Math.PI / 180), sa = Math.sin(a * Math.PI / 180), nx = -sa, ny = ca;
      const p = (rad, side) => [cx + ca * rad + nx * side, R + sa * rad + ny * side];
      items.push({ poly: [p(from, -w), p(to, -w * 0.75), p(to, w * 0.75), p(from, w)], fill, ...flat });
    }
  };
  if (rim === 'hubcap') {
    items.push({ circle: [cx, R, rr], fill: '#c8cdd4', sw: 'thin' });
    items.push({ circle: [cx, R, rr * 0.72], fill: '#dfe3e8', ...flat });
    for (let i = 0; i < 8; i++) { const a = i * 45; items.push({ poly: [...arc(cx, R, rr * 0.92, a - 9, a + 9, 3), ...arc(cx, R, rr * 0.76, a + 9, a - 9, 3)], fill: '#9aa0a9', ...flat }); }
  } else if (rim === 'steel') {
    items.push({ circle: [cx, R, rr], fill: '#7d838d', sw: 'thin' });
    items.push({ circle: [cx, R, rr * 0.8], fill: '#8e949e', ...flat });
    for (let i = 0; i < 6; i++) { const a = i * 60 * Math.PI / 180; items.push({ circle: [cx + Math.cos(a) * rr * 0.55, R + Math.sin(a) * rr * 0.55, rr * 0.12], fill: '#3a3e46', ...flat }); }
  } else if (rim === 'sport') {
    spokes(5, rr * 0.13, rr * 0.25, rr * 0.92, '#d4d8de');
    items.push({ circle: [cx, R, rr * 0.96], fill: 'none', stroke: '#c3c8cf', sw: rr * 0.1, shade: false });
  } else if (rim === 'mesh') {
    spokes(10, rr * 0.05, rr * 0.2, rr * 0.92, '#cfd4da');
    for (let i = 0; i < 10; i++) { const a = 90 + i * 36 + 18; const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); items.push({ line: [[cx + c * rr * 0.3, R + s * rr * 0.3], [cx + Math.cos((a + 36) * Math.PI / 180) * rr * 0.9, R + Math.sin((a + 36) * Math.PI / 180) * rr * 0.9]], stroke: '#b9bec5', sw: rr * 0.05, shade: false }); }
    items.push({ circle: [cx, R, rr * 0.96], fill: 'none', stroke: '#e0e4e9', sw: rr * 0.08, shade: false });
  } else if (rim === 'deep') {
    items.push({ circle: [cx, R, rr], fill: '#e6e9ee', sw: 'thin' });       // the polished lip
    items.push({ circle: [cx, R, rr * 0.74], fill: '#3a3e46', ...flat });
    spokes(6, rr * 0.09, rr * 0.2, rr * 0.74, '#c7ccd3');
  } else if (rim === 'whitewall') {
    items.push({ circle: [cx, R, R * 0.8], fill: '#f1efe8', ...flat });
    items.push({ circle: [cx, R, R * 0.68], fill: '#31343a', ...flat });
    items.push({ circle: [cx, R, rr * 0.92], fill: CHROME, sw: 'thin' });
    items.push({ circle: [cx, R, rr * 0.62], fill: '#eef1f4', ...flat });
    items.push({ circle: [cx, R, rr * 0.3], fill: '#b9bec6', ...flat });
  } else if (rim === 'wire') {
    // Wire spokes on a whitewall tyre: laced spokes from the hub to the rim, a chrome ring, a two-eared spinner.
    items.push({ circle: [cx, R, R * 0.8], fill: '#f1efe8', ...flat });
    items.push({ circle: [cx, R, R * 0.68], fill: '#31343a', ...flat });
    items.push({ circle: [cx, R, rr], fill: '#2f3238', sw: 'thin' });
    for (let i = 0; i < 24; i++) {
      const a = i * 15, b = a + (i % 2 ? 24 : -24);
      const at = (d, rad) => [cx + Math.cos(d * Math.PI / 180) * rad, R + Math.sin(d * Math.PI / 180) * rad];
      items.push({ line: [at(a, rr * 0.2), at(b, rr * 0.9)], stroke: '#e3e7ec', sw: rr * 0.03, shade: false });
    }
    items.push({ circle: [cx, R, rr * 0.94], fill: 'none', stroke: CHROME, sw: rr * 0.1, shade: false });
    items.push({ circle: [cx, R, rr * 0.24], fill: CHROME, sw: 'thin' });
    items.push({ poly: [[cx - rr * 0.42, R - rr * 0.06], [cx + rr * 0.42, R - rr * 0.06], [cx + rr * 0.42, R + rr * 0.06], [cx - rr * 0.42, R + rr * 0.06]], fill: '#c7ccd3', ...flat });
  } else if (rim === 'offroad') {
    items.push({ circle: [cx, R, rr], fill: '#6a6f79', sw: 'thin' });
    spokes(6, rr * 0.18, rr * 0.22, rr * 0.82, '#8a8f99');
    for (let i = 0; i < 12; i++) { const a = i * 30 * Math.PI / 180; items.push({ circle: [cx + Math.cos(a) * rr * 0.9, R + Math.sin(a) * rr * 0.9, rr * 0.05], fill: '#c0c4cb', ...flat }); }
  }
  items.push({ circle: [cx, R, rr * 0.16], fill: '#aeb3bb', ...flat });
  return items;
}

/**
 * The parts of a vehicle.
 * @param {object} c  { body, color, kit: { slot: option | 'none' }, ride, accent, number, parent }
 * @param {object} style  a validated style guide
 * @param {string} name  the drawing's name: the body part
 */
export function vehicleParts(c, style, name) {
  const kind = c.body ?? 'sedan';
  if (!VEHICLE_BODIES[kind]) throw new StudioError('bad-argument', `vehicle body "${kind}" is not one of ${Object.keys(VEHICLE_BODIES).join(', ')}.`, { body: kind });
  const kit = { ...STOCK, ...(VEHICLE_BODIES[kind].stock ?? {}), ...(c.kit && typeof c.kit === 'object' ? c.kit : {}) };
  for (const [slot, option] of Object.entries(kit)) {
    if (!VEHICLE_KITS[slot]) throw new StudioError('bad-argument', `vehicle kit slot "${slot}" is not one of ${Object.keys(VEHICLE_KITS).join(', ')}.`, { slot });
    if (option !== 'none' && !VEHICLE_KITS[slot].includes(option)) throw new StudioError('bad-argument', `vehicle kit ${slot}: "${option}" is not one of none, ${VEHICLE_KITS[slot].join(', ')}.`, { slot, option });
  }
  const m = measure(kind);
  const { L, R, Ra, xr, xf, sill, belt, outline } = m;
  const paint = colorOf(style, c.color ?? 'primary');
  const accent = colorOf(style, c.accent ?? '#f4f4f2');
  const deep = darken(paint, 0.22), gap = darken(paint, 0.38), light = lighten(paint, 0.22);
  const ride = Number.isFinite(c.ride) ? Math.max(-R * 0.4, Math.min(R * 0.5, c.ride)) : 0;
  const archAt = (x, y, side) => x + side * Math.sqrt(Math.max(0, Ra * Ra - (y - R) ** 2));   // the arch's edge at height y
  const parts = [];
  // A slot: its options drawn alike; the chosen one shows, `none` hides the slot.
  const slot = (key, slotName, draw, extra = {}) => {
    const chosen = kit[key] ?? 'none';
    const order = chosen === 'none' ? VEHICLE_KITS[key] : [chosen, ...VEHICLE_KITS[key].filter(o => o !== chosen)];
    const p = place(slotName, Object.fromEntries(order.map(o => [o, draw(o)])), L, { parent: name, ...extra });
    if (chosen === 'none') p.hidden = true;
    parts.push(p);
  };

  // Ground shadow and the dark wheel wells, behind the wheels.
  parts.push(place(`${name}_shadow`, { base: [{ ellipse: [L / 2, 0, L * 0.47, 5], fill: '#000000', opacity: 0.28, blur: 3, ...flat }] }, L));
  const well = x => clipY([...arc(x, R, Ra, 0, 360, 32)], sill + 1, 'above');
  parts.push(place(`${name}_wells`, { base: [{ poly: well(xr), fill: '#16171b', ...flat }, { poly: well(xf), fill: '#16171b', ...flat }] }, L, { parent: name }));

  // Both wheels, every rim an attachment of the wheel's slot.
  for (const [w, x] of [['wheelR', xr], ['wheelF', xf]]) {
    const chosen = kit.rims === 'none' ? 'sport' : kit.rims;
    const order = [chosen, ...VEHICLE_KITS.rims.filter(o => o !== chosen)];
    parts.push(place(`${name}_${w}`, Object.fromEntries(order.map(o => [o, wheelItems(x, R, o)])), L, { parent: c.parent }));
  }

  // Exhaust tip under the rear bumper.
  slot('exhaust', `${name}_exhaust`, o => {
    const y = sill + 2;
    // Twin tips side by side across the car: in side view the far one peeks out behind the near one
    // (two tips stacked one above the other read as a glyph, not as exhausts).
    if (o === 'twin') return [{ poly: rounded([[-3, y - 1, 2], [16, y - 1, 0], [16, y + 6, 0], [-3, y + 6, 2]]), fill: '#8f959e', sw: 'thin' }, { ellipse: [-2.5, y + 2.5, 1.5, 3], fill: DARK, ...flat },
      { poly: rounded([[-7, y - 4, 2.5], [16, y - 4, 0], [16, y + 3, 0], [-7, y + 3, 2.5]]), fill: CHROME, sw: 'thin' }, { ellipse: [-6.3, y - 0.5, 1.8, 3.2], fill: DARK, ...flat }];
    if (o === 'race') return [{ poly: rounded([[-12, y - 6, 3], [18, y - 2, 0], [18, y + 6, 0], [-12, y + 8, 3]]), fill: '#9da3ad', sw: 'thin' }, { ellipse: [-11, y + 1, 2.5, 7], fill: DARK, ...flat }];
    return [{ poly: rounded([[-3, y - 2, 2], [14, y - 2, 0], [14, y + 3, 0], [-3, y + 3, 2]]), fill: '#7e848e', sw: 'thin' }];
  });

  // A door's shut line; a rear door that ends over the rear arch ([x, y, 'arch']) runs down to the
  // arch and round it to the sill.
  const doorLine = ([x0, y0, x1, y1]) => {
    if (x1 !== 'arch') return [[x0, y0], [x1, y1]];
    const lip = Ra + 4;
    const a = Math.acos(Math.max(-1, Math.min(1, (x0 - xr) / lip))) * 180 / Math.PI, top = R + lip * Math.sin(a * Math.PI / 180);
    return [[x0, y0], [x0, top], ...arc(xr, R, lip, a, Math.asin(Math.max(-1, Math.min(1, (sill - R) / lip))) * 180 / Math.PI, 10)];
  };
  // The body shell: paint, a darker lower band, a lit shoulder line, shut lines, handles, lamps, mirror.
  const band = clipY(outline, sill + (belt - sill) * 0.28, 'below');
  const charY = m.archTop + (belt - m.archTop) * 0.45, cs = spanAt(outline, charY);
  /** @type {any[]} */
  const body = [
    { poly: outline, fill: paint, sw: 'regular' },
    { poly: band, fill: m.cladding ? '#3b3e45' : deep, ...flat },
    { poly: clipY(clipY(outline, belt - 5, 'below'), belt - 15, 'above'), fill: lighten(paint, 0.16), opacity: 0.55, ...flat },
    ...(cs ? [{ line: [[cs[0] + 6, charY], [cs[1] - 8, charY + 2]], stroke: light, sw: 1.6, shade: false }] : []),
    ...m.doors.map(door => ({ line: doorLine(door), stroke: gap, sw: 1.1, shade: false })),
    // The arch lips: a darker edge just outside each wheel arch.
    ...[xr, xf].map(x => ({ line: clipY(arc(x, R, Ra + 1.5, 180, 0, 24), sill + 2, 'above').slice(0, -1), stroke: deep, sw: 1.4, shade: false })),
    ...m.handles.map(x => ({ poly: rounded([[x - 9, charY + 6, 2], [x + 9, charY + 6, 2], [x + 9, charY + 10, 2], [x - 9, charY + 10, 2]]), fill: darken(paint, 0.3), ...flat })),
    { poly: rounded(m.lightsF.map(p => [...p, 3])), fill: LAMP, stroke: darken(paint, 0.45), sw: 0.9 },
    { poly: rounded(m.lightsR.map(p => [...p, 2])), fill: TAIL, stroke: darken(paint, 0.45), sw: 0.9 },
    ...(m.popups ? [
      { poly: rounded(m.popups.pod.map(p => [...p, 2])), fill: paint, stroke: darken(paint, 0.45), sw: 0.9 },
      { poly: m.popups.lamp, fill: LAMP, stroke: darken(paint, 0.45), sw: 0.7 },
    ] : []),
  ];
  // The side mirror at the foot of the windscreen.
  const cowl = m.glass[m.glass.length - 1];
  body.push({ poly: rounded([[cowl[0] - 16, cowl[1] + 2, 3], [cowl[0] - 2, cowl[1] + 2, 2], [cowl[0] - 4, cowl[1] + 11, 3], [cowl[0] - 18, cowl[1] + 10, 3]]), fill: paint, sw: 'thin' });
  parts.push({ ...place(name, { base: body }, L), parent: c.parent, owner: true });

  // Decals on the body side.
  slot('decal', `${name}_decal`, o => {
    if (o === 'twotone') {
      const between = poly => clipX(clipX(poly, archAt(xr, sill, -1) - 2, 'right'), archAt(xf, sill, 1) + 2, 'left');
      return [{ poly: between(clipY(outline, charY - 2, 'below')), fill: accent, ...flat }, { poly: between(clipY(outline, sill + (belt - sill) * 0.28, 'below')), fill: darken(accent, 0.22), ...flat }];
    }
    if (o === 'number') {
      const x = (m.doors[0][0] + m.doors[1][0]) / 2, y = (m.archTop + belt) / 2 - 4, r = Math.min(18, (belt - m.archTop) * 0.55 + 6);
      return [{ circle: [x, y, r], fill: accent, ...flat }, { text: String(c.number ?? 27).slice(0, 3), at: [x, y - r * 0.42], size: r * 1.05, color: '#1d2233', outline: false }];
    }
    const yA = m.archTop + 3, yB = Math.min(belt - 6, yA + (o === 'pinstripe' ? 3 : 10));
    const sa = spanAt(outline, yA), sb = spanAt(outline, yB);
    if (!sa || !sb) return [{ circle: [L / 2, belt - 10, 1], fill: accent, ...flat }];
    const stripe = (a, b) => [[Math.max(sa[0], sb[0]) + 4, a], [Math.min(sa[1], sb[1]) - 6, a], [Math.min(sa[1], sb[1]) - 10, b], [Math.max(sa[0], sb[0]) + 4, b]];
    if (o === 'pinstripe') return [{ poly: stripe(yA, yB), fill: accent, ...flat }];
    const mid = (yA + yB) / 2;
    return [{ poly: stripe(yA, mid - 1.2), fill: accent, ...flat }, { poly: stripe(mid + 1.2, yB), fill: accent, ...flat }];
  });

  // Wear, for a used car: rust round the arches and sills, a front wing in grey primer, or road dirt.
  slot('wear', `${name}_wear`, o => {
    if (o === 'primer') {
      const front = m.doors[0][0] + 1;
      return [{ poly: clipX(clipX(clipY(outline, belt - 1, 'below'), front, 'right'), archAt(xf, sill, 1) + 2, 'left'), fill: '#9aa0a3', ...flat },
        { poly: clipX(clipX(clipY(outline, sill + (belt - sill) * 0.28, 'below'), front, 'right'), archAt(xf, sill, 1) + 2, 'left'), fill: '#7f8588', ...flat }];
    }
    if (o === 'dirt') {
      const low = clipY(outline, sill + 14, 'below');
      const splash = x => clipY(arc(x, R, Ra + 9, 160, 20, 16).concat(arc(x, R, Ra + 1, 20, 160, 16)), sill, 'above');
      return [{ poly: low, fill: '#6b5236', opacity: 0.55, ...flat }, { poly: splash(xr), fill: '#6b5236', opacity: 0.45, ...flat }, { poly: splash(xf), fill: '#6b5236', opacity: 0.45, ...flat }];
    }
    // Rust: blotches by the arch lips and along the sill, each a rough round patch.
    const blob = (x, y, r, k) => Array.from({ length: 10 }, (_, i) => { const a = i * 36 * Math.PI / 180, q = r * (0.7 + 0.3 * Math.abs(Math.sin(i * 1.7 + k))); return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7]; });
    const mid = (xr + xf) / 2, low = sill + 6;
    const spots = [[archAt(xr, low, 1) + 10, low + 2, 11], [archAt(xr, low, -1) - 8, low + 3, 8], [archAt(xf, low, -1) - 10, low + 2, 10], [archAt(xf, low, 1) + 9, low + 4, 8],
      [mid, low, 12], [mid - (xf - xr) * 0.22, low - 1, 8], [mid + (xf - xr) * 0.2, low + 1, 7], [xr - Ra * 0.5, m.archTop + 2, 8], [xr + Ra * 0.55, m.archTop + 1, 7], [xf + Ra * 0.5, m.archTop + 3, 7]];
    return spots.flatMap(([x, y, r], k) => [{ poly: blob(x, y, r, k), fill: '#8a4a26', ...flat }, { poly: blob(x + 1, y + 1, r * 0.55, k + 2), fill: '#b5652f', ...flat }]);
  });

  // Glass: the side windows with the posts between them and two streaks of reflected light.
  slot('glass', `${name}_glass`, o => {
    const g = rounded(m.glass);
    const fill = o === 'dark' ? '#15181f' : GLASS;
    /** @type {any[]} */
    const items = [{ poly: g, fill, stroke: darken(paint, 0.35), sw: 1 }];
    const gx0 = Math.min(...g.map(p => p[0])), gx1 = Math.max(...g.map(p => p[0]));
    for (const [f, w] of [[0.38, 0.07], [0.5, 0.03]]) {
      const x = gx0 + (gx1 - gx0) * f, top = topAt(g, x + 14) ?? belt + 20;
      items.push({ poly: [[x, belt + 2], [x + (gx1 - gx0) * w, belt + 2], [x + (gx1 - gx0) * w + 14, top - 2], [x + 14, top - 2]], fill: '#ffffff', opacity: o === 'dark' ? 0.12 : 0.22, ...flat });
    }
    for (const [x, w] of m.pillars) items.push({ poly: [[x - w / 2, belt], [x + w / 2, belt], [x + w / 2 + 2, (topAt(g, x + w / 2 + 2) ?? belt + 30) - 0.5], [x - w / 2 + 2, (topAt(g, x - w / 2 + 2) ?? belt + 30) - 0.5]], fill: TRIM, ...flat });
    return items;
  });

  // Side skirt along the sill, between the arches.
  slot('skirt', `${name}_skirt`, o => {
    const a = archAt(xr, sill, 1) + 1, b = archAt(xf, sill, -1) - 1, low = o === 'race' ? 9 : 5, h = o === 'race' ? 9 : 10;
    /** @type {any[]} */
    const items = [{ poly: rounded([[a, sill - low, 2], [b, sill - low, 2], [b, sill + h, 1], [a, sill + h, 1]]), fill: o === 'race' ? TRIM : paint, sw: 'thin' }];
    if (o === 'race') items.push({ line: [[a + 6, sill - low + 3], [b - 6, sill - low + 3]], stroke: '#4a4e57', sw: 1, shade: false });
    else items.push({ line: [[a + 4, sill + h - 3], [b - 4, sill + h - 3]], stroke: light, sw: 1, shade: false });
    return items;
  });

  // Fender flares round both arches.
  slot('flares', `${name}_flares`, o => {
    /** @type {any[]} */
    const items = [];
    for (const x of [xr, xf]) {
      const outer = arc(x, R, Ra + (o === 'wide' ? 9 : 7), 180 - 4, 4, 22), inner = arc(x, R, Ra - 1, 4, 180 - 4, 22);
      items.push({ poly: clipY([...outer, ...inner], sill - 3, 'above'), fill: o === 'wide' ? paint : TRIM, sw: 'thin' });
      if (o === 'bolt') for (let i = 0; i < 6; i++) { const a = (20 + i * 28) * Math.PI / 180; items.push({ circle: [x + Math.cos(a) * (Ra + 3), R + Math.sin(a) * (Ra + 3), 1.4], fill: '#9aa0a9', ...flat }); }
    }
    return items;
  });

  // Rear and front bumpers, wrapped round the arch so they never cover the wheel.
  const bumperTop = m.bumper;
  // The arch's edge from the sill up to the bumper's top, a little outside it.
  const archEdge = (x, side) => Array.from({ length: 6 }, (_, i) => { const y = sill + (bumperTop - sill) * i / 5; return [archAt(x, y, side) + side, y]; });
  slot('bumperR', `${name}_bumperR`, o => {
    const edge = archEdge(xr, -1);   // the bumper's front edge, up the rear of the rear arch
    const down = o === 'stock' ? 0 : o === 'sport' ? 5 : o === 'race' ? 7 : 3, out = o === 'offroad' ? 8 : o === 'race' ? 3 : 1, up = o === 'offroad' ? 6 : 0;
    const fill = o === 'offroad' ? '#4b4f57' : paint;
    /** @type {any[]} */
    const items = [{ poly: rounded([[edge[0][0], sill - down, 0], ...edge.map(p => [...p, 0]), [6, bumperTop + up, 3], [-out, bumperTop + up - 6, 4], [-out, sill - down + 8, 4], [6, sill - down, 3]]), fill, sw: 'thin' }];
    if (o === 'stock') items.push({ poly: rounded([[1, bumperTop - 10, 1], [12, bumperTop - 10, 1], [12, bumperTop - 14, 1], [1, bumperTop - 14, 1]]), fill: '#c23a3a', ...flat }, { line: [[2, sill + 5], [edge[0][0] - 2, sill + 5]], stroke: TRIM, sw: 2.5, shade: false });
    if (o === 'sport' || o === 'race') {
      const fins = o === 'race' ? 4 : 2;
      items.push({ poly: [[-out, sill - down], [edge[0][0] - 4, sill - down], [edge[0][0] - 4, sill - down + 6], [-out, sill - down + 8]], fill: TRIM, ...flat });
      // Diffuser fins stand inside the dark panel, never below it: the car's clearance stays clean.
      for (let i = 0; i < fins; i++) { const x = 3 + i * 8; items.push({ poly: [[x, sill - down + 1], [x + 2, sill - down + 1], [x + 2, sill - down + 6.5], [x, sill - down + 6.5]], fill: '#6b717b', ...flat }); }
    }
    if (o === 'chrome') items.push({ poly: rounded([[-3, sill + 6, 4], [edge[2][0] - 2, sill + 6, 2], [edge[3][0] - 2, sill + 15, 2], [-3, sill + 15, 4]]), fill: CHROME, sw: 'thin' }, { line: [[-1, sill + 12], [edge[2][0] - 6, sill + 12]], stroke: '#ffffff', sw: 1.2, shade: false });
    if (o === 'race') items.push({ poly: [[-out - 2, bumperTop - 12], [-out + 4, bumperTop - 12], [-out + 4, bumperTop - 22], [-out - 2, bumperTop - 22]], fill: '#e23b3b', ...flat });
    if (o === 'offroad') items.push({ poly: rounded([[-out - 10, sill + 4, 2], [8, sill + 4, 0], [8, sill + 9, 0], [-out - 10, sill + 9, 2]]), fill: '#3a3d44', sw: 'thin' }, { circle: [-out - 8, sill + 13, 3], fill: '#9aa0a9', sw: 'thin' });
    return items;
  });
  slot('bumperF', `${name}_bumperF`, o => {
    const edge = archEdge(xf, 1);   // the bumper's rear edge, up the front of the front arch
    const down = o === 'stock' ? 0 : o === 'sport' ? 5 : o === 'race' ? 8 : 2, out = o === 'offroad' ? 10 : o === 'race' ? 4 : o === 'sport' ? 3 : 1, up = o === 'offroad' ? 8 : 0;
    const fill = o === 'offroad' ? '#4b4f57' : paint;
    /** @type {any[]} */
    const items = [{ poly: rounded([[edge[edge.length - 1][0], bumperTop + up, 0], ...edge.slice().reverse().map(p => [...p, 0]), [edge[0][0], sill - down, 0], [L - 6, sill - down, 3], [L + out, sill - down + 9, 4], [L + out, bumperTop + up - 6, 4], [L - 8, bumperTop + up, 3]]), fill, sw: 'thin' }];
    const x0 = edge[0][0];
    if (o === 'chrome') items.push({ poly: rounded([[edge[2][0] + 2, sill + 6, 2], [L + 3, sill + 6, 4], [L + 3, sill + 16, 4], [edge[3][0] + 2, sill + 16, 2]]), fill: CHROME, sw: 'thin' }, { line: [[edge[2][0] + 6, sill + 13], [L + 1, sill + 13]], stroke: '#ffffff', sw: 1.2, shade: false });
    if (o === 'stock') items.push({ poly: rounded([[L - 26, sill + 8, 2], [L - 2, sill + 8, 2], [L - 1, sill + 16, 2], [L - 28, sill + 16, 2]]), fill: TRIM, ...flat });
    if (o === 'sport') items.push({ poly: rounded([[L - 40, sill + 6, 3], [L, sill + 6, 3], [L + 1, sill + 20, 3], [L - 30, sill + 22, 3]]), fill: TRIM, ...flat }, { poly: [[x0 + 2, sill - down], [L + out - 2, sill - down], [L + out + 4, sill - down - 2], [x0 + 4, sill - down - 2]], fill: TRIM, ...flat });
    if (o === 'race') {
      // The splitter ends just past the nose, thick enough to read as a lip (a thin blade far ahead of
      // the bumper read as a stray line).
      items.push({ poly: rounded([[x0 + 2, sill - down - 1, 0], [L + out + 3, sill - down - 1, 1.5], [L + out + 3, sill - down + 4, 1.5], [x0 + 2, sill - down + 4, 0]]), fill: TRIM, ...flat });
      items.push({ poly: rounded([[L - 44, sill, 3], [L + 1, sill, 3], [L + 2, sill + 22, 3], [L - 34, sill + 24, 3]]), fill: TRIM, ...flat });
      items.push({ poly: [[L - 12, bumperTop - 8], [L + out - 1, bumperTop - 11], [L - 10, bumperTop - 14]], fill: TRIM, ...flat });
    }
    if (o === 'offroad') {
      items.push({ poly: rounded([[L - 30, sill - down - 6, 2], [L + out + 4, sill - down - 2, 2], [L + out + 4, sill - down + 2, 2], [L - 30, sill - down - 2, 2]]), fill: '#3a3d44', sw: 'thin' });
      items.push({ line: [[L + out - 4, sill + 6], [L + out + 4, sill + 14], [L + out + 4, bumperTop + up + 14], [L + out - 6, bumperTop + up + 22], [L - 18, bumperTop + up + 22]], stroke: '#3a3d44', sw: 4, shade: false });
      items.push({ circle: [L + out - 2, sill + 6, 3], fill: '#e23b3b', sw: 'thin' });
    }
    return items;
  });

  // Hood: a scoop, a power bulge or a supercharger sticking through.
  slot('hood', `${name}_hood`, o => {
    const sh = m.shell;
    // The hood line: from the windscreen's foot forward to the front.
    const hc = sh.filter(p => p[0] > cowl[0] - 1 && p[0] < L - 10);
    const a = hc[0], b = hc[hc.length - 1];
    const at = t => { const x = a[0] + (b[0] - a[0]) * t; return [x, (topAt(outline, x) ?? a[1]) - 0.5]; };
    const [p0, p1] = [at(0.18), at(0.62)];
    if (o === 'bulge') return [{ poly: rounded([[p0[0] - 20, p0[1] - 2, 0], [p0[0] + 10, p0[1] + 5, 12], [p1[0] - 6, p1[1] + 5, 12], [p1[0] + 24, p1[1] - 2, 0]]), fill: paint, sw: 'thin' }];
    if (o === 'blower') {
      const x = (p0[0] + p1[0]) / 2 - 6, y = (p0[1] + p1[1]) / 2;
      return [{ poly: rounded([[x - 26, y - 3, 2], [x + 26, y - 3, 2], [x + 22, y + 3, 2], [x - 22, y + 3, 2]]), fill: '#5d626c', sw: 'thin' },
        { poly: rounded([[x - 18, y + 2, 2], [x + 18, y + 2, 2], [x + 16, y + 16, 3], [x - 16, y + 16, 3]]), fill: '#b7bcc4', sw: 'thin' },
        { poly: rounded([[x - 12, y + 16, 2], [x + 14, y + 16, 2], [x + 14, y + 32, 4], [x - 12, y + 32, 4]]), fill: CHROME, sw: 'thin' },
        { poly: [[x + 14, y + 22], [x + 18, y + 22], [x + 18, y + 30], [x + 14, y + 30]], fill: DARK, ...flat },
        ...[0, 1, 2].map(i => ({ line: [[x - 14, y + 2 + i * 5], [x + 14, y + 2 + i * 5]], stroke: '#8d939c', sw: 1, shade: false }))];
    }
    return [{ poly: rounded([[p0[0], p0[1] - 2, 0], [p0[0] + 8, p0[1] + 9, 4], [p1[0] - 8, p1[1] + 10, 2], [p1[0], p1[1] + 10, 0], [p1[0] + 4, p1[1] - 2, 0]]), fill: paint, sw: 'thin' },
      { poly: [[p1[0] - 7, p1[1] + 8], [p1[0] - 1, p1[1] + 8], [p1[0] + 1, p1[1] + 1], [p1[0] - 7, p1[1] + 2]], fill: DARK, ...flat }];
  });

  // Roof: rails and bars, a light bar, or a cargo box.
  slot('roof', `${name}_roof`, o => {
    const [r0, r1, ry] = m.roof;
    /** @type {any[]} */
    const items = [{ poly: [[r0 + 4, ry], [r0 + 8, ry + 6], [r1 - 8, ry + 6], [r1 - 4, ry]], fill: TRIM, ...flat },
      { poly: rounded([[r0, ry + 5, 2], [r1, ry + 5, 2], [r1, ry + 9, 2], [r0, ry + 9, 2]]), fill: '#4a4e57', sw: 'thin' }];
    if (o === 'lightbar') {
      const x0 = r1 - 70;
      items.push({ poly: rounded([[x0, ry + 9, 2], [r1 - 2, ry + 9, 2], [r1 - 2, ry + 21, 2], [x0, ry + 21, 2]]), fill: '#2a2d33', sw: 'thin' });
      for (let i = 0; i < 4; i++) items.push({ poly: rounded([[x0 + 4 + i * 16, ry + 12, 2], [x0 + 16 + i * 16, ry + 12, 2], [x0 + 16 + i * 16, ry + 18, 2], [x0 + 4 + i * 16, ry + 18, 2]]), fill: LAMP, ...flat });
    }
    if (o === 'box') items.push({ poly: rounded([[r0 + 6, ry + 9, 4], [r1 - 6, ry + 9, 4], [r1 - 18, ry + 30, 12], [r0 + 22, ry + 30, 12]]), fill: '#34373e', sw: 'thin' }, { line: [[r0 + 12, ry + 17], [r1 - 12, ry + 17]], stroke: '#4c5059', sw: 1, shade: false });
    return items;
  });

  // Spoiler on the trunk lid or at the back of the roof.
  slot('spoiler', `${name}_spoiler`, o => {
    const [dx, dy, on] = m.deck;
    const tail = on === 'roof' ? [dx - 8, dy] : [Math.max(2, dx - 18), dy - 1];
    if (o === 'lip') {
      if (on === 'roof') return [{ poly: rounded([[tail[0] - 10, dy - 2, 2], [tail[0] + 40, dy + 3, 2], [tail[0] + 40, dy + 6, 2], [tail[0] - 12, dy + 6, 3]]), fill: paint, sw: 'thin' }];
      // A ducktail: the trunk lid's last stretch kicked up at its edge.
      const deckY = x => (topAt(outline, x) ?? dy) - 0.8;
      return [{ poly: rounded([[42, deckY(42), 0], [26, deckY(26), 0], [12, deckY(12), 0], [4, deckY(4), 0], [1, deckY(4) + 7, 2], [14, deckY(14) + 4.5, 6], [32, deckY(32) + 1.2, 8]]), fill: paint, sw: 'thin' }];
    }
    const big = o === 'gt', h = big ? 30 : 22, chord = big ? 68 : 56, thick = big ? 10 : 8;
    const cx = dx + (big ? 34 : 26), wx = cx - chord / 2, wy = (topAt(outline, cx) ?? dy) + h;
    /** @type {any[]} */
    const items = [];
    // The stand: a post up from the deck, or a swan neck hanging the GT wing from above.
    const base = (topAt(outline, cx) ?? dy) - 1;
    if (big) items.push({ poly: [[cx + 2, base], [cx + 12, base], [cx + 14, wy + thick + 8], [cx + 2, wy + thick + 8], [cx, wy + thick + 1], [cx + 6, wy + thick + 1]], fill: TRIM, ...flat });
    else items.push({ poly: [[cx - 4, base], [cx + 5, base], [cx + 3, wy + 1], [cx - 4, wy + 1]], fill: TRIM, ...flat });
    // The near end plate (GT), then the wing's profile: round at the front, thin at the back.
    if (big) items.push({ poly: rounded([[wx + chord * 0.45, wy - 5, 3], [wx + chord - 2, wy - 2, 3], [wx + chord - 2, wy + thick + 4, 3], [wx + chord * 0.45, wy + thick + 7, 3]]), fill: deep, sw: 'thin' });
    items.push({ poly: rounded([[wx, wy + thick * 0.15, 1], [wx + chord * 0.12, wy + thick, thick * 0.6], [wx + chord, wy + thick * 0.55, thick / 3], [wx + chord + 1, wy + thick * 0.25, 1], [wx + chord * 0.25, wy, thick / 2]]), fill: paint, sw: 'thin' });    return items;
  });

  // Riding height: the body and everything on it move together, the wheels stay on the ground.
  const onBody = new Set(parts.filter(p => p.parent === name || p.name === name).map(p => p.name));
  for (const p of parts) if (onBody.has(p.name)) p.offset = [p.offset[0], r2(p.offset[1] + ride)];
  return parts;
}
