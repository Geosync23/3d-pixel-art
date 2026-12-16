// WW2 vignette: a small combat module. A three-man section crosses a field under a machine gun and takes its position.
// Mechanics, merged from the Dropship prototype (see firefight.js) with free movement:
//   tap the ground      run there and take a knee          tap cover      run to its best slot (hidden from most threats)
//   touch and hold      fire along that bearing             tap a hostile  two aimed rounds
// Elevation is automatic: the finger gives bearing and distance, and the rifle is laid on the part of a hostile near that
// line that can actually be seen from a firing position that clears the shooter's own cover.
// Foxholes and craters are real holes in a height-field ground, so a man in one is physically below ground level.
import * as THREE from 'three';
import { createWorld } from './ballistics.js';
import { makeSlots, bestSlot, findFirePos, visiblePart, fighter, fighterTick, createFirefight, STAND_H } from './firefight.js';
import { rifle, makeCtx, human } from '../model-kit.js';
import { createApp, batcher, heightField, groundGlow, pointerInput, character, caption, hud, blink, valueNoise, css } from './kit.js';
import { WW2, WW2_LOOKS, flat } from './palettes.js';
import { createCameraFeel } from './camera-feel.js';
import { createReticle } from './ww2-reticle.js';
import { createWw2Sound, renderWw2Demo, renderWw2Weapons, renderWw2Single, GUN_FEELS } from './ww2-sound.js';
import { PLAYER_WEAPONS, OTHER_WEAPONS } from './ww2-weapons.js';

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
  // options come from the page address: look name, lines of resolution, detail level (ww2-bocage-480-hi)
  const lookName = WW2_LOOKS[options[0]] ? options[0] : 'bocage';
  const LOOK = WW2_LOOKS[lookName];
  const lines = LINES.includes(+options[1]) ? +options[1] : 480;
  const HI = options[2] !== 'base';
  P = LOOK.ramps;
  // changing any of the three rebuilds the scene: the address changes and the page reloads into it
  const reopen = (look, res, hi) => { location.hash = `ww2-${look}-${res}-${hi ? 'hi' : 'base'}`; };
  const lookNames = Object.keys(WW2_LOOKS);
  hud.button(`Look: ${LOOK.label}`, () => reopen(lookNames[(lookNames.indexOf(lookName) + 1) % lookNames.length], lines, HI));
  hud.button(`Resolution: ${lines}`, () => reopen(lookName, LINES[(LINES.indexOf(lines) + 1) % LINES.length], HI));
  hud.button(`Detail: ${HI ? 'high' : 'base'}`, () => reopen(lookName, lines, !HI));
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
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), G(P.fire[4], 1.6));
  flash.position.set(GUN.x - 1.3, GUN.y, GUN.z);
  flash.visible = false;
  scene.add(flash);
  const flashLight = new THREE.PointLight(P.fire[3], 0, 12, 1.5);
  flashLight.position.copy(flash.position);
  scene.add(flashLight);

  // ---------- cover spots ----------
  // Everything below this line is the firefight: the collision world, cover and its slots, the soldier, the riflemen,
  // the machine gun, bullets and their effects. The rules are Dropship's (see firefight.js); only the wiring is here.

  // ---- the collision world: ground you can be below, and boxes that stop rounds ----
  const world = createWorld({ ground: groundY, area: { x0: -26, x1: 28, z0: -12, z1: 12 }, cell: 0.25 });
  const blockOn = (x0, x1, z0, z1, h, extra = {}) => world.addBlock({ x0, x1, z0, z1, y1: groundY((x0 + x1) / 2, (z0 + z1) / 2) + h, ...extra });
  // the field wall (its last metre is a single course of stone) and the wreck
  blockOn(WALL.x - 0.32, WALL.x + 0.32, WALL.z0, WALL.z1 - 0.9, 1.1);
  blockOn(WALL.x - 0.32, WALL.x + 0.32, WALL.z1 - 0.9, WALL.z1 + 0.2, 0.4);
  blockOn(WRECK.x - 2.1, WRECK.x + 2.2, WRECK.z - 1.2, WRECK.z + 0.8, 1.55);
  // sandbags on the enemy lip of each of the four dug foxholes: they stop rounds, but a man steps over them
  for (const p of pits.slice(0, 4)) blockOn(p.x + p.rx + 0.25, p.x + p.rx + 0.6, p.z - 1.05, p.z + 1.05, 0.46, { solid: false });
  // the machine-gun nest
  // the machine-gun nest: a breastwork a man cannot be hit over from the front. It stops short on the south side: that is the flank.
  const NEST = { x0: GUN.x - 1.15, x1: GUN.x - 0.65, z0: GUN.z - 1.7, z1: GUN.z + 0.9, h: 1.85 };
  blockOn(NEST.x0, NEST.x1, NEST.z0, NEST.z1, NEST.h);

  // ---- more cover on the enemy side of the field, built here because the riflemen need it ----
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
  // the breastwork of the nest itself, built up to the height its block stops rounds at
  for (let r = 0; r < 7; r++) {
    for (let z = NEST.z0 + 0.3 + (r % 2) * 0.3; z < NEST.z1; z += 0.66) KC.box(0.5, 0.29, 0.64, T(rng() > 0.4 ? P.mud[6] : P.mud[5]), GUN.x - 0.9 + rng.range(-0.04, 0.04), groundY(GUN.x - 0.9, z) + 0.15 + r * 0.28, z, 0, rng.range(-0.1, 0.1), 0);
  }
  KC.flush();
  for (const c of extraCover) blockOn(c.fp.minX, c.fp.maxX, c.fp.minZ, c.fp.maxZ, c.h);

  // ---- where people may stand ----
  const inBounds = (x, z) => x >= BOUNDS.x0 && x <= BOUNDS.x1 && z >= BOUNDS.z0 && z <= BOUNDS.z1;
  const blocked = (x, z) => !inBounds(x, z) || world.blocked(x, z);
  const ENEMY_AREA = { x0: -15, x1: 21.4, z0: -6.2, z1: 6.6 };
  const enemyWalkable = (x, z) => x >= ENEMY_AREA.x0 && x <= ENEMY_AREA.x1 && z >= ENEMY_AREA.z0 && z <= ENEMY_AREA.z1 && !world.blocked(x, z);

  // ---- cover and its slots ----
  // kind: hole, crater, scrape (protection is the ground itself), wall, wreck, bags, logs, ruin (boxes with slots round them)
  const covers = [];
  const slots = [];
  const addCover = (cover) => {
    cover.y = groundY(cover.x, cover.z);
    makeSlots(cover, (x, z) => enemyWalkable(x, z) || inBounds(x, z));
    for (const s of cover.slots) slots.push(s);
    // a small diamond floats above cover he could reach in one bound; it blinks slowly, in steps
    cover.marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), G(cover.goal ? P.fire[3] : P.sky[6], cover.goal ? 1.5 : 1.2));
    if (cover.goal) cover.marker.scale.setScalar(1.4);
    cover.marker.position.set(cover.x, Math.max(0, cover.y) + (cover.tall ? 3.1 : 2.5), cover.z);
    cover.marker.visible = false;
    scene.add(cover.marker);
    covers.push(cover);
    return cover;
  };
  const groundCover = (kind, x, z, extra = {}) => addCover({ kind, ground: true, tall: false, x, z, ...extra });
  const boxCover = (kind, fp, tall) => addCover({ kind, ground: false, tall, fp, x: (fp.minX + fp.maxX) / 2, z: (fp.minZ + fp.maxZ) / 2 });
  for (const p of pits.slice(0, 4)) groundCover('hole', p.x + 0.3, p.z - 0.2);
  groundCover('crater', craters[0].x + 0.5, craters[0].z);
  groundCover('crater', craters[1].x + 0.5, craters[1].z);
  boxCover('wall', { minX: WALL.x - 0.32, maxX: WALL.x + 0.32, minZ: WALL.z0, maxZ: WALL.z1 - 0.9 }, false);
  boxCover('wreck', { minX: WRECK.x - 2.1, maxX: WRECK.x + 2.2, minZ: WRECK.z - 1.2, maxZ: WRECK.z + 0.8 }, true);
  const goalCover = groundCover('crater', craters[2].x - 0.3, craters[2].z + 0.5, { goal: true, noEnemy: true });
  // a crater beyond the play area: only the riflemen can use it
  groundCover('crater', craters[5].x - 0.2, craters[5].z);
  for (const c of extraCover) boxCover(c.kind, c.fp, c.tall);
  const start = covers[0];
  start.noEnemy = true;
  // the squad's two holes (added last, so the cover numbering above stays as it was)
  const buddyHoles = [groundCover('hole', pits[4].x + 0.15, pits[4].z, { noEnemy: true }), groundCover('hole', pits[5].x + 0.15, pits[5].z, { noEnemy: true })];

  // ---------- the wounded man in the far crater: the goal ----------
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

  // ---------- the soldier ----------
  const newRifle = () => rifle(makeCtx(new THREE.Group()), { gun: T(P.mud[2]), gun2: T(P.sky[0]) }, { suppressor: false, light: false });
  const startSlot = start.slots[0];
  const sol = character(app, {
    x: startSlot.pos.x,
    z: startSlot.pos.z,
    yaw: FACE_GUN,
    scale: 1.2,
    build: BUILD,
    mats: uniform,
    gun: newRifle(),
    stance: 'kneel',
    gait: 'run',
    speed: 5.0,
  });
  helmet(sol.model);
  // pale haversack and webbing: his high-contrast feature against the mud
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.16), T(P.olive[2]));
  pack.position.set(0, 0.34, -0.17);
  pack.castShadow = true;
  sol.model.spine.add(pack);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.07, 0.3), T(P.olive[1]));
  belt.position.set(0, 0.07, 0);
  sol.model.spine.add(belt);
  sol.blocked = blocked;
  sol.faceYaw = FACE_GUN;

  // ---------- state ----------
  // The weapon in his hands: one of PLAYER_WEAPONS (ww2-weapons.js), changed from the Weapon button or keys 1, 2, 3.
  // RIFLE reads through to it, so the code written when there was only a rifle follows whichever is selected.
  // He starts with the Thompson (the owner's choice); restart keeps whatever is in his hands.
  let ARM = PLAYER_WEAPONS.find((w) => w.key === 'thompson') || PLAYER_WEAPONS[0];
  const SHOW_AIM = false;
  const RIFLE = {
    get mag() { return ARM.mag; },
    get reload() { return ARM.reload; },
    get dmg() { return ARM.damage; },
    get cadence() { return 60 / ARM.rpm; },
  };
  const PL = {
    hp: 100,
    ammo: RIFLE.mag,
    reloadT: 0,
    // the slot he is heading for or sitting in; inCover once he has arrived
    slot: startSlot,
    inCover: true,
    lastSlot: startSlot,
    // trigger: a held finger, or a short burst from a tap
    fireHeld: false,
    burstLeft: 0,
    finger: null,
    target: null,
    aim: new THREE.Vector3(),
    // where the finger points, lifted to chest height: used when no hostile is near the line
    fingerAim: new THREE.Vector3(),
    hasAim: false,
    fireCd: 0,
    heat: 0,
    // peeking = up at a firing position; peekOK = that position has a clean line
    peeking: false,
    peekOK: false,
    peek: { ok: false, ox: 0, oz: 0, h: 0, lift: 0 },
    peekT: 0,
    peekHold: 0,
    lastAim: new THREE.Vector3(),
    sinceHit: 10,
    sameSlotT: 0,
    shotT: -99,
    dead: false,
    // pinned in cover: head down, no firing until it eases
    pinnedDown: false,
    get x() { return sol.x; },
    get z() { return sol.z; },
    chest: (out) => sol.chest(out),
    head: (out) => sol.head(out),
  };
  startSlot.occupant = PL;
  fighter(sol, { world, groundY, team: 'player', owner: PL });
  sol.place(startSlot.pos.x, startSlot.pos.z);

  const S = {
    // 0..1; at 1 in the open he is driven back, in cover he cannot get his head up
    pinned: 0,
    // 'free' | 'driven' (running back, input ignored) | 'down' (hit; fading to a restart)
    mode: 'free',
    burst: false,
    nearMisses: 0,
    done: false,
    stats: { t0: -1, shots: 0, hits: 0, taken: 0, restarts: 0 },
    covers,
    slots,
    world,
    soldier: sol,
    player: PL,
    note: '',
  };
  app.state = S;
  // the strip hangs under him, or above him when he is aiming down the screen, so it is never across his line of fire
  // camera feel (camera-feel.js): reactions to fire, a one-way orbit as he gets up the field, and stillness otherwise
  const FEELS = [['calm', 0.5], ['lively', 1], ['still', 0]];
  let feelI = 0;
  // the orbit totals 12 degrees at full strength from one end of the field to the other, so about 6 at the default
  const feel = createCameraFeel({ strength: FEELS[0][1], orbit: { yaw: THREE.MathUtils.degToRad(12) } });
  S.feel = feel;
  const feelButton = hud.button(`Camera: ${FEELS[0][0]}`, () => {
    feelI = (feelI + 1) % FEELS.length;
    feel.strength = FEELS[feelI][1];
    feelButton.textContent = `Camera: ${FEELS[feelI][0]}`;
  });
  /** Trigger one camera effect by name, for the headless check: near, hit, recoil, burst, thump, dip. */
  S.feelTest = (name) => {
    if (name === 'near') nearMiss(1, { x: sol.x + 20, z: sol.z - 4 });
    else if (name === 'hit') feel.kick({ right: 0.45, up: -0.3, roll: 0.035, yaw: -0.026, zoom: 0.02 });
    else if (name === 'recoil') feel.kickAlong(app.camera, kickDir.set(-1, 0, 0), 0.07, { zoom: -0.004 });
    else if (name === 'burst') for (let i = 0; i < 6; i++) feel.kick({ right: 0.05 * (i % 2 ? 1 : -1), up: 0.04, roll: 0.004 });
    else if (name === 'thump') feel.kick({ up: -0.4, roll: 0.03, zoom: 0.03 });
    else if (name === 'dip') feel.kick({ up: -0.16 });
  };
  const say = caption(app, (out) => sol.headPos(out), { compact: true, avoid: () => (S.aimShown ? app.toScreen(PL.aim.x, PL.aim.y, PL.aim.z) : null) });
  // a squadmate's line: tagged with his name in his colour, and hung under him
  const voice = (A) => ({ who: A.name, color: A.color, anchor: (out) => A.ch.headPos(out) });
  /** For the headless check: one line from the player, then one from a squadmate. */
  S.sayTest = () => {
    say.say('Down. Breathe. Count the bursts.');
    say.say('Coming up on your left.', voice(allies[0]));
  };
  const hpMeter = hud.meter('health', 10);
  const meter = hud.meter('pinned', 10);
  const roundsTag = hud.tag('M1 rifle · 8/8');
  const rateTag = hud.tag('semi · 8');
  const hostTag = hud.tag('hostiles 5');
  const gunTag = hud.tag('gun: quiet');
  const noteTag = hud.tag('');
  let noteT = 0;
  const note = (text, seconds = 1.4) => {
    S.note = text;
    noteT = seconds;
    noteTag.set(text, true);
  };
  hud.title('Field · cover and fire', 'tap ground or cover to move · touch and hold to fire that way · the gun owns the north side: go round by the south and take it');

  // ---------- sound (ww2-sound.js): synthesised weapons over a recorded field, started by the first tap ----------
  // The corner buttons do not start it (relabelling one mid-click loses the click); any other gesture does.
  const snd = createWw2Sound({
    app,
    player: () => sol,
    // head down in a hole, or pinned: the world goes dull
    muffled: () => Math.min(1, (PL.inCover && PL.slot && PL.slot.cover.ground && !PL.hasAim ? 0.5 : 0) + 0.45 * S.pinned),
  });
  S.snd = snd;
  S.renderSoundDemo = renderWw2Demo;
  S.renderWeapons = (lofi) => renderWw2Weapons(lofi, PLAYER_WEAPONS);
  S.renderSingle = renderWw2Single;
  S.weapons = PLAYER_WEAPONS;
  // simulation time of every round the player fires (the headless check measures the intervals)
  S.shotLog = [];
  const soundLabel = () => { soundButton.textContent = `Sound: ${!snd.audio.usable ? 'unavailable' : snd.audio.running ? 'on' : snd.audio.enabled ? 'tap to start' : 'off'}`; };
  const soundButton = hud.button('Sound: tap to start', () => {
    snd.audio.setEnabled(!(snd.audio.enabled && snd.audio.running));
    setTimeout(soundLabel, 300);
  });
  // how old the guns sound: the weapons are synthesised, then passed through a lo-fi bus whose amount this sets
  let gunFeelI = 0;
  const gunButton = hud.button(`Guns: ${GUN_FEELS[0][0]}`, () => {
    gunFeelI = (gunFeelI + 1) % GUN_FEELS.length;
    snd.audio.setLofi(GUN_FEELS[gunFeelI][1]);
    gunButton.textContent = `Guns: ${GUN_FEELS[gunFeelI][0]}`;
  });
  snd.audio.attach({ ignore: (e) => !!(e.target && e.target.closest && e.target.closest('#ui')), onChange: soundLabel });
  app.onTick((t, dt) => snd.tick(dt, t));

  // ---------- bullets you can see: tracers, muzzle flashes, dirt and chips ----------
  const tracerMat = { player: G(P.fire[4], 1.6), enemy: G(P.fire[3], 1.7) };
  const tracers = [];
  for (let i = 0; i < 20; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1), tracerMat.enemy);
    mesh.visible = false;
    scene.add(mesh);
    tracers.push({ mesh, from: new THREE.Vector3(), to: new THREE.Vector3(), age: 0, life: 0, live: false, hit: null });
  }
  const puffs = [];
  for (let i = 0; i < 14; i++) {
    const group = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const clod = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), T(j === 0 ? P.mud[6] : P.mud[5]));
      clod.position.set((j - 1) * 0.28, 0, (j % 2) * 0.2);
      group.add(clod);
    }
    const spark = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.3), G(P.fire[4], 1.5));
    group.add(spark);
    group.visible = false;
    scene.add(group);
    puffs.push({ group, spark, age: 0, live: false });
  }
  const dirt = [T(P.mud[6]), T(P.mud[5])];
  const chip = [T(P.sky[5]), T(P.sky[4])];
  const impact = (point, kind) => {
    const puff = puffs.find((q) => !q.live) || puffs[0];
    puff.live = true;
    puff.age = 0;
    puff.group.position.set(point.x, point.y, point.z);
    // dirt jumps from ground, pale chips from stone and steel
    for (let j = 0; j < 3; j++) puff.group.children[j].material = (kind === 'block' ? chip : dirt)[j === 0 ? 0 : 1];
    puff.group.visible = true;
  };
  // muzzle flashes: a few pooled glow blocks and ONE pooled light, shown for a single step
  const flashes = [];
  for (let i = 0; i < 4; i++) {
    // a star: three crossed bars, big enough to read at 230 lines
    const mesh = new THREE.Group();
    for (const [w, h, d] of [[0.62, 0.16, 0.16], [0.16, 0.62, 0.16], [0.16, 0.16, 0.62]]) mesh.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), G(P.fire[4], 1.7)));
    mesh.visible = false;
    scene.add(mesh);
    flashes.push({ mesh, t: 0 });
  }
  const muzzleLight = new THREE.PointLight(P.fire[3], 0, 9, 1.5);
  scene.add(muzzleLight);
  let muzzleT = 0;
  let flashI = 0;
  const fxApi = {
    tracer(from, to, team, hit, at) {
      // every round in the game passes here, so this is where it is heard: one sound a round, at the round's own time
      snd.shot(S.playerShot ? 'player' : S.gunShot ? 'gun' : team === 'player' ? 'squad' : 'rifleman', from, at, ARM.key);
      const tr = tracers.find((q) => !q.live) || tracers[0];
      tr.live = true;
      tr.age = 0;
      tr.from.copy(from);
      tr.to.set(to.x, to.y, to.z);
      const len = tr.from.distanceTo(tr.to);
      tr.life = Math.max(0.05, len / 95);
      tr.mesh.material = tracerMat[team] || tracerMat.enemy;
      tr.mesh.scale.z = Math.min(3.6, Math.max(0.8, len * 0.5));
      tr.mesh.position.copy(tr.from);
      tr.mesh.lookAt(tr.to);
      tr.hit = hit ? { x: hit.point.x, y: hit.point.y, z: hit.point.z, kind: hit.kind } : null;
    },
    muzzle(point) {
      const f = flashes[flashI++ % flashes.length];
      f.mesh.position.copy(point);
      f.mesh.visible = true;
      f.t = 0.07;
      muzzleLight.position.copy(point);
      muzzleLight.position.y += 0.3;
      muzzleT = 0.07;
    },
  };
  app.onTick((t, dt) => {
    for (const tr of tracers) {
      if (!tr.live) continue;
      tr.age += dt;
      const k = tr.age / tr.life;
      if (k >= 1) {
        tr.live = false;
        tr.mesh.visible = false;
        if (tr.hit && tr.hit.kind !== 'char') {
          impact(tr.hit, tr.hit.kind);
          snd.impact(tr.hit, tr.hit.kind);
        }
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
    for (const f of flashes) {
      if (f.t <= 0) continue;
      f.t -= dt;
      if (f.t <= 0) f.mesh.visible = false;
    }
    muzzleT -= dt;
    muzzleLight.intensity = muzzleT > 0 ? 16 : 0;
  });

  // ---------- the firefight: riflemen and their director ----------
  const exposed = () => !PL.inCover || (PL.peeking && PL.peekOK);
  // the gun's beaten zone is the northern and middle part of the field; south of this line only the riflemen reach
  const LANE_Z = 0.6;
  const inLane = () => sol.z < LANE_Z;
  const kickDir = new THREE.Vector3();
  const nearMiss = (weight = 1, from = null) => {
    S.nearMisses++;
    snd.nearMiss(from);
    if (S.mode !== 'free') return;
    // the camera is knocked the way the round was going, harder in the open and harder the more pinned he already is
    if (from) kickDir.set(sol.x - from.x, 0, sol.z - from.z);
    else kickDir.set(-1, 0, 0);
    const k = (exposed() ? 1 : 0.5) * (0.6 + 0.8 * S.pinned) * weight;
    const sign = rng() > 0.5 ? 1 : -1;
    feel.kickAlong(app.camera, kickDir, 0.22 * k, { roll: 0.014 * k * sign, yaw: 0.012 * k * -sign });
    S.pinned += (exposed() ? 0.16 : 0.06) * weight;
    say.once('near', exposed() ? 'Close. Too close. Move.' : 'That one was looking for me.');
  };
  const ff = createFirefight({
    world,
    rng,
    slots,
    player: PL,
    walkable: enemyWalkable,
    area: ENEMY_AREA,
    fx: fxApi,
    front: 1,
    onNearMiss: (from) => nearMiss(1, from),
    onAlert: (seen) => {
      snd.contact();
      say.once('alert', seen ? 'They have seen me.' : 'They heard that. They know roughly where.');
    },
    onEnemyHit: () => {
      if (S.playerShot) S.stats.hits++;
      note('hit', 0.6);
    },
    onEnemyDown: (e) => {
      if (e && e.ch) snd.down(e.ch);
      say.once('down', 'He dropped. I did not see his face.');
    },
  });
  S.ff = ff;
  const riflemen = [];
  const telegraphs = [];
  // five riflemen start settled on the far side of the field's eastern cover
  const eastSlot = (cover) => cover.slots.find((s) => !s.normal || s.normal.x < -0.5) || cover.slots[0];
  for (const cover of [covers[10], covers[11], covers[12], covers[13], covers[9]]) {
    const slot = eastSlot(cover);
    const ch = character(app, {
      x: slot.pos.x,
      z: slot.pos.z,
      yaw: -FACE_GUN,
      scale: 1.2,
      build: BUILD,
      mats: fieldGrey,
      gun: newRifle(),
      stance: 'kneel',
      gait: 'run',
      speed: 4.3,
    });
    helmet(ch.model, P.sky[1], P.sky[1]);
    ch.blocked = (x, z) => !enemyWalkable(x, z);
    fighter(ch, { world, groundY, team: 'enemy' });
    riflemen.push(ff.addEnemy(ch, slot));
    // the warning that he is up and about to fire: a small warm block over his head, blinking
    // (and a line from his rifle to where he is aiming, as Dropship does with a laser)
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), G(P.fire[2], 1.7));
    mark.visible = false;
    scene.add(mark);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1), G(P.fire[2], 1.6));
    line.visible = false;
    line.frustumCulled = false;
    scene.add(line);
    // heads down: a pale bar over a man who is suppressed
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.14), G(P.sky[6], 1.3));
    pin.visible = false;
    scene.add(pin);
    telegraphs.push({ mark, line, pin });
  }
  // three more come up from the road when the first line has been thinned: the fight has a second half
  const reserve = [];
  for (const [x, z] of [[20.6, -1.0], [20.8, 3.2], [20.4, 5.8]]) {
    const ch = character(app, { x, z, yaw: -FACE_GUN, scale: 1.2, build: BUILD, mats: fieldGrey, gun: newRifle(), stance: 'combat', gait: 'run', speed: 4.3 });
    helmet(ch.model, P.sky[1], P.sky[1]);
    ch.blocked = (px, pz) => !enemyWalkable(px, pz);
    fighter(ch, { world, groundY, team: 'enemy' });
    const e = ff.addEnemy(ch, { pos: { x, z }, normal: { x: -1, z: 0 }, cover: null, pseudo: true, occupant: null });
    // out of the fight, unseen and untouchable, until called
    e.dead = true;
    ch.root.visible = false;
    reserve.push(e);
    riflemen.push(e);
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), G(P.fire[2], 1.7));
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1), G(P.fire[2], 1.6));
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.14), G(P.sky[6], 1.3));
    for (const m of [mark, line, pin]) {
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
    }
    telegraphs.push({ mark, line, pin });
  }
  let reserveCalled = false;
  app.onTick(() => {
    if (reserveCalled || S.mode === 'won' || ff.enemies.filter((e) => !e.dead).length > 2) return;
    reserveCalled = true;
    for (const e of reserve) {
      e.dead = false;
      e.state = 'cover';
      e.ch.root.visible = true;
      e.pickSlot(true);
    }
    say.say('More of them, coming up from the road.', voice(allies[0]));
  });
  S.enemies = ff.enemies;

  // ---------- the machine gun: a crewed set piece that sweeps the field in bursts, and can be silenced ----------
  const gunnerCh = character(app, {
    x: GUN.x - 0.1,
    z: GUN.z,
    yaw: -FACE_GUN,
    scale: 1.2,
    build: BUILD,
    mats: fieldGrey,
    gun: newRifle(),
    stance: 'kneel',
  });
  helmet(gunnerCh.model, P.sky[1], P.sky[1]);
  const gunner = {
    ch: gunnerCh,
    hp: 100,
    dead: false,
    suppress: 0,
    takeHit(dmg, point, dir, head) {
      if (this.dead) return;
      this.hp -= dmg * (head ? 3 : 1);
      this.suppress = 1.6;
      if (S.playerShot) S.stats.hits++;
      note('hit', 0.6);
      if (this.hp > 0) return;
      this.dead = true;
      gunnerCh.down();
      snd.down(gunnerCh);
      snd.gunSilenced();
      say.say('The gun has stopped. Now go and stand where it was.');
      // one bigger thump for the moment the field changes
      feel.kick({ up: -0.4, roll: 0.03, zoom: 0.03 });
      hud.hint('the gun is silent · take its position');
    },
  };
  fighter(gunnerCh, { world, groundY, team: 'enemy', owner: gunner });
  ff.extras.push(gunner);
  S.gunner = gunner;
  const mg = { timer: 3.0, firing: false, left: 0, shot: 0, sweep: 0, dir: 1, span: 1 };
  S.mg = mg;
  const mgFrom = new THREE.Vector3(GUN.x - 1.5, groundY(GUN.x - 1.5, GUN.z) + GUN.y, GUN.z);
  const mgDir = new THREE.Vector3();
  const mgFire = (at) => {
    // the aim walks across the field; some rounds lean toward a man the crew can see in the open, never straight onto him
    let ax = THREE.MathUtils.clamp(sol.x + rng.range(-7, 7), -16, 16);
    let az = THREE.MathUtils.lerp(-7, LANE_Z + 0.6, mg.dir > 0 ? mg.sweep : 1 - mg.sweep) + rng.range(-0.8, 0.8);
    if (exposed() && inLane() && ff.time - ff.intel.sawT < 2.5 && rng() < 0.5) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(0.8, 2.4);
      ax = sol.x + Math.cos(a) * r;
      az = sol.z + Math.sin(a) * r;
    }
    mgDir.set(ax, groundY(ax, az) - 0.1, az).sub(mgFrom).normalize();
    // in the gun's lane every round is felt a little, even behind cover
    if (inLane() && S.mode === 'free') feel.kick({ right: rng.range(-0.05, 0.05), up: rng.range(-0.05, 0.05), roll: rng.range(-0.004, 0.004) });
    S.gunShot = true;
    ff.fireBullet({ origin: mgFrom, dir: mgDir, team: 'enemy', dmg: 9, muzzle: mgFrom, at });
    S.gunShot = false;
  };
  app.onTick((t, dt) => {
    gunner.suppress = Math.max(0, gunner.suppress - dt * 0.5);
    const crewUp = !gunner.dead && gunner.suppress < 0.6 && S.mode !== 'down' && S.mode !== 'won';
    if (crewUp) mg.timer -= dt;
    if (!crewUp) mg.firing = false;
    if (crewUp && !mg.firing && mg.timer <= 0) {
      mg.firing = true;
      mg.left = rng.range(1.5, 2.1);
      mg.sweep = 0;
      mg.dir = -mg.dir;
      mg.span = mg.left;
    }
    if (mg.firing) {
      mg.left -= dt;
      mg.sweep = 1 - mg.left / mg.span;
      // 500 rounds a minute on an accumulator: each round has its exact time and the remainder carries over
      mg.shot -= dt;
      for (let n = 0; n < 6 && mg.shot <= 0; n++) {
        mgFire(t + mg.shot);
        mg.shot += OTHER_WEAPONS.mg.every;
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
    gunnerCh.stance = gunner.dead ? 'stand' : gunner.suppress > 0.6 ? 'duck' : 'kneel';
    gunTag.set(gunner.dead ? 'gun: silent' : mg.firing ? 'gun: firing' : gunner.suppress > 0.6 ? 'gun: heads down' : 'gun: quiet', mg.firing);
  });

  // ---------- the soldier's orders: move anywhere, take cover, fire ----------
  const threats = () => {
    const out = [];
    for (const e of ff.enemies) if (!e.dead) out.push(new THREE.Vector3(e.ch.x, e.ch.y + 1.5, e.ch.z));
    if (!gunner.dead) out.push(mgFrom.clone());
    if (!out.length) out.push(new THREE.Vector3(sol.x + 22, 1.5, 0));
    return out;
  };
  const leaveSlot = () => {
    if (PL.slot && PL.slot.occupant === PL) PL.slot.occupant = null;
    PL.slot = null;
    PL.inCover = false;
    PL.peeking = false;
    sol.lift = 0;
  };
  const run = (x, z, onArrive) => {
    sol.stance = 'combat';
    sol.gait = 'run';
    sol.faceYaw = null;
    sol.follow(world.findPath(sol, { x, z }, inBounds), onArrive);
  };
  const arrive = (slot) => {
    // wherever he stops, he takes a knee; the camera settles with him, a little more when he drops into a hole
    sol.stance = 'kneel';
    feel.kick({ up: slot && slot.cover.ground ? -0.16 : -0.1 });
    snd.settle(!!(slot && slot.cover.ground));
    if (S.mode === 'driven') S.mode = 'free';
    if (!slot) return;
    PL.inCover = true;
    PL.sameSlotT = 0;
    PL.lastSlot = slot;
    const cover = slot.cover;
    if (cover.goal) say.once('found', 'Got you. Easy. Stay down. We are nearly through.');
    else if (cover !== start) say.once('cover', cover.ground ? 'Down. Below the ground it is almost quiet.' : 'Down. Breathe. Count the bursts.');
  };
  const begin = () => {
    if (S.stats.t0 < 0) S.stats.t0 = app.time;
  };
  // Dropship's orderCover: pick the slot of this cover that hides him best from everyone who could shoot.
  // There is no limit on how far away the cover may be: a long run is simply a long time in the open.
  const orderCover = (cover, tap, force = false) => {
    // the player has first call on any cover: a squadmate sitting in it gives it up
    for (const s of cover.slots) if (s.occupant && s.occupant.ally) s.occupant.evict();
    const slot = bestSlot(world, cover, PL, threats(), tap || cover);
    if (!slot || (slot === PL.slot && !force)) return false;
    leaveSlot();
    PL.slot = slot;
    slot.occupant = PL;
    run(slot.pos.x, slot.pos.z, () => arrive(slot));
    return true;
  };
  const orderMove = (x, z) => {
    leaveSlot();
    run(THREE.MathUtils.clamp(x, BOUNDS.x0, BOUNDS.x1), THREE.MathUtils.clamp(z, BOUNDS.z0, BOUNDS.z1), () => arrive(null));
  };
  const reload = () => {
    if (PL.reloadT > 0 || PL.ammo === RIFLE.mag || PL.dead) return;
    PL.reloadT = RIFLE.reload;
    snd.reloadStart();
    say.once('clip', 'Eight rounds, then the clip rings out. Everyone hears that.');
  };
  S.orderCover = orderCover;
  S.orderMove = orderMove;
  S.reload = reload;
  /** Debug / scripted trigger: fire at an enemy or a point for a while. Pass null to release. */
  S.fireAt = (what) => {
    PL.script = what || null;
    if (!what) PL.fireHeld = false;
  };

  // ---- aiming: the finger gives bearing and distance, never height ----
  // Where the finger points in the world: the first ground or block under it.
  const viewDir = new THREE.Vector3();
  const rayFrom = new THREE.Vector3();
  const fingerPoint = (x, y) => {
    const plane = app.groundAt(x, y, 0);
    if (!plane) return null;
    app.camera.getWorldDirection(viewDir);
    rayFrom.copy(plane).addScaledVector(viewDir, -70);
    const hit = world.raycast(rayFrom, viewDir, 160, { chars: false });
    return hit ? new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z) : plane;
  };
  const targets = () => {
    const list = ff.enemies.filter((e) => !e.dead);
    if (!gunner.dead) list.push(gunner);
    return list;
  };
  const chestTmp = new THREE.Vector3();
  const pickTarget = (x, y, px = 40) => app.pick(targets(), x, y, (e) => e.ch.chest(chestTmp).toArray(), px);
  // Dropship's "aim past them", made generous: the line of fire runs from him through the finger and on beyond it.
  // The hostile nearest that line, within LINE_TOL metres either side, is the target, wherever along it the finger is.
  const LINE_TOL = 1.4;
  const nearLine = (point, from = sol) => {
    const dx = point.x - from.x;
    const dz = point.z - from.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.8) return null;
    let best = null;
    let bestScore = 1e9;
    for (const e of targets()) {
      const ex = e.ch.x - from.x;
      const ez = e.ch.z - from.z;
      const along = (ex * dx + ez * dz) / len;
      const off = Math.abs(ex * dz - ez * dx) / len;
      if (along < 1 || off > LINE_TOL) continue;
      // nearest the line first; between two on the line, the one nearer the finger
      const score = off + Math.abs(along - len) * 0.03;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  };
  const setAimAt = (point, picked) => {
    PL.target = picked || (point && nearLine(point)) || null;
    // the raw ground point under the finger, kept for the reticle's trace
    PL.fingerPt = point ? (PL.fingerPt || new THREE.Vector3()).copy(point) : null;
    if (point) {
      // with nobody near the line he fires at chest height above the spot touched, and never at anything nearer than 4 m:
      // a round aimed at the ground in front of him would only go into his own parapet
      const dx = point.x - sol.x;
      const dz = point.z - sol.z;
      const len = Math.hypot(dx, dz) || 1;
      const far = Math.max(len, 4);
      const ax = sol.x + (dx / len) * far;
      const az = sol.z + (dz / len) * far;
      PL.fingerAim.set(ax, groundY(ax, az) + 1.0, az);
    }
    PL.hasAim = !!(PL.target || point);
  };
  const setAim = (x, y) => setAimAt(fingerPoint(x, y), pickTarget(x, y, 46));

  // ---- the firing solution (Dropship's solvePeek, with the target's visibility as part of the test) ----
  const part = new THREE.Vector3();
  const walkOK = (x, z) => !blocked(x, z);
  const floorAt = () => sol.y - sol.liftNow;
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const muzzle = new THREE.Vector3();
  const onRun = () => !PL.inCover && sol.moving;
  /**
   * A firing position for a man in a slot against a target (or a point when target is null), written to pk.
   * First choice: a position that clears his own cover AND from which some part of the target shows.
   * Second: any position that clears his own cover (he fires at the top of whatever hides the target).
   */
  const solveFor = (slot, target, point, pk) => {
    let ok = false;
    if (target) {
      target.ch.chest(part);
      const aimC = { x: part.x, y: part.y, z: part.z };
      ok = findFirePos(world, slot, aimC, walkOK, pk, (x, h, z) => visiblePart(world, x, h, z, target.ch, part) !== null);
      if (!ok) {
        target.ch.head(part);
        ok = findFirePos(world, slot, { x: part.x, y: part.y, z: part.z }, walkOK, pk);
      }
    } else {
      ok = findFirePos(world, slot, point, walkOK, pk);
    }
    if (!ok) {
      pk.ox = 0;
      pk.oz = 0;
      pk.lift = 0;
    }
    return ok;
  };
  S.solveFor = solveFor;
  const solveShot = () => {
    const pk = PL.peek;
    if (!PL.inCover) {
      pk.ox = 0;
      pk.oz = 0;
      pk.lift = 0;
      pk.h = floorAt() + STAND_H;
      PL.peekOK = true;
      return;
    }
    PL.peekOK = solveFor(PL.slot, PL.target, PL.fingerAim, pk);
  };
  const fireOrigin = (out) => {
    if (PL.inCover) return out.set(sol.x, PL.peek.h, sol.z);
    return out.set(sol.x, floorAt() + STAND_H, sol.z);
  };
  // One round, fired at simulation time `at` (which can fall between two frames: see the trigger below).
  const shoot = (at) => {
    fireOrigin(origin);
    dir.subVectors(PL.aim, origin).normalize();
    // steady from cover, loose kneeling in the open, wild on the run; worse the longer he keeps the trigger down
    const sp = (onRun() ? ARM.spread.run : !PL.inCover ? ARM.spread.kneel : ARM.spread.cover) + Math.min(ARM.heat.max, PL.heat * ARM.heat.per);
    PL.heat = Math.min(12, PL.heat + 1);
    dir.x += rng.range(-sp, sp);
    dir.y += rng.range(-sp, sp) * 0.6;
    dir.z += rng.range(-sp, sp);
    dir.normalize();
    muzzle.copy(origin).addScaledVector(dir, 0.95);
    // recoil: a very small nudge against the shot
    kickDir.copy(dir).multiplyScalar(-1);
    feel.kickAlong(app.camera, kickDir, ARM.recoil, { zoom: -0.004 });
    S.playerShot = true;
    ff.fireBullet({ origin, dir, team: 'player', dmg: RIFLE.dmg, muzzle, nearFree: PL.inCover ? 3 : 1.5, at });
    S.playerShot = false;
    fxApi.muzzle(muzzle);
    S.stats.shots++;
    PL.shotT = app.time;
    S.shotLog.push(at);
    PL.ammo--;
    PL.burstLeft = Math.max(0, PL.burstLeft - 1);
    if (PL.ammo <= 0) {
      if (ARM.ping) snd.clipOut(at);
      reload();
    }
  };

  // ---------- the squad: two more men who bound up behind him and cover him ----------
  // They use the same slots, the same firing solution and the same bullets. They never go ahead of him, they move one at
  // a time, and when one is hit hard enough he stays down in his cover, out of the fight but alive.
  const allies = [];
  const addAlly = (name, cover, dress) => {
    const slot = cover.slots[0];
    const ch = character(app, {
      x: slot.pos.x,
      z: slot.pos.z,
      yaw: FACE_GUN,
      scale: 1.2,
      build: BUILD,
      mats: uniform,
      gun: newRifle(),
      stance: 'kneel',
      gait: 'run',
      speed: 4.7,
    });
    dress(ch.model);
    ch.blocked = blocked;
    const A = {
      ally: true,
      name,
      ch,
      hp: 100,
      down: false,
      sinceHit: 10,
      slot,
      state: 'cover',
      timer: rng.range(2, 3.5),
      moveCd: rng.range(1, 2),
      arrived: true,
      stuck: 0,
      target: null,
      burst: 0,
      fireCd: 0,
      peek: { ok: false, ox: 0, oz: 0, h: 0, lift: 0 },
      aim: new THREE.Vector3(),
    };
    A.color = css(allies.length ? P.olive[4] : P.sky[5]);
    slot.occupant = A;
    fighter(ch, { world, groundY, team: 'player', owner: A });
    ch.place(slot.pos.x, slot.pos.z);
    A.release = () => {
      if (A.slot && A.slot.occupant === A) A.slot.occupant = null;
      A.slot = null;
    };
    // the player wants this cover: get out of it at the next chance
    A.evict = () => {
      A.release();
      A.moveCd = 0;
      A.state = 'cover';
    };
    A.takeHit = (dmg) => {
      if (A.down) return;
      A.hp -= dmg;
      A.sinceHit = 0;
      if (A.hp > 0) return;
      A.down = true;
      A.state = 'down';
      ch.stop();
      ch.lift = 0;
      ch.stance = 'duck';
      say.say('I am hit. I am all right. Go on.', voice(A));
    };
    // a small marker over his head, so he can be found in a hole from any side
    A.marker = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 4).rotateX(Math.PI), G(P.sky[5], 1.2));
    scene.add(A.marker);
    allies.push(A);
    return A;
  };
  // one carries the radio (a dark pack and a tall aerial), the other has a netted helmet and a bandolier
  addAlly('Radio', buddyHoles[0], (model) => {
    helmet(model);
    const set = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.2), T(P.olive[1]));
    set.position.set(0, 0.36, -0.2);
    set.castShadow = true;
    model.spine.add(set);
    const aerial = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.0, 0.035), T(P.sky[0]));
    aerial.position.set(0.12, 1.0, -0.2);
    model.spine.add(aerial);
  });
  addAlly('Vance', buddyHoles[1], (model) => {
    helmet(model, P.mud[6], P.mud[4]);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.34), T(P.mud[4]));
    band.position.set(0, 0.3, 0);
    band.rotation.z = 0.7;
    model.spine.add(band);
  });
  S.allies = allies;
  // Where a squadmate should be: a free slot near the player, level with him or behind, hidden from most of the enemy.
  const tmpA = { x: 0, y: 0, z: 0 };
  const allySlot = (A) => {
    const th = threats();
    let best = null;
    let bestScore = -1e9;
    for (const s of slots) {
      if (s.occupant && s.occupant !== A) continue;
      if (!inBounds(s.pos.x, s.pos.z)) continue;
      if (s.pos.x > sol.x + 0.5) continue;
      const toPlayer = Math.hypot(s.pos.x - sol.x, s.pos.z - sol.z);
      if (toPlayer > 9 || toPlayer < 1.2) continue;
      tmpA.x = s.pos.x;
      tmpA.z = s.pos.z;
      tmpA.y = world.heightAt(s.pos.x, s.pos.z) + 0.6;
      let hidden = 0;
      for (const t of th) if (!world.losClear(t, tmpA)) hidden++;
      const score = (hidden / th.length) * 6 - toPlayer * 0.45 - Math.hypot(s.pos.x - A.ch.x, s.pos.z - A.ch.z) * 0.08;
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (best) return best;
    // nothing to hide behind: a knee in the open, behind him and to one side
    for (const side of A === allies[0] ? [2.4, -2.4] : [-2.4, 2.4]) {
      const x = sol.x - 2.6;
      const z = sol.z + side;
      if (!blocked(x, z)) return { pos: { x, z }, normal: null, cover: null, pseudo: true, occupant: null };
    }
    return null;
  };
  const allyTick = (A, dt) => {
    const ch = A.ch;
    fighterTick(ch, dt);
    A.marker.position.set(ch.x, Math.max(ch.y, 0) + 2.75, ch.z);
    A.marker.visible = !A.down || blink(app.time, 2);
    if (A.down || S.mode === 'won') return;
    A.sinceHit += dt;
    if (A.sinceHit > 4) A.hp = Math.min(100, A.hp + 12 * dt);
    A.moveCd -= dt;
    if (A.state === 'move') {
      if (!A.arrived && !ch.moving) {
        A.stuck += dt;
        if (A.stuck > 1) A.arrived = true;
      }
      if (A.arrived) {
        A.state = 'cover';
        A.timer = rng.range(0.5, 1.2);
        A.moveCd = rng.range(1.5, 2.5);
      }
      return;
    }
    // bound: once he has settled somewhere new, one man at a time comes up to him
    const s = A.slot;
    const lost = !s || sol.x - s.pos.x > 6 || s.pos.x > sol.x + 1.5 || Math.hypot(s.pos.x - sol.x, s.pos.z - sol.z) > 11;
    if (lost && !sol.moving && A.moveCd <= 0 && A.state === 'cover' && !allies.some((o) => o !== A && o.state === 'move')) {
      const next = allySlot(A);
      if (next && next !== s) {
        A.release();
        A.slot = next;
        next.occupant = A;
        A.state = 'move';
        say.once('bound-' + A.name, A === allies[0] ? 'Coming up on your left.' : 'Moving. Do not wait for me.', voice(A));
        A.arrived = false;
        A.stuck = 0;
        ch.lift = 0;
        ch.stance = 'combat';
        ch.gait = 'run';
        ch.faceYaw = null;
        ch.follow(world.findPath(ch, next.pos, inBounds), () => {
          A.arrived = true;
        });
        return;
      }
      A.moveCd = 1.5;
    }
    if (!A.slot) return;
    if (A.state === 'cover') {
      A.timer -= dt;
      if (A.timer <= 0) {
        A.timer = 1.2;
        // covering fire: the nearest hostile he has a real line to, from a position that clears his own cover
        const list = targets().sort((p, q) => Math.hypot(p.ch.x - ch.x, p.ch.z - ch.z) - Math.hypot(q.ch.x - ch.x, q.ch.z - ch.z));
        for (const e of list) {
          e.ch.chest(part);
          const aimC = { x: part.x, y: part.y, z: part.z };
          if (!findFirePos(world, A.slot, aimC, walkOK, A.peek, (x, h, z) => visiblePart(world, x, h, z, e.ch, part) !== null)) continue;
          A.target = e;
          say.once('covering', 'Covering. Go when you like.', voice(A));
          A.state = 'fire';
          A.burst = 2 + Math.floor(rng() * 2);
          A.fireCd = 0.55;
          break;
        }
      }
    } else if (A.state === 'fire') {
      A.fireCd -= dt;
      if (!A.target || A.target.dead) {
        A.state = 'cover';
        A.timer = rng.range(0.8, 1.6);
      } else if (A.fireCd <= 0) {
        origin.set(ch.x, A.peek.h, ch.z);
        visiblePart(world, origin.x, origin.y, origin.z, A.target.ch, A.aim);
        dir.subVectors(A.aim, origin).normalize();
        const sp = 0.05;
        dir.x += rng.range(-sp, sp);
        dir.y += rng.range(-sp, sp) * 0.6;
        dir.z += rng.range(-sp, sp);
        dir.normalize();
        muzzle.copy(origin).addScaledVector(dir, 0.95);
        // their fire is mostly there to keep heads down: it takes many hits to drop a man, so the player still has to do it
        ff.fireBullet({ origin, dir, team: 'player', dmg: 12, muzzle, nearFree: 3, at: app.time + A.fireCd });
        fxApi.muzzle(muzzle);
        A.burst--;
        A.fireCd += OTHER_WEAPONS.squad.every;
        if (A.burst <= 0) {
          A.state = 'cover';
          A.timer = rng.range(1.8, 3.2);
        }
      }
    }
    // body: down behind the cover, or up at the firing position
    const up = A.state === 'fire';
    const tx = A.slot.pos.x + (up ? A.peek.ox : 0);
    const tz = A.slot.pos.z + (up ? A.peek.oz : 0);
    const k = 1 - Math.exp(-12 * dt);
    ch.x += (tx - ch.x) * k;
    ch.z += (tz - ch.z) * k;
    ch.lift = up ? A.peek.lift : 0;
    ch.stance = up ? 'combat' : 'kneel';
    const face = up && A.target ? A.target.ch : threats()[0];
    ch.faceYaw = Math.atan2(face.x - ch.x, face.z - ch.z);
  };

  // ---------- input: a short tap moves, a held finger fires, never both ----------
  const HOLD_SECONDS = 0.18;
  let heldFire = false;
  app.canvas.addEventListener('pointerdown', () => {
    heldFire = false;
  });
  pointerInput(app, {
    onTap: ({ x, y, ground }) => {
      // this press already fired: it does not also send him running
      if (heldFire) {
        heldFire = false;
        return;
      }
      if (S.mode !== 'free') return;
      begin();
      // a hostile under the finger: two quick aimed rounds
      if (pickTarget(x, y)) {
        setAim(x, y);
        PL.burstLeft = ARM.tap;
        return;
      }
      const cover = app.pick(covers.filter((c) => inBounds(c.x, c.z)), x, y, (c) => [c.x, Math.max(c.y, 0) + 0.6, c.z], 48);
      if (cover) {
        // cover a hostile is using is a target, not somewhere to go
        if (cover.slots.some((s) => s.occupant && !s.occupant.ally && s.occupant !== PL)) {
          setAim(x, y);
          PL.burstLeft = ARM.tap;
        } else orderCover(cover, ground || cover);
        return;
      }
      if (ground) orderMove(ground.x, ground.z);
    },
    // touch and hold: fire along the bearing under the finger, for as long as it is held, from wherever he is
    onHold: ({ x, y, seconds }) => {
      if (S.mode !== 'free' || seconds < HOLD_SECONDS) return;
      heldFire = true;
      PL.fireHeld = true;
      PL.finger = { x, y };
      begin();
    },
    onRelease: () => {
      PL.fireHeld = false;
      PL.finger = null;
    },
  });
  hud.button('Reload', () => reload());
  // the weapon: cycle with the button, or keys 1, 2, 3. Each keeps its own magazine; changing takes a moment.
  const ammoOf = new Map(PLAYER_WEAPONS.map((w) => [w.key, w.mag]));
  const weaponButton = hud.button(`Weapon: ${ARM.name}`, () => setWeapon((PLAYER_WEAPONS.indexOf(ARM) + 1) % PLAYER_WEAPONS.length));
  const setWeapon = (i) => {
    const next = PLAYER_WEAPONS[i];
    if (!next || next === ARM || PL.dead) return;
    ammoOf.set(ARM.key, PL.reloadT > 0 ? 0 : PL.ammo);
    ARM = next;
    S.weapon = ARM;
    PL.ammo = ammoOf.get(ARM.key);
    PL.reloadT = 0;
    PL.heat = 0;
    PL.firing = false;
    // half a second to bring the other weapon up; an empty one is loaded first
    PL.nextShot = app.time + 0.5;
    if (PL.ammo <= 0) reload();
    weaponButton.textContent = `Weapon: ${ARM.name}`;
  };
  S.setWeapon = setWeapon;
  S.weapon = ARM;
  addEventListener('keydown', (e) => {
    if (e.key === '1' || e.key === '2' || e.key === '3') setWeapon(+e.key - 1);
  });
  // digging in: only in the open, standing still; it takes a few seconds and he is exposed while he does it
  const DIG_SECONDS = 2.4;
  hud.button('Dig in', () => {
    if (S.mode !== 'free' || PL.inCover || sol.moving) {
      note(PL.inCover ? 'already in cover' : 'stop first', 1.2);
      return;
    }
    S.digProgress = 0.001;
  });
  S.finishDig = () => {
    pits.push({ x: sol.x - 0.2, z: sol.z + 0.1, rx: 1.0, rz: 0.85, depth: 0.5 });
    field.rebuild();
    world.rebuildGround();
    const scrape = groundCover('scrape', sol.x, sol.z);
    S.digProgress = 0;
    leaveSlot();
    PL.slot = scrape.slots[0];
    PL.slot.occupant = PL;
    arrive(PL.slot);
    say.once('dig', 'Soft ground. A scrape is better than nothing.');
  };

  // ---------- markers that make the state of the fight readable ----------
  // the line of fire and the reticle (ww2-reticle.js). aimLine is kept as the name other code hides on death and win.
  const reticle = createReticle({ scene, P, groundY });
  const aimLine = { visible: false };
  const retAim = new THREE.Vector3();
  let reloadMax = 0;
  let pastT = 0;
  // was the last press a finger? Then the sight must not sit under it.
  app.canvas.addEventListener('pointerdown', (e) => {
    S.touch = e.pointerType === 'touch';
  });
  /** For the headless check: force the reticle's state ('clear' | 'blocked' | 'far' | 'reload' | null) and its fill. */
  S.reticleForce = null;
  // over the player's head: pale while he is behind something, hot while he can be hit. It also finds him in a hole
  // whichever side the camera is on.
  const overSafe = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.66, 4).rotateX(Math.PI), G(P.sky[6], 1.5));
  const overHot = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.66, 4).rotateX(Math.PI), G(P.fire[3], 1.7));
  scene.add(overSafe, overHot);
  // and a ring on the ground round his feet
  const footRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 14).rotateX(-Math.PI / 2), G(P.sky[6], 1.3));
  scene.add(footRing);
  // where to stand to finish it, shown once the gun is silent
  const NEST_AT = { x: GUN.x - 2.4, z: GUN.z };
  const nestMark = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), G(P.fire[3], 1.6));
  nestMark.position.set(NEST_AT.x, groundY(NEST_AT.x, NEST_AT.z) + 3.0, NEST_AT.z);
  nestMark.visible = false;
  scene.add(nestMark);
  const lineTo = new THREE.Vector3();

  // ---------- the soldier, every frame (Dropship's Player.update) ----------
  app.onTick((t, dt) => {
    fighterTick(sol, dt);
    fighterTick(gunnerCh, dt);
    for (const e of ff.enemies) fighterTick(e.ch, dt);
    for (const A of allies) allyTick(A, dt);
    if (S.mode === 'down' || S.mode === 'won') {
      aimLine.visible = false;
      reticle.update({ show: false });
      return;
    }
    PL.sinceHit += dt;
    if (PL.sinceHit > 3.5) PL.hp = Math.min(100, PL.hp + 20 * dt);
    if (PL.reloadT > 0) {
      PL.reloadT -= dt;
      if (PL.reloadT <= 0) {
        PL.ammo = RIFLE.mag;
        snd.reloadEnd();
      }
    }
    PL.fireCd -= dt;
    PL.heat = Math.max(0, PL.heat - dt * 2 * (ARM.mode === 'auto' ? 3 : 1));
    // the cone his next round will leave in, for the aim reticle
    S.spread = (onRun() ? ARM.spread.run : !PL.inCover ? ARM.spread.kneel : ARM.spread.cover) + Math.min(ARM.heat.max, PL.heat * ARM.heat.per);
    if (PL.inCover) PL.sameSlotT += dt;

    // the trigger: a held finger re-aims every frame; a scripted hold does the same for the headless check
    if (PL.script) {
      PL.fireHeld = true;
      if (PL.script.ch) {
        PL.target = PL.script;
        PL.hasAim = true;
      } else {
        setAimAt(PL.script, null);
      }
    } else if (PL.fireHeld && PL.finger) {
      setAim(PL.finger.x, PL.finger.y);
    }
    if (PL.target && PL.target.dead) {
      PL.target = null;
      PL.burstLeft = 0;
      if (!PL.finger && !PL.script) PL.hasAim = false;
      if (PL.script && PL.script.ch) PL.script = null;
    }
    if (S.pinned >= 1 && PL.inCover) PL.pinnedDown = true;
    if (S.pinned < 0.55) PL.pinnedDown = false;
    const wants = PL.hasAim && (PL.fireHeld || PL.burstLeft > 0) && S.mode === 'free';
    let firingUp = false;
    if (wants && PL.reloadT <= 0 && PL.ammo > 0 && !PL.pinnedDown) {
      PL.peekHold = 0.45;
      PL.peekT -= dt;
      if (!PL.peeking || PL.peekT <= 0 || !PL.inCover) {
        // the firing position is solved again five times a second: targets duck, stand and move
        PL.peekT = 0.2;
        solveShot();
        PL.peeking = true;
        if (!PL.peekOK) note('no clear shot from this cover', 1.2);
      }
      // elevation, every frame, from where the muzzle is now: the part of him that shows; with no target, chest height
      // above the spot touched
      fireOrigin(origin);
      if (PL.target) visiblePart(world, origin.x, origin.y, origin.z, PL.target.ch, PL.aim);
      else PL.aim.copy(PL.fingerAim);
      const up = PL.peekOK;
      const settled = !PL.inCover || Math.hypot(sol.x - PL.slot.pos.x - PL.peek.ox, sol.z - PL.slot.pos.z - PL.peek.oz) < 0.22;
      const risen = !PL.inCover || Math.abs(sol.liftNow - PL.peek.lift) < 0.12;
      firingUp = up;
      // The trigger. Rounds leave on a fixed interval of simulation time, 60 / rpm, kept by PL.nextShot: a round is due at
      // an exact time, every round due by the end of this frame is fired now with that time, and the remainder carries over.
      // So the rate is the same at any frame rate, and nothing about the camera, the animation or the frame decides it.
      // Coming up to fire waits for him to settle and rise once; after the first round of a hold it does not ask again.
      if (up && (PL.firing || (settled && risen && (PL.aimT || 0) > 0.18))) {
        if (!PL.firing) {
          PL.firing = true;
          PL.nextShot = Math.max(PL.nextShot || 0, t);
        }
        for (let n = 0; n < 12 && PL.nextShot <= t && PL.ammo > 0 && PL.reloadT <= 0 && (PL.fireHeld || PL.burstLeft > 0); n++) {
          shoot(PL.nextShot);
          PL.nextShot += 60 / ARM.rpm;
        }
      } else PL.firing = false;
      PL.aimT = (PL.aimT || 0) + dt;
    } else {
      PL.aimT = 0;
      PL.firing = false;
      PL.peekHold -= dt;
      if (PL.peekHold <= 0) {
        PL.peeking = false;
        PL.peekOK = false;
      }
      if (wants && PL.pinnedDown) note('pinned · wait for the gap', 0.8);
    }

    // body: down in cover, up at the firing position, standing to fire in the open
    const isUp = PL.peeking && PL.peekOK && !PL.pinnedDown;
    if (PL.inCover) {
      const tx = PL.slot.pos.x + (isUp ? PL.peek.ox : 0);
      const tz = PL.slot.pos.z + (isUp ? PL.peek.oz : 0);
      const dx = tx - sol.x;
      const dz = tz - sol.z;
      const dd = Math.hypot(dx, dz);
      // quick settle, but a real sidestep along long cover
      const step = Math.min(dd, Math.max(dd * 14, 4.2) * dt);
      if (dd > 1e-4) {
        sol.x += (dx / dd) * step;
        sol.z += (dz / dd) * step;
      }
      sol.lift = isUp ? PL.peek.lift : 0;
      sol.stance = isUp ? 'combat' : (mg.firing && inLane()) || S.pinned > 0.5 ? 'duck' : 'kneel';
    } else if (!sol.moving) {
      sol.lift = 0;
      sol.stance = firingUp ? 'combat' : S.digProgress > 0 ? 'duck' : 'kneel';
    }
    if (!sol.moving) {
      if (wants && PL.hasAim) sol.faceYaw = Math.atan2(PL.aim.x - sol.x, PL.aim.z - sol.z);
      else {
        const th = threats()[0];
        sol.faceYaw = Math.atan2(th.x - sol.x, th.z - sol.z);
      }
    }
    // the line of fire and the reticle. Shown while the fire is held and for a moment round a tap-shot, whatever the
    // state of the weapon: reloading and "no clear shot" are things the reticle says.
    const tapShot = PL.burstLeft > 0 || app.time - PL.shotT < 0.35;
    // The owner tried the reticle and the line of fire and decided against both: nothing is drawn while aiming.
    // The code below and ww2-reticle.js are kept so it can be compared again; set SHOW_AIM to true to see it.
    const show = SHOW_AIM && PL.hasAim && (PL.fireHeld || tapShot) && S.mode === 'free';
    S.aimShown = show;
    reloadMax = PL.reloadT > 0 ? Math.max(reloadMax, PL.reloadT) : 0;
    if (show) {
      // the solved point of aim: the part of the hostile that shows, or where the round would land
      fireOrigin(origin);
      if (PL.target) {
        visiblePart(world, origin.x, origin.y, origin.z, PL.target.ch, PL.aim);
        retAim.copy(PL.aim);
      } else {
        dir.subVectors(PL.fingerAim, origin).normalize();
        const land = world.raycast(origin, dir, 90, { chars: false, nearFree: 3 });
        if (land) retAim.set(land.point.x, land.point.y, land.point.z);
        else retAim.copy(PL.fingerAim);
      }
      const reach = Math.hypot(retAim.x - sol.x, retAim.z - sol.z);
      const wp = S.weapon || null;
      let status = 'clear';
      if (PL.reloadT > 0) status = 'reload';
      else if (PL.pinnedDown || (PL.inCover && PL.peeking && !PL.peekOK)) status = 'blocked';
      else if (wp && typeof wp.range === 'number' && reach > wp.range) status = 'far';
      // the finger is on him or short of him: the trace runs on past him with arrows, and he is told once
      let past = false;
      if (PL.target && PL.fingerPt && !PL.script) {
        // short of him on the ground, or on top of him on the screen (where a thumb would hide him)
        const fl = Math.hypot(PL.fingerPt.x - sol.x, PL.fingerPt.z - sol.z);
        past = fl < Math.hypot(PL.target.ch.x - sol.x, PL.target.ch.z - sol.z) - 0.3;
        if (!past && PL.finger) {
          const sc = app.toScreen(retAim.x, retAim.y, retAim.z);
          past = Math.hypot(sc.x - PL.finger.x, sc.y - PL.finger.y) < 46;
        }
      }
      pastT = past ? pastT + dt : 0;
      if (pastT > 0.6) say.once('past', 'Aim past him. Let the sights come back onto him.');
      // on a touch screen the sight is lifted clear when the thumb is on top of the point of aim
      let raise = 0;
      if (S.touch && PL.finger) {
        const sc = app.toScreen(retAim.x, retAim.y, retAim.z);
        if (Math.hypot(sc.x - PL.finger.x, sc.y - PL.finger.y) < 70) raise = (86 * (app.camera.top - app.camera.bottom)) / app.camera.zoom / innerHeight;
      }
      const spread = wp && typeof wp.spread === 'number' ? wp.spread : typeof S.spread === 'number' ? S.spread : null;
      const force = S.reticleForce;
      S.reticle = { status: force ? force.status : status, past, raise, target: !!PL.target, x: retAim.x, y: retAim.y, z: retAim.z };
      reticle.update({
        show: true,
        camera: app.camera,
        from: sol,
        finger: PL.script ? null : PL.fingerPt,
        aim: retAim,
        hasTarget: !!PL.target,
        status: S.reticle.status,
        fill: force && force.fill !== undefined ? force.fill : reloadMax > 0 ? 1 - PL.reloadT / reloadMax : 1,
        size: spread === null ? 1 : THREE.MathUtils.clamp(0.85 + spread * 10, 0.85, 1.7),
        past,
        raise,
        t,
      });
    } else {
      S.reticle = null;
      reticle.update({ show: false });
    }

    // digging advances while he stays put in the open
    if (S.digProgress > 0) {
      if (PL.inCover || sol.moving || S.mode !== 'free') S.digProgress = 0;
      else {
        S.digProgress += dt;
        if (S.digProgress >= DIG_SECONDS) S.finishDig();
      }
    }

    // suppression: near misses raise it (see nearMiss). Standing in the gun's lane during a burst fills it fast; anywhere
    // else in the open it creeps. It drains behind cover.
    if (S.mode === 'free') {
      if (mg.firing && !PL.inCover) S.pinned += dt * (inLane() ? 0.5 : 0.07);
      else if (!exposed()) S.pinned -= dt * 0.3;
      else S.pinned -= dt * 0.06;
    }
    S.pinned = THREE.MathUtils.clamp(S.pinned, 0, 1);
    if (S.pinned >= 1 && S.mode === 'free' && !PL.inCover) {
      // driven back: he scrambles to the last cover and the player gets control back there
      S.mode = 'driven';
      S.pinned = 0.35;
      PL.fireHeld = false;
      PL.burstLeft = 0;
      say.once('pinned', 'No. Not through that. Back, and round by the south.');
      if (!orderCover(PL.lastSlot.cover, PL.lastSlot.pos, true)) S.mode = 'free';
    }

    if (Math.hypot(sol.x - goalCover.x, sol.z - goalCover.z) < 7.5) say.once('sight', 'One of ours in that crater. Alive. He will keep.');
    const left = ff.enemies.filter((e) => !e.dead).length;
    if (left === 0 && gunner.dead) say.once('quiet', 'Nobody is shooting. I had forgotten what that was like.');

    // the end: the gun is silent and he stands where it was, or there is nobody left to argue
    nestMark.visible = gunner.dead && blink(t, 3);
    if (gunner.dead && S.mode === 'free' && (left === 0 || Math.hypot(sol.x - NEST_AT.x, sol.z - NEST_AT.z) < 3.2)) S.win();

    // HUD
    hpMeter.set(PL.hp / 100);
    meter.set(S.pinned);
    roundsTag.set(PL.reloadT > 0 ? `${ARM.name} · reloading` : `${ARM.name} · ${PL.ammo}/${ARM.mag}`, PL.reloadT > 0 || PL.ammo <= Math.ceil(ARM.mag / 5));
    rateTag.set(ARM.rate);
    hostTag.set(`hostiles ${left}`);
    noteT -= dt;
    if (noteT <= 0 && S.note) {
      S.note = '';
      noteTag.set('', false);
    }

    // markers. Cover he could use blinks slowly, in steps; not the cover he or a squadmate is in, not cover a hostile holds.
    const mine = PL.slot && PL.slot.cover;
    for (const c of covers) {
      const taken = c.slots.some((sl) => sl.occupant && sl.occupant !== PL);
      c.marker.visible = c !== mine && !taken && inBounds(c.x, c.z) && Math.floor(t * 2) % 4 !== 0;
    }
    const hot = exposed();
    overSafe.visible = !hot;
    overHot.visible = hot && blink(t, 6);
    overSafe.position.set(sol.x, Math.max(sol.y, 0) + 3.0, sol.z);
    overHot.position.copy(overSafe.position);
    footRing.position.set(sol.x, sol.y + 0.08, sol.z);
    footRing.visible = !sol.moving || blink(t, 8);
    // warnings: a blinking diamond and a line of aim from a rifleman who is up and about to fire; a bar over one who is
    // keeping his head down
    ff.enemies.forEach((e, i) => {
      const m = telegraphs[i];
      const warn = e.telegraph && !e.dead && blink(t, 9);
      m.mark.visible = warn;
      m.line.visible = warn;
      if (warn) {
        m.mark.position.set(e.ch.x, e.ch.y + 3.1, e.ch.z);
        origin.set(e.ch.x, e.peekH || e.ch.y + 1.6, e.ch.z);
        // a short bar from his muzzle toward what he is aiming at: enough to show who he means without crossing the field
        dir.subVectors(e.aimP, origin);
        const reach = Math.min(dir.length(), 5);
        dir.normalize();
        lineTo.copy(origin).addScaledVector(dir, reach);
        m.line.position.copy(origin).addScaledVector(dir, reach / 2);
        m.line.lookAt(lineTo);
        m.line.scale.z = reach;
      }
      m.pin.visible = !e.dead && !warn && e.suppress > 0.6 && blink(t, 4);
      if (m.pin.visible) m.pin.position.set(e.ch.x, e.ch.y + 2.6, e.ch.z);
    });
  });
  // the riflemen think after the soldier has moved
  app.onTick((t, dt) => ff.update(t, dt));

  // ---------- winning: the position is taken ----------
  S.win = () => {
    if (S.mode === 'won') return;
    S.mode = 'won';
    S.done = true;
    snd.won();
    ff.over = true;
    PL.fireHeld = false;
    PL.burstLeft = 0;
    PL.script = null;
    for (const e of ff.enemies) e.telegraph = false;
    const secs = Math.max(0, Math.round(app.time - Math.max(0, S.stats.t0)));
    const up = allies.filter((A) => !A.down).length;
    say.say('Position taken. Radio, tell them the field is ours.');
    if (!allies[0].down) say.say('Sending it now.', voice(allies[0]));
    hud.hint('position taken');
    hud.panel(`<b>Position taken</b><br>time ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}<br>rounds fired ${S.stats.shots} · hits ${S.stats.hits}<br>times hit ${S.stats.taken} · restarts ${S.stats.restarts}<br>squad on their feet ${up} of ${allies.length}<br><button id="again" style="margin-top:10px;pointer-events:auto;font:inherit;font-weight:bold;padding:8px 14px;min-height:40px">Restart</button>`);
    document.getElementById('again')?.addEventListener('click', () => location.reload());
  };

  /**
   * Symmetry check for the headless driver. For every player-side hole or crater against every enemy slot: if a rifleman
   * firing from that slot has a line to the player's firing position, the player must have a firing solution back along it.
   * Returns { pairs, enemyCanHit, playerCanReturn, failures: [...] }.
   */
  S.symmetry = () => {
    const res = { pairs: 0, enemyCanHit: 0, playerCanReturn: 0, failures: [] };
    const pk = { ok: false, ox: 0, oz: 0, h: 0, lift: 0 };
    const ek = { ok: false, ox: 0, oz: 0, h: 0, lift: 0 };
    const enemyWalk = (x, z) => enemyWalkable(x, z);
    for (const c of covers) {
      if (!c.ground || !inBounds(c.x, c.z)) continue;
      const ps = c.slots[0];
      const pFloor = world.heightAt(ps.pos.x, ps.pos.z);
      for (const es of slots) {
        if (es.cover === c || es.cover.noEnemy || es.pos.x < ps.pos.x + 6) continue;
        res.pairs++;
        // where the rifleman fires from, aiming at a man standing up in the hole
        const pUp = { x: ps.pos.x, y: pFloor + STAND_H + 0.5, z: ps.pos.z };
        if (!findFirePos(world, es, pUp, enemyWalk, ek)) continue;
        const eAt = { x: es.pos.x + ek.ox, y: ek.h, z: es.pos.z + ek.oz };
        // the player's answer: a position that clears his own cover toward that rifleman...
        const ok = findFirePos(world, ps, eAt, walkOK, pk, (x, h, z) => world.losClear({ x, y: h, z }, eAt));
        const pAt = { x: ps.pos.x + pk.ox, y: pk.h, z: ps.pos.z + pk.oz };
        // ...and can the rifleman hit him there (his head and shoulders at that position)?
        const hitHim = world.losClear(eAt, ok ? pAt : pUp) || world.losClear(eAt, { x: pUp.x, y: pUp.y - 0.35, z: pUp.z });
        if (!hitHim) continue;
        res.enemyCanHit++;
        if (ok) res.playerCanReturn++;
        else res.failures.push(`${c.kind}@${c.x.toFixed(1)},${c.z.toFixed(1)} <- ${es.cover.kind}@${es.pos.x.toFixed(1)},${es.pos.z.toFixed(1)}`);
      }
    }
    return res;
  };

  // ---------- being hit: no wound shown, no death screen; the picture fades and he is back in the first hole ----------
  const fade = document.createElement('div');
  fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:5';
  document.body.appendChild(fade);
  let downT = 0;
  PL.takeHit = (dmg) => {
    if (PL.dead) return;
    PL.hp -= dmg;
    PL.sinceHit = 0;
    S.pinned = Math.min(1, S.pinned + 0.18);
    S.stats.taken++;
    snd.hurt();
    // being hit is the strongest thing the camera does
    feel.kick({ right: rng.range(-0.45, 0.45), up: -0.3, roll: (rng() > 0.5 ? 1 : -1) * 0.035, yaw: (rng() > 0.5 ? 1 : -1) * 0.026, zoom: 0.02 });
    note('hit', 0.8);
    if (PL.hp > 0) return;
    PL.hp = 0;
    PL.dead = true;
    S.mode = 'down';
    PL.fireHeld = false;
    PL.burstLeft = 0;
    PL.script = null;
    aimLine.visible = false;
    leaveSlot();
    sol.down();
    downT = 0;
  };
  app.onTick((t, dt) => {
    if (S.mode !== 'down') return;
    downT += dt;
    // fade out in steps, then put him back
    fade.style.opacity = String(Math.min(1, Math.floor(downT / 0.25) / 4));
    if (downT < 1.6) return;
    sol.fallen = false;
    sol.fallT = 0;
    sol.model.root.rotation.x = 0;
    sol.lift = 0;
    sol.place(startSlot.pos.x, startSlot.pos.z);
    PL.slot = startSlot;
    startSlot.occupant = PL;
    PL.inCover = true;
    PL.lastSlot = startSlot;
    PL.hp = 100;
    PL.ammo = RIFLE.mag;
    PL.reloadT = 0;
    PL.dead = false;
    PL.hasAim = false;
    S.pinned = 0;
    S.mode = 'free';
    S.stats.restarts++;
    snd.restart();
    sol.stance = 'kneel';
    fade.style.opacity = '0';
    say.say('Not like that. Again, and slower.');
  });

  // ---------- camera: follows him, leads toward the nearest threat, turns in 45 degree steps ----------
  // Nothing in the game depends on which way the camera faces: taps and the aim are ray casts through whatever the camera
  // is, markers float above the ground, and the man in a hole is found by the marker over his head.
  const camera = app.camera;
  const UP = new THREE.Vector3(0, 1, 0);
  const narrow = () => innerWidth / innerHeight < 0.8;
  const camTarget = new THREE.Vector3(-10, 1, 0);
  const baseOffset = camera.position.clone().sub(camTarget);
  const offset = new THREE.Vector3();
  // on a tall narrow screen the view starts turned one step, so the enemy side of the field runs up the screen, and pulled back
  const CAM = { step: narrow() ? -1 : 0, yaw: 0, zoom: narrow() ? 0.62 : 1, target: camTarget.clone(), want: new THREE.Vector3() };
  CAM.yaw = (CAM.step * Math.PI) / 4;
  CAM.target.set(sol.x + 3, 1, sol.z);
  S.cam = CAM;
  hud.button('Turn ◀', () => {
    CAM.step--;
  });
  hud.button('Turn ▶', () => {
    CAM.step++;
  });
  // Orbit: one slow move round to side-on to the way he is advancing, a beat, and back. A second click brings it home.
  // The fight goes on at full speed while it runs, and taps and the reticle work throughout.
  let orbitStepped = false;
  const fwd = new THREE.Vector3();
  const orbitAngle = () => {
    camera.getWorldDirection(fwd);
    const phi = Math.atan2(fwd.z, fwd.x);
    // the two turns that would leave the view square to his advance (+x); take the shorter if it is a real swing,
    // otherwise a plain quarter turn the same way, passing through side-on
    const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const a1 = norm(phi - Math.PI / 2);
    const a2 = norm(phi + Math.PI / 2);
    const short = Math.abs(a1) < Math.abs(a2) ? a1 : a2;
    const deg = Math.abs(THREE.MathUtils.radToDeg(short));
    return deg >= 60 && deg <= 120 ? short : Math.sign(short || 1) * (Math.PI / 2);
  };
  S.orbit = (o = {}) => feel.orbitShow({ angle: orbitAngle(), duration: 12, stepped: orbitStepped, ...o });
  hud.button('Orbit', () => S.orbit());
  const orbitStyle = hud.button('Orbit: smooth', () => {
    orbitStepped = !orbitStepped;
    orbitStyle.textContent = `Orbit: ${orbitStepped ? 'stepped' : 'smooth'}`;
  });
  app.canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    CAM.zoom = THREE.MathUtils.clamp(CAM.zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.6, 1.8);
  }, { passive: false });
  // two fingers: pinch to zoom
  const fingers = new Map();
  let pinch0 = 0;
  let zoom0 = 1;
  app.canvas.addEventListener('pointerdown', (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      zoom0 = CAM.zoom;
    }
  });
  app.canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size !== 2 || pinch0 < 10) return;
    const [a, b] = [...fingers.values()];
    CAM.zoom = THREE.MathUtils.clamp((zoom0 * Math.hypot(a.x - b.x, a.y - b.y)) / pinch0, 0.6, 1.8);
  });
  const lift = (e) => fingers.delete(e.pointerId);
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);

  // hostiles that are off the screen get an arrow on its edge, so nothing shoots at him from nowhere
  const arrows = [];
  for (let i = 0; i < 7; i++) {
    const el = document.createElement('div');
    el.textContent = '▲';
    el.style.cssText = `position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;font:bold 20px/22px sans-serif;text-align:center;color:${css(P.fire[2])};text-shadow:0 0 0 #000,1px 1px 0 #000,-1px -1px 0 #000;pointer-events:none;display:none;z-index:4`;
    document.body.appendChild(el);
    arrows.push(el);
  }
  const DEAD = 0.9;
  const wantNow = new THREE.Vector3();
  const applyCamera = (dt) => {
    const wantYaw = (CAM.step * Math.PI) / 4;
    CAM.yaw += (wantYaw - CAM.yaw) * Math.min(1, dt * 9);
    if (Math.abs(wantYaw - CAM.yaw) < 0.002) CAM.yaw = wantYaw;
    // lead toward the nearest live hostile: half way to him, up to a limit that grows on a narrow screen
    let lx = 3;
    let lz = 0;
    let near = null;
    let nearD = 1e9;
    for (const e of targets()) {
      const d = Math.hypot(e.ch.x - sol.x, e.ch.z - sol.z);
      if (d < nearD) {
        nearD = d;
        near = e;
      }
    }
    if (near) {
      const lead = Math.min(nearD * 0.45, narrow() ? 8 : 5);
      lx = ((near.ch.x - sol.x) / nearD) * lead;
      lz = ((near.ch.z - sol.z) / nearD) * lead;
    }
    // the view never centres far outside the walkable area, so the forest always fills the frame's edges
    wantNow.set(THREE.MathUtils.clamp(sol.x + lx, BOUNDS.x0 - 2, BOUNDS.x1 + 4), 1, THREE.MathUtils.clamp(sol.z + lz, BOUNDS.z0 - 2, BOUNDS.z1 + 2));
    // a dead band: the view is not dragged about by every shuffle of a rifleman. It re-aims only when the point it
    // should look at has moved more than DEAD metres, and then it eases there and stops exactly.
    if (wantNow.distanceTo(CAM.want) > DEAD) CAM.want.copy(wantNow);
    CAM.target.lerp(CAM.want, 1 - Math.exp(-dt * 3));
    if (CAM.target.distanceTo(CAM.want) < 0.01) CAM.target.copy(CAM.want);
    offset.copy(baseOffset).applyAxisAngle(UP, CAM.yaw);
    // the feel layer: one-way orbit keyed to the furthest he has got, a lean toward where he is firing, and the springs
    feel.setProgress((sol.x - BOUNDS.x0) / (BOUNDS.x1 - BOUNDS.x0));
    const firing = PL.fireHeld && PL.hasAim && S.mode === 'free';
    if (firing) {
      const ax = PL.aim.x - sol.x;
      const az = PL.aim.z - sol.z;
      const al = Math.hypot(ax, az) || 1;
      feel.setLead((ax / al) * 2.4, (az / al) * 2.4);
    } else feel.setLead(0, 0);
    feel.update(dt);
    feel.apply(camera, CAM.target, offset, CAM.zoom);
    // true when nothing at all is moving the camera this frame
    CAM.still = feel.still && CAM.yaw === wantYaw && CAM.target.equals(CAM.want);
    // edge arrows
    const list = S.mode === 'won' ? [] : targets();
    const mx = 26;
    const top = 70;
    const bottom = innerHeight - (narrow() ? 190 : 130);
    arrows.forEach((el, i) => {
      const e = list[i];
      if (!e) {
        el.style.display = 'none';
        return;
      }
      const p = app.toScreen(e.ch.x, e.ch.y + 1.4, e.ch.z);
      const off = p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight;
      if (!off) {
        el.style.display = 'none';
        return;
      }
      const x = THREE.MathUtils.clamp(p.x, mx, innerWidth - mx);
      const y = THREE.MathUtils.clamp(p.y, top, bottom);
      const ang = Math.atan2(p.y - innerHeight / 2, p.x - innerWidth / 2) + Math.PI / 2;
      el.style.display = 'block';
      el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) rotate(${ang.toFixed(2)}rad)`;
      // an arrow for a man about to fire blinks
      el.style.opacity = e.telegraph && !blink(app.time, 9) ? '0.35' : '1';
    });
  };
  app.onTick((t, dt) => applyCamera(dt));
  applyCamera(1);
  CAM.want.copy(wantNow);
  CAM.target.copy(CAM.want);
  // the orbit starts where he starts: it only moves once he has gone further than that
  feel.orbit = feel.progress;
  applyCamera(0);
  return app;
}
