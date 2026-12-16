// A tiny collision world for bullets and lines of sight. No physics engine: three kinds of thing can stop a ray.
//
//   ground   a height function, sampled into a grid. A man in a foxhole is protected by the earth itself, because rays are
//            marched against the ground and stop where they dip below it.
//   blocks   axis-aligned boxes with a bottom and a top (a wall, a wreck, a row of sandbags). `solid` blocks also stop walking.
//   chars    hit volumes that follow a character: spheres for chest and head, each belonging to a team.
//
// Nothing in here knows about any particular game. Positions are plain { x, y, z } (THREE.Vector3 works).
// It also holds the walking side of the same boxes: blocked(x, z) and a small corner-graph path finder.

const EPS = 1e-6;

/**
 * opts: ground(x, z) -> y, area { x0, x1, z0, z1 } (the part of the world worth sampling), cell (grid size, default 0.25).
 * Outside the area the ground is taken as flat at y = 0.
 */
export function createWorld(opts) {
  const area = opts.area;
  const cell = opts.cell ?? 0.25;
  const nx = Math.ceil((area.x1 - area.x0) / cell) + 1;
  const nz = Math.ceil((area.z1 - area.z0) / cell) + 1;
  const grid = new Float32Array(nx * nz);
  const blocks = [];
  const chars = [];
  const world = { blocks, chars, area };

  /** Re-sample the ground. Call after the height function's inputs change (a hole was dug). */
  world.rebuildGround = () => {
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) grid[j * nx + i] = opts.ground(area.x0 + i * cell, area.z0 + j * cell);
    }
  };
  world.rebuildGround();

  /** Ground height at a point (bilinear between grid samples). */
  world.heightAt = (x, z) => {
    const fx = (x - area.x0) / cell;
    const fz = (z - area.z0) / cell;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return 0;
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const a = grid[j * nx + i];
    const b = grid[j * nx + i + 1];
    const c = grid[(j + 1) * nx + i];
    const d = grid[(j + 1) * nx + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };

  /**
   * Add a box. { x0, x1, z0, z1, y0, y1, solid, kind, ref }. y0 / y1 are absolute heights.
   * `solid` (default true) means characters cannot walk through it.
   */
  world.addBlock = (b) => {
    const block = { y0: -5, solid: true, kind: 'block', ...b };
    blocks.push(block);
    return block;
  };

  /**
   * Add a character's hit volumes. c = { team, owner, alive() -> bool, volumes(out) }.
   * volumes(out) fills out[0] (chest) and out[1] (head) as { x, y, z, r } and returns out.
   */
  world.addChar = (c) => {
    c._vols = [{ x: 0, y: 0, z: 0, r: 0.3, part: 'chest' }, { x: 0, y: 0, z: 0, r: 0.2, part: 'head' }];
    chars.push(c);
    return c;
  };

  // ---- ray against each kind ----
  const rayBlock = (o, d, max, b) => {
    let t0 = 0;
    let t1 = max;
    for (const [oo, dd, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
      if (Math.abs(dd) < EPS) {
        if (oo < lo || oo > hi) return -1;
        continue;
      }
      let a = (lo - oo) / dd;
      let c = (hi - oo) / dd;
      if (a > c) [a, c] = [c, a];
      if (a > t0) t0 = a;
      if (c < t1) t1 = c;
      if (t0 > t1) return -1;
    }
    return t0;
  };
  const raySphere = (o, d, max, s) => {
    const mx = o.x - s.x;
    const my = o.y - s.y;
    const mz = o.z - s.z;
    const b = mx * d.x + my * d.y + mz * d.z;
    const c = mx * mx + my * my + mz * mz - s.r * s.r;
    if (c > 0 && b > 0) return -1;
    const disc = b * b - c;
    if (disc < 0) return -1;
    const t = Math.max(0, -b - Math.sqrt(disc));
    return t <= max ? t : -1;
  };
  const rayGround = (o, d, max, from = 0) => {
    const STEP = 0.3;
    let prev = from;
    for (let t = from + STEP; t < max + STEP; t += STEP) {
      const tt = Math.min(t, max);
      if (o.y + d.y * tt < world.heightAt(o.x + d.x * tt, o.z + d.z * tt) - 0.02) {
        // refine between the last clear sample and this one
        let lo = prev;
        let hi = tt;
        for (let k = 0; k < 5; k++) {
          const mid = (lo + hi) / 2;
          if (o.y + d.y * mid < world.heightAt(o.x + d.x * mid, o.z + d.z * mid) - 0.02) hi = mid;
          else lo = mid;
        }
        return hi;
      }
      prev = tt;
      if (tt >= max) break;
    }
    return -1;
  };

  /**
   * Cast a ray. o = origin, d = unit direction, max = length.
   * q: { chars (default true), team (volumes of this team are ignored), ignore (a char to skip), ground (default true),
   *      nearFree (ground and blocks closer than this are ignored: for a round whose first metres were already checked clear) }.
   * Returns null or { t, point: { x, y, z }, kind: 'ground' | 'block' | 'char', ref, part }.
   */
  world.raycast = (o, d, max, q = {}) => {
    let best = max;
    let kind = null;
    let ref = null;
    let part = null;
    if (q.ground !== false) {
      const t = rayGround(o, d, max, q.nearFree || 0);
      if (t >= 0 && t < best) {
        best = t;
        kind = 'ground';
      }
    }
    for (const b of blocks) {
      const t = rayBlock(o, d, best, b);
      if (t >= 0 && t < best && !(q.nearFree && t < q.nearFree)) {
        best = t;
        kind = 'block';
        ref = b;
      }
    }
    if (q.chars !== false) {
      for (const c of chars) {
        if (c === q.ignore || (q.team && c.team === q.team) || !c.alive()) continue;
        for (const s of c.volumes(c._vols)) {
          const t = raySphere(o, d, best, s);
          if (t >= 0 && t < best) {
            best = t;
            kind = 'char';
            ref = c;
            part = s.part;
          }
        }
      }
    }
    if (!kind) return null;
    return { t: best, point: { x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best }, kind, ref, part };
  };

  const dir = { x: 0, y: 0, z: 0 };
  /** Distance along a -> b before ground or a block is hit; Infinity if the line is clear. */
  world.losDist = (a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return Infinity;
    dir.x = dx / len;
    dir.y = dy / len;
    dir.z = dz / len;
    const hit = world.raycast(a, dir, len - 0.05, { chars: false });
    return hit ? hit.t : Infinity;
  };
  /** True if nothing but air lies between two points (characters do not count). */
  world.losClear = (a, b) => world.losDist(a, b) === Infinity;

  // ---- walking ----
  /** True if a character of radius `pad` cannot stand at this point because of a solid block. */
  world.blocked = (x, z, pad = 0.3) => blocks.some((b) => b.solid && x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad);

  const segHitsBox = (ax, az, bx, bz, b, pad) => {
    // 2D slab test of the segment against the box grown by pad
    let t0 = 0;
    let t1 = 1;
    for (const [o, d, lo, hi] of [[ax, bx - ax, b.x0 - pad, b.x1 + pad], [az, bz - az, b.z0 - pad, b.z1 + pad]]) {
      if (Math.abs(d) < EPS) {
        if (o <= lo || o >= hi) return false;
        continue;
      }
      let p = (lo - o) / d;
      let q = (hi - o) / d;
      if (p > q) [p, q] = [q, p];
      if (p > t0) t0 = p;
      if (q < t1) t1 = q;
      if (t0 >= t1) return false;
    }
    return true;
  };
  /** True if a straight walk from a to b touches no solid block. */
  world.lineFree = (ax, az, bx, bz, pad = 0.32) => !blocks.some((b) => b.solid && segHitsBox(ax, az, bx, bz, b, pad));

  /**
   * Waypoints from `from` to `to` around solid blocks: a shortest path over the blocks' (grown) corners.
   * Returns [{ x, z }, ...] ending at `to`; a straight line if nothing is in the way or no route exists.
   * inside(x, z) may restrict corners to an allowed area.
   */
  world.findPath = (from, to, inside = null) => {
    if (world.lineFree(from.x, from.z, to.x, to.z)) return [{ x: to.x, z: to.z }];
    const nodes = [{ x: from.x, z: from.z }, { x: to.x, z: to.z }];
    const GROW = 0.5;
    for (const b of blocks) {
      if (!b.solid) continue;
      for (const [x, z] of [[b.x0 - GROW, b.z0 - GROW], [b.x1 + GROW, b.z0 - GROW], [b.x0 - GROW, b.z1 + GROW], [b.x1 + GROW, b.z1 + GROW]]) {
        if (world.blocked(x, z) || (inside && !inside(x, z))) continue;
        nodes.push({ x, z });
      }
    }
    const n = nodes.length;
    const dist = new Array(n).fill(Infinity);
    const prev = new Array(n).fill(-1);
    const done = new Array(n).fill(false);
    dist[0] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || dist[u] === Infinity || u === 1) break;
      done[u] = true;
      for (let v = 0; v < n; v++) {
        if (done[v]) continue;
        const d = dist[u] + Math.hypot(nodes[u].x - nodes[v].x, nodes[u].z - nodes[v].z);
        if (d < dist[v] && world.lineFree(nodes[u].x, nodes[u].z, nodes[v].x, nodes[v].z)) {
          dist[v] = d;
          prev[v] = u;
        }
      }
    }
    if (dist[1] === Infinity) return [{ x: to.x, z: to.z }];
    const path = [];
    for (let i = 1; i > 0; i = prev[i]) path.unshift(nodes[i]);
    return path;
  };

  return world;
}

/** Distance from point p to the segment a-b. */
export function segDist(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const l2 = dx * dx + dy * dy + dz * dz;
  if (l2 < EPS) return Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l2));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t, p.z - a.z - dz * t);
}
