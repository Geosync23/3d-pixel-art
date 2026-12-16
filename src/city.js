// Demo scene for the pixel look: a rain-soaked street in a near-future megacity.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createPixelLook, PALETTES, toon, glow as GL, isoCamera, beam, rain } from './pixel-look.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNoirAudio } from './noir-audio.js';
import { createRain } from './rain-audio.js';
import rainUrl from './audio/rain.mp3';
import { makeCtx, human, rb, cyl, sph, canvasTex, rnd } from './model-kit.js';

const $ = (id) => document.getElementById(id);
// The city is built with a seeded random generator, so it is the same on every load and screenshots are comparable.
// Math.random is swapped for the duration of the build and handed back just before the frame loop starts (see the bottom of the file).
const SEED = 20261216, _sysRandom = Math.random;
let _seed = SEED;
Math.random = () => { _seed = (_seed + 0x6D2B79F5) | 0; let r = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x08090d); scene.fog = new THREE.Fog(0x12141a, 75, 160);
const C = makeCtx(scene, null), { add } = C, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ticks = [], LEN = 196, XMAX = LEN / 2 - 12;   // length of the street along x
// every lit material is registered with its authored colour, so a look can re-tint the whole scene (see LOOKS at the bottom)
const reg = [], K = { sign: 1, lamp: 30, pud: 0.17 }, signLights = [], puddles = [];
const cars = [], solid = [], indoor = [];   // things the character cannot walk through [x0, x1, z0, z1]; people to place inside shops
const T = (color, o) => { const m = toon(color, o); reg.push([m, new THREE.Color(color), !!(o && o.map)]); return m; };

// ---------- street ----------
const road = canvasTex(512, (x, s) => { x.fillStyle = '#2a2e39'; x.fillRect(0, 0, s, s); for (let i = 0; i < 16; i++) { x.fillStyle = '#20232c'; x.beginPath(); x.ellipse(Math.random() * s, Math.random() * s, rnd(20, 80), rnd(8, 26), 0, 0, 6.3); x.fill(); } x.fillStyle = '#9aa1ad'; for (let i = 0; i < 4; i++) x.fillRect(i * 128 + 20, s / 2 - 5, 70, 10); x.fillStyle = '#727988'; x.fillRect(0, 40, s, 6); x.fillRect(0, s - 46, s, 6); }, 1);
road.repeat.set(16, 1); const rd = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 8).rotateX(-Math.PI / 2), T(0xffffff, { map: road })); rd.position.set(0, 0, 0.5); rd.receiveShadow = true; scene.add(rd);
const pave = canvasTex(256, (x, s) => { x.fillStyle = '#525866'; x.fillRect(0, 0, s, s); x.strokeStyle = '#3b404d'; x.lineWidth = 4; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, s); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(s, i * 64); x.stroke(); } }, 1);
for (const [z, d] of [[-5.5, 4], [8.5, 8]]) { const m = T(0xffffff, { map: pave.clone() }); m.map.repeat.set(LEN / 2, d / 2); m.map.needsUpdate = true; add(scene, box(LEN, 0.25, d), m, 0, 0.125, z); add(scene, box(LEN, 0.27, 0.22), T(0x727988), 0, 0.135, z < 0 ? -3.6 : 4.6); }
for (let i = 0; i < 7; i++) add(scene, box(0.5, 0.02, 3.2), T(0xcfd5dc), -5 + i * 0.9, 0.011, 0.5, true);

