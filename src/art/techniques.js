// The drawing-technique library: every look, depth trick, form rule and output the studio's
// art director knows, classified one way, as cards an agent reads before drawing. Cards carry
// rules, measured numbers, the studio settings that do it and how to check the result.
//
// Built-in cards live here. What is learned later (from a reference, a critique or a pick
// between variations) is kept per user by core/techniques.js and laid over these with
// `withLearned`, so the library grows without editing the studio.
//
// Isomorphic (layer `art`): data and pure functions only.

/** The classification. Every card belongs to exactly one family. */
export const FAMILIES = {
  look: 'How a drawing is rendered: line, light, colour and finish.',
  depth: '2.5D: flat drawings that read as volume, and layers that turn or move with depth.',
  form: 'Shape, proportion and construction: what reads before any detail does.',
  output: 'Turning a finished drawing into what a game engine or a page needs.',
};

/** How the studio learns a technique; returned with the index so every agent follows it. */
export const LEARNING = [
  'Study before drawing: find one to three references of the thing or the look (the owner\'s files, the project\'s reference/ folder, licensed assets, published breakdowns).',
  'Measure, do not guess: write down 5 to 8 numbers from the reference (proportions, band widths, tone counts, sizes) before drawing.',
  'Turn what you saw into rules a drawing can be checked against ("neck about a third of the face height", "two tones per element").',
  'Draw a test in the studio, look at the critique_art sheet beside the reference at the same scale, and write down what was off.',
  'For a look change, draw three variations and let the owner pick; nothing in use changes its look on its own.',
  'Keep it: style_guide { learn } saves the numbers, rules and lessons on the card with the source, so the next drawing starts from them. A card\'s learned numbers win over the built-in ones.',
];

/**
 * @typedef {{ id: string, family: string, name: string, summary: string, when: string,
 *   rules: string[], numbers?: Record<string, number|number[]|string>, studio?: string[],
 *   check: string[], sources?: string[], related?: string[],
 *   preset?: string, settings?: Record<string, string> }} Technique
 *
 * `preset`: the style preset that makes this look; `settings`: which of the card's number names is
 * which guide setting (group.key). A learned number named either way changes the guide the next
 * time that preset starts one (art/learned-style.js).
 */

