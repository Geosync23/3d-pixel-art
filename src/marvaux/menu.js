// The main menu: a small voxel still life (a rifle planted in a mound of earth with a helmet hung on its butt, poppies,
// a fence post, a hedge behind) under a low dawn sun, the camera turning slowly round it, the title and two buttons.
// No characters. Start begins a fresh play-through; Reload reloads the whole page.
// Everything is built from boxes, merged per material, in the pixel look of the level, and removed again on dispose.
import * as THREE from 'three';
import { batcher } from '../proto/kit.js';

export function createMenu(app, { P, sun, hemi, onStart }) {
  const { T, G } = app;
  const group = new THREE.Group();
  app.scene.add(group);
  const K = batcher(group);
  // a small seeded random, so the still life is the same every time
  let seed = 1944;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const r = (a, b) => a + rnd() * (b - a);

  // ---------- the mound: stepped grass over earth ----------
  const S = 0.5;
  const heightAt = (d) => Math.max(0, 0.55 - d * 0.09);
  for (let i = -16; i <= 16; i++) {
    for (let j = -16; j <= 16; j++) {
      const x = i * S;
      const z = j * S;
      const d = Math.hypot(x, z);
      if (d > 8) continue;
      const h = heightAt(d) + (rnd() < 0.25 ? 0.05 : 0);
      const top = d < 0.9 ? P.mud[3] : d < 1.3 && rnd() < 0.5 ? P.mud[3] : rnd() < 0.15 ? P.olive[4] : rnd() < 0.3 ? P.olive[2] : P.olive[3];
      K.box(S, 0.6 + h, S, T(P.mud[2]), x, (h + 0.6) / 2 - 0.6, z);
      K.box(S + 0.001, 0.08, S + 0.001, T(top), x, h - 0.02, z);
    }
  }
  const groundAt = (x, z) => heightAt(Math.hypot(Math.round(x / S) * S, Math.round(z / S) * S));
  // turned earth round the rifle, and a few stones
  for (let i = 0; i < 10; i++) {
    const a = rnd() * Math.PI * 2;
    const d = r(0.35, 1.2);
    const s = r(0.06, 0.14);
    K.box(s * 1.3, s * 0.7, s, T(rnd() < 0.5 ? P.mud[3] : P.sky[3]), Math.cos(a) * d, groundAt(0, 0) + 0.1, Math.sin(a) * d, 0, rnd() * 3, 0);
  }
  // grass tufts and poppies across the mound
  for (let i = 0; i < 160; i++) {
    const a = rnd() * Math.PI * 2;
    const d = r(1.0, 6.5);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const y = groundAt(x, z) + 0.08;
    const poppy = rnd() < 0.18;
    const h = r(0.1, 0.26);
    K.box(0.06, h, 0.06, T(rnd() < 0.5 ? P.olive[3] : P.olive[4]), x, y + h / 2, z, r(-0.2, 0.2), 0, r(-0.2, 0.2));
    K.box(0.06, h * 0.8, 0.06, T(P.olive[2]), x + 0.09, y + h * 0.4, z + 0.04, 0, 0, 0.2);
    if (poppy) K.box(0.16, 0.08, 0.16, T(P.fire[1]), x, y + h + 0.03, z);
  }

  // ---------- the rifle, bayonet down in the earth, leaning a little ----------
  const rifle = new THREE.Group();
  rifle.position.set(0, groundAt(0, 0) + 0.05, 0);
  rifle.rotation.set(0.05, 0.4, 0.1);
  group.add(rifle);
  const R = batcher(rifle);
  const steel = T(P.sky[1]);
  const wood = T(P.mud[4]);
  const woodD = T(P.mud[3]);
  R.box(0.06, 0.5, 0.06, T(P.sky[3]), 0, 0.05, 0);
  R.box(0.08, 1.1, 0.08, steel, 0, 0.75, 0);
  R.box(0.13, 0.75, 0.15, wood, 0, 0.75, 0.02);
  R.box(0.11, 0.08, 0.16, steel, 0, 0.6, 0.02);
  R.box(0.11, 0.08, 0.16, steel, 0, 1.0, 0.02);
  R.box(0.15, 0.42, 0.2, steel, 0, 1.38, 0.02);
  R.box(0.06, 0.16, 0.12, steel, 0, 1.3, 0.14);
  R.box(0.14, 0.62, 0.24, wood, 0, 1.88, 0.01);
  R.box(0.15, 0.08, 0.26, woodD, 0, 2.2, 0.01);
  R.box(0.03, 0.9, 0.03, T(P.mud[2]), 0, 1.4, -0.11);
  R.flush();

  // ---------- the helmet on the butt, a little crooked, strap hanging ----------
  const helmet = new THREE.Group();
  helmet.position.set(0, 2.3, 0.01);
  helmet.rotation.set(0.12, 0.3, -0.08);
  rifle.add(helmet);
  const Hb = batcher(helmet);
  const olive = T(P.olive[2]);
  const oliveD = T(P.olive[1]);
  Hb.box(0.84, 0.05, 0.84, oliveD, 0, -0.02, 0);
  const steps = [[0.64, 0.08], [0.6, 0.08], [0.52, 0.07], [0.4, 0.06], [0.24, 0.04]];
  let y = 0.02;
  for (const [w, h] of steps) {
    Hb.box(w, h, w, olive, 0, y + h / 2, 0);
    y += h;
  }
  Hb.box(0.03, 0.46, 0.04, T(P.mud[3]), 0.3, -0.24, 0.05, 0, 0, 0.1);
  Hb.box(0.03, 0.4, 0.04, T(P.mud[3]), -0.3, -0.2, 0.05, 0, 0, -0.15);
  Hb.flush();
  // identity discs on their chain, the one bright thing
  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.02), G(P.sky[6], 1.1));
  tag.position.set(0.05, 1.62, 0.17);
  rifle.add(tag);

  // ---------- behind: a fence post with wire, a hedge, two trees ----------
  for (const [x, z, h, lean] of [[-3.4, -2.4, 1.3, 0.05], [-1.2, -3.8, 1.1, -0.08], [1.2, -4.6, 1.2, 0.1]]) {
    K.box(0.14, h, 0.14, T(P.mud[2]), x, groundAt(x, z) + h / 2, z, 0, 0, lean);
  }
  K.box(4.8, 0.03, 0.03, T(P.sky[2]), -1.1, 1.05, -3.6, 0, 0.62, 0);
  K.box(4.8, 0.03, 0.03, T(P.sky[2]), -1.1, 0.7, -3.6, 0, 0.62, 0.02);
  // (a hedge stood behind here; seen from the low turning camera it hung over the sky as dark masses, so it is gone)
  for (let i = 0; i < 0; i++) {
    const x = -9 + i * 0.75 + r(-0.2, 0.2);
    const z = -9.5 + r(-0.6, 0.6);
    const s = r(0.8, 1.5);
    K.box(s, s, s, T(rnd() < 0.5 ? P.olive[1] : P.olive[2]), x, 0.3 + s / 2 + r(0, 0.6), z, 0, rnd() * 1.5, 0);
  }
  // (two trees were here; from the low menu camera their crowns covered the sky, so the hedge alone closes the view)
  for (const [x, z, h] of []) {
    K.box(0.35, h, 0.35, T(P.mud[1]), x, h / 2, z);
    for (let k = 0; k < 6; k++) {
      const s = r(1.2, 2);
      K.box(s, s * 0.8, s, T(rnd() < 0.5 ? P.olive[1] : P.olive[2]), x + r(-1, 1), h + r(-0.6, 0.8), z + r(-1, 1), 0, rnd() * 1.5, 0);
    }
  }
  K.flush();

  // ---------- light: a low warm sun from behind and to the side, a cool sky ----------
  const oldBg = app.scene.background ? app.scene.background.clone() : null;
  app.scene.background = new THREE.Color(P.sky[1]);
  sun.position.set(-14, 7, -10);
  sun.target.position.set(0, 1, 0);
  sun.color.setHex(P.dawn ? P.dawn[3] : P.fire[3]);
  sun.intensity = 2.2;
  hemi.color.setHex(P.sky[4]);
  hemi.groundColor.setHex(P.mud[2]);
  hemi.intensity = 1.6;

  // ---------- the overlay: title and two buttons ----------
  const style = document.createElement('style');
  style.textContent = `
    #menu { position: fixed; inset: 0; z-index: 20; display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
      padding-bottom: 9vh; pointer-events: none; font-family: ui-monospace, Menlo, Consolas, monospace; }
    #menu h1 { margin: 0 0 4px; color: #f3ebd7; font-size: clamp(30px, 7vw, 64px); letter-spacing: .14em; text-shadow: 4px 4px 0 #15131c; }
    #menu p { margin: 0 0 22px; color: #e9e2cf; font-size: 13px; letter-spacing: .12em; text-transform: uppercase; text-shadow: 2px 2px 0 #15131c; }
    #menu .row { display: flex; gap: 12px; pointer-events: auto; }
    #menu button { min-width: 150px; min-height: 48px; padding: 10px 18px; font: bold 15px ui-monospace, Menlo, Consolas, monospace; letter-spacing: .14em;
      text-transform: uppercase; color: #10111f; background: #f3ebd7; border: 3px solid #15131c; box-shadow: 4px 4px 0 #15131c; cursor: pointer; }
    #menu button.alt { background: #8796a0; }
    #menu button:active { transform: translate(2px, 2px); box-shadow: 2px 2px 0 #15131c; }
    body.menu-on #ui, body.menu-on #title, body.menu-on #hud, body.menu-on #objective, body.menu-on #caption, body.menu-on #near { display: none !important; }`;
  document.head.appendChild(style);
  const overlay = document.createElement('div');
  overlay.id = 'menu';
  overlay.innerHTML = '<h1>MARVAUX HALT</h1><p>A night drop · a branch line · one train</p><div class="row"><button id="menuStart">Start</button><button id="menuReload" class="alt">Reload</button></div>';
  document.body.appendChild(overlay);
  document.body.classList.add('menu-on');
  overlay.querySelector('#menuStart').addEventListener('click', (e) => {
    e.stopPropagation();
    onStart();
  });
  overlay.querySelector('#menuReload').addEventListener('click', (e) => {
    e.stopPropagation();
    // the whole page, from nothing: drop any address options first so it comes back to this menu
    history.replaceState(null, '', location.pathname + location.search);
    location.reload();
  });

  // ---------- the camera: a slow turn round the rifle ----------
  const menu = { active: true };
  let az = -0.6;
  const tick = (t, dt) => {
    if (!menu.active) return;
    az += dt * 0.12;
    const tall = innerWidth < innerHeight;
    // the rifle and helmet sit in the upper part of the frame, above the title
    const target = new THREE.Vector3(0, tall ? 1.1 : 1.45, 0);
    app.camera.position.set(target.x + Math.sin(az) * 1.6 * 52, target.y + 0.42 * 52, target.z + Math.cos(az) * 1.6 * 52);
    app.camera.lookAt(target);
    app.camera.zoom = 20 / (tall ? 7.2 : 5.4);
    app.camera.updateProjectionMatrix();
  };
  app.onTick(tick);

  menu.dispose = () => {
    menu.active = false;
    document.body.classList.remove('menu-on');
    overlay.remove();
    style.remove();
    app.scene.remove(group);
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    if (oldBg) app.scene.background = oldBg;
  };
  return menu;
}
