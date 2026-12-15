// What to do about a refusal. Every error a tool returns carries `fix`: one sentence that tells
// the caller how to get past it, so a model that has never seen the studio does not stall on a
// bare code. (Phase 1 of docs/roadmap.md.)
//
// Specific codes first, then families by the shape of the code. The details of the error are
// read, so a list of what exists (`available`) is pointed at instead of guessed.

const SPECIFIC = {
  'bad-arguments': 'Call help with this tool\'s name for the full argument contract; `example` below is a call that works.',
  'bad-argument': 'Check the value against the tool\'s contract (help {tool}); `example` below is a call that works.',
  'foreign-folder': 'Open a project in the studio page (Projects) or start the server with --project <folder>, then call start_here.',
  'unknown-tool': 'Call help with no arguments for the list of tools.',
  'runtime-version': 'Re-export the skeleton from Spine 4.2 as JSON, or convert it with the studio, then try again.',
  'runtime-parse': 'Call check_skeleton on the file: its findings name the part the parser rejects.',
  'runtime-guard': 'Call check_skeleton on the file: the draw-order findings name the keys to fix.',
  'spine-license-required': 'The owner turns the Spine add-on on in Settings after accepting the Spine Runtimes License (their own Spine license); an agent never accepts it for them.',
  'spine-addon-off': 'Ask the owner to enable the Spine add-on in Settings (it needs their own Spine license), or use the tools that run on the studio\'s own engine.',
  'no-ffmpeg': 'ffmpeg is an optional program: install it (Settings lists how) or ask the owner to, then call again.',
  'no-yt-dlp': 'yt-dlp is an optional program: install it (Settings lists how), or save the video into reference/ by hand.',
  'no-spine-cli': 'The Spine command line is optional: use check_skeleton instead, or set SPINE_CLI to a licensed Spine install.',
  'no-agent-cli': 'The agent CLI for this slot is not installed: install it (Settings lists how) and sign in once in a terminal, or choose another agent for the slot.',
  'agent-off': 'The slot has no agent: choose Claude Code, Codex CLI or Gemini CLI for it in Settings.',
  'no-team': 'Only the studio\'s own Director has a team: do the work yourself, or add helpers in the studio\'s Settings (AI connection).',
  'team-timeout': 'Do the work yourself, or ask the helper again with a smaller task.',
  'claude-desktop-missing': 'Install Claude Desktop from claude.ai/download and open it once, then press Add again; or use Claude Code instead.',
  'claude-desktop-config-invalid': 'Open Claude Desktop > Settings > Developer > Edit Config, fix or empty the file, then press Add again; or paste the block shown in Settings by hand.',
  'update-too-big': 'Download the new version from the releases page instead; this download was not a Keyframe Studio package.',
  'update-unreachable': 'Check the internet connection and try again from Settings > About, or download the new version from the releases page.',
  'update-no-checksum': 'Nothing was installed. Try again later, or download the new version from the releases page.',
  'update-checksum': 'Nothing was installed. Try again; if it fails again, download the new version from the releases page.',
  'update-bad-package': 'Nothing was installed. Download the new version from the releases page.',
  'update-not-packaged': 'A source folder is updated with git pull; only the installed app updates itself.',
  'update-not-writable': 'Download the new version from the releases page, or install the app with Install.cmd so it lives in a folder it can write.',
  'update-none': 'There is nothing to install: Check now in Settings > About looks again.',
  'folder-picker-missing': 'Type or paste the folder\'s full path in the box instead (for example C:\\Games\\Hero).',
  'project-mcp-invalid': 'Fix the folder\'s .mcp.json by hand (it must be valid JSON), or move it aside, then run keyframe setup again.',
  'update-bad-install': 'Install the app again with the setup or Install.cmd; your projects and settings are kept.',
  'agent-busy': 'The slot is still working: wait for its answer, or stop it first.',
  'unknown-asset': 'Use a reference from `available`, written asset:<pack>/<item>.',
  'asset-not-found': 'Search with find_assets first (query), then pass a row\'s path or ref, or for a folder row its root joined with its path.',
  'not-proven': 'Run the calls named in `missing` on the delivery (check_skeleton, critique_animation; critique_art for a drawing), read and look at what they say, fix what they find, then reply ready.',
  'weak-verdict': 'Revise what critique_animation found and critique again until it says good; or, when a weakness stays on purpose, reply ready with `weak` naming it in one plain sentence for the owner.',
  'stale-drawing': 'Open the drawing again to see the newer version, or save the board\'s copy under another name.',
  'not-ours': 'draw_rig only redraws files it drew (a <name>.parts.json sits beside them): choose another `name` or `folder`.',
  'check-failed': 'The findings name what the check rejects in the drawing: fix those parts and call again.',
  'bad-parts': 'Fix the parts the message lists (unique names, an existing parent, one SVG with a viewBox each) and call again.',
  'unknown-technique': 'Pick an id from `available` (style_guide { techniques: true } lists them by family), or learn a new card with style_guide { learn: { technique, family, name, summary, rules, source } }.',
  'nothing-learned': 'Add what the reference or critique taught: rules, numbers measured from it, a check, or a lesson (what was off and how it was fixed).',
  'bad-style': 'Fix the settings the message lists: palette colours as #rrggbb, weights and radii as numbers, light amounts from 0 to 1; style_guide with no arguments shows the guide as it is.',
  'style-locked': 'The person chose this project\'s style: draw in it. Change it only when they ask, with the same call and unlock: true.',
  'no-drawing': 'Give the <name>.parts.json file draw_rig wrote (scan_project lists the project\'s files), or draw it first with draw_rig.',
  'bad-aseprite': 'The message names what could not be read: save the file again in Aseprite (File > Save, not an export), or hide or merge the layers it names, then import again.',
  'bad-svg': 'Give every part one complete SVG document with a viewBox, e.g. <svg viewBox="0 0 100 100">...</svg>.',
  'base-protected': 'The owner\'s file is never written: write into a delivery (leave `into` empty for <base>_v2.json, or name a new file).',
  'base-is-delivery': 'Pass the owner\'s base as `from` (scan_project shows which file is the base).',
  'delivery-refused': 'Read the findings in details: they name what the write would break. Fix the clip and write again.',
  'busy': 'Another write is running on this file: wait a moment and call again.',
  'changed-during-write': 'The file changed while writing: read it again (scan_project, read_rig) and repeat the call.',
  'setup-moved': 'The owner changed the base: the base wins. Read it again (read_rig) and write the clip onto the new version.',
  'ambiguous-skeleton': 'Several skeletons are in the folder: pass `file` (scan_project lists them).',
  'no-skeleton': 'There is no skeleton in this folder yet: export the rig as Spine 4.2 JSON (or a Keyframe file) into it, then call start_here.',
  'not-a-chain': 'List one limb\'s bones on one parent line (read_rig shows the parents), e.g. upper arm, forearm, hand; or use mode "distance" for bones that are not one chain.',
  'attachment-ambiguous': 'The attachment name exists in several skins: pass `skin` (read_rig lists the skins).',
  'missing-bone-world': 'A bone has no world transform in the setup pose: check_skeleton names it; check the rig in Spine.',
  'internal-error': 'This is a studio bug, not your input: report the message to the owner and try another way.',
};

