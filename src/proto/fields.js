// FIELDS vignette: the reference landscape for the WWII level's sandboxes.
// A compact stretch of the "wide linear" corridor, about 116 m long and 70 m wide, built entirely with landscape.js: a
// handful of small, varied fields packed close (nothing is more than half a minute's walk from the next thing), a sunken
// lane, a railway on an embankment, a farm track, an orchard, a pond, and forest closing every side.
// Tap or hold to walk a soldier through it. Look, Resolution and Turn buttons; the address carries them (fields-bocage-480).
import * as THREE from 'three';
import { createApp, character, pointerInput, hud, css } from './kit.js';
import { WW2_LOOKS, flat } from './palettes.js';
import { createLandscape, tonesFor } from './landscape.js';

const LINES = [230, 360, 480, 640];
const ISO_AZ = Math.atan2(-1, 1.25);
const BOUNDS = { x0: -58, x1: 58, z0: -35, z1: 35 };

export function fields(options = []) {
  const lookName = WW2_LOOKS[options[0]] ? options[0] : 'bocage';
  const LOOK = WW2_LOOKS[lookName];
  const lines = LINES.includes(+options[1]) ? +options[1] : 480;
  const P = LOOK.ramps;
  const reopen = (look, res) => { location.hash = `fields-${look}-${res}`; };
  const lookNames = Object.keys(WW2_LOOKS);
  hud.title('Fields · the landscape kit', 'tap or hold to walk · wheat hides a kneeling man · the forest closes every side');
  hud.theme({ a1: css(P.fire[2]), a2: css(P.sky[4]), ui: css(P.sky[6]), uiline: css(P.sky[3]), paper: '#e9e2cf' });

  const app = createApp({
    name: 'fields',
    seed: 7,
    palette: flat(P),
    lines,
    viewHeight: 20,
    target: new THREE.Vector3(-44, 1, 6),
    // no fog: distance never tints the field. What lies beyond the last tree is simply the dark of the wood.
    background: P.olive[0],
    look: LOOK.grade,
  });
  const { scene, T, G } = app;
  const S = app.state;

  // ---------- light ----------
  const sky = new THREE.HemisphereLight(LOOK.hemi[0], LOOK.hemi[1], LOOK.hemi[2]);
  scene.add(sky);
  const sun = new THREE.DirectionalLight(LOOK.sun[0], LOOK.sun[1]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -40;
  sc.right = 40;
  sc.top = 40;
  sc.bottom = -40;
  sc.far = 140;
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.06;
  scene.add(sun);
  scene.add(sun.target);
  const sunOffset = new THREE.Vector3(...LOOK.sunPos).normalize().multiplyScalar(60);

  // ---------- the land ----------
  const L = createLandscape(app, { bounds: BOUNDS, cell: 0.5, tones: tonesFor(P, { snow: lookName === 'winter' }), seed: 7 });
  L.roll({ amp: 1.0, scale: 0.034, detail: 0.12 });
  // the railway runs the length of the corridor along its north side, on an embankment; the ground rises to meet it at
  // the east end, where it becomes a shallow cutting
  const RAIL = [[-90, -24], [-44, -22], [-6, -25], [30, -23], [90, -26]];
  L.knoll(44, -27, 20, 2.4);
  L.embankment(RAIL, { height: 1.7, top: 4.8 });
  L.path('rail', RAIL);
  // a sunken lane comes in from the west, crosses the corridor and climbs out to the east: the main line of the level
  const LANE = [[-90, 11], [-52, 9], [-30, 3], [-10, 5], [8, 11], [28, 10], [52, 4], [90, 6]];
  L.sunkenLane(LANE.slice(0, 5), { depth: 1.4 });
  L.path('lane', LANE);
  // a farm track leaves the lane, goes up between the fields and over the line at a crossing
  L.path('track', [[-10, 5], [-9, -4], [-12, -12], [-10, -21], [-9, -32], [-9, -70]]);
  // a footpath cuts across the pasture to the pond
  L.path('footpath', [[28, 10], [34, 17], [41, 21], [47, 20]]);
  // water: a drain along the south side that fills a pond in the low south-east pasture
  L.ditch([[-56, 27], [-28, 25], [-4, 28], [18, 26], [38, 23]], { width: 2.0, depth: 1.0 });
  L.hollow(45, 22, 1, 1.4, { rx: 9, rz: 6, wet: true });
  L.knoll(-38, 28, 10, 1.4);
  // the field pattern, west to east: small fields, each a different thing.
  // North of the lane: wheat, roots, plough, wheat, stubble. South of it: stubble, vegetable plots, orchard, pasture.
  L.field('wheat', { x0: -56, x1: -33, z0: -17, z1: 0 });
  L.field('roots', { x0: -30, x1: -14, z0: -17, z1: -2 }, { along: 'z' });
  L.field('plough', { x0: -5, x1: 19, z0: -18, z1: 3 });
  L.field('wheat', { x0: 22, x1: 43, z0: -16, z1: 3 }, { along: 'z', height: 1.2 });
  L.field('stubble', { x0: 46, x1: 57, z0: -15, z1: 0 }, { along: 'z' });
  L.field('stubble', { x0: -56, x1: -31, z0: 15, z1: 23 });
  L.field('plots', { x0: -27, x1: -15, z0: 10, z1: 22 }, { along: 'z' });
  L.field('orchard', { x0: -11, x1: 17, z0: 15, z1: 24 });
  L.field('pasture', { x0: 20, x1: 57, z0: 14, z1: 34 });
  // boundaries: hedgebanks between the fields with a gate in each, dry stone walls along the lane by the plots and the
  // orchard, post and wire along the railway
  L.boundary('hedgebank', [[-31.5, -19], [-31.5, 0.5]], { gaps: [{ at: 0.55, width: 3.4, gate: true }] });
  L.boundary('hedgebank', [[-7, -19], [-12.5, -8], [-12, 0.5]], { gaps: [{ at: 0.3, width: 3.2, gate: true }] });
  L.boundary('hedgebank', [[20.5, -18], [20.5, 4]], { gaps: [{ at: 0.6, width: 3.4, gate: true }] });
  L.boundary('hedgebank', [[44.5, -16], [44.5, 1]], { gaps: [{ at: 0.4, width: 3.2 }] });
  L.boundary('hedgebank', [[18.5, 14], [18.5, 34]], { gaps: [{ at: 0.3, width: 3.4, gate: true }] });
  L.boundary('hedgebank', [[-56, 13.5], [-31, 13.8]], { gaps: [{ at: 0.6, width: 3.4, gate: true }], trees: false });
  L.boundary('wall', [[-28, 8.6], [-14, 9.2]], { gaps: [{ at: 0.5, width: 2.4 }] });
  L.boundary('wall', [[-11, 12], [4, 15], [17, 14]], { gaps: [{ at: 0.45, width: 3, gate: true }] });
  L.boundary('wire', [[-58, -18.5], [-14, -19], [-7, -20.5]]);
  L.boundary('wire', [[-3, -20.5], [22, -19], [58, -19.5]]);
  L.scatter({ density: 1 });
  L.build();
  S.L = L;

  // ---------- the soldier ----------
  const uniform = { skin: T(P.skin[1]), top: T(P.mud[5]), pants: T(P.mud[4]), boot: T(P.mud[1]), glove: T(P.skin[0]) };
  const sol = character(app, { x: -46, z: 8.5, scale: 1.2, build: { head: 1.2, limb: 1.3, sh: 0.22, chest: 0.2, waist: 0.17, hip: 0.175, depth: 0.72 }, mats: uniform, stance: 'stand', gait: 'walk', speed: 4.2 });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.128, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), T(P.olive[1]));
  helmet.position.y = 0.02;
  helmet.castShadow = true;
  sol.model.head.add(helmet);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.17), T(P.olive[2]));
  pack.position.set(0, 0.32, -0.2);
  pack.castShadow = true;
  sol.model.spine.add(pack);
  sol.groundY = L.heightAt;
  sol.blocked = L.blocked;
  S.soldier = sol;
  // the corn parts round him and keeps his trail. Two more men walk a beat across the same field, to show trails crossing.
  L.trackFigure(sol);
  const walkers = [];
  for (const [ax, az, bx, bz] of [[-52, -14, -36, -3], [-36, -13, -53, -6]]) {
    const w = character(app, { x: ax, z: az, scale: 1.15, build: { head: 1.2, limb: 1.3, sh: 0.22, chest: 0.2, waist: 0.17, hip: 0.175, depth: 0.72 }, mats: uniform, stance: 'stand', gait: 'walk', speed: 2.4 });
    w.groundY = L.heightAt;
    const there = () => w.goTo(bx, bz, back);
    const back = () => w.goTo(ax, az, there);
    there();
    L.trackFigure(w);
    walkers.push(w);
  }
  S.walkers = walkers;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 14).rotateX(-Math.PI / 2), G(P.fire[3], 1.0));
  scene.add(ring);
  const underfoot = hud.tag('');
  const walkTo = (e) => {
    if (!e.ground) return;
    sol.stance = 'stand';
    sol.goTo(THREE.MathUtils.clamp(e.ground.x, BOUNDS.x0 + 0.5, BOUNDS.x1 - 0.5), THREE.MathUtils.clamp(e.ground.z, BOUNDS.z0 + 0.5, BOUNDS.z1 - 0.5));
  };
  pointerInput(app, { onTap: walkTo, onHold: (e) => e.seconds > 0.2 && walkTo(e) });

  // ---------- camera: follows him, turns in 45-degree steps, never wider than the forest margin allows ----------
  const rig = { target: new THREE.Vector3(sol.x, 1, sol.z), az: ISO_AZ, azWant: ISO_AZ };
  S.rig = rig;
  hud.button('Turn left', () => { rig.azWant -= Math.PI / 4; });
  hud.button('Turn right', () => { rig.azWant += Math.PI / 4; });
  hud.button(`Look: ${LOOK.label}`, () => reopen(lookNames[(lookNames.indexOf(lookName) + 1) % lookNames.length], lines));
  hud.button(`Resolution: ${lines}`, () => reopen(lookName, LINES[(LINES.indexOf(lines) + 1) % LINES.length]));
  hud.button('Kneel / stand', () => {
    sol.stop();
    sol.stance = sol.stance === 'kneel' ? 'stand' : 'kneel';
  });
  const want = new THREE.Vector3();
  app.onTick((t, dt) => {
    // going: crop, plough and water slow him; he trudges through them
    const slow = L.slow(sol.x, sol.z);
    sol.speed = 4.2 * slow;
    sol.gait = slow < 1 ? 'trudge' : 'walk';
    const crop = L.cropAt(sol.x, sol.z);
    underfoot.set(crop ? (sol.stance === 'kneel' ? 'in the wheat · hidden' : 'in the wheat · head and shoulders') : `on ${L.toneAt(sol.x, sol.z)}`, crop > 0 && sol.stance === 'kneel');
    ring.position.set(sol.x, L.heightAt(sol.x, sol.z) + 0.07, sol.z);
    ring.visible = crop > 0;
    L.clampTarget(want.set(sol.x, 1 + sol.y, sol.z));
    rig.target.lerp(want, 1 - Math.exp(-dt * 4));
    rig.az += (rig.azWant - rig.az) * Math.min(1, dt * 8);
    const view = Math.min(innerWidth < innerHeight ? 23 : 21, L.maxView(innerWidth / innerHeight));
    app.camera.position.set(rig.target.x + Math.sin(rig.az) * 1.6 * 52, rig.target.y + 0.85 * 52, rig.target.z + Math.cos(rig.az) * 1.6 * 52);
    app.camera.lookAt(rig.target);
    app.camera.zoom = 20 / view;
    app.camera.updateProjectionMatrix();
    sun.position.copy(rig.target).add(sunOffset);
    sun.target.position.copy(rig.target);
  });
  /** For the headless check: stand him somewhere and turn the camera, at once. */
  S.view = (x, z, turns = 0) => {
    sol.stop();
    sol.place(x, z);
    rig.target.set(x, 1 + sol.y, z);
    rig.az = rig.azWant = ISO_AZ + (turns * Math.PI) / 4;
  };
  return app;
}
