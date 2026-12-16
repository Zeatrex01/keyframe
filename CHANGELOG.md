# Changelog

All notable changes to this project. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow `VERSION`.

## Unreleased

## 0.0.6-beta - 2026-12-16

An agent-first release: every tool works without the page, a Claude Code plugin brings the tools and
the workflow to any agent, the person chooses and locks a project's style, and a vehicle component
draws cars with swappable body kits. Its showcase is Mod Garage, a small car-flipping game whose
cars, people, garage and menu were all drawn with Keyframe
([play it on itch.io](https://zeatrexgaming.itch.io/mod-garage)).

### Added

- A Claude Code plugin: `/plugin marketplace add Zeatrex01/keyframe`, then
  `/plugin install keyframe@keyframe`. It starts the studio's MCP server on the folder Claude Code was
  started in (no studio window, no clone to keep) and adds the `keyframe` skill: the order of work,
  the style the person chooses and locks first, and which export fits which asset. The skill is
  generated from the same text as `keyframe skill` (`pluginSkillText` in
  `src/core/project-skill.js`); Codex, Gemini CLI, Cursor and other agents use the same server and
  skill by hand (`docs/setup.md`). Manifests in `.claude-plugin/`, gate `test/plugin.test.js`.
- Five period vehicle bodies, generic and with no make or badge: `boxy` (1970s family saloon),
  `pony` (1960s fastback muscle car), `wedge` (1980s wedge coupe), `tuner` (1980s-90s rear-drive
  sports coupe with wide flares) and `cruiser` (1960s long, low hardtop with a lowrider feel,
  chrome trim and pinstripe). A body may carry `popups`: pop-up headlights drawn raised, a painted
  pod on the hood with a lit front (the wedge has them). A new rim option, `wire`: laced wire
  spokes on a whitewall tyre with a chrome ring and a spinner, on every body (the cruiser's stock
  rim). Gates in `test/vehicle.test.js`: pop-up lamps stand on the hood ahead of the windscreen and
  below the roof, and the wire rim has its spokes and whitewall on every body.
- Vehicles with swappable body kits: `component: { component: "vehicle", body, color, kit, ride }`
  draws a car in side view, measured at 1 unit = 1 cm, in ten bodies (sedan, hatch, coupe, wagon,
  suv, pickup, van, classic, muscle, gt). Each kind of kit is one slot whose options are
  attachments: front and rear bumper (stock, sport, race, offroad, chrome), skirt, flares, hood,
  spoiler, roof, decal, exhaust, rims (seven), glass and wear (rust, primer, dirt, for a used
  car). Every kit is drawn to the landmarks of the
  body it goes on (arches, sill, deck, roof), so any kit fits any body and a game swaps a part by
  switching one attachment; `ride` lowers or lifts the body on its wheels. `src/art/vehicle.js`,
  gate `test/vehicle.test.js`.
- Show and choose: `style_guide { compare: { file, options } }` draws one sample in 2-4 style
  directions, numbered side by side, without changing the guide; `lock: true` makes the pick the
  project's style (later `preset` and `set` are refused with `style-locked` until `unlock: true`).
  `critique_art { options, stage }` shows 2-4 rough directions of one subject at the draft stage
  for the person to pick. `src/mcp/choices.js`, gate `test/choices.test.js`; the project skill
  puts the style choice first and lists which export fits which asset.
- The whole drawing as one sprite: `export_art` kind `sprite` (in the defaults) writes
  `sprite@<s>x.png`, trimmed, with `sprite@<s>x.json` giving the rig's origin in its pixels, for
  buildings, vehicles, props and backgrounds; pixel art too.
- Clips as GIFs: `export_art` with `kinds: ['clip']` also writes `clip-<anim>.gif` beside the PNG
  frames and the sheet, at the clip's frame time and loop, clear where the clip is clear;
  `background` lays it on a colour instead. Encoder in `src/render/gif.js` (standard library
  only), gate `test/gif.test.js`.
- `keyframe skill [folder]` writes a Claude Code skill into one project folder that runs the
  studio's tools from the shell (`keyframe run`), pinned to that folder, with no MCP setup.
  `src/core/project-skill.js`, gate `test/project-skill.test.js`.
- Lessons reach the drawing: a number learned on a look card (`style_guide { learn }`) that names
  a guide setting (a dotted path such as `cel.shadow`, or a name the card maps, such as anime-cel's
  `shadowBand`) changes the next guide made from that card's preset, and so the next drawing.
  `style_guide` and `draw_rig` list the lessons in play; an explicit `set` wins; saved guides are
  never changed. Gates no longer read the machine's learned library (`KS_LIBRARY` is pinned in
  `test/helpers/setup.js`). `src/art/learned-style.js`, gate `test/learned-style.test.js`.
- The stages of a drawing: `draw_rig { stages: true }` also draws it the way an artist builds it,
  draft (construction lines), shape (the forms in one grey), colour (flat fills) and detail (the
  guide's finish), each as SVG and PNG in `<name>-stages/` with `strip.png`, the four side by side.
  Drawn again from the drawing's shapes and components; a part given as finished SVG shows whole in
  each. `src/art/stages.js`, `src/render/stages.js`, gate `test/stages.test.js`.
- Taking parts out of a drawing: `draw_rig { name, remove: [...] }` rebuilds the drawing without
  them and keeps the rest (parts given in the same call are merged after). A component name takes
  every piece it drew; a piece of a component, or a part others hang from, is refused with the fix.
  Keys on a removed part are dropped from the clips and listed; files are backed up first.
  `src/art/remove-parts.js`, gate `test/remove-parts.test.js`.
- A rig from the artist's own art: a `draw_rig` part may be `png: "art/arm.png"` or
  `png: { file, crop: [x, y, w, h] }` to cut it from one sheet of parts. The picture is embedded in
  the part (an `<image>` with a PNG data URI), so the atlas, contact sheet, exports and restyle
  carry it (stages show it as painted in all four, and say so); one rig unit is one pixel unless
  the part gives `size`. The live drawing feed does not carry the picture. The studio's
  rasterizer draws embedded PNG images (bilinear, or nearest with `image-rendering: pixelated`),
  and the safe tree keeps an image only when its href is an embedded PNG.
  `src/render/png-part.js`, gate `test/png-part.test.js`.
- Ready-made motions: `write_animation { animation, starter: "walk" }` builds an idle, walk, run,
  jump, wave or punch for the rig at hand instead of a clip. Bones are found by role from their
  names (body, head, upperArm/forearm/hand, thigh/shin/foot with L/R or Front/Back, a prefix
  allowed) and every move is in degrees or fractions of the rig's height, so it fits any figure,
  including one built from PNG art. A waist-up figure offers idle, wave and punch; a figure in
  profile all six; a figure facing out idle, wave and punch (it shifts its weight instead of bending
  its knees). Each passes the studio's own action and anatomy checks as written; loop and planted
  feet are set unless given. `src/deliver/starter-motions.js`, gate `test/starter-motions.test.js`.
- Quality measures in `critique_art` that hold in any style: `joints` (a part that turns off its own
  art swings around a far hinge; one whose pivot its parent does not cover opens a gap the first
  time it turns) and `values` (a drawing of nearly one value reads as one shape small or in
  greyscale). Pictures are not judged where they cannot be drawn. `src/art/critique-quality.js`,
  gate `test/critique-quality.test.js`.

- Limb weights: `paint_weights` takes `mode`. `hinge` keeps each link of a chain rigid and bends
  only in a band at each joint, so an arm or a leg folds at the elbow or knee and the wrist and
  ankle do not stretch like a rubber hose; `bisector` splits a two-bone limb that is already bent
  in its setup pose on the plane that halves the joint angle. `hingeBlend` sets the band width and
  `hingeProfile` its curve (`smoothstep` or `linear`); smoothing is off by default in these modes.
  `distance`, the weighting so far, stays the default. Gate: `test/paint.test.js`.
- Leg anatomy in `critique_animation`: `knee-backwards` (the shin turns toward the toes' side of
  the thigh), `foot-reversed` (the toes point behind the line of the shin) and `foot-toe-up` (a foot
  on the ground standing on its heel for longer than a heel strike). Forward is where the toes point
  in the setup pose, read from the foot's art; a mirrored skeleton is measured in its own space.
  No new tool. Logic in `src/understand/anatomy.js`, gate `test/anatomy.test.js`.

### Changed

- The README opens its pictures with Mod Garage (its menu, its garage and the five period cars) and
  the car pack: sixty cars from the vehicle component, ten bodies in six kit sets, and shows the
  plugin's install lines beside the app and the source.
- The README's pictures are new, taken from the 0.0.5 studio: describing a hero, her clips,
  rewinding clips, onion skin with the curve view, one skeleton in every look, hero, enemy and
  world drawn in the studio, and Inbetween in Godot. The 0.0.1 screenshots are gone, and a gate
  (`test/readme-images.test.js`) keeps `docs/screenshots` to the pictures the README shows.
- The README is a short front page (about 130 lines instead of 326). Connecting an AI in detail, the
  `keyframe` command, every setting and troubleshooting moved to `docs/setup.md`; the gate checks
  that every README link resolves and that every `KS_` setting the code reads is in `docs/setup.md`.

### Fixed

- A tidier studio page on laptop screens. The clip picker no longer shrinks to an empty box under
  about 1400 px; layer, blend and speed, used rarely, sit under one **More** button so the transport
  holds play, clip, onion skin and loop; the keys dock may take 42% of the height instead of 34%; and
  scroll bars are thin and in the theme's colours instead of the system's wide grey bars. Gate:
  `test/transport-layout.test.js`.

- Clean edges in delivered art: a component's parts (figure, vehicle and the rest) now reach past
  their box by what their outlines, drop shadows, paper lifts, blurs and overhanging shapes add, so
  no exported part, atlas region or sprite has an outline cut flat at its edge (a figure's boots,
  head and armour were cut before). A trimmed sprite keeps a 2 px clear border, so no drawn pixel
  sits on the texture's edge. Plain shapes parts (tiles, panels) keep their exact box.

- A blur inside a clip stays inside it. The rasterizer clipped a blurred shape before blurring it, so a
  soft shadow painted inside a part spread past the part's edge as a pale halo. Clipping now comes after
  the filter, as in SVG (the element's own `clip-path` and every clip around it). Found while drawing
  figures with soft inner shading; the dojo background renders unchanged. Gate: `test/soft-blur.test.js`.

- Limb weights: `hinge` and `bisector` no longer give wrong weights when `bones` is listed tip first; the
  chain is used root first and the report says so, and bones that are not one parent line are refused
  (`not-a-chain`). A zero-length tip bone, such as a hand set by click, reaches to the end of the art
  instead of being refused. Gate: `test/paint.test.js`.

- A soft shape (`blur`) kept its blur only in the part's own PNG: the composed SVG (`export_art`
  whole drawing and part files, the `draw_rig` sheet, the live board) dropped the filter. The safe
  subset now keeps the one filter the rasterizer draws, a `<filter>` holding a single
  `<feGaussianBlur>`, and its `filter="url(#id)"` reference inside the part; any other filter is
  still dropped whole. Gate: `test/soft-blur.test.js`.

## 0.0.5-beta - 2026-11-28

Drawing styles (cel, paper, paint), a technique library, bold volume for the side figure, soft shapes; Mika redrawn.

### Added

- Drawing styles (`docs/drawing-styles.md`): anime cel shading, cut paper and papercraft, layered
  2.5D depth and cartoon shape language, each with its sources and rules. Shapes take two
  finishes: `cel` (hard shadow, deep shadow, highlight and rim-light bands cut from the shape by
  the light, the shadow a multiplied hue-shifted tone) and `paper` (a soft lifted shadow, a
  die-cut border, fibre grain, scissor facets, creases). New presets `anime-cel` and
  `papercraft`; light may also come from the left or the right. `write_animation` takes a
  parallax request on a bone's translate (`{ parallax, depth, delay, axes }`) and bakes it to
  keys, for head turns made of flat layers and for scenery under a camera. The renderer draws
  clip paths. Gate: `test/drawing-styles.test.js`.
- The technique library (`docs/techniques.md`): every drawing technique the studio knows as a
  card in one of four families (look, depth, form, output), with rules, measured numbers, the
  settings that do it, a check and sources: clean, cartoon, anime cel, papercraft, painted light,
  pixel art, layered turns and scenes, volume from light, measuring first, views that agree,
  silhouette, anime and game-character proportions, sprites. `style_guide { techniques }` reads
  the index, `{ technique }` one card, and `{ learn }` keeps numbers, rules, checks and lessons
  learned from a reference, a critique or a pick on a card, per user, so they win next time.
  Gate: `test/technique-library.test.js`.
- Bold volume for the side figure: `{ component: 'figure', build: 'side', volume: 'bold' }` lights
  it like an arcade fighter: hard cel bands from one key light in front and above replace the
  soft painted shading, shadows shift hue (warm on skin, cool on cloth), the far arm and leg sink
  a step into the shade, the chin casts a shadow on the chest and a soft contact shadow sits on
  the ground. Opt-in, each setting can be changed. Gate: `test/figure-volume.test.js`.
- Soft shapes: `blur` on a shape (a softness in the part's units) for haze, light shafts, glows and
  out-of-focus foreground. The studio's SVG rasterizer now draws a Gaussian blur filter
  (`feGaussianBlur`); any other filter is still named in `skipped`.
- Paint finish: a third finish next to cel and paper. The shape is laid in from warm light to cool
  shadow, then painted with small marks whose tone follows the light: `stroke` (land, rock, bark),
  `leaf` (clumps lit on their own, leaves over the edge), `stone` (courses over dark mortar),
  `tile` (a tiled roof: round tiles in columns, each casting a short shadow on the tile below),
  `slab` (paving over dark joints; `depth` 0-1 lays it in perspective) and `blossom` (loose
  clusters of five-petal flowers, with nothing laid under them so the sky shows between). Guide or
  per shape: `paint`. Gate: `test/scene-brushes.test.js`.

### Changed

- Mika, the bundled anime example, redrawn with richer eyes, layered twin tails and both arms on
  their own bones (three hand shapes), and seven new reaction clips: tilt, nod, shy, giggle, cheer,
  talk, pout and look_around. Her head turns are 2.5D layered: each head layer slides by its own
  depth (the nose furthest, the back hair and tails against the turn, the far eye closing in on
  the nose) and the hair layers arrive a frame or two late.

### Fixed

- Pixel art: a see-through area (a soft ground shadow) is left out instead of becoming stray solid
  pixels. Gate: `test/pixel.test.js`.

## 0.0.4-beta - 2026-11-28

Path constraints, onion skin and a curve view; a 3D look for sprite stacks in Godot; dashed outlines; the asset catalog.

### Added

- Dashed outlines: a shape's `dash: [on, off]` draws its stroke as dashes (lines, rectangles, circles,
  ellipses, polygons and stars), and `export_art` `trim: false` keeps every part PNG at its full
  box, so tiles and nine-slice panels line up without offsets.
- The asset catalog (`find_assets`, served by default): every image, atlas, skeleton, drawing,
  Aseprite file, sound, font, model and Godot scene in the open project, the bundled library and
  the owner's own asset folders (kept in the studio's list, `assetFolders`), found by words in
  any language's letters. In the project it knows what uses what (a skeleton its atlas or loose
  images, an atlas its pages, a drawing its library items, a Godot scene its `res://` files, any
  JSON the files it names), so it names what nothing uses; and it tells what was added, changed,
  moved or removed since the last look, until marked seen. Nothing is written beside the files it
  reads: the snapshot lives in the studio's own state folder. The page's Assets panel shows the
  same catalog.
