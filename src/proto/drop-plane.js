// DROP, part 1: the aircraft. A twin-engine transport shown as a cutaway: the far wall, half the roof and the floor are
// drawn; the near wall stops at bench height so the view reaches the men. The nose is toward +x, the tail toward -x,
// and the jump door is in the far wall (-z) near the tail.
//
// Lighting is mostly real here because it is the point of the scene: one coloured lamp by the door and one fill of the same
// colour further up the cabin. Every surface is plain olive or steel, so under the red lamp the palette snaps the whole
// cabin onto the red ramp, and onto the green ramp when the lamp changes. Flak is faked: a glow outside, pale bars thrown
// across the floor through the windows, and one short pulse on a third light.
import * as THREE from 'three';
import { batcher, groundGlow, blink } from './kit.js';

// cabin dimensions, shared with the vignette (aisle limits, where the door is)
export const CABIN = {
  x0: -7, x1: 7, halfWidth: 1.2,
  // centre and radius of the fuselage cross-section
  cy: 1.05, radius: 1.5,
  // the door opening in the far wall
  door: { x0: -5.35, x1: -4.3, top: 1.85 },
  benchZ: 0.86, seatY: 0.46,
  cableY: 2.12, cableZ: -0.15,
};

/**
 * Build the aircraft into a group. P is the DROP palette.
 * Returns { group, setLamp('red' | 'green'), flak(strength), shake, tick(t, dt), lampPos }.
 */
