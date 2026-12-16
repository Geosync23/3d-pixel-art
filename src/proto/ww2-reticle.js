// The line of fire and the reticle for the WWII combat module.
//
// The rule it teaches is Dropship's: the line of fire runs from the soldier THROUGH the finger and on past it, and the rifle
// is laid on the part of a hostile near that line that he can actually see. So the place to touch is the ground beyond the
// man, where the thumb does not cover him.
//
// It is drawn as things of this world, not as a laser:
//   the trace    dashes of chalk on the ground, from his feet through the finger and beyond. It does not move or pulse.
//   the stake    a thin upright from the trace to the point of aim, when that point is off the ground (a man's chest)
//   the reticle  an aperture sight: a ring with a front-sight post and two ears, chalk white with a dark edge so it reads
//                on snow as well as on mud. It faces the camera and is drawn over whatever is in front of it.
//   the arrows   three chevrons on the trace beyond a hostile, shown while the finger is on him or short of him: "go further"
//
// States (the ring is built from eight arcs, so every state is a stepped on / off, never a fade):
//   clear     full ring, post and ears
//   blocked   every other arc and a bar across it: no clear shot from this cover, or pinned
//   far       a thinner, dimmer ring: beyond the weapon's effective range
//   reload    the arcs fill one at a time, clockwise from the top, as the reload goes in
import * as THREE from 'three';

const ARCS = 8;
const DASHES = 56;

/**
 * opts: scene, P (the palette ramps: mud, sky), groundY(x, z).
 * Returns { update(o), group }. See update for the fields of o.
 */
