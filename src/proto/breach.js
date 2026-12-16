// BREACH vignette: a cutaway single-storey building at night. Plan routes for four operators, then execute.
// Mechanic: plan then execute. In PLAN nothing moves: tap an operator, then doors and rooms in order to draw a route;
// tap the last door again to set a hold on it. GO runs the routes in real time: operators stack on doors, open them,
// and rooms are revealed when someone has line of sight into them. Contacts are abstract dummies; nothing is gory.
// An original prototype of the genre: no names, maps or interface from any existing game.
import * as THREE from 'three';
import { rifle, makeCtx } from '../model-kit.js';
import { createApp, batcher, groundGlow, pointerInput, cameraRig, character, caption, hud, blink, css } from './kit.js';
import { BREACH as P, flat } from './palettes.js';

const WALL_H = 1.1;
const WALL_T = 0.3;
const DOOR_W = 1.3;
// a hostile first seen nearer than this has surprised the operator
const CLOSE = 2.6;

// ---------- floor plan ----------
// areas: rectangles [x0, x1, z0, z1]; lit rooms have their lamp on once seen, dark rooms stay blue
const AREAS = {
  OUT: { name: 'outside', rect: [-19, -11, -9, 9], at: [-14.5, 1.5] },
  COR: { name: 'corridor', rect: [-11, 11, -1.6, 1.6], at: [0, 0], lit: false },
  A: { name: 'office', rect: [-11, -4, -7, -1.6], at: [-7.5, -4.3], lit: true },
  B: { name: 'store room', rect: [-4, 3, -7, -1.6], at: [-0.5, -4.3], lit: false },
  C: { name: 'back room', rect: [3, 11, -7, -1.6], at: [7, -4.3], lit: true },
  D: { name: 'lounge', rect: [-11, 0, 1.6, 7], at: [-5.5, 4.3], lit: false },
  E: { name: 'workshop', rect: [0, 11, 1.6, 7], at: [5.5, 4.3], lit: true },
};
// doors: centre, the axis its wall runs along, and the two areas it joins
const DOORS = [
  { id: 'd0', x: -11, z: 0, axis: 'z', areas: ['OUT', 'COR'] },
  { id: 'd1', x: -7.5, z: -1.6, axis: 'x', areas: ['COR', 'A'] },
  { id: 'd2', x: -0.5, z: -1.6, axis: 'x', areas: ['COR', 'B'] },
  { id: 'd3', x: 7, z: -1.6, axis: 'x', areas: ['COR', 'C'] },
  { id: 'd4', x: -5.5, z: 1.6, axis: 'x', areas: ['COR', 'D'] },
  { id: 'd5', x: 5.5, z: 1.6, axis: 'x', areas: ['COR', 'E'] },
  { id: 'd6', x: -11, z: 4.3, axis: 'z', areas: ['OUT', 'D'] },
  { id: 'd7', x: 0, z: 5.0, axis: 'z', areas: ['D', 'E'] },
  { id: 'd8', x: 3, z: -4.5, axis: 'z', areas: ['B', 'C'] },
];
// wall lines: [x1, z1, x2, z2, height]. Far walls stand tall as a backdrop; the rest are cut low so every room is open to view.
const WALLS = [
  [-11, -7, 11, -7, 2.3],
  [11, -7, 11, 7, 2.3],
  [-11, 7, 11, 7, WALL_H],
  [-11, -7, -11, 7, WALL_H],
  [-11, -1.6, 11, -1.6, WALL_H],
  [-11, 1.6, 11, 1.6, WALL_H],
  [-4, -7, -4, -1.6, WALL_H],
  [3, -7, 3, -1.6, WALL_H],
  [0, 1.6, 0, 7, WALL_H],
];
// contacts: hostile dummies and people who must not be shot. Two hostiles stand in the blind corner beside a door.
const CONTACTS = [
  { x: -9.2, z: -5.4, area: 'A', hostile: false },
  { x: -5.4, z: -5.6, area: 'A', hostile: true },
  { x: -2.3, z: -2.2, area: 'B', hostile: true },
  { x: 9.2, z: -5.6, area: 'C', hostile: true },
  { x: 4.8, z: -3.0, area: 'C', hostile: false },
  { x: -3.7, z: 2.2, area: 'D', hostile: true },
  { x: 9.4, z: 5.6, area: 'E', hostile: true },
  { x: 2.4, z: 3.2, area: 'E', hostile: false },
  { x: 9.8, z: 0.2, area: 'COR', hostile: true },
];
const TEAM = [
  { name: 'Cyan', ramp: P.cyan },
  { name: 'Amber', ramp: P.amber },
  { name: 'Green', ramp: P.green },
  { name: 'Violet', ramp: P.violet },
];