// ---------- towers ----------
const facade = (w, h, wall, lit, dark = '#0d0e13') => { const cols = Math.max(3, Math.round(w / 1.4)), rows = Math.max(4, Math.round(h / 1.5)), cells = Array.from({ length: cols * rows }, () => { const k = Math.random(); return k < 0.17 ? lit[0] : k < 0.25 ? lit[1] : k < 0.28 ? lit[2] : null; });
  const draw = (emit) => canvasTex(256, (x, s) => { const cw = s / cols, rh = s / rows; x.fillStyle = emit ? '#000' : wall; x.fillRect(0, 0, s, s); for (let r = 0; r < rows; r++) { if (!emit) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(0, r * rh, s, Math.max(2, rh * 0.1)); } for (let c = 0; c < cols; c++) { const k = cells[r * cols + c]; if (emit && !k) continue; x.fillStyle = k || dark; x.fillRect(c * cw + cw * 0.2, r * rh + rh * 0.28, cw * 0.6, rh * 0.5); } } }, 1);
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, map: draw(false), emissive: 0xffffff, emissiveMap: draw(true), emissiveIntensity: 0.95 }); m.userData.e = 0.95; reg.push([m, new THREE.Color(0xffffff), true]); return m; };
// wet-street reflection under a sign: a soft-edged oval, not a hard rectangle
const sheen = canvasTex(128, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#9a9a9a'); g.addColorStop(0.7, '#2e2e2e'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, s, s); });

// ---------- street level: every tower stands on an open ground floor of shopfronts and row houses you can see into ----------
const GF = 3.7, SD = 3.2, _mc = new Map(), _gc = new Map(), pick = (a) => a[(Math.random() * a.length) | 0];
const M = (hex) => _mc.get(hex) || (_mc.set(hex, T(hex)), _mc.get(hex)), G = (hex, k = 1.4) => _gc.get(hex + '/' + k) || (_gc.set(hex + '/' + k, GL(hex, k)), _gc.get(hex + '/' + k));
const GOODS = [0xc83838, 0xe89a40, 0x2c7a44, 0x2e9a9c, 0xcfd5dc, 0xf065a8, 0x34506a, 0xf7d58c], DARK = 0x12141a, SCR = [0x7fe0d4, 0xf065a8, 0xe89a40, 0x4fb86a].map((c) => GL(c, 1.6));
ticks.push((t) => { SCR.forEach((m, i) => { const k = Math.floor(t * (2.5 + i * 0.7) + i * 1.3) % 5; m.color.setHex([0x7fe0d4, 0xf065a8, 0xe89a40, 0x4fb86a, 0xcfd5dc][(k + i) % 5]).multiplyScalar(k === 4 ? 0.5 : 1.6); }); });
// a bay is built from hundreds of small boxes; they are merged into one mesh per material so detail costs almost nothing to draw
function bayKit(g, cx, zf, gx, gz) {
  const batch = new Map(), y0 = 0.33;
  const Bg = (geo, mat, x, y, z, rx = 0, rz = 0) => { if (rx) geo.rotateX(rx); if (rz) geo.rotateZ(rz); geo.translate(cx + x, y0 + y, zf + z); (batch.get(mat) || batch.set(mat, []).get(mat)).push(geo); };
  const B = (w, h, d, mat, x, y, z, rx, rz) => Bg(box(w, h, d), mat, x, y, z, rx, rz);
  const flush = () => { for (const [mat, geos] of batch) { const me = new THREE.Mesh(mergeGeometries(geos), mat); me.receiveShadow = true; g.add(me); } };
  const spill = (col, w, zc = 1.5, dz = 3.4) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, dz).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, map: sheen, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); p.position.set(cx, 0.275, zf + zc); g.add(p); puddles.push(p); };
  // glazed shopfront: frame, stall riser, mullions, open door, and a lit interior shell (bright back wall, dimmer side wall and floor)
  const front = (bw, o) => { const F = M(o.frame), s = o.door, dx = s * (bw / 2 - 0.85), xa = s > 0 ? -bw / 2 + 0.1 : -bw / 2 + 1.6, xb = s > 0 ? bw / 2 - 1.6 : bw / 2 - 0.1, len = xb - xa, mid = (xa + xb) / 2;
    for (const e of [-1, 1]) B(0.18, 3.5, 0.22, F, e * (bw / 2 - 0.09), 1.75, -0.05); B(bw, 0.5, 0.2, F, 0, 3.3, -0.05); B(len, 0.45, 0.16, F, mid, 0.22, -0.05); B(len, 0.06, 0.32, F, mid, 0.48, -0.05); B(len, 0.08, 0.1, F, mid, 2.55, -0.05);
    for (let i = 1, n = Math.max(1, Math.round(len / 1.3)); i < n; i++) B(0.08, 2.6, 0.1, F, xa + len * i / n, 1.75, -0.05);
    for (const e of [-1, 1]) B(0.1, 3.05, 0.14, F, dx + e * 0.6, 1.52, -0.05); B(0.07, 2.4, 1.0, M(o.doorCol ?? o.frame), dx + s * 0.56, 1.2, -0.56); B(0.05, 0.9, 0.5, G(o.spill, 0.9), dx + s * 0.53, 1.75, -0.56); B(1.1, 0.03, 0.7, M(0x2a2e39), dx, -0.05, 0.4);
    B(bw - 0.1, 3.5, 0.08, G(o.wall, o.k), 0, 1.75, -SD + 0.1); for (const e of [-1, 1]) B(0.06, 3.5, SD - 0.3, G(o.wall, o.k * 0.62), e * (bw / 2 - 0.14), 1.75, -SD / 2); B(bw - 0.2, 0.04, SD - 0.2, G(o.floor ?? o.wall, 0.3), 0, 0.02, -SD / 2); B(bw * 0.6, 0.06, 0.18, G(o.spill, 1.7), 0, 3.5, -1.5);
    spill(o.spill, bw * 1.1); return { dx, xa, xb, len, mid }; };
  const shelf = (x, y, z, w, cols, hh = [0.2, 0.42]) => { B(w, 0.06, 0.36, M(0x4f2e20), x, y, z); for (let u = -w / 2 + 0.2; u < w / 2 - 0.1; u += rnd(0.24, 0.36)) B(0.18, rnd(hh[0], hh[1]), 0.22, typeof cols === 'function' ? cols() : M(pick(cols)), x + u, y + 0.2, z); };
  const plant = (x, z, h = 1.2) => { B(0.4, 0.4, 0.4, M(0x7e4a2c), x, 0.2, z); Bg(sph(0.42, 6, 5), M(0x2c7a44), x, 0.4 + h * 0.6, z); Bg(sph(0.3, 6, 4), M(0x1c3a2a), x + 0.12, 0.4 + h, z - 0.1); };
  const stool = (x, z, c = 0x6a2020) => { B(0.06, 0.72, 0.06, M(0x525866), x, 0.36, z); Bg(cyl(0.2, 0.2, 0.08, 8), M(c), x, 0.75, z); };
  return { B, Bg, flush, front, shelf, plant, stool, spill, wx: (x) => gx + cx + x, wz: (z) => gz + zf + z };
}
const BAYS = {
  grocery(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: 1, frame: 0x1c3a2a, wall: 0xf7d58c, k: 0.82, spill: 0xf7d58c });
    for (let r = 0; r < 4; r++) K.shelf(0, 0.6 + r * 0.68, -SD + 0.34, bw - 0.7, GOODS); for (const x of [-bw / 4, bw / 8]) { B(bw * 0.28, 0.9, 0.7, M(0x525866), x, 0.45, -1.55); K.shelf(x, 0.93, -1.55, bw * 0.28, GOODS, [0.15, 0.3]); K.shelf(x, 1.5, -1.55, bw * 0.24, GOODS, [0.15, 0.3]); }
    B(1.0, 0.95, 0.6, M(0x7e4a2c), f.dx - 0.2, 0.47, -2.2); B(0.34, 0.26, 0.3, M(DARK), f.dx - 0.2, 1.08, -2.2); B(0.26, 0.14, 0.04, G(0x7fe0d4, 1.3), f.dx - 0.2, 1.12, -2.04);
    for (let i = 0, n = Math.floor(f.len / 1.05); i < n; i++) { const x = f.xa + 0.55 + i * 1.05, c = [0xe89a40, 0x2c7a44, 0xc83838, 0xf7d58c][i % 4]; B(0.95, 0.5, 0.7, M(0x7e4a2c), x, 0.17, 0.5, -0.25); for (let j = 0; j < 8; j++) Bg(sph(0.11, 5, 4), M(j % 5 ? c : 0xcfd5dc), x - 0.33 + (j % 4) * 0.22, 0.5 - (j > 3 ? 0.1 : 0), 0.38 + (j > 3 ? 0.3 : 0)); }
    for (let i = 0, n = Math.round(bw / 0.9); i < n; i++) B(bw / n, 0.07, 1.5, M(i % 2 ? 0x2c7a44 : 0xcfd5dc), -bw / 2 + (i + 0.5) * bw / n, 2.95, 0.6, 0.32);
    solid.push([K.wx(f.xa), K.wx(f.xb), -7.6, -6.6]); indoor.push([K.wx(-bw / 4 + 1.6), K.wz(-1.0), 2.6, { coat: 0x1b5a60 }]); indoor.push([K.wx(f.dx - 0.2), K.wz(-2.75), 0, { coat: 0x2c7a44, hat: 0xcfd5dc }]); },
  hotel(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: 1, frame: 0x7e4a2c, wall: 0xe89a40, k: 0.72, spill: 0xf7d58c, doorCol: 0x4f2e20 }), dk = f.mid - 0.2;
    B(2.6, 1.0, 0.7, M(0x4f2e20), dk, 0.5, -2.2); B(2.7, 0.06, 0.8, M(0xb8682e), dk, 1.03, -2.2); B(0.06, 0.3, 0.06, M(0xb8682e), dk + 0.9, 1.2, -2.2); B(0.34, 0.14, 0.2, G(0x4fb86a, 1.5), dk + 0.9, 1.4, -2.2); B(0.2, 0.1, 0.2, G(0xf7d58c, 1.8), dk - 0.9, 1.12, -2.2);
    B(1.7, 1.1, 0.06, M(0x2a1a14), dk, 2.35, -SD + 0.18); for (let i = 0; i < 15; i++) B(0.07, 0.12, 0.04, G(i % 4 ? 0xf7d58c : 0x7fe0d4, 1.5), dk - 0.64 + (i % 5) * 0.32, 2.0 + Math.floor(i / 5) * 0.34, -SD + 0.23);
    K.plant(f.xa + 0.5, -0.8, 1.5); B(0.95, 0.42, 0.85, M(0x6a2020), f.xa + 0.75, 0.21, -2.3); B(0.95, 0.65, 0.2, M(0x6a2020), f.xa + 0.75, 0.6, -2.65); B(0.2, 0.5, 0.85, M(0x6a2020), f.xa + 0.3, 0.45, -2.3);
    B(1.15, 0.03, SD, M(0x6a2020), f.dx, 0.04, -SD / 2); B(1.15, 0.03, 2.6, M(0x6a2020), f.dx, -0.06, 1.3); B(1.9, 0.14, 2.7, M(0x6a2020), f.dx, 3.0, 1.3); B(1.94, 0.3, 0.06, M(0x4f2e20), f.dx, 2.86, 2.66); for (const e of [-1, 1]) B(0.07, 2.95, 0.07, M(0xb8682e), f.dx + e * 0.88, 1.45, 2.55); for (let i = 0; i < 6; i++) B(0.09, 0.09, 0.09, G(0xf7d58c, 2.2), f.dx - 0.8 + i * 0.32, 2.66, 2.7);
    Bg(new THREE.SphereGeometry(0.3, 8, 6), G(0xf7d58c, 1.5), dk, 3.1, -1.4); indoor.push([K.wx(dk), K.wz(-2.75), 0, { coat: 0x6a2020, hat: 0x6a2020 }]); },
  bar(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: -1, frame: 0x2a1a14, wall: 0x5c2552, k: 1.0, floor: 0x2c1630, spill: 0xf065a8 });
    B(bw - 1.0, 1.05, 0.5, M(0x4f2e20), 0.3, 0.52, -1.9); B(bw - 0.9, 0.06, 0.62, M(0xb8682e), 0.3, 1.08, -1.9); for (let x = -bw / 2 + 1.2; x < bw / 2 - 0.3; x += 0.7) K.stool(x, -1.35);
    for (let r = 0; r < 3; r++) K.shelf(0.2, 1.5 + r * 0.6, -SD + 0.3, bw - 1.0, () => G(pick([0x2c7a44, 0xe89a40, 0x7fe0d4, 0xc83838, 0xf7d58c]), 1.0), [0.25, 0.4]);
    Bg(new THREE.TorusGeometry(0.34, 0.05, 4, 10), G(0xf065a8, 2), f.mid - 0.2, 1.9, -0.12); B(0.5, 0.07, 0.07, G(0x7fe0d4, 2), f.mid + 0.45, 1.6, -0.12); B(0.07, 0.5, 0.07, G(0x7fe0d4, 2), f.mid + 0.45, 1.85, -0.12);
    for (const x of [-0.5, 0.6]) { B(0.03, 0.9, 0.03, M(DARK), x, 3.05, -1.9); Bg(new THREE.ConeGeometry(0.2, 0.22, 6), G(0xe89a40, 1.6), x, 2.55, -1.9); } indoor.push([K.wx(0.6), K.wz(-2.45), 0, { coat: 0x12141a }]); },
  noodle(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: 1, frame: 0x6a2020, wall: 0xe89a40, k: 0.78, spill: 0xe89a40 });
    B(2.4, 0.9, 0.7, M(0x525866), f.xa + 1.4, 0.45, -SD + 0.5); for (const x of [0.8, 1.7]) Bg(cyl(0.3, 0.28, 0.5, 8), M(0x9aa1ad), f.xa + x, 1.15, -SD + 0.5); B(2.5, 0.4, 0.8, M(0x727988), f.xa + 1.4, 2.9, -SD + 0.5); B(0.3, 0.5, 0.3, M(0x727988), f.xa + 1.4, 3.3, -SD + 0.4);
    for (let i = 0; i < 3; i++) { const x = f.xa + 3.4 + i * 1.5; if (x > f.xb) break; B(1.2, 0.62, 0.05, G(0xf7d58c, 1.35), x, 2.75, -SD + 0.17); for (let r = 0; r < 3; r++) B(0.3 + ((i + r) % 3) * 0.25, 0.05, 0.06, M(r ? DARK : 0xc83838), x - 0.2, 2.92 - r * 0.17, -SD + 0.2); }
    K.shelf(f.xa + 4.6, 1.6, -SD + 0.32, 3.4, [0xcfd5dc, 0x9aa1ad, 0xc83838], [0.1, 0.18]);
    for (let x = f.xa + 3.6; x < f.xb + 0.4; x += 2.0) { B(1.0, 0.06, 0.7, M(0x7e4a2c), x, 0.8, -1.5); B(0.1, 0.8, 0.1, M(0x2a2e39), x, 0.4, -1.5); for (const e of [-1, 1]) { B(0.3, 0.5, 0.7, M(0x9a3030), x + e * 0.72, 0.25, -1.5); B(0.08, 0.6, 0.7, M(0x9a3030), x + e * 0.86, 0.75, -1.5); } B(0.16, 0.1, 0.16, M(0xcfd5dc), x - 0.2, 0.88, -1.5); B(0.03, 1.2, 0.03, M(DARK), x, 2.9, -1.5); Bg(sph(0.2, 7, 5), G(0xc83838, 1.5), x, 2.2, -1.5); }
    indoor.push([K.wx(f.xa + 2.2), K.wz(-SD + 1.2), 0.3, { coat: 0xcfd5dc, hat: 0xcfd5dc }]); },
  arcade(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: 1, frame: 0x2c1630, wall: 0x5c2552, k: 0.95, floor: 0x2c1630, spill: 0x7fe0d4 });
    for (let i = 0, n = Math.floor((bw - 0.8) / 1.0); i < n; i++) { const x = -bw / 2 + 0.9 + i * 1.0, z = -SD + 0.55; B(0.72, 1.75, 0.7, M(DARK), x, 0.87, z); B(0.52, 0.42, 0.05, SCR[i % 4], x, 1.28, z + 0.36, -0.2); B(0.62, 0.18, 0.06, G(GOODS[(i * 3 + 1) % 8], 1.7), x, 1.64, z + 0.37); B(0.66, 0.08, 0.3, M(0x3b404d), x, 0.92, z + 0.45, 0.2); B(0.06, 0.1, 0.06, G(0xc83838, 1.6), x - 0.12, 1.0, z + 0.48); }
    for (let i = 0; i < 2; i++) { const z = -0.7 - i * 0.95, x = bw / 2 - 0.6; B(0.7, 1.75, 0.72, M(DARK), x, 0.87, z); B(0.05, 0.42, 0.52, SCR[(i + 2) % 4], x - 0.37, 1.28, z); B(0.06, 0.18, 0.62, G(0xf065a8, 1.7), x - 0.37, 1.64, z); }
    const cxm = f.xa + 0.75; B(0.95, 0.8, 0.95, M(0xc83838), cxm, 0.4, -0.75); B(0.95, 0.28, 0.95, M(0xc83838), cxm, 2.05, -0.75); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(0.06, 1.0, 0.06, M(0xcfd5dc), cxm + a * 0.44, 1.4, -0.75 + b * 0.44); B(0.8, 0.04, 0.8, G(0xf7d58c, 1.3), cxm, 1.9, -0.75); for (let j = 0; j < 9; j++) B(0.2, 0.2, 0.2, M(GOODS[j % 8]), cxm - 0.25 + (j % 3) * 0.25, 0.9 + (j > 5 ? 0.18 : 0), -1.0 + Math.floor(j / 3) * 0.25); B(0.04, 0.4, 0.04, M(0x9aa1ad), cxm, 1.7, -0.75);
    B(bw - 1, 0.06, 0.08, G(0xf065a8, 1.9), 0, 3.45, -0.9); B(bw - 1, 0.06, 0.08, G(0x7fe0d4, 1.9), 0, 3.45, -2.1); indoor.push([K.wx(-bw / 2 + 2.9), K.wz(-SD + 1.45), Math.PI, { coat: 0x223246, hat: 0xc83838 }]); indoor.push([K.wx(bw / 2 - 1.5), K.wz(-0.7), Math.PI / 2, { coat: 0x5c2552 }]); },
  clinic(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: -1, frame: 0x9aa1ad, wall: 0x9aa1ad, k: 0.95, floor: 0xcfd5dc, spill: 0xcfd5dc });
    B(0.22, 0.7, 0.06, G(0x4fb86a, 1.7), f.mid, 3.3, 0.08); B(0.7, 0.22, 0.06, G(0x4fb86a, 1.7), f.mid, 3.3, 0.08);
    B(1.7, 1.0, 0.5, M(0xcfd5dc), f.mid - 0.3, 0.5, -2.0); B(1.7, 0.1, 0.52, M(0x2e9a9c), f.mid - 0.3, 0.9, -2.0); B(0.4, 0.3, 0.06, M(DARK), f.mid - 0.5, 1.2, -2.0); B(0.34, 0.24, 0.04, G(0x7fe0d4, 1.3), f.mid - 0.5, 1.2, -1.96);
    B(0.9, 1.1, 0.25, M(0xcfd5dc), f.mid + 0.8, 2.2, -SD + 0.27); B(0.12, 0.4, 0.04, G(0xc83838, 1.5), f.mid + 0.8, 2.2, -SD + 0.41); B(0.4, 0.12, 0.04, G(0xc83838, 1.5), f.mid + 0.8, 2.2, -SD + 0.41);
    for (let i = 0; i < 3; i++) { const z = -0.6 - i * 0.6; B(0.45, 0.08, 0.45, M(0x2e9a9c), bw / 2 - 0.55, 0.45, z); B(0.08, 0.5, 0.45, M(0x2e9a9c), bw / 2 - 0.3, 0.72, z); B(0.05, 0.45, 0.05, M(0x525866), bw / 2 - 0.55, 0.22, z); }
    B(0.05, 2.2, 1.3, M(0x2e9a9c), f.mid - 1.5, 1.4, -2.5); B(0.05, 0.05, 1.4, M(0x9aa1ad), f.mid - 1.5, 2.55, -2.5); K.plant(bw / 2 - 0.6, -2.6, 0.9); B(bw - 0.6, 0.06, 0.14, G(0xcfd5dc, 1.8), 0, 3.5, -2.2); indoor.push([K.wx(f.mid - 0.3), K.wz(-2.5), 0, { coat: 0xcfd5dc }]); },
  pawn(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: -1, frame: 0x4f2e20, wall: 0xb8682e, k: 0.7, spill: 0xe89a40 });
    for (let x = f.xa + 0.15; x < f.xb; x += 0.3) B(0.04, 2.05, 0.04, M(DARK), x, 1.52, 0.04); for (const e of [-1, 0, 1]) Bg(sph(0.14, 7, 5), G(0xe89a40, 1.9), f.mid + e * 0.3, 3.3 - Math.abs(e) * 0.12 + 0.1, 0.12);
    B(f.len - 0.2, 0.3, 0.5, M(0x2a1a14), f.mid, 0.62, -0.42); B(f.len - 0.2, 0.62, 0.34, M(0x2a1a14), f.mid, 0.78, -0.84);
    for (let x = f.xa + 0.4, i = 0; x < f.xb - 0.2; x += 0.62, i++) { if (i % 3 === 0) { B(0.44, 0.34, 0.3, M(DARK), x, 0.95, -0.42); B(0.34, 0.24, 0.03, SCR[i % 4], x, 0.96, -0.26); } else if (i % 3 === 1) { B(0.16, 0.2, 0.14, G(0xe89a40, 1.5), x, 0.87, -0.42); B(0.28, 0.1, 0.2, G(0xf7d58c, 1.4), x, 1.14, -0.84); } else { B(0.4, 0.22, 0.2, M(0x9aa1ad), x, 0.88, -0.42); B(0.1, 0.1, 0.03, G(0xc83838, 1.6), x - 0.1, 0.9, -0.31); B(0.3, 0.3, 0.2, M(0x34506a), x, 1.24, -0.84); } }
    for (let i = 0; i < 3; i++) { const x = f.mid - 0.9 + i * 0.9, c = [0xc83838, 0xe89a40, 0x2e9a9c][i]; B(0.36, 0.46, 0.08, M(c), x, 1.75, -SD + 0.2); B(0.26, 0.3, 0.08, M(c), x, 2.08, -SD + 0.2); B(0.07, 0.75, 0.05, M(0x2a1a14), x, 2.55, -SD + 0.2); }
    B(0.85, 1.05, 0.7, M(0x3b404d), bw / 2 - 0.7, 0.52, -2.5); Bg(cyl(0.14, 0.14, 0.06, 8), M(0x9aa1ad), bw / 2 - 0.7, 0.6, -2.12, Math.PI / 2); B(1.3, 1.0, 0.5, M(0x4f2e20), f.mid, 0.5, -2.1); B(0.03, 0.9, 0.03, M(DARK), f.mid, 3.05, -1.6); Bg(new THREE.ConeGeometry(0.24, 0.2, 6), G(0xe89a40, 1.7), f.mid, 2.55, -1.6); indoor.push([K.wx(f.mid), K.wz(-2.6), 0, { coat: 0x4f2e20, hat: 0x2a1a14 }]); },
  tattoo(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: 1, frame: DARK, wall: 0x2e9a9c, k: 0.8, floor: 0x1b5a60, spill: 0x7fe0d4 });
    for (let i = 0; i < 10; i++) { const x = -bw / 2 + 0.6 + (i % 5) * ((bw - 1.2) / 4), y = 1.6 + Math.floor(i / 5) * 0.75; B(0.42, 0.55, 0.04, G(0xcfd5dc, 0.95), x, y, -SD + 0.16); B(0.2, 0.2 + (i % 3) * 0.08, 0.05, M([DARK, 0xc83838, 0x34506a][i % 3]), x + ((i % 2) - 0.5) * 0.08, y, -SD + 0.17); }
    B(0.6, 0.3, 1.5, M(0x6a2020), -0.3, 0.6, -1.7); B(0.6, 0.3, 0.6, M(0x6a2020), -0.3, 0.86, -2.3, -0.6); B(0.3, 0.5, 0.3, M(0x525866), -0.3, 0.25, -1.7); K.stool(0.5, -1.7, DARK); B(0.04, 1.5, 0.04, M(0x9aa1ad), -0.9, 0.75, -2.4); B(0.04, 0.04, 0.7, M(0x9aa1ad), -0.9, 1.5, -2.1, 0.5); B(0.2, 0.12, 0.2, G(0xf7d58c, 2.2), -0.9, 1.62, -1.75);
    B(1.2, 0.95, 0.5, M(0x12141a), f.dx - 0.2, 0.47, -2.4); B(0.4, 0.3, 0.3, M(0x3b404d), f.dx - 0.2, 1.1, -2.4); Bg(new THREE.TorusGeometry(0.32, 0.05, 4, 10), G(0xf065a8, 2), f.mid, 1.8, -0.12); B(0.06, 0.5, 0.06, G(0xf065a8, 2), f.mid, 1.8, -0.12, 0, 0.7); indoor.push([K.wx(0.5), K.wz(-1.7), -Math.PI / 2, { coat: DARK }]); },
  laundry(K, bw) { const { B, Bg } = K, f = K.front(bw, { door: -1, frame: 0x34506a, wall: 0xcfd5dc, k: 0.85, floor: 0x9aa1ad, spill: 0xcfd5dc });
    for (let i = 0, n = Math.floor((bw - 0.5) / 0.86); i < n; i++) { const x = -bw / 2 + 0.7 + i * 0.86, z = -SD + 0.5; B(0.8, 0.95, 0.7, M(0xcfd5dc), x, 0.47, z); Bg(cyl(0.27, 0.27, 0.06, 10), i % 3 === 1 ? G(0x7fe0d4, 1.1) : M(0x16202e), x, 0.5, z + 0.37, Math.PI / 2); B(0.5, 0.08, 0.04, M(0x34506a), x, 0.87, z + 0.36);
      B(0.8, 0.95, 0.7, M(0x9aa1ad), x, 1.5, z); Bg(cyl(0.29, 0.29, 0.06, 10), i % 3 === 0 ? G(0xe89a40, 1.1) : M(0x16202e), x, 1.5, z + 0.37, Math.PI / 2); B(0.08, 0.08, 0.04, G(i % 2 ? 0xc83838 : 0x4fb86a, 1.6), x + 0.28, 1.88, z + 0.36); }
    B(1.8, 0.08, 0.45, M(0x7e4a2c), f.mid, 0.5, -1.4); for (const e of [-1, 1]) B(0.08, 0.5, 0.4, M(0x525866), f.mid + e * 0.75, 0.25, -1.4); B(0.55, 0.36, 0.42, M(0x2e9a9c), f.mid + 0.4, 0.72, -1.4); B(0.4, 0.14, 0.3, M(0xf065a8), f.mid + 0.4, 0.95, -1.4);
    B(0.7, 0.06, 1.3, M(0xcfd5dc), bw / 2 - 0.55, 0.9, -1.0); B(0.3, 0.2, 0.4, M(0x34506a), bw / 2 - 0.55, 1.03, -1.0); B(bw - 0.8, 0.06, 0.14, G(0xcfd5dc, 1.9), 0, 3.5, -1.6); indoor.push([K.wx(f.mid - 0.4), K.wz(-1.0), Math.PI, { coat: 0x7e4a2c }]); },
  // a row house: stone base, brick front, a stoop up to a painted door, and a bay window you can see into
  row(K, bw, i) { const { B, Bg } = K, brick = [0x5a3a2e, 0x4a342c, 0x3b404d, 0x55301f][i % 4], trim = [0x9aa1ad, 0xcfd5dc, 0x727988][i % 3], s = i % 2 ? -1 : 1, dx = s * (bw / 2 - 0.95), ww = Math.min(1.9, bw - 2.3), wx = -s * (bw / 2 - 0.25 - ww / 2), doorC = [0x6a2020, 0x1b5a60, 0x1c3a2a, 0x223246][i % 4], warm = [0xf7d58c, 0xe89a40, 0xf065a8, 0x7fe0d4][(i * 3) % 4];
    B(bw, 3.62, 0.25, M(brick), 0, 1.8, -0.5); B(bw, 0.95, 0.34, M(0x525866), 0, 0.47, -0.42); B(bw, 0.2, 0.5, M(trim), 0, 3.5, -0.35); B(bw, 0.07, 0.32, M(trim), 0, 0.97, -0.4); for (let r = 0; r < 5; r++) B(bw, 0.03, 0.02, M(0x2a1a14), 0, 1.35 + r * 0.42, -0.37);
    B(0.7, 0.32, 0.05, G(0xe89a40, 0.85), wx, 0.5, -0.24); for (let k = -1; k <= 1; k++) B(0.04, 0.34, 0.04, M(DARK), wx + k * 0.2, 0.5, -0.2);
    for (let k = 0; k < 4; k++) B(1.3, 0.225 * (k + 1), 0.3, M(0x727988), dx, 0.1125 * (k + 1) - 0.08, 1.05 - k * 0.3); B(1.3, 0.9, 0.42, M(0x727988), dx, 0.37, -0.16);
    for (const e of [-1, 1]) { B(0.05, 0.75, 0.05, M(DARK), dx + e * 0.62, 0.45, 1.15); B(0.05, 0.75, 0.05, M(DARK), dx + e * 0.62, 1.25, 0.0); B(0.05, 0.05, 1.55, M(DARK), dx + e * 0.62, 1.22, 0.57, 0.6); B(0.04, 0.04, 1.5, M(DARK), dx + e * 0.62, 0.9, 0.57, 0.6); }
    B(1.25, 2.5, 0.1, M(trim), dx, 2.07, -0.38); B(0.95, 1.95, 0.1, M(doorC), dx, 1.82, -0.33); B(0.95, 0.32, 0.06, G(0xf7d58c, 1.2), dx, 3.0, -0.31); B(0.3, 0.6, 0.04, M(DARK), dx, 2.2, -0.27); B(0.07, 0.07, 0.07, G(0xe89a40, 1.8), dx + 0.32, 1.8, -0.26); B(0.14, 0.22, 0.14, G(0xf7d58c, 2.2), dx - s * 0.82, 2.75, -0.28); B(0.04, 0.1, 0.2, M(DARK), dx - s * 0.82, 2.9, -0.32);
    // bay window: projecting frame, lit room behind, curtains and something on the sill
    B(ww + 0.24, 0.12, 0.62, M(trim), wx, 1.38, -0.1); B(ww + 0.24, 0.12, 0.62, M(trim), wx, 3.05, -0.1); for (const e of [-1, 0, 1]) B(0.09, 1.6, 0.09, M(trim), wx + e * ww / 2, 2.2, 0.16); B(ww, 0.07, 0.07, M(trim), wx, 2.55, 0.16); for (const e of [-1, 1]) B(0.07, 1.6, 0.45, M(trim), wx + e * (ww / 2 + 0.05), 2.2, -0.1); B(0.5, 0.2, 0.3, M(0x525866), wx, 1.22, -0.2);
    B(ww, 1.6, 0.05, G(warm, 0.85), wx, 2.2, -0.34); for (const e of [-1, 1]) B(0.32, 1.6, 0.08, M([0x6a2020, 0x34506a, 0x5c2552][i % 3]), wx + e * (ww / 2 - 0.16), 2.2, -0.22); B(ww, 0.14, 0.1, M([0x6a2020, 0x34506a, 0x5c2552][i % 3]), wx, 2.93, -0.22);
    if (i % 3 === 0) { B(0.34, 0.18, 0.14, M(DARK), wx - 0.25, 1.55, 0.0); B(0.15, 0.15, 0.13, M(DARK), wx - 0.06, 1.7, 0.0); B(0.04, 0.07, 0.04, M(DARK), wx - 0.11, 1.8, 0.0); B(0.04, 0.07, 0.04, M(DARK), wx - 0.01, 1.8, 0.0); B(0.05, 0.28, 0.05, M(DARK), wx - 0.43, 1.66, 0.0); }      // a cat
    else if (i % 3 === 1) { B(0.06, 0.5, 0.06, M(DARK), wx + 0.2, 1.7, -0.05); B(0.32, 0.24, 0.32, G(0xf7d58c, 1.9), wx + 0.2, 2.05, -0.05); B(0.24, 0.4, 0.2, M(0x4f2e20), wx - 0.35, 1.65, -0.05); }                                                                       // a lamp and books
    else { B(0.22, 0.2, 0.2, M(0x7e4a2c), wx, 1.55, 0.0); Bg(sph(0.24, 6, 4), M(0x2c7a44), wx, 1.85, 0.0); }                                                                                                                                                                     // a plant
    B(ww, 0.16, 0.2, M(0x4f2e20), wx, 1.24, 0.3); for (let k = 0; k < 6; k++) B(0.13, 0.13, 0.13, M([0xc83838, 0xf065a8, 0xe89a40, 0x2c7a44][(k + i) % 4]), wx - ww / 2 + 0.2 + k * (ww - 0.4) / 5, 1.38, 0.3);
    Bg(cyl(0.25, 0.22, 0.72, 8), M(0x525866), wx + s * 0.1, 0.28, 0.25); Bg(cyl(0.27, 0.27, 0.06, 8), M(0x3b404d), wx + s * 0.1, 0.67, 0.25); B(0.42, 0.36, 0.4, M(DARK), wx - s * 0.5, 0.1, 0.3);
    K.spill(warm, ww * 1.6, 0.9, 2.2); solid.push([K.wx(dx) - 0.7, K.wx(dx) + 0.7, -7.6, -6.2]); solid.push([K.wx(wx) - 0.8, K.wx(wx) + 0.8, -7.6, -6.9]); },
};
const tower = (x, z, w, h, d, wall, lit, o = {}) => {
  const m = facade(w, h, wall, lit), g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  add(g, box(w, h - GF, d), [m, m, T(0x1d2029), T(0x1d2029), m, m], 0, GF + (h - GF) / 2 + 0.25, 0); add(g, box(w + 0.3, 0.5, d + 0.3), T(0x1d2029), 0, h + 0.5, 0);
  add(g, box(w, GF, d - SD), T(0x1d2029), 0, GF / 2 + 0.25, -SD / 2); for (const s of [-1, 1]) add(g, box(0.3, GF, SD), T(wall), s * (w / 2 - 0.15), GF / 2 + 0.25, d / 2 - SD / 2); add(g, box(w + 0.2, 0.5, 0.3), T(0x2a2e39), 0, GF + 0.3, d / 2 + 0.05); add(g, box(w, 0.08, SD), T(0x3b404d), 0, 0.29, d / 2 - SD / 2);
  const bays = o.bays || [], bw = (w - 0.6) / bays.length; bays.forEach((kind, i) => { const cx = -w / 2 + 0.3 + bw * (i + 0.5), K = bayKit(g, cx, d / 2, x, z); if (i) K.B(0.2, GF - 0.1, SD, M(0x2a2e39), -bw / 2, GF / 2 - 0.1, -SD / 2); BAYS[kind](K, kind === 'row' ? bw : bw - 0.2, (o.seed || 0) + i); K.flush(); });
  if (bays.length && !o.dark) { const l = new THREE.PointLight(o.glow ?? 0xf7d58c, 12, 8, 1.6); l.position.set(0, 2.9, d / 2 - 1.0); g.add(l); }
  if (o.roof) for (let i = 0; i < 3; i++) add(g, box(rnd(0.8, 2), rnd(0.8, 2.4), rnd(0.8, 2)), T(0x2a2e39), rnd(-w / 3, w / 3), h + 1.4, rnd(-d / 3, d / 3));
  if (o.mast) { add(g, box(0.15, 7, 0.15), T(0x3b404d), w / 4, h + 4, 0); const b = add(g, box(0.3, 0.3, 0.3), GL(0xc83838, 2), w / 4, h + 7.6, 0); ticks.push((t) => { b.visible = Math.sin(t * 3) > 0; }); }
  for (let i = 0; i < 5; i++) add(g, box(0.9, 0.6, 0.5), T(0x3b404d), -w / 2 + 0.8 + i * (w - 1.6) / 4, 5.4 + (i % 2) * 3, d / 2 + 0.3);
  add(g, box(0.25, h * 0.7, 0.25), T(0x2a2e39), -w / 2 + 0.3, h * 0.35 + 4.2, d / 2 + 0.16); return g;
};
const WARM = '#f7d58c', AMB = '#e89a40', COOL = '#9aa1ad', CY = '#7fe0d4', PK = '#f065a8', CONCRETE = '#3b404d', SLATE = '#2a2e39', BRICK = '#4a342c', STEEL = '#223246';
tower(-41, -12, 11, 30, 9, STEEL, [WARM, COOL, AMB], { mast: true, bays: ['row', 'row', 'bar'], glow: 0xf065a8 }); tower(-28.5, -12, 12, 21, 9, BRICK, [WARM, AMB, CY], { roof: true, bays: ['grocery'] });
tower(-16, -12, 11, 26, 9, SLATE, [AMB, WARM, PK], { roof: true, bays: ['row', 'hotel'], seed: 2 });
tower(-4.5, -11.5, 10, 38, 8, CONCRETE, [WARM, COOL, AMB], { mast: true, bays: ['noodle'], glow: 0xe89a40 });
tower(6.5, -12.5, 10, 20, 10, BRICK, [WARM, CY, AMB], { roof: true, bays: ['arcade'], glow: 0x7fe0d4 });
tower(18, -12, 11, 32, 9, STEEL, [AMB, WARM, PK], { mast: true, bays: ['clinic', 'pawn'], glow: 0xcfd5dc });
tower(30.5, -12, 12, 24, 9, CONCRETE, [WARM, AMB, COOL], { roof: true, bays: ['tattoo', 'laundry'], glow: 0xcfd5dc }); tower(43, -12, 11, 34, 9, SLATE, [COOL, WARM, CY], { mast: true, bays: ['row', 'row', 'row'], seed: 5 });
tower(-53, -12, 11, 24, 9, CONCRETE, [WARM, AMB, COOL], { roof: true, bays: ['laundry', 'row'], seed: 7, dark: true }); tower(-65, -12, 11, 36, 9, BRICK, [AMB, WARM, PK], { mast: true, bays: ['row', 'row', 'row'], seed: 9, dark: true });
tower(-77, -12, 11, 22, 9, SLATE, [WARM, CY, AMB], { roof: true, bays: ['pawn', 'bar'], dark: true }); tower(-89, -12, 11, 30, 9, STEEL, [COOL, WARM, AMB], { mast: true, bays: ['grocery'], dark: true });
tower(55, -12, 11, 26, 9, BRICK, [WARM, AMB, CY], { roof: true, bays: ['bar', 'tattoo'], dark: true }); tower(67, -12, 11, 38, 9, CONCRETE, [AMB, WARM, COOL], { mast: true, bays: ['row', 'row', 'row'], seed: 12, dark: true });
tower(79, -12, 11, 22, 9, STEEL, [WARM, PK, CY], { roof: true, bays: ['arcade'], dark: true }); tower(91, -12, 11, 32, 9, SLATE, [WARM, COOL, AMB], { mast: true, bays: ['clinic', 'row'], seed: 3, dark: true });
for (const [x, z, w, h] of [[-54, -30, 14, 42], [-30, -30, 14, 46], [-8, -34, 16, 60], [14, -32, 12, 52], [32, -28, 14, 40], [52, -30, 14, 50], [-76, -30, 14, 44], [-98, -28, 14, 38], [74, -30, 14, 46], [96, -28, 12, 40], [-106, -12, 10, 28], [106, -12, 10, 30]]) { const b = new THREE.Mesh(box(w, h, w), facade(w, h, '#14161d', ['#7e4a2c', '#34506a', '#5c2552'], '#0b0c10')); b.material.userData.e = 0.6; b.position.set(x, h / 2, z); scene.add(b); }

