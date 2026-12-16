// The things that stand at Marvaux Halt and in its signal box: the platform's coping and lamps, the goods shed (opened to
// the camera like the cottage, because the fourth route goes through it), the station building, the signal box on its
// brick base with the steps and balcony, the stop block of sleepers chained across the rails, the water column, the
// marked minefield, the sandbagged lips of the garrison's foxholes, and the inside of the box: the lever frame, the block
// instruments and bell, the train register with the officer's pistol on it, the message pad, the telephone.
// Built like props.js and props-rail.js: static pieces through the batcher, the few that change returned as { set }.
import * as THREE from 'three';

export function haltKinds(ctx) {
  const { app, K, P, gy, own, ticks, state, holds } = ctx;
  const { T, G } = app;
  const brick = () => T(P.fire[0]);
  const brickL = () => T(P.fire[1]);
  const stone = () => T(P.sky[3]);
  const pale = () => T(P.sky[5]);
  const white = () => T(P.sky[6]);
  const dark = () => T(P.sky[0]);
  const slate = () => T(P.sky[1]);
  const wood = () => T(P.mud[3]);
  const woodD = () => T(P.mud[1]);
  const woodL = () => T(P.mud[5]);
  const sand = () => T(P.mud[6]);
  const sandD = () => T(P.mud[4]);
  const green = () => T(P.olive[2]);
  /** Sandbags along a polyline, `courses` high. */
  const bags = (pts, courses = 2) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(-(bz - az), bx - ax);
      const n = Math.max(1, Math.round(len / 0.62));
      for (let c = 0; c < courses; c++) for (let k = 0; k < n; k++) {
        const f = (k + (c % 2 ? 0.5 : 0) + 0.25) / n;
        if (f > 1) continue;
        const x = ax + (bx - ax) * f;
        const z = az + (bz - az) * f;
        K.box(0.6, 0.26, 0.36, c === courses - 1 ? sand() : sandD(), x, gy(x, z) + 0.14 + c * 0.25, z, 0, yaw, 0);
      }
    }
  };
  const arc = (x, z, r, from, to) => {
    const pts = [];
    for (let a = from; a <= to + 0.001; a += 0.42 / r) pts.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
    return pts;
  };
  /** A sash window on a wall face: dark glass, pale frame and bars. alongX: the wall runs along x. */
  const windowAt = (x, y, z, alongX, w = 1.0, h = 1.2) => {
    K.box(alongX ? w : 0.08, h, alongX ? 0.08 : w, dark(), x, y, z);
    K.box(alongX ? w + 0.16 : 0.1, 0.09, alongX ? 0.1 : w + 0.16, white(), x, y + h / 2 + 0.04, z);
    K.box(alongX ? w + 0.16 : 0.12, 0.09, alongX ? 0.12 : w + 0.16, white(), x, y - h / 2 - 0.04, z);
    K.box(alongX ? 0.06 : 0.1, h, alongX ? 0.1 : 0.06, white(), x, y, z);
    K.box(alongX ? w : 0.1, 0.06, alongX ? 0.1 : w, white(), x, y, z);
  };

  return {
    // the platform's edges: a stone coping along the rail side and the back, a white line a pace in from the edge, and
    // the ramp at each end. The platform itself is ground (a terrace in the landscape), so men stand and dig on it.
    platform(p) {
      const { x0, x1, z0, z1 } = p.rect;
      const top = gy((x0 + x1) / 2, (z0 + z1) / 2);
      for (let x = x0 + 0.6; x < x1; x += 1.2) {
        if ((p.pits || []).some(([px]) => Math.abs(px - x) < 1.4)) continue;
        K.box(1.16, 0.16, 0.5, stone(), x, top + 0.03, z1 - 0.2);
        K.box(1.16, 0.7, 0.14, T(P.sky[2]), x, top - 0.36, z1 + 0.06);
        K.box(1.16, 0.04, 0.12, white(), x, top + 0.12, z1 - 0.8);
        K.box(1.16, 0.14, 0.4, stone(), x, top + 0.02, z0 + 0.16);
      }
      // the name board on two posts, and a bench under it
      const nx = p.name ? p.name[0] : (x0 + x1) / 2;
      const nz = z0 + 0.5;
      for (const s of [-1.5, 1.5]) K.box(0.14, 2.3, 0.14, white(), nx + s, top + 1.15, nz);
      K.box(3.4, 0.6, 0.1, white(), nx, top + 2.05, nz);
      K.box(3.0, 0.3, 0.12, dark(), nx, top + 2.05, nz + 0.02);
      K.box(2.0, 0.08, 0.45, woodL(), nx, top + 0.5, nz + 0.5);
      for (const s of [-0.85, 0.85]) K.box(0.08, 0.5, 0.4, dark(), nx + s, top + 0.25, nz + 0.5);
    },
    // a platform lamp: an iron post, a square glass lantern, not lit by day
    lamp(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(0.12, 3.0, 0.12, dark(), x, y + 1.5, z);
      K.box(0.3, 0.1, 0.3, dark(), x, y + 0.06, z);
      K.box(0.4, 0.44, 0.4, pale(), x, y + 3.2, z);
      K.box(0.5, 0.08, 0.5, dark(), x, y + 3.46, z);
      K.box(0.16, 0.16, 0.16, dark(), x, y + 3.58, z);
    },
    // the goods shed: brick, tall, cut open toward the camera. The back wall and the far end stand full height with the
    // roof over them; the near wall is down to a loading sill with its sliding doors run back; both ends have a doorway
    goodsshed(p) {
      const [x, z] = p.at;
      const y = gy(x, z) + 0.02;
      const w = p.w ?? 10;
      const d = p.d ?? 5.6;
      const H = 5.0;
      K.box(w, 0.08, d, T(P.mud[4]), x, y + 0.04, z);
      for (let i = 0; i < 6; i++) K.box(0.05, 0.02, d, woodD(), x - w / 2 + (i + 0.5) * (w / 6), y + 0.09, z);
      // back wall (-z) with brick piers and two high windows
      K.box(w + 0.4, H, 0.4, brick(), x, y + H / 2, z - d / 2);
      for (let i = 0; i <= 4; i++) K.box(0.5, H, 0.5, brickL(), x - w / 2 + (i * w) / 4, y + H / 2, z - d / 2 + 0.06);
      for (const s of [-0.25, 0.25]) windowAt(x + s * w, y + 3.6, z - d / 2 + 0.24, true, 1.2, 0.9);
      // far end (+x): full height, with the doorway onto the platform ramp
      for (const s of [-1, 1]) K.box(0.4, H, d / 2 - 0.9, brick(), x + w / 2, y + H / 2, z + s * (d / 4 + 0.45));
      K.box(0.4, H - 2.6, 1.8, brick(), x + w / 2, y + 2.6 + (H - 2.6) / 2, z);
      K.box(0.46, 0.2, 2.0, stone(), x + w / 2, y + 2.6, z);
      // near end (-x) and near wall (+z): a sill and door posts only
      for (const s of [-1, 1]) K.box(0.4, 0.9, d / 2 - 0.9, brick(), x - w / 2, y + 0.45, z + s * (d / 4 + 0.45));
      for (const s of [-1, 1]) K.box(0.24, 2.6, 0.24, woodD(), x - w / 2, y + 1.3, z + s * 0.95);
      K.box(w * 0.3, 0.9, 0.4, brick(), x - w * 0.35, y + 0.45, z + d / 2);
      K.box(w * 0.3, 0.9, 0.4, brick(), x + w * 0.35, y + 0.45, z + d / 2);
      K.box(w * 0.3, 0.1, 0.46, stone(), x - w * 0.35, y + 0.93, z + d / 2);
      K.box(w * 0.3, 0.1, 0.46, stone(), x + w * 0.35, y + 0.93, z + d / 2);
      // a strip of slate roof over the back wall, the ridge and two trusses showing
      K.box(w + 1.0, 0.16, 2.4, slate(), x, y + H + 0.5, z - d / 2 + 0.9, -0.45, 0, 0);
      K.box(w + 1.0, 0.14, 0.2, dark(), x, y + H + 1.06, z - d / 2 + 2.0);
      for (const s of [-0.3, 0.3]) K.box(0.14, 0.14, d, woodD(), x + s * w, y + H - 0.1, z);
      // what is stored: crates, sacks on a trolley, a weighing machine
      for (const [cx, cz, s] of p.crates || [[-2.6, -1.4, 1.0], [-1.5, -1.5, 0.8], [2.4, 1.0, 1.0], [2.6, -1.6, 0.9]]) {
        K.box(s, s, s, wood(), x + cx, y + s / 2 + 0.08, z + cz, 0, cx, 0);
        K.box(s + 0.04, 0.08, s + 0.04, woodD(), x + cx, y + s * 0.6, z + cz, 0, cx, 0);
      }
      K.box(1.4, 0.12, 0.7, woodD(), x + 0.4, y + 0.4, z - 1.6);
      for (const s of [-0.3, 0.3]) K.box(0.5, 0.34, 0.6, sand(), x + 0.4 + s, y + 0.63, z - 1.6, 0, s, 0);
    },
    // the station building: one storey, rendered, a slate roof with a chimney at each end, a canopy over the platform
    // side on iron brackets, the door and the booking-office window under it, a clock
    station(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const w = p.w ?? 12;
      const d = p.d ?? 5;
      const H = 3.6;
      K.box(w, H, d, pale(), x, y + H / 2, z);
      K.box(w + 0.1, 0.6, d + 0.1, stone(), x, y + 0.3, z);
      for (const s of [-1, 1]) K.box(w + 0.7, 0.18, d * 0.62, slate(), x, y + H + 0.75, z + s * d * 0.27, -s * 0.6, 0, 0);
      K.box(w + 0.7, 0.16, 0.3, dark(), x, y + H + 1.52, z);
      for (const s of [-1, 1]) {
        K.box(0.3, 1.2, d * 0.5, pale(), x + s * (w / 2 - 0.15), y + H + 0.55, z);
        K.box(0.8, 1.5, 0.8, brick(), x + s * (w / 2 - 0.9), y + H + 1.9, z);
        K.box(0.94, 0.12, 0.94, stone(), x + s * (w / 2 - 0.9), y + H + 2.7, z);
      }
      // the platform face (+z): door, two windows, the canopy
      const fz = z + d / 2 + 0.04;
      K.box(1.1, 2.2, 0.1, green(), x - 1.2, y + 1.1, fz);
      K.box(1.3, 0.14, 0.14, white(), x - 1.2, y + 2.26, fz);
      windowAt(x + 1.6, y + 1.7, fz, true, 1.2, 1.3);
      windowAt(x + 4.2, y + 1.7, fz, true, 1.0, 1.3);
      windowAt(x - 4.2, y + 1.7, fz, true, 1.0, 1.3);
      K.box(w - 0.6, 0.12, 1.9, slate(), x, y + H - 0.5, z + d / 2 + 0.9, 0.12, 0, 0);
      K.box(w - 0.6, 0.3, 0.06, white(), x, y + H - 0.76, z + d / 2 + 1.82);
      for (let i = 0; i <= 3; i++) K.box(0.1, 0.1, 1.9, dark(), x - w / 2 + 0.8 + (i * (w - 1.6)) / 3, y + H - 0.95, z + d / 2 + 0.9, 0.5, 0, 0);
      K.geo(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10).rotateX(Math.PI / 2), white(), x - 2.8, y + 2.7, fz + 0.04);
      K.box(0.04, 0.24, 0.03, dark(), x - 2.8, y + 2.76, fz + 0.1, 0, 0, 0.6);
      // the end the squad comes from (-x): a window and a poster board
      windowAt(x - w / 2 - 0.04, y + 1.7, z + 0.6, false, 1.0, 1.3);
      K.box(0.06, 1.0, 0.8, T(P.mud[6]), x - w / 2 - 0.05, y + 1.5, z - 1.2);
    },
    // THE SIGNAL BOX: a brick base with the locking room door, the timber cabin on top with windows all round and a
    // slate roof, a balcony along the front, and the outside steps up its east end to the door. The objective is the top
    // of those steps. set('taken'): the cabin door stands open
    signalbox(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const w = p.w ?? 5.0;
      const d = p.d ?? 3.6;
      const B = 2.7;
      const C = 2.5;
      K.box(w, B, d, brick(), x, y + B / 2, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(0.4, B, 0.4, brickL(), x + sx * (w / 2 - 0.1), y + B / 2, z + sz * (d / 2 - 0.1));
      K.box(0.8, 1.7, 0.08, woodD(), x + 0.8, y + 0.85, z + d / 2 + 0.03);
      windowAt(x - 1.0, y + 1.5, z + d / 2 + 0.04, true, 0.9, 0.7);
      K.box(w + 0.3, 0.16, d + 0.3, stone(), x, y + B + 0.08, z);
      // the cabin: boarded to the sill, glass above it all round, corner posts
      K.box(w + 0.1, 0.9, d + 0.1, T(P.mud[6]), x, y + B + 0.6, z);
      K.box(w, C - 0.9, d, dark(), x, y + B + 1.05 + (C - 0.9) / 2, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(0.16, C, 0.16, white(), x + sx * (w / 2 + 0.02), y + B + 0.15 + C / 2, z + sz * (d / 2 + 0.02));
      for (let i = 1; i < 6; i++) for (const sz of [-1, 1]) K.box(0.07, C - 0.9, 0.06, white(), x - w / 2 + (i * w) / 6, y + B + 1.05 + (C - 0.9) / 2, z + sz * (d / 2 + 0.03));
      for (let i = 1; i < 4; i++) for (const sx of [-1, 1]) K.box(0.06, C - 0.9, 0.07, white(), x + sx * (w / 2 + 0.03), y + B + 1.05 + (C - 0.9) / 2, z - d / 2 + (i * d) / 4);
      for (const sz of [-1, 1]) K.box(w + 0.2, 0.08, 0.08, white(), x, y + B + 1.9, z + sz * (d / 2 + 0.04));
      for (const s of [-1, 1]) K.box(w + 0.9, 0.16, d * 0.66, slate(), x, y + B + C + 0.62, z + s * d * 0.29, -s * 0.5, 0, 0);
      K.box(w + 0.9, 0.14, 0.26, dark(), x, y + B + C + 1.2, z);
      K.geo(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 6), dark(), x + w / 2 - 0.8, y + B + C + 1.5, z - 0.5);
      // the name board on the front, under the sill
      K.box(2.6, 0.4, 0.06, white(), x, y + B + 0.62, z + d / 2 + 0.1);
      K.box(2.2, 0.16, 0.07, dark(), x, y + B + 0.62, z + d / 2 + 0.12);
      // the balcony along the front (+z), on brackets, with a rail
      K.box(w + 0.4, 0.1, 0.9, woodD(), x, y + B + 0.12, z + d / 2 + 0.5);
      for (let i = 0; i <= 4; i++) {
        K.box(0.07, 0.9, 0.07, white(), x - w / 2 + (i * w) / 4, y + B + 0.6, z + d / 2 + 0.92);
        K.box(0.1, 0.1, 0.9, dark(), x - w / 2 + 0.1 + (i * (w - 0.2)) / 4, y + B - 0.2, z + d / 2 + 0.45, 0.6, 0, 0);
      }
      K.box(w + 0.4, 0.07, 0.07, white(), x, y + B + 1.05, z + d / 2 + 0.92);
      // the steps up the east end (-x), climbing toward the front, a landing at the door, a handrail
      const steps = 9;
      for (let i = 0; i < steps; i++) {
        const f = (i + 0.5) / steps;
        K.box(1.0, 0.1, 0.36, woodL(), x - w / 2 - 0.62, y + f * (B + 0.1), z - d / 2 - 0.4 + f * (d * 0.8));
      }
      K.box(1.1, 0.1, 1.2, woodD(), x - w / 2 - 0.62, y + B + 0.12, z + d / 2 - 0.3);
      for (const f of [0, 0.5, 1]) K.box(0.07, 0.95 + f * 0.01, 0.07, white(), x - w / 2 - 1.14, y + f * (B + 0.1) + 0.5, z - d / 2 - 0.4 + f * (d * 0.8));
      K.box(0.07, 0.07, Math.hypot(d * 0.8, B) + 0.2, white(), x - w / 2 - 1.14, y + B / 2 + 1.0, z - d / 2 - 0.4 + d * 0.4, Math.atan2(B, d * 0.8), 0, 0);
      for (const s of [-1, 1]) K.box(0.12, B + 0.1, 0.12, woodD(), x - w / 2 - 0.62 + s * 0.44, y + (B + 0.1) / 2, z + d / 2 - 0.3);
      const door = own(new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.9, 0.8), T(P.olive[2])));
      const put = (open) => {
        door.position.set(x - w / 2 - 0.06 - (open ? 0.36 : 0), y + B + 1.1, z + d / 2 - 0.5 + (open ? 0.38 : 0));
        door.rotation.y = open ? 1.2 : 0;
      };
      put(!!state.flags.haltTaken);
      return { set: (s) => put(s === 'taken') };
    },
    // the stop block: sleepers chained across both rails, where a train would have to stop
    stopblock(p) {
      const [x, z] = p.at;
      const y = gy(x, z) + 0.3;
      for (const [dx, dy, yaw] of [[0, 0.12, 0.05], [0.42, 0.14, -0.06], [0.2, 0.42, 0.02], [-0.3, 0.4, 0.3]]) K.box(0.3, 0.26, 2.9, woodD(), x + dx, y + dy, z, 0, yaw, 0);
      for (const s of [-0.75, 0.75]) {
        K.box(0.9, 0.06, 0.08, T(P.sky[2]), x + 0.1, y + 0.6, z + s, 0, 0.2, 0.25);
        K.box(0.14, 0.14, 0.14, T(P.sky[2]), x - 0.35, y + 0.1, z + s);
      }
      K.box(0.5, 0.4, 0.04, T(P.fire[1]), x - 0.2, y + 0.9, z, 0, Math.PI / 2, 0);
      K.box(0.06, 0.9, 0.06, woodD(), x - 0.2, y + 0.45, z);
    },
    // a water column: the iron standpipe with its swinging arm and leather bag, a brazier at its foot
    watercolumn(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.geo(new THREE.CylinderGeometry(0.2, 0.26, 3.6, 8), slate(), x, y + 1.8, z);
      K.geo(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8), dark(), x, y + 3.7, z);
      K.box(0.16, 0.16, 2.2, slate(), x, y + 3.5, z - 1.1);
      K.box(0.24, 1.4, 0.24, T(P.mud[2]), x, y + 2.8, z - 2.1);
      K.geo(new THREE.CylinderGeometry(0.26, 0.2, 0.5, 6), dark(), x + 0.7, y + 0.5, z + 0.3);
      for (const a of [0, 2.1, 4.2]) K.box(0.05, 0.3, 0.05, dark(), x + 0.7 + Math.cos(a) * 0.2, y + 0.15, z + 0.3 + Math.sin(a) * 0.2);
    },
    // THE MINED VERGE. Unmarked it is only rough grass with a strand of wire. Marked (p.marked holds: the boy from the
    // hut told them) it is hatched: stakes with pale tape between them and warning boards
    minefield(p) {
      const { x0, x1, z0, z1 } = p.rect;
      const marks = [];
      const add = (m) => {
        m.castShadow = true;
        marks.push(own(m));
        return m;
      };
      const stake = (x, z) => add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.07), woodL())).position.set(x, gy(x, z) + 0.4, z);
      const tape = (ax, az, bx, bz) => {
        const len = Math.hypot(bx - ax, bz - az);
        const m = add(new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.03), G(P.sky[6], 0.9)));
        m.position.set((ax + bx) / 2, (gy(ax, az) + gy(bx, bz)) / 2 + 0.66, (az + bz) / 2);
        m.rotation.y = Math.atan2(-(bz - az), bx - ax);
        m.castShadow = false;
      };
      const edge = [];
      for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 8) edge.push([x, z0], [x, z1]);
      for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 3) edge.push([x0, z], [x1, z]);
      for (const [x, z] of edge) stake(x, z);
      for (let i = 0; i < 8; i++) {
        const a = x0 + (i * (x1 - x0)) / 8;
        const b = a + (x1 - x0) / 8;
        tape(a, z0, b, z0);
        tape(a, z1, b, z1);
        // the hatching: a diagonal across each bay
        tape(a, z0, b, z1);
      }
      for (const [x, z] of [[x0 + 2, z0 - 0.2], [(x0 + x1) / 2, z0 - 0.2], [x1 - 2, z0 - 0.2]]) {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.06), woodD())).position.set(x, gy(x, z) + 0.6, z);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.04), T(P.fire[2]))).position.set(x, gy(x, z) + 1.2, z + 0.03);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.05), dark())).position.set(x, gy(x, z) + 1.2, z + 0.05);
      }
      ticks.push(() => {
        const on = holds(p.marked, state);
        for (const m of marks) m.visible = on;
      });
    },
    // the lip of a foxhole: a crescent of sandbags on the side its owner faces (p.faces, radians; default the coast, +x)
    foxlip(p) {
      const [x, z] = p.at;
      const a = p.faces ?? 0;
      bags(arc(x, z, p.r ?? 1.5, a - 1.25, a + 1.25), p.courses ?? 2);
      // a folded blanket on the lip of the hole a man has left (branch D, the door)
      if (p.blanket) {
        const m = own(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.36), T(P.sky[2])));
        m.position.set(x - Math.cos(a) * 1.3, gy(x - Math.cos(a) * 1.3, z - Math.sin(a) * 1.3) + 0.1, z - Math.sin(a) * 1.3);
        ticks.push(() => {
          m.visible = holds(p.blanket, state);
        });
      }
    },
    // INSIDE THE SIGNAL BOX, opened to the camera: the lever frame under the long window over the line, the block shelf
    // with its instruments and the bell, the desk with the train register (the officer's pistol laid on it) and his
    // message pad, the telephone on the wall, the stove, a stool, a clock
    boxinterior(p) {
      const [x, z] = p.at;
      const y = gy(x, z) + 0.02;
      const w = p.w ?? 9;
      const d = p.d ?? 5;
      const H = 2.5;
      // floor boards
      K.box(w, 0.1, d, T(P.mud[4]), x, y + 0.05, z);
      for (let i = 1; i < 10; i++) K.box(0.04, 0.02, d, woodD(), x - w / 2 + (i * w) / 10, y + 0.11, z);
      // far wall (-z): boarded to the sill, then the long window over the line: sky above, the rails and the platform edge below
      K.box(w + 0.3, 0.95, 0.2, T(P.mud[6]), x, y + 0.48, z - d / 2);
      K.box(w, H - 0.95, 0.1, T(P.sky[5]), x, y + 0.95 + (H - 0.95) / 2, z - d / 2 - 0.04);
      K.box(w, 0.34, 0.12, T(P.sky[3]), x, y + 1.14, z - d / 2 - 0.02);
      K.box(w, 0.05, 0.13, dark(), x, y + 1.2, z - d / 2 - 0.01);
      K.box(w, 0.05, 0.13, dark(), x, y + 1.08, z - d / 2 - 0.01);
      K.box(w, 0.16, 0.13, green(), x, y + 1.4, z - d / 2 - 0.02);
      for (let i = 0; i <= 8; i++) K.box(0.08, H - 0.95, 0.14, white(), x - w / 2 + (i * w) / 8, y + 0.95 + (H - 0.95) / 2, z - d / 2 + 0.02);
      K.box(w + 0.3, 0.1, 0.24, white(), x, y + 0.98, z - d / 2 + 0.02);
      K.box(w + 0.3, 0.12, 0.24, white(), x, y + H, z - d / 2 + 0.02);
      // far end wall (-x): boarded, with the clock, the telephone and the notice board
      K.box(0.2, H, d, T(P.mud[6]), x - w / 2, y + H / 2, z);
      for (let i = 1; i < 7; i++) K.box(0.03, H, 0.05, T(P.mud[5]), x - w / 2 + 0.11, y + H / 2, z - d / 2 + (i * d) / 7);
      K.geo(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10).rotateZ(Math.PI / 2), white(), x - w / 2 + 0.16, y + 2.0, z - 0.9);
      K.box(0.03, 0.2, 0.03, dark(), x - w / 2 + 0.21, y + 2.04, z - 0.9, 0.5, 0, 0);
      K.box(0.16, 0.5, 0.3, woodD(), x - w / 2 + 0.2, y + 1.5, z + 0.3);
      K.box(0.1, 0.14, 0.1, dark(), x - w / 2 + 0.3, y + 1.62, z + 0.3);
      K.box(0.05, 0.3, 0.05, dark(), x - w / 2 + 0.3, y + 1.4, z + 0.5, 0.2, 0, 0);
      K.box(0.05, 0.8, 0.9, T(P.mud[6]), x - w / 2 + 0.14, y + 1.5, z + 1.5);
      for (let i = 0; i < 3; i++) K.box(0.02, 0.22, 0.22, white(), x - w / 2 + 0.17, y + 1.6 - (i % 2) * 0.26, z + 1.2 + i * 0.3);
      // near walls: to the sill; the door at the near end (+x), open
      K.box(w + 0.3, 0.8, 0.2, T(P.mud[6]), x, y + 0.4, z + d / 2);
      K.box(0.2, 0.8, d - 1.4, T(P.mud[6]), x + w / 2, y + 0.4, z - 0.7);
      for (const s of [0, 1.0]) K.box(0.12, 2.0, 0.12, white(), x + w / 2, y + 1.0, z + d / 2 - 0.2 - s);
      // the lever frame: twelve levers in a row along the window, coloured by what they work, two pulled over
      const fz = z - d / 2 + 0.75;
      K.box(6.2, 0.16, 0.6, dark(), x - 0.6, y + 0.16, fz);
      const colours = [P.fire[1], P.fire[1], P.fire[3], P.sky[0], P.sky[0], P.sky[3], P.sky[3], P.sky[6], P.fire[1], P.fire[1], P.fire[3], P.sky[0]];
      colours.forEach((hex, i) => {
        const lx = x - 3.4 + i * 0.5;
        const over = i === 2 || i === 7;
        K.box(0.07, 1.25, 0.07, T(hex), lx, y + 0.78, fz + (over ? 0.28 : -0.05), over ? 0.42 : -0.08, 0, 0);
        K.box(0.1, 0.2, 0.1, T(P.sky[5]), lx, y + 1.38, fz + (over ? 0.55 : -0.1));
        K.box(0.2, 0.05, 0.03, white(), lx, y + 0.3, fz + 0.31);
      });
      // the block shelf over the frame: two block instruments, the bell on its bracket, the diagram of the layout
      K.box(4.2, 0.07, 0.36, woodD(), x - 0.6, y + 1.72, z - d / 2 + 0.3);
      for (const s of [-1.3, 0.2]) {
        K.box(0.5, 0.56, 0.3, wood(), x - 0.6 + s, y + 2.04, z - d / 2 + 0.3);
        K.geo(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 10).rotateX(Math.PI / 2), white(), x - 0.6 + s, y + 2.1, z - d / 2 + 0.46);
        K.box(0.03, 0.14, 0.02, T(P.fire[1]), x - 0.6 + s, y + 2.12, z - d / 2 + 0.49, 0, 0, s);
      }
      K.geo(new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), G(P.fire[3], 0.9), x + 1.2, y + 1.98, z - d / 2 + 0.34);
      K.box(0.05, 0.05, 0.3, dark(), x + 1.2, y + 2.14, z - d / 2 + 0.24);
      K.box(2.2, 0.5, 0.04, white(), x - 0.6, y + 2.42, z + 0.2 - d / 2);
      K.box(2.0, 0.04, 0.05, dark(), x - 0.6, y + 2.42, z + 0.22 - d / 2);
      K.box(0.7, 0.04, 0.05, dark(), x - 0.2, y + 2.32, z + 0.22 - d / 2, 0, 0, 0.3);
      // the desk at the near end with the train register open on it, the pistol laid square on the page, the message pad
      const dx = x + 2.9;
      const dz = z + 0.9;
      K.box(1.5, 0.08, 0.8, wood(), dx, y + 0.86, dz);
      for (const [lx, lz] of [[-0.66, -0.32], [0.66, -0.32], [-0.66, 0.32], [0.66, 0.32]]) K.box(0.08, 0.84, 0.08, woodD(), dx + lx, y + 0.43, dz + lz);
      K.box(0.7, 0.04, 0.5, white(), dx - 0.3, y + 0.92, dz);
      for (let i = 0; i < 4; i++) K.box(0.6, 0.01, 0.02, T(P.sky[3]), dx - 0.3, y + 0.945, dz - 0.16 + i * 0.1);
      K.box(0.26, 0.05, 0.12, dark(), dx - 0.3, y + 0.97, dz, 0, 0.02, 0);
      K.box(0.1, 0.05, 0.14, dark(), dx - 0.36, y + 0.97, dz + 0.1);
      K.box(0.3, 0.05, 0.4, T(P.mud[6]), dx + 0.4, y + 0.93, dz + 0.05, 0, 0.2, 0);
      K.box(0.26, 0.01, 0.34, white(), dx + 0.4, y + 0.96, dz + 0.05, 0, 0.2, 0);
      K.box(0.4, 0.06, 0.4, woodD(), dx + 0.1, y + 0.5, dz + 0.9);
      for (const a of [0, 1.57, 3.14, 4.71]) K.box(0.05, 0.5, 0.05, woodD(), dx + 0.1 + Math.cos(a) * 0.15, y + 0.25, dz + 0.9 + Math.sin(a) * 0.15);
      // the stove in the far corner, its pipe up through the roof, a kettle on it, the coal scuttle
      K.geo(new THREE.CylinderGeometry(0.28, 0.32, 0.8, 8), dark(), x - w / 2 + 0.7, y + 0.5, z + d / 2 - 0.8);
      K.box(0.2, 0.14, 0.05, G(P.fire[2], 1.3), x - w / 2 + 0.7, y + 0.4, z + d / 2 - 0.47);
      K.geo(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 6), dark(), x - w / 2 + 0.7, y + 1.9, z + d / 2 - 0.8);
      K.geo(new THREE.CylinderGeometry(0.13, 0.15, 0.18, 7), slate(), x - w / 2 + 0.7, y + 0.99, z + d / 2 - 0.8);
      K.box(0.3, 0.3, 0.3, dark(), x - w / 2 + 1.3, y + 0.2, z + d / 2 - 0.6, 0, 0.4, 0);
      // a strip of roof over the far wall
      K.box(w + 0.8, 0.12, 1.5, slate(), x, y + H + 0.32, z - d / 2 + 0.5, -0.4, 0, 0);
    },
  };
}
