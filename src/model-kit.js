// Shared modelling kit for the look-dev scenes: lathed anatomy, two-bone arm IK so both hands really hold the weapon,
// and small helpers. No game code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const rnd = (a, b) => a + Math.random() * (b - a);
export const rb = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
export const lathe = (pts, seg = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0005), y)), seg);
export const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
export const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
export function canvasTex(size, draw, repeat = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; return t;
}
export const speck = (x, S, n, lo, hi, a, w = 2) => { for (let i = 0; i < n; i++) { const v = (lo + Math.random() * (hi - lo)) | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(Math.random() * S, Math.random() * S, w, w); } };
export const blotch = (x, S, n, col, r0 = 20, r1 = 120) => { for (let i = 0; i < n; i++) { const cx = Math.random() * S, cy = Math.random() * S, r = rnd(r0, r1), g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); } };
export const ramp = (steps) => { const d = new Uint8Array(steps.length * 4); steps.forEach((v, i) => d.set([v, v, v, 255], i * 4)); const t = new THREE.DataTexture(d, steps.length, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
const HULL = { vertexShader: 'uniform float t; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * t, 1.0); }', fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }' };

// a build context: where meshes go, whether they get an ink hull
export function makeCtx(scene, outline) {
  const hull = outline ? new THREE.ShaderMaterial({ ...HULL, uniforms: { t: { value: outline[0] }, c: { value: new THREE.Color(outline[1]) } }, side: THREE.BackSide }) : null;
  const add = (parent, geo, m, x = 0, y = 0, z = 0, plain) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); if (hull && !plain) { const h = new THREE.Mesh(geo, hull); me.add(h); } return me; };
  return { scene, add };
}

const DOWN = new THREE.Vector3(0, -1, 0), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
const STANCE = {
  combat: { tL: -0.42, kL: 0.62, tR: 0.22, kR: 0.5, spine: 0.24 },
  stand: { tL: -0.08, kL: 0.12, tR: 0.1, kR: 0.14, spine: 0.06 },
  kneel: { tL: -1.45, kL: 1.6, tR: 0.3, kR: 1.9, spine: 0.3 },
  run: { tL: -0.95, kL: 0.5, tR: 0.75, kR: 1.5, spine: 0.36 },
  hero: { tL: -0.5, kL: 0.35, tR: 0.42, kR: 0.3, spine: 0.02 },
  reel: { tL: 0.5, kL: 1.0, tR: -0.6, kR: 0.5, spine: -0.5 },
};

