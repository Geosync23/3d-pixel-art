// Cover for the combat module, as data.
//
// A cover description is one of:
//
//   { kind, ground: true, x, z }                          protection is the ground itself: a foxhole, crater, ditch, the
//                                                         back of a bank. One slot, at (x, z). No blocker is added.
//   { kind, fp: { minX, maxX, minZ, maxZ }, h, tall }     a box. Slots are placed round it (one per ~1.15 m of each side
//                                                         for low cover, one per side for tall). A blocker of height h
//                                                         above the ground is added unless block: false.
//
// Optional on either: id (any value, to find it again), goal (drawn with a hot marker), noEnemy (riflemen never use it),
// noPlayer (the player's taps ignore it), solid: false (stops rounds but a man walks through: sandbags on a lip),
// block: false (the host has already added a blocker for it).
//
// `tall` means a man cannot fire over it and goes to an edge instead (above about 1.4 m).
//
// coverFromLandscape() turns the features a landscape was described with into these descriptions.
import { makeSlots } from '../firefight.js';

/** Sizes of the props a level places: half extents along and across, height, and whether a man can fire over it. */
export const PROP_COVER = {
  trough: { a: 1.0, b: 0.35, h: 0.75, tall: false },
  cart: { a: 1.3, b: 0.7, h: 1.1, tall: false },
  hayrick: { a: 1.6, b: 1.6, h: 2.4, tall: true },
  wagon: { a: 2.5, b: 1.1, h: 2.4, tall: true },
  logs: { a: 1.3, b: 0.5, h: 0.85, tall: false },
  bags: { a: 1.4, b: 0.3, h: 0.95, tall: false },
  crate: { a: 0.6, b: 0.6, h: 0.9, tall: false },
  wreck: { a: 2.15, b: 1.0, h: 1.55, tall: true },
  ruin: { a: 0.65, b: 0.65, h: 2.3, tall: true },
};

// points [[x, z], ...] resampled every `step` metres: [{ x, z, tx, tz }] with the unit tangent at each
const resample = (points, step) => {
  const out = [];
  let carry = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    const tx = (bx - ax) / len;
    const tz = (bz - az) / len;
    let d = carry;
    for (; d <= len; d += step) out.push({ x: ax + tx * d, z: az + tz * d, tx, tz });
    carry = d - len;
  }
  return out;
};

/**
 * Cover descriptions from landscape features. `features` are the same things the level told the landscape, restated:
 *
 *   { kind: 'wall', points, height = 1.1, thick = 0.6, gaps: [{ at: 0..1, width }] }      low: fired over
 *   { kind: 'hedgebank', points, height = 2.4, thick = 1.6, gaps }                        tall: fired round, at gaps and ends
 *   { kind: 'ditch' | 'sunkenLane', points, every = 3 }                                   ground cover along its bed
 *   { kind: 'embankment', points, every = 3.5, drop = 1.15 }                              ground cover on the friendly slope
 *   { kind: 'foxhole' | 'crater' | 'hollow', x, z }                                       ground cover at a point
 *   { kind: 'building', rect: { x0, x1, z0, z1 }, height = 3.2 }                          tall box
 *   { kind: 'trough' | 'cart' | 'hayrick' | 'wagon' | 'logs' | 'bags' | 'crate' | ..., x, z, yaw = 0 }   see PROP_COVER
 *   plus any explicit cover description (anything with `fp` or `ground: true`) passed through untouched
 *
 * o: { heightAt(x, z), axis: { x, z } (unit, from the player's side toward the enemy's; used for embankments),
 *      bounds (optional: line pieces outside it are dropped) }.
 * A wall or hedge at any angle is cut into short pieces, each its own small box, so the boxes follow the line; pieces
 * falling in a gap are left out, and that opening is where a man fires through a hedge.
 * Returns an array of cover descriptions for createFight({ covers }).
 */
