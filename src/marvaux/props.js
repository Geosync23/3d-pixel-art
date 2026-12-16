// The things standing in a sandbox that are not ground: grey-box placeholders, readable but plain.
// A sandbox lists them as data ({ kind, at: [x, z], ... }); each kind is built here. Static pieces are merged per material
// through the kit's batcher; the few that change state (the container, the wire, figures, the fight note) are their own
// objects with a set(state) method, reachable as props.items[id].
import * as THREE from 'three';
import { batcher, STANCES } from '../proto/kit.js';
import { holds } from './script/index.js';

// sitting at a table: thighs level, shins down (added under a new name; nothing else in the kit uses it)
STANCES.sit ??= { tL: -1.5, kL: 1.5, tR: -1.5, kR: 1.5, spine: 0.08 };

export function buildProps(app, sandbox, ground, P, squad, state) {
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
    // one room, drawn cut away: the walls stand a metre high so the room is seen from any side
    cottage(p) {
      const [x, z] = p.at;
      const y = gy(x, z) + 0.02;
      const w = p.w;
      const d = p.d;
      const wall = T(P.sky[5]);
      const cap = T(P.sky[3]);
      K.box(w, 0.1, d, T(P.mud[3]), x, y + 0.05, z);
      const run = (cx, cz, len, alongX) => {
        K.box(alongX ? len : 0.34, 1.0, alongX ? 0.34 : len, wall, cx, y + 0.5, cz);
        K.box(alongX ? len : 0.4, 0.08, alongX ? 0.4 : len, cap, cx, y + 1.04, cz);
      };
      run(x, z - d / 2, w, true);
      run(x - w / 2, z, d, false);
      run(x + w / 2, z, d, false);
      // the door is the gap in the wall facing the road
      run(x - w / 4 - 0.45, z + d / 2, w / 2 - 0.9, true);
      run(x + w / 4 + 0.45, z + d / 2, w / 2 - 0.9, true);
      // chimney breast and stove, with smoke; table, two chairs, the clock, and the railway telephone on the wall
      K.box(1.2, 2.6, 0.6, T(P.sky[4]), x + 2.4, y + 1.3, z - d / 2 + 0.3);
      K.box(0.7, 0.7, 0.5, T(P.sky[0]), x + 2.4, y + 0.4, z - d / 2 + 0.8);
      K.box(0.3, 0.2, 0.2, G(P.fire[2], 1.3), x + 2.4, y + 0.36, z - d / 2 + 1.06);
      K.box(1.5, 0.08, 0.9, T(P.mud[2]), x - 1.75, y + 0.78, z - 1.15);
      for (const [lx, lz] of [[-0.65, -0.35], [0.65, -0.35], [-0.65, 0.35], [0.65, 0.35]]) K.box(0.08, 0.76, 0.08, T(P.mud[1]), x - 1.75 + lx, y + 0.4, z - 1.15 + lz);
      K.box(0.12, 0.04, 0.3, G(P.fire[3], 1.0), x - 1.5, y + 0.84, z - 1.15);
      K.box(0.2, 0.16, 0.2, T(P.sky[6]), x - 2.1, y + 0.9, z - 1.0);
      K.box(0.5, 0.5, 0.08, T(P.sky[6]), x - 0.2, y + 1.5, z - d / 2 + 0.24);
      K.box(0.3, 0.44, 0.18, T(P.sky[0]), x + w / 2 - 0.3, y + 1.3, z + 0.6);
      K.box(0.1, 0.1, 0.1, G(P.fire[1], 1.2), x + w / 2 - 0.44, y + 1.42, z + 0.6);
      const smoke = [];
      for (let i = 0; i < 4; i++) smoke.push(own(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), T(P.sky[5]))));
      ticks.push((t) => {
        smoke.forEach((m, i) => {
          const life = ((Math.floor(t * 3) + i * 5) % 20) / 20;
          m.position.set(x + 2.4 + life * 1.4, y + 2.9 + life * 3.2, z - d / 2 + 0.3);
          m.scale.setScalar(0.5 + life * 0.7);
          m.castShadow = false;
        });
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
      if (p.seated) ch.stance = 'sit';
      figures.push(ch);
      const down = () => {
        ch.model.root.rotation.x = -Math.PI / 2;
        ch.groundY = (x, z) => gy(x, z) + 0.25;
      };
      if (p.who === 'sentry' && state.flags.crossingClear) down();
      const fig = { ch, hidden: p.hidden || null, set: (s) => { if (s === 'down') down(); } };
      ticks.push(() => { ch.root.visible = !fig.hidden || !holds(fig.hidden, state); });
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
      const n = { node, at: p.at, on: !state.flags.crossingClear };
      notes.push(n);
      return { set: (s) => { n.on = s !== 'hide'; } };
    },
  };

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
      for (const f of figures) {
        app.ticks.splice(app.ticks.indexOf(f.update), 1);
        app.scene.remove(f.root);
      }
      for (const n of notes) n.node.remove();
      app.scene.remove(group);
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    },
  };
}
