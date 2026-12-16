// COMBAT — a self-contained cover-and-fire fight that a level can start on its own ground and throw away afterwards.
//
//   const fight = createFight(app, { heightAt, bounds, covers, player: { ch }, squad, makeEnemy, enemies, ... });
//   app.onTick((t, dt) => fight.update(dt));          // the host calls update once a frame
//   fight.on('won', (stats) => { fight.dispose(); ... });
//
// The level owns the ground, the scenery, the player's and the squad's characters, the camera and the HUD. The fight
// borrows the characters, and owns for as long as it lasts: the collision world, cover slots, the riflemen and their
// director, the machine guns, the squad's fighting, the player's controls, suppression, health, bullets and their
// effects, the markers that make it readable, and a camera-feel object the host's camera can apply.
// dispose() removes every object, listener and DOM node it added and hands the characters back where they stand.
//
// The rules are the Dropship prototype's, ported in firefight.js (slots, firing positions, riflemen, director) and
// ballistics.js (rays against ground, boxes and people). docs/COMBAT_MODULE.md is the reference for everything here.
import * as THREE from 'three';
import { createWorld } from '../ballistics.js';
import { bestSlot, findFirePos, visiblePart, fighter, fighterTick, createFirefight, STAND_H } from '../firefight.js';
import { createCameraFeel } from '../camera-feel.js';
import { PLAYER_WEAPONS, OTHER_WEAPONS } from '../ww2-weapons.js';
import { buildCover, coverFromLandscape, PROP_COVER } from './cover.js';

export { coverFromLandscape, PROP_COVER };
export { createFightCamera } from './camera.js';
export { createFightHud } from './hud.js';

// colours of the things the fight draws, as hex. The defaults are the WWII ramps; a host on another palette passes its own.
const COLORS = {
  tracerPlayer: 0xfff0b0, tracerEnemy: 0xf8bc4e, flash: 0xfff0b0, flashLight: 0xf8bc4e,
  dirt: [0x94805e, 0x766044], chip: [0xb0bcc2, 0x8796a0],
  warn: 0xe07a26, pale: 0xd8dfdf, squad: 0xb0bcc2, hot: 0xf8bc4e,
};
// what the men say, by key. A host replaces any of these with opts.lines, or all speech with opts.bark.
const LINES = {
  near: 'Close. Too close. Move.',
  nearCover: 'That one was looking for me.',
  alert: 'They have seen me.',
  heard: 'They heard that. They know roughly where.',
  enemyDown: 'He dropped. I did not see his face.',
  cover: 'Down. Breathe. Count the bursts.',
  coverGround: 'Down. Below the ground it is almost quiet.',
  goal: 'Got you. Easy. Stay down. We are nearly through.',
  clip: 'Eight rounds, then the clip rings out. Everyone hears that.',
  pinned: 'No. Not through that. Back, and another way round.',
  dig: 'Soft ground. A scrape is better than nothing.',
  restart: 'Not like that. Again, and slower.',
  dragged: 'I have you. Stay down a minute.',
  wave: 'More of them coming up.',
  gunSilenced: 'The gun has stopped.',
  quiet: 'Nobody is shooting. I had forgotten what that was like.',
  allyHit: 'I am hit. I am all right. Go on.',
  covering: 'Covering. Go when you like.',
  bound0: 'Coming up on your left.',
  bound1: 'Moving. Do not wait for me.',
};
const TUNING = {
  playerHp: 100, regenAfter: 3.5, regenRate: 20,
  enemyHp: 100, enemyDamage: 12, boltEvery: OTHER_WEAPONS.bolt.every, allyChance: 0.3,
  squadDamage: 12, squadEvery: OTHER_WEAPONS.squad.every, squadHp: 100,
  gunDamage: 9, gunEvery: OTHER_WEAPONS.mg.every,
};
const silent = new Proxy({}, { get: () => () => {} });

/**
 * Start a fight. See docs/COMBAT_MODULE.md for every option; in short:
 *   heightAt(x, z)   the ground, shared with the level                bounds { x0, x1, z0, z1 }   where the player may go
 *   covers           cover descriptions (./cover.js)                  blockers  extra boxes that stop rounds
 *   axis { x, z }    unit vector from the player's side toward the enemy's (default +x)
 *   player { ch, start }      the player's kit character; start: index into covers, { x, z }, or omitted (where he stands)
 *   squad [{ ch, name, color, start }]                                borrowed squadmates
 *   makeEnemy(kind, x, z)     returns a kit character for a 'rifleman' or 'gunner'
 *   enemies [{ cover | at }]  riflemen in place at the start          guns [{ at, lane, ... }]   crewed machine guns
 *   waves [{ when, from, count }]                                     reinforcements
 *   objectives [{ type, ... }]   eliminate | silence | reach | hold | protect, in order
 *   weapons, weapon           the player's weapon table and starting key
 *   onDown 'restart' | 'drag'    dig(x, z) (omit to disable digging in)
 *   sound, bark, lines, colors, feel, markers, input, tuning
 */
