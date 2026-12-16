// LANDSCAPE — countryside for a wide linear level, built from a description.
//
// A level is a corridor (say 80 m wide and 160 m long) of consecutive sandboxes. You describe one sandbox by calling the
// methods below in order, then build() makes the meshes:
//
//   const L = createLandscape(app, { bounds: { x0, x1, z0, z1 }, tones: tonesFor(P), seed: 7 });
//   L.roll({ amp: 0.9 });                                  // rolling ground
//   L.embankment(points, { height: 1.6, top: 4.2 });        // relief: also knoll, hollow, ditch, sunkenLane
//   L.path('rail', points);                                 // paths: 'track', 'footpath', 'lane', 'rail'
//   L.field('wheat', { x0, x1, z0, z1 });                   // fields: wheat, stubble, plough, roots, pasture, orchard, plots
//   L.boundary('hedgebank', points, { gaps: [{ at: 0.5, width: 3, gate: true }] });   // also 'wire', 'wall'
//   L.scatter();                                            // tufts, flowers, stones, branches, reeds
//   L.build();                                              // ground, dressing, and forest closing every edge
//
// Afterwards gameplay shares the same ground:  L.heightAt(x, z), L.blocked(x, z), L.slow(x, z), L.cropAt(x, z) (height of
// standing crop there, for hiding), L.disturb(x, z, radius, strength, flatten) / L.trackFigure(fig) (crop parts and bends
// round anyone in it and keeps a trail for a few seconds), L.clampTarget(v), L.maxView(aspect), L.edgeFree(), L.stats, and L.water / L.glint (the
// two water materials) and L.wet (where water lies), which a time-of-day controller recolours and lays mist over.
//
// Rules it keeps: relief is real geometry; every colour comes from the `tones` table (so a scene follows whatever palette
// look made the table); lit things are toon, emitters are glow; all dressing is merged per material, in slabs along the
// corridor so the far end of a long level is culled; nothing here animates.
// Points are [x, z] pairs; a list of them is smoothed into a curve. Rects are { x0, x1, z0, z1 }.
import * as THREE from 'three';
import { batcher, mulberry32, valueNoise } from './kit.js';
import { attachDressing } from './landscape-dress.js';

// ---------- tone tables ----------
/**
 * Tones for a palette with the WWII ramps (mud x8, olive x5, sky x7, fire x5), i.e. every look in WW2_LOOKS.
 * o.snow: lay snow over grass and crops.
 */
export function tonesFor(P, o = {}) {
  const snow = !!o.snow;
  return {
    grass: snow ? [P.sky[5], P.sky[6]] : [P.olive[3], P.olive[4]],
    lush: snow ? [P.sky[6], P.sky[5]] : [P.olive[2], P.olive[3]],
    dry: snow ? [P.sky[5], P.mud[6]] : [P.olive[4], P.mud[6]],
    mud: [P.mud[4], P.mud[5]],
    rut: [P.mud[2], P.mud[3]],
    earth: [P.mud[3], P.mud[4]],
    furrow: [P.mud[2], P.mud[1]],
    stubble: snow ? [P.sky[5], P.mud[6]] : [P.mud[6], P.mud[5]],
    ballast: [P.sky[3], P.sky[4]],
    road: [P.sky[4], P.mud[6]],
    wet: [P.sky[3], P.sky[2]],
    floor: [P.mud[1], P.olive[0]],
    // things that stand on the ground
    leaf: [P.olive[1], P.olive[2], P.olive[3]],
    leafTop: snow ? P.sky[6] : P.olive[3],
    bark: P.mud[1],
    wheat: snow ? [P.mud[5], P.mud[6]] : [P.mud[6], P.mud[7]],
    stub: P.mud[7],
    root: snow ? [P.sky[6], P.olive[2]] : [P.olive[2], P.olive[4]],
    flower: [P.sky[6], P.fire[3], P.fire[2]],
    stone: [P.sky[2], P.sky[3], P.sky[4]],
    wood: P.mud[2],
    rail: P.sky[5],
    sleeper: P.mud[1],
    fruit: P.fire[1],
    water: P.sky[4],
    glint: P.sky[6],
    snow: snow ? P.sky[6] : null,
  };
}

// ---------- curves ----------
/** Smooth a list of [x, z] points into evenly spaced samples `step` apart. Two points make a straight line. */
function curve(points, step) {
  const pts = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const path = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(pts[0], pts[1]);
  const n = Math.max(2, Math.ceil(path.getLength() / step));
  return path.getSpacedPoints(n).map((p) => [p.x, p.z]);
}
/** Distance from a point to a sampled curve, and how far along it (0..1). */
function nearest(line, x, z) {
  let best = Infinity;
  let at = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const ax = line[i][0];
    const az = line[i][1];
    const bx = line[i + 1][0] - ax;
    const bz = line[i + 1][1] - az;
    const t = THREE.MathUtils.clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
    const dx = x - ax - bx * t;
    const dz = z - az - bz * t;
    const d = dx * dx + dz * dz;
    if (d < best) {
      best = d;
      at = (i + t) / (line.length - 1);
    }
  }
  return { d: Math.sqrt(best), at };
}
const boundsOf = (line, pad) => {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const [x, z] of line) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  return { x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad };
};
const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
const smooth = (e0, e1, v) => {
  const k = THREE.MathUtils.clamp((v - e0) / (e1 - e0), 0, 1);
  return k * k * (3 - 2 * k);
};

/**
 * opts: bounds (the walkable rect), margin (how far ground and forest run beyond it, default 32), cell (ground grid, default
 * 0.5), slab (length of a culling slab along x, default 40), tones (see tonesFor), seed, forest (false to leave edges open).
 */
