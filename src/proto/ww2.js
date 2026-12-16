// WW2 vignette: a muddy field at overcast dawn, one soldier, a machine gun sweeping from off the right edge.
// Mechanic: cover. Tap a cover spot to dash to it; being in the open during a burst fills the "pinned" meter.
// Foxholes and craters are real holes in a height-field ground, so the soldier is physically below ground level in them.
import * as THREE from 'three';
import { rifle, makeCtx, human } from '../model-kit.js';
import { createApp, batcher, heightField, groundGlow, pointerInput, cameraRig, character, caption, hud, blink, valueNoise, css } from './kit.js';
import { WW2 as P, flat } from './palettes.js';

// play area the soldier may stand in
const BOUNDS = { x0: -15.5, x1: 15, z0: -6.2, z1: 6.6 };
// where the machine gun is (off the right edge) and the direction a man must face to watch it
const GUN = { x: 23, y: 1.1, z: -4.5 };
const FACE_GUN = Math.PI / 2;

export function ww2() {
  hud.title('Dawn field · cover', 'tap marked cover to dash to it · move between bursts · hold beside him to dig in');
  hud.theme({ a1: css(P.fire[2]), a2: css(P.sky[4]), ui: css(P.sky[6]), uiline: css(P.sky[3]), paper: '#e9e2cf' });

  const app = createApp({
    name: 'ww2',
    seed: 1944,
    palette: flat(P),
    lines: 230,
    viewHeight: (aspect) => (aspect < 1 ? 23 : 21),
    target: new THREE.Vector3(-10, 1, 0),
    background: P.sky[3],
    fog: { color: P.sky[3], near: 96, far: 132 },
    look: { dither: 0.02, saturation: 1.05, contrast: 1.1, lift: 0.01 },
  });
  const { scene, T, G, rng } = app;

  // ---------- light: flat cold sky, a low pale sun from the left so the faces toward the camera get one lit side ----------
  const sky = new THREE.HemisphereLight(P.sky[5], P.mud[4], 2.3);
  scene.add(sky);
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.9);
  sun.position.set(-20, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -26;
  sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 22;
  sun.shadow.camera.bottom = -22;
  sun.shadow.camera.far = 80;
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.05;
  scene.add(sun);

  // ---------- terrain: lumps, shell craters, dug foxholes ----------
  const craters = [
    { x: -5.2, z: -3.2, r: 1.9, depth: 0.75 },
    { x: 2.2, z: 4.0, r: 2.1, depth: 0.8 },
    { x: 12.2, z: -0.6, r: 2.3, depth: 0.85 },
    // scenery only, outside the play area
    { x: -9, z: 8.4, r: 1.6, depth: 0.5 },
    { x: 6.5, z: -8.4, r: 1.7, depth: 0.5 },
    { x: 17.5, z: 4.5, r: 2.0, depth: 0.6 },
    { x: -1, z: 0.6, r: 1.0, depth: 0.3 },
  ];
  // rx / rz: half-sizes; depth below ground
  const pits = [
    { x: -13, z: -0.8, rx: 1.55, rz: 1.3, depth: 1.1 },
    { x: -9.2, z: 2.6, rx: 1.55, rz: 1.3, depth: 1.1 },
    { x: -0.8, z: -3.0, rx: 1.55, rz: 1.3, depth: 1.1 },
    { x: 6.4, z: 1.4, rx: 1.55, rz: 1.3, depth: 1.1 },
  ];
  const lumps = valueNoise(7);
  const patches = valueNoise(21);
  const smooth = (e0, e1, v) => {
    const k = THREE.MathUtils.clamp((v - e0) / (e1 - e0), 0, 1);
    return k * k * (3 - 2 * k);
  };
  // Height and surface tone at a point. tone: 0 mud, 1 grass, 2 crater wall, 3 thrown-up spoil, 4 standing water, 5 dug pit.
  const terrain = (x, z) => {
    let y = (lumps(x * 0.22, z * 0.22) - 0.5) * 0.5 + (lumps(x * 0.7 + 9, z * 0.7) - 0.5) * 0.14;
    let tone = patches(x * 0.16, z * 0.2) > 0.6 ? 1 : 0;
    for (const c of craters) {
      const d = Math.hypot(x - c.x, z - c.z) / c.r;
      if (d < 1.5) {
        const rim = 0.2 * Math.exp(-(((d - 1.05) / 0.22) ** 2));
        y += rim;
        if (rim > 0.07) tone = 3;
        else if (d < 1.4) tone = 0;
      }
      if (d < 1) {
        y -= c.depth * (1 - d * d);
        tone = d < 0.42 ? 4 : 2;
      }
    }
    for (const p of pits) {
      const dx = x - p.x;
      const dz = z - p.z;
      if (Math.abs(dx) > p.rx * 2.6 || Math.abs(dz) > p.rz * 2.6) continue;
      const d = (Math.abs(dx / p.rx) ** 3 + Math.abs(dz / p.rz) ** 3) ** (1 / 3);
      // the wall toward the camera (-x, +z) is cut back a little, so the view reaches the man inside
      const soft = Math.min(1, Math.max(0, -dx / p.rx) * 0.6 + Math.max(0, dz / p.rz) * 0.9);
      const inner = 0.78 - 0.1 * soft;
      const hole = smooth(1, inner, d);
      // spoil thrown up on the enemy side as a parapet
      const parapet = 0.34 * Math.exp(-(((dx - p.rx * 1.2) / 0.5) ** 2)) * Math.exp(-((dz / (p.rz * 1.25)) ** 2));
      y += parapet * (1 - hole);
      if (parapet > 0.1) tone = 3;
      if (hole > 0.02) {
        y = THREE.MathUtils.lerp(y, -p.depth, hole);
        tone = 5;
      }
    }
    return { y, tone };
  };
  const groundY = (x, z) => terrain(x, z).y;
  const TONES = [
    [P.mud[4], P.mud[5]],
    [P.olive[3], P.olive[4]],
    [P.mud[2], P.mud[1]],
    [P.mud[6], P.mud[7]],
    [P.sky[4], P.sky[5]],
    [P.mud[0], P.mud[1]],
  ];
  const fleck = valueNoise(3);
  const field = heightField(scene, {
    width: 116,
    depth: 84,
    cell: 0.3,
    height: groundY,
    color: (x, z) => TONES[terrain(x, z).tone][fleck(x * 1.3, z * 1.3) > 0.56 ? 1 : 0],
    material: T(0xffffff, { vertexColors: true }),
  });
  // the ground shadows itself, so the near wall of a hole darkens its floor and the hole reads as depth
  field.mesh.castShadow = true;

  // ---------- scenery, merged per material ----------
  const K = batcher(scene);
  // shattered treeline along the far edge
  for (let i = 0; i < 13; i++) {
    const x = -22 + i * 3.6 + rng.range(-0.8, 0.8);
    const z = -9.6 + rng.range(-1.2, 1.0);
    const h = rng.range(1.6, 5.2);
    const y0 = groundY(x, z);
    const lean = rng.range(-0.12, 0.12);
    const bark = T(rng() > 0.5 ? P.mud[1] : P.mud[0]);
    K.cyl(0.16, 0.3, h, 6, bark, x, y0 + h / 2, z, lean, 0, lean * 0.7);
    // a splintered top and one or two stumps of branch
    K.cyl(0.02, 0.17, 0.7, 4, bark, x + 0.05, y0 + h + 0.3, z, lean, 0, 0.2);
    if (h > 2.6) K.box(1.3, 0.16, 0.16, bark, x + 0.6, y0 + h * 0.62, z, 0, rng.range(0, 3), 0.5);
    if (h > 3.6) K.box(1.0, 0.14, 0.14, bark, x - 0.5, y0 + h * 0.8, z, 0, rng.range(0, 3), -0.6);
    // a few still carry rags of leaf
    if (i % 4 === 1) K.box(1.5, 0.9, 1.3, T(P.olive[1]), x + 0.4, y0 + h * 0.75, z + 0.2, 0, 0.4, 0.1);
  }
  // hedgerow on the left half of the far edge, broken stone wall on the right half
  for (let x = -24; x < -3; x += 1.5) {
    if (x > -15 && x < -12.5) continue;
    const hh = rng.range(1.0, 1.7);
    K.box(1.7, hh, 1.2, T(rng() > 0.5 ? P.olive[1] : P.olive[2]), x, groundY(x, -7.6) + hh / 2 - 0.1, -7.6 + rng.range(-0.2, 0.2), 0, rng.range(-0.2, 0.2), 0);
  }
  const stone = (x, y, z, w, h, d, ry = 0) => K.box(w, h, d, T(rng.pick([P.sky[3], P.sky[4], P.sky[3], P.sky[2]])), x, y, z, 0, ry, 0);
  for (let x = -1.5; x < 22; x += 0.9) {
    const broken = (x > 4.5 && x < 7.5) || (x > 14 && x < 15.5);
    const rows = broken ? 1 : 3;
    for (let r = 0; r < rows; r++) stone(x + (r % 2) * 0.3, groundY(x, -7.5) + 0.2 + r * 0.38, -7.5, 0.86, 0.38, 0.6);
    if (broken) stone(x + rng.range(-0.3, 0.3), groundY(x, -6.6) + 0.15, -6.7 + rng.range(-0.3, 0.5), 0.6, 0.34, 0.5, rng.range(0, 1.5));
  }
  // the low wall in the field: cover. It runs across the line of fire.
  const WALL = { x: -4.0, z0: 2.6, z1: 5.8 };
  for (let z = WALL.z0; z < WALL.z1; z += 0.8) {
    const rows = z > WALL.z1 - 1 ? 1 : 3;
    for (let r = 0; r < rows; r++) stone(WALL.x, groundY(WALL.x, z) + 0.18 + r * 0.36, z + 0.4 + (r % 2) * 0.2, 0.6, 0.36, 0.78);
  }
  stone(WALL.x + 0.7, groundY(WALL.x + 0.7, 5.9) + 0.15, 5.9, 0.6, 0.32, 0.5, 0.6);
  // sandbags on the enemy lip of each foxhole
  const bag = (x, y, z, ry) => K.box(0.34, 0.24, 0.66, T(rng() > 0.4 ? P.mud[6] : P.mud[5]), x, y, z, 0, ry, 0);
  for (const p of pits) {
    const bx = p.x + p.rx + 0.42;
    const by = groundY(bx, p.z);
    for (let i = -1; i <= 1; i++) bag(bx, by + 0.1, p.z + i * 0.7, rng.range(-0.15, 0.15));
    for (let i = 0; i < 2; i++) bag(bx, by + 0.34, p.z - 0.35 + i * 0.7, rng.range(-0.15, 0.15));
  }
  // knife-rest wire obstacles: crossed stakes on a pole
  for (const [x, z, ry] of [[-7, 5.6, 0.3], [3.4, -0.6, -0.4], [9.6, 4.6, 0.2], [14.6, -4.6, 0.5]]) {
    const y = groundY(x, z) + 0.5;
    const wood = T(P.mud[1]);
    K.box(2.6, 0.14, 0.14, wood, x, y, z, 0, ry, 0);
    for (const s of [-1.1, 0, 1.1]) {
      const px = x + Math.cos(ry) * s;
      const pz = z - Math.sin(ry) * s;
      K.box(0.14, 1.3, 0.14, wood, px, y, pz, 0.75, ry, 0);
      K.box(0.14, 1.3, 0.14, wood, px, y, pz, -0.75, ry, 0);
    }
  }
  // fence posts along the near edge
  for (let x = -22; x < 22; x += 2.6) K.box(0.16, 1.1, 0.16, T(P.mud[1]), x, groundY(x, 8.2) + 0.45, 8.2 + rng.range(-0.1, 0.1), rng.range(-0.15, 0.15), 0, rng.range(-0.15, 0.15));
  // ruined farmhouse beyond the treeline: a silhouette in the haze
  const FX = -13;
  const FZ = -17;
  K.box(7, 3.4, 0.5, T(P.sky[2]), FX, 1.7, FZ + 2.4);
  K.box(0.5, 3.4, 5, T(P.sky[1]), FX - 3.3, 1.7, FZ);
  K.box(0.5, 2.0, 5, T(P.sky[1]), FX + 3.3, 1.0, FZ);
  K.box(7, 4.6, 0.5, T(P.sky[1]), FX, 2.3, FZ - 2.4);
  K.box(4.4, 0.3, 3.6, T(P.mud[0]), FX - 1.4, 4.3, FZ + 0.9, 0.6, 0, 0);
  K.box(1.1, 2.4, 1.1, T(P.sky[1]), FX - 2.2, 5.2, FZ - 1.8);
  for (const wx of [-1.8, 0.4]) K.box(0.9, 1.1, 0.1, T(P.mud[0]), FX + wx, 2.0, FZ + 2.7);

  // wrecked half-track: cover, with a small fire still going in the cab
  const WRECK = { x: 9.0, z: -4.3, yaw: 0.35 };
  const wreck = new THREE.Group();
  wreck.position.set(WRECK.x, groundY(WRECK.x, WRECK.z) - 0.1, WRECK.z);
  wreck.rotation.set(0.05, WRECK.yaw, -0.09);
  scene.add(wreck);
  const W = batcher(wreck);
  const paint = T(P.olive[1]);
  const burnt = T(P.sky[0]);
  const steel = T(P.sky[1]);
  // hull tub, bonnet, cab plate
  W.box(2.5, 0.9, 1.8, paint, -0.7, 1.05, 0);
  W.box(2.5, 0.12, 1.8, burnt, -0.7, 0.62, 0);
  W.box(1.5, 0.7, 1.4, paint, 1.3, 0.95, 0);
  W.box(0.2, 0.75, 1.8, burnt, 0.5, 1.55, 0, 0, 0, 0.25);
  W.box(0.3, 0.5, 1.3, steel, 2.1, 0.85, 0);
  // front wheels, one knocked flat
  W.cyl(0.5, 0.5, 0.3, 10, burnt, 1.5, 0.5, 0.85, Math.PI / 2, 0, 0);
  W.cyl(0.5, 0.5, 0.3, 10, burnt, 1.9, 0.2, -1.4, 0.2, 0, 0);
  // tracks: a slab with road wheels, both sides
  for (const s of [-1, 1]) {
    W.box(2.4, 0.62, 0.34, burnt, -0.75, 0.42, s * 0.92);
    for (const wx of [-1.6, -0.75, 0.1]) W.cyl(0.26, 0.26, 0.38, 8, steel, wx, 0.36, s * 0.94, Math.PI / 2, 0, 0);
  }
  // torn side plate and the rear door hanging open
  W.box(1.0, 0.7, 0.1, paint, -1.4, 1.2, 1.25, 0.5, 0.2, 0);
  W.box(0.1, 0.8, 0.9, paint, -2.1, 0.95, -0.5, 0, 0.7, 0);
  W.flush();
  const ember = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.8), G(P.fire[2], 1.6));
  ember.position.set(0.1, 1.3, 0);
  wreck.add(ember);
  const fireLight = new THREE.PointLight(P.fire[3], 14, 9, 1.6);
  fireLight.position.set(WRECK.x, 2.2, WRECK.z + 0.6);
  scene.add(fireLight);
  const firePool = groundGlow(P.fire[2], 5, 3.4, 0.22);
  firePool.position.set(WRECK.x - 0.6, groundY(WRECK.x, WRECK.z + 1.8) + 0.15, WRECK.z + 1.8);
  scene.add(firePool);
  // smoke: a column of dark blocks that climb in steps and shrink
  const smoke = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), T(i % 2 ? P.sky[1] : P.sky[0]));
    scene.add(puff);
    smoke.push(puff);
  }
  app.onTick((t) => {
    const on = blink(t, 7) || blink(t, 3.1, 0.4);
    ember.visible = on;
    fireLight.intensity = on ? 14 : 8;
    firePool.visible = on;
    for (let i = 0; i < smoke.length; i++) {
      // each puff restarts every 6 steps; time is quantised so the column moves in jumps
      const life = ((Math.floor(t * 4) + i * 4) % 24) / 24;
      const size = 0.9 - life * 0.5;
      smoke[i].scale.setScalar(size);
      smoke[i].position.set(WRECK.x + 0.2 - life * 2.6 + Math.sin(i * 2.1) * 0.3, 2.3 + life * 6.5, WRECK.z + Math.cos(i * 1.7) * 0.3);
    }
  });

  // the machine-gun nest, far right: sandbags and a flash. Usually off-screen; the tracers are what the player reads.
  for (let i = 0; i < 5; i++) K.box(0.4, 0.3, 0.8, T(P.mud[5]), GUN.x - 0.9, groundY(GUN.x, GUN.z) + 0.15 + (i % 2) * 0.3, GUN.z - 1.4 + i * 0.7, 0, 0.1, 0);
  K.flush();
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), G(P.fire[4], 1.6));
  flash.position.set(GUN.x - 1.3, GUN.y, GUN.z);
  flash.visible = false;
  scene.add(flash);
  const flashLight = new THREE.PointLight(P.fire[3], 0, 12, 1.5);
  flashLight.position.copy(flash.position);
  scene.add(flashLight);

  // ---------- cover spots ----------
  // kind: hole (below ground), crater, wall, wreck, scrape (dug by the player). x, z is where he kneels.
  const covers = [];
  const addCover = (kind, x, z, extra = {}) => {
    const cover = { kind, x, z, y: groundY(x, z), ...extra };
    // a small diamond floats above each spot so cover can be found at this resolution; it blinks slowly, in steps
    cover.marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), G(P.sky[6], 1.2));
    cover.marker.position.set(x, Math.max(0, cover.y) + 2.5, z);
    scene.add(cover.marker);
    covers.push(cover);
    return cover;
  };
  for (const p of pits) addCover('hole', p.x + 0.3, p.z - 0.2);
  addCover('crater', craters[0].x + 0.5, craters[0].z);
  addCover('crater', craters[1].x + 0.5, craters[1].z);
  addCover('wall', WALL.x - 0.75, 4.0);
  addCover('wreck', WRECK.x - 2.5, WRECK.z + 1.0);
  const goalCover = addCover('crater', craters[2].x - 0.3, craters[2].z + 0.5, { goal: true });
  goalCover.marker.material = G(P.fire[3], 1.5);
  goalCover.marker.scale.setScalar(1.4);

  // things he cannot run through: [x0, x1, z0, z1]
  const solid = [
    [WALL.x - 0.35, WALL.x + 0.35, WALL.z0, WALL.z1],
    [WRECK.x - 2.0, WRECK.x + 2.2, WRECK.z - 1.3, WRECK.z + 0.6],
  ];
  const blocked = (x, z) => x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1 || solid.some((b) => x > b[0] - 0.3 && x < b[1] + 0.3 && z > b[2] - 0.3 && z < b[3] + 0.3);

  // ---------- the wounded man in the far crater: the goal ----------
  const ctx = makeCtx(scene);
  const uniform = { skin: T(P.skin[1]), top: T(P.olive[4]), pants: T(P.olive[3]), boot: T(P.mud[0]), glove: T(P.skin[0]) };
  const BUILD = { head: 1.25, limb: 1.3, sh: 0.23, chest: 0.21, waist: 0.175, hip: 0.18, depth: 0.74 };
  const helmet = (model) => {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), T(P.olive[3]));
    dome.position.y = 0.02;
    dome.castShadow = true;
    model.head.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.03, 10), T(P.olive[1]));
    brim.position.y = 0.035;
    model.head.add(brim);
  };
  const wx = craters[2].x + 0.55;
  const wz = craters[2].z - 0.35;
  const wounded = human(ctx, {
    x: wx,
    y: groundY(wx, wz) + 0.02,
    z: wz,
    yaw: -2.2,
    build: BUILD,
    mats: uniform,
    stance: 'stand',
    // sitting, legs out, leaning back on the crater wall
    pose: { tL: -1.45, kL: 0.25, tR: -1.2, kR: 0.9, spine: -0.35, neck: 0.3 },
    fkL: [-0.5, -1.4],
    fkR: [0.3, -0.3],
  });
  wounded.root.scale.setScalar(1.15);
  // a pale field dressing on the arm: the high-contrast feature that lets him be found
  const dressing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), T(P.sky[6]));
  dressing.position.y = -0.12;
  wounded.armL.up.add(dressing);
  const hisHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), T(P.olive[2]));
  hisHelmet.position.set(wx - 0.7, groundY(wx - 0.7, wz + 0.5) + 0.02, wz + 0.5);
  scene.add(hisHelmet);

  // ---------- the soldier ----------
  const gunCtx = makeCtx(new THREE.Group());
  const gun = rifle(gunCtx, { gun: T(P.mud[2]), gun2: T(P.sky[0]) }, { suppressor: false, light: false });
  const start = covers[0];
  const sol = character(app, {
    x: start.x,
    z: start.z,
    yaw: FACE_GUN,
    scale: 1.2,
    build: BUILD,
    mats: uniform,
    gun,
    stance: 'kneel',
    gait: 'run',
    speed: 4.4,
  });
  helmet(sol.model);
  // pale haversack and webbing: his high-contrast feature against the mud
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.16), T(P.mud[7]));
  pack.position.set(0, 0.34, -0.17);
  pack.castShadow = true;
  sol.model.spine.add(pack);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.07, 0.3), T(P.mud[7]));
  belt.position.set(0, 0.07, 0);
  sol.model.spine.add(belt);
  sol.groundY = groundY;
  sol.blocked = blocked;
  sol.faceYaw = FACE_GUN;
  sol.place(start.x, start.z);

  // ---------- state ----------
  const S = {
    // the cover he is in now (null = in the open), and the last one he reached
    cover: start,
    lastCover: start,
    // 0..1; at 1 he is driven back
    pinned: 0,
    // 'free' | 'driven' (running back, input ignored)
    mode: 'free',
    burst: false,
    nearMisses: 0,
    digging: 0,
    done: false,
    covers,
    soldier: sol,
  };
  app.state = S;
  const say = caption(app, (out) => sol.headPos(out));
  const meter = hud.meter('pinned', 10);
  const gunTag = hud.tag('gun: quiet');

  const runTo = (x, z, cover) => {
    S.cover = null;
    S.digging = 0;
    sol.stance = 'combat';
    sol.gait = 'run';
    sol.goTo(x, z, () => {
      // down on arrival: kneeling in cover, or just a knee in the mud if this is open ground
      sol.stance = 'kneel';
      sol.faceYaw = FACE_GUN;
      if (!cover) return;
      S.cover = cover;
      S.lastCover = cover;
      if (S.mode === 'driven') S.mode = 'free';
      if (cover.goal && !S.done) {
        S.done = true;
        say.say('Got you. Easy. We sit tight till the light goes.');
        hud.hint('you reached him · the gun keeps talking, but you are both below it');
      } else if (cover !== start) {
        say.once('cover', cover.kind === 'hole' ? 'Down. Below the ground it is almost quiet.' : 'Down. Breathe. Count the bursts.');
      }
    });
  };
  S.runTo = runTo;

  // ---------- input ----------
  pointerInput(app, {
    onTap: ({ x, y, ground }) => {
      if (S.mode !== 'free') return;
      const cover = app.pick(covers, x, y, (c) => [c.x, Math.max(c.y, 0) + 0.6, c.z], 52);
      if (cover) {
        runTo(cover.x, cover.z, cover);
        return;
      }
      if (!ground) return;
      runTo(THREE.MathUtils.clamp(ground.x, BOUNDS.x0, BOUNDS.x1), THREE.MathUtils.clamp(ground.z, BOUNDS.z0, BOUNDS.z1), null);
    },
    // hold on the ground beside him, while he is still and in the open, to dig a scrape
    onHold: ({ ground, seconds }) => {
      if (S.mode !== 'free' || S.cover || sol.moving || seconds < 0.45 || !ground) return;
      if (Math.hypot(ground.x - sol.x, ground.z - sol.z) > 2.4) return;
      S.holdingDig = true;
    },
    onRelease: () => {
      S.holdingDig = false;
    },
  });
  // digging advances on the simulation clock while the hold lasts
  const DIG_SECONDS = 2.4;
  const dig = (dt) => {
    if (!S.holdingDig || S.cover || sol.moving || S.mode !== 'free') {
      if (!S.holdingDig) S.digProgress = 0;
      return;
    }
    S.digProgress = (S.digProgress || 0) + dt;
    sol.stance = 'duck';
    if (S.digProgress < DIG_SECONDS) return;
    S.digProgress = 0;
    S.holdingDig = false;
    S.finishDig();
  };
  S.finishDig = () => {
    pits.push({ x: sol.x - 0.2, z: sol.z + 0.1, rx: 1.0, rz: 0.85, depth: 0.5 });
    field.rebuild();
    const scrape = addCover('scrape', sol.x, sol.z);
    S.cover = scrape;
    S.lastCover = scrape;
    sol.stance = 'kneel';
    say.once('dig', 'Soft ground. A scrape is better than nothing.');
  };

  // ---------- the machine gun: bursts that sweep the field ----------
  const tracers = [];
  for (let i = 0; i < 14; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.8), G(P.fire[3], 1.7));
    mesh.visible = false;
    scene.add(mesh);
    tracers.push({ mesh, from: new THREE.Vector3(), to: new THREE.Vector3(), age: 0, life: 0, live: false });
  }
  const puffs = [];
  for (let i = 0; i < 12; i++) {
    const group = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const clod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), T(j === 0 ? P.mud[6] : P.mud[5]));
      clod.position.set((j - 1) * 0.28, 0, (j % 2) * 0.2);
      group.add(clod);
    }
    const spark = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), G(P.fire[4], 1.5));
    group.add(spark);
    group.visible = false;
    scene.add(group);
    puffs.push({ group, spark, age: 0, live: false });
  }
  const mg = { timer: 3.0, firing: false, left: 0, shot: 0, sweep: 0, dir: 1 };
  const exposed = () => !S.cover;
  const land = (x, z) => {
    const puff = puffs.find((p) => !p.live) || puffs[0];
    puff.live = true;
    puff.age = 0;
    puff.group.position.set(x, groundY(x, z), z);
    puff.group.visible = true;
    const d = Math.hypot(x - sol.x, z - sol.z);
    if (d > 1.9) return;
    S.nearMisses++;
    if (exposed()) S.pinned += 0.14;
    say.once('near', exposed() ? 'Close. Too close. Move.' : 'That one was looking for me.');
  };
  const fire = () => {
    // the aim walks across the field; some rounds lean toward a man in the open, never straight onto him
    let ax = THREE.MathUtils.clamp(sol.x + rng.range(-7, 7), -16, 16);
    let az = THREE.MathUtils.lerp(-7, 7, mg.dir > 0 ? mg.sweep : 1 - mg.sweep) + rng.range(-0.8, 0.8);
    if (exposed() && rng() < 0.4) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(0.8, 2.4);
      ax = sol.x + Math.cos(a) * r;
      az = sol.z + Math.sin(a) * r;
    }
    const tr = tracers.find((q) => !q.live) || tracers[0];
    tr.live = true;
    tr.age = 0;
    tr.from.set(GUN.x - 1.5, GUN.y, GUN.z);
    tr.to.set(ax, groundY(ax, az), az);
    tr.life = tr.from.distanceTo(tr.to) / 75;
    tr.mesh.lookAt(tr.to);
  };
  app.onTick((t, dt) => {
    // burst timing
    mg.timer -= dt;
    if (!mg.firing && mg.timer <= 0) {
      mg.firing = true;
      mg.left = rng.range(1.5, 2.1);
      mg.sweep = 0;
      mg.dir = -mg.dir;
      mg.span = mg.left;
    }
    if (mg.firing) {
      mg.left -= dt;
      mg.sweep = 1 - mg.left / mg.span;
      mg.shot -= dt;
      if (mg.shot <= 0) {
        mg.shot = 0.09;
        fire();
      }
      if (mg.left <= 0) {
        mg.firing = false;
        mg.timer = rng.range(2.8, 3.8);
      }
    }
    S.burst = mg.firing;
    const lit = mg.firing && blink(t, 11);
    flash.visible = lit;
    flashLight.intensity = lit ? 20 : 0;
    gunTag.set(mg.firing ? 'gun: firing' : 'gun: quiet', mg.firing);

    // tracers fly, then land
    for (const tr of tracers) {
      if (!tr.live) continue;
      tr.age += dt;
      const k = tr.age / tr.life;
      if (k >= 1) {
        tr.live = false;
        tr.mesh.visible = false;
        land(tr.to.x, tr.to.z);
        continue;
      }
      tr.mesh.position.lerpVectors(tr.from, tr.to, k);
      tr.mesh.visible = true;
    }
    // dirt jumps in four steps, then is gone
    for (const puff of puffs) {
      if (!puff.live) continue;
      puff.age += dt;
      const step = Math.floor(puff.age / 0.07);
      if (step > 4) {
        puff.live = false;
        puff.group.visible = false;
        continue;
      }
      puff.spark.visible = step === 0;
      for (let j = 0; j < 3; j++) puff.group.children[j].position.y = [0.15, 0.5, 0.75, 0.6, 0.25][step] * (1 + j * 0.25);
    }

    // suppression: rises in the open under fire, falls in cover
    if (S.mode === 'free') {
      if (mg.firing && exposed()) S.pinned += dt * 0.42;
      else if (!exposed()) S.pinned -= dt * 0.3;
      else S.pinned -= dt * 0.06;
    }
    S.pinned = THREE.MathUtils.clamp(S.pinned, 0, 1);
    if (S.pinned >= 1 && S.mode === 'free') {
      // driven back: no wound, no death; he scrambles to the last hole and the player gets control back there
      S.mode = 'driven';
      S.pinned = 0.35;
      say.once('pinned', 'No. Not through that. Back.');
      runTo(S.lastCover.x, S.lastCover.z, S.lastCover);
    }
    meter.set(S.pinned);

    // in cover under fire he pulls his head in
    if (S.cover && !sol.moving) sol.stance = mg.firing ? 'duck' : 'kneel';
    dig(dt);
    if (!S.done && Math.hypot(sol.x - goalCover.x, sol.z - goalCover.z) < 7.5) say.once('sight', 'I see you. Stay still. I am coming to you.');

    // markers: slow stepped blink; hidden on the cover he is using
    for (const c of covers) c.marker.visible = c !== S.cover && (c.goal ? blink(t, 3) : Math.floor(t * 2) % 4 !== 0);
  });

  // ---------- camera ----------
  const rig = cameraRig(app, { rate: 3 });
  app.onTick(() => rig.lookAt(sol.x, 1.0, sol.z));
  S.rig = rig;
  return app;
}
