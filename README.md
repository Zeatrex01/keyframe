<p align="center">
  <img src="docs/brand/intro.gif" alt="Keyframe Studio: the amber key hops in, leaves a violet onion skin of itself on each spot it leaves, and lands; the name rises under it" width="540">
</p>

<h3 align="center">Describe it. Watch it move.</h3>

<p align="center">
  An open-source, AI-assisted 2D skeletal animation studio.<br>
  You say what should move and how; your AI writes the animation; the studio plays it, checks it and saves it beside your file.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-F4AE3F"></a>
  <img alt="Version 0.0.6-beta" src="https://img.shields.io/badge/version-0.0.6--beta-7C6CF0">
  <img alt="Node.js 18 or newer" src="https://img.shields.io/badge/node-%E2%89%A518-4CC08F">
  <img alt="No runtime dependencies" src="https://img.shields.io/badge/runtime%20dependencies-0-4CC08F">
  <img alt="Spine 4.2 JSON compatible" src="https://img.shields.io/badge/Spine%204.2%20JSON-compatible-5E7BFF">
</p>

<p align="center">
  <img src="docs/screenshots/describe-it.jpg" alt="The studio: a description of a platformer hero in the conversation, and the hero drawn, rigged and checked on the stage" width="900">
</p>

> **Beta.** It works end to end and every part is tested, but expect rough edges. Your own files
> are never changed, so trying it is safe.

## What it does

- **Describe it in plain words.** "Make her wave twice, the second wave bigger." Your AI reads the
  rig and writes the clip; the stage plays it a minute later.
- **Done means seen and checked.** The studio renders frames for the AI to look at, proves the file
  loads and plays, and critiques the motion against the animation principles.
- **Your file is never touched.** The result is a new file beside yours (`hero_v2.json` beside
  `hero.json`); every earlier version is kept.
- **Draw like an art director, in any style.** A style guide per project, parts drawn from
  components and shapes, a drawing's stages from draft to detail, your own PNG or Aseprite art as
  parts, an art critique, and exports to PNG, sprite sheets, SVG, an animated GIF and a web player.
- **No page needed.** Every tool runs headless: as an MCP server, from the command line, or as a
  project skill for an AI with no MCP at all. Ready-made idle, walk, run, jump, wave and punch
  motions are built for your rig as a start.
- **Game-ready.** Dressable characters, effects, onion skin and curves, a Godot 4 add-on, and the
  Spine 4.2 JSON format on the studio's own engine, with no Spine code.

The opening above was made the same way, in the studio, and exported as one HTML file ([`docs/brand/intro.html`](docs/brand/intro.html)); its source is in [`examples/opening`](examples/opening).

<p align="center">
  <img src="docs/screenshots/mod-garage-menu.jpg" alt="Mod Garage's main menu: a garage on a sunny street under a MOD GARAGE sign, the mechanic and a white race hatch inside, and three priced cars at the kerb" width="445"> <img src="docs/screenshots/mod-garage-garage.jpg" alt="Mod Garage's garage: a blue hatchback on the lift with its front bumper off, the inspection list on the left and the parts catalogue on the right" width="445"><br>
  <b>Mod Garage</b>, a small game about buying, fixing and selling used cars: its cars, people, garage and menu were all drawn with Keyframe. <a href="https://zeatrexgaming.itch.io/mod-garage">Play it on itch.io</a>.<br><br>
  <img src="docs/screenshots/mod-garage-period-cars.jpg" alt="Thirty cars in side view: five period bodies, a 1970s saloon, a 1960s fastback, a 1980s wedge with pop-up lamps, a rear-drive coupe and a long low hardtop, each in six kits" width="900"><br>
  <img src="docs/screenshots/cars-sixty-builds.jpg" alt="Sixty cars in side view, ten rows of bodies from sedan to GT and six columns of kits: factory, street, race, off-road, used with rust, and show" width="900"><br>
  Fifteen bodies from one component, each in six kit sets, and every part fits every body: Mod Garage's five period cars above, ten modern bodies below.
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/every-move.jpg" alt="Six clips of one hero side by side: run, jump, wall slide, skid, hurt and win, each with its name and length"></td>
    <td width="50%"><img src="docs/screenshots/clips-play-both-ways.jpg" alt="The hero and an enemy on a timeline at 1.2 seconds while time rewinds: the clips play backwards"></td>
  </tr>
  <tr>
    <td align="center">Every move a game needs, each clip checked</td>
    <td align="center">Clips play both ways, for a game that rewinds time</td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/one-skeleton-every-look.jpg" alt="The Warrior example in plate armour with a sword, the look and the weapon named above it" width="760"><br>
  <img src="docs/screenshots/onion-skin-run.gif" alt="The hero's run on the stage with onion skin, beside the curve view of the front thigh's rotation" width="640">
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/hero-enemy-world.jpg" alt="Four cards drawn in the studio: the hero, an enemy, a stretched platform and two hazards, a saw and a flame"></td>
    <td width="50%" valign="top">
      <b>One skeleton, every look.</b> The Warrior above changes armour and weapon at run time, with a
      stance and an attack for each weapon, and runs with its feet planted. In Godot it is Godot's own
      Skeleton2D and AnimationPlayer.<br><br>
      <b>Hero, enemy, world and hazards.</b> Everything on the left was drawn and animated in the
      studio; nine-slice panels stretch without bending their corners. UI packs and props are drawn
      the same way, every state included, and exported as trimmed PNGs and a sprite sheet.
    </td>
  </tr>
