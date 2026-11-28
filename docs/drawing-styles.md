# Drawing styles

How the studio draws in four looks beyond its default: **anime cel shading**, **cut paper and
papercraft**, **layered 2.5D** (a head or a scene made of flat layers that turn with depth), and
**cartoon** shape design. Each section says where the technique comes from, the rules an agent
follows, and the settings that do it. The tools are the same as in [`drawing.md`](drawing.md):
`style_guide`, `draw_rig`, `critique_art`, `write_animation`.

Each look is also a card in the [technique library](techniques.md), with its numbers and what
was learned since.

Whatever the look, three rules hold:

- **Show before applying.** A new look on an existing project is drawn as variations first and one
  is picked; nothing already in use changes its look on its own.
- **Light and clean by default.** Bright, well-lit subjects; thin lines a shade darker than the
  fill (`stroke.color: "tint"`), never a thick dark outline unless a project asks for one.
- **Done means seen.** Look at the `critique_art` sheet (and for 2.5D, at `see_animation` frames)
  before calling a drawing done.

## Anime cel shading

**Sources.** Arc System Works' GDC 2015 talk on Guilty Gear Xrd (Junya C. Motomura): cel shading
has no value between lit and unlit, so a convincing 2D look comes only from precise control over
where the shade falls, and faces are kept bright and clear instead of taking natural shadows.
Clip Studio and other colouring tutorials agree on the 2D recipe: a flat base, one shadow on a
multiply layer clipped to the base, the shadow colour a desaturated blue, violet or warm hue so it
shifts hue instead of turning grey, an optional second, darker shadow, hard edges throughout, and
no more than three tones in one element.

**Rules.**

1. One light for the whole drawing (top left by default). Every shadow is on the side away from it.
2. Two tones per element, three at most: base and shadow, plus a deep shadow or a highlight where
   the form needs it. No gradients.
3. The shadow follows the form: a band along the side away from the light, wider on round forms
   (a cheek, a sleeve) and thin on flat ones. The band's width is the main dial: 0.2 to 0.3 of the
   shape is the light-anime look; 0.4 and up reads as dramatic.
4. Shadow colour multiplies the base by one tint for the whole drawing, so all shadows agree. Warm
   violet (`#b48ab4`) keeps skin rosy; cooler violet (`#8e7fc4`) suits night or cool palettes.
5. Faces stay bright: skin gets a narrow shadow only under the fringe, under the chin and on the
   far cheek. The nose is a small light spot or a short shadow stroke, never a full shape.
6. Hair: base, a shadow band under the fringe and toward the back, and one highlight band
   (the "angel ring") following the curve of the skull near the top.