// ---------- signs ----------
const text = (str, fg, vertical) => canvasTex(256, (x, s) => { x.clearRect(0, 0, s, s); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; if (vertical) { x.font = 'bold 60px Arial, sans-serif'; [...str].forEach((ch, i) => x.fillText(ch, s / 2, 34 + i * (s - 40) / str.length)); } else { x.font = `bold ${Math.min(120, 420 / str.length)}px Arial, sans-serif`; x.fillText(str, s / 2, s / 2); } });
const sign = (x, y, z, w, h, str, col, o = {}) => {
  const g = new THREE.Group(); g.position.set(x, y, z); if (o.ry) g.rotation.y = o.ry; scene.add(g); add(g, box(w + 0.2, h + 0.2, 0.25), T(0x12141a)); const frame = add(g, box(w + 0.12, h + 0.12, 0.16), GL(col, 0.9), 0, 0, 0.06);
  add(g, box(w, h, 0.18), T(0x12141a), 0, 0, 0.08); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: text(str, '#ffffff', o.vertical), color: new THREE.Color(col).multiplyScalar(1.9), transparent: true })); p.position.z = 0.18; g.add(p);
  const p0 = o.dark ? 0 : o.power ?? 20, l = new THREE.PointLight(col, p0, 12, 1.5); l.position.set(0, -h * 0.2, 1.6); if (!o.dark) { g.add(l); signLights.push([l, p0]); }
  const pud = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5 + 1, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, map: sheen, transparent: true, opacity: 0.17 * 1.5, blending: THREE.AdditiveBlending, depthWrite: false })); pud.position.set(x + (o.px || 0), 0.02, o.pz ?? 0.2); scene.add(pud); puddles.push(pud);
  if (o.flicker) ticks.push((t) => { const on = Math.sin(t * o.flicker) > -0.86 && Math.sin(t * o.flicker * 2.7) > -0.95; p.visible = frame.visible = on; l.intensity = on ? p0 * K.sign : 2; pud.material.opacity = K.pud * (on ? 1.5 : 0.4); }); return g;
};
sign(-13.5, 6.4, -7.3, 1.4, 6.2, 'HOTEL', 0xf065a8, { vertical: true, flicker: 7 }); sign(-4.5, 5.0, -7.3, 6.2, 1.6, 'NOODLES', 0xe89a40, { pz: -1.2 }); sign(6.5, 5.6, -7.3, 4.6, 1.8, 'ARCADE', 0x7fe0d4, { flicker: 3.1, pz: -0.4 });
sign(14.6, 8.2, -7.3, 1.3, 5.4, 'CLINIC', 0x4fb86a, { vertical: true, power: 14 }); sign(20.5, 5.1, -7.3, 4.4, 1.5, 'PAWN', 0xc83838, { power: 16 });
sign(-28.5, 5.2, -7.3, 5.2, 1.6, 'MARKET', 0xf7d58c, { power: 14, pz: -1.0 }); sign(-36.4, 7.6, -7.3, 1.3, 5.0, 'BAR', 0xf065a8, { vertical: true, power: 14 }); sign(27.7, 5.0, -7.3, 4.6, 1.5, 'TATTOO', 0x7fe0d4, { power: 14, flicker: 4.3 }); sign(33.4, 5.0, -7.3, 4.6, 1.3, 'LAUNDRY', 0xcfd5dc, { power: 8 });
sign(-55.6, 5.0, -7.3, 4.6, 1.3, 'WASH', 0xcfd5dc, { dark: true }); sign(-79.6, 5.0, -7.3, 4.2, 1.5, 'PAWN', 0xe89a40, { dark: true }); sign(-72.4, 7.4, -7.3, 1.3, 5.0, 'BAR', 0xf065a8, { vertical: true, dark: true, flicker: 5.3 }); sign(-89, 5.2, -7.3, 5.2, 1.6, 'GROCER', 0xf7d58c, { dark: true, pz: -1.0 });
sign(52.4, 5.0, -7.3, 4.2, 1.5, 'BAR', 0xf065a8, { dark: true }); sign(57.7, 5.0, -7.3, 4.4, 1.4, 'INK', 0x7fe0d4, { dark: true, flicker: 3.7 }); sign(79, 5.6, -7.3, 4.6, 1.8, 'ARCADE', 0x7fe0d4, { dark: true, pz: -0.4 }); sign(88.4, 7.6, -7.3, 1.3, 5.4, 'CLINIC', 0x4fb86a, { vertical: true, dark: true }); sign(38.6, 7.4, -7.3, 1.3, 5.6, 'LOANS', 0xe89a40, { vertical: true, power: 12 });
// hologram billboard on the tall tower
const holoT = canvasTex(256, (x, s) => { x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.arc(s / 2, 96, 56, 0, 6.3); x.stroke(); x.beginPath(); x.arc(s / 2, 96, 22, 0, 6.3); x.stroke(); x.fillStyle = '#fff'; x.font = 'bold 44px Arial, sans-serif'; x.textAlign = 'center'; x.fillText('KESTREL', s / 2, 200); x.font = 'bold 20px Arial, sans-serif'; x.fillText('A SAFER TOMORROW', s / 2, 232); for (let y = 0; y < s; y += 6) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(0, y, s, 2); } });
const holo = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: holoT, color: new THREE.Color(0x7fe0d4).multiplyScalar(1.5), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); holo.position.set(-4.5, 24, -7.2); scene.add(holo); const hl = new THREE.PointLight(0x7fe0d4, 42, 26, 1.4); hl.position.set(-4.5, 22, -4); scene.add(hl);
ticks.push((t) => { holo.material.opacity = 0.6 + 0.25 * Math.sin(t * 9) * Math.sin(t * 1.7); holo.material.map.offset.y = (Math.floor(t * 6) % 3) * 0.008; });

