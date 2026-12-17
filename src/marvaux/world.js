// WORLD — one sandbox live at a time. Loads a sandbox from its data, places the squad, and each frame works out where the
// player is on the map: which leg he is walking and how far along it, which triggers he has walked into, which hotspots
// are in reach, and whether he has reached an exit. Everything that then happens is a list of small actions from the data:
//
//   { say: ['2.15', '2.15a'] }      a scripted exchange (waits until it has been said)
//   { reply: 'R25' }                a reply moment (waits until it closes)
//   { set: 'flag' }   { join: 'taff' }   { wait: 4 }   { toast: '...' }   { objective: '...' }
//   { prop: 'container', state: 'down' }   { figure: 'sentryA', state: 'down' }
//   { unless: 'wireCut', do: [...] }   { if: 'cond', do: [...], else: [...] }   { exit: { to, entry } }   { end: true }
//   { fight: 'crossing' }           a fight from fights.js (waits until it is won)
//   { play: 'engine' }              a prop's own staged moment (waits)   { event: 'name', data }   { stance: 'prone' }
import * as THREE from 'three';
import { SANDBOXES, lengthOf } from './level/index.js';
import { RUN, REPLY, line as scriptLine, holds } from './script/index.js';
import { buildGround } from './ground.js';
import { buildProps } from './props.js';
import { SQUAD } from './squad.js';
import { createRegroup } from './regroup.js';
import { flatRamps, MORNING } from '../proto/daylight.js';

/** Nearest point on a polyline: { d (distance), at (metres along it) }. */
function alongLine(points, x, z) {
  let best = { d: 1e9, at: 0 };
  let run = 0;
  for (let i = 1; i < points.length; i++) {
    const ax = points[i - 1][0];
    const az = points[i - 1][1];
    const bx = points[i][0];
    const bz = points[i][1];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const k = THREE.MathUtils.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (len * len), 0, 1);
    const d = Math.hypot(x - (ax + (bx - ax) * k), z - (az + (bz - az) * k));
    if (d < best.d) best = { d, at: run + len * k };
    run += len;
  }
  return best;
}

