// DROP, parts 2 and 3: the country seen from the air, and the pasture the stick lands in.
// Both use one set of coordinates (metres, the pasture centred on the origin), so the spot steered to in the descent is the
// spot he stands on afterwards. The map is a flat, simplified model that is scaled up as he falls; the pasture is a real
// height-field with ditches you can stand in.
import * as THREE from 'three';
import { batcher, groundGlow, blink } from './kit.js';
import { createLandscape, tonesFor } from './landscape.js';
import { HOUSE_DRESS } from './landscape-dress.js';
import { MORNING } from './daylight.js';

// the pasture, and the places in it that the vignette needs to know about
export const PASTURE = {
  x0: -35, x1: 35, z0: -25, z1: 25,
  // where each man comes down
  // Lofty came down in the standing wheat with the gun's container; Taff at the edge of the flood; Joe in the trees to the west
  lofty: { x: 22, z: -13 },
  taff: { x: -3, z: 12.6 },
  joe: { x: -32.4, z: 12 },
  pryce: { x: 32.5, z: 0.6 },
  willow: { x: -9, z: -8.5 },
  cow: { x: 2, z: 5.5 },
  signpost: { x: 33.2, z: 2.9 },
  bundle: { x: 24.6, z: -11.2 },
  gap: { x: 35, z: 0.3 },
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
/**
 * The pasture is described with the landscape module and lit by the daylight clock, so its colours are the clear-morning
 * ramps (MORNING) and the night comes from the light and the palette, not from dark paint.
 * Returns { group, L (the landscape), groundY(x, z), slow(x, z), blocked(x, z), wet(x, z), tick(t) }.
 */
export function buildPasture(app, P) {
  const { T, G } = app;
  const A = PASTURE;
  const D = MORNING;
  // Plain greens with clear edges, no noise blotches and no thin same-coloured tufts: the texture of the ground is drawn
  // on it by the dressing rules (strokes, clumps, flowers), and every other tone is a shape laid on purpose.
  const tones = tonesFor(D);
  tones.grass = [D.olive[3], D.olive[3]];
  tones.lush = [D.olive[2], D.olive[2]];
  tones.dry = [D.olive[4], D.olive[4]];
  const L = createLandscape(app, { bounds: { x0: A.x0, x1: A.x1, z0: A.z0, z1: A.z1 }, cell: 0.5, tones, seed: 44, patch: { lush: 0, dry: 1 } });
  L.roll({ amp: 0.85, scale: 0.04, detail: 0.12 });
  // the low south-west corner is flooded; a drain cut across the north of the pasture runs down into it
  L.hollow(-9, 20.5, 1, 1.5, { rx: 25, rz: 10, wet: true });
  L.ditch([[-33, -11], [-12, -13], [5, -11.5], [8, -3], [6.5, 7], [3, 13]], { width: 2.0, depth: 1.0 });
  // the hole Taff found, at the edge of the wet
  L.hollow(A.taff.x, A.taff.z, 2.1, 1.0);
  L.knoll(-24, -18, 9, 1.2);
  // two fields east of a hedgebank: standing wheat north of the farm track, stubble south of it
  L.field('pasture', { x0: A.x0, x1: 11, z0: A.z0, z1: 11 }, { plain: true });
  // shapes on the grass: long dark grass round the flood and along the drain, a pale grazed rise, bare earth at the gate
  L.area('lush', { x: -10, z: 13.5, rx: 24, rz: 5.5, wobble: 0.3, lobes: 6 });
  L.area('lush', { x: -20, z: -12.5, rx: 12, rz: 3.2, wobble: 0.4, lobes: 4 });
  L.area('dry', { x: -24, z: -18, rx: 8, rz: 4.5, wobble: 0.35 });
  L.area('dry', { x: 0, z: -19, rx: 7, rz: 3.4, wobble: 0.4, lobes: 4 });
  L.area('mud', { x: 12.2, z: 0.4, rx: 3.4, rz: 2.6, wobble: 0.3 });
  L.field('wheat', { x0: 14, x1: 34, z0: -24, z1: -2.4 });
  L.field('stubble', { x0: 14, x1: 34, z0: 3.4, z1: 24 });
  L.boundary('hedgebank', [[12.5, -26], [11.5, -8], [12.8, 8], [12, 26]], { gaps: [{ at: 0.51, width: 3.6, gate: true }] });
  L.boundary('wire', [[14, 2.6], [34, 2.4]]);
  // the hedge corner in the south-west, where the third man comes down
  L.boundary('hedgebank', [[-36, 8.6], [-34, 12.4], [-34.4, 20], [-33, 26]], { trees: false });
  // the track: in from the west, through the gate, and out through the trees to the lane. Where it leaves is "the gap".
  // ground you can read at a glance: cattle tracks worn to the trough and the gate, a pale verge along the cart track
  L.band('dry', [[-30, -16], [-22, -8], [-12, -3], [-4, -0.6]], { width: 0.9, wobble: 0.3 });
  L.band('dry', [[-6, 12], [0, 6], [8, 2], [12, 0.6]], { width: 0.9, wobble: 0.3 });
  L.band('dry', [[-34, 4], [-20, 1.5], [-4, 0], [12.3, 0.4]], { width: 5.6, wobble: 0.25 });
  L.path('track', [[-34, 4], [-20, 1.5], [-4, 0], [12.3, 0.4], [24, 0.2], [36, 0.2], [66, 0.6]]);
  L.path('footpath', [[-4, 0], [-7, -6], [-14, -9.5], [-24, -10]]);
  // things that give the eye somewhere to go: a thorn on the rise, bushes along the drain, a broken rail fence, a trough
  L.bush(-25, -19.5, { kind: 'thorn', size: 1.5, lean: 0.36 });
  L.bush(-17, -14.5, { kind: 'bramble', size: 1.2 });
  L.bush(1.5, -14, { kind: 'elder', size: 1.1 });
  L.bush(8.6, 9.5, { kind: 'gorse' });
  L.bush(-29, 3, { kind: 'round', size: 1.1 });
  L.bush(-1, 21, { kind: 'bramble' });
  L.fence('rail', [[-33, -4], [-27, -2.6], [-21, -5.4], [-16.5, -4.6]], { broken: 0.5 });
  L.fence('rail', [[14.5, 3.2], [20, 5], [26, 3.6], [33, 4.4]], { broken: 0.25, stile: [0.5] });
  L.prop('trough', 9.2, -5.4, { yaw: 1.4 });
  L.prop('stump', -13, 2.6);
  L.prop('log', -6.4, -15.6, { yaw: 0.5, solid: false });
  L.prop('haycock', 20, 9.4);
  L.prop('haycock', 23.6, 12.6);
  L.prop('haycock', 28, 8.8);
  L.dress([
    ...HOUSE_DRESS,
    { what: 'buttercup', where: 'meadow', density: 45, cluster: 0.7, in: { x0: -30, x1: 4, z0: 9, z1: 19 } },
    { what: 'clover', where: 'meadow', density: 40, cluster: 0.8, in: { x0: -32, x1: -8, z0: -22, z1: -12 } },
    { what: 'molehill', where: 'grass', density: 2, cluster: 0.8, in: { x0: -14, x1: 10, z0: -12, z1: -2 } },
  ]);
  L.scatter({ density: 0.7, tufts: false });
  // props of this pasture, merged with everything else
  const lit = (hex) => T(hex);
  // the pollard willow by the ditch: a fat short trunk, a knuckle, whips standing out of it
  const wy = L.heightAt(A.willow.x, A.willow.z);
  const KW = L.batch(A.willow.x);
  KW.cyl(0.5, 0.65, 2.3, 8, lit(D.mud[1]), A.willow.x, wy + 1.15, A.willow.z, 0, 0, 0.06);
  KW.geo(new THREE.SphereGeometry(0.85, 7, 5), lit(D.mud[2]), A.willow.x + 0.1, wy + 2.5, A.willow.z);
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    KW.box(0.07, 1.6 + (k % 4) * 0.3, 0.07, lit(k % 3 ? D.olive[3] : D.olive[4]), A.willow.x + 0.1 + Math.cos(a) * 0.9, wy + 3.3, A.willow.z + Math.sin(a) * 0.9, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
  }
  // a cow that died some days ago
  const cy = L.heightAt(A.cow.x, A.cow.z);
  const KC = L.batch(A.cow.x);
  KC.box(1.9, 0.75, 0.9, lit(D.mud[1]), A.cow.x, cy + 0.34, A.cow.z, 0, 0.5, 0);
  KC.box(0.55, 0.45, 0.45, lit(D.mud[1]), A.cow.x + 1.05, cy + 0.26, A.cow.z - 0.62, 0, 0.5, 0);
  KC.box(0.7, 0.5, 0.5, lit(D.sky[6]), A.cow.x - 0.25, cy + 0.5, A.cow.z + 0.1, 0, 0.5, 0);
  for (const [lx, lz] of [[-0.6, 0.7], [0.5, 0.75]]) KC.box(0.14, 0.14, 0.9, lit(D.mud[1]), A.cow.x + lx, cy + 0.2, A.cow.z + lz, 0, 0.5, 0);
  // the signpost where the track goes into the trees
  const sy = L.heightAt(A.signpost.x, A.signpost.z);
  const KS = L.batch(A.signpost.x);
  KS.box(0.14, 2.5, 0.14, lit(D.mud[2]), A.signpost.x, sy + 1.25, A.signpost.z);
  KS.box(1.5, 0.3, 0.07, lit(D.sky[6]), A.signpost.x + 0.55, sy + 2.3, A.signpost.z, 0, 0.3, 0);
  KS.box(1.3, 0.3, 0.07, lit(D.sky[6]), A.signpost.x - 0.4, sy + 1.92, A.signpost.z, 0, -0.9, 0);
  KS.box(0.9, 0.12, 0.08, lit(D.mud[0]), A.signpost.x - 0.45, sy + 1.92, A.signpost.z + 0.02, 0, -0.9, 0);
  // the weapons container, down in the wheat with its canopy collapsed over the crop beside it
  const by = L.heightAt(A.bundle.x, A.bundle.z);
  const KB = L.batch(A.bundle.x);
  KB.geo(new THREE.CylinderGeometry(0.28, 0.28, 1.7, 8).rotateZ(Math.PI / 2), lit(D.olive[2]), A.bundle.x, by + 0.28, A.bundle.z, 0, 0.5, 0);
  for (const s of [-0.5, 0, 0.5]) KB.geo(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 8).rotateZ(Math.PI / 2), lit(D.mud[3]), A.bundle.x + s * Math.cos(0.5), by + 0.28, A.bundle.z - s * Math.sin(0.5), 0, 0.5, 0);
  KB.geo(new THREE.SphereGeometry(1.5, 9, 5).scale(1, 0.14, 0.8), lit(D.sky[6]), A.bundle.x - 2.4, by + 1.25, A.bundle.z + 0.6, 0, 0.4, 0);
  L.build();
  const group = L.group;
  // its marker light: a small red lamp on a stalk above the corn, one blink a second
  const bundleLight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), G(P.red[4], 1.8));
  bundleLight.position.set(A.bundle.x + 0.6, by + 1.5, A.bundle.z - 0.3);
  group.add(bundleLight);
  const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.04), lit(D.mud[1]));
  stalk.position.set(A.bundle.x + 0.6, by + 0.75, A.bundle.z - 0.3);
  group.add(stalk);

  const pasture = { group, L, groundY: L.heightAt, slow: L.slow };
  pasture.wet = (x, z) => L.toneAt(x, z) === 'wet';
  /** The landscape's own solids, plus the willow and the cow. */
  pasture.blocked = (x, z) => {
    if (x > A.x1 - 0.1 && Math.abs(z - A.gap.z) < 2.2 && x < A.x1 + 3) return false;
    if (L.blocked(x, z)) return true;
    if (Math.hypot(x - A.willow.x, z - A.willow.z) < 1.0) return true;
    if (Math.hypot(x - A.cow.x, z - A.cow.z) < 1.2) return true;
    return false;
  };
  pasture.tick = (t) => {
    if (!group.visible) return;
    bundleLight.visible = Math.floor(t * 2) % 2 === 0;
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