- A 3D look for sprite stacks in Godot, off by default: height shade (`KeyframeStack.shade`,
  `shade_top`), a perspective lean away from the middle of the screen
  (`KeyframeStack.perspective`), and sun shadows with each pile's own outline from the new
  `KeyframeStackShadows` node, which export_art ships beside `keyframe_stack.gd`. A pile's redraw
  is now only draw calls (slice rects and colours are cached), so panning with the lean on stays
  cheap.
- Path constraints on the studio's own engine: bones laid along a path attachment (open or
  closed, constant speed or not, weighted and deformed too), every position, spacing and rotate
  mode of Spine 4.2, keyed by path timelines. Inherit timelines and skin-only bones and
  constraints are evaluated as well, so no Spine 4.2 file needs the Spine add-on to pose or bake
  any more. Godot bakes the bones a path or an inherit key moves.
- Onion skin on the stage: faint ghosts of the clip a few instants before and after the moment
  shown (the Onion skin switch in the transport).
- A curve view under the key ruler: click a bone lane's name to see that channel's values over
  the clip, eases included, with its keys and the playhead. Read-only.

## 0.0.3-beta - 2026-11-27

The engine plays everything a game needs: layers and crossfades, physics and transform constraints, flipbooks; particle effects, pixel-art export and Aseprite import; Godot blends, live physics and eased layers.

