// Weight painting: a mesh bound to a chain of bones bends smoothly and keeps its setup pose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paintWeights, applyPaint, gridFromRegion } from '../src/spine/paint.js';
import { composeDelivery } from '../src/deliver/compose.js';
import { decodeVertices } from '../src/spine/weights.js';
import { checkSkeleton } from '../src/spine/check.js';
import { parseSkeleton, poseSetup, sampleAnimation } from '../src/runtime/index.js';
import { isStudioError } from '../src/shared/errors.js';

// A ribbon 150 long and 30 high lying along a chain of three bones, each 50 long.
const rig = () => ({
  skeleton: { spine: '4.2.43', hash: 'paint-test' },
  bones: [{ name: 'root' }, { name: 'b1', parent: 'root', length: 50 }, { name: 'b2', parent: 'b1', x: 50, length: 50 }, { name: 'b3', parent: 'b2', x: 50, length: 50 }],
  slots: [{ name: 'ribbon', bone: 'b1', attachment: 'ribbon' }],
  skins: [{ name: 'default', attachments: { ribbon: { ribbon: { x: 75, y: 0, width: 150, height: 30 } } } }],
  animations: { bend: { bones: { b2: { rotate: [{ value: 30 }] }, b3: { rotate: [{ value: 30 }] } } } },
});
const setup = async sk => (await poseSetup(await parseSkeleton(sk))).bones;
const worldVertices = (mesh, bones) => decodeVertices(mesh).vertices.map(v => v.influences.reduce((p, e) => {
  const b = bones[e.bone], m = b.matrix;
  return { x: p.x + e.weight * (m.a * e.x + m.b * e.y + b.worldX), y: p.y + e.weight * (m.c * e.x + m.d * e.y + b.worldY) };
}, { x: 0, y: 0 }));

test('a region becomes a grid mesh with the same picture: hull first, corners where the region\'s corners are', () => {
  const g = gridFromRegion({ x: 75, y: 0, width: 150, height: 30 }, 12, 2);
  assert.equal(g.points.length, 13 * 3); assert.equal(g.hull, 2 * 12 + 2 * 2); assert.equal(g.triangles.length, 12 * 2 * 6);
  assert.deepEqual([g.points[0], g.points[12]].map(p => [p.x, p.y]), [[0, 15], [150, 15]]);
  assert.ok(g.uvs.every(u => u >= 0 && u <= 1));
});

test('painted along the chain: the root end follows the first bone, the tip the last, the middle blends', async () => {
  const sk = rig(), bones = await setup(sk);
  const result = paintWeights(sk, { slot: 'ribbon', attachment: 'ribbon', bones: ['b1', 'b2', 'b3'], grid: [12, 2] }, { setupBones: bones });
  assert.equal(result.attachment.type, 'mesh');
  assert.ok(result.report.setupDrift < 1e-3, 'the setup pose moved');
  const decoded = decodeVertices(result.attachment), g = gridFromRegion(sk.skins[0].attachments.ribbon.ribbon, 12, 2);
  const owner = i => decoded.vertices[i].influences.reduce((a, e) => (e.weight > a.weight ? e : a)).bone;
  const index = name => sk.bones.findIndex(b => b.name === name);
  const at = x => g.points.findIndex(p => Math.abs(p.x - x) < 1e-6 && p.y === 15);
  assert.equal(owner(at(0)), index('b1')); assert.equal(owner(at(75)), index('b2')); assert.equal(owner(at(150)), index('b3'));
  assert.ok(decoded.vertices[at(50)].influences.length >= 2, 'the vertex on the joint should blend two bones');
  for (const v of decoded.vertices) assert.ok(Math.abs(v.influences.reduce((a, e) => a + e.weight, 0) - 1) < 1e-4);
  assert.ok(result.report.blendedVertices > 6);
});