// ---------- shopfronts, stall, street furniture ----------
const noodle = new THREE.Group(); noodle.position.set(-4.5, 0.25, -6.6); scene.add(noodle); add(noodle, box(6.4, 0.2, 2.2), T(0x9a3030), 0, 2.9, 0.6).rotation.x = 0.18; add(noodle, box(5.6, 1.0, 0.5), T(0x4f2e20), 0, 0.5, 1.0); add(noodle, box(5.6, 0.1, 0.7), T(0xb8682e), 0, 1.05, 1.0);
for (let i = 0; i < 5; i++) { add(noodle, cyl(0.2, 0.2, 0.08, 8), T(0x525866), -2 + i, 0.5, 1.9); add(noodle, cyl(0.05, 0.05, 0.5, 6), T(0x2a2e39), -2 + i, 0.25, 1.9); const lan = add(noodle, sph(0.24, 8, 6), GL(i % 2 ? 0xc83838 : 0xe89a40, 1.5), -2.4 + i * 1.2, 2.45, 1.5); ticks.push((t) => { lan.position.y = 2.45 + Math.sin(t * 2 + i) * 0.04; }); }
const nl = new THREE.PointLight(0xe89a40, 32, 10, 1.5); nl.position.set(-4.5, 2.2, -4.6); scene.add(nl);
for (const [x, col] of [[1.6, 0x7fe0d4], [2.7, 0xf065a8], [10.2, 0xe89a40]]) { const v = add(scene, box(0.9, 1.9, 0.7), T(0x2a2e39), x, 1.2, -6.9); add(v, box(0.7, 1.2, 0.05), GL(col, 1.4), 0, 0.2, 0.36); const l = new THREE.PointLight(col, 8, 5, 1.6); l.position.set(x, 1.3, -5.9); scene.add(l); }
const lamps = []; for (const [x, z, s, fake] of [[-18, -3.9, 1], [-9, 5.1, -1], [3, -3.9, 1], [12, 5.1, -1], [22, -3.9, 1], [-30, 5.1, -1], [33, 5.1, -1], [-41, -3.9, 1], [43, -3.9, 1], [-62, -3.9, 1, 1], [-84, -3.9, 1, 1], [64, -3.9, 1, 1], [86, -3.9, 1, 1], [-52, 5.1, -1, 1], [-74, 5.1, -1, 1], [-94, 5.1, -1, 1], [54, 5.1, -1, 1], [76, 5.1, -1, 1], [94, 5.1, -1, 1]]) { add(scene, box(0.18, 6, 0.18), T(0x1d2029), x, 3.2, z); add(scene, box(0.14, 0.14, 2), T(0x1d2029), x, 6.1, z + s); add(scene, box(0.5, 0.14, 0.7), GL(0xf7d58c, 1.7), x, 6.0, z + s * 1.8); if (fake) { const p = new THREE.Mesh(new THREE.PlaneGeometry(7, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf0b060, map: sheen, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); p.position.set(x, z < 0 ? 0.28 : 0.28, z + s * 1.8); scene.add(p); } else { const l = new THREE.PointLight(0xf0b060, 30, 13, 1.5); l.position.set(x, 5.6, z + s * 1.8); scene.add(l); lamps.push(l); } const b = beam(5.8, 2.6, 0xe89a40, 0.07); b.position.set(x, 5.95, z + s * 1.8); b.rotation.x = Math.PI / 2; scene.add(b); }
// steam vents
for (const [x, z] of [[-11, 2.9], [8.2, -2.6], [16, 3.4], [-33, -2.4], [36, 3.0], [-58, 3.1], [-80, -2.5], [60, -2.6], [83, 3.2]]) { add(scene, box(1.0, 0.06, 0.7), T(0x12141a), x, 0.03, z); for (let i = 0; i < 5; i++) { const p = add(scene, sph(0.4, 7, 5), new THREE.MeshToonMaterial({ color: 0x9aa1ad, transparent: true, opacity: 0.5 }), x, 0, z, true); p.castShadow = false; ticks.push((t) => { const k = (t * 0.35 + i / 5) % 1; p.position.set(x + Math.sin(k * 5 + i) * 0.3 * k, 0.2 + k * 3.6, z); p.scale.setScalar(0.4 + k * 1.5); p.material.opacity = 0.55 * (1 - k); }); } }
// elevated rail with a passing train
const rail = new THREE.Group(); rail.position.set(0, 11.5, -1.8); scene.add(rail); add(rail, box(LEN + 12, 0.6, 2.6), T(0x3b404d)); add(rail, box(LEN + 12, 0.3, 0.3), T(0x525866), 0, 0.45, -1.1); add(rail, box(LEN + 12, 0.3, 0.3), T(0x525866), 0, 0.45, 1.1); for (const x of [-92, -78, -64, -50, -36, -22, -7.5, 9.5, 24, 37, 50, 64, 78, 92]) { add(scene, box(1.1, 11.2, 1.1), T(0x3b404d), x, 5.6, -3.6); add(scene, box(1.4, 0.8, 3.6), T(0x3b404d), x, 10.9, -2.2); }
const train = new THREE.Group(); scene.add(train); for (let i = 0; i < 4; i++) { add(train, box(6.6, 2.2, 2.2), T(0x727988), i * 7, 0, 0); add(train, box(6.0, 0.7, 2.26), GL(0xf7d58c, 1.3), i * 7, 0.3, 0); add(train, box(6.6, 0.25, 2.26), T(0xb8682e), i * 7, -0.75, 0); } const tl = new THREE.PointLight(0xf7d58c, 30, 14, 1.5); train.add(tl); tl.position.set(10, -1, 2);
ticks.push((t) => { train.position.set(((t * 9) % (LEN + 90)) - (LEN / 2 + 55), 13.15, -1.8); });
// flying cars
const flyer = (y, z, speed, col, phase) => { const g = new THREE.Group(); scene.add(g); add(g, box(3.4, 0.7, 1.6), T(col)); add(g, box(1.8, 0.6, 1.4), T(0x12141a), -0.2, 0.55, 0); for (const s of [-1, 1]) { add(g, box(0.9, 0.3, 0.5), T(0x3b404d), s * 1.2, -0.1, 1.0); add(g, box(0.9, 0.3, 0.5), T(0x3b404d), s * 1.2, -0.1, -1.0); }
  add(g, box(0.12, 0.2, 1.3), GL(speed > 0 ? 0xcfd5dc : 0xc83838, 2), 1.72, 0, 0); add(g, box(0.12, 0.2, 1.3), GL(speed > 0 ? 0xc83838 : 0xcfd5dc, 2), -1.72, 0, 0); add(g, box(2.6, 0.08, 1.2), GL(0x7fe0d4, 1.4), 0, -0.4, 0); const l = new THREE.PointLight(0x7fe0d4, 12, 9, 1.5); l.position.y = -1; g.add(l);
  ticks.push((t) => { const x = (((t * speed + phase) % 150) + 150) % 150 - 75; g.position.set(x, y + Math.sin(t * 1.4 + phase) * 0.25, z); g.rotation.z = Math.sin(t * 1.1 + phase) * 0.04; }); };
// (the flying cars are parked for now: uncomment to bring them back)
// flyer(8.2, 2.2, 11, 0x525866, 0); flyer(16.5, -0.5, -15, 0x6a2020, 40); flyer(21, 3.5, 8, 0x1b5a60, 70);
// police cruiser, parked up on the wide pavement clear of both lanes, bar flashing
const cop = new THREE.Group(); cop.position.set(13.2, 0.25, 9.5); cop.rotation.y = 0.04; scene.add(cop); add(cop, box(4.2, 0.8, 1.9), T(0x12141a), 0, 0.75, 0); add(cop, box(2.2, 0.7, 1.7), T(0x2a2e39), -0.2, 1.45, 0); add(cop, box(4.24, 0.22, 1.94), T(0xcfd5dc), 0, 0.72, 0); for (const [x, z] of [[1.3, -0.95], [1.3, 0.95], [-1.3, -0.95], [-1.3, 0.95]]) add(cop, cyl(0.4, 0.4, 0.3, 10), T(0x08090d), x, 0.4, z).rotation.x = Math.PI / 2;
const barR = add(cop, box(0.5, 0.2, 0.5), GL(0xc83838, 2.2), -0.2, 1.92, -0.45), barB = add(cop, box(0.5, 0.2, 0.5), GL(0x2e9a9c, 2.2), -0.2, 1.92, 0.45), cl = new THREE.PointLight(0xc83838, 24, 11, 1.5); cl.position.set(0, 2.4, 0); cop.add(cl);
ticks.push((t) => { const a = Math.floor(t * 5) % 2 === 0; barR.visible = a; barB.visible = !a; cl.color.setHex(a ? 0xc83838 : 0x2e9a9c); });
for (const s of [-1, 1]) { add(cop, box(0.08, 0.2, 0.3), GL(0xf7d58c, 1.8), 2.12, 0.8, s * 0.6); const b = beam(6, 1.3, 0xf7d58c, 0.08); b.position.set(2.2, 0.8, s * 0.6); b.rotation.y = Math.PI / 2; cop.add(b); }

// ---------- near side: bus shelter, planters, railing, and the lower city beyond the edge ----------
const sh = new THREE.Group(); sh.position.set(2.5, 0.25, 10.6); scene.add(sh); add(sh, box(5, 0.14, 1.8), T(0x3b404d), 0, 2.6, 0); for (const x of [-2.4, 2.4]) add(sh, box(0.12, 2.6, 0.12), T(0x2a2e39), x, 1.3, 0.8); add(sh, box(5, 2.3, 0.08), T(0x223246), 0, 1.3, 0.85); add(sh, box(1.5, 1.9, 0.06), GL(0xf7d58c, 0.95), -1.5, 1.3, 0.92); add(sh, box(2.6, 0.12, 0.5), T(0x7e4a2c), 0.9, 0.55, 0.4); const shl = new THREE.PointLight(0xf7d58c, 10, 6, 1.6); shl.position.set(-1.5, 1.6, 1.8); sh.add(shl);
for (const x of [-88, -70, -54, -38, -22, -6, 20, 38, 54, 70, 88]) { add(scene, box(1.6, 0.6, 1.6), T(0x727988), x, 0.55, 10.8); add(scene, cyl(0.1, 0.14, 1.4, 6), T(0x4f2e20), x, 1.5, 10.8); add(scene, sph(0.95, 7, 5), T(0x2c5a3a), x, 2.7, 10.8).scale.y = 0.8; add(scene, sph(0.6, 6, 4), T(0x2c7a44), x + 0.3, 3.2, 10.6); }
for (let x = -LEN / 2 + 1; x < LEN / 2; x += 3) add(scene, box(0.12, 1.1, 0.12), T(0x2a2e39), x, 0.8, 12.3); add(scene, box(LEN, 0.1, 0.14), T(0x727988), 0, 1.35, 12.3); add(scene, box(LEN, 0.06, 0.08), T(0x3b404d), 0, 0.85, 12.3);
add(scene, box(LEN, 16, 0.6), T(0x2a2e39), 0, -7.9, 12.8);
for (let x = -LEN / 2 - 4, i = 0; x < LEN / 2 + 6; i++) { const w = rnd(7, 12), top = -rnd(2.5, 8), d = rnd(9, 13), wall = [CONCRETE, SLATE, BRICK, STEEL][i % 4], g = new THREE.Group(); g.position.set(x + w / 2, top, 13.4 + d / 2); scene.add(g); const m = facade(w, 20, wall, [WARM, AMB, COOL]);
  add(g, box(w, 20, d), [m, m, T(0x2a2e39), T(0x1d2029), m, m], 0, -10, 0); add(g, box(w + 0.2, 0.3, d + 0.2), T(0x3b404d), 0, 0.15, 0); for (let k = 0; k < 3; k++) add(g, box(rnd(0.8, 1.8), rnd(0.5, 1.2), rnd(0.8, 1.8)), T(0x525866), rnd(-w / 3, w / 3), 0.7, rnd(-d / 3, d / 3));
  if (i % 3 === 1) add(g, box(w * 0.4, 0.12, d * 0.3), GL(i % 2 ? 0x7fe0d4 : 0xf7d58c, 1.05), rnd(-1, 1), 0.36, rnd(-2, 2)); if (i % 3 === 0) { add(g, cyl(0.9, 0.9, 1.5, 8), T(0x4f2e20), w / 4, 1.5, -d / 4); for (const s of [-0.5, 0.5]) add(g, box(0.1, 1.0, 0.1), T(0x2a2e39), w / 4 + s, 0.5, -d / 4); } x += w + rnd(0.6, 1.6); }
for (let x = -LEN / 2 - 6, i = 0; x < LEN / 2 + 14; i++) { const w = rnd(9, 15), top = -rnd(8, 16), b = new THREE.Mesh(box(w, 24, 12), facade(w, 24, '#1d2029', [AMB, '#34506a', WARM])); b.material.userData.e = 0.7; b.position.set(x + w / 2, top - 12, 33); scene.add(b); x += w + rnd(1, 2); }

// ---------- street traffic: headlights that rake the wet road, wheel spray, wipers, brake lights; cars stop for the man ----------
const sprayGeo = sph(0.2, 5, 4), sprayMat = new THREE.MeshBasicMaterial({ color: 0x9aa1ad, transparent: true, opacity: 0.5, depthWrite: false }), pool = (w, d, col, op) => new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, map: sheen, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
function car(kind, lane, x0, speed, o = {}) {
  const dir = lane < 0 ? -1 : 1, g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.rotation.y = dir > 0 ? 0 : Math.PI; scene.add(g);
  const batch = new Map(), Bg = (geo, mat, x, y, z, rz = 0) => { if (rz) geo.rotateZ(rz); geo.translate(x, y, z); (batch.get(mat) || batch.set(mat, []).get(mat)).push(geo); }, B = (w, h, d, mat, x, y, z, rz) => Bg(box(w, h, d), mat, x, y, z, rz);
  const col = o.col ?? 0x3b404d, P = M(col), GLASS = M(0x16202e), TR = M(DARK), tail = GL(0xc83838, 1.5), head = o.head ?? 0xdfe8f5; let L = 4.3, W = 1.8, wx = 0.95, wy = 1.24, wr = -0.5, hy = 0.72, wl = 0.55;
  if (kind === 'van') { L = 5.4; W = 2.0; B(3.3, 2.0, 2.0, M(o.col ?? 0x9aa1ad), -1.0, 1.5, 0); B(1.5, 1.25, 1.96, P, 1.45, 1.1, 0); B(0.5, 0.5, 1.9, P, 2.3, 0.72, 0); B(1.2, 0.5, 1.9, GLASS, 1.55, 1.5, 0.01); B(5.3, 0.22, 1.9, TR, 0, 0.42, 0);
    for (const s of [-1, 1]) { B(2.5, 0.62, 0.05, G(o.logo ?? 0x7fe0d4, 1.25), -1.0, 1.7, s * 1.01); B(1.6, 0.1, 0.06, M(DARK), -1.2, 1.7, s * 1.02); B(0.9, 0.1, 0.06, M(DARK), -1.2, 1.52, s * 1.02); B(0.5, 0.55, 0.06, GLASS, 1.5, 1.45, s * 0.99); } for (let i = 0; i < 4; i++) B(0.12, 0.1, 0.12, G(0xe89a40, 2), -2.3 + i * 0.9, 2.55, 0); B(0.06, 1.7, 1.7, M(0x727988), -2.67, 1.45, 0); wx = 2.2; wy = 1.5; wr = -0.12; hy = 0.75; }
  else if (kind === 'bus') { L = 9.6; W = 2.3; wx = 4.84; wy = 2.0; wr = 0; hy = 0.8; wl = 0.95; const CR = M(0xcfd5dc), SEAT = M(0x1b5a60), RAIL = M(0xc9962e), skinsB = [0xd6a07c, 0xb07a58, 0x7e4a2c];
    // shell: low side panels, open window band with pillars, roof. No glass, so the lit interior shows from the street.
    B(9.4, 0.3, 2.2, TR, 0, 0.5, 0); B(9.2, 0.08, 2.1, G(0x727988, 0.55), 0, 0.74, 0); for (const s of [-1, 1]) { B(9.6, 0.14, 0.42, P, 0, 2.78, s * 0.94); B(8.6, 0.05, 0.12, G(0xcfd5dc, 1.9), 0, 2.69, s * 0.8); } for (const x of [-4.2, -1.0, 1.4, 3.8]) B(x < -4 ? 1.3 : 0.22, 0.14, 2.3, P, x, 2.78, 0); B(1.0, 0.24, 1.2, M(0x727988), -4.2, 2.96, 0);   // roof is a long skylight between ribs: you look down onto the passengers
    for (const s of [-1, 1]) { B(9.6, 1.05, 0.08, P, 0, 0.95, s * 1.15); B(9.62, 0.13, 0.09, CR, 0, 1.34, s * 1.16); B(9.6, 0.18, 0.1, P, 0, 2.62, s * 1.15); B(9.1, 0.7, 0.04, G(0x9aa1ad, 0.7), 0, 1.1, s * 1.09); for (let x = -4.74; x < 4.8; x += 1.185) B(0.13, 1.1, 0.1, P, x, 2.0, s * 1.15);
      B(2.3, 0.56, 0.05, G(s > 0 ? 0xf065a8 : 0x7fe0d4, 1.15), -2.4, 0.92, s * 1.2); B(1.5, 0.08, 0.06, M(DARK), -2.6, 1.0, s * 1.21); B(1.0, 0.08, 0.06, M(DARK), -2.6, 0.84, s * 1.21); B(1.7, 0.24, 0.06, G(0xe89a40, 1.9), 3.0, 2.62, s * 1.21); B(0.8, 0.95, 0.06, GLASS, 3.75, 0.98, s * 1.2); B(0.8, 0.95, 0.06, GLASS, -0.3, 0.98, s * 1.2);
      for (const a of [-1, 1]) { Bg(cyl(0.52, 0.52, 0.34, 10).rotateX(Math.PI / 2), M(0x08090d), a * 3.1, 0.52, s * 1.02); Bg(cyl(0.22, 0.22, 0.36, 6).rotateX(Math.PI / 2), M(0x727988), a * 3.1, 0.52, s * 1.03); } }
    B(0.1, 1.05, 2.3, P, 4.78, 0.95, 0); B(0.08, 1.15, 2.1, G(0x34506a, 0.95), 4.8, 2.02, 0); B(0.1, 0.26, 1.7, G(0xe89a40, 1.9), 4.83, 2.66, 0); B(0.14, 0.2, 2.34, TR, 4.82, 0.5, 0); B(0.1, 2.3, 2.3, P, -4.78, 1.58, 0); B(0.06, 0.7, 1.6, G(0x34506a, 0.8), -4.84, 2.05, 0); B(0.06, 0.5, 1.4, TR, -4.84, 1.0, 0);
    B(8.6, 0.04, 0.04, RAIL, 0, 2.48, 0.35); B(8.6, 0.04, 0.04, RAIL, 0, 2.48, -0.35); for (const x of [-3.4, -0.9, 1.6, 3.4]) B(0.05, 1.75, 0.05, RAIL, x, 1.63, x > 3 ? 0.5 : (x * 10 % 2 ? 0.35 : -0.35));
    // seats in pairs along both sides, most of them taken; a few people standing, holding the rail; the driver
    for (let x = -4.2; x < 2.7; x += 1.02) for (const s of [-1, 1]) { if (Math.abs(x + 0.3) < 0.5 && s > 0) continue; B(0.5, 0.42, 0.78, SEAT, x, 0.99, s * 0.68); B(0.1, 0.75, 0.78, SEAT, x - 0.26, 1.5, s * 0.68); B(0.12, 0.08, 0.8, RAIL, x - 0.26, 1.9, s * 0.68);
      if (Math.random() < 0.68) { const c = M(pick([0x3b404d, 0x223246, 0x4f2e20, 0x7e4a2c, 0x5c2552, 0x6a2020, 0x727988, 0x2c7a44])), z = s * (0.68 + rnd(-0.12, 0.12)); B(0.36, 0.58, 0.44, c, x + 0.02, 1.5, z); B(0.42, 0.2, 0.4, M(0x1d2029), x + 0.2, 1.24, z); Bg(sph(0.155, 7, 5), M(pick(skinsB)), x + 0.04, 1.96, z); if (Math.random() < 0.6) B(0.3, 0.1, 0.3, M(pick([DARK, 0x2a1a14, 0x6a2020, 0x9aa1ad])), x + 0.03, 2.08, z); if (Math.random() < 0.3) B(0.05, 0.3, 0.26, G(0x7fe0d4, 1.3), x + 0.3, 1.55, z); } }
    for (const [x, z] of [[-1.6, 0.1], [0.9, -0.12], [2.9, 0.15]]) { const c = M(pick([0x3b404d, 0x4f2e20, 0x5c2552, 0x223246])); B(0.3, 0.8, 0.28, M(0x1d2029), x, 1.18, z); B(0.38, 0.62, 0.32, c, x, 1.88, z); Bg(sph(0.155, 7, 5), M(pick(skinsB)), x, 2.34, z); B(0.08, 0.36, 0.08, c, x + 0.05, 2.3, z + (z > 0 ? 0.22 : -0.22)); }
    B(0.5, 0.42, 0.6, M(DARK), 3.9, 0.99, -0.55); B(0.36, 0.6, 0.42, M(0x223246), 3.95, 1.5, -0.55); Bg(sph(0.155, 7, 5), M(0xb07a58), 3.98, 1.96, -0.55); B(0.3, 0.1, 0.3, M(0x223246), 3.98, 2.08, -0.55); Bg(cyl(0.22, 0.22, 0.05, 8), M(DARK), 4.35, 1.5, -0.55, 1.1); B(0.5, 0.5, 2.0, M(0x2a2e39), 4.5, 1.02, 0);
    const il = new THREE.PointLight(0xcfd5dc, 9, 5, 1.6); il.position.set(0, 2.3, 0); g.add(il); }
  else if (kind === 'sport') { L = 4.5; W = 1.9; B(4.5, 0.42, 1.9, P, 0, 0.52, 0); B(1.5, 0.2, 1.86, P, 1.4, 0.72, 0, -0.1); B(1.9, 0.42, 1.5, GLASS, -0.35, 0.93, 0); B(1.5, 0.06, 1.45, P, -0.45, 1.16, 0); B(0.1, 0.3, 1.8, TR, -2.1, 0.95, 0); B(0.5, 0.06, 1.9, P, -2.1, 1.1, 0); B(3.9, 0.05, 1.7, G(o.under ?? 0xf065a8, 1.6), 0, 0.26, 0); B(0.06, 0.12, 1.7, tail, -2.26, 0.62, 0); wx = 0.55; wy = 0.92; wr = -0.95; hy = 0.55; }
  else { B(4.3, 0.62, 1.8, P, 0, 0.68, 0); B(4.34, 0.16, 1.84, TR, 0, 0.42, 0); B(2.3, 0.56, 1.62, GLASS, -0.25, 1.26, 0); B(2.0, 0.07, 1.56, P, -0.3, 1.57, 0); for (const s of [-1, 1]) { B(2.2, 0.1, 0.04, P, -0.25, 1.02, s * 0.91); B(0.1, 0.5, 0.04, P, -0.25, 1.26, s * 0.82); B(0.16, 0.1, 0.16, TR, 0.75, 1.08, s * 0.98); } B(0.3, 0.08, 0.6, G(0xcfd5dc, 1.2), -2.16, 0.5, 0);
    if (kind === 'taxi') { B(0.7, 0.24, 0.34, G(0xf7d58c, 2), -0.3, 1.74, 0); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) B(0.22, 0.12, 0.03, i % 2 ? TR : M(0xcfd5dc), -1.9 + i * 0.44, 0.74, s * 0.915); } else B(0.04, 0.5, 0.04, TR, -1.6, 1.8, 0.5); }
  if (kind !== 'bus') { B(0.1, 0.12, 1.2, G(0x7fe0d4, 1.1), wx - 0.35, wy - 0.22, 0); Bg(sph(0.16, 6, 5), M(DARK), wx - 0.9, wy + 0.05, -0.4); }                                                   // dash glow, driver
  if (kind !== 'bus') B(0.07, kind === 'sport' ? 0.75 : 0.62, W - 0.34, G(0x34506a, 0.95), wx, wy, 0, wr);                                                                                            // windshield
  for (const s of [-1, 1]) { B(0.1, 0.2, 0.42, G(head, 2.6), L / 2 + 0.01, hy, s * (W / 2 - 0.34)); if (kind !== 'sport') B(0.08, 0.2, 0.34, tail, -L / 2 - 0.01, hy + 0.05, s * (W / 2 - 0.3)); if (kind !== 'bus') for (const a of [-1, 1]) { Bg(cyl(0.38, 0.38, 0.3, 10).rotateX(Math.PI / 2), M(0x08090d), a * (L / 2 - 0.85), 0.38, s * (W / 2 - 0.08)); Bg(cyl(0.16, 0.16, 0.32, 6).rotateX(Math.PI / 2), M(0x727988), a * (L / 2 - 0.85), 0.38, s * (W / 2 - 0.07)); } }
  for (const [mat, geos] of batch) { const me = new THREE.Mesh(mergeGeometries(geos), mat); me.castShadow = me.receiveShadow = true; body.add(me); }
  // wipers: two blades sweeping across the windshield
  const wipers = [-1, 1].map((s) => { const piv = new THREE.Group(); piv.position.set(wx + 0.06, wy - (kind === 'sport' ? 0.18 : kind === 'bus' ? 0.5 : 0.3), s * (W / 4 - 0.05) - 0.25); piv.rotation.z = wr; body.add(piv); const arm = new THREE.Group(); piv.add(arm); arm.add(new THREE.Mesh(box(0.05, wl, 0.07).translate(0, wl / 2, 0), M(DARK))); return arm; });
  // headlights: two long cones tipped down onto the road, a hard pool of light where they land, and a real light for the street and passers-by
  for (const s of [-1, 1]) { const h = new THREE.Group(); h.position.set(L / 2, hy, s * (W / 2 - 0.34)); h.rotation.y = Math.PI / 2 - s * 0.05; const b = beam(10, 1.75, head, 0.2); b.rotation.x = 0.075; h.add(b); g.add(h); }
  const hp = pool(11, 4.6, head, 0.6); hp.position.set(L / 2 + 5.2, 0.035, 0); g.add(hp); const hot = pool(4.5, 2.6, head, 0.55); hot.position.set(L / 2 + 2.6, 0.04, 0); g.add(hot); const tp = pool(3.2, 2.6, 0xc83838, 0.4); tp.position.set(-L / 2 - 1.2, 0.035, 0); g.add(tp);
  const hl = new THREE.PointLight(head, 26, 11, 1.5); hl.position.set(L / 2 + 3.2, 1.0, 0); g.add(hl); if (o.under) { const up = pool(5.5, 3.4, o.under, 0.45); up.position.y = 0.03; g.add(up); }
  const spray = []; for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(sprayGeo, sprayMat); g.add(m); spray.push(m); }
  cars.push({ g, body, x: x0, z: lane, dir, L, v: speed, vmax: speed, tail, wipers, spray, tp, ph: Math.random() * 6, wip: kind === 'bus' ? 3 : rnd(4.2, 6), rest: o.rest || 0, wait: o.wait || 0 });
}
// far lane runs right to left, near lane left to right
car('sedan', -1.5, 40, 6.2, { col: 0x34506a }); car('van', -1.5, 8, 5.2, { col: 0x9aa1ad, logo: 0x7fe0d4, head: 0xf7d58c }); car('sport', -1.5, -26, 7.4, { col: 0x6a2020, under: 0xf065a8 });
car('taxi', 2.5, -44, 5.8, { col: 0xc9962e, head: 0xf7d58c }); car('sedan', 2.5, -10, 6.6, { col: 0x525866 }); car('sport', 2.5, 26, 7.0, { col: 0x1b5a60, under: 0x7fe0d4 }); car('van', -1.5, 52, 5.0, { col: 0x4f2e20, logo: 0xe89a40 }); car('sedan', -1.5, -70, 6.4, { col: 0x5c2552 }); car('taxi', -1.5, 84, 5.9, { col: 0xc9962e, head: 0xf7d58c }); car('sedan', 2.5, 70, 6.1, { col: 0x2a2e39 }); car('van', 2.5, -84, 5.3, { col: 0x9aa1ad, logo: 0xf065a8 });
car('bus', 2.5, -LEN / 2 - 8, 4.8, { col: 0x34506a, head: 0xf7d58c, rest: 22, wait: 9 });   // the bus comes through every so often
let carT = 0; ticks.push((t) => { const dt = Math.min(0.1, t - carT); carT = t; const END = LEN / 2 + 8;
  for (const c of cars) { if (c.wait > 0) { c.g.visible = false; c.x = -c.dir * END; c.v = c.vmax; c.wait -= dt; if (c.wait <= 0 && cars.some((o) => o !== c && o.z === c.z && o.wait <= 0 && Math.abs(o.x - c.x) < 16)) c.wait = 1; continue; } c.g.visible = true;
    let gap = 99; for (const o of cars) if (o !== c && o.z === c.z && o.wait <= 0) { const d = ((o.x - c.x) * c.dir + END * 4) % (END * 2) - (o.L + c.L) / 2; if (d > -3 && d < gap) gap = d; }
    if (Math.abs(H.z - c.z) < 1.9) { const d = (H.x - c.x) * c.dir - c.L / 2; if (d > -1.5 && d < gap) gap = d - 1.2; }
    const want = gap < 1.6 ? 0 : Math.min(c.vmax, (gap - 1.6) * 1.6), braking = want < c.v - 0.2; c.v += THREE.MathUtils.clamp(want - c.v, -16 * dt, 3.5 * dt); c.x += c.dir * c.v * dt; if (c.x * c.dir > END) { c.x -= c.dir * END * 2; if (c.rest) c.wait = c.rest; }
    const k = c.v / c.vmax; c.g.position.set(c.x, 0, c.z); c.body.position.y = Math.sin(t * 9 + c.ph) * 0.012 * k; c.body.rotation.z = (braking ? -0.02 : 0.004) * (c.v > 0.3 ? 1 : 0); c.tail.color.setHex(0xc83838).multiplyScalar(braking || c.v < 0.3 ? 2.8 : 1.4); c.tp.material.opacity = braking || c.v < 0.3 ? 0.7 : 0.35;
    c.wipers.forEach((w, i) => { w.rotation.x = Math.sin(t * c.wip + c.ph) * 0.75 - 0.1; });
    c.spray.forEach((m, i) => { const q = (t * 2.6 + i / c.spray.length + c.ph) % 1, s = i % 2 ? 1 : -1, rear = i % 4 < 2; m.visible = k > 0.15; m.position.set((rear ? -c.L / 2 + 0.85 : c.L / 2 - 0.85) - 0.3 - q * 2.2 * k, 0.12 + Math.sin(q * Math.PI) * 0.75 * k, s * (0.95 + q * 0.5)); m.scale.setScalar((0.5 + q * 1.9) * (1 - q * 0.75) * k); }); } });

