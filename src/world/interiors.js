// The two places the story cuts to: room nine at the Larkin Hotel, and the Records sub-office up one flight of stairs.
// They are built in the same scene as the street but far away on +z, so nothing of one shows from the other.
//
// Both are lit with the "light as geometry" technique described in src/engine/lightpaint.js: painted walls and floors,
// additive patches where light lands, faint shafts in the air, dark quads for shadow, and no point lights at all.
// Each builder returns:
//   group              the room
//   light              { sky, ground, hemi, key, keyK, dir }: what the scene's hemisphere and key light are set to in here
//   tick(t, flags)     called every frame while the player is inside; returns the key light's level (0..1) for this frame
//   solids             boxes she cannot walk through, in world coordinates
import * as THREE from 'three';
import { batcher } from '../engine/build.js';
import { painted, wash, corner, paneMask, poolMask, shaftMask, patch, shaft, shadow, createRig, neonOn } from '../engine/lightpaint.js';
import { ROOM9, RECORDS } from './layout.js';

const cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s);
const sph = (r, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);
const PINK = 0xf85aac;
const CYAN = 0x77e9da;
const AMBER = 0xf4a03d;

// a framed sheet of paper on a wall: used for the receipts in room nine and the notices in the office
const frame = (B, M, G, x, y, z, w, h, onX, paper = 0xcfd5dc, k = 0.5) => {
  if (onX) {
    B(0.04, h + 0.08, w + 0.08, M(0x2a1a14), x, y, z);
    B(0.05, h, w, G(paper, k), x + 0.005, y, z);
  } else {
    B(w + 0.08, h + 0.08, 0.04, M(0x2a1a14), x, y, z);
    B(w, h, 0.05, G(paper, k), x, y, z + 0.005);
  }
};

// The city outside, for a room that is cut open: one big painted plane of dark towers with a few lit windows, stood well behind
// the back wall. It shows through the window and rises behind the walls, so the room sits against the night and not in a void.
// extra(ctx, W, H, ppu) draws whatever this particular room must be able to see.
function nightCity(w, h, towers, extra) {
  return painted(w, h, (x, Wd, Hd, ppu) => {
    x.fillStyle = '#090a13';
    x.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < towers; i++) {
      const bw = Wd / towers;
      const bx = i * bw;
      const bh = Hd * (0.5 + ((i * 37) % 45) / 100);
      x.fillStyle = ['#111628', '#0e1222', '#131a30'][i % 3];
      x.fillRect(bx, Hd - bh, bw - 8, bh);
      const cols = Math.floor((bw - 20) / 26);
      for (let r = 0; r * 34 < bh - 30; r++) {
        for (let c = 0; c < cols; c++) {
          const k = (i * 7 + r * 13 + c * 29) % 23;
          if (k > 2) continue;
          x.fillStyle = k === 0 ? '#c98a3c' : k === 1 ? '#3a5480' : '#84511f';
          x.fillRect(bx + 12 + c * 26, Hd - bh + 16 + r * 34, 12, 16);
        }
      }
    }
    if (extra) extra(x, Wd, Hd, ppu);
  }, { ppu: 24 });
}

