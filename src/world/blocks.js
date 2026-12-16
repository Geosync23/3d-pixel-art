// The east end of Larkin Row: the market passage that runs back from the street, the corner diner you look into from outside,
// the street door of the Records Office, and the few people and props the story needs on the street.
// Everything here is added to the one street scene. Numbers come from layout.js so the story data agrees with the geometry.
//
// W is the kit handed over by src/city.js (materials that follow the selected look, the shared registries, and its builders).
import * as THREE from 'three';
import { batcher } from '../engine/build.js';
import { painted, wash, corner } from '../engine/lightpaint.js';
import { DINER, LANE, RECORDS_DOOR } from './layout.js';

const cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s);
const sph = (r, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);

export function buildBlocks(W) {
  const { scene, M, G, T, solid } = W;
  const out = {};
  out.diner = buildDiner(W);
  buildPassage(W);
  buildRecordsDoor(W);
  buildKestrelTotem(W);
  // the woman at the bus stop, who has seen Mrs. Brandt "this week"
  W.person(6.4, 9.8, Math.PI, { umbrella: 0x5c2552, rim: 0xf065a8, coat: 0x34506a, hat: 0x9aa1ad });
  solid.push([6.1, 6.7, 9.5, 10.1]);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Brandt's. A tall single-storey pavilion on the corner, all window: the camera stays outside and looks in over the low
// wall, so the glazing runs up to 5.2 and nothing has glass in it. Local x runs along the street, local z = 0 is the front.
// ---------------------------------------------------------------------------------------------------------------------------
function buildDiner(W) {
  const { scene, M, G, T, solid } = W;
  const g = new THREE.Group();
  g.position.set(DINER.x, 0, DINER.z);
  scene.add(g);
  const hw = DINER.w / 2;        // half the width
  const dp = DINER.depth;        // how far back it goes
  const H = 5.2;                 // top of the window openings, above the floor
  const { B, Bg, flush } = batcher(g, [0, DINER.floor, 0]);

  const STEEL = M(0x9aa1ad);
  const FRAME = M(0x223246);
  const RED = M(0x9a3030);
  const TEAL = M(0x2e9a9c);
  const CREAM = M(0xcfd5dc);
  const DARK = M(0x12141a);
  const WOOD = M(0x4f2e20);

  // the slab it stands on, and a painted checker floor (unlit: it is "lit" by being painted bright)
  B(DINER.w, DINER.floor, dp, M(0x3b404d), 0, -DINER.floor / 2, -dp / 2);
  const floor = painted(DINER.w - 0.3, dp - 0.2, (x, Wd, Hd, ppu) => {
    const s = ppu * 0.5;
    for (let i = 0; i * s < Wd; i++) {
      for (let j = 0; j * s < Hd; j++) {
        x.fillStyle = (i + j) % 2 ? '#b9a878' : '#245057';
        x.fillRect(i * s, j * s, s, s);
      }
    }
    // darker under the window wall and behind the counter, a warm pool down the aisle
    wash(x, Wd, Hd, [[0, 'rgba(8,10,24,0.55)'], [0.3, 'rgba(8,10,24,0.1)'], [0.55, 'rgba(255,214,140,0.12)'], [0.8, 'rgba(8,10,24,0.15)'], [1, 'rgba(8,10,24,0.6)']]);
  }, { ppu: 40, k: 0.8 });
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, DINER.floor + 0.012, -dp / 2);
  g.add(floor);

  // ---- the shell: low riser, thin posts, a deep band above the glazing, a flat roof with a lit edge ----
  const riser = (x0, x1, z) => {
    B(x1 - x0, 0.55, 0.22, TEAL, (x0 + x1) / 2, 0.275, z);
    B(x1 - x0 + 0.04, 0.07, 0.3, STEEL, (x0 + x1) / 2, 0.57, z);
    B(x1 - x0, 0.1, 0.24, STEEL, (x0 + x1) / 2, 0.18, z);
  };
  riser(-3.4, hw, -0.05);
  riser(-hw, -4.8, -0.05);
  for (const px of [-hw + 0.1, -4.8, -3.4, -0.3, 2.3, hw - 0.1]) B(0.16, H, 0.2, FRAME, px, H / 2, -0.05);
  B(DINER.w, 0.07, 0.1, FRAME, 0, 3.3, -0.05);                 // transom bar across the glazing
  // the door: a gap in the riser with a frame, the leaf folded back inside, and OPEN over it
  B(1.4, 0.12, 0.22, FRAME, -4.1, 2.55, -0.05);
  B(0.07, 2.4, 0.95, M(0x6a2020), -4.76, 1.2, -0.55);
  B(0.05, 1.1, 0.6, G(0xf7d58c, 0.8), -4.74, 1.6, -0.55);
  B(0.9, 0.32, 0.06, G(0xf065a8, 1.7), -4.1, 2.9, -0.02);
  B(1.2, 0.03, 0.8, M(0x6a2020), -4.1, 0.02, -0.5);
  B(1.5, 0.08, 0.5, M(0x525866), -4.1, -0.04, 0.3);              // the step
  // lane side (local x = -hw): riser and posts, same as the front
  B(0.22, 0.55, dp, TEAL, -hw + 0.05, 0.275, -dp / 2);
  B(0.3, 0.07, dp, STEEL, -hw + 0.05, 0.57, -dp / 2);
  for (const pz of [-1.3, -2.6, -3.9, -dp + 0.1]) B(0.2, H, 0.16, FRAME, -hw + 0.05, H / 2, pz);
  B(0.1, 0.07, dp, FRAME, -hw + 0.05, 3.3, -dp / 2);
  // band above the windows, roof slab, the lit edge
  B(DINER.w + 0.1, 1.5, 0.3, M(0x2a2e39), 0, H + 0.75, -0.05);     // deep enough to carry the name
  B(0.3, 1.5, dp, M(0x2a2e39), -hw + 0.05, H + 0.75, -dp / 2);
  B(0.3, H + 1.5, dp, M(0x2a2e39), hw - 0.05, (H + 1.5) / 2, -dp / 2);
  B(DINER.w + 0.8, 0.26, dp + 0.5, M(0x3b404d), 0, H + 1.63, -dp / 2 + 0.2);
  B(DINER.w + 0.84, 0.08, 0.08, G(0x7fe0d4, 1.6), 0, H + 1.55, 0.44);
  B(0.08, 0.08, dp + 0.5, G(0x7fe0d4, 1.6), -hw - 0.4, H + 1.55, -dp / 2 + 0.2);
  B(DINER.w - 0.6, 0.06, 0.06, G(0xf065a8, 1.7), 0, H + 0.1, 0.12);                   // a pink tube under the name
  // the inside of the far end wall and the back wall are bright: emitters, like the shop bays
  B(0.06, H, dp - 0.2, G(0xf7d58c, 0.5), hw - 0.22, H / 2, -dp / 2);

  // ---- back wall: painted, with the kitchen pass cut out of it ----
  const back = painted(DINER.w - 0.4, H, (x, Wd, Hd, ppu) => {
    const Y = (y) => Hd - y * ppu;            // world height above the floor -> canvas y
    const X = (lx) => (lx + (DINER.w - 0.4) / 2) * ppu;
    x.fillStyle = '#e9cf8d';
    x.fillRect(0, 0, Wd, Hd);
    // tiles to shoulder height
    x.fillStyle = '#2f8f92';
    x.fillRect(0, Y(1.25), Wd, 1.25 * ppu);
    x.fillStyle = 'rgba(10,30,40,0.35)';
    for (let i = 0; i < Wd; i += ppu * 0.3) x.fillRect(i, Y(1.25), 2, 1.25 * ppu);
    x.fillStyle = '#c7ccd6';
    x.fillRect(0, Y(1.32), Wd, 0.07 * ppu);
    // menu boards
    for (let i = 0; i < 3; i++) {
      const bx = X(-4.2 + i * 1.55);
      x.fillStyle = '#16202e';
      x.fillRect(bx, Y(4.0), 1.3 * ppu, 1.0 * ppu);
      x.fillStyle = '#e9cf8d';
      for (let r = 0; r < 5; r++) x.fillRect(bx + 8, Y(3.88) + r * 9, (0.5 + ((i + r) % 3) * 0.22) * ppu, 3);
      x.fillStyle = '#d6584f';
      x.fillRect(bx + 8, Y(3.95), 0.6 * ppu, 3);
    }
    // the name, painted on the wall the year it opened
    x.fillStyle = '#8e2f2f';
    x.font = `bold ${Math.round(ppu * 0.62)}px Georgia, serif`;
    x.textAlign = 'center';
    x.fillText('Brandt’s', X(2.5), Y(3.55));
    x.font = `${Math.round(ppu * 0.22)}px Georgia, serif`;
    x.fillStyle = '#4a342c';
    x.fillText('PIES · COFFEE · ALL NIGHT', X(2.5), Y(3.2));
    // a clock
    x.fillStyle = '#16202e';
    x.beginPath();
    x.arc(X(-0.2), Y(4.2), 0.32 * ppu, 0, 6.3);
    x.fill();
    x.fillStyle = '#f3ebd7';
    x.beginPath();
    x.arc(X(-0.2), Y(4.2), 0.26 * ppu, 0, 6.3);
    x.fill();
    x.strokeStyle = '#16202e';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(X(-0.2), Y(4.2));
    x.lineTo(X(-0.2) - 0.02 * ppu, Y(4.2) + 0.2 * ppu);
    x.moveTo(X(-0.2), Y(4.2));
    x.lineTo(X(-0.2) + 0.12 * ppu, Y(4.2) - 0.08 * ppu);
    x.stroke();
    // shading: the ceiling end is dimmer, and the corners fall away
    wash(x, Wd, Hd, [[0, 'rgba(20,12,30,0.5)'], [0.35, 'rgba(20,12,30,0.05)'], [1, 'rgba(20,12,30,0.18)']]);
    corner(x, 0, 0, Wd * 0.35, 'rgba(20,12,30,0.6)');
    corner(x, Wd, 0, Wd * 0.3, 'rgba(20,12,30,0.6)');
    // the pass through to the kitchen
    x.clearRect(X(1.0), Y(2.35), 3.0 * ppu, 1.1 * ppu);
  }, { ppu: 40, cutout: true, k: 0.92 });
  back.position.set(0, DINER.floor + H / 2, -dp + 0.06);
  g.add(back);
  // the kitchen behind the pass: a brighter box with a shelf of pans in silhouette and a heat lamp
  B(3.4, 1.6, 0.06, G(0xf7d58c, 1.15), 2.5, 1.8, -dp - 1.2);
  B(3.2, 0.06, 0.4, DARK, 2.5, 2.05, -dp - 1.0);
  for (let i = 0; i < 5; i++) Bg(cyl(0.14, 0.12, 0.16 + (i % 2) * 0.1), DARK, 1.3 + i * 0.6, 2.2, -dp - 1.0);
  B(3.1, 0.08, 0.5, STEEL, 2.5, 1.25, -dp - 0.1);
  B(3.0, 0.05, 0.05, G(0xe89a40, 1.9), 2.5, 2.28, -dp - 0.05);
  for (let i = 0; i < 4; i++) B(0.14, 0.2, 0.02, CREAM, 1.5 + i * 0.5, 2.15, -dp + 0.1);      // order tickets on the rail
  B(0.5, 0.06, 0.4, CREAM, 2.0, 1.32, -dp - 0.1);
  B(0.5, 0.06, 0.4, CREAM, 3.2, 1.32, -dp - 0.1);

  // ---- booths along the front windows: Odile's is the first, by the door ----
  const booth = (bx) => {
    B(1.0, 0.06, 1.1, CREAM, bx, 0.76, -0.85);
    B(1.04, 0.04, 1.14, STEEL, bx, 0.72, -0.85);
    B(0.12, 0.72, 0.12, STEEL, bx, 0.36, -0.85);
    B(0.5, 0.06, 0.5, STEEL, bx, 0.03, -0.85);
    for (const e of [-1, 1]) {
      B(0.5, 0.45, 1.1, RED, bx + e * 0.75, 0.225, -0.85);
      B(0.14, 1.15, 1.1, RED, bx + e * 1.02, 0.575, -0.85);
      B(0.16, 0.05, 1.14, STEEL, bx + e * 1.02, 1.17, -0.85);
    }
    // what every table has
    B(0.1, 0.14, 0.08, STEEL, bx, 0.86, -0.45);
    Bg(cyl(0.03, 0.035, 0.16), M(0xc83838), bx - 0.1, 0.87, -0.45);
    Bg(cyl(0.03, 0.035, 0.14), M(0xf7d58c), bx + 0.1, 0.86, -0.45);
    // a pendant lamp over it
    B(0.03, 2.3, 0.03, DARK, bx, 4.05, -0.85);
    Bg(new THREE.ConeGeometry(0.3, 0.28, 8), M(0x2c7a44), bx, 2.85, -0.85);
    Bg(sph(0.11), G(0xf7d58c, 2.0), bx, 2.72, -0.85);
  };
  for (const bx of [-1.6, 1.0, 3.6]) booth(bx);
  // Odile's table: the reserved card, her cup, the finished crossword
  B(0.26, 0.16, 0.02, G(0xf3ebd7, 0.95), -1.6, 0.87, -1.2, -0.35);
  B(0.26, 0.16, 0.02, G(0xf3ebd7, 0.8), -1.6, 0.87, -1.27, 0.35);
  Bg(cyl(0.11, 0.11, 0.02), CREAM, -1.85, 0.8, -0.8);
  Bg(cyl(0.065, 0.055, 0.1), CREAM, -1.85, 0.85, -0.8);
  B(0.36, 0.02, 0.28, G(0xcfd5dc, 0.75), -1.42, 0.8, -0.72, 0, 0.3);
  B(0.14, 0.022, 0.14, DARK, -1.38, 0.802, -0.7, 0, 0.3);
  // Hale's table: a plate, a fork's worth of pie left, his hat
  Bg(cyl(0.13, 0.13, 0.02), CREAM, 3.75, 0.8, -0.85);
  B(0.1, 0.05, 0.08, M(0x5c2552), 3.75, 0.83, -0.85);
  Bg(cyl(0.065, 0.055, 0.1), CREAM, 3.85, 0.85, -0.55);
  Bg(cyl(0.16, 0.16, 0.02), M(0x3b404d), 3.3, 0.8, -1.1);
  Bg(cyl(0.09, 0.1, 0.1), M(0x3b404d), 3.3, 0.85, -1.1);

  // ---- the counter, its stools, and what stands on it ----
  B(7.6, 1.0, 0.6, TEAL, 0.8, 0.5, -3.7);
  for (let i = 0; i < 13; i++) B(0.05, 0.9, 0.02, STEEL, -2.8 + i * 0.6, 0.5, -3.39);
  B(7.8, 0.07, 0.78, CREAM, 0.8, 1.04, -3.7);
  B(7.84, 0.05, 0.82, STEEL, 0.8, 0.99, -3.7);
  B(7.6, 0.05, 0.08, STEEL, 0.8, 0.22, -3.3);
  for (let sx = -2.5; sx < 4.5; sx += 0.95) {
    B(0.07, 0.72, 0.07, STEEL, sx, 0.36, -2.98);
    Bg(cyl(0.21, 0.21, 0.09), RED, sx, 0.76, -2.98);
    Bg(cyl(0.16, 0.2, 0.04), STEEL, sx, 0.02, -2.98);
  }
  // pie case
  B(0.95, 0.06, 0.5, STEEL, 2.6, 1.1, -3.7);
  B(0.9, 0.42, 0.45, G(0xf7d58c, 0.85), 2.6, 1.34, -3.7);
  B(0.95, 0.04, 0.5, STEEL, 2.6, 1.57, -3.7);
  for (const e of [-1, 1]) B(0.04, 0.46, 0.5, STEEL, 2.6 + e * 0.47, 1.34, -3.7);
  for (let i = 0; i < 3; i++) Bg(cyl(0.12, 0.13, 0.07), M([0x5c2552, 0xb8682e, 0x6a2020][i]), 2.32 + i * 0.28, 1.2, -3.46);
  B(0.22, 0.14, 0.02, G(0xf3ebd7, 0.95), 2.0, 1.15, -3.4, -0.3);
  // the till, and the jar beside it
  B(0.5, 0.34, 0.42, M(0x3b404d), -0.6, 1.25, -3.75);
  B(0.4, 0.14, 0.04, G(0x4fb86a, 1.3), -0.6, 1.36, -3.53);
  Bg(cyl(0.13, 0.13, 0.3), G(0xe89a40, 0.85), -1.5, 1.23, -3.6);
  Bg(cyl(0.135, 0.135, 0.04), STEEL, -1.5, 1.4, -3.6);
  B(0.2, 0.1, 0.02, G(0xf3ebd7, 0.95), -1.5, 1.22, -3.46);
  // cups, a napkin box, a sugar pourer
  for (const [cx, cz] of [[0.4, -3.5], [1.3, -3.55], [3.6, -3.5], [-2.4, -3.55]]) Bg(cyl(0.06, 0.05, 0.09), CREAM, cx, 1.12, cz);
  B(0.12, 0.16, 0.1, STEEL, 0.9, 1.15, -3.85);
  // the back counter under the wall: urns, plates, a toaster
  B(9.6, 0.95, 0.45, M(0x525866), -0.4, 0.475, -dp + 0.3);
  B(9.7, 0.05, 0.5, STEEL, -0.4, 0.97, -dp + 0.3);
  for (const ux of [-2.4, -1.7]) {
    Bg(cyl(0.2, 0.2, 0.6, 10), STEEL, ux, 1.3, -dp + 0.3);
    Bg(cyl(0.21, 0.21, 0.05, 10), DARK, ux, 1.62, -dp + 0.3);
    B(0.05, 0.05, 0.05, G(0xc83838, 2), ux, 1.2, -dp + 0.52);
  }
  for (let i = 0; i < 4; i++) Bg(cyl(0.14, 0.14, 0.03 + i * 0.02), CREAM, -0.4 + i * 0.02, 1.0 + i * 0.03, -dp + 0.3);
  B(0.4, 0.26, 0.26, STEEL, 0.4, 1.12, -dp + 0.3);

  // ---- the jukebox by the lane window, and the photographs on the end wall ----
  B(0.9, 1.3, 0.6, M(0x6a2020), -4.8, 0.65, -4.5);
  Bg(cyl(0.45, 0.45, 0.6, 12), M(0x6a2020), -4.8, 1.3, -4.5, Math.PI / 2);
  B(0.66, 0.5, 0.04, G(0xf7d58c, 1.2), -4.8, 1.15, -4.19);
  B(0.7, 0.08, 0.05, G(0xf065a8, 1.8), -4.8, 0.8, -4.19);
  B(0.7, 0.08, 0.05, G(0x7fe0d4, 1.8), -4.8, 0.62, -4.19);
  B(0.7, 0.3, 0.05, M(0xb8682e), -4.8, 0.3, -4.19);
  const PHOTO = G(0xcfd5dc, 0.62);
  B(0.04, 0.8, 1.0, WOOD, hw - 0.27, 2.2, -2.5);
  B(0.05, 0.66, 0.86, PHOTO, hw - 0.28, 2.2, -2.5);
  B(0.06, 0.3, 0.2, M(0x16202e), hw - 0.29, 2.1, -2.5);                  // the founder in the doorway
  for (let i = 0; i < 8; i++) {
    const pz = -0.7 - i * 0.56;
    const py = i % 2 ? 1.25 : 3.15;
    B(0.04, 0.44, 0.5, WOOD, hw - 0.27, py, pz);
    B(0.05, 0.34, 0.4, PHOTO, hw - 0.28, py, pz);
    B(0.06, 0.12, 0.3, M(0x16202e), hw - 0.29, py - 0.06, pz);
  }
  // coat hooks by the door with one coat on them, and a plant in the far corner
  B(0.06, 0.06, 0.9, WOOD, -hw + 0.2, 1.8, -0.75);
  B(0.12, 0.7, 0.34, M(0x34506a), -hw + 0.26, 1.42, -0.95);
  B(0.4, 0.4, 0.4, M(0x7e4a2c), hw - 0.6, 0.2, -4.2);
  Bg(sph(0.42), M(0x2c7a44), hw - 0.6, 0.95, -4.2);
  Bg(sph(0.3), M(0x1c3a2a), hw - 0.5, 1.4, -4.3);
  flush();

  // the second and third cups, which appear when Pilar "brings two"
  const cups = new THREE.Group();
  g.add(cups);
  const cupKit = batcher(cups, [0, DINER.floor, 0]);
  cupKit.Bg(cyl(0.065, 0.055, 0.1), CREAM, -1.85, 0.855, -0.8);
  cupKit.Bg(cyl(0.11, 0.11, 0.02), CREAM, -1.3, 0.8, -1.0);
  cupKit.Bg(cyl(0.065, 0.055, 0.1), CREAM, -1.3, 0.85, -1.0);
  cupKit.flush();
  cups.visible = false;

  // light: one warm lamp for the people and furniture inside, and pools on the wet pavement outside both window walls
  const lamp = new THREE.PointLight(0xf7d58c, 22, 11, 1.5);
  lamp.position.set(0.4, 3.9, -2.3);
  g.add(lamp);
  const front = W.pool(DINER.w * 1.15, 4.4, 0xf7d58c, 0.3);
  front.position.set(0, 0.275, 1.9);
  g.add(front);
  W.puddles.push(front);
  const side = W.pool(4.2, dp * 1.3, 0xf7d58c, 0.26);
  side.position.set(-hw - 1.9, 0.275, -dp / 2);
  g.add(side);
  W.puddles.push(side);

  // the name on the roof, and the tower the pavilion leans against
  // (not W.sign: its square canvas squeezes a long name into a few pixels. This one is painted at the sign's own shape.)
  const name = painted(6.4, 1.2, (x, Wd, Hd) => {
    x.fillStyle = '#12141a';
    x.fillRect(0, 0, Wd, Hd);
    x.strokeStyle = '#f7d58c';
    x.lineWidth = 4;
    x.strokeRect(4, 4, Wd - 8, Hd - 8);
    x.fillStyle = '#fff2c4';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `bold ${Math.round(Hd * 0.74)}px Arial, sans-serif`;
    x.fillText('BRANDT’S', Wd / 2, Hd * 0.54);
  }, { ppu: 48, k: 1.7 });
  name.position.set(0.6, DINER.floor + H + 0.82, 0.12);
  g.add(name);
  const nameGlow = W.pool(8, 3.2, 0xf7d58c, 0.3);
  nameGlow.position.set(0.6, 0.02, 7.2);
  g.add(nameGlow);
  W.puddles.push(nameGlow);
  W.tower(DINER.x, DINER.z - dp - 5, DINER.w, 38, 10, '#3b404d', ['#e89a40', '#f7d58c', '#9aa1ad'], { mast: true, bays: [], dark: true });

  // who is in tonight
  W.person(DINER.x + 0.6, DINER.z - 4.5, 0, { coat: 0x2e9a9c, hat: 0x2a1a14, y: DINER.floor });                                        // Pilar
  W.person(DINER.x + 4.35, DINER.z - 0.85, -Math.PI / 2, { coat: 0x727988, hat: 0x9aa1ad, y: DINER.floor - 0.17, pose: SIT });       // Mr. Hale
  W.person(DINER.x + 1.6, DINER.z - 2.98, Math.PI, { coat: 0x4f2e20, hat: 0x12141a, y: DINER.floor + 0.14, pose: SIT });             // a regular at the counter

  // what she cannot walk through (world coordinates): the booths, and the counter with everything behind it
  solid.push([DINER.x - 2.6, DINER.x + 4.7, DINER.z - 1.5, DINER.z - 0.1]);
  solid.push([DINER.x - 3.1, DINER.x + hw, DINER.z - dp, DINER.z - 3.1]);
  solid.push([DINER.x - hw, DINER.x - 4.3, DINER.z - dp, DINER.z - 4.1]);
  return { group: g, cups, lamp };
}
const SIT = { tL: -1.5, kL: 1.5, tR: -1.5, kR: 1.5, spine: 0.05 };

