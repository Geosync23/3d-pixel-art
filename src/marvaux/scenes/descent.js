// Sandbox 1: the descent. The canopy opens, the pasture comes up as a map, and he steers for it: hold to one side to
// slip that way. Wind sets him east. A searchlight counts canopies; guns fire straight up in lanes. Nothing kills him:
// what he does here decides where he lands, how hard, and how scattered the others are when he looks for them.
// The map, the canopy and the numbers are the drop vignette's (src/proto/drop-field.js): the field he steers for and the
// field he lands in are the same model. Lines: docs/WW2_CAMPAIGN.md section 9, block 1.
import * as THREE from 'three';
import { STANCES, stepped } from '../../proto/kit.js';
import { flat } from '../../proto/palettes.js';
import { buildMap, canopy } from '../../proto/drop-field.js';

const ISO_AZ = Math.atan2(-1, 1.25);
const HANG = 10;
STANCES.hang ??= { tL: -0.2, kL: 0.35, tR: -0.12, kR: 0.3, spine: 0.04 };

export default {
  id: 'descent',
  scene: true,
  name: 'The descent · 04:50',
  hint: 'hold on the side you want to drift toward · keep out of the light and away from the guns',
  enter(ctx) {
    const { app, squad, world, rig, N, lights, events, ui, state } = ctx;
    const { T, G } = app;
    const men = squad.men;
    const reece = men.reece;
    const narrow = () => innerWidth / innerHeight < 0.8;

    app.look.setPalette(flat(N));
    app.scene.background.setHex(N.night[0]);
    squad.tint('night');
    squad.following = false;
    lights.hemi.color.setHex(N.night[4]);
    lights.hemi.groundColor.setHex(N.night[1]);
    lights.hemi.intensity = 3.2;
    lights.sun.color.setHex(0xa8c0f0);
    lights.sun.intensity = 2.6;

    const map = buildMap(app, N);
    const own = new THREE.Group();
    app.scene.add(own);
    const myCanopy = canopy(app, N, 1);
    own.add(myCanopy);
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 4), T(N.night[0]));
    hole.position.set(0.9, 5.3, 0.6);
    hole.visible = false;
    myCanopy.add(hole);
    // where he will come down: a pale ring lying on the map straight below him, drawn over whatever is in the way
    const below = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.1, 14).rotateX(-Math.PI / 2), G(N.pale[0], 1.1).clone());
    below.material.depthTest = false;
    below.renderOrder = 5;
    own.add(below);
    // the others in the air: a canopy and a small dark figure each, at fixed offsets that drift
    const others = [];
    for (const [ox, oy, oz] of [[9, -3.6, -7], [-8, -1.8, -10], [-11, 3.0, 6], [8, 5.0, 10]]) {
      const g = new THREE.Group();
      g.add(canopy(app, N, 0.62));
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 0.3), T(N.olive[2]));
      body.position.y = -0.5;
      g.add(body);
      own.add(g);
      others.push({ g, ox, oy, oz });
    }
    // the long container with Taff's charges, going where it likes
    const drum = new THREE.Group();
    drum.add(canopy(app, N, 0.5));
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.7, 8), T(N.olive[4]));
    tube.position.y = -0.7;
    drum.add(tube);
    own.add(drum);

    for (const id of Object.keys(men)) men[id].root.visible = id === 'reece';
    reece.stop();
    reece.stance = 'hang';
    reece.pose = { ...STANCES.hang };
    reece.groundY = () => HANG;
    reece.blocked = () => false;
    reece.faceYaw = ISO_AZ + Math.PI;
    reece.yaw = reece.faceYaw;
    reece.armsLocked = true;
    reece.model.gunMount.visible = false;
    reece.place(0, 0);

    const overflown = !!(state.drop && state.drop.overflown);
    const D = { x: -40 + (overflown ? 16 : 0), z: -8, alt: 1, holed: false, holedT: 0, spotted: 0, t: 0, steer: new THREE.Vector2(), open: 0, done: false, said: 0, inLight: false };
    rig.az = rig.azWant = ISO_AZ;
    rig.view = rig.viewWant = narrow() ? 30 : 24;
    rig.target.set(0, 4.3, 0);
    rig.want.set(0, 4.3, 0);
    ui.objective('Steer for the marked pasture');
    // two small meters in the corner: height, and how long the light has had him
    const hudEl = document.getElementById('hud');
    const meter = (label) => {
      const row = document.createElement('div');
      row.className = 'tag';
      hudEl.appendChild(row);
      return { row, set: (v, hot) => { row.textContent = `${label} ${'█'.repeat(Math.round(THREE.MathUtils.clamp(v, 0, 1) * 10)).padEnd(10, '·')}`; row.classList.toggle('hot', !!hot); } };
    };
    const altMeter = meter('Height');
    const seenMeter = meter('Seen');
    const canopyTag = meter('Canopy');
    canopyTag.row.textContent = 'Canopy: sound';

    const scene = {};
    scene.tick = (t, dt) => {
      map.tick(t, dt);
      if (D.done) return;
      D.t += dt;
      // two seconds of fall, then the canopy snaps open and the noise stops
      const wasOpen = D.open > 0;
      D.open = THREE.MathUtils.clamp((D.t - 0.6) / 0.5, 0, 1);
      if (!wasOpen && D.open > 0) {
        events.emit('canopy:open');
        world.act([{ say: ['1.01'] }, { wait: 5 }, { say: ['1.02'] }, { wait: 5 }, { say: ['1.03'] }]);
      }
      // drift: the wind sets him east; holding to one side slips the canopy that way. A holed canopy answers less.
      const authority = D.holed ? 5 : 8.5;
      D.x += (2.6 + D.steer.x * authority) * dt;
      D.z += D.steer.y * authority * dt;
      D.x = THREE.MathUtils.clamp(D.x, -120, 120);
      D.z = THREE.MathUtils.clamp(D.z, -90, 60);
      D.alt -= (dt / 36) * (D.holed ? 1.5 : 1);
      const fallen = 1 - Math.max(0, D.alt);
      // the ground comes up: the map grows and rises toward his boots, faster at the end
      const s = THREE.MathUtils.lerp(0.105, 0.46, Math.pow(fallen, 1.7));
      const gy = THREE.MathUtils.lerp(-3, HANG - 0.6, Math.pow(fallen, 2.2));
      map.group.scale.setScalar(s);
      map.group.position.set(-D.x * s, gy, -D.z * s);
      below.position.set(0, gy + 0.9 * s + 0.05, 0);
      below.scale.setScalar(0.6 + fallen * 1.6);
      const sway = Math.sin(t * 1.7) * (D.holed ? 0.16 : 0.08);
      reece.model.root.rotation.z = sway + D.steer.x * 0.12;
      reece.model.armL.up.rotation.x = -2.9;
      reece.model.armR.up.rotation.x = -2.9;
      reece.model.armL.fo.rotation.x = -0.2;
      reece.model.armR.fo.rotation.x = -0.2;
      myCanopy.position.set(0, HANG + 1.45, 0);
      myCanopy.rotation.z = sway * 0.6 - D.steer.x * 0.2;
      myCanopy.rotation.x = D.steer.y * 0.2;
      const open = Math.max(0.12, stepped(D.open, 4));
      myCanopy.scale.set(open, 0.4 + 0.6 * open, open);
      const k = 1 + fallen * 0.25;
      for (const o of others) {
        o.g.position.set(o.ox * k + Math.sin(t * 0.4 + o.ox) * 1.5, HANG + 1 + o.oy + Math.sin(t * 0.3 + o.oz) * 0.6, o.oz * k + Math.cos(t * 0.33 + o.oy) * 1.5);
        o.g.rotation.z = Math.sin(t * 1.5 + o.ox) * 0.08;
      }
      drum.position.set(-3 * k + Math.sin(t * 0.5) * 2.5, HANG + 3.4 - fallen * 2, -13 * k + Math.cos(t * 0.37) * 2);
      drum.rotation.z = Math.sin(t * 1.9) * 0.14;
      // tracer: in a lane while it fires, and still high enough to be in it, holes the canopy
      D.holedT -= dt;
      for (const lane of map.lanes) {
        const d = Math.hypot(lane.x - D.x, lane.z - D.z);
        if (lane.state === 'fire' && d < 8 && D.alt > 0.14 && D.holedT <= 0) {
          D.holed = true;
          D.holedT = 4;
          hole.visible = true;
          canopyTag.row.textContent = 'Canopy: holed';
          canopyTag.row.classList.add('hot');
          events.emit('descent:holed');
        }
      }
      // the searchlight: time spent in it is time somebody on the ground spends counting canopies
      const inLight = Math.hypot(map.light.x - D.x, map.light.z - D.z) < map.light.r && D.alt > 0.08;
      if (inLight !== D.inLight) events.emit('descent:light', { on: inLight });
      D.inLight = inLight;
      D.spotted = THREE.MathUtils.clamp(D.spotted + (inLight ? dt * 0.4 : 0), 0, 1);
      altMeter.set(D.alt);
      seenMeter.set(D.spotted, inLight);
      if (D.alt <= 0) {
        D.done = true;
        // where he comes down, how hard, and how well they saw him: the pasture reads these
        state.landing = { x: +D.x.toFixed(1), z: +D.z.toFixed(1), hard: D.holed, spotted: +D.spotted.toFixed(2) };
        // on the ground he is alone: nobody has joined him yet
        state.joined = [];
        for (const id of Object.keys(men)) men[id].joined = id === 'reece';
        world.load('pasture', 'landing');
      }
      lights.sun.position.set(18, 40, 14);
      lights.sun.target.position.set(0, HANG, 0);
    };
    // the camera frames both the man and the ground under him, and closes in as they meet
    scene.camera = () => {
      const fallen = 1 - Math.max(0, D.alt);
      const gy = THREE.MathUtils.lerp(-3, HANG - 0.6, Math.pow(fallen, 2.2));
      rig.want.set(0, gy + (HANG - gy) * 0.5 + 0.8, 0);
      rig.viewWant = (narrow() ? 31 : 25) - fallen * 6;
    };
    scene.hold = (e) => {
      // the point under the finger at his own height, seen from wherever the camera is now
      const at = app.groundAt(e.x, e.y, HANG);
      if (!at) return;
      const len = Math.hypot(at.x, at.z);
      if (len < 0.8) D.steer.set(0, 0);
      else D.steer.set(at.x / len, at.z / len).multiplyScalar(Math.min(1, len / 6));
    };
    scene.tap = scene.hold;
    scene.release = () => D.steer.set(0, 0);
    scene.debug = () => ({ x: +D.x.toFixed(1), z: +D.z.toFixed(1), alt: +D.alt.toFixed(2), holed: D.holed, spotted: +D.spotted.toFixed(2), light: { x: map.light.x, z: map.light.z } });
    /** For the headless check: steer by numbers. */
    scene.steer = (x, z) => D.steer.set(x, z);
    scene.surface = () => null;
    scene.dispose = () => {
      for (const m of [altMeter, seenMeter, canopyTag]) m.row.remove();
      for (const g of [map.group, own]) {
        app.scene.remove(g);
        g.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
        });
      }
      reece.model.root.rotation.z = 0;
      reece.armsLocked = false;
      squad.shoulder(reece);
      reece.stance = 'stand';
      squad.following = true;
    };
    return scene;
  },
};
