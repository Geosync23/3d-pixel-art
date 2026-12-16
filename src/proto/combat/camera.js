// A camera for a fight: follows the player, leads toward the nearest hostile, turns in 45 degree steps, zooms with the
// wheel or a pinch, applies the fight's camera feel, and puts an arrow on the screen edge for every hostile out of view.
// Optional: a level with its own camera can ignore this and call fight.feel.update(dt) / fight.feel.apply(...) itself.
//
//   const cam = createFightCamera(app, fight, { clamp: { x0, x1, z0, z1 }, arrowColor: '#e07a26' });
//   app.onTick((t, dt) => cam.update(dt));      // after fight.update
//   cam.turn(+1); cam.orbit(); cam.zoomBy(1.1); cam.dispose();
//
// Nothing in the fight depends on which way the camera faces: taps and aim are ray casts through whatever the camera is.
import * as THREE from 'three';

/**
 * opts: clamp (rect the view centre stays inside; default the fight's bounds grown by 2 m), zoom [min, max] (default
 * 0.6..1.8), arrows (false to leave them out), arrowColor (css), narrowStep (turn steps to start with on a tall narrow
 * screen, default -1), narrowZoom (default 0.62), lead [wide, narrow] metres (default [5, 8]), inset { top, bottom }
 * pixels the arrows keep clear of.
 */
