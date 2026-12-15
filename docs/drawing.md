# Drawing

The studio is two crafts in one: an **art director** who fixes the look and draws, and a **senior
animator** who moves what was drawn. This page is the drawing side. Animation is in
[`concept.md`](concept.md) and [`lessons.md`](lessons.md).

The path mirrors the animation path: **choose, direct, draw, critique, look, deliver**.

| Step | Tool | What it does |
|---|---|---|
| Choose | `style_guide { compare }`, `critique_art { options }` | The person decides the direction: the project's style first, then which rough direction of a drawing is carried on. |
| Direct | `style_guide` | One guide per project (`keyframe.style.json`): palette by role, outline weights, corner radii, light, spacing grid, type, standard sizes. Locked once the person chose it. |
| Draw | `draw_rig` | Parts from components, shapes or SVG, placed and pivoted. A rig to animate, or an artboard that is never rigged. Shown live on the Draw board. |
| Critique | `critique_art` | Measures the drawing against the guide and writes a contact sheet. |
| Look | the contact sheet, the Draw board | Done means seen: look at the sheet before calling a drawing done. |
| Deliver | `export_art`, `write_animation` | PNGs, sprite sheets, SVG and clip frames for engines and the web; the skeleton for anything that animates. |

## Show and choose (decided 2026-12-15)

The person, not the agent, decides the direction, and they decide it at the start:

1. **The project's style, first.** Before any other drawing, the agent draws one sample of what the
   project is about and calls `style_guide { compare: { file, options } }` with 2-4 directions
   (`{ preset }`, `{ preset, set }`). The sample comes back drawn in each, numbered side by side
   (`.keyframe/art/<sample>-styles.png`); nothing is written. The agent shows it, waits for the
   pick, and sets it with `lock: true`. A locked guide is the project's style: every later drawing,
   animation and export follows it, and `preset` or `set` are refused (`style-locked`) until the
   person asks for a change (`unlock: true`).
2. **Each drawing's direction.** For a new subject the agent draws 2-3 rough directions (each its
   own `draw_rig` name) and calls `critique_art { file, options }`: all of them at the draft stage
   (or `stage`), numbered side by side (`.keyframe/art/<name>-directions.png`). The person picks;
   the chosen one is carried on through shape, colour and detail (`stages: true` shows each).
   What the person says about why is kept with `style_guide { learn }`.

The project skill (`keyframe skill`) puts these steps first, and the asset table under "Export" says
which export fits which use.

## The style guide

Start from a preset and change what the project needs:

```json
{ "preset": "clean", "set": { "palette": { "primary": "#4cc461", "brand": "#ff7a00" }, "radius": { "md": 14 } } }
```

Before drawing a kind of thing or a look, read its card in the [technique library](techniques.md)
(`style_guide { techniques: true }`): rules and measured numbers, and what was learned since.

Presets: `anime-cel` and `papercraft` add the finishes in [`drawing-styles.md`](drawing-styles.md)
(cel shading, cut paper, and layered 2.5D depth for animation). `clean`, the default (no dark outline, only a thin edge a shade darker than each fill
(`stroke.color: "tint"`), gentle radii, a soft top light and a light shadow, plain capitals without an outline),
`casual-game` (an optional cartoon look: thick dark outline, pill corners, glossy shine), `flat-web` (no outline,
small radii, soft shadow, sentence case), `dark-sci` (sharp corners, thin bright lines on dark
panels). Roles are words: `primary`, `secondary`, `accent`, `danger`, `reward`, `surface`,
`surfaceAlt`, `panel`, `ink` (outlines), `text`, `textDark`, `muted`, and any of your own.

A colour is written by role: `"primary"`, `"primary-20"` (20% darker), `"primary+20"` (20%
lighter), `"primary~"` (greyed), or `"#rrggbb"`. A weight is `thin`, `regular`, `bold` or a
number; a radius `sm`, `md`, `lg`, `pill` or a number. After a change,
`draw_rig { name, restyle: true }` redraws a drawing in the new guide.

