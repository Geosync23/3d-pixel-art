// DROP, parts 2 and 3: the country seen from the air, and the pasture the stick lands in.
// Both use one set of coordinates (metres, the pasture centred on the origin), so the spot steered to in the descent is the
// spot he stands on afterwards. The map is a flat, simplified model that is scaled up as he falls; the pasture is a real
// height-field with ditches you can stand in.
import * as THREE from 'three';
import { batcher, heightField, groundGlow, valueNoise, blink } from './kit.js';

// the pasture, and the places in it that the vignette needs to know about
export const PASTURE = {
  x0: -35, x1: 35, z0: -25, z1: 25,
  // where each man comes down
  lofty: { x: -17, z: -8.5 },
  taff: { x: -3, z: 15.5 },
  joe: { x: -31.2, z: 9 },
  pryce: { x: 31, z: 0.4 },
  willow: { x: -8, z: -3 },
  cow: { x: 15, z: 7 },
  signpost: { x: 32.6, z: 3.2 },
  bundle: { x: -21.5, z: -5 },
  gap: { x: 34, z: 0 },
};

// ---------------------------------------------------------------------------------------------------------------------
// The map: fields, hedges, a marsh that catches the moon, the branch line with a train on it, a village with a church.
// ---------------------------------------------------------------------------------------------------------------------
/** Returns { group, tick(t, dt), lanes, light, village }. Everything is authored in pasture metres; scale the group. */
export function buildMap(app, P) {
  const { T, G, rng } = app;
  const group = new THREE.Group();
  app.scene.add(group);
  const K = batcher(group, { cast: false });
  const tones = [P.olive[1], P.olive[2], P.olive[3], P.mud[1], P.olive[2], P.mud[2], P.olive[1]];
  // patchwork: irregular strips of fields, each strip cut into plots, with a hedge along most boundaries
  let z = -110;
  let row = 0;
  while (z < 110) {
    const depth = rng.range(22, 40);
    let x = -150 + rng.range(-10, 0);
    while (x < 150) {
      const width = rng.range(24, 52);
      K.box(width - 0.8, 0.3, depth - 0.8, T(tones[Math.floor(rng() * tones.length)]), x + width / 2, 0, z + depth / 2);
      if (rng() > 0.25) K.box(1.6, 1.6, depth, T(P.olive[0]), x, 0.8, z + depth / 2);
      x += width;
    }
    if (row % 3 !== 2) K.box(300, 1.6, 1.6, T(P.olive[0]), 0, 0.8, z);
    z += depth;
    row++;
  }
  // the pasture itself: a paler plot, its two ditches as dark lines, hedge on three sides with the gap to the east
  K.box(70, 0.5, 50, T(P.olive[4]), 0, 0.1, 0);
  K.box(50, 0.2, 1.4, T(P.night[1]), -5, 0.42, -12);
  K.box(1.4, 0.2, 30, T(P.night[1]), 8, 0.42, 3);
  K.box(72, 2.2, 2, T(P.olive[0]), 0, 1.1, -26);
  K.box(2, 2.2, 52, T(P.olive[0]), -36, 1.1, 0);
  K.box(2, 2.2, 22, T(P.olive[0]), 36, 1.1, -14);
  K.box(2, 2.2, 22, T(P.olive[0]), 36, 1.1, 14);
  // the lane beyond the gap, running east to the level crossing
  K.box(60, 0.2, 2.4, T(P.mud[1]), 66, 0.4, 0);
  // the branch line: a ballast bed and two rails, running north-east past the village to the halt
  const rail = { x0: 96, z0: 110, x1: 96, z1: -110 };
  K.box(4, 0.3, 220, T(P.mud[1]), rail.x0, 0.35, 0);
  for (const s of [-0.8, 0.8]) K.box(0.4, 0.2, 220, T(P.night[5]), rail.x0 + s, 0.6, 0);
  // village: a knot of roofs round a church, north-east, with the halt beside the line
  const village = { x: 118, z: -62 };
  for (let i = 0; i < 16; i++) {
    const hx = village.x + rng.range(-16, 16);
    const hz = village.z + rng.range(-14, 14);
    const w = rng.range(4, 7);
    K.box(w, 3, w * 0.7, T(P.night[3]), hx, 1.5, hz, 0, rng() * 1.5, 0);
    K.box(w * 0.9, 1.2, w * 0.5, T(P.mud[0]), hx, 3.5, hz, 0, rng() * 1.5, 0);
  }
  K.box(5, 7, 9, T(P.night[4]), village.x, 3.5, village.z);
  K.box(3.4, 13, 3.4, T(P.night[4]), village.x, 6.5, village.z - 6);
  K.geo(new THREE.ConeGeometry(2.6, 7, 4), T(P.night[2]), village.x, 16.5, village.z - 6, 0, Math.PI / 4, 0);
  K.box(10, 3, 4, T(P.night[3]), rail.x0 + 5, 1.5, -70);
  K.flush();

  // the marsh: flat water that takes the moon. It is an emitter, so it shines against the unlit fields.
  const water = G(P.night[4], 1.0);
  const glint = G(P.night[5], 1.1);
  const W = batcher(group, { cast: false, receive: false });
  W.box(170, 0.2, 60, water, -20, 0.36, 58);
  W.box(40, 0.2, 9, water, -8, 0.4, 22);
  for (let i = 0; i < 40; i++) W.box(rng.range(4, 14), 0.1, rng.range(0.5, 1.2), glint, rng.range(-100, 60), 0.5, rng.range(32, 84));
  // islands of rush in it
  for (let i = 0; i < 18; i++) W.box(rng.range(5, 12), 0.3, rng.range(3, 7), T(P.olive[1]), rng.range(-100, 60), 0.5, rng.range(34, 84), 0, rng() * 3, 0);
  // the pasture's ditches hold water too
  W.box(48, 0.1, 0.5, glint, -5, 0.56, -12);
  W.box(0.5, 0.1, 28, glint, 8, 0.56, 3);
  W.flush();

  // drop zone: four corner brackets in pale light on the pasture
  const dz = batcher(group, { cast: false, receive: false });
  const mark = G(P.pale[0], 0.9);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    dz.box(7, 0.2, 0.9, mark, sx * 31, 0.7, sz * 24.5);
    dz.box(0.9, 0.2, 7, mark, sx * 34.5, 0.7, sz * 21.5);
  }
  dz.flush();

  // fires in the village, and a train on the branch: a lit firebox, a row of dim windows, steam in stepped puffs
  const fires = [];
  for (const [fx, fz] of [[village.x - 9, village.z + 6], [village.x + 11, village.z - 3]]) {
    const fire = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 3), G(P.fire[0], 1.5));
    fire.position.set(fx, 2.4, fz);
    group.add(fire);
    fires.push(fire);
  }
  const train = new THREE.Group();
  group.add(train);
  const TR = batcher(train, { cast: false });
  TR.box(2.6, 2.6, 9, T(P.night[1]), 0, 1.9, 0);
  TR.box(1.6, 1.4, 1.6, T(P.night[0]), 0, 3.6, -3);
  for (let i = 1; i <= 5; i++) TR.box(2.5, 2.4, 9.4, T(P.night[2]), 0, 1.8, i * 10.4);
  TR.flush();
  const firebox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.6), G(P.fire[1], 1.6));
  firebox.position.set(0, 2.2, 3.6);
  train.add(firebox);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.6), G(P.fire[2], 1.8));
  lamp.position.set(0, 2.4, -4.8);
  train.add(lamp);
  const lampPool = groundGlow(P.fire[1], 9, 26, 0.5);
  lampPool.position.set(0, 0.9, -17);
  train.add(lampPool);
  const steam = [];
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(2, 6, 4), T(P.night[5]));
    puff.castShadow = false;
    group.add(puff);
    steam.push(puff);
  }

  // ---- things in the air that he must steer round ----
  // tracer lanes: a gun on the ground that fires straight up in a cycle: quiet, a warning, then fire
  const lanes = [];
  for (const [lx, lz, phase] of [[-52, -30, 0], [44, -34, 3.2], [-14, 44, 6.1], [70, 26, 1.4]]) {
    const lane = { x: lx, z: lz, x0: lx, z0: lz, phase, state: 'quiet', rounds: [] };
    for (let i = 0; i < 7; i++) {
      const round = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5, 0.9), G(P.fire[1], 1.7));
      round.visible = false;
      group.add(round);
      lane.rounds.push(round);
    }
    lane.muzzle = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 3), G(P.fire[0], 1.4));
    group.add(lane.muzzle);
    lanes.push(lane);
  }
  // searchlight: a disc of pale light that wanders across the fields from the village
  const light = { x: 40, z: -20, r: 13 };
  light.disc = groundGlow(P.night[6], light.r * 2.4, light.r * 2.4, 0.75);
  light.disc.position.y = 1.2;
  group.add(light.disc);
  light.beam = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: P.night[5], transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(light.beam);

  const map = { group, lanes, light, village, rail, ceiling: 150 };
  map.tick = (t) => {
    if (!group.visible) return;
    for (let i = 0; i < fires.length; i++) fires[i].visible = blink(t, 5 + i * 2, i);
    // the train works slowly north toward the halt, and starts again from the south when it has gone
    const along = ((t * 5.5) % 260) - 130;
    train.position.set(rail.x0, 0.6, -along);
    lampPool.visible = blink(t, 8) || blink(t, 3);
    for (let i = 0; i < steam.length; i++) {
      const life = ((Math.floor(t * 3) + i * 3) % 15) / 15;
      steam[i].position.set(rail.x0 + life * 6, 6 + life * 14, -along - 3 + life * 26);
      steam[i].scale.setScalar(0.6 + life * 1.3);
    }
    for (const lane of lanes) {
      // each gun traverses a little, so a lane is never in quite the same place twice
      lane.x = lane.x0 + Math.sin(t * 0.17 + lane.phase) * 16;
      lane.z = lane.z0 + Math.cos(t * 0.13 + lane.phase * 2) * 12;
      const cycle = (t + lane.phase) % 9;
      lane.state = cycle < 4.2 ? 'quiet' : cycle < 6.2 ? 'warn' : 'fire';
      lane.muzzle.position.set(lane.x, 1, lane.z);
      lane.muzzle.visible = lane.state === 'fire' ? blink(t, 12) : lane.state === 'warn' && blink(t, 4);
      for (let i = 0; i < lane.rounds.length; i++) {
        const round = lane.rounds[i];
        // warning: two slow ranging rounds. fire: the whole string, climbing in steps
        const show = lane.state === 'fire' || (lane.state === 'warn' && i % 4 === 0);
        round.visible = show;
        if (!show) continue;
        const k = ((Math.floor(t * 10) / 10) * (lane.state === 'fire' ? 0.9 : 0.35) + i / lane.rounds.length) % 1;
        round.position.set(lane.x + k * 4, 4 + k * map.ceiling, lane.z);
      }
    }
    light.x = 30 + Math.sin(t * 0.21) * 46 + Math.sin(t * 0.5) * 9;
    light.z = -14 + Math.cos(t * 0.16) * 30;
    light.disc.position.set(light.x, 1.2, light.z);
    // the beam: a thin slab from the village to the disc
    const dx = light.x - village.x;
    const dzz = light.z - village.z;
    const len = Math.hypot(dx, dzz);
    light.beam.position.set(village.x + dx / 2, 5, village.z + dzz / 2);
    light.beam.rotation.y = Math.atan2(dx, dzz);
    light.beam.scale.set(2.5, 2, len);
    light.beam.visible = blink(t, 30) || true;
  };
  return map;
}

