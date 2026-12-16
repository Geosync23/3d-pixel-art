// The walk-and-examine layer that sits on top of the street: where the player may walk (zones), how she gets through doors,
// what a tap means, the markers over things that can be examined, cutting between places, the camera, and the glue between
// the scene and the story runner (src/engine/story.js). The street itself is still built in src/city.js.
//
// A ZONE is one place the player can be:
//   rects        the floor, as a union of rectangles [x0, x1, z0, z1]
//   solids       boxes inside it she cannot walk through
//   groundAt     height of the floor at a point (kerbs, the diner's step, the office stairs)
//   rooms        doorways: { inside(x, z), path: [[x, z], ...], door: [x, y, z] } - the path is walked whenever a trip crosses
//                into or out of it; `door` is where the guide's chevron hovers and `foot` (optional) where its patch of light lies (src/guide.js)
//   planes       floor heights a tap is tested against, highest first
//   cam          { az, azMin, azMax, zoom, lift }: where the camera sits when you arrive and how far it may be turned
//   hint(H)      optional: [key, { az, zoom }] - a camera suggestion that is applied once, when the key changes
//   spawn        named arrival points: [x, z, yaw]
//   room         for interiors, the object from src/world/interiors.js (its light and its per-frame tick)
//
// To add a place: build it (src/world), give it a zone here, and send the player there with a ['zone', name, spawn] action.
import * as THREE from 'three';
import { createStory } from './engine/story.js';
import { LIGHT_LAYER } from './engine/lightpaint.js';
import { findPath, lineClear } from './engine/pathfind.js';
import { createGuide } from './guide.js';
import { SPEAKERS, HOTSPOTS, BEATS, TITLE, GUIDE } from './story/proof-of-life.js';
import { DINER, dinerAt, LANE, HOTEL_DOOR, RECORDS_DOOR, ROOM9, RECORDS } from './world/layout.js';

const clamp = THREE.MathUtils.clamp;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

