// One project, no MCP setup: `keyframe skill <folder>` writes <folder>/.claude/skills/keyframe/SKILL.md,
// a skill Claude Code loads when it is started in that folder. It teaches the agent to call the
// studio's tools one at a time from the shell (`keyframe run`, tools/cli.js), pinned to that folder,
// with the exact command for this install, so nothing has to be on PATH and no server is registered.
//
// An existing skill file is backed up before it is replaced; the same text again changes nothing.
//
// pluginSkillText is the same workflow for the Claude Code plugin (.claude-plugin/, skills/keyframe/),
// which reaches the tools through the MCP server instead of the shell.
//
// Node-only (layer `core`).

import fs from 'node:fs';
import path from 'node:path';
import { StudioError } from '../shared/errors.js';

export const SKILL_FILE = path.join('.claude', 'skills', 'keyframe', 'SKILL.md');

/**
 * The command that runs one tool, for this install: the app's keyframe.cmd (stable across updates),
 * or this checkout's tools/keyframe.js on the Node that runs now.
 * @param {string} root the studio's checkout
 * @param {{ appRoot?: string|null, execPath?: string }} [options]
 */
export function runCommand(root, { appRoot = null, execPath = process.execPath } = {}) {
  if (appRoot) return `"${path.win32.join(appRoot, 'keyframe.cmd')}" run`;
  return `"${execPath}" "${path.join(root, 'tools', 'keyframe.js')}" run`;
}

// The two skills say what the toolset is for in the same words, and share everything after their
// first section: the style choice, drawing, export, animating and the rules.
const DESCRIPTION = 'Draw, animate, check and export 2D art and rigs (characters, creatures, buildings, vehicles, props, UI) as game assets with Keyframe Studio';
const USE_WHEN = 'Use when asked to draw a figure or UI art, animate it (idle, walk, wave, hit...), look at its frames, or export it as PNG parts, a sprite sheet, a GIF, SVG, a web player or a Godot scene.';

const WORKFLOW = `## First: the project's style, chosen by the person

Before any other drawing in a project, the person chooses its style. Skip this only when \`style_guide\` answers with \`locked\` (it was chosen already).

1. \`start_here\`, then \`style_guide\` (no arguments): if the answer has \`locked\`, the style is set; go to the next section.
2. Draw one sample of what the project is about (a figure, a building, a car) with \`draw_rig\`, finished as a real asset, never boxes: true proportions (\`style_guide { technique: "measure-first" }\`), the project's own colour roles (\`set: { palette }\`), tone steps (\`role+15\`, \`role-20\`), and the details that make it read (frames, trims, lights, seams). The person judges the style by this sample.
3. \`style_guide\` with \`compare: { file: "<sample>.parts.json", options: [{ preset }, { preset }, { preset, set }] }\`: the sample in 2-4 style directions, numbered side by side (\`.keyframe/art/<sample>-styles.png\`).
4. Show that picture to the person and ask which one (a number, or what to change). **Stop and wait for the answer.**
5. \`style_guide\` with the chosen \`preset\` and \`set\` and \`lock: true\`. From now on every drawing, animation and export in this project uses that style. Never change it on your own: \`preset\` and \`set\` are refused until the person asks for a change (\`unlock: true\`).

## Drawing anything (a character, a building, a vehicle, a prop, UI)

1. Draw 2-3 rough directions of the subject (different shapes or compositions; \`draw_rig\` each under its own name, \`stages: true\`).
2. \`critique_art\` with \`file\` the first and \`options\` the others: all of them at the draft stage, numbered side by side. Show it, ask which to carry on. **Stop and wait for the answer.** If the person says why, keep it: \`style_guide { learn }\`.
3. Carry on the chosen one through shape, colour and detail (\`draw_rig\` with \`merge: true\` and \`stages: true\`). Show the stage strip it writes when a stage changes the direction.
4. \`critique_art\` (no options): the check against the style, and a picture of the drawing assembled. Fix every warning, look at the picture.

The \`<name>.png\` draw_rig writes is the texture sheet (the parts packed apart), not the drawing: look at critique_art's picture.

## Making it a game asset

Pick the output by how the asset is used, then \`export_art\` (files go to \`<name>-export/\` beside the drawing; \`pixels\` sets the longest side of the whole drawing, or \`scales\` pixels per unit, \`[1, 2]\` by default):

| The asset | Export | Files |
|---|---|---|
| A thing that does not move: a building, a vehicle, a prop, a background | \`kinds: ["sprite"]\`, \`pixels\` = its size in the game | \`sprite@<s>x.png\` (trimmed) and \`.json\` (the origin in pixels) |
| A thing whose parts the engine moves (wheels, doors, a turret) | \`kinds: ["parts"]\` | \`png@<s>x/<part>.png\` and \`parts.json\` (where each sits and turns) |
| Many parts or looks in one texture | \`kinds: ["sheet"]\` | \`<name>@<s>x.png\` and \`.json\` (frame map) |
| An animated thing, engine without skeletons | animate first, then \`kinds: ["clip"]\`, \`animation\`, \`fps\`, \`size\` | \`clip-<anim>@sheet.png/.json\`, frames, \`clip-<anim>.gif\` |
| An animated thing in Godot | \`export_godot\` | a Godot scene with Skeleton2D and AnimationPlayer |
| A pixel-art game | any of the above with \`pixel: { colors, outline }\`, drawn small (\`pixels\` 32-128) | the same files, one palette, \`filter: nearest\` |
| A top-down game (sprite stacking) | parts drawn with a height band, \`kinds: ["stack"]\` | \`stack@<s>x.png\`, \`turn@<s>x.png\` |
| A web page | \`kinds: ["svg"]\` or \`["web"]\` | clean SVG, or a web player |

Open one exported PNG and look at it before saying the asset is done.

## Animating

1. \`brief\`, then \`write_animation\`: state the motion, then write it as keys, or start from a ready-made one (\`starter\`: idle, walk, run, jump, wave, punch) and refine it. \`set_curves\` for easing, \`add_effect\` for effects.
2. \`see_animation\` (look at the frames), \`critique_animation\`, \`check_skeleton\` (the runtime check).

\`list_history\` and \`restore_file\` undo a change.

## Rules

- The tools never overwrite the files they read: results are new files (a delivery such as \`<name>_v2.json\`, an export folder), and replaced files are backed up first.
- Done means seen: a drawing or a motion is finished only after you opened the picture a tool wrote and it looks right.
`;