test('posed, the ribbon bends as one smooth piece: no edge tears, the tip follows the last bone', async () => {
  const sk = rig(), bones = await setup(sk);
  const painted = applyPaint(sk, paintWeights(sk, { slot: 'ribbon', attachment: 'ribbon', bones: ['b1', 'b2', 'b3'], grid: [12, 2] }, { setupBones: bones }));
  assert.deepEqual(checkSkeleton(painted).filter(f => f.level === 'fatal'), []);
  const data = await parseSkeleton(painted);
  const mesh = painted.skins[0].attachments.ribbon.ribbon;
  const rest = worldVertices(mesh, bones), [posed] = await sampleAnimation(data, 'bend', [0]);
  const bent = worldVertices(mesh, posed.bones), tri = mesh.triangles;
  for (let t = 0; t < tri.length; t += 3) for (const [a, b] of [[tri[t], tri[t + 1]], [tri[t + 1], tri[t + 2]]]) {
    const before = Math.hypot(rest[a].x - rest[b].x, rest[a].y - rest[b].y), after = Math.hypot(bent[a].x - bent[b].x, bent[a].y - bent[b].y);
    assert.ok(after / before < 1.35 && after / before > 0.65, `edge ${a}-${b} stretched ${(after / before).toFixed(2)}x`);
  }
  // the top edge turns gradually: no single step between neighbours turns more than 25 degrees
  const top = [...Array(13).keys()].map(i => bent[i]);
  for (let i = 1; i + 1 < top.length; i++) {
    const a1 = Math.atan2(top[i].y - top[i - 1].y, top[i].x - top[i - 1].x), a2 = Math.atan2(top[i + 1].y - top[i].y, top[i + 1].x - top[i].x);
    assert.ok(Math.abs(a2 - a1) * 180 / Math.PI < 25, `a kink of ${(Math.abs(a2 - a1) * 180 / Math.PI).toFixed(1)} degrees at column ${i}`);
  }
  assert.ok(top[12].y > top[0].y + 40, 'the tip should have lifted with the bend');
});

test('requests that cannot be painted are refused with what to do', async () => {
  const sk = rig(), bones = await setup(sk);
  const refuses = (request, pattern) => assert.throws(() => paintWeights(sk, { slot: 'ribbon', attachment: 'ribbon', ...request }, { setupBones: bones }), e => isStudioError(e) && pattern.test(e.message), JSON.stringify(request));
  refuses({ bones: ['b1'] }, /grid: \[columns, rows\]/);
  refuses({ bones: ['b1', 'nope'], grid: [4, 2] }, /No bone named "nope"/);
  refuses({ bones: ['b1'], grid: [4, 2], maxInfluences: 6 }, /maxInfluences/);
  const painted = applyPaint(sk, paintWeights(sk, { slot: 'ribbon', attachment: 'ribbon', bones: ['b1', 'b2'], grid: [4, 2] }, { setupBones: bones }));
  painted.animations.wobble = { attachments: { default: { ribbon: { ribbon: { deform: [{ time: 0 }] } } } } };
  assert.throws(() => paintWeights(painted, { slot: 'ribbon', attachment: 'ribbon', bones: ['b1'] }, { setupBones: bones }), e => isStudioError(e) && /deform keys/.test(e.message));
});

test('a later animation write keeps the painted mesh, and lets the base win when the owner changed it', async () => {
  const base = rig(), bones = await setup(base);
  const painted = applyPaint(base, paintWeights(base, { slot: 'ribbon', attachment: 'ribbon', bones: ['b1', 'b2', 'b3'], grid: [6, 2] }, { setupBones: bones }), { baseSkeleton: base, baseName: 'rig.json' });
  const clip = { bones: { b2: { rotate: [{ time: 0, value: 0 }, { time: 0.5, value: 20 }] } } };
  const kept = await composeDelivery({ base, previous: painted, name: 'wave', animation: clip });
  assert.equal(kept.skeleton.skins[0].attachments.ribbon.ribbon.type, 'mesh');
  assert.deepEqual(kept.report.paintedMeshes.kept, ['default/ribbon/ribbon']);
  const changed = rig(); changed.skins[0].attachments.ribbon.ribbon.width = 160;
  const lost = await composeDelivery({ base: changed, previous: painted, name: 'wave', animation: clip });
  assert.equal(lost.skeleton.skins[0].attachments.ribbon.ribbon.type, undefined);
  assert.equal(lost.report.paintedMeshes.dropped[0].reason, 'base-changed');
});

