// PROTO KIT — the genre-neutral layer the prototype vignettes share.
// App shell (renderer, pixel look, frame loop), cached materials, a merge-by-material batcher, a height-field ground,
// tap / hold / drag input, a character controller around human(), a camera rig, a caption bubble and small HUD helpers.
// Nothing here knows about a particular vignette. One statement per line, on purpose.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createPixelLook, toon, glow, isoCamera } from '../pixel-look.js';
import { makeCtx, human, canvasTex } from '../model-kit.js';

const $ = (id) => document.getElementById(id);

// ---------- seeded randomness, so screenshots repeat ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // range(a, b): a float in [a, b)
  next.range = (lo, hi) => lo + next() * (hi - lo);
  // pick(list): one element
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

// Smooth value noise in 2D from a seed: cheap, repeatable, good enough for ground lumps and drifts.
export function valueNoise(seed) {
  const hash = (ix, iz) => {
    let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, z) => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx);
    const sz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz);
    const b = hash(ix + 1, iz);
    const c = hash(ix, iz + 1);
    const d = hash(ix + 1, iz + 1);
    return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
  };
}

// ---------- app shell ----------
/**
 * Create the renderer, scene, isometric camera, pixel look and frame loop.
 * opts: name, palette, lines, viewHeight (number, or (aspect) => number), target (Vector3), dir (camera direction),
 *       background (hex), fog { color, near, far }, radialFog (fog measured from app.fogCenter on the ground instead of from
 *       the camera), look { dither, saturation, contrast, lift, normalEdge, depthEdge }, seed.
 * Returns the app: { name, scene, camera, renderer, look, canvas, rng, time, state, T, G, onTick, start, step, ... }.
 */