export function createAdventure(ctx) {
  const { scene, camera, controls, canvas, H, glow } = ctx;
  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------------------------------------------------------------
  // zones
  // ------------------------------------------------------------------------------------------------------------------------
  const dinerRect = [DINER.x - DINER.w / 2, DINER.x + DINER.w / 2, DINER.z - DINER.depth, DINER.z - 0.1];
  const inRect = (r, x, z) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
  const R9 = ROOM9;
  const RC = RECORDS;
  const ST = RC.STAIR;
  const rc = (x0, x1, z0, z1) => [RC.x + x0, RC.x + x1, RC.z + z0, RC.z + z1];

  const ZONES = {
    street: {
      rects: [
        [-ctx.XMAX, ctx.XMAX, -7.1, 11.9],                                              // the street and both pavements
        [LANE.x0 - 0.2, LANE.x1 + 0.4, LANE.walkZ0, -7.0],                              // Larkin Passage
        [DINER.x - 4.6, DINER.x - 3.6, DINER.z - 0.6, -7.0],                            // the diner's doorway
        [DINER.x - 5.1, DINER.x + 5.05, DINER.z - 4.9, DINER.z - 0.4],                  // inside the diner
      ],
      solids: ctx.solid,
      traffic: true,
      groundAt: (x, z) => (inRect(dinerRect, x, z) ? DINER.floor : (z < -3.6 || z > 4.6) ? 0.25 : 0),
      rooms: [{ inside: (x, z) => inRect(dinerRect, x, z), path: [[DINER.x - 4.1, -6.6], [DINER.x - 4.1, DINER.z - 2.2]], door: [DINER.x - 4.1, 3.5, DINER.z + 0.2], foot: [DINER.x - 4.1, -6.5] }],
      planes: [0.12],
      cam: { az: -0.35, azMin: -1.3, azMax: 1.3, zoom: 1, lift: 3.4 },
      hint: (h) => {
        if (inRect(dinerRect, h.x, h.z)) return ['diner', { az: -0.3, zoom: 1.35 }];
        if (h.z < -8.2) return ['passage', { az: 0.14, zoom: 1.05 }];
        if (h.x > 56 && h.z < -3) return ['corner', { az: -0.3, zoom: 1.15 }];
        return ['street', { zoom: 1 }];
      },
      spawn: {
        start: [0.5, 6.4, -0.6],
        hotel: [HOTEL_DOOR.x, -6.3, 0],
        records: [RECORDS_DOOR.x, -6.3, 0],
        diner: [DINER.x - 4.1, -6.4, 0],
      },
      indoor: 0,
    },
    room9: {
      rects: [[R9.x - 4.1, R9.x + 4.1, R9.z - 3.0, R9.z + 3.1]],
      solids: ctx.room9.solids,
      groundAt: () => 0,
      planes: [0],
      cam: { az: 0.52, azMin: 0.2, azMax: 0.85, zoom: 1.7, lift: 1.7 },
      spawn: { start: [R9.x + 3.5, R9.z + 2.5, -2.3] },
      room: ctx.room9,
      indoor: 1,
    },
    records: {
      rects: [
        rc(-10.0, ST.x0, -1.1, 2.4),                    // the landing inside the street door
        rc(ST.x0 - 0.1, -4.95, 0.85, 2.4),              // the hall beside the stairs
        rc(ST.x0 - 0.1, ST.x1 + 0.1, -1.0, 0.2),        // the stairs
        rc(ST.x1, RC.x1 - 0.4, -2.9, 2.6),              // the office
      ],
      solids: ctx.records.solids,
      groundAt: (x, z) => {
        const lx = x - RC.x;
        const lz = z - RC.z;
        if (lx >= ST.x1) return RC.UP;
        if (lz < 0.5 && lx > ST.x0) return (lx - ST.x0) / (ST.x1 - ST.x0) * RC.UP;
        return 0;
      },
      rooms: [{
        // "upstairs" is the stairs and the office together; the way in is the foot of the stairs
        inside: (x, z) => x - RC.x >= ST.x1 || (z - RC.z < 0.5 && x - RC.x > ST.x0 + 0.3),
        path: [[RC.x - 9.2, RC.z - 0.4], [RC.x + ST.x0 + 0.7, RC.z - 0.4], [RC.x + ST.x1 + 0.5, RC.z - 0.4]],
        door: [RC.x + ST.x0 + 0.9, 2.9, RC.z - 0.4],
      }, {
        // the hall beside the stairs: entered from the landing, never across the foot of the stairs
        inside: (x, z) => z - RC.z > 0.6 && x - RC.x > ST.x0 - 0.05 && x - RC.x < ST.x1 - 0.2,
        path: [[RC.x - 9.3, RC.z + 1.3]],
      }],
      planes: [RC.UP, 0],
      cam: { az: -0.5, azMin: -0.85, azMax: -0.15, zoom: 1.55, lift: 2.0 },
      spawn: { start: [RC.x - 9.3, RC.z - 0.5, 0.7] },
      room: ctx.records,
      indoor: 1,
    },
  };
  for (const [name, z] of Object.entries(ZONES)) z.name = name;
  let zone = ZONES.street;

  const blocked = (x, z) => {
    if (!zone.rects.some((r) => inRect(r, x, z))) return true;
    if (zone.solids.some((b) => x > b[0] - 0.3 && x < b[1] + 0.3 && z > b[2] - 0.3 && z < b[3] + 0.3)) return true;
    return !!zone.traffic && ctx.carAt(x, z) && !ctx.carAt(H.x, H.z);
  };
  const groundAt = (x, z) => zone.groundAt(x, z);
  // the same test without the traffic: what the pathfinder plans around (a car is waited for, not walked round)
  const freeStatic = (x, z) => zone.rects.some((r) => inRect(r, x, z)) && !zone.solids.some((b) => x > b[0] - 0.3 && x < b[1] + 0.3 && z > b[2] - 0.3 && z < b[3] + 0.3);
  function zoneBounds() {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of zone.rects) {
      x0 = Math.min(x0, q[0]);
      x1 = Math.max(x1, q[1]);
      z0 = Math.min(z0, q[2]);
      z1 = Math.max(z1, q[3]);
    }
    return [x0, x1, z0, z1];
  }

  // the points to walk through on the way to (x, z): doorways first, then the place itself
  // `smart` also plans round anything standing in the way of each leg (used for long walks: the guide, and examining)
  function route(x, z, smart) {
    const pts = [];
    for (const r of zone.rooms || []) {
      const from = r.inside(H.x, H.z);
      const to = r.inside(x, z);
      if (from !== to) pts.push(...(to ? r.path : r.path.slice().reverse()));
    }
    // if she is already past a waypoint (nearer the next one than it is), skip it
    while (pts.length > 1 && Math.hypot(H.x - pts[1][0], H.z - pts[1][1]) < Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1])) pts.shift();
    pts.push([x, z]);
    if (!smart) return pts;
    const out = [];
    let from = [H.x, H.z];
    for (const p of pts) {
      const way = lineClear(freeStatic, from, p) ? null : findPath(freeStatic, zoneBounds(), from, p);
      if (way && way.length) out.push(...way);
      // the doorway points themselves are always kept, even when the planner stopped a cell short of one
      if (!way || !way.length || way[way.length - 1] !== p) out.push(p);
      from = p;
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------------------------------------
  // walking
  // ------------------------------------------------------------------------------------------------------------------------
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 12).rotateX(-Math.PI / 2), glow(0xcfd5dc, 1.4));
  ring.visible = false;
  scene.add(ring);
  let path = [];            // waypoints still to walk, the last one is the destination
  let onArrive = null;      // what to do when she gets there
  let stuck = 0;            // seconds spent pushing against something
  let held = null;          // the pointer, while it is held down: { x, y, id }
  let heldAt = null;        // where the held pointer last sent her

  let patient = false;      // a planned walk waits for a passing car instead of giving up
  function walkTo(x, z, then, smart) {
    path = route(x, z, smart);
    patient = !!smart;
    onArrive = then || null;
    stuck = 0;
    const [gx, gz] = path.shift();
    H.goal = { x: gx, z: gz };
    ring.position.set(x, groundAt(x, z) + 0.04, z);
  }
  function stopWalking() {
    path = [];
    onArrive = null;
    H.goal = null;
  }
  function arrived() {
    const then = onArrive;
    stopWalking();
    if (then) then();
  }

  function heroTick(t, dt) {
    const CH = ctx.char();
    const rig = CH.rig;
    let moving = false;
    if (H.sit) {
      H.x = H.sit.x;
      H.z = H.sit.z;
      H.yaw = H.sit.yaw;
      stopWalking();
    } else if (H.goal) {
      const dx = H.goal.x - H.x;
      const dz = H.goal.z - H.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.12) {
        if (path.length) {
          const [gx, gz] = path.shift();
          H.goal = { x: gx, z: gz };
        } else arrived();
      } else {
        const want = Math.atan2(dx, dz);
        const da = ((want - H.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        H.yaw += clamp(da, -CH.turn * dt, CH.turn * dt);
        const facing = Math.max(0, Math.cos(da));
        const surge = 1 - CH.surge + CH.surge * Math.abs(Math.sin(H.phase));
        const step = Math.min(d, CH.speed * dt * facing * surge * Math.min(1, H.w + 0.25));
        const nx = H.x + dx / d * step;
        const nz = H.z + dz / d * step;
        let moved = true;
        if (!blocked(nx, nz)) {
          H.x = nx;
          H.z = nz;
        } else if (!blocked(nx, H.z) && Math.abs(dx) > 0.05) H.x = nx;
        else if (!blocked(H.x, nz) && Math.abs(dz) > 0.05) H.z = nz;
        else moved = false;
        // pushing against a wall: give up after a moment. If she was nearly there, that counts as arriving.
        stuck = moved ? 0 : stuck + dt;
        const waiting = patient && stuck < 10 && freeStatic(nx, nz);
        if (stuck > 0.5 && !held && !waiting) {
          const near = !path.length && d < 0.9;
          if (near) arrived();
          else stopWalking();
        }
        H.phase += step * Math.PI / CH.stride;
        moving = moved;
      }
    }
    H.w += ((moving ? 1 : 0) - H.w) * Math.min(1, dt * 5);
    H.idle = moving ? 0 : H.idle + dt;
    ring.visible = !!H.goal && !held && Math.floor(t * 6) % 2 === 0;
    // the floor: kerbs are taken in a small hop by a character who has one; stairs and thresholds are just followed
    const ground = H.sit ? H.sit.y : groundAt(H.x, H.z);
    if (Math.abs(ground - H.ground) >= 0.2 && CH.hop && !H.sit && !H.cut) H.hopT = 0.26;
    H.ground = ground;
    H.cut = false;
    H.hopT = Math.max(0, H.hopT - dt);
    H.base = (H.base ?? ground) + (ground - (H.base ?? ground)) * Math.min(1, dt * 12);
    rig.root.position.set(H.x, H.base + (H.hopT > 0 ? Math.sin((1 - H.hopT / 0.26) * Math.PI) * CH.hop : 0), H.z);
    rig.root.rotation.y = H.yaw;
    CH.pose(H, t);
    if (H.sit) sitPose(rig);
  }

  // sitting: thighs forward, shins down, hips at seat height. Applied over whatever the character's own pose did.
  function sitPose(rig) {
    for (const leg of [rig.legL, rig.legR]) {
      leg.th.rotation.x = -1.5;
      leg.sh.rotation.x = 1.5;
      leg.ft.rotation.x = 0;
    }
    rig.hips.position.set(0, 0.56 / rig.root.scale.y, 0);
    rig.hips.rotation.set(0, 0, 0);
    rig.spine.rotation.set(0.1, 0, 0);
  }
  function sit(on) {
    if (on) {
      const [sx, sz] = dinerAt(-0.85, -0.85);
      H.sit = { x: sx, z: sz, yaw: -Math.PI / 2, y: DINER.floor, back: [H.x, H.z] };
    } else if (H.sit) {
      [H.x, H.z] = H.sit.back;
      H.yaw = 0.6;
      H.sit = null;
    }
    H.cut = true;
  }

  // ------------------------------------------------------------------------------------------------------------------------
  // the story, and the markers over things that can be examined
  // ------------------------------------------------------------------------------------------------------------------------
  const _p = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    _p.set(x, y, z).project(camera);
    return { x: (_p.x * 0.5 + 0.5) * innerWidth, y: (-_p.y * 0.5 + 0.5) * innerHeight };
  };
  const story = createStory({ speakers: SPEAKERS, hotspots: HOTSPOTS, beats: BEATS, title: TITLE }, {
    anchor(who) {
      const at = SPEAKERS[who] && SPEAKERS[who].at;
      if (at) return toScreen(at[0], at[1], at[2]);
      ctx.char().rig.head.getWorldPosition(_p);
      return toScreen(_p.x, _p.y + 0.45, _p.z);
    },
    zone(name, key) {
      return goZone(name, key);
    },
    sit,
    ended() {
      stopWalking();
    },
  });
  $('again') && $('again').addEventListener('click', () => location.reload());

  // one small diamond per hotspot. Bright and blinking until it has been looked at, dim afterwards.
  const MARK_NEW = glow(0xfbdb8b, 1.6);
  const MARK_SEEN = glow(0x949fb9, 1.0);
  const markGeo = new THREE.OctahedronGeometry(0.23);
  // a soft additive disc behind a new marker, so it reads against a bright shop as well as a dark wall
  const haloTex = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 64, height: 64 }));
  {
    const c = haloTex.image.getContext('2d');
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
  }
  const HALO = new THREE.MeshBasicMaterial({ map: haloTex, color: 0xf4a03d, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false });
  const haloGeo = new THREE.PlaneGeometry(1.05, 1.05);
  const marks = new Map();
  for (const h of HOTSPOTS) {
    const m = new THREE.Group();
    const gem = new THREE.Mesh(markGeo, MARK_NEW);
    gem.scale.set(1, 1.5, 1);
    const halo = new THREE.Mesh(haloGeo, HALO);
    halo.renderOrder = 8;
    halo.layers.set(LIGHT_LAYER);
    m.add(gem, halo);
    m.userData = { gem, halo };
    m.visible = false;
    scene.add(m);
    marks.set(h.id, m);
  }
  let live = [];            // hotspots showing this frame
  function markTick(t) {
    for (const m of marks.values()) m.visible = false;
    live = [];
    if (story.busy || story.ended) return;
    for (const h of story.hotspots(zone.name)) {
      const far = zone === ZONES.street && Math.hypot(h.at[0] - H.x, h.at[2] - H.z) > 16;
      if (far) continue;
      const m = marks.get(h.id);
      const seen = story.seen.has(h.id);
      const { gem, halo } = m.userData;
      gem.material = seen ? MARK_SEEN : MARK_NEW;
      halo.visible = !seen;
      halo.quaternion.copy(camera.quaternion);
      m.visible = true;
      // the same size on screen however far the camera is zoomed; a new one bobs and pulses in steps, a seen one sits still and small
      // the one the guide is waiting for pulses a little bigger and quicker than the rest (still in steps)
      const want = guide.pulse === h.id;
      const beat = want ? Math.floor(t * 4) % 2 === 0 : Math.floor(t * 3 + h.at[0]) % 3 === 0;
      const size = (seen && !want ? 0.7 : 1 + (beat ? (want ? 0.45 : 0.25) : 0)) * Math.min(1.6, 1.25 / camera.zoom);
      m.scale.setScalar(size);
      if (want) {
        gem.material = MARK_NEW;
        halo.visible = true;
      }
      m.position.set(h.at[0], h.at[1] + (seen ? 0 : (Math.floor(t * 2 + h.at[0]) % 2) * 0.07), h.at[2]);
      gem.rotation.y = Math.floor(t * 4) * 0.4;
      live.push(h);
    }
  }
  // the hotspot under a screen point, if any: the nearest marker within a finger's width
  function hotspotAt(px, py) {
    let best = null;
    let bestD = Math.max(34, Math.min(innerWidth, innerHeight) * 0.055);
    for (const h of live) {
      const s = toScreen(h.at[0], h.at[1], h.at[2]);
      // the thing itself is below its marker, so the target is stretched downward
      const d = Math.hypot(px - s.x, Math.max(0, Math.abs(py - s.y - 14) - 14));
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }
  // If something else starts talking as she arrives (walking into the diner sets Pilar off), the look waits its turn.
  let pending = null;
  function examine(h) {
    walkTo(h.stand[0], h.stand[1], () => {
      H.yaw = Math.atan2(h.at[0] - H.x, h.at[2] - H.z);
      if (!story.trigger(h.id)) pending = h;
    }, true);
  }

  // the guide: where the objective is, and the chevron, edge arrow and ground marks that show it (src/guide.js)
  const guide = createGuide({
    scene, camera, glow, H, story, steps: GUIDE, hotspots: HOTSPOTS, beats: BEATS, zones: ZONES,
    zone: () => zone,
    groundAt,
    toScreen,
    target: () => controls.target,
    fading: () => fading,
    routeTo: (x, z) => route(x, z, true),
    go(dest) {
      if (dest.walk.hotspot) examine(dest.walk.hotspot);
      else walkTo(dest.walk.to[0], dest.walk.to[1], null, true);
    },
  });

  // ------------------------------------------------------------------------------------------------------------------------
  // input: a tap moves the story on if someone is talking; otherwise it examines the thing tapped, or walks there
  // ------------------------------------------------------------------------------------------------------------------------
  const touches = new Set();
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  // where on the floor a screen point is: the highest floor plane whose hit is somewhere she could stand
  function floorPoint(px, py) {
    const r = canvas.getBoundingClientRect();
    ndc.set((px - r.left) / r.width * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    let found = null;
    for (const y of zone.planes) {
      plane.constant = -y;
      if (!ray.ray.intersectPlane(plane, hit)) continue;
      found = { x: hit.x, z: hit.z };
      if (Math.abs(groundAt(hit.x, hit.z) - y) < 0.35 && zone.rects.some((q) => inRect(q, hit.x, hit.z))) break;
    }
    if (!found) return null;
    // keep the target inside the zone's outer bounds, so a tap on the sky still means "that way"
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of zone.rects) {
      x0 = Math.min(x0, q[0]);
      x1 = Math.max(x1, q[1]);
      z0 = Math.min(z0, q[2]);
      z1 = Math.max(z1, q[3]);
    }
    return { x: clamp(found.x, x0, x1), z: clamp(found.z, z0, z1) };
  }
  function aim() {
    const p = floorPoint(held.x, held.y);
    if (!p) return;
    if (heldAt && Math.hypot(p.x - heldAt.x, p.z - heldAt.z) < 0.4 && H.goal) return;
    heldAt = p;
    walkTo(p.x, p.z);
  }
  canvas.addEventListener('pointerdown', (e) => {
    touches.add(e.pointerId);
    if (touches.size > 1) {
      held = null;
      stopWalking();
      return;
    }
    if (e.button !== 0 || story.ended || fading) return;
    if (story.busy) {
      story.tap();
      return;
    }
    const h = hotspotAt(e.clientX, e.clientY);
    if (h) {
      examine(h);
      return;
    }
    // the guide's chevron over a doorway: walk there
    if (guide.at(e.clientX, e.clientY)) {
      guide.go();
      return;
    }
    held = { x: e.clientX, y: e.clientY, id: e.pointerId };
    heldAt = null;
    aim();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (held && e.pointerId === held.id) {
      held.x = e.clientX;
      held.y = e.clientY;
    }
  });
  const release = (e) => {
    touches.delete(e.pointerId);
    if (held && e.pointerId === held.id) held = null;
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && story.busy) story.tap();
  });

  // ------------------------------------------------------------------------------------------------------------------------
  // camera: follows her; eases to a suggested angle when she enters an area; cuts when the zone changes
  // ------------------------------------------------------------------------------------------------------------------------
  const _off = new THREE.Vector3();
  let camGoal = { az: zone.cam.az, rate: 0.075 };      // the opening: one slow settle from far round to the left
  let hintKey = 'street';
  let userZoom = false;
  controls.addEventListener('start', () => {
    camGoal = null;
    userZoom = true;
  });
  const portrait = () => innerWidth / innerHeight < 0.8;
  const zoomFor = (z) => (portrait() ? (zone !== ZONES.street ? z * 0.7 : 1 + (z - 1) * 0.3) : z);
  function snapCamera() {
    const c = zone.cam;
    controls.minAzimuthAngle = c.azMin;
    controls.maxAzimuthAngle = c.azMax;
    controls.target.set(H.x, groundAt(H.x, H.z) + c.lift, H.z);
    _off.set(Math.sin(c.az) * 1.6, 0.85, Math.cos(c.az) * 1.6).normalize().multiplyScalar(90);
    camera.position.copy(controls.target).add(_off);
    camera.zoom = zoomFor(c.zoom);
    camera.updateProjectionMatrix();
    camGoal = null;
    userZoom = false;
    hintKey = zone.hint ? zone.hint(H)[0] : '';
    // the camera has just been placed at the zone's own angle: the swing starts again from the middle
    drift.cont = drift.out = drift.az = drift.tilt = 0;
    drift.phase = 0;
  }
  function cameraTick(dt) {
    const k = 1 - Math.exp(-dt * 3.5);
    const fx = (H.x - controls.target.x) * k;
    const fy = ((H.base ?? 0.25) + zone.cam.lift - controls.target.y) * k;
    const fz = (H.z - controls.target.z) * k;
    controls.target.x += fx;
    controls.target.y += fy;
    controls.target.z += fz;
    camera.position.x += fx;
    camera.position.y += fy;
    camera.position.z += fz;
    if (zone.hint) {
      const [key, want] = zone.hint(H);
      if (key !== hintKey) {
        hintKey = key;
        camGoal = { ...want, rate: 0.55 };
        userZoom = false;
      }
    }
    if (camGoal) {
      let done = true;
      if (camGoal.az !== undefined) {
        const cur = controls.getAzimuthalAngle() - drift.az;
        const d = clamp(camGoal.az - cur, -camGoal.rate * dt, camGoal.rate * dt);
        if (Math.abs(camGoal.az - cur) > 0.004) {
          _off.copy(camera.position).sub(controls.target).applyAxisAngle(UP_AXIS, d);
          camera.position.copy(controls.target).add(_off);
          done = false;
        }
      }
      if (camGoal.zoom !== undefined && !userZoom) {
        const zw = zoomFor(camGoal.zoom);
        if (Math.abs(camera.zoom - zw) > 0.004) {
          camera.zoom += clamp(zw - camera.zoom, -0.5 * dt, 0.5 * dt);
          camera.updateProjectionMatrix();
          done = false;
        }
      }
      if (done) camGoal = null;
    }
  }

  // ------------------------------------------------------------------------------------------------------------------------
  // camera drift: while she walks, the view swings slowly a few degrees one way and then back the other, to show that the
  // scene is solid. It is an offset on top of everything else (the follow, the player's own turning, the area hints):
  // it is applied as a small change each frame and remembered in drift.az / drift.tilt, so turning the camera by hand
  // simply moves the centre of the swing. Everything is scaled by drift.speed, which eases to exactly 0 when she stops:
  // a camera that never rests makes every pixel crawl, so at rest nothing here touches the camera at all.
  // ------------------------------------------------------------------------------------------------------------------------
  const DRIFT_MODES = ['smooth', 'stepped', 'off'];
  const DRIFT_PERIOD = 30;                  // seconds of walking for one swing there and back
  const DRIFT_TILT = 0.12;                  // the tilt change, as a fraction of the turn
  const DRIFT_STEP = 0.75 * Math.PI / 180;  // "stepped": the swing moves in steps of this size...
  const DRIFT_HZ = 8;                       // ...at most this often
  const DRIFT_MAX_RATE = 0.08;              // radians a second: the fastest the offset may ever change
  // how far it swings each way, in radians: wide on the open street, small where a set has edges to hide
  const driftArc = () => {
    if (zone !== ZONES.street) return zone.cam.drift ?? 0.055;
    if (hintKey === 'diner' || hintKey === 'corner') return 0.07;
    if (hintKey === 'passage') return 0.1;
    return 0.157;
  };
  const drift = { mode: 'smooth', phase: 0, speed: 0, amp: 0, cont: 0, out: 0, az: 0, tilt: 0, stepAt: 0, force: false };
  try {
    const saved = localStorage.getItem('pol-drift');
    if (DRIFT_MODES.includes(saved)) drift.mode = saved;
  } catch (e) {
    // no storage: the default is fine
  }
  const driftLabel = () => {
    if ($('drift')) $('drift').textContent = `Drift: ${drift.mode}`;
  };
  function setDrift(mode) {
    drift.mode = DRIFT_MODES.includes(mode) ? mode : 'smooth';
    try {
      localStorage.setItem('pol-drift', drift.mode);
    } catch (e) {
      // not being able to remember the setting is harmless
    }
    driftLabel();
  }
  driftLabel();
  $('drift') && $('drift').addEventListener('click', (e) => {
    e.stopPropagation();
    setDrift(DRIFT_MODES[(DRIFT_MODES.indexOf(drift.mode) + 1) % DRIFT_MODES.length]);
  });
  // turn and tilt the camera about its target by the given amounts, inside the zone's limits; returns what was really applied
  function orbitBy(dAz, dTilt) {
    _off.copy(camera.position).sub(controls.target);
    const r = _off.length();
    const theta = Math.atan2(_off.x, _off.z);
    const phi = Math.acos(clamp(_off.y / r, -1, 1));
    const theta2 = clamp(theta + dAz, Math.min(theta, controls.minAzimuthAngle), Math.max(theta, controls.maxAzimuthAngle));
    const phi2 = clamp(phi + dTilt, Math.min(phi, controls.minPolarAngle), Math.max(phi, controls.maxPolarAngle));
    _off.set(Math.sin(phi2) * Math.sin(theta2), Math.cos(phi2), Math.sin(phi2) * Math.cos(theta2)).multiplyScalar(r);
    camera.position.copy(controls.target).add(_off);
    return [theta2 - theta, phi2 - phi];
  }
  function driftTick(t, dt) {
    const active = drift.force || (H.w > 0.3 && !H.sit && !story.busy && !fading);
    drift.speed += ((active ? 1 : 0) - drift.speed) * Math.min(1, dt * 2.5);
    if (!active && drift.speed < 0.03) drift.speed = 0;
    if (drift.speed === 0) return;
    const s = drift.speed;
    drift.phase += dt * s * Math.PI * 2 / DRIFT_PERIOD;
    // the arc eases to the one for this place (and to nothing when drift is switched off), only ever while she is moving
    const arc = drift.mode === 'off' ? 0 : driftArc();
    drift.amp += (arc - drift.amp) * Math.min(1, dt * 0.8 * s);
    const want = drift.amp * Math.sin(drift.phase);
    drift.cont += clamp(want - drift.cont, -DRIFT_MAX_RATE * dt * s, DRIFT_MAX_RATE * dt * s);
    if (drift.mode === 'stepped') {
      if (t - drift.stepAt >= 1 / DRIFT_HZ) {
        const q = Math.round(drift.cont / DRIFT_STEP) * DRIFT_STEP;
        if (q !== drift.out) {
          drift.out = q;
          drift.stepAt = t;
        }
      }
    } else drift.out = drift.cont;
    const dAz = drift.out - drift.az;
    const dTilt = -drift.out * DRIFT_TILT - drift.tilt;
    if (dAz === 0 && dTilt === 0) return;
    const [a, b] = orbitBy(dAz, dTilt);
    drift.az += a;
    drift.tilt += b;
  }

  // move the camera to her at once, keeping its angle (used by the testing hooks)
  function followNow() {
    const y = groundAt(H.x, H.z);
    H.ground = H.base = y;
    _off.copy(camera.position).sub(controls.target);
    controls.target.set(H.x, y + zone.cam.lift, H.z);
    camera.position.copy(controls.target).add(_off);
  }

  // ------------------------------------------------------------------------------------------------------------------------
  // changing zone: a stepped fade to black, the cut, a stepped fade back
  // ------------------------------------------------------------------------------------------------------------------------
  const fadeEl = $('fade');
  let fading = false;
  function enter(name, key) {
    zone = ZONES[name];
    const [x, z, yaw] = zone.spawn[key] || zone.spawn.start;
    stopWalking();
    held = null;
    H.sit = null;
    H.x = x;
    H.z = z;
    H.yaw = yaw;
    H.w = 0;
    H.cut = true;
    H.ground = H.base = groundAt(x, z);
    ctx.char().rig.root.position.set(x, H.base, z);
    snapCamera();
    relight();
    ctx.onZone(zone);
  }
  function goZone(name, key, instant) {
    if (instant) {
      enter(name, key);
      return 0;
    }
    fading = true;
    const STEP = 90;
    [0.3, 0.6, 0.85, 1].forEach((o, i) => setTimeout(() => { fadeEl.style.opacity = o; }, i * STEP));
    setTimeout(() => enter(name, key), 4 * STEP + 60);
    [0.85, 0.6, 0.3, 0].forEach((o, i) => setTimeout(() => { fadeEl.style.opacity = o; }, 6 * STEP + 120 + i * STEP));
    setTimeout(() => { fading = false; }, 10 * STEP + 120);
    return (10 * STEP + 200) / 1000;
  }

  // the lights for the zone she is in. The street's are set by the selected look; a room overrides the hemisphere,
  // turns the moon off and points the one key light in through its window.
  function relight() {
    const { hemi, moon, key } = ctx.lights;
    const room = zone.room;
    ctx.applyLook();
    if (!room) {
      key.intensity = 0;
      scene.fog.near = 75;
      scene.fog.far = 160;
      return;
    }
    const L = room.light;
    hemi.color.setHex(L.sky);
    hemi.groundColor.setHex(L.ground);
    hemi.intensity = L.hemi;
    moon.intensity = 0;
    key.color.setHex(L.key);
    const c = room.group.position;
    key.target.position.set(c.x, c.y + 1, c.z);
    key.position.set(c.x - L.dir[0] * 30, c.y + 1 - L.dir[1] * 30, c.z - L.dir[2] * 30);
    key.target.updateMatrixWorld();
    scene.fog.near = 400;
    scene.fog.far = 900;
  }

  // ------------------------------------------------------------------------------------------------------------------------
  function update(t, dt) {
    if (held && !story.busy) aim();
    if (story.busy) held = null;
    heroTick(t, dt);
    cameraTick(dt);
    driftTick(t, dt);
    if (zone.room) {
      // the key light follows the room's own light level, in a few hard steps (a neon sign does not fade)
      const level = zone.room.tick(t, story.flags);
      ctx.lights.key.intensity = zone.room.light.keyK * level;
    }
    ctx.dinerCups.visible = story.flags.has('booth');
    if (pending && !story.busy) {
      const h = pending;
      pending = null;
      if (zone.name === h.zone && Math.hypot(H.x - h.stand[0], H.z - h.stand[1]) < 1) story.trigger(h.id);
    }
    guide.update(t, dt);
    markTick(t);
    story.update(t, dt, { zone: zone.name, x: H.x, z: H.z });
  }

  return {
    update, relight, groundAt, story, goZone, ZONES, guide, route,
    get zone() { return zone; },
    // testing hooks (tools/shot.js): put her somewhere, or examine something without the walk
    teleport(x, z, yaw = H.yaw) {
      stopWalking();
      H.sit = null;
      H.x = x;
      H.z = z;
      H.yaw = yaw;
      H.cut = true;
      followNow();
    },
    examineNow(id) {
      const h = HOTSPOTS.find((q) => q.id === id);
      if (!h) return false;
      if (h.zone !== zone.name) goZone(h.zone, 'start', true);
      H.sit = null;
      stopWalking();
      H.x = h.stand[0];
      H.z = h.stand[1];
      H.yaw = Math.atan2(h.at[0] - H.x, h.at[2] - H.z);
      H.cut = true;
      followNow();
      markTick(0);
      return story.trigger(h.id);
    },
    // camera drift: the setting, and hooks for the test script (force it on while she stands; jump to a point of the swing)
    drift, setDrift, driftTick,
    walkTarget() {
      const end = path.length ? path[path.length - 1] : H.goal ? [H.goal.x, H.goal.z] : null;
      return end;
    },
    driftPose(k) {
      const arc = driftArc();
      const [a, b] = orbitBy(k * arc - drift.az, -k * arc * DRIFT_TILT - drift.tilt);
      drift.az += a;
      drift.tilt += b;
      drift.cont = drift.out = drift.az;
      drift.amp = arc;
      drift.phase = Math.asin(clamp(k, -1, 1));
      return { az: drift.az, tilt: drift.tilt, arc };
    },
    screenAt(p) {
      return toScreen(p[0], p[1], p[2]);
    },
    screenOf(id) {
      const h = HOTSPOTS.find((q) => q.id === id);
      return toScreen(h.at[0], h.at[1], h.at[2]);
    },
    setCamera(az, zoom) {
      _off.copy(camera.position).sub(controls.target);
      const cur = Math.atan2(_off.x, _off.z);
      _off.applyAxisAngle(UP_AXIS, az - cur);
      camera.position.copy(controls.target).add(_off);
      if (zoom) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      camGoal = null;
    },
  };
}