// A 2-bone limb 120 long (upperArm 60 + forearm 60), e.g. a side-view arm or leg.
const limbRig = (elbowSetupRotation = 0) => ({
  skeleton: { spine: '4.2.43', hash: 'limb-test' },
  bones: [
    { name: 'root' },
    { name: 'upperArm', parent: 'root', length: 60 },
    { name: 'forearm', parent: 'upperArm', x: 60, rotation: elbowSetupRotation, length: 60 },
  ],
  slots: [{ name: 'arm', bone: 'upperArm', attachment: 'arm' }],
  skins: [{ name: 'default', attachments: { arm: { arm: { x: 60, y: 0, width: 120, height: 20 } } } }],
  animations: { flex: { bones: { forearm: { rotate: [{ value: 60 }] } } } },
});

test('hinge mode keeps proximal root and distal wrist rigid while blending smoothly across the elbow', async () => {
  const sk = limbRig(), bones = await setup(sk);
  const result = paintWeights(sk, { slot: 'arm', attachment: 'arm', bones: ['upperArm', 'forearm'], grid: [12, 2], mode: 'hinge', hingeBlend: 0.25 }, { setupBones: bones });
  assert.ok(result.report.setupDrift < 1e-3);
  assert.equal(result.report.settings.mode, 'hinge');
  assert.equal(result.report.settings.smooth, 0);

  const decoded = decodeVertices(result.attachment), g = gridFromRegion(sk.skins[0].attachments.arm.arm, 12, 2);
  const idx = name => sk.bones.findIndex(b => b.name === name);
  const at = x => g.points.findIndex(p => Math.abs(p.x - x) < 1e-6 && p.y === 10);

  // Root (x=0) is 100% upperArm, wrist (x=120) is 100% forearm (zero proximal leak), elbow (x=60) blends 50/50.
  assert.deepEqual(decoded.vertices[at(0)].influences.map(e => [e.bone, e.weight]), [[idx('upperArm'), 1]]);
  assert.deepEqual(decoded.vertices[at(120)].influences.map(e => [e.bone, e.weight]), [[idx('forearm'), 1]]);
  const elbow = decoded.vertices[at(60)].influences;
  assert.equal(elbow.length, 2);
  assert.ok(Math.abs(elbow[0].weight - 0.5) < 0.05 && Math.abs(elbow[1].weight - 0.5) < 0.05);

  // Posed at 60 deg elbow flex: wrist edge length stays rigid (no rubber stretch).
  const painted = applyPaint(sk, result);
  assert.deepEqual(checkSkeleton(painted).filter(f => f.level === 'fatal'), []);
  const mesh = painted.skins[0].attachments.arm.arm;
  const rest = worldVertices(mesh, bones);
  const [posed] = await sampleAnimation(await parseSkeleton(painted), 'flex', [0]);
  const bent = worldVertices(mesh, posed.bones);
  const w1 = at(110), w2 = at(120);
  const before = Math.hypot(rest[w1].x - rest[w2].x, rest[w1].y - rest[w2].y);
  const after = Math.hypot(bent[w1].x - bent[w2].x, bent[w1].y - bent[w2].y);
  assert.ok(Math.abs(after / before - 1) < 0.01, `wrist edge stretched ${(after / before).toFixed(4)}x`);
});

