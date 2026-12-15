// Gate for `keyframe skill <folder>` (src/core/project-skill.js): the skill names only tools that
// exist, carries a command that really runs them on that folder, and is written per project with a
// backup, never anywhere global.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SKILL_FILE, addSkill, runCommand, skillText } from '../src/core/project-skill.js';
import { planCommand } from '../tools/keyframe.js';
import { TOOLS } from '../src/mcp/server.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the command is the app\'s keyframe.cmd when installed, this checkout\'s keyframe.js otherwise', () => {
  assert.equal(runCommand(ROOT, { appRoot: 'C:\\Apps\\Keyframe Studio' }), '"C:\\Apps\\Keyframe Studio\\keyframe.cmd" run');
  assert.equal(runCommand(ROOT, { execPath: '/usr/bin/node' }), `"/usr/bin/node" "${path.join(ROOT, 'tools', 'keyframe.js')}" run`);
});

test('the skill is a Claude Code skill pinned to its folder, naming only real tools', () => {
  const text = skillText('kf run', '/work/game');
  const head = text.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
  assert.ok(head, 'front matter with a name and a description');
  assert.equal(head[1], 'keyframe');
  assert.ok(head[2].length < 1024);
  assert.match(text, /kf run <tool> --project "\/work\/game" --args @args\.json/);
  const names = new Set(TOOLS.map(t => t.name));
  const named = [...text.matchAll(/`([a-z]+(?:_[a-z]+)+|help)`/g)].map(m => m[1]);
  assert.ok(named.length >= 15, `the skill walks the toolset (${named.length} names)`);
  for (const n of named) assert.ok(names.has(n), `${n} is a tool the studio serves`);
  for (const core of ['start_here', 'draw_rig', 'write_animation', 'see_animation', 'export_art']) assert.ok(named.includes(core), core);
});

test('keyframe skill [folder] plans a write into that folder only', () => {
  assert.deepEqual(planCommand(['skill'], '/work/game'), { kind: 'skill', dir: path.resolve('/work/game') });
  assert.deepEqual(planCommand(['skill', 'sub'], '/work'), { kind: 'skill', dir: path.resolve('/work', 'sub') });
  assert.equal(planCommand(['skill', 'a', 'b'], '/work').kind, 'error');
});

test('the skill is written in the project, the same text changes nothing, a different one is backed up', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-skill-'));
  try {
    const first = addSkill(dir, 'one\n');
    assert.equal(first.file, path.join(dir, SKILL_FILE));
    assert.equal(fs.readFileSync(first.file, 'utf8'), 'one\n');
    assert.deepEqual([first.changed, first.backup], [true, null]);
    assert.equal(addSkill(dir, 'one\n').changed, false);
    const second = addSkill(dir, 'two\n', new Date('2026-12-15T10:00:00Z'));
    assert.equal(fs.readFileSync(second.backup, 'utf8'), 'one\n');
    assert.equal(fs.readFileSync(second.file, 'utf8'), 'two\n');
    assert.throws(() => addSkill(path.join(dir, 'missing'), 'x'), /no folder/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the command the skill hands the agent runs a tool on the pinned folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-skill-run-'));
  try {
    const done = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'keyframe.js'), 'skill', dir], { encoding: 'utf8' });
    assert.equal(done.status, 0, done.stderr);
    const text = fs.readFileSync(path.join(dir, SKILL_FILE), 'utf8');
    assert.ok(text.includes(runCommand(ROOT)), 'the checkout command is baked in');
    // Run it the way the skill says: the tool answers JSON for that folder.
    const args = path.join(os.tmpdir(), `kf-skill-args-${process.pid}.json`);
    fs.writeFileSync(args, '{}');
    const run = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'keyframe.js'), 'run', 'start_here', '--project', dir, '--args', `@${args}`], { encoding: 'utf8' });
    fs.rmSync(args, { force: true });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(JSON.parse(run.stdout), 'JSON on stdout');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
