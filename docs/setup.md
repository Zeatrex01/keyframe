# Setup and settings

Everything the README leaves out about connecting an AI, the `keyframe` command, the settings and
what to do when something does not work. The first session, step by step, is in
[`getting-started.md`](getting-started.md).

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
Details: [`agents.md`](agents.md).

**The Claude Code plugin.** For an agent that only needs the tools, with no studio window and no
clone to keep, install the plugin in Claude Code ([Node.js](https://nodejs.org) 18 or newer on
`PATH`):

```text
/plugin marketplace add Zeatrex01/keyframe
/plugin install keyframe@keyframe
```

The plugin starts the studio's MCP server (`keyframe-studio`) on the folder Claude Code was started
in, so every drawing, animation and export lands there, and adds the `keyframe` skill
(`skills/keyframe/SKILL.md`): the order of work, the style the person chooses and locks first, and
which export fits which asset. `/plugin update keyframe@keyframe` brings a newer version. The page is
not needed; open the folder in it (Projects) whenever you want to see the work.

**Other agents** (Codex, Gemini CLI, Cursor…) get the same two things by hand: the MCP server from
`npm run connect` with `--project <folder>` added to its arguments, and `skills/keyframe/SKILL.md`
given to the agent as its instructions (a Codex or Gemini skill, an `AGENTS.md` or `GEMINI.md`
section, or a rules file). The skill names the tools without a client's prefix, so it reads the
same in every client.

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

**No MCP at all.** `keyframe skill` in a folder (or `keyframe skill <folder>`) writes
`.claude/skills/keyframe/SKILL.md` there instead: a skill that teaches `claude` started in that
folder to call the studio's tools one at a time from the shell, pinned to that folder, with the
exact command for this install. Nothing is registered anywhere else.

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
The first session, step by step: [`getting-started.md`](getting-started.md).

## The `keyframe` command

| Command | What it does |
|---|---|
| `keyframe` | open the studio in your browser |
| `keyframe <folder>` | open the studio on that folder (`keyframe .` for the one you are in) |
| `keyframe mcp [folder]` | the MCP server for an AI client; with a folder it works on that folder, without one on the project open in the studio |
| `keyframe setup [folder]` | make `claude` started in that folder use the studio on it (writes `.mcp.json`) |
| `keyframe skill [folder]` | give `claude` started in that folder a skill to run the tools from the shell, without MCP (writes `.claude/skills/keyframe/SKILL.md`) |
| `keyframe run <tool> [...]` | call one studio tool once on this folder (`keyframe run list` shows them) |

The Windows app puts `keyframe` on your PATH (open a new terminal after installing). From source,
run `npm link` once in the checkout.

To open a project in the page, press **Open a folder** (Projects, or **Open a project** in the top
bar): the system's own folder window opens. You can also paste the folder's path.

## Tools

Thirty-one tools are served to the AI by default: art direction (a style guide), draw, critique
and export art, find assets, read, brief, write, effects, check, critique motion, see, measure, undo, bake, paint
weights, export to Godot, converse, and learn from a reference. More are
available with `--all`. Every tool explains itself (when to use it, every argument, a worked
example, what comes next), so any model can use them without help.
The full list, written from the definitions: [`tools.md`](tools.md).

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