// ---------- people ----------
const B = { head: 1.25, limb: 1.3, sh: 0.215, chest: 0.2, waist: 0.16, hip: 0.17, depth: 0.7 }, coats = [0x3b404d, 0x223246, 0x4f2e20, 0x7e4a2c, 0x5c2552, 0x1b5a60, 0x6a2020, 0x727988], skins = [0xd6a07c, 0xb07a58, 0x7e4a2c];
const person = (x, z, yaw, o = {}) => { const col = o.coat ?? coats[(Math.random() * coats.length) | 0], skin = skins[(Math.random() * skins.length) | 0], h = human(C, { x, y: o.y, z, yaw, build: B, stance: o.stance || 'stand', noHead: true, mats: { skin: T(skin), top: T(col), pants: T(0x1d2029), boot: T(0x08090d), glove: T(skin) }, fkR: o.umbrella ? [-1.5, -1.3] : [0.15, -0.3], fkL: [0.1, -0.25] });
  add(h.head, sph(0.11, 10, 8), T(skin)); add(h.head, sph(0.118, 10, 8), T(o.hat ?? 0x12141a), 0, 0.05, -0.01).scale.set(1, 0.8, 1.05); add(h.spine, new THREE.CylinderGeometry(0.2, 0.3, 0.75, 8), T(col), 0, -0.15, 0);
  if (o.umbrella) { const u = new THREE.Group(); u.position.set(-0.2, 0.95, 0.25); h.spine.add(u); add(u, cyl(0.02, 0.02, 1.0, 5), T(0x9aa1ad), 0, -0.3, 0); add(u, new THREE.ConeGeometry(0.85, 0.32, 8), T(o.umbrella), 0, 0.3, 0); if (o.rim) add(u, new THREE.TorusGeometry(0.85, 0.03, 4, 8).rotateX(Math.PI / 2), GL(o.rim, 1.8), 0, 0.14, 0); }
  if (o.walk) { const x0 = x; ticks.push((t) => { const span = LEN - 12, p = (((x0 + span / 2 + t * o.walk) % span) + span) % span - span / 2; h.root.position.x = p; h.root.position.y = Math.abs(Math.sin(t * 7 + x0)) * 0.05; h.legL.th.rotation.x = Math.sin(t * 7 + x0) * 0.6; h.legR.th.rotation.x = -Math.sin(t * 7 + x0) * 0.6; }); }
  return h; };