// ---------------------------------------------------------------------------------------------------------------------------
// Larkin Passage: a paved square that runs back from the street between the row houses and the diner. The market sets up
// here at seven; tonight the stalls are tied down under tarpaulins and the lanterns are still strung across.
// ---------------------------------------------------------------------------------------------------------------------------
function buildPassage(W) {
  const { scene, M, G, T, solid } = W;
  const x0 = LANE.x0 - 1;
  const x1 = LANE.x1 + 1;
  const cx = (x0 + x1) / 2;
  const len = LANE.z1 - LANE.z0 - 3.9;                 // from the back of the pavement to the wall that closes it
  // the ground: cobbles, at pavement height
  const cobble = W.canvasTex(256, (x, s) => {
    x.fillStyle = '#474c5a';
    x.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const v = 62 + Math.floor(Math.random() * 26);
        x.fillStyle = `rgb(${v},${v + 4},${v + 14})`;
        x.fillRect(c * 32 + (r % 2) * 16 + 2, r * 32 + 2, 28, 28);
      }
    }
  }, 1);
  cobble.repeat.set((x1 - x0) / 4, len / 4);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.25, len), T(0xffffff, { map: cobble }));
  ground.position.set(cx, 0.125, -7.5 - len / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  const g = new THREE.Group();
  scene.add(g);
  const { B, Bg, flush } = batcher(g, [0, 0.25, 0]);
  const POLE = M(0x2a2e39);
  const WOOD = M(0x7e4a2c);
  // a market stall with its tarpaulin tied down: table, four poles, a rolled awning, and the cover roped over the goods
  const stall = (sx, sz, tarp, along) => {
    const w = along ? 1.2 : 2.6;
    const d = along ? 2.6 : 1.2;
    B(w, 0.85, d, WOOD, sx, 0.425, sz);
    B(w + 0.16, 0.5, d + 0.16, M(tarp), sx, 1.08, sz);
    B(w * 0.7, 0.22, d * 0.7, M(tarp), sx, 1.42, sz);
    for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(0.07, 2.5, 0.07, POLE, sx + ex * w / 2, 1.25, sz + ez * d / 2);
    B(along ? 0.24 : w + 0.3, 0.24, along ? d + 0.3 : 0.24, M(0xcfd5dc), sx, 2.5, sz - (along ? 0 : d / 2));
    B(w + 0.2, 0.04, 0.04, M(0xcfd5dc), sx, 0.95, sz + d / 2 + 0.09);
    solid.push([sx - w / 2, sx + w / 2, sz - d / 2, sz + d / 2]);
  };
  // (the elevated railway cuts across the view of everything deeper than about z = -17, so what matters is kept nearer than that)
  stall(51.4, -10.4, 0x34506a, true);
  stall(58.0, -16.2, 0x2c7a44, false);
  stall(53.6, -20.6, 0x6a2020, false);
  stall(57.4, -20.8, 0x5c2552, false);
  // crates and a handcart
  for (const [bx, bz, n] of [[59.9, -13.2, 3], [60.3, -14.1, 2], [50.3, -19.4, 2]]) {
    for (let i = 0; i < n; i++) B(0.7, 0.42, 0.5, i % 2 ? M(0x4f2e20) : WOOD, bx + (i % 2) * 0.06, 0.21 + i * 0.43, bz);
    solid.push([bx - 0.4, bx + 0.4, bz - 0.3, bz + 0.3]);
  }
  B(1.4, 0.1, 0.8, WOOD, 58.6, 0.55, -10.4);
  B(1.4, 0.3, 0.06, WOOD, 58.6, 0.72, -10.0);
  B(1.4, 0.3, 0.06, WOOD, 58.6, 0.72, -10.8);
  for (const e of [-1, 1]) Bg(cyl(0.32, 0.32, 0.07, 10), POLE, 58.6, 0.32, -10.4 + e * 0.46, Math.PI / 2);
  B(0.9, 0.05, 0.05, POLE, 59.7, 0.7, -10.4, 0, 0, 0.25);
  solid.push([57.9, 59.5, -10.9, -9.9]);
  // the bins: sixteen lots, four bins to a wall, each with its number on a white label
  for (let i = 0; i < 4; i++) {
    const bz = -15.5 - i * 0.66;
    Bg(cyl(0.3, 0.26, 0.9, 8), M(0x3b404d), 49.75, 0.45, bz);
    Bg(cyl(0.32, 0.32, 0.06, 8), M(0x2a2e39), 49.75, 0.93, bz);
    B(0.02, 0.2, 0.22, G(0xf3ebd7, 0.85), 50.06, 0.55, bz);
  }
  solid.push([49.3, 50.1, -17.8, -15.1]);
  // a tree in a tub and a bench, in the middle of the square
  B(1.5, 0.55, 1.5, M(0x727988), 55.5, 0.275, -13.4);
  Bg(cyl(0.1, 0.15, 1.8, 6), M(0x4f2e20), 55.5, 1.4, -13.4);
  Bg(sph(1.1), M(0x2c5a3a), 55.5, 2.9, -13.4);
  Bg(sph(0.7), M(0x2c7a44), 55.9, 3.5, -13.6);
  B(1.7, 0.1, 0.45, WOOD, 55.5, 0.5, -12.2);
  for (const e of [-1, 1]) B(0.1, 0.5, 0.4, POLE, 55.5 + e * 0.7, 0.25, -12.2);
  solid.push([54.7, 56.3, -14.2, -12.0]);
  // lanterns strung across, wall to wall
  const LAN = [G(0xc83838, 1.5), G(0xe89a40, 1.5), G(0xf7d58c, 1.4)];
  for (const [lz, ly] of [[-9.6, 4.9], [-14.2, 4.6], [-19.0, 4.8]]) {
    B(x1 - x0, 0.03, 0.03, POLE, cx, ly + 0.25, lz);
    for (let i = 0, n = 10; i < n; i++) {
      const lx = x0 + 0.8 + i * (x1 - x0 - 1.6) / (n - 1);
      const sag = Math.sin(i / (n - 1) * Math.PI) * 0.45;
      B(0.02, 0.25 + sag, 0.02, POLE, lx, ly + 0.12 - sag / 2, lz);
      Bg(sph(0.17, 6, 5), LAN[(i + Math.round(lz)) % 3 < 0 ? 0 : (i + Math.abs(Math.round(lz))) % 3], lx, ly - sag - 0.1, lz);
    }
  }
  // the wall that closes the far end: a roller shutter, a lit service door, a fence across the gap
  B(4.2, 3.0, 0.12, M(0x525866), 53.5, 1.5, -22.9);
  for (let i = 0; i < 9; i++) B(4.2, 0.04, 0.14, M(0x3b404d), 53.5, 0.3 + i * 0.33, -22.9);
  B(1.1, 2.2, 0.1, M(0x1b5a60), 57.6, 1.1, -22.92);
  B(0.5, 0.3, 0.12, G(0xf7d58c, 1.5), 57.6, 2.6, -22.9);
  for (let fx = 59.2; fx < x1; fx += 0.28) B(0.06, 2.4, 0.06, POLE, fx, 1.2, -22.8);
  B(x1 - 59.1, 0.07, 0.07, POLE, (x1 + 59.1) / 2, 2.1, -22.8);
  // the side door of the diner's tower, with a wall lamp and milk crates
  B(0.1, 2.2, 1.0, M(0x4f2e20), x1 - 0.02, 1.1, -15.6);
  B(0.14, 0.26, 0.4, G(0xf7d58c, 1.7), x1 - 0.06, 2.7, -15.6);
  for (let i = 0; i < 3; i++) B(0.45, 0.36, 0.45, M(i % 2 ? 0x2e9a9c : 0xc83838), x1 - 0.4, 0.18 + i * 0.37, -16.8);
  // lit windows low on the row houses' side wall: the tailor works late, and somebody upstairs is awake
  B(0.08, 1.5, 2.2, G(0x7fe0d4, 0.95), x0 + 0.02, 1.7, -13.6);
  B(0.12, 1.6, 0.1, POLE, x0 + 0.05, 1.7, -13.6);
  B(0.12, 0.1, 2.3, POLE, x0 + 0.05, 2.45, -13.6);
  B(0.3, 0.9, 0.5, M(0x12141a), x0 + 0.3, 1.4, -14.0);                 // a dressmaker's dummy in the window
  B(0.08, 1.1, 1.0, G(0xf7d58c, 0.9), x0 + 0.02, 5.2, -10.4);
  B(0.08, 1.1, 1.0, G(0xe89a40, 0.8), x0 + 0.02, 5.2, -15.2);
  // a wall lamp on the row houses' side
  B(0.4, 0.08, 0.08, POLE, x0 + 0.2, 4.2, -16.4);
  B(0.3, 0.2, 0.3, G(0xf0b060, 1.8), x0 + 0.5, 4.1, -16.4);
  flush({ shadows: true });

  // light, all of it faked: warm pools under the lantern lines and the lamps, one cold reflection of the diner's roof edge
  for (const [px, pz, w, d, col, op] of [[cx, -9.6, 12, 4.4, 0xe89a40, 0.5], [cx, -14.2, 12, 4.4, 0xe89a40, 0.46], [cx, -19.0, 12, 4.4, 0xe89a40, 0.5], [x0 + 1.6, -16.4, 6, 6, 0xf0b060, 0.6], [x1 - 1.6, -15.6, 5, 5, 0xf7d58c, 0.55], [57.6, -21.4, 4.4, 3.6, 0xf7d58c, 0.5], [x0 + 1.6, -13.6, 5, 4, 0x7fe0d4, 0.34], [x1 - 2.4, -9.4, 4, 6, 0xf7d58c, 0.3]]) {
    const p = W.pool(w, d, col, op);
    p.position.set(px, 0.275, pz);
    scene.add(p);
  }
  W.sign(x0 + 0.2, 7.0, -13.6, 1.2, 4.8, 'TAILOR', 0x7fe0d4, { vertical: true, dark: true, ry: Math.PI / 2, px: 3, pz: -40 });
}

