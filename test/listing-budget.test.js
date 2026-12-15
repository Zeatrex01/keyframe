// The compact tool listing is paid by every client in every session before a single call.
// Legacy measured 12,100 tokens before it was compacted; this gate keeps the real tool set
// under budget so a new tool cannot quietly grow it back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, TOOLS } from '../src/mcp/server.js';
import { compactSchema } from '../src/mcp/describe.js';

// 2026-11-24: raised from 18,000 when every entry gained its "Use when" sentence (roadmap Phase 1:
// tools any AI can use without help). Still about 5,500 tokens for the whole listing, with critique_animation on the default wire.
// 2026-11-24: raised to 23,500 for add_effect (roadmap Phase 4), the 25th core tool; its tuning
// knobs sit in one `tune` object described by help, so the tool costs about 1,200 bytes.
// 2026-11-24: raised to 25,000 for draw_rig (Phase 4, #24), the 26th: placeholder art to a rig.
// 2026-11-24: raised to 30,000 for the drawing side: style_guide, critique_art and export_art
// (the art director's guide, check and exports), and the parametric shapes and components of draw_rig.
// 2026-11-27: raised to 30,500 for see_animation's `then` and `layers` (the 0.2 engine's
// crossfades and layers, seen as a game mixes them); nested fields carry one-word hints.
// 2026-11-27: raised to 30,600 for add_effect's particle emitter (`emit`): its recipe names and
// its library sprite, with the rest of its settings in `tune`.
// 2026-11-27: raised to 30,700 for export_art's `pixel` (pixel-art parts, sheets and clips), one
// object whose fields the description explains.
// 2026-11-27: raised to 30,850 for draw_rig's `aseprite` (a rig from an Aseprite file), one
// object whose fields the description explains.
// 2026-11-27: raised to 30,920 for export_godot's `physics` (springs run live in the game, so a
// scarf reacts to the character moving), one enum.
// 2026-11-27: raised to 30,970 for export_art's `trim` (false keeps each PNG at its full box, for
// tiles and nine-slice panels), one boolean.
// 2026-11-28: raised to 32,400 for find_assets, the 31st core tool: the asset catalog (the
// project, the library and the owner's asset folders; usage and changes), one-word hints.
// 2026-11-28: raised to 32,560 for the drawing-technique library on style_guide (`techniques`,
// `technique`, `learn`): three two-word hints, the cards themselves behind the call.
// 2026-11-30: raised to 32,800 for paint_weights' limb modes (`mode`, `hingeBlend`, `hingeProfile`):
// two enums and a number with short hints, the rules in the description.
// 2026-12-15: raised to 32,860 for export_art's `background` (the colour behind a clip's GIF): one
// string with a two-word hint.
// 2026-12-15: raised to 32,910 for draw_rig's `stages` (draft, shape, colour, detail written beside
// the drawing): one boolean with a three-word hint.
// 2026-12-15: raised to 33,000 for draw_rig's `remove` (take parts out of a drawing): one list of
// names with a four-word hint.
// 2026-12-15: raised to 33,060 for a part's `png` (the artist's own picture as a part, or a piece
// cut from a sheet): one property with a short hint, the rules in the description.
// 2026-12-15: raised to 33,180 for write_animation's `starter` (ready-made idle, walk, run, jump,
// wave and punch built for the rig): the motion names are the enum the client validates against.
// 2026-12-15: raised to 33,650 for the show-and-choose checkpoints (style_guide `compare`, `lock`,
// `unlock`; critique_art `options`, `stage`) and export_art's `sprite` kind: short hints, the
// rules in the descriptions.
const BUDGET_BYTES = 33650;
const SUMMARY_MAX = 220;      // one or two sentences

test('the compact listing of the real tool set stays under budget', async () => {
  const sent = [];
  const { wire } = createServer({ session: { dir: null, writable: () => false }, version: 'budget', write: m => sent.push(m) });
  await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const bytes = JSON.stringify(sent[0].result.tools).length;
  assert.ok(bytes <= BUDGET_BYTES, `tools/list is ${bytes} bytes, budget ${BUDGET_BYTES}; move detail into the description (served by help)`);
});

test('every tool has a short summary, a full description, and core tools form the documented path', () => {
  for (const tool of TOOLS) {
    assert.ok(tool.summary.length <= SUMMARY_MAX, `${tool.name} summary is ${tool.summary.length} chars`);
    assert.ok(tool.description.length > tool.summary.length, `${tool.name} description adds to its summary`);
  }
  const core = TOOLS.filter(t => t.tier === 'core').map(t => t.name).sort();
  assert.deepEqual(core, ['add_effect', 'apply_motion', 'bake_animation', 'brief', 'check_skeleton', 'compare_reference', 'critique_animation', 'critique_art', 'delete_animation', 'describe_animation', 'draw_rig', 'export_art', 'export_godot', 'find_assets', 'help', 'list_history',
    'measure_reference', 'paint_weights', 'read_animation', 'read_rig', 'reply', 'restore_file', 'sample_animation', 'scan_project', 'see_animation',
    'see_reference', 'set_curves', 'start_here', 'style_guide', 'wait_for_message', 'write_animation']);
});

test('by default only the core tools are on the wire; `all` adds the shelf', async () => {
  const names = async options => {
    const sent = [];
    const { wire } = createServer({ session: { dir: null, writable: () => false }, version: 'budget', write: m => sent.push(m), ...options });
    await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    return sent[0].result.tools.map(t => t.name);
  };
  const served = await names({});
  assert.equal(served.length, 31);
  assert.ok(served.includes('bake_animation') && !served.includes('export_binary'));
  assert.equal((await names({ all: true })).length, TOOLS.length);

  const sent = [];
  const { wire } = createServer({ session: { dir: null, writable: () => false }, version: 'budget', write: m => sent.push(m) });
  await wire.handle({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'export_binary', arguments: {} } });
  assert.ok(JSON.stringify(sent[0]).includes('export_binary'), 'a shelved tool is refused by name, not run');
  assert.ok(sent[0].error || sent[0].result?.isError, 'a shelved tool cannot be called without --all');
});

test('no served tool points an agent at a tool that is not served', async () => {
  const shelved = TOOLS.filter(t => t.tier !== 'core').map(t => t.name);
  for (const tool of TOOLS.filter(t => t.tier === 'core')) {
    const text = `${tool.summary} ${tool.description} ${JSON.stringify(tool.inputSchema)}`;
    for (const name of shelved) assert.ok(!text.includes(name), `${tool.name} mentions ${name}, which needs --all`);
  }
});

test('the frame width limit of the seeing tools is in the short listing, not only in the refusal', () => {
  for (const name of ['see_animation', 'see_reference']) {
    const width = compactSchema(TOOLS.find(t => t.name === name).inputSchema).properties.width;
    assert.match(width.description, new RegExp(`${width.minimum}.*${width.maximum}`), name);
  }
});