export function createReticle({ scene, P, groundY }) {
  // chalk, a dimmer chalk, and the dark edge. Unlit, and the sight itself ignores depth so cover never hides it.
  const flat = (hex, k, over) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), depthTest: !over, depthWrite: !over });
  // (the chalk is the ramp colour itself, not brightened, so the palette snap leaves it alone in every look)
  const CHALK = flat(P.mud[7], 1.0, true);
  const DIM = flat(P.mud[5], 1.0, true);
  const EDGE = flat(P.mud[0], 1.0, true);
  const CHALK_G = flat(P.mud[7], 1.0, false);
  const EDGE_G = flat(P.mud[0], 1.0, false);

  // ---- the sight ----
  const sight = new THREE.Group();
  sight.renderOrder = 20;
  scene.add(sight);
  const piece = (geo, mat, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.z = z;
    m.renderOrder = z < 0 ? 19 : 20;
    m.frustumCulled = false;
    sight.add(m);
    return m;
  };
  const arc = (inner, outer, i, pad = 0) => new THREE.RingGeometry(inner, outer, 5, 1, Math.PI / 2 - ((i + 1) * Math.PI * 2) / ARCS - pad, (Math.PI * 2) / ARCS + pad * 2);
  const ring = [];
  const ringThin = [];
  const ringEdge = [];
  for (let i = 0; i < ARCS; i++) {
    ringEdge.push(piece(arc(0.36, 0.64, i, 0.02), EDGE, -0.02));
    ring.push(piece(arc(0.43, 0.56, i), CHALK));
    ringThin.push(piece(arc(0.47, 0.54, i), DIM));
  }
  // front-sight post, up from the bottom of the ring to just under its centre, and the two ears either side
  const postEdge = piece(new THREE.PlaneGeometry(0.2, 0.5), EDGE, -0.02);
  postEdge.position.y = -0.27;
  const post = piece(new THREE.PlaneGeometry(0.09, 0.42), CHALK);
  post.position.y = -0.27;
  const ears = [];
  for (const s of [-1, 1]) {
    const e = piece(new THREE.PlaneGeometry(0.2, 0.07), CHALK);
    e.position.x = s * 0.3;
    ears.push(e);
  }
  // the bar that strikes it through when there is no shot
  const barEdge = piece(new THREE.PlaneGeometry(1.5, 0.24), EDGE, -0.01);
  const bar = piece(new THREE.PlaneGeometry(1.4, 0.12), CHALK, 0.01);
  barEdge.rotation.z = bar.rotation.z = -0.5;
  // when the sight is lifted clear of a thumb: a tether down to the true point, and a pip on it
  const tether = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), CHALK);
  const pip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), CHALK);
  for (const m of [tether, pip]) {
    m.renderOrder = 20;
    m.frustumCulled = false;
    scene.add(m);
  }

  // ---- the trace on the ground: dashes, each with a dark underlay so it shows on snow ----
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.05, 0.6), CHALK_G, DASHES);
  const dashEdge = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.04, 0.76), EDGE_G, DASHES);
  for (const m of [dash, dashEdge]) {
    m.frustumCulled = false;
    m.castShadow = false;
    scene.add(m);
  }
  // the stake from the trace up to the point of aim
  const stake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), CHALK_G);
  stake.frustumCulled = false;
  scene.add(stake);
  // "go further": three chevrons, each two short bars
  const chevrons = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const under = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.6), EDGE_G);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.5), CHALK_G);
      for (const m of [under, top]) {
        m.position.set(s * 0.17, m === top ? 0.02 : 0, -0.1);
        m.rotation.y = s * -0.7;
        g.add(m);
      }
    }
    scene.add(g);
    chevrons.push(g);
  }

  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const V = new THREE.Vector3();
  const ONE = new THREE.Vector3(1, 1, 1);
  const UPV = new THREE.Vector3(0, 1, 0);
  const camUp = new THREE.Vector3();
  const hideAll = () => {
    sight.visible = false;
    dash.visible = dashEdge.visible = stake.visible = tether.visible = pip.visible = false;
    for (const c of chevrons) c.visible = false;
  };
  hideAll();

  /**
   * o: {
   *   show      draw anything at all
   *   camera    the scene camera (the sight faces it)
   *   from      { x, z } where he stands
   *   finger    { x, z } the ground point under the finger, or null (a scripted shot)
   *   aim       Vector3: the solved point of aim (the visible part of the hostile, or where the round lands)
   *   hasTarget a hostile is on the line
   *   status    'clear' | 'blocked' | 'far' | 'reload'
   *   fill      0..1, how far the reload has got (status 'reload')
   *   size      1 = normal; grows with the weapon's spread
   *   past      the finger is on the hostile or short of him: show the "go further" arrows
   *   raise     metres to lift the sight along the camera's up axis, to get it out from under a thumb (0 = on the point)
   *   t         clock, for the stepped blink of the arrows
   * }
   */
  const update = (o) => {
    if (!o.show) {
      hideAll();
      return;
    }
    // ---- the trace: from 1.2 m in front of him, through the finger, and on ----
    const fx = (o.finger ? o.finger.x : o.aim.x) - o.from.x;
    const fz = (o.finger ? o.finger.z : o.aim.z) - o.from.z;
    const fl = Math.hypot(fx, fz) || 1;
    const dx = fx / fl;
    const dz = fz / fl;
    const alongAim = (o.aim.x - o.from.x) * dx + (o.aim.z - o.from.z) * dz;
    // beyond whichever is further, the finger or the point of aim; further still when the arrows are shown
    const end = Math.max(fl, alongAim) + (o.past ? 3.6 : 0.7);
    const yaw = Math.atan2(dx, dz);
    Q.setFromAxisAngle(UPV, yaw);
    let n = 0;
    for (let d = 1.2; d < end && n < DASHES; d += 1.0) {
      const x = o.from.x + dx * d;
      const z = o.from.z + dz * d;
      const y = groundY(x, z);
      V.set(x, y + 0.08, z);
      M.compose(V, Q, ONE);
      dash.setMatrixAt(n, M);
      V.y = y + 0.05;
      M.compose(V, Q, ONE);
      dashEdge.setMatrixAt(n, M);
      n++;
    }
    dash.count = dashEdge.count = n;
    dash.instanceMatrix.needsUpdate = dashEdge.instanceMatrix.needsUpdate = true;
    dash.visible = dashEdge.visible = n > 0;

    // ---- the stake: from the ground under the point of aim up to it ----
    const gy = groundY(o.aim.x, o.aim.z);
    const tall = o.aim.y - gy;
    stake.visible = tall > 0.35;
    if (stake.visible) {
      stake.position.set(o.aim.x, gy + tall / 2, o.aim.z);
      stake.scale.y = tall;
    }

    // ---- the arrows beyond the hostile ----
    chevrons.forEach((c, i) => {
      // they light one after another, in steps, and all go out together
      const step = Math.floor(o.t * 5) % 5;
      c.visible = !!o.past && step > i;
      if (!c.visible) return;
      const d = alongAim + 1.3 + i * 0.85;
      const x = o.from.x + dx * d;
      const z = o.from.z + dz * d;
      c.position.set(x, groundY(x, z) + 0.1, z);
      c.rotation.y = yaw;
    });

    // ---- the sight ----
    sight.visible = true;
    sight.quaternion.copy(o.camera.quaternion);
    camUp.set(0, 1, 0).applyQuaternion(o.camera.quaternion);
    const raise = o.raise || 0;
    sight.position.copy(o.aim).addScaledVector(camUp, raise);
    // 1.25: the ring is about 1.3 m across, which is 30 big pixels at 480 lines and 14 at 230
    const scale = 1.25 * (o.size || 1);
    sight.scale.setScalar(scale);
    tether.visible = pip.visible = raise > 0;
    if (raise > 0) {
      pip.position.copy(o.aim);
      pip.quaternion.copy(o.camera.quaternion);
      const gap = Math.max(0.1, raise - 0.6 * scale);
      tether.position.copy(o.aim).addScaledVector(camUp, gap / 2);
      tether.quaternion.copy(o.camera.quaternion);
      tether.scale.y = gap;
    }
    const st = o.status || 'clear';
    const filled = st === 'reload' ? Math.floor(THREE.MathUtils.clamp(o.fill || 0, 0, 1) * ARCS) : ARCS;
    for (let i = 0; i < ARCS; i++) {
      const on = st === 'blocked' ? i % 2 === 0 : i < filled;
      ring[i].visible = on && st !== 'far';
      ringThin[i].visible = st === 'far' || (st === 'reload' && !on);
      ringEdge[i].visible = st !== 'blocked' || on;
    }
    post.visible = postEdge.visible = st === 'clear' || st === 'far';
    post.material = st === 'far' ? DIM : CHALK;
    for (const e of ears) e.visible = st === 'clear';
    bar.visible = barEdge.visible = st === 'blocked';
  };
  return { update, group: sight };
}