// The street door of the Records Office, in the gap between the laundry's tower and the row houses.
function buildRecordsDoor(W) {
  const { scene, M, G } = W;
  const g = new THREE.Group();
  scene.add(g);
  const { B, flush } = batcher(g, [RECORDS_DOOR.x, 0.25, RECORDS_DOOR.z]);
  B(1.7, 3.3, 0.3, M(0x2a2e39), 0, 1.65, 0.2);
  B(1.15, 2.4, 0.12, M(0x1c3a2a), 0, 1.2, 0.36);
  B(0.5, 0.8, 0.06, G(0xf7d58c, 0.75), 0, 1.75, 0.42);
  B(1.15, 0.45, 0.08, G(0xf7d58c, 1.3), 0, 2.72, 0.38);
  B(0.07, 0.07, 0.07, G(0xe89a40, 1.8), 0.42, 1.2, 0.45);
  B(0.34, 0.2, 0.04, G(0xf3ebd7, 0.9), -0.98, 1.7, 0.37);
  B(1.5, 0.1, 0.6, M(0x525866), 0, 0.05, 0.6);
  flush();
  const p = W.pool(3.2, 3, 0xf7d58c, 0.3);
  p.position.set(RECORDS_DOOR.x, 0.275, RECORDS_DOOR.z + 1.8);
  scene.add(p);
  W.sign(RECORDS_DOOR.x, 5.2, RECORDS_DOOR.z + 0.3, 0.8, 3.2, 'RECORDS', 0xf7d58c, { vertical: true, dark: true, pz: -40 });
}