/** @type {Technique[]} */
export const TECHNIQUES = [
  // ---- look ----
  {
    id: 'clean', family: 'look', name: 'Clean (the default look)', preset: 'clean',
    summary: 'Flat fills, a thin edge a shade darker than each fill, gentle radii, one soft top light.',
    when: 'Interfaces, icons, props and any project that has not chosen a look.',
    rules: [
      'No dark outline: each edge is a shade darker than its own fill (stroke.color "tint").',
      'One light for the whole drawing, from the top or top left; shading and shine follow it.',
      'Three to five main colours by role; extra colours only as shades of those.',
      'Bright and clearly lit; a dark scene is the exception and needs a reason.',
    ],
    studio: ['style_guide { preset: "clean" }'],
    check: ['critique_art: contrast of labels on their fills, tones inside the palette.'],
    related: ['cartoon'],
  },
  {
    id: 'cartoon', family: 'look', name: 'Cartoon shape language', preset: 'casual-game',
    summary: 'Characters and props designed from one dominant shape: round for friendly, square for solid, triangle for sharp or dangerous.',
    when: 'Designing a character, a creature or a prop so its personality reads from the silhouette.',
    rules: [
      'Pick one dominant shape per character and repeat it in head, body, hands and props; a second shape only as an accent.',
      'Vary sizes boldly: big, medium, small. Equal sizes read as dull.',
      'Straights against curves: a straight back against a curved belly gives life.',
      'The silhouette must read filled black at the size it will be seen.',
      'Detail goes where the eye should go (face, hands); everything else stays simple.',
      'Lines stay thin and coloured unless the project asks for a thick outline.',
    ],
    numbers: { shapesPerCharacter: [1, 2], sizeSteps: 3 },
    studio: ['style_guide { preset: "clean" } (thin lines) or "casual-game" (thick outline, only when asked).'],
    check: ['Fill the drawing one dark colour (or look at it small): it must still say what it is and how it feels.'],
    sources: ['Shape-language and silhouette guides for character design (Disney and Pixar practice as taught in character design courses).'],
    related: ['silhouette', 'proportions-character'],
  },
  {
    id: 'anime-cel', family: 'look', name: 'Anime cel shading', preset: 'anime-cel',
    settings: { shadowBand: 'cel.shadow', shadow: 'cel.shadow', deep: 'cel.deep', highlight: 'cel.highlight', rim: 'cel.rim', strength: 'cel.strength', tint: 'cel.tint' },
    summary: 'Hard-edged shadow bands on a flat base, shadows that shift hue, bright faces, high-contrast eyes.',
    when: 'Anime characters and any drawing that should look hand-coloured in cel style.',
    rules: [
      'One light for the whole drawing; every shadow sits on the side away from it.',
      'Two tones per element, three at most; no gradients.',
      'The shadow band follows the form: wider on round forms, thin on flat ones.',
      'Every shadow multiplies its base by one shared tint, so shadows shift hue instead of going grey.',
      'Faces stay bright: a narrow shadow only under the fringe, under the chin and on the far cheek.',
      'Eyes carry the most contrast: dark upper lash, iris darker at the top, one or two catch-lights on the light side.',
      'A rim light is for backlit shots only and stays quiet (a tone toward white, not pure white).',
    ],
    numbers: { shadowBand: [0.2, 0.3], dramaticBand: 0.4, tonesPerElement: [2, 3], faceShadow: [0.05, 0.1] },
    studio: ['style_guide { preset: "anime-cel" }', 'per shape: cel: { shadow, deep, highlight, rim, tint, strength, from } or cel: false (eye whites, catch-lights, blush)'],
    check: ['critique_art: at most three tones per element; look at the sheet for shadows that disagree with the light.'],
    sources: ['Arc System Works, GDC 2015 talk on Guilty Gear Xrd (Junya C. Motomura).', 'Clip Studio cel colouring tutorials (multiply shadow layer clipped to the base).'],
    related: ['proportions-anime', 'volume-light'],
  },
  {
    id: 'papercraft', family: 'look', name: 'Cut paper and papercraft', preset: 'papercraft',
    settings: { lift: 'paper.lift', liftAlpha: 'paper.liftAlpha', edge: 'paper.edge', grain: 'paper.grain', cut: 'paper.cut' },
    summary: 'Flat paper pieces with no outline, each casting a small soft shadow on the one below; optional white die-cut border, grain, scissor facets and folds.',
    when: 'Storybook, craft or paper-world looks; stickers.',
    rules: [
      'No outlines: pieces are told apart by colour and by the shadow each casts.',
      'Few flat colours, slightly muted, on a warm paper ground.',
      'Layer back to front; each layer lifts a little more than the one behind it.',
      'A white cut border makes a sticker; scissor facets make hand-cut paper; a fold line makes folded paper. Pick one.',
    ],
    numbers: { lift: [2, 4], liftAlpha: [0.15, 0.25], edge: [0, 4] },
    studio: ['style_guide { preset: "papercraft" }', 'per shape: paper: { lift, edge, grain, cut, fold }'],
    check: ['Look at the sheet: every piece separated from the one below by its shadow, no outline anywhere.'],
    sources: ['Paper Mario series (cutout characters, white cut border).', 'Paper Cut Mansion; Tearaway and its printable models.'],
    related: ['layered-scene'],
  },
  {
    id: 'painted-light', family: 'look', name: 'Painted light (retro hand-painted)',
    summary: 'The light is painted into the colours: lighter on top, darker underneath, a highlight line on edges, dark seams for panels. Worn and dithered variants.',
    when: 'Retro game looks, textures and sprites that must look lit without any engine light.',
    rules: [
      'Big shapes and few colours; any detail smaller than a pixel at the final size disappears.',
      'Light from above: tops a step lighter, undersides a step darker, a thin bright line along upper edges.',
      'Panel seams and gaps as dark lines; wear as lighter chips on edges and grime toward the bottom.',
      'Worn: shade in from the outline, grime at the bottom, fine grain. Dither: few colours with an ordered 4x4 dither for gradients.',
      'Decide the final size first (128 px for a prop, 256 for a hero) and judge only at that size.',
    ],
    numbers: { propPixels: 128, heroPixels: 256, colors: [8, 32] },
    studio: ['Draw tone steps as their own shapes (fill "role+15", "role-20"); export_art pixel for the reduced-colour version.'],
    check: ['Look at it at the real size with nearest filtering.'],
    related: ['pixel-art'],
  },
  {
    id: 'pixel-art', family: 'look', name: 'Pixel art',
    summary: 'Every pixel one colour of a small palette, fully opaque or clear, no anti-aliasing; made from a clean drawing at the target size.',
    when: 'Small game sprites, retro looks, or when a project asks for pixel art.',
    rules: [
      'Choose the sprite size first (16, 32, 64 or 128 px) and draw for it: big readable shapes, exaggerated head and hands at small sizes.',
      'Draw the clean version in the studio, then reduce it: the export picks one shared palette for every part and frame.',
      'A small palette: 8 to 16 colours for a character, ramps of 3 to 4 tones per material.',
      'Outline only where the style wants it (a one-pixel outline in a dark shade of the fill, not black).',
      'Dither only for gradients on large areas; never on small sprites.',
      'Keep the silhouette readable at 1x before adding any interior pixels.',
    ],
    numbers: { spriteSizes: [16, 32, 64, 128], colors: [8, 16], rampTones: [3, 4] },
    studio: ['export_art { kinds: ["parts", "sheet"], pixels: 64, pixel: { colors: 16, outline: "rrggbb", upscale: 4 } }', 'a clip: export_art { animation, size: 64, pixel: { ... } }'],
    check: ['Look at the 1x and the upscaled sheet: the silhouette reads, no stray single pixels, the palette is shared.'],
    sources: ['Common pixel-art practice (palette ramps, clean lines, selective outline).'],
    related: ['painted-light', 'sprites'],
  },
  // ---- depth ----
  {
    id: 'layered-turn', family: 'depth', name: 'Layered 2.5D turn',
    summary: 'A head or body drawn as flat layers that slide by depth when it turns, so a front view reads as turning in space.',
    when: 'A front-facing character that looks around, breathes or reacts, without drawing every angle.',
    rules: [
      'Draw the front view as layers back to front: back hair, body, neck, ears, face, face details, side locks, fringe.',
      'Every layer is a child of the head; one look bone drives them all.',
      'Each layer moves by its depth: the nearer to the viewer, the further it slides with the turn; the back hair slides the other way.',
      'Small turns only (about 15 to 25 degrees); past that the flat layers give away the trick.',
      'Squash the face a little toward the turn and let soft parts (hair, ribbons) follow late.',
      'Nothing behind a layer may show when it slides: draw hidden parts large enough (the skull under the fringe).',
    ],
    numbers: { backHair: -0.4, ears: -0.2, face: 0, eyes: 0.35, nose: 0.6, fringe: 0.8, maxTurnDegrees: 25, softDelay: [0.05, 0.12] },
    studio: ['write_animation: { parallax: "<look bone>", depth, delay, axes } as a translate request on each layer bone'],
    check: ['see_animation at the far ends of the turn: no gaps, no layer crossing the wrong one.'],
    sources: ['Live2D Angle X/Y parameter guides.', 'Esoteric Software, Spine 2.5D examples (the owl).'],
    related: ['layered-scene', 'volume-light'],
  },
  {
    id: 'layered-scene', family: 'depth', name: 'Layered parallax scene',
    summary: 'A background as depth layers that move at different speeds with the camera.',
    when: 'Title screens, scrolling backgrounds, establishing shots.',
    rules: [
      'Three to five planes: sky, far, mid, near, foreground.',
      'Far planes are lighter, bluer and lower in contrast; near planes are saturated and darker at the base.',
      'Speed by depth: far planes barely move, foreground moves most and may leave the frame.',
      'Draw every plane wider than the frame by its travel.',
    ],
    numbers: { planes: [3, 5], farSpeed: 0.1, midSpeed: 0.4, nearSpeed: 1, foregroundSpeed: 1.4 },
    studio: ['write_animation parallax requests on one camera bone'],
    check: ['see_animation at both ends of the move: no plane runs out.'],
    related: ['layered-turn', 'papercraft'],
  },
  {
    id: 'volume-light', family: 'depth', name: 'Volume from light',
    summary: 'A flat drawing reads round when its light and shadow follow imagined cross-sections of the form.',
    when: 'A character or object that looks flat; before animating a 2.5D turn.',
    rules: [
      'Imagine three or four cross-sections along the form (head, chest, waist; nose, cabin, tail) and place shadow edges where those sections turn away from the light.',
      'Shadows wrap: wider on the rounder parts, a thin line where the form is flat.',
      'Cast shadows (under the chin, under the fringe, under a sleeve) separate overlapping parts and give depth.',
      'Overlap tells depth: the nearer part overlaps, and its edge is the cleaner one.',
      'A quiet rim on the shadow side lifts a dark edge off the background, for backlit shots only.',
      'At game size and in fast motion, a few hard value bands read better than soft gradual shading; keep soft shading for close-ups.',
    ],
    studio: ['cel bands per shape (cel.shadow wider on round shapes), cast shadows as their own shapes (cel: false), a deep band where forms overlap.', 'side figure: draw_rig component { component: "figure", build: "side", volume: "bold" }'],
    check: ['Look at the sheet in grey (or squint): the forms must read round without colour.'],
    related: ['anime-cel', 'layered-turn'],
  },
  // ---- form ----
  {
    id: 'measure-first', family: 'form', name: 'Measure before drawing',
    summary: 'Any real-world thing is drawn from a measured reference: a handful of numbers first, then the drawing at one unit = one centimetre.',
    when: 'Vehicles, furniture, buildings, props, anything that exists.',
    rules: [
      'Find one reference (a licensed asset, a photo, a spec sheet) before drawing.',
      'Write 5 to 8 numbers: overall length, width, height and the key landmarks.',
      'Draw at 1 unit = 1 cm so the numbers go straight into the drawing.',
      'Proportions before details: get the big masses right, then add parts.',
    ],
    numbers: { carLength: 440, carWidth: 185, carHeight: 150, wheelDiameter: [65, 70], wheelbase: 270, groundClearance: 20, beltline: 100, roofWidth: 120, frontOverhang: 90, rearOverhang: 75 },
    check: ['Lay the drawing over the reference at the same scale.'],
    related: ['views', 'silhouette'],
  },
  {
    id: 'views', family: 'form', name: 'Views that agree (model sheet)',
    summary: 'Front, side and top views of one thing, drawn to the same scale with shared heights and lengths.',
    when: 'Turnarounds, model sheets, sprites from several sides.',
    rules: [
      'Draw the side first (facing right); take the front and top from its heights and lengths.',
      'Every landmark height is the same line across views (eye line, shoulder, beltline, roof).',
      'Cut openings into the outline (wheel arches, arm gaps); painted on, they read as buried.',
      'Forms narrow toward the top (shoulder to roof, chest to neck) and taper toward the ends in the top view.',
    ],
    check: ['Draw horizontal guides through the landmarks: every view meets them.'],
    related: ['measure-first'],
  },
  {
    id: 'silhouette', family: 'form', name: 'Silhouette first',
    summary: 'A drawing must read as one dark shape at the size it will be seen.',
    when: 'Every character, creature, prop and icon, before any detail.',
    rules: [
      'Block the silhouette first; detail never rescues a weak one.',
      'Keep limbs and props off the body outline in key poses (negative space).',
      'Each member of a cast has a different silhouette (height, width, head shape).',
    ],
    check: ['Fill it with one colour at the final size: it must still read.'],
    related: ['cartoon', 'proportions-character'],
  },
  {
    id: 'proportions-anime', family: 'form', name: 'Anime proportions (humanlike)',
    summary: 'Front-facing anime character: a large head, eyes a little below the middle of the head, a short neck, narrow shoulders and a small chin.',
    when: 'Anime and light-anime characters, busts and full figures.',
    rules: [
      'Eyes sit just below the middle of the head (skull top to chin), one eye width apart.',
      'The neck is short: about a third of the face height, and narrower than the jaw.',
      'Shoulders are a little over two face widths; a bust shows the collar and the top of the chest.',
      'The chin is small and soft; the jaw curves in below the cheeks.',
      'The fringe follows the skull and ends in tapered locks that curve toward the parting.',
      'Six to seven heads tall for a teen or adult, four to five for a cute look.',
    ],
    numbers: { eyeLine: 0.55, neckToFace: [0.25, 0.35], shouldersToFace: [2, 2.4], eyeGapToEye: 1, headsTall: [4, 7] },
    check: ['Measure the drawing against these numbers; a long neck or wide-set eyes read as wrong at once.'],
    related: ['anime-cel', 'layered-turn'],
  },
  {
    id: 'proportions-character', family: 'form', name: 'Game character proportions (side view)',
    summary: 'A side-view game character a body can wear clothes on and an engine can rig: three to six heads tall, readable hands and feet.',
    when: 'Fighters, platformer heroes, any character animated in side view.',
    rules: [
      'Three to four heads tall reads cute; five to six reads heroic. Keep one cast on one scale.',
      'Hands and feet a little larger than real, so poses read at game size.',
      'One part per moving piece (upper arm, forearm, hand, thigh, shin, foot), each with its pivot at the joint.',
      'The near limbs are brighter and drawn over the body; the far limbs a shade darker, behind it.',
      'A bald base body with clothes as separate parts, so one rig wears many outfits.',
    ],
    numbers: { headsTall: [3, 6], nearFarShade: 0.15 },
    studio: ['draw_rig figure (side) and wardrobe parts; docs/character-template.md'],
    check: ['critique_art and see_animation in a punch or a walk: parts stay joined at every pivot.'],
    related: ['silhouette', 'volume-light'],
  },
  // ---- output ----
  {
    id: 'sprites', family: 'output', name: 'Sprites and sheets',
    summary: 'Parts, sprite sheets, clip frames and pixel art for engines, from the same drawing.',
    when: 'A game or page needs the drawing outside the studio.',
    rules: [
      'Export at the size the game shows it (pixels per unit or the longest side), never one huge size scaled down in the engine.',
      'Keep a clear border around every sprite in a sheet so filtering never bleeds a neighbour in.',
      'Pixel art is imported with nearest filtering.',
    ],
    studio: ['export_art { kinds: ["parts", "sheet", "svg"] }', 'export_art { animation, kinds: ["clip"] }', 'export_art { pixel }'],
    check: ['Open the sheet at 1x and the frame map beside it.'],
    related: ['pixel-art'],
  },
];

