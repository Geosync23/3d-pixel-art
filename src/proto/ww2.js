// WW2 vignette: a muddy field at overcast dawn, one soldier, a machine gun sweeping from off the right edge.
// Mechanic: cover. Tap a cover spot to dash to it; being in the open during a burst fills the "pinned" meter.
// Foxholes and craters are real holes in a height-field ground, so the soldier is physically below ground level in them.
import * as THREE from 'three';
import { createWorld } from './ballistics.js';
import { makeSlots, bestSlot, findFirePos, clearFrom, fighter, fighterTick, createFirefight, STAND_H } from './firefight.js';
import { rifle, makeCtx, human } from '../model-kit.js';
import { createApp, batcher, heightField, groundGlow, pointerInput, cameraRig, character, caption, hud, blink, valueNoise, css } from './kit.js';
import { WW2, WW2_LOOKS, flat } from './palettes.js';

// The ramps of the selected look. Scene code names colours by ramp and step (P.mud[4]), so it follows whichever look is chosen.
let P = WW2;
const LINES = [230, 360, 480, 640];

// play area the soldier may stand in
const BOUNDS = { x0: -15.5, x1: 15, z0: -6.2, z1: 6.6 };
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
  const lookName = WW2_LOOKS[options[0]] ? options[0] : 'dawn';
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
    background: LOOK.bg,
    fog: { color: LOOK.bg, near: 96, far: 132 },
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
  blockOn(GUN.x - 1.1, GUN.x - 0.7, GUN.z - 1.8, GUN.z + 1.8, 0.62);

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
  KC.flush();
  for (const c of extraCover) blockOn(c.fp.minX, c.fp.maxX, c.fp.minZ, c.fp.maxZ, c.h);

  // ---- where people may stand ----
  const inBounds = (x, z) => x >= BOUNDS.x0 && x <= BOUNDS.x1 && z >= BOUNDS.z0 && z <= BOUNDS.z1;
  const blocked = (x, z) => !inBounds(x, z) || world.blocked(x, z);
  const ENEMY_AREA = { x0: -15, x1: 21, z0: -6.2, z1: 6.6 };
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

  // ---------- the wounded man in the far crater: the goal ----------
  const ctx = makeCtx(scene);
  const uniform = { skin: T(P.skin[1]), top: T(P.olive[4]), pants: T(P.olive[3]), boot: T(P.mud[0]), glove: T(P.skin[0]) };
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
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.16), T(P.mud[7]));
  pack.position.set(0, 0.34, -0.17);
  pack.castShadow = true;
  sol.model.spine.add(pack);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.07, 0.3), T(P.mud[7]));
  belt.position.set(0, 0.07, 0);
  sol.model.spine.add(belt);
  sol.blocked = blocked;
  sol.faceYaw = FACE_GUN;

  // ---------- state ----------
  // The rifle: eight rounds, about three a second while the trigger is held, two seconds to push in a new clip.
  const RIFLE = { mag: 8, cadence: 0.33, reload: 2.0, dmg: 60 };
  const BOUND = 10.5;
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
    covers,
    slots,
    world,
    soldier: sol,
    player: PL,
    note: '',
  };
  app.state = S;
  const say = caption(app, (out) => sol.headPos(out));
  const hpMeter = hud.meter('health', 10);
  const meter = hud.meter('pinned', 10);
  const roundsTag = hud.tag('rounds 8');
  const hostTag = hud.tag('hostiles 5');
  const gunTag = hud.tag('gun: quiet');
  const noteTag = hud.tag('');
  let noteT = 0;
  const note = (text, seconds = 1.4) => {
    S.note = text;
    noteT = seconds;
    noteTag.set(text, true);
  };
  hud.title('Dawn field · cover and fire', 'tap nearby cover to bound to it · touch and hold to fire where you point · he never fires into his own cover');

  // ---------- bullets you can see: tracers, muzzle flashes, dirt and chips ----------
  const tracerMat = { player: G(P.fire[4], 1.6), enemy: G(P.fire[3], 1.7) };
  const tracers = [];
  for (let i = 0; i < 20; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 1), tracerMat.enemy);
    mesh.visible = false;
    scene.add(mesh);
    tracers.push({ mesh, from: new THREE.Vector3(), to: new THREE.Vector3(), age: 0, life: 0, live: false, hit: null });
  }
  const puffs = [];
  for (let i = 0; i < 14; i++) {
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
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.34), G(P.fire[4], 1.7));
    mesh.visible = false;
    scene.add(mesh);
    flashes.push({ mesh, t: 0 });
  }
  const muzzleLight = new THREE.PointLight(P.fire[3], 0, 9, 1.5);
  scene.add(muzzleLight);
  let muzzleT = 0;
  let flashI = 0;
  const fxApi = {
    tracer(from, to, team, hit) {
      const tr = tracers.find((q) => !q.live) || tracers[0];
      tr.live = true;
      tr.age = 0;
      tr.from.copy(from);
      tr.to.set(to.x, to.y, to.z);
      const len = tr.from.distanceTo(tr.to);
      tr.life = Math.max(0.05, len / 95);
      tr.mesh.material = tracerMat[team] || tracerMat.enemy;
      tr.mesh.scale.z = Math.min(2.8, Math.max(0.6, len * 0.5));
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
        if (tr.hit && tr.hit.kind !== 'char') impact(tr.hit, tr.hit.kind);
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
  const nearMiss = (weight = 1) => {
    S.nearMisses++;
    if (S.mode !== 'free') return;
    S.pinned += (exposed() ? 0.13 : 0.035) * weight;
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
    onNearMiss: () => nearMiss(1),
    onAlert: (seen) => say.once('alert', seen ? 'They have seen me.' : 'They heard that. They know roughly where.'),
    onEnemyHit: () => note('hit', 0.6),
    onEnemyDown: () => say.once('down', 'He dropped. I did not see his face.'),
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
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), G(P.fire[2], 1.6));
    mark.visible = false;
    scene.add(mark);
    telegraphs.push(mark);
  }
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
      note('hit', 0.6);
      if (this.hp > 0) return;
      this.dead = true;
      gunnerCh.down();
      say.say('The gun has stopped. The field sounds enormous.');
    },
  };
  fighter(gunnerCh, { world, groundY, team: 'enemy', owner: gunner });
  ff.extras.push(gunner);
  S.gunner = gunner;
  const mg = { timer: 3.0, firing: false, left: 0, shot: 0, sweep: 0, dir: 1, span: 1 };
  S.mg = mg;
  const mgFrom = new THREE.Vector3(GUN.x - 1.5, groundY(GUN.x - 1.5, GUN.z) + GUN.y, GUN.z);
  const mgDir = new THREE.Vector3();
  const mgFire = () => {
    // the aim walks across the field; some rounds lean toward a man the crew can see in the open, never straight onto him
    let ax = THREE.MathUtils.clamp(sol.x + rng.range(-7, 7), -16, 16);
    let az = THREE.MathUtils.lerp(-7, 7, mg.dir > 0 ? mg.sweep : 1 - mg.sweep) + rng.range(-0.8, 0.8);
    if (exposed() && ff.time - ff.intel.sawT < 2.5 && rng() < 0.4) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(0.8, 2.4);
      ax = sol.x + Math.cos(a) * r;
      az = sol.z + Math.sin(a) * r;
    }
    mgDir.set(ax, groundY(ax, az) - 0.1, az).sub(mgFrom).normalize();
    ff.fireBullet({ origin: mgFrom, dir: mgDir, team: 'enemy', dmg: 9, muzzle: mgFrom });
  };
  app.onTick((t, dt) => {
    gunner.suppress = Math.max(0, gunner.suppress - dt * 0.5);
    const crewUp = !gunner.dead && gunner.suppress < 0.6 && S.mode !== 'down';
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
      mg.shot -= dt;
      if (mg.shot <= 0) {
        mg.shot = 0.09;
        mgFire();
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

  // ---------- the soldier's orders: bound to cover, move in the open, fire ----------
  const eye = new THREE.Vector3();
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
    sol.stance = 'kneel';
    if (!slot) return;
    PL.inCover = true;
    PL.sameSlotT = 0;
    PL.lastSlot = slot;
    if (S.mode === 'driven') S.mode = 'free';
    const cover = slot.cover;
    if (cover.goal && !S.done) {
      S.done = true;
      say.say('Got you. Easy. We sit tight till the light goes.');
      hud.hint('you reached him · keep your heads down, or finish it from here');
    } else if (cover !== start) {
      say.once('cover', cover.ground ? 'Down. Below the ground it is almost quiet.' : 'Down. Breathe. Count the bursts.');
    }
  };
  // Dropship's orderCover: pick the slot of this cover that hides him best from everyone who could shoot
  const orderCover = (cover, tap, force = false) => {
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

  // Where the finger points in the world: the first ground or block under it.
  const viewDir = new THREE.Vector3();
  const rayFrom = new THREE.Vector3();
  const fingerPoint = (x, y) => {
    const plane = app.groundAt(x, y, 0);
    if (!plane) return null;
    app.camera.getWorldDirection(viewDir);
    rayFrom.copy(plane).addScaledVector(viewDir, -70);
    const hit = world.raycast(rayFrom, viewDir, 160, { chars: false });
    return hit ? new THREE.Vector3(hit.point.x, hit.point.y + 0.05, hit.point.z) : plane;
  };
  const targets = () => {
    const list = ff.enemies.filter((e) => !e.dead);
    if (!gunner.dead) list.push(gunner);
    return list;
  };
  const chestTmp = new THREE.Vector3();
  const pickTarget = (x, y, px = 38) => app.pick(targets(), x, y, (e) => e.ch.chest(chestTmp).toArray(), px);
  // Dropship's "aim past them": the line of fire runs from him through the finger; a hostile that line crosses is the target
  const onLine = (point) => {
    const dx = point.x - sol.x;
    const dz = point.z - sol.z;
    const len = Math.hypot(dx, dz);
    if (len < 1) return null;
    let best = null;
    let bestAlong = len + 0.6;
    for (const e of targets()) {
      const ex = e.ch.x - sol.x;
      const ez = e.ch.z - sol.z;
      const along = (ex * dx + ez * dz) / len;
      const off = Math.abs(ex * dz - ez * dx) / len;
      if (along > 1 && along < bestAlong && off < 0.8) {
        bestAlong = along;
        best = e;
      }
    }
    return best;
  };
  // pick the visible part of a target: chest first, then head
  const headTmp = new THREE.Vector3();
  const smartAim = (from, e, out) => {
    e.ch.chest(out);
    if (world.losClear(from, out)) return out;
    e.ch.head(headTmp);
    if (world.losClear(from, headTmp)) return out.copy(headTmp);
    return out;
  };
  const setAim = (x, y) => {
    const e = pickTarget(x, y);
    const point = e ? null : fingerPoint(x, y);
    PL.target = e || (point && onLine(point)) || null;
    if (point) PL.aim.copy(point);
    PL.hasAim = !!(PL.target || point);
  };

  // ---------- input ----------
  pointerInput(app, {
    onTap: ({ x, y, ground }) => {
      if (S.mode !== 'free') return;
      // a hostile under the finger: two quick rounds
      if (pickTarget(x, y)) {
        setAim(x, y);
        PL.burstLeft = 2;
        return;
      }
      const cover = app.pick(covers, x, y, (c) => [c.x, Math.max(c.y, 0) + 0.6, c.z], 52);
      if (cover) {
        // one bound is about ten metres; cover farther off is only something to shoot at
        if (Math.hypot(cover.x - sol.x, cover.z - sol.z) <= BOUND) orderCover(cover, ground || cover);
        else {
          setAim(x, y);
          PL.burstLeft = 2;
          note('too far for one bound', 1.2);
        }
        return;
      }
      if (!ground) return;
      if (Math.hypot(ground.x - sol.x, ground.z - sol.z) <= BOUND) orderMove(ground.x, ground.z);
    },
    // touch and hold: fire at the point under the finger, for as long as it is held
    onHold: ({ x, y, seconds }) => {
      if (S.mode !== 'free' || seconds < 0.22) return;
      PL.fireHeld = true;
      PL.finger = { x, y };
    },
    onRelease: () => {
      PL.fireHeld = false;
      PL.finger = null;
    },
  });
  hud.button('Reload', () => reload());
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

  // ---------- the soldier, every frame (Dropship's Player.update) ----------
  const aimLine = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1), new THREE.MeshBasicMaterial({ color: P.sky[6], transparent: true, opacity: 0.5, depthWrite: false }));
  aimLine.visible = false;
  aimLine.frustumCulled = false;
  scene.add(aimLine);
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const muzzle = new THREE.Vector3();
  const onRun = () => !PL.inCover && sol.moving;
  const walkOK = (x, z) => !blocked(x, z);
  const floorAt = () => sol.y - sol.liftNow;
  const shoot = () => {
    origin.set(sol.x, PL.inCover ? PL.peek.h : floorAt() + STAND_H, sol.z);
    dir.subVectors(PL.aim, origin).normalize();
    // steady from cover, loose kneeling in the open, wild on the run; a little worse as he hurries
    const sp = onRun() ? 0.085 : !PL.inCover ? 0.03 : 0.004 + Math.min(0.012, PL.heat * 0.004);
    PL.heat = Math.min(6, PL.heat + 1);
    dir.x += rng.range(-sp, sp);
    dir.y += rng.range(-sp, sp) * 0.6;
    dir.z += rng.range(-sp, sp);
    dir.normalize();
    muzzle.copy(origin).addScaledVector(dir, 0.95);
    ff.fireBullet({ origin, dir, team: 'player', dmg: RIFLE.dmg, muzzle });
    fxApi.muzzle(muzzle);
    PL.shotT = app.time;
    PL.ammo--;
    PL.burstLeft = Math.max(0, PL.burstLeft - 1);
    PL.fireCd = RIFLE.cadence;
    if (PL.ammo <= 0) reload();
  };
  app.onTick((t, dt) => {
    fighterTick(sol, dt);
    fighterTick(gunnerCh, dt);
    for (const e of ff.enemies) fighterTick(e.ch, dt);
    if (S.mode === 'down') return;
    PL.sinceHit += dt;
    if (PL.sinceHit > 3.5) PL.hp = Math.min(100, PL.hp + 20 * dt);
    if (PL.reloadT > 0) {
      PL.reloadT -= dt;
      if (PL.reloadT <= 0) PL.ammo = RIFLE.mag;
    }
    PL.fireCd -= dt;
    PL.heat = Math.max(0, PL.heat - dt * 2);
    if (PL.inCover) PL.sameSlotT += dt;

    // the trigger: a held finger re-aims every frame; a scripted hold does the same for the headless check
    if (PL.script) {
      PL.fireHeld = true;
      if (PL.script.ch) {
        PL.target = PL.script;
        PL.hasAim = true;
      } else {
        PL.target = null;
        PL.aim.copy(PL.script);
        PL.hasAim = true;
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
      eye.set(sol.x, (PL.inCover && PL.peekOK ? PL.peek.h : floorAt() + STAND_H), sol.z);
      if (PL.target) smartAim(eye, PL.target, PL.aim);
      PL.peekHold = 0.45;
      if (PL.inCover) {
        PL.peekT -= dt;
        if (!PL.peeking || PL.peekT <= 0 || PL.lastAim.distanceToSquared(PL.aim) > 0.6) {
          PL.peekT = 0.25;
          PL.lastAim.copy(PL.aim);
          // keep the current firing position while it still works; otherwise find a new one
          const keep = PL.peeking && PL.peekOK && clearFrom(world, PL.slot.pos.x + PL.peek.ox, PL.peek.h, PL.slot.pos.z + PL.peek.oz, PL.aim);
          if (!keep) {
            PL.peekOK = findFirePos(world, PL.slot, PL.aim, walkOK, PL.peek);
            if (!PL.peekOK) {
              PL.peek.ox = 0;
              PL.peek.oz = 0;
              PL.peek.lift = 0;
              note('no clear shot from this cover', 1.2);
            }
          }
          PL.peeking = true;
        }
      }
      const up = !PL.inCover || PL.peekOK;
      const settled = !PL.inCover || Math.hypot(sol.x - PL.slot.pos.x - PL.peek.ox, sol.z - PL.slot.pos.z - PL.peek.oz) < 0.22;
      const risen = !PL.inCover || Math.abs(sol.liftNow - PL.peek.lift) < 0.12;
      firingUp = up;
      if (up && settled && risen && PL.fireCd <= 0 && (PL.aimT || 0) > 0.18) shoot();
      PL.aimT = (PL.aimT || 0) + dt;
    } else {
      PL.aimT = 0;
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
      sol.stance = isUp ? 'combat' : mg.firing || S.pinned > 0.5 ? 'duck' : 'kneel';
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
    // the line of fire, from the muzzle to wherever the finger is
    const show = wants && firingUp && !onRun() && PL.reloadT <= 0;
    aimLine.visible = show && blink(t, 12);
    if (show) {
      origin.set(sol.x, PL.inCover ? PL.peek.h : floorAt() + STAND_H, sol.z);
      dir.subVectors(PL.aim, origin);
      const len = dir.length();
      aimLine.position.copy(origin).addScaledVector(dir, 0.5);
      aimLine.lookAt(PL.aim);
      aimLine.scale.z = len;
    }

    // digging advances while he stays put in the open
    if (S.digProgress > 0) {
      if (PL.inCover || sol.moving || S.mode !== 'free') S.digProgress = 0;
      else {
        S.digProgress += dt;
        if (S.digProgress >= DIG_SECONDS) S.finishDig();
      }
    }

    // suppression: near misses raise it (see nearMiss); it also climbs while he stands in a burst, and drains in cover
    if (S.mode === 'free') {
      if (mg.firing && !PL.inCover) S.pinned += dt * 0.3;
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
      say.once('pinned', 'No. Not through that. Back.');
      if (!orderCover(PL.lastSlot.cover, PL.lastSlot.pos, true)) S.mode = 'free';
    }

    if (!S.done && Math.hypot(sol.x - goalCover.x, sol.z - goalCover.z) < 7.5) say.once('sight', 'I see you. Stay still. I am coming to you.');
    const left = ff.enemies.filter((e) => !e.dead).length;
    if (left === 0 && gunner.dead) say.once('quiet', 'Nobody is shooting. I had forgotten what that was like.');

    // HUD
    hpMeter.set(PL.hp / 100);
    meter.set(S.pinned);
    roundsTag.set(PL.reloadT > 0 ? 'reloading' : `rounds ${PL.ammo}`, PL.reloadT > 0 || PL.ammo <= 2);
    hostTag.set(`hostiles ${left}`);
    noteT -= dt;
    if (noteT <= 0 && S.note) {
      S.note = '';
      noteTag.set('', false);
    }

    // markers: cover within one bound blinks slowly, in steps; hidden on the cover he is using
    const mine = PL.slot && PL.slot.cover;
    for (const c of covers) {
      const reach = Math.hypot(c.x - sol.x, c.z - sol.z) <= BOUND && inBounds(c.x, c.z);
      c.marker.visible = c !== mine && (c.goal ? blink(t, 3) : reach && Math.floor(t * 2) % 4 !== 0);
    }
    // warnings over riflemen who are up and about to fire
    ff.enemies.forEach((e, i) => {
      const m = telegraphs[i];
      m.visible = e.telegraph && !e.dead && blink(t, 9);
      if (m.visible) m.position.set(e.ch.x, e.ch.y + 2.9, e.ch.z);
    });
  });
  // the riflemen think after the soldier has moved
  app.onTick((t, dt) => ff.update(t, dt));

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
    sol.stance = 'kneel';
    fade.style.opacity = '0';
    say.say('Not like that. Again, and slower.');
  });

  // ---------- camera: follows him, leaning toward the enemy side so there is something to aim at ----------
  const rig = cameraRig(app, { rate: 3 });
  app.onTick(() => rig.lookAt(sol.x + 3, 1.0, sol.z));
  S.rig = rig;
  return app;
}
