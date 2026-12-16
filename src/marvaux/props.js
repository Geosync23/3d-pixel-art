// The things standing in a sandbox that are not ground: grey-box placeholders, readable but plain.
// A sandbox lists them as data ({ kind, at: [x, z], ... }); each kind is built here. Static pieces are merged per material
// through the kit's batcher; the few that change state (the container, the wire, figures, the fight note) are their own
// objects with a set(state) method, reachable as props.items[id].
import * as THREE from 'three';
import { batcher, STANCES } from '../proto/kit.js';
import { holds } from './script/index.js';
import { moreKinds } from './props-rail.js';
import { haltKinds } from './props-halt.js';

// sitting at a table: thighs level, shins down (added under a new name; nothing else in the kit uses it)
STANCES.sit ??= { tL: -1.5, kL: 1.5, tR: -1.5, kR: 1.5, spine: 0.08 };

export function buildProps(app, sandbox, ground, P, squad, state, events = { emit() {} }) {
  const { T, G } = app;
  const group = new THREE.Group();
  app.scene.add(group);
  const K = batcher(group);
  const items = {};
  const figures = [];
  const notes = [];
  const ticks = [];
  const gy = (x, z) => ground.heightAt(x, z);
  const own = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const kinds = {
    // Taff's container, hung up in the willow by its canopy; cut down, it lies at the foot of the tree
    container(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const box = own(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.7, 8).rotateZ(Math.PI / 2), T(P.olive[1])));
      const chute = own(new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.55, 1), T(P.sky[5])));
      const riser = own(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.6, 0.05), T(P.sky[5])));
      const lamp = own(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), G(P.fire[3], 1.4)));
      const put = (down) => {
        box.position.set(x + (down ? 0.9 : 0), y + (down ? 0.25 : p.up), z + (down ? 1.1 : 0));
        box.rotation.y = down ? 0.5 : 0;
        chute.position.set(x - 0.2, y + p.up + 2.0, z - 0.5);
        chute.rotation.z = down ? 0.5 : 0.15;
        riser.visible = !down;
        riser.position.set(x, y + p.up + 0.9, z);
        lamp.position.copy(box.position).add(new THREE.Vector3(0.7, 0.2, 0));
      };
      put(state.flags.containerDown);
      ticks.push((t) => { lamp.visible = Math.floor(t * 2) % 2 === 0; });
      return { set: (s) => put(s === 'down') };
    },
    signpost(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(0.12, 2.3, 0.12, T(P.mud[1]), x, y + 1.15, z);
      K.box(1.3, 0.24, 0.06, T(P.sky[6]), x + 0.5, y + 2.0, z, 0, 0.2, 0);
      K.box(1.1, 0.24, 0.06, T(P.sky[6]), x - 0.4, y + 1.66, z, 0, -0.5, 0);
    },
    trough(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(2.2, 0.6, 0.9, T(P.sky[3]), x, y + 0.3, z);
      K.box(1.9, 0.08, 0.6, T(P.sky[5]), x, y + 0.58, z);
    },
    cart(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const yaw = p.yaw || 0;
      K.box(2.8, 0.14, 1.5, T(P.mud[3]), x, y + 0.9, z, 0, yaw, 0.05);
      for (const s of [-1, 1]) {
        K.box(2.8, 0.5, 0.08, T(P.mud[2]), x - Math.sin(yaw) * s * 0.72, y + 1.2, z - Math.cos(yaw) * s * 0.72, 0, yaw, 0.05);
        K.geo(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 12).rotateX(Math.PI / 2), T(P.mud[1]), x - Math.sin(yaw) * s * 0.85, y + 0.7, z - Math.cos(yaw) * s * 0.85, 0, yaw, 0);
      }
      K.box(1.8, 0.08, 0.08, T(P.mud[2]), x + Math.cos(yaw) * 2.2, y + 0.55, z - Math.sin(yaw) * 2.2, 0, yaw, -0.3);
    },
    // the level-crossing gates, set across the road
    gates(p) {
      const [x, z] = p.at;
      const yaw = p.yaw || 0;
      for (const s of [-1, 1]) {
        const gx = x + Math.cos(yaw) * s * 3.4;
        const gz = z - Math.sin(yaw) * s * 3.4;
        const y = gy(gx, gz);
        K.box(0.22, 1.7, 0.22, T(P.sky[6]), gx - Math.sin(yaw) * 2.3, y + 0.85, gz - Math.cos(yaw) * 2.3);
        K.box(0.22, 1.7, 0.22, T(P.sky[6]), gx + Math.sin(yaw) * 2.3, y + 0.85, gz + Math.cos(yaw) * 2.3);
        for (const h of [0.55, 1.0, 1.45]) K.box(0.08, 0.12, 4.6, T(P.sky[6]), gx, y + h, gz, 0, yaw, 0);
        K.box(0.1, 0.5, 0.5, G(P.fire[1], 1.1), gx, y + 1.2, gz, 0, yaw, 0);
      }
    },
    hut(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(1.5, 2.2, 1.5, T(P.mud[3]), x, y + 1.1, z);
      K.box(1.8, 0.14, 1.8, T(P.sky[1]), x, y + 2.3, z, 0.12, 0, 0);
      K.box(0.7, 1.7, 0.06, T(P.mud[0]), x - 0.2, y + 0.9, z + 0.76);
    },
    board(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(0.06, 1.6, 0.06, T(P.mud[1]), x, y + 0.8, z);
      K.box(0.9, 0.7, 0.05, T(P.sky[0]), x, y + 1.45, z + 0.04);
      for (const h of [1.62, 1.46, 1.3]) K.box(0.6, 0.05, 0.02, G(P.sky[6], 0.9), x - 0.05, y + h, z + 0.08);
    },
    hive(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(0.6, 0.7, 0.6, T(P.sky[6]), x, y + 0.75, z);
      K.box(0.72, 0.1, 0.72, T(P.sky[3]), x, y + 1.15, z);
      for (const s of [-0.22, 0.22]) K.box(0.08, 0.4, 0.5, T(P.mud[1]), x + s, y + 0.2, z);
    },
    ladder(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const yaw = p.yaw || 0;
      for (const s of [-0.24, 0.24]) K.box(0.07, 4.2, 0.07, T(P.mud[2]), x + Math.cos(yaw) * s, y + 1.9, z - Math.sin(yaw) * s, 0.26, yaw, 0);
      for (let i = 0; i < 8; i++) K.box(0.5, 0.05, 0.05, T(P.mud[2]), x - Math.sin(yaw) * (0.5 - i * 0.13), y + 0.4 + i * 0.47, z - Math.cos(yaw) * (0.5 - i * 0.13), 0, yaw, 0);
    },
    // One room, cut away like a shop bay: the far walls (north and west) stand to the eaves with their windows and a strip
    // of roof; the near walls (south and east) stop at the sill, so the camera sees in.
    cottage(p) {
      const [x, z] = p.at;
      const y = gy(x, z) + 0.02;
      const w = p.w;
      const d = p.d;
      const plaster = T(P.sky[5]);
      const stone = T(P.sky[3]);
      const dark = T(P.sky[0]);
      const wood = T(P.mud[2]);
      const woodD = T(P.mud[1]);
      const H = 2.4;
      // floor: flagstones in two tones
      K.box(w, 0.1, d, T(P.sky[2]), x, y + 0.05, z);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) K.box(w / 6 - 0.08, 0.02, d / 4 - 0.08, stone, x - w / 2 + (i + 0.5) * (w / 6), y + 0.11, z - d / 2 + (j + 0.5) * (d / 4));
      K.box(2.2, 0.03, 1.5, T(P.fire[0]), x + 1.2, y + 0.125, z + 0.6);
      // far walls, full height, with a stone plinth
      K.box(w + 0.4, H, 0.36, plaster, x, y + H / 2, z - d / 2);
      K.box(w + 0.46, 0.5, 0.42, stone, x, y + 0.25, z - d / 2);
      K.box(0.36, H, d, plaster, x - w / 2, y + H / 2, z);
      K.box(0.42, 0.5, d, stone, x - w / 2, y + 0.25, z);
      // windows in the far walls: a dark opening, a pale frame, a cross bar, shutters
      const win = (wx, wz, alongX) => {
        K.box(alongX ? 1.0 : 0.06, 0.9, alongX ? 0.06 : 1.0, dark, wx, y + 1.45, wz);
        K.box(alongX ? 1.16 : 0.08, 0.08, alongX ? 0.08 : 1.16, T(P.sky[6]), wx, y + 1.94, wz);
        K.box(alongX ? 1.16 : 0.1, 0.08, alongX ? 0.12 : 1.16, T(P.sky[6]), wx, y + 0.98, wz);
        K.box(alongX ? 0.06 : 0.07, 0.9, alongX ? 0.07 : 0.06, T(P.sky[6]), wx, y + 1.45, wz);
        for (const s of [-1, 1]) K.box(alongX ? 0.3 : 0.06, 0.9, alongX ? 0.06 : 0.3, T(P.olive[2]), wx + (alongX ? s * 0.68 : 0.0), y + 1.45, wz + (alongX ? 0.0 : s * 0.68));
      };
      win(x - 2.2, z - d / 2 + 0.2, true);
      win(x + 0.4, z - d / 2 + 0.2, true);
      win(x - w / 2 + 0.2, z + 0.6, false);
      // near walls: to the sill only, with the door posts standing
      const low = (cx, cz, len, alongX) => {
        K.box(alongX ? len : 0.36, 0.85, alongX ? 0.36 : len, plaster, cx, y + 0.42, cz);
        K.box(alongX ? len : 0.42, 0.1, alongX ? 0.42 : len, stone, cx, y + 0.9, cz);
      };
      low(x + w / 2, z, d, false);
      low(x - w / 4 - 0.45, z + d / 2, w / 2 - 0.9, true);
      low(x + w / 4 + 0.45, z + d / 2, w / 2 - 0.9, true);
      for (const s of [-1, 1]) K.box(0.16, 2.1, 0.4, woodD, x + s * 0.92, y + 1.05, z + d / 2);
      K.box(2.0, 0.16, 0.4, woodD, x, y + 2.14, z + d / 2);
      K.box(0.08, 1.9, 0.95, wood, x + 0.9, y + 0.98, z + d / 2 + 0.5, 0, 0.5, 0);
      // a strip of roof over the far wall and the gable: thatch, with the ridge pole and three rafters showing
      K.box(w + 1.0, 0.22, 1.7, T(P.mud[5]), x, y + H + 0.42, z - d / 2 + 0.5, -0.5, 0, 0);
      K.box(w + 1.0, 0.1, 1.72, T(P.mud[3]), x, y + H + 0.3, z - d / 2 + 0.5, -0.5, 0, 0);
      K.box(1.7, 0.22, d + 0.6, T(P.mud[5]), x - w / 2 + 0.5, y + H + 0.42, z, 0, 0, 0.5);
      // chimney breast on the far wall, the stack above the thatch, a stove with a fire in it
      K.box(1.3, H + 1.5, 0.7, stone, x + 2.5, y + (H + 1.5) / 2, z - d / 2 + 0.35);
      K.box(1.5, 0.16, 0.9, T(P.sky[2]), x + 2.5, y + H + 1.55, z - d / 2 + 0.35);
      K.box(0.9, 0.8, 0.6, dark, x + 2.5, y + 0.4, z - d / 2 + 0.95);
      K.box(0.5, 0.24, 0.1, G(P.fire[2], 1.3), x + 2.5, y + 0.36, z - d / 2 + 1.27);
      K.box(0.4, 0.2, 0.4, T(P.sky[1]), x + 2.5, y + 0.9, z - d / 2 + 0.95);
      // the table with the gate key on it, her chair and one for a guest, bread and a jug that have not been touched
      const tx = x - 1.75;
      const tz = z - 0.85;
      K.box(1.6, 0.08, 0.95, wood, tx, y + 0.8, tz);
      for (const [lx, lz] of [[-0.7, -0.38], [0.7, -0.38], [-0.7, 0.38], [0.7, 0.38]]) K.box(0.09, 0.78, 0.09, woodD, tx + lx, y + 0.4, tz + lz);
      K.box(0.3, 0.05, 0.1, G(P.fire[3], 1.0), tx + 0.3, y + 0.87, tz + 0.1, 0, 0.5, 0);
      K.box(0.34, 0.14, 0.22, T(P.mud[6]), tx - 0.35, y + 0.91, tz - 0.1);
      K.geo(new THREE.CylinderGeometry(0.09, 0.12, 0.26, 7), T(P.sky[6]), tx - 0.05, y + 0.97, tz + 0.22);
      K.box(0.5, 0.06, 0.5, woodD, tx + 0.1, y + 0.47, tz + 1.0);
      K.box(0.5, 0.6, 0.06, woodD, tx + 0.1, y + 0.8, tz + 1.24);
      for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) K.box(0.06, 0.46, 0.06, woodD, tx + 0.1 + lx, y + 0.23, tz + 1.0 + lz);
      // a dresser with plates, the clock that is right, the bed in the corner, the railway telephone by the chimney
      K.box(1.5, 1.9, 0.44, wood, x - 0.9, y + 0.95, z - d / 2 + 0.42);
      for (const sy of [1.2, 1.6]) for (const sx of [-0.45, 0, 0.45]) K.geo(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 8).rotateX(Math.PI / 2), T(P.sky[6]), x - 0.9 + sx, y + sy, z - d / 2 + 0.66);
      K.geo(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10).rotateX(Math.PI / 2), T(P.sky[6]), x + 1.3, y + 1.75, z - d / 2 + 0.24);
      K.box(0.04, 0.2, 0.03, dark, x + 1.3, y + 1.8, z - d / 2 + 0.3);
      K.box(1.0, 0.5, 2.0, woodD, x - w / 2 + 0.75, y + 0.3, z - d / 2 + 1.35);
      K.box(0.96, 0.16, 1.5, T(P.sky[5]), x - w / 2 + 0.75, y + 0.62, z - d / 2 + 1.6);
      K.box(0.8, 0.14, 0.4, T(P.sky[6]), x - w / 2 + 0.75, y + 0.7, z - d / 2 + 0.6);
      K.box(0.34, 0.5, 0.18, dark, x + 3.45, y + 1.4, z - d / 2 + 0.3);
      K.box(0.12, 0.12, 0.12, G(P.fire[1], 1.2), x + 3.45, y + 1.72, z - d / 2 + 0.42);
      // outside: the chalk board by the door, a boot scraper, flowers under the front wall
      K.box(0.7, 0.55, 0.05, dark, x - 1.9, y + 1.25, z + d / 2 + 0.22);
      for (const hgt of [1.38, 1.24, 1.1]) K.box(0.46, 0.05, 0.02, G(P.sky[6], 0.9), x - 1.95, y + hgt, z + d / 2 + 0.26);
      for (let i = 0; i < 7; i++) K.box(0.16, 0.16, 0.16, T([P.fire[2], P.sky[6], P.fire[3]][i % 3]), x + 1.5 + i * 0.36, y + 0.34, z + d / 2 + 0.34);
      for (let i = 0; i < 7; i++) K.box(0.06, 0.3, 0.06, T(P.olive[2]), x + 1.5 + i * 0.36, y + 0.15, z + d / 2 + 0.34);
      const smoke = [];
      for (let i = 0; i < 4; i++) smoke.push(own(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), T(P.sky[5]))));
      ticks.push((t) => {
        smoke.forEach((m, i) => {
          const life = ((Math.floor(t * 3) + i * 5) % 20) / 20;
          m.position.set(x + 2.5 + life * 1.6, y + H + 1.9 + life * 3.2, z - d / 2 + 0.35);
          m.scale.setScalar(0.5 + life * 0.7);
          m.castShadow = false;
        });
      });
    },
    // a plank seat in the fork of the tree, at the head of the ladder
    perch(p) {
      const [x, z] = p.at;
      const y = gy(x, z) + p.y;
      K.box(1.1, 0.08, 0.6, T(P.mud[2]), x, y, z, 0, p.yaw || 0, 0);
      K.box(0.1, 0.1, 0.9, T(P.mud[1]), x + 0.3, y - 0.1, z + 0.1, 0, (p.yaw || 0) + 0.6, 0.3);
      // the lamp beside him and the green flag, rolled
      K.box(0.22, 0.34, 0.22, T(P.sky[1]), x - 0.42, y + 0.22, z + 0.12);
      K.box(0.12, 0.12, 0.04, G(P.fire[1], 1.2), x - 0.42, y + 0.24, z + 0.24);
      K.box(0.07, 0.07, 0.8, T(P.mud[2]), x + 0.45, y + 0.1, z - 0.1, 0, 0.4, 0);
      K.box(0.14, 0.14, 0.4, T(P.olive[4]), x + 0.52, y + 0.12, z + 0.02, 0, 0.4, 0);
    },
    // washing on a line between two posts
    washing(p) {
      const [ax, az] = p.from;
      const [bx, bz] = p.to;
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(bx - ax, bz - az);
      for (const [px, pz] of [p.from, p.to]) K.box(0.1, 2.0, 0.1, T(P.mud[1]), px, gy(px, pz) + 1.0, pz);
      const y = (gy(ax, az) + gy(bx, bz)) / 2 + 1.9;
      K.box(0.03, 0.03, len, T(P.sky[0]), (ax + bx) / 2, y, (az + bz) / 2, 0, yaw, 0);
      const cloth = [[P.sky[6], 0.9, 1.0], [P.sky[5], 0.6, 0.7], [P.fire[1], 0.5, 0.5], [P.sky[6], 1.1, 0.9], [P.sky[4], 0.5, 0.8]];
      cloth.forEach(([hex, w, h], i) => {
        const k = (i + 0.8) / (cloth.length + 0.6);
        K.box(0.04, h, w, T(hex), ax + (bx - ax) * k, y - h / 2 - 0.04, az + (bz - az) * k, 0, yaw, 0);
      });
    },
    // the telephone pole at the gable, and the wire that runs from it along the poles to the halt
    pole(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(0.2, 5.4, 0.2, T(P.mud[1]), x, y + 2.7, z);
      K.box(1.3, 0.12, 0.12, T(P.mud[1]), x, y + 5.0, z);
      for (const s of [-0.5, 0.5]) K.box(0.1, 0.16, 0.1, T(P.sky[6]), x + s, y + 5.14, z);
      // the drop wire to the wall, and the line going away
      const wire = own(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.4), T(P.sky[0])));
      wire.position.set(x - 0.9, y + 3.1, z + 0.4);
      wire.rotation.set(0.0, 1.1, 0);
      wire.rotation.x = -0.9;
      wire.castShadow = false;
      const away = own(new THREE.Mesh(new THREE.BoxGeometry(18, 0.04, 0.04), T(P.sky[0])));
      away.position.set(x + 9, y + 5.05, z);
      away.castShadow = false;
      const cut = (isCut) => {
        wire.rotation.x = isCut ? -1.45 : -0.9;
        wire.position.y = y + (isCut ? 2.0 : 3.1);
      };
      cut(state.flags.wireCut);
      items.wire = { set: (s) => cut(s === 'cut') };
    },
    figure(p) {
      const ch = squad.figure(p.who, p.at[0], p.at[1], p.yaw || 0);
      ch.groundY = (x, z) => gy(x, z) + (p.y || 0);
      ch.place(p.at[0], p.at[1]);
      if (p.stance) {
        ch.stance = p.stance;
        ch.pose = { ...STANCES[p.stance] };
      }
      if (p.seated) {
        ch.stance = 'sit';
        ch.pose = { ...STANCES.sit };
      }
      // a stool under a figure that sits where there is no seat modelled
      if (p.stool) K.box(0.42, 0.44, 0.42, T(P.mud[1]), p.at[0], gy(p.at[0], p.at[1]) + 0.24, p.at[1]);
      figures.push(ch);
      const down = () => {
        ch.model.root.rotation.x = -Math.PI / 2;
        ch.groundY = (x, z) => gy(x, z) + 0.25;
      };
      // an enemy already dealt with stays down when the sandbox is loaded again (p.down: the flag that says so)
      if (p.down ? holds(p.down, state) : p.who === 'sentry' && state.flags.crossingClear) down();
      // asleep on a bench: on his back, at the height the sandbox gives
      if (p.lying) {
        ch.model.root.rotation.x = -Math.PI / 2;
        ch.groundY = (x, z) => gy(x, z) + (p.y || 0.25);
      }
      const fig = { ch, hidden: p.hidden || null, set: (s) => {
        if (s === 'down') down();
        if (s === 'gone') fig.hidden = '';
        if (s === 'back') fig.hidden = p.hidden || null;
        if (s === 'up') {
          ch.model.root.rotation.x = 0;
          ch.groundY = (x, z) => gy(x, z);
        }
      } };
      ticks.push(() => { ch.root.visible = fig.hidden === '' ? false : !fig.hidden || !holds(fig.hidden, state); });
      return fig;
    },
    // telegraph poles along a line (the railway), a wire sagging from each to the next: a leading line
    poles(p) {
      let run = 0;
      let last = null;
      for (let i = 1; i < p.line.length; i++) {
        const [ax, az] = p.line[i - 1];
        const [bx, bz] = p.line[i];
        const len = Math.hypot(bx - ax, bz - az);
        const nx = -(bz - az) / len;
        const nz = (bx - ax) / len;
        for (let d = (p.every - (run % p.every)) % p.every; d < len; d += p.every) {
          const x = ax + ((bx - ax) * d) / len + nx * 4.2;
          const z = az + ((bz - az) * d) / len + nz * 4.2;
          if (x < sandbox.bounds.x0 - 20 || x > sandbox.bounds.x1 + 20 || z < sandbox.bounds.z0 - 20 || z > sandbox.bounds.z1 + 20) continue;
          const y = gy(x, z);
          const yaw = Math.atan2(bx - ax, bz - az);
          K.box(0.2, 6.4, 0.2, T(P.mud[1]), x, y + 3.2, z, 0, 0, 0.03);
          K.box(0.12, 0.12, 1.5, T(P.mud[1]), x, y + 5.9, z, 0, yaw + Math.PI / 2, 0);
          K.box(0.12, 0.12, 1.1, T(P.mud[1]), x, y + 5.4, z, 0, yaw + Math.PI / 2, 0);
          for (const s of [-0.6, 0.6]) K.box(0.1, 0.16, 0.1, T(P.sky[6]), x + Math.cos(yaw) * s, y + 6.04, z - Math.sin(yaw) * s);
          if (last) {
            const span = Math.hypot(x - last[0], z - last[2]);
            K.box(0.04, 0.04, span, T(P.sky[0]), (x + last[0]) / 2, (y + last[1]) / 2 + 5.75, (z + last[2]) / 2, Math.atan2(last[1] - y, span), Math.atan2(x - last[0], z - last[2]), 0);
          }
          last = [x, y, z];
        }
        run += len;
      }
    },
    // a label standing in the scene: marks something that is not built yet
    note(p) {
      const node = document.createElement('div');
      node.className = 'note';
      node.textContent = p.text;
      document.getElementById('talk').appendChild(node);
      const n = { node, at: p.at, on: p.gone ? !holds(p.gone, state) : !state.flags.crossingClear };
      notes.push(n);
      return { set: (s) => { n.on = s !== 'hide'; } };
    },
  };

  Object.assign(kinds, moreKinds({ app, K, P, gy, own, items, ticks, state, holds, events, notes }));
  Object.assign(kinds, haltKinds({ app, K, P, gy, own, items, ticks, state, holds, events, notes }));
  for (const p of sandbox.props || []) {
    if (!kinds[p.kind]) {
      console.warn('props: unknown kind', p.kind);
      continue;
    }
    const made = kinds[p.kind](p);
    if (p.id && made) items[p.id] = made;
  }
  K.flush();

  const tick = (t) => {
    for (const fn of ticks) fn(t);
    for (const n of notes) {
      const s = app.toScreen(n.at[0], gy(n.at[0], n.at[2]) + n.at[1], n.at[2]);
      n.node.style.display = n.on ? '' : 'none';
      n.node.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -50%)`;
    }
  };
  app.onTick(tick);
  return {
    group,
    items,
    figures,
    dispose() {
      app.ticks.splice(app.ticks.indexOf(tick), 1);
      for (const f of figures) f.dispose();
      for (const n of notes) n.node.remove();
      app.scene.remove(group);
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    },
  };
}
