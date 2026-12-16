// The five men, and how four of them keep company with the fifth.
// The builders are copied from the drop vignette (src/proto/drop.js: one silhouette cue each, as the campaign document
// lists them) and re-coloured from the WWII ramps, so this file does not depend on a vignette that is still changing.
import * as THREE from 'three';
import { character } from '../proto/kit.js';

/** Who is who. color is the man's bubble colour: the eye learns the speaker from it before it reads the name. */
export const WHO = {
  reece: { name: 'Reece', scale: 1.1, color: '#f4efe2' },
  pryce: { name: 'Pryce', scale: 1.12, color: '#f8bc4e' },
  lofty: { name: 'Lofty', scale: 1.27, color: '#a6d86c' },
  joe: { name: 'Joe', scale: 0.99, color: '#8fc7ee' },
  taff: { name: 'Taff', scale: 1.05, color: '#f29080' },
  // voices that are not squad
  aubert: { name: 'Mme Aubert', scale: 0.98, color: '#dcc0ec' },
  boy: { name: 'The boy', scale: 0.8, color: '#cfe6a4' },
  sentry: { name: 'Sentry', scale: 1.08, color: '#b8c4d0' },
};
export const SQUAD = ['reece', 'pryce', 'lofty', 'joe', 'taff'];
const BUILD = { head: 1.22, limb: 1.3, sh: 0.22, chest: 0.2, waist: 0.17, hip: 0.175, depth: 0.72 };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function createSquad(app, P) {
  const { T, G } = app;
  // pale khaki smocks: they stand off grass, mud and hedge alike
  const uniform = { skin: T(P.skin[1]), top: T(P.mud[5]), pants: T(P.mud[4]), boot: T(P.mud[1]), glove: T(P.skin[0]) };
  const part = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  // Kit that tells them apart at forty pixels: one cue each.
  function dress(id, model) {
    const helmet = part(model.head, new THREE.SphereGeometry(0.128, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), T(P.olive[1]), 0, 0.02, 0);
    helmet.scale.set(1, 0.95, 1.08);
    part(model.head, new THREE.CylinderGeometry(0.135, 0.14, 0.022, 10), T(P.olive[0]), 0, 0.0, 0);
    // everyone: a pouch on the chest; all but the sergeant: the pack low on the back
    part(model.spine, box(0.3, 0.2, 0.15), T(P.mud[2]), 0, 0.2, 0.2);
    if (id !== 'pryce') part(model.spine, box(0.34, 0.4, 0.17), T(P.olive[2]), 0, 0.3, -0.21);
    if (id === 'reece') {
      // the one pale band on any helmet, and a toggle rope coiled on the hip
      part(model.head, new THREE.CylinderGeometry(0.133, 0.136, 0.045, 10), G(P.sky[6], 0.95), 0, 0.03, 0);
      part(model.spine, new THREE.TorusGeometry(0.09, 0.03, 4, 8), T(P.mud[3]), 0.21, 0.04, 0.03).rotation.y = Math.PI / 2;
    }
    if (id === 'pryce') {
      // a wool cap comforter showing under the rim, and the big square haversack worn high
      part(model.head, new THREE.CylinderGeometry(0.118, 0.118, 0.06, 10), T(P.mud[2]), 0, -0.03, 0);
      part(model.spine, box(0.46, 0.46, 0.26), T(P.mud[3]), 0, 0.42, -0.26);
      part(model.spine, box(0.48, 0.06, 0.28), T(P.mud[1]), 0, 0.5, -0.26);
      part(model.spine, box(0.2, 0.16, 0.06), T(P.mud[2]), -0.2, 0.08, 0.12);
    }
    if (id === 'lofty') {
      // the long gun across the shoulders, bipod legs standing up at one end
      part(model.spine, box(1.5, 0.08, 0.08), T(P.sky[0]), 0.05, 0.62, -0.13);
      part(model.spine, box(0.28, 0.12, 0.1), T(P.mud[1]), -0.5, 0.6, -0.13);
      for (const s of [-0.05, 0.05]) part(model.spine, box(0.03, 0.3, 0.03), T(P.sky[2]), 0.62, 0.78, -0.13 + s);
    }
    if (id === 'joe') {
      // round spectacles that catch the light as two pale pixels, and the lamp box on his chest
      for (const s of [-0.042, 0.042]) part(model.head, box(0.04, 0.04, 0.02), G(P.sky[6], 1.2), s, -0.005, 0.105).castShadow = false;
      part(model.spine, box(0.2, 0.2, 0.13), T(P.sky[1]), 0, 0.4, 0.2);
      part(model.spine, box(0.1, 0.1, 0.03), G(P.sky[4], 1.0), 0, 0.4, 0.27);
    }
    if (id === 'taff') {
      // the shovel handle standing up behind the right shoulder, a pale satchel on the left hip
      part(model.spine, box(0.045, 0.74, 0.045), T(P.mud[2]), -0.15, 0.62, -0.24);
      part(model.spine, box(0.17, 0.22, 0.03), T(P.sky[2]), -0.15, 0.36, -0.3);
      part(model.spine, box(0.2, 0.22, 0.1), T(P.sky[6]), 0.21, 0.02, 0.06);
    }
  }
  const men = {};
  for (const id of SQUAD) {
    const ch = character(app, { x: 0, z: 0, scale: WHO[id].scale, build: BUILD, mats: uniform, stance: 'stand', gait: 'walk', speed: 2.5 });
    dress(id, ch.model);
    ch.id = id;
    ch.who = WHO[id];
    ch.joined = id === 'reece';
    men[id] = ch;
  }

  /** A figure that is not squad: the widow, the boy, a sentry. Stands where it is put and can lie down. */
  const figure = (who, x, z, yaw = 0) => {
    const mats = who === 'sentry'
      ? { skin: T(P.skin[0]), top: T(P.sky[3]), pants: T(P.sky[2]), boot: T(P.sky[0]), glove: T(P.skin[0]) }
      : who === 'aubert'
        ? { skin: T(P.skin[1]), top: T(P.sky[1]), pants: T(P.sky[0]), boot: T(P.mud[0]), glove: T(P.skin[1]) }
        : { skin: T(P.skin[1]), top: T(P.fire[1]), pants: T(P.mud[2]), boot: T(P.mud[0]), glove: T(P.skin[1]) };
    const ch = character(app, { x, z, yaw, scale: WHO[who].scale, build: BUILD, mats, stance: 'stand', gait: 'walk', speed: 0 });
    if (who === 'sentry') {
      const helmet = part(ch.model.head, new THREE.SphereGeometry(0.13, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), T(P.sky[1]), 0, 0.02, 0);
      helmet.scale.set(1.05, 0.95, 1.15);
    }
    if (who === 'aubert') {
      part(ch.model.head, new THREE.SphereGeometry(0.115, 8, 6), T(P.sky[5]), 0, 0.03, -0.02);
      part(ch.model.hips, new THREE.CylinderGeometry(0.2, 0.34, 0.7, 8), T(P.sky[1]), 0, -0.3, 0);
    }
    if (who === 'boy') part(ch.model.head, new THREE.SphereGeometry(0.115, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), T(P.mud[1]), 0, 0.03, 0);
    ch.id = who;
    ch.who = WHO[who];
    return ch;
  };

  // ---------- following ----------
  // Reece leaves a trail of crumbs as he walks. Each follower aims at a point some way back along that trail, with a
  // little offset to one side, so the four string out behind him in a loose file and go through a gate where he did.
  const trail = [];
  const leader = men.reece;
  const FILE = [
    { back: 1.5, side: 1.15 },
    { back: 2.9, side: -1.0 },
    { back: 4.4, side: 0.9 },
    { back: 5.9, side: -0.8 },
  ];
  const squad = { men, figure, uniform, trail, order: [], ground: null };
  /** Who walks nearest him: the speakers of the current run close up; otherwise the man with the highest tally (ties: Pryce). */
  squad.setOrder = (speakers, tally) => {
    const joined = SQUAD.filter((id) => id !== 'reece' && men[id].joined);
    const rank = (id) => (speakers.includes(id) ? 100 - speakers.indexOf(id) : 0) + (tally[id] || 0) + (id === 'pryce' ? 0.5 : 0);
    squad.order = joined.sort((a, b) => rank(b) - rank(a));
  };
  squad.resetTrail = () => {
    trail.length = 0;
    // a short trail straight behind him, so they have somewhere to stand at once
    for (let i = 12; i >= 0; i--) trail.push({ x: leader.x - Math.sin(leader.yaw) * i * 0.6, z: leader.z - Math.cos(leader.yaw) * i * 0.6 });
  };
  /** Put the joined men on their places behind him at once (after a sandbox loads). */
  squad.formUp = () => {
    squad.resetTrail();
    squad.order.forEach((id, i) => {
      const p = slot(i);
      men[id].place(p.x, p.z);
      men[id].yaw = leader.yaw;
      men[id].stop();
    });
  };
  const pointBack = (dist) => {
    let left = dist;
    for (let i = trail.length - 1; i > 0; i--) {
      const a = trail[i];
      const b = trail[i - 1];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d >= left) {
        const k = left / (d || 1);
        return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: a.x - b.x, dz: a.z - b.z };
      }
      left -= d;
    }
    const e = trail[0] || { x: leader.x, z: leader.z };
    return { x: e.x, z: e.z, dx: Math.sin(leader.yaw), dz: Math.cos(leader.yaw) };
  };
  const slot = (i) => {
    const f = FILE[i] || FILE[FILE.length - 1];
    const p = pointBack(f.back);
    const len = Math.hypot(p.dx, p.dz) || 1;
    const sx = p.x + (p.dz / len) * f.side;
    const sz = p.z - (p.dx / len) * f.side;
    // the offset place may be in a hedge: then walk the trail itself
    if (squad.ground && squad.ground.blocked(sx, sz)) return { x: p.x, z: p.z };
    return { x: sx, z: sz };
  };
  app.onTick(() => {
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(leader.x - last.x, leader.z - last.z) > 0.6) {
      trail.push({ x: leader.x, z: leader.z });
      if (trail.length > 40) trail.shift();
    }
    squad.order.forEach((id, i) => {
      const m = men[id];
      const p = slot(i);
      const d = Math.hypot(p.x - m.x, p.z - m.z);
      // they stop when he stops: a man only moves off again once his place has moved a pace away from him
      if (d > (m.goal ? 0.25 : 1.0)) {
        m.goTo(p.x, p.z);
        // close up briskly when left behind, but never faster than a jog
        m.speed = Math.min(4.2, leader.speed * (d > 3 ? 1.45 : 1.02));
        m.gait = d > 5 ? 'run' : 'walk';
      } else if (!m.goal) {
        m.faceYaw = leader.moving ? null : Math.atan2(leader.x - m.x, leader.z - m.z);
      }
    });
  });
  return squad;
}