### Added

- Live physics in Godot: `export_godot` with `physics: "live"` leaves the physics bones unbaked and
  the add-on's rig runs the studio engine's own spring every frame, after the AnimationPlayers, so
  a scarf, a ponytail or a cape also trails the game moving the character, not only the clips.
  `reset_physics()`, `live_physics` and `step_physics(delta)` on the rig. The gate runs the
  add-on's GDScript spring against the engine.
- Godot layers ease in and out: `play_layer(clip, seconds, fade_out)` blends in from the clip
  beneath and, for a clip that plays once, back out over its last `fade_out` seconds;
  `stop_layer(seconds)` eases any layer off and stops it, so a looping overlay (a carry pose, a
  wave) can end without a cut. The fades count the layer's own clock, so a player advanced by
  hand, slowed or paused stays in step.
- Aseprite import: `draw_rig` with `aseprite: { file }` builds a rig from an `.aseprite` or `.ase`
  file in the project, read with the standard library from the published file format (RGBA,
  grayscale and indexed sprites, linked cels, groups, both palette chunks). Each visible layer
  becomes a part drawn pixel for pixel (one rig unit is one pixel); a layer whose cels change
  becomes a flipbook of its distinct cels; every tag becomes a clip that plays its frames forward,
  reverse or ping-pong at the file's own frame durations, hiding a layer where it has no cel.
  Layer and cel opacity and the multiply, screen and addition blends are kept; hidden, reference
  and tilemap layers are left out and listed. `layers` places bones on layers (pivot, parent,
  physics) so pixel parts can be animated with bones too. Importing again keeps the clips
  written since. The source file is only read.
- Godot clips blend the way they do in the runtimes: every clip holds at rest the bones, colours,
  draw order and flipbooks other clips move and it does not (a hand bent by a palm strike no
  longer stays bent in the next clip), and `play_layer` plays a clip without those holds; each
  rotation track starts within half a turn of rest, so a crossfade never spins a limb the long way
  round; `crossfade` into the clip that is playing starts it again with a blend (a second jab).
- Pixel-sharp display: an atlas page whose filter magnifies with `Nearest` is drawn without
  smoothing wherever it is blown up, on the stage, in the standalone player, in rendered frames
  and in Godot (`texture_filter` nearest), as the runtimes draw it. Imported pixel art uses it.
- Pixel art: `export_art` with `pixel` writes the parts, the sprite sheet and clips as pixel art
  into `<name>-export/pixel/`: every pixel one colour of a palette (found from the drawing, 16
  colours by default, or given), fully opaque or clear, no anti-aliasing; a pixel takes the colour
  most of it shows, and a clearly darker line keeps its share. Parts and frames share one palette
  (`palette.hex`, `palette.png`); an optional one-pixel outline and a whole-number blow-up; pivots
  stay true and the maps say `filter: nearest`.
- Particle emitters: `add_effect` kind `emit` simulates particles once (launched from a point,
  circle, ring, rectangle or line; pulled by gravity and slowed by drag; scaling, turning, tinting
  and fading over their lives) and writes them as ordinary bones, slots and keys whose bezier
  handles carry each particle's velocity, so the path is exact and every player shows the same.
  Particles stay where they were let go (or ride the bone with `follow`), share slots when their
  lives do not overlap, and a looping emitter wraps its lives around the loop with no seam.
  Ready-made recipes: sparks, shockwave, smoke, dust, fire, embers, magic and confetti.