person(-12, 5.4, Math.PI / 2, { umbrella: 0x12141a, rim: 0xf065a8, walk: 1.3 }); person(-2, 6.2, Math.PI / 2, { umbrella: 0x5c2552, walk: 1.0 }); person(8, 5.6, -Math.PI / 2, { umbrella: 0x1b5a60, rim: 0x7fe0d4, walk: -1.2 }); person(17, 6.6, -Math.PI / 2, { umbrella: 0x12141a, walk: -0.9 });
person(-15, -4.6, Math.PI / 2, { umbrella: 0x2a1a14, walk: 1.1 }); person(20, -4.9, -Math.PI / 2, { umbrella: 0x2a2e39, rim: 0xe89a40, walk: -1.4 });
person(-5.6, -4.9, Math.PI, { coat: 0x7e4a2c }); person(-3.4, -4.8, Math.PI, { coat: 0x223246, hat: 0xb8682e }); person(-4.6, -6.2, 0, { coat: 0xcfd5dc, hat: 0xcfd5dc });
person(-30, 6.0, Math.PI / 2, { umbrella: 0x223246, walk: 1.2 }); person(30, 7.4, -Math.PI / 2, { umbrella: 0x6a2020, rim: 0xf7d58c, walk: -1.0 }); person(34, -4.7, -Math.PI / 2, { umbrella: 0x12141a, walk: -1.2 }); person(-27.4, -4.8, Math.PI, { coat: 0x727988 });
for (const [x, z, yaw, o] of indoor) person(x, z, yaw, { ...o, y: 0.33 });
person(-62, 5.8, Math.PI / 2, { umbrella: 0x12141a, rim: 0x7fe0d4, walk: 1.1 }); person(66, 6.4, -Math.PI / 2, { umbrella: 0x5c2552, walk: -1.2 }); person(-78, -4.8, Math.PI / 2, { umbrella: 0x4f2e20, walk: 1.3 }); person(80, -4.7, -Math.PI / 2, { umbrella: 0x223246, rim: 0xf065a8, walk: -1.0 }); person(56, 6.9, Math.PI / 2, { umbrella: 0x1b5a60, walk: 0.9 }); person(-48, 7.2, -Math.PI / 2, { umbrella: 0x6a2020, walk: -1.1 });
person(3.6, -4.3, 0.6, { coat: 0x2a1a14, hat: 0x2a1a14, umbrella: null }); person(10.0, 8.8, 2.2, { coat: 0x12141a, hat: 0x3b404d });