// Build a posed human. B = build proportions, M = materials {skin, top, pants, boot, glove}. Returns bones for dressing.
export function human(C, o) {
  const B = { sh: 0.2, chest: 0.185, waist: 0.14, hip: 0.16, limb: 1, head: 1, leg: 1, arm: 1, depth: 0.64, neck: 0.05, ...o.build }, M = o.mats, st = { ...STANCE[o.stance || 'combat'], ...o.pose };
  const UL = 0.45 * B.leg, LL = 0.45 * B.leg, A1 = 0.3 * B.arm, A2 = 0.27 * B.arm, L = B.limb;
  const reach = (t, k) => UL * Math.cos(t) + LL * Math.cos(t + k);
  const root = new THREE.Group(); root.position.set(o.x, o.y || 0, o.z); root.rotation.y = o.yaw || 0; C.scene.add(root);
  const hips = new THREE.Group(); hips.position.y = Math.max(reach(st.tL, st.kL), reach(st.tR, st.kR)) + 0.09; hips.rotation.y = st.twist || 0; root.add(hips);
  C.add(hips, lathe([[0.02, -0.14], [B.hip * 0.8, -0.1], [B.hip, -0.02], [B.hip * 0.97, 0.06], [B.waist * 1.02, 0.12]]), M.pants).scale.z = B.depth + 0.06;
  const spine = new THREE.Group(); spine.position.y = 0.08; spine.rotation.set(st.spine, st.turn || 0, st.side || 0); hips.add(spine);
  C.add(spine, lathe([[B.waist * 0.98, 0], [B.waist, 0.1], [B.chest * 0.96, 0.26], [B.chest, 0.38], [B.chest * 0.93, 0.47], [B.chest * 0.62, 0.535], [B.neck * 1.3, 0.57], [B.neck, 0.6]]), M.top).scale.z = B.depth;
  const neck = new THREE.Group(); neck.position.set(0, 0.58, 0.01); neck.rotation.set(st.neck ?? -st.spine * 0.7, st.look || 0, 0); spine.add(neck);
  C.add(neck, cyl(B.neck, B.neck * 1.1, 0.1, 12), M.skin, 0, 0.03, 0);
  const head = new THREE.Group(); head.position.y = 0.1 + 0.07 * B.head; head.scale.setScalar(B.head); neck.add(head);
  if (!o.noHead) { C.add(head, sph(0.098), M.skin).scale.set(0.9, 1.1, 1.0); C.add(head, rb(0.125, 0.08, 0.13, 0.04), M.skin, 0, -0.065, 0.012); }
  const arm = (sg, target, fk) => {
    const S = new THREE.Vector3(sg * B.sh, 0.5, 0), up = new THREE.Group(); up.position.copy(S); spine.add(up);
    C.add(up, sph(0.066 * L), M.top, 0, -0.01, 0); C.add(up, lathe([[0.058 * L, 0.01], [0.062 * L, -0.05], [0.052 * L, -A1 * 0.55], [0.043 * L, -A1]], 12), M.top);
    const fo = new THREE.Group(); fo.position.y = -A1; up.add(fo);
    C.add(fo, sph(0.044 * L), o.sleeves === false ? M.skin : M.top); C.add(fo, lathe([[0.043 * L, 0], [0.047 * L, -0.06], [0.036 * L, -A2 * 0.8], [0.031 * L, -A2]], 12), o.sleeves === false ? M.skin : M.top);
    const hand = new THREE.Group(); hand.position.y = -A2; fo.add(hand); C.add(hand, rb(0.072 * L, 0.095 * L, 0.04 * L, 0.014), M.glove || M.skin, 0, -0.045 * L, 0); C.add(hand, rb(0.03 * L, 0.05 * L, 0.03 * L, 0.01), M.glove || M.skin, -sg * 0.04 * L, -0.03 * L, 0.012);
    if (target) { // analytic two-bone IK in spine space
      const T = new THREE.Vector3(...target), dir = T.clone().sub(S), d = THREE.MathUtils.clamp(dir.length(), Math.abs(A1 - A2) + 0.01, A1 + A2 - 0.004); dir.normalize();
      const pole = new THREE.Vector3(sg * 0.55, -1, -0.35), perp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
      const ca = (A1 * A1 + d * d - A2 * A2) / (2 * A1 * d), E = S.clone().add(dir.clone().multiplyScalar(A1 * ca)).add(perp.multiplyScalar(A1 * Math.sqrt(Math.max(0, 1 - ca * ca))));
      const Tc = S.clone().add(dir.multiplyScalar(d));
      up.quaternion.setFromUnitVectors(DOWN, _v.copy(E).sub(S).normalize()); _q.copy(up.quaternion).invert();
      fo.quaternion.setFromUnitVectors(DOWN, _v.copy(Tc).sub(E).normalize().applyQuaternion(_q));
    } else { up.rotation.set(fk[0], 0, fk[2] ?? sg * -0.12); fo.rotation.x = fk[1]; }
    return { up, fo, hand };
  };
  const leg = (sg, t, k) => {
    const th = new THREE.Group(); th.position.set(sg * B.hip * 0.6, -0.07, 0); th.rotation.set(t, 0, sg * (st.splay || 0.04)); hips.add(th);
    C.add(th, lathe([[0.086 * L, 0.02], [0.09 * L, -0.05], [0.074 * L, -UL * 0.65], [0.058 * L, -UL]], 14), M.pants);
    const sh = new THREE.Group(); sh.position.y = -UL; sh.rotation.x = k; th.add(sh); C.add(sh, sph(0.058 * L), M.pants);
    C.add(sh, lathe([[0.056 * L, 0], [0.063 * L, -LL * 0.28], [0.047 * L, -LL * 0.75], [0.042 * L, -LL]], 14), M.pants);
    const ft = new THREE.Group(); ft.position.y = -LL; ft.rotation.x = -(t + k) * (o.flatFeet === false ? 0 : 1); sh.add(ft);
    C.add(ft, lathe([[0.05 * L, 0.16], [0.052 * L, 0.02], [0.05 * L, -0.02]], 12), M.boot); C.add(ft, rb(0.1 * L, 0.085, 0.27 * L, 0.035), M.boot, 0, -0.045, 0.055 * L); C.add(ft, rb(0.104 * L, 0.03, 0.275 * L, 0.012), M.sole || M.boot, 0, -0.078, 0.055 * L);
    return { th, sh, ft };
  };
  const out = { root, hips, spine, neck, head, B, legL: leg(1, st.tL, st.kL), legR: leg(-1, st.tR, st.kR) };
  // weapon mounted in the shoulder pocket; hands are solved onto its grip and fore-end
  if (o.gun) {
    const g = o.gun, gp = new THREE.Group(); gp.position.set(...(o.gunPos || [-0.13, 0.455, 0.1])); gp.rotation.set(o.gunPitch || 0, o.gunYaw ?? 0.06, 0); spine.add(gp); gp.add(g.group);
    spine.updateMatrix(); gp.updateMatrix(); const toSpine = (p) => new THREE.Vector3(...p).applyMatrix4(gp.matrix).toArray();
    out.armR = arm(-1, toSpine(g.grip)); out.armL = arm(1, toSpine(g.fore)); out.gun = g; out.gunMount = gp;
  } else { out.armR = arm(-1, o.handR, o.fkR || [0.15, -0.3]); out.armL = arm(1, o.handL, o.fkL || [0.1, -0.25]); }
  root.updateMatrixWorld(true); return out;
}