/**
 * The skill's text for one project folder.
 * @param {string} run the command from runCommand
 * @param {string} dir the project folder (absolute)
 */
export function skillText(run, dir) {
  const call = `${run} <tool> --project "${dir}"`;
  return `---
name: keyframe
description: ${DESCRIPTION} from the shell, with no MCP setup and no studio window. ${USE_WHEN}
---

# Keyframe Studio from the shell

Each studio tool runs once per command, on this project folder:

    ${call} --args @args.json [--out picture.png]

In PowerShell, put \`&\` before the command.

- \`${run} list --project "${dir}"\`: every tool, with when to use it.
- \`help\` with \`{"tool":"<name>"}\`: one tool's full contract and an example call that works. Read it before the first call of a tool.
- Arguments are one JSON object. Write it to a file and pass \`--args @that-file.json\`: JSON typed inline breaks on shell quoting. Keep those files outside the project folder, or delete them after.
- The answer is JSON on stdout. Exit code 0: done. 1: the tool refused; its \`error\` carries a \`fix\` and a working \`example\`. 2: the command line was wrong.
- A tool that shows a picture writes it as a PNG (\`--out\`, or \`<tool>.png\` in the project folder). Open the PNG and look at it before saying anything about how a drawing or a motion looks.

${WORKFLOW}- With the MCP server set up (\`keyframe setup\`) the same tools are served directly; this skill is the path without it.
`;
}

/**
 * The skill the Claude Code plugin ships (skills/keyframe/SKILL.md): the same workflow, through the
 * MCP server the plugin starts, on the folder the agent was started in. One text for every install,
 * so it names no path; test/plugin.test.js keeps the committed file equal to it.
 */
export function pluginSkillText() {
  return `---
name: keyframe
description: ${DESCRIPTION} through the plugin's MCP tools, with no studio window. ${USE_WHEN}
---

# Keyframe Studio

The plugin starts Keyframe Studio's MCP server (\`keyframe-studio\`) on the folder the agent was started in: every drawing, animation and export is written there. No studio window has to be open.

- \`start_here\` first: what is in the folder, what the studio can do and the order of work.
- \`help\` with \`{"tool":"<name>"}\`: one tool's full contract and an example call that works. Read it before the first call of a tool.
- A refused call carries a \`fix\` and a working \`example\`: follow them instead of guessing.
- A tool that shows a picture returns it, and writes it as a PNG in the folder. Look at it before saying anything about how a drawing or a motion looks.

${WORKFLOW}`;
}

/**
 * Write (or update) the skill in <dir>/.claude/skills/keyframe/SKILL.md.
 * @param {string} dir
 * @param {string} text
 * @returns {{ file: string, backup: string|null, changed: boolean }}
 */
export function addSkill(dir, text, now = new Date()) {
  const abs = path.resolve(dir);
  try { if (!fs.statSync(abs).isDirectory()) throw new Error(); } catch { throw new StudioError('not-a-folder', `There is no folder at ${abs}.`, { dir: abs }); }
  const file = path.join(abs, SKILL_FILE);
  let old = null;
  try { old = fs.readFileSync(file, 'utf8'); } catch { /* none yet */ }
  if (old === text) return { file, backup: null, changed: false };
  let backup = null;
  if (old !== null) {
    backup = `${file}.keyframe-backup-${now.toISOString().replace(/[:.]/g, '-')}`;
    fs.copyFileSync(file, backup);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
  return { file, backup, changed: true };
}
