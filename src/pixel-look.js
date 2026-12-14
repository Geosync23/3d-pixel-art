// PIXEL LOOK — a real 3D scene presented as pixel art.
// Pipeline: (1) render the scene at ~200 lines tall with outlines drawn from depth and surface-normal edges,
// (2) convert to display colour, (3) ordered-dither and snap every pixel to a fixed palette.
// Depends only on three.js. See ../README.md for the art rules that make it work.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPixelatedPass } from 'three/examples/jsm/postprocessing/RenderPixelatedPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export const PALETTES = {
  // rainy industrial night: navy ramp, teal ramp, a magenta accent ramp, warm lamp ramp, three neutrals
  nightDock: [0x0b0f1a, 0x141b2d, 0x1f2a44, 0x2c3e5e, 0x3f5c7a, 0x5f86a0, 0x9fc4c9, 0xe6f0e4, 0x16343a, 0x1f5a5e, 0x2f8f86, 0x6fd0b0, 0x3a1f3f, 0x6a2c5a, 0xb0407a, 0xff6fa8, 0x4a2418, 0x8a3f22, 0xc96a2c, 0xf0a23c, 0xffd978, 0x2a2a30, 0x55565e, 0x8a8c92],
  // rain city: the subdued default of the demo. Neutral blue-grey ramp for concrete and asphalt, steel blue, brick and skin tones,
  // and the neon ramps (cyan, pink, amber) kept but pulled back a step so they read as light on real materials.
  rainCity: [0x08090d, 0x12141a, 0x1d2029, 0x2a2e39, 0x3b404d, 0x525866, 0x727988, 0x9aa1ad, 0xcfd5dc, 0x16202e, 0x223246, 0x34506a, 0x0f2a30, 0x1b5a60, 0x2e9a9c, 0x7fe0d4, 0x2c1630, 0x5c2552, 0xa83a7c, 0xf065a8, 0x2a1a14, 0x4f2e20, 0x7e4a2c, 0xb8682e, 0xe89a40, 0xf7d58c, 0xb07a58, 0xd6a07c, 0x1c3a2a, 0x2c7a44, 0x6a2020, 0xc83838],
  // midnight: halfway between rainCity and neonCity. The grey ramp carries a blue-violet cast and the neon ramps sit between the two.
  midnight: [0x08080e, 0x11131d, 0x1c1e2e, 0x282c42, 0x3b405a, 0x565e7b, 0x737d99, 0x949fb9, 0xd7dfe9, 0x18213a, 0x263556, 0x3a5480, 0x0f2a32, 0x185a63, 0x27a0a2, 0x77e9da, 0x2b1434, 0x5b225c, 0xac3283, 0xf85aac, 0x321a12, 0x55301f, 0x844223, 0xc96624, 0xf4a03d, 0xfbdb8b, 0xb07a58, 0xd6a07c, 0x1c3a2a, 0x2e823f, 0x6a2020, 0xd43434],
  // neon city: indigo ramp, cyan ramp, hot pink ramp, amber ramp, plus one green and one red for signage
  neonCity: [0x07070f, 0x10111f, 0x1a1c33, 0x262a4a, 0x3a3f66, 0x5a6490, 0x8e9cc4, 0xdfe8f5, 0x0f2a33, 0x145a66, 0x1fa3a8, 0x6ff2e0, 0x2a1238, 0x5a1f66, 0xb02a8a, 0xff4fb0, 0xff9ad8, 0x3a1a10, 0x8a3a1a, 0xd9641a, 0xffa53a, 0xffe08a, 0x2f8a3a, 0xe03030],
};
const MAX = 32;
const QUANT = { uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uPix: { value: 4 }, uPal: { value: [] }, uCount: { value: 0 }, uDither: { value: 0.055 }, uSat: { value: 1.15 }, uCon: { value: 1.12 }, uLift: { value: 0.02 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uPix, uDither, uSat, uCon, uLift; uniform int uCount; uniform vec3 uPal[${MAX}]; varying vec2 vUv;
    float bayer(vec2 p){ int i = int(mod(p.x, 4.0)) + int(mod(p.y, 4.0)) * 4; float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.; float v = 0.; for (int k = 0; k < 16; k++) if (k == i) v = m[k]; return v / 16.0 - 0.47; }
    void main(){
      vec2 cell = floor(vUv * uRes / uPix); vec3 c = texture2D(tDiffuse, (cell + 0.5) * uPix / uRes).rgb;      // one sample per big pixel
      c = (c - 0.5) * uCon + 0.5 + uLift; float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, uSat);     // pre-grade
      c += bayer(cell) * uDither;                                                                                 // ordered dither, on the big-pixel grid
      float best = 1e9; vec3 o = c; for (int i = 0; i < ${MAX}; i++) { if (i >= uCount) break; vec3 d = c - uPal[i]; float e = dot(d * vec3(0.9, 1.2, 0.8), d); if (e < best) { best = e; o = uPal[i]; } }
      gl_FragColor = vec4(o, 1.0);
    }` };

/**
 * Wrap a scene + camera in the pixel look.
 * opts: lines (vertical resolution of the art, default 210), palette (array of hex, max 32), normalEdge / depthEdge (outline strength 0..1),
 *       dither (0..0.15), saturation, contrast, lift.
 * Returns { composer, render(), resize(width, height, pixelRatio), setPalette(hexArray), setLines(n), uniforms }.
 */
export function createPixelLook(renderer, scene, camera, opts = {}) {
  const o = { lines: 210, palette: PALETTES.nightDock, normalEdge: 0.25, depthEdge: 0.5, dither: 0.055, saturation: 1.15, contrast: 1.12, lift: 0.02, ...opts };
  const composer = new EffectComposer(renderer), px = new RenderPixelatedPass(4, scene, camera); px.normalEdgeStrength = o.normalEdge; px.depthEdgeStrength = o.depthEdge;
  composer.addPass(px); composer.addPass(new OutputPass()); const q = new ShaderPass(QUANT), u = q.uniforms; composer.addPass(q);
  u.uDither.value = o.dither; u.uSat.value = o.saturation; u.uCon.value = o.contrast; u.uLift.value = o.lift;
  const setPalette = (hexes) => { const cols = hexes.slice(0, MAX).map((h) => { const c = new THREE.Color(h).convertLinearToSRGB(); return new THREE.Vector3(c.r, c.g, c.b); }); u.uCount.value = cols.length; while (cols.length < MAX) cols.push(cols[cols.length - 1]); u.uPal.value = cols; };
  setPalette(o.palette); let lines = o.lines, last = [1, 1, 1];
  const resize = (w, h, pr = 1) => { last = [w, h, pr]; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h); const p = Math.max(2, Math.round(h * pr / lines)); px.setPixelSize(p); u.uPix.value = p; u.uRes.value.set(w * pr, h * pr);
    if (camera.isOrthographicCamera) { const k = (camera.top - camera.bottom) / 2; camera.left = -k * w / h; camera.right = k * w / h; } else camera.aspect = w / h; camera.updateProjectionMatrix(); };
  return { composer, render: () => composer.render(), resize, setPalette, setLines: (n) => { lines = n; resize(...last); }, uniforms: u, pixelPass: px };
}

// ---- helpers that keep assets inside the look ----
export const rampTexture = (steps = [70, 150, 255]) => { const d = new Uint8Array(steps.length * 4); steps.forEach((v, i) => d.set([v, v, v, 255], i * 4)); const t = new THREE.DataTexture(d, steps.length, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
let _ramp;
/** Flat three-band material: the only lit material the look needs. */
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: (_ramp ||= rampTexture()), ...o });
/** Unlit, over-bright colour for anything that emits: neon, lamps, visors, tracers. k > 1 pushes it to the top of its ramp. */
export const glow = (color, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
/** Isometric-style orthographic camera. viewHeight = world units visible top to bottom. */
export function isoCamera(viewHeight, target = new THREE.Vector3(), dir = new THREE.Vector3(-1, 0.85, 1.25)) { const c = new THREE.OrthographicCamera(-1, 1, viewHeight / 2, -viewHeight / 2, 0.1, 300); c.position.copy(target).add(dir.clone().normalize().multiplyScalar(90)); c.lookAt(target); return c; }
/** Visible light cone (lamp, headlight, searchlight): additive, fades along its length. Points along +Z. */
export function beam(len, radius, color, strength = 0.1) {
  const geo = new THREE.ConeGeometry(radius, len, 20, 1, true).translate(0, -len / 2, 0).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, s: { value: strength }, L: { value: len } },
    vertexShader: 'varying float vZ; void main(){ vZ = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; uniform float s, L; varying float vZ; void main(){ float a = 1.0 - clamp(vZ / L, 0.0, 1.0); gl_FragColor = vec4(c * s * a * a, 1.0); }' });
  const me = new THREE.Mesh(geo, m); me.renderOrder = 5; return me;
}
/** Rain as line segments. Returns update(timeSeconds). */
export function rain(scene, { count = 500, area = [34, 14, 26], color = 0x5a6490, speed = [9, 14], slant = 0.12, length = 0.6 } = {}) {
  const pos = new Float32Array(count * 6), seed = []; for (let i = 0; i < count; i++) seed.push([(Math.random() - 0.5) * area[0], Math.random() * area[1], (Math.random() - 0.5) * area[2], speed[0] + Math.random() * (speed[1] - speed[0])]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 })); m.frustumCulled = false; scene.add(m);
  const update = (t) => { for (let i = 0; i < count; i++) { const s = seed[i], y = area[1] - ((t * s[3] + s[1] * 3) % area[1]); pos.set([s[0], y, s[2], s[0] - slant, y - length, s[2]], i * 6); } g.attributes.position.needsUpdate = true; };
  update.mesh = m; return update;
}