// assault rifle, barrel along +z, origin at the butt plate. Returns hold points for the IK.
export function rifle(C, m, o = {}) {
  const g = new THREE.Group(), a = (geo, mat, x, y, z, rx = 0) => { const me = C.add(g, geo, mat, x, y, z); me.rotation.x = rx; return me; };
  a(rb(0.042, 0.11, 0.2, 0.012), m.gun, 0, -0.03, 0.1); a(cyl(0.017, 0.017, 0.2, 10), m.gun, 0, 0.01, 0.15, Math.PI / 2);
  a(rb(0.05, 0.095, 0.2, 0.012), m.gun, 0, -0.03, 0.33); a(rb(0.048, 0.06, 0.25, 0.01), m.gun, 0, 0.035, 0.35);
  a(rb(0.034, 0.1, 0.045, 0.012), m.gun2 || m.gun, 0, -0.115, 0.255, 0.3); a(rb(0.03, 0.17, 0.058, 0.01), m.mag || m.gun, 0, -0.15, 0.37, -0.16);
  a(cyl(0.032, 0.032, 0.32, 8), m.gun2 || m.gun, 0, 0.022, 0.62, Math.PI / 2); a(rb(0.022, 0.012, 0.5, 0.004), m.gun, 0, 0.07, 0.5);
  a(cyl(0.011, 0.011, 0.2, 8), m.gun, 0, 0.022, 0.86, Math.PI / 2); a(rb(0.03, 0.09, 0.034, 0.01), m.gun, 0, -0.06, 0.6);
  if (o.suppressor !== false) a(cyl(0.022, 0.022, 0.2, 12), m.gun, 0, 0.022, 1.0, Math.PI / 2);
  a(rb(0.042, 0.05, 0.085, 0.01), m.gun, 0, 0.105, 0.37); if (m.lens) a(rb(0.03, 0.034, 0.004, 0.001), m.lens, 0, 0.108, 0.414);
  if (o.light !== false) { a(cyl(0.017, 0.017, 0.085, 10), m.gun, 0.05, 0.022, 0.72, Math.PI / 2); if (m.lamp) a(cyl(0.015, 0.015, 0.006, 10), m.lamp, 0.05, 0.022, 0.765, Math.PI / 2); }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.022, o.suppressor === false ? 0.97 : 1.11); g.add(muzzle);
  const lamp = new THREE.Object3D(); lamp.position.set(0.05, 0.022, 0.77); g.add(lamp);
  return { group: g, grip: [0, -0.1, 0.255], fore: [0, -0.075, 0.6], muzzle, lamp };
}
// soft visible light beam (weapon light, searchlight): additive cone that fades along its length and at glancing edges
export function beam(len, radius, color, strength = 0.5) {
  const geo = new THREE.ConeGeometry(radius, len, 28, 1, true).translate(0, -len / 2, 0).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, s: { value: strength }, L: { value: len } },
    vertexShader: 'varying float vZ; varying vec3 vN; varying vec3 vV; void main(){ vZ = position.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; uniform float s, L; varying float vZ; varying vec3 vN; varying vec3 vV; void main(){ float along = 1.0 - clamp(vZ / L, 0.0, 1.0); float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); gl_FragColor = vec4(c * s * along * along * edge, 1.0); }' });
  const me = new THREE.Mesh(geo, m); me.renderOrder = 5; return me;
}