## Drawing parts

A part is drawn one of three ways, cheapest first:

1. **A component**: `{ name: "play", component: { component: "button", label: "PLAY", icon: "play" }, at: [0, 0] }`.
   Components: `button`, `iconButton`, `panel`, `popup`, `progress`, `toggle`, `badge`, `icon`,
   `figure`. Each is split into the parts an animator needs (a progress bar is a track, a fill that
   grows from its left edge, and a frame; a popup is a backdrop, a panel, a title, an action button
   and a close button). A `figure` is the character a drawing starts from, every part
   turning at its joint with round caps that overlap there. The default `build: upper` is waist-up,
   for gestures, talking and reactions: `body` (the torso and neck, turning and breathing at the
   waist), `head`, `eyes` (a part of their own, so they blink), `hairBack`, and each arm as upper,
   lower and hand. `build: side` is a character in profile facing right, for platformers and side-scrollers
   (flip the root's x scale to face left): `body` carries everything and turns at the hips, with
   `head`, `eye`, and Back (far, a tone darker) and Front (near) arms and legs in three parts. Its
   clips export as sprite sheets framed alike, with the ground origin in the map.
   Dressed for a game with `armor: "plate" | "leather"` and `weapons: ["sword", "spear", "bow", "axe"]`:
   a helmet, a cuirass with a belt, and a pauldron, a bracer and a greave on each side, every piece
   with the other material as a state (`helmet_leather`), and one `weapon` part in the near fist,
   the first weapon drawn and the others as states (`weapon_spear`). A game swaps outfits and
   weapons by switching attachments on one skeleton; a clip for a stance switches the weapon slot
   at its first key (an unarmed clip clears it), so each weapon gets its own idle and attack.
   A bow brings an `arrow` part on the weapon, hidden until a shot shows it, and a drawn bow
   (`weapon_drawn`, the string pulled to the nock); `plant` with `on: "weapon"` keeps the far hand
   on the nock, or on a spear shaft, while the weapon moves.
   `bare: true` gives the side figure as a bald, bare body with a wardrobe: every item is a part of
   its own on the bone it covers, drawn hidden, and `wear: [...]` lists the ones shown, so a game
   puts each one on or takes it off by itself. Cloth: `hair` (`hairStyle`: short, spiky, long,
   swept, bun, afro, horseshoe; bald is no hair worn), `shirt`, `trousers`, `boots`. Head: `headband`,
   `beanie`, `cap`, `hat`, `glasses`, `shades`, `moustache`, `beard`, `mask` (colours `headwear`,
   `maskColor`, `facialHair`, `lens`). Armour: `helmet`, `cuirass`, `pauldrons`, `vambraces`,
   `cuisses`, `greaves`, `sabatons` (`metal`, `trim`, `leather`). Armour hides the cloth under it, a
   helmet hides hair and hats, a hat hides a cap, a mask hides facial hair; `bulk` (0.75 to 1.4)
   slims or broadens the body and everything worn follows.
   A `vehicle` is a car in side view facing right, measured at 1 unit = 1 cm, its origin on the
   ground under its middle: `{ component: "vehicle", body: "sedan", color: "#d8443a", kit: {
   bumperF: "sport", spoiler: "wing", rims: "deep", decal: "stripes" }, ride: -4 }`. Bodies:
   sedan, hatch, coupe, wagon, suv, pickup, van, classic, muscle, gt. Every kind of body kit is one
   slot (`bumperF`, `bumperR`, `skirt`, `flares`, `hood`, `spoiler`, `roof`, `decal`, `exhaust`,
   `rims` on both wheels, `glass`, `wear` for a used car: rust, primer, dirt) whose options are attachments `<part>_<option>`; a slot set to
   `none` is drawn hidden. Kits are drawn to the body's own arches, sill, deck and roof, so any kit
   fits any body. The body part carries the rest, so `ride` (or a clip moving it) lowers the car on
   its wheels, and the wheels turn at their hubs.
   `build: kid | adult` is a full body standing, with legs, for when the owner asks
   for one (`h`, `skin`, `shirt`, `pants`, `hair`, `shoes`, `sleeves: long`, and `prefix` for a
   second figure in one drawing).
2. **Shapes**: `{ name: "coin", box: [64, 64], shapes: [{ circle: [32, 32, 28], fill: "reward", shine: true }], at: [0, 0] }`.
   Shapes: `rect`, `circle`, `ellipse`, `poly`, `path`, `line`, `star`, `text` (the built-in
   stroke font) and `icon` (the icon family). Paint: `fill`, `stroke`, `sw`, `r`, `shade` (top-lit
   gradient), `shine`, `shadow`, `opacity`, `grad: [top, bottom]`, and the finishes `cel` (hard
   anime shadow bands) and `paper` (a piece of cut paper) from [`drawing-styles.md`](drawing-styles.md),
   and `blur` (a softness in the part's units) for haze, light shafts, glows and out-of-focus depth.
   The `paint` finish's brushes include `blossom` for flowering branches, `tile` for tiled roofs and `slab` for paving (with `depth`
   0-1 for a floor seen at a low angle).
3. **SVG**: `{ name: "leaf", svg: "<svg viewBox=...>...</svg>", at: [0, 0] }`, or a library item
   `asset:<pack>/<item>`. Use it for organic shapes the primitives do not reach.

**States** are other looks of one part: attachments `<part>_<state>` of its slot, so a clip can
switch to the drawn pressed look. With shapes, `states: ["hover", "pressed", "disabled"]` derives
them (lighter; darker and pressed down by the shadow depth; greyed). Buttons have them built in.

**Cost.** A component or a few shapes cost a few dozen tokens; the same part as SVG costs
hundreds to thousands. `test/art.test.js` holds a whole UI set (eight components, nineteen parts,
eleven states) to 1,200 characters of arguments, at least fifty times smaller than its SVG.

**Labels** use the studio's own stroke font: capitals, digits, common punctuation and the Turkish
capitals; lower case is set as small capitals. Text is drawn as paths, so it looks the same in the
studio, an engine and a browser, with no font file. Text is set to fit the shape it sits on (the
last filled shape under it, else the part): a label too long for its button is set smaller, never
cut off, and centred text is centred on its ink. `fit: false` keeps the size asked for.

**Edits by hand.** On the Draw board, the settings of a part drawn from a component or from
shapes show its words and colours: change a title, a label, a body line or a fill (a palette role,
or a custom colour) and the part is drawn again in the guide, where the owner put it. A part of a
component edits the whole component. A part drawn as plain SVG keeps the plain-shape settings.

## Artboards

`draw_rig { as: "artboard" }` draws a design that is never rigged (an icon set, a logo, a UI sheet,
an illustration) with the same guide, critique and export. It writes `<name>.svg`, `<name>.png`
and `<name>.parts.json`, and no skeleton. A drawing keeps its kind when it is drawn again.

## Sprite stacks

A part drawn with a height band, `stack: [from, to]`, is a cut through an object seen from above:
the same drawing at every height from `from` to `to` (rig units, 0 is the ground). Piled one
pixel apart and turned together, the cuts read as a solid object in a top-down game: cars,
buildings, trees, props. `taper: [bottom, top]` scales the cut along its band (1 is as drawn), so a
cone, a dome or a tree crown is one part. Bands may overlap; overlapping parts layer in drawing
order. A car, for instance: wheels `[0, 3]`, body `[2, 8]`, windows `[8, 12]`, roof `[12, 13]`.

Because the parts are vector, `export_art` cuts one slice per pixel of height at every scale, so
walls come out smooth instead of stepped; the slices near the ground are shaded a little darker.
It writes `stack@<s>x.png` (the slices bottom first, in one row, or wrapped into rows of at most 16384 px when a big model would pass the texture size engines import) with `stack@<s>x.json` (slice size,
count, pivot), `turn@<s>x.png/.json` (the stack pre-turned to `turns` angles, for engines that only
play frames) and `godot/keyframe_stack.gd`, the Godot node that piles the strip, turned with the node and under a turning camera
([godot.md](godot.md#sprite-stacks)). The turn sheet comes back as an image to look at.

## The art critique

`critique_art { file: "<name>.parts.json" }` checks:

- **palette**: colours outside the guide's roles and their tones;
- **stroke**: outline weights off `thin` / `regular` / `bold` after the part's scale;
- **align**: parts that almost line up (a few units off), corners off the grid on artboards;
- **silhouette**: parts solid at full size that fall apart at 24 px across;
- **states**: hover, pressed or disabled looks that change too little of the part to be seen;
- **contrast**: parts with no outline that melt into the surface colour;
- **text**: text cut off by the part's edge, spilling out of its shape, off the middle of it, or set
  much smaller than asked to fit;
- **joints** (any style): a part that turns on a point no art covers, or on a point its parent
  (and nothing else the parent carries) does not cover, so it swings around a hinge in the air or
  opens a gap as soon as it turns;
- **values** (any style): a drawing of nearly one value, light to dark, that reads as one shape
  small or in greyscale.

It answers with an image to look at: the whole drawing assembled, then every part and state side
by side, named (also saved as `.keyframe/art/<name>-sheet.png`). This is how a drawing with no clip
is seen. Parts of one component, and a part and what carries it, are laid
out together on purpose and are not compared for alignment.

## Export

`export_art` writes new files into `<name>-export/` beside the drawing:

| Kind | Files | For |
|---|---|---|
| `sprite` | `sprite@<s>x.png` the whole drawing as one picture, trimmed, transparent; `sprite@<s>x.json` with its size and the rig's origin in pixels | a building, a vehicle, a prop or a background that does not move |
| `parts` | `png@<s>x/<part>.png` per part and state, trimmed, transparent; `parts.json` with trim offset, source size and pivot in pixels | engines placing parts themselves |
| `sheet` | `<name>@<s>x.png` and `.json` (frame, spriteSourceSize, sourceSize, pivot) | engines and web libraries that read sprite sheets |
| `svg` | `svg/<part>.svg`, `<name>.svg` with a `<g id>` per part | web pages and design tools |
| `stack` | `stack@<s>x.png/.json` slices bottom first with the pivot; `turn@<s>x.png/.json` pre-turned angles; `godot/keyframe_stack.gd` | top-down games (sprite stacking) |
| `clip` | `clip-<anim>/frame_0000.png...` and `clip-<anim>@sheet.png/.json` with fps | engines without a skeletal runtime |

Scales are pixels per rig unit (`[1, 2, 3]`), or `pixels` sets the longest side. Everything is
rasterised by the studio's own renderer, with no browser and no dependency.

## The boundary

Since 2026-12-15 every drawing step also runs headless (`docs/concept.md`): `draw_rig { stages }`
draws the stages from draft to detail, `draw_rig { remove }` takes parts out, `png` parts take the
artist's own pictures (whole, or cut from one sheet with `crop`), and `export_art` writes a clip as
an animated GIF. A full vector editor in the page is no longer planned.

In 0.0.1: everything above, and the live Draw board (each part traced as the AI draws it, with
replay, speed and an instant mode; the owner moves, scales, re-pivots and re-parents parts).

Not in 0.0.1, on the roadmap: boolean operations on shapes, outline fonts and font files, text on
a path, masks and filters (clip paths are drawn), a full vector editor in the page, painting raster textures. The drawing
side makes clean, consistent game and web assets; it is not a replacement for a full illustration
program, and an owner's own art always wins over placeholder art.