// Does the sight line a-b cross the wall segment c-d? The wall's own ends count as part of it, so a line cannot slip
// through the joint between two pieces; the sight line's ends do not, so someone standing in a doorway can see out.
const crosses = (ax, az, bx, bz, cx, cz, dx, dz) => {
  const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
  if (Math.abs(d) < 1e-9) return false;
  const u = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d;
  const v = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
  return u > 0.001 && u < 0.999 && v > -0.001 && v < 1.001;
};

export function breach() {
  hud.title('Night entry · plan, then go', 'pick an operator · tap doors and rooms in order · tap the last door again to hold · go · drag to pan');
  hud.theme({ a1: css(P.amber[1]), a2: css(P.cyan[1]), ui: css(P.room[5]), uiline: css(P.dark[5]), paper: '#e6e2d4' });

  const app = createApp({
    name: 'breach',
    seed: 77,
    palette: flat(P),
    lines: 230,
    viewHeight: (aspect) => (aspect < 1 ? 30 : 21.5),
    target: new THREE.Vector3(innerWidth < innerHeight ? -9 : -2.5, 0.5, 0.8),
    background: P.dark[0],
    look: { dither: 0.022, saturation: 1.1, contrast: 1.1, lift: 0.0 },
  });
  const { scene, T, G } = app;

  // ---------- light: a low blue night; rooms carry their own lamps ----------
  scene.add(new THREE.HemisphereLight(0x9db4d8, P.dark[4], 2.6));
  const moon = new THREE.DirectionalLight(0x9db4d8, 1.5);
  moon.position.set(-12, 22, 9);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -24;
  moon.shadow.camera.right = 24;
  moon.shadow.camera.top = 16;
  moon.shadow.camera.bottom = -16;
  moon.shadow.camera.far = 70;
  moon.shadow.bias = -0.001;
  moon.shadow.normalBias = 0.05;
  scene.add(moon);

  // ---------- the lot outside ----------
  const K = batcher(scene);
  K.box(70, 0.2, 50, T(P.dark[3]), 0, -0.1, 0);
  // parking bays, the van the team came in, a fence along the back
  for (let i = 0; i < 4; i++) K.box(0.16, 0.02, 3.4, T(P.dark[4]), -18.5 + i * 2.6, 0.012, -5.6);
  const van = (x, z) => {
    K.box(4.4, 1.7, 2.0, T(P.dark[4]), x, 1.25, z);
    K.box(1.3, 1.1, 1.9, T(P.dark[5]), x + 2.6, 0.95, z);
    K.box(0.1, 0.5, 1.5, T(P.dark[1]), x + 3.28, 1.2, z);
    for (const wx of [-1.4, 2.3]) for (const wz of [-1, 1]) K.cyl(0.42, 0.42, 0.3, 8, T(P.dark[0]), x + wx, 0.42, z + wz, Math.PI / 2, 0, 0);
  };
  van(-16.4, -5.6);
  for (let x = -22; x < 24; x += 2.4) K.box(0.14, 1.6, 0.14, T(P.dark[3]), x, 0.8, -10.5);
  K.box(46, 0.14, 0.14, T(P.dark[3]), 1, 1.5, -10.5);
  // one lamp on a pole by the entrance: a real light, so the team is readable where it starts
  K.box(0.18, 4.2, 0.18, T(P.dark[3]), -17.6, 2.1, 3.6);
  K.box(1.2, 0.14, 0.2, T(P.dark[3]), -17.1, 4.2, 3.6);
  const lotLamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.4), G(P.lamp[2], 1.6));
  lotLamp.position.set(-16.6, 4.1, 3.6);
  scene.add(lotLamp);
  const lotLight = new THREE.PointLight(P.lamp[2], 30, 13, 1.5);
  lotLight.position.set(-16.2, 3.6, 3.4);
  scene.add(lotLight);
  const lotPool = groundGlow(P.room[1], 7, 5, 0.35);
  lotPool.position.set(-15.8, 0.03, 3.2);
  scene.add(lotPool);

  // ---------- walls and doors: geometry and the sight-blocking segments come from the same plan ----------
  const segments = [];
  const doors = DOORS.map((d) => ({ ...d, open: false, swing: 0 }));
  const wallSide = T(P.dark[4]);
  const wallCap = T(P.room[3]);
  const wallPiece = (x1, z1, x2, z2, h) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.05) return;
    const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    const w = alongX ? len + WALL_T : WALL_T;
    const d = alongX ? WALL_T : len + WALL_T;
    K.box(w, h, d, wallSide, (x1 + x2) / 2, h / 2, (z1 + z2) / 2);
    // the cut top is paler, like a section drawing, so the plan reads at a glance
    K.box(w, 0.08, d, wallCap, (x1 + x2) / 2, h + 0.04, (z1 + z2) / 2);
    segments.push({ x1, z1, x2, z2, door: null });
  };
  for (const [x1, z1, x2, z2, h] of WALLS) {
    const alongX = z1 === z2;
    // doors that sit on this wall line, in order along it
    const on = doors.filter((d) => (alongX ? d.axis === 'x' && d.z === z1 && d.x > x1 && d.x < x2 : d.axis === 'z' && d.x === x1 && d.z > z1 && d.z < z2));
    on.sort((a, b) => (alongX ? a.x - b.x : a.z - b.z));
    let from = alongX ? x1 : z1;
    for (const d of on) {
      const c = alongX ? d.x : d.z;
      if (alongX) wallPiece(from, z1, c - DOOR_W / 2, z1, h);
      else wallPiece(x1, from, x1, c - DOOR_W / 2, h);
      from = c + DOOR_W / 2;
    }
    if (alongX) wallPiece(from, z1, x2, z1, h);
    else wallPiece(x1, from, x1, z2, h);
  }
  // door leaves: hinged at one jamb, taller than the cut walls so they can be found
  for (const d of doors) {
    const alongX = d.axis === 'x';
    d.pivot = new THREE.Group();
    d.pivot.position.set(alongX ? d.x - DOOR_W / 2 : d.x, 0, alongX ? d.z : d.z - DOOR_W / 2);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(alongX ? DOOR_W : 0.14, 1.5, alongX ? 0.14 : DOOR_W), T(P.lamp[1]));
    leaf.position.set(alongX ? DOOR_W / 2 : 0, 0.75, alongX ? 0 : DOOR_W / 2);
    leaf.castShadow = true;
    d.pivot.add(leaf);
    scene.add(d.pivot);
    d.seg = { x1: alongX ? d.x - DOOR_W / 2 : d.x, z1: alongX ? d.z : d.z - DOOR_W / 2, x2: alongX ? d.x + DOOR_W / 2 : d.x, z2: alongX ? d.z : d.z + DOOR_W / 2, door: d };
    segments.push(d.seg);
  }
  /** Is there a clear line between two floor points? Walls block; a door blocks until it is open. */
  const sees = (ax, az, bx, bz) => {
    for (const s of segments) {
      if (s.door && s.door.open) continue;
      if (crosses(ax, az, bx, bz, s.x1, s.z1, s.x2, s.z2)) return false;
    }
    return true;
  };

  // ---------- rooms: floor, furniture, lamp. Contents stay hidden until the room is seen. ----------
  const areas = {};
  const furnish = {
    A(B, c) {
      // office: two desks with glowing screens, a cabinet
      B.box(2.2, 0.8, 1.0, T(P.room[2]), c[0] - 1.6, 0.4, c[1] - 1.6);
      B.box(0.7, 0.5, 0.1, G(P.cyan[1], 1.2), c[0] - 1.6, 1.1, c[1] - 1.8);
      B.box(2.2, 0.8, 1.0, T(P.room[2]), c[0] + 1.6, 0.4, c[1] + 0.6);
      B.box(0.9, 1.7, 0.6, T(P.room[1]), c[0] + 2.9, 0.85, c[1] - 2.2);
      B.box(0.6, 0.6, 0.6, T(P.room[3]), c[0] - 2.9, 0.3, c[1] + 1.4);
    },
    B(B, c) {
      // store room: shelving and crates
      for (const dx of [-2.4, 0, 2.2]) B.box(1.6, 1.7, 0.6, T(P.dark[4]), c[0] + dx, 0.85, c[1] - 2.2);
      B.box(1.1, 0.9, 1.1, T(P.dark[5]), c[0] + 1.6, 0.45, c[1] + 0.4);
      B.box(0.9, 0.7, 0.9, T(P.dark[4]), c[0] + 2.3, 0.35, c[1] + 1.5);
    },
    C(B, c) {
      // back room: a long table and chairs, lockers
      B.box(3.4, 0.75, 1.3, T(P.room[2]), c[0] - 0.4, 0.38, c[1] + 0.2);
      for (const dx of [-1.6, -0.4, 0.8]) B.box(0.5, 0.5, 0.5, T(P.room[1]), c[0] + dx, 0.25, c[1] + 1.4);
      B.box(2.6, 1.8, 0.6, T(P.room[1]), c[0] + 2.2, 0.9, c[1] - 2.3);
    },
    D(B, c) {
      // lounge: sofa, low table, a dead television
      B.box(3.0, 0.6, 1.1, T(P.dark[4]), c[0] - 1.2, 0.3, c[1] + 2.0);
      B.box(3.0, 0.6, 0.3, T(P.dark[5]), c[0] - 1.2, 0.8, c[1] + 2.45);
      B.box(1.4, 0.4, 0.8, T(P.dark[4]), c[0] - 1.2, 0.2, c[1] + 0.5);
      B.box(0.3, 1.0, 1.6, T(P.dark[3]), c[0] + 4.8, 0.9, c[1] - 1.0);
    },
    E(B, c) {
      // workshop: benches along the wall, a pillar drill, drums
      B.box(4.6, 0.9, 1.0, T(P.room[2]), c[0] + 1.6, 0.45, c[1] + 2.0);
      B.box(0.6, 1.7, 0.6, T(P.room[1]), c[0] + 4.6, 0.85, c[1] - 1.8);
      for (const dx of [-3.6, -2.7]) B.cyl(0.4, 0.4, 1.0, 8, T(P.amber[0]), c[0] + dx, 0.5, c[1] + 2.1);
      B.box(0.9, 0.3, 0.3, G(P.lamp[2], 1.3), c[0] + 1.6, 1.25, c[1] + 2.2);
    },
    COR(B) {
      // corridor: a bench and a fire point
      B.box(2.4, 0.45, 0.5, T(P.dark[4]), 3.0, 0.22, -1.15);
      B.box(0.3, 0.7, 0.2, T(P.red[0]), -3.0, 0.9, -1.4);
    },
  };
  for (const id of Object.keys(AREAS)) {
    const a = { id, ...AREAS[id], seen: id === 'OUT', contents: new THREE.Group(), contacts: [] };
    areas[id] = a;
    if (id === 'OUT') continue;
    const [x0, x1, z0, z1] = a.rect;
    // one floor material per room, so its colour can change when the room is seen
    a.floorMat = T(P.dark[0], {});
    a.floor = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0), a.floorMat);
    a.floor.position.set((x0 + x1) / 2, 0.05, (z0 + z1) / 2);
    a.floor.receiveShadow = true;
    scene.add(a.floor);
    a.contents.visible = false;
    scene.add(a.contents);
    const B = batcher(a.contents);
    furnish[id](B, a.at);
    if (a.lit) {
      // a standing lamp: emitter, a patch of light on the floor, and one real point light
      const lx = a.at[0] + 2.6;
      const lz = a.at[1] + 1.6;
      B.box(0.12, 1.7, 0.12, T(P.dark[3]), lx, 0.85, lz);
      B.box(0.5, 0.4, 0.5, G(P.lamp[3], 1.5), lx, 1.9, lz);
      const pool = groundGlow(P.lamp[1], 9, 6, 0.22);
      pool.position.set(a.at[0], 0.12, a.at[1]);
      a.contents.add(pool);
      a.light = new THREE.PointLight(P.lamp[2], 0, 12, 1.4);
      a.light.position.set(lx - 0.6, 2.3, lz - 0.4);
      scene.add(a.light);
    }
    B.flush();
  }
  K.flush();

  // ---------- contacts: abstract dummies ----------
  const contacts = CONTACTS.map((c, i) => {
    const group = new THREE.Group();
    group.position.set(c.x, 0.1, c.z);
    const B = batcher(group);
    if (c.hostile) {
      // a target silhouette on a stand: slab body, block head
      const red = G(P.red[1], 1.2);
      B.box(0.7, 1.0, 0.25, red, 0, 0.95, 0);
      B.box(0.36, 0.36, 0.25, red, 0, 1.65, 0);
      B.box(0.12, 0.5, 0.12, T(P.dark[3]), 0, 0.25, 0);
      B.box(0.7, 0.08, 0.5, T(P.dark[3]), 0, 0.04, 0);
    } else {
      // a person with hands up, pale: do not shoot
      const pale = T(P.room[5]);
      B.box(0.55, 0.9, 0.35, pale, 0, 0.95, 0);
      B.box(0.34, 0.34, 0.34, T(P.skin[1]), 0, 1.6, 0);
      B.box(0.16, 0.7, 0.16, pale, -0.38, 1.6, 0);
      B.box(0.16, 0.7, 0.16, pale, 0.38, 1.6, 0);
      B.box(0.5, 0.5, 0.3, T(P.room[3]), 0, 0.25, 0);
    }
    B.flush();
    group.rotation.y = -0.65;
    group.visible = false;
    scene.add(group);
    const contact = { ...c, i, group, seen: false, down: false, timer: 0 };
    areas[c.area].contacts.push(contact);
    return contact;
  });

  // ---------- the team ----------
  const BUILD = { head: 1.25, limb: 1.3, sh: 0.235, chest: 0.215, waist: 0.18, hip: 0.185, depth: 0.74 };
  const kit = { skin: T(P.skin[0]), top: T(P.dark[5]), pants: T(P.dark[4]), boot: T(P.dark[1]), glove: T(P.dark[2]) };
  const ops = TEAM.map((member, i) => {
    const gun = rifle(makeCtx(new THREE.Group()), { gun: T(P.dark[1]), gun2: T(P.dark[2]) }, { light: false });
    const home = { x: -14.2 + (i % 2) * 1.1, z: -0.9 + i * 1.25 };
    const ch = character(app, { x: home.x, z: home.z, yaw: Math.PI / 2, scale: 1.1, build: BUILD, mats: kit, gun, stance: 'combat', gait: 'walk', speed: 2.7 });
    ch.faceYaw = Math.PI / 2;
    // the one glowing feature: shoulder lights and a helmet strip in the operator's colour
    const lightMat = G(member.ramp[1], 1.5);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), T(P.dark[5]));
    helmet.position.y = 0.02;
    ch.model.head.add(helmet);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.2), lightMat);
    strip.position.set(0, 0.14, -0.02);
    ch.model.head.add(strip);
    for (const side of [-1, 1]) {
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.15), lightMat);
      patch.position.set(side * 0.24, 0.53, 0);
      ch.model.spine.add(patch);
    }
    // a faint oval of the same colour on the floor stands in for the light they carry
    const pool = groundGlow(member.ramp[1], 2.6, 1.9, 0.3);
    scene.add(pool);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 16).rotateX(-Math.PI / 2), G(member.ramp[1], 1.4));
    ring.visible = false;
    scene.add(ring);
    // the planned route as a line on the floor
    const line = new THREE.Group();
    scene.add(line);
    return { ...member, i, ch, home, pool, ring, line, lineMat: G(member.ramp[1], 1.1), route: [], labels: [], queue: [], wait: null, breachT: 0, done: false, down: false, holding: false, color: css(member.ramp[1]) };
  });

  // ---------- state ----------
  const S = { phase: 'plan', selected: ops[0], released: false, clock: 0, surprised: [], ops, doors, areas, contacts, finished: false };
  app.state = S;
  let speaker = ops[0];
  const say = caption(app, (out) => speaker.ch.headPos(out));
  const radio = (op, key, text) => {
    if (say.said.has(key)) return;
    speaker = op;
    say.once(key, text);
  };
  const flashMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), G(P.lamp[3], 1.6));
  flashMesh.visible = false;
  scene.add(flashMesh);
  const flashLight = new THREE.PointLight(P.lamp[3], 0, 9, 1.5);
  scene.add(flashLight);
  let flashT = 0;
  const flash = (x, y, z) => {
    flashMesh.position.set(x, y, z);
    flashLight.position.set(x, y + 0.4, z);
    flashT = 0.12;
  };

  // ---------- routes ----------
  const doorById = (id) => doors.find((d) => d.id === id);
  const otherSide = (door, areaId) => (door.areas[0] === areaId ? door.areas[1] : door.areas[0]);
  // unit vector from the door into the given area, along the direction you walk through it
  const into = (door, areaId) => {
    const at = areas[areaId].at;
    if (door.axis === 'x') return { x: 0, z: Math.sign(at[1] - door.z) };
    return { x: Math.sign(at[0] - door.x), z: 0 };
  };
  // doors to pass, in order, to get from one area to another (breadth-first over the door graph)
  const doorPath = (from, to) => {
    const prev = new Map([[from, null]]);
    const open = [from];
    while (open.length) {
      const here = open.shift();
      if (here === to) break;
      for (const d of doors) {
        if (!d.areas.includes(here)) continue;
        const next = otherSide(d, here);
        if (prev.has(next)) continue;
        prev.set(next, { door: d, from: here });
        open.push(next);
      }
    }
    const path = [];
    for (let at = to; prev.get(at); at = prev.get(at).from) path.unshift(prev.get(at).door);
    return path;
  };
  // the area an operator is in after walking their route so far
  const routeEnd = (op) => {
    let area = 'OUT';
    for (const wp of op.route) area = wp.door ? otherSide(wp.door, area) : wp.area;
    return area;
  };
  // Turn a route into floor points. kind: stack (wait here before the door), door (the threshold), in (just inside), room.
  const routePoints = (op) => {
    const points = [];
    let area = 'OUT';
    for (const wp of op.route) {
      if (wp.door) {
        const n = into(wp.door, area);
        // operators with a lower number stack closer to the door
        const order = ops.filter((o) => o.i < op.i && o.route.some((w) => w.door === wp.door)).length;
        const back = 0.95 + order * 0.8;
        points.push({ kind: 'stack', x: wp.door.x + n.x * back, z: wp.door.z + n.z * back, door: wp.door, hold: wp.hold, wp });
        points.push({ kind: 'door', x: wp.door.x, z: wp.door.z, door: wp.door });
        points.push({ kind: 'in', x: wp.door.x - n.x * 1.0, z: wp.door.z - n.z * 1.0 });
        area = otherSide(wp.door, area);
      } else {
        // each operator stands a little apart inside a room
        const a = areas[wp.area].at;
        points.push({ kind: 'room', x: a[0] + (op.i % 2 ? 0.9 : -0.9), z: a[1] + (op.i > 1 ? 0.8 : -0.8), wp });
      }
    }
    return points;
  };
  const redraw = (op) => {
    while (op.line.children.length) op.line.remove(op.line.children[0]);
    for (const lab of op.labels) lab.remove();
    op.labels = [];
    const points = routePoints(op);
    // each operator's line is shifted sideways a little so shared corridors show every colour
    const off = (op.i - 1.5) * 0.2;
    let px = op.home.x;
    let pz = op.home.z;
    let n = 0;
    for (const p of points) {
      const len = Math.hypot(p.x - px, p.z - pz);
      if (len > 0.05) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, len), op.lineMat);
        seg.position.set((px + p.x) / 2 + off, 0.14, (pz + p.z) / 2 + off);
        seg.rotation.y = Math.atan2(p.x - px, p.z - pz);
        op.line.add(seg);
      }
      px = p.x;
      pz = p.z;
      // number the waypoints the player actually tapped
      if (p.wp && p.wp.user) {
        n++;
        const lab = hud.label(app, p.wp.hold ? n + 'H' : String(n), op.color);
        const at = p.door || p;
        lab.at(at.x + off * 3, p.door ? 1.8 : 0.3, at.z + off * 3);
        op.labels.push(lab);
      }
    }
  };
  /** Add a door to the selected operator's route; tapping the route's last door again toggles a hold on it. */
  const addDoor = (op, door) => {
    const last = op.route[op.route.length - 1];
    if (last && last.door === door) {
      last.hold = !last.hold;
      if (last.hold) radio(op, 'hold', op.name + ': holding at that door until you call it.');
      redraw(op);
      return;
    }
    const here = routeEnd(op);
    if (!door.areas.includes(here)) {
      // not next door: walk the shortest way to the nearer side of it first
      const a = doorPath(here, door.areas[0]);
      const b = doorPath(here, door.areas[1]);
      for (const d of a.length <= b.length ? a : b) op.route.push({ door: d, hold: false, user: false });
    }
    op.route.push({ door, hold: false, user: true });
    radio(op, 'route', op.name + ': copy. On that door.');
    redraw(op);
  };
  /** Add a room: the operator goes in and stands there. */
  const addRoom = (op, areaId) => {
    const here = routeEnd(op);
    if (areaId === 'OUT' && here === 'OUT') return;
    for (const d of doorPath(here, areaId)) op.route.push({ door: d, hold: false, user: false });
    op.route.push({ area: areaId, user: true });
    radio(op, 'route', op.name + ': copy. Moving to the ' + areas[areaId].name + '.');
    redraw(op);
  };
  S.addDoor = (i, id) => addDoor(ops[i], doorById(id));
  S.addRoom = (i, id) => addRoom(ops[i], id);

  // ---------- revealing ----------
  const reveal = (a, by) => {
    if (a.seen) return;
    a.seen = true;
    a.contents.visible = true;
    a.floorMat.color.setHex(a.lit ? P.room[3] : P.dark[5]);
    if (a.light) a.light.intensity = 26;
    radio(by, 'clear', by.name + ': eyes on the ' + a.name + '.');
  };
  const inRect = (x, z, r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
  const look = (op) => {
    const x = op.ch.x;
    const z = op.ch.z;
    for (const id of Object.keys(areas)) {
      const a = areas[id];
      if (a.seen) continue;
      if (inRect(x, z, a.rect) || (Math.hypot(a.at[0] - x, a.at[1] - z) < 18 && sees(x, z, a.at[0], a.at[1]))) reveal(a, op);
    }
    for (const c of contacts) {
      if (c.seen) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d > 14 || !sees(x, z, c.x, c.z)) continue;
      c.seen = true;
      // who saw it, and from how far: kept for the outcome and for debugging
      c.seenBy = op.name;
      c.seenFrom = [+x.toFixed(2), +z.toFixed(2), +d.toFixed(2)];
      c.group.visible = true;
      c.group.rotation.y = Math.atan2(x - c.x, z - c.z);
      if (!c.hostile) {
        radio(op, 'unarmed', op.name + ': one unarmed. Stay down. Stay where you are.');
        continue;
      }
      c.timer = 0.35;
      if (d < CLOSE) {
        // first sight at arm's length: the operator walked into a contact nobody had seen
        op.down = true;
        op.queue = [];
        op.wait = null;
        op.ch.stop();
        op.ch.stance = 'kneel';
        S.surprised.push({ op: op.name, area: areas[c.area].name });
        radio(op, 'surprise', op.name + ': contact, right behind the door!');
      } else {
        radio(op, 'contact', op.name + ': contact. Down.');
      }
    }
  };

  // ---------- execute ----------
  const advance = (op) => {
    const next = op.queue.shift();
    if (!next) {
      op.done = true;
      op.ch.stance = 'combat';
      return;
    }
    op.ch.stance = 'combat';
    op.ch.goTo(next.x, next.z, () => {
      if (next.kind === 'stack') {
        op.wait = next;
        op.breachT = 0;
        op.ch.faceYaw = Math.atan2(next.door.x - next.x, next.door.z - next.z);
      } else advance(op);
    });
  };
  const openDoor = (door, by) => {
    door.open = true;
    flash(door.x, 1.0, door.z);
    radio(by, 'breach', by.name + ': door.');
  };
  const go = () => {
    if (S.phase === 'plan') {
      S.phase = 'execute';
      S.clock = 0;
      for (const op of ops) {
        op.queue = routePoints(op);
        op.done = false;
        advance(op);
      }
      goButton.textContent = 'Release holds';
      hud.hint('executing · press release when a held team should go · reset to plan again');
      return;
    }
    if (!S.released) {
      S.released = true;
      radio(ops.find((o) => o.holding) || ops[0], 'release', 'All teams: go, go.');
    }
  };
  const reset = () => location.reload();

  app.onTick((t, dt) => {
    // door leaves swing open in three steps
    for (const d of doors) {
      if (d.open && d.swing < 1) d.swing = Math.min(1, d.swing + dt * 6);
      d.pivot.rotation.y = (Math.round(d.swing * 3) / 3) * 1.75 * (d.axis === 'x' ? 1 : -1);
    }
    flashT -= dt;
    flashMesh.visible = flashT > 0.06;
    flashLight.intensity = flashT > 0 ? 40 : 0;

    for (const op of ops) {
      op.pool.position.set(op.ch.x, 0.16, op.ch.z);
      op.ring.position.set(op.ch.x, 0.18, op.ch.z);
      op.ring.visible = S.phase === 'plan' && S.selected === op && blink(t, 4);
      // a downed operator's lights blink; nothing worse is shown
      op.pool.visible = !op.down || blink(t, 5);
      for (const lab of op.labels) lab.place();
    }
    for (const c of contacts) {
      if (!c.seen || !c.hostile || c.down) continue;
      c.timer -= dt;
      if (c.timer > 0) continue;
      // dropped: a flash, then the dummy lies flat and dark
      c.down = true;
      flash(c.x, 1.2, c.z);
      c.group.scale.y = 0.12;
      c.group.traverse((o) => {
        if (o.isMesh && o.material.isMeshBasicMaterial) o.material = T(P.red[0]);
      });
    }
    if (S.phase !== 'execute') return;
    if (!S.finished) S.clock += dt;

    let busy = false;
    let held = false;
    for (const op of ops) {
      if (op.down) continue;
      look(op);
      op.holding = false;
      if (op.wait) {
        const door = op.wait.door;
        if (op.wait.hold && !S.released) {
          op.holding = true;
          held = true;
        } else if (door.open) {
          op.wait = null;
          advance(op);
        } else {
          // a beat on the door, then it goes
          op.breachT += dt;
          if (op.breachT > 0.5) openDoor(door, op);
        }
      }
      if (!op.done && !op.holding) busy = true;
    }
    tag.set(held ? 'holding: press release' : 'time ' + S.clock.toFixed(1) + ' s', held);
    if (!busy && !held && !S.finished) finish();
  });

  const finish = () => {
    S.finished = true;
    const rooms = Object.values(areas).filter((a) => a.id !== 'OUT');
    const cleared = rooms.filter((a) => a.seen).length;
    const hostiles = contacts.filter((c) => c.hostile);
    const down = hostiles.filter((c) => c.down).length;
    const unarmed = contacts.filter((c) => !c.hostile && c.seen).length;
    const bad = S.surprised.length ? S.surprised.map((s) => s.op + ' walked into an unseen contact in the ' + s.area).join('<br>') : 'no one walked into an unseen contact';
    S.summary = { cleared, of: rooms.length, time: +S.clock.toFixed(1), down, hostiles: hostiles.length, unarmed, surprised: S.surprised.length };
    hud.panel('<b>Outcome</b><br>rooms cleared: ' + cleared + ' / ' + rooms.length + '<br>time: ' + S.clock.toFixed(1) + ' s<br>targets down: ' + down + ' / ' + hostiles.length + '<br>unarmed found, unharmed: ' + unarmed + '<br>' + bad);
    radio(ops.find((o) => !o.down) || ops[0], 'end', cleared === rooms.length && !S.surprised.length ? 'All rooms clear. Coming out.' : 'That is all we planned for. Call it.');
  };

  // ---------- buttons and input ----------
  const chips = ops.map((op) => {
    const b = hud.button(String(op.i + 1) + ' ' + op.name, () => select(op));
    b.style.borderColor = op.color;
    b.style.color = op.color;
    return b;
  });
  const select = (op) => {
    if (S.phase !== 'plan') return;
    S.selected = op;
    speaker = op;
    chips.forEach((b, i) => {
      b.style.background = ops[i] === op ? op.color : '';
      b.style.color = ops[i] === op ? '#10111f' : ops[i].color;
    });
  };
  select(ops[0]);
  hud.button('Undo', () => {
    if (S.phase !== 'plan') return;
    const op = S.selected;
    // drop the last tapped waypoint and the automatic ones that led to it
    while (op.route.length && !op.route.pop().user) continue;
    redraw(op);
  });
  const goButton = hud.button('Go', go);
  hud.button('Reset', reset);
  const tag = hud.tag('plan: paused');
  S.go = go;
  S.select = (i) => select(ops[i]);

  const rig = cameraRig(app, { rate: 6, bounds: [-13, 6, -4, 5] });
  pointerInput(app, {
    drag: 'pan',
    rig,
    onTap: ({ x, y, ground }) => {
      if (S.phase !== 'plan') return;
      const op = app.pick(ops, x, y, (o) => [o.ch.x, 1.1, o.ch.z], 30);
      if (op) {
        select(op);
        return;
      }
      const door = app.pick(doors, x, y, (d) => [d.x, 0.8, d.z], 26);
      if (door) {
        addDoor(S.selected, door);
        return;
      }
      if (!ground) return;
      const id = Object.keys(areas).find((k) => k !== 'OUT' && inRect(ground.x, ground.z, areas[k].rect));
      if (id) addRoom(S.selected, id);
    },
  });
  return app;
}
