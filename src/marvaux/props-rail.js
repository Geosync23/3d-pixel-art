// More things that stand in a sandbox: the railway (wagons, the culvert, the points, the signal, the water tower, the
// coal stage, the platelayers' hut), the enemy's works (the picket's gun, the flak pit, its trailer, tent and searchlight)
// and the farm (house, barn with its loft, lorries, manure heap). Built the same way as props.js: static pieces merged
// through the batcher, the few that change state returned as { set(state) } or { play(done) }.
//
// The locomotive is a PLACEHOLDER: three plain boxes that run down the line when `play` is called. The real engine is the
// train model of the finale (docs/WW2_CAMPAIGN.md section 7) and replaces this kind without touching the sandbox data.
import * as THREE from 'three';

export function moreKinds(ctx) {
  const { app, K, P, gy, own, items, ticks, state, holds, events, notes } = ctx;
  const { T, G } = app;
  const wood = () => T(P.mud[3]);
  const woodD = () => T(P.mud[1]);
  const woodL = () => T(P.mud[5]);
  const iron = () => T(P.sky[0]);
  const steel = () => T(P.sky[2]);
  const brick = () => T(P.fire[0]);
  const stone = () => T(P.sky[3]);
  const pale = () => T(P.sky[5]);
  const field = () => T(P.sky[2]); // field grey
  const sand = () => T(P.mud[6]);
  const sandD = () => T(P.mud[4]);
  /** A local frame: f(lx, lz) -> [x, z] for a thing standing at (x, z) turned by yaw. */
  const frame = (x, z, yaw = 0) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  };
  /** A wall of sandbags along a polyline: two courses, staggered, the top course a little paler. */
  const bags = (pts, o = {}) => {
    const courses = o.courses ?? 2;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(-(bz - az), bx - ax);
      const n = Math.max(1, Math.round(len / 0.62));
      for (let c = 0; c < courses; c++) {
        for (let k = 0; k < n; k++) {
          const f = (k + (c % 2 ? 0.5 : 0) + 0.25) / n;
          if (f > 1) continue;
          const x = ax + (bx - ax) * f;
          const z = az + (bz - az) * f;
          K.box(0.6, 0.26, 0.36, c === courses - 1 ? sand() : sandD(), x, gy(x, z) + 0.14 + c * 0.25, z, 0, yaw, 0);
        }
      }
    }
  };
  const ring = (x, z, r, from = 0, to = Math.PI * 2, step = 0.42) => {
    const pts = [];
    for (let a = from; a <= to + 0.001; a += step / r) pts.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
    return pts;
  };
  const smokeOf = (x, y, z, o = {}) => {
    const puffs = [];
    for (let i = 0; i < (o.n ?? 3); i++) puffs.push(own(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), T(o.hex ?? P.sky[5]))));
    puffs.forEach((m) => { m.castShadow = false; });
    ticks.push((t) => {
      const on = !o.until || !holds(o.until, state);
      puffs.forEach((m, i) => {
        const life = ((Math.floor(t * 3) + i * 7) % 20) / 20;
        m.visible = on;
        m.position.set(x + life * (o.drift ?? 1.2), y + life * (o.rise ?? 2.6), z);
        m.scale.setScalar(0.5 + life * 0.7);
      });
    });
  };

  return {
    // an open goods wagon on its rails. chalk: the word chalked on its side (drawn as pale strokes); coal: a load
    wagon(p) {
      const [x, z] = p.at;
      const yaw = p.yaw || 0;
      const f = frame(x, z, yaw);
      const y = gy(x, z) + (p.up ?? 0.32);
      const L = p.len ?? 5.2;
      K.box(L, 0.22, 2.1, woodD(), x, y + 0.72, z, 0, yaw, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const [wx, wz] = f(sx * L * 0.3, sz * 0.82);
        K.geo(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 10).rotateX(Math.PI / 2), iron(), wx, y + 0.46, wz, 0, yaw, 0);
      }
      for (const sx of [-1, 1]) {
        const [bx, bz] = f(sx * (L / 2 + 0.22), 0);
        K.box(0.36, 0.2, 1.7, iron(), bx, y + 0.74, bz, 0, yaw, 0);
        const [ex, ez] = f(sx * (L / 2 - 0.05), 0);
        K.box(0.12, 1.0, 2.1, wood(), ex, y + 1.3, ez, 0, yaw, 0);
      }
      // plank sides: three boards a side with a gap that reads, and iron straps
      for (const sz of [-1, 1]) {
        for (let b = 0; b < 3; b++) {
          const [sx2, sz2] = f(0, sz * 1.02);
          K.box(L - 0.1, 0.28, 0.09, b === 1 ? woodL() : wood(), sx2, y + 0.98 + b * 0.31, sz2, 0, yaw, 0);
        }
        for (const k of [-0.36, 0, 0.36]) {
          const [tx, tz] = f(k * L, sz * 1.08);
          K.box(0.1, 1.0, 0.05, iron(), tx, y + 1.3, tz, 0, yaw, 0);
        }
      }
      if (p.chalk) {
        // "Hold", chalked by hand on the near side: a few pale strokes, and the date under it
        const side = p.chalkSide ?? 1;
        const strokes = [[-0.9, 1.5, 0.08, 0.36], [-0.72, 1.5, 0.3, 0.07], [-0.55, 1.5, 0.08, 0.36], [-0.25, 1.5, 0.26, 0.3], [0.15, 1.5, 0.08, 0.4], [0.5, 1.46, 0.24, 0.3], [0.62, 1.56, 0.07, 0.5], [-0.3, 1.08, 0.7, 0.06]];
        for (const [lx, ly, w, h] of strokes) {
          const [cx, cz] = f(lx, side * 1.09);
          K.box(w, h, 0.03, G(P.sky[6], 0.85), cx, y + ly, cz, 0, yaw, 0);
        }
      }
      if (p.coal) K.box(L - 0.6, 0.5, 1.7, T(P.sky[0]), x, y + 1.2, z, 0, yaw, 0);
    },
    // a buffer stop at the end of a spur
    buffer(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const yaw = p.yaw || 0;
      const f = frame(x, z, yaw);
      for (const s of [-0.75, 0.75]) {
        const [bx, bz] = f(0, s);
        K.box(0.2, 1.3, 0.2, woodD(), bx, y + 0.75, bz, 0, yaw, 0.3);
      }
      K.box(0.26, 0.3, 2.0, T(P.fire[1]), x, y + 1.2, z, 0, yaw, 0);
    },
    // a brick culvert under the line: an arch face each side of the embankment and a dark mouth a man can crawl through
    culvert(p) {
      const [x, z] = p.at;
      const half = p.half ?? 3.6;
      for (const s of [-1, 1]) {
        const fz = z + s * half;
        const y = gy(x, fz + s * 1.2);
        K.box(3.4, 1.9, 0.4, brick(), x, y + 0.95, fz);
        K.box(3.7, 0.2, 0.52, stone(), x, y + 1.95, fz);
        K.box(1.5, 1.2, 0.46, iron(), x, y + 0.6, fz + s * 0.02);
        K.geo(new THREE.CylinderGeometry(0.75, 0.75, 0.46, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), iron(), x, y + 1.2, fz + s * 0.02);
        // wing walls
        for (const wx of [-1, 1]) K.box(0.36, 1.2, 1.5, brick(), x + wx * 1.9, y + 0.6, fz + s * 0.7, 0, wx * s * 0.5, 0);
      }
    },
    // the picket's machine gun: a horseshoe of sandbags on the shoulder of the bank, the gun on its tripod, two mugs
    mgnest(p) {
      const [x, z] = p.at;
      const yaw = p.yaw || 0;
      const y = gy(x, z);
      bags(ring(x, z, 1.5, yaw - 2.2, yaw + 2.2), { courses: 3 });
      const f = frame(x, z, -yaw + Math.PI / 2);
      const [gx, gz] = f(0, 0.9);
      K.box(0.1, 0.1, 1.3, iron(), gx, y + 0.86, gz, 0, -yaw + Math.PI / 2, 0);
      K.box(0.16, 0.2, 0.5, steel(), x, y + 0.82, z, 0, -yaw + Math.PI / 2, 0);
      for (const a of [0, 2.1, 4.2]) K.box(0.06, 0.8, 0.06, iron(), x + Math.cos(a) * 0.3, y + 0.4, z + Math.sin(a) * 0.3, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      K.box(0.4, 0.26, 0.26, T(P.olive[1]), x - 0.6, y + 0.14, z + 0.3, 0, 0.4, 0);
      for (const s of [0, 0.22]) K.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.11, 6), pale(), x + 0.7 + s, y + 0.07, z - 0.5);
    },
    // PLACEHOLDER locomotive and tender: plain boxes that run the length of the line when play() is called
    engine(p) {
      const g = new THREE.Group();
      own(g);
      const mk = (w, h, d, hex, lx, ly) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), T(hex));
        m.position.set(lx, ly, 0);
        m.castShadow = true;
        g.add(m);
        return m;
      };
      // running tender-first: the tender leads, then the cab, then the boiler
      mk(5.2, 2.2, 2.5, P.sky[1], 4.4, 1.9);
      mk(2.2, 3.0, 2.6, P.sky[0], 0.4, 2.3);
      mk(5.6, 2.0, 2.1, P.sky[1], -3.6, 1.9);
      mk(0.5, 1.0, 0.5, P.sky[0], -5.4, 3.3);
      for (const lx of [-5, -3.4, -1.8, 3, 4.6, 6.2]) for (const s of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.16, 10).rotateX(Math.PI / 2), T(P.sky[0]));
        w.position.set(lx, 0.7, s * 0.9);
        g.add(w);
      }
      g.visible = false;
      const line = p.line;
      const total = line.reduce((n, q, i) => (i ? n + Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]) : 0), 0);
      const at = (d) => {
        let run = 0;
        for (let i = 1; i < line.length; i++) {
          const len = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
          if (d <= run + len || i === line.length - 1) {
            const k = (d - run) / len;
            return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k, Math.atan2(-(line[i][1] - line[i - 1][1]), line[i][0] - line[i - 1][0])];
          }
          run += len;
        }
        return [0, 0, 0];
      };
      const label = { node: document.createElement('div'), at: [0, 4.6, 0], on: false };
      label.node.className = 'note';
      label.node.textContent = 'PLACEHOLDER ENGINE';
      document.getElementById('talk').appendChild(label.node);
      notes.push(label);
      let run = null;
      ticks.push((t) => {
        if (!run) return;
        if (run.t0 === null) run.t0 = t;
        const k = (t - run.t0) / run.seconds;
        const [x, z, yaw] = at(k * total);
        g.position.set(x, gy(x, z) + 0.15, z);
        g.rotation.y = yaw;
        label.at[0] = x;
        label.at[2] = z;
        if (k >= 1) {
          g.visible = false;
          label.on = false;
          const done = run.done;
          run = null;
          events.emit('engine:gone');
          if (done) done();
        }
      });
      return {
        /** Run the length of the line in `seconds` (the script gives eight), then call done. */
        play(done, a = {}) {
          g.visible = true;
          label.on = true;
          run = { t0: null, seconds: a.seconds ?? 8, done };
          events.emit('engine:pass', { seconds: run.seconds });
        },
        /** set('pass'): the same, without anything waiting on it (the talk goes on over it). */
        set(st) {
          if (st === 'pass') this.play(null);
        },
      };
    },
    // the flak gun's fire seen from the line: pale streaks climbing the southern sky until the gun is silenced
    tracer(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const shots = [];
      for (let i = 0; i < 5; i++) {
        const m = own(new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.4, 0.18), G(P.fire[3], 1.2)));
        m.castShadow = false;
        shots.push(m);
      }
      ticks.push((t) => {
        const on = !state.flags.flakSilent && Math.floor(t / 2.4) % 2 === 0;
        shots.forEach((m, i) => {
          const life = (t * 0.9 + i * 0.2) % 1;
          m.visible = on;
          m.position.set(x + life * 5 + i * 0.3, y + 4 + life * 30, z - life * 4);
          m.rotation.z = -0.16;
        });
      });
    },
    // the outer points: switch blades, the rodding, and a two-lever ground frame on a timber stage beside them
    points(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(4.6, 0.07, 0.09, steel(), x + 1.6, y + 0.34, z + 0.5, 0, -0.1, 0);
      K.box(4.6, 0.07, 0.09, steel(), x + 1.6, y + 0.34, z - 0.42, 0, -0.07, 0);
      K.box(0.1, 0.06, 3.4, iron(), x - 0.4, y + 0.2, z + 1.9);
      const fx = x - 0.4;
      const fz = z + 3.7;
      const fy = gy(fx, fz);
      K.box(1.8, 0.16, 1.1, woodD(), fx, fy + 0.1, fz);
      for (const [s, lean, hex] of [[-0.35, -0.5, P.fire[1]], [0.35, 0.35, P.sky[6]]]) {
        K.box(0.09, 1.3, 0.09, T(hex), fx + s, fy + 0.75, fz + lean * 0.3, lean, 0, 0);
        K.box(0.12, 0.16, 0.12, steel(), fx + s, fy + 1.38, fz + lean * 0.62);
      }
      K.box(0.5, 0.34, 0.06, T(P.sky[6]), fx, fy + 0.5, fz - 0.5);
    },
    // the outer home signal: a lattice post, a ladder, the red arm level (danger) and rusted there, the wire hanging slack
    signal(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(0.26, 7.0, 0.26, pale(), x, y + 3.5, z);
      for (let h = 0.5; h < 6.6; h += 0.7) K.box(0.3, 0.05, 0.3, T(P.sky[3]), x, y + h, z, 0, 0.78, 0);
      K.box(0.5, 0.1, 0.5, iron(), x, y + 7.05, z);
      K.box(0.1, 0.42, 2.0, T(P.fire[1]), x + 0.2, y + 6.3, z + 0.9);
      K.box(0.11, 0.42, 0.24, T(P.sky[6]), x + 0.2, y + 6.3, z + 1.5);
      K.box(0.14, 0.5, 0.3, T(P.fire[0]), x + 0.2, y + 6.2, z - 0.1);
      K.box(0.06, 5.8, 0.4, iron(), x - 0.3, y + 2.9, z, 0, 0, 0.05);
      for (let h = 0.4; h < 5.6; h += 0.45) K.box(0.05, 0.04, 0.4, iron(), x - 0.32, y + h, z);
      K.box(0.03, 0.03, 3.0, iron(), x + 0.3, y + 0.5, z + 1.6, 0.3, 0, 0);
    },
    // a water tower: an iron tank on a brick base, the leather bag hanging from its arm
    watertower(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.box(3.0, 3.6, 3.0, brick(), x, y + 1.8, z);
      K.box(3.3, 0.2, 3.3, stone(), x, y + 3.7, z);
      K.box(0.8, 1.7, 0.08, woodD(), x, y + 0.85, z + 1.52);
      K.geo(new THREE.CylinderGeometry(2.0, 2.0, 2.1, 12), T(P.sky[1]), x, y + 4.85, z);
      for (const h of [4.1, 4.85, 5.6]) K.geo(new THREE.CylinderGeometry(2.05, 2.05, 0.1, 12), iron(), x, y + h, z);
      K.geo(new THREE.ConeGeometry(2.1, 0.7, 12), T(P.sky[2]), x, y + 6.25, z);
      K.box(0.14, 0.14, 3.0, iron(), x, y + 4.3, z + 2.6);
      K.box(0.26, 1.6, 0.26, T(P.mud[2]), x, y + 3.5, z + 4.0);
    },
    // a coal stage: a timber platform shoulder-high with a heap on it and a spill at its foot
    coalstage(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const w = p.w ?? 6;
      K.box(w, 0.2, 2.6, woodD(), x, y + 1.3, z);
      for (const sx of [-0.45, 0, 0.45]) for (const sz of [-1.1, 1.1]) K.box(0.22, 1.3, 0.22, woodD(), x + sx * w, y + 0.65, z + sz);
      for (const sx of [-0.45, 0.45]) K.box(0.1, 0.1, 2.9, wood(), x + sx * w, y + 0.7, z, 0.75, 0, 0);
      K.geo(new THREE.ConeGeometry(1.3, 1.1, 6), iron(), x - w * 0.2, y + 1.9, z);
      K.geo(new THREE.ConeGeometry(1.0, 0.8, 6), iron(), x + w * 0.22, y + 1.75, z + 0.2);
      K.geo(new THREE.ConeGeometry(1.1, 0.6, 6), iron(), x + w * 0.1, y + 0.3, z + 2.0);
    },
    // Taff's kit laid out on a groundsheet by the rail: two charges, the pressure switch, the pull igniter.
    // set('laid'): the sheet is empty and the ballast is back
    kit(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      if (!p.spots) K.box(2.0, 0.03, 1.3, T(P.olive[1]), x, y + 0.03, z, 0, 0.2, 0);
      const things = [
        own(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.2), T(P.mud[5]))),
        own(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.2), T(P.mud[5]))),
        own(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.2), T(P.sky[3]))),
        own(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.3), T(P.sky[6]))),
      ];
      // p.spots: where the charges, the switch and the igniter lie (the hotspots stand over the same places)
      const sp = p.spots || [[x - 0.6, z - 0.2], [x + 0.3, z + 0.1], [x + 0.7, z - 0.1]];
      const spots = [[sp[0][0] - 0.2, sp[0][1]], [sp[0][0] + 0.25, sp[0][1] + 0.1], sp[1], sp[2]];
      things.forEach((m, i) => m.position.set(spots[i][0], gy(spots[i][0], spots[i][1]) + 0.12, spots[i][1]));
      for (const [sx, sz] of sp) K.box(0.9, 0.03, 0.7, T(P.olive[1]), sx, gy(sx, sz) + 0.03, sz, 0, sx, 0);
      const show = () => {
        const f = state.flags;
        things[0].visible = things[1].visible = !f.laid1;
        things[2].visible = !f.laid2;
        things[3].visible = !f.laid3;
      };
      ticks.push(show);
      return { set() {} };
    },
    // the platelayers' hut, opened like the cottage: far walls full height, near walls to the sill. A stove, a bench with a
    // boy asleep on it, the timetable on the wall, his rifle against it, a coil of rope on a nail
    platehut(p) {
      const [x, z] = p.at;
      const y = gy(x, z) + 0.02;
      const w = p.w ?? 4;
      const d = p.d ?? 3;
      const H = 2.2;
      const board = T(P.mud[2]);
      const tar = T(P.sky[0]);
      K.box(w, 0.1, d, T(P.mud[4]), x, y + 0.05, z);
      for (let i = 0; i < 5; i++) K.box(0.04, 0.02, d, woodD(), x - w / 2 + (i + 0.5) * (w / 5), y + 0.11, z);
      // far walls: tarred boards with battens
      K.box(w + 0.3, H, 0.2, board, x, y + H / 2, z - d / 2);
      for (let i = 0; i <= 8; i++) K.box(0.07, H, 0.06, woodD(), x - w / 2 + (i * w) / 8, y + H / 2, z - d / 2 + 0.12);
      K.box(0.2, H, d, board, x - w / 2, y + H / 2, z);
      for (let i = 0; i <= 6; i++) K.box(0.06, H, 0.07, woodD(), x - w / 2 + 0.12, y + H / 2, z - d / 2 + (i * d) / 6);
      // near walls to the sill, door posts, the door standing open
      K.box(0.2, 0.8, d, board, x + w / 2, y + 0.4, z);
      K.box(w / 2 - 0.7, 0.8, 0.2, board, x - w / 4 - 0.35, y + 0.4, z + d / 2);
      K.box(w / 2 - 0.7, 0.8, 0.2, board, x + w / 4 + 0.35, y + 0.4, z + d / 2);
      for (const s of [-1, 1]) K.box(0.12, 2.0, 0.22, woodD(), x + s * 0.7, y + 1.0, z + d / 2);
      K.box(0.07, 1.9, 0.85, wood(), x + 0.72, y + 0.96, z + d / 2 + 0.45, 0, 0.35, 0);
      // a strip of tarred roof over the far wall
      K.box(w + 0.8, 0.12, 1.3, tar, x, y + H + 0.26, z - d / 2 + 0.45, -0.4, 0, 0);
      // the stove, lit, and its pipe up through the roof with smoke on it
      K.geo(new THREE.CylinderGeometry(0.3, 0.34, 0.8, 8), tar, x + 1.3, y + 0.5, z - d / 2 + 0.55);
      K.box(0.22, 0.16, 0.06, G(P.fire[2], 1.3), x + 1.3, y + 0.42, z - d / 2 + 0.88);
      K.geo(new THREE.CylinderGeometry(0.08, 0.08, H + 0.9, 6), tar, x + 1.3, y + 0.9 + (H + 0.9) / 2, z - d / 2 + 0.5);
      K.geo(new THREE.CylinderGeometry(0.13, 0.11, 0.2, 6), pale(), x + 1.55, y + 0.98, z - d / 2 + 0.6);
      smokeOf(x + 1.3, y + H + 2.0, z - d / 2 + 0.5, { n: 3, drift: 1.0, rise: 2.2 });
      // the bench along the back wall, with a greatcoat over the sleeper (the figure lies on it)
      K.box(2.1, 0.1, 0.6, woodL(), x - 0.75, y + 0.5, z - d / 2 + 0.5);
      for (const s of [-0.9, 0.9]) K.box(0.1, 0.5, 0.5, woodD(), x - 0.75 + s, y + 0.25, z - d / 2 + 0.5);
      // his boots, side by side on the floor
      for (const s of [0, 0.22]) K.box(0.16, 0.3, 0.28, tar, x - 1.2 + s, y + 0.26, z - d / 2 + 1.15);
      // the wall timetable: a pale sheet with ruled lines, one of them struck through
      K.box(0.05, 0.9, 0.7, T(P.sky[6]), x - w / 2 + 0.14, y + 1.45, z + 0.3);
      for (let i = 0; i < 5; i++) K.box(0.02, 0.03, 0.5, i === 2 ? T(P.fire[1]) : T(P.sky[2]), x - w / 2 + 0.17, y + 1.75 - i * 0.14, z + 0.3);
      // the rifle leaning by the door, the rope on its nail
      const rifle = own(new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.09), woodD()));
      rifle.position.set(x + w / 2 - 0.25, y + 0.66, z + 0.7);
      rifle.rotation.z = 0.2;
      const rope = own(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 5, 9), sand()));
      rope.position.set(x - 0.2, y + 1.5, z - d / 2 + 0.16);
      ticks.push(() => {
        rope.visible = !state.flags.boyHeld;
      });
    },
    // the light anti-aircraft gun in its round sandbagged pit. While it is in action the barrel is up and it fires in
    // bursts, the pit filling with its own smoke; set('silent') drops the barrel and blackens the breech
    flakgun(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const r = p.r ?? 2.7;
      // the parapet, with a gap on the side away from the approach
      bags(ring(x, z, r, -Math.PI * 0.42, Math.PI * 1.42), { courses: 3 });
      bags(ring(x, z, r + 0.42, -Math.PI * 0.3, Math.PI * 1.3), { courses: 1 });
      K.geo(new THREE.CylinderGeometry(r - 0.4, r - 0.4, 0.06, 14), T(P.mud[2]), x, y + 0.04, z);
      // the mount: a cruciform base, a pedestal, the cradle, the shield
      K.box(2.6, 0.12, 0.3, steel(), x, y + 0.14, z);
      K.box(0.3, 0.12, 2.6, steel(), x, y + 0.14, z);
      K.geo(new THREE.CylinderGeometry(0.3, 0.42, 0.8, 8), steel(), x, y + 0.56, z);
      K.box(1.5, 1.0, 0.07, field(), x, y + 1.35, z + 0.55);
      for (const s of [-0.5, 0.5]) K.box(0.36, 0.1, 0.36, iron(), x + s, y + 0.75, z - 0.5);
      const barrel = own(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.6).translate(0, 0, 1.3), T(P.sky[0])));
      barrel.position.set(x, y + 1.2, z);
      const flash = own(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.6), G(P.fire[3], 1.6)));
      flash.castShadow = false;
      const smoke = [];
      for (let i = 0; i < 5; i++) {
        const m = own(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), T(P.sky[5])));
        m.castShadow = false;
        smoke.push(m);
      }
      // ammunition boxes inside the parapet
      for (const [bx, bz] of [[-1.5, -0.6], [-1.3, 0.5], [1.5, -0.9]]) K.box(0.6, 0.3, 0.34, T(P.olive[1]), x + bx, y + 0.2, z + bz, 0, bx, 0);
      const fx = { firing: false };
      ticks.push((t) => {
        const silent = !!state.flags.flakSilent;
        // four seconds of fire, three of quiet: the squad moves in the noise and lies still in the quiet
        const firing = !silent && t % 7 < 4;
        if (firing !== fx.firing) {
          fx.firing = firing;
          events.emit(firing ? 'flak:burst' : 'flak:quiet');
        }
        barrel.rotation.set(silent ? 0.25 : -1.05, silent ? 0.6 : Math.sin(Math.floor(t / 7) * 1.7) * 0.5 + 2.6, 0);
        const beat = firing && Math.floor(t * 8) % 2 === 0;
        flash.visible = beat;
        flash.position.set(x + Math.sin(barrel.rotation.y) * 1.25, y + 1.2 + 2.25, z + Math.cos(barrel.rotation.y) * 1.25);
        smoke.forEach((m, i) => {
          const life = ((Math.floor(t * 4) + i * 4) % 20) / 20;
          m.visible = firing || (!silent && t % 7 < 5.2);
          m.position.set(x + Math.sin(i * 2.4) * 1.6 + life * 0.8, y + 0.8 + life * 2.2, z + Math.cos(i * 2.4) * 1.6);
          m.scale.setScalar(0.6 + life * 0.9);
        });
      });
      return { set() {} };
    },
    // the ammunition trailer: a two-wheeled limber with its lid up, shell boxes stacked beside it
    trailer(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const yaw = p.yaw || 0;
      const f = frame(x, z, yaw);
      K.box(2.6, 1.0, 1.5, field(), x, y + 1.0, z, 0, yaw, 0);
      K.box(2.7, 0.08, 1.6, T(P.sky[1]), x, y + 1.56, z, 0, yaw, 0.12);
      for (const s of [-1, 1]) {
        const [wx, wz] = f(0, s * 0.88);
        K.geo(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 10).rotateX(Math.PI / 2), iron(), wx, y + 0.5, wz, 0, yaw, 0);
      }
      const [tx, tz] = f(2.0, 0);
      K.box(1.6, 0.1, 0.1, iron(), tx, y + 0.5, tz, 0, yaw, -0.25);
      for (const [lx, lz, h] of [[-0.4, 1.4, 0], [0.3, 1.5, 0], [-0.1, 1.45, 0.3]]) {
        const [bx, bz] = f(lx, lz);
        K.box(0.6, 0.28, 0.34, T(P.olive[1]), bx, y + 0.16 + h, bz, 0, yaw + lx, 0);
      }
    },
    // a ridge tent with its door flap tied back and a pole a paper can be pinned to
    tent(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const yaw = p.yaw || 0;
      const f = frame(x, z, yaw);
      for (const s of [-1, 1]) {
        const [sx, sz] = f(0, s * 0.75);
        K.box(3.4, 0.06, 1.9, T(P.olive[2]), sx, y + 0.85, sz, s * 0.86, yaw, 0);
      }
      K.box(3.5, 0.07, 0.07, woodD(), x, y + 1.56, z, 0, yaw, 0);
      for (const s of [-1, 1]) {
        const [px, pz] = f(s * 1.7, 0);
        K.box(0.08, 1.6, 0.08, woodD(), px, y + 0.8, pz);
      }
      const [ox, oz] = f(1.74, 0.1);
      K.box(0.03, 0.3, 0.22, T(P.sky[6]), ox, y + 1.15, oz, 0, yaw, 0);
      const [bx, bz] = f(0.2, 0);
      K.box(1.8, 0.2, 0.7, field(), bx, y + 0.14, bz, 0, yaw, 0);
    },
    // a searchlight on a cart, not lit, its lens to the sky
    searchlight(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const yaw = p.yaw || 0;
      const f = frame(x, z, yaw);
      K.box(2.4, 0.16, 1.5, woodD(), x, y + 0.7, z, 0, yaw, 0);
      for (const sx of [-0.8, 0.8]) for (const s of [-1, 1]) {
        const [wx, wz] = f(sx, s * 0.85);
        K.geo(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 10).rotateX(Math.PI / 2), iron(), wx, y + 0.42, wz, 0, yaw, 0);
      }
      K.geo(new THREE.CylinderGeometry(0.75, 0.75, 0.7, 12).rotateX(0.9), field(), x, y + 1.5, z);
      K.geo(new THREE.CylinderGeometry(0.66, 0.66, 0.06, 12).rotateX(0.9), pale(), x, y + 1.72, z + 0.28);
      for (const s of [-1, 1]) {
        const [yx, yz] = f(0, s * 0.8);
        K.box(0.08, 0.9, 0.08, iron(), yx, y + 1.2, yz);
      }
    },
    // a loose wall of sandbags along a line (a trench parapet)
    sandbags(p) {
      bags(p.line, { courses: p.courses ?? 2 });
    },
    // the farmhouse: stone, shuttered, a tiled roof, a chimney, the door on the yard
    farmhouse(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const w = p.w ?? 9;
      const d = p.d ?? 6;
      const H = 4.4;
      K.box(w, H, d, T(P.sky[4]), x, y + H / 2, z);
      K.box(w + 0.1, 0.6, d + 0.1, stone(), x, y + 0.3, z);
      for (const s of [-1, 1]) K.box(w + 0.6, 0.2, d * 0.62, T(P.fire[0]), x, y + H + 0.85, z + s * d * 0.26, -s * 0.62, 0, 0);
      K.box(w + 0.6, 0.16, 0.3, T(P.fire[1]), x, y + H + 1.72, z);
      for (const s of [-1, 1]) K.box(0.3, 1.3, d * 0.5, T(P.sky[4]), x + s * (w / 2 - 0.15), y + H + 0.6, z);
      K.box(0.9, 1.6, 0.9, stone(), x + w / 2 - 1.2, y + H + 1.9, z - 0.6);
      // door and shuttered windows on the two faces the camera sees
      K.box(1.0, 2.0, 0.1, woodD(), x - 1.0, y + 1.0, z + d / 2 + 0.03);
      K.box(1.3, 0.14, 0.4, stone(), x - 1.0, y + 0.07, z + d / 2 + 0.25);
      for (const [wx, wy] of [[1.4, 1.5], [3.2, 1.5], [-3.2, 1.5], [1.4, 3.4], [-1.0, 3.4], [3.2, 3.4], [-3.2, 3.4]]) {
        K.box(0.84, 1.0, 0.08, T(P.olive[2]), x + wx, y + wy, z + d / 2 + 0.03);
        K.box(0.06, 1.0, 0.1, T(P.olive[1]), x + wx, y + wy, z + d / 2 + 0.05);
      }
      for (const [wz, wy] of [[-1.4, 1.5], [1.4, 1.5], [0, 3.4]]) K.box(0.08, 1.0, 0.84, T(P.olive[2]), x + w / 2 + 0.03, y + wy, z + wz);
      smokeOf(x + w / 2 - 1.2, y + H + 2.9, z - 0.6, { n: 3 });
    },
    // the long barn: timber on a stone footing, double doors on the yard, and the loft door above them, open, with a
    // hoist beam: the two men in the loft fire from there
    barn(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const w = p.w ?? 6;
      const d = p.d ?? 14;
      const H = 5.2;
      K.box(w, H, d, T(P.mud[3]), x, y + H / 2, z);
      K.box(w + 0.1, 0.9, d + 0.1, stone(), x, y + 0.45, z);
      for (let i = 0; i <= 12; i++) K.box(0.06, H - 0.9, 0.08, woodD(), x - w / 2 - 0.03, y + 0.9 + (H - 0.9) / 2, z - d / 2 + (i * d) / 12);
      for (const s of [-1, 1]) K.box(w * 0.62, 0.2, d + 0.7, T(P.mud[1]), x + s * w * 0.26, y + H + 0.8, z, 0, 0, s * 0.6);
      // the face on the yard (toward -x): the double doors, one leaf ajar, and the loft opening above
      const fx = x - w / 2 - 0.05;
      K.box(0.1, 3.0, 1.5, woodL(), fx, y + 1.5, z - 0.85);
      K.box(0.1, 3.0, 1.5, woodL(), fx - 0.5, y + 1.5, z + 1.3, 0, 0.7, 0);
      K.box(0.12, 3.0, 1.6, iron(), fx + 0.04, y + 1.5, z + 0.8);
      for (const dz of [-0.85]) for (const h of [0.6, 2.4]) K.box(0.12, 0.12, 1.5, woodD(), fx - 0.02, y + h, z + dz);
      K.box(0.14, 1.5, 2.2, iron(), fx + 0.03, y + 4.15, z);
      K.box(0.16, 0.14, 2.5, woodD(), fx - 0.02, y + 3.36, z);
      K.box(1.6, 0.16, 0.16, woodD(), fx - 0.7, y + 5.05, z);
      K.box(0.04, 1.2, 0.04, sand(), fx - 1.4, y + 4.4, z);
      // hay showing in the loft
      K.box(0.3, 0.6, 1.9, T(P.mud[6]), fx + 0.2, y + 3.75, z);
    },
    // a lorry: cab, bonnet, a canvas tilt over the bed, the tailboard down. Rounds pass under it
    lorry(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      const yaw = p.yaw || 0;
      const f = frame(x, z, yaw);
      const part = (w, h, d, mat, lx, ly, lz = 0, rz = 0) => {
        const [px, pz] = f(lx, lz);
        K.box(w, h, d, mat, px, y + ly, pz, 0, yaw, rz);
      };
      part(6.0, 0.2, 2.1, iron(), 0, 0.95);
      part(1.5, 0.9, 1.8, field(), 2.3, 1.45);
      part(1.4, 1.5, 2.0, field(), 0.9, 1.8);
      part(0.06, 0.6, 1.6, T(P.sky[4]), 1.62, 2.1);
      part(3.4, 0.7, 2.1, wood(), -1.5, 1.4);
      part(3.4, 1.2, 2.14, T(P.olive[2]), -1.5, 2.35);
      part(3.3, 0.14, 1.5, T(P.olive[3]), -1.5, 3.0);
      part(0.1, 0.7, 2.0, woodD(), -3.5, 0.75, 0, 0.9);
      part(0.14, 0.3, 2.0, iron(), 3.1, 1.0);
      for (const s of [-0.7, 0.7]) part(0.1, 0.24, 0.24, T(P.sky[6]), 3.08, 1.5, s);
      for (const lx of [2.1, -1.2, -2.3]) for (const s of [-1, 1]) {
        const [wx, wz] = f(lx, s * 0.95);
        K.geo(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 10).rotateX(Math.PI / 2), T(P.sky[0]), wx, y + 0.5, wz, 0, yaw, 0);
      }
      // what is in the bed, seen over the dropped tailboard: planks and a rope ladder
      part(2.6, 0.1, 0.4, woodL(), -1.9, 1.82, 0.4);
      part(2.6, 0.1, 0.4, woodL(), -1.9, 1.9, -0.1);
      part(0.9, 0.2, 0.6, sand(), -3.0, 1.86, -0.5);
    },
    // the manure heap: low, soft, steaming a little in the morning
    manure(p) {
      const [x, z] = p.at;
      const y = gy(x, z);
      K.geo(new THREE.SphereGeometry(2.0, 8, 5).scale(1, 0.4, 0.8), T(P.mud[2]), x, y + 0.1, z);
      K.geo(new THREE.SphereGeometry(1.1, 7, 4).scale(1, 0.5, 0.9), T(P.mud[3]), x + 0.5, y + 0.5, z - 0.2);
      for (let i = 0; i < 6; i++) K.box(0.5, 0.05, 0.08, T(P.mud[6]), x + Math.sin(i * 2.2) * 1.3, y + 0.5 + (i % 2) * 0.2, z + Math.cos(i * 2.2) * 0.9, 0, i, 0.2);
      K.box(0.06, 1.3, 0.06, woodD(), x - 0.9, y + 0.9, z + 0.3, 0.2, 0, 0.3);
    },
  };
}
