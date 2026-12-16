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

  feel.update = (dt) => {
    let still = true;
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
    const oYaw = orbitTotal.yaw * feel.orbit * s;
    const oTilt = orbitTotal.tilt * feel.orbit * s;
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
    const z = zoom * (1 + orbitTotal.zoom * feel.orbit * s + feel.x.zoom);
    if (camera.zoom !== z) {
      camera.zoom = z;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  };
  return feel;
}
