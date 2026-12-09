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
  <img alt="Version 0.0.5-beta" src="https://img.shields.io/badge/version-0.0.5--beta-7C6CF0">
  <img alt="Node.js 18 or newer" src="https://img.shields.io/badge/node-%E2%89%A518-4CC08F">
  <img alt="No runtime dependencies" src="https://img.shields.io/badge/runtime%20dependencies-0-4CC08F">
  <img alt="Spine 4.2 JSON compatible" src="https://img.shields.io/badge/Spine%204.2%20JSON-compatible-5E7BFF">
</p>

<p align="center">
  <img src="docs/screenshots/describe-it.jpg" alt="The studio: a description of a platformer hero in the conversation, and the hero drawn, rigged and checked on the stage" width="900">
</p>

> **Beta.** This is the first public release. It works end to end and every part is tested, but
> expect rough edges. Your own files are never changed, so trying it is safe.

## What it does

Any capable model can write animation data today. What it cannot do on its own is see the
result, prove the file opens and plays, or keep the animator's work safe. Keyframe Studio does
those things for whichever AI you use:

- **Describe it in plain words.** "Make her wave twice, the second wave bigger." The AI reads the
  rig, writes the clip, and the stage plays it a minute later.
- **It understands what it animates.** A character, a prop, a UI button or an effect each get the
  timing that suits them. The animation principles (anticipation, ease, overshoot, overlap,
  squash with volume kept, holds) are built in as rules with numbers, and every clip is measured
  against them.
- **Done means seen and checked.** The studio renders frames for the AI to look at, checks that the
  file loads and plays, and critiques the motion before anything is called finished.
- **Your file is never touched.** The result is one file beside yours (`hero_v2.json` beside
  `hero.json`) that every later change updates, so your game keeps loading the same name; every
  earlier version is kept and one click goes back to it.
- **Draw like an art director.** A style guide per project, parts drawn from components (buttons,
  panels, icons, a waist-up or side-view figure) and shapes, an art critique that looks at the
  drawing the way an art director would, and exports for any engine: trimmed PNGs, sprite sheets
  with a map, pixel art on a fixed palette, clean SVG and an embeddable web player. Aseprite files
  come in as rigs: layers become parts, tags become clips, every pixel stays sharp. Draw mode does
  the same by hand in the page.
- **Dressable game characters.** The side-view figure takes swappable armour and weapons in one
  skeleton, a stance and an attack per weapon, feet that stay planted, and upper-body clips that
  play over a run.
- **Effects.** Particle emitters (sparks, shockwaves, smoke, dust, fire, embers, magic, confetti)
  with a bundled set of effect sprites, plus bursts, trails, flashes, glows and shakes, all written
  as ordinary bones and keys so every engine plays them.
- **Learn from a reference video.** Mark one element in a screen recording; the studio measures its
  motion and puts it on a bone of your rig, then compares the two side by side.
- **Its own engine.** The studio plays and writes the Spine 4.2 JSON format on its own engine, with
  no Spine code and no Spine license. The official Spine runtime is an opt-in add-on.
- **Take it anywhere.** A Godot 4 add-on imports the animation as Godot's own Skeleton2D and
  AnimationPlayer, and a single HTML file plays it with no studio at all.

The opening above was made the same way: the studio drew the mark as parts, wrote the motion,
checked and critiqued it, and exported it as one HTML file
([`docs/brand/intro.html`](docs/brand/intro.html), download and double-click). Its source is in
[`examples/opening`](examples/opening), built by `examples/kit/opening.js`.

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
  <img src="docs/screenshots/one-skeleton-every-look.jpg" alt="The Warrior example in plate armour with a sword, the look and the weapon named above it" width="760">
</p>
<p align="center">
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

**Windows app**

1. Download `Keyframe-Studio-<version>-win-x64-setup.exe` from the
   [releases](https://github.com/Zeatrex01/keyframe/releases) and run it (or unzip the `.zip` and
   start `Keyframe Studio.exe`: portable). Node is bundled.
2. The studio opens in your default browser. Pick an example (Mika is a good first one) or press
   **Open a folder**.
3. Connect your AI (below) and describe a motion.