export function createLandscape(app, opts) {
  const { T, G } = app;
  const Tn = opts.tones;
  const B = opts.bounds;
  const margin = opts.margin ?? 32;
  const cell = opts.cell ?? 0.5;
  const slabLen = opts.slab ?? 40;
  const seed = opts.seed ?? 1;
  const forest = opts.forest !== false;
  const patchLush = opts.patch ? opts.patch.lush ?? 0.3 : 0.3;
  const patchDry = opts.patch ? opts.patch.dry ?? 0.66 : 0.66;
  const rng = mulberry32(seed);
  const ext = { x0: B.x0 - margin, x1: B.x1 + margin, z0: B.z0 - margin, z1: B.z1 + margin };
  const group = new THREE.Group();
  app.scene.add(group);

  // dressing is collected into slabs along x, so a long corridor is not one giant always-drawn mesh
  const nSlabs = Math.max(1, Math.ceil((ext.x1 - ext.x0) / slabLen));
  const slabs = [];
  for (let i = 0; i < nSlabs; i++) slabs.push(batcher(group));
  const slabOf = (x) => THREE.MathUtils.clamp(Math.floor((x - ext.x0) / slabLen), 0, nSlabs - 1);
  const K = (x) => slabs[slabOf(x)];
  // small growing things (corn, stubble, tufts, flowers) are lit and receive shadow but do not cast one: there are a great
  // many of them, and leaving them out of the shadow pass saves most of its cost
  const soft = [];
  for (let i = 0; i < nSlabs; i++) soft.push(batcher(group, { cast: false }));
  const Ks = (x) => soft[slabOf(x)];
  const lit = (hex) => T(hex);
  const pick = (list) => list[Math.floor(rng() * list.length)];

  // ---------- standing crop that parts and bends ----------
  // The corn stays merged. Every vertex of a stalk carries `aRoot`: where the stalk stands (x, y, z) and how tall it is.
  // A small texture laid over the whole landscape holds, per 0.4 m cell, a push (which way the crop there is being
  // shoved) and a flattening. The vertex shader reads the cell under the stalk's root and leans the stalk by its height.
  // The same lines are added to the material the outline pass renders normals with, so the ink follows the bent stalk.
  const CELL = 0.4;
  const cw = Math.ceil((ext.x1 - ext.x0) / CELL);
  const ch = Math.ceil((ext.z1 - ext.z0) / CELL);
  const push = new Float32Array(cw * ch * 2);
  const flat = new Float32Array(cw * ch);
  const cropData = new Uint8Array(cw * ch * 4);
  for (let i = 0; i < cw * ch; i++) cropData.set([128, 128, 0, 255], i * 4);
  const cropTex = new THREE.DataTexture(cropData, cw, ch, THREE.RGBAFormat);
  cropTex.magFilter = THREE.LinearFilter;
  cropTex.minFilter = THREE.LinearFilter;
  cropTex.needsUpdate = true;
  const cropUniforms = { uCrop: { value: cropTex }, uCropRect: { value: new THREE.Vector4(ext.x0, ext.z0, 1 / (cw * CELL), 1 / (ch * CELL)) } };
  const bendShader = (shader) => {
    shader.uniforms.uCrop = cropUniforms.uCrop;
    shader.uniforms.uCropRect = cropUniforms.uCropRect;
    shader.vertexShader = 'attribute vec4 aRoot;\nuniform sampler2D uCrop;\nuniform vec4 uCropRect;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      if (aRoot.w > 0.0) {
        vec4 crop = texture2D(uCrop, (aRoot.xz - uCropRect.xy) * uCropRect.zw);
        vec2 shove = (crop.rg - 0.502) * 2.0;
        float up = clamp((transformed.y - aRoot.y) / aRoot.w, 0.0, 1.4);
        float lean = length(shove);
        transformed.xz += shove * up * up * aRoot.w * 1.05 + vec2(0.34, 0.2) * crop.b * up * aRoot.w;
        transformed.y -= (lean * lean * 0.42 + crop.b * 0.78) * up * aRoot.w;
      }`);
  };
  const cropMats = new Map();
  const cropMat = (hex) => {
    if (!cropMats.has(hex)) {
      const m = T(hex, {});
      m.onBeforeCompile = bendShader;
      m.customProgramCacheKey = () => 'crop-bend';
      cropMats.set(hex, m);
    }
    return cropMats.get(hex);
  };
  // the outline pass draws everything with one normal material: teach it the same bend (other meshes have no aRoot,
  // read it as zero, and are left alone)
  // (three keeps that material on the pass as `_normalMaterial`; older versions called it `normalMaterial`)
  const pixelPass = app.look && app.look.pixelPass;
  const normalMat = pixelPass && (pixelPass._normalMaterial || pixelPass.normalMaterial);
  const pass = normalMat ? { normalMaterial: normalMat } : null;
  if (pass && !pass.normalMaterial.userData.cropBend) {
    pass.normalMaterial.userData.cropBend = cropUniforms;
    pass.normalMaterial.onBeforeCompile = (shader) => {
      const u = pass.normalMaterial.userData.cropBend;
      shader.uniforms.uCrop = u.uCrop;
      shader.uniforms.uCropRect = u.uCropRect;
      bendShaderInto(shader);
    };
    pass.normalMaterial.customProgramCacheKey = () => 'crop-bend-normal';
    pass.normalMaterial.needsUpdate = true;
  } else if (pass) {
    // a second landscape in the same app: point the shared uniforms at this one's texture when it is the visible one
    pass.normalMaterial.userData.cropBendAll = (pass.normalMaterial.userData.cropBendAll || []).concat([cropUniforms]);
  }
  function bendShaderInto(shader) {
    const keep = { uCrop: shader.uniforms.uCrop, uCropRect: shader.uniforms.uCropRect };
    bendShader(shader);
    shader.uniforms.uCrop = keep.uCrop;
    shader.uniforms.uCropRect = keep.uCropRect;
  }
  const cropSlabs = [];
  for (let i = 0; i < nSlabs; i++) cropSlabs.push(batcher(group, { cast: false }));
  /** One piece of a stalk: a box whose every vertex knows the stalk's root and height. */
  const stalk = (w, h, d, hex, x, y, z, rx, ry, rz, root, tall) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const n = geo.attributes.position.count;
    const data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) data.set([root[0], root[1], root[2], tall], i * 4);
    geo.setAttribute('aRoot', new THREE.BufferAttribute(data, 4));
    cropSlabs[slabOf(x)].geo(geo, cropMat(hex), x, y, z, rx, ry, rz);
  };
  // disturbances asked for since the last update
  const pending = [];
  const tracked = [];
  /**
   * Something is pushing through the crop at (x, z) this frame. radius in metres; strength 0..1 is how hard the stalks are
   * shoved aside; flatten 0..1 presses them down (a kneeling or lying man). Call it every frame for every figure, or use
   * trackFigure. Costs nothing where there is no crop.
   */
  const disturb = (x, z, radius = 0.9, strength = 1, flatten = 0.22) => {
    if (pending.length < 32) pending.push([x, z, radius, strength, flatten]);
  };
  /**
   * Follow a figure: anything with x and z (a kit character) or an Object3D. o.radius, o.kneeling() -> true while he is
   * down (a smaller, flatter patch that recovers slowly). Returns a function that stops following.
   */
  const trackFigure = (fig, o = {}) => {
    const entry = { fig, o };
    tracked.push(entry);
    return () => tracked.splice(tracked.indexOf(entry), 1);
  };
  let cropClock = 0;
  let cropLive = false;
  const updateCrops = (t, dt) => {
    if (!group.visible) return;
    // when two landscapes share an app, the outline pass must read the texture of the one on screen
    if (pass && pass.normalMaterial.userData.cropBend !== cropUniforms && pass.normalMaterial.userData.cropBend) {
      const shared = pass.normalMaterial.userData.cropBend;
      shared.uCrop.value = cropTex;
      shared.uCropRect.value.copy(cropUniforms.uCropRect.value);
    }
    for (const { fig, o } of tracked) {
      const x = fig.x ?? fig.position.x;
      const z = fig.z ?? fig.position.z;
      if (fig.root && !fig.root.visible) continue;
      if (!L.cropAt(x, z)) continue;
      const down = o.kneeling ? o.kneeling() : fig.stance === 'kneel' || fig.stance === 'duck';
      if (down) disturb(x, z, o.radius ?? 0.8, 0.55, 0.85);
      else disturb(x, z, o.radius ?? 1.15, 1, fig.moving === false ? 0.15 : 0.72);
    }
    // the crop answers in steps, eight a second: stalks spring back in about a second, a flattened patch in five or six
    cropClock += dt;
    if (cropClock < 0.125) return;
    const step = cropClock;
    cropClock = 0;
    if (!cropLive && !pending.length) return;
    const springBack = Math.exp(-step / 0.55);
    const recover = Math.exp(-step / 5);
    let live = false;
    for (let i = 0; i < flat.length; i++) {
      if (push[i * 2] !== 0 || push[i * 2 + 1] !== 0 || flat[i] !== 0) {
        push[i * 2] *= springBack;
        push[i * 2 + 1] *= springBack;
        flat[i] *= recover;
        if (Math.abs(push[i * 2]) < 0.01 && Math.abs(push[i * 2 + 1]) < 0.01) {
          push[i * 2] = 0;
          push[i * 2 + 1] = 0;
        }
        if (flat[i] < 0.01) flat[i] = 0;
        else live = true;
        if (push[i * 2] !== 0 || push[i * 2 + 1] !== 0) live = true;
      }
    }
    for (const [x, z, radius, strength, flatten] of pending) {
      const cx = (x - ext.x0) / CELL;
      const cz = (z - ext.z0) / CELL;
      const r = radius / CELL;
      for (let iz = Math.max(0, Math.floor(cz - r)); iz <= Math.min(ch - 1, Math.ceil(cz + r)); iz++) {
        for (let ix = Math.max(0, Math.floor(cx - r)); ix <= Math.min(cw - 1, Math.ceil(cx + r)); ix++) {
          const dx = ix + 0.5 - cx;
          const dz = iz + 0.5 - cz;
          const d = Math.hypot(dx, dz);
          if (d > r) continue;
          const k = 1 - d / r;
          const i = iz * cw + ix;
          // shoved straight away from him, hardest close in; the nearest figure wins
          const amount = strength * Math.min(1, k * 1.6);
          if (amount > Math.hypot(push[i * 2], push[i * 2 + 1])) {
            const inv = d > 0.001 ? 1 / d : 0;
            push[i * 2] = dx * inv * amount;
            push[i * 2 + 1] = dz * inv * amount;
          }
          flat[i] = Math.max(flat[i], flatten * Math.min(1, k * 1.8));
          live = true;
        }
      }
    }
    pending.length = 0;
    cropLive = live;
    for (let i = 0; i < flat.length; i++) {
      cropData[i * 4] = 128 + Math.round(push[i * 2] * 127);
      cropData[i * 4 + 1] = 128 + Math.round(push[i * 2 + 1] * 127);
      cropData[i * 4 + 2] = Math.round(flat[i] * 255);
    }
    cropTex.needsUpdate = true;
  };
  app.onTick(updateCrops);

  // ---------- the ground function: a base roll, then stamps applied in the order they were added ----------
  const TONES = ['grass', 'lush', 'dry', 'mud', 'rut', 'earth', 'furrow', 'stubble', 'ballast', 'road', 'wet', 'floor'];
  const toneId = (name) => TONES.indexOf(name);
  let base = { amp: 0, scale: 0.035, detail: 0.1 };
  const big = valueNoise(seed + 11);
  const small = valueNoise(seed + 23);
  const patch = valueNoise(seed + 37);
  const stamps = [];
  const state = { y: 0, tone: 0 };
  /** Height and tone at a point. Returns a shared object: read it at once. */
  const sample = (x, z) => {
    state.y = (big(x * base.scale, z * base.scale) - 0.5) * 2 * base.amp + (small(x * 0.3, z * 0.3) - 0.5) * base.detail;
    // unassigned ground is rough grass, lusher in the dips, drier on the rises
    // (opts.patch: { lush, dry } moves the two thresholds; { lush: 0, dry: 1 } leaves plain grass for a scene that lays
    // its own deliberate shapes with L.area)
    const p = patch(x * 0.07, z * 0.09);
    state.tone = p > patchDry ? 2 : p < patchLush ? 1 : 0;
    for (const stamp of stamps) if (inside(stamp.box, x, z)) stamp.fn(x, z, state);
    // under the forest the ground is leaf litter
    if (forest && Math.max(B.x0 - x, x - B.x1, B.z0 - z, z - B.z1) > 3 && state.tone < 3) state.tone = 11;
    return state;
  };
  const heightAt = (x, z) => sample(x, z).y;

  const L = { group, bounds: B, extent: ext, heightAt, sample, tones: Tn, rng, wet: [], disturb, trackFigure };
  const solids = [];
  const crops = [];
  const keepClear = [];
  const trunks = [];

  // ---------- relief ----------
  /** Rolling ground: amp is the height of the swells in metres, scale how tight they are, detail the small lumps. */
  L.roll = (o = {}) => {
    base = { ...base, ...o };
    return L;
  };
  L.knoll = (x, z, r, h) => {
    stamps.push({ box: { x0: x - r, x1: x + r, z0: z - r, z1: z + r }, fn: (px, pz, s) => {
      const d = Math.hypot(px - x, pz - z) / r;
      if (d < 1) s.y += h * (1 - d * d) * (1 - d * d);
    } });
    return L;
  };
  /** A dip. o.wet: it holds water (a pond is laid in it at build). o.rx / o.rz stretch it into an oval. */
  L.hollow = (x, z, r, depth, o = {}) => {
    const rx = o.rx ?? r;
    const rz = o.rz ?? r;
    stamps.push({ box: { x0: x - rx, x1: x + rx, z0: z - rz, z1: z + rz }, fn: (px, pz, s) => {
      const d = Math.hypot((px - x) / rx, (pz - z) / rz);
      if (d >= 1) return;
      s.y -= depth * (1 - d * d) * (1 - d * d);
      if (o.wet && d < 0.6) s.tone = toneId('wet');
      else if (d < 0.82) s.tone = toneId('lush');
    } });
    if (o.wet) L.wet.push({ kind: 'pond', x, z, rx: rx * 0.62, rz: rz * 0.62, depth });
    return L;
  };
  /** A cut drain: o.width across the top, o.depth, o.wet (default true) for standing water in the bottom. */
  L.ditch = (points, o = {}) => {
    const width = o.width ?? 1.8;
    const depth = o.depth ?? 0.9;
    const line = curve(points, 2);
    stamps.push({ box: boundsOf(line, width), fn: (x, z, s) => {
      const n = nearest(line, x, z);
      if (n.d > width / 2 + 0.5) return;
      const cut = smooth(width / 2 + 0.4, width * 0.18, n.d);
      s.y -= cut * depth;
      if (cut > 0.75 && o.wet !== false) s.tone = toneId('wet');
      else if (cut > 0.08) s.tone = toneId('earth');
    } });
    if (o.wet !== false) L.wet.push({ kind: 'ditch', line: curve(points, 1.2), width: width * 0.3, depth });
    keepClear.push({ line, r: width / 2 + 0.3 });
    return L;
  };
  /** A lane worn down below the fields, with a lip each side. Add L.path('lane' or 'track', points) to surface it. */
  L.sunkenLane = (points, o = {}) => {
    const width = o.width ?? 3.6;
    const depth = o.depth ?? 1.3;
    const line = curve(points, 2);
    stamps.push({ box: boundsOf(line, width + 3), fn: (x, z, s) => {
      const n = nearest(line, x, z);
      if (n.d > width / 2 + 2.6) return;
      // floor of the lane, the cut side, then the lip thrown up beside it
      const cut = smooth(width / 2 + 1.1, width / 2 - 0.1, n.d);
      const lip = Math.exp(-(((n.d - (width / 2 + 1.5)) / 0.6) ** 2)) * 0.45;
      s.y += lip - cut * depth;
      if (cut > 0.05 && cut < 0.95) s.tone = toneId('earth');
      else if (lip > 0.2) s.tone = toneId('lush');
    } });
    return L;
  };
  /** A railway embankment: flat top `top` wide, `height` above the ground. A negative height makes a cutting. */
  L.embankment = (points, o = {}) => {
    const top = o.top ?? 4.6;
    const height = o.height ?? 1.6;
    const run = Math.abs(height) * (o.slope ?? 1.8);
    const line = curve(points, 2);
    stamps.push({ box: boundsOf(line, top / 2 + run + 1), fn: (x, z, s) => {
      const n = nearest(line, x, z);
      if (n.d > top / 2 + run) return;
      const k = smooth(top / 2 + run, top / 2, n.d);
      // the top is levelled: the swell of the field is pressed out of it
      s.y = THREE.MathUtils.lerp(s.y, s.y * 0.25 + height, k);
      if (k > 0.97) s.tone = toneId('ballast');
      else if (k > 0.04) s.tone = k > 0.5 ? toneId('dry') : toneId('lush');
    } });
    return L;
  };

  // ---------- paths: a ribbon of its own geometry laid along a curve, with the ground cut slightly beneath it ----------
  // profile: [offset across, height above the centre line, tone] from one edge to the other
  const PROFILES = {
    track: { half: 1.55, sink: 0.14, profile: [[-1.9, 0, 'lush'], [-1.55, 0.02, 'dry'], [-1.0, 0, 'mud'], [-0.86, -0.13, 'rut'], [-0.56, -0.13, 'rut'], [-0.42, 0.02, 'mud'], [0, 0.07, 'dry'], [0.42, 0.02, 'mud'], [0.56, -0.13, 'rut'], [0.86, -0.13, 'rut'], [1.0, 0, 'mud'], [1.55, 0.02, 'dry'], [1.9, 0, 'lush']] },
    footpath: { half: 0.5, sink: 0.08, profile: [[-0.8, 0, 'grass'], [-0.5, 0.0, 'dry'], [-0.28, -0.04, 'mud'], [0.28, -0.04, 'mud'], [0.5, 0.0, 'dry'], [0.8, 0, 'grass']] },
    lane: { half: 1.7, sink: 0.14, profile: [[-2.2, 0, 'lush'], [-1.7, 0.0, 'mud'], [-1.45, 0.03, 'road'], [0, 0.09, 'road'], [1.45, 0.03, 'road'], [1.7, 0.0, 'mud'], [2.2, 0, 'lush']] },
    rail: { half: 1.7, sink: 0.1, profile: [[-2.4, 0, 'dry'], [-1.7, 0.02, 'ballast'], [-1.25, 0.2, 'ballast'], [1.25, 0.2, 'ballast'], [1.7, 0.02, 'ballast'], [2.4, 0, 'dry']] },
  };
  const paths = [];
  /** kind: 'track' (twin ruts), 'footpath', 'lane' (metalled, crowned), 'rail' (ballast, sleepers, rails). */
  L.path = (kind, points) => {
    const def = PROFILES[kind];
    const coarse = curve(points, 2);
    stamps.push({ box: boundsOf(coarse, def.half + 1), fn: (x, z, s) => {
      const n = nearest(coarse, x, z);
      if (n.d > def.half + 0.5) return;
      s.y -= def.sink * smooth(def.half + 0.5, def.half - 0.2, n.d);
      if (n.d < def.half) s.tone = toneId(kind === 'rail' ? 'ballast' : 'mud');
    } });
    paths.push({ kind, def, fine: curve(points, 0.7), coarse });
    keepClear.push({ line: coarse, r: def.half + 0.4 });
    return L;
  };
  const clearOf = (x, z, pad = 0) => !keepClear.some((k) => nearest(k.line, x, z).d < k.r + pad);

  // ---------- fields ----------
  const fields = [];
  /**
   * kind: 'wheat' (standing corn), 'stubble', 'plough' (real ridges), 'roots' (rows of leafy tops), 'pasture', 'orchard',
   * 'plots' (vegetable beds and bean rows). o.along: 'x' or 'z', the way the rows run (default 'x'). o.height for wheat.
   */
  L.field = (kind, rect, o = {}) => {
    const groundTone = { wheat: 'earth', stubble: 'stubble', plough: 'furrow', roots: 'earth', pasture: 'grass', orchard: 'lush', plots: 'earth' }[kind];
    const id = toneId(groundTone);
    stamps.push({ box: rect, fn: (x, z, s) => {
      // a strip of rough grass is left round the edge of every field: the headland
      const edge = Math.min(x - rect.x0, rect.x1 - x, z - rect.z0, rect.z1 - z);
      if (edge < 1.0) return;
      if (kind === 'pasture') s.tone = !o.plain && patch(x * 0.11 + 9, z * 0.13) > 0.55 ? toneId('lush') : toneId('grass');
      else s.tone = id;
    } });
    fields.push({ kind, rect, along: o.along || 'x', ...o });
    if (kind === 'wheat') crops.push({ rect: { x0: rect.x0 + 1, x1: rect.x1 - 1, z0: rect.z0 + 1, z1: rect.z1 - 1 }, height: o.height ?? 1.15 });
    return L;
  };

  // ---------- boundaries ----------
  const bounds = [];
  /**
   * kind: 'hedgebank' (earth bank, dense hedge, the odd tree; solid), 'wall' (dry stone; solid), 'wire' (posts and wire).
   * o.gaps: [{ at: 0..1 along the line, width, gate: true }]. o.trees: false for a hedge with no trees in it.
   */
  L.boundary = (kind, points, o = {}) => {
    const line = curve(points, 1);
    const b = { kind, line, length: line.length - 1, gaps: o.gaps || [], trees: o.trees ?? (kind === 'hedgebank') };
    bounds.push(b);
    if (kind === 'hedgebank') {
      const coarse = curve(points, 2);
      stamps.push({ box: boundsOf(coarse, 2), fn: (x, z, s) => {
        const n = nearest(coarse, x, z);
        if (n.d > 1.5) return;
        if (b.gaps.some((g) => Math.abs(n.at - g.at) * b.length < g.width / 2 + 0.4)) return;
        const up = smooth(1.5, 0.35, n.d);
        s.y += up * 0.75;
        if (up > 0.15) s.tone = toneId('earth');
      } });
    }
    if (kind !== 'wire') solids.push(b);
    return L;
  };
  const inGap = (b, at, pad = 0) => b.gaps.some((g) => Math.abs(at - g.at) * b.length < g.width / 2 + pad);

  let scatterOpts = null;
  /** Tufts, flowers, stones, fallen branches, reeds. o.density scales the counts (default 1). */
  L.scatter = (o = {}) => {
    scatterOpts = { density: 1, ...o };
    return L;
  };

  // ---------- deliberate shapes of tone ----------
  /**
   * A patch of ground of one tone with a clear, wandering edge: mown grass, long grass, bare earth, a muddy gateway.
   * tone: any of 'grass', 'lush', 'dry', 'mud', 'rut', 'earth', 'stubble', 'road'. o: { x, z, rx, rz, wobble (0..1, how
   * far the edge wanders, default 0.3), lobes (how many bulges, default 5), dip (metres the ground is lowered inside) }.
   */
  L.area = (tone, o) => {
    const id = toneId(tone);
    const wob = o.wobble ?? 0.3;
    const lobes = o.lobes ?? 5;
    const ph = (o.x * 0.37 + o.z * 0.61) % 6.28;
    const reach = 1 + wob;
    stamps.push({ box: { x0: o.x - o.rx * reach, x1: o.x + o.rx * reach, z0: o.z - o.rz * reach, z1: o.z + o.rz * reach }, fn: (x, z, s) => {
      const dx = (x - o.x) / o.rx;
      const dz = (z - o.z) / o.rz;
      const a = Math.atan2(dz, dx);
      const edge = 1 + wob * (Math.sin(a * lobes + ph) * 0.6 + Math.sin(a * (lobes * 2 + 1) + ph * 2.3) * 0.4);
      const d = Math.hypot(dx, dz) / edge;
      if (d >= 1) return;
      s.tone = id;
      if (o.dip) s.y -= o.dip * (1 - d * d);
    } });
    return L;
  };

  /**
   * A band of tone along a line: the pale verge beside a path, a cattle track across a pasture, a plough headland.
   * It only recolours grass (grass, lush, dry), so it can be laid after the path it follows and will not paint over it.
   * o: { width (2.4), wobble (0.25: how much the edge wanders, as a share of the width), only: [tones it may replace] }
   */
  L.band = (tone, points, o = {}) => {
    const id = toneId(tone);
    const width = o.width ?? 2.4;
    const wob = o.wobble ?? 0.25;
    const only = (o.only || ['grass', 'lush', 'dry']).map(toneId);
    const line = curve(points, 1.5);
    stamps.push({ box: boundsOf(line, width), fn: (x, z, s) => {
      if (!only.includes(s.tone)) return;
      const n = nearest(line, x, z);
      const edge = (width / 2) * (1 + wob * (Math.sin(x * 0.9 + z * 0.37) * 0.6 + Math.sin(x * 0.31 - z * 1.3) * 0.4));
      if (n.d < edge) s.tone = id;
    } });
    return L;
  };
  /**
   * Mown strips: alternating bands of two tones across a rect of grass, the way a hay meadow looks after the scythe.
   * o: { along: 'x' | 'z' (the way the strips run), width (2.2), tones: ['dry', 'grass'], skew (0: lean of the strips) }
   */
  L.strips = (rect, o = {}) => {
    const width = o.width ?? 2.2;
    const ids = (o.tones || ['dry', 'grass']).map(toneId);
    const grassy = [0, 1, 2];
    const skew = o.skew ?? 0;
    stamps.push({ box: rect, fn: (x, z, s) => {
      if (!grassy.includes(s.tone)) return;
      // the rect's own edge wanders a little so the meadow is not a ruled rectangle
      const inset = 0.6 + Math.sin(x * 0.5 + z * 0.8) * 0.5;
      if (x < rect.x0 + inset || x > rect.x1 - inset || z < rect.z0 + inset || z > rect.z1 - inset) return;
      const across = (o.along === 'z' ? x + z * skew : z + x * skew) + Math.sin((o.along === 'z' ? z : x) * 0.25) * 0.25;
      s.tone = ids[((Math.floor(across / width) % ids.length) + ids.length) % ids.length];
    } });
    return L;
  };

  // ---------- gameplay queries ----------
  /** True where a man cannot stand: outside the sandbox, on a hedge or wall away from its gaps, or in a tree. */
  /** Mark a rect { x0, x1, z0, z1 } a man cannot stand in (a wall, a cart). May be called before or after build(). */
  const solidRects = [];
  L.solid = (rect) => {
    solidRects.push(rect);
    return L;
  };
  L.blocked = (x, z) => {
    if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return true;
    for (const r of solidRects) if (x > r.x0 - 0.25 && x < r.x1 + 0.25 && z > r.z0 - 0.25 && z < r.z1 + 0.25) return true;
    for (const b of solids) {
      const n = nearest(b.line, x, z);
      if (n.d < 0.75 && !inGap(b, n.at)) return true;
    }
    for (const t of trunks) if (Math.abs(x - t[0]) < 0.5 && Math.abs(z - t[1]) < 0.5) return true;
    return false;
  };
  /** Height of standing crop at a point (0 where there is none): a kneeling man in 1.1 m of wheat is hidden. */
  L.cropAt = (x, z) => {
    for (const c of crops) if (inside(c.rect, x, z)) return c.height;
    return 0;
  };
  /** Speed factor for the going underfoot: crop, plough and water all slow a man. */
  L.slow = (x, z) => {
    if (L.cropAt(x, z)) return 0.72;
    const tone = TONES[sample(x, z).tone];
    return tone === 'wet' ? 0.5 : tone === 'earth' || tone === 'furrow' ? 0.85 : 1;
  };
  /** Name of the tone underfoot ('grass', 'wet', 'mud' ...). */
  L.toneAt = (x, z) => TONES[sample(x, z).tone];
  /** Keep a camera target inside the sandbox. */
  L.clampTarget = (v) => {
    v.x = THREE.MathUtils.clamp(v.x, B.x0, B.x1);
    v.z = THREE.MathUtils.clamp(v.z, B.z0, B.z1);
    return v;
  };
  /**
   * The largest view height (world units, top to bottom of the screen) at which the frame stays filled from every rotation
   * with the target anywhere in the sandbox, for a camera looking down at `elevation` radians (0.49 is the kit's camera).
   */
  L.maxView = (aspect, elevation = 0.49) => {
    // A screen corner lies (V/2)/sin(elevation) up the ground and (V/2)*aspect across it; turned to the worst angle those
    // add as the hypotenuse, and that must stay inside the margin.
    const reach = margin - 1.5;
    return (2 * reach) / Math.hypot(1 / Math.sin(elevation), aspect);
  };
  /** Does every corner of the screen land on built ground? For the headless check: false means an edge could show. */
  L.edgeFree = () => {
    for (const [sx, sy] of [[0, 0], [innerWidth, 0], [0, innerHeight], [innerWidth, innerHeight], [innerWidth / 2, 0], [innerWidth / 2, innerHeight]]) {
      const hit = app.groundAt(sx, sy, 0);
      if (!hit || hit.x < ext.x0 || hit.x > ext.x1 || hit.z < ext.z0 || hit.z > ext.z1) return false;
    }
    return true;
  };

  // a lump of foliage; a tree is a trunk with a crown of them
  const leaf = (r) => new THREE.SphereGeometry(r, 6, 4).scale(1, 0.82, 1);
  /** Plant a tree of height h. o.lumps, o.fat, o.spread shape the crown; o.solid false lets a man walk through it. */
  L.tree = (x, z, h, o = {}) => {
    const y = heightAt(x, z);
    const k = K(x);
    const spread = o.spread ?? h * 0.28;
    k.geo(new THREE.CylinderGeometry(h * 0.025, h * 0.05, h * 0.75, 5), lit(Tn.bark), x, y + h * 0.37, z, rng.range(-0.05, 0.05), 0, rng.range(-0.05, 0.05));
    const lumps = o.lumps ?? 5;
    for (let i = 0; i < lumps; i++) {
      const up = rng.range(0.62, 1.0);
      const r = rng.range(0.24, 0.36) * h * (o.fat ?? 1);
      const top = up > 0.88;
      k.geo(leaf(r), lit(top && Tn.snow && rng() > 0.4 ? Tn.snow : top ? Tn.leafTop : pick(Tn.leaf)), x + rng.range(-1, 1) * spread * (1.25 - up), y + h * up, z + rng.range(-1, 1) * spread * (1.25 - up), rng() * 3, rng() * 3, 0);
    }
    if (o.solid !== false) trunks.push([x, z]);
  };
  /** The batcher for things standing at x, for a scene's own props: they are merged and culled with everything else. */
  L.batch = K;
  /** The same for small growing things: lit, shadowed, but casting no shadow of their own. */
  L.batchSoft = Ks;
  // bushes, clumps, fences, props and rule-based dressing: see landscape-dress.js
  attachDressing(L, { app, rng, Tn, TONES, sample, nearest, curve, inside, clearOf, bounds, paths, fields, crops, trunks, keepClear, solidRects, K, Ks, lit, pick, B });
  /**
   * Take the landscape out of the scene and free what it made: its tick, its meshes' geometry and the textures it owns.
   * Materials from app.T / app.G are shared with the rest of the app and are left alone.
   */
  L.dispose = () => {
    const at = app.ticks.indexOf(updateCrops);
    if (at >= 0) app.ticks.splice(at, 1);
    tracked.length = 0;
    app.scene.remove(group);
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material.map && o.material.userData.ownMap) o.material.map.dispose();
    });
    if (typeof cropTex !== 'undefined' && cropTex && cropTex.dispose) cropTex.dispose();
  };

  // ---------- build ----------
  L.build = () => {
    let triangles = 0;
    let meshes = 0;
    const colour = new THREE.Color();
    const fleck = valueNoise(seed + 51);
    const groundMat = T(0xffffff, { vertexColors: true });

    // ---- ground: one grid per slab, height and tone computed once per vertex ----
    for (let i = 0; i < nSlabs; i++) {
      const xa = ext.x0 + i * slabLen;
      const xb = Math.min(ext.x1, xa + slabLen);
      const nx = Math.round((xb - xa) / cell);
      const nz = Math.round((ext.z1 - ext.z0) / cell);
      const geometry = new THREE.PlaneGeometry(xb - xa, ext.z1 - ext.z0, nx, nz).rotateX(-Math.PI / 2).translate((xa + xb) / 2, 0, (ext.z0 + ext.z1) / 2);
      const position = geometry.attributes.position;
      const colors = new Float32Array(position.count * 3);
      for (let v = 0; v < position.count; v++) {
        const x = position.getX(v);
        const z = position.getZ(v);
        const s = sample(x, z);
        position.setY(v, s.y);
        const pair = Tn[TONES[s.tone]];
        colour.setHex(pair[fleck(x * 1.2, z * 1.2) > 0.6 ? 1 : 0]);
        colors[v * 3] = colour.r;
        colors[v * 3 + 1] = colour.g;
        colors[v * 3 + 2] = colour.b;
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, groundMat);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      group.add(mesh);
      triangles += nx * nz * 2;
      meshes++;
    }

    // ---- paths: ribbons with their own cross-section, so ruts and the crown of a lane are real and finely drawn ----
    for (const path of paths) {
      const { fine, def, kind } = path;
      const prof = def.profile;
      const verts = [];
      const cols = [];
      const index = [];
      for (let i = 0; i < fine.length; i++) {
        const [x, z] = fine[i];
        const a = fine[Math.max(0, i - 1)];
        const b = fine[Math.min(fine.length - 1, i + 1)];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nxn = -(b[1] - a[1]) / len;
        const nzn = (b[0] - a[0]) / len;
        const y = heightAt(x, z) + def.sink;
        for (let j = 0; j < prof.length; j++) {
          const px = x + nxn * prof[j][0];
          const pz = z + nzn * prof[j][0];
          // the outermost points are a skirt tucked into the ground, so no gap shows on a cross slope
          const edge = j === 0 || j === prof.length - 1;
          verts.push(px, edge ? heightAt(px, pz) - 0.1 : y + prof[j][1], pz);
          const pair = Tn[prof[j][2]];
          colour.setHex(pair[(i * 7 + j * 3) % 5 === 0 ? 1 : 0]);
          cols.push(colour.r, colour.g, colour.b);
        }
        if (i === fine.length - 1) continue;
        for (let j = 0; j < prof.length - 1; j++) {
          const p = i * prof.length + j;
          index.push(p, p + prof.length, p + 1, p + 1, p + prof.length, p + prof.length + 1);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, groundMat);
      mesh.receiveShadow = true;
      group.add(mesh);
      triangles += index.length / 3;
      meshes++;
      if (kind === 'rail') {
        // a sleeper every 0.7 m and two rails, laid segment by segment along the curve
        for (let i = 0; i < fine.length - 1; i++) {
          const [x, z] = fine[i];
          const [bx, bz] = fine[i + 1];
          const yaw = Math.atan2(bx - x, bz - z);
          const len = Math.hypot(bx - x, bz - z);
          const y = heightAt(x, z) + def.sink + 0.2;
          const y2 = heightAt(bx, bz) + def.sink + 0.2;
          const pitch = -Math.atan2(y2 - y, len);
          K(x).box(2.3, 0.12, 0.26, lit(Tn.sleeper), x, y + 0.05, z, 0, yaw + Math.PI / 2, 0);
          for (const s of [-0.72, 0.72]) K(x).box(0.09, 0.14, len + 0.04, lit(Tn.rail), (x + bx) / 2 + Math.cos(yaw) * s, (y + y2) / 2 + 0.17, (z + bz) / 2 - Math.sin(yaw) * s, pitch, yaw, 0);
        }
      }
    }

    // ---- fields ----
    for (const f of fields) {
      const r = f.rect;
      const alongX = f.along === 'x';
      // rows run along one axis; u is across the rows, v along them
      const rows = (gap, inset, each) => {
        const u0 = (alongX ? r.z0 : r.x0) + inset;
        const u1 = (alongX ? r.z1 : r.x1) - inset;
        const v0 = (alongX ? r.x0 : r.z0) + inset;
        const v1 = (alongX ? r.x1 : r.z1) - inset;
        for (let u = u0; u <= u1; u += gap) each(u, v0, v1);
      };
      const at = (u, v) => (alongX ? [v, u] : [u, v]);
      if (f.kind === 'wheat') {
        const height = f.height ?? 1.15;
        rows(0.36, 1.2, (u, v0, v1) => {
          for (let v = v0; v <= v1; v += 0.32) {
            const [x, z] = at(u + rng.range(-0.07, 0.07), v + rng.range(-0.1, 0.1));
            if (!clearOf(x, z, 0.2)) continue;
            const h = height * rng.range(0.86, 1.08);
            const y = heightAt(x, z);
            // a stalk and a heavier, paler ear on top of it, both leaning a little with the last wind
            stalk(0.08, h, 0.08, Tn.wheat[0], x, y + h / 2, z, 0.08, 0, rng.range(-0.14, 0.02), [x, y, z], h);
            stalk(0.13, 0.26, 0.13, Tn.wheat[1], x - 0.03, y + h + 0.05, z + 0.04, 0.3, rng() * 3, 0, [x, y, z], h);
          }
        });
      }
      if (f.kind === 'stubble') {
        rows(0.42, 1.2, (u, v0, v1) => {
          for (let v = v0; v <= v1; v += 0.5) {
            const [x, z] = at(u, v + rng.range(-0.15, 0.15));
            if (rng() > 0.8 || !clearOf(x, z, 0.2)) continue;
            Ks(x).box(0.07, 0.14, 0.16, lit(Tn.stub), x, heightAt(x, z) + 0.06, z, 0, alongX ? 1.57 : 0, 0);
          }
        });
        // a few stooks left standing: sheaves propped together
        for (let i = 0; i < 7; i++) {
          const x = rng.range(r.x0 + 3, r.x1 - 3);
          const z = rng.range(r.z0 + 3, r.z1 - 3);
          if (!clearOf(x, z, 1)) continue;
          const y = heightAt(x, z);
          for (let a = 0; a < 5; a++) K(x).box(0.3, 1.1, 0.3, lit(Tn.wheat[a % 2]), x + Math.cos(a * 1.26) * 0.3, y + 0.5, z + Math.sin(a * 1.26) * 0.3, Math.sin(a * 1.26) * 0.3, 0, -Math.cos(a * 1.26) * 0.3);
        }
      }
      if (f.kind === 'plough') {
        // real ridges: a low three-sided prism for every slice of furrow, laid along the row and following the ground
        rows(0.62, 1.2, (u, v0, v1) => {
          for (let v = v0; v < v1; v += 2.4) {
            const len = Math.min(2.4, v1 - v);
            const [x, z] = at(u, v + len / 2);
            if (!clearOf(x, z, 0.6)) continue;
            const [xa, za] = at(u, v);
            const [xb, zb] = at(u, v + len);
            const ya = heightAt(xa, za);
            const yb = heightAt(xb, zb);
            const geo = new THREE.CylinderGeometry(0.25, 0.25, len + 0.06, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 6);
            Ks(x).geo(geo, lit(Tn.earth[rng() > 0.5 ? 0 : 1]), x, (ya + yb) / 2 - 0.03, z, -Math.atan2(yb - ya, len), alongX ? Math.PI / 2 : 0, 0);
          }
        });
      }
      if (f.kind === 'roots') {
        rows(0.8, 1.3, (u, v0, v1) => {
          for (let v = v0; v <= v1; v += 0.55) {
            const [x, z] = at(u, v + rng.range(-0.1, 0.1));
            if (!clearOf(x, z, 0.3)) continue;
            const s = rng.range(0.24, 0.4);
            Ks(x).box(s, s * 0.8, s, lit(Tn.root[rng() > 0.35 ? 0 : 1]), x, heightAt(x, z) + s * 0.3, z, rng() * 0.6, rng() * 3, rng() * 0.6);
          }
        });
      }
      if (f.kind === 'orchard') {
        const gap = f.gap ?? 6.5;
        for (let x = r.x0 + 3.5; x < r.x1 - 2.5; x += gap) for (let z = r.z0 + 3.5; z < r.z1 - 2.5; z += gap) {
          const tx = x + rng.range(-0.5, 0.5);
          const tz = z + rng.range(-0.5, 0.5);
          if (!clearOf(tx, tz, 1.2)) continue;
          L.tree(tx, tz, rng.range(3.6, 4.6), { lumps: 6, fat: 1.25, spread: 1.7 });
          // windfalls in the grass under each tree
          for (let a = 0; a < 5; a++) {
            const fx = tx + rng.range(-1.6, 1.6);
            const fz = tz + rng.range(-1.6, 1.6);
            K(fx).box(0.14, 0.14, 0.14, lit(Tn.fruit), fx, heightAt(fx, fz) + 0.06, fz);
          }
        }
      }
      if (f.kind === 'plots') {
        // raised beds across the plot, each planted with something different; bean rows on poles; a water butt
        let n = 0;
        rows(2.6, 1.4, (u, v0, v1) => {
          const len = v1 - v0;
          const [x, z] = at(u, (v0 + v1) / 2);
          const y = heightAt(x, z);
          K(x).box(alongX ? len : 1.7, 0.22, alongX ? 1.7 : len, lit(Tn.furrow[0]), x, y + 0.08, z);
          const kind = n++ % 3;
          for (let v = v0 + 0.4; v < v1 - 0.2; v += kind === 2 ? 0.9 : 0.5) {
            for (const du of kind === 2 ? [0] : [-0.45, 0.45]) {
              const [px, pz] = at(u + du, v);
              const py = heightAt(px, pz) + 0.2;
              if (kind === 2) {
                for (const lean of [-0.22, 0.22]) K(px).box(0.05, 1.9, 0.05, lit(Tn.wood), px, py + 0.9, pz, alongX ? lean : 0, 0, alongX ? 0 : lean);
                K(px).box(0.5, 1.1, 0.5, lit(pick(Tn.leaf)), px, py + 0.75, pz, 0, rng() * 3, 0);
              } else {
                const s = rng.range(0.22, 0.36);
                K(px).box(s, s, s, lit(kind ? Tn.root[1] : Tn.root[0]), px, py + s * 0.4, pz, rng() * 0.5, rng() * 3, 0);
              }
            }
          }
        });
        const bx = r.x0 + 1.2;
        const bz = r.z0 + 1.2;
        K(bx).cyl(0.42, 0.42, 1.0, 8, lit(Tn.wood), bx, heightAt(bx, bz) + 0.5, bz);
      }
    }

    // ---- boundaries ----
    for (const b of bounds) {
      const line = b.line;
      for (let i = 0; i < line.length - 1; i++) {
        const at = i / (line.length - 1);
        const [x, z] = line[i];
        const [bx, bz] = line[i + 1];
        const yaw = Math.atan2(bx - x, bz - z);
        const y = heightAt(x, z);
        const open = inGap(b, at);
        if (b.kind === 'hedgebank' && !open) {
          for (let k = 0; k < 4; k++) {
            const r = rng.range(0.42, 0.72);
            K(x).geo(leaf(r), lit(Tn.snow && k === 3 ? Tn.snow : pick(Tn.leaf)), x + rng.range(-0.5, 0.5), y + 0.25 + rng.range(0, 1.25), z + rng.range(-0.5, 0.5), rng() * 3, rng() * 3, 0);
          }
          if (b.trees && i % 9 === 4 && !inGap(b, at, 2)) L.tree(x, z, rng.range(5, 7.5), { lumps: 7 });
        }
        if (b.kind === 'wall' && !open) {
          for (let row = 0; row < 3; row++) K(x).box(0.6, 0.36, rng.range(0.85, 1.02), lit(pick(Tn.stone)), x + rng.range(-0.04, 0.04), y + 0.18 + row * 0.36, z, 0, yaw, 0);
          if (rng() > 0.45) K(x).box(0.5, rng.range(0.12, 0.22), 0.6, lit(pick(Tn.stone)), x, y + 1.22, z, 0, yaw + rng.range(-0.2, 0.2), rng.range(-0.08, 0.08));
          if (rng() > 0.7) {
            const s = rng.range(0.16, 0.34);
            K(x).box(s * 1.4, s * 0.8, s, lit(pick(Tn.stone)), x + rng.range(0.5, 1.1) * (rng() > 0.5 ? 1 : -1), y + s * 0.3, z, rng() * 0.4, rng() * 3, 0);
          }
        }
        if (b.kind === 'wire' && !open && i % 3 === 0) {
          K(x).box(0.13, 1.25, 0.13, lit(Tn.wood), x, y + 0.55, z, rng.range(-0.08, 0.08), 0, rng.range(-0.08, 0.08));
          const j = Math.min(line.length - 1, i + 3);
          const [cx, cz] = line[j];
          const len = Math.hypot(cx - x, cz - z);
          const yaw3 = Math.atan2(cx - x, cz - z);
          const y3 = heightAt(cx, cz);
          if (len > 0.5) for (const dy of [0.5, 0.95]) K(x).box(0.035, 0.035, len, lit(Tn.stone[0]), (x + cx) / 2, (y + y3) / 2 + dy, (z + cz) / 2, -Math.atan2(y3 - y, len), yaw3, 0);
        }
      }
      // gates: two stout posts, and a five-bar gate standing half open
      for (const g of b.gaps) {
        const i = Math.round(g.at * (line.length - 1));
        const [x, z] = line[i];
        const a = line[Math.max(0, i - 1)];
        const c = line[Math.min(line.length - 1, i + 1)];
        const yaw = Math.atan2(c[0] - a[0], c[1] - a[1]);
        const y = heightAt(x, z);
        const half = g.width / 2;
        for (const s of [-1, 1]) K(x).box(0.24, 1.6, 0.24, lit(Tn.wood), x + Math.sin(yaw) * half * s, y + 0.75, z + Math.cos(yaw) * half * s);
        if (!g.gate) continue;
        const swing = yaw + 1.0;
        const hx = x + Math.sin(yaw) * half;
        const hz = z + Math.cos(yaw) * half;
        const len = g.width - 0.3;
        for (const dy of [0.3, 0.55, 0.8, 1.05, 1.3]) K(x).box(0.07, 0.09, len, lit(Tn.wood), hx - (Math.sin(swing) * len) / 2, y + dy, hz - (Math.cos(swing) * len) / 2, 0, swing, 0);
        K(x).box(0.07, 0.09, len * 1.05, lit(Tn.wood), hx - (Math.sin(swing) * len) / 2, y + 0.8, hz - (Math.cos(swing) * len) / 2, 0.36, swing, 0);
      }
    }

    // ---- water: ponds and the bottoms of ditches. Emitters of their own, so a time-of-day controller can recolour them ----
    L.water = G(Tn.water, 0.9).clone();
    L.glint = G(Tn.glint, 0.95).clone();
    // a drain is narrow, shaded water: darker than a pond, so it never reads as a bright ribbon
    L.stream = G(Tn.water, 0.55).clone();
    const W = batcher(group, { cast: false, receive: false });
    for (const w of L.wet) {
      if (w.kind === 'pond') {
        w.y = heightAt(w.x, w.z) + w.depth * 0.45;
        W.geo(new THREE.CylinderGeometry(1.15, 1.15, 0.04, 14).scale(w.rx, 1, w.rz), L.water, w.x, w.y, w.z);
        for (let i = 0; i < 4 + Math.round(w.rx); i++) W.box(rng.range(0.6, 1.8), 0.03, 0.12, L.glint, w.x + rng.range(-0.6, 0.6) * w.rx, w.y + 0.03, w.z + rng.range(-0.6, 0.6) * w.rz);
      } else {
        for (let i = 0; i < w.line.length - 1; i++) {
          const [x, z] = w.line[i];
          const [bx, bz] = w.line[i + 1];
          const len = Math.hypot(bx - x, bz - z);
          const y = heightAt(x, z) + w.depth * 0.2;
          W.box(w.width, 0.04, len + 0.1, L.stream, (x + bx) / 2, y, (z + bz) / 2, 0, Math.atan2(bx - x, bz - z), 0);
          if (i % 9 === 1) W.box(0.07, 0.03, rng.range(0.4, 0.9), L.glint, (x + bx) / 2, y + 0.03, (z + bz) / 2, 0, Math.atan2(bx - x, bz - z), 0);
        }
      }
    }
    for (const m of W.flush()) {
      triangles += m.geometry.index.count / 3;
      meshes++;
    }

    // ---- rule-based dressing (landscape-dress.js) ----
    L.runDressing();

    // ---- scatter ----
    if (scatterOpts) {
      const area = (B.x1 - B.x0 + 16) * (B.z1 - B.z0 + 16);
      const count = Math.round((area / 5) * scatterOpts.density);
      for (let i = 0; i < count; i++) {
        const x = rng.range(B.x0 - 8, B.x1 + 8);
        const z = rng.range(B.z0 - 8, B.z1 + 8);
        const s = sample(x, z);
        const tone = TONES[s.tone];
        const y = s.y;
        const roll = rng();
        if (tone === 'grass' || tone === 'lush' || tone === 'dry') {
          if (L.cropAt(x, z)) continue;
          if (roll < 0.62) {
            // (scatter({ tufts: false }) leaves these thin same-coloured tufts out: a scene that dresses its own grass
            // with L.dress wants clumps that contrast with the ground instead)
            if (scatterOpts.tufts === false) continue;
            const col = lit(Tn.snow ? Tn.wheat[0] : Tn[tone][rng() > 0.5 ? 0 : 1]);
            for (let b = 0; b < 3; b++) {
              const h = rng.range(0.18, tone === 'lush' ? 0.6 : 0.42);
              Ks(x).box(0.07, h, 0.07, col, x + rng.range(-0.14, 0.14), y + h / 2 - 0.03, z + rng.range(-0.14, 0.14), rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3));
            }
          } else if (roll < 0.74 && !Tn.snow) {
            // a flower or a seed head: a stem with a pale or bright dot on it
            const h = rng.range(0.3, 0.6);
            Ks(x).box(0.04, h, 0.04, lit(Tn.leaf[1]), x, y + h / 2, z);
            Ks(x).box(0.13, 0.13, 0.13, lit(pick(Tn.flower)), x, y + h + 0.04, z);
          } else if (roll < 0.8) {
            const st = rng.range(0.14, 0.34);
            Ks(x).box(st * 1.3, st * 0.7, st, lit(pick(Tn.stone)), x, y + st * 0.2, z, rng.range(-0.3, 0.3), rng() * 3, 0);
          }
        } else if (tone === 'mud' || tone === 'earth' || tone === 'rut' || tone === 'stubble') {
          if (roll < 0.1) {
            const st = rng.range(0.1, 0.26);
            Ks(x).box(st * 1.3, st * 0.7, st, lit(pick(Tn.stone)), x, y + st * 0.2, z, rng.range(-0.3, 0.3), rng() * 3, 0);
          }
        } else if (tone === 'floor' && roll < 0.3) {
          Ks(x).box(rng.range(0.6, 1.8), 0.09, 0.1, lit(Tn.bark), x, y + 0.05, z, 0, rng() * 3, rng.range(-0.15, 0.15));
        } else if (tone === 'wet' && roll < 0.5) {
          // rush and reed at the water's edge
          for (let b = 0; b < 3; b++) {
            const h = rng.range(0.6, 1.3);
            Ks(x).box(0.06, h, 0.06, lit(pick(Tn.leaf)), x + rng.range(-0.2, 0.2), y + h / 2, z + rng.range(-0.2, 0.2), rng.range(-0.2, 0.2), 0, rng.range(-0.2, 0.2));
          }
        }
      }
    }

    // ---- forest: closes every side. Scrub at the edge of the sandbox, taller the further out, then solid canopy ----
    // Height is kept under (distance out) / 1.9, so from any rotation the trees on the camera's side never hide a man
    // standing at the very edge of the sandbox, while the trees on the far side still fill the frame to its top.
    if (forest) {
      const step = 2.6;
      for (let x = ext.x0 + 1; x < ext.x1; x += step) for (let z = ext.z0 + 1; z < ext.z1; z += step) {
        const out = Math.max(B.x0 - x, x - B.x1, B.z0 - z, z - B.z1);
        if (out < 2.6) continue;
        const tx = x + rng.range(-1.1, 1.1);
        const tz = z + rng.range(-1.1, 1.1);
        // paths and the railway run on out through the trees: leave their way clear
        if (!clearOf(tx, tz, 0.8)) continue;
        // cap: the tallest anything may stand here, crown included
        const cap = Math.min(10.5, out / 1.9);
        if (out < 5.5) {
          // the edge: bramble and thorn scrub, knee high at first
          const y = heightAt(tx, tz);
          const r = Math.min(rng.range(0.6, 1.0), cap * 0.6);
          K(tx).geo(leaf(r), lit(pick(Tn.leaf)), tx, y + r * 0.55, tz, rng() * 3, rng() * 3, 0);
        } else if (out < 15) {
          // a tree's crown stands about 1.4 times its nominal height
          L.tree(tx, tz, (cap / 1.4) * rng.range(0.85, 1.0), { lumps: 4, fat: 1.2, solid: false });
        } else {
          // deep forest: nobody goes here, so it is only crowns, overlapping, in three tones so it does not go flat
          const y = heightAt(tx, tz);
          const r = Math.min(rng.range(2.2, 3.0), cap * 0.36);
          K(tx).geo(leaf(r), lit(pick(Tn.leaf)), tx, y + cap * rng.range(0.5, 0.64), tz, 0, rng() * 3, 0);
        }
      }
    }

    for (const slab of [...slabs, ...soft, ...cropSlabs]) for (const m of slab.flush()) {
      triangles += m.geometry.index.count / 3;
      meshes++;
    }
    L.stats = { meshes, triangles: Math.round(triangles) };
    return L;
  };
  return L;
}
