# The technique library

Everything the studio knows about drawing, classified one way, as **cards** an agent reads before
it draws and adds to after it learns. The built-in cards are in `src/art/techniques.js`; what is
learned later is kept per user (next to the motion library) and laid over them, so the library
grows from project to project without editing the studio.

## The classification

| Family | What it covers | Cards |
|---|---|---|
| `look` | How a drawing is rendered: line, light, colour, finish | `clean`, `cartoon`, `anime-cel`, `papercraft`, `painted-light`, `pixel-art` |
| `depth` | 2.5D: flat drawings that read as volume, layers that turn or move with depth | `layered-turn`, `layered-scene`, `volume-light` |
| `form` | Shape, proportion and construction: what reads before any detail | `measure-first`, `views`, `silhouette`, `proportions-anime`, `proportions-character` |
| `output` | A finished drawing turned into what an engine or a page needs | `sprites` |

A drawing usually takes one card from each of `look` and `form`, and a `depth` card when it will
turn or scroll. The how-to of the looks is in [`drawing-styles.md`](drawing-styles.md).

## A card

| Field | What it holds |
|---|---|
| `summary`, `when` | What the technique is, and when to reach for it |
| `rules` | Statements a drawing can be checked against |
| `numbers` | Measured values (a number or a `[min, max]` range): band widths, proportions, sizes |
| `studio` | The settings and calls that do it (`style_guide { preset }`, `cel`, `export_art { pixel }`, parallax requests) |
| `check` | How to see that it worked |
| `sources` | What the rules come from |
| `lessons` | Learned: what was off in a drawing and how it was fixed |

## Reading

```json
{ "techniques": true }
{ "technique": "proportions-anime" }
```

`style_guide { techniques: true }` returns every family with one line per card and the learning
steps; `{ technique }` returns one card with what was learned laid over it. Read the cards that
fit before the first shape; their numbers win over guesses.

## Learning

The studio learns the same way for every technique:

1. **Study before drawing.** One to three references of the thing or the look: the project's
   `reference/` folder, licensed assets, published breakdowns.
2. **Measure, do not guess.** Five to eight numbers from the reference before drawing.
3. **Turn what was seen into rules** a drawing can be checked against.
4. **Draw a test**, look at the `critique_art` sheet beside the reference at the same scale, and
   write down what was off.
5. **For a look change, draw three variations** and let the owner pick.
6. **Keep it** on the card:

```json
{ "learn": { "technique": "proportions-anime", "source": "three key visuals, measured",
  "numbers": { "neckToFace": [0.25, 0.3] },
  "lesson": "A neck at half the face height read as too long; a third reads right." } }
```

`source` (what was studied) is required, and at least one of `rules`, `numbers`, `check` or
`lesson`. Learned numbers replace the built-in ones; rules, checks, sources and lessons are added.
A technique the library does not have yet is learned as a new card with
`{ family, name, summary, rules }`. Motions measured from a reference video are kept in the
motion library the same way (`measure_reference`).