// ---------------------------------------------------------------------------------------------------------------------
// The pasture
// ---------------------------------------------------------------------------------------------------------------------
/** Returns { group, groundY(x, z), slow(x, z), blocked(x, z), tick(t), bundleLight }. */
export function buildPasture(app, P) {
  const { T, G, rng } = app;
  const group = new THREE.Group();
  app.scene.add(group);
  const A = PASTURE;
  const lumps = valueNoise(11);
  const patch = valueNoise(29);
  const smooth = (e0, e1, v) => {
    const k = THREE.MathUtils.clamp((v - e0) / (e1 - e0), 0, 1);
    return k * k * (3 - 2 * k);
  };
  // tone: 0 grass, 1 pale grass, 2 mud, 3 ditch bank, 4 water, 5 rush
  const terrain = (x, z) => {
    let y = (lumps(x * 0.12, z * 0.12) - 0.5) * 0.5 + (lumps(x * 0.5 + 7, z * 0.5) - 0.5) * 0.12;
    let tone = patch(x * 0.09, z * 0.11) > 0.6 ? 1 : 0;
    if (patch(x * 0.3 + 50, z * 0.3) > 0.86) tone = 2;
    // the marsh: the ground runs down into standing water along the south side
    const wet = smooth(13.5, 19, z + Math.sin(x * 0.2) * 1.6);
    if (wet > 0) {
      y -= wet * 0.9;
      tone = wet > 0.55 ? 4 : 5;
    }
    // two ditches: one across the north, one running south into the marsh. Cut straight, kept clear.
    const ditch = (d, inRange) => {
      if (!inRange || d > 1.7) return;
      const cut = smooth(1.5, 0.45, d);
      y -= cut * 0.95;
      tone = d < 0.5 ? 4 : cut > 0.1 ? 3 : tone;
    };
    ditch(Math.abs(z + 12), x > -30 && x < 20.5);
    ditch(Math.abs(x - 8), z > -12 && z < 19);
    // the hole Taff found: a shell scrape at the marsh edge, waist deep
    const hole = Math.hypot(x - A.taff.x, z - A.taff.z);
    if (hole < 2.4) {
      y = Math.min(y, -1.0 * smooth(2.2, 0.9, hole) + 0.0);
      if (hole < 1.6) tone = 2;
    }
    return { y, tone };
  };
  const groundY = (x, z) => terrain(x, z).y;
  const TONES = [[P.olive[2], P.olive[3]], [P.olive[3], P.olive[2]], [P.mud[1], P.mud[0]], [P.mud[1], P.olive[1]], [P.night[1], P.night[2]], [P.olive[1], P.olive[2]]];
  const fleck = valueNoise(5);
  const field = heightField(group, {
    width: 96,
    depth: 76,
    cell: 0.4,
    height: groundY,
    color: (x, z) => TONES[terrain(x, z).tone][fleck(x * 1.1, z * 1.1) > 0.68 ? 1 : 0],
    material: T(0xffffff, { vertexColors: true }),
  });
  field.mesh.castShadow = true;

  // water that takes the moon: flat emitters laid just under the banks
  const WB = batcher(group, { cast: false, receive: false });
  const water = G(P.night[2], 1.0);
  const glint = G(P.night[5], 1.0);
  WB.box(50, 0.04, 0.9, water, -5, -0.72, -12);
  WB.box(0.9, 0.04, 31, water, 8, -0.72, 3.5);
  WB.box(96, 0.04, 24, water, 0, -0.62, 28);
  for (let i = 0; i < 70; i++) WB.box(rng.range(1.5, 5), 0.03, 0.16, glint, rng.range(-44, 44), -0.58, rng.range(18.5, 36));
  for (let i = 0; i < 9; i++) WB.box(rng.range(0.8, 2.2), 0.03, 0.12, glint, rng.range(-28, 18), -0.69, -12 + rng.range(-0.2, 0.2));
  WB.flush();

  const K = batcher(group);
  const leaf = (r) => new THREE.SphereGeometry(r, 7, 5).scale(1, 0.8, 1);
  // hedgerow bank on three sides: earth below, dense growth above, a gap in the east side where the lane begins
  const hedge = (x, z, alongX) => {
    const y = groundY(x, z);
    K.box(alongX ? 1.1 : 2.0, 0.8, alongX ? 2.0 : 1.1, T(P.mud[1]), x, y + 0.25, z);
    for (let k = 0; k < 4; k++) {
      const r = rng.range(0.45, 0.8);
      K.geo(leaf(r), T(rng.pick([P.olive[0], P.olive[1], P.olive[1], P.olive[2]])), x + rng.range(-0.5, 0.5), y + 0.9 + rng.range(0, 1.3), z + rng.range(-0.5, 0.5), rng() * 3, rng() * 3, 0);
    }
  };
  for (let x = A.x0 - 1; x <= A.x1 + 1; x += 1.0) hedge(x, A.z0 - 1, true);
  for (let z = A.z0; z <= A.z1 - 4; z += 1.0) hedge(A.x0 - 1, z, false);
  for (let z = A.z0; z <= A.z1 - 4; z += 1.0) if (Math.abs(z - A.gap.z) > 2.2) hedge(A.x1 + 1, z, false);
  // trees standing in the hedge
  for (const [x, z] of [[-28, -26], [-9, -26.2], [14, -26], [30, -26], [-36.2, -14], [-36, 3], [36.2, -16], [36, 13]]) {
    const y = groundY(x, z);
    const h = rng.range(4.5, 6.5);
    K.cyl(0.16, 0.3, h, 6, T(P.mud[0]), x, y + h / 2, z, 0.04, 0, 0.05);
    for (let k = 0; k < 13; k++) {
      const up = rng.range(0.68, 1.12);
      K.geo(leaf(rng.range(0.6, 1.1)), T(up > 0.98 ? P.olive[2] : rng.pick([P.olive[0], P.olive[1], P.olive[1]])), x + rng.range(-1.6, 1.6) * (1.25 - up), y + h * up, z + rng.range(-1.4, 1.4) * (1.25 - up), rng() * 3, rng() * 3, 0);
    }
  }
  // gate posts and a leaning gate at the gap, and the signpost beside it
  for (const s of [-1, 1]) K.box(0.24, 1.5, 0.24, T(P.mud[2]), A.gap.x + 0.6, groundY(A.gap.x, s * 2) + 0.7, A.gap.z + s * 2.1);
  for (const dy of [0.45, 0.8, 1.15]) K.box(0.08, 0.1, 3.4, T(P.mud[2]), A.gap.x + 1.4, groundY(A.gap.x, 0) + dy, A.gap.z + 3.6, 0, 0.9, 0);
  const sy = groundY(A.signpost.x, A.signpost.z);
  K.box(0.14, 2.5, 0.14, T(P.mud[2]), A.signpost.x, sy + 1.25, A.signpost.z);
  K.box(1.5, 0.3, 0.07, T(P.pale[0]), A.signpost.x + 0.55, sy + 2.3, A.signpost.z, 0, 0.3, 0);
  K.box(1.3, 0.3, 0.07, T(P.pale[0]), A.signpost.x - 0.4, sy + 1.92, A.signpost.z, 0, -0.9, 0);
  K.box(0.9, 0.12, 0.08, T(P.mud[0]), A.signpost.x - 0.45, sy + 1.92, A.signpost.z + 0.02, 0, -0.9, 0);
  // the pollard willow by the north ditch: a fat short trunk, a knuckle, whips standing out of it
  const wy = groundY(A.willow.x, A.willow.z);
  K.cyl(0.5, 0.65, 2.3, 8, T(P.mud[1]), A.willow.x, wy + 1.15, A.willow.z, 0, 0, 0.06);
  K.geo(new THREE.SphereGeometry(0.85, 7, 5), T(P.mud[1]), A.willow.x + 0.1, wy + 2.5, A.willow.z);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    K.box(0.07, rng.range(1.6, 2.6), 0.07, T(k % 3 ? P.olive[2] : P.olive[3]), A.willow.x + 0.1 + Math.cos(a) * 0.9, wy + 3.3, A.willow.z + Math.sin(a) * 0.9, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
  }
  // a cow that died some days ago
  const cy = groundY(A.cow.x, A.cow.z);
  K.box(1.9, 0.75, 0.9, T(P.night[2]), A.cow.x, cy + 0.34, A.cow.z, 0, 0.5, 0);
  K.box(0.55, 0.45, 0.45, T(P.night[2]), A.cow.x + 1.05, cy + 0.26, A.cow.z - 0.62, 0, 0.5, 0);
  K.box(0.7, 0.5, 0.5, T(P.pale[0]), A.cow.x - 0.25, cy + 0.5, A.cow.z + 0.1, 0, 0.5, 0);
  for (const [lx, lz] of [[-0.6, 0.7], [0.5, 0.75]]) K.box(0.14, 0.14, 0.9, T(P.night[2]), A.cow.x + lx, cy + 0.2, A.cow.z + lz, 0, 0.5, 0);
  // grass in tufts, rush and reed along the wet edge and the ditches
  for (let i = 0; i < 1500; i++) {
    const x = rng.range(A.x0, A.x1);
    const z = rng.range(A.z0, A.z1 + 6);
    const g = terrain(x, z);
    if (g.tone === 4 || g.tone === 2) continue;
    const tall = g.tone === 5 || g.tone === 3;
    const col = T(tall ? rng.pick([P.olive[3], P.mud[2], P.olive[2]]) : rng.pick([P.olive[2], P.olive[3], P.olive[4]]));
    for (let b = 0; b < 3; b++) {
      const h = tall ? rng.range(0.6, 1.3) : rng.range(0.18, 0.44);
      K.box(0.07, h, 0.07, col, x + rng.range(-0.15, 0.15), g.y + h / 2 - 0.03, z + rng.range(-0.15, 0.15), rng.range(-0.25, 0.25), 0, rng.range(-0.25, 0.25));
    }
  }
  // the weapons container by the north ditch: a long drum, its canopy collapsed beside it
  const by = groundY(A.bundle.x, A.bundle.z);
  K.geo(new THREE.CylinderGeometry(0.28, 0.28, 1.7, 8).rotateZ(Math.PI / 2), T(P.olive[3]), A.bundle.x, by + 0.28, A.bundle.z, 0, 0.5, 0);
  for (const s of [-0.5, 0, 0.5]) K.geo(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 8).rotateZ(Math.PI / 2), T(P.mud[2]), A.bundle.x + s * Math.cos(0.5), by + 0.28, A.bundle.z - s * Math.sin(0.5), 0, 0.5, 0);
  K.geo(new THREE.SphereGeometry(1.5, 9, 5).scale(1, 0.14, 0.8), T(P.pale[0]), A.bundle.x - 2.4, by + 0.18, A.bundle.z + 0.6, 0, 0.4, 0);
  K.flush();
  // its marker light: a small red lamp, one blink a second
  const bundleLight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), G(P.red[4], 1.8));
  bundleLight.position.set(A.bundle.x + 0.6, by + 0.66, A.bundle.z - 0.3);
  group.add(bundleLight);
  const bundlePool = groundGlow(P.red[4], 3, 2.4, 0.4);
  bundlePool.position.set(A.bundle.x + 0.6, by + 0.08, A.bundle.z - 0.3);
  group.add(bundlePool);

  const pasture = { group, groundY, terrain, field };
  /** Wet ground slows a man down. */
  pasture.slow = (x, z) => {
    const tone = terrain(x, z).tone;
    return tone === 4 ? 0.45 : tone === 5 ? 0.7 : 1;
  };
  /** The hedge, the tree, the cow and the edge of the world. */
  pasture.blocked = (x, z) => {
    if (x < A.x0 + 0.4 || z < A.z0 + 0.4 || z > A.z1 + 3) return true;
    if (x > A.x1 - 0.2 && Math.abs(z - A.gap.z) > 1.7) return true;
    if (x > A.x1 + 3) return true;
    if (Math.hypot(x - A.willow.x, z - A.willow.z) < 1.0) return true;
    if (Math.hypot(x - A.cow.x, z - A.cow.z) < 1.2) return true;
    return false;
  };
  pasture.tick = (t) => {
    if (!group.visible) return;
    const on = Math.floor(t * 2) % 2 === 0;
    bundleLight.visible = on;
    bundlePool.visible = on;
  };
  return pasture;
}

