// Wayfinding: shows where the current objective is, without a map.
//
// What it shows is worked out every frame from the story's flags, so it is right after a restart or a skipped beat:
//   1. GUIDE (in the story data) names the hotspot the story wants next: the first entry whose flags match.
//   2. If that hotspot is in another place, the target becomes the door hotspot that leads toward it. Which door leads
//      where is read from the beats themselves (a tap beat that runs ['zone', name]), so it cannot drift from the story.
//   3. If a doorway of the current place (a zone's `rooms`) lies between her and the target, the target becomes that doorway.
//   4. If what is left is an ordinary thing to examine close by, no arrow is shown: its own marker pulses a little harder.
//
// What the player sees:
//   - a cyan double chevron hovering over the doorway, bobbing in three steps, with a soft patch of light on the threshold;
//   - when the doorway is off screen, one arrow at the edge of the screen pointing toward it, with the distance;
//   - in the "on" setting only: three faint chevrons on the ground ahead of her feet when she stands still or walks away.
// It waits a moment after the objective changes, dims while anyone is talking, and never sits over a speech bubble.
// Tapping the chevron or the edge arrow walks her there.
//
// The host (src/adventure.js) passes in: scene, camera, glow, H, story, steps, hotspots, beats, zones, zone() (the
// current one), groundAt(x, z), toScreen(x, y, z), routeTo(x, z) (the points she would walk through) and
// go(dest) (walk there).
import * as THREE from 'three';
import { LIGHT_LAYER } from './engine/lightpaint.js';

const CYAN = 0x7fe0d4;        // the top of the palette's cyan ramp: nothing else that can be tapped uses it
const CYAN_DIM = 0x2e9a9c;
const DELAY = 2.2;            // seconds of quiet after the target changes before anything is shown
const NEAR = 6;               // metres: closer than this, only the door chevron remains
const FAR_SPOT = 14;          // metres: an ordinary hotspot farther than this gets a chevron as if it were a door
const PULSE_AFTER = 7;        // seconds before a nearby target's own marker starts to pulse harder
export const MODES = ['subtle', 'on', 'off'];