test('hinge mode works on 3+ bone chains with linear profile', async () => {
  const sk = rig(), bones = await setup(sk);
  const result = paintWeights(sk, { slot: 'ribbon', attachment: 'ribbon', bones: ['b1', 'b2', 'b3'], grid: [15, 2], mode: 'hinge', hingeBlend: 0.2, hingeProfile: 'linear' }, { setupBones: bones });
  assert.ok(result.report.setupDrift < 1e-3);
  const decoded = decodeVertices(result.attachment), g = gridFromRegion(sk.skins[0].attachments.ribbon.ribbon, 15, 2);
  const idx = name => sk.bones.findIndex(b => b.name === name);
  const at = x => g.points.findIndex(p => Math.abs(p.x - x) < 1e-6 && p.y === 15);
  assert.deepEqual(decoded.vertices[at(0)].influences.map(e => [e.bone, e.weight]), [[idx('b1'), 1]]);
  assert.deepEqual(decoded.vertices[at(70)].influences.map(e => [e.bone, e.weight]), [[idx('b2'), 1]]);
  assert.deepEqual(decoded.vertices[at(150)].influences.map(e => [e.bone, e.weight]), [[idx('b3'), 1]]);
  assert.equal(decoded.vertices[at(50)].influences.length, 2);
  assert.equal(decoded.vertices[at(100)].influences.length, 2);
});

test('bisector mode cleanly separates a pre-bent 2-bone limb across the joint plane', async () => {
  const sk = limbRig(70), bones = await setup(sk);
  const result = paintWeights(sk, { slot: 'arm', attachment: 'arm', bones: ['upperArm', 'forearm'], grid: [12, 2], mode: 'bisector', hingeBlend: 0.25 }, { setupBones: bones });
  assert.ok(result.report.setupDrift < 1e-3);
  assert.equal(result.report.settings.mode, 'bisector');
  const decoded = decodeVertices(result.attachment), g = gridFromRegion(sk.skins[0].attachments.arm.arm, 12, 2);
  const idx = name => sk.bones.findIndex(b => b.name === name);
  const at = x => g.points.findIndex(p => Math.abs(p.x - x) < 1e-6 && p.y === 10);
  assert.deepEqual(decoded.vertices[at(0)].influences.map(e => [e.bone, e.weight]), [[idx('upperArm'), 1]]);
  assert.deepEqual(decoded.vertices[at(120)].influences.map(e => [e.bone, e.weight]), [[idx('forearm'), 1]]);
  for (const v of decoded.vertices) assert.ok(Math.abs(v.influences.reduce((a, e) => a + e.weight, 0) - 1) < 1e-4);

  // The split follows the plane that halves the elbow angle, worked out here from the setup pose:
  // its normal is unit(upper arm) + unit(forearm), through the elbow; the band is hingeBlend x the shorter bone.
  const upper = bones[idx('upperArm')], fore = bones[idx('forearm')];
  const nx = upper.matrix.a + fore.matrix.a, ny = upper.matrix.c + fore.matrix.c, norm = Math.hypot(nx, ny);
  const band = 0.25 * 60 * (norm / 2);
  const smooth = t => t * t * (3 - 2 * t);
  let below = 0, above = 0, across = 0;
  g.points.forEach((p, i) => {
    const signed = ((p.x - fore.worldX) * nx + (p.y - fore.worldY) * ny) / norm;
    const expected = smooth(Math.min(1, Math.max(0, (signed + band) / (2 * band))));
    const got = decoded.vertices[i].influences.find(e => e.bone === idx('forearm'))?.weight ?? 0;
    assert.ok(Math.abs(got - expected) < 2e-3, `vertex ${i} at (${p.x}, ${p.y}): forearm ${got}, the bisector gives ${expected.toFixed(4)}`);
    if (signed < -band) below++; else if (signed > band) above++; else across++;
  });
  assert.ok(below && above && across, 'the grid has vertices on both sides of the joint band and inside it');

  // The painted limb passes the runtime check, its flex animation included.
  const painted = applyPaint(sk, result);
  assert.deepEqual(checkSkeleton(painted).filter(f => f.level === 'fatal'), []);
});