export function createFight(app, opts) {
  const { scene, T, G } = app;
  const rng = opts.rng || app.rng;
  const heightAt = opts.heightAt;
  const BOUNDS = opts.bounds;
  const axis = opts.axis || { x: 1, z: 0 };
  const C = { ...COLORS, ...opts.colors };
  const TEXT = { ...LINES, ...opts.lines };
  const TUNE = { ...TUNING, ...opts.tuning };
  const WEAPONS = opts.weapons || PLAYER_WEAPONS;
  const snd = opts.sound || silent;
  const showMarkers = opts.markers !== false;

  // ---- bookkeeping for dispose(): everything added to the scene, the page and the event system ----
  const owned = [];
  const own = (obj, parent = scene) => {
    parent.add(obj);
    owned.push(obj);
    return obj;
  };
  const listeners = [];
  const listen = (target, type, fn, o) => {
    target.addEventListener(type, fn, o);
    listeners.push([target, type, fn, o]);
  };
  const dom = [];
  const handlers = new Map();
  const emit = (name, data) => {
    for (const fn of handlers.get(name) || []) fn(data);
  };
  const said = new Set();
  // who: null for the player, or a squadmate object { name, color, ch }
  const bark = (key, who = null, once = true, textKey = key) => {
    const text = TEXT[textKey];
    if (!text) return;
    if (once) {
      if (said.has(key)) return;
      said.add(key);
    }
    if (opts.bark) opts.bark({ key, text, who, once });
    emit('bark', { key, text, who });
  };

  // ---- the collision world: ground you can be below, and boxes that stop rounds ----
  const pad = opts.worldPad ?? 8;
  const worldArea = opts.worldArea || { x0: BOUNDS.x0 - pad, x1: BOUNDS.x1 + pad, z0: BOUNDS.z0 - pad, z1: BOUNDS.z1 + pad };
  const world = createWorld({ ground: heightAt, area: worldArea, cell: opts.cell ?? 0.25 });
  for (const b of opts.blockers || []) {
    world.addBlock({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y1: heightAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) + b.h, solid: b.solid !== false });
  }

  // ---- where people may stand ----
  const inBounds = (x, z) => x >= BOUNDS.x0 && x <= BOUNDS.x1 && z >= BOUNDS.z0 && z <= BOUNDS.z1;
  const hostBlocked = opts.blocked || (() => false);
  const blocked = (x, z) => !inBounds(x, z) || world.blocked(x, z) || hostBlocked(x, z);
  const ENEMY_AREA = opts.enemyBounds || BOUNDS;
  const enemyWalkable = (x, z) => x >= ENEMY_AREA.x0 && x <= ENEMY_AREA.x1 && z >= ENEMY_AREA.z0 && z <= ENEMY_AREA.z1 && !world.blocked(x, z) && !hostBlocked(x, z);
  const walkOK = (x, z) => !blocked(x, z);
  // distance up the fight's axis: how far toward the enemy a point is
  const along = (x, z) => x * axis.x + z * axis.z;

  // ---- cover and its slots ----
  // every blocker goes in before any slot is made, so a slot is never placed inside a neighbour
  const descriptions = opts.covers || [];
  for (const d of descriptions) {
    if (d.ground || d.block === false || !d.h) continue;
    const cx = (d.fp.minX + d.fp.maxX) / 2;
    const cz = (d.fp.minZ + d.fp.maxZ) / 2;
    world.addBlock({ x0: d.fp.minX, x1: d.fp.maxX, z0: d.fp.minZ, z1: d.fp.maxZ, y1: heightAt(cx, cz) + d.h, solid: d.solid !== false });
  }
  const usable = (x, z) => enemyWalkable(x, z) || (inBounds(x, z) && !hostBlocked(x, z));
  const built = buildCover(world, heightAt, descriptions.map((d) => ({ ...d, block: false })), usable);
  const covers = built.covers;
  const slots = built.slots;
  const dressCover = (cover) => {
    // the level of the ground round it: a hole's marker and its tap target sit at the rim, not at the bottom
    let rim = cover.y;
    if (cover.ground) for (const [dx, dz] of [[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]]) rim = Math.max(rim, heightAt(cover.x + dx, cover.z + dz));
    cover.rimY = rim;
    if (!showMarkers) return cover;
    // a small diamond floats above cover; it blinks slowly, in steps
    cover.marker = own(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), G(cover.goal ? C.hot : C.pale, cover.goal ? 1.5 : 1.2)));
    if (cover.goal) cover.marker.scale.setScalar(1.4);
    cover.marker.position.set(cover.x, rim + (cover.tall ? 3.1 : 2.5), cover.z);
    cover.marker.visible = false;
    return cover;
  };
  covers.forEach(dressCover);

  // ---- the player ----
  const sol = opts.player.ch;
  const borrowed = [];
  const borrow = (ch) => {
    borrowed.push({ ch, groundY: ch.groundY, blocked: ch.blocked, stance: ch.stance, gait: ch.gait, speed: ch.speed, faceYaw: ch.faceYaw, order: ch.model.root.rotation.order });
    return ch;
  };
  borrow(sol);
  let ARM = WEAPONS.find((w) => w.key === opts.weapon) || WEAPONS[0];
  const PL = {
    hp: TUNE.playerHp,
    ammo: ARM.mag,
    reloadT: 0,
    // the slot he is heading for or sitting in; inCover once he has arrived
    slot: null,
    inCover: false,
    lastSlot: null,
    // trigger: a held finger, or a short burst from a tap
    fireHeld: false,
    burstLeft: 0,
    finger: null,
    target: null,
    aim: new THREE.Vector3(),
    // where the finger points, lifted to chest height: used when no hostile is near the line
    fingerAim: new THREE.Vector3(),
    hasAim: false,
    heat: 0,
    // peeking = up at a firing position; peekOK = that position has a clean line
    peeking: false,
    peekOK: false,
    peek: { ok: false, ox: 0, oz: 0, h: 0, lift: 0 },
    peekT: 0,
    peekHold: 0,
    sinceHit: 10,
    sameSlotT: 0,
    shotT: -99,
    dead: false,
    // pinned in cover: head down, no firing until it eases
    pinnedDown: false,
    get x() { return sol.x; },
    get z() { return sol.z; },
    chest: (out) => sol.chest(out),
    head: (out) => sol.head(out),
  };
  fighter(sol, { world, groundY: heightAt, team: 'player', owner: PL });
  sol.blocked = blocked;
  sol.gait = 'run';
  sol.speed = opts.player.speed ?? 5.0;
  const startOf = (start) => {
    if (typeof start === 'number') return covers[start].slots[0];
    return null;
  };
  const entrySlot = startOf(opts.player.start);
  const entryAt = entrySlot ? entrySlot.pos : opts.player.start && typeof opts.player.start === 'object' ? opts.player.start : { x: sol.x, z: sol.z };
  if (entrySlot) {
    PL.slot = entrySlot;
    PL.inCover = true;
    PL.lastSlot = entrySlot;
    entrySlot.occupant = PL;
  }
  sol.place(entryAt.x, entryAt.z);
  sol.stance = 'kneel';

  const S = {
    // 0..1; at 1 in the open he is driven back, in cover he cannot get his head up
    pinned: 0,
    // 'free' | 'driven' (running back, input ignored) | 'down' (hit; fading) | 'won' | 'lost'
    mode: 'free',
    paused: false,
    burst: false,
    nearMisses: 0,
    done: false,
    objective: 0,
    objT: 0,
    stats: { t0: -1, shots: 0, hits: 0, taken: 0, restarts: 0 },
    covers,
    slots,
    world,
    soldier: sol,
    player: PL,
    note: '',
    weapons: WEAPONS,
    weapon: ARM,
    // simulation time of every round the player fires (a headless check measures the intervals)
    shotLog: [],
  };
  let noteT = 0;
  const note = (text, seconds = 1.4) => {
    S.note = text;
    noteT = seconds;
    emit('note', text);
  };

  // camera feel (camera-feel.js): the fight feeds it; the host's camera applies it (see createFightCamera)
  const feel = opts.feelObject || createCameraFeel({ strength: opts.feel ?? 0.5, orbit: { yaw: THREE.MathUtils.degToRad(12) } });
  S.feel = feel;

  // ---------- bullets you can see: tracers, muzzle flashes, dirt and chips ----------
  const tracerMat = { player: G(C.tracerPlayer, 1.6), enemy: G(C.tracerEnemy, 1.7) };
  const tracers = [];
  for (let i = 0; i < 20; i++) {
    const mesh = own(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1), tracerMat.enemy));
    mesh.visible = false;
    tracers.push({ mesh, from: new THREE.Vector3(), to: new THREE.Vector3(), age: 0, life: 0, live: false, hit: null });
  }
  const dirt = C.dirt.map((c) => T(c));
  const chip = C.chip.map((c) => T(c));
  const puffs = [];
  for (let i = 0; i < 14; i++) {
    const group = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const clod = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), dirt[j === 0 ? 0 : 1]);
      clod.position.set((j - 1) * 0.28, 0, (j % 2) * 0.2);
      group.add(clod);
    }
    const spark = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.3), G(C.flash, 1.5));
    group.add(spark);
    group.visible = false;
    own(group);
    puffs.push({ group, spark, age: 0, live: false });
  }
  const impact = (point, kind) => {
    const puff = puffs.find((q) => !q.live) || puffs[0];
    puff.live = true;
    puff.age = 0;
    puff.group.position.set(point.x, point.y, point.z);
    // dirt jumps from ground, pale chips from stone and steel
    for (let j = 0; j < 3; j++) puff.group.children[j].material = (kind === 'block' ? chip : dirt)[j === 0 ? 0 : 1];
    puff.group.visible = true;
  };
  // muzzle flashes: a few pooled glow stars and ONE pooled light, shown for a single step
  const flashes = [];
  for (let i = 0; i < 4; i++) {
    const mesh = new THREE.Group();
    for (const [w, h, d] of [[0.62, 0.16, 0.16], [0.16, 0.62, 0.16], [0.16, 0.16, 0.62]]) mesh.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), G(C.flash, 1.7)));
    mesh.visible = false;
    own(mesh);
    flashes.push({ mesh, t: 0 });
  }
  const muzzleLight = own(new THREE.PointLight(C.flashLight, 0, 9, 1.5));
  let muzzleT = 0;
  let flashI = 0;
  const fxApi = {
    tracer(from, to, team, hit, at) {
      // every round in the fight passes here, so this is where it is heard: one sound a round, at the round's own time
      snd.shot(S.playerShot ? 'player' : S.gunShot ? 'gun' : team === 'player' ? 'squad' : 'rifleman', from, at, ARM.key);
      const tr = tracers.find((q) => !q.live) || tracers[0];
      tr.live = true;
      tr.age = 0;
      tr.from.copy(from);
      tr.to.set(to.x, to.y, to.z);
      const len = tr.from.distanceTo(tr.to);
      tr.life = Math.max(0.05, len / 95);
      tr.mesh.material = tracerMat[team] || tracerMat.enemy;
      tr.mesh.scale.z = Math.min(3.6, Math.max(0.8, len * 0.5));
      tr.mesh.position.copy(tr.from);
      tr.mesh.lookAt(tr.to);
      tr.hit = hit ? { x: hit.point.x, y: hit.point.y, z: hit.point.z, kind: hit.kind } : null;
    },
    muzzle(point) {
      const f = flashes[flashI++ % flashes.length];
      f.mesh.position.copy(point);
      f.mesh.visible = true;
      f.t = 0.07;
      muzzleLight.position.copy(point);
      muzzleLight.position.y += 0.3;
      muzzleT = 0.07;
    },
  };
  const fxTick = (dt) => {
    for (const tr of tracers) {
      if (!tr.live) continue;
      tr.age += dt;
      const k = tr.age / tr.life;
      if (k >= 1) {
        tr.live = false;
        tr.mesh.visible = false;
        if (tr.hit && tr.hit.kind !== 'char') {
          impact(tr.hit, tr.hit.kind);
          snd.impact(tr.hit, tr.hit.kind);
        }
        continue;
      }
      tr.mesh.position.lerpVectors(tr.from, tr.to, k);
      tr.mesh.visible = true;
    }
    // dirt jumps in four steps, then is gone
    for (const puff of puffs) {
      if (!puff.live) continue;
      puff.age += dt;
      const step = Math.floor(puff.age / 0.07);
      if (step > 4) {
        puff.live = false;
        puff.group.visible = false;
        continue;
      }
      puff.spark.visible = step === 0;
      for (let j = 0; j < 3; j++) puff.group.children[j].position.y = [0.15, 0.5, 0.75, 0.6, 0.25][step] * (1 + j * 0.25);
    }
    for (const f of flashes) {
      if (f.t <= 0) continue;
      f.t -= dt;
      if (f.t <= 0) f.mesh.visible = false;
    }
    muzzleT -= dt;
    muzzleLight.intensity = muzzleT > 0 ? 16 : 0;
  };

  // ---------- suppression ----------
  const exposed = () => !PL.inCover || (PL.peeking && PL.peekOK);
  const guns = [];
  const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  // is he standing in the beaten zone of a gun that is still crewed?
  const inLane = () => guns.some((g) => !g.dead && inRect(g.lane, sol.x, sol.z));
  const gunFiring = () => guns.some((g) => g.firing);
  const kickDir = new THREE.Vector3();
  const nearMiss = (weight = 1, from = null) => {
    S.nearMisses++;
    snd.nearMiss(from);
    if (S.mode !== 'free') return;
    // the camera is knocked the way the round was going, harder in the open and harder the more pinned he already is
    if (from) kickDir.set(sol.x - from.x, 0, sol.z - from.z);
    else kickDir.set(-axis.x, 0, -axis.z);
    const k = (exposed() ? 1 : 0.5) * (0.6 + 0.8 * S.pinned) * weight;
    const sign = rng() > 0.5 ? 1 : -1;
    feel.kickAlong(app.camera, kickDir, 0.22 * k, { roll: 0.014 * k * sign, yaw: 0.012 * k * -sign });
    S.pinned += (exposed() ? 0.16 : 0.06) * weight;
    bark('near', null, true, exposed() ? 'near' : 'nearCover');
  };

  // ---------- the riflemen and their director ----------
  const allies = [];
  const ff = createFirefight({
    world,
    rng,
    slots,
    player: PL,
    walkable: enemyWalkable,
    area: ENEMY_AREA,
    fx: fxApi,
    axis,
    allies: () => allies,
    allyChance: TUNE.allyChance,
    enemyDamage: TUNE.enemyDamage,
    boltEvery: TUNE.boltEvery,
    onNearMiss: (from) => nearMiss(1, from),
    onAlert: (seen) => {
      snd.contact();
      bark('alert', null, true, seen ? 'alert' : 'heard');
      emit('contact', { seen });
    },
    onEnemyHit: (e) => {
      if (S.playerShot) S.stats.hits++;
      note('hit', 0.6);
      emit('enemyHit', { enemy: e, byPlayer: !!S.playerShot });
    },
    onEnemyDown: (e) => {
      if (e && e.ch) snd.down(e.ch);
      bark('enemyDown');
      emit('enemyDown', { enemy: e, byPlayer: !!S.playerShot });
    },
  });
  S.ff = ff;
  const telegraphs = [];
  const enemyChars = [];
  const makeTelegraph = () => {
    // the warning that he is up and about to fire: a blinking diamond over his head and a short bar from his muzzle
    const mark = own(new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), G(C.warn, 1.7)));
    const line = own(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1), G(C.warn, 1.6)));
    // heads down: a pale bar over a man who is suppressed
    const pin = own(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.14), G(C.pale, 1.3)));
    for (const m of [mark, line, pin]) {
      m.visible = false;
      m.frustumCulled = false;
    }
    telegraphs.push({ mark, line, pin });
  };
  const spawn = (kind, x, z) => {
    const ch = opts.makeEnemy(kind, x, z);
    enemyChars.push(ch);
    ch.blocked = (px, pz) => !enemyWalkable(px, pz);
    return ch;
  };
  // the slot of a cover that faces away from the player's side: where a defender starts
  const defendSlot = (cover) => cover.slots.find((s) => !s.normal || s.normal.x * axis.x + s.normal.z * axis.z < -0.5) || cover.slots[0];
  const addRifleman = (d, reserve = false) => {
    const slot = typeof d.cover === 'number' ? defendSlot(covers[d.cover]) : { pos: { x: d.at.x, z: d.at.z }, normal: { x: -axis.x, z: -axis.z }, cover: null, pseudo: true, occupant: null };
    const ch = spawn('rifleman', slot.pos.x, slot.pos.z);
    fighter(ch, { world, groundY: heightAt, team: 'enemy' });
    const e = ff.addEnemy(ch, slot);
    e.hp = d.hp ?? TUNE.enemyHp;
    if (reserve) {
      // out of the fight, unseen and untouchable, until called
      e.dead = true;
      e.reserve = true;
      ch.root.visible = false;
    }
    makeTelegraph();
    return e;
  };
  for (const d of opts.enemies || []) addRifleman(d);
  // reinforcement waves: built now, hidden, and brought in when their condition is met
  const waves = (opts.waves || []).map((w) => ({ ...w, called: false, men: (w.from || []).map(([x, z]) => addRifleman({ at: { x, z } }, true)) }));
  const callWave = (i) => {
    const w = waves[i];
    if (!w || w.called) return false;
    w.called = true;
    for (const e of w.men) {
      e.dead = false;
      e.reserve = false;
      e.state = 'cover';
      e.ch.root.visible = true;
      e.pickSlot(true);
    }
    bark('wave' + i, allies.find((A) => !A.down) || null, true, w.line || 'wave');
    emit('wave', { index: i, count: w.men.length });
    return true;
  };
  S.enemies = ff.enemies;

  // ---------- machine guns: crewed set pieces that sweep a lane in bursts, and can be silenced ----------
  const mgDir = new THREE.Vector3();
  for (const d of opts.guns || []) {
    const ch = spawn('gunner', d.at.x, d.at.z);
    const from = d.muzzle
      ? new THREE.Vector3(d.muzzle.x, d.muzzle.y, d.muzzle.z)
      : new THREE.Vector3(d.at.x - axis.x * 1.4, heightAt(d.at.x - axis.x * 1.4, d.at.z - axis.z * 1.4) + 1.1, d.at.z - axis.z * 1.4);
    const flash = own(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), G(C.flash, 1.6)));
    flash.position.copy(from);
    flash.visible = false;
    const light = own(new THREE.PointLight(C.flashLight, 0, 12, 1.5));
    light.position.copy(from);
    const gun = {
      gun: true,
      ch,
      from,
      lane: d.lane,
      // how far past the lane's far edge the sweep runs: rounds land a little beyond the ground the gun owns
      over: d.over ?? 0,
      hp: d.hp ?? 100,
      dead: false,
      suppress: 0,
      firing: false,
      timer: d.first ?? 3.0,
      left: 0,
      shot: 0,
      sweep: 0,
      dir: 1,
      span: 1,
      burst: d.burst || [1.5, 2.1],
      rest: d.rest || [2.8, 3.8],
      damage: d.damage ?? TUNE.gunDamage,
      flash,
      light,
      takeHit(dmg, point, dir, head) {
        if (gun.dead) return;
        gun.hp -= dmg * (head ? 3 : 1);
        gun.suppress = 1.6;
        if (S.playerShot) S.stats.hits++;
        note('hit', 0.6);
        if (gun.hp > 0) return;
        gun.dead = true;
        gun.firing = false;
        ch.down();
        snd.down(ch);
        snd.gunSilenced();
        bark('gunSilenced', null, false);
        // one bigger thump for the moment the field changes
        feel.kick({ up: -0.4, roll: 0.03, zoom: 0.03 });
        emit('gunSilenced', { gun, index: guns.indexOf(gun) });
      },
    };
    fighter(ch, { world, groundY: heightAt, team: 'enemy', owner: gun });
    ch.stance = 'kneel';
    ff.extras.push(gun);
    guns.push(gun);
  }
  S.guns = guns;
  // the names the single-gun WWII field used
  S.gunner = guns[0] || null;
  S.mg = guns[0] || null;
  const gunFire = (gun, at) => {
    // the aim walks across the lane on its short side, somewhere near him along its long side; some rounds lean toward
    // a man the crew can see in the open in the lane, never straight onto him
    const L = gun.lane;
    const wide = L.x1 - L.x0 >= L.z1 - L.z0;
    const k = gun.dir > 0 ? gun.sweep : 1 - gun.sweep;
    let ax = wide ? THREE.MathUtils.clamp(sol.x + rng.range(-7, 7), L.x0, L.x1) : THREE.MathUtils.lerp(L.x0, L.x1 + gun.over, k) + rng.range(-0.8, 0.8);
    let az = wide ? THREE.MathUtils.lerp(L.z0, L.z1 + gun.over, k) + rng.range(-0.8, 0.8) : THREE.MathUtils.clamp(sol.z + rng.range(-7, 7), L.z0, L.z1);
    const inIt = inRect(L, sol.x, sol.z);
    if (exposed() && inIt && ff.time - ff.intel.sawT < 2.5 && rng() < 0.5) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(0.8, 2.4);
      ax = sol.x + Math.cos(a) * r;
      az = sol.z + Math.sin(a) * r;
    }
    mgDir.set(ax, heightAt(ax, az) - 0.1, az).sub(gun.from).normalize();
    // in the gun's lane every round is felt a little, even behind cover
    if (inIt && S.mode === 'free') feel.kick({ right: rng.range(-0.05, 0.05), up: rng.range(-0.05, 0.05), roll: rng.range(-0.004, 0.004) });
    S.gunShot = true;
    ff.fireBullet({ origin: gun.from, dir: mgDir, team: 'enemy', dmg: gun.damage, muzzle: gun.from, at });
    S.gunShot = false;
  };
  const gunTick = (gun, t, dt) => {
    gun.suppress = Math.max(0, gun.suppress - dt * 0.5);
    const crewUp = !gun.dead && gun.suppress < 0.6 && (S.mode === 'free' || S.mode === 'driven');
    if (crewUp) gun.timer -= dt;
    if (!crewUp) gun.firing = false;
    if (crewUp && !gun.firing && gun.timer <= 0) {
      gun.firing = true;
      gun.left = rng.range(gun.burst[0], gun.burst[1]);
      gun.sweep = 0;
      gun.dir = -gun.dir;
      gun.span = gun.left;
    }
    if (gun.firing) {
      gun.left -= dt;
      gun.sweep = 1 - gun.left / gun.span;
      // rounds on an accumulator: each has its exact time and the remainder carries over
      gun.shot -= dt;
      for (let n = 0; n < 6 && gun.shot <= 0; n++) {
        gunFire(gun, t + gun.shot);
        gun.shot += TUNE.gunEvery;
      }
      if (gun.left <= 0) {
        gun.firing = false;
        gun.timer = rng.range(gun.rest[0], gun.rest[1]);
      }
    }
    const lit = gun.firing && Math.floor(t * 11) % 2 === 0;
    gun.flash.visible = lit;
    gun.light.intensity = lit ? 20 : 0;
    gun.ch.stance = gun.dead ? 'stand' : gun.suppress > 0.6 ? 'duck' : 'kneel';
  };

  // ---------- the soldier's orders: move anywhere, take cover, fire ----------
  const targets = () => {
    const list = ff.enemies.filter((e) => !e.dead);
    for (const g of guns) if (!g.dead) list.push(g);
    return list;
  };
  const threats = () => {
    const out = [];
    for (const e of ff.enemies) if (!e.dead) out.push(new THREE.Vector3(e.ch.x, e.ch.y + 1.5, e.ch.z));
    for (const g of guns) if (!g.dead) out.push(g.from.clone());
    if (!out.length) out.push(new THREE.Vector3(sol.x + axis.x * 22, heightAt(sol.x, sol.z) + 1.5, sol.z + axis.z * 22));
    return out;
  };
  const leaveSlot = () => {
    if (PL.slot && PL.slot.occupant === PL) PL.slot.occupant = null;
    PL.slot = null;
    PL.inCover = false;
    PL.peeking = false;
    sol.lift = 0;
  };
  const run = (x, z, onArrive) => {
    sol.stance = 'combat';
    sol.gait = 'run';
    sol.faceYaw = null;
    sol.follow(world.findPath(sol, { x, z }, (px, pz) => inBounds(px, pz)), onArrive);
  };
  const arrive = (slot) => {
    // wherever he stops, he takes a knee; the camera settles with him, a little more when he drops into a hole
    sol.stance = 'kneel';
    feel.kick({ up: slot && slot.cover.ground ? -0.16 : -0.1 });
    snd.settle(!!(slot && slot.cover.ground));
    if (S.mode === 'driven') S.mode = 'free';
    if (!slot) return;
    PL.inCover = true;
    PL.sameSlotT = 0;
    PL.lastSlot = slot;
    const cover = slot.cover;
    emit('cover', { cover });
    if (cover.goal) bark('goal');
    else if (slot !== entrySlot) bark('cover', null, true, cover.ground ? 'coverGround' : 'cover');
  };
  const begin = () => {
    if (S.stats.t0 < 0) S.stats.t0 = app.time;
  };
  // Dropship's orderCover: pick the slot of this cover that hides him best from everyone who could shoot.
  // There is no limit on how far away the cover may be: a long run is simply a long time in the open.
  const orderCover = (cover, tap, force = false) => {
    // the player has first call on any cover: a squadmate sitting in it gives it up
    for (const s of cover.slots) if (s.occupant && s.occupant.ally) s.occupant.evict();
    const slot = bestSlot(world, cover, PL, threats(), tap || cover);
    if (!slot || (slot === PL.slot && !force)) return false;
    leaveSlot();
    PL.slot = slot;
    slot.occupant = PL;
    run(slot.pos.x, slot.pos.z, () => arrive(slot));
    return true;
  };
  const orderMove = (x, z) => {
    leaveSlot();
    run(THREE.MathUtils.clamp(x, BOUNDS.x0, BOUNDS.x1), THREE.MathUtils.clamp(z, BOUNDS.z0, BOUNDS.z1), () => arrive(null));
  };
  const reload = () => {
    if (PL.reloadT > 0 || PL.ammo === ARM.mag || PL.dead) return;
    PL.reloadT = ARM.reload;
    snd.reloadStart();
    if (ARM.ping) bark('clip');
    emit('reload', { weapon: ARM });
  };
  /** Scripted trigger: fire at an enemy or a point until told otherwise. Pass null to release. */
  const fireAt = (what) => {
    PL.script = what || null;
    if (!what) PL.fireHeld = false;
  };

  // ---- aiming: the finger gives bearing and distance, never height ----
  // Where the finger points in the world: the first ground or block under it.
  const viewDir = new THREE.Vector3();
  const rayFrom = new THREE.Vector3();
  const fingerPoint = (x, y) => {
    const plane = app.groundAt(x, y, heightAt(sol.x, sol.z));
    if (!plane) return null;
    app.camera.getWorldDirection(viewDir);
    rayFrom.copy(plane).addScaledVector(viewDir, -70);
    const hit = world.raycast(rayFrom, viewDir, 160, { chars: false });
    return hit ? new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z) : plane;
  };
  const chestTmp = new THREE.Vector3();
  const pickTarget = (x, y, px = 40) => app.pick(targets(), x, y, (e) => e.ch.chest(chestTmp).toArray(), px);
  // Dropship's "aim past them", made generous: the line of fire runs from him through the finger and on beyond it.
  // The hostile nearest that line, within LINE_TOL metres either side, is the target, wherever along it the finger is.
  const LINE_TOL = 1.4;
  const nearLine = (point) => {
    const dx = point.x - sol.x;
    const dz = point.z - sol.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.8) return null;
    let best = null;
    let bestScore = 1e9;
    for (const e of targets()) {
      const ex = e.ch.x - sol.x;
      const ez = e.ch.z - sol.z;
      const al = (ex * dx + ez * dz) / len;
      const off = Math.abs(ex * dz - ez * dx) / len;
      if (al < 1 || off > LINE_TOL) continue;
      // nearest the line first; between two on the line, the one nearer the finger
      const score = off + Math.abs(al - len) * 0.03;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  };
  const setAimAt = (point, picked) => {
    PL.target = picked || (point && nearLine(point)) || null;
    if (point) {
      // with nobody near the line he fires at chest height above the spot touched, and never at anything nearer than 4 m:
      // a round aimed at the ground in front of him would only go into his own parapet
      const dx = point.x - sol.x;
      const dz = point.z - sol.z;
      const len = Math.hypot(dx, dz) || 1;
      const far = Math.max(len, 4);
      const ax = sol.x + (dx / len) * far;
      const az = sol.z + (dz / len) * far;
      PL.fingerAim.set(ax, heightAt(ax, az) + 1.0, az);
    }
    PL.hasAim = !!(PL.target || point);
  };
  const setAim = (x, y) => setAimAt(fingerPoint(x, y), pickTarget(x, y, 46));

  // ---- the firing solution (Dropship's solvePeek, with the target's visibility as part of the test) ----
  const part = new THREE.Vector3();
  const floorAt = () => sol.y - sol.liftNow;
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const muzzle = new THREE.Vector3();
  const lineTo = new THREE.Vector3();
  const onRun = () => !PL.inCover && sol.moving;
  /**
   * A firing position for a man in a slot against a target (or a point when target is null), written to pk.
   * First choice: a position that clears his own cover AND from which some part of the target shows.
   * Second: any position that clears his own cover (he fires at the top of whatever hides the target).
   */
  const solveFor = (slot, target, point, pk) => {
    let ok = false;
    if (target) {
      target.ch.chest(part);
      const aimC = { x: part.x, y: part.y, z: part.z };
      ok = findFirePos(world, slot, aimC, walkOK, pk, (x, h, z) => visiblePart(world, x, h, z, target.ch, part) !== null);
      if (!ok) {
        target.ch.head(part);
        ok = findFirePos(world, slot, { x: part.x, y: part.y, z: part.z }, walkOK, pk);
      }
    } else {
      ok = findFirePos(world, slot, point, walkOK, pk);
    }
    if (!ok) {
      pk.ox = 0;
      pk.oz = 0;
      pk.lift = 0;
    }
    return ok;
  };
  const solveShot = () => {
    const pk = PL.peek;
    if (!PL.inCover) {
      pk.ox = 0;
      pk.oz = 0;
      pk.lift = 0;
      pk.h = floorAt() + STAND_H;
      PL.peekOK = true;
      return;
    }
    PL.peekOK = solveFor(PL.slot, PL.target, PL.fingerAim, pk);
  };
  const fireOrigin = (out) => {
    if (PL.inCover) return out.set(sol.x, PL.peek.h, sol.z);
    return out.set(sol.x, floorAt() + STAND_H, sol.z);
  };
  const spreadNow = () => (onRun() ? ARM.spread.run : !PL.inCover ? ARM.spread.kneel : ARM.spread.cover) + Math.min(ARM.heat.max, PL.heat * ARM.heat.per);
  // One round, fired at simulation time `at` (which can fall between two frames: see the trigger in update).
  const shoot = (at) => {
    fireOrigin(origin);
    dir.subVectors(PL.aim, origin).normalize();
    // steady from cover, loose kneeling in the open, wild on the run; worse the longer he keeps the trigger down
    const sp = spreadNow();
    PL.heat = Math.min(12, PL.heat + 1);
    dir.x += rng.range(-sp, sp);
    dir.y += rng.range(-sp, sp) * 0.6;
    dir.z += rng.range(-sp, sp);
    dir.normalize();
    muzzle.copy(origin).addScaledVector(dir, 0.95);
    // recoil: a very small nudge against the shot
    kickDir.copy(dir).multiplyScalar(-1);
    feel.kickAlong(app.camera, kickDir, ARM.recoil, { zoom: -0.004 });
    S.playerShot = true;
    ff.fireBullet({ origin, dir, team: 'player', dmg: ARM.damage, muzzle, nearFree: PL.inCover ? 3 : 1.5, at });
    S.playerShot = false;
    fxApi.muzzle(muzzle);
    S.stats.shots++;
    PL.shotT = app.time;
    S.shotLog.push(at);
    PL.ammo--;
    PL.burstLeft = Math.max(0, PL.burstLeft - 1);
    if (PL.ammo <= 0) {
      if (ARM.ping) snd.clipOut(at);
      reload();
    }
  };

  // ---------- the squad: men who bound up behind him and cover him ----------
  // They use the same slots, the same firing solution and the same bullets. They never go ahead of him, they move one at
  // a time, and when one is hit hard enough he stays down in his cover, out of the fight but alive.
  const addAlly = (d, i) => {
    const ch = borrow(d.ch);
    const slot = startOf(d.start);
    const A = {
      ally: true,
      name: d.name || `Squad ${i + 1}`,
      color: d.color || '#b0bcc2',
      ch,
      hp: TUNE.squadHp,
      down: false,
      sinceHit: 10,
      slot,
      state: 'cover',
      timer: rng.range(2, 3.5),
      moveCd: rng.range(1, 2),
      arrived: true,
      stuck: 0,
      target: null,
      burst: 0,
      fireCd: 0,
      peek: { ok: false, ox: 0, oz: 0, h: 0, lift: 0 },
      aim: new THREE.Vector3(),
    };
    fighter(ch, { world, groundY: heightAt, team: 'player', owner: A });
    ch.blocked = blocked;
    ch.gait = 'run';
    ch.speed = d.speed ?? 4.7;
    ch.stance = 'kneel';
    if (slot) {
      slot.occupant = A;
      ch.place(slot.pos.x, slot.pos.z);
    } else ch.place(ch.x, ch.z);
    A.release = () => {
      if (A.slot && A.slot.occupant === A) A.slot.occupant = null;
      A.slot = null;
    };
    // the player wants this cover: get out of it at the next chance
    A.evict = () => {
      A.release();
      A.moveCd = 0;
      A.state = 'cover';
    };
    A.takeHit = (dmg) => {
      if (A.down) return;
      A.hp -= dmg;
      A.sinceHit = 0;
      emit('hit', { who: A, hp: A.hp });
      if (A.hp > 0) return;
      A.down = true;
      A.state = 'down';
      ch.stop();
      ch.lift = 0;
      ch.stance = 'duck';
      bark('allyHit-' + A.name, A, true, 'allyHit');
      emit('manDown', { who: A });
    };
    // a small marker over his head, so he can be found in a hole from any side
    if (showMarkers) A.marker = own(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 4).rotateX(Math.PI), G(C.squad, 1.2)));
    allies.push(A);
    return A;
  };
  (opts.squad || []).forEach(addAlly);
  S.allies = allies;
  // Where a squadmate should be: a free slot near the player, level with him or behind, hidden from most of the enemy.
  const tmpA = { x: 0, y: 0, z: 0 };
  const allySlot = (A) => {
    const th = threats();
    let best = null;
    let bestScore = -1e9;
    const here = along(sol.x, sol.z);
    for (const s of slots) {
      if (s.occupant && s.occupant !== A) continue;
      if (!inBounds(s.pos.x, s.pos.z)) continue;
      if (along(s.pos.x, s.pos.z) > here + 0.5) continue;
      const toPlayer = Math.hypot(s.pos.x - sol.x, s.pos.z - sol.z);
      if (toPlayer > 9 || toPlayer < 1.2) continue;
      tmpA.x = s.pos.x;
      tmpA.z = s.pos.z;
      tmpA.y = world.heightAt(s.pos.x, s.pos.z) + 0.6;
      let hidden = 0;
      for (const t of th) if (!world.losClear(t, tmpA)) hidden++;
      const score = (hidden / th.length) * 6 - toPlayer * 0.45 - Math.hypot(s.pos.x - A.ch.x, s.pos.z - A.ch.z) * 0.08;
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (best) return best;
    // nothing to hide behind: a knee in the open, behind him and to one side
    const odd = allies.indexOf(A) % 2;
    for (const side of odd ? [-2.4, 2.4] : [2.4, -2.4]) {
      const x = sol.x - axis.x * 2.6 - axis.z * side;
      const z = sol.z - axis.z * 2.6 + axis.x * side;
      if (!blocked(x, z)) return { pos: { x, z }, normal: null, cover: null, pseudo: true, occupant: null };
    }
    return null;
  };
  const allyTick = (A, dt) => {
    const ch = A.ch;
    fighterTick(ch, dt);
    if (A.marker) {
      A.marker.position.set(ch.x, Math.max(ch.y, A.slot && A.slot.cover ? A.slot.cover.rimY : ch.y) + 2.75, ch.z);
      A.marker.visible = !A.down || Math.floor(app.time * 2) % 2 === 0;
    }
    if (A.down || S.mode === 'won' || S.mode === 'lost') return;
    A.sinceHit += dt;
    if (A.sinceHit > 4) A.hp = Math.min(TUNE.squadHp, A.hp + 12 * dt);
    A.moveCd -= dt;
    if (A.state === 'move') {
      if (!A.arrived && !ch.moving) {
        A.stuck += dt;
        if (A.stuck > 1) A.arrived = true;
      }
      if (A.arrived) {
        A.state = 'cover';
        A.timer = rng.range(0.5, 1.2);
        A.moveCd = rng.range(1.5, 2.5);
      }
      return;
    }
    // bound: once he has settled somewhere new, one man at a time comes up to him
    const s = A.slot;
    const here = along(sol.x, sol.z);
    const lost = !s || here - along(s.pos.x, s.pos.z) > 6 || along(s.pos.x, s.pos.z) > here + 1.5 || Math.hypot(s.pos.x - sol.x, s.pos.z - sol.z) > 11;
    if (lost && !sol.moving && A.moveCd <= 0 && A.state === 'cover' && !allies.some((o) => o !== A && o.state === 'move')) {
      const next = allySlot(A);
      if (next && next !== s) {
        A.release();
        A.slot = next;
        next.occupant = A;
        A.state = 'move';
        bark('bound-' + A.name, A, true, allies.indexOf(A) % 2 ? 'bound1' : 'bound0');
        A.arrived = false;
        A.stuck = 0;
        ch.lift = 0;
        ch.stance = 'combat';
        ch.gait = 'run';
        ch.faceYaw = null;
        ch.follow(world.findPath(ch, next.pos, (px, pz) => inBounds(px, pz)), () => {
          A.arrived = true;
        });
        return;
      }
      A.moveCd = 1.5;
    }
    if (!A.slot) return;
    if (A.state === 'cover') {
      A.timer -= dt;
      if (A.timer <= 0) {
        A.timer = 1.2;
        // covering fire: the nearest hostile he has a real line to, from a position that clears his own cover
        const list = targets().sort((p, q) => Math.hypot(p.ch.x - ch.x, p.ch.z - ch.z) - Math.hypot(q.ch.x - ch.x, q.ch.z - ch.z));
        for (const e of list) {
          e.ch.chest(part);
          const aimC = { x: part.x, y: part.y, z: part.z };
          if (!findFirePos(world, A.slot, aimC, walkOK, A.peek, (x, h, z) => visiblePart(world, x, h, z, e.ch, part) !== null)) continue;
          A.target = e;
          bark('covering', A);
          A.state = 'fire';
          A.burst = 2 + Math.floor(rng() * 2);
          A.fireCd = 0.55;
          break;
        }
      }
    } else if (A.state === 'fire') {
      A.fireCd -= dt;
      if (!A.target || A.target.dead) {
        A.state = 'cover';
        A.timer = rng.range(0.8, 1.6);
      } else if (A.fireCd <= 0) {
        origin.set(ch.x, A.peek.h, ch.z);
        visiblePart(world, origin.x, origin.y, origin.z, A.target.ch, A.aim);
        dir.subVectors(A.aim, origin).normalize();
        const sp = 0.05;
        dir.x += rng.range(-sp, sp);
        dir.y += rng.range(-sp, sp) * 0.6;
        dir.z += rng.range(-sp, sp);
        dir.normalize();
        muzzle.copy(origin).addScaledVector(dir, 0.95);
        // their fire is mostly there to keep heads down: it takes many hits to drop a man, so the player still has to do it
        ff.fireBullet({ origin, dir, team: 'player', dmg: TUNE.squadDamage, muzzle, nearFree: 3, at: app.time + A.fireCd });
        fxApi.muzzle(muzzle);
        A.burst--;
        A.fireCd += TUNE.squadEvery;
        if (A.burst <= 0) {
          A.state = 'cover';
          A.timer = rng.range(1.8, 3.2);
        }
      }
    }
    // body: down behind the cover, or up at the firing position
    const up = A.state === 'fire';
    const tx = A.slot.pos.x + (up ? A.peek.ox : 0);
    const tz = A.slot.pos.z + (up ? A.peek.oz : 0);
    const k = 1 - Math.exp(-12 * dt);
    ch.x += (tx - ch.x) * k;
    ch.z += (tz - ch.z) * k;
    ch.lift = up ? A.peek.lift : 0;
    ch.stance = up ? 'combat' : 'kneel';
    const face = up && A.target ? A.target.ch : threats()[0];
    ch.faceYaw = Math.atan2(face.x - ch.x, face.z - ch.z);
  };

  // ---------- weapons ----------
  // Each keeps its own magazine; changing takes a moment.
  const ammoOf = new Map(WEAPONS.map((w) => [w.key, w.mag]));
  const setWeapon = (which) => {
    const next = typeof which === 'number' ? WEAPONS[which] : WEAPONS.find((w) => w.key === which);
    if (!next || next === ARM || PL.dead) return false;
    ammoOf.set(ARM.key, PL.reloadT > 0 ? 0 : PL.ammo);
    ARM = next;
    S.weapon = ARM;
    PL.ammo = ammoOf.get(ARM.key);
    PL.reloadT = 0;
    PL.heat = 0;
    PL.firing = false;
    // half a second to bring the other weapon up; an empty one is loaded first
    PL.nextShot = app.time + 0.5;
    if (PL.ammo <= 0) reload();
    emit('weapon', { weapon: ARM });
    return true;
  };
  if (opts.keys !== false) {
    listen(window, 'keydown', (e) => {
      const n = +e.key;
      if (n >= 1 && n <= WEAPONS.length) setWeapon(n - 1);
    });
  }

  // ---------- digging in: only in the open, standing still; it takes a few seconds and he is exposed while he does it ----------
  const DIG_SECONDS = opts.digSeconds ?? 2.4;
  const dig = () => {
    if (!opts.dig) return false;
    if (S.mode !== 'free' || PL.inCover || sol.moving) {
      note(PL.inCover ? 'already in cover' : 'stop first', 1.2);
      return false;
    }
    S.digProgress = 0.001;
    return true;
  };
  const finishDig = () => {
    // the host reshapes its ground; the fight re-reads it and makes the scrape a piece of cover
    opts.dig(sol.x, sol.z);
    world.rebuildGround();
    const scrape = dressCover(built.add({ kind: 'scrape', ground: true, x: sol.x, z: sol.z }));
    S.digProgress = 0;
    leaveSlot();
    PL.slot = scrape.slots[0];
    PL.slot.occupant = PL;
    arrive(PL.slot);
    bark('dig');
    emit('dug', { cover: scrape });
  };
  S.finishDig = finishDig;

  // ---------- input: a short tap moves, a held finger fires, never both ----------
  const HOLD_SECONDS = 0.18;
  let heldFire = false;
  let held = null;
  const touches = new Set();
  const tap = (x, y) => {
    if (S.mode !== 'free' || S.paused) return;
    begin();
    // a hostile under the finger: a few quick aimed rounds
    if (pickTarget(x, y)) {
      setAim(x, y);
      PL.burstLeft = ARM.tap;
      return;
    }
    const cover = app.pick(covers.filter((c) => !c.noPlayer && inBounds(c.x, c.z)), x, y, (c) => [c.x, c.rimY + 0.6, c.z], 48);
    const ground = fingerPoint(x, y);
    if (cover) {
      // cover a hostile is using is a target, not somewhere to go
      if (cover.slots.some((s) => s.occupant && !s.occupant.ally && s.occupant !== PL)) {
        setAim(x, y);
        PL.burstLeft = ARM.tap;
      } else orderCover(cover, ground || cover);
      return;
    }
    if (ground) orderMove(ground.x, ground.z);
  };
  const hold = (x, y) => {
    if (S.mode !== 'free' || S.paused) return;
    heldFire = true;
    PL.fireHeld = true;
    PL.finger = { x, y };
    begin();
  };
  const release = () => {
    PL.fireHeld = false;
    PL.finger = null;
  };
  if (opts.input !== false) {
    const canvas = app.canvas;
    listen(canvas, 'pointerdown', (e) => {
      touches.add(e.pointerId);
      heldFire = false;
      if (touches.size > 1 || e.button !== 0) {
        held = null;
        release();
        return;
      }
      held = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), dragging: false, seconds: 0 };
    });
    listen(canvas, 'pointermove', (e) => {
      if (!held || e.pointerId !== held.id) return;
      if (!held.dragging && Math.hypot(e.clientX - held.x0, e.clientY - held.y0) > 10) held.dragging = true;
      held.x = e.clientX;
      held.y = e.clientY;
    });
    const up = (e) => {
      touches.delete(e.pointerId);
      if (!held || e.pointerId !== held.id) return;
      const wasTap = !held.dragging && performance.now() - held.t0 < 400;
      const at = held;
      held = null;
      release();
      // this press already fired: it does not also send him running
      if (wasTap && !heldFire) tap(at.x, at.y);
      heldFire = false;
    };
    listen(window, 'pointerup', up);
    listen(window, 'pointercancel', up);
  }

  // ---------- markers that make the state of the fight readable ----------
  // over the player's head: pale while he is behind something, hot while he can be hit. It also finds him in a hole
  // whichever side the camera is on. And a ring on the ground round his feet.
  let overSafe = null;
  let overHot = null;
  let footRing = null;
  let goalMark = null;
  if (showMarkers) {
    overSafe = own(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.66, 4).rotateX(Math.PI), G(C.pale, 1.5)));
    overHot = own(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.66, 4).rotateX(Math.PI), G(C.hot, 1.7)));
    footRing = own(new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 14).rotateX(-Math.PI / 2), G(C.pale, 1.3)));
    // where to go, when the objective is a place
    goalMark = own(new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), G(C.hot, 1.6)));
    goalMark.visible = false;
  }

  // ---------- objectives, in order ----------
  const OBJECTIVES = opts.objectives && opts.objectives.length ? opts.objectives : [{ type: 'eliminate' }];
  const hostilesLeft = () => ff.enemies.filter((e) => !e.dead).length;
  const reservesLeft = () => waves.some((w) => !w.called && w.required !== false);
  const gunsUp = () => guns.filter((g) => !g.dead).length;
  const win = () => {
    if (S.mode === 'won') return;
    S.mode = 'won';
    S.done = true;
    snd.won();
    ff.over = true;
    PL.fireHeld = false;
    PL.burstLeft = 0;
    PL.script = null;
    for (const e of ff.enemies) e.telegraph = false;
    for (const g of guns) g.firing = false;
    const seconds = Math.max(0, Math.round(app.time - Math.max(0, S.stats.t0)));
    emit('won', { ...S.stats, seconds, squadUp: allies.filter((A) => !A.down).length, squad: allies.length });
  };
  const lose = (why) => {
    if (S.mode === 'won' || S.mode === 'lost') return;
    S.mode = 'lost';
    ff.over = true;
    PL.fireHeld = false;
    PL.script = null;
    emit('lost', { why });
  };
  const objectiveTick = (dt) => {
    const o = OBJECTIVES[S.objective];
    if (!o || S.mode !== 'free') return;
    S.objT += dt;
    const left = hostilesLeft();
    let done = false;
    if (o.type === 'eliminate') done = left === 0 && !reservesLeft() && (o.guns === false || gunsUp() === 0);
    else if (o.type === 'silence') done = typeof o.gun === 'number' ? guns[o.gun].dead : gunsUp() === 0;
    else if (o.type === 'reach') done = Math.hypot(sol.x - o.x, sol.z - o.z) < (o.r ?? 3.2) || (!!o.orClear && left === 0 && !reservesLeft());
    else if (o.type === 'hold') done = S.objT >= o.seconds;
    else if (o.type === 'protect') {
      const who = typeof o.who === 'string' ? allies.find((A) => A.name === o.who) : allies.find((A) => A.ch === o.who);
      if (who && who.down) {
        lose('protect');
        return;
      }
      done = o.seconds ? S.objT >= o.seconds : left === 0 && !reservesLeft();
    }
    if (goalMark) {
      const showAt = o.type === 'reach';
      goalMark.visible = showAt && Math.floor(app.time * 3) % 2 === 0;
      if (showAt) goalMark.position.set(o.x, heightAt(o.x, o.z) + 3.0, o.z);
    }
    if (!done) return;
    emit('objective', { index: S.objective, type: o.type });
    S.objective++;
    S.objT = 0;
    if (S.objective >= OBJECTIVES.length) win();
  };

  // ---------- being hit: no wound shown, no death screen ----------
  // 'restart': the picture fades and he is back where the fight began. 'drag': a squadmate has pulled him back into the
  // last cover he held, and he is up again there.
  const onDown = opts.onDown || 'restart';
  const fade = document.createElement('div');
  fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:5';
  document.body.appendChild(fade);
  dom.push(fade);
  let downT = 0;
  PL.takeHit = (dmg) => {
    if (PL.dead) return;
    PL.hp -= dmg;
    PL.sinceHit = 0;
    S.pinned = Math.min(1, S.pinned + 0.18);
    S.stats.taken++;
    snd.hurt();
    // being hit is the strongest thing the camera does
    feel.kick({ right: rng.range(-0.45, 0.45), up: -0.3, roll: (rng() > 0.5 ? 1 : -1) * 0.035, yaw: (rng() > 0.5 ? 1 : -1) * 0.026, zoom: 0.02 });
    note('hit', 0.8);
    emit('hit', { who: null, hp: PL.hp });
    if (PL.hp > 0) return;
    PL.hp = 0;
    PL.dead = true;
    S.mode = 'down';
    PL.fireHeld = false;
    PL.burstLeft = 0;
    PL.script = null;
    leaveSlot();
    sol.down();
    downT = 0;
    emit('manDown', { who: null });
  };
  const downTick = (dt) => {
    downT += dt;
    // fade out in steps, then put him back
    fade.style.opacity = String(Math.min(1, Math.floor(downT / 0.25) / 4));
    if (downT < 1.6) return;
    const helper = onDown === 'drag' ? allies.find((A) => !A.down) : null;
    const back = helper && PL.lastSlot && (!PL.lastSlot.occupant || PL.lastSlot.occupant === PL) ? PL.lastSlot : entrySlot;
    const at = back ? back.pos : entryAt;
    sol.fallen = false;
    sol.fallT = 0;
    sol.model.root.rotation.x = 0;
    sol.lift = 0;
    sol.place(at.x, at.z);
    PL.slot = back;
    if (back) back.occupant = PL;
    PL.inCover = !!back;
    PL.lastSlot = back || PL.lastSlot;
    PL.hp = helper ? TUNE.playerHp * 0.6 : TUNE.playerHp;
    PL.ammo = ARM.mag;
    PL.reloadT = 0;
    PL.dead = false;
    PL.hasAim = false;
    S.pinned = 0;
    S.mode = 'free';
    S.stats.restarts++;
    snd.restart();
    sol.stance = 'kneel';
    fade.style.opacity = '0';
    if (helper) bark('dragged', helper, false);
    else bark('restart', null, false);
    emit('recovered', { dragged: !!helper });
  };

  // ---------- one frame ----------
  let wasPinned = false;
  const update = (dt) => {
    if (S.paused || disposed) return;
    const t = app.time;
    // the fight ticks the sound object it was given, unless the host already does (tickSound: false)
    if (opts.tickSound !== false) snd.tick(dt, t);
    fxTick(dt);
    for (const g of guns) gunTick(g, t, dt);
    S.burst = gunFiring();
    // the pointer: a press held past HOLD_SECONDS is the trigger
    if (held) {
      held.seconds += dt;
      if (held.seconds >= HOLD_SECONDS) hold(held.x, held.y);
    }
    fighterTick(sol, dt);
    for (const g of guns) fighterTick(g.ch, dt);
    for (const e of ff.enemies) fighterTick(e.ch, dt);
    for (const A of allies) allyTick(A, dt);
    if (S.mode === 'down') downTick(dt);
    if (S.mode === 'free' || S.mode === 'driven') playerTick(t, dt);
    markerTick(t);
    // the riflemen think after the soldier has moved
    ff.update(t, dt);
    // reinforcements
    waves.forEach((w, i) => {
      if (w.called || S.mode === 'won' || S.mode === 'lost' || !ff.alert || !w.when) return;
      const c = w.when;
      if ((c.remaining !== undefined && hostilesLeft() <= c.remaining) || (c.time !== undefined && S.stats.t0 >= 0 && t - S.stats.t0 >= c.time) || (c.gunsSilenced && guns.length && gunsUp() === 0)) callWave(i);
    });
    objectiveTick(dt);
    noteT -= dt;
    if (noteT <= 0 && S.note) {
      S.note = '';
      emit('note', '');
    }
    const pinnedNow = S.pinned >= 1 || PL.pinnedDown;
    if (pinnedNow !== wasPinned) emit(pinnedNow ? 'pinned' : 'unpinned', { who: null });
    wasPinned = pinnedNow;
  };

  // the soldier (Dropship's Player.update)
  const playerTick = (t, dt) => {
    PL.sinceHit += dt;
    if (PL.sinceHit > TUNE.regenAfter) PL.hp = Math.min(TUNE.playerHp, PL.hp + TUNE.regenRate * dt);
    if (PL.reloadT > 0) {
      PL.reloadT -= dt;
      if (PL.reloadT <= 0) {
        PL.ammo = ARM.mag;
        snd.reloadEnd();
      }
    }
    PL.heat = Math.max(0, PL.heat - dt * 2 * (ARM.mode === 'auto' ? 3 : 1));
    // the cone his next round will leave in
    S.spread = spreadNow();
    if (PL.inCover) PL.sameSlotT += dt;

    // the trigger: a held finger re-aims every frame; a scripted hold does the same
    if (PL.script) {
      PL.fireHeld = true;
      if (PL.script.ch) {
        PL.target = PL.script;
        PL.hasAim = true;
      } else {
        setAimAt(PL.script, null);
      }
    } else if (PL.fireHeld && PL.finger) {
      setAim(PL.finger.x, PL.finger.y);
    }
    if (PL.target && PL.target.dead) {
      PL.target = null;
      PL.burstLeft = 0;
      if (!PL.finger && !PL.script) PL.hasAim = false;
      if (PL.script && PL.script.ch) PL.script = null;
    }
    if (S.pinned >= 1 && PL.inCover) PL.pinnedDown = true;
    if (S.pinned < 0.55) PL.pinnedDown = false;
    const wants = PL.hasAim && (PL.fireHeld || PL.burstLeft > 0) && S.mode === 'free';
    let firingUp = false;
    if (wants && PL.reloadT <= 0 && PL.ammo > 0 && !PL.pinnedDown) {
      PL.peekHold = 0.45;
      PL.peekT -= dt;
      if (!PL.peeking || PL.peekT <= 0 || !PL.inCover) {
        // the firing position is solved again five times a second: targets duck, stand and move
        PL.peekT = 0.2;
        solveShot();
        PL.peeking = true;
        if (!PL.peekOK) note('no clear shot from this cover', 1.2);
      }
      // elevation, every frame, from where the muzzle is now: the part of him that shows; with no target, chest height
      // above the spot touched
      fireOrigin(origin);
      if (PL.target) visiblePart(world, origin.x, origin.y, origin.z, PL.target.ch, PL.aim);
      else PL.aim.copy(PL.fingerAim);
      const up = PL.peekOK;
      const settled = !PL.inCover || Math.hypot(sol.x - PL.slot.pos.x - PL.peek.ox, sol.z - PL.slot.pos.z - PL.peek.oz) < 0.22;
      const risen = !PL.inCover || Math.abs(sol.liftNow - PL.peek.lift) < 0.12;
      firingUp = up;
      // The trigger. Rounds leave on a fixed interval of simulation time, 60 / rpm, kept by PL.nextShot: a round is due at
      // an exact time, every round due by the end of this frame is fired now with that time, and the remainder carries over.
      // So the rate is the same at any frame rate, and nothing about the camera, the animation or the frame decides it.
      // Coming up to fire waits for him to settle and rise once; after the first round of a hold it does not ask again.
      if (up && (PL.firing || (settled && risen && (PL.aimT || 0) > 0.18))) {
        if (!PL.firing) {
          PL.firing = true;
          PL.nextShot = Math.max(PL.nextShot || 0, t);
        }
        for (let n = 0; n < 12 && PL.nextShot <= t && PL.ammo > 0 && PL.reloadT <= 0 && (PL.fireHeld || PL.burstLeft > 0); n++) {
          shoot(PL.nextShot);
          PL.nextShot += 60 / ARM.rpm;
        }
      } else PL.firing = false;
      PL.aimT = (PL.aimT || 0) + dt;
    } else {
      PL.aimT = 0;
      PL.firing = false;
      PL.peekHold -= dt;
      if (PL.peekHold <= 0) {
        PL.peeking = false;
        PL.peekOK = false;
      }
      if (wants && PL.pinnedDown) note('pinned · wait for the gap', 0.8);
    }

    // body: down in cover, up at the firing position, standing to fire in the open
    const isUp = PL.peeking && PL.peekOK && !PL.pinnedDown;
    if (PL.inCover) {
      const tx = PL.slot.pos.x + (isUp ? PL.peek.ox : 0);
      const tz = PL.slot.pos.z + (isUp ? PL.peek.oz : 0);
      const dx = tx - sol.x;
      const dz = tz - sol.z;
      const dd = Math.hypot(dx, dz);
      // quick settle, but a real sidestep along long cover
      const step = Math.min(dd, Math.max(dd * 14, 4.2) * dt);
      if (dd > 1e-4) {
        sol.x += (dx / dd) * step;
        sol.z += (dz / dd) * step;
      }
      sol.lift = isUp ? PL.peek.lift : 0;
      sol.stance = isUp ? 'combat' : (gunFiring() && inLane()) || S.pinned > 0.5 ? 'duck' : 'kneel';
    } else if (!sol.moving) {
      sol.lift = 0;
      sol.stance = firingUp ? 'combat' : S.digProgress > 0 ? 'duck' : 'kneel';
    }
    if (!sol.moving) {
      if (wants && PL.hasAim) sol.faceYaw = Math.atan2(PL.aim.x - sol.x, PL.aim.z - sol.z);
      else {
        const th = threats()[0];
        sol.faceYaw = Math.atan2(th.x - sol.x, th.z - sol.z);
      }
    }
    // is he firing along a line right now (the host's captions keep off it; the camera leans along it)
    S.aiming = wants && firingUp;

    // digging advances while he stays put in the open
    if (S.digProgress > 0) {
      if (PL.inCover || sol.moving || S.mode !== 'free') S.digProgress = 0;
      else {
        S.digProgress += dt;
        if (S.digProgress >= DIG_SECONDS) finishDig();
      }
    }

    // suppression: near misses raise it (see nearMiss). Standing in a gun's lane during a burst fills it fast; anywhere
    // else in the open it creeps. It drains behind cover.
    if (S.mode === 'free') {
      if (gunFiring() && !PL.inCover) S.pinned += dt * (inLane() ? 0.5 : 0.07);
      else if (!exposed()) S.pinned -= dt * 0.3;
      else S.pinned -= dt * 0.06;
    }
    S.pinned = THREE.MathUtils.clamp(S.pinned, 0, 1);
    if (S.pinned >= 1 && S.mode === 'free' && !PL.inCover) {
      // driven back: he scrambles to the last cover and the player gets control back there
      PL.fireHeld = false;
      PL.burstLeft = 0;
      bark('pinned');
      if (PL.lastSlot && PL.lastSlot.cover) {
        S.mode = 'driven';
        S.pinned = 0.35;
        if (!orderCover(PL.lastSlot.cover, PL.lastSlot.pos, true)) S.mode = 'free';
      } else S.pinned = 0.6;
    }
    if (hostilesLeft() === 0 && gunsUp() === 0 && !reservesLeft()) bark('quiet');
  };

  const markerTick = (t) => {
    const fightOn = S.mode !== 'won' && S.mode !== 'lost';
    if (showMarkers) {
      // cover he could use blinks slowly, in steps; not the cover he or a squadmate is in, not cover a hostile holds
      const mine = PL.slot && PL.slot.cover;
      for (const c of covers) {
        const taken = c.slots.some((sl) => sl.occupant && sl.occupant !== PL);
        c.marker.visible = fightOn && c !== mine && !taken && !c.noPlayer && inBounds(c.x, c.z) && Math.floor(t * 2) % 4 !== 0;
      }
      const hot = exposed();
      overSafe.visible = !hot;
      overHot.visible = hot && Math.floor(t * 6) % 2 === 0;
      overSafe.position.set(sol.x, Math.max(sol.y, PL.slot && PL.slot.cover ? PL.slot.cover.rimY : sol.y) + 3.0, sol.z);
      overHot.position.copy(overSafe.position);
      footRing.position.set(sol.x, sol.y + 0.08, sol.z);
      footRing.visible = !sol.moving || Math.floor(t * 8) % 2 === 0;
      if (!fightOn) goalMark.visible = false;
    }
    // warnings: a blinking diamond and a short bar of aim from a rifleman who is up and about to fire; a bar over one
    // who is keeping his head down
    ff.enemies.forEach((e, i) => {
      const m = telegraphs[i];
      const warn = fightOn && e.telegraph && !e.dead && Math.floor(t * 9) % 2 === 0;
      m.mark.visible = warn;
      m.line.visible = warn;
      if (warn) {
        m.mark.position.set(e.ch.x, e.ch.y + 3.1, e.ch.z);
        origin.set(e.ch.x, e.peekH || e.ch.y + 1.6, e.ch.z);
        dir.subVectors(e.aimP, origin);
        const reach = Math.min(dir.length(), 5);
        dir.normalize();
        lineTo.copy(origin).addScaledVector(dir, reach);
        m.line.position.copy(origin).addScaledVector(dir, reach / 2);
        m.line.lookAt(lineTo);
        m.line.scale.z = reach;
      }
      m.pin.visible = fightOn && !e.dead && !warn && e.suppress > 0.6 && Math.floor(t * 4) % 2 === 0;
      if (m.pin.visible) m.pin.position.set(e.ch.x, e.ch.y + 2.6, e.ch.z);
    });
  };

  /**
   * Symmetry check. For every player-side hole or crater against every enemy slot: if a rifleman firing from that slot has
   * a line to the player's firing position, the player must have a firing solution back along it.
   * Returns { pairs, enemyCanHit, playerCanReturn, failures: [...] }.
   */
  const symmetry = () => {
    const res = { pairs: 0, enemyCanHit: 0, playerCanReturn: 0, failures: [] };
    const pk = { ok: false, ox: 0, oz: 0, h: 0, lift: 0 };
    const ek = { ok: false, ox: 0, oz: 0, h: 0, lift: 0 };
    for (const c of covers) {
      if (!c.ground || !inBounds(c.x, c.z)) continue;
      const ps = c.slots[0];
      const pFloor = world.heightAt(ps.pos.x, ps.pos.z);
      for (const es of slots) {
        if (es.cover === c || es.cover.noEnemy || along(es.pos.x, es.pos.z) < along(ps.pos.x, ps.pos.z) + 6) continue;
        res.pairs++;
        // where the rifleman fires from, aiming at a man standing up in the hole
        const pUp = { x: ps.pos.x, y: pFloor + STAND_H + 0.5, z: ps.pos.z };
        if (!findFirePos(world, es, pUp, enemyWalkable, ek)) continue;
        const eAt = { x: es.pos.x + ek.ox, y: ek.h, z: es.pos.z + ek.oz };
        // the player's answer: a position that clears his own cover toward that rifleman...
        const ok = findFirePos(world, ps, eAt, walkOK, pk, (x, h, z) => world.losClear({ x, y: h, z }, eAt));
        const pAt = { x: ps.pos.x + pk.ox, y: pk.h, z: ps.pos.z + pk.oz };
        // ...and can the rifleman hit him there (his head and shoulders at that position)?
        const hitHim = world.losClear(eAt, ok ? pAt : pUp) || world.losClear(eAt, { x: pUp.x, y: pUp.y - 0.35, z: pUp.z });
        if (!hitHim) continue;
        res.enemyCanHit++;
        if (ok) res.playerCanReturn++;
        else res.failures.push(`${c.kind}@${c.x.toFixed(1)},${c.z.toFixed(1)} <- ${es.cover.kind}@${es.pos.x.toFixed(1)},${es.pos.z.toFixed(1)}`);
      }
    }
    return res;
  };

  // ---------- handing everything back ----------
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const [target, type, fn, o] of listeners) target.removeEventListener(type, fn, o);
    for (const el of dom) el.remove();
    for (const obj of owned) {
      if (obj.parent) obj.parent.remove(obj);
      obj.traverse?.((m) => m.geometry && m.geometry.dispose());
    }
    // the riflemen and gunners the fight had made for it: off the scene, and out of the frame loop
    for (const ch of enemyChars) {
      if (ch.root.parent) ch.root.parent.remove(ch.root);
      const i = app.ticks.indexOf(ch.update);
      if (i >= 0) app.ticks.splice(i, 1);
    }
    // the borrowed men: on their feet where they are, with the ground, speed and stance they came with
    for (const b of borrowed) {
      const ch = b.ch;
      ch.stop();
      ch.fallen = false;
      ch.fallT = 0;
      ch.lift = 0;
      ch.liftNow = 0;
      ch.model.root.rotation.x = 0;
      ch.model.root.rotation.order = b.order;
      ch.groundY = b.groundY;
      ch.blocked = b.blocked;
      ch.stance = b.stance;
      ch.gait = b.gait;
      ch.speed = b.speed;
      ch.faceYaw = b.faceYaw;
      ch.root.visible = true;
      ch.place(ch.x, ch.z);
    }
    handlers.clear();
  };

  let parked = [];
  const everyone = () => [sol, ...allies.map((A) => A.ch), ...enemyChars];

  // ---------- what the host sees ----------
  const fight = {
    /** A plain snapshot for a HUD or a script. */
    get state() {
      return {
        mode: S.mode,
        paused: S.paused,
        time: S.stats.t0 < 0 ? 0 : app.time - S.stats.t0,
        hp: PL.hp / TUNE.playerHp,
        pinned: S.pinned,
        pinnedDown: PL.pinnedDown,
        inCover: PL.inCover,
        exposed: exposed(),
        cover: PL.slot && PL.slot.cover ? PL.slot.cover : null,
        weapon: ARM,
        ammo: PL.ammo,
        reloading: PL.reloadT > 0,
        hostiles: hostilesLeft(),
        gunsUp: gunsUp(),
        gunFiring: gunFiring(),
        inLane: inLane(),
        squad: allies.map((A) => ({ name: A.name, state: A.state, down: A.down, hp: A.hp / TUNE.squadHp })),
        objective: S.objective,
        objectives: OBJECTIVES.length,
        note: S.note,
        stats: S.stats,
      };
    },
    /** The fight's own working state: everything, for debugging and headless checks. Not a stable interface. */
    S,
    on(name, fn) {
      if (!handlers.has(name)) handlers.set(name, []);
      handlers.get(name).push(fn);
      return fight;
    },
    update,
    /** Freeze the fight: nobody thinks, fires or walks, and the pointer is ignored, until resume(). */
    pause() {
      if (S.paused) return;
      S.paused = true;
      release();
      held = null;
      // the characters walk on their own ticks, so each man's errand is taken from him and kept for later
      parked = everyone().map((ch) => ({ ch, goal: ch.goal, onArrive: ch.onArrive }));
      for (const m of parked) {
        m.ch.goal = null;
        m.ch.onArrive = null;
      }
    },
    resume() {
      if (!S.paused) return;
      S.paused = false;
      for (const m of parked) {
        m.ch.goal = m.goal;
        m.ch.onArrive = m.onArrive;
      }
      parked = [];
    },
    dispose,
    // orders (the same things the pointer does)
    tap,
    hold,
    release,
    orderCover,
    orderMove,
    fireAt,
    reload,
    setWeapon,
    dig,
    callWave,
    win,
    // for the host's camera, captions and sound
    feel,
    targets,
    exposed,
    inLane,
    /** 0..1: how dulled the world should sound (head down in a hole, or pinned). */
    muffled: () => Math.min(1, (PL.inCover && PL.slot && PL.slot.cover.ground && !PL.hasAim ? 0.5 : 0) + 0.45 * S.pinned),
    /** Screen point his line of fire runs toward while he is firing, or null: captions should keep off it. */
    aimScreen: () => (S.aiming ? app.toScreen(PL.aim.x, PL.aim.y, PL.aim.z) : null),
    /** World offset from him toward what he is firing at, or null. */
    aimLead: () => (PL.fireHeld && PL.hasAim && S.mode === 'free' ? { x: PL.aim.x - sol.x, z: PL.aim.z - sol.z } : null),
    /** 0..1: how far up the axis of the fight he is, across the bounds. */
    progress: () => {
      const corners = [along(BOUNDS.x0, BOUNDS.z0), along(BOUNDS.x1, BOUNDS.z0), along(BOUNDS.x0, BOUNDS.z1), along(BOUNDS.x1, BOUNDS.z1)];
      const lo = Math.min(...corners);
      const hi = Math.max(...corners);
      return (along(sol.x, sol.z) - lo) / (hi - lo || 1);
    },
    symmetry,
    world,
    covers,
    slots,
    bounds: BOUNDS,
    axis,
    player: PL,
    soldier: sol,
    squad: allies,
    enemies: ff.enemies,
    guns,
  };
  // the debugging names the WWII prototype's driver uses
  Object.assign(S, { orderCover, orderMove, fireAt, reload, setWeapon, symmetry, win, solveFor });
  return fight;
}
