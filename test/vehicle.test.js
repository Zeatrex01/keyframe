// Gate for the vehicle component (src/art/vehicle.js): a car in side view measured in centimetres,
// whose body kits are slots whose options are attachments, so any kit fits any body: the wheels
// sit on the ground at the measured axles, every option of every slot is drawn on every body, the
// bumpers wrap round the arches instead of covering a wheel, `ride` moves the body and not the
// wheels, and the whole car goes through draw_rig to a skeleton that passes the runtime check.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { presetStyle } from '../src/art/style.js';
import { vehicleParts, VEHICLE_BODIES, VEHICLE_KITS } from '../src/art/vehicle.js';
import { createServer } from '../src/mcp/server.js';

const style = presetStyle();
const car = (spec, name = 'car') => Object.fromEntries(vehicleParts(spec, style, name).map(p => [p.name, p]));
const optionsOf = p => [p.default ?? 'shown', ...Object.keys(p.states ?? {})];

test('every body stands on its wheels at its measured axles', () => {
  for (const [body, b] of Object.entries(VEHICLE_BODIES)) {
    const c = car({ body });
    const R = b.D / 2, wb = b.L - b.oF - b.oR;
    assert.equal(c.car_wheelF.offset[1], R, `${body}: the front wheel touches the ground`);
    assert.equal(c.car_wheelR.offset[1], R, `${body}: the rear wheel touches the ground`);
    assert.equal(Math.round(c.car_wheelF.offset[0] - c.car_wheelR.offset[0]), wb, `${body}: the wheelbase is the measured one`);
    assert.ok(Math.abs(c.car.box[0] - b.L) < 12, `${body}: the body is as long as measured`);
    assert.ok(c.car.box[1] > b.D, `${body}: the body is taller than a wheel`);
    // The front is the front: the lamps are at the right end, the tail lamps at the left.
    assert.ok(b.lightsF.every(p => p[0] > b.L * 0.8) && b.lightsR.every(p => p[0] < b.L * 0.2), `${body}: lamps at the right ends`);
  }
});

test('every option of every slot is drawn on every body, the chosen one shown', () => {
  for (const body of Object.keys(VEHICLE_BODIES)) {
    const c = car({ body });
    for (const [slot, options] of Object.entries(VEHICLE_KITS)) {
      if (slot === 'rims') {
        for (const w of ['car_wheelF', 'car_wheelR']) assert.equal(Object.keys(c[w].states).length, options.length - 1, `${body}: every rim is a state of ${w}`);
        continue;
      }
      const p = c[`car_${slot}`];
      assert.ok(p, `${body}: slot ${slot} is drawn`);
      assert.equal(optionsOf(p).length, options.length, `${body}: every ${slot} option is an attachment`);
      assert.equal(p.parent, 'car', `${body}: ${slot} rides the body`);
    }
  }
  const kitted = car({ body: 'hatch', kit: { spoiler: 'wing', bumperF: 'race', decal: 'none' } });
  assert.equal(kitted.car_spoiler.hidden, undefined, 'a chosen spoiler shows');
  assert.ok(!('wing' in kitted.car_spoiler.states), 'the chosen option is the attachment shown, not a state');
  assert.ok('stock' in kitted.car_bumperF.states, 'the stock bumper stays as a state to switch back to');
  assert.equal(car({ body: 'sedan' }).car_spoiler.hidden, true, 'a slot not chosen is hidden');
  assert.equal(kitted.car_decal.hidden, true);
  assert.equal(car({ body: 'classic' }).car_bumperF.states.chrome, undefined, 'an old car leaves the factory with chrome bumpers');
});

test('bumpers wrap round the arches and never cover a wheel', () => {
  // Every point of every bumper outline, back in car units, stays clear of the tyre.
  const points = (p, shapes) => shapes.filter(s => s.path).flatMap(s => {
    const n = s.path.match(/-?\d+(\.\d+)?/g).map(Number);
    return Array.from({ length: n.length / 2 }, (_, i) => [p.offset[0] - p.box[0] / 2 + n[2 * i], p.offset[1] + p.box[1] / 2 - n[2 * i + 1]]);
  });
  for (const [body, b] of Object.entries(VEHICLE_BODIES)) {
    const c = car({ body });
    const R = b.D / 2;
    for (const [slot, wheel] of [['car_bumperF', 'car_wheelF'], ['car_bumperR', 'car_wheelR']]) {
      const p = c[slot], [wx, wy] = c[wheel].offset;
      for (const shapes of [p.shapes, ...Object.values(p.states).map(s => s.shapes)]) {
        const near = Math.min(...points(p, shapes).map(([x, y]) => Math.hypot(x - wx, y - wy)));
        assert.ok(near > R + 1, `${body}: ${slot} stays off the tyre (${near.toFixed(1)} from the hub, tyre ${R})`);
      }
    }
  }
});

test('no bumper or skirt hangs more than a splitter below the sill', () => {
  // A diffuser fin or a lip may drop a little under the sill; a part dangling lower reads as broken
  // and eats the clearance the ride height sets.
  const points = (p, shapes) => shapes.filter(s => s.path).flatMap(s => {
    const n = s.path.match(/-?\d+(\.\d+)?/g).map(Number);
    return Array.from({ length: n.length / 2 }, (_, i) => p.offset[1] + p.box[1] / 2 - n[2 * i + 1]);
  });
  for (const [body, b] of Object.entries(VEHICLE_BODIES)) {
    const c = car({ body });
    for (const slot of ['car_bumperF', 'car_bumperR', 'car_skirt']) {
      for (const [o, s] of Object.entries(c[slot].states ?? {})) {
        const low = Math.min(...points(c[slot], s.shapes));
        assert.ok(low >= b.sill - 9, `${body}: ${slot} ${o} reaches ${low.toFixed(1)}, sill ${b.sill}`);
      }
    }
  }
});

