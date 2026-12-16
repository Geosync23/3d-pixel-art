// LANDSCAPE DRESSING — the things that stop a field being a flat green plane: clumps of long grass, bushes of several
// kinds, post-and-rail fences with broken bays, farm props, and a rule-based scatter that puts each kind of small thing
// where it grows (nettles at the foot of a hedge, reeds at water, poppies in the margin of the corn, puddles in ruts).
//
// createLandscape() attaches these to every landscape; call them BEFORE L.build(), like the rest of the description:
//
//   L.clump(x, z, { h, n })                          a clump of long grass that reads as a clump
//   L.bush(x, z, { kind, size })                     'round' | 'bramble' | 'gorse' | 'elder' | 'sapling' | 'thorn'
//   L.fence('rail', points, { broken, gaps })        post and two rails; `broken` is the share of bays leaning or down
//   L.prop(kind, x, z, { yaw, solid })               hayrick, haycock, well, shrine, woodpile, trough, stile, barrel,
//                                                    churns, cartwheel, scarecrow, beehive, bench, waterbutt, stump, log
//   L.dress(rules)                                   rule-based scatter; see RULES below
//
// Everything is merged per material through the landscape's own batchers (so it is culled in slabs with the rest), every
// colour comes from the landscape's tone table, and all placement uses the landscape's seeded generator. Each helper adds
// to L.dressing (a count of pieces by kind) so a scene can report what its dressing costs.
//
// The point of the clumps and bushes is CONTRAST: a clump is drawn in a green darker and a green lighter than the grass it
// stands in, in blades thick enough to survive the pixel grid, so it reads as a thing and not as a smudge of outline.
import * as THREE from 'three';

/** A good default set of rules for summer farmland: what grows where. Pass it to L.dress(), or a list of your own. */
export const HOUSE_DRESS = [
  { what: 'tick', where: 'meadow', density: 26, cluster: 0.15 },
  { what: 'clump', where: 'meadow', density: 9, cluster: 0.7 },
  { what: 'daisy', where: 'grass', density: 2.2, cluster: 0.8 },
  { what: 'nettle', where: 'boundary', density: 3.2, within: 1.5, cluster: 0.3 },
  { what: 'parsley', where: 'boundary', density: 2.6, within: 1.9, cluster: 0.4 },
  { what: 'bush', where: 'boundary', density: 0.7, within: 2.2, kinds: ['bramble', 'bramble', 'sapling'], solid: false, cluster: 0.2 },
  { what: 'reed', where: 'water', density: 5 },
  { what: 'poppy', where: 'crop', density: 4 },
  { what: 'clump', where: 'path', density: 2.4, within: 1.1, cluster: 0.2 },
  { what: 'stone', where: 'path', density: 1.0, within: 0.9, cluster: 0 },
  { what: 'puddle', where: 'rut', density: 1.1, cluster: 0 },
  { what: 'branch', where: 'trees', density: 0.6 },
  { what: 'bush', where: 'corner', density: 0.6, kinds: ['round', 'gorse', 'elder'] },
];