export function createFightCamera(app, fight, opts = {}) {
  const camera = app.camera;
  const feel = fight.feel;
  const sol = fight.soldier;
  const B = fight.bounds;
  const clampRect = opts.clamp || { x0: B.x0 - 2, x1: B.x1 + 2, z0: B.z0 - 2, z1: B.z1 + 2 };
  const [zoomMin, zoomMax] = opts.zoom || [0.6, 1.8];
  const [leadWide, leadNarrow] = opts.lead || [5, 8];
  const UP = new THREE.Vector3(0, 1, 0);
  const narrow = () => innerWidth / innerHeight < 0.8;
  // the offset the camera was built with: where it sits relative to what it looks at
  const fwd = new THREE.Vector3();
  camera.getWorldDirection(fwd);
  const baseOffset = fwd.clone().multiplyScalar(-90);
  const offset = new THREE.Vector3();
  const CAM = {
    step: narrow() ? opts.narrowStep ?? -1 : 0,
    yaw: 0,
    zoom: narrow() ? opts.narrowZoom ?? 0.62 : 1,
    target: new THREE.Vector3(sol.x, sol.y + 1, sol.z),
    want: new THREE.Vector3(),
    still: true,
    orbitStepped: false,
  };
  CAM.yaw = (CAM.step * Math.PI) / 4;
  const listeners = [];
  const listen = (target, type, fn, o) => {
    target.addEventListener(type, fn, o);
    listeners.push([target, type, fn, o]);
  };
  const setZoom = (z) => {
    CAM.zoom = THREE.MathUtils.clamp(z, zoomMin, zoomMax);
  };
  listen(app.canvas, 'wheel', (e) => {
    e.preventDefault();
    setZoom(CAM.zoom * (e.deltaY > 0 ? 0.9 : 1.1));
  }, { passive: false });
  // two fingers: pinch to zoom
  const fingers = new Map();
  let pinch0 = 0;
  let zoom0 = 1;
  listen(app.canvas, 'pointerdown', (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      zoom0 = CAM.zoom;
    }
  });
  listen(app.canvas, 'pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size !== 2 || pinch0 < 10) return;
    const [a, b] = [...fingers.values()];
    setZoom((zoom0 * Math.hypot(a.x - b.x, a.y - b.y)) / pinch0);
  });
  const lift = (e) => fingers.delete(e.pointerId);
  listen(window, 'pointerup', lift);
  listen(window, 'pointercancel', lift);

  // hostiles that are off the screen get an arrow on its edge, so nothing shoots at him from nowhere
  const arrows = [];
  if (opts.arrows !== false) {
    for (let i = 0; i < 7; i++) {
      const el = document.createElement('div');
      el.textContent = '▲';
      el.style.cssText = `position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;font:bold 20px/22px sans-serif;text-align:center;color:${opts.arrowColor || '#e07a26'};text-shadow:0 0 0 #000,1px 1px 0 #000,-1px -1px 0 #000;pointer-events:none;display:none;z-index:4`;
      document.body.appendChild(el);
      arrows.push(el);
    }
  }

  // Orbit: one slow move round to side-on to the way he is advancing, a beat, and back. A second call brings it home.
  const orbitAngle = () => {
    camera.getWorldDirection(fwd);
    // the angle between the view and the axis of the fight; the two turns that would leave the view square to it
    const phi = Math.atan2(fwd.z, fwd.x) - Math.atan2(fight.axis.z, fight.axis.x);
    const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const a1 = norm(phi - Math.PI / 2);
    const a2 = norm(phi + Math.PI / 2);
    const short = Math.abs(a1) < Math.abs(a2) ? a1 : a2;
    const deg = Math.abs(THREE.MathUtils.radToDeg(short));
    // the shorter if it is a real swing, otherwise a plain quarter turn the same way, passing through side-on
    return deg >= 60 && deg <= 120 ? short : Math.sign(short || 1) * (Math.PI / 2);
  };

  const DEAD = 0.9;
  const wantNow = new THREE.Vector3();
  const update = (dt) => {
    const wantYaw = (CAM.step * Math.PI) / 4;
    CAM.yaw += (wantYaw - CAM.yaw) * Math.min(1, dt * 9);
    if (Math.abs(wantYaw - CAM.yaw) < 0.002) CAM.yaw = wantYaw;
    // lead toward the nearest live hostile: part way to him, up to a limit that grows on a narrow screen
    let lx = fight.axis.x * 3;
    let lz = fight.axis.z * 3;
    let near = null;
    let nearD = 1e9;
    const list = fight.targets();
    for (const e of list) {
      const d = Math.hypot(e.ch.x - sol.x, e.ch.z - sol.z);
      if (d < nearD) {
        nearD = d;
        near = e;
      }
    }
    if (near) {
      const lead = Math.min(nearD * 0.45, narrow() ? leadNarrow : leadWide);
      lx = ((near.ch.x - sol.x) / nearD) * lead;
      lz = ((near.ch.z - sol.z) / nearD) * lead;
    }
    const baseY = opts.heightAt ? opts.heightAt(sol.x, sol.z) + 1 : 1;
    wantNow.set(THREE.MathUtils.clamp(sol.x + lx, clampRect.x0, clampRect.x1), baseY, THREE.MathUtils.clamp(sol.z + lz, clampRect.z0, clampRect.z1));
    // a dead band: the view is not dragged about by every shuffle of a rifleman. It re-aims only when the point it
    // should look at has moved more than DEAD metres, and then it eases there and stops exactly.
    if (wantNow.distanceTo(CAM.want) > DEAD) CAM.want.copy(wantNow);
    CAM.target.lerp(CAM.want, 1 - Math.exp(-dt * 3));
    if (CAM.target.distanceTo(CAM.want) < 0.01) CAM.target.copy(CAM.want);
    offset.copy(baseOffset).applyAxisAngle(UP, CAM.yaw);
    // the feel layer: one-way orbit keyed to the furthest he has got, a lean toward where he is firing, and the springs
    feel.setProgress(fight.progress());
    const aim = fight.aimLead();
    if (aim) {
      const al = Math.hypot(aim.x, aim.z) || 1;
      feel.setLead((aim.x / al) * 2.4, (aim.z / al) * 2.4);
    } else feel.setLead(0, 0);
    feel.update(dt);
    feel.apply(camera, CAM.target, offset, CAM.zoom);
    // true when nothing at all is moving the camera this frame
    CAM.still = feel.still && CAM.yaw === wantYaw && CAM.target.equals(CAM.want);
    // edge arrows
    const mode = fight.S.mode;
    const shown = mode === 'won' || mode === 'lost' ? [] : list;
    const mx = 26;
    const top = opts.inset?.top ?? 70;
    const bottom = innerHeight - (opts.inset?.bottom ?? (narrow() ? 190 : 130));
    const blinkOn = Math.floor(app.time * 9) % 2 === 0;
    arrows.forEach((el, i) => {
      const e = shown[i];
      if (!e) {
        el.style.display = 'none';
        return;
      }
      const p = app.toScreen(e.ch.x, e.ch.y + 1.4, e.ch.z);
      if (!(p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight)) {
        el.style.display = 'none';
        return;
      }
      const x = THREE.MathUtils.clamp(p.x, mx, innerWidth - mx);
      const y = THREE.MathUtils.clamp(p.y, top, bottom);
      const ang = Math.atan2(p.y - innerHeight / 2, p.x - innerWidth / 2) + Math.PI / 2;
      el.style.display = 'block';
      el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) rotate(${ang.toFixed(2)}rad)`;
      // an arrow for a man about to fire blinks
      el.style.opacity = e.telegraph && !blinkOn ? '0.35' : '1';
    });
  };
  // start settled on him, with the orbit where he starts: it only moves once he has gone further than that
  update(1);
  CAM.want.copy(wantNow);
  CAM.target.copy(CAM.want);
  feel.orbit = feel.progress;
  update(0);

  return {
    CAM,
    update,
    /** Turn the view by 45 degree steps: -1 left, +1 right. */
    turn(dir) {
      CAM.step += dir;
    },
    zoomBy(k) {
      setZoom(CAM.zoom * k);
    },
    /** One slow show-off orbit and back (camera-feel.js orbitShow). A second call cancels and eases home. */
    orbit(o = {}) {
      return feel.orbitShow({ angle: orbitAngle(), duration: 12, stepped: CAM.orbitStepped, ...o });
    },
    dispose() {
      for (const [target, type, fn, o] of listeners) target.removeEventListener(type, fn, o);
      for (const el of arrows) el.remove();
    },
  };
}