export function buildPlane(app, P) {
  const { T, G, rng } = app;
  const group = new THREE.Group();
  app.scene.add(group);
  // everything that shakes with the airframe hangs off `body`; clouds and flak do not
  const body = new THREE.Group();
  group.add(body);
  const K = batcher(body);
  const C = CABIN;
  const skin = T(P.olive[3]);
  const skinDark = T(P.olive[2]);
  const rib = T(P.night[4]);
  const steel = T(P.night[2]);
  const canvas = T(P.mud[2]);
  const canvasLight = T(P.mud[3]);
  const dark = T(P.night[0]);

  // ---- the tube: slabs laid round an arc, from low on the far wall over the roof to just past the centre line ----
  // angle 0 points at the far wall (-z), 90 degrees is straight up
  const arcPoint = (deg, r = C.radius) => {
    const a = (deg * Math.PI) / 180;
    return [C.cy + Math.sin(a) * r, -Math.cos(a) * r];
  };
  const SEG = 13;
  const A0 = -38;
  const A1 = 104;
  const slabs = [];
  for (let i = 0; i < SEG; i++) slabs.push([A0 + ((A1 - A0) * i) / SEG, A0 + ((A1 - A0) * (i + 1)) / SEG]);
  const slabLen = ((A1 - A0) / SEG) * (Math.PI / 180) * C.radius + 0.04;
  const wallRun = (xa, xb, from, to) => {
    for (const [a, b] of slabs) {
      const mid = (a + b) / 2;
      if (mid < from || mid > to) continue;
      const [y, z] = arcPoint(mid);
      K.box(xb - xa, slabLen, 0.07, mid > 70 ? skinDark : skin, (xa + xb) / 2, y, z, (mid * Math.PI) / 180, 0, 0);
    }
  };
  // far wall and roof, with the door cut out of the lower part of one stretch
  wallRun(C.x0, C.door.x0, A0, A1);
  wallRun(C.door.x1, C.x1, A0, A1);
  wallRun(C.door.x0, C.door.x1, 34, A1);
  // the near wall is only a sill, so the cabin is open to the camera
  K.box(C.x1 - C.x0, 0.5, 0.08, skin, 0, 0.2, C.halfWidth + 0.12);
  K.box(C.x1 - C.x0, 0.06, 0.16, rib, 0, 0.47, C.halfWidth + 0.12);

  // ribs: a hoop every 0.7 along the cabin, drawn as short bars round the same arc, standing proud of the skin
  for (let x = C.x0 + 0.35; x < C.x1; x += 0.7) {
    const inDoor = x > C.door.x0 - 0.1 && x < C.door.x1 + 0.1;
    for (const [a, b] of slabs) {
      const mid = (a + b) / 2;
      if (inDoor && mid < 34) continue;
      const [y, z] = arcPoint(mid, C.radius - 0.08);
      K.box(0.07, slabLen, 0.1, rib, x, y, z, (mid * Math.PI) / 180, 0, 0);
    }
    // the rib's foot on the near side
    K.box(0.07, 0.5, 0.1, rib, x, 0.22, C.halfWidth + 0.05);
  }
  // stringers: long thin rails along the wall and roof
  for (const deg of [-14, 14, 44, 72, 96]) {
    const [y, z] = arcPoint(deg, C.radius - 0.06);
    K.box(C.door.x0 - C.x0, 0.045, 0.06, rib, (C.x0 + C.door.x0) / 2, y, z);
    K.box(C.x1 - C.door.x1, 0.045, 0.06, rib, (C.x1 + C.door.x1) / 2, y, z);
    if (deg > 34) K.box(C.door.x1 - C.door.x0, 0.045, 0.06, rib, (C.door.x0 + C.door.x1) / 2, y, z);
  }
  // door frame
  const [doorTopY, doorTopZ] = arcPoint(34, C.radius - 0.05);
  K.box(0.1, C.door.top, 0.16, rib, C.door.x0, C.door.top / 2, -C.halfWidth - 0.06);
  K.box(0.1, C.door.top, 0.16, rib, C.door.x1, C.door.top / 2, -C.halfWidth - 0.06);
  K.box(C.door.x1 - C.door.x0 + 0.1, 0.1, 0.16, rib, (C.door.x0 + C.door.x1) / 2, doorTopY, doorTopZ);

  // ---- floor: planks of two tones, a tread strip down the aisle, the sill plate at the door ----
  for (let x = C.x0; x < C.x1; x += 0.5) K.box(0.5, 0.08, C.halfWidth * 2 + 0.2, Math.round(x * 2) % 2 ? steel : T(P.night[1]), x + 0.25, -0.04, 0);
  for (let x = C.x0 + 0.2; x < C.x1; x += 0.36) K.box(0.08, 0.02, 0.7, rib, x, 0.012, 0);
  K.box(C.door.x1 - C.door.x0, 0.03, 0.5, rib, (C.door.x0 + C.door.x1) / 2, 0.016, -C.halfWidth + 0.2);
  // belly below the floor, so the aircraft has a body from outside
  for (const [dy, w] of [[-0.3, 2.5], [-0.62, 2.1], [-0.88, 1.5]]) K.box(C.x1 - C.x0, 0.34, w, skinDark, 0, dy, 0);

  // ---- benches: tube frame and a canvas sling, both sides ----
  for (const side of [-1, 1]) {
    const z = side * C.benchZ;
    const xa = side < 0 ? C.door.x1 + 0.15 : C.x0 + 0.9;
    const xb = C.x1 - 0.7;
    K.box(xb - xa, 0.07, 0.46, canvas, (xa + xb) / 2, C.seatY, z);
    K.box(xb - xa, 0.04, 0.05, rib, (xa + xb) / 2, C.seatY - 0.02, z - side * 0.24);
    for (let x = xa + 0.1; x < xb; x += 0.9) K.box(0.05, C.seatY, 0.05, rib, x, C.seatY / 2, z - side * 0.22);
    // a webbing back rest on the far side only (the near one would hide the men)
    if (side < 0) for (let x = xa + 0.2; x < xb; x += 0.3) K.box(0.05, 0.55, 0.03, canvasLight, x, C.seatY + 0.42, z - 0.27, 0.12, 0, 0);
  }

  // ---- the static line cable, its anchor posts, and the dispatcher's strap by the door ----
  K.box(C.x1 - C.x0 - 1.2, 0.035, 0.035, T(P.night[5]), -0.3, C.cableY, C.cableZ);
  for (const x of [C.x0 + 0.5, -2, 2, C.x1 - 0.9]) K.box(0.05, 0.36, 0.05, rib, x, C.cableY + 0.18, C.cableZ);
  K.box(0.05, 0.5, 0.05, canvasLight, C.door.x1 + 0.12, 1.55, -C.halfWidth + 0.12, 0, 0, 0.2);

  // ---- windows: a row of small squares in the far wall. They are emitters, a little lighter than the night outside ----
  const windows = [];
  for (let x = C.door.x1 + 0.9; x < C.x1 - 0.8; x += 1.4) {
    const [y, z] = arcPoint(22, C.radius - 0.1);
    K.box(0.5, 0.46, 0.05, rib, x, y, z, (22 * Math.PI) / 180, 0, 0);
    windows.push(x);
  }
  const windowGlass = G(P.night[4], 1.0);
  const windowMeshes = windows.map((x) => {
    const [y, z] = arcPoint(22, C.radius - 0.14);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.03), windowGlass);
    m.position.set(x, y, z);
    m.rotation.x = (22 * Math.PI) / 180;
    body.add(m);
    return m;
  });

  // ---- cockpit bulkhead with its doorway, and stowage against it ----
  K.box(0.1, 2.3, 0.75, skinDark, C.x1 - 0.1, 1.15, -0.8);
  K.box(0.1, 2.3, 0.75, skinDark, C.x1 - 0.1, 1.15, 0.8);
  K.box(0.1, 0.5, 1.0, skinDark, C.x1 - 0.1, 2.1, 0);
  K.box(0.06, 1.8, 0.9, dark, C.x1 - 0.04, 0.9, 0);
  K.box(0.5, 0.5, 0.6, canvas, C.x1 - 0.5, 0.25, 0.75);
  K.box(0.4, 0.3, 0.5, T(P.mud[1]), C.x1 - 0.5, 0.65, 0.75);
  // first-aid box and a fire extinguisher on the far wall
  K.box(0.36, 0.26, 0.1, canvasLight, 0.2, 1.5, -C.halfWidth - 0.12);
  K.cyl(0.07, 0.07, 0.36, 6, T(P.mud[1]), 3.1, 0.95, -C.halfWidth - 0.02);

  // ---- outside: wings, an engine on each, tail, nose ----
  for (const side of [-1, 1]) {
    const span = side < 0 ? 9.5 : 5.5;
    K.box(3.2, 0.22, span, skinDark, 2.6, 0.05, side * (C.halfWidth + span / 2 + 0.1), 0, 0, 0);
    K.box(2.2, 0.16, span * 0.6, skin, 2.9, 0.2, side * (C.halfWidth + span * 0.3 + 0.1));
    K.geo(new THREE.CylinderGeometry(0.55, 0.45, 2.6, 10).rotateZ(Math.PI / 2), skin, 3.6, 0.1, side * 3.9);
    K.geo(new THREE.CylinderGeometry(0.58, 0.58, 0.3, 10).rotateZ(Math.PI / 2), steel, 4.95, 0.1, side * 3.9);
    K.geo(new THREE.ConeGeometry(0.2, 0.4, 8).rotateZ(-Math.PI / 2), steel, 5.3, 0.1, side * 3.9);
  }
  // tail cone, tailplane and fin
  for (let i = 0; i < 5; i++) {
    const k = 1 - i * 0.17;
    K.box(1.2, 2.2 * k, 2.5 * k, skinDark, C.x0 - 0.6 - i * 1.2, 0.75 + i * 0.16, 0);
  }
  K.box(1.6, 0.14, 6.4, skinDark, C.x0 - 5.0, 1.5, 0);
  K.box(1.9, 2.3, 0.16, skinDark, C.x0 - 5.2, 2.5, 0, 0, 0, 0.25);
  // nose: flight deck with a band of glazing
  K.box(1.4, 2.0, 2.3, skinDark, C.x1 + 0.7, 0.9, 0);
  K.box(1.0, 1.4, 1.8, skinDark, C.x1 + 1.9, 0.6, 0);
  K.box(0.9, 0.45, 2.0, steel, C.x1 + 1.3, 1.95, 0, 0, 0, -0.3);
  K.flush();

  // propellers: three blades that jump round in steps, which reads as spinning without a blurred disc
  const props = [];
  for (const side of [-1, 1]) {
    const hub = new THREE.Group();
    hub.position.set(5.2, 0.1, side * 3.9);
    body.add(hub);
    const blades = batcher(hub, { cast: false });
    for (let b = 0; b < 3; b++) blades.box(0.05, 1.45, 0.2, dark, 0, 0, 0, (b * Math.PI * 2) / 3, 0, 0);
    blades.flush();
    props.push(hub);
  }

  // ---- the jump lamp: red over green in a box by the door ----
  const lampX = C.door.x1 + 0.32;
  const lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.46, 0.12), dark);
  lampBox.position.set(lampX, 1.55, -C.halfWidth - 0.05);
  body.add(lampBox);
  const bulbRed = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.08), G(P.red[4], 1.7));
  bulbRed.position.set(lampX, 1.66, -C.halfWidth + 0.02);
  body.add(bulbRed);
  const bulbGreen = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.08), G(P.green[4], 1.7));
  bulbGreen.position.set(lampX, 1.44, -C.halfWidth + 0.02);
  body.add(bulbGreen);
  const bulbOff = T(P.night[1]);
  const lampLight = new THREE.PointLight(P.red[4], 34, 10, 1.4);
  lampLight.position.set(lampX + 0.5, 1.6, 0.35);
  body.add(lampLight);
  const fill = new THREE.PointLight(P.red[4], 22, 11, 1.4);
  // the fill stands on the open side, so the far wall and its ribs are lit from the front
  fill.position.set(1.2, 1.5, 1.0);
  body.add(fill);
  const lampPool = groundGlow(P.red[4], 3.4, 2.2, 0.35);
  lampPool.position.set(lampX - 0.2, 0.03, -0.3);
  body.add(lampPool);
  let lampColor = 'red';
  const onMat = { red: bulbRed.material, green: bulbGreen.material };
  const setLamp = (color) => {
    lampColor = color;
    const hex = color === 'red' ? P.red[4] : P.green[4];
    bulbRed.material = color === 'red' ? onMat.red : bulbOff;
    bulbGreen.material = color === 'green' ? onMat.green : bulbOff;
    lampLight.color.setHex(hex);
    fill.color.setHex(hex);
    lampPool.material.color.setHex(hex);
  };
  setLamp('red');

  // ---- flak: pale bars thrown across the floor through each window, a pulse of light, a glow outside ----
  const bars = windows.map((x) => {
    const bar = groundGlow(P.fire[2], 0.9, 2.6, 0.5);
    bar.position.set(x + 0.5, 0.035, 0.1);
    bar.rotation.y = 0.5;
    bar.visible = false;
    body.add(bar);
    return bar;
  });
  const flakLight = new THREE.PointLight(P.fire[2], 0, 16, 1.2);
  flakLight.position.set(1, 1.4, -3);
  body.add(flakLight);
  const bursts = [];
  for (let i = 0; i < 5; i++) {
    const burst = new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 4), G(P.fire[1], 1.5));
    burst.visible = false;
    group.add(burst);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9, 6, 4), T(P.night[2]));
    puff.visible = false;
    group.add(puff);
    bursts.push({ burst, puff, age: 9 });
  }
  let flakT = 9;
  let nextBurst = 0;
  /** A burst outside. near = 0..1: how close; a near one lights the cabin and shakes it. */
  const flak = (near = 0.5) => {
    const b = bursts[nextBurst++ % bursts.length];
    b.age = 0;
    b.burst.position.set(rng.range(-4, 9), rng.range(-1, 5), -rng.range(7, 13) + near * 3);
    b.puff.position.copy(b.burst.position);
    if (near > 0.4) {
      flakT = 0;
      plane.shake = Math.max(plane.shake, near);
    }
  };

  // ---- the night outside: a cloud deck sliding aft below, and a few stars ----
  const clouds = [];
  const cloudMats = [T(P.night[2]), T(P.night[3]), T(P.night[1])];
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), cloudMats[i % 3]);
    cloud.scale.set(rng.range(4, 9), rng.range(0.7, 1.4), rng.range(2.5, 5));
    cloud.position.set(rng.range(-40, 40), -rng.range(7, 12), rng.range(-34, 14));
    cloud.castShadow = false;
    cloud.receiveShadow = false;
    group.add(cloud);
    clouds.push(cloud);
  }

  const plane = { group, body, setLamp, flak, shake: 0, lampPos: new THREE.Vector3(lampX, 1.55, -C.halfWidth), windows };
  plane.tick = (t, dt) => {
    if (!group.visible) return;
    // the airframe never sits still: a small stepped tremor, larger for a moment after a near burst
    plane.shake = Math.max(0, plane.shake - dt * 1.4);
    const step = Math.floor(t * 14);
    const jitter = 0.012 + plane.shake * 0.09;
    body.position.set(0, Math.sin(step * 1.7) * jitter, Math.cos(step * 2.3) * jitter * 0.5);
    body.rotation.x = Math.sin(step * 0.9) * plane.shake * 0.03;
    for (const hub of props) hub.rotation.x = step * 0.7;
    // lamp: steady, with a slow breath in the pool so the cabin is not dead
    lampLight.intensity = lampColor === 'red' ? 34 : 38;
    lampPool.material.opacity = blink(t, 1.2) ? 0.35 : 0.3;
    // flak flash: two hard frames of light and floor bars, then gone
    flakT += dt;
    const on = flakT < 0.22 && blink(flakT, 9);
    flakLight.intensity = on ? 46 : 0;
    for (const bar of bars) bar.visible = on;
    windowGlass.color.setHex(on ? P.fire[2] : P.night[4]);
    for (const b of bursts) {
      b.age += dt;
      b.burst.visible = b.age < 0.18;
      b.puff.visible = b.age >= 0.18 && b.age < 5;
      // the smoke is left behind: it slides aft with the clouds
      b.puff.position.x -= dt * 7;
      b.puff.scale.setScalar(1 + Math.min(1.5, b.age * 0.4));
    }
    for (const cloud of clouds) {
      cloud.position.x -= dt * 5.5;
      if (cloud.position.x < -44) cloud.position.x += 88;
    }
  };
  // window meshes are kept so the vignette can hang a hotspot on one
  plane.windowPos = windowMeshes[1].position;
  return plane;
}