export function createWorld(app, deps) {
  const { state, squad, talk, ui, P, fade, sun, hemi, events } = deps;
  const { T, G } = app;
  const reece = squad.men.reece;
  const world = { sandbox: null, ground: null, props: null, leg: null, progress: {}, odo: 0, loading: false, legLog: {} };
  const markerMat = G(P.fire[3], 1.3);
  const markerGeo = new THREE.OctahedronGeometry(0.22, 0);
  let markers = [];
  let chain = null;
  // a run still owed for a leg that was finished before it could start
  let tail = null;
  const queue = [];
  let waitUntil = 0;
  let last = { x: 0, z: 0 };
  const key = (kind, id) => `${world.sandbox.id}:${kind}:${id}`;

  // ---------- loading ----------
  const MECHANICS = { regroup: createRegroup };
  function teardown() {
    if (world.mech) world.mech.dispose();
    if (world.custom) world.custom.dispose();
    if (world.ground) {
      world.props.dispose();
      world.ground.dispose();
    }
    for (const m of markers) app.scene.remove(m.mesh);
    markers = [];
    world.mech = null;
    world.custom = null;
    world.ground = null;
    world.props = null;
  }
  function build(id, entryName) {
    teardown();
    ui.clear();
    talk.leave();
    deps.action(null);
    queue.length = 0;
    chain = null;
    tail = null;
    world.leg = null;
    world.progress = {};
    world.legs = [];
    const def = SANDBOXES[id];
    state.sandbox = id;
    state.entry = entryName;
    state.save();
    world.legLog[id] ??= {};
    if (def.scene) {
      // a scene that runs itself (the aircraft, the descent): it brings its own picture, light and rules
      world.sandbox = { id, name: def.name, hint: def.hint, scene: true, triggers: [], hotspots: [], legs: [] };
      world.custom = def.enter(deps.ctx());
      deps.onLoad(world.sandbox);
      events.emit('sandbox:enter', { id });
      return;
    }
    const sb = def.prepare(state);
    world.sandbox = sb;
    // back to the day palette and the day's men, whatever the last scene left
    app.look.setPalette(flatRamps(MORNING));
    squad.tint('day');
    squad.following = true;
    world.ground = buildGround(app, sb, P, { sun, hemi });
    // the hour of this sandbox: 0 night, 1 clear morning. A sandbox with a mechanic of its own may move it.
    world.clock = sb.clock ?? 1;
    world.ground.day.refresh();
    world.ground.day.set(world.clock);
    world.props = buildProps(app, sb, world.ground, P, squad, state, events);
    squad.ground = world.ground;
    world.legs = sb.legs.map((leg) => ({ ...leg, length: leg.free ? leg.length : lengthOf(leg.points) }));
    // the squad
    const e = sb.entries[entryName] || Object.values(sb.entries)[0];
    for (const who of sb.startWith || []) if (!state.joined.includes(who)) state.joined.push(who);
    for (const mid of SQUAD) {
      const m = squad.men[mid];
      m.groundY = world.ground.heightAt;
      m.blocked = mid === 'reece' ? world.ground.blocked : () => false;
      m.joined = mid === 'reece' || state.joined.includes(mid);
      m.stop();
      m.stance = 'stand';
      m.pose = { tL: -0.08, kL: 0.12, tR: 0.1, kR: 0.14, spine: 0.06 };
      m.gait = 'walk';
      m.speed = 2.5;
      m.armsLocked = false;
      squad.shoulder(m);
      m.model.root.rotation.set(0, m.yaw, 0);
      m.root.visible = m.joined;
      world.ground.track(m);
    }
    reece.place(e.x, e.z);
    reece.yaw = e.yaw;
    reece.faceYaw = null;
    // men not yet found wait where the sandbox says, down on one knee
    for (const mid of Object.keys(sb.waiting || {})) {
      const m = squad.men[mid];
      if (m.joined) continue;
      m.place(sb.waiting[mid][0], sb.waiting[mid][1]);
      m.stance = 'kneel';
      m.root.visible = true;
      m.faceYaw = Math.atan2(reece.x - m.x, reece.z - m.z);
    }
    squad.setOrder([], state.tally);
    squad.formUp();
    last = { x: reece.x, z: reece.z };
    // hotspots get a small marker in the scene: a blinking diamond over the thing
    markers = (sb.hotspots || []).map((h) => {
      const mesh = new THREE.Mesh(markerGeo, markerMat);
      mesh.castShadow = false;
      app.scene.add(mesh);
      return { h, mesh };
    });
    for (const t of sb.triggers || []) t._armed = false;
    if (sb.mechanic) world.mech = MECHANICS[sb.mechanic](deps.ctx());
    deps.onLoad(sb);
    events.emit('sandbox:enter', { id });
  }
  /** Go to a sandbox. With a fade the squad and the state are carried across the dark. */
  world.load = (id, entryName, opts = {}) => {
    if (opts.fade === false) return build(id, entryName);
    world.loading = true;
    reece.stop();
    events.emit('fade');
    fade.through(() => {
      build(id, entryName);
      world.loading = false;
    });
  };

  // ---------- actions ----------
  const warned = new Set();
  const missing = (what, id) => {
    if (!warned.has(id)) console.warn(`marvaux: ${what} ${id} is not in the script yet; passed over`);
    warned.add(id);
    world.missing = [...warned];
    return false;
  };
  function runList(list, done) {
    let i = 0;
    // the list belongs to the chain that started it: if the sandbox has changed under it, it stops where it is
    const mine = chain;
    const next = () => {
      if (chain !== mine) return undefined;
      if (i >= list.length) return done && done();
      const a = list[i++];
      // The sandbox data names lines, replies and runs by the script's ids. An id the script does not have (a section not
      // transcribed yet) is passed over with one warning, so a place can be built and walked before its words exist.
      if (a.say) {
        const known = a.say.filter((id) => scriptLine(id) || missing('line', id));
        return known.length ? talk.beat(known, next) : next();
      }
      if (a.reply) return REPLY[a.reply] || missing('reply', a.reply) ? talk.reply(a.reply, next) : next();
      if (a.wait) {
        waitUntil = app.time + a.wait;
        chain.resume = next;
        return undefined;
      }
      // a fight: the talk stands aside, the fight runs (or its placeholder plays), and the list goes on when it is won
      if (a.fight) return deps.fight(a.fight, world, next);
      // a staged moment a prop plays out by itself (the engine going by): the list waits for it
      if (a.play && world.props && world.props.items[a.play] && world.props.items[a.play].play) return world.props.items[a.play].play(next, a);
      if (a.if !== undefined) return runList(holds(a.if, state) ? a.do || [] : a.else || [], next);
      if (a.event) events.emit(a.event, a.data || {});
      if (a.clear) state.flags[a.clear] = false;
      if (a.stance) for (const mid of SQUAD) squad.men[mid].stance = a.stance;
      if (a.call) a.call();
      if (a.set) state.flags[a.set] = true;
      if (a.join) join(a.join);
      if (a.toast) ui.toast(a.toast);
      if (a.objective) ui.objective(a.objective);
      if (a.prop && world.props && world.props.items[a.prop]) world.props.items[a.prop].set(a.state);
      if (a.prop === 'container' && a.state === 'down') events.emit('container:down');
      if (a.figure && world.props && world.props.items[a.figure]) world.props.items[a.figure].set(a.state);
      if (a.unless !== undefined) {
        if (!holds(a.unless, state)) return runList(a.do, next);
        return next();
      }
      if (a.exit) {
        queue.length = 0;
        chain = null;
        return world.load(a.exit.to, a.exit.entry);
      }
      if (a.end) {
        queue.length = 0;
        chain = null;
        return deps.onEnd();
      }
      state.save();
      return next();
    };
    next();
  }
  /** Run a list inside the list that is already running (a fight's own steps), then call done. */
  world.run = (list, done) => runList(list, done);
  function start(list) {
    chain = { resume: null };
    runList(list, () => {
      chain = null;
      state.save();
    });
  }
  /** Run a list of actions now, or after the list already running. */
  world.act = (list, arrival = false) => {
    queue.push({ list, arrival });
  };
  function join(id) {
    const m = squad.men[id];
    if (m.joined) return;
    m.joined = true;
    m.root.visible = true;
    m.stance = 'stand';
    m.faceYaw = null;
    if (!state.joined.includes(id)) state.joined.push(id);
    squad.setOrder([], state.tally);
  }
  world.join = join;
  world.present = (speaker) => {
    if (squad.men[speaker]) return squad.men[speaker].joined;
    // other voices are present when their figure is in this sandbox
    return !!(world.props && world.props.figures.some((f) => f.id === speaker)) || speaker === 'caption';
  };

  // ---------- hotspots ----------
  const hotPos = (h, out) => {
    if (h.follow) {
      const m = squad.men[h.follow];
      return out.set(m.x, m.y + 2.5, m.z);
    }
    return out.set(h.at[0], world.ground.heightAt(h.at[0], h.at[2]) + h.at[1], h.at[2]);
  };
  const hotOpen = (m) => {
    const h = m.h;
    if (!holds(h.when, state)) return false;
    if (h.needs && !h.needs.every((id) => squad.men[id].joined)) return false;
    if (h.follow && !squad.men[h.follow].joined) return false;
    if (!state.isDone(key('hot', h.id))) return true;
    return !!h.again && !state.isDone(key('hot2', h.id));
  };
  const tmp = new THREE.Vector3();
  /** The open hotspot under a screen point, or null. */
  world.hotspotAt = (x, y) => {
    const open = markers.filter(hotOpen);
    const m = app.pick(open, x, y, (mm) => hotPos(mm.h, tmp).toArray(), 46);
    return m || null;
  };
  let wanted = null;
  /** Walk to a hotspot and use it on arrival. */
  world.use = (m) => {
    wanted = m;
    hotPos(m.h, tmp);
    const d = Math.hypot(tmp.x - reece.x, tmp.z - reece.z);
    const reach = m.h.reach ?? 2.5;
    if (d > reach - 0.1) {
      const k = (d - (reach - 0.8)) / d;
      (reece.travel || reece.goTo).call(reece, reece.x + (tmp.x - reece.x) * k, reece.z + (tmp.z - reece.z) * k);
    }
  };
  function useNow(m) {
    const h = m.h;
    wanted = null;
    reece.stop();
    reece.faceYaw = Math.atan2(hotPos(h, tmp).x - reece.x, tmp.z - reece.z);
    // a thing that must be used in its turn: out of turn it answers with `wrong` and stays where it is
    if (h.only && !holds(h.only, state)) {
      world.act(h.wrong || []);
      return;
    }
    if (!state.isDone(key('hot', h.id))) {
      state.markDone(key('hot', h.id));
      world.act(h.do);
    } else if (h.again) {
      state.markDone(key('hot2', h.id));
      world.act(h.again);
    }
  }

  // ---------- every frame ----------
  let stride = 0;
  app.onTick((t, dt) => {
    if (!world.sandbox || world.loading) return;
    const sb = world.sandbox;
    // footsteps, for whoever listens: one event each time a foot comes down
    const beat = Math.floor(reece.phase / Math.PI);
    if (reece.moving && beat !== stride) events.emit('footstep', { who: 'reece', surface: world.custom ? world.custom.surface() : world.ground.cropAt(reece.x, reece.z) ? 'crop' : world.ground.toneAt(reece.x, reece.z) });
    stride = beat;
    if (world.custom) {
      // a scene that runs itself: the action lists still run, the talk is told nobody is on a leg
      if (chain && chain.resume && t >= waitUntil) {
        const r = chain.resume;
        chain.resume = null;
        r();
      }
      const waits = !chain && queue.length > 0 && talk.holding(queue[0].arrival);
      if (!chain && queue.length && !waits) start(queue.shift().list);
      world.custom.tick(t, dt);
      talk.walk({ leg: null, run: null, progress: 0, length: 0, moving: false, sandbox: sb.id, wandering: false });
      return;
    }
    const step = Math.hypot(reece.x - last.x, reece.z - last.z);
    world.odo += step;
    last = { x: reece.x, z: reece.z };

    // a fight on the combat module has the men: the walk, the legs, the triggers and the hotspots stand aside
    if (deps.fighting && deps.fighting()) {
      if (chain && chain.resume && t >= waitUntil) {
        const r = chain.resume;
        chain.resume = null;
        r();
      }
      talk.walk({ leg: null, run: null, progress: 0, length: 0, moving: false, sandbox: sb.id, wandering: false });
      for (const m of markers) m.mesh.visible = false;
      world.near = null;
      world.ground.day.set(world.clock);
      world.ground.day.follow(deps.rig.target, t);
      world.ground.tick(t, dt);
      return;
    }
    // going underfoot
    const slow = world.ground.slow(reece.x, reece.z);
    reece.speed = 2.5 * slow;
    reece.gait = slow < 1 ? 'trudge' : 'walk';

    // actions: one list at a time
    if (chain && chain.resume && t >= waitUntil) {
      const r = chain.resume;
      chain.resume = null;
      r();
    }
    // an arriving beat lets a run's last lines land and an open reply be answered; a run with more than that left is cut
    const waits = !chain && queue.length > 0 && talk.holding(queue[0].arrival);
    talk.hurry = waits;
    if (!chain && queue.length && !waits) start(queue.shift().list);

    // triggers: walked into, with their condition true
    for (const tr of sb.triggers || []) {
      const inside = Math.hypot(reece.x - tr.at[0], reece.z - tr.at[1]) < tr.r;
      if (!inside) {
        tr._armed = true;
        continue;
      }
      if (!holds(tr.when, state)) continue;
      if (tr.repeat) {
        // an exit: he must have stepped off it since he arrived on it, and no scripted exchange may be mid-way.
        // Walking talk does not hold him at a gate: it is dropped as he goes through.
        if (!tr._armed || chain || queue.length) continue;
        tr._armed = false;
        world.act(tr.do, true);
      } else if (!state.isDone(key('trigger', tr.id))) {
        state.markDone(key('trigger', tr.id));
        world.act(tr.do, true);
      }
    }

    // the leg he is on: the first open, unfinished leg he is near, in the order the sandbox lists them
    let active = null;
    for (const leg of world.legs) {
      if (state.isDone('leg:' + leg.id) || !holds(leg.when, state)) continue;
      if (leg.free) {
        // a leg with no line on the ground: its talk is paced by the distance he walks, whichever way he walks it
        world.progress[leg.id] = Math.min(leg.length, (world.progress[leg.id] ?? 0) + step);
        active = leg;
        break;
      }
      const n = alongLine(leg.points, reece.x, reece.z);
      if (n.d > 8) continue;
      // a leg begins at its beginning: he has to pass near the start, or already be under way on it
      // (a walk back that is set off part of the way along says so: anywhere)
      if (world.progress[leg.id] === undefined && n.at > 7 && !leg.anywhere) continue;
      world.progress[leg.id] = Math.max(world.progress[leg.id] ?? 0, n.at);
      active = leg;
      break;
    }
    let runId = null;
    if (active) {
      runId = (active.runs || []).find((id) => (RUN[id] || missing('run', id)) && holds(RUN[id].if, state) && (!RUN[id].first || RUN[id].first === state.firstFound)) || null;
      const log = (world.legLog[sb.id][active.id] ??= { length: active.length, table: active.table, t0: t, t1: null, walked: 0, movingTime: 0 });
      log.walked += step;
      if (reece.moving) log.movingTime += dt;
      const rsNow = talk.runState();
      const runOver = !runId || state.isDone('run:' + runId) || (rsNow && rsNow.run.id === runId && rsNow.finished);
      // a free leg ends when its distance is walked, or when what it was leading to has happened and its talk is done
      const over = active.free ? world.progress[active.id] >= active.length - 0.01 || (holds(active.until, state) && runOver) : world.progress[active.id] >= active.length - 1.5;
      if (over) {
        log.t1 = t;
        state.markDone('leg:' + active.id);
        // he reached the end before the run could begin (somebody was still talking): it is still owed, at the stop
        const rs = talk.runState();
        if (runId && !state.isDone('run:' + runId) && !(rs && rs.run.id === runId)) tail = { id: active.id, runId, length: active.length };
      }
      // the speakers of the run close up to him
      if (world.leg !== active.id && runId) squad.setOrder([...new Set(RUN[runId].lines.map((l) => l[1]))], state.tally);
    } else if (world.leg) squad.setOrder([], state.tally);
    world.leg = active ? active.id : null;
    if (tail) {
      const rs = talk.runState();
      if ((active && active.id !== tail.id) || state.isDone('run:' + tail.runId) || (rs && rs.run.id === tail.runId)) tail = null;
    }
    talk.walk(tail && !active
      ? { leg: tail.id, run: tail.runId, progress: tail.length, length: tail.length, moving: reece.moving, sandbox: sb.id, wandering: false }
      : {
        leg: world.leg, run: runId, progress: active ? world.progress[active.id] : 0, length: active ? active.length : 0,
        moving: reece.moving, sandbox: sb.id, wandering: !active,
      });

    // hotspots: markers blink over what can be used; arriving at the wanted one uses it
    let near = null;
    for (const m of markers) {
      const open = hotOpen(m);
      hotPos(m.h, tmp);
      const d = Math.hypot(tmp.x - reece.x, tmp.z - reece.z);
      m.mesh.visible = open && d < 22 && Math.floor(t * 3) % 3 !== 0;
      m.mesh.position.copy(tmp);
      m.mesh.rotation.y = Math.floor(t * 4) * 0.4;
      if (open && d < 3.2 && (!near || d < near.d)) near = { m, d };
      if (open && wanted === m && d <= (m.h.reach ?? 2.5) && !chain && !queue.length) useNow(m);
    }
    world.near = near ? near.m.h : null;

    // the light of the hour; the sun follows the view so the shadow map stays sharp where the camera is
    if (world.mech) world.mech.tick(t, dt);
    world.ground.day.set(world.clock);
    world.ground.day.follow(deps.rig.target, t);
    world.ground.tick(t, dt);
  });

  world.context = () => ({ sandbox: world.sandbox ? world.sandbox.id : null, leg: world.leg, progress: world.leg ? world.progress[world.leg] : null, odo: world.odo, moving: reece.moving && !world.custom });
  world.busy = () => !!chain || queue.length > 0 || !!tail;
  world.markers = () => markers;
  return world;
}