- A bundled effects pack (`assets/library/keyframe-vfx`, MIT): white, tintable dots, glows,
  sparks, streaks, puffs, rings, flares, slashes, shards, flames and confetti. An emitter that
  draws one gets it on the delivery's own atlas page (`<delivery>_fx.png`) and a section in the
  delivery's atlas; the base's atlas is never changed, and later writes keep the page.
- Multi-track playback on the studio's own engine (`Mixer`): crossfades between clips, layers on
  higher tracks with an alpha (a punch over a run keeps the legs running), additive layers, a
  fade-out when a track is cleared, queued clips, and start, complete, end and event callbacks.
  The web player gains `layer()` and `clearLayer()` and crossfades on `play(name, { mix })`; the
  standalone player and the stage have a layer menu and a blend switch; `see_animation` renders
  a planned crossfade (`then`) or layer (`layers`).
- Physics constraints (hair, tails, capes), transform constraints and IK softness are evaluated by
  the studio's engine, so they play, render and bake without the Spine add-on; only path
  constraints still need it. Physics is the studio's own damped spring on Spine's parameters,
  deterministic: the same instant gives the same pose however it is reached.
- Sequences (flipbooks): a sequence attachment plays its frames in every mode (hold, once, loop,
  ping-pong and reversed), in the engine, the players and Godot (texture tracks). `draw_rig`
  parts take `frames` (a flipbook drawn frame by frame: fire, smoke, an eye) and `physics` (the
  part swings on a physics constraint).
- Godot: physics and transform-driven bones arrive baked into their tracks (a looping clip is
  recorded on its second lap so the seam holds); `KeyframeRig.crossfade(clip, seconds)` and a
  `blend_time` setting.

### Changed

- A drawing holds up to 128 parts (was 64), so a dressed figure with its wardrobe fits; `draw_rig`
  still takes up to 64 per call, and `merge` adds the rest. An Aseprite file may have as many
  visible layers.

### Fixed

- Planted feet (`write_animation` `plant`) keep each knee bending the rig's own way for the whole
  window: its drawn bend, or over the toes for a leg drawn straight, or the clip's bend at the
  start. A deep crouch, or a leg keyed straight or bent back, no longer folds a knee backwards or
  flips it between frames; the baked turns start within half a turn of the setup pose.

## 0.0.2-beta - 2026-11-27

Game characters and clips: a dressable side-view figure, animation events and loops, and sprite stacks for top-down games.

### Added

- Sprite stacking: a part drawn with a height band (`stack: [from, to]`, optional
  `taper: [bottom, top]`) is a cut through an object seen from above. `export_art` kind `stack`
  cuts the drawing into one slice per pixel of height (smooth walls, a contact shade near the
  ground), writes the strip with its pivot, a sheet pre-turned to `turns` angles (returned as an
  image to look at) and the Godot add-on's new `KeyframeStack` node that piles the strip, turned with the node and under a turning camera.