export function createApp(opts) {
  const canvas = $('c');
  const scene = new THREE.Scene();
  const background = new THREE.Color(opts.background ?? 0x000000);
  scene.background = background;
  if (opts.fog) scene.fog = new THREE.Fog(opts.fog.color, opts.fog.near, opts.fog.far);

  const viewHeightFor = (aspect) => (typeof opts.viewHeight === 'function' ? opts.viewHeight(aspect) : opts.viewHeight);
  const target = opts.target ? opts.target.clone() : new THREE.Vector3();
  const camera = isoCamera(viewHeightFor(innerWidth / innerHeight), target, opts.dir);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const look = createPixelLook(renderer, scene, camera, { palette: opts.palette, lines: opts.lines ?? 230, ...opts.look });

  const app = {
    name: opts.name,
    scene,
    camera,
    renderer,
    look,
    canvas,
    rng: mulberry32(opts.seed ?? 1),
    // simulation time in seconds; advanced by the frame loop or by step()
    time: 0,
    // vignette state, for the debug handle
    state: {},
    // centre of radial fog, in world x/z
    fogCenter: new THREE.Vector2(),
    ticks: [],
  };

  // ---- materials: T = lit (toon), G = emitter (glow). Cached by colour so the batcher can merge on them. ----
  const litCache = new Map();
  const glowCache = new Map();
  const fogUniform = { value: app.fogCenter };
  // Radial fog: replace the camera-depth fog distance with the ground distance from app.fogCenter.
  app.patchFog = (material) => {
    if (!opts.radialFog) return material;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uFogC = fogUniform;
      shader.vertexShader = 'uniform vec2 uFogC;\n' + shader.vertexShader.replace(
        '#include <fog_vertex>',
        '#ifdef USE_FOG\n vFogDepth = distance((modelMatrix * vec4(transformed, 1.0)).xz, uFogC);\n#endif',
      );
    };
    return material;
  };
  /** Lit material for this colour. */
  app.T = (hex, o) => {
    const key = o ? null : hex;
    if (key !== null && litCache.has(key)) return litCache.get(key);
    const m = app.patchFog(toon(hex, o));
    if (key !== null) litCache.set(key, m);
    return m;
  };
  /** Emitting material for this colour; k pushes it up its ramp. Pass fog: false for lights that must show through weather. */
  app.G = (hex, k = 1.5, fog = true) => {
    const key = hex + '/' + k + '/' + fog;
    if (glowCache.has(key)) return glowCache.get(key);
    const m = app.patchFog(glow(hex, k));
    m.fog = fog;
    glowCache.set(key, m);
    return m;
  };

  // ---- resize ----
  const resize = () => {
    const vh = viewHeightFor(innerWidth / innerHeight);
    camera.top = vh / 2;
    camera.bottom = -vh / 2;
    look.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2));
  };
  addEventListener('resize', resize);
  resize();

  // ---- projection helpers ----
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  /** Where a screen point meets the horizontal plane y = planeY. Returns a new Vector3 or null. */
  app.groundAt = (clientX, clientY, planeY = 0) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, hit) ? hit : null;
  };
  /** World position -> screen pixels { x, y }. */
  app.toScreen = (x, y, z) => {
    tmp.set(x, y, z).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * innerWidth, y: (-tmp.y * 0.5 + 0.5) * innerHeight };
  };
  /** The item of `list` whose world point (via getPos -> [x, y, z]) is nearest the screen point, within maxPx. */
  app.pick = (list, clientX, clientY, getPos, maxPx = 44) => {
    let best = null;
    let bestD = maxPx;
    for (const item of list) {
      const p = getPos(item);
      const s = app.toScreen(p[0], p[1], p[2]);
      const d = Math.hypot(s.x - clientX, s.y - clientY);
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    return best;
  };

  // ---- frame loop ----
  /** Register a per-frame callback (time, dt). */
  app.onTick = (fn) => {
    app.ticks.push(fn);
    return fn;
  };
  const advance = (dt) => {
    app.time += dt;
    for (const fn of app.ticks) fn(app.time, dt);
  };
  /** Advance the simulation by `seconds` in fixed steps and draw once. For headless checks, where real frames are slow. */
  app.step = (seconds, dt = 1 / 30) => {
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) advance(dt);
    look.render();
  };
  /** The same as step(), without drawing a frame: for headless checks, where drawing is the slow part. */
  app.run = (seconds, dt = 1 / 30) => {
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) advance(dt);
  };
  app.start = () => {
    let last = performance.now();
    const frame = () => {
      requestAnimationFrame(frame);
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      try {
        // app.paused: the clock stops and only step() advances it (the headless check uses this to stay repeatable)
        if (!app.paused) advance(dt);
        look.render();
      } catch (e) {
        $('err').textContent = String(e && e.stack ? e.stack : e);
        throw e;
      }
    };
    frame();
  };

  // ---- debug handle for headless scripts ----
  app.stats = () => {
    let meshes = 0;
    let lights = 0;
    scene.traverse((o) => {
      if (o.isMesh && o.visible) meshes++;
      if (o.isPointLight && o.intensity > 0 && o.visible) lights++;
    });
    return { meshes, lights };
  };
  window.__proto = app;
  return app;
}

// ---------- geometry batching: many boxes, one mesh per material ----------
/**
 * Collects geometry and merges everything that shares a material into one mesh on flush().
 * box(w, h, d, mat, x, y, z, rx, ry, rz), geo(geometry, mat, x, y, z, rx, ry, rz), flush() -> meshes.
 * All geometry given to one batcher must be indexed (Box, Cylinder, Cone, Sphere all are).
 */
export function batcher(parent, { cast = true, receive = true } = {}) {
  const groups = new Map();
  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  const geo = (geometry, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    euler.set(rx, ry, rz, 'YXZ');
    quat.setFromEuler(euler);
    pos.set(x, y, z);
    geometry.applyMatrix4(matrix.compose(pos, quat, one));
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push(geometry);
  };
  const box = (w, h, d, mat, x, y, z, rx, ry, rz) => geo(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const cyl = (r0, r1, h, seg, mat, x, y, z, rx, ry, rz) => geo(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z, rx, ry, rz);
  const flush = () => {
    const meshes = [];
    for (const [mat, geos] of groups) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      parent.add(mesh);
      meshes.push(mesh);
      for (const g of geos) g.dispose();
    }
    groups.clear();
    return meshes;
  };
  return { box, cyl, geo, flush };
}