test('hinge and bisector modes refuse invalid options and zero-length terminal bones', async () => {
  const sk = rig(), bones = await setup(sk);
  const refuses = (request, pattern) => assert.throws(() => paintWeights(sk, { slot: 'ribbon', attachment: 'ribbon', grid: [4, 2], ...request }, { setupBones: bones }), e => isStudioError(e) && pattern.test(e.message), JSON.stringify(request));
  refuses({ bones: ['b1', 'b2'], mode: 'bogus' }, /mode must be one of/);
  refuses({ bones: ['b1'], mode: 'hinge' }, /at least 2 bones/);
  refuses({ bones: ['b1', 'b2', 'b3'], mode: 'bisector' }, /exactly 2 bones/);
  refuses({ bones: ['b1', 'b2'], mode: 'hinge', hingeBlend: 0.01 }, /hingeBlend/);
  refuses({ bones: ['b1', 'b2'], mode: 'hinge', hingeProfile: 'cubic' }, /hingeProfile/);

  // a zero-length bone at the very tip with no art in front of it gives the chain no direction
  const bare = limbRig();
  bare.bones.push({ name: 'hand', parent: 'forearm', x: 60 });
  const bareBones = await setup(bare);
  assert.throws(() => paintWeights(bare, { slot: 'arm', attachment: 'arm', bones: ['upperArm', 'forearm', 'hand'], grid: [4, 2], mode: 'hinge' }, { setupBones: bareBones }), e => isStudioError(e) && /no art in front of it/.test(e.message));
});

test('hinge and bisector read the chain root first, whatever order the bones are listed in', async () => {
  for (const [mode, rotation] of [['hinge', 0], ['bisector', 70]]) {
    const sk = limbRig(rotation), bones = await setup(sk);
    const paint = list => paintWeights(sk, { slot: 'arm', attachment: 'arm', bones: list, grid: [12, 2], mode }, { setupBones: bones });
    const forward = paint(['upperArm', 'forearm']), backward = paint(['forearm', 'upperArm']);
    assert.deepEqual(backward.attachment.vertices, forward.attachment.vertices, `${mode}: listing the tip first changed the weights`);
    assert.deepEqual(backward.report.bones, forward.report.bones);
    assert.deepEqual(backward.report.reordered.used, ['upperArm', 'forearm']);
    assert.equal(forward.report.reordered, undefined);
  }
});

test('hinge refuses bones that are not one parent line', async () => {
  const sk = limbRig();
  sk.bones.push({ name: 'otherArm', parent: 'root', length: 60 });
  const bones = await setup(sk);
  assert.throws(() => paintWeights(sk, { slot: 'arm', attachment: 'arm', bones: ['upperArm', 'otherArm'], grid: [4, 2], mode: 'hinge' }, { setupBones: bones }), e => isStudioError(e) && e.code === 'not-a-chain');
  // distance mode keeps taking any set of bones
  assert.ok(paintWeights(sk, { slot: 'arm', attachment: 'arm', bones: ['upperArm', 'otherArm'], grid: [4, 2] }, { setupBones: bones }).attachment);
});

test('a zero-length tip bone (a hand set by click) reaches to the end of the art and stays rigid', async () => {
  const sk = limbRig();
  sk.bones[2].length = 0;
  const bones = await setup(sk);
  const result = paintWeights(sk, { slot: 'arm', attachment: 'arm', bones: ['upperArm', 'forearm'], grid: [12, 2], mode: 'hinge' }, { setupBones: bones });
  assert.ok(result.report.setupDrift < 1e-3);
  const decoded = decodeVertices(result.attachment), g = gridFromRegion(sk.skins[0].attachments.arm.arm, 12, 2);
  const idx = name => sk.bones.findIndex(b => b.name === name);
  const at = x => g.points.findIndex(p => Math.abs(p.x - x) < 1e-6 && p.y === 10);
  assert.deepEqual(decoded.vertices[at(0)].influences.map(e => [e.bone, e.weight]), [[idx('upperArm'), 1]]);
  assert.deepEqual(decoded.vertices[at(120)].influences.map(e => [e.bone, e.weight]), [[idx('forearm'), 1]]);
  const elbow = decoded.vertices[at(60)].influences;
  assert.ok(Math.abs(elbow[0].weight - 0.5) < 0.05, 'the band sits on the elbow');
});