// ---------- the playable character: a man in a trench coat ----------
const TK = (c) => toon(c);   // his colours are his own in every look
const HB = { head: 1.25, limb: 1.32, sh: 0.235, chest: 0.215, waist: 0.185, hip: 0.185, depth: 0.74 }, COAT = TK(0xb08e60), COAT2 = TK(0x7a5c3a), HAT = TK(0x2a1a14), SKIN = TK(0xd6a07c);
const hero = human(C, { x: 0.5, z: 6.4, yaw: -0.6, build: HB, stance: 'stand', noHead: true, mats: { skin: SKIN, top: COAT, pants: TK(0x2a2e39), boot: TK(0x12141a), glove: SKIN }, fkR: [0.1, -0.25], fkL: [0.3, -0.75, -0.22] });
add(hero.head, sph(0.105, 10, 8), SKIN); add(hero.head, cyl(0.2, 0.21, 0.025, 12), HAT, 0, 0.065, 0.01); add(hero.head, cyl(0.1, 0.118, 0.12, 10), HAT, 0, 0.13, 0); add(hero.head, cyl(0.121, 0.121, 0.03, 10), TK(0x6a2020), 0, 0.085, 0);   // fedora with a band
const ember = add(hero.head, box(0.05, 0.05, 0.05), GL(0xe89a40, 2.6), 0.03, -0.05, 0.13);                                                                       // cigarette
add(hero.spine, cyl(0.1, 0.13, 0.12, 8), COAT2, 0, 0.57, -0.01); add(hero.spine, box(0.36, 0.07, 0.3), COAT2, 0, 0.1, 0);                                         // turned-up collar, belt
const skirt = new THREE.Group(); hero.hips.add(skirt); skirt.position.y = 0.1; add(skirt, new THREE.CylinderGeometry(0.2, 0.31, 0.7, 9), COAT, 0, -0.33, 0).scale.z = 0.8; add(skirt, box(0.03, 0.6, 0.02), COAT2, 0, -0.35, 0.235);
hero.root.scale.setScalar(1.1);
const marker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 12).rotateX(-Math.PI / 2), GL(0xcfd5dc, 1.4)); marker.visible = false; scene.add(marker);
// things he cannot walk through: [x0, x1, z0, z1]
solid.push([-7.8, -1.2, -8, -4.3], [1.1, 3.2, -8, -6.4], [9.7, 10.7, -8, -6.4], [10.9, 15.5, 8.4, 10.6], [-0.1, 5.1, 10.9, 11.7], [3.3, 3.9, -4.6, -4.0], [9.7, 10.3, 8.5, 9.1], [-27.7, -27.1, -5.1, -4.5]);
for (const x of [-92, -78, -64, -50, -36, -22, -7.5, 9.5, 24, 37, 50, 64, 78, 92]) solid.push([x - 0.6, x + 0.6, -4.2, -3.0]); for (const x of [-88, -70, -54, -38, -22, -6, 20, 38, 54, 70, 88]) solid.push([x - 0.85, x + 0.85, 9.95, 11.65]);
const carAt = (x, z) => cars.some((c) => c.wait <= 0 && Math.abs(x - c.x) < c.L / 2 + 0.45 && Math.abs(z - c.z) < 1.3);
const blocked = (x, z) => x < -XMAX || x > XMAX || z < -7.1 || z > 11.9 || solid.some((b) => x > b[0] - 0.3 && x < b[1] + 0.3 && z > b[2] - 0.3 && z < b[3] + 0.3) || (carAt(x, z) && !carAt(H.x, H.z));
const H = { x: 0.5, z: 6.4, yaw: -0.6, phase: 0, w: 0, goal: null, idle: 0, hipY: hero.hips.position.y };
function heroTick(t, dt) {
  let moving = false;
  if (H.goal) { const dx = H.goal.x - H.x, dz = H.goal.z - H.z, d = Math.hypot(dx, dz);
    if (d < 0.12) H.goal = null; else { const want = Math.atan2(dx, dz); let da = ((want - H.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; H.yaw += THREE.MathUtils.clamp(da, -3.2 * dt, 3.2 * dt);     // he turns like a heavy man
      const facing = Math.max(0, Math.cos(da)), surge = 0.72 + 0.28 * Math.abs(Math.sin(H.phase)), step = Math.min(d, 1.5 * dt * facing * surge * Math.min(1, H.w + 0.25)), nx = H.x + dx / d * step, nz = H.z + dz / d * step;
      if (!blocked(nx, nz)) { H.x = nx; H.z = nz; } else if (!blocked(nx, H.z) && Math.abs(dx) > 0.05) H.x = nx; else if (!blocked(H.x, nz) && Math.abs(dz) > 0.05) H.z = nz; else if (!held) H.goal = null;
      H.phase += step * Math.PI / 0.78; moving = true; } }
  H.w += ((moving ? 1 : 0) - H.w) * Math.min(1, dt * 5); H.idle = moving ? 0 : H.idle + dt; marker.visible = !!H.goal && !held && Math.floor(t * 6) % 2 === 0;
  const w = H.w, ph = H.phase, sL = Math.sin(ph), cL = Math.cos(ph), r = hero.root, breathe = Math.sin(t * 1.6) * 0.012 * (1 - w), shift = Math.sin(t * 0.45) * 0.05 * (1 - w);
  const ground = (H.z < -3.6 || H.z > 4.6) ? 0.25 : 0; r.position.x = H.x; r.position.z = H.z; r.position.y += (ground - r.position.y) * Math.min(1, dt * 12); r.rotation.y = H.yaw;
  // the plod: long heavy steps, the body drops onto each foot, shoulders roll, the head follows a beat late
  for (const [leg, s, c, base] of [[hero.legL, sL, cL, -0.08], [hero.legR, -sL, -cL, 0.1]]) { const th = THREE.MathUtils.lerp(base, -0.46 * s, w), kn = THREE.MathUtils.lerp(0.13, 0.1 + 0.8 * Math.pow(Math.max(0, c), 1.4), w); leg.th.rotation.x = th; leg.sh.rotation.x = kn; leg.ft.rotation.x = -(th + kn) + w * 0.25 * Math.max(0, -s) * Math.max(0, c); }
  hero.hips.position.y = H.hipY - w * (0.025 + 0.075 * sL * sL) + breathe; hero.hips.position.x = w * 0.045 * cL; hero.hips.rotation.z = w * 0.075 * cL + shift; hero.hips.rotation.y = w * 0.14 * sL;
  hero.spine.rotation.set(0.06 + w * 0.13 + breathe * 2, -w * 0.26 * sL, -w * 0.06 * cL - shift * 0.8);
  const look = H.idle > 2.5 ? Math.sin((H.idle - 2.5) * 0.7) * 0.7 : 0; hero.neck.rotation.set(-0.02 - w * 0.02 + w * 0.07 * Math.sin(ph * 2 - 1.1), look + w * 0.14 * sL, 0);
  hero.armR.up.rotation.x = 0.1 - w * 0.34 * sL; hero.armR.fo.rotation.x = -0.25 - w * 0.15 * Math.max(0, -sL); skirt.rotation.set(w * 0.06 * Math.sin(ph * 2), 0, -w * 0.05 * cL);
  ember.visible = Math.sin(t * 1.3) > -0.6 || Math.floor(t * 8) % 2 === 0;
}

// ---------- light, camera, look ----------
const hemi = new THREE.HemisphereLight(0x6f7c94, 0x2a2622, 2.3); scene.add(hemi);
const moon = new THREE.DirectionalLight(0xa9b6c8, 1.25); moon.position.set(14, 30, 12); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); const sc = moon.shadow.camera; sc.left = -104; sc.right = 104; sc.top = 40; sc.bottom = -44; sc.far = 130; moon.shadow.mapSize.set(4096, 2048); sc.far = 170; moon.shadow.bias = -0.001; moon.shadow.normalBias = 0.06; scene.add(moon);
const target = new THREE.Vector3(H.x, 3.4, H.z), AZ0 = -1.2, AZ1 = 1.2, camera = isoCamera(19.5, target, new THREE.Vector3(Math.sin(AZ0) * 1.6, 0.85, Math.cos(AZ0) * 1.6));
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.outputColorSpace = THREE.SRGBColorSpace;
const look = createPixelLook(renderer, scene, camera, { palette: PALETTES.rainCity, lines: 230, dither: 0.034, saturation: 1.06, contrast: 1.12 });
const cv = $('c'), controls = new OrbitControls(camera, cv); controls.target.copy(target); controls.enablePan = false; controls.enableDamping = true; controls.minZoom = 0.55; controls.maxZoom = 1.9; controls.minPolarAngle = 0.75; controls.maxPolarAngle = 1.2; controls.minAzimuthAngle = -1.3; controls.maxAzimuthAngle = 1.3;
controls.mouseButtons = { LEFT: -1, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; controls.touches = { ONE: -1, TWO: THREE.TOUCH.DOLLY_ROTATE };   // left button / one finger belongs to the character
// tap: walk to that spot. press and hold: keep walking toward the pointer.
let held = null; const touches = new Set(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12), hit = new THREE.Vector3();
const aim = () => { const r = cv.getBoundingClientRect(); ndc.set((held.x - r.left) / r.width * 2 - 1, -((held.y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); if (!ray.ray.intersectPlane(floor, hit)) return; H.goal = { x: THREE.MathUtils.clamp(hit.x, -XMAX, XMAX), z: THREE.MathUtils.clamp(hit.z, -7.1, 11.9) }; marker.position.set(H.goal.x, (H.goal.z < -3.6 || H.goal.z > 4.6) ? 0.29 : 0.04, H.goal.z); };
cv.addEventListener('pointerdown', (e) => { touches.add(e.pointerId); if (touches.size > 1) { held = null; H.goal = null; return; } if (e.button !== 0) return; held = { x: e.clientX, y: e.clientY, id: e.pointerId }; aim(); });
cv.addEventListener('pointermove', (e) => { if (held && e.pointerId === held.id) { held.x = e.clientX; held.y = e.clientY; } });
const release = (e) => { touches.delete(e.pointerId); if (held && e.pointerId === held.id) held = null; }; addEventListener('pointerup', release); addEventListener('pointercancel', release);
const fall = rain(scene, { count: 950, area: [96, 30, 34], color: 0x727988 });

// ---------- looks: palette + grade + scene tint + light balance, switched together ----------
const INDIGO = 0.655, _h = {}, _c = new THREE.Color();
const LOOKS = [
  { name: 'midnight (blend)', palette: 'midnight', dither: 0.042, sat: 1.13, con: 1.13, cast: 0.5, nsat: 0.26, boost: 1.14, tex: [0.92, 0.94, 1.16], emis: 0.9, sky: 0x65719a, gnd: 0x22202a, hemi: 2.4, moon: 0x9cacca, moonK: 1.18, sign: 1.15, lampC: 0xf8aa4c, lamp: 32, pud: 0.2, rainC: 0x66719a, rainA: 0.6, bg: 0x08080e, fog: 0x11131d },
  { name: 'neon (original)', palette: 'neonCity', dither: 0.05, sat: 1.2, con: 1.14, cast: 1, nsat: 0.32, boost: 1.3, tex: [0.84, 0.87, 1.32], emis: 0.8, sky: 0x5a6490, gnd: 0x1a1c33, hemi: 2.6, moon: 0x8e9cc4, moonK: 1.1, sign: 1.3, lampC: 0xffa53a, lamp: 34, pud: 0.22, rainC: 0x5a6490, rainA: 0.7, bg: 0x07070f, fog: 0x10111f },
  { name: 'rain (realistic)', palette: 'rainCity', dither: 0.034, sat: 1.06, con: 1.12, cast: 0, nsat: 0, boost: 1, tex: [1, 1, 1], emis: 1, sky: 0x6f7c94, gnd: 0x2a2622, hemi: 2.3, moon: 0xa9b6c8, moonK: 1.25, sign: 1, lampC: 0xf0b060, lamp: 30, pud: 0.17, rainC: 0x727988, rainA: 0.5, bg: 0x08090d, fog: 0x12141a },
];
function setLook(L) {
  for (const [m, base, tex] of reg) { if (tex) m.color.setRGB(...L.tex); else { base.getHSL(_h); if (_h.s < 0.32) m.color.copy(base).lerp(_c.setHSL(INDIGO, Math.max(_h.s, L.nsat), _h.l), L.cast); else m.color.setHSL(_h.h, Math.min(1, _h.s * L.boost), _h.l); } if (m.userData.e) m.emissiveIntensity = m.userData.e * L.emis; }
  hemi.color.setHex(L.sky); hemi.groundColor.setHex(L.gnd); hemi.intensity = L.hemi; moon.color.setHex(L.moon); moon.intensity = L.moonK; K.sign = L.sign; K.lamp = L.lamp; for (const [l, p0] of signLights) l.intensity = p0 * L.sign; for (const l of lamps) { l.color.setHex(L.lampC); l.intensity = L.lamp; } K.pud = L.pud; for (const p of puddles) p.material.opacity = L.pud * 1.5;
  fall.mesh.material.color.setHex(L.rainC); fall.mesh.material.opacity = L.rainA; scene.background.setHex(L.bg); scene.fog.color.setHex(L.fog);
  look.setPalette(PALETTES[L.palette]); look.uniforms.uDither.value = L.dither; look.uniforms.uSat.value = L.sat; look.uniforms.uCon.value = L.con; $('pal') && ($('pal').textContent = `Look: ${L.name}`);
}
let pi = 0; setLook(LOOKS[0]); $('pal')?.addEventListener('click', () => { pi = (pi + 1) % LOOKS.length; setLook(LOOKS[pi]); });
const resize = () => look.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); addEventListener('resize', resize); resize();
const LINES = [150, 230, 320]; let li = 1; $('res')?.addEventListener('click', () => { li = (li + 1) % 3; look.setLines(LINES[li]); $('res').textContent = `Resolution: ${LINES[li]} lines`; });
// ---------- music: starts on the first tap (browsers only allow sound after a gesture) ----------
// (wake ignores taps on the buttons: relabelling one mid-click shifts the row and the click is lost)
const audio = createNoirAudio(), rainSnd = createRain([{ url: rainUrl, vol: 0.55 }, { url: rainUrl, vol: 0.4, offset: 0.47 }]); let wantSound = true;   // one long recording, layered against itself half-way round
const sndLabel = () => { $('snd') && ($('snd').textContent = `Sound: ${wantSound && audio.running ? 'on' : 'off'}`); };
// every gesture retries until the browser has really let the sound start (the first event of a tap often does not count)
const wake = (e) => { if (e?.target?.closest?.('#ui')) return; if (wantSound && !(audio.running && rainSnd.running)) { audio.start(); rainSnd.start(); setTimeout(sndLabel, 250); } }; for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, wake);
$('snd')?.addEventListener('click', (e) => { e.stopPropagation(); if (wantSound && audio.running) { wantSound = false; audio.stop(); rainSnd.stop(); sndLabel(); } else { wantSound = true; audio.start(); rainSnd.start(); setTimeout(sndLabel, 250); } });

// ---------- his monologue: typed out in a speech bubble that follows him ----------
const STORIES = [[
  "Every night at 11:04 the train goes by with one window dark.",
  "Same car. Same seat. I’ve been counting for three weeks.",
  "Nobody hired me to. That’s the part that bothers me.",
  "Tonight the window was lit. A woman stood in it, holding up a sign.",
  "It had my name on it. Spelled right, which almost nobody manages.",
  "Under the name, one word: “Tomorrow.”",
  "The train doesn’t run tomorrow. It hasn’t run on a Sunday in years.",
  "So either she’s wrong about the schedule, or I’m wrong about what day it is.",
  "I should check. I’m not sure I want to know.",
], [
  "Forty-one days of rain. The city stopped counting at ten.",
  "I find people for a living. Mostly the ones who want to be found.",
  "This morning there was an envelope under my door. No stamp. No name.",
  "Inside, a key to room nine at the hotel across the street. And a photograph of me.",
  "Asleep. In a room I have never been in.",
  "On the back, in my own handwriting: “Don’t trust the clerk.”",
  "I don’t remember writing it.",
  "The clerk is right there behind the desk. He hasn’t looked up once.",
  "The noodle place is closer. A man should eat before he goes to meet himself.",
]];
let STORY = STORIES[0], si = 0;
const say = $('say'), sayA = $('sayA'), sayB = $('sayB'), headPos = new THREE.Vector3(), S = { i: -1, t0: 2.2, shown: -1 };
function storyTick(t) {
  if (!say) return; if (S.i < 0 && t > S.t0) { S.i = 0; S.t0 = t; }
  if (S.i >= 0 && S.i < STORY.length) { const line = STORY[S.i], n = Math.min(line.length, Math.floor((t - S.t0) * 30)), end = line.length / 30 + 2.0 + line.length * 0.04;
    if (n !== S.shown) { S.shown = n; sayA.textContent = line.slice(0, n); sayB.textContent = line.slice(n); } say.classList.toggle('on', t - S.t0 < end); if (t - S.t0 > end + 0.55) { S.i++; S.t0 = t; S.shown = -1; } } else say.classList.remove('on');
  hero.head.getWorldPosition(headPos); headPos.y += 0.45; headPos.project(camera); const w = say.offsetWidth, hx = (headPos.x * 0.5 + 0.5) * innerWidth, hy = (-headPos.y * 0.5 + 0.5) * innerHeight, bx = THREE.MathUtils.clamp(hx + w * 0.18, w / 2 + 10, innerWidth - w / 2 - 12), by = Math.max(say.offsetHeight + 46, hy - 16);
  say.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) translate(-50%, -100%) rotate(-1.2deg)`; say.style.setProperty('--tx', `${THREE.MathUtils.clamp(hx - bx + w / 2, 18, w - 18).toFixed(1)}px`);
}
$('story')?.addEventListener('click', (e) => { e.stopPropagation(); si = (si + 1) % STORIES.length; STORY = STORIES[si]; S.i = -1; S.t0 = 0; S.shown = -1; e.currentTarget.textContent = `Play story ${(si + 1) % STORIES.length + 1}`; wake(); });

// one slow camera move, independent of input: it starts far round to the left (looking right along the street), sweeps steadily round
// to the opposite side while he talks, and stops there a little before the monologue ends
const STORY_END = 2.2 + STORY.reduce((a, l) => a + l.length / 30 + 2.0 + l.length * 0.04 + 0.55, 0), sweepAz = (t) => { const p = THREE.MathUtils.clamp((t - 1) / ((STORY_END - 1) * 0.8), 0, 1); return AZ0 + (AZ1 - AZ0) * p * p * (3 - 2 * p); };
let azPrev = AZ0; const _off = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), orbit = (t) => { const az = sweepAz(t), d = az - azPrev; azPrev = az; if (d) { _off.copy(camera.position).sub(controls.target).applyAxisAngle(UP, d); camera.position.copy(controls.target).add(_off); } };
// the build is done: give the real random generator back
Math.random = _sysRandom;
// ---------- stats: frame rate and scene cost, toggled from a corner button (this is how to measure on a phone) ----------
// renderer.info is reset by hand once a frame, because the look draws several passes and the default reset would only count the last one
renderer.info.autoReset = false;
const stat = { on: false, n: 0, t: 0, worst: 0, gpu: '' };
try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); stat.gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 70); } catch (e) { stat.gpu = 'unknown'; }
$('fps')?.addEventListener('click', (e) => { e.stopPropagation(); stat.on = !stat.on; $('stats').style.display = stat.on ? 'block' : 'none'; stat.n = 0; stat.t = 0; stat.worst = 0; });
function statTick(rawDt) {
  const inf = renderer.info.render, calls = inf.calls, tris = inf.triangles;
  renderer.info.reset();
  if (!stat.on) return;
  stat.n++; stat.t += rawDt; stat.worst = Math.max(stat.worst, rawDt);
  if (stat.t < 1) return;
  let lights = 0;
  scene.traverseVisible((o) => { if (o.isPointLight && o.intensity > 0) lights++; });
  $('stats').textContent = `${(stat.n / stat.t).toFixed(0)} fps · worst frame ${(stat.worst * 1000).toFixed(0)} ms\n${calls} draw calls · ${(tris / 1000).toFixed(0)}k triangles · ${lights} point lights\n${look.pixelPass ? LINES[li] : '?'} lines · screen ${innerWidth}×${innerHeight} @${(devicePixelRatio || 1).toFixed(1)}\n${stat.gpu}`;
  stat.n = 0; stat.t = 0; stat.worst = 0;
}
const t0 = performance.now(); let tPrev = 0, tRaw = 0; (function frame() { requestAnimationFrame(frame); const t = (performance.now() - t0) / 1000, dt = Math.min(0.1, t - tPrev); statTick(t - tRaw); tRaw = t; tPrev = t; for (const f of ticks) f(t); fall(t); fall.mesh.position.x = controls.target.x; if (held) aim(); heroTick(t, dt); const k = 1 - Math.exp(-dt * 3.5), fx = (H.x - controls.target.x) * k, fy = (hero.root.position.y + 3.4 - controls.target.y) * k, fz = (H.z - controls.target.z) * k; controls.target.x += fx; controls.target.y += fy; controls.target.z += fz; camera.position.x += fx; camera.position.y += fy; camera.position.z += fz; lamps[2].intensity = K.lamp * (Math.sin(t * 23) > 0.92 ? 0.3 : 1); orbit(t); controls.update(dt); camera.updateMatrixWorld(); storyTick(t); try { look.render(); } catch (e) { $('err').textContent = String(e.stack || e); } })();
window.__city = { look, scene, camera, H, setLook, LOOKS, renderer, SEED };