test('nothing on a front bumper sticks out more than a lip past its nose', () => {
  // A splitter or a bull bar may reach a few centimetres past the bumper's nose; a blade far ahead
  // of it reads as a stray line at game size.
  for (const body of Object.keys(VEHICLE_BODIES)) {
    const p = car({ body }).car_bumperF;
    for (const [o, st] of Object.entries({ shown: { shapes: p.shapes }, ...p.states })) {
      const xs = st.shapes.filter(s => s.path).map(s => s.path.match(/-?\d+(\.\d+)?/g).map(Number).filter((_, i) => i % 2 === 0));
      const past = Math.max(...xs.flat()) - Math.max(...xs[0]);
      assert.ok(past <= 5, `${body}: bumperF ${o} reaches ${past.toFixed(1)} past its nose`);
    }
  }
});

test('ride lowers the body and everything on it, never the wheels', () => {
  const stock = car({ body: 'coupe' }), low = car({ body: 'coupe', ride: -5 });
  for (const n of ['car', 'car_glass', 'car_bumperF', 'car_spoiler', 'car_wells']) assert.equal(Math.round((low[n].offset[1] - stock[n].offset[1]) * 10) / 10, -5, `${n} goes down with the body`);
  assert.deepEqual(low.car_wheelF.offset, stock.car_wheelF.offset);
  assert.deepEqual(low.car_shadow.offset, stock.car_shadow.offset);
});

test('a wrong body, slot or option is refused with the choices', () => {
  assert.throws(() => car({ body: 'tank' }), /sedan/);
  assert.throws(() => car({ kit: { wings: 'gt' } }), /spoiler/);
  assert.throws(() => car({ kit: { spoiler: 'huge' } }), /lip/);
});

test('the car goes through draw_rig to a skeleton with every kit as an attachment', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kf-vehicle-'));
  try {
    const sent = [];
    const { wire } = createServer({ session: { dir, writable: () => true }, version: 'test', write: m => sent.push(m), all: true });
    const call = async (name, args) => {
      sent.length = 0;
      await wire.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
      const r = sent[0].result;
      return { ...(r.structuredContent ?? JSON.parse(r.content.find(c => c.type === 'text').text)), isError: Boolean(r.isError) };
    };
    const drawn = await call('draw_rig', { name: 'rally', parts: [{ name: 'rally', component: { component: 'vehicle', body: 'gt', color: '#2f9bd6', kit: { spoiler: 'gt', decal: 'number' } }, at: [0, 0] }] });
    assert.equal(drawn.isError, false, JSON.stringify(drawn).slice(0, 300));
    const checked = await call('check_skeleton', { file: 'rally.json' });
    assert.equal(checked.isError, false);
    assert.equal(checked.ok ?? checked.valid ?? true, true);
    const skel = JSON.parse(fs.readFileSync(path.join(dir, 'rally.json'), 'utf8'));
    const attachments = Object.values(skel.skins?.[0]?.attachments ?? skel.skins?.default ?? {}).flatMap(a => Object.keys(a));
    for (const name of ['rally_bumperF_sport', 'rally_spoiler_lip', 'rally_wheelF_mesh', 'rally_decal_stripes', 'rally_hood_blower']) assert.ok(attachments.includes(name), `${name} is an attachment to switch to`);
    const sprite = await call('export_art', { file: 'rally.parts.json', kinds: ['sprite'], scales: [0.5] });
    assert.equal(sprite.isError, false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('pop-up lamps stand on the hood between the windscreen foot and the nose, below the roof', () => {
  const withPopups = Object.entries(VEHICLE_BODIES).filter(([, b]) => b.popups);
  assert.ok(withPopups.length > 0, 'at least one body has pop-up lamps');
  for (const [body, b] of withPopups) {
    const cowl = b.glass[b.glass.length - 1][0], roof = Math.max(...b.shell.map(p => p[1]));
    for (const [x, y] of [...b.popups.pod, ...b.popups.lamp]) {
      assert.ok(x > cowl && x < b.L, `${body}: a pop-up point (${x}) is on the hood, ahead of the windscreen`);
      assert.ok(y > b.bumper && y < roof, `${body}: a pop-up point (${y}) is above the bumper and below the roof`);
    }
    const lampFront = Math.max(...b.popups.lamp.map(p => p[0])), podFront = Math.max(...b.popups.pod.map(p => p[0]));
    assert.equal(lampFront, podFront, `${body}: the lit face is the pod's front`);
    const c = car({ body });
    assert.ok(c.car.shapes.length > car({ body: 'coupe' }).car.shapes.length - 2, `${body}: the pod is drawn on the body`);
  }
});

test('the wire rim is laced spokes on a whitewall tyre, on every body', () => {
  for (const body of Object.keys(VEHICLE_BODIES)) {
    const w = car({ body, kit: { rims: 'wire' } }).car_wheelF;
    const lines = w.shapes.filter(s => s.line || s.path);   // lines are placed as paths
    assert.ok(lines.length >= 24, `${body}: the wire rim has at least 24 spokes (${lines.length})`);
    assert.ok(w.shapes.some(s => s.fill === '#f1efe8'), `${body}: the wire rim sits in a whitewall tyre`);
  }
});