// ---------- height-field ground: terrain you can be below ----------
/**
 * A grid mesh whose height and colour come from functions, so holes are real geometry.
 * opts: width, depth, cell, height(x, z) -> y, color(x, z, y) -> hex, material (must have vertexColors: true).
 * Returns { mesh, rebuild() }. Call rebuild() after the height function's inputs change (a new hole was dug).
 */
export function heightField(parent, opts) {
  const nx = Math.round(opts.width / opts.cell);
  const nz = Math.round(opts.depth / opts.cell);
  const geometry = new THREE.PlaneGeometry(opts.width, opts.depth, nx, nz).rotateX(-Math.PI / 2);
  if (opts.center) geometry.translate(opts.center[0], 0, opts.center[1]);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const c = new THREE.Color();
  const rebuild = () => {
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const y = opts.height(x, z);
      position.setY(i, y);
      c.setHex(opts.color(x, z, y));
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  rebuild();
  const mesh = new THREE.Mesh(geometry, opts.material);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return { mesh, rebuild };
}

// ---------- fake light: an additive oval on the ground ----------
let sheenTex = null;
/**
 * A soft patch that reads as light landing on the ground. Costs one quad instead of a point light.
 * Additive by default (dark scenes). Pass tint = true on bright ground, where adding light only clips to white:
 * the patch then blends its colour in instead.
 */
export function groundGlow(color, width, depth, opacity = 0.25, tint = false) {
  if (!sheenTex) {
    sheenTex = canvasTex(64, (x, s) => {
      const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.4, '#8a8a8a');
      g.addColorStop(0.75, '#2a2a2a');
      g.addColorStop(1, '#000');
      x.fillStyle = g;
      x.fillRect(0, 0, s, s);
    });
  }
  const material = tint
    ? new THREE.MeshBasicMaterial({ color, alphaMap: sheenTex, transparent: true, opacity, depthWrite: false, fog: false })
    : new THREE.MeshBasicMaterial({ color, map: sheenTex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), material);
  mesh.renderOrder = 3;
  return mesh;
}

// ---------- input: tap, hold, drag ----------
/**
 * One finger / left button on the canvas.
 * handlers: onTap({ x, y, ground }), onHold({ x, y, ground, seconds }) every frame while pressed and not dragging,
 *           onRelease(), and drag: 'pan' to let a drag move the camera rig (needs opts.rig).
 * A press that moves less than 10 px and lasts under 0.4 s is a tap.
 */
export function pointerInput(app, handlers) {
  const canvas = app.canvas;
  let held = null;
  const touches = new Set();
  canvas.addEventListener('pointerdown', (e) => {
    touches.add(e.pointerId);
    if (touches.size > 1 || e.button !== 0) {
      held = null;
      return;
    }
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), dragging: false, seconds: 0 };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return;
    if (!held.dragging && Math.hypot(e.clientX - held.x0, e.clientY - held.y0) > 10) held.dragging = true;
    if (held.dragging && handlers.drag === 'pan' && handlers.rig) {
      const a = app.groundAt(held.x, held.y);
      const b = app.groundAt(e.clientX, e.clientY);
      if (a && b) handlers.rig.nudge(a.x - b.x, a.z - b.z);
    }
    held.x = e.clientX;
    held.y = e.clientY;
  });
  const release = (e) => {
    touches.delete(e.pointerId);
    if (!held || e.pointerId !== held.id) return;
    const quick = performance.now() - held.t0 < 400;
    const wasTap = !held.dragging && quick;
    const at = held;
    held = null;
    if (handlers.onRelease) handlers.onRelease();
    if (wasTap && handlers.onTap) handlers.onTap({ x: at.x, y: at.y, ground: app.groundAt(at.x, at.y) });
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  app.onTick((t, dt) => {
    if (!held || !handlers.onHold) return;
    if (held.dragging && handlers.drag === 'pan') return;
    held.seconds += dt;
    handlers.onHold({ x: held.x, y: held.y, ground: app.groundAt(held.x, held.y), seconds: held.seconds });
  });
  return { isHeld: () => !!held };
}

