// WW2 vignette: a three-man section crosses a field under a machine gun and takes its position.
// This file is the HOST of that fight: the field, its looks, the men, the HUD, the captions and the buttons. The fight
// itself (cover, riflemen, the gun, the squad, the player's controls, bullets) is the reusable combat module in
// combat/index.js, which this file hands the field to as data. docs/COMBAT_MODULE.md describes the module.
// Mechanics, merged from the Dropship prototype (see firefight.js) with free movement:
//   tap the ground      run there and take a knee          tap cover      run to its best slot (hidden from most threats)
//   touch and hold      fire along that bearing             tap a hostile  two aimed rounds
// Elevation is automatic: the finger gives bearing and distance, and the rifle is laid on the part of a hostile near that
// line that can actually be seen from a firing position that clears the shooter's own cover.
// Foxholes and craters are real holes in a height-field ground, so a man in one is physically below ground level.
import * as THREE from 'three';
import { createFight, createFightCamera } from './combat/index.js';
import { rifle, makeCtx, human } from '../model-kit.js';
import { createApp, batcher, heightField, groundGlow, character, caption, hud, blink, valueNoise, css } from './kit.js';
import { WW2, WW2_LOOKS, flat } from './palettes.js';
import { createWw2Sound, renderWw2Demo, renderWw2Weapons, renderWw2Single, GUN_FEELS } from './ww2-sound.js';
import { PLAYER_WEAPONS } from './ww2-weapons.js';
import { haltTest } from './ww2-halt.js';

// The ramps of the selected look. Scene code names colours by ramp and step (P.mud[4]), so it follows whichever look is chosen.
let P = WW2;
const LINES = [230, 360, 480, 640];

// play area the soldier may stand in
const BOUNDS = { x0: -15.5, x1: 21, z0: -6.2, z1: 6.6 };
// where the machine gun is (off the right edge) and the direction a man must face to watch it
const GUN = { x: 23, y: 1.1, z: -4.5 };
const FACE_GUN = Math.PI / 2;

