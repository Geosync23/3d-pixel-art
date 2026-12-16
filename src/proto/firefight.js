// Cover-to-cover firefight rules, ported from the Dropship prototype (player.js, combat.js, enemy.js, cover.js makeSlots)
// onto the small collision world in ballistics.js instead of a physics engine.
//
//   makeSlots(cover)         places to kneel around a piece of cover
//   bestSlot(...)            which slot of a tapped cover to run to (Dropship's orderCover scoring)
//   findFirePos(...)         how to get the muzzle clear of your own cover (Dropship's solvePeek / clearFrom)
//   fighter(ch, ...)         adds chest / head points, a lift for peeking out of holes, and path following to a kit character
//   createFirefight(...)     bullets, shared enemy knowledge, the riflemen and the squad director that rations their fire
//
// Conventions: a slot is { pos: { x, z }, normal: { x, z } | null, cover, occupant }. The normal points from the slot toward
// the cover it hides behind. A cover whose protection is the ground itself (a hole, a crater) has one slot and no normal.
import * as THREE from 'three';
import { segDist } from './ballistics.js';

/** Muzzle height above the floor: standing to fire, stretching over the top, and what a hidden man is checked at. */
export const STAND_H = 1.6;
export const STRETCH_H = 1.85;
export const HIDE_H = 0.6;

// ---------- cover slots ----------
/**
 * Fill cover.slots. A cover is { kind, x, z, ground: bool, tall: bool, fp: { minX, maxX, minZ, maxZ }, slots: [] }.
 * Box cover gets slots along each side (one per ~1.15 m for low cover, one for tall), 0.75 m off the face.
 * usable(x, z) drops slots nobody could stand on.
 */
export function makeSlots(cover, usable = () => true) {
  cover.slots = [];
  const add = (x, z, nx, nz) => {
    if (!usable(x, z)) return;
    cover.slots.push({ pos: { x, z }, normal: nx === null ? null : { x: nx, z: nz }, cover, occupant: null });
  };
  if (cover.ground) {
    add(cover.x, cover.z, null, null);
    return cover;
  }
  const fp = cover.fp;
  const OFF = 0.75;
  const side = (len, fn) => {
    const n = cover.tall ? 1 : Math.max(1, Math.round(len / 1.15));
    for (let i = 0; i < n; i++) fn(((i + 0.5) / n - 0.5) * len);
  };
  const cx = (fp.minX + fp.maxX) / 2;
  const cz = (fp.minZ + fp.maxZ) / 2;
  side(fp.maxZ - fp.minZ, (o) => {
    add(fp.minX - OFF, cz + o, 1, 0);
    add(fp.maxX + OFF, cz + o, -1, 0);
  });
  side(fp.maxX - fp.minX, (o) => {
    add(cx + o, fp.minZ - OFF, 0, 1);
    add(cx + o, fp.maxZ + OFF, 0, -1);
  });
  return cover;
}

const _a = { x: 0, y: 0, z: 0 };
const _b = { x: 0, y: 0, z: 0 };

/**
 * Dropship's orderCover: of a cover's free slots, the one that hides you from most threats, faces them, and is nearest the tap.
 * threats: [{ x, y, z }] (eye points). Returns a slot or null.
 */