7. Eyes carry the most contrast: dark upper lash line, iris darker at the top (the lid's shadow),
   one or two white catch-lights on the side of the light.
8. Line art is thin and coloured: each outline a shade darker than its fill, thinner at the tips.
   A rim light (a thin bright line on the dark edge) is for backlit or dramatic shots only.

**In the studio.** `style_guide { preset: "anime-cel" }` cels every filled shape: hard bands cut
from the shape itself by the light, painted inside a clip of the shape. Per shape:
`cel: { shadow, deep, highlight, rim, tint, strength, from }` overrides the guide, `cel: false`
keeps a shape flat (eye whites, catch-lights, blush). For a project in another preset, `cel: true`
on a shape, or `set: { cel: { auto: true } }` on the guide. Hair highlights, catch-lights and
blush are drawn as their own small shapes on top.

## Cut paper and papercraft

**Sources.** Paper Mario (flat paper-cutout characters in papercraft worlds; a white cut border
since Paper Jam; rim light made by offsetting a shadow copy of the sprite), Paper Cut Mansion
(art drawn as a real papercraft model, with fold lines and glue tabs), Tearaway's paper world and
its printable models (mountain and valley folds), and the general cut-paper look of craft
illustration: flat colours, no outlines, each layer casting a small shadow on the one below.

**Rules.**

1. Every shape is a piece of paper. Depth comes only from stacking: a piece on top casts a small,
   soft shadow on the one below, away from the light. No gradients, no outlines.
2. Few, flat, slightly muted craft colours. Paper is never pure black or pure white.
3. Stack in a clear order: background sheet, large back pieces, the body, details on top. Keep the
   number of layers per object low (three to five) so each shadow reads.
4. Pick one family and keep it:
   - **Cut paper (collage):** soft lift shadows, a fine fibre grain, edges smooth or cut in short
     straight scissor facets.
   - **Sticker / die-cut:** a white border around each piece (or around the whole figure) plus the
     lift; reads clearly on any background (Paper Mario's look).
   - **Folded papercraft:** pieces with creases, one side of each fold a little darker; flat lift.
5. Shadows stay small (2 to 4 units at the size of a game sprite); big shadows read as floating.

**In the studio.** `style_guide { preset: "papercraft" }` makes every filled shape paper. Per shape:
`paper: { lift, liftAlpha, edge, color, grain, cut, fold, from }`; `paper: false` for a shape that
is printed on its piece rather than cut out (an eye, a pattern). `cut: 6` gives scissor facets
about 6 units long, `edge: 3` a white die-cut border, `fold: 90` a vertical crease. Cel and paper
combine: a paper piece may carry a cel shadow band.

## Layered 2.5D (parallax)

**Sources.** Live2D's own tutorials: the head turns on two parameters, Angle X and Angle Y
(-30 to 30 by default), and each part of the face is deformed on its own so the parts parallax
against each other and the face reads as three-dimensional; Angle X usually drives the body a
little too. Spine's 2.5D face rigs (the Owl example; forum rigs): a control bone moved by the
animator, layers following it through transform constraints at different mixes, a layer behind
the turning axis following at a negative mix, and a separate attachment for features like a beak
that pop out. The limit both share: it works for turns of about 30 degrees either way; beyond that
the drawing has to change (a new view).

**Rules.**

1. Draw the head as separate layers, back to front: back hair, ears, head and face shape, neck
   shadow, eyes (whites, iris, lashes, brows), nose, mouth, cheeks, side locks, fringe, accessories.
   Each layer overdrawn under its neighbours so a slide never opens a gap.
2. One control moves (a `look` bone); every layer follows by its **depth**: how far in front of the
   turning axis it sits, as a fraction of the control's travel.

   | Layer | Depth |
   |---|---|
   | back hair, ponytails | -0.5 |
   | ears | -0.2 |
   | face outline, neck | 0.3 |
   | side locks | 0.3 |
   | eyes, brows | 0.8 |
   | mouth | 0.85 |
   | fringe | 0.9 |
   | nose | 1.0 |

   These are the starting numbers; a long face, a big nose or a heavy fringe moves them.
3. Foreshortening: the face shape narrows a little toward the turn (scale x 0.92 to 0.97 at full
   turn), the far eye narrows more than the near one and slides closer to the nose, the near cheek
   bulges past the outline.
4. Soft layers (fringe, locks, ribbons) arrive a frame or two late (`delay` 0.03 to 0.07 s) and
   may follow through (`follow`) after the turn stops.
5. Keep the turn within about a third of the face width; past that, switch to a drawn three-quarter
   view instead of sliding further.
6. A scene uses the same rule: layers under a camera bone with depth 0.1 (sky, far hills) to 1
   (the ground the action stands on) and above 1 for the foreground.

**In the studio.** In `write_animation`, a layer's translate may be
`{ parallax: "look", depth: 0.8, delay: 0.04, axes: "xy" }` instead of keys: it slides `depth`
times as far as the `look` bone in that clip, with its ease, and is baked to plain translate keys
(listed under `layered`). Draw the layers with `draw_rig` as children of the head bone, not of each
other, so the depths add up the way the table says.

## Cartoon

**Sources.** Character-design teaching on shape language, silhouette and appeal (Disney's
silhouette exercises; shape-language articles in ImagineFX and Creative Bloq): a design built
on one dominant simple shape says who the character is, a solid-black silhouette must still read,
and appeal comes from proportion, contrast and simplicity working together.

**Rules.**

1. **Pick one dominant shape** and build the character on it: round (friendly, soft, young),
   square (steady, strong, stubborn), triangle (quick, sharp, sly or dangerous). Secondary shapes
   echo or contrast it, never fight it.
2. **Big, medium, small.** Vary sizes boldly: a big head or torso, a medium body part, small
   details. Equal sizes everywhere read as stiff.
3. **Straights against curves.** One side of a limb or a cheek straight, the other curved; the
   contrast gives direction and life.
4. **Silhouette first.** Filled solid, the figure must still say what it is and what it is doing.
   Keep the arms off the body, the props readable, and no tangents (two edges just touching).
5. **Line of action.** A pose follows one clear curve through the body; lean the head, the torso
   and the hips along it.
6. **Simplify.** Fewer, clearer shapes than in life; details grouped in one area so the eye has a
   place to rest. Mobile-game detail level: readable at 64 pixels tall.
7. **Clean, not chunky.** The house look: no thick outlines, slim bodies, a tint outline, a soft top
   light (preset `clean`), or cel shading for an anime-leaning cartoon.

**In the studio.** `figure` components give the base proportions; shape language is in which
shapes the agent draws over them. `critique_art`'s silhouette check measures rule 4 at 24 px.