// ---------- high detail: a tiling ground texture and the dressing of the field ----------
// A grey tile multiplied over the ground's colours. It only ever darkens, in soft blotches, short strokes and specks, so the
// palette snap breaks the flat tone areas into something that reads as worked earth and grass instead of flat fill.
function groundDetail(rng) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const x = canvas.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, size, size);
  const wrap = (draw) => { for (const ox of [-size, 0, size]) for (const oz of [-size, 0, size]) draw(ox, oz); };
  for (let i = 0; i < 46; i++) {
    const cx = rng() * size, cy = rng() * size, rx = rng.range(10, 34), ry = rng.range(5, 16), a = rng() * 3.1;
    x.fillStyle = `rgba(0,0,0,${rng.range(0.05, 0.12).toFixed(3)})`;
    wrap((ox, oz) => { x.beginPath(); x.ellipse(cx + ox, cy + oz, rx, ry, a, 0, 6.3); x.fill(); });
  }
  for (let i = 0; i < 520; i++) {
    const cx = rng() * size, cy = rng() * size, len = rng.range(2, 7), a = rng.range(-0.5, 0.5);
    x.strokeStyle = `rgba(0,0,0,${rng.range(0.1, 0.3).toFixed(3)})`;
    x.lineWidth = rng() > 0.7 ? 2 : 1;
    wrap((ox, oz) => { x.beginPath(); x.moveTo(cx + ox, cy + oz); x.lineTo(cx + ox + Math.sin(a) * len, cy + oz - Math.cos(a) * len); x.stroke(); });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(116 / 5, 84 / 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// The forest that closes the field in. Three layers, all merged:
//   a dark forest floor far wider than the detailed ground, so there is never a visible end to the world;
//   a belt of whole trees (trunk and crown) ten metres deep round the clearing;
//   behind the belt, crowns only, packed until they are a roof, darker the deeper into the wood (by colour, not by fog).
// The belt starts CLEAR metres beyond the walkable area on every side. A tree hides about twice its own height of ground
// behind it from this camera, so that margin is what keeps the forest on the camera's side from covering the fight,
// whichever way the view is turned.
const CLEAR = 12.5;
function ringForest({ scene, K, T, rng, groundY, LOOK, keepClear }) {
  const snow = LOOK.label === 'winter';
  const inner = { x0: BOUNDS.x0 - CLEAR, x1: BOUNDS.x1 + CLEAR, z0: BOUNDS.z0 - CLEAR, z1: BOUNDS.z1 + CLEAR };
  const BELT = 10;
  const OUT = { x: 135, z: 120 };
  // how far outside the clearing a point is (0 inside it)
  const outside = (x, z) => Math.max(inner.x0 - x, x - inner.x1, inner.z0 - z, z - inner.z1, 0);
  const clearOf = (x, z) => keepClear.every((c) => Math.hypot(x - c.x, z - c.z) > c.r);
  // the detailed ground is 116 by 84; beyond it the trees stand on the forest floor
  const floorY = -0.35;
  const footY = (x, z) => (Math.abs(x) < 57 && Math.abs(z) < 41 ? groundY(x, z) : floorY);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(OUT.x * 2 + 60, OUT.z * 2 + 60).rotateX(-Math.PI / 2), T(P.olive[0]));
  floor.position.y = floorY;
  floor.receiveShadow = true;
  scene.add(floor);
  const leafMats = [P.olive[1], P.olive[1], P.olive[2], P.olive[2], P.olive[3]];
  const crown = (r, squash = 0.75) => new THREE.SphereGeometry(r, 6, 4).scale(1, squash, 1);
  // the belt: whole trees on a jittered grid
  for (let x = inner.x0 - BELT; x <= inner.x1 + BELT; x += 2.5) {
    for (let z = inner.z0 - BELT; z <= inner.z1 + BELT; z += 2.5) {
      const tx = x + rng.range(-0.9, 0.9);
      const tz = z + rng.range(-0.9, 0.9);
      const d = outside(tx, tz);
      if (d <= 0 || d > BELT || !clearOf(tx, tz)) continue;
      // the first row is thinner and lower, so the edge of the wood is ragged and not a wall
      if (d < 2.5 && rng() < 0.45) continue;
      const h = rng.range(4.2, 6.8) * (d < 2.5 ? 0.8 : 1);
      const y = footY(tx, tz);
      K.cyl(0.14, 0.3, h, 6, T(rng() > 0.5 ? P.mud[1] : P.mud[0]), tx, y + h / 2, tz, rng.range(-0.05, 0.05), 0, rng.range(-0.05, 0.05));
      for (let k = 0; k < 3; k++) {
        const r = rng.range(1.2, 2.0);
        const top = k === 2;
        K.geo(crown(r), T(snow && top ? P.sky[6] : top ? P.olive[3] : rng.pick(leafMats)), tx + rng.range(-1.0, 1.0) * (top ? 0.3 : 1), y + h + (top ? 1.0 : rng.range(-0.9, 0.5)), tz + rng.range(-1.0, 1.0) * (top ? 0.3 : 1), 0, rng() * 3, 0);
      }
      // undergrowth at the foot of the outermost trees
      if (d < 4) K.geo(crown(rng.range(0.5, 0.9), 0.6), T(P.olive[rng() > 0.5 ? 1 : 2]), tx + rng.range(-1.2, 1.2), y + 0.35, tz + rng.range(-1.2, 1.2), 0, rng() * 3, 0);
    }
  }
  // behind the belt: a roof of crowns, coarser and darker the further out
  const roof = (step, r, from, to, mats) => {
    let row = 0;
    for (let z = -OUT.z; z <= OUT.z; z += step * 0.87) {
      row++;
      for (let x = -OUT.x + (row % 2) * step * 0.5; x <= OUT.x; x += step) {
        const tx = x + rng.range(-0.25, 0.25) * step;
        const tz = z + rng.range(-0.25, 0.25) * step;
        const d = outside(tx, tz);
        if (d <= from || d > to || !clearOf(tx, tz)) continue;
        const top = rng() < 0.3;
        K.geo(new THREE.SphereGeometry(r * rng.range(0.85, 1.15), 5, 3).scale(1, 0.6, 1), T(snow && top && mats === leafMats ? P.sky[6] : top && mats === leafMats ? P.olive[3] : rng.pick(mats)), tx, footY(tx, tz) + rng.range(5.2, 6.6), tz, 0, rng() * 3, 0);
      }
    }
  };
  roof(3.6, 2.8, BELT - 1, BELT + 14, leafMats);
  roof(4.6, 3.6, BELT + 14, BELT + 30, [P.olive[1], P.olive[1], P.olive[2], P.olive[0]]);
  roof(7, 5.6, BELT + 30, 400, [P.olive[0], P.olive[0], P.olive[1]]);
}

// Everything small that makes the field look lived in and fought over. All of it goes through the batcher K, so it costs a
// handful of draw calls. Nothing here is cover and nothing here moves the wall, the wreck, the foxholes or the craters.
function dressField({ K, T, rng, groundY, terrain, pits, craters, WALL, FX, FZ, LOOK }) {
  const snow = LOOK.label === 'winter';
  const greens = [P.olive[2], P.olive[3], P.olive[4]];
  // a lump of foliage: a faceted ball, squashed a little, so hedges and crowns read as masses of leaf and not as crates
  const leaf = (r) => new THREE.SphereGeometry(r, 7, 5).scale(1, 0.8, 1);
  // grass: tufts of three or four thin blades wherever the ground is grass, straw-coloured where it is dry
  for (let i = 0; i < 1500; i++) {
    const x = rng.range(-30, 28), z = rng.range(-9, 12), g = terrain(x, z);
    if (g.tone !== 1 && g.tone !== 7) continue;
    const col = T(snow ? P.mud[rng() > 0.5 ? 5 : 6] : g.tone === 7 ? (rng() > 0.5 ? P.olive[4] : P.mud[5]) : rng.pick(greens));
    for (let b = 0; b < 3; b++) {
      const h = rng.range(0.18, snow ? 0.3 : 0.46);
      K.box(0.07, h, 0.07, col, x + rng.range(-0.14, 0.14), g.y + h / 2 - 0.03, z + rng.range(-0.14, 0.14), rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3));
    }
  }
  // stones and clods on the mud, thicker around the craters where the ground was thrown up
  const rock = () => T(rng.pick([P.sky[2], P.sky[3], P.sky[4], P.mud[3]]));
  for (let i = 0; i < 260; i++) {
    let x = rng.range(-28, 26), z = rng.range(-9, 11);
    if (i < 110) { const c = craters[i % craters.length], a = rng() * 6.3, r = c.r * rng.range(1.0, 1.9); x = c.x + Math.cos(a) * r; z = c.z + Math.sin(a) * r; }
    const g = terrain(x, z);
    if (g.tone === 4 || g.tone === 5) continue;
    const s = rng.range(0.1, 0.3);
    K.box(s * 1.3, s * 0.7, s, i < 110 && rng() > 0.5 ? T(P.mud[rng() > 0.5 ? 6 : 2]) : rock(), x, g.y + s * 0.2, z, rng.range(-0.3, 0.3), rng() * 3, 0);
  }
  // splintered timber lying under the shattered trees
  for (let i = 0; i < 40; i++) {
    const x = rng.range(-24, 24), z = rng.range(-10.4, -8.2);
    K.box(rng.range(0.5, 1.6), 0.1, 0.12, T(P.mud[rng() > 0.5 ? 1 : 2]), x, groundY(x, z) + 0.06, z, 0, rng() * 3.1, rng.range(-0.15, 0.15));
  }
  // the hedgerow becomes a proper bank: earth below, dense irregular growth above, the odd tree standing in it
  for (let x = -24.5; x < -3; x += 0.75) {
    if (x > -15 && x < -12.5) continue;
    const y = groundY(x, -7.6);
    K.box(0.9, 0.7, 1.9, T(P.mud[rng() > 0.5 ? 3 : 2]), x, y + 0.2, -7.6, 0, 0, rng.range(-0.1, 0.1));
    for (let k = 0; k < 5; k++) {
      const s = rng.range(0.36, 0.62);
      K.geo(leaf(s), T(snow && k > 3 ? P.sky[6] : rng.pick([P.olive[1], P.olive[2], P.olive[2], P.olive[3]])), x + rng.range(-0.35, 0.35), y + 0.75 + rng.range(0, 1.25), -7.6 + rng.range(-0.6, 0.6), rng() * 3, rng() * 3, 0);
    }
  }
  for (const x of [-22.5, -17.6, -9.4, -5.2]) {
    const y = groundY(x, -7.8), h = rng.range(4.2, 5.8), bark = T(P.mud[1]);
    K.cyl(0.14, 0.26, h, 6, bark, x, y + h / 2, -7.8, 0.04, 0, 0.05);
    for (let k = 0; k < 16; k++) {
      const s = rng.range(0.5, 0.95), up = rng.range(0.7, 1.12);
      K.geo(leaf(s), T(snow && k > 12 ? P.sky[6] : up > 0.98 ? P.olive[3] : rng.pick([P.olive[1], P.olive[2], P.olive[2]])), x + rng.range(-1.4, 1.4) * (1.25 - up), y + h * up, -7.8 + rng.range(-1.2, 1.2) * (1.25 - up), rng() * 3, rng() * 3, 0);
    }
    for (const s of [-1, 1]) K.box(1.5, 0.12, 0.12, bark, x + s * 0.6, y + h * 0.62, -7.8, 0, s * 0.4, s * 0.6);
  }
  // fallen stones at the foot of both walls, and a cap course that is not level
  for (let i = 0; i < 46; i++) {
    const far = i < 30, x = far ? rng.range(-1.5, 22) : WALL.x + rng.range(-0.9, 0.9), z = far ? -7.5 + rng.range(0.45, 1.3) : rng.range(WALL.z0, WALL.z1 + 0.6);
    if (!far && Math.abs(x - WALL.x) < 0.45) continue;
    const s = rng.range(0.16, 0.36);
    K.box(s * 1.4, s * 0.8, s, rock(), x, groundY(x, z) + s * 0.3, z, rng.range(-0.4, 0.4), rng() * 3, 0);
  }
  for (let x = -1.2; x < 22; x += 0.62) {
    if ((x > 4.2 && x < 7.8) || (x > 13.7 && x < 15.8)) continue;
    K.box(rng.range(0.4, 0.6), rng.range(0.12, 0.24), 0.5, rock(), x, groundY(x, -7.5) + 1.24, -7.5 + rng.range(-0.05, 0.05), 0, rng.range(-0.2, 0.2), rng.range(-0.08, 0.08));
  }
  // the near fence gets its rails and a few strands of wire; telegraph poles run along it, one of them down
  for (let x = -22; x < 19.4; x += 2.6) {
    if (Math.abs(x + 6.4) < 1.5) continue;
    const y = (groundY(x, 8.2) + groundY(x + 2.6, 8.2)) / 2;
    K.box(2.6, 0.05, 0.05, T(P.mud[2]), x + 1.3, y + 0.85, 8.2);
    K.box(2.6, 0.05, 0.05, T(P.mud[2]), x + 1.3, y + 0.5, 8.2, 0, 0, rng.range(-0.05, 0.05));
  }
  for (const [x, lean] of [[-19, 0.04], [-5, -0.06], [9, 1.25], [23, 0.03]]) {
    const y = groundY(x, 9.6), pole = T(P.mud[1]);
    const g = new THREE.CylinderGeometry(0.09, 0.13, 6.4, 6).translate(0, 3.2, 0);
    K.geo(g, pole, x, y - 0.2, 9.6, 0, 0, lean);
    if (lean < 1) { K.box(1.5, 0.1, 0.12, pole, x, y + 5.7, 9.6); for (const s of [-0.6, 0.6]) K.box(0.1, 0.16, 0.1, T(P.sky[5]), x + s, y + 5.84, 9.6); }
  }
  // the farmhouse: window and door openings, what is left of the roof, a chimney stack, rubble where the wall came down
  const dark = T(P.sky[0]);
  for (const wx of [-2.4, -0.6, 1.4]) { K.box(0.8, 1.0, 0.12, dark, FX + wx, 2.6, FZ + 2.68); K.box(0.95, 0.12, 0.2, T(P.sky[3]), FX + wx, 2.05, FZ + 2.72); }
  K.box(0.9, 1.9, 0.12, dark, FX + 2.6, 0.95, FZ + 2.68);
  for (let i = 0; i < 9; i++) K.box(0.12, 0.14, 3.9, T(P.mud[1]), FX - 3.1 + i * 0.52, 4.25 - (i > 5 ? (i - 5) * 0.5 : 0), FZ + 0.9, 0.6, 0, i > 5 ? 0.3 : 0);
  for (let i = 0; i < 30; i++) K.box(0.5, 0.06, 0.34, T(rng() > 0.5 ? P.fire[0] : P.mud[2]), FX - 3.0 + rng.range(0, 2.6), 4.34 + rng.range(-0.02, 0.02), FZ + 0.9 + rng.range(-1.6, 1.6), 0.6, 0, 0);
  K.box(0.8, 0.5, 0.8, T(P.sky[2]), FX - 2.2, 6.6, FZ - 1.8);
  for (let i = 0; i < 34; i++) { const s = rng.range(0.2, 0.55); K.box(s, s * 0.7, s, rock(), FX + 3.3 + rng.range(-1.6, 1.8), 0.15 + rng.range(0, 0.5), FZ + rng.range(-2, 3.4), rng() * 0.6, rng() * 3, 0); }
  // things soldiers leave: ammunition boxes and fuel cans by each foxhole, a broken cart on the track, a coil of wire
  for (const p of pits) {
    const x = p.x - p.rx - 0.55, z = p.z + rng.range(-0.6, 0.6), y = groundY(x, z);
    K.box(0.62, 0.3, 0.36, T(P.olive[2]), x, y + 0.15, z, 0, rng() * 1.5, 0);
    K.box(0.64, 0.05, 0.38, T(P.olive[1]), x, y + 0.31, z, 0, 0, 0);
    K.box(0.22, 0.44, 0.34, T(P.olive[1]), x + 0.1, y + 0.2, z + 0.62, 0, rng() * 1.5, rng() > 0.5 ? 1.4 : 0);
    K.box(0.07, 0.07, 1.25, T(P.mud[2]), p.x + 0.2, groundY(p.x, p.z - p.rz - 0.3) + 0.5, p.z - p.rz - 0.25, 0.9, 0.2, 0);
  }
  const cx = -17.5, cz = 5.4, cy = groundY(cx, cz), wood = T(P.mud[3]), woodD = T(P.mud[1]);
  K.box(2.6, 0.12, 1.4, wood, cx, cy + 0.62, cz, 0, 0.3, 0.16);
  for (const s of [-1, 1]) K.box(2.6, 0.4, 0.07, woodD, cx + s * 0.2, cy + 0.84, cz + s * 0.68, 0, 0.3, 0.16);
  K.geo(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 12).rotateX(Math.PI / 2), woodD, cx - 0.5, cy + 0.6, cz + 0.95, 0, 0.3, 0);
  K.geo(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 12), woodD, cx + 1.9, cy + 0.08, cz - 1.0, 0.1, 0, 0);
  for (const s of [-0.3, 0.3]) K.box(1.9, 0.08, 0.08, woodD, cx + 2.0, cy + 0.2, cz + 0.6 + s, 0, 0.3, -0.25);
  for (let i = 0; i < 5; i++) K.box(0.4, 0.34, 0.5, T(rng() > 0.5 ? P.mud[5] : P.mud[6]), cx - 0.7 + i * 0.36, cy + 0.9 + (i % 2) * 0.1, cz + rng.range(-0.3, 0.3), 0, rng() * 0.6, 0.16);
  K.geo(new THREE.TorusGeometry(0.42, 0.09, 5, 10).rotateX(Math.PI / 2), T(P.sky[1]), 4.6, groundY(4.6, 6.4) + 0.12, 6.4);
  // shell-stripped stumps and a few standing shrubs out in the field itself
  for (const [x, z] of [[-11.2, -5.4], [1.6, 1.3], [15.4, 2.8], [-2.6, 6.9], [11.4, 6.2]]) {
    const y = groundY(x, z), h = rng.range(0.5, 1.1);
    K.cyl(0.16, 0.26, h, 6, T(P.mud[1]), x, y + h / 2, z, rng.range(-0.1, 0.1), 0, 0);
    K.cyl(0.02, 0.14, 0.4, 4, T(P.mud[2]), x + 0.04, y + h + 0.15, z, 0, 0, 0.3);
  }
  if (snow) {
    // snow lies on whatever is flat: wall tops, the wreck's ground, the bank
    for (let x = -1.2; x < 22; x += 0.9) if (!((x > 4.2 && x < 7.8) || (x > 13.7 && x < 15.8))) K.box(0.9, 0.1, 0.62, T(P.sky[6]), x, groundY(x, -7.5) + 1.4, -7.5);
    for (let z = WALL.z0; z < WALL.z1 - 1; z += 0.8) K.box(0.62, 0.1, 0.8, T(P.sky[6]), WALL.x, groundY(WALL.x, z) + 1.3, z + 0.5);
  }
}