export function createGuide(env) {
  const { scene, camera, glow, H, story, steps, hotspots, beats, zones } = env;
  const byId = new Map(hotspots.map((h) => [h.id, h]));

  // ---- which door leads where: links[fromZone][toZone] = hotspot id ----
  const links = {};
  const doorIds = new Set();
  for (const b of beats) {
    const cut = b.tap && b.run.find((a) => a[0] === 'zone');
    const h = cut && byId.get(b.tap);
    if (!h || h.zone === cut[1]) continue;
    links[h.zone] = links[h.zone] || {};
    links[h.zone][cut[1]] = h.id;
    doorIds.add(h.id);
  }
  // the door to take first, going from one place to another (breadth-first over the places)
  function firstDoor(from, to) {
    const seen = new Set([from]);
    let edge = Object.entries(links[from] || {}).map(([z, id]) => [z, id]);
    while (edge.length) {
      const next = [];
      for (const [z, id] of edge) {
        if (z === to) return id;
        if (seen.has(z)) continue;
        seen.add(z);
        for (const z2 of Object.keys(links[z] || {})) next.push([z2, id]);
      }
      edge = next;
    }
    return null;
  }

  const flagsOk = (o, flags) => (o.if || []).every((f) => flags.has(f)) && !(o.not || []).some((f) => flags.has(f));

  // Where to send her, for a given place, position and set of flags. Returns null when there is nothing to point at.
  //   { key, kind: 'door' | 'room' | 'spot' | 'near', final, target, point: [x, y, z], foot: [x, z], walk }
  function resolve(zoneName, x, z, flags) {
    const step = steps.find((s) => flagsOk(s, flags));
    const final = step && byId.get(step.to);
    if (!final) return null;
    let target = final;
    if (final.zone !== zoneName) {
      target = byId.get(firstDoor(zoneName, final.zone));
      if (!target) return null;
    }
    const zone = zones[zoneName];
    const rooms = zone.rooms || [];
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      const from = r.inside(x, z);
      const to = r.inside(target.stand[0], target.stand[1]);
      if (from === to) continue;
      // going in, she is walked to the far end of the doorway's path; coming out, to its near end
      const end = to ? r.path[r.path.length - 1] : r.path[0];
      const door = r.door || [r.path[0][0], zone.groundAt(r.path[0][0], r.path[0][1]) + 2.6, r.path[0][1]];
      return { key: `room:${zoneName}:${i}:${to}`, kind: 'room', final, target, point: door, foot: r.foot || [door[0], door[2]], walk: { to: end } };
    }
    const point = [target.at[0], target.at[1] + 0.95, target.at[2]];
    const base = { final, target, point, foot: target.stand, walk: { hotspot: target } };
    if (doorIds.has(target.id)) return { key: `door:${target.id}`, kind: 'door', ...base };
    const far = Math.hypot(target.at[0] - x, target.at[2] - z) > FAR_SPOT;
    return { key: `spot:${target.id}`, kind: far ? 'spot' : 'near', ...base };
  }

  // ---- the chevron over the doorway: two V shapes, built from boxes, in an emitting material ----
  const BRIGHT = glow(CYAN, 1.5);
  const DIM = glow(CYAN_DIM, 1.0);
  const armGeo = new THREE.BoxGeometry(0.5, 0.17, 0.12);
  const chevron = new THREE.Group();
  const arms = [];
  for (const y of [0, 0.4]) {
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, BRIGHT);
      arm.position.set(side * 0.16, y + 0.16, 0);
      arm.rotation.z = side * Math.PI / 4;
      chevron.add(arm);
      arms.push(arm);
    }
  }
  chevron.visible = false;
  scene.add(chevron);

  // ---- the patch of light on the threshold: a soft additive oval, like the street's faked lamp pools ----
  const softTex = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 64, height: 64 }));
  {
    const c = softTex.image.getContext('2d');
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
  }
  const patchMat = new THREE.MeshBasicMaterial({ map: softTex, color: CYAN_DIM, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.7).rotateX(-Math.PI / 2), patchMat);
  patch.layers.set(LIGHT_LAYER);
  patch.renderOrder = 7;
  patch.visible = false;
  scene.add(patch);

  // ---- the chevrons on the ground ahead of her feet ("on" only): flat, additive, pointing along +z before they are turned ----
  const trailMats = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: CYAN_DIM, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const trail = new THREE.Group();
  const flatArm = new THREE.BoxGeometry(0.44, 0.02, 0.13);
  const trailMarks = trailMats.map((mat, i) => {
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(flatArm, mat);
      arm.layers.set(LIGHT_LAYER);
      arm.position.set(side * 0.14, 0, -0.14);
      arm.rotation.y = side * Math.PI / 4;
      g.add(arm);
    }
    g.scale.setScalar(1.35);
    g.position.z = 1.2 + i * 0.9;
    trail.add(g);
    return g;
  });
  trail.visible = false;
  scene.add(trail);

  // ---- the arrow at the edge of the screen: a page element, so it stays crisp and can be tapped ----
  const edge = document.getElementById('nav');
  const edgeArrow = document.getElementById('navA');
  const edgeDist = document.getElementById('navD');
  const sayEl = document.getElementById('say');
  const uiEl = document.getElementById('ui');
  const button = document.getElementById('guide');

  let mode = 'subtle';
  try {
    const saved = localStorage.getItem('pol-guide');
    if (MODES.includes(saved)) mode = saved;
  } catch (e) {
    // storage is not available in every embedding; the default is fine
  }
  const label = () => {
    if (button) button.textContent = `Guide: ${mode}`;
  };
  function setMode(m) {
    mode = MODES.includes(m) ? m : 'subtle';
    try {
      localStorage.setItem('pol-guide', mode);
    } catch (e) {
      // not being able to remember the setting is harmless
    }
    label();
  }
  label();
  if (button) {
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
    });
  }
  if (edge) {
    edge.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      go();
    });
  }

  // ---- state ----
  let dest = null;          // what resolve() last returned
  let key = '';             // its key: when this changes the delay starts again
  let quiet = 0;            // seconds without dialogue since the target last changed
  let shown = false;        // the chevron is up
  let lost = 0;             // seconds she has stood still or walked away from the target
  let right = 0;            // seconds she has been heading the right way
  let dir = null;           // unit vector of the first leg of the way there, for the ground chevrons
  let dirAt = -9;           // when that was last worked out
  let last = { x: H.x, z: H.z };
  const state = { kind: '', chevron: false, edge: false, trail: false, pulse: null, dim: false };

  function go() {
    if (!dest || story.busy || story.ended) return false;
    env.go(dest);
    return true;
  }

  // is this screen point on the chevron? (a finger's width around it)
  function at(px, py) {
    if (!chevron.visible) return false;
    const s = env.toScreen(dest.point[0], dest.point[1] + 0.3, dest.point[2]);
    return Math.hypot(px - s.x, py - s.y) < Math.max(36, Math.min(innerWidth, innerHeight) * 0.06);
  }

  function hideAll() {
    chevron.visible = false;
    patch.visible = false;
    trail.visible = false;
    if (edge) edge.style.display = 'none';
    state.chevron = state.edge = state.trail = false;
    state.pulse = null;
  }

  function update(t, dt) {
    const zone = env.zone();
    dest = story.ended ? null : resolve(zone.name, H.x, H.z, story.flags);
    const k = dest ? dest.key : '';
    if (k !== key) {
      key = k;
      quiet = 0;
      shown = false;
      lost = 0;
    }
    state.kind = dest ? dest.kind : '';
    state.dim = story.busy;
    if (!story.busy) quiet += dt;
    if (!dest || mode === 'off' || env.fading()) {
      hideAll();
      return;
    }
    if (quiet > DELAY) shown = true;
    if (!shown) {
      hideAll();
      return;
    }

    // a nearby thing to examine: no arrow at all, its own marker does the work (see markTick in adventure.js)
    // Only if it is out of view (a narrow phone screen) does the edge arrow point the way to it.
    if (dest.kind === 'near') {
      hideAll();
      state.pulse = quiet > PULSE_AFTER ? dest.target.id : null;
      if (state.pulse) placeEdge(Math.hypot(dest.point[0] - H.x, dest.point[2] - H.z), true);
      return;
    }
    state.pulse = null;

    // the chevron: always the same size on screen, turned to face the camera, stepping down toward the door
    const [px, py, pz] = dest.point;
    const frame = Math.floor(t * 3) % 3;
    chevron.visible = true;
    state.chevron = true;
    chevron.position.set(px, py + (story.busy ? 0 : (2 - frame) * 0.13), pz);
    chevron.rotation.y = Math.atan2(camera.position.x - env.target().x, camera.position.z - env.target().z);
    chevron.scale.setScalar(1.45 * Math.min(1.6, 1.25 / camera.zoom));
    for (const arm of arms) arm.material = story.busy ? DIM : BRIGHT;
    patch.visible = true;
    patch.position.set(dest.foot[0], env.groundAt(dest.foot[0], dest.foot[1]) + 0.06, dest.foot[1]);
    patchMat.opacity = story.busy ? 0.3 : 0.7;

    const dist = Math.hypot(px - H.x, pz - H.z);
    placeEdge(dist);
    placeTrail(t, dt, dist);
    last = { x: H.x, z: H.z };
  }

  // the arrow at the edge of the screen, when the chevron itself is out of view
  function placeEdge(dist, anyDistance) {
    if (!edge) return;
    const s = env.toScreen(dest.point[0], dest.point[1], dest.point[2]);
    // the part of the screen that is free: clear of the objective line at the top and of the corner buttons at the bottom
    const x0 = 34;
    const x1 = innerWidth - 34;
    const y0 = 78;
    const y1 = innerHeight - ((uiEl ? uiEl.offsetHeight : 50) + 46);
    const onScreen = s.x > x0 - 14 && s.x < x1 + 14 && s.y > y0 - 30 && s.y < y1 + 30;
    if (onScreen || (dist < NEAR && !anyDistance)) {
      edge.style.display = 'none';
      state.edge = false;
      return;
    }
    // from the middle of the free area toward the target, stopped at the border
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const dx = s.x - cx;
    const dy = s.y - cy;
    const kx = dx ? ((dx > 0 ? x1 : x0) - cx) / dx : Infinity;
    const ky = dy ? ((dy > 0 ? y1 : y0) - cy) / dy : Infinity;
    const k = Math.min(kx, ky);
    const ex = cx + dx * k;
    const ey = cy + dy * k;
    edge.style.display = 'block';
    edge.style.transform = `translate(${ex.toFixed(0)}px, ${ey.toFixed(0)}px) translate(-50%, -50%)`;
    edgeArrow.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
    edgeDist.textContent = dist < 10 ? '' : `${Math.round(dist / 5) * 5} m`;
    edgeDist.style.display = dist < 10 ? 'none' : 'block';
    // dim under dialogue, and gone altogether if it would sit on the speech bubble
    let opacity = story.busy ? 0.35 : 0.95;
    if (story.busy && sayEl) {
      const r = sayEl.getBoundingClientRect();
      if (ex > r.left - 30 && ex < r.right + 30 && ey > r.top - 30 && ey < r.bottom + 30) opacity = 0;
    }
    edge.style.opacity = opacity;
    state.edge = opacity > 0;
  }

  // the chevrons on the ground: only in the "on" setting, only when she seems lost, gone once she is on her way
  function placeTrail(t, dt, dist) {
    const moved = Math.hypot(H.x - last.x, H.z - last.z);
    if (mode !== 'on' || story.busy || dist < NEAR || H.sit) {
      trail.visible = false;
      state.trail = false;
      lost = 0;
      return;
    }
    if (t - dirAt > 0.7 || !dir) {
      dirAt = t;
      const w = dest.walk.hotspot ? dest.walk.hotspot.stand : dest.walk.to;
      const pts = env.routeTo(w[0], w[1]);
      // the first point of the way there that is a real step away from her
      const p = pts.find((q) => Math.hypot(q[0] - H.x, q[1] - H.z) > 0.8) || pts[pts.length - 1];
      const d = Math.hypot(p[0] - H.x, p[1] - H.z) || 1;
      dir = [(p[0] - H.x) / d, (p[1] - H.z) / d];
    }
    const along = moved > 0.001 ? ((H.x - last.x) * dir[0] + (H.z - last.z) * dir[1]) / moved : 0;
    if (moved > 0.001 && along > 0.5) {
      right += dt;
      if (right > 0.6) lost = 0;
    } else {
      right = 0;
      lost += dt;
    }
    const on = lost > 3;
    trail.visible = on;
    state.trail = on;
    if (!on) return;
    trail.position.set(H.x, env.groundAt(H.x, H.z) + 0.07, H.z);
    trail.rotation.y = Math.atan2(dir[0], dir[1]);
    // one of the three is a little brighter, and that one moves outward: two steps a second, no blinking
    const lit = Math.floor(t * 2) % 3;
    trailMats.forEach((m, i) => {
      m.opacity = i === lit ? 0.85 : 0.4;
    });
    // each sits on the floor where it is (kerbs, steps)
    trailMarks.forEach((g) => {
      const wx = H.x + dir[0] * g.position.z;
      const wz = H.z + dir[1] * g.position.z;
      g.position.y = env.groundAt(wx, wz) - env.groundAt(H.x, H.z);
    });
  }

  // For the test script: every guide step, from every place, with the flags that step needs. Each must give a target
  // in that place and a way of walking to it.
  function check() {
    const out = [];
    for (const s of steps) {
      const flags = new Set(s.if || []);
      const first = steps.find((q) => flagsOk(q, flags));
      for (const zoneName of Object.keys(zones)) {
        const sp = zones[zoneName].spawn.start;
        const d = first === s ? resolve(zoneName, sp[0], sp[1], flags) : null;
        out.push({ to: s.to, from: zoneName, shadowed: first !== s, ok: !!d && d.target.zone === zoneName, kind: d && d.kind, via: d && (d.kind === 'room' ? 'doorway' : d.target.id) });
      }
    }
    return out;
  }

  return {
    update, at, go, check, resolve, setMode, links, state,
    // testing hook: skip the polite delay
    hurry() {
      quiet = 100;
      lost = 100;
    },
    get mode() { return mode; },
    get dest() { return dest; },
    get pulse() { return state.pulse; },
  };
}
