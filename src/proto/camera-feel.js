// Camera feel: small, short, three-dimensional camera reactions for an orthographic pixel-art scene, and nothing at all
// when nothing is happening. A camera that drifts constantly makes every pixel crawl, so every channel here is a damped
// spring that is snapped to exactly zero once it is small, and the slow channels move only when the game gives them a
// reason to.
//
//   const feel = createCameraFeel({ strength: 0.6 });
//   feel.kick({ right, up, roll, yaw, zoom })   an impulse; values are the PEAK displacement wanted (metres, radians,
//                                               fraction of zoom), signed. Returns to rest on its own in about 0.7 s.
//   feel.kickAlong(camera, worldDir, metres, extra)   the same, pushed along a world direction as the camera sees it
//   feel.setProgress(p)                         0..1, how far the player has got. Only ever increases (one-way orbit).
//   feel.setLead(x, z)                          a world offset the view leans toward (where he is aiming); eased
//   feel.update(dt)                             advance the springs
//   feel.apply(camera, target, offset, zoom)    place the camera: offset is the unshaken camera-minus-target vector
//   feel.still                                  true when every channel is exactly at rest
//   feel.orbitShow({ angle, duration, ... })    one slow show-off orbit round to `angle` and back again (see below)
//
// Why these channels, in an orthographic view:
//   right / up   translate along the camera's own axes: the whole picture slides, as a 2D shake would
//   roll         rotation about the view axis: the horizon tips
//   yaw          a small ORBIT about the target: near things and far things slide against each other (parallax), which is
//                the part a 2D screen shake cannot do
//   zoom         a push-in. Moving an orthographic camera along its view axis changes nothing on screen, so a "forward"
//                impulse is a zoom pulse of a percent or two instead.
import * as THREE from 'three';

// spring: about half a second per swing, a little under critical damping, so there is one visible rebound and no more
const OMEGA = 11.8;
const ZETA = 0.52;
// peak displacement of an impulse v on this spring is about v * PEAK_PER_V
const PEAK_PER_V = 0.55 / OMEGA;
// below these the channel is put to exactly zero: [displacement, velocity]
const REST = { right: [0.004, 0.02], up: [0.004, 0.02], roll: [0.0004, 0.003], yaw: [0.0004, 0.003], zoom: [0.0004, 0.003] };
const CHANNELS = Object.keys(REST);

/**
 * opts: strength 0..1 (default 0.6), orbit { yaw, tilt, zoom } total change from no progress to full progress
 * (radians, radians, fraction; defaults 9 degrees, -2.5 degrees, +3%), orbitRate (how fast the orbit catches up, per
 * second), leadRate.
 */