export function coverFromLandscape(features, o = {}) {
  const heightAt = o.heightAt || (() => 0);
  const axis = o.axis || { x: 1, z: 0 };
  const inB = (x, z) => !o.bounds || (x >= o.bounds.x0 - 2 && x <= o.bounds.x1 + 2 && z >= o.bounds.z0 - 2 && z <= o.bounds.z1 + 2);
  const out = [];
  for (const f of features) {
    if (f.fp || f.ground) {
      out.push(f);
      continue;
    }
    const extra = { id: f.id, noEnemy: f.noEnemy, noPlayer: f.noPlayer, goal: f.goal };
    if (f.kind === 'wall' || f.kind === 'hedgebank') {
      const tall = f.kind === 'hedgebank' || (f.height ?? 1.1) > 1.4;
      const h = f.height ?? (f.kind === 'hedgebank' ? 2.4 : 1.1);
      const half = (f.thick ?? (f.kind === 'hedgebank' ? 1.6 : 0.6)) / 2;
      const step = 1.2;
      const pts = resample(f.points, step);
      const total = Math.max(1, pts.length - 1) * step;
      pts.forEach((p, i) => {
        const at = (i * step) / total;
        if ((f.gaps || []).some((g) => Math.abs(at - g.at) * total < (g.width ?? 3) / 2)) return;
        if (!inB(p.x, p.z)) return;
        // the piece's box: the segment's own extent, grown by the thickness across it
        const ex = Math.abs(p.tx) * step * 0.5 + Math.abs(p.tz) * half;
        const ez = Math.abs(p.tz) * step * 0.5 + Math.abs(p.tx) * half;
        out.push({ kind: f.kind, tall, h, fp: { minX: p.x - ex, maxX: p.x + ex, minZ: p.z - ez, maxZ: p.z + ez }, piece: true, ...extra });
      });
    } else if (f.kind === 'ditch' || f.kind === 'sunkenLane') {
      for (const p of resample(f.points, f.every ?? 3)) if (inB(p.x, p.z)) out.push({ kind: f.kind, ground: true, x: p.x, z: p.z, ...extra });
    } else if (f.kind === 'embankment') {
      // the place to be is on the friendly slope, just far enough below the crest that a man is hidden and can still
      // come up to fire over it
      const drop = f.drop ?? 1.15;
      for (const p of resample(f.points, f.every ?? 3.5)) {
        const crest = heightAt(p.x, p.z);
        let x = p.x;
        let z = p.z;
        for (let d = 0.4; d < 8; d += 0.4) {
          x = p.x - axis.x * d;
          z = p.z - axis.z * d;
          if (heightAt(x, z) <= crest - drop) break;
        }
        if (inB(x, z) && heightAt(x, z) <= crest - drop * 0.8) out.push({ kind: 'bank', ground: true, x, z, ...extra });
      }
    } else if (f.kind === 'foxhole' || f.kind === 'crater' || f.kind === 'hollow' || f.kind === 'hole' || f.kind === 'scrape') {
      out.push({ kind: f.kind === 'foxhole' ? 'hole' : f.kind, ground: true, x: f.x, z: f.z, ...extra });
    } else if (f.kind === 'building') {
      const r = f.rect;
      out.push({ kind: 'building', tall: true, h: f.height ?? 3.2, fp: { minX: r.x0, maxX: r.x1, minZ: r.z0, maxZ: r.z1 }, ...extra });
    } else if (PROP_COVER[f.kind]) {
      const s = PROP_COVER[f.kind];
      const c = Math.abs(Math.cos(f.yaw || 0));
      const n = Math.abs(Math.sin(f.yaw || 0));
      // the box that bounds the turned prop
      const ex = s.a * c + s.b * n;
      const ez = s.a * n + s.b * c;
      out.push({ kind: f.kind, tall: f.tall ?? s.tall, h: f.height ?? s.h, fp: { minX: f.x - ex, maxX: f.x + ex, minZ: f.z - ez, maxZ: f.z + ez }, ...extra });
    }
  }
  return out;
}

/**
 * Turn descriptions into live cover: fills in x, z, y, slots, and adds the blockers to the collision world.
 * usable(x, z): may anyone stand there (slots elsewhere are dropped). Returns { covers, slots, add(description) }.
 */
export function buildCover(world, heightAt, descriptions, usable) {
  const covers = [];
  const slots = [];
  const add = (d) => {
    const cover = { tall: false, ...d, ground: !!d.ground };
    if (!cover.ground) {
      cover.x = (cover.fp.minX + cover.fp.maxX) / 2;
      cover.z = (cover.fp.minZ + cover.fp.maxZ) / 2;
      if (cover.block !== false && cover.h) {
        cover.blocker = world.addBlock({ x0: cover.fp.minX, x1: cover.fp.maxX, z0: cover.fp.minZ, z1: cover.fp.maxZ, y1: heightAt(cover.x, cover.z) + cover.h, solid: cover.solid !== false, ref: cover });
      }
    }
    cover.y = heightAt(cover.x, cover.z);
    makeSlots(cover, usable);
    for (const s of cover.slots) slots.push(s);
    covers.push(cover);
    return cover;
  };
  for (const d of descriptions) add(d);
  return { covers, slots, add };
}
