// The regroup: the pasture's own mechanic. He is down in the dark with his canopy beside him. Cut it away; then find the
// others with the clicker: one click, and any friend in earshot answers with two and shows himself. Walk up to a man who
// has shown himself and he joins. The first man found decides the form of leg 2a's talk; the sergeant, at the gap,
// answers only when the other three are in. While this goes on the sun comes up.
//
// What the descent hands over (state.landing): where he came down, whether the canopy was holed (a hard landing: slow
// for fifteen seconds) and how long the searchlight had him (seen: the others have gone to ground further off and hear
// the clicker from less far).
import * as THREE from 'three';
import { STANCES } from '../proto/kit.js';
import { PASTURE } from '../proto/drop-field.js';
import { createSpots } from './scenes/spots.js';

const FIND = { lofty: '2.02', taff: '2.04', joe: '2.07' };

export function createRegroup(ctx) {
  const { app, state, squad, talk, world, ui, events, P } = ctx;
  const men = squad.men;
  const reece = men.reece;
  const A = PASTURE;
  const landing = state.landing || { x: -12, z: -4, hard: false, spotted: 0 };
  const scattered = landing.spotted >= 0.5;
  const F = { hear: scattered ? 24 : 34, clickT: 0, pending: [], slowT: 0, t: 0 };
  const flags = state.flags;
  const spots = createSpots(app, P.fire[3]);
  const found = () => ['lofty', 'taff', 'joe'].filter((id) => men[id].joined);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const chest = (ch) => [ch.x, ch.y + 1.9 * ch.who.scale, ch.z];

  // his own canopy, collapsed beside him
  const chute = new THREE.Mesh(new THREE.SphereGeometry(2.3, 10, 5).scale(1, 0.13, 0.8), app.T(P.sky[6]));
  chute.castShadow = true;
  chute.visible = false;
  app.scene.add(chute);

  // ---------- where the others are ----------
  const place = () => {
    for (const id of ['lofty', 'taff', 'joe', 'pryce']) {
      const ch = men[id];
      if (ch.joined) continue;
      const push = scattered && id !== 'pryce' && id !== 'taff' ? 1.18 : 1;
      ch.place(THREE.MathUtils.clamp(A[id].x * push, A.x0 + 1.5, A.x1 - 1.5), THREE.MathUtils.clamp(A[id].z * push, A.z0 + 2, A.z1 - 1));
      ch.stance = id === 'pryce' ? 'stand' : 'kneel';
      ch.pose = { ...STANCES[ch.stance] };
      ch.faceYaw = Math.atan2(reece.x - ch.x, reece.z - ch.z);
      ch.yaw = ch.faceYaw;
      ch.revealed = false;
      ch.root.visible = false;
    }
    hangJoe(!men.joe.joined);
  };
  // Joe came down in the hedge corner: he hangs in his harness a foot off the ground, the canopy spread over the
  // hedge above him, until the corporal gets to him and he is cut down
  const joeChute = new THREE.Group();
  {
    const silk = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1.1, 0.34, 0.8), app.T(P.sky[6]));
    silk.castShadow = true;
    joeChute.add(silk);
    for (const [sx, sz] of [[-0.5, -0.3], [0.5, -0.3], [-0.4, 0.4], [0.4, 0.4]]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.5, 0.03), app.T(P.sky[5]));
      line.position.set(sx, -0.65, sz);
      line.rotation.set(sz * 0.5, 0, -sx * 0.5);
      joeChute.add(line);
    }
    joeChute.visible = false;
    app.scene.add(joeChute);
  }
  function hangJoe(on) {
    const ch = men.joe;
    if (on) {
      ch.stance = 'stand';
      ch.pose = { ...STANCES.stand };
      ch.groundY = (x, z) => world.ground.heightAt(x, z) + 0.45;
      ch.model.gunMount.visible = false;
      for (const k of ['armL', 'armR']) {
        ch.model[k].up.rotation.x = -2.8;
        ch.model[k].fo.rotation.x = -0.25;
      }
      joeChute.position.set(ch.x - 0.5, world.ground.heightAt(ch.x, ch.z) + 3.0, ch.z + 0.2);
    } else {
      ch.groundY = world.ground.heightAt;
      squad.shoulder(ch);
    }
    ch.hung = on;
  }
  place();

  // ---------- the steps ----------
  const offerClick = () => ctx.action('Click', click);
  function start() {
    if (flags.cutAway) {
      // resumed part-way: he is up and looking (or they are all in, and there is nothing left to do here)
      if (!flags.regrouped) offerClick();
      return;
    }
    reece.stance = 'kneel';
    chute.position.set(reece.x - 2.2, world.ground.heightAt(reece.x - 2.2, reece.z + 0.8) + 0.2, reece.z + 0.8);
    chute.visible = true;
    const marsh = world.ground.toneAt(reece.x, reece.z) === 'wet';
    F.slowT = landing.hard ? 15 : marsh ? 10 : 0;
    events.emit('landing', { hard: !!landing.hard, marsh });
    // one of three captions, by how he came down
    world.act([{ say: [landing.hard ? '1.05' : marsh ? '1.06' : '1.04'] }]);
    ui.objective('Cut away the canopy');
    ctx.hint('cut away the canopy');
    ctx.action('Cut away', cutAway);
    spots.add('chute', 'Cut away', () => [chute.position.x, chute.position.y + 0.6, chute.position.z], cutAway, { pulse: true });
  }
  function cutAway() {
    if (flags.cutAway) return;
    flags.cutAway = true;
    spots.drop('chute');
    reece.stance = 'stand';
    events.emit('chute:cut');
    world.act([{ say: ['2.01'] }]);
    ctx.hint('tap or hold to walk · Click, and wait for two back');
    offerClick();
  }
  function click() {
    if (!flags.cutAway || F.clickT > 0 || flags.regrouped) return;
    F.clickT = 1.6;
    ui.float('click', chest(reece), 1.2);
    let answered = 0;
    for (const id of ['lofty', 'taff', 'joe', 'pryce']) {
      const ch = men[id];
      if (ch.joined) continue;
      // the sergeant keeps quiet until the others are in
      if (id === 'pryce' && found().length < 3) continue;
      if (dist(ch, reece) > F.hear) continue;
      F.pending.push({ ch, t: 0.7 + answered * 0.3 });
      answered++;
    }
    events.emit('click', { answered });
    if (!answered) ui.toast('No answer. Try nearer.', 2);
  }
  function find(id) {
    const ch = men[id];
    const n = found().length;
    if (n === 0) state.firstFound = id;
    if (id === 'joe' && ch.hung) {
      hangJoe(false);
      ui.toast('Joe is cut down out of the hedge');
    }
    world.join(id);
    spots.drop('man-' + id);
    flags['found' + (n + 1)] = true;
    events.emit('found', { who: id });
    // a hard landing gets Lofty's opinion of it instead of his usual greeting
    const line = id === 'lofty' && landing.hard && n === 0 ? '2.03' : FIND[id];
    const list = [{ say: [line] }];
    if (men.lofty.joined && men.taff.joined && !flags.said205) {
      flags.said205 = true;
      list.push({ say: ['2.05', '2.06'] });
    }
    world.act(list, true);
    ui.objective(n + 1 < 3 ? `Find the others · ${n + 1} of 4` : 'Three in. The sergeant is at the gap in the hedge');
  }

  const api = { spots };
  api.tick = (t, dt) => {
    F.t += dt;
    spots.tick(t);
    if (!api.started) {
      api.started = true;
      start();
    }
    // the clicker goes away once all five are together
    if (flags.regrouped && !api.put) {
      api.put = true;
      ctx.action(null);
      spots.drop();
    }
    // a hard or a wet landing leaves him slow for a while
    if (F.slowT > 0) {
      F.slowT -= dt;
      reece.speed = Math.min(reece.speed, 1.3);
      reece.gait = 'trudge';
    }
    // he cannot walk off until the canopy is cut away
    if (!flags.cutAway && reece.goal) reece.stop();
    chute.visible = chute.visible && (!flags.cutAway || F.t < 9999);
    F.clickT -= dt;
    // answers to a click come back after a moment, each man in turn: two clicks, and he shows himself
    for (let i = F.pending.length - 1; i >= 0; i--) {
      const p = F.pending[i];
      p.t -= dt;
      if (p.t > 0) continue;
      F.pending.splice(i, 1);
      ui.float('click-clack', chest(p.ch), 1.6);
      p.ch.revealed = true;
    }
    // the dark hides a man until he answers or until he is close; as the light comes up he is seen from further off
    const sight = THREE.MathUtils.lerp(12, 30, THREE.MathUtils.clamp((world.clock - 0.2) / 0.6, 0, 1));
    const n = found().length;
    for (const id of ['lofty', 'taff', 'joe', 'pryce']) {
      const ch = men[id];
      if (ch.joined) continue;
      const d = dist(ch, reece);
      if (id === 'pryce' && n < 3) {
        ch.root.visible = d < sight;
        continue;
      }
      if (d < sight) ch.revealed = true;
      ch.root.visible = ch.revealed;
      if (id === 'joe') joeChute.visible = ch.revealed || world.clock > 0.6;
      ch.faceYaw = Math.atan2(reece.x - ch.x, reece.z - ch.z);
      if (ch.revealed && id !== 'pryce' && !spots.has('man-' + id)) spots.add('man-' + id, ch.who.name, () => chest(ch), () => (reece.travel || reece.goTo).call(reece, ch.x + (reece.x - ch.x) / Math.max(1, d) * 1.6, ch.z + (reece.z - ch.z) / Math.max(1, d) * 1.6), { once: false });
      if (ch.revealed && id !== 'pryce' && d < 3.2 && flags.cutAway && !world.busy()) find(id);
    }
    // the sunrise: about seventy-five seconds from landing to clear morning. It will not get far ahead of the regroup,
    // creeps if he dawdles, and is pulled on by every man he finds.
    const want = flags.regrouped ? 1 : [0.08, 0.3, 0.5, 0.7][Math.min(3, n)] + (flags.cutAway ? 0.12 : 0);
    const cap = flags.regrouped ? 1 : Math.min(0.92, want + 0.14);
    if (world.clock < want) world.clock = Math.min(want, world.clock + dt / 9);
    else world.clock = Math.min(cap, world.clock + (dt / 75) * (world.clock < cap ? 1 : 0));
    state.clock = +world.clock.toFixed(3);
  };
  api.tap = (e) => spots.tap(e.x, e.y);
  api.debug = () => ({ found: found(), hear: F.hear, scattered, clock: +world.clock.toFixed(2), spots: spots.list(), revealed: ['lofty', 'taff', 'joe', 'pryce'].filter((id) => men[id].revealed) });
  api.click = click;
  api.cutAway = cutAway;
  api.dispose = () => {
    spots.dispose();
    app.scene.remove(chute);
    chute.geometry.dispose();
    app.scene.remove(joeChute);
    joeChute.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    if (men.joe.hung) hangJoe(false);
    ctx.action(null);
  };
  return api;
}