// ---------- camera rig: follow a point, or be nudged by a drag ----------
/** Keeps the camera's offset and eases its target toward rig.want. opts: rate, bounds [x0, x1, z0, z1]. */
export function cameraRig(app, opts = {}) {
  const camera = app.camera;
  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);
  const offset = forward.clone().multiplyScalar(-90);
  const target = camera.position.clone().sub(offset);
  const rig = { target, want: target.clone(), rate: opts.rate ?? 3.5, bounds: opts.bounds || null };
  const clamp = () => {
    if (!rig.bounds) return;
    rig.want.x = THREE.MathUtils.clamp(rig.want.x, rig.bounds[0], rig.bounds[1]);
    rig.want.z = THREE.MathUtils.clamp(rig.want.z, rig.bounds[2], rig.bounds[3]);
  };
  /** Ease toward a point. */
  rig.lookAt = (x, y, z) => {
    rig.want.set(x, y, z);
    clamp();
  };
  /** Move at once, no easing (drag panning). */
  rig.nudge = (dx, dz) => {
    rig.want.x += dx;
    rig.want.z += dz;
    clamp();
    rig.target.copy(rig.want);
  };
  /** Jump with no easing. */
  rig.snap = () => rig.target.copy(rig.want);
  app.onTick((t, dt) => {
    const k = 1 - Math.exp(-dt * rig.rate);
    rig.target.lerp(rig.want, k);
    camera.position.copy(rig.target).add(offset);
  });
  return rig;
}

// ---------- character controller ----------
// Leg and spine angles for each stance. The first six match model-kit's table; `duck` is kneel with the head pulled in.
export const STANCES = {
  combat: { tL: -0.42, kL: 0.62, tR: 0.22, kR: 0.5, spine: 0.24 },
  stand: { tL: -0.08, kL: 0.12, tR: 0.1, kR: 0.14, spine: 0.06 },
  kneel: { tL: -1.45, kL: 1.6, tR: 0.3, kR: 1.9, spine: 0.3 },
  duck: { tL: -1.5, kL: 1.75, tR: 0.35, kR: 2.05, spine: 0.75 },
  run: { tL: -0.95, kL: 0.5, tR: 0.75, kR: 1.5, spine: 0.36 },
  hero: { tL: -0.5, kL: 0.35, tR: 0.42, kR: 0.3, spine: 0.02 },
  reel: { tL: 0.5, kL: 1.0, tR: -0.6, kR: 0.5, spine: -0.5 },
};
const GAITS = {
  // swing: thigh swing in radians. knee: extra knee bend on the lifted leg. stride: ground covered per half cycle. lean: spine pitch.
  walk: { swing: 0.46, knee: 0.8, stride: 0.78, lean: 0.16, bob: 0.075 },
  run: { swing: 0.8, knee: 1.35, stride: 1.25, lean: 0.42, bob: 0.11 },
  // leaning into wind, short steps
  trudge: { swing: 0.36, knee: 0.7, stride: 0.6, lean: 0.34, bob: 0.06 },
};

/**
 * A walking person: wraps human() and animates its bones.
 * opts: x, z, yaw, scale, build, mats, gun, stance, gait, speed, turnRate, plus human() extras (fkL, fkR, sleeves, noHead).
 * State you may set: goal, stance, gait, speed, groundY(x, z), blocked(x, z), onArrive.
 * Methods: goTo(x, z, onArrive), stop(), place(x, z), update(t, dt) (registered for you), headPos(out).
 */