/** A parachute: a ribbed dome with rigging lines down to a point. size 1 is a man's canopy. Returns a Group; origin at the harness. */
export function canopy(app, P, size = 1, open = true) {
  const { T } = app;
  const g = new THREE.Group();
  const K = batcher(g, { cast: true, receive: false });
  const r = 2.3 * size;
  const up = 4.4 * size;
  // gores of alternating tone, so the dome reads as panels of silk
  for (let i = 0; i < 10; i++) {
    const geo = new THREE.SphereGeometry(r, 3, 5, (i / 10) * Math.PI * 2, (Math.PI * 2) / 10, 0, Math.PI * 0.46);
    K.geo(geo, T(i % 2 ? P.pale[0] : P.night[5]), 0, up - r * 0.25, 0);
  }
  if (open) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const ex = Math.cos(a) * r * 0.98;
    const ez = Math.sin(a) * r * 0.98;
    const ey = up - r * 0.25 + r * Math.cos(Math.PI * 0.46);
    const len = Math.hypot(ex, ey - 0.3, ez);
    // a thin box from the shoulders to the canopy's edge
    const line = new THREE.BoxGeometry(0.035, len, 0.035).translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ex, ey - 0.3, ez).normalize());
    line.applyQuaternion(q);
    K.geo(line, T(P.night[5]), 0, 0.3, 0);
  }
  K.flush();
  return g;
}