export function bestSlot(world, cover, who, threats, tap) {
  let best = null;
  let bestScore = -1e9;
  for (const s of cover.slots) {
    if (s.occupant && s.occupant !== who) continue;
    _a.x = s.pos.x;
    _a.z = s.pos.z;
    _a.y = world.heightAt(s.pos.x, s.pos.z) + HIDE_H;
    let hidden = 0;
    let fx = 0;
    let fz = 0;
    for (const t of threats) {
      if (!world.losClear(t, _a)) hidden++;
      fx += t.x - s.pos.x;
      fz += t.z - s.pos.z;
    }
    const fl = Math.hypot(fx, fz) || 1;
    const facing = s.normal ? (fx * s.normal.x + fz * s.normal.z) / fl : 1;
    const score = (threats.length ? hidden / threats.length : 0) * 6 + facing * 4 - Math.hypot(tap.x - s.pos.x, tap.z - s.pos.z) * 0.9;
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

// ---------- getting the muzzle clear of your own cover ----------
const _d = { x: 0, y: 0, z: 0 };
const _o = { x: 0, y: 0, z: 0 };
/**
 * Is the line from a firing position to the aim point clear of whatever he is hiding behind?
 * The bore line plus a margin below and to each side, over the first 3 m, so near-grazes of the cover edge count as blocked.
 */
export function clearFrom(world, x, h, z, aim) {
  _d.x = aim.x - x;
  _d.y = aim.y - h;
  _d.z = aim.z - z;
  const len = Math.hypot(_d.x, _d.y, _d.z);
  if (len < 0.5) return false;
  _d.x /= len;
  _d.y /= len;
  _d.z /= len;
  const reach = Math.min(len - 0.05, 3);
  const lx = -_d.z * 0.15;
  const lz = _d.x * 0.15;
  for (const [ox, oy, oz] of [[0, 0, 0], [0, -0.15, 0], [lx, 0, lz], [-lx, 0, -lz]]) {
    _o.x = x + ox;
    _o.y = h + oy;
    _o.z = z + oz;
    if (world.raycast(_o, _d, reach, { chars: false })) return false;
  }
  return true;
}

/**
 * Dropship's solvePeek. Where can he fire from at this slot?
 *   in the open (no slot)  where he stands
 *   a hole or crater       straight up: he climbs the wall until the rifle clears the lip (out.lift is how far)
 *   low cover              over the top, stretching if needed; otherwise out at an edge
 *   tall cover             slide to the nearer edge and swing out
 * Writes out = { ok, ox, oz (offset from the slot), h (absolute muzzle height), lift } and returns out.ok.
 * walkable(x, z) says whether he may stand at an edge position.
 * accept(x, h, z), if given, is a further test a position must pass (for instance "the target can be seen from here"),
 * so the solver keeps climbing or sidestepping until it finds a position that is both clear and useful.
 */
export function findFirePos(world, slot, aim, walkable, out, accept = null) {
  const pass = (x, h, z) => clearFrom(world, x, h, z, aim) && (!accept || accept(x, h, z));
  const px = slot.pos.x;
  const pz = slot.pos.z;
  // slot.floor: the height a man in this slot stands at when it is not the ground (a balcony, a loft, a tower)
  const floor = slot.floor ?? world.heightAt(px, pz);
  out.ok = false;
  out.ox = 0;
  out.oz = 0;
  out.lift = 0;
  out.h = floor + STAND_H;
  const cover = slot.cover;
  if (!cover) {
    out.ok = true;
    return true;
  }
  if (cover.ground) {
    for (const lift of [0, 0.25, 0.5, 0.75, 1.0, 1.25]) {
      if (!pass(px, floor + STAND_H + lift, pz)) continue;
      out.ok = true;
      out.lift = lift;
      out.h = floor + STAND_H + lift;
      return true;
    }
    // still blocked straight up: step sideways along the lip, across the line of fire, and try again from there
    let bx = aim.x - px;
    let bz = aim.z - pz;
    const bl = Math.hypot(bx, bz) || 1;
    bx /= bl;
    bz /= bl;
    for (const side of [0.6, -0.6, 1.0, -1.0]) {
      const x = px - bz * side;
      const z = pz + bx * side;
      // only where the floor of the hole still is: he does not climb out
      if (world.heightAt(x, z) > floor + 0.5) continue;
      for (const lift of [0.5, 1.0, 1.25]) {
        if (!pass(x, floor + STAND_H + lift, z)) continue;
        out.ok = true;
        out.ox = x - px;
        out.oz = z - pz;
        out.lift = lift;
        out.h = floor + STAND_H + lift;
        return true;
      }
    }
    return false;
  }
  if (!cover.tall) {
    for (const h of [STAND_H, STRETCH_H]) {
      if (!pass(px, floor + h, pz)) continue;
      out.ok = true;
      out.h = floor + h;
      return true;
    }
  }
  const fp = cover.fp;
  const alongX = Math.abs(slot.normal.z) > 0.5;
  const pos = alongX ? px : pz;
  const lo = (alongX ? fp.minX : fp.minZ) - 0.55;
  const hi = (alongX ? fp.maxX : fp.maxZ) + 0.55;
  const cands = [lo - pos, hi - pos].sort((p, q) => Math.abs(p) - Math.abs(q));
  for (const d of cands) {
    if (Math.abs(d) > 3.4) continue;
    const x = px + (alongX ? d : 0);
    const z = pz + (alongX ? 0 : d);
    const h = world.heightAt(x, z) + STAND_H;
    if (!walkable(x, z) || !pass(x, h, z)) continue;
    out.ok = true;
    out.ox = alongX ? d : 0;
    out.oz = alongX ? 0 : d;
    out.h = h;
    return true;
  }
  return false;
}

const _from = { x: 0, y: 0, z: 0 };
/**
 * Automatic elevation: the part of a man that can actually be seen from a firing position, chest first, then head.
 * who has chest(out) and head(out). Writes the point to out and returns 'chest', 'head' or null (out is then left at
 * his head: the top of whatever hides him).
 */
export function visiblePart(world, x, h, z, who, out) {
  _from.x = x;
  _from.y = h;
  _from.z = z;
  who.chest(out);
  if (world.losClear(_from, out)) return 'chest';
  who.head(out);
  if (world.losClear(_from, out)) return 'head';
  return null;
}

// ---------- a kit character that can take part ----------
/**
 * Extends a kit character: lift (raised out of a hole to fire), chest(out) / head(out) from the real bones,
 * follow(path, onArrive), down() (drops and lies still) and hit volumes registered with the world.
 * opts: { world, groundY(x, z), team, owner }.
 */
export function fighter(ch, opts) {
  const { world } = opts;
  ch.lift = 0;
  ch.liftNow = 0;
  ch.fallen = false;
  ch.model.root.rotation.order = 'YXZ';
  ch.groundY = (x, z) => opts.groundY(x, z) + ch.liftNow + (ch.fallen ? 0.18 : 0);
  ch.chest = (out) => {
    ch.model.spine.getWorldPosition(out);
    out.y += 0.36;
    return out;
  };
  ch.head = (out) => ch.model.head.getWorldPosition(out);
  ch.follow = (path, onArrive) => {
    const queue = path.slice();
    const next = () => {
      const p = queue.shift();
      if (!p) {
        if (onArrive) onArrive();
        return;
      }
      ch.goTo(p.x, p.z, next);
    };
    next();
  };
  /** Drop and lie still. */
  ch.down = () => {
    ch.fallen = true;
    ch.stop();
    ch.stance = 'stand';
    ch.faceYaw = null;
  };
  const v = new THREE.Vector3();
  ch.body = world.addChar({
    team: opts.team,
    owner: opts.owner,
    alive: () => !ch.fallen && ch.root.visible,
    volumes: (out) => {
      ch.chest(v);
      out[0].x = v.x;
      out[0].y = v.y;
      out[0].z = v.z;
      out[0].r = 0.34;
      ch.head(v);
      out[1].x = v.x;
      out[1].y = v.y;
      out[1].z = v.z;
      out[1].r = 0.2;
      return out;
    },
  });
  return ch;
}
/** Call every frame for each fighter: eases the lift and lays a fallen man down in three steps. */
export function fighterTick(ch, dt) {
  ch.liftNow += (ch.lift - ch.liftNow) * Math.min(1, dt * 10);
  if (ch.fallen) {
    ch.fallT = (ch.fallT || 0) + dt;
    ch.model.root.rotation.x = -[0.5, 1.0, 1.5][Math.min(2, Math.floor(ch.fallT / 0.09))];
  }
}

// ---------- the firefight ----------
/**
 * opts:
 *   world      from ballistics.js
 *   rng        seeded generator with .range(a, b)
 *   slots      every slot enemies may use (they filter by slot.cover.noEnemy)
 *   player     { x, z, chest(out), head(out), dead, shotT, inCover, sameSlotT, takeHit(dmg, point, dir) }
 *   walkable   (x, z) -> may an enemy stand here
 *   area       { x0, x1, z0, z1 } enemies stay inside
 *   fx         { tracer(from, to, team, hit), muzzle(point, team) }
 *   onNearMiss (origin)      an enemy round passed close to the player; origin is where it was fired from
 *   onEnemyHit (enemy, head) / onEnemyDown(enemy)
 *   front      +1 if enemies hold a line on the +x side of the player (they never take a slot beside or behind him)
 *   axis       { x, z } unit vector from the player's side toward the enemy's, for fights that do not run along x
 *              (overrides front)
 *   allies     () -> [{ ch, down }] the player's squadmates. Riflemen can see them and shoot at them: always when they
 *              can see a squadmate and not the player, and `allyChance` (default 0.3) of the time when they can see both.
 *   enemyDamage  damage of a rifleman's round (default 12);  boltEvery: seconds between his rounds (default 1.7)
 *   maxFiring  (alive) -> how many riflemen may be up and firing at once (default: 1, 2 from three men, +1 per five past eight)
 * A rifleman may be given `fixed = true` (he never leaves his slot: a loft, a balcony) and `blindUntil` (a time before
 * which he neither sees nor hears). A slot may carry `floor`, the height he stands at when that is not the ground.
 * Returns { enemies, intel, director, addEnemy(ch, slot, role), fireBullet(o), update(t, dt), alert }.
 */
export function createFirefight(opts) {
  const { world, rng, player, fx } = opts;
  const front = opts.front ?? 1;
  const axis = opts.axis || { x: front, z: 0 };
  const allyChance = opts.allyChance ?? 0.3;
  const sawAlly = (e, within = 2.2) => !!e.allySeen && !e.allySeen.down && F.time - e.allySeenT < within;
  // extras: other things the player's near misses suppress (a gun crew): { ch, dead, suppress }
  const F = { enemies: [], extras: [], alert: false, time: 0 };
  // What the squad knows: the player's last SEEN or HEARD position. Ground and cover block sight like they block bullets.
  const intel = { pos: { x: player.x, z: player.z }, t: -99, sawT: -99, known: false };
  F.intel = intel;
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vd = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const end = { x: 0, y: 0, z: 0 };

  /**
   * One round. o = { origin, dir, team, dmg, muzzle, spread }. Hitscan: the result is decided now, the tracer is only drawn.
   * Near misses suppress: the player's rounds raise an enemy's `suppress`; enemy rounds call onNearMiss.
   */
  F.fireBullet = (o) => {
    // nearFree: the first metres were checked clear when the firing position was solved, so a round never clips the shooter's own lip
    const hit = world.raycast(o.origin, o.dir, 90, { team: o.team, nearFree: o.nearFree || 0 });
    const t = hit ? hit.t : 90;
    end.x = o.origin.x + o.dir.x * t;
    end.y = o.origin.y + o.dir.y * t;
    end.z = o.origin.z + o.dir.z * t;
    fx.tracer(o.muzzle || o.origin, end, o.team, hit, o.at);
    let hitChar = false;
    if (hit && hit.kind === 'char') {
      hitChar = true;
      hit.ref.owner.takeHit(o.dmg, hit.point, o.dir, hit.part === 'head');
    }
    if (o.team === 'player') {
      for (const list of [F.enemies, F.extras]) {
        for (const e of list) {
          if (!e.dead && segDist(e.ch.chest(vc), o.origin, end) < 1.5) e.suppress = Math.min(1.6, e.suppress + 0.45);
        }
      }
    } else if (!hitChar && !player.dead && segDist(player.chest(vc), o.origin, end) < 1.3) {
      opts.onNearMiss?.(o.origin);
    }
    return hit;
  };

  // aim at the man himself only while someone can actually see him; otherwise at where he was last seen
  const aimPoint = (out) => {
    if (F.time - intel.sawT < 0.45) return player.chest(out);
    return out.set(intel.pos.x, world.heightAt(intel.pos.x, intel.pos.z) + 1.0, intel.pos.z);
  };
  const sawMe = (e, within = 2.2) => F.time - e.seeT < within;

  // ---- squad brain: rations who may shoot, keeps people shifting between cover, and only occasionally pushes the line ----
  const director = { tokens: new Set(), advT: rng.range(16, 22), moveT: rng.range(5, 7), max: 2, seeT: 0.7 };
  F.director = director;
  director.take = (e) => {
    // nobody opens fire on a man he cannot see: the player, or one of the player's squad
    if (!F.alert || !(sawMe(e) || sawAlly(e))) return false;
    if (director.tokens.has(e)) return true;
    if (director.tokens.size >= director.max) return false;
    director.tokens.add(e);
    return true;
  };
  director.release = (e) => director.tokens.delete(e);
  director.update = (dt) => {
    const all = F.enemies.filter((e) => !e.dead);
    // a man who is blind for now (F.blind) neither sees nor hears: he is looking the other way, or deafened by his own gun
    const awake = all.filter((e) => !(F.time < (e.blindUntil || 0)));
    // sight and sound: someone has to actually see the player (chest or head, past ground and cover) or hear his rifle
    director.seeT -= dt;
    if (director.seeT <= 0 && all.length && !player.dead) {
      director.seeT = 0.2;
      let seen = false;
      player.chest(va);
      player.head(vb);
      const squad = opts.allies ? opts.allies().filter((A) => !A.down) : [];
      let squadSeen = false;
      for (const e of awake) {
        vc.set(e.ch.x, e.ch.y + 1.5, e.ch.z);
        if (vc.distanceTo(va) < 45 && (world.losClear(vc, va) || world.losClear(vc, vb))) {
          e.seeT = F.time;
          seen = true;
        }
        // and the squad: the nearest squadmate this man has a line to
        let nearest = null;
        let nearD = 45;
        for (const A of squad) {
          const d = Math.hypot(A.ch.x - e.ch.x, A.ch.z - e.ch.z);
          if (d >= nearD) continue;
          A.ch.chest(vd);
          if (!world.losClear(vc, vd)) {
            A.ch.head(vd);
            if (!world.losClear(vc, vd)) continue;
          }
          nearest = A;
          nearD = d;
        }
        if (nearest) {
          e.allySeen = nearest;
          e.allySeenT = F.time;
          squadSeen = true;
        }
      }
      // a squadmate in plain view starts the fight as surely as the player does
      if (squadSeen && !intel.known) {
        intel.known = true;
        F.alert = true;
        opts.onAlert?.(true);
      }
      const heard = !seen && F.time - player.shotT < 0.6 && awake.some((e) => Math.hypot(e.ch.x - player.x, e.ch.z - player.z) < 40);
      if (seen) {
        intel.pos.x = player.x;
        intel.pos.z = player.z;
        intel.t = intel.sawT = F.time;
      } else if (heard) {
        // gunfire gives a rough direction, never a target
        intel.pos.x = player.x + rng.range(-2, 2);
        intel.pos.z = player.z + rng.range(-2, 2);
        intel.t = F.time;
      }
      if ((seen || heard) && !intel.known) {
        intel.known = true;
        F.alert = true;
        opts.onAlert?.(seen);
      }
    }
    if (!all.length || player.dead || !F.alert) return;
    // how many may be up and firing at once: one, two from three men, and one more for every five beyond eight
    director.max = opts.maxFiring ? opts.maxFiring(all.length) : all.length >= 3 ? 2 + Math.max(0, Math.floor((all.length - 4) / 5)) : 1;
    const ready = all.filter((e) => e.state === 'cover' && e.suppress < 0.5 && !e.order);
    const moving = all.some((e) => e.state === 'move');
    // one at a time, someone breaks cover and runs to a neighbouring position
    director.moveT -= dt;
    if (director.moveT <= 0 && ready.length && !moving) {
      director.moveT = rng.range(5.5, 9);
      const e = ready[Math.floor(rng() * ready.length)];
      e.order = 'shuffle';
      e.timer = Math.min(e.timer, 0.4);
    }
    director.advT -= dt;
    if (director.advT <= 0 && ready.length && !moving) {
      director.advT = rng.range(16, 24);
      const far = (e) => Math.hypot(e.ch.x - intel.pos.x, e.ch.z - intel.pos.z);
      ready.sort((p, q) => far(q) - far(p));
      const e = ready[0];
      if (far(e) > 13) {
        e.order = 'advance';
        e.timer = Math.min(e.timer, 0.4);
      }
    }
  };

  // ---- a rifleman ----
  const fire = { ok: false, ox: 0, oz: 0, h: 0, lift: 0 };
  class Enemy {
    constructor(ch, slot) {
      this.ch = ch;
      this.hp = 100;
      this.dead = false;
      this.state = 'cover';
      this.slot = slot;
      slot.occupant = this;
      this.suppress = 0;
      this.evalT = rng.range(1, 2);
      this.timer = rng.range(1, 2.5);
      this.idealRange = rng.range(12, 17);
      this.peek = false;
      this.peekOff = { x: 0, z: 0 };
      this.peekH = 0;
      this.aimP = new THREE.Vector3();
      this.burst = 0;
      this.fireCd = 0;
      this.order = null;
      this.blocked = 0;
      this.seeT = -99;
      // the squadmate he last had a line to, and when; the one he has chosen to shoot at this time up (or null: the player)
      this.allySeen = null;
      this.allySeenT = -99;
      this.victim = null;
      this.reevalT = 4;
      this.stuckT = 0;
      // true while he is up and about to fire: the host draws the warning
      this.telegraph = false;
    }
    releaseSlot() {
      if (this.slot && this.slot.occupant === this) this.slot.occupant = null;
      this.slot = null;
    }
    toCover(t) {
      this.state = 'cover';
      this.timer = t ?? rng.range(2.2, 4.2);
      this.peek = false;
      this.telegraph = false;
      this.victim = null;
      director.release(this);
    }
    // Dropship's pickSlot: cover must actually block the player's view, sit near this man's preferred range, face the
    // player, and not crowd another man. Never beside or behind the player.
    pickSlot(force, shuffle) {
      const P = intel.pos;
      const me = this.ch;
      let best = null;
      let bestScore = -1e9;
      va.set(P.x, world.heightAt(P.x, P.z) + 1.5, P.z);
      for (const s of opts.slots) {
        if (s.cover.noEnemy || (s.occupant && s.occupant !== this)) continue;
        if (force && s === this.slot) continue;
        const d = Math.hypot(s.pos.x - P.x, s.pos.z - P.z);
        if (d < 8) continue;
        if ((s.pos.x - P.x) * axis.x + (s.pos.z - P.z) * axis.z < 6) continue;
        const toMe = Math.hypot(s.pos.x - me.x, s.pos.z - me.z);
        if (shuffle && (s.cover === this.slot?.cover || toMe > 11)) continue;
        const facing = s.normal ? ((P.x - s.pos.x) * s.normal.x + (P.z - s.pos.z) * s.normal.z) / d : 1;
        if (facing < 0.3) continue;
        vb.set(s.pos.x, world.heightAt(s.pos.x, s.pos.z) + HIDE_H, s.pos.z);
        if (world.losClear(va, vb)) continue;
        let score = 10 - Math.abs(d - this.idealRange) * 0.55 - toMe * 0.16 + rng.range(-1, 1) + facing * 1.5;
        for (const o of F.enemies) {
          if (o !== this && !o.dead && o.slot && Math.hypot(o.slot.pos.x - s.pos.x, o.slot.pos.z - s.pos.z) < 2.2) score -= 2.5;
        }
        if (score > bestScore) {
          bestScore = score;
          best = s;
        }
      }
      if (!best) {
        // nothing usable: hold a spot in the open at range
        let dx = me.x - P.x;
        let dz = me.z - P.z;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl;
        dz /= dl;
        const A = opts.area;
        // twelve metres off toward where he already is, and never less than eight metres up the axis from the player
        let wx = P.x + dx * 12;
        let wz = P.z + dz * 11;
        const along = (wx - P.x) * axis.x + (wz - P.z) * axis.z;
        if (along < 8) {
          wx += axis.x * (8 - along);
          wz += axis.z * (8 - along);
        }
        const x = THREE.MathUtils.clamp(wx, A.x0 + 1, A.x1 - 1);
        const z = THREE.MathUtils.clamp(wz, A.z0 + 1, A.z1 - 1);
        best = { pos: { x, z }, normal: { x: -dx, z: -dz }, cover: null, pseudo: true, occupant: null };
      }
      this.releaseSlot();
      this.slot = best;
      best.occupant = this;
      this.state = 'move';
      this.peek = false;
      this.telegraph = false;
      this.stuckT = 0;
      director.release(this);
      this.ch.lift = 0;
      this.ch.stance = 'combat';
      this.ch.gait = 'run';
      this.ch.faceYaw = null;
      this.ch.follow(world.findPath(me, best.pos, opts.walkable), () => {
        this.arrived = true;
      });
      this.arrived = false;
      return best;
    }
    slotGood() {
      const s = this.slot;
      if (!s) return false;
      if (s.pseudo) return this.reevalT > 0;
      const P = intel.pos;
      if (Math.hypot(P.x - s.pos.x, P.z - s.pos.z) < 4) return false;
      va.set(P.x, world.heightAt(P.x, P.z) + 1.5, P.z);
      vb.set(s.pos.x, world.heightAt(s.pos.x, s.pos.z) + HIDE_H, s.pos.z);
      return !world.losClear(va, vb);
    }
    takeHit(dmg, point, dir, head) {
      if (this.dead) return;
      this.hp -= dmg * (head ? 3 : 1);
      this.suppress = 1.4;
      opts.onEnemyHit?.(this, head);
      if (this.hp <= 0) {
        this.dead = true;
        this.state = 'dead';
        this.telegraph = false;
        this.releaseSlot();
        director.release(this);
        this.ch.lift = 0;
        this.ch.down();
        opts.onEnemyDown?.(this);
      } else if (this.state === 'aim' || this.state === 'fire') {
        this.toCover(rng.range(0.8, 1.6));
      }
    }
    // lay the rifle: on the squadmate he has picked, or on the player (or where the player was last seen)
    aimNow() {
      if (this.victim) this.victim.ch.chest(this.aimP);
      else aimPoint(this.aimP);
    }
    solve() {
      // while he can be seen, look for a position the player can really be hit from; failing that, any clear one
      const who = this.victim ? this.victim.ch : player;
      const seeing = this.victim ? true : F.time - intel.sawT < 0.45;
      const sees = (x, h, z) => visiblePart(world, x, h, z, who, vc) !== null;
      let ok = seeing && findFirePos(world, this.slot, this.aimP, opts.walkable, fire, sees);
      if (!ok) ok = findFirePos(world, this.slot, this.aimP, opts.walkable, fire);
      this.peekOff.x = fire.ox;
      this.peekOff.z = fire.oz;
      this.peekH = fire.h;
      this.peekLift = fire.lift;
      return ok;
    }
    shoot(at) {
      const ch = this.ch;
      this.aimNow();
      va.set(ch.x, this.peekH, ch.z);
      // automatic elevation: the part of him that shows, not the centre of a body that is behind something
      if (this.victim) visiblePart(world, va.x, va.y, va.z, this.victim.ch, this.aimP);
      else if (F.time - intel.sawT < 0.45) visiblePart(world, va.x, va.y, va.z, player, this.aimP);
      vb.subVectors(this.aimP, va).normalize();
      const sp = 0.055;
      vb.x += rng.range(-sp, sp);
      vb.y += rng.range(-sp, sp) * 0.7;
      vb.z += rng.range(-sp, sp);
      vb.normalize();
      vc.copy(va).addScaledVector(vb, 0.9);
      const hit = F.fireBullet({ origin: va, dir: vb, team: 'enemy', dmg: opts.enemyDamage ?? 12, muzzle: vc, nearFree: 2.5, at });
      if (hit && hit.t < 2.2 && hit.kind !== 'char') this.blocked++;
      fx.muzzle(vc, 'enemy');
    }
    update(dt) {
      const ch = this.ch;
      if (this.dead) return;
      this.suppress = Math.max(0, this.suppress - dt * 0.5);
      this.reevalT -= dt;
      const slot = this.slot;
      switch (this.state) {
        case 'move':
          if (this.arrived) {
            this.state = 'cover';
            this.timer = rng.range(0.4, 1.3);
            this.reevalT = 4;
          } else if (slot.occupant !== this) {
            this.pickSlot();
          } else if (!ch.moving) {
            // the kit's walker gives up when wedged; take another slot
            this.stuckT += dt;
            if (this.stuckT > 0.8) this.pickSlot(true);
          }
          break;
        case 'cover': {
          this.peek = false;
          if (player.dead || !F.alert) break;
          this.timer -= dt * (this.suppress > 0.6 ? 0.15 : 1);
          this.evalT -= dt;
          if (this.evalT <= 0) {
            this.evalT = rng.range(0.9, 1.5);
            if (!this.fixed && (!this.slotGood() || this.blocked >= 4)) {
              this.blocked = 0;
              this.pickSlot(true);
              break;
            }
          }
          if (this.timer <= 0) {
            // a man with a fixed post (a loft, a balcony) never leaves it
            if (this.fixed) this.order = null;
            if (this.order === 'advance') {
              this.order = null;
              this.idealRange = Math.max(10, this.idealRange - 2.5);
              this.pickSlot(true);
              break;
            }
            if (this.order === 'shuffle') {
              this.order = null;
              this.pickSlot(true, true);
              break;
            }
            if (director.take(this)) {
              // who to shoot at: the player, unless only a squadmate is in view, or now and then when both are
              this.victim = sawAlly(this) && (!sawMe(this) || rng() < allyChance) ? this.allySeen : null;
              this.aimNow();
              if (this.solve()) {
                this.state = 'aim';
                this.t = rng.range(0.7, 1.05);
                this.burst = 2 + Math.floor(rng() * 2);
                this.peek = true;
              } else {
                director.release(this);
                this.blocked += 2;
                this.timer = 0.6;
              }
            } else {
              this.timer = 0.3;
            }
          }
          break;
        }
        case 'aim':
          this.aimNow();
          this.t -= dt;
          this.telegraph = true;
          if (player.dead || !(this.victim ? !this.victim.down : sawMe(this, 2.6))) {
            this.toCover();
            break;
          }
          if (this.t <= 0) {
            this.state = 'fire';
            this.fireCd = 0;
          }
          break;
        case 'fire':
          this.aimNow();
          this.fireCd -= dt;
          if (player.dead || !(this.victim ? !this.victim.down : sawMe(this, 3))) {
            this.toCover();
            break;
          }
          if (this.fireCd <= 0) {
            // the round's exact time: the frame's time less what the countdown overshot by
            this.shoot(F.time + this.fireCd);
            this.burst--;
            // a bolt to work between rounds; added, not set, so the remainder carries and the beat stays even
            this.fireCd += opts.boltEvery ?? 1.7;
            if (this.burst <= 0) this.toCover();
          }
          break;
        default:
          break;
      }
      // body: down behind the cover, or up at the firing position
      if (this.state !== 'move' && this.state !== 'dead' && this.slot) {
        const up = this.peek;
        const tx = this.slot.pos.x + (up ? this.peekOff.x : 0);
        const tz = this.slot.pos.z + (up ? this.peekOff.z : 0);
        const k = 1 - Math.exp(-12 * dt);
        ch.x += (tx - ch.x) * k;
        ch.z += (tz - ch.z) * k;
        ch.lift = up ? this.peekLift || 0 : 0;
        ch.stance = up ? 'combat' : this.suppress > 0.6 ? 'duck' : this.slot.pseudo && !this.fixed ? 'combat' : 'kneel';
        const fx0 = (up ? this.aimP.x : intel.pos.x) - ch.x;
        const fz0 = (up ? this.aimP.z : intel.pos.z) - ch.z;
        ch.faceYaw = Math.atan2(fx0, fz0);
      }
    }
  }

  /** Put a rifleman into the fight, already settled in a slot. */
  F.addEnemy = (ch, slot) => {
    const e = new Enemy(ch, slot);
    ch.body.owner = e;
    ch.place(slot.pos.x, slot.pos.z);
    ch.stance = 'kneel';
    F.enemies.push(e);
    return e;
  };

  F.update = (t, dt) => {
    F.time = t;
    // the fight is over: everyone stays where he is
    if (F.over) return;
    director.update(dt);
    for (const e of F.enemies) e.update(dt);
  };
  return F;
}