// ---------------------------------------------------------------------------------------------------------------------------
// Room nine. The HOTEL sign hangs just outside the window and is the only strong light: pink, and it drops out.
// The camera looks from the front right, so the room has a back wall (the window) and a left wall (the bed), and no others.
// ---------------------------------------------------------------------------------------------------------------------------
export function buildRoom9(W) {
  const { scene, M, G } = W;
  const R = ROOM9;
  const g = new THREE.Group();
  g.position.set(R.x, R.y, R.z);
  scene.add(g);
  const rig = createRig();
  const { B, Bg, flush } = batcher(g);
  const w = R.x1 - R.x0;
  const d = R.z1 - R.z0;
  const win = R.win;

  // ---- painted shell ----
  const floor = painted(w, d, (x, Wd, Hd, ppu) => {
    x.fillStyle = '#1b1d30';
    x.fillRect(0, 0, Wd, Hd);
    // boards, running front to back
    for (let i = 0; i * ppu * 0.42 < Wd; i++) {
      x.fillStyle = ['#20233a', '#1b1d30', '#232744', '#1d2036'][i % 4];
      x.fillRect(i * ppu * 0.42, 0, ppu * 0.42 - 2, Hd);
      x.fillStyle = '#12131f';
      x.fillRect(i * ppu * 0.42, ((i * 53) % 100) / 100 * Hd, ppu * 0.42 - 2, 2);
    }
    // the rug by the bed
    x.fillStyle = '#3a1830';
    x.fillRect(1.6 * ppu, 3.3 * ppu, 2.6 * ppu, 1.7 * ppu);
    x.strokeStyle = '#6d2a55';
    x.lineWidth = 3;
    x.strokeRect(1.75 * ppu, 3.45 * ppu, 2.3 * ppu, 1.4 * ppu);
    // the room falls away into the corners
    corner(x, Wd, Hd, Wd * 0.6);
    corner(x, 0, Hd, Wd * 0.45);
    corner(x, Wd, 0, Wd * 0.3, 'rgba(4,4,10,0.55)');
  });
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((R.x0 + R.x1) / 2, 0, (R.z0 + R.z1) / 2);
  g.add(floor);

  const paper = (x, Wd, Hd, ppu, stripe) => {
    x.fillStyle = '#1f2a4a';
    x.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i * stripe < Wd; i++) {
      x.fillStyle = i % 2 ? '#243257' : '#1c2644';
      x.fillRect(i * stripe, 0, stripe, Hd);
    }
    // dado: darker panelling to waist height, with a rail
    x.fillStyle = '#17192b';
    x.fillRect(0, Hd - 0.95 * ppu, Wd, 0.95 * ppu);
    x.fillStyle = '#2b3050';
    x.fillRect(0, Hd - 0.99 * ppu, Wd, 0.06 * ppu);
    x.fillStyle = '#0f101b';
    x.fillRect(0, Hd - 0.14 * ppu, Wd, 0.14 * ppu);
  };
  const backWall = painted(w, R.h, (x, Wd, Hd, ppu) => {
    paper(x, Wd, Hd, ppu, ppu * 0.3);
    // a damp stain in the top corner, and the wall is lighter round the window where the sign bleeds onto it
    wash(x, Wd, Hd, [[0, 'rgba(6,6,14,0.6)'], [0.3, 'rgba(6,6,14,0.1)'], [1, 'rgba(6,6,14,0.3)']]);
    const cxw = ((win.x0 + win.x1) / 2 - R.x0) * ppu;
    const cyw = Hd - (win.y0 + win.y1) / 2 * ppu;
    const gl = x.createRadialGradient(cxw, cyw, ppu * 1.2, cxw, cyw, ppu * 3.4);
    gl.addColorStop(0, 'rgba(172,50,131,0.5)');
    gl.addColorStop(1, 'rgba(172,50,131,0)');
    x.fillStyle = gl;
    x.fillRect(0, 0, Wd, Hd);
    x.clearRect((win.x0 - R.x0) * ppu, Hd - win.y1 * ppu, (win.x1 - win.x0) * ppu, (win.y1 - win.y0) * ppu);
  }, { cutout: true });
  backWall.position.set((R.x0 + R.x1) / 2, R.h / 2, R.z0);
  g.add(backWall);
  const leftWall = painted(d, R.h, (x, Wd, Hd, ppu) => {
    paper(x, Wd, Hd, ppu, ppu * 0.3);
    wash(x, Wd, Hd, [[0, 'rgba(6,6,14,0.65)'], [0.35, 'rgba(6,6,14,0.15)'], [1, 'rgba(6,6,14,0.3)']]);
    wash(x, Wd, Hd, [[0, 'rgba(6,6,14,0.7)'], [0.4, 'rgba(6,6,14,0.1)'], [1, 'rgba(6,6,14,0)']], true);
  });
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(R.x0, R.h / 2, (R.z0 + R.z1) / 2);
  g.add(leftWall);

  // ---- what is outside the window: a dark city, the back of the HOTEL sign, rain ----
  const city = nightCity(48, 30, 11, (x, Wd, Hd) => {
    // Kestrel, a long way off, upper left
    x.fillStyle = '#185a63';
    x.fillRect(Wd * 0.3, Hd * 0.2, Wd * 0.07, Hd * 0.1);
    x.fillStyle = '#77e9da';
    x.fillRect(Wd * 0.31, Hd * 0.225, Wd * 0.05, Hd * 0.022);
    x.fillRect(Wd * 0.32, Hd * 0.26, Wd * 0.03, Hd * 0.01);
  });
  city.position.set(-6, 3, R.z0 - 10);
  g.add(city);
  // the sign: we are behind it, so the letters read backwards
  const signTex = W.canvasTex(256, (x, s) => {
    x.clearRect(0, 0, s, s);
    x.translate(s, 0);
    x.scale(-1, 1);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = 'bold 60px Arial, sans-serif';
    [...'HOTEL'].forEach((ch, i) => x.fillText(ch, s / 2, 34 + i * (s - 40) / 5));
  });
  const signG = new THREE.Group();
  signG.position.set(2.15, 2.0, R.z0 - 1.1);
  g.add(signG);
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.4, 0.2), M(0x12141a));
  signBack.position.z = -0.12;
  signG.add(signBack);
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 6.3, 0.06), W.GL(PINK, 0.9));
  signG.add(signFrame);
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.2, 0.07), M(0x12141a));
  signFace.position.z = 0.02;
  signG.add(signFace);
  const signText = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 6.2), new THREE.MeshBasicMaterial({ map: signTex, color: new THREE.Color(PINK).multiplyScalar(1.9), transparent: true }));
  signText.position.z = 0.06;
  signG.add(signText);
  // a few streaks of rain between the glass and the sign
  const rainOut = W.rain(g, { count: 70, area: [5, 3.4, 1.2], color: 0x949fb9, length: 0.5 });
  rainOut.mesh.position.set(1.2, 0.6, R.z0 - 0.7);

  // ---- window: frame, glazing bars, a half-lowered slatted blind, sill ----
  const FR = M(0x2a2e39);
  const wx = (win.x0 + win.x1) / 2;
  const ww = win.x1 - win.x0;
  const wh = win.y1 - win.y0;
  B(ww + 0.3, 0.12, 0.2, FR, wx, win.y1 + 0.06, R.z0 + 0.02);
  B(ww + 0.4, 0.1, 0.4, FR, wx, win.y0 - 0.05, R.z0 + 0.1);
  for (const ex of [win.x0 - 0.07, win.x1 + 0.07]) B(0.14, wh + 0.2, 0.2, FR, ex, win.y0 + wh / 2, R.z0 + 0.02);
  B(0.07, wh, 0.08, FR, wx, win.y0 + wh / 2, R.z0);
  B(ww, 0.07, 0.08, FR, wx, win.y0 + wh * 0.5, R.z0);
  for (let i = 0; i < 5; i++) B(ww, 0.035, 0.12, M(0x565e7b), wx, win.y1 - 0.12 - i * 0.14, R.z0 + 0.06, 0.5);
  // curtains, pulled back
  for (const [cx, cw] of [[win.x0 - 0.32, 0.5], [win.x1 + 0.3, 0.46]]) {
    B(cw, wh + 0.5, 0.12, M(0x5b225c), cx, win.y0 + wh / 2 - 0.1, R.z0 + 0.14);
    for (let k = 0; k < 3; k++) B(0.05, wh + 0.5, 0.14, M(0x2b1434), cx - cw / 2 + 0.1 + k * 0.16, win.y0 + wh / 2 - 0.1, R.z0 + 0.15);
  }
  B(ww + 1.4, 0.06, 0.06, M(0xb07a58), wx, win.y1 + 0.3, R.z0 + 0.14);
  // radiator under the sill
  for (let i = 0; i < 9; i++) B(0.1, 0.6, 0.14, M(0x737d99), win.x0 + 0.5 + i * 0.16, 0.42, R.z0 + 0.14);
  B(1.5, 0.05, 0.16, M(0x737d99), win.x0 + 1.14, 0.74, R.z0 + 0.14);
  // the radio on the sill, its dial taped
  B(0.5, 0.3, 0.2, M(0x55301f), 0.2, win.y0 + 0.15, R.z0 + 0.14);
  B(0.2, 0.16, 0.02, G(AMBER, 0.9), 0.1, win.y0 + 0.17, R.z0 + 0.245);
  B(0.1, 0.05, 0.03, G(0xfbdb8b, 0.9), 0.34, win.y0 + 0.14, R.z0 + 0.245);
  B(0.02, 0.4, 0.02, M(0x949fb9), 0.42, win.y0 + 0.45, R.z0 + 0.1);

  // ---- the bed, made, with its head to the left wall ----
  const bx = -3.2;
  const bz = -0.4;
  B(2.3, 0.3, 1.7, M(0x55301f), bx, 0.2, bz);
  for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(0.1, 0.2, 0.1, M(0x321a12), bx + ex * 1.05, 0.1, bz + ez * 0.75);
  B(0.12, 1.2, 1.8, M(0x55301f), R.x0 + 0.14, 0.6, bz);
  B(0.1, 0.5, 1.7, M(0x55301f), bx + 1.15, 0.45, bz);
  B(2.2, 0.24, 1.6, M(0xd7dfe9), bx, 0.47, bz);
  B(1.5, 0.08, 1.66, M(0x185a63), bx + 0.36, 0.6, bz);
  B(0.24, 0.085, 1.66, M(0xd7dfe9), bx - 0.5, 0.6, bz);
  B(0.5, 0.14, 0.9, M(0xd7dfe9), bx - 0.82, 0.66, bz);
  // slippers, side by side, not a pair
  B(0.13, 0.07, 0.24, M(0x844223), -2.72, 0.04, 0.8);
  B(0.13, 0.05, 0.1, M(0xc96624), -2.72, 0.09, 0.86);
  B(0.16, 0.08, 0.31, M(0x3a5480), -2.5, 0.04, 0.83);
  B(0.16, 0.05, 0.13, M(0x565e7b), -2.5, 0.1, 0.91);

  // ---- nightstand: lamp, the pills in rows, and the drawer ----
  const nx = -4.05;
  const nz = -1.8;
  B(0.6, 0.7, 0.6, M(0x55301f), nx, 0.35, nz);
  B(0.66, 0.04, 0.66, M(0x844223), nx, 0.72, nz);
  B(0.5, 0.2, 0.03, M(0x321a12), nx, 0.25, nz + 0.31);
  Bg(cyl(0.05, 0.08, 0.3), M(0xb07a58), nx - 0.1, 0.9, nz - 0.12);
  Bg(cyl(0.12, 0.2, 0.26, 8), G(0xfbdb8b, 1.25), nx - 0.1, 1.16, nz - 0.12);
  for (let i = 0; i < 9; i++) {
    const px = nx + 0.02 + (i % 3) * 0.1;
    const pz = nz + 0.02 + Math.floor(i / 3) * 0.09;
    Bg(cyl(0.035, 0.035, 0.11, 6), M(0xc96624), px, 0.8, pz);
    Bg(cyl(0.037, 0.037, 0.03, 6), M(0xd7dfe9), px, 0.87, pz);
  }
  // the drawer is its own mesh: it sits a little open once she has reason to look at it
  const drawer = new THREE.Group();
  g.add(drawer);
  const dk = batcher(drawer);
  dk.B(0.5, 0.2, 0.5, M(0x844223), nx, 0.52, nz + 0.07);
  dk.B(0.12, 0.04, 0.04, M(0xfbdb8b), nx, 0.52, nz + 0.34);
  dk.B(0.3, 0.06, 0.22, M(0x11131d), nx, 0.64, nz + 0.14);
  dk.flush();

  // ---- wardrobe on the back wall, one door standing open on six dresses ----
  const wxr = -2.1;
  B(1.8, 2.4, 0.6, M(0x55301f), wxr, 1.2, R.z0 + 0.32);
  B(1.9, 0.1, 0.7, M(0x321a12), wxr, 2.44, R.z0 + 0.34);
  B(0.86, 2.2, 0.05, M(0x321a12), wxr - 0.45, 1.2, R.z0 + 0.64);
  B(0.05, 2.2, 0.8, M(0x844223), wxr + 0.88, 1.2, R.z0 + 0.98);
  B(0.84, 2.1, 0.04, M(0x11131d), wxr + 0.45, 1.2, R.z0 + 0.6);
  [0xac3283, 0x185a63, 0xd7dfe9, 0x6a2020, 0x3a5480, 0xc96624].forEach((c, i) => B(0.1, 1.3, 0.3, M(c), wxr + 0.12 + i * 0.13, 1.45, R.z0 + 0.66));
  B(0.8, 0.03, 0.03, M(0x949fb9), wxr + 0.45, 2.14, R.z0 + 0.66);
  B(0.9, 0.3, 0.5, M(0x55301f), wxr - 0.3, 2.64, R.z0 + 0.34);      // a suitcase on top
  B(0.3, 0.04, 0.04, M(0xb07a58), wxr - 0.3, 2.66, R.z0 + 0.6);

  // ---- the table with the kettle, and a chair turned to the window ----
  Bg(cyl(0.45, 0.45, 0.05, 10), M(0x844223), 3.6, 0.75, -2.8);
  Bg(cyl(0.05, 0.05, 0.75), M(0x321a12), 3.6, 0.37, -2.8);
  Bg(cyl(0.25, 0.25, 0.04), M(0x321a12), 3.6, 0.02, -2.8);
  Bg(cyl(0.11, 0.14, 0.22, 8), M(0x949fb9), 3.5, 0.89, -2.85);
  Bg(cyl(0.03, 0.02, 0.14, 5), M(0x949fb9), 3.66, 0.92, -2.85, 0, 0, -0.9);
  B(0.22, 0.01, 0.22, M(0xd7dfe9), 3.82, 0.78, -2.6);
  Bg(cyl(0.05, 0.06, 0.09), M(0xd7dfe9), 3.82, 0.83, -2.6);
  B(0.7, 0.4, 0.7, M(0x5b225c), 3.3, 0.25, -1.3);
  B(0.7, 0.75, 0.14, M(0x5b225c), 3.3, 0.8, -0.98);
  for (const e of [-1, 1]) B(0.12, 0.25, 0.7, M(0x2b1434), 3.3 + e * 0.37, 0.55, -1.3);
  B(0.5, 0.06, 0.4, M(0x27a0a2), 3.3, 0.48, -1.35);                   // a folded blanket

  // ---- the dresser by the door end of the left wall: a row of birthday cards and a mirror ----
  B(0.55, 0.9, 1.5, M(0x55301f), R.x0 + 0.33, 0.45, 2.3);
  B(0.6, 0.04, 1.56, M(0x844223), R.x0 + 0.33, 0.92, 2.3);
  for (let i = 0; i < 3; i++) B(0.03, 0.2, 1.3, M(0x321a12), R.x0 + 0.62, 0.2 + i * 0.28, 2.3);
  [0xf85aac, 0xfbdb8b, 0x77e9da, 0xd7dfe9, 0xf4a03d, 0xd7dfe9, 0xac3283].forEach((c, i) => {
    B(0.02, 0.22, 0.16, G(c, 0.55), R.x0 + 0.3 + (i % 2) * 0.12, 1.05, 1.68 + i * 0.2, 0, 0, i % 2 ? -0.2 : 0.2);
  });
  B(0.04, 0.9, 0.7, M(0x844223), R.x0 + 0.04, 1.85, 2.3);
  B(0.05, 0.8, 0.6, G(0x3a5480, 0.8), R.x0 + 0.045, 1.85, 2.3);

  // ---- thirty-one framed renewals over the bed, and one nail waiting ----
  for (let i = 0; i < 31; i++) {
    const col = i % 8;
    const row = Math.floor(i / 8);
    frame(B, M, G, R.x0 + 0.03, 2.95 - row * 0.4, -2.55 + col * 0.44, 0.3, 0.26, true, 0xd7dfe9, 0.42);
    B(0.06, 0.06, 0.08, G(0xd43434, 0.8), R.x0 + 0.04, 2.9 - row * 0.4, -2.47 + col * 0.44);       // the stamp on each
  }
  B(0.05, 0.03, 0.03, M(0x949fb9), R.x0 + 0.03, 1.8, -2.55 + 7 * 0.44);

  // ---- the door she came in by, standing open at the front right ----
  // (only the frame is built: a leaf here would stand between her and the camera. The corridor's light lies on the floor.)
  B(0.1, 2.5, 0.1, M(0x55301f), R.x1, 1.25, 2.0);
  B(0.1, 2.5, 0.1, M(0x55301f), R.x1, 1.25, 3.1);
  B(0.1, 0.1, 1.2, M(0x55301f), R.x1, 2.5, 2.55);
  B(0.02, 0.2, 0.14, G(0xfbdb8b, 0.9), R.x1 - 0.06, 1.75, 2.0);                  // the brass 9
  // skirting, and a ceiling rose with a dead bulb
  B(w, 0.14, 0.05, M(0x11131d), 0, 0.07, R.z0 + 0.03);
  flush();

  // ---- shadows under the furniture ----
  for (const [sx, sz, sw, sd] of [[bx + 0.2, bz + 0.25, 3.0, 2.4], [wxr + 0.2, R.z0 + 0.7, 2.6, 1.5], [3.6, -2.7, 1.5, 1.4], [3.35, -1.2, 1.4, 1.4], [R.x0 + 0.5, 2.3, 1.3, 2.0], [nx + 0.1, nz + 0.1, 1.1, 1.1]]) {
    const s = shadow(sw, sd, 0.6);
    s.position.set(sx, 0.015, sz);
    g.add(s);
  }

  // ---- the light ----
  // pink, from the sign: a long window shape thrown left across the floor and over the foot of the bed, and up the left wall
  const panes = paneMask({ cols: 2, rows: 2, slats: 5, slatPart: 0.3, fade: 0.55 });
  const y = 0.02;
  const fl = rig.add('sign', patch([[win.x0 - 0.9, y, R.z0 + 1.0], [win.x1 - 0.9, y, R.z0 + 1.0], [win.x1 - 3.9, y, 2.2], [win.x0 - 3.6, y, 2.2]], PINK, 0.62, panes));
  g.add(fl);
  const bedTop = rig.add('sign', patch([[-2.15, 0.65, -1.2], [-2.07, 0.65, -0.1], [-3.4, 0.65, 0.42], [-3.75, 0.65, -0.55]], PINK, 0.5, paneMask({ cols: 1, rows: 2, fade: 0.5, soft: 10 })));
  g.add(bedTop);
  const wallL = rig.add('sign', patch([[R.x0 + 0.07, 1.25, 1.3], [R.x0 + 0.07, 1.0, -1.5], [R.x0 + 0.07, 3.1, -2.6], [R.x0 + 0.07, 3.25, 0.4]], PINK, 0.34, paneMask({ cols: 2, rows: 2, slats: 4, slatPart: 0.3, fade: 0.4 })));
  g.add(wallL);
  // the air between the window and the floor
  const air = shaftMask();
  for (const [x0, x1, op] of [[win.x0, wx, 0.1], [wx, win.x1, 0.07]]) {
    const s = rig.add('sign', shaft([[x0, win.y0, R.z0 + 0.1], [x1, win.y0, R.z0 + 0.1], [x1 - 3.3, 0.05, 1.6], [x0 - 3.3, 0.05, 1.6]], PINK, op, air));
    g.add(s);
    const top = rig.add('sign', shaft([[x0, win.y1 - 0.7, R.z0 + 0.1], [x1, win.y1 - 0.7, R.z0 + 0.1], [x1 - 3.8, 0.05, 2.2], [x0 - 3.8, 0.05, 2.2]], PINK, op * 0.7, air));
    g.add(top);
  }
  // cyan, steady, from the Kestrel board a long way off to the left: a thinner shape thrown right
  const kest = patch([[win.x0 + 0.5, y, R.z0 + 0.7], [win.x1 + 0.3, y, R.z0 + 0.7], [win.x1 + 1.5, y, -0.9], [win.x0 + 2.2, y, -0.9]], CYAN, 0.22, paneMask({ cols: 2, rows: 1, fade: 0.8 }));
  g.add(kest);
  // amber, from the bedside lamp: a pool on the nightstand wall and on the pillow
  const pool = poolMask();
  const lampWall = patch([[R.x0 + 0.06, 0.6, -1.0], [R.x0 + 0.06, 0.6, -2.9], [R.x0 + 0.06, 2.0, -2.9], [R.x0 + 0.06, 2.0, -1.0]], AMBER, 0.55, pool);
  g.add(lampWall);
  const lampFloor = patch([[nx - 0.6, 0.74, nz + 0.8], [nx + 1.0, 0.74, nz + 0.8], [nx + 1.0, 0.74, nz - 0.8], [nx - 0.6, 0.74, nz - 0.8]], AMBER, 0.4, pool);
  g.add(lampFloor);
  const lampBack = patch([[R.x0, 0.5, R.z0 + 0.05], [R.x0 + 1.5, 0.5, R.z0 + 0.05], [R.x0 + 1.5, 2.1, R.z0 + 0.05], [R.x0, 2.1, R.z0 + 0.05]], AMBER, 0.35, pool);
  g.add(lampBack);
  // and from the corridor, through the open door: a warm slab on the boards
  g.add(patch([[R.x1 + 0.1, y, 3.05], [R.x1 + 0.1, y, 2.05], [R.x1 - 2.4, y, 1.5], [R.x1 - 2.4, y, 2.9]], 0xfbdb8b, 0.34, paneMask({ cols: 1, rows: 1, fade: 0.9, soft: 8 })));
  // the glow of the sign on the window reveal and the sill
  const sillGlow = rig.add('sign', patch([[win.x0, win.y0 + 0.01, R.z0 + 0.3], [win.x1, win.y0 + 0.01, R.z0 + 0.3], [win.x1, win.y0 + 0.01, R.z0 - 0.1], [win.x0, win.y0 + 0.01, R.z0 - 0.1]], PINK, 0.5, null));
  g.add(sillGlow);

  // the sign's flicker: the street formula, plus one long drop-out every so often so the room really does go dark
  let level = 1;
  const tick = (t, flags) => {
    rainOut(t);
    const on = neonOn(t, 7);
    const dead = (t % 11) > 10.3;                       // a long drop-out
    const buzz = Math.floor(t * 12) % 9 === 0 ? 0.8 : 1; // a faint dip, in steps
    level = dead ? 0 : on ? buzz : 0.12;
    signText.visible = signFrame.visible = level > 0.5;
    rig.set('sign', level);
    drawer.position.z = flags.has('ajar') ? 0.16 : 0;
    return level;
  };

  const solids = [
    [R.x + R.x0, R.x + bx + 1.2, R.z + bz - 0.85, R.z + bz + 0.85],                     // bed
    [R.x + R.x0, R.x + nx + 0.3, R.z + nz - 0.3, R.z + nz + 0.3],                       // nightstand
    [R.x + wxr - 0.9, R.x + wxr + 0.95, R.z + R.z0, R.z + R.z0 + 0.65],                 // wardrobe
    [R.x + 3.15, R.x + 4.1, R.z - 3.3, R.z - 2.35],                                     // table
    [R.x + 2.95, R.x + 3.65, R.z - 1.65, R.z - 0.9],                                    // chair
    [R.x + R.x0, R.x + R.x0 + 0.6, R.z + 1.55, R.z + 3.05],                             // dresser
    [R.x + win.x0 + 0.3, R.x + win.x0 + 2.0, R.z + R.z0, R.z + R.z0 + 0.2],             // radiator
  ];
  return {
    group: g, tick, solids,
    light: { sky: 0x3a5480, ground: 0x2b1434, hemi: 1.25, key: PINK, keyK: 1.7, dir: [-1.2, -0.5, 1.0], bg: 0x08080e },
    get level() { return level; },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The Records sub-office. You come in at street level, into a stairwell, and walk up one flight to the night desk.
// The camera looks from the front left, so there is a back wall (the window) and a right wall (the card cabinets); the stairs
// are open toward the camera. More floors would hang off this stairwell.
// ---------------------------------------------------------------------------------------------------------------------------
export function buildRecords(W) {
  const { scene, M, G } = W;
  const R = RECORDS;
  const UP = R.UP;
  const S = R.STAIR;
  const g = new THREE.Group();
  g.position.set(R.x, R.y, R.z);
  scene.add(g);
  const rig = createRig();
  const { B, Bg, flush } = batcher(g);
  const OX0 = S.x1;           // where the office floor starts
  const OX1 = R.x1;
  const win = R.win;
  const TOP = UP + 3.4;       // top of the walls

  // ---- painted shell: one tall back wall behind stairwell and office, the right wall, two floors ----
  const WALL_W = R.x1 - R.x0;
  const backWall = painted(WALL_W, TOP, (x, Wd, Hd, ppu) => {
    const X = (lx) => (lx - R.x0) * ppu;
    const Y = (ly) => Hd - ly * ppu;
    // stairwell: bare plaster, institutional green to shoulder height
    x.fillStyle = '#232a3f';
    x.fillRect(0, 0, Wd, Hd);
    x.fillStyle = '#1c3a3a';
    x.fillRect(0, Y(1.5), X(OX0), 1.5 * ppu);
    x.fillStyle = '#16202e';
    x.fillRect(0, Y(1.56), X(OX0), 0.06 * ppu);
    // office: wood panelling below, plaster above
    x.fillStyle = '#2a2f4a';
    x.fillRect(X(OX0), 0, Wd - X(OX0), Y(UP));
    x.fillStyle = '#3a2418';
    x.fillRect(X(OX0), Y(UP + 1.1), Wd - X(OX0), 1.1 * ppu);
    x.fillStyle = '#24160f';
    for (let i = X(OX0); i < Wd; i += ppu * 0.6) x.fillRect(i, Y(UP + 1.1), 3, 1.1 * ppu);
    x.fillStyle = '#55301f';
    x.fillRect(X(OX0), Y(UP + 1.16), Wd - X(OX0), 0.07 * ppu);
    // below the office floor, on the stairwell side only the wall shows; under the office it is the laundry's ceiling void
    x.fillStyle = '#12141f';
    x.fillRect(X(OX0), Y(UP), Wd - X(OX0), UP * ppu);
    // shading
    wash(x, Wd, Hd, [[0, 'rgba(5,5,12,0.7)'], [0.25, 'rgba(5,5,12,0.15)'], [1, 'rgba(5,5,12,0.25)']]);
    const cxw = X((win.x0 + win.x1) / 2);
    const cyw = Y(UP + (win.y0 + win.y1) / 2);
    const gl = x.createRadialGradient(cxw, cyw, ppu * 1.4, cxw, cyw, ppu * 3.6);
    gl.addColorStop(0, 'rgba(58,84,128,0.55)');
    gl.addColorStop(1, 'rgba(58,84,128,0)');
    x.fillStyle = gl;
    x.fillRect(0, 0, Wd, Hd);
    x.clearRect(X(win.x0), Y(UP + win.y1), (win.x1 - win.x0) * ppu, (win.y1 - win.y0) * ppu);
  }, { cutout: true, ppu: 40 });
  backWall.position.set((R.x0 + R.x1) / 2, TOP / 2, R.z0);
  g.add(backWall);
  const DEPTH = R.z1 - R.z0;
  const rightWall = painted(DEPTH, 3.4, (x, Wd, Hd, ppu) => {
    x.fillStyle = '#2a2f4a';
    x.fillRect(0, 0, Wd, Hd);
    x.fillStyle = '#3a2418';
    x.fillRect(0, Hd - 1.1 * ppu, Wd, 1.1 * ppu);
    wash(x, Wd, Hd, [[0, 'rgba(5,5,12,0.7)'], [0.3, 'rgba(5,5,12,0.2)'], [1, 'rgba(5,5,12,0.3)']]);
    wash(x, Wd, Hd, [[0, 'rgba(5,5,12,0.1)'], [0.6, 'rgba(5,5,12,0.1)'], [1, 'rgba(5,5,12,0.65)']], true);
  }, { ppu: 40 });
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(R.x1, UP + 1.7, (R.z0 + R.z1) / 2);
  g.add(rightWall);
  const OW = OX1 - OX0;
  const officeFloor = painted(OW, DEPTH, (x, Wd, Hd, ppu) => {
    // herringbone-ish parquet, worn pale in a track from the door to the desk
    x.fillStyle = '#2b1d18';
    x.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i * ppu * 0.5 < Wd; i++) {
      for (let j = 0; j * ppu * 0.25 < Hd; j++) {
        x.fillStyle = ['#33221b', '#2b1d18', '#3a271d'][(i * 2 + j) % 3];
        x.fillRect(i * ppu * 0.5 + (j % 2) * ppu * 0.25, j * ppu * 0.25, ppu * 0.5 - 2, ppu * 0.25 - 2);
      }
    }
    const tr = x.createLinearGradient(0, Hd * 0.45, Wd * 0.6, Hd * 0.55);
    tr.addColorStop(0, 'rgba(120,90,70,0.25)');
    tr.addColorStop(1, 'rgba(120,90,70,0)');
    x.fillStyle = tr;
    x.fillRect(0, Hd * 0.35, Wd * 0.6, Hd * 0.3);
    corner(x, Wd, Hd, Wd * 0.4);
    corner(x, 0, Hd, Wd * 0.3);
    corner(x, Wd, 0, Wd * 0.3, 'rgba(4,4,10,0.6)');
  }, { ppu: 40 });
  officeFloor.rotation.x = -Math.PI / 2;
  officeFloor.position.set((OX0 + OX1) / 2, UP + 0.005, (R.z0 + R.z1) / 2);
  g.add(officeFloor);
  const LW = OX0 - R.x0;
  const lowFloor = painted(LW, DEPTH, (x, Wd, Hd, ppu) => {
    // stairwell: small black and white tiles, most of the white gone grey
    const s = ppu * 0.35;
    for (let i = 0; i * s < Wd; i++) {
      for (let j = 0; j * s < Hd; j++) {
        x.fillStyle = (i + j) % 2 ? '#3b405a' : '#191b2b';
        x.fillRect(i * s, j * s, s, s);
      }
    }
    wash(x, Wd, Hd, [[0, 'rgba(5,5,12,0.75)'], [0.5, 'rgba(5,5,12,0.2)'], [1, 'rgba(5,5,12,0.55)']]);
  }, { ppu: 40 });
  lowFloor.rotation.x = -Math.PI / 2;
  lowFloor.position.set((R.x0 + OX0) / 2, 0.005, (R.z0 + R.z1) / 2);
  g.add(lowFloor);
  // the block the office stands on: its front and its stairwell face are painted brick, with the laundry's pipes
  const blockFront = painted(OW, UP, (x, Wd, Hd, ppu) => {
    x.fillStyle = '#2a211f';
    x.fillRect(0, 0, Wd, Hd);
    for (let r = 0; r * ppu * 0.2 < Hd; r++) {
      for (let c = -1; c * ppu * 0.5 < Wd; c++) {
        x.fillStyle = ['#3a2a26', '#33241f', '#40302a'][(r * 3 + c * 5 + 99) % 3];
        x.fillRect(c * ppu * 0.5 + (r % 2) * ppu * 0.25, r * ppu * 0.2, ppu * 0.5 - 2, ppu * 0.2 - 2);
      }
    }
    // the edge of the office floor, and a painted sign for the business underneath
    x.fillStyle = '#55301f';
    x.fillRect(0, 0, Wd, 0.16 * ppu);
    x.fillStyle = 'rgba(215,223,233,0.5)';
    x.font = `bold ${Math.round(ppu * 0.5)}px Arial, sans-serif`;
    x.textAlign = 'center';
    x.fillText('LAUNDRY · BOILER ROOM', Wd / 2, Hd * 0.5);
    wash(x, Wd, Hd, [[0, 'rgba(5,5,12,0.1)'], [1, 'rgba(5,5,12,0.75)']]);
  }, { ppu: 40 });
  blockFront.position.set((OX0 + OX1) / 2, UP / 2, R.z1);
  g.add(blockFront);
  const blockSide = painted(DEPTH, UP, (x, Wd, Hd, ppu) => {
    x.fillStyle = '#1c3a3a';
    x.fillRect(0, 0, Wd, Hd);
    x.fillStyle = '#232a3f';
    x.fillRect(0, 0, Wd, Hd - 1.5 * ppu);
    x.fillStyle = '#16202e';
    x.fillRect(0, Hd - 1.56 * ppu, Wd, 0.06 * ppu);
    x.fillStyle = '#55301f';
    x.fillRect(0, 0, Wd, 0.16 * ppu);
    wash(x, Wd, Hd, [[0, 'rgba(5,5,12,0.25)'], [1, 'rgba(5,5,12,0.6)']]);
  }, { ppu: 40 });
  blockSide.rotation.y = -Math.PI / 2;
  blockSide.position.set(OX0, UP / 2, (R.z0 + R.z1) / 2);
  g.add(blockSide);

  // ---- the stairs: sixteen treads between two strings, a banister on the open side, a newel at each end ----
  const STEPS = 16;
  const run = (S.x1 - S.x0) / STEPS;
  const rise = UP / STEPS;
  const sz = (S.z0 + S.z1) / 2;
  const sw = S.z1 - S.z0;
  const TREAD = M(0x55301f);
  const RISER = M(0x321a12);
  for (let i = 0; i < STEPS; i++) {
    B(run + 0.04, 0.06, sw, TREAD, S.x0 + (i + 0.5) * run, (i + 1) * rise - 0.03, sz);
    B(0.04, rise, sw, RISER, S.x0 + i * run + 0.02, (i + 0.5) * rise, sz);
    B(0.05, 0.9, 0.05, M(0x3b405a), S.x0 + (i + 0.5) * run, (i + 1) * rise + 0.45, S.z1 - 0.03);
  }
  const slope = Math.atan2(UP, S.x1 - S.x0);
  const sl = Math.hypot(UP, S.x1 - S.x0);
  B(sl + 0.2, 0.09, 0.1, M(0x844223), (S.x0 + S.x1) / 2, UP / 2 + 0.98, S.z1 - 0.03, 0, 0, slope);
  B(sl, 0.3, 0.08, RISER, (S.x0 + S.x1) / 2, UP / 2 - 0.12, S.z1, 0, 0, slope);
  B(0.14, 1.2, 0.14, M(0x844223), S.x0 - 0.05, 0.6, S.z1 - 0.03);
  B(0.14, 1.2, 0.14, M(0x844223), S.x1, UP + 0.6, S.z1 - 0.03);
  // rail along the edge of the office floor, from the top of the stairs to the front
  for (let rz = S.z1 + 0.3; rz < R.z1; rz += 0.4) B(0.05, 0.9, 0.05, M(0x3b405a), OX0 + 0.05, UP + 0.45, rz);
  B(0.1, 0.09, R.z1 - S.z1, M(0x844223), OX0 + 0.05, UP + 0.94, (R.z1 + S.z1) / 2);
  // the door frame at the top, glass door standing open, the department's name on the glass
  B(0.16, 2.5, 0.16, M(0x55301f), OX0 + 0.05, UP + 1.25, S.z0 - 0.1);
  B(0.16, 0.16, sw + 0.4, M(0x55301f), OX0 + 0.05, UP + 2.5, sz);
  B(1.3, 2.3, 0.07, M(0x55301f), OX0 + 0.7, UP + 1.15, S.z0 - 0.12);
  B(1.0, 1.1, 0.08, G(0x3a5480, 0.9), OX0 + 0.7, UP + 1.55, S.z0 - 0.115);
  B(0.8, 0.07, 0.09, M(0x11131d), OX0 + 0.7, UP + 1.75, S.z0 - 0.11);
  B(0.6, 0.07, 0.09, M(0x11131d), OX0 + 0.7, UP + 1.55, S.z0 - 0.11);

  // ---- stairwell: the street door, the mailboxes, a bicycle nobody claims, a caged bulb ----
  B(1.3, 2.5, 0.12, M(0x1c3a2a), -9.3, 1.25, R.z0 + 0.08);
  B(1.5, 0.14, 0.16, M(0x16202e), -9.3, 2.57, R.z0 + 0.08);
  for (const e of [-1, 1]) B(0.12, 2.6, 0.16, M(0x16202e), -9.3 + e * 0.71, 1.3, R.z0 + 0.08);
  B(0.6, 0.9, 0.04, G(0x3a5480, 1.1), -9.3, 1.75, R.z0 + 0.15);
  B(0.06, 0.06, 0.06, M(0xfbdb8b), -8.85, 1.2, R.z0 + 0.17);
  B(1.2, 0.03, 0.7, M(0x6a2020), -9.3, 0.02, R.z0 + 0.55);
  for (let i = 0; i < 6; i++) {
    const mz = 1.2 + (i % 3) * 0.42;
    const my = 1.35 + Math.floor(i / 3) * 0.4;
    B(0.1, 0.34, 0.36, M(0x565e7b), OX0 - 0.06, my, mz);
    B(0.02, 0.05, 0.2, M(0x11131d), OX0 - 0.12, my + 0.06, mz);
    if (i === 4) B(0.02, 0.1, 0.24, G(0xd7dfe9, 0.7), OX0 - 0.12, my - 0.08, mz);
  }
  B(0.04, 0.5, 1.0, G(0xd7dfe9, 0.5), OX0 - 0.03, 2.45, 1.62);                 // the directory board
  for (let i = 0; i < 4; i++) B(0.045, 0.04, 0.7, M(0x11131d), OX0 - 0.035, 2.6 - i * 0.1, 1.62);
  // bicycle against the back wall under the stairs' start
  for (const e of [-1, 1]) Bg(new THREE.TorusGeometry(0.34, 0.03, 4, 12), M(0x949fb9), -6.9 + e * 0.55, 0.37, 2.1);
  B(1.1, 0.04, 0.04, M(0xd43434), -6.9, 0.62, 2.1, 0, 0, 0.2);
  B(0.04, 0.5, 0.04, M(0xd43434), -7.2, 0.6, 2.1, 0, 0, 0.3);
  B(0.3, 0.05, 0.1, M(0x11131d), -7.3, 0.88, 2.1);
  B(0.04, 0.5, 0.04, M(0x949fb9), -6.4, 0.7, 2.1, 0, 0, -0.3);
  B(0.05, 0.05, 0.4, M(0x949fb9), -6.3, 0.95, 2.1);
  // a caged bulb on the wall over the door: the only light down here
  B(0.2, 0.26, 0.2, G(0xfbdb8b, 1.5), -9.3, 2.95, R.z0 + 0.14);
  B(0.3, 0.05, 0.3, M(0x11131d), -9.3, 3.1, R.z0 + 0.16);
  // fire bucket and a radiator on the landing wall
  Bg(cyl(0.18, 0.13, 0.32, 8), M(0xd43434), -10.0, 0.16, -0.9);
  // the banister wall between hall and stairs
  B(S.x1 - S.x0, 0.2, 0.08, RISER, (S.x0 + S.x1) / 2, 0.1, S.z1 + 0.02);

  // ---- the office ----
  const oy = UP;
  const WOOD = M(0x55301f);
  const WOOD2 = M(0x844223);
  const BRASS = M(0xc96624);
  // window: frame, bars, a slatted blind let most of the way down
  const wxc = (win.x0 + win.x1) / 2;
  const ww = win.x1 - win.x0;
  const wh = win.y1 - win.y0;
  B(ww + 0.3, 0.14, 0.2, WOOD, wxc, oy + win.y1 + 0.07, R.z0 + 0.02);
  B(ww + 0.4, 0.1, 0.4, WOOD, wxc, oy + win.y0 - 0.05, R.z0 + 0.1);
  for (const ex of [win.x0 - 0.07, win.x1 + 0.07]) B(0.14, wh + 0.2, 0.2, WOOD, ex, oy + win.y0 + wh / 2, R.z0 + 0.02);
  for (const k of [1, 2]) B(0.07, wh, 0.08, WOOD, win.x0 + ww * k / 3, oy + win.y0 + wh / 2, R.z0);
  for (let i = 0; i < 9; i++) B(ww, 0.03, 0.12, M(0x737d99), wxc, oy + win.y1 - 0.1 - i * 0.13, R.z0 + 0.06, 0.5);
  B(0.02, 1.3, 0.02, M(0xd7dfe9), win.x1 - 0.2, oy + win.y1 - 0.75, R.z0 + 0.1);
  // the pneumatic tube terminal: two brass pipes down the wall into a cabinet with a glass door
  for (const e of [-1, 1]) {
    Bg(cyl(0.09, 0.09, 2.6, 8), BRASS, -3.4 + e * 0.22, oy + 2.1, R.z0 + 0.2);
    Bg(cyl(0.11, 0.11, 0.08, 8), M(0x844223), -3.4 + e * 0.22, oy + 1.5, R.z0 + 0.2);
  }
  B(1.0, 0.9, 0.5, WOOD, -3.4, oy + 0.45, R.z0 + 0.3);
  B(0.9, 0.5, 0.5, M(0x321a12), -3.4, oy + 1.15, R.z0 + 0.3);
  B(0.6, 0.34, 0.04, G(CYAN, 0.55), -3.4, oy + 1.15, R.z0 + 0.56);
  Bg(cyl(0.07, 0.07, 0.3, 8), BRASS, -3.4, oy + 1.1, R.z0 + 0.5, 0, 0, Math.PI / 2);      // tonight's canister
  B(0.08, 0.08, 0.06, G(0xd43434, 1.8), -3.0, oy + 1.5, R.z0 + 0.56);
  // Teodor's plant, on a stand, doing well
  B(0.4, 0.8, 0.4, WOOD2, -1.0, oy + 0.4, R.z0 + 0.4);
  Bg(cyl(0.2, 0.15, 0.3, 8), M(0xb07a58), -1.0, oy + 0.95, R.z0 + 0.4);
  Bg(sph(0.42), M(0x2e823f), -1.0, oy + 1.45, R.z0 + 0.4);
  Bg(sph(0.3), M(0x1c3a2a), -0.8, oy + 1.8, R.z0 + 0.35);
  Bg(sph(0.26), M(0x2e823f), -1.25, oy + 1.75, R.z0 + 0.5);
  // the desk: ledger, blotter with the form on it, the stamp, the lamp, the name plate nobody changed
  const dx = 1.5;
  const dz = -0.6;
  B(2.5, 0.08, 1.1, WOOD2, dx, oy + 0.78, dz);
  for (const e of [-1, 1]) B(0.6, 0.74, 1.0, WOOD, dx + e * 0.9, oy + 0.37, dz);
  B(2.4, 0.5, 0.05, WOOD, dx, oy + 0.5, dz - 0.5);
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) B(0.5, 0.18, 0.03, M(0x321a12), dx + e * 0.9, oy + 0.16 + i * 0.22, dz + 0.5);
  B(0.9, 0.02, 0.62, M(0x1c3a2a), dx + 0.4, oy + 0.83, dz + 0.05);                         // blotter
  B(0.42, 0.012, 0.52, G(0xd7dfe9, 0.9), dx + 0.4, oy + 0.845, dz + 0.05);                 // the form
  B(0.06, 0.06, 0.06, M(0x11131d), dx + 0.28, oy + 0.855, dz + 0.2);                        // two boxes
  B(0.06, 0.06, 0.06, M(0x11131d), dx + 0.28, oy + 0.855, dz + 0.06);
  Bg(cyl(0.07, 0.09, 0.07, 8), M(0x6a2020), dx + 0.95, oy + 0.86, dz + 0.25);                 // stamp
  Bg(cyl(0.035, 0.035, 0.14, 6), WOOD, dx + 0.95, oy + 0.96, dz + 0.25);
  B(0.24, 0.03, 0.18, M(0x6a2020), dx + 0.95, oy + 0.84, dz - 0.05);                          // ink pad
  B(0.7, 0.1, 0.5, M(0x321a12), dx - 0.75, oy + 0.87, dz - 0.1);                            // ledger
  B(0.66, 0.02, 0.46, M(0xd7dfe9), dx - 0.75, oy + 0.925, dz - 0.1);
  B(0.5, 0.12, 0.04, BRASS, dx - 0.7, oy + 0.88, dz + 0.45, -0.3);                            // T. LUND
  B(0.4, 0.06, 0.02, M(0x11131d), dx - 0.7, oy + 0.885, dz + 0.475, -0.3);
  // banker's lamp
  Bg(cyl(0.12, 0.14, 0.04, 8), BRASS, dx - 0.1, oy + 0.84, dz - 0.3);
  Bg(cyl(0.025, 0.025, 0.4, 6), BRASS, dx - 0.1, oy + 1.04, dz - 0.3);
  B(0.5, 0.14, 0.22, M(0x2e823f), dx - 0.1, oy + 1.28, dz - 0.26);
  B(0.44, 0.04, 0.16, G(0xfbdb8b, 1.9), dx - 0.1, oy + 1.2, dz - 0.26);
  // her chair, pushed back; a waste basket
  B(0.55, 0.08, 0.55, M(0x6a2020), dx + 0.2, oy + 0.5, dz - 1.2);
  B(0.55, 0.7, 0.08, M(0x6a2020), dx + 0.2, oy + 0.9, dz - 1.5);
  Bg(cyl(0.04, 0.04, 0.5, 6), M(0x11131d), dx + 0.2, oy + 0.25, dz - 1.2);
  B(0.5, 0.04, 0.5, M(0x11131d), dx + 0.2, oy + 0.02, dz - 1.2);
  Bg(cyl(0.2, 0.15, 0.4, 8), M(0x3b405a), dx + 1.7, oy + 0.2, dz + 0.3);
  // card cabinets down the right wall: eleven thousand drawers, each with a brass pull and a label
  const CAB = M(0x55301f);
  B(0.5, 2.6, 4.4, CAB, R.x1 - 0.27, oy + 1.3, 0.3);
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 11; c++) {
      const cz = -1.7 + c * 0.4;
      const cy = oy + 0.2 + r * 0.25;
      B(0.03, 0.2, 0.34, M(0x844223), R.x1 - 0.53, cy, cz);
      B(0.02, 0.07, 0.14, G(0xd7dfe9, 0.5), R.x1 - 0.55, cy + 0.03, cz);
    }
  }
  B(0.5, 0.26, 0.34, M(0x844223), R.x1 - 0.75, oy + 1.0, 0.7);      // one drawer pulled out: BRA to BRE
  B(0.44, 0.2, 0.3, G(0xd7dfe9, 0.55), R.x1 - 0.75, oy + 1.06, 0.7);
  // tall file cabinet in the back corner, the Brandt drawer open
  B(0.9, 2.2, 0.7, M(0x565e7b), 5.6, oy + 1.1, R.z0 + 0.4);
  for (let i = 0; i < 4; i++) {
    B(0.8, 0.46, 0.03, M(0x737d99), 5.6, oy + 0.32 + i * 0.52, R.z0 + 0.76);
    B(0.2, 0.05, 0.04, M(0x11131d), 5.6, oy + 0.4 + i * 0.52, R.z0 + 0.79);
  }
  B(0.8, 0.46, 0.5, M(0x737d99), 5.6, oy + 1.36, R.z0 + 1.0);
  B(0.7, 0.3, 0.4, G(0xfbdb8b, 0.5), 5.6, oy + 1.5, R.z0 + 1.0);
  // notices and a wall clock between the tube and the window; a coat stand with her other coat
  frame(B, M, G, -2.2, oy + 2.2, R.z0 + 0.03, 0.5, 0.7, false, 0xd7dfe9, 0.45);
  frame(B, M, G, -1.9, oy + 1.5, R.z0 + 0.03, 0.4, 0.3, false, 0xfbdb8b, 0.4);
  Bg(cyl(0.3, 0.3, 0.06, 12), M(0x11131d), -0.3, oy + 2.75, R.z0 + 0.04, Math.PI / 2);
  Bg(cyl(0.25, 0.25, 0.07, 12), G(0xd7dfe9, 0.75), -0.3, oy + 2.75, R.z0 + 0.045, Math.PI / 2);
  B(0.03, 0.2, 0.02, M(0x11131d), -0.3, oy + 2.84, R.z0 + 0.09, 0, 0, 0.1);
  B(0.03, 0.14, 0.02, M(0x11131d), -0.25, oy + 2.72, R.z0 + 0.09, 0, 0, -1.1);
  Bg(cyl(0.03, 0.03, 1.8, 6), M(0x321a12), 4.6, oy + 0.9, R.z0 + 0.4);
  Bg(cyl(0.25, 0.25, 0.04, 8), M(0x321a12), 4.6, oy + 0.02, R.z0 + 0.4);
  B(0.4, 0.9, 0.2, M(0x3a5480), 4.6, oy + 1.2, R.z0 + 0.5);
  // a rug, a second chair for visitors, boxes of files waiting
  B(3.4, 0.02, 2.0, M(0x5b225c), dx, oy + 0.012, dz + 1.3);
  B(3.0, 0.022, 1.6, M(0x2b1434), dx, oy + 0.014, dz + 1.3);
  for (let i = 0; i < 3; i++) B(0.6, 0.36, 0.45, M(i % 2 ? 0xb07a58 : 0x844223), -3.6 + (i % 2) * 0.1, oy + 0.18 + i * 0.37, 2.2);
  B(0.5, 0.07, 0.5, WOOD2, -2.4, oy + 0.48, 1.9);
  B(0.5, 0.6, 0.07, WOOD2, -2.4, oy + 0.82, 2.14);
  for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(0.05, 0.46, 0.05, WOOD, -2.4 + ex * 0.2, oy + 0.23, 1.9 + ez * 0.2);
  flush();

  // ---- outside the window: the street from above, painted. The diner is lit; Kestrel stands over it. ----
  // The camera looks down, so what shows THROUGH the window is the part of this painting about three units below it:
  // that is where the diner is drawn. Kestrel is drawn higher, and stands over the top of the wall.
  const view = nightCity(48, 30, 13, (x, Wd, Hd, ppu) => {
    const X = (lx) => Wd / 2 + (lx - 6) * ppu;       // room x -> canvas (the painting is centred on room x = 6)
    const Y = (ly) => Hd / 2 - (ly - 5) * ppu;       // room y -> canvas (and on room y = 5)
    // the wet street and the far pavement, seen from one floor up
    x.fillStyle = '#141a30';
    x.fillRect(X(-6), Y(3.4), 26 * ppu, 3.6 * ppu);
    x.fillStyle = '#1d2540';
    x.fillRect(X(-6), Y(2.3), 26 * ppu, 0.5 * ppu);
    // the diner on its corner: a low bright box, posts, a dark figure in the first booth
    x.fillStyle = '#2a2e39';
    x.fillRect(X(2.6), Y(3.6), 4.6 * ppu, 1.5 * ppu);
    x.fillStyle = '#fbdb8b';
    x.fillRect(X(2.8), Y(3.1), 4.2 * ppu, 0.85 * ppu);
    x.fillStyle = '#f4a03d';
    x.fillRect(X(2.8), Y(2.5), 4.2 * ppu, 0.25 * ppu);
    x.fillStyle = '#1c1e2e';
    for (let i = 0; i < 5; i++) x.fillRect(X(2.8 + i * 1.03), Y(3.1), 0.09 * ppu, 0.85 * ppu);
    x.fillRect(X(3.2), Y(2.82), 0.26 * ppu, 0.36 * ppu);
    x.fillRect(X(3.25), Y(2.95), 0.16 * ppu, 0.14 * ppu);
    x.fillStyle = '#fbdb8b';
    x.font = `bold ${Math.round(ppu * 0.36)}px Arial, sans-serif`;
    x.textAlign = 'center';
    x.fillText('BRANDT’S', X(4.9), Y(3.2));
    x.fillStyle = 'rgba(244,160,61,0.4)';
    x.fillRect(X(2.6), Y(2.25), 4.6 * ppu, 0.9 * ppu);
    // the hotel sign, a pink stroke up the street
    x.fillStyle = '#f85aac';
    x.fillRect(X(0.3), Y(4.6), 0.16 * ppu, 1.5 * ppu);
    x.fillStyle = 'rgba(248,90,172,0.35)';
    x.fillRect(X(0.1), Y(2.3), 0.6 * ppu, 0.9 * ppu);
    // Kestrel, over all of it
    x.fillStyle = '#12414a';
    x.fillRect(X(3.0), Y(11.6), 5.4 * ppu, 5.2 * ppu);
    x.strokeStyle = '#77e9da';
    x.lineWidth = 5;
    x.beginPath();
    x.arc(X(5.7), Y(9.9), 1.0 * ppu, 0, 6.3);
    x.stroke();
    x.beginPath();
    x.arc(X(5.7), Y(9.9), 0.4 * ppu, 0, 6.3);
    x.stroke();
    x.fillStyle = '#77e9da';
    x.font = `bold ${Math.round(ppu * 0.8)}px Arial, sans-serif`;
    x.fillText('KESTREL', X(5.7), Y(7.9));
    x.font = `bold ${Math.round(ppu * 0.36)}px Arial, sans-serif`;
    x.fillText('A SAFER TOMORROW', X(5.7), Y(7.2));
  });
  view.position.set(6, 5, R.z0 - 5);
  g.add(view);
  const rainOut = W.rain(g, { count: 60, area: [5.5, 3.2, 1.2], color: 0x949fb9, length: 0.5 });
  rainOut.mesh.position.set(wxc, UP + 0.6, R.z0 - 0.7);

  // ---- shadows ----
  for (const [sx, sy, szz, w2, d2] of [[dx, oy, dz, 3.4, 2.0], [5.6, oy, R.z0 + 0.6, 1.6, 1.6], [R.x1 - 0.5, oy, 0.3, 1.6, 5.0], [-3.4, oy, R.z0 + 0.5, 1.8, 1.4], [-1.0, oy, R.z0 + 0.5, 1.0, 1.0], [-6.9, 0, 2.1, 1.8, 0.8], [(S.x0 + S.x1) / 2, 0, sz + 0.3, 4.6, 2.4]]) {
    const s = shadow(w2, d2, 0.6);
    s.position.set(sx, sy + 0.02, szz);
    g.add(s);
  }

  // ---- the light ----
  // cold, from the street through the blind: stripes across the floor, over the desk and up the cabinets
  const blind = paneMask({ cols: 3, rows: 1, slats: 9, slatPart: 1, fade: 0.5 });
  const fy = oy + 0.03;
  const cold = 0x8fb4e8;
  g.add(rig.add('street', patch([[win.x0 + 0.5, fy, R.z0 + 0.8], [win.x1 + 0.5, fy, R.z0 + 0.8], [win.x1 + 2.2, fy, 2.4], [win.x0 + 2.0, fy, 2.4]], cold, 0.42, blind)));
  g.add(rig.add('street', patch([[dx - 0.55, oy + 0.83, dz - 0.55], [dx + 1.25, oy + 0.83, dz - 0.55], [dx + 1.25, oy + 0.83, dz + 0.55], [dx - 0.35, oy + 0.83, dz + 0.55]], cold, 0.3, paneMask({ cols: 1, rows: 1, slats: 5, slatPart: 1, fade: 0.3 }))));
  g.add(rig.add('street', patch([[R.x1 - 0.56, oy + 0.3, -1.6], [R.x1 - 0.56, oy + 0.2, 2.2], [R.x1 - 0.56, oy + 2.3, 2.3], [R.x1 - 0.56, oy + 2.6, -1.6]], cold, 0.22, paneMask({ cols: 1, rows: 1, slats: 8, slatPart: 1, fade: 0.6 }))));
  const air = shaftMask();
  for (const [x0, x1, op] of [[win.x0, win.x0 + ww / 3, 0.07], [win.x0 + ww / 3, win.x0 + ww * 2 / 3, 0.09], [win.x0 + ww * 2 / 3, win.x1, 0.06]]) {
    g.add(rig.add('street', shaft([[x0, oy + win.y1 - 0.2, R.z0 + 0.1], [x1, oy + win.y1 - 0.2, R.z0 + 0.1], [x1 + 2.0, fy, 2.2], [x0 + 2.0, fy, 2.2]], cold, op, air)));
  }
  // cyan from the Kestrel board, pulsing slowly with the hologram
  const kest = rig.add('kestrel', patch([[win.x0 - 0.2, fy, R.z0 + 0.5], [win.x1 - 0.8, fy, R.z0 + 0.5], [win.x1 - 2.6, fy, 1.3], [win.x0 - 2.2, fy, 1.3]], CYAN, 0.2, paneMask({ cols: 3, rows: 1, fade: 0.75 })));
  g.add(kest);
  // warm, from the desk lamp: on the blotter, down the front of the desk onto the rug, and a little on the wall behind
  const pool = poolMask();
  g.add(patch([[dx - 1.1, oy + 0.835, dz + 0.55], [dx + 0.9, oy + 0.835, dz + 0.55], [dx + 0.9, oy + 0.835, dz - 0.55], [dx - 1.1, oy + 0.835, dz - 0.55]], AMBER, 0.7, pool));
  g.add(patch([[dx - 1.6, oy + 0.03, dz + 2.2], [dx + 1.4, oy + 0.03, dz + 2.2], [dx + 1.4, oy + 0.03, dz + 0.4], [dx - 1.6, oy + 0.03, dz + 0.4]], AMBER, 0.3, pool));
  // the caged bulb in the stairwell: a pool on the tiles, a wash on the wall and up the first stairs
  g.add(patch([[-10.3, 0.02, 1.2], [-8.0, 0.02, 1.2], [-8.0, 0.02, R.z0 + 0.1], [-10.3, 0.02, R.z0 + 0.1]], 0xfbdb8b, 0.55, pool));
  g.add(patch([[-10.3, 0.6, R.z0 + 0.06], [-8.2, 0.6, R.z0 + 0.06], [-8.2, 3.4, R.z0 + 0.06], [-10.3, 3.4, R.z0 + 0.06]], 0xfbdb8b, 0.45, pool));
  // light spilling down from the office door onto the top stairs
  g.add(patch([[S.x1 - 1.6, UP - 1.2, S.z1 - 0.1], [S.x1, UP + 0.03, S.z1 - 0.1], [S.x1, UP + 0.03, S.z0], [S.x1 - 1.6, UP - 1.2, S.z0]], AMBER, 0.3, pool));

  let level = 1;
  const tick = (t) => {
    rainOut(t);
    // a tram passes now and then and the street light stutters; the Kestrel board breathes
    const pass = (t % 13) > 12.2 ? (Math.floor(t * 10) % 2 ? 0.45 : 0.8) : 1;
    level = pass;
    rig.set('street', pass);
    rig.set('kestrel', 0.6 + 0.4 * Math.round((0.5 + 0.5 * Math.sin(t * 1.7)) * 3) / 3);
    return level;
  };

  // boxes she cannot walk through, in world coordinates; `up` marks the ones that stand on the office floor
  const at = (x0, x1, z0, z1) => [R.x + x0, R.x + x1, R.z + z0, R.z + z1];
  const solids = [
    at(dx - 1.3, dx + 1.3, dz - 1.9, dz + 0.55),                 // desk and chair
    at(R.x1 - 0.9, R.x1, -2.0, 2.6),                             // card cabinets
    at(5.1, 6.1, R.z0, R.z0 + 1.3),                              // file cabinet
    at(-4.0, -2.8, R.z0, R.z0 + 0.6),                            // tube terminal
    at(-1.3, -0.7, R.z0, R.z0 + 0.65),                           // plant
    at(-4.0, -3.2, 1.9, 2.5),                                    // file boxes
    at(-2.7, -2.1, 1.6, 2.3),                                    // visitor's chair
    at(-7.5, -6.2, 1.9, 2.4),                                    // bicycle
  ];
  return {
    group: g, tick, solids,
    light: { sky: 0x3a4a78, ground: 0x321a12, hemi: 1.35, key: 0x9fc0f0, keyK: 1.5, dir: [0.9, -0.8, 1.0], bg: 0x08080e },
    get level() { return level; },
  };
}
