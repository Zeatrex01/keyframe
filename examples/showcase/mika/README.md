# Mika

An original anime girl cut at the waist, the portrait a game shows in dialogue and menus: twin tails, sailor uniform, a face rig with lids, brows, blush and mouth shapes, a face bone for small head turns, and two arms with three hand shapes.

A dialogue portrait that is never frozen and reads cute at a glance. She breathes, sways and blinks, the eyes lead and the head follows, and every reaction uses the body: shoulders, arms, a tilt of the head; the hair always arrives after the head that moves it.

Kind: Character. Shown at 320 px wide. Teaches: overlap and follow-through, secondary action, anticipation, moving holds, no twinning, eyes lead the head.

| Clip | Length | What happens |
|---|---|---|
| `idle` | 4 s, loop | breath, a slow sway, the head drifting on its own period; the eyes glance aside and the face follows them, a blink and a double blink; tails, locks and the ahoge trail behind |
| `happy_in` | 0.6 s | a blink and a dip, then a snap up past the pose into an eye smile and a head tilt, the arms open a little; the tails follow late |
| `happy` | 2.4 s, loop | a light bounce with a held beat, the head rocks out of step, a heart floats up, the tails swing behind |
| `surprised_in` | 0.4 s | a startled blink and a dip, then up with wide eyes, small pupils, raised brows, an open mouth and the shoulders drawn in |
| `surprised` | 2 s, loop | the surprise held alive: the body rises and settles, the eyes stay wide, the hair keeps moving |
| `wave` | 1.2 s | a small backswing, the arm swings up with an overshoot, the open hand waves three times flapping late, the head tilts toward it with an eye smile, and down |
| `to_idle` | 0.4 s | a blink covers the change, everything settles back to the rest pose |
| `tilt` | 1.6 s | "huh?": the eyes look up first, the head tilts after them with a small overshoot, one brow rises, a question mark pops, the ahoge boings; back to rest |
| `nod` | 1.2 s | two quick nods with an eye smile, the face dipping further than the outline, the ahoge and tails bouncing late |
| `shy` | 2.4 s | she looks away and down, the shoulders rise and the arms draw in, the blush deepens, a sweat drop, a wavy mouth, a peek back, then rest |
| `giggle` | 1.6 s | eyes closed in a smile, quick small shoulder bounces, the mouth between a cat smile and a laugh, a note floats up; the tails shake late |
| `cheer` | 1.6 s | "yay!": a dip, both fists shoot up with an overshoot (the left a frame late), two bounces with an eye smile and a laugh, sparkles, and back down |
| `look_around` | 2.6 s | a 2.5D layered look: the eyes lead to one side, the head turns after them with every layer at its own depth (nose, face, fringe, locks, back hair), a blink covers the swing to the other side, a held look there, then back to rest |
| `talk` | 2.4 s, loop | mouth shapes in an uneven rhythm, small head bobs, the brows lifting on the stressed words, a blink, a small hand gesture; loops at rest for a dialogue line |
| `pout` | 2 s | "hmph!": she turns her face away with closed eyes and the chin up, angry brows, a pout and an anger mark, the arms pulled in, then a sideways peek and back |

Files: `mika.json` + `.atlas` + `.png` (the rig, no clips), `mika_v2.json` (the
delivery with the clips), `brief.json` (what was asked, for the studio and the gates), `preview.png`.
Rebuilt by `examples/kit/mika.js` (`npm run examples`); every clip was written through the
studio's own tools and passes `check_skeleton` and `critique_animation` with no warnings
(`test/example-mika.test.js`).