// A Kestrel information pillar on the near pavement: the billboard's slogan again, at eye level.
function buildKestrelTotem(W) {
  const { scene, M, solid } = W;
  const x = -3.0;
  const z = 9.6;
  const g = new THREE.Group();
  g.position.set(x, 0.25, z);
  scene.add(g);
  const { B, flush } = batcher(g);
  B(0.8, 2.7, 0.26, M(0x12141a), 0, 1.35, 0);
  B(1.0, 0.12, 0.4, M(0x2a2e39), 0, 0.06, 0);
  flush({ shadows: true });
  const face = W.canvasTex(128, (c, s) => {
    c.fillStyle = '#04141a';
    c.fillRect(0, 0, s, s);
    c.strokeStyle = '#fff';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(s / 2, 40, 24, 0, 6.3);
    c.stroke();
    c.beginPath();
    c.arc(s / 2, 40, 9, 0, 6.3);
    c.stroke();
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = 'bold 22px Arial, sans-serif';
    c.fillText('KESTREL', s / 2, 92);
    c.font = 'bold 10px Arial, sans-serif';
    c.fillText('A SAFER TOMORROW', s / 2, 110);
  });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 2.2), new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color(0x7fe0d4).multiplyScalar(1.5) }));
    m.position.set(0, 1.45, s * 0.14);
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
  }
  for (const s of [-1, 1]) {
    const p = W.pool(3, 2.6, 0x7fe0d4, 0.3);
    p.position.set(x, 0.275, z + s * 1.2);
    scene.add(p);
  }
  solid.push([x - 0.45, x + 0.45, z - 0.2, z + 0.2]);
}