- Animation events: a clip can fire named moments (a hit's contact frame, a footstep) through
  `events` keys; `write_animation` defines every fired event in the delivery (with defaults given
  in its new `events` argument, the base's own definitions winning). Events reach Godot (the
  rig's `keyframe_event` signal), the web player (`on('event')`, with the defaults) and Spine JSON.
- Loops: `write_animation` takes `loop` (kept with the clip in the delivery) and `export_godot`
  takes `loops` per clip, so a one-shot that ends in its first pose (a cross, a block, a step)
  plays once in Godot and fires `animation_finished`. More fight moves are one-shots by name.
- Wardrobe for the side figure (`bare: true`, `wear: [...]`): a bald, shaped body; hair in seven
  styles; shirt, trousers, boots; head-wear (headband, beanie, cap, hat, glasses, shades, moustache,
  beard, mask); plate armour piece by piece. Each item is its own part, shown or hidden by the game.

## 0.0.1-beta - 2026-11-24

The first public release: an open-source, AI-assisted 2D skeletal animation studio. You describe
the motion; your AI (the built-in Director, or any MCP client) writes it as animation JSON
compatible with Spine 4.2; the studio plays it on its own engine, checks it, critiques it against
the animation principles and saves it beside your file, which is never changed.

### Highlights
- Thirty self-describing MCP tools any model can use, with the animation principles built in as rules with numbers.
- Two equal sides: draw like an art director (a style guide per project, parts drawn from components and shapes, an art critique with a contact sheet, exports as PNGs, sprite sheets, clean SVG and a web player) and animate like a senior 2D animator (clips measured against the minimums of their action, planted feet, follow-through, effects).
- The studio's own engine: no Spine code and no Spine license needed. The official Spine runtime is an opt-in add-on that states its license.
- The built-in Director and its team: the studio drives your installed Claude Code (Codex and Gemini best effort) from its chat panel, isolated from your other work; an Art Director, a Senior Animator and a Researcher can work under it, each with its own agent, model and tools.
- The subject comes first: the studio proposes what a skeleton is (character, prop, UI, effect) and what each clip is for, and judges the motion by it.
- Dressable characters: a side-view game character with swappable armour and weapons, a stance and an attack per weapon, and upper-body clips to layer over a run.
- Keyframe for Godot: a Godot 4 add-on that imports the animation as Godot's own nodes and tracks, with a runtime API for looks, weapons and upper-body layers; a standalone HTML player.
- One result file per rig, updated in place, with the last 20 versions a click away; your own file is never changed.
- Learning from a reference video: measure one element's motion and put it on a bone.
- A new brand and app: Projects, the first run, the studio with key lanes, Draw mode and Settings, in dark and light, English and Turkish.
- Six showcase examples: Mika, Pip, the reward chest, the play button, the coin burst and the Warrior.
- The opening: the brand mark's intro, drawn and animated with the studio's own tools.
- A Windows app: portable or installed, Node bundled, opens in the default browser, and updates installed on the owner's word after a checksum check (`docs/desktop-app.md`).

### Added
- Connecting Claude Desktop is one click: Settings > AI connection (and the first run) has Add to Claude Desktop, which adds the studio to Claude Desktop's config, keeps the other servers and saves a backup first. The Claude Code line now adds the studio for every folder (`--scope user`).
- The Windows app (`npm run package:win`): a portable folder and zip with Node bundled, a launcher without a console that opens the studio in the default browser, a per-user setup with Start menu and desktop shortcuts and an uninstaller, and data kept in `%LOCALAPPDATA%\Keyframe Studio` so updates never touch it. The studio stops a few minutes after its last page is closed; the launcher goes back to the previous version if an update fails on its first start.
- Updates for the Windows app: Settings > About and a header pill say when a newer release is out, show its notes, and install it on the owner's confirmation; the package must match the release's `SHA256SUMS.txt`. The check can be turned off and stays quiet while there is no release.
- The `keyframe` command: `keyframe [folder]` opens the studio, `keyframe mcp [folder]` runs the MCP server, `keyframe setup [folder]` writes the folder's `.mcp.json` so `claude` started there works on it, `keyframe run <tool>` calls one tool. The Windows app puts it on the user's PATH.
- Outside AI clients are seen: the top bar names one (Claude Code, Claude Desktop...) on its first tool call, not only when it chats, and a line under the bar says when it works on a folder other than the open project, with Open it.
- Open a folder shows the system's own folder window (Windows, macOS, and Linux with zenity); the path box stays. The top bar says Open a project while none is open.
- `export_godot` is served by default (thirty tools): Godot is the first engine target.
- An example opened from Projects carries the brief its clips were proven by, so the studio judges the copy exactly as the build did: every clip "good", no warnings.
- The opening has a longer clip for the README and the launch, `reveal`: the amber key hops in and leaves an onion skin of itself on each spot it leaves, the mark's two ghosts, then lands in the lockup with a squash and a flash. The opening is now built through the studio by `examples/kit/opening.js`.

- Versions are stated plainly (`docs/concept.md`): a base has one result file (`<name>_v2.json`) that every change updates, so a game keeps loading one name; the last 20 states are kept as versions to go back to. The delivery card says so.
- The Director has a team: an Art Director (draws, keeps the style guide, checks the art), a Senior Animator (writes and polishes motion) and a Researcher, each set up in Settings with its own agent and tools. The Director hands one of them a task with `ask_team` and gets its answer back, then checks the work before it replies; the helper's answer shows in the chat too. The Illustrator slot is now the Art Director.
- A large-rig gate: a 240-bone rig goes through read, write, check and critique in tens of milliseconds each (`test/large-rig.test.js`).
- The delivery card has an HTML player button: one self-contained page that plays the delivered skeleton in any browser (`GET /api/player`).
- Godot export keeps clipping masks: a clipping attachment becomes a `Polygon2D` mask that shows only the slots it clips (Pip's eyes stay inside their whites).
- The Godot rig's `play_layer` copies the AnimationPlayer's process mode (not its speed, so a faster run does not hurry the punch), so a game that advances the player by hand advances the layer the same way.
- Live drawing: `draw_rig` can draw a rig part by part (`merge: true`), and the Draw board shows each part being drawn as it arrives: outlines traced, then fills, with the part's name and the view following it. Replay, a speed menu and an instant mode (also used when the system asks for reduced motion).
- The drawing side, as deep as the animation side (`docs/drawing.md`):
  - `style_guide`: a per-project art direction (palette by role, outline weights, radii, light, grid, type, sizes) with three presets.
  - `draw_rig` draws from UI components (button, icon button, panel, popup, progress, toggle, badge, icon) and parametric shapes in the guide, with labels in a built-in stroke font and a 30-glyph icon family; states (hover, pressed, disabled, on/off) become other looks of one slot; `restyle` redraws a drawing in a changed guide; `as: "artboard"` draws designs that are never rigged.
  - `critique_art`: palette drift, outline weights, alignment, silhouettes at small size, states too alike, contrast; writes a contact sheet.
  - `export_art`: trimmed PNGs per part and state at any scale with pivots, sprite sheets with a JSON map, clean SVG, and clips as PNG sequences and sheets.
- `export_art` kind `web`: an embeddable player for web pages and HTML games (`keyframe-player.js`, one classic script): `KeyframePlayer.create(canvas, ...)` with play, stop, pause, seek, speed, `setLook` for drawn states and `start`/`complete`/`loop`/`event` listeners, and a `<keyframe-player>` element.
- `critique_animation` holds a figure to the minimums of its action (`src/understand/actions.js`): a strike moves the body behind it, winds up, lands fast and holds the hit; a jump rises a quarter of the height after a crouch; a hop falls into the ground instead of floating; a wave clears the head and swings; an idle breathes; a walk bobs. UI parts, effects and props are not judged as a body.
- `critique_art` answers with an image of the drawing: the whole drawing assembled, then every part and state, so an agent sees static art and artboards without a clip. It also checks text: cut off by the part's edge, spilling out of its shape, off the middle, or shrunk to fit.
- `critique_animation` flags a limb that comes apart from the part it hangs from (`limb-separates`): an arm translated off the shoulder, or a pivot in the middle of a limb.
- A `clean` style preset, now the default: no dark outline, only a thin edge a shade darker than each fill (`stroke.color: "tint"`), gentle radii, a soft top light and a light shadow. The thick-outline cartoon look stays as the optional `casual-game` preset.
- The `figure` component draws a waist-up character by default (`build: upper`): a torso that breathes at the waist, a head, eyes as their own part so they blink, hair behind, and tapered arms with hands. The full-body `kid` and `adult` builds are there when a full body is asked for.
- A side-view `figure` (`build: side`) for platformers and side-scrollers: a character in profile facing right, its far arm and leg behind the body a tone darker, every limb in three parts turning at its joint, the body carrying everything from the hips. The Director picks the view from the use: profile for a game character that runs and jumps, waist-up and facing out for dialogue and portraits.
- Clip exports are ready for a game: every clip of a skeleton is framed alike (same size, feet on the same pixel row), the sheet's map gives the ground origin (`meta.origin`, each frame's `pivot`) and whether the clip loops; a loop leaves out its closing copy of the first frame, and `loop: false` marks a one-shot such as a jump.
- The PLAY button, the reward chest and the coin burst examples are redrawn in the clean look: soft gradients and a thin edge a shade darker than each fill instead of a thick dark outline. The examples build judges each clip as its brief's subject (a button is not held to a body's idle).
- Mika waves the way people do: the elbow out to the side and the forearm upright beside her face, instead of folding the arm over her head. `critique_animation` now reads a wave at the face (the hand's tip up to the eyes or higher), not above the top of the head.
- The side-view figure dresses for a fight: `armor` (plate or leather) adds a helmet, a cuirass and a pauldron, bracer and greave on each side, each with the other material as a state, and `weapons` puts a sword, spear, bow or axe in the near fist as one part whose other weapons are its states. One skeleton, swapped outfits and weapons, a stance per weapon.
- `critique_animation` reads a strike in the direction the limb travels at its fastest, so a sword raised overhead to wind up is read as a wind-up, not as the hit.
- A Warrior example (`examples/showcase/warrior`): the side figure in plate armour with a sword, spear, bow and axe in one slot, a stance and an attack per weapon, a punch, a run and a jump, with sprite sheets for every clip; the feet stay planted through every stance and attack.
- A `smooth` curve for cycles: each key is passed at speed (a spline through its neighbours, wrapping a loop's seam) instead of easing to a stop at every pose. `critique_animation` flags a walk or run whose legs halt mid-swing (`stop-start`), a run that never leaves the ground (`no-flight`), and an idle or a cycle leaning the whole clip (`constant-lean`).
- The Warrior stands upright and runs in one flow: contact, down, passing and push-off with a moment in the air, the hips leading and the knees, feet, arms and head trailing.
- `write_animation` `plant` takes `on: "<bone>"`: the planted point travels with that bone (`at` in its units), for a back hand that stays on a spear shaft or the nock of a bow while the weapon moves; the hand keeps its angle to that bone.
- The Warrior holds the spear in both hands (the back hand rides the shaft through the stance and the thrust), and its shot nocks an arrow: the bow brings an `arrow` part and a drawn look (`weapon_drawn`), the drawing hand holds the nock with the elbow back, and the arrow leaves on the release (every other clip hides it).
- The Warrior throws a one-two: `punch` with the near fist and `punch_cross` with the far one, quicker (0.45 and 0.5 s) and chainable from the guard, plus `punch_upper` and `punch_cross_upper`, upper-body layers to play over the run or the jump so a punch no longer stops the player. `critique_animation` leaves the weight of a clip named as a layer (`_upper`, `_layer`, `_overlay`) that keys no core or leg bone to the clip beneath.
- Settings › AI connection picks the model each slot runs; Claude Code runs `sonnet` by default (lower cost per turn), and "the app's own default" leaves it to the CLI.
- The live row says which step was done last between tool calls ("Thinking · after write_animation (step 2 done)") instead of a bare "Thinking".
- The studio moves to the next free port when another program holds 8731, and an agent CLI that is installed but not signed in says to run it once in a terminal and sign in.
- Godot: `play_layer(clip)` on the rig's root plays an upper-body clip on a second player over the running one.
- Godot: an imported rig changes outfits and weapons at run time (`set_look`, `set_attachment`, `get_attachments` on the rig's root); every look of every piece is imported, and a clip that keys a slot (each Warrior stance keys its weapon) shows what the clip says.
- The Warrior's armour fits the body: the cuirass follows the torso's outline with no shirt showing at its edges, tassets cover the thighs, and the bracers taper with the forearms.
- The Warrior ships ready for Godot (`examples/showcase/warrior/godot/`): drop `warrior.kfscene` into a project with the add-on, and set the rig's **Look** and **Weapon** in the Inspector or from code.
- Godot hookup polish from a real Godot 4.7 check: the Warrior's run and jump keep whatever weapon the game set (only stances and attacks key it), `weapon = ""` puts the weapon away, `look = ""` brings back pieces that were taken off, the rig indexes its slots once, and the Warrior gains `idle_unarmed`, `idle_axe` and `attack_axe`.
- Planted feet: `write_animation` `plant` keeps a foot (or a hand) on the point it stood on while the body above it moves, for a punch, a lean, a crouch or a landing. The shin and thigh are solved as two-bone IK on the studio's engine and baked to plain rotate keys, so every runtime, a sprite sheet and Godot play it alike; the answer says how far each leg had to stretch and warns when a foot had to lift. `critique_animation` flags a foot that slides along the ground while it stands (`foot-slide`), and judges the rhythm the author wrote, not the solver's keys.
- A weak critique is never passed off as done: `reply` refuses "ready" after a "faulty" critique, and after a "mechanical" one unless `weak` tells the owner plainly what is still weak.
- The prove step is enforced: the studio keeps a ledger of what was written and what proved it (`.keyframe/proof.json`). `reply` refuses work "ready" for a clip that was not checked with `check_skeleton` and critiqued with `critique_animation` after its last write, or a drawing not critiqued with `critique_art`; a Director turn that ends with unproven writes says so in plain words.
- The Draw settings edit the words and colours of a part the AI drew from a component or shapes (a title, a label, a body line, a fill, by palette role or a custom colour); the part is drawn again in the style guide and keeps where the owner put it.
- `export_art` sheets keep clear pixels around every sprite and clip frame (`padding`, default 2), so nothing bleeds when an engine filters the texture.
- Parts reach the page as safe trees (`src/render/svg-safe.js`): only shapes, groups and gradients survive, so nothing in a drawing can run.
- The opening (`examples/opening`) is the brand mark's intro, made with the studio's own tools: `draw_rig` drew the ghosts, the key and the outlined name; `write_animation` and `add_effect` wrote `intro` (1.2 s: the key flies in and leaves its onion skins, lands with a ~10% overshoot and a soft flash, the name rises under it). The splash is always on the dark ground. `docs/brand/intro.gif` and `intro.html` (the standalone player) carry it into the README; `docs/brand/social-preview.png` is the repository's 1280 x 640 card. A gate (`test/opening.test.js`) holds it to the brand.
- Draw mode in the page (the drawing board): a tools rail (select, ellipse, rectangle, pivot, ask the AI), the parts list, a canvas with the bones and the selected part's pivot, and part settings (name, fill, outline, size, position, pivot, what it moves with, order). "Use in the project" builds the rig through `draw_rig`, and the stage shows it.
- The built-in Director shows what it is doing: a live row with its phase (thinking, reading, writing, checking, answering) and tool, the seconds, its answer as it streams, and a Stop button. A stopped turn is marked, and the next turn is told the stopped request is cancelled. The steps bar follows what the run really does.
- The project switcher shows the project's own picture when it has a `preview.png`.
- Reference docs: `docs/tools.md` (every tool, its arguments and an example, written from the definitions by `npm run docs:tools`; a gate keeps it current), `docs/format.md` (every file the studio reads and writes) and `docs/godot.md`.
- The asset library (`assets/library`, Phase 4): bundled 2D packs, each with its license, author and source in `pack.json`, taken only under CC0, MIT or CC BY (credited in NOTICE; a gate checks it). The first pack, "Keyframe basics", has eight props and effect sprites in the studio's style. `draw_rig` takes an item as `svg: "asset:<pack>/<item>"`; `GET /api/assets` lists the packs for the page.
- `draw_rig` (Phase 4, #24): placeholder art drawn as SVG parts (placed, pivoted, parented, back to front) becomes a rig the studio plays at once: a Spine 4.2 skeleton whose setup pose is the picture, its atlas and page, and `<name>.parts.json` to rebuild from. The studio draws the SVG itself (`src/engine/svg.js`: shapes, paths, transforms, gradients, strokes, opacity; it matches Chromium to within 1/255 on average) and names what it does not draw. A redraw keeps the clips already written. `start_here` sends an empty project to it. 26 tools are served by default.
- `add_effect` (Phase 4): bursts, trails, flashes, glows and shakes written as ordinary bones, slots and keys, so the studio, the Godot export and any Spine runtime play them the same and every key stays editable. A core tool; 25 are served by default.
- `measure_reference` reads a reference as animation (`reading`): its beats in the principles' terms (anticipation, main move, peak, overshoot and settle, holds) and `restage`, the `apply_motion` speed and amount that fit it to the clip's seconds in the brief and to the size the subject is shown at (issue #19).
- The brief (`brief`, a default tool): the studio proposes what a skeleton is (character, creature, prop, UI, VFX, scene) from its bones, slots and blend modes, and what each clip is for (idle, loop, action, reaction, transition, reward); the agent confirms it once into `.keyframe/brief.json`, and `critique_animation` then judges each clip by its loop flag, its display size and the subject's preset.
- Keyframe for Godot (`integrations/godot`): a Godot 4 add-on that imports `.kfscene` files as Skeleton2D, Bone2D, Polygon2D and an AnimationPlayer whose clips are Godot's own tracks (bezier tracks keep the authored handles; IK, inherit modes and shear are baked and reported). `export_godot` and `npm run godot` write the scene; `test/godot.test.js` plays it the way Godot does against the engine. A demo project is included.
- A standalone player: `export_player` (and `npm run player -- <skeleton.json>`) writes one HTML file with the engine, the skeleton and its art inside that plays by double-click, with no studio, server or network.
- The embedded agent (`src/agent`, `docs/agents.md`): the chat panel drives the owner's installed agent CLI headless (Claude Code first; Codex CLI and Gemini CLI best effort), so no second terminal is needed. The director slot answers the owner's messages in the conversation and resumes its session per project; extra slots (illustrator, researcher, any role) have their own CLI, tool scope and brief. Each run gets only the studio's MCP tools (the server's new `--only`), the project folder as its working folder and no credentials. Routes: `GET /api/agent`, `PUT /api/agent/slots`, `POST /api/agent/run`, `POST /api/agent/stop`; `/api/state` carries the slots in `agent`.
- Five showcase examples in `examples/showcase`, each with a `brief.json`, a README, a 480 x 360 `preview.png` and its own gate (`test/example-<name>.test.js`): Mika (anime girl: idle, happy, surprised, a wave on a newly cut arm), Pip (full-body kid on IK: idle, jump with a land event, walk, cheer), the reward chest (drop, rattle, open, three cards on their own events, a glow loop), the PLAY button (idle, hover, press, release, disabled, and a badge on track 1) and the coin burst (eight coins into a counter with a `coin_land` event each, sparkles on track 1). Every clip passes `check_skeleton` and `critique_animation` with no warning, and the official runtime poses it as the engine does.
- `npm run examples` rebuilds them with the kit in `examples/kit` (ES modules, standard library only: its own rasterizer, atlas packer and rig builder; clips written through the studio's tools).
- The studio's own engine (`src/engine`): bones with every inherit mode, curves, IK, meshes, deform, clipping, draw order, skins and events, posed exactly as the official Spine runtime poses every shipped skeleton (`test/engine.test.js`). The studio, its tools and the page play on it with no Spine code and no Spine license.
- The Spine add-on (`docs/addons.md`): off by default; turning it on (Settings, or `npm run spine-addon -- --accept-license`) shows that it needs the owner's own Spine license, then downloads Esoteric Software's npm package, checks its pinned integrity and keeps it in the user's app data. It adds the official verdict, transform/path/physics constraints, physics baking and binary `.skel`. Turning it off deletes only its files.
- `check_skeleton`, `scan_project`, `see_animation` and `sample_animation` name what the engine does not evaluate yet (`notEvaluated`) instead of pretending; `check_skeleton` and `scan_project` add the official verdict when the add-on is on.
- Rig conventions: `read_rig` lists what the owner's clips always switch together (a closed lid hides the eye and pupil), `critique_animation` flags a clip that breaks one, and `write_animation` reports it in its answer.
- `write_animation` answers with the clip's `duration` and with `prove`: the check, critique and look calls (with the moments worth looking at) to run before calling a clip done. Rig conventions name the in-between attachments the owner's clips use (a half-closed lid) for a softer switch. Notes that ask for nothing are level `info`.
- The direction of the studio as five phases in `docs/roadmap.md` (decided 2026-11-24): tools
  any AI can use, a native engine with Spine as an opt-in adapter, understanding the subject before
  animating, drawing and VFX, and a brand with a professional app.
- Every tool says when to use it (and when not), carries an example call that passes its own schema
  and names what comes next; `help` returns all of it and the listing carries "Use when". A gate
  checks every example and every argument description.
- Every refusal carries `fix` (how to get past it) and, for argument problems, a call that works.
- `critique_animation` is on the default wire and measures the animation principles: overlap, ease
  variety, squash volume and placement, loop seams, twinning and the readability floor (warnings).
- `start_here` returns what the studio can do and the animation principles as writing rules with
  numbers, plus the timing of common clips (`src/understand/principles.js`).
- `npm run connect` prints the connection lines for Claude Code, Codex, Gemini CLI, Cursor, VS Code,
  Windsurf, Claude Desktop and any MCP client, and `--check` proves the server answers a real MCP
  handshake. `docs/getting-started.md` walks a first session.
- `docs/roadmap.md`: Now, Next and Later by theme, the v1.0 public release criteria, and an issue per
  Now and Next item.
- Quality gates in CI: ESLint, a TypeScript check of the JSDoc (`checkJs`), coverage thresholds and a
  browser smoke test of the core flow (page, server, an MCP agent, the conversation).
- `npm run dev` (restarts on server changes), `npm run doctor`, `npm run check`.
- One contract for optional add-ons (`src/core/addons.js`, `docs/addons.md`); Settings now lists the
  Spine CLI too.
- `docs/development.md` (workflow, conventions, releasing), `docs/addons.md`, and data flow,
  invariants and extension points in `docs/architecture.md`.
- Labels and milestones as files (`.github/labels.json`, `.github/milestones.json`) applied by a
  workflow; a release workflow that publishes the CHANGELOG section of a pushed tag.
- A formatting gate for `.editorconfig`, and gates for the version, the CHANGELOG and the
  no-runtime-dependency rule.
- Settings lists the optional add-ons (ffmpeg, yt-dlp): whether each is installed, what it adds, how to install it.
- A privacy gate: no machine-local config, secret, recording or home-folder path is tracked.
- The MIT license for the studio's own code; the vendored Spine runtime keeps its own license.
- `/api/health` liveness answer; `KS_PORT`, `KS_LOG_LEVEL` and `KS_LOG_FORMAT` settings.
- A levelled log on stderr for the page server and the MCP server.
- `SECURITY.md`, `CONTRIBUTING.md`, issue and pull request templates, Dependabot for actions.
- A gate that every script in the tree parses.

### Security
- The built-in Director never reads the owner's own instructions: Claude Code runs with `CLAUDE_CODE_DISABLE_CLAUDE_MDS=1` and a `claudeMdExcludes` lock (no global or folder CLAUDE.md), no user settings, hooks, slash commands or auto-memory. An opt-in gate proves it against the real CLI with a planted codeword (`test/agent-isolation-real.test.js`). Codex and Gemini get the equivalent.

### Changed
- The sample in Projects is now Mika (`examples/showcase/mika`) instead of the cat.
- Retired the cat, dog, bunny, panda and kid heads, the menu icons and the victory sequence with their kit scripts; the anime and human rigs live on as Mika and Pip. The features they covered stay gated on fixtures: `test/fixtures/face` (the face rig and follow baking), `test/fixtures/body` (the IK body) and `test/fixtures/banner` (a painted mesh ribbon).
- The studio is plain MIT: the vendored Spine runtime and the license exception are gone (`NOTICE` explains the add-on). Tool descriptions and the agent instructions describe the studio's own animation JSON (Spine 4.2 compatible), not a Spine-only workflow.
- `export_binary` refuses with `spine-addon-off`, writing nothing, while the add-on is off.
- Without yt-dlp the link field beside the reference is not shown, instead of a disabled field and an install paragraph.
- The personal showreel composition was removed from `examples/kit/reel`; `.gitignore` covers secrets, recordings and project working folders.
- The page starts in English; Turkish is an opt-in language. All documents are English.
- The page server is split into a route table, a response module and a state reader; every
  response carries security headers and a content security policy.
- Error codes map to their HTTP status (404, 403, 409, 413, 501); unexpected failures are a
  plain 500 with the details in the log only.
- The page script is split into modules by what each part looks after.
- On a phone the conversation sits right under the stage.
- CI runs on Linux, Windows and macOS with Node.js 18, 20, 22 and 24.

### Fixed
- Settings' connection line kept naming the built-in Director after Turn off; it now follows the same rule as the top bar and is redrawn on every update.
- After the built-in Director was turned off, the top bar kept saying an AI was connected for a minute and a half; its own stamps no longer count as an outside client.
- The install hints in Settings were partly English in every language; the sign-in step now comes from the page's language.
- Settings' Stop did nothing on an idle agent (it only interrupts a turn at work); an idle agent now shows Turn off.
- The Windows setup and Install.cmd call PowerShell by its full path, so they work when PATH is cut down.
- Switching the language redraws the agent slots and the update box too, so no role name stays in the language the page started in.
- The copies `export_art` writes into `<name>-export/` are no longer taken for project skeletons or drawings, so the stage stays on the delivery after an export.
- A project that holds only a studio result (`hero_v2.json` without `hero.json`) can be written: the result is updated in place with a backup, the answer says the base is missing, and `start_here` points at the result instead of suggesting a new drawing.
- A clip with a field from another format (`duration`, `loop`, `fps`, `name`) is refused with the reason and what to do instead.
- What the embedded Director (or a helper) says through `reply` carries its slot in the conversation, like its final answer.
- An effect added with `add_effect` (its bones and slots) is kept when a later `write_animation` rebuilds the delivery from the base; before, the next write was refused because a clip keyed the effect's slot.
- Draw: a new part hangs from the root instead of the part that happened to be selected.
- Godot: a slot drawn empty (the arrow) no longer logs a missing-meta error when the look changes.
- Planted limbs turn the short way between baked keys: a solved angle crossing ±180 no longer spins a limb a full turn.
- Calling an advanced tool (such as `export_godot`) without `--all` now says so and how to turn it on, instead of "Unknown tool".
- One-shot clips play once: a clip named for a jump, an attack, a hit or a reveal no longer loops in the Godot addon or in a sprite sheet's map just because it lands back in its first pose, and a cycle whose length is not on the fps grid (a 0.6 s run at 12 fps) is still found to loop and is cut into frames that cycle exactly.
- The web player no longer grows a canvas that has no CSS size on every frame at a display scale above 1; it keeps the canvas at its laid-out size.
- A text shape takes its `fill` as its colour (it was saved and not drawn), and on the Draw board a popup's title tab or action button edits its own colour instead of the whole panel's.
- Text is set to fit the shape it sits on and centred on its ink; a popup's title ribbon is measured from its title, so "YOU WON 250" is no longer clipped.
- The Draw board never loses the AI's drawing: Undo back to the saved drawing is no longer an unsaved change, a drawing the AI changes while the board holds edits shows a notice (load the AI's version, or keep yours as a copy), and the board's save is refused if the AI drew on the file since it was opened.
- Labels and popup text pick the readable text colour for their fill in every style.
- Pip's jump rises a quarter of the body's height (it read as a hop); Mika's wave clears her head.
- The privacy gate no longer reads image file names such as `ui@3x.json` as e-mail addresses.
- The Draw board shows parts whose SVG has no `xmlns`.
- A drawing the AI makes shows on an open Draw board at once, and the board fits it again once it becomes visible.
- The Draw settings panel has a readable label; every key the page's markup names is now checked against the English catalog.
- After a project switch the stage and the delivery card no longer keep the last project's file; a stage menu lists every skeleton of the project, so a rig drawn in Draw mode can be put on the stage in a project that already has one.
- The chat no longer says "No AI is connected" while the built-in Director is ready, and Settings counts the Director as connected; the slots show only the open project's activity and errors, and a Stop is not shown as an error.
- The first run leads with the built-in Director (with whether Claude Code is installed, and a button to Settings); the MCP lines for other clients come second, folded.
- Draw mode writes numbers with a point in every language (a number field showed the system's decimal comma).
- The installed app's service worker is registered once the studio answers, not while it is still starting.
- A double click to skip the opening no longer opens an example under it on the first run.
- The stage frames each clip on its own (the setup pose and everything the clip draws, sampled 30 times a second), so a small overlay clip is not lost in a big clip's box and an arm at its lowest is not cut off.
- The e2e run always ends: the browser quits through DevTools, every child is freed, and a last guard ends a held process.
- One spelling, "license", everywhere (the add-on flag still accepts the British spelling).
- `see_animation` and `see_reference` say the frame width range (64 to 640) in the short tool listing.
- The opening no longer shrinks while it plays: its state class was `live`, which the chat's live row styles with margins; it is now the splash's own `playing`.
- Windows: the Director starts out of the box when `claude.cmd` runs `claude.exe` (it is started directly; settings and the brief travel as files, so `cmd.exe` never strips a quote).
- Windows: three tests built file paths with `new URL().pathname`; a gate now keeps that pattern out.
- A region quad is drawn as one piece on the canvas, so no seam crosses it.
- The Godot demo parses in Godot 4.7 and moves on from looping clips.
- A delivering reply is the Director's answer; its longer closing words no longer follow it as a second message.
- `critique_animation` counted only bone timelines: a clip that swaps attachments read as 0 s long and "good". It now measures every timeline and answers `unmeasured` when no bone moves.
- JSDoc that disagreed with the code in 32 modules (found by the new type check).
- An agent reply written just before the owner sent a message no longer goes missing from the
  page until a reload.
- The polled state no longer parses every skeleton every second.
- The package zip no longer includes agent client configs, logs or environment files.

### Before the public beta

Development before this release used internal version numbers, up to 0.2.0 ("the narrowed studio:
twenty-two tools on the default wire, the page with Projects, Settings and the opening, reference
learning, and the optional link intake"). That history is in git.