</table>

## Quick start

**Windows app:** download the setup or the portable `.zip` from the
[releases](https://github.com/Zeatrex01/keyframe/releases) and start it. Node is bundled. It is not
signed yet: if SmartScreen stops it, choose **More info**, then **Run anyway**
([`docs/desktop-app.md`](docs/desktop-app.md)).

**From source** (Windows, macOS, Linux; [Node.js](https://nodejs.org) 18 or newer, nothing else):

```bash
git clone https://github.com/Zeatrex01/keyframe.git && cd keyframe
npm start
```

Then pick an example (Mika is a good first one) or open a folder, connect your AI and describe a
motion. The built-in Director runs on Claude Code from **Settings → AI connection**; your own
Claude Code, Claude Desktop or any MCP client works too, and Settings shows the line for each.
The first session, step by step: [`docs/getting-started.md`](docs/getting-started.md). The
`keyframe` command, every setting and troubleshooting: [`docs/setup.md`](docs/setup.md).

**For agents,** a Claude Code plugin with the tools and the workflow (others: [`docs/setup.md`](docs/setup.md#connect-your-ai)):

```text
/plugin marketplace add Zeatrex01/keyframe
/plugin install keyframe@keyframe
```

## Examples

Six examples open as copies, so you can ask for changes freely.

| | | |
|:-:|:-:|:-:|
| <img src="examples/showcase/mika/preview.png" width="200" alt="Mika"> | <img src="examples/showcase/pip/preview.png" width="200" alt="Pip"> | <img src="examples/showcase/warrior/preview.png" width="200" alt="Warrior"> |
| **Mika**<br>waist-up character | **Pip**<br>character on IK | **Warrior**<br>dressable side-view fighter |
| <img src="examples/showcase/chest/preview.png" width="200" alt="Reward chest"> | <img src="examples/showcase/play-button/preview.png" width="200" alt="Play button"> | <img src="examples/showcase/coin-burst/preview.png" width="200" alt="Coin burst"> |
| **Reward chest**<br>prop | **Play button**<br>UI | **Coin burst**<br>effect |

The Warrior comes with sprite sheets for every clip and a Godot scene (`godot/warrior.kfscene`).

## Godot and Spine

[`integrations/godot`](integrations/godot) imports the animation as Godot 4's own Skeleton2D and
AnimationPlayer, with looks, weapons and upper-body layers at run time ([`docs/godot.md`](docs/godot.md)).

<p align="center">
  <img src="docs/screenshots/inbetween-in-godot.jpg" alt="Inbetween, a platformer about rewinding time, running in Godot 4: the hero on a timeline of platforms, with the rewind and play-forward keys" width="760"><br>
  <sub>Inbetween, a short platformer about rewinding time: every picture and move was drawn, rigged and animated in Keyframe Studio and plays in Godot 4 through the add-on (the game is not part of the repository; the add-on's own demo is).</sub>
</p>

The studio reads and writes Spine 4.2 JSON with no Spine code. The optional **Spine add-on**
downloads Esoteric Software's official runtime under the
[Spine Runtimes License](https://esotericsoftware.com/spine-runtimes-license), so **you need your
own Spine Editor license to use it**. It is off by default ([`docs/addons.md`](docs/addons.md)).

## More

- [`docs/tools.md`](docs/tools.md): the thirty-one tools the AI uses, each with a worked example.
- [`docs/roadmap.md`](docs/roadmap.md): what comes next.
- [`CONTRIBUTING.md`](CONTRIBUTING.md): every change comes with a test that fails without it
  (`npm test`). How the parts fit: [`docs/architecture.md`](docs/architecture.md).
- [`SECURITY.md`](SECURITY.md): the page answers on `127.0.0.1` only; how to report a vulnerability.

## License

[MIT](LICENSE), engine included. Bundled art and asset packs list their licenses in [`NOTICE`](NOTICE).
