// Gate for the Claude Code plugin (.claude-plugin/, skills/keyframe/SKILL.md): the manifests name this
// version, the server they start is this checkout's MCP server pinned to the agent's folder, and the
// committed skill is exactly what pluginSkillText() writes, naming only tools the studio serves.
//
// After changing the skill's text: node -e "import('./src/core/project-skill.js').then(m => require('fs').writeFileSync('skills/keyframe/SKILL.md', m.pluginSkillText()))"

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pluginSkillText } from '../src/core/project-skill.js';
import { TOOLS } from '../src/mcp/server.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (/** @type {string} */ rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const VERSION = read('VERSION').trim();

test('the plugin and its marketplace entry name this version and this repository', () => {
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'));
  const market = JSON.parse(read('.claude-plugin/marketplace.json'));
  assert.equal(plugin.name, 'keyframe');
  assert.equal(plugin.version, VERSION);
  assert.equal(plugin.license, 'MIT');
  assert.ok(fs.existsSync(path.join(ROOT, plugin.icon)), `the icon ${plugin.icon} is in the repository`);
  const entry = market.plugins.find((/** @type {any} */ p) => p.name === plugin.name);
  assert.ok(entry, 'the marketplace lists the plugin');
  assert.equal(entry.source, './', 'the plugin is the repository itself, so the server it starts is in it');
  assert.equal(entry.version, VERSION);
  assert.equal(entry.description, plugin.description);
});

test('the plugin starts this checkout\'s MCP server on the folder the agent was started in', () => {
  const { mcpServers } = JSON.parse(read('.claude-plugin/plugin.json'));
  assert.deepEqual(Object.keys(mcpServers), ['keyframe-studio']);
  const server = mcpServers['keyframe-studio'];
  assert.equal(server.command, 'node');
  assert.equal(server.args[0], '${CLAUDE_PLUGIN_ROOT}/tools/mcp-server.js');
  assert.ok(fs.existsSync(path.join(ROOT, 'tools', 'mcp-server.js')));
  assert.deepEqual(server.args.slice(1), ['--project', '.'], 'pinned to the agent\'s folder, not to the page');
});

test('the committed skill is the generated one and names only real tools', () => {
  const text = read('skills/keyframe/SKILL.md');
  assert.equal(text, pluginSkillText(), 'skills/keyframe/SKILL.md is stale: write it again (command at the top of this file)');
  const head = text.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
  assert.ok(head, 'front matter with a name and a description');
  assert.equal(head[1], 'keyframe');
  assert.ok(head[2].length < 1024);
  assert.doesNotMatch(text, /keyframe run|--project "|[A-Z]:\\|\/Users\//, 'one text for every install: no shell command, no path');
  const names = new Set(TOOLS.map(t => t.name));
  const named = [...text.matchAll(/`([a-z]+(?:_[a-z]+)+|help)`/g)].map(m => m[1]);
  assert.ok(named.length >= 15, `the skill walks the toolset (${named.length} names)`);
  for (const n of named) assert.ok(names.has(n), `${n} is a tool the studio serves`);
  for (const core of ['start_here', 'draw_rig', 'style_guide', 'write_animation', 'see_animation', 'export_art']) assert.ok(named.includes(core), core);
});