const byId = new Map(TECHNIQUES.map(t => [t.id, t]));

/** One built-in card by id, or null. */
export const techniqueOf = id => byId.get(String(id ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')) ?? null;

/**
 * A card with what was learned laid over it: learned rules and checks are added after the built-in
 * ones, learned numbers win, lessons and sources are listed. A learned card with no built-in
 * counterpart is returned as it is.
 * @param {Technique|null} base @param {any} learned
 */
export function withLearned(base, learned) {
  if (!learned) return base;
  if (!base) return { ...learned, learned: true };
  const join = (a = [], b = []) => [...a, ...b.filter(x => !a.includes(x))];
  return {
    ...base,
    ...(learned.summary ? { summary: learned.summary } : {}),
    ...(learned.when ? { when: learned.when } : {}),
    rules: join(base.rules, learned.rules),
    check: join(base.check, learned.check),
    ...(base.numbers || learned.numbers ? { numbers: { ...base.numbers, ...learned.numbers } } : {}),
    sources: join(base.sources, learned.sources),
    ...(learned.lessons?.length ? { lessons: learned.lessons } : {}),
    learned: true,
  };
}

/** The index: every family with one line per card. `learned` are the user's learned cards. */
export function techniqueIndex(learned = []) {
  const extra = new Map(learned.map(l => [l.id, l]));
  const cards = [...TECHNIQUES.map(t => withLearned(t, extra.get(t.id))), ...learned.filter(l => !byId.has(l.id)).map(l => ({ ...l, learned: true }))];
  return Object.fromEntries(Object.entries(FAMILIES).map(([family, about]) => [family, {
    about,
    techniques: cards.filter(c => c.family === family).map(c => `${c.id}: ${c.summary}${c.learned ? ' (learned)' : ''}`),
  }]));
}