The app is not signed yet, so on the first start SmartScreen may say "Windows protected your PC":
choose **More info**, then **Run anyway**. It stops by itself a few minutes after its last tab is
closed. Settings → About tells you when a new version is out and installs it when you say so; your
projects and settings are kept. Details: [`docs/desktop-app.md`](docs/desktop-app.md).

**From source** (Windows, macOS, Linux; [Node.js](https://nodejs.org) 18 or newer, nothing else to install)

1. `git clone https://github.com/Zeatrex01/keyframe.git && cd keyframe`
2. `npm start` (on Windows you can double-click `Start Studio.cmd`). Optional: `npm link` puts the
   `keyframe` command on your PATH.
3. Pick an example or open a folder, connect your AI, and describe a motion.

### The `keyframe` command

| Command | What it does |
|---|---|
| `keyframe` | open the studio in your browser |
| `keyframe <folder>` | open the studio on that folder (`keyframe .` for the one you are in) |
| `keyframe mcp [folder]` | the MCP server for an AI client; with a folder it works on that folder, without one on the project open in the studio |
| `keyframe setup [folder]` | make `claude` started in that folder use the studio on it (writes `.mcp.json`) |
| `keyframe run <tool> [...]` | call one studio tool once on this folder (`keyframe run list` shows them) |

The Windows app puts `keyframe` on your PATH (open a new terminal after installing). From source,
run `npm link` once in the checkout.

To open a project in the page, press **Open a folder** (Projects, or **Open a project** in the top
bar): the system's own folder window opens. You can also paste the folder's path.

## Connect your AI

You don't have to use the built-in agent: your own Claude Code, Claude Desktop or any MCP client
drives the studio just as well. Pick one, or use several.

**The built-in Director.** If you have [Claude Code](https://claude.com/claude-code) installed and
signed in, open **Settings → AI connection** and choose it for the Director. You then talk to it in
the studio's own chat panel: it streams what it is doing, shows each step, and has a Stop button for the turn at work (Settings → **Turn off** switches it off).
It runs with only the studio's tools, in the project folder, and never sees your personal
instruction files, hooks or memory. Codex CLI and Gemini CLI work the same way (best effort).
Each slot picks its model (Claude Code runs Sonnet unless you choose another). The Director can
have a team: add an **Art Director**, a **Senior Animator** or a **Researcher** with their own
agent, and the Director hands each the part it does best, checks the work and answers you.
Details: [`docs/agents.md`](docs/agents.md).

**Claude Code in your own terminal.** Run this once (Settings → AI connection shows it with this
studio's path filled in and a copy button):

```bash
claude mcp add --scope user keyframe-studio -- node "/path/to/keyframe/tools/mcp-server.js"
```

`--scope user` makes the studio available in every folder you start Claude Code in. Start
`claude`, and ask it to call `start_here`. Set up this way, it works on the project open in the
studio page and follows it when you switch.

**One project, one Claude Code.** To have `claude` work on one folder whatever the page has open,
run `keyframe setup` in that folder (or `keyframe setup <folder>`). It writes the folder's
`.mcp.json` with the studio pinned to that folder, keeping anything already there (with a
backup). Start `claude` in the folder and approve `keyframe-studio` when it asks.

Whichever way it connects, the top bar names the AI as soon as it calls a tool ("Claude Code ·
connected"). If it works on a folder other than the one open in the page, a line under the bar
says so, with **Open it**.

**Claude Desktop.** In Settings → AI connection choose Claude Desktop and press **Add to Claude
Desktop**. The studio adds itself to Claude Desktop's config, keeps your other servers, and saves
a backup of the file first. Then quit Claude Desktop completely and open it again.

**Any other MCP client** (Codex, Gemini CLI, Cursor, VS Code, Windsurf…): Settings shows the line
or block for each, and `npm run connect` prints them all.

Whichever you use, the AI works only through the studio's tools, on the project open in the page,
and runs on your own AI account: its usage is billed there.

Settings also checks the connection (**Check again**). Ask the AI
to call `start_here` first: it returns the project's state, the order of work and the next call.
The first session, step by step: [`docs/getting-started.md`](docs/getting-started.md).

## Examples

Six examples open as copies, so you can ask for changes freely.

| | | |
|:-:|:-:|:-:|
| <img src="examples/showcase/mika/preview.png" width="200" alt="Mika"> | <img src="examples/showcase/pip/preview.png" width="200" alt="Pip"> | <img src="examples/showcase/warrior/preview.png" width="200" alt="Warrior"> |
| **Mika**<br>waist-up character | **Pip**<br>character on IK | **Warrior**<br>dressable side-view fighter |
| <img src="examples/showcase/chest/preview.png" width="200" alt="Reward chest"> | <img src="examples/showcase/play-button/preview.png" width="200" alt="Play button"> | <img src="examples/showcase/coin-burst/preview.png" width="200" alt="Coin burst"> |
| **Reward chest**<br>prop | **Play button**<br>UI | **Coin burst**<br>effect |

The Warrior comes with sprite sheets for every clip and a Godot scene (`godot/warrior.kfscene`).

## Bring your own rig

Put a skeleton into a project folder: a Keyframe file, or a Spine 4.2 JSON export with its atlas
and PNG. It appears on the stage by itself. [`docs/character-template.md`](docs/character-template.md)
says how to draw and name a character so face clips, body clips and follow-through work on it
straight away. No art yet? Use Draw mode, or ask the AI to draw placeholder parts.

## Godot

[`integrations/godot`](integrations/godot) is a Godot 4 add-on. `npm run godot -- <skeleton.json>`
(or the `export_godot` tool) writes a `.kfscene`; the add-on imports it as Skeleton2D, Bone2D,
Polygon2D and an AnimationPlayer with Godot's own tracks, so you keep editing it in Godot's
animator. At run time the rig swaps looks and weapons (`look`, `weapon`, `set_attachment`) and
plays upper-body clips over the running one (`play_layer`). A demo project is included. See
[`docs/godot.md`](docs/godot.md).

<p align="center">
  <img src="docs/screenshots/inbetween-in-godot.jpg" alt="Inbetween, a platformer about rewinding time, running in Godot 4: the hero on a timeline of platforms, with the rewind and play-forward keys" width="760"><br>
  <sub>Inbetween, a short platformer about rewinding time: every picture and move was drawn, rigged and animated in Keyframe Studio and plays in Godot 4 through the add-on (the game is not part of the repository; the add-on's own demo is).</sub>
</p>

## Spine

The studio reads and writes the Spine 4.2 JSON format for everyone, with no Spine code. The
**Spine add-on** is different: it brings Esoteric Software's official Spine runtime, for path
constraints, binary `.skel` files and the official verdict beside the studio's own (IK,
transform and physics constraints, sequences and layered playback run on the studio's engine). That runtime is under the [Spine Runtimes License](https://esotericsoftware.com/spine-runtimes-license),
so **you need your own Spine Editor license to use it**. It is not in this repository and is off by
default. Only when you turn it on in Settings (or run `npm run spine-addon -- --accept-license`)
does the studio download it from Esoteric Software's npm package into your app data. Turning it off
deletes it. See [`NOTICE`](NOTICE) and [`docs/addons.md`](docs/addons.md).

## Tools

Thirty-one tools are served to the AI by default: art direction (a style guide), draw, critique
and export art, find assets, read, brief, write, effects, check, critique motion, see, measure, undo, bake, paint
weights, export to Godot, converse, and learn from a reference. More are
available with `--all`. Every tool explains itself (when to use it, every argument, a worked
example, what comes next), so any model can use them without help.
The full list, written from the definitions: [`docs/tools.md`](docs/tools.md).

The same tools work without an MCP client, one call at a time:

```bash
node tools/cli.js list
node tools/cli.js see_animation --project <folder> --args '{"animation":"idle"}' --out idle.png
```

## Configuration

Command-line flags win over environment variables.

| Setting | Where | Default | What it does |
|---|---|---|---|
| `--project <folder>` | `studio.js`, `mcp-server.js` | the project open last | the folder to work on |
| `--port <n>` / `KS_PORT` | `studio.js` | `8731` | the page's port (always on 127.0.0.1) |
| `--open` | `studio.js` | off | open the page in your default browser |
| `--all` | `mcp-server.js` | off | also serve the shelf tools |
| `--only <tool,tool>` | `mcp-server.js` | off | serve exactly these tools (the built-in Director uses it) |
| `KS_LOG_LEVEL` | both | `info` | `error`, `warn`, `info`, `debug` or `silent` |
| `KS_LOG_FORMAT` | both | `text` | `json` writes one object per line |
| `KS_CONFIG` | both | `studio.config.json` in the checkout | the file that remembers projects |
| `KS_DATA_DIR` | packaged builds | per-user app data | where a packaged build keeps its config and logs |
| `KS_PACKAGED` | studio | unset (the Windows app sets `1`) | run as the packaged app: data in the per-user app data folder |
| `KS_PROJECT` | MCP server | unset (follows the project open in the studio) | the folder the server works on, like `--project`; `keyframe setup` writes it into a folder's `.mcp.json` |
| `KS_CLAUDE_DESKTOP_CONFIG` | studio | Claude Desktop's own config file | where the Add to Claude Desktop button writes |
| `KS_UPDATE_FEED` | Windows app | the repository's GitHub releases | where the app looks for a newer version (a test feed, a mirror) |
| `KS_LIBRARY` | both | per user | where learned motions are kept |
| `KS_SPINE_RUNTIME` | both | the app data folder | where the Spine add-on keeps the official runtime |
| `KS_AGENT_CLAUDE`, `KS_AGENT_CODEX`, `KS_AGENT_GEMINI` | `studio.js` | found on `PATH` | the agent CLI the Director drives |
| `KS_AGENT_TIMEOUT_MS` | `studio.js` | `1200000` (20 min) | the longest one Director run may take |

Optional programs, found on the `PATH`: `ffmpeg` (reference videos), `yt-dlp` (video links) and
the Spine editor's CLI. Without them the studio works, and the feature that needs one says how to
install it.

## Troubleshooting

- **Another program uses port 8731**: the studio moves to the next free port by itself and prints the address. With `--port` (or `KS_PORT`) it uses exactly that port.
- **The page says no AI is connected**: the top bar names your AI on its first tool call. If it
  never does, its MCP server does not point at this studio: Settings shows the exact line and a
  connection check, and `keyframe setup` in a project folder sets up Claude Code for that folder.
  If a line under the bar says the AI works on another folder, press **Open it**.
- **The Director does not start**: install Claude Code and run `claude` once in a terminal to sign
  in. Settings says what it found.
- **A reference video does not play or measure**: install `ffmpeg` and restart the studio.
- **The Windows app does not open**: its log is `%LOCALAPPDATA%\Keyframe Studio\logs\studio.log`.
- **Something else**: start with `KS_LOG_LEVEL=debug`, read the console window, and open an issue
  with those lines (without private paths).

## Roadmap

The studio grows in phases: tools any AI can use, its own engine, understanding the subject,
drawing and effects, and the app itself. All five are in this beta.

**In 0.0.5-beta:** everything above: the tools, the engine, the Director and its team, drawing and
art export, effects, reference learning, Godot import and runtime API, the HTML player, versions,
six examples, the Windows app (portable or installed, with updates), and the `keyframe` command.
**Later:** a signed Windows build, macOS and Linux app packages, an editor panel inside Godot with the embedded agent, a studio that runs fully in the
browser, open 2D asset packs, Codex and Gemini proven as the Director. The plan:
[`docs/roadmap.md`](docs/roadmap.md).

## Contributing

Contributions are welcome. [`CONTRIBUTING.md`](CONTRIBUTING.md) explains the setup and the one rule
that matters most: every change comes with a test that fails without it.
[`docs/architecture.md`](docs/architecture.md) describes how the parts fit together, and
[`docs/development.md`](docs/development.md) the workflow.

```bash
npm test            # every gate, no install needed
npm run check       # plus lint and the type check (after npm ci)
npm run test:e2e    # the core flow in a headless Chrome
```

## Security

The page answers on `127.0.0.1` only, refuses other sites and other host names, and never writes
your source files. It has no login, so do not expose it to a network. See
[`SECURITY.md`](SECURITY.md) for how to report a vulnerability.

## License

[MIT](LICENSE). Everything the studio needs to run is MIT, including its engine. The optional Spine
add-on is downloaded separately under its own license (see [Spine](#spine)). Bundled art and
asset packs list their licenses in [`NOTICE`](NOTICE).