export function ww2(options = []) {
  // a hidden debug address, #ww2-halt (and -hold, -protect, -noinput, -restart): the combat module's test host
  if (options[0] === 'halt') return haltTest(options.slice(1));
  // options come from the page address: look name, lines of resolution, detail level (ww2-bocage-480-hi)
  const lookName = WW2_LOOKS[options[0]] ? options[0] : 'bocage';
  const LOOK = WW2_LOOKS[lookName];
  const lines = LINES.includes(+options[1]) ? +options[1] : 480;
  const HI = options[2] !== 'base';
  P = LOOK.ramps;
  // changing any of the three rebuilds the scene: the address changes and the page reloads into it
  const reopen = (look, res, hi) => { location.hash = `ww2-${look}-${res}-${hi ? 'hi' : 'base'}`; };
  const lookNames = Object.keys(WW2_LOOKS);
  hud.title('Dawn field · cover', 'tap marked cover to dash to it · move between bursts · hold beside him to dig in');
  hud.theme({ a1: css(P.fire[2]), a2: css(P.sky[4]), ui: css(P.sky[6]), uiline: css(P.sky[3]), paper: '#e9e2cf' });

  const app = createApp({
    name: 'ww2',
    seed: 1944,
    palette: flat(P),
    lines,
    viewHeight: (aspect) => (aspect < 1 ? 23 : 21),
    target: new THREE.Vector3(-10, 1, 0),
    // No fog. Nothing on the field is tinted by distance in any look or at any turn of the camera; the edges of the
    // level are hidden by the forest alone, and what shows between far crowns is the dark of the wood.
    background: P.olive[0],
    look: LOOK.grade,
  });
  const { scene, T, G, rng } = app;

  // ---------- light: flat cold sky, a low pale sun from the left so the faces toward the camera get one lit side ----------
  const sky = new THREE.HemisphereLight(LOOK.hemi[0], LOOK.hemi[1], LOOK.hemi[2]);
  scene.add(sky);
  const sun = new THREE.DirectionalLight(LOOK.sun[0], LOOK.sun[1]);
  sun.position.set(...LOOK.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(HI ? 4096 : 2048, HI ? 4096 : 2048);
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
    // two smaller holes behind the first one: where the rest of the section starts
    { x: -15.0, z: 1.7, rx: 1.15, rz: 1.0, depth: 1.0 },
    { x: -14.7, z: -3.5, rx: 1.15, rz: 1.0, depth: 1.0 },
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
    let tone = patches(x * 0.16, z * 0.2) > LOOK.grass ? 1 : 0;
    if (HI) {
      // dry grass at the edges of the green, and a farm track with two wheel ruts running across the near side of the field
      if (tone === 1 && patches(x * 0.5 + 40, z * 0.5) > 0.62) tone = 7;
      const track = z - (4.9 + Math.sin(x * 0.11) * 1.6 + x * 0.06);
      if (Math.abs(track) < 1.5 && x > -30) {
        tone = 0;
        const rut = Math.min(Math.abs(track - 0.7), Math.abs(track + 0.7));
        if (rut < 0.26) { y -= 0.09 * (1 - rut / 0.26); tone = 6; }
      }
    }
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
  const TONES = LOOK.tones;
  const fleck = valueNoise(3);
  const field = heightField(scene, {
    width: 116,
    depth: 84,
    cell: HI ? 0.24 : 0.3,
    height: groundY,
    color: (x, z) => TONES[terrain(x, z).tone][fleck(x * 1.3, z * 1.3) > 0.56 ? 1 : 0],
    material: T(0xffffff, { vertexColors: true, map: HI && !LOOK.flatGround ? groundDetail(rng) : null }),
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
    if (i % 4 === 1 && !HI) K.box(1.5, 0.9, 1.3, T(P.olive[1]), x + 0.4, y0 + h * 0.75, z + 0.2, 0, 0.4, 0.1);
  }
  // hedgerow on the left half of the far edge, broken stone wall on the right half
  for (let x = -24; x < -3; x += 1.5) {
    if (x > -15 && x < -12.5) continue;
    const hh = rng.range(1.0, 1.7);
    if (!HI) K.box(1.7, hh, 1.2, T(rng() > 0.5 ? P.olive[1] : P.olive[2]), x, groundY(x, -7.6) + hh / 2 - 0.1, -7.6 + rng.range(-0.2, 0.2), 0, rng.range(-0.2, 0.2), 0);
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
  const fireK = LOOK.fireK || 1;
  const fireLight = new THREE.PointLight(P.fire[3], 14 * fireK, 9, 1.6);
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
    fireLight.intensity = (on ? 14 : 8) * fireK;
    firePool.visible = on;
    for (let i = 0; i < smoke.length; i++) {
      // each puff restarts every 6 steps; time is quantised so the column moves in jumps
      const life = ((Math.floor(t * 4) + i * 4) % 24) / 24;
      const size = 0.9 - life * 0.5;
      smoke[i].scale.setScalar(size);
      smoke[i].position.set(WRECK.x + 0.2 - life * 2.6 + Math.sin(i * 2.1) * 0.3, 2.3 + life * 6.5, WRECK.z + Math.cos(i * 1.7) * 0.3);
    }
  });

  if (HI) dressField({ K, T, G, rng, groundY, terrain, pits, craters, WALL, FX, FZ, LOOK });
  // the field is a clearing: forest on every side, so no turn of the camera ever finds the end of the ground
  ringForest({ scene, K, T, rng, groundY, LOOK, keepClear: [{ x: FX, z: FZ, r: 8.5 }] });

  // the machine-gun nest, far right: sandbags and a flash. Usually off-screen; the tracers are what the player reads.
  for (let i = 0; i < 5; i++) K.box(0.4, 0.3, 0.8, T(P.mud[5]), GUN.x - 0.9, groundY(GUN.x, GUN.z) + 0.15 + (i % 2) * 0.3, GUN.z - 1.4 + i * 0.7, 0, 0.1, 0);
  K.flush();

  // ---------- the fight ----------
  // Everything below is this field's fight written as data and handed to the combat module (combat/index.js), which runs
  // it: the collision world, cover and its slots, the riflemen, the machine gun, the squad, the player's controls, bullets
  // and their effects. This file is only the host: the scenery above, the men, the HUD, the captions and the buttons.

  // ---- more cover on the enemy side of the field (scenery; its footprints are cover and blockers below) ----
  const KC = batcher(scene);
  const bagWall = (x, z, len) => {
    const y = groundY(x, z);
    for (let r = 0; r < 3; r++) {
      const n = Math.round(len / 0.7) - (r % 2);
      for (let i = 0; i < n; i++) KC.box(0.5, 0.3, 0.66, T(rng() > 0.4 ? P.mud[6] : P.mud[5]), x + rng.range(-0.04, 0.04), y + 0.15 + r * 0.3, z - ((n - 1) * 0.7) / 2 + i * 0.7, 0, rng.range(-0.1, 0.1), 0);
    }
    return { kind: 'bags', tall: false, fp: { minX: x - 0.3, maxX: x + 0.3, minZ: z - len / 2, maxZ: z + len / 2 }, h: 0.95 };
  };
  const logPile = (x, z, len) => {
    const y = groundY(x, z);
    for (const [dx, dy] of [[-0.28, 0.2], [0.28, 0.2], [0, 0.58], [-0.3, 0.6], [0.26, 0.62]].slice(0, 4)) {
      KC.cyl(0.2, 0.22, len + rng.range(-0.3, 0.1), 7, T(rng() > 0.5 ? P.mud[2] : P.mud[3]), x + dx, y + dy, z + rng.range(-0.1, 0.1), Math.PI / 2, 0, 0);
    }
    return { kind: 'logs', tall: false, fp: { minX: x - 0.5, maxX: x + 0.5, minZ: z - len / 2, maxZ: z + len / 2 }, h: 0.85 };
  };
  const chimney = (x, z) => {
    const y = groundY(x, z);
    KC.box(1.3, 2.3, 1.3, T(P.sky[2]), x, y + 1.15, z);
    KC.box(1.5, 0.3, 1.5, T(P.sky[3]), x, y + 0.15, z);
    KC.box(0.5, 0.5, 0.6, T(P.sky[1]), x + 0.5, y + 2.4, z - 0.3, 0, 0.3, 0.2);
    KC.box(2.2, 0.5, 0.5, T(P.sky[2]), x + 1.6, y + 0.25, z + 0.3, 0, 0.1, 0);
    return { kind: 'ruin', tall: true, fp: { minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.65, maxZ: z + 0.65 }, h: 2.3 };
  };
  const extraCover = [bagWall(14.3, 3.4, 2.8), logPile(16.0, -1.4, 2.6), bagWall(18.6, 1.4, 2.8), chimney(17.2, -4.9), logPile(11.6, 5.3, 2.4)];
  // the machine-gun nest: a breastwork a man cannot be hit over from the front. It stops short on the south side: that is the flank.
  const NEST = { x0: GUN.x - 1.15, x1: GUN.x - 0.65, z0: GUN.z - 1.7, z1: GUN.z + 0.9, h: 1.85 };
  for (let r = 0; r < 7; r++) {
    for (let z = NEST.z0 + 0.3 + (r % 2) * 0.3; z < NEST.z1; z += 0.66) KC.box(0.5, 0.29, 0.64, T(rng() > 0.4 ? P.mud[6] : P.mud[5]), GUN.x - 0.9 + rng.range(-0.04, 0.04), groundY(GUN.x - 0.9, z) + 0.15 + r * 0.28, z, 0, rng.range(-0.1, 0.1), 0);
  }
  KC.flush();

  // ---- boxes that stop rounds: the field wall (its last metre is a single course), the wreck, the sandbags on the enemy
  // lip of the four dug foxholes (a man steps over those), the nest, and the cover built above ----
  const box = (x0, x1, z0, z1, h, extra = {}) => ({ x0, x1, z0, z1, h, ...extra });
  const blockers = [
    box(WALL.x - 0.32, WALL.x + 0.32, WALL.z0, WALL.z1 - 0.9, 1.1),
    box(WALL.x - 0.32, WALL.x + 0.32, WALL.z1 - 0.9, WALL.z1 + 0.2, 0.4),
    box(WRECK.x - 2.1, WRECK.x + 2.2, WRECK.z - 1.2, WRECK.z + 0.8, 1.55),
    ...pits.slice(0, 4).map((p) => box(p.x + p.rx + 0.25, p.x + p.rx + 0.6, p.z - 1.05, p.z + 1.05, 0.46, { solid: false })),
    box(NEST.x0, NEST.x1, NEST.z0, NEST.z1, NEST.h),
    ...extraCover.map((c) => box(c.fp.minX, c.fp.maxX, c.fp.minZ, c.fp.maxZ, c.h)),
  ];

  // ---- cover. The numbers in the comments are indexes: enemies, the squad and the headless check refer to cover by them ----
  const hole = (x, z, extra = {}) => ({ kind: 'hole', ground: true, x, z, ...extra });
  const crater = (x, z, extra = {}) => ({ kind: 'crater', ground: true, x, z, ...extra });
  const covers = [
    // 0-3: the four dug foxholes; the first is where he starts
    ...pits.slice(0, 4).map((p, i) => hole(p.x + 0.3, p.z - 0.2, i === 0 ? { noEnemy: true } : {})),
    // 4, 5: craters
    crater(craters[0].x + 0.5, craters[0].z),
    crater(craters[1].x + 0.5, craters[1].z),
    // 6: the low field wall; 7: the wreck (tall)
    { kind: 'wall', tall: false, block: false, fp: { minX: WALL.x - 0.32, maxX: WALL.x + 0.32, minZ: WALL.z0, maxZ: WALL.z1 - 0.9 } },
    { kind: 'wreck', tall: true, block: false, fp: { minX: WRECK.x - 2.1, maxX: WRECK.x + 2.2, minZ: WRECK.z - 1.2, maxZ: WRECK.z + 0.8 } },
    // 8: the crater with the wounded man in it
    crater(craters[2].x - 0.3, craters[2].z + 0.5, { goal: true, noEnemy: true }),
    // 9: a crater beyond the play area: only the riflemen can use it
    crater(craters[5].x - 0.2, craters[5].z),
    // 10-14: bag wall, log pile, bag wall, ruined chimney, log pile
    ...extraCover.map((c) => ({ kind: c.kind, tall: c.tall, block: false, fp: c.fp })),
    // 15, 16: the squad's two holes
    hole(pits[4].x + 0.15, pits[4].z, { noEnemy: true }),
    hole(pits[5].x + 0.15, pits[5].z, { noEnemy: true }),
  ];

  // ---------- the wounded man in the far crater ----------
  const ctx = makeCtx(scene);
  // pale khaki jackets over olive: light enough to stand off grass, mud and snow alike
  const uniform = { skin: T(P.skin[1]), top: T(P.mud[7]), pants: T(P.olive[3]), boot: T(P.mud[0]), glove: T(P.skin[0]) };
  const fieldGrey = { skin: T(P.skin[1]), top: T(P.sky[3]), pants: T(P.sky[2]), boot: T(P.mud[0]), glove: T(P.skin[0]) };
  const BUILD = { head: 1.25, limb: 1.3, sh: 0.23, chest: 0.21, waist: 0.175, hip: 0.18, depth: 0.74 };
  const helmet = (model, hex = P.olive[3], brimHex = P.olive[1]) => {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), T(hex));
    dome.position.y = 0.02;
    dome.castShadow = true;
    model.head.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.03, 10), T(brimHex));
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

  // ---------- the men: the level owns them and lends them to the fight ----------
  const newRifle = () => rifle(makeCtx(new THREE.Group()), { gun: T(P.mud[2]), gun2: T(P.sky[0]) }, { suppressor: false, light: false });
  const man = (mats, speed) => character(app, { x: 0, z: 0, yaw: FACE_GUN, scale: 1.2, build: BUILD, mats, gun: newRifle(), stance: 'kneel', gait: 'run', speed });
  const sol = man(uniform, 5.0);
  helmet(sol.model);
  // olive haversack and webbing over the pale jacket
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.16), T(P.olive[2]));
  pack.position.set(0, 0.34, -0.17);
  pack.castShadow = true;
  sol.model.spine.add(pack);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.07, 0.3), T(P.olive[1]));
  belt.position.set(0, 0.07, 0);
  sol.model.spine.add(belt);
  // one squadmate carries the radio (a dark pack and a tall aerial), the other has a netted helmet and a bandolier
  const radio = man(uniform, 4.7);
  helmet(radio.model);
  const set = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.2), T(P.olive[1]));
  set.position.set(0, 0.36, -0.2);
  set.castShadow = true;
  radio.model.spine.add(set);
  const aerial = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.0, 0.035), T(P.sky[0]));
  aerial.position.set(0.12, 1.0, -0.2);
  radio.model.spine.add(aerial);
  const vance = man(uniform, 4.7);
  helmet(vance.model, P.mud[6], P.mud[4]);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.34), T(P.mud[4]));
  band.position.set(0, 0.3, 0);
  band.rotation.z = 0.7;
  vance.model.spine.add(band);
  // riflemen and the gunner: field-grey, dark helmets, no insignia
  const makeEnemy = (kind, x, z) => {
    const ch = character(app, { x, z, yaw: -FACE_GUN, scale: 1.2, build: BUILD, mats: fieldGrey, gun: newRifle(), stance: 'kneel', gait: 'run', speed: 4.3 });
    helmet(ch.model, P.sky[1], P.sky[1]);
    return ch;
  };

  // ---------- sound, captions, HUD: the host's, fed by the fight ----------
  // The corner buttons do not start the sound (relabelling one mid-click loses the click); any other gesture does.
  let fight = null;
  const snd = createWw2Sound({ app, player: () => sol, muffled: () => (fight ? fight.muffled() : 0) });
  // the strip hangs under the speaker, or above him when he is aiming down the screen, so it is never across his line of fire
  const say = caption(app, (out) => sol.headPos(out), { compact: true, avoid: () => (fight ? fight.aimScreen() : null) });
  // a squadmate's line: tagged with his name in his colour, and hung under him
  const voice = (A) => ({ who: A.name, color: A.color, anchor: (out) => A.ch.headPos(out) });
  const hpMeter = hud.meter('health', 10);
  const meter = hud.meter('pinned', 10);
  const roundsTag = hud.tag('');
  const rateTag = hud.tag('');
  const hostTag = hud.tag('');
  const gunTag = hud.tag('gun: quiet');
  const noteTag = hud.tag('');
  hud.title('Field · cover and fire', 'tap ground or cover to move · touch and hold to fire that way · the gun owns the north side: go round by the south and take it');

  // ---------- the fight itself ----------
  // The gun's beaten zone is the northern and middle part of the field; south of LANE_Z only the riflemen reach.
  const LANE_Z = 0.6;
  const NEST_AT = { x: GUN.x - 2.4, z: GUN.z };
  fight = createFight(app, {
    heightAt: groundY,
    bounds: BOUNDS,
    enemyBounds: { x0: -15, x1: 21.4, z0: -6.2, z1: 6.6 },
    worldArea: { x0: -26, x1: 28, z0: -12, z1: 12 },
    axis: { x: 1, z: 0 },
    blockers,
    covers,
    player: { ch: sol, start: 0 },
    squad: [
      { ch: radio, name: 'Radio', color: css(P.sky[5]), start: 15 },
      { ch: vance, name: 'Vance', color: css(P.olive[4]), start: 16 },
    ],
    makeEnemy,
    // six riflemen hold the eastern cover to begin with
    enemies: [{ cover: 10 }, { cover: 11 }, { cover: 12 }, { cover: 13 }, { cover: 9 }, { cover: 14 }],
    guns: [{ at: { x: GUN.x - 0.1, z: GUN.z }, muzzle: { x: GUN.x - 1.5, y: groundY(GUN.x - 1.5, GUN.z) + GUN.y, z: GUN.z }, lane: { x0: -16, x1: 21, z0: -7, z1: LANE_Z }, over: 0.6 }],
    // more come up from the road as the line is thinned, and a last few when the gun goes quiet: the fight has three parts
    waves: [
      { when: { remaining: 3 }, from: [[20.6, -1.0], [20.8, 3.2], [20.4, 5.8]], line: 'wave' },
      { when: { gunsSilenced: true }, from: [[20.9, 0.6], [20.7, 4.4], [20.5, -2.2]], line: 'wave2' },
    ],
    objectives: [{ type: 'silence' }, { type: 'reach', x: NEST_AT.x, z: NEST_AT.z, r: 3.2, orClear: true }],
    weapons: PLAYER_WEAPONS,
    // he starts with the Thompson (the owner's choice)
    weapon: 'thompson',
    onDown: 'restart',
    dig: (x, z) => {
      pits.push({ x: x - 0.2, z: z + 0.1, rx: 1.0, rz: 0.85, depth: 0.5 });
      field.rebuild();
    },
    sound: snd,
    feel: 0.5,
    colors: {
      tracerPlayer: P.fire[4], tracerEnemy: P.fire[3], flash: P.fire[4], flashLight: P.fire[3],
      dirt: [P.mud[6], P.mud[5]], chip: [P.sky[5], P.sky[4]], warn: P.fire[2], pale: P.sky[6], squad: P.sky[5], hot: P.fire[3],
    },
    lines: {
      pinned: 'No. Not through that. Back, and round by the south.',
      gunSilenced: 'The gun has stopped. Now go and stand where it was.',
      wave: 'More of them, coming up from the road.',
      wave2: 'They are coming back for the gun. Hold what we have.',
    },
    bark: ({ key, text, who, once }) => (once ? say.once(key, text, who ? voice(who) : null) : say.say(text, who ? voice(who) : null)),
    // tuned for the Thompson and the BAR: see docs/COMBAT_MODULE.md, "Tuning"
    tuning: { enemyHp: 120, enemyDamage: 12, squadDamage: 9 },
  });
  const S = fight.S;
  app.state = S;
  const PL = fight.player;
  const allies = fight.squad;
  S.snd = snd;
  S.renderSoundDemo = renderWw2Demo;
  S.renderWeapons = (lofi) => renderWw2Weapons(lofi, PLAYER_WEAPONS);
  S.renderSingle = renderWw2Single;
  S.fight = fight;

  // ---- the camera (combat/camera.js): follow, lead, turn, zoom, feel, edge arrows ----
  // the view never centres far outside the walkable area, so the forest always fills the frame's edges
  const cam = createFightCamera(app, fight, { clamp: { x0: BOUNDS.x0 - 2, x1: BOUNDS.x1 + 4, z0: BOUNDS.z0 - 2, z1: BOUNDS.z1 + 2 }, arrowColor: css(P.fire[2]) });
  S.cam = cam.CAM;
  S.orbit = (o) => cam.orbit(o);
  const feel = fight.feel;
  /** Trigger one camera effect by name, for the headless check: near, hit, recoil, burst, thump, dip. */
  const kickDir = new THREE.Vector3();
  S.feelTest = (name) => {
    if (name === 'near') feel.kickAlong(app.camera, kickDir.set(-1, 0, 0.2), 0.22, { roll: 0.014, yaw: -0.012 });
    else if (name === 'hit') feel.kick({ right: 0.45, up: -0.3, roll: 0.035, yaw: -0.026, zoom: 0.02 });
    else if (name === 'recoil') feel.kickAlong(app.camera, kickDir.set(-1, 0, 0), 0.07, { zoom: -0.004 });
    else if (name === 'burst') for (let i = 0; i < 6; i++) feel.kick({ right: 0.05 * (i % 2 ? 1 : -1), up: 0.04, roll: 0.004 });
    else if (name === 'thump') feel.kick({ up: -0.4, roll: 0.03, zoom: 0.03 });
    else if (name === 'dip') feel.kick({ up: -0.16 });
  };
  /** For the headless check: one line from the player, then one from a squadmate. */
  S.sayTest = () => {
    say.say('Down. Breathe. Count the bursts.');
    say.say('Coming up on your left.', voice(allies[0]));
  };

  // ---- buttons. The ones he plays with stay on the bar; every setting is behind Options, so a phone keeps its field ----
  const panel = document.createElement('div');
  panel.id = 'options';
  panel.style.cssText = 'position:absolute;left:0;bottom:100%;margin-bottom:6px;display:none;flex-wrap:wrap;gap:6px;max-width:min(560px,94vw);padding:8px;background:rgba(10,12,16,.82);outline:1px solid rgba(233,226,207,.35);pointer-events:auto';
  const ui = document.getElementById('ui');
  ui.style.position = 'fixed';
  ui.appendChild(panel);
  const optionsButton = hud.button('Options', () => {
    const open = panel.style.display === 'none';
    panel.style.display = open ? 'flex' : 'none';
    optionsButton.classList.toggle('on', open);
  });
  // a settings button: made like any other, then moved into the panel
  const option = (label, onClick) => {
    const el = hud.button(label, onClick);
    panel.appendChild(el);
    return el;
  };
  option(`Look: ${LOOK.label}`, () => reopen(lookNames[(lookNames.indexOf(lookName) + 1) % lookNames.length], lines, HI));
  option(`Resolution: ${lines}`, () => reopen(lookName, LINES[(LINES.indexOf(lines) + 1) % LINES.length], HI));
  option(`Detail: ${HI ? 'high' : 'base'}`, () => reopen(lookName, lines, !HI));
  const FEELS = [['calm', 0.5], ['lively', 1], ['still', 0]];
  let feelI = 0;
  const feelButton = option(`Camera: ${FEELS[0][0]}`, () => {
    feelI = (feelI + 1) % FEELS.length;
    feel.strength = FEELS[feelI][1];
    feelButton.textContent = `Camera: ${FEELS[feelI][0]}`;
  });
  const orbitStyle = option('Orbit: smooth', () => {
    cam.CAM.orbitStepped = !cam.CAM.orbitStepped;
    orbitStyle.textContent = `Orbit: ${cam.CAM.orbitStepped ? 'stepped' : 'smooth'}`;
  });
  const soundLabel = () => { soundButton.textContent = `Sound: ${!snd.audio.usable ? 'unavailable' : snd.audio.running ? 'on' : snd.audio.enabled ? 'tap to start' : 'off'}`; };
  const soundButton = option('Sound: tap to start', () => {
    snd.audio.setEnabled(!(snd.audio.enabled && snd.audio.running));
    setTimeout(soundLabel, 300);
  });
  // how old the guns sound: the weapons are synthesised, then passed through a lo-fi bus whose amount this sets
  let gunFeelI = 0;
  const gunButton = option(`Guns: ${GUN_FEELS[0][0]}`, () => {
    gunFeelI = (gunFeelI + 1) % GUN_FEELS.length;
    snd.audio.setLofi(GUN_FEELS[gunFeelI][1]);
    gunButton.textContent = `Guns: ${GUN_FEELS[gunFeelI][0]}`;
  });
  snd.audio.attach({ ignore: (e) => !!(e.target && e.target.closest && e.target.closest('#ui')), onChange: soundLabel });
  // on the bar: the weapon (also keys 1, 2, 3), reload, dig in, turn, orbit
  const weaponButton = hud.button(`Weapon: ${fight.state.weapon.name}`, () => fight.setWeapon((PLAYER_WEAPONS.indexOf(S.weapon) + 1) % PLAYER_WEAPONS.length));
  fight.on('weapon', ({ weapon }) => {
    weaponButton.textContent = `Weapon: ${weapon.name}`;
  });
  hud.button('Reload', () => fight.reload());
  hud.button('Dig in', () => fight.dig());
  hud.button('Turn ◀', () => cam.turn(-1));
  hud.button('Turn ▶', () => cam.turn(1));
  hud.button('Orbit', () => cam.orbit());

  // ---- what the fight tells the host ----
  fight.on('note', (text) => {
    S.note = text;
    noteTag.set(text, !!text);
  });
  fight.on('gunSilenced', () => hud.hint('the gun is silent · take its position'));
  fight.on('won', (r) => {
    say.say('Position taken. Radio, tell them the field is ours.');
    if (!allies[0].down) say.say('Sending it now.', voice(allies[0]));
    hud.hint('position taken');
    hud.panel(`<b>Position taken</b><br>time ${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}<br>rounds fired ${r.shots} · hits ${r.hits}<br>times hit ${r.taken} · restarts ${r.restarts}<br>squad on their feet ${r.squadUp} of ${r.squad}<br><button id="again" style="margin-top:10px;pointer-events:auto;font:inherit;font-weight:bold;padding:8px 14px;min-height:40px">Restart</button>`);
    document.getElementById('again')?.addEventListener('click', () => location.reload());
  });

  // ---- one frame: the fight, then the camera, then the HUD ----
  const goal = fight.covers[8];
  app.onTick((t, dt) => {
    fight.update(dt);
    cam.update(dt);
    const s = fight.state;
    if (Math.hypot(sol.x - goal.x, sol.z - goal.z) < 7.5) say.once('sight', 'One of ours in that crater. Alive. He will keep.');
    hpMeter.set(s.hp);
    meter.set(s.pinned);
    roundsTag.set(s.reloading ? `${s.weapon.name} · reloading` : `${s.weapon.name} · ${s.ammo}/${s.weapon.mag}`, s.reloading || s.ammo <= Math.ceil(s.weapon.mag / 5));
    rateTag.set(s.weapon.rate);
    hostTag.set(`hostiles ${s.hostiles}`);
    const gun = fight.guns[0];
    gunTag.set(gun.dead ? 'gun: silent' : gun.firing ? 'gun: firing' : gun.suppress > 0.6 ? 'gun: heads down' : 'gun: quiet', gun.firing);
  });
  return app;
}