export function character(app, opts) {
  const ctx = makeCtx(app.scene);
  const model = human(ctx, { x: opts.x, z: opts.z, yaw: opts.yaw || 0, stance: 'stand', ...opts.human, build: opts.build, mats: opts.mats, gun: opts.gun });
  const scale = opts.scale ?? 1.1;
  model.root.scale.setScalar(scale);
  const legLen = 0.45 * model.B.leg;
  const reach = (t, k) => legLen * Math.cos(t) + legLen * Math.cos(t + k);
  const hipFor = (p) => Math.max(reach(p.tL, p.kL), reach(p.tR, p.kR)) + 0.09;
  const ch = {
    model,
    root: model.root,
    x: opts.x,
    z: opts.z,
    y: 0,
    yaw: opts.yaw || 0,
    // where to face when standing still (null = keep the current heading)
    faceYaw: null,
    goal: null,
    onArrive: null,
    stance: opts.stance || 'stand',
    gait: opts.gait || 'walk',
    speed: opts.speed ?? 1.6,
    turnRate: opts.turnRate ?? 7,
    moving: false,
    // 0..1 blend from standing pose to gait
    w: 0,
    phase: 0,
    // current blended pose
    pose: { ...STANCES[opts.stance || 'stand'] },
    groundY: () => 0,
    blocked: () => false,
    hasGun: !!opts.gun,
  };
  ch.goTo = (x, z, onArrive = null) => {
    ch.goal = { x, z };
    ch.onArrive = onArrive;
  };
  ch.stop = () => {
    ch.goal = null;
    ch.onArrive = null;
  };
  ch.place = (x, z) => {
    ch.x = x;
    ch.z = z;
    ch.y = ch.groundY(x, z);
    model.root.position.set(x, ch.y, z);
  };
  const headTmp = new THREE.Vector3();
  ch.headPos = (out = headTmp) => model.head.getWorldPosition(out);

  const turnToward = (want, dt) => {
    const da = ((want - ch.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    ch.yaw += THREE.MathUtils.clamp(da, -ch.turnRate * dt, ch.turnRate * dt);
    return da;
  };

  ch.update = (t, dt) => {
    const gait = GAITS[ch.gait] || GAITS.walk;
    let moving = false;
    if (ch.goal) {
      const dx = ch.goal.x - ch.x;
      const dz = ch.goal.z - ch.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.06) {
        const done = ch.onArrive;
        ch.goal = null;
        ch.onArrive = null;
        if (done) done();
      } else {
        const da = turnToward(Math.atan2(dx, dz), dt);
        const facing = Math.max(0.15, Math.cos(da));
        const step = Math.min(d, ch.speed * dt * facing);
        const nx = ch.x + (dx / d) * step;
        const nz = ch.z + (dz / d) * step;
        if (!ch.blocked(nx, nz)) {
          ch.x = nx;
          ch.z = nz;
        } else if (!ch.blocked(nx, ch.z) && Math.abs(dx) > 0.05) {
          ch.x = nx;
        } else if (!ch.blocked(ch.x, nz) && Math.abs(dz) > 0.05) {
          ch.z = nz;
        } else {
          ch.stop();
        }
        ch.phase += (step * Math.PI) / gait.stride;
        moving = true;
      }
    } else if (ch.faceYaw !== null) {
      turnToward(ch.faceYaw, dt);
    }
    ch.moving = moving;
    ch.w += ((moving ? 1 : 0) - ch.w) * Math.min(1, dt * 7);

    // blend the standing pose toward the wanted stance
    const want = STANCES[ch.stance] || STANCES.stand;
    const k = Math.min(1, dt * 9);
    for (const key of ['tL', 'kL', 'tR', 'kR', 'spine']) ch.pose[key] += (want[key] - ch.pose[key]) * k;
    const p = ch.pose;
    const w = ch.w;
    const s = Math.sin(ch.phase);
    const c = Math.cos(ch.phase);
    const lerp = THREE.MathUtils.lerp;

    // legs: stance pose when still, gait cycle when moving
    const thL = lerp(p.tL, -gait.swing * s, w);
    const knL = lerp(p.kL, 0.1 + gait.knee * Math.pow(Math.max(0, c), 1.4), w);
    const thR = lerp(p.tR, gait.swing * s, w);
    const knR = lerp(p.kR, 0.1 + gait.knee * Math.pow(Math.max(0, -c), 1.4), w);
    model.legL.th.rotation.x = thL;
    model.legL.sh.rotation.x = knL;
    model.legL.ft.rotation.x = -(thL + knL);
    model.legR.th.rotation.x = thR;
    model.legR.sh.rotation.x = knR;
    model.legR.ft.rotation.x = -(thR + knR);

    // body: hips ride at the height the legs reach, drop onto each step, and breathe when still
    const breathe = Math.sin(t * 1.6) * 0.012 * (1 - w);
    const walkHip = reach(0, 0.1) + 0.09 - (0.025 + gait.bob * s * s);
    model.hips.position.y = lerp(hipFor(p), walkHip, w) + breathe;
    model.hips.rotation.y = w * 0.14 * s;
    model.hips.rotation.z = w * 0.06 * c;
    model.spine.rotation.x = lerp(p.spine, gait.lean, w) + breathe * 2;
    model.spine.rotation.y = -w * 0.22 * s;
    model.neck.rotation.x = -model.spine.rotation.x * 0.7;

    // free arms swing; arms holding a weapon are solved onto it at build time and stay there
    if (!ch.hasGun && !ch.armsLocked) {
      model.armR.up.rotation.x = 0.15 - w * 0.5 * s;
      model.armL.up.rotation.x = 0.1 + w * 0.5 * s;
    }

    // ground: follow the terrain height, quickly but not instantly, so dropping into a hole reads as a drop
    const gy = ch.groundY(ch.x, ch.z);
    ch.y += (gy - ch.y) * Math.min(1, dt * 14);
    model.root.position.set(ch.x, ch.y, ch.z);
    model.root.rotation.y = ch.yaw;
  };
  ch.place(opts.x, opts.z);
  app.onTick(ch.update);
  /** Take the figure out of the scene: stops its tick and frees its geometry (its materials are the caller's). */
  ch.dispose = () => {
    const at = app.ticks.indexOf(ch.update);
    if (at >= 0) app.ticks.splice(at, 1);
    app.scene.remove(model.root);
    model.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
  };
  return ch;
}

// ---------- caption bubble ----------
/**
 * Typed speech bubble that follows a world point. Lines are queued; each key is said at most once.
 * anchor(out) must write the world position to point the tail at (usually a head).
 */
export function caption(app, anchor, opts = {}) {
  const el = $('say');
  // compact: for scenes where the playfield must stay readable (combat). A small see-through strip that hangs BELOW the
  // speaker's feet instead of a paper bubble above his head, so it never covers what he is looking at or shooting at.
  const compact = !!opts.compact;
  el.classList.toggle('compact', compact);
  // The compact strip, punctuated: bolder text with a dark edge, a firm outline, a bar in the speaker's colour down the
  // left side, the speaker's name when it is not the player, and a quick stepped pop when a new line starts.
  // Options for it: avoid() -> a screen point { x, y } the strip must not sit toward (the end of an aim line): when that
  // point is below the speaker on screen, the strip goes above his head instead.
  let who = null;
  if (compact) {
    if (!document.getElementById('sayPunch')) {
      const css = document.createElement('style');
      css.id = 'sayPunch';
      css.textContent = `
        #say.compact { text-align: left; font-weight: 700; letter-spacing: .02em; padding: 4px 9px 3px 8px; color: #fbf7ea; background: rgba(8, 10, 14, .8);
          border: 1px solid rgba(251, 247, 234, .7); border-left: 4px solid var(--say-c, var(--a1)); border-radius: 2px;
          box-shadow: 0 0 0 1px rgba(0, 0, 0, .75); text-shadow: 0 1px 0 #000; transition: opacity .08s steps(2); }
        #say.compact.on { opacity: 1; }
        #say.compact.pop { animation: sayPop .16s steps(3) 1; }
        #say.compact #sayWho { color: var(--say-c, var(--a1)); text-transform: uppercase; letter-spacing: .1em; font-size: .86em; margin-right: 6px; }
        @keyframes sayPop { 0% { scale: .82; } 50% { scale: 1.07; } 100% { scale: 1; } }`;
      document.head.appendChild(css);
    }
    who = document.getElementById('sayWho');
    if (!who) {
      who = document.createElement('span');
      who.id = 'sayWho';
      el.insertBefore(who, el.firstChild);
    }
  }
  const a = $('sayA');
  const b = $('sayB');
  const queue = [];
  const said = new Set();
  const pos = new THREE.Vector3();
  let line = null;
  let started = 0;
  const cap = { said, log: [] };
  // every line said so far, for the debug handle
  app.captionLog = cap.log;
  /**
   * Say a line now (queued behind the current one). by, optional: { who: 'NAME', color: css colour, anchor(out) } for a
   * line spoken by someone other than the default speaker: the strip is tagged with the name and hangs under that speaker.
   */
  cap.say = (text, by = null) => {
    queue.push({ text, by });
    cap.log.push(by && by.who ? `${by.who}: ${text}` : text);
  };
  /** Say a line the first time this key is triggered. Returns true if it was queued. */
  cap.once = (key, text, by = null) => {
    if (said.has(key)) return false;
    said.add(key);
    cap.say(text, by);
    return true;
  };
  let speaker = null;
  // typed at 34 characters a second, held for 1.8 s plus reading time; wall-clock, so pausing the simulation does not freeze it
  let clock = 0;
  let lastNow = performance.now();
  app.onTick(() => {
    const now = performance.now();
    clock += Math.min(0.25, (now - lastNow) / 1000);
    lastNow = now;
    if (!line && queue.length) {
      const next = queue.shift();
      line = next.text;
      speaker = next.by;
      started = clock;
      el.classList.add('on');
      if (compact) {
        who.textContent = speaker && speaker.who ? speaker.who : '';
        who.style.display = speaker && speaker.who ? '' : 'none';
        if (speaker && speaker.color) el.style.setProperty('--say-c', speaker.color);
        else el.style.removeProperty('--say-c');
        // restart the pop
        el.classList.remove('pop');
        void el.offsetWidth;
        el.classList.add('pop');
      }
    }
    if (line) {
      const age = clock - started;
      const n = Math.min(line.length, Math.floor(age * 34));
      a.textContent = line.slice(0, n);
      b.textContent = line.slice(n);
      if (age > line.length / 34 + 1.8 + line.length * 0.035) {
        line = null;
        if (!queue.length) el.classList.remove('on');
      }
    }
    if (speaker && speaker.anchor) speaker.anchor(pos);
    else anchor(pos);
    const s = app.toScreen(pos.x, pos.y + 0.5, pos.z);
    const w = el.offsetWidth;
    const bx = THREE.MathUtils.clamp(s.x + w * 0.18, w / 2 + 10, innerWidth - w / 2 - 12);
    if (compact) {
      const f = app.toScreen(pos.x, pos.y - (opts.drop ?? 1.9), pos.z);
      const cx = THREE.MathUtils.clamp(f.x, w / 2 + 8, innerWidth - w / 2 - 8);
      let cy = Math.min(innerHeight - el.offsetHeight - 120, f.y + 12);
      // never across the line of fire: if he is aiming down the screen, the strip goes above him
      const keepOff = !speaker && opts.avoid ? opts.avoid() : null;
      if (keepOff && keepOff.y > s.y) cy = Math.max(64, app.toScreen(pos.x, pos.y + (opts.rise ?? 2.2), pos.z).y - el.offsetHeight - 8);
      el.style.transform = `translate(${Math.round(cx - w / 2)}px, ${Math.round(cy)}px)`;
      return;
    }
    const by = Math.max(el.offsetHeight + 46, s.y - 16);
    el.style.transform = `translate(${Math.round(bx - w / 2)}px, ${Math.round(by - el.offsetHeight - 18)}px) rotate(-1deg)`;
    el.style.setProperty('--tx', `${THREE.MathUtils.clamp(s.x - (bx - w / 2), 22, w - 22)}px`);
  });
  return cap;
}

// ---------- HUD helpers (HTML over the canvas: text is only legible there) ----------
export const hud = {
  /** Set the vignette name and its one-line hint. */
  title(name, hint) {
    $('name').textContent = name;
    $('hint').textContent = hint;
  },
  hint(text) {
    $('hint').textContent = text;
  },
  /** Bubble / meter accent colours and UI tint, per vignette. */
  theme(vars) {
    for (const key of Object.keys(vars)) document.documentElement.style.setProperty('--' + key, vars[key]);
  },
  /** A stepped meter: `cells` blocks, filled left to right. Returns { set(0..1) }. */
  meter(label, cells = 10) {
    const row = document.createElement('div');
    row.className = 'meter';
    const name = document.createElement('span');
    name.textContent = label;
    const bar = document.createElement('span');
    bar.className = 'bar';
    for (let i = 0; i < cells; i++) bar.appendChild(document.createElement('i'));
    row.append(name, bar);
    $('hud').appendChild(row);
    let shown = -1;
    return {
      set(v) {
        const n = Math.round(THREE.MathUtils.clamp(v, 0, 1) * cells);
        if (n === shown) return;
        shown = n;
        for (let i = 0; i < cells; i++) bar.children[i].className = i < n ? 'f' : '';
      },
    };
  },
  /** A small text tag in the HUD column. Returns { set(text, hot) }. */
  tag(text) {
    const el = document.createElement('div');
    el.className = 'tag';
    el.textContent = text;
    $('hud').appendChild(el);
    return {
      set(next, hot = false) {
        if (el.textContent !== next) el.textContent = next;
        el.classList.toggle('hot', hot);
      },
    };
  },
  /** A vignette button in the bottom row. Returns the element. */
  button(label, onClick) {
    const el = document.createElement('button');
    el.textContent = label;
    el.addEventListener('click', onClick);
    $('game').appendChild(el);
    return el;
  },
  /** Centre panel (outcome summary). Pass null to hide. */
  panel(html) {
    const el = $('panel');
    el.classList.toggle('on', !!html);
    el.innerHTML = html || '';
  },
  /** A small round label pinned to a world point. Returns { el, at(x, y, z), remove() }; call place() each frame. */
  label(app, text, color) {
    const el = document.createElement('div');
    el.className = 'lab';
    el.textContent = text;
    el.style.setProperty('--c', color);
    $('labels').appendChild(el);
    const lab = { el, x: 0, y: 0, z: 0 };
    lab.at = (x, y, z) => {
      lab.x = x;
      lab.y = y;
      lab.z = z;
    };
    lab.place = () => {
      const s = app.toScreen(lab.x, lab.y, lab.z);
      el.style.transform = `translate(${Math.round(s.x - 8)}px, ${Math.round(s.y - 8)}px)`;
    };
    lab.remove = () => el.remove();
    return lab;
  },
};

// ---------- small shared pieces ----------
/** True on alternate steps at `hz`: the stepped on/off used for every blink and flicker. */
export const blink = (t, hz, phase = 0) => Math.floor(t * hz + phase) % 2 === 0;
/** Quantise 0..1 to n steps, for fades that must not be smooth. */
export const stepped = (v, n) => Math.round(THREE.MathUtils.clamp(v, 0, 1) * n) / n;
/** Hex colour as a CSS string. */
export const css = (hex) => '#' + hex.toString(16).padStart(6, '0');
