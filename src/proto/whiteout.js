// WHITEOUT vignette: an Antarctic research station in a daylight blizzard. The generator is down.
// Mechanic: visibility and tether. Gusts white out everything beyond a few metres. You keep your bearing only while
// clipped to a guide rope or standing near a lit lamp; cross open ground in a gust and the bearing meter drains.
// Reach the generator shed and the station lights come back one by one.
import * as THREE from 'three';
import { createApp, batcher, heightField, groundGlow, pointerInput, cameraRig, character, caption, hud, blink, valueNoise, css } from './kit.js';
import { WHITEOUT as P, flat } from './palettes.js';

const BOUNDS = { x0: -21, x1: 21, z0: -10, z1: 10 };
// fog distances from the player, in metres: [near, far] in a lull and at the height of a gust
const FOG_CLEAR = [15, 44];
const FOG_GUST = [2.4, 6.8];
// how close to a lit lamp counts as "can see the lamp"
const LAMP_REACH = 4.4;
const BEACON_REACH = 2.8;

// ---------- wind-driven snow: slanted streaks that follow the player ----------
function snow(app, color, count) {
  const area = [34, 11, 26];
  const position = new Float32Array(count * 6);
  const seeds = [];
  for (let i = 0; i < count; i++) seeds.push([app.rng() * area[0], app.rng() * area[1], app.rng() * area[2], 0.6 + app.rng() * 0.8]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const material = new THREE.LineBasicMaterial({ color, fog: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.renderOrder = 4;
  app.scene.add(lines);
  // travel accumulates, so changing the wind speed never makes the flakes jump
  let drift = 0;
  let fall = 0;
  const wrap = (v, size) => ((v % size) + size) % size;
  /** gust: 0..1. cx, cz: where the player is. */
  return (dt, gust, cx, cz) => {
    const wind = 4 + gust * 15;
    drift += wind * dt;
    fall += (2.2 - gust * 1.2) * dt;
    const length = 0.3 + gust * 1.1;
    const slope = 0.45 - gust * 0.33;
    const shown = Math.floor(count * (0.35 + 0.65 * gust));
    for (let i = 0; i < shown; i++) {
      const s = seeds[i];
      const x = cx - area[0] / 2 + wrap(s[0] + drift * s[3], area[0]);
      const y = area[1] - wrap(s[1] + fall * s[3], area[1]);
      const z = cz - area[2] / 2 + wrap(s[2] + drift * 0.18, area[2]);
      position[i * 6] = x;
      position[i * 6 + 1] = y;
      position[i * 6 + 2] = z;
      position[i * 6 + 3] = x - length;
      position[i * 6 + 4] = y + length * slope;
      position[i * 6 + 5] = z - length * 0.18;
    }
    geometry.setDrawRange(0, shown * 2);
    geometry.attributes.position.needsUpdate = true;
  };
}

export function whiteout() {
  hud.title('Station · whiteout', 'tap or hold to walk · tap a rope post to clip on · cross open ground between gusts · reach the generator shed');
  hud.theme({ a1: css(P.orange[3]), a2: css(P.cyan[1]), uion: '#ffffff', ui: css(P.dark[0]), uibg: 'rgba(233,241,247,.88)', uiline: css(P.dark[3]), paper: '#fffdf6' });
  // dark text on a bright scene: drop the black text shadow the night vignettes use
  document.getElementById('title').style.textShadow = '0 1px 0 #fff';
  document.getElementById('hud').style.textShadow = 'none';

  const app = createApp({
    name: 'whiteout',
    seed: 90,
    palette: flat(P),
    lines: 230,
    viewHeight: (aspect) => (aspect < 1 ? 23 : 21),
    target: new THREE.Vector3(-14, 1, 1.5),
    background: P.snow[1],
    fog: { color: P.snow[1], near: FOG_CLEAR[0], far: FOG_CLEAR[1] },
    radialFog: true,
    // a bright palette: almost no dither, and no extra contrast or lift, or lit snow breaks into stipple.
    // No crease highlights either: the outline pass would draw them on fogged huts and show their ghosts in a whiteout.
    look: { dither: 0.012, saturation: 1.0, contrast: 1.0, lift: 0.0, normalEdge: 0, depthEdge: 0.4 },
  });
  const { scene, T, G, rng } = app;

  // ---------- light: white overcast sky, a low sun for long blue shadows ----------
  const skyLight = new THREE.HemisphereLight(0xf2f7ff, 0xa8bdd4, 2.35);
  scene.add(skyLight);
  const sun = new THREE.DirectionalLight(0xfffaf0, 1.15);
  sun.position.set(-18, 16, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -20;
  sun.shadow.camera.far = 80;
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.06;
  scene.add(sun);

  // ---------- snow ground: drifts and wind ridges ----------
  const drifts = valueNoise(11);
  const scour = valueNoise(5);
  const groundY = (x, z) => (drifts(x * 0.13, z * 0.2) - 0.5) * 0.9 + (drifts(x * 0.5 + 40, z * 1.6) - 0.5) * 0.22;
  const field = heightField(scene, {
    width: 110,
    depth: 80,
    cell: 0.5,
    height: groundY,
    // mostly clean snow, with patches the wind has scoured down to older, bluer snow
    color: (x, z) => (scour(x * 0.18, z * 0.5) > 0.66 ? P.snow[2] : P.snow[0]),
    material: T(0xffffff, { vertexColors: true }),
  });
  field.mesh.castShadow = true;

  // ---------- structures, merged per material ----------
  const K = batcher(scene);
  const powered = [];
  const wallA = T(P.dark[4]);
  const wallB = T(P.dark[3]);
  const trim = T(P.orange[2]);
  const snowCap = T(P.snow[0]);
  /** A prefab hut on stilts. door: 's' (toward +z) or 'w' (toward -x), the two faces the camera sees. */
  const hut = (x, z, w, d, door) => {
    const y0 = 0.9;
    const h = 2.3;
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) K.box(0.22, y0 + 0.6, 0.22, T(P.dark[2]), x + sx * (w / 2 - 0.3), (y0 - 0.6) / 2 + 0.3, z + sz * (d / 2 - 0.3));
    K.box(w, h, d, wallA, x, y0 + h / 2, z);
    K.box(w + 0.06, 0.4, d + 0.06, trim, x, y0 + h - 0.45, z);
    K.box(w + 0.06, 0.2, d + 0.06, wallB, x, y0 + 0.1, z);
    // roof slab, snow on top, and a drift piled against the lee end
    K.box(w + 0.4, 0.2, d + 0.4, T(P.dark[2]), x, y0 + h + 0.1, z);
    K.box(w + 0.2, 0.3, d + 0.2, snowCap, x, y0 + h + 0.34, z);
    K.box(1.6, 1.3, d * 0.9, snowCap, x + w / 2 + 0.5, 0.35, z, 0, 0, 0.6);
    // door and steps
    const dx = door === 'w' ? x - w / 2 - 0.04 : x - w * 0.22;
    const dz = door === 'w' ? z + d * 0.12 : z + d / 2 + 0.04;
    if (door === 'w') K.box(0.1, 1.7, 0.9, T(P.orange[3]), dx, y0 + 0.9, dz);
    else K.box(0.9, 1.7, 0.1, T(P.orange[3]), dx, y0 + 0.9, dz);
    for (let i = 0; i < 3; i++) {
      if (door === 'w') K.box(0.4, 0.2, 1.1, wallB, dx - 0.25 - i * 0.4, y0 - 0.1 - i * 0.3, dz);
      else K.box(1.1, 0.2, 0.4, wallB, dx, y0 - 0.1 - i * 0.3, dz + 0.25 + i * 0.4);
    }
    // windows on the two faces the camera sees: dark until the power is back
    const panes = new THREE.Group();
    const B = batcher(panes, { cast: false });
    const off = T(P.dark[0], {});
    if (door === 'w') {
      for (const wx of [0.05, 0.3]) B.box(1.0, 0.7, 0.1, off, x - w * 0.25 + wx * w * 2, y0 + 1.25, z + d / 2 + 0.04);
      B.box(0.1, 0.7, 0.8, off, x - w / 2 - 0.04, y0 + 1.25, z - d * 0.25);
    } else {
      for (const wx of [0.12, 0.34]) B.box(1.0, 0.7, 0.1, off, x + wx * w, y0 + 1.25, z + d / 2 + 0.04);
      B.box(0.1, 0.7, 0.9, off, x - w / 2 - 0.04, y0 + 1.25, z);
    }
    const meshes = B.flush();
    scene.add(panes);
    const item = { kind: 'hut', x, z, on: false };
    item.switchOn = () => {
      for (const m of meshes) m.material = G(P.lamp[1], 1.5, false);
    };
    powered.push(item);
    return { doorX: door === 'w' ? dx - 1.5 : dx, doorZ: door === 'w' ? dz : dz + 1.5 };
  };
  const main = hut(-15, -2, 6.5, 3.4, 's');
  const lab = hut(-3.5, -5.2, 5.2, 3.2, 's');
  const store = hut(10.8, 5.6, 4.4, 3.2, 'w');
  // the generator shed stands clear to the north-east, where no hut hides its door from the camera
  const GEN = { x: 17.5, z: -5.5 };
  const gen = hut(GEN.x, GEN.z, 3.8, 3.2, 'w');
  // the generator shed is marked: exhaust stack and a cyan instrument light that is always on (battery)
  K.box(0.3, 1.6, 0.3, T(P.dark[1]), GEN.x + 1.0, 4.2, GEN.z - 0.6);
  const genLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.12), G(P.cyan[1], 1.5, false));
  genLight.position.set(GEN.x - 1.9 - 0.06, 3.0, GEN.z + 1.1);
  scene.add(genLight);

  // radio mast: lattice of braces, guy lines, a red light at the top that never stops blinking
  const MAST = { x: 3.5, z: -8.5, h: 10 };
  const my = groundY(MAST.x, MAST.z);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(0.16, MAST.h, 0.16, T(P.dark[2]), MAST.x + sx * 0.4, my + MAST.h / 2, MAST.z + sz * 0.4);
  for (let y = 0.8; y < MAST.h; y += 1.5) {
    K.box(1.0, 0.14, 0.14, T(P.dark[3]), MAST.x, my + y, MAST.z + 0.4, 0, 0, 0.6);
    K.box(0.14, 0.14, 1.0, T(P.dark[3]), MAST.x - 0.4, my + y, MAST.z, -0.6, 0, 0);
  }
  for (const [gx, gz] of [[-5, 2.5], [5, 2.5], [0, -5]]) {
    const len = Math.hypot(gx, gz, MAST.h * 0.8);
    K.box(0.1, 0.1, len, T(P.dark[3]), MAST.x + gx / 2, my + MAST.h * 0.4, MAST.z + gz / 2, Math.atan2(MAST.h * 0.8, Math.hypot(gx, gz)), Math.atan2(gx, gz), 0);
  }
  K.box(0.9, 0.5, 0.2, T(P.dark[4]), MAST.x - 0.2, my + 7.2, MAST.z + 0.55);
  const mastLight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), G(P.red[1], 1.5, false));
  mastLight.position.set(MAST.x, my + MAST.h + 0.3, MAST.z);
  scene.add(mastLight);

  // snowcat: tracks, orange body, glazed cab, snow on the roof
  const CAT = { x: -7.5, z: 6.2 };
  const cy = groundY(CAT.x, CAT.z);
  for (const s of [-1, 1]) {
    K.box(4.4, 0.7, 0.6, T(P.dark[1]), CAT.x, cy + 0.35, CAT.z + s * 1.0);
    K.box(4.0, 0.2, 0.7, T(P.dark[3]), CAT.x, cy + 0.75, CAT.z + s * 1.0);
  }
  K.box(4.0, 1.0, 1.7, T(P.orange[2]), CAT.x, cy + 1.2, CAT.z);
  K.box(2.0, 1.1, 1.6, T(P.orange[3]), CAT.x - 0.8, cy + 2.2, CAT.z);
  K.box(0.1, 0.7, 1.3, T(P.dark[1]), CAT.x - 1.84, cy + 2.3, CAT.z);
  K.box(1.4, 0.7, 0.1, T(P.dark[1]), CAT.x - 0.8, cy + 2.3, CAT.z + 0.82);
  K.box(2.1, 0.2, 1.7, snowCap, CAT.x - 0.8, cy + 2.85, CAT.z);
  K.box(1.7, 0.5, 1.5, T(P.dark[3]), CAT.x + 1.1, cy + 1.9, CAT.z);

  // fuel drums by the generator and the store, each with a cap of snow
  const drum = (x, z) => {
    const y = groundY(x, z);
    K.cyl(0.38, 0.38, 1.0, 8, T(rng() > 0.3 ? P.orange[2] : P.dark[3]), x, y + 0.45, z);
    K.cyl(0.4, 0.4, 0.14, 8, snowCap, x, y + 1.0, z);
  };
  for (const [x, z] of [[19.6, -2.6], [20.3, -2.2], [19.9, -1.7], [18.9, -2.0], [14.2, 7.8], [14.9, 7.4], [14.5, 8.4]]) drum(x, z);

  // flag line along the south side: bamboo poles with small flags, the way routes are marked on the ice
  for (let i = 0; i < 9; i++) {
    const x = -16 + i * 4.2;
    const z = 8.6 + Math.sin(i * 1.3) * 0.4;
    const y = groundY(x, z);
    K.box(0.12, 2.2, 0.12, T(P.dark[2]), x, y + 1.1, z);
    K.box(0.6, 0.36, 0.08, T(i % 2 ? P.orange[3] : P.red[0]), x - 0.34, y + 1.95, z);
  }

  // ---------- guide ropes: posts with a line strung between them ----------
  const ropes = [];
  const posts = [];
  const rope = (points) => {
    const r = { pts: points.map(([x, z]) => ({ x, z })), len: [0], posts: [] };
    for (let i = 0; i < r.pts.length; i++) {
      const p = r.pts[i];
      const y = groundY(p.x, p.z);
      K.box(0.18, 1.6, 0.18, T(P.dark[1]), p.x, y + 0.7, p.z);
      K.box(0.24, 0.22, 0.24, T(P.orange[3]), p.x, y + 1.45, p.z);
      const post = { rope: r, index: i, x: p.x, y: y + 1.2, z: p.z };
      posts.push(post);
      r.posts.push(post);
      if (i === 0) continue;
      const q = r.pts[i - 1];
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      r.len.push(r.len[i - 1] + d);
      // the line sags: two straight halves meeting low in the middle
      const qy = groundY(q.x, q.z) + 1.25;
      const py = y + 1.25;
      const mx = (p.x + q.x) / 2;
      const mz = (p.z + q.z) / 2;
      const midY = (py + qy) / 2 - 0.3;
      const yaw = Math.atan2(p.x - q.x, p.z - q.z);
      const half = Math.hypot(d / 2, 0.3);
      K.box(0.1, 0.1, half, T(P.dark[0]), (q.x + mx) / 2, (qy + midY) / 2, (q.z + mz) / 2, Math.atan2(qy - midY, d / 2), yaw, 0);
      K.box(0.1, 0.1, half, T(P.dark[0]), (p.x + mx) / 2, (py + midY) / 2, (p.z + mz) / 2, -Math.atan2(py - midY, d / 2), yaw, 0);
    }
    r.total = r.len[r.len.length - 1];
    ropes.push(r);
    return r;
  };
  // three lines with two gaps of open ground between them
  rope([[main.doorX, main.doorZ + 0.6], [-13.2, 3.4], [-10.2, 2.6], [-7.4, 0.6], [lab.doorX, lab.doorZ + 0.3]]);
  rope([[2.6, -0.4], [4.8, 1.4], [store.doorX - 0.3, store.doorZ]]);
  rope([[9.6, 0.2], [11.8, -2.4], [gen.doorX - 0.2, gen.doorZ]]);
  /** Point on a rope at distance s along it. */
  const ropeAt = (r, s) => {
    const v = THREE.MathUtils.clamp(s, 0, r.total);
    let i = 1;
    while (i < r.len.length - 1 && r.len[i] < v) i++;
    const k = (v - r.len[i - 1]) / (r.len[i] - r.len[i - 1]);
    return { x: THREE.MathUtils.lerp(r.pts[i - 1].x, r.pts[i].x, k), z: THREE.MathUtils.lerp(r.pts[i - 1].z, r.pts[i].z, k) };
  };
  /** Nearest point on a rope to a ground point: { s, d }. */
  const ropeNear = (r, x, z) => {
    let best = { s: 0, d: Infinity };
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1];
      const b = r.pts[i];
      const lx = b.x - a.x;
      const lz = b.z - a.z;
      const k = THREE.MathUtils.clamp(((x - a.x) * lx + (z - a.z) * lz) / (lx * lx + lz * lz), 0, 1);
      const d = Math.hypot(x - (a.x + lx * k), z - (a.z + lz * k));
      if (d < best.d) best = { s: r.len[i - 1] + k * Math.hypot(lx, lz), d };
    }
    return best;
  };

  // ---------- lamps ----------
  // battery beacons: lit from the start, short reach. They mark the far end of each gap.
  const lamps = [];
  const beacon = (x, z) => {
    const y = groundY(x, z);
    K.box(0.16, 2.0, 0.16, T(P.dark[1]), x + 0.5, y + 1.0, z - 0.3);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), G(P.lamp[1], 1.5, false));
    head.position.set(x + 0.5, y + 2.2, z - 0.3);
    scene.add(head);
    const pool = groundGlow(P.lamp[2], 5, 3.6, 0.8, true);
    pool.position.set(x + 0.3, y + 0.25, z);
    scene.add(pool);
    lamps.push({ x, z, reach: BEACON_REACH, on: true, head, pool, beacon: true });
  };
  beacon(2.6, -0.4);
  beacon(9.6, 0.2);
  // pole lamps: dead until the generator runs. Each gets one real point light.
  const poleLamp = (x, z) => {
    const y = groundY(x, z);
    K.box(0.2, 4.2, 0.2, T(P.dark[2]), x, y + 2.1, z);
    K.box(0.9, 0.16, 0.2, T(P.dark[2]), x - 0.35, y + 4.2, z);
    K.box(0.5, 0.2, 0.5, snowCap, x - 0.6, y + 4.42, z);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), T(P.dark[3], {}));
    head.position.set(x - 0.6, y + 4.14, z);
    scene.add(head);
    const pool = groundGlow(P.lamp[2], 9, 6.4, 0.85, true);
    pool.position.set(x - 0.6, y + 0.3, z);
    pool.visible = false;
    scene.add(pool);
    const light = new THREE.PointLight(P.lamp[2], 0, 11, 1.4);
    light.position.set(x - 0.6, y + 3.6, z);
    scene.add(light);
    const lamp = { kind: 'lamp', x, z, reach: LAMP_REACH, on: false, head, pool, light };
    lamp.switchOn = () => {
      lamp.on = true;
      head.material = G(P.lamp[2], 1.6, false);
      pool.visible = true;
      light.intensity = 16;
    };
    lamps.push(lamp);
    powered.push(lamp);
  };
  for (const [x, z] of [[-11.5, 4.6], [-6.4, -3.0], [-0.4, 1.4], [6.6, -2.4], [8.4, 1.6], [13.4, -1.4]]) poleLamp(x, z);
  K.flush();
  // the order the station wakes in: outward from the generator
  powered.sort((a, b) => Math.hypot(a.x - GEN.x, a.z - GEN.z) - Math.hypot(b.x - GEN.x, b.z - GEN.z));

  // ---------- the player: orange parka, hood, a lamp on the chest ----------
  const BUILD = { head: 1.25, limb: 1.4, sh: 0.25, chest: 0.24, waist: 0.21, hip: 0.2, depth: 0.8 };
  const me = character(app, {
    x: main.doorX,
    z: main.doorZ + 1.2,
    yaw: 1.2,
    scale: 1.15,
    build: BUILD,
    mats: { skin: T(P.skin[1]), top: T(P.orange[3]), pants: T(P.dark[3]), boot: T(P.dark[1]), glove: T(P.dark[2]) },
    stance: 'stand',
    gait: 'trudge',
    speed: 2.1,
  });
  me.groundY = groundY;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), T(P.orange[2]));
  hood.position.set(0, 0.0, -0.03);
  hood.castShadow = true;
  me.model.head.add(hood);
  const fur = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.06), T(P.snow[2]));
  fur.position.set(0, -0.01, 0.105);
  me.model.head.add(fur);
  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.05), T(P.dark[0]));
  goggles.position.set(0, 0.02, 0.13);
  me.model.head.add(goggles);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.2), T(P.dark[3]));
  pack.position.set(0, 0.32, -0.22);
  me.model.spine.add(pack);
  // the glowing feature: a chest lamp that shows through the weather
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.08), G(P.lamp[3], 1.6, false));
  chest.position.set(0, 0.36, 0.2);
  me.model.spine.add(chest);
  const chestPool = groundGlow(P.lamp[3], 2.6, 1.9, 0.7, true);
  scene.add(chestPool);
  // the tether from his harness to the line, shown while clipped on
  const tether = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1), T(P.orange[1]));
  tether.visible = false;
  scene.add(tether);
  // tap marker
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.42, 10).rotateX(-Math.PI / 2), G(P.orange[2], 1.0, false));
  marker.visible = false;
  scene.add(marker);

  // things he cannot walk through: hut footprints, the snowcat, the mast
  const solid = [
    [-18.25, -11.75, -3.7, -0.3],
    [-6.1, -0.9, -6.8, -3.6],
    [8.6, 13.0, 4.0, 7.2],
    [15.6, 19.4, -7.1, -3.9],
    [-9.8, -5.2, 4.8, 7.6],
    [2.7, 4.3, -9.3, -7.7],
  ];
  me.blocked = (x, z) => x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1 || solid.some((b) => x > b[0] - 0.3 && x < b[1] + 0.3 && z > b[2] - 0.3 && z < b[3] + 0.3);

  // ---------- state ----------
  const S = {
    // 0..1 in quarter steps: how hard it is blowing
    gust: 0,
    gustTarget: 0,
    gustTimer: 5,
    // null, or the rope he is clipped to; s is his distance along it and sTarget where he is sliding to
    rope: null,
    s: 0,
    sTarget: 0,
    // 0..1; at 0 he has lost his bearing and is put back at the last post
    bearing: 1,
    lastPost: posts[0],
    // where the player asked to go on open ground
    want: null,
    drift: 0,
    power: false,
    powerIndex: 0,
    powerTimer: 0,
    lostCount: 0,
    blank: 0,
    posts,
    ropes,
    lamps,
    gen,
    me,
  };
  app.state = S;
  const say = caption(app, (out) => me.headPos(out));
  const meter = hud.meter('bearing', 10);
  const windTag = hud.tag('wind: lull');
  const lineTag = hud.tag('line: free');
  const GEN_SPOT = { x: gen.doorX, z: gen.doorZ };

  const clip = (post) => {
    S.rope = post.rope;
    S.s = post.rope.len[post.index];
    S.sTarget = S.s;
    S.lastPost = post;
    S.want = null;
    say.once('clip', 'Clipped on. The line knows the way even when I do not.');
  };
  const unclip = () => {
    S.rope = null;
    if (S.gust > 0.5) say.once('unclip', 'Off the line. Count the steps. Keep a lamp in sight.');
  };
  /** Walk to a rope post and clip on there (or slide to it, if it is on the line he already holds). */
  const goPost = (post) => {
    if (S.rope === post.rope) {
      S.sTarget = post.rope.len[post.index];
      return;
    }
    if (S.rope) unclip();
    S.want = null;
    me.goTo(post.x, post.z + 0.45, () => clip(post));
  };
  /** Walk to a ground point: along the rope if clipped and the point is near it, otherwise free. */
  const goGround = (x, z) => {
    if (S.rope) {
      const near = ropeNear(S.rope, x, z);
      if (near.d < 2.4) {
        S.sTarget = near.s;
        return;
      }
      unclip();
    }
    S.want = { x: THREE.MathUtils.clamp(x, BOUNDS.x0, BOUNDS.x1), z: THREE.MathUtils.clamp(z, BOUNDS.z0, BOUNDS.z1) };
    marker.position.set(S.want.x, groundY(S.want.x, S.want.z) + 0.2, S.want.z);
  };
  S.goPost = (i) => goPost(posts[i]);
  S.goGround = goGround;

  pointerInput(app, {
    onTap: ({ x, y, ground }) => {
      if (S.blank > 0) return;
      const post = app.pick(posts, x, y, (p) => [p.x, p.y, p.z], 34);
      if (post) goPost(post);
      else if (ground) goGround(ground.x, ground.z);
    },
    // press and hold: keep walking toward the pointer
    onHold: ({ ground, seconds }) => {
      if (S.blank > 0 || seconds < 0.3 || !ground) return;
      goGround(ground.x, ground.z);
    },
  });

  // ---------- weather ----------
  const flakesWhite = snow(app, P.snow[0], 620);
  const flakesShade = snow(app, P.snow[3], 150);
  /** Start or stop a gust now (debug handle and the timer both use this). */
  S.setGust = (on, seconds) => {
    S.gustTarget = on ? 1 : 0;
    S.gustTimer = seconds ?? (on ? rng.range(6, 9) : rng.range(6, 8));
  };
  let gustStep = 0;

  app.onTick((t, dt) => {
    // gusts come and go on a timer; the level moves in quarter steps so the fog changes in jumps, not a fade
    S.gustTimer -= dt;
    if (S.gustTimer <= 0) S.setGust(S.gustTarget === 0);
    gustStep -= dt;
    if (gustStep <= 0 && S.gust !== S.gustTarget) {
      gustStep = 0.28;
      S.gust += Math.sign(S.gustTarget - S.gust) * 0.25;
      if (S.gust === 1) say.once('gust', 'Here it comes. Nothing past my own hands.');
    }
    const g = S.gust;
    scene.fog.near = S.blank > 0 ? 0.2 : THREE.MathUtils.lerp(FOG_CLEAR[0], FOG_GUST[0], g);
    scene.fog.far = S.blank > 0 ? 0.9 : THREE.MathUtils.lerp(FOG_CLEAR[1], FOG_GUST[1], g);
    // the light goes flat and dim under a gust, which is also what lets lamp light show on snow
    skyLight.intensity = 2.35 - 0.3 * g;
    sun.intensity = 1.15 - 0.6 * g;
    scene.fog.color.setHex(g >= 0.75 ? P.snow[2] : P.snow[1]);
    scene.background.copy(scene.fog.color);
    // silhouette outlines are drawn from depth, after fog, so they would trace every hidden hut: fade them out with the gust
    app.look.pixelPass.depthEdgeStrength = 0.4 * (1 - g);
    app.fogCenter.set(me.x, me.z);
    flakesWhite(dt, S.gust, me.x, me.z);
    flakesShade(dt, S.gust, me.x, me.z);
    windTag.set(S.gust >= 0.5 ? 'wind: gust' : 'wind: lull', S.gust >= 0.5);
    me.speed = 2.1 * (1 - 0.45 * S.gust);

    // movement: sliding along the rope, or free with a heading that wanders when bearing is poor
    if (S.rope) {
      S.s = ropeNear(S.rope, me.x, me.z - 0.45).s;
      const gap = S.sTarget - S.s;
      if (Math.abs(gap) > 0.12) {
        const ahead = ropeAt(S.rope, S.s + Math.sign(gap) * Math.min(Math.abs(gap), 0.8));
        me.goTo(ahead.x, ahead.z + 0.45);
      }
      // passing a post makes it the place he would be put back
      for (const post of S.rope.posts) if (Math.abs(S.rope.len[post.index] - S.s) < 0.4) S.lastPost = post;
    } else if (S.want) {
      const dx = S.want.x - me.x;
      const dz = S.want.z - me.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.15) {
        S.want = null;
        me.stop();
      } else {
        // with no bearing he veers: the heading he walks is rotated away from the one he means
        S.drift = (1 - S.bearing) * 1.1 * Math.sin(t * 0.6 + 1);
        const a = Math.atan2(dx, dz) + S.drift;
        const step = Math.min(d, 1.2);
        me.goTo(me.x + Math.sin(a) * step, me.z + Math.cos(a) * step);
      }
    }
    marker.visible = !!S.want && blink(t, 6);

    // bearing: held on the line or near a lit lamp, lost in the open in a gust
    const nearLamp = lamps.some((l) => l.on && Math.hypot(l.x - me.x, l.z - me.z) < l.reach);
    S.safe = !!S.rope || nearLamp;
    if (S.safe) S.bearing += dt * 0.35;
    else if (S.gust >= 0.5) S.bearing -= dt * 0.26 * S.gust;
    else S.bearing += dt * 0.12;
    S.bearing = THREE.MathUtils.clamp(S.bearing, 0, 1);
    meter.set(S.bearing);
    lineTag.set(S.rope ? 'line: clipped' : nearLamp ? 'lamp in sight' : 'line: free', !S.safe && S.gust >= 0.5);
    if (!S.safe && S.gust >= 0.5 && !S.rope && S.bearing < 0.75) say.once('open', 'Which way was the hut? Do not guess. Find a lamp.');
    if (S.bearing <= 0 && S.blank <= 0) {
      // turned around: everything goes white for a moment and he is back at the last post he passed
      S.blank = 0.9;
      S.lostCount++;
      S.want = null;
      me.stop();
      say.once('lost', 'Turned around. Back to the last post. Start again from there.');
    }
    if (S.blank > 0) {
      S.blank -= dt;
      if (S.blank <= 0.45 && S.bearing <= 0) {
        me.place(S.lastPost.x, S.lastPost.z + 0.45);
        S.bearing = 0.5;
        clip(S.lastPost);
      }
    }

    // tether and chest lamp follow him
    chestPool.position.set(me.x + Math.sin(me.yaw) * 0.8, me.y + 0.3, me.z + Math.cos(me.yaw) * 0.8);
    tether.visible = !!S.rope;
    if (S.rope) {
      const on = ropeAt(S.rope, S.s);
      const ty = groundY(on.x, on.z) + 1.05;
      const hy = me.y + 1.15;
      tether.position.set((me.x + on.x) / 2, (hy + ty) / 2, (me.z + on.z) / 2);
      tether.scale.z = Math.max(0.2, Math.hypot(me.x - on.x, hy - ty, me.z - on.z));
      tether.lookAt(on.x, ty, on.z);
    }
    mastLight.visible = blink(t, 1.5);
    genLight.visible = S.power || blink(t, 3);

    // the generator: arrive at its door and the station comes back, one light at a time
    if (!S.power && Math.hypot(me.x - GEN_SPOT.x, me.z - GEN_SPOT.z) < 1.6) {
      S.power = true;
      S.powerTimer = 1.2;
      say.say('Generator shed. Prime, choke, pull.');
    }
    if (S.power && S.powerIndex < powered.length) {
      S.powerTimer -= dt;
      if (S.powerTimer <= 0) {
        S.powerTimer = 0.45;
        powered[S.powerIndex++].switchOn();
        if (S.powerIndex === powered.length) {
          S.done = true;
          say.say('There. Every window. The station is breathing again.');
          hud.hint('power is back · every lamp is a bearing now');
        }
      }
    }
  });

  // ---------- camera ----------
  const rig = cameraRig(app, { rate: 3 });
  app.onTick(() => rig.lookAt(me.x, 1.0, me.z));
  return app;
}