/** @type {Array<[RegExp, string]>} */
const FAMILIES = [
  [/^unknown-|^no-such-|-not-found$/, 'Use one of the names in details.available, or list what exists first (scan_project, read_rig).'],
  [/^bad-|-malformed$/, 'Call help with this tool\'s name for the expected shape; `example` below is a call that works.'],
  [/^png-|^atlas-|^missing-page$|^no-atlas$/, 'The art beside the skeleton is missing or unreadable: run check_skeleton and check that the .atlas and its page images sit next to the JSON.'],
  [/^stale-|-exists$|^name-taken$|^target-/, 'Something with that name already exists or changed: read the current state again and pick a new name or `replace: true`.'],
  [/^mesh-|^bone-|^zero-weight|^last-influence/, 'The mesh or bones do not fit this operation: read_rig shows the attachment types and bone names to use.'],
];

/**
 * @param {string} code
 * @param {object} [details]
 * @returns {string}
 */
export function fixFor(code, details = {}) {
  if (Object.hasOwn(SPECIFIC, code)) return SPECIFIC[code];
  for (const [pattern, fix] of FAMILIES) if (pattern.test(code)) return fix;
  if (Array.isArray(details?.available)) return 'Use one of the names in details.available.';
  return 'Read the message: it names what was refused. help with this tool\'s name gives its full contract.';
}