export function attachDressing(L, I) {
  const { rng, Tn, TONES, sample, nearest, curve, inside, clearOf, bounds, paths, fields, crops, trunks, solidRects, K, Ks, lit, pick, B } = I;
  const count = {};
  const note = (kind, n = 1) => {
    count[kind] = (count[kind] || 0) + n;
  };
  L.dressing = count;
  const yAt = (x, z) => sample(x, z).y;
  const toneAt = (x, z) => TONES[sample(x, z).tone];
  const leafBall = (r, squash = 0.8) => new THREE.SphereGeometry(r, 6, 4).scale(1, squash, 1);
  // greens: the tone table's three leaf greens, plus the two grass greens for the light side of things
  const DARK = Tn.leaf[0];
  const MID = Tn.leaf[1];
  const LIGHT = Tn.leaf[2];
  const BRIGHT = Tn.grass[1];

  // ---------- clumps ----------
  /** A clump of long grass. o.h: height (default 0.55 to 0.85), o.n: blades (default 6), o.dry: straw-coloured. */
  L.clump = (x, z, o = {}) => {
    const y = yAt(x, z);
    const n = o.n ?? 6;
    const h0 = o.h ?? rng.range(0.5, 0.85);
    const k = Ks(x);
    // a dark foot, so the clump sits on the ground instead of floating in it
    k.box(0.5, 0.1, 0.42, lit(o.dry ? Tn.earth[0] : DARK), x, y + 0.04, z, 0, rng() * 3, 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const out = rng.range(0.05, 0.22);
      const h = h0 * rng.range(0.6, 1.1);
      const col = o.dry ? (i % 2 ? Tn.wheat[0] : Tn.dry[1]) : i % 3 === 0 ? BRIGHT : i % 3 === 1 ? MID : LIGHT;
      k.box(0.11, h, 0.11, lit(col), x + Math.cos(a) * out, y + h / 2 - 0.02, z + Math.sin(a) * out, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    }
    note('clump');
    return L;
  };

  // ---------- bushes ----------
  /**
   * kind: 'round' (a dense dome), 'bramble' (low, sprawling, dark, a few pale flowers), 'gorse' (dark with yellow dots),
   * 'elder' (taller, lighter, flat cream flower heads), 'thorn' (a small wind-bent tree), 'sapling' (a thin stem and a
   * tuft). o.size scales it (default 1). o.solid: a man cannot walk through it (default true for round, thorn and elder).
   */
  L.bush = (x, z, o = {}) => {
    const kind = o.kind || 'round';
    const s = o.size ?? rng.range(0.8, 1.25);
    const y = yAt(x, z);
    const k = K(x);
    const blob = (r, col, dx, dy, dz, squash) => k.geo(leafBall(r * s, squash), lit(col), x + dx * s, y + dy * s, z + dz * s, 0, rng() * 3, 0);
    if (kind === 'round') {
      blob(0.75, DARK, 0, 0.5, 0, 0.85);
      blob(0.55, MID, 0.35, 0.75, 0.15);
      blob(0.5, MID, -0.4, 0.62, -0.2);
      blob(0.36, LIGHT, 0.1, 1.05, 0.05);
    } else if (kind === 'bramble') {
      for (let i = 0; i < 5; i++) blob(rng.range(0.4, 0.6), i % 2 ? DARK : MID, rng.range(-0.9, 0.9), 0.3 + rng() * 0.15, rng.range(-0.7, 0.7), 0.6);
      for (let i = 0; i < 4; i++) Ks(x).box(0.12, 0.12, 0.12, lit(Tn.flower[0]), x + rng.range(-0.9, 0.9) * s, y + (0.6 + rng() * 0.15) * s, z + rng.range(-0.7, 0.7) * s);
      // an arching cane or two
      for (let i = 0; i < 2; i++) k.box(0.05, 1.1 * s, 0.05, lit(Tn.bark), x + rng.range(-0.5, 0.5) * s, y + 0.5 * s, z + rng.range(-0.4, 0.4) * s, rng.range(-0.9, 0.9), 0, rng.range(-0.9, 0.9));
    } else if (kind === 'gorse') {
      blob(0.7, DARK, 0, 0.5, 0, 0.9);
      blob(0.5, DARK, 0.45, 0.42, 0.2, 0.9);
      blob(0.42, MID, -0.3, 0.8, -0.1);
      for (let i = 0; i < 9; i++) {
        const a = rng() * 6.28;
        Ks(x).box(0.12, 0.12, 0.12, lit(Tn.flower[1]), x + Math.cos(a) * rng.range(0.2, 0.75) * s, y + rng.range(0.5, 1.15) * s, z + Math.sin(a) * rng.range(0.2, 0.7) * s);
      }
    } else if (kind === 'elder') {
      k.geo(new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 1.5 * s, 5), lit(Tn.bark), x, y + 0.75 * s, z, 0.05, 0, 0.08);
      blob(0.8, MID, 0, 1.6, 0, 0.8);
      blob(0.6, LIGHT, 0.5, 1.9, 0.2, 0.75);
      blob(0.55, MID, -0.5, 1.3, -0.25, 0.8);
      blob(0.5, DARK, 0.2, 1.0, 0.4, 0.8);
      for (let i = 0; i < 5; i++) {
        const a = rng() * 6.28;
        Ks(x).box(0.3, 0.06, 0.3, lit(Tn.flower[0]), x + Math.cos(a) * 0.65 * s, y + rng.range(1.7, 2.3) * s, z + Math.sin(a) * 0.6 * s, 0, rng() * 3, 0);
      }
    } else if (kind === 'thorn') {
      // a hawthorn the wind has leaned: a twisted stem and a crown pushed over to one side
      const lean = o.lean ?? 0.3;
      k.geo(new THREE.CylinderGeometry(0.07 * s, 0.14 * s, 2.0 * s, 5), lit(Tn.bark), x + lean * 0.5 * s, y + 0.95 * s, z, 0, 0, -lean);
      blob(0.85, DARK, lean * 2.2, 2.1, 0, 0.6);
      blob(0.65, MID, lean * 3.6, 2.25, 0.3, 0.55);
      blob(0.5, MID, lean * 0.6, 2.3, -0.3, 0.6);
      blob(0.4, LIGHT, lean * 2.6, 2.55, 0, 0.6);
    } else if (kind === 'sapling') {
      k.box(0.06 * s, 1.5 * s, 0.06 * s, lit(Tn.bark), x, y + 0.75 * s, z, rng.range(-0.1, 0.1), 0, rng.range(-0.1, 0.1));
      blob(0.42, LIGHT, 0, 1.6, 0, 1.0);
      blob(0.3, BRIGHT, 0.12, 1.95, 0.05, 1.0);
    }
    const solid = o.solid ?? (kind === 'round' || kind === 'elder' || kind === 'thorn' || kind === 'gorse');
    if (solid) trunks.push([x, z]);
    note('bush:' + kind);
    return L;
  };

  // ---------- fences ----------
  /**
   * kind 'rail': posts every 2.2 m with two split rails. o.broken (0..1): the share of bays that lean, hang by one end or
   * lie in the grass. o.gaps: [{ at: 0..1, width }] bays left out (a gateway). o.stile: [at, ...] a plank step over it.
   * A rail fence does not stop a man: he climbs it.
   */
  L.fence = (kind, points, o = {}) => {
    const line = curve(points, 0.55);
    const total = line.length - 1;
    const wood = lit(Tn.wood);
    const pale = lit(Tn.stub);
    const bay = 4;
    const inGap = (i) => (o.gaps || []).some((g) => Math.abs(i / total - g.at) * total * 0.55 < g.width / 2);
    let posts = 0;
    for (let i = 0; i + bay <= total; i += bay) {
      const [ax, az] = line[i];
      const [bx, bz] = line[i + bay];
      const ay = yAt(ax, az);
      const by = yAt(bx, bz);
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(bx - ax, bz - az);
      const gap = inGap(i + bay / 2);
      const lean = rng.range(-0.08, 0.08);
      // the post at the start of every bay (and one to close the run)
      K(ax).box(0.14, 1.25, 0.14, wood, ax, ay + 0.55, az, lean, yaw, rng.range(-0.06, 0.06));
      posts++;
      if (gap) continue;
      const fate = rng();
      const broken = o.broken ?? 0.15;
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      const my = (ay + by) / 2;
      const slope = Math.atan2(by - ay, len);
      if (fate < broken * 0.4) {
        // both rails down in the grass
        K(mx).box(0.09, 0.09, len * 0.95, pale, mx + rng.range(-0.3, 0.3), my + 0.07, mz + rng.range(-0.3, 0.3), 0, yaw + rng.range(-0.4, 0.4), 0);
        K(mx).box(0.09, 0.09, len * 0.8, wood, mx + rng.range(-0.4, 0.4), my + 0.12, mz + rng.range(-0.4, 0.4), 0, yaw + rng.range(-0.6, 0.6), 0);
      } else if (fate < broken) {
        // the top rail has dropped at one end
        K(mx).box(0.09, 0.09, len, pale, mx, my + 0.62, mz, -slope + 0.32, yaw, 0);
        K(mx).box(0.09, 0.09, len, wood, mx, my + 0.42, mz, -slope, yaw, 0);
      } else {
        K(mx).box(0.09, 0.09, len, pale, mx, my + 1.0, mz, -slope, yaw, 0);
        K(mx).box(0.09, 0.09, len, wood, mx, my + 0.52, mz, -slope, yaw, 0);
      }
    }
    const end = line[Math.floor(total / bay) * bay] || line[total];
    K(end[0]).box(0.14, 1.25, 0.14, wood, end[0], yAt(end[0], end[1]) + 0.55, end[1]);
    for (const at of o.stile || []) {
      const [sx, sz] = line[Math.round(at * total)];
      const sy = yAt(sx, sz);
      const n = line[Math.min(total, Math.round(at * total) + 1)];
      const yaw = Math.atan2(n[0] - sx, n[1] - sz);
      K(sx).box(1.5, 0.08, 0.32, pale, sx, sy + 0.42, sz, 0, yaw, 0);
      K(sx).box(1.2, 0.08, 0.32, pale, sx, sy + 0.78, sz, 0, yaw, 0);
      K(sx).box(0.12, 1.6, 0.12, wood, sx, sy + 0.8, sz);
    }
    note('fence bays', posts);
    return L;
  };

  // ---------- props ----------
  /**
   * A farm thing standing in the field. o.yaw turns it; o.solid (default true for the big ones) stops a man walking
   * through it. Kinds: hayrick, haycock, well, shrine, woodpile, trough, stile, barrel, churns, cartwheel, scarecrow,
   * beehive, bench, waterbutt, stump, log, cart, pump.
   */
  L.prop = (kind, x, z, o = {}) => {
    const y = yAt(x, z);
    const yaw = o.yaw ?? 0;
    const k = K(x);
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    // place a box in the prop's own frame (lx along it, lz across it)
    const b = (w, h, d, hex, lx, ly, lz, rx = 0, ry = 0, rz = 0) => k.box(w, h, d, lit(hex), x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c, rx, yaw + ry, rz);
    const g = (geo, hex, lx, ly, lz, rx = 0, ry = 0, rz = 0) => k.geo(geo, lit(hex), x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c, rx, yaw + ry, rz);
    const stone = Tn.stone;
    let r = 0;
    if (kind === 'hayrick') {
      // a round rick with a thatched cap, taller than a man
      g(new THREE.CylinderGeometry(1.7, 1.9, 2.0, 10), Tn.wheat[0], 0, 1.0, 0);
      g(new THREE.ConeGeometry(2.05, 1.5, 10), Tn.wheat[1], 0, 2.7, 0);
      g(new THREE.CylinderGeometry(1.95, 1.95, 0.12, 10), Tn.stubble[1], 0, 2.0, 0);
      b(0.1, 2.6, 0.1, Tn.wood, 1.75, 1.2, 0.6, 0, 0, 0.35);
      r = 2.0;
    } else if (kind === 'haycock') {
      g(new THREE.ConeGeometry(0.75, 1.1, 7), Tn.wheat[0], 0, 0.55, 0);
      g(new THREE.ConeGeometry(0.5, 0.5, 7), Tn.wheat[1], 0, 1.05, 0);
      r = 0.6;
    } else if (kind === 'well') {
      g(new THREE.CylinderGeometry(0.85, 0.9, 0.8, 9), stone[1], 0, 0.4, 0);
      g(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 9), Tn.floor[1], 0, 0.78, 0);
      for (const s of [-0.8, 0.8]) b(0.12, 1.9, 0.12, Tn.wood, s, 0.95, 0);
      b(1.9, 0.12, 0.9, Tn.floor[0], 0, 2.0, 0.2, 0.45);
      b(1.9, 0.12, 0.9, Tn.floor[0], 0, 2.0, -0.2, -0.45);
      g(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 6).rotateZ(Math.PI / 2), Tn.wood, 0, 1.45, 0);
      b(0.26, 0.3, 0.26, Tn.wood, 1.1, 0.16, 0.5);
      r = 1.0;
    } else if (kind === 'shrine') {
      // a wayside cross on a stepped stone base
      b(1.0, 0.3, 1.0, stone[0], 0, 0.15, 0);
      b(0.7, 0.3, 0.7, stone[1], 0, 0.45, 0);
      b(0.22, 2.2, 0.22, stone[2], 0, 1.7, 0);
      b(0.95, 0.2, 0.22, stone[2], 0, 2.25, 0);
      b(0.3, 0.26, 0.1, Tn.flower[2], 0, 0.72, 0.36);
      r = 0.6;
    } else if (kind === 'woodpile') {
      for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - row; i++) g(new THREE.CylinderGeometry(0.17, 0.17, 1.1, 6).rotateX(Math.PI / 2), (i + row) % 3 ? Tn.wood : Tn.stub, -0.9 + i * 0.36 + row * 0.18, 0.18 + row * 0.31, 0);
      for (const s of [-1.15, 1.15]) b(0.1, 1.1, 0.1, Tn.bark, s, 0.55, 0);
      b(0.5, 0.35, 0.5, Tn.bark, 1.7, 0.17, 0.3);
      b(0.07, 0.7, 0.07, Tn.wood, 1.7, 0.6, 0.3, 0, 0, 0.5);
      r = 1.2;
    } else if (kind === 'trough') {
      b(2.3, 0.62, 0.95, stone[1], 0, 0.31, 0);
      b(2.0, 0.08, 0.66, Tn.water, 0, 0.6, 0);
      b(0.5, 0.25, 0.5, stone[0], -1.3, 0.12, 0.2);
      r = 0.9;
    } else if (kind === 'stile') {
      b(1.5, 0.08, 0.32, Tn.stub, 0, 0.42, 0);
      b(1.2, 0.08, 0.32, Tn.stub, 0, 0.78, 0, 0, Math.PI / 2);
      b(0.12, 1.6, 0.12, Tn.wood, 0.3, 0.8, 0);
    } else if (kind === 'barrel') {
      g(new THREE.CylinderGeometry(0.36, 0.32, 0.9, 8), Tn.wood, 0, 0.45, 0);
      for (const h of [0.2, 0.7]) g(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 8), stone[0], 0, h, 0);
      r = 0.4;
    } else if (kind === 'waterbutt') {
      g(new THREE.CylinderGeometry(0.5, 0.45, 1.2, 8), Tn.wood, 0, 0.6, 0);
      g(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 8), Tn.water, 0, 1.17, 0);
      for (const h of [0.3, 0.9]) g(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 8), stone[0], 0, h, 0);
      r = 0.5;
    } else if (kind === 'churns') {
      for (const [lx, lz] of [[0, 0], [0.5, 0.15], [0.2, 0.5]]) {
        g(new THREE.CylinderGeometry(0.2, 0.22, 0.62, 7), stone[2], lx, 0.31, lz);
        g(new THREE.CylinderGeometry(0.12, 0.18, 0.16, 7), stone[1], lx, 0.7, lz);
      }
      r = 0.5;
    } else if (kind === 'cartwheel') {
      g(new THREE.TorusGeometry(0.62, 0.07, 4, 12), Tn.wood, 0, 0.62, 0, -0.25);
      for (let i = 0; i < 4; i++) b(0.06, 1.2, 0.06, Tn.wood, 0, 0.62, 0, -0.25, 0, (i * Math.PI) / 4);
    } else if (kind === 'scarecrow') {
      b(0.1, 2.0, 0.1, Tn.wood, 0, 1.0, 0);
      b(1.5, 0.09, 0.09, Tn.wood, 0, 1.5, 0);
      b(0.5, 0.7, 0.22, Tn.rut[0], 0, 1.25, 0);
      b(0.2, 0.4, 0.2, Tn.rut[0], -0.62, 1.38, 0, 0, 0, 0.3);
      b(0.2, 0.4, 0.2, Tn.rut[0], 0.62, 1.38, 0, 0, 0, -0.3);
      g(new THREE.SphereGeometry(0.2, 6, 5), Tn.wheat[1], 0, 1.86, 0);
      g(new THREE.ConeGeometry(0.34, 0.26, 7), Tn.floor[0], 0, 2.08, 0);
    } else if (kind === 'beehive') {
      b(0.6, 0.7, 0.6, Tn.flower[0], 0, 0.75, 0);
      b(0.74, 0.1, 0.74, stone[1], 0, 1.15, 0);
      b(0.3, 0.06, 0.06, Tn.floor[0], 0, 0.5, 0.31);
      for (const s of [-0.22, 0.22]) b(0.08, 0.4, 0.5, Tn.wood, s, 0.2, 0);
      r = 0.45;
    } else if (kind === 'bench') {
      b(1.6, 0.08, 0.4, Tn.stub, 0, 0.46, 0);
      for (const s of [-0.65, 0.65]) b(0.1, 0.46, 0.36, Tn.wood, s, 0.23, 0);
    } else if (kind === 'stump') {
      g(new THREE.CylinderGeometry(0.34, 0.44, 0.5, 7), Tn.bark, 0, 0.25, 0);
      g(new THREE.CylinderGeometry(0.31, 0.31, 0.04, 7), Tn.stub, 0, 0.52, 0);
      r = 0.4;
    } else if (kind === 'log') {
      g(new THREE.CylinderGeometry(0.22, 0.26, 2.6, 7).rotateX(Math.PI / 2), Tn.bark, 0, 0.22, 0);
      g(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 7).rotateX(Math.PI / 2), Tn.stub, 0, 0.22, 1.31);
      b(0.07, 0.7, 0.07, Tn.bark, 0.1, 0.5, -0.5, 0.2, 0, 0.6);
    } else if (kind === 'cart') {
      // a two-wheeled farm cart, shafts down
      b(2.8, 0.14, 1.5, Tn.wood, 0, 0.92, 0, 0, 0, 0.06);
      for (const s of [-1, 1]) {
        b(2.8, 0.5, 0.08, Tn.stub, 0, 1.22, s * 0.72, 0, 0, 0.06);
        g(new THREE.TorusGeometry(0.66, 0.07, 4, 12), Tn.bark, -0.2, 0.7, s * 0.88);
        for (let i = 0; i < 4; i++) b(0.06, 1.26, 0.06, Tn.bark, -0.2, 0.7, s * 0.88, 0, 0, (i * Math.PI) / 4);
        b(2.2, 0.08, 0.08, Tn.wood, 2.3, 0.5, s * 0.5, 0, 0, -0.33);
      }
      b(0.1, 0.6, 1.5, Tn.stub, -1.4, 1.2, 0);
      r = 1.5;
    } else if (kind === 'pump') {
      b(0.2, 1.3, 0.2, stone[0], 0, 0.65, 0);
      b(0.08, 0.08, 0.7, stone[0], 0, 1.2, 0.3, 0.5);
      b(0.1, 0.1, 0.3, stone[0], 0, 0.95, -0.2);
      b(0.9, 0.2, 0.6, stone[1], 0, 0.1, -0.4);
      r = 0.4;
    } else {
      console.warn('L.prop: unknown kind', kind);
      return L;
    }
    if (r && o.solid !== false) solidRects.push({ x0: x - r * 0.8, x1: x + r * 0.8, z0: z - r * 0.8, z1: z + r * 0.8 });
    note('prop:' + kind);
    return L;
  };

  // ---------- rule-based dressing ----------
  // A rule is { what, where, density, ... }. `density` is pieces per 100 square metres of ground that qualifies (or per
  // 10 m of line for the rules that follow a line). Rules run in the order given, at build time.
  //
  //   what:   'tick' (a flat stroke of grass texture) | 'clump' | 'dryclump' | 'nettle' | 'parsley' | 'reed' | 'poppy' | 'daisy' | 'buttercup' | 'clover' | 'stone' | 'branch' | 'puddle'
  //           | 'bush' (with kinds: [...]) | 'sapling' | 'molehill'
  //   where:  'grass' | 'lush' | 'dry' | 'meadow' (any of the three)          on ground of that tone
  //           'boundary' (the foot of every hedge, wall and fence: o.within metres, default 1.6)
  //           'water' (the edge of ponds and ditches)        'crop' (the margin of standing corn)
  //           'path' (beside tracks, lanes and footpaths)    'rut' (in the ruts of a track)
  //           'trees' (under standing trees)                 'corner' (the corners of fields)
  //   in:     { x0, x1, z0, z1 } to keep a rule to one part of the sandbox
  //   cluster: 0..1, how strongly the pieces gather into drifts instead of an even scatter (default 0.5)
  const pending = [];
  L.dress = (rules) => {
    pending.push(...rules);
    return L;
  };
  const drift = (() => {
    // a cheap smooth noise for drifts, independent of the landscape's own
    const h = (x, z) => {
      const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    return (x, z) => {
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      const fx = x - ix;
      const fz = z - iz;
      const sx = fx * fx * (3 - 2 * fx);
      const sz = fz * fz * (3 - 2 * fz);
      const a = h(ix, iz);
      const b = h(ix + 1, iz);
      const c = h(ix, iz + 1);
      const d = h(ix + 1, iz + 1);
      return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
    };
  })();
  const place = (rule, x, z) => {
    const y = yAt(x, z);
    const w = rule.what;
    const ks = Ks(x);
    if (w === 'clump') L.clump(x, z, { h: rule.h, n: rule.n });
    else if (w === 'dryclump') L.clump(x, z, { dry: true, h: rule.h ?? rng.range(0.4, 0.7) });
    else if (w === 'nettle') {
      // a stand of nettles: dark, upright, in a tight bunch
      for (let i = 0; i < 5; i++) {
        const h = rng.range(0.5, 0.95);
        ks.box(0.12, h, 0.12, lit(i % 2 ? DARK : MID), x + rng.range(-0.25, 0.25), y + h / 2, z + rng.range(-0.25, 0.25), rng.range(-0.12, 0.12), 0, rng.range(-0.12, 0.12));
      }
      note('nettle');
    } else if (w === 'parsley') {
      // cow parsley: a thin stem and a flat white head, in twos and threes
      for (let i = 0; i < 3; i++) {
        const h = rng.range(0.7, 1.15);
        const px = x + rng.range(-0.3, 0.3);
        const pz = z + rng.range(-0.3, 0.3);
        ks.box(0.05, h, 0.05, lit(MID), px, y + h / 2, pz);
        ks.box(0.3, 0.07, 0.3, lit(Tn.flower[0]), px, y + h + 0.02, pz, 0, rng() * 3, 0);
      }
      note('parsley');
    } else if (w === 'reed') {
      for (let i = 0; i < 6; i++) {
        const h = rng.range(0.8, 1.6);
        ks.box(0.08, h, 0.08, lit(i % 3 ? MID : LIGHT), x + rng.range(-0.3, 0.3), y + h / 2, z + rng.range(-0.3, 0.3), rng.range(-0.15, 0.15), 0, rng.range(-0.15, 0.15));
      }
      if (rng() > 0.5) ks.box(0.11, 0.3, 0.11, lit(Tn.bark), x, y + 1.3, z);
      note('reed');
    } else if (w === 'poppy') {
      for (let i = 0; i < 3; i++) {
        const h = rng.range(0.45, 0.8);
        const px = x + rng.range(-0.35, 0.35);
        const pz = z + rng.range(-0.35, 0.35);
        ks.box(0.04, h, 0.04, lit(MID), px, y + h / 2, pz);
        ks.box(0.17, 0.14, 0.17, lit(Tn.flower[2]), px, y + h + 0.05, pz);
      }
      note('poppy');
    } else if (w === 'daisy') {
      for (let i = 0; i < 4; i++) ks.box(0.13, 0.1, 0.13, lit(Tn.flower[i % 3 === 0 ? 1 : 0]), x + rng.range(-0.4, 0.4), y + 0.12, z + rng.range(-0.4, 0.4));
      note('daisy');
    } else if (w === 'buttercup') {
      // a drift of buttercups: small yellow heads close to the grass, many to a patch
      for (let i = 0; i < 5; i++) ks.box(0.11, 0.09, 0.11, lit(Tn.flower[1]), x + rng.range(-0.5, 0.5), y + 0.16, z + rng.range(-0.5, 0.5));
      note('buttercup');
    } else if (w === 'clover') {
      // clover: flat pale leaves with a few white heads, lying in the grass rather than standing on it
      for (let i = 0; i < 3; i++) ks.box(rng.range(0.3, 0.5), 0.05, rng.range(0.25, 0.4), lit(BRIGHT), x + rng.range(-0.45, 0.45), y + 0.04, z + rng.range(-0.45, 0.45), 0, rng() * 3, 0);
      ks.box(0.1, 0.1, 0.1, lit(Tn.flower[0]), x + rng.range(-0.3, 0.3), y + 0.11, z + rng.range(-0.3, 0.3));
      note('clover');
    } else if (w === 'stone') {
      const st = rng.range(0.2, rule.max ?? 0.5);
      K(x).box(st * 1.4, st * 0.7, st, lit(pick(Tn.stone)), x, y + st * 0.22, z, rng.range(-0.3, 0.3), rng() * 3, 0);
      if (rng() > 0.6) K(x).box(st * 0.6, st * 0.4, st * 0.5, lit(pick(Tn.stone)), x + st, y + st * 0.12, z + st * 0.4, 0, rng() * 3, 0);
      note('stone');
    } else if (w === 'branch') {
      K(x).box(rng.range(0.9, 2.2), 0.1, 0.11, lit(Tn.bark), x, y + 0.06, z, 0, rng() * 3, rng.range(-0.1, 0.1));
      if (rng() > 0.5) K(x).box(0.6, 0.07, 0.07, lit(Tn.bark), x + 0.3, y + 0.14, z + 0.2, 0.3, rng() * 3, 0.4);
      note('branch');
    } else if (w === 'puddle') {
      ks.box(rng.range(0.5, 1.2), 0.03, rng.range(0.25, 0.4), lit(Tn.water), x, y + 0.03, z, 0, rule.yaw ?? rng() * 3, 0);
      note('puddle');
    } else if (w === 'tick') {
      // a drawn mark of grass: one short flat stroke a shade off the ground, the way a pen would put texture on a lawn
      const tone = toneAt(x, z);
      const col = tone === 'lush' ? Tn.leaf[0] : tone === 'dry' ? Tn.grass[0] : rng() > 0.5 ? Tn.leaf[2] === Tn.grass[0] ? Tn.leaf[1] : Tn.leaf[2] : Tn.grass[1];
      ks.box(rng.range(0.28, 0.5), 0.05, 0.11, lit(col), x, y + 0.035, z, 0, rule.yaw ?? rng.range(-0.5, 0.5), 0);
      if (rng() > 0.5) ks.box(rng.range(0.18, 0.3), 0.05, 0.1, lit(col), x + 0.22, y + 0.035, z + 0.2, 0, rng.range(-0.5, 0.5), 0);
      note('tick');
    } else if (w === 'molehill') {
      K(x).geo(new THREE.SphereGeometry(0.3, 6, 4).scale(1, 0.5, 1), lit(Tn.earth[0]), x, y + 0.03, z);
      note('molehill');
    } else if (w === 'sapling') L.bush(x, z, { kind: 'sapling', solid: false });
    else if (w === 'bush') L.bush(x, z, { kind: pick(rule.kinds || ['round', 'bramble']), size: rule.size, solid: rule.solid });
  };
  const free = (x, z, rule) => {
    if (x < B.x0 - 6 || x > B.x1 + 6 || z < B.z0 - 6 || z > B.z1 + 6) return false;
    if (rule.in && !inside(rule.in, x, z)) return false;
    if (crops.some((c) => inside(c.rect, x, z))) return false;
    if (solidRects.some((r) => x > r.x0 - 0.3 && x < r.x1 + 0.3 && z > r.z0 - 0.3 && z < r.z1 + 0.3)) return false;
    return true;
  };
  /** Called by build(): run the rules. */
  L.runDressing = () => {
    for (const rule of pending) {
      const cluster = rule.cluster ?? 0.5;
      const gathered = (x, z) => cluster === 0 || drift(x * 0.16 + 3.1, z * 0.16 + 7.7) > cluster * 0.62 || rng() < (1 - cluster) * 0.35;
      const where = rule.where;
      if (['grass', 'lush', 'dry', 'meadow'].includes(where)) {
        const area = rule.in || { x0: B.x0 - 4, x1: B.x1 + 4, z0: B.z0 - 4, z1: B.z1 + 4 };
        const n = Math.round(((area.x1 - area.x0) * (area.z1 - area.z0) / 100) * rule.density);
        for (let i = 0; i < n; i++) {
          const x = rng.range(area.x0, area.x1);
          const z = rng.range(area.z0, area.z1);
          const tone = toneAt(x, z);
          const ok = where === 'meadow' ? tone === 'grass' || tone === 'lush' || tone === 'dry' : tone === where;
          if (!ok || !free(x, z, rule) || !clearOf(x, z, 0.2) || !gathered(x, z)) continue;
          place(rule, x, z);
        }
      } else if (where === 'boundary' || where === 'path' || where === 'rut') {
        const lines = where === 'boundary' ? bounds.map((b) => ({ line: b.line, off: [0.9, rule.within ?? 1.7] })) : paths.filter((p) => (where === 'rut' ? p.kind === 'track' : p.kind !== 'rail')).map((p) => ({ line: p.fine, off: where === 'rut' ? [0.55, 0.85] : [p.def.half + 0.3, p.def.half + (rule.within ?? 1.3)] }));
        for (const { line, off } of lines) {
          let length = 0;
          for (let i = 1; i < line.length; i++) length += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
          const n = Math.round((length / 10) * rule.density);
          for (let i = 0; i < n; i++) {
            const at = 1 + Math.floor(rng() * (line.length - 2));
            const [x0, z0] = line[at];
            const [x1, z1] = line[at + 1] || line[at - 1];
            const len = Math.hypot(x1 - x0, z1 - z0) || 1;
            const side = rng() > 0.5 ? 1 : -1;
            const d = rng.range(off[0], off[1]) * side;
            const x = x0 - ((z1 - z0) / len) * d;
            const z = z0 + ((x1 - x0) / len) * d;
            if (!free(x, z, rule) || !gathered(x, z)) continue;
            if (where !== 'rut' && toneAt(x, z) === 'wet') continue;
            place({ ...rule, yaw: Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2 }, x, z);
          }
        }
      } else if (where === 'water') {
        for (const w of L.wet) {
          const pts = w.kind === 'pond' ? Array.from({ length: 28 }, (_, i) => [w.x + Math.cos(i * 0.224) * w.rx * 1.25, w.z + Math.sin(i * 0.224) * w.rz * 1.25]) : w.line;
          const n = Math.round((pts.length * 1.2 / 10) * rule.density * (w.kind === 'pond' ? 3 : 1));
          for (let i = 0; i < n; i++) {
            const [px, pz] = pts[Math.floor(rng() * pts.length)];
            const x = px + rng.range(-1.1, 1.1);
            const z = pz + rng.range(-1.1, 1.1);
            if (!free(x, z, rule) || toneAt(x, z) === 'wet') continue;
            place(rule, x, z);
          }
        }
      } else if (where === 'crop') {
        for (const c of crops) {
          const r = c.rect;
          const per = 2 * (r.x1 - r.x0 + r.z1 - r.z0);
          const n = Math.round((per / 10) * rule.density);
          for (let i = 0; i < n; i++) {
            const k = rng() * per;
            const w = r.x1 - r.x0;
            const d = r.z1 - r.z0;
            const out = rng.range(0.2, 1.3);
            let x;
            let z;
            if (k < w) { x = r.x0 + k; z = r.z0 - out; } else if (k < w + d) { x = r.x1 + out; z = r.z0 + (k - w); } else if (k < 2 * w + d) { x = r.x0 + (k - w - d); z = r.z1 + out; } else { x = r.x0 - out; z = r.z0 + (k - 2 * w - d); }
            if (rule.in && !inside(rule.in, x, z)) continue;
            place(rule, x, z);
          }
        }
      } else if (where === 'trees') {
        for (const t of trunks) {
          if (rng() > rule.density) continue;
          const a = rng() * 6.28;
          const x = t[0] + Math.cos(a) * rng.range(0.9, 2.4);
          const z = t[1] + Math.sin(a) * rng.range(0.9, 2.4);
          if (free(x, z, rule)) place(rule, x, z);
        }
      } else if (where === 'corner') {
        for (const f of fields) {
          const r = f.rect;
          for (const [cx, cz] of [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]]) {
            if (rng() > rule.density) continue;
            const n = 1 + Math.floor(rng() * 3);
            for (let i = 0; i < n; i++) {
              const x = cx + rng.range(-1.6, 1.6);
              const z = cz + rng.range(-1.6, 1.6);
              if (free(x, z, rule) && clearOf(x, z, 0.6)) place(rule, x, z);
            }
          }
        }
      }
    }
    pending.length = 0;
  };
}