export function createCameraFeel(opts = {}) {
  const orbitTotal = { yaw: THREE.MathUtils.degToRad(9), tilt: THREE.MathUtils.degToRad(-2.5), zoom: 0.03, ...opts.orbit };
  const feel = {
    strength: opts.strength ?? 0.6,
    // springs: x displacement, v velocity
    x: { right: 0, up: 0, roll: 0, yaw: 0, zoom: 0 },
    v: { right: 0, up: 0, roll: 0, yaw: 0, zoom: 0 },
    // one-way progress and where the orbit has eased to
    progress: 0,
    orbit: 0,
    orbitRate: opts.orbitRate ?? 0.35,
    lead: new THREE.Vector3(),
    leadWant: new THREE.Vector3(),
    // the show orbit: k runs 0 -> 1 -> 0 over its duration
    show: { active: false, t: 0, k: 0, kDrawn: 0, angle: 0, tilt: 0, zoom: 0, duration: 12, stepped: false, cancelFrom: -1, cancelT: 0 },
    leadRate: opts.leadRate ?? 3.5,
    still: true,
  };

  /** An impulse. Each value is the peak displacement wanted on that channel, before `strength` is applied. */
  feel.kick = (k) => {
    for (const c of CHANNELS) if (k[c]) feel.v[c] += (k[c] * feel.strength) / PEAK_PER_V;
  };
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  /** Push the view `metres` along a world direction, as seen by this camera, with optional roll / yaw / zoom on top. */
  feel.kickAlong = (camera, dir, metres, extra = {}) => {
    camera.matrixWorld.extractBasis(right, up, fwd);
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    feel.kick({ right: (right.dot(dir) / len) * metres, up: (up.dot(dir) / len) * metres, ...extra });
  };
  /** How far the player has got, 0..1. Going back does not undo it: the orbit never swings back and forth with him. */
  feel.setProgress = (p) => {
    feel.progress = Math.max(feel.progress, THREE.MathUtils.clamp(p, 0, 1));
  };
  /** Lean the view toward a world offset (where he is aiming while he fires). Pass 0, 0 to let it come back. */
  feel.setLead = (x, z) => {
    feel.leadWant.set(x, 0, z);
  };

  const smoother = (u) => {
    const c = THREE.MathUtils.clamp(u, 0, 1);
    return c * c * c * (c * (c * 6 - 15) + 10);
  };
  /**
   * One cinematic orbit about the target: round to `angle` (radians, signed), hold a beat, and back to exactly where it
   * began. o: { angle, duration (seconds, whole move, default 12), tilt (radians at the far point, default -4 degrees),
   * zoom (fraction closer at the far point, default 0.07), stepped (true: the angle advances in 3 degree steps instead
   * of smoothly, which keeps the pixels still between steps) }.
   * Calling it again while it runs cancels: the view eases back from wherever it is. Not scaled by `strength`: it is
   * something the player asked for. Returns true if an orbit was started, false if one was cancelled.
   */
  feel.orbitShow = (o = {}) => {
    const sh = feel.show;
    if (sh.active) {
      if (sh.cancelFrom < 0) {
        sh.cancelFrom = sh.k;
        sh.cancelT = 0;
      }
      return false;
    }
    sh.active = true;
    sh.t = 0;
    sh.k = 0;
    sh.kDrawn = 0;
    sh.cancelFrom = -1;
    sh.angle = o.angle ?? Math.PI / 2;
    sh.duration = o.duration ?? 12;
    sh.tilt = o.tilt ?? THREE.MathUtils.degToRad(-4);
    sh.zoom = o.zoom ?? 0.07;
    sh.stepped = !!o.stepped;
    return true;
  };

  feel.update = (dt) => {
    let still = true;
    const sh = feel.show;
    if (sh.active) {
      still = false;
      if (sh.cancelFrom >= 0) {
        // cancelled: ease home from wherever it had got to, in a couple of seconds
        sh.cancelT += dt;
        sh.k = sh.cancelFrom * (1 - smoother(sh.cancelT / 2.5));
        if (sh.cancelT >= 2.5) sh.active = false;
      } else {
        // out for 42% of the time, hold for 10%, back for 48%
        sh.t += dt / sh.duration;
        if (sh.t < 0.42) sh.k = smoother(sh.t / 0.42);
        else if (sh.t < 0.52) sh.k = 1;
        else sh.k = 1 - smoother((sh.t - 0.52) / 0.48);
        if (sh.t >= 1) sh.active = false;
      }
      if (!sh.active) sh.k = 0;
      // stepped: the whole move is quantised so the angle changes 3 degrees at a time and the picture holds between.
      // At the fastest part of a 12 second quarter turn that is about ten steps a second.
      const steps = Math.max(1, Math.round(Math.abs(sh.angle) / THREE.MathUtils.degToRad(3)));
      sh.kDrawn = sh.stepped ? Math.round(sh.k * steps) / steps : sh.k;
    }
    // springs, in small fixed sub-steps so a long frame cannot blow them up
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / steps;
    for (const c of CHANNELS) {
      let x = feel.x[c];
      let v = feel.v[c];
      if (x === 0 && v === 0) continue;
      for (let i = 0; i < steps; i++) {
        v += (-OMEGA * OMEGA * x - 2 * ZETA * OMEGA * v) * h;
        x += v * h;
      }
      if (Math.abs(x) < REST[c][0] && Math.abs(v) < REST[c][1]) {
        x = 0;
        v = 0;
      } else still = false;
      feel.x[c] = x;
      feel.v[c] = v;
    }
    // the orbit eases toward the furthest progress and then stops dead
    const gap = feel.progress - feel.orbit;
    if (gap !== 0) {
      feel.orbit += gap * Math.min(1, dt * feel.orbitRate) + Math.sign(gap) * Math.min(Math.abs(gap), dt * 0.004);
      if (Math.abs(feel.progress - feel.orbit) < 0.002) feel.orbit = feel.progress;
      still = false;
    }
    // the lead eases to where it is wanted, scaled by strength, and snaps when it is there
    const wx = feel.leadWant.x * feel.strength;
    const wz = feel.leadWant.z * feel.strength;
    if (wx !== feel.lead.x || wz !== feel.lead.z) {
      const k = Math.min(1, dt * feel.leadRate);
      feel.lead.x += (wx - feel.lead.x) * k;
      feel.lead.z += (wz - feel.lead.z) * k;
      if (Math.hypot(wx - feel.lead.x, wz - feel.lead.z) < 0.01) {
        feel.lead.x = wx;
        feel.lead.z = wz;
      }
      still = false;
    }
    feel.still = still;
  };

  const UP = new THREE.Vector3(0, 1, 0);
  const off = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const at = new THREE.Vector3();
  /**
   * Place the camera. target: the point the unshaken view looks at. offset: unshaken camera position minus target
   * (already turned by the game's own yaw). zoom: the unshaken zoom.
   */
  feel.apply = (camera, target, offset, zoom) => {
    const s = feel.strength;
    // slow, one-way: a few degrees round, a touch of tilt, a touch closer, as he gets up the field
    const sk = feel.show.kDrawn;
    const oYaw = orbitTotal.yaw * feel.orbit * s + feel.show.angle * sk;
    const oTilt = orbitTotal.tilt * feel.orbit * s + feel.show.tilt * sk;
    off.copy(offset);
    axis.crossVectors(UP, off).normalize();
    off.applyAxisAngle(axis, oTilt);
    off.applyAxisAngle(UP, oYaw + feel.x.yaw);
    at.copy(target).add(feel.lead);
    camera.position.copy(at).add(off);
    camera.lookAt(at);
    // translate the whole view along the camera's own axes, then tip the horizon
    if (feel.x.right !== 0 || feel.x.up !== 0) {
      camera.updateMatrixWorld();
      camera.matrixWorld.extractBasis(right, up, fwd);
      camera.position.addScaledVector(right, feel.x.right).addScaledVector(up, feel.x.up);
    }
    if (feel.x.roll !== 0) camera.rotateZ(feel.x.roll);
    const z = zoom * (1 + orbitTotal.zoom * feel.orbit * s + feel.x.zoom + feel.show.zoom * sk);
    if (camera.zoom !== z) {
      camera.zoom = z;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  };
  return feel;
}
