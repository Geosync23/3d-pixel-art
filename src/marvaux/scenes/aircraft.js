// Sandbox 0: the aircraft. Seated under the red light; stand up, hook up, check the man in front, walk to the tail, the
// lamp goes green, out of the door. docs/WW2_CAMPAIGN.md section 5 is the sequence; section 9 block 0 is every line said.
// The aircraft itself is the drop vignette's model (src/proto/drop-plane.js): one source of truth for the scene.
//
// A scene like this runs itself: it is not data, because it is a one-off sequence. It gets the same tools as a sandbox
// (the talk runner, replies, the action lists, the squad) through ctx, and returns { tick, tap, hold, camera, dispose }.
import * as THREE from 'three';
import { groundGlow, STANCES } from '../../proto/kit.js';
import { flat } from '../../proto/palettes.js';
import { buildPlane, CABIN } from '../../proto/drop-plane.js';
import { createSpots } from './spots.js';

const PLANE_AZ = -0.36;
// sitting on a bench; hanging in a harness (added to the kit's stance table under new names)
STANCES.sit ??= { tL: -1.5, kL: 1.5, tR: -1.5, kR: 1.5, spine: 0.1 };
STANCES.hang ??= { tL: -0.2, kL: 0.35, tR: -0.12, kR: 0.3, spine: 0.04 };

export default {
  id: 'aircraft',
  scene: true,
  name: 'The aircraft · 04:41',
  hint: 'tap a man or a thing to look at it · Turn the view with the buttons',
  enter(ctx) {
    const { app, squad, talk, world, rig, N, lights, events, ui, state } = ctx;
    const { T, G, rng } = app;
    const men = squad.men;
    const reece = men.reece;
    const C = CABIN;
    const narrow = () => innerWidth / innerHeight < 0.8;

    // ---------- the picture: night palette, the cabin's own lamps, the squad in olive ----------
    app.look.setPalette(flat(N));
    app.scene.background.setHex(N.night[1]);
    squad.tint('night');
    squad.following = false;
    lights.hemi.color.setHex(N.night[4]);
    lights.hemi.groundColor.setHex(N.night[1]);
    lights.hemi.intensity = 1.0;
    lights.sun.color.setHex(0xa8c0f0);
    lights.sun.intensity = 1.0;
    const plane = buildPlane(app, N);
    plane.setLamp('red');
    const extra = new THREE.Group();
    plane.body.add(extra);
    const part = (parent, geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    // stores lashed down forward of the men; the long one is Taff's container of charges
    for (const [x, side, w] of [[2.2, -1, 1.2], [3.6, -1, 1.0], [4.9, -1, 1.3], [3.0, 1, 1.3], [4.6, 1, 1.0]]) {
      part(extra, new THREE.CylinderGeometry(0.27, 0.27, w, 8).rotateZ(Math.PI / 2), T(N.olive[3]), x, C.seatY + 0.3, side * C.benchZ);
      for (const s of [-0.3, 0.3]) part(extra, box(0.07, 0.6, 0.6), T(N.mud[2]), x + s * w, C.seatY + 0.3, side * C.benchZ);
    }
    const CONTAINER = { x: 1.1, z: C.benchZ };
    part(extra, new THREE.CylinderGeometry(0.24, 0.24, 1.9, 8).rotateZ(Math.PI / 2), T(N.olive[4]), CONTAINER.x, C.seatY + 0.28, CONTAINER.z);
    for (const s of [-0.7, 0, 0.7]) part(extra, new THREE.CylinderGeometry(0.26, 0.26, 0.07, 8).rotateZ(Math.PI / 2), T(N.mud[3]), CONTAINER.x + s, C.seatY + 0.28, CONTAINER.z);
    const plate = groundGlow(N.pale[0], 0.9, 0.7, 0.4);
    plate.position.set(-3.25, 0.04, 0);
    plate.visible = false;
    plane.body.add(plate);
    const straps = {};
    for (const id of Object.keys(men)) {
      const strap = new THREE.Mesh(box(0.03, 1, 0.03), T(N.mud[3]));
      strap.visible = false;
      strap.castShadow = false;
      app.scene.add(strap);
      straps[id] = strap;
    }
    const spots = createSpots(app, N.pale[0]);

    // ---------- where everybody is ----------
    const SEAT = {
      taff: { x: -2.5, side: -1 }, reece: { x: -1.5, side: -1 }, lofty: { x: -0.4, side: -1 },
      pryce: { x: -4.2, side: 1 }, joe: { x: -3.1, side: 1 },
    };
    // standing in the aisle, facing the tail: Joe leads, then Taff, Reece, Lofty. Pryce stands aft of the door, facing them.
    const STAND = { joe: -3.3, taff: -2.4, reece: -1.5, lofty: -0.6 };
    const DOOR = { x: (C.door.x0 + C.door.x1) / 2, z: -0.82 };
    const PLATE_X = -3.25;
    const A = { step: 'seated', t: 0, examined: 0, flakT: 3, overflown: false };
    const chest = (ch) => [ch.x, ch.y + 1.25 * ch.who.scale, ch.z];
    for (const id of Object.keys(men)) {
      const ch = men[id];
      const seat = SEAT[id];
      ch.joined = true;
      ch.root.visible = true;
      ch.stop();
      ch.stance = 'sit';
      ch.pose = { ...STANCES.sit };
      ch.gait = 'walk';
      ch.speed = 1.3;
      ch.groundY = () => 0;
      ch.blocked = () => false;
      ch.yaw = seat.side < 0 ? 0 : Math.PI;
      ch.faceYaw = ch.yaw;
      ch.armsLocked = false;
      ch.gone = false;
      ch.hooked = false;
      ch.place(seat.x, seat.side * (C.benchZ - 0.16));
      ch.model.root.rotation.set(0, ch.yaw, 0);
    }
    state.joined = ['lofty', 'taff', 'joe', 'pryce'];
    rig.az = rig.azWant = PLANE_AZ;
    rig.view = rig.viewWant = narrow() ? 9.5 : 8.6;
    rig.target.set(narrow() ? -1.5 : -1.2, 1.0, 0);
    events.emit('cabin:start');
    ui.objective('04:41 · nine minutes to the drop');
    // The cabin keeps its quick structure (no waiting to stand up, no talk after green) but its lines stay up nearly as
    // long as on the ground: at 0.62 the owner could read only a sentence of each bubble before it went.
    talk.pace = 0.95;

    // ---------- the tutorial prompt: a small label over whatever he should tap next ----------
    const tut = document.createElement('div');
    tut.id = 'tut';
    document.body.appendChild(tut);
    let tutAt = null;
    // show "Tap here to ..." over a point; null hides it
    const prompt = (text, at) => {
      tutAt = text ? at : null;
      tut.textContent = text || '';
      tut.style.display = text ? 'block' : 'none';
    };

    // ---------- the sequence ----------
    const busy = () => talk.busy() || world.busy();
    const look = (id, label, pos, lines) => spots.add(id, label, pos, () => {
      A.examined++;
      world.act([{ say: lines }]);
    });
    // the banter first, on its own (the owner liked it and missed it when it was behind taps): Taff on the explosives and
    // aeroplanes, Lofty on the Plough, Joe's name-and-number drill with the sergeant. Then the orders once more.
    // These are the script's own lines, said by their new ids directly.
    world.act([{ say: ['0.01'] }, { wait: 0.6 }, { say: ['0.06', '0.07', '0.05', '0.08', '0.09', '0.10'] }, { say: ['0.02', '0.03', '0.04', '0.05'] }]);
    look('lamp', 'The jump lamp', () => [plane.lampPos.x, plane.lampPos.y + 0.1, plane.lampPos.z + 0.2], ['0.10']);
    look('container', 'The long container', () => [CONTAINER.x, C.seatY + 0.75, CONTAINER.z], ['0.11']);

    function standUp() {
      if (A.step !== 'standcue') return;
      A.step = 'standing';
      A.t = 0;
      ctx.action(null);
      spots.drop('stand');
      prompt(null);
      reece.stance = 'stand';
      reece.faceYaw = -Math.PI / 2;
      reece.goTo(STAND.reece, 0);
      events.emit('cabin:stand');
    }
    const standMan = (id, x, z = 0, yaw = -Math.PI / 2) => {
      const ch = men[id];
      ch.stance = 'stand';
      ch.faceYaw = yaw;
      ch.goTo(x, z);
      ch.hooked = true;
    };
    function hookUp(byPryce) {
      if (A.step !== 'hook') return;
      A.step = 'check';
      spots.drop('cable');
      reece.hooked = true;
      events.emit('cabin:hook');
      if (byPryce) world.act([{ say: ['0.13'] }]);
      ctx.hint('tap the man in front to check his kit');
      prompt('Tap Taff to check his kit', () => chest(men.taff));
      spots.add('check', 'Check Taff', () => chest(men.taff), () => {
        A.step = 'brief';
        prompt(null);
        // he checks Taff, Lofty checks him, and Lofty has an opinion; then the orders once more, on the way to the door
        world.act([{ say: ['0.14', '0.15'] }, { reply: 'R01' }]);
        world.act([{ call: () => {
          A.step = 'todoor';
          plate.visible = true;
          ctx.hint('tap or hold along the aisle to walk to the tail');
          prompt('Tap here to walk up to the door', () => [PLATE_X, 0.4, 0]);
          men.joe.goTo(DOOR.x + 0.25, -0.3);
          men.joe.faceYaw = Math.PI;
          men.taff.goTo(DOOR.x + 0.75, 0);
        } }, { say: ['0.16', '0.17', '0.18'] }]);
      }, { pulse: true });
    }
    // a man goes out: two steps to the sill, then he is gone
    function exitMan(id, then) {
      const ch = men[id];
      ch.faceYaw = Math.PI;
      ch.goTo(DOOR.x, DOOR.z - 0.25, () => {
        ch.root.visible = false;
        straps[id].visible = false;
        ch.gone = true;
        plane.shake = Math.max(plane.shake, 0.25);
        events.emit('cabin:exit', { who: id });
        if (then) then();
      });
    }
    // At the plate, still red: Taff looks out of the door and freezes, and Reece answers him. All the talk is done
    // before the light changes; on green nobody waits (the owner: "they should just go").
    function atPlate() {
      A.step = 'redwait';
      A.t = 0;
      plate.visible = false;
      prompt(null);
      men.taff.goTo(DOOR.x + 0.75, -0.2, () => {
        men.taff.faceYaw = Math.PI;
      });
      world.act([{ say: ['0.19'] }, { reply: 'R02' }, { call: () => goGreen() }]);
    }
    function goGreen() {
      if (A.step !== 'redwait') return;
      A.step = 'green';
      A.t = 0;
      spots.drop();
      plane.setLamp('green');
      plane.shake = 0.8;
      events.emit('cabin:lamp', { colour: 'green' });
      ui.objective('Green on. Out of the door');
      // Joe, Taff and Reece go out one behind the other: he is walked to the sill and offered the jump at once
      exitMan('joe');
      A.taffSent = false;
      reece.goTo(DOOR.x + 0.45, -0.1);
    }
    function jump() {
      if (A.step !== 'atsill') return;
      A.step = 'gone';
      ctx.action(null);
      spots.drop();
      A.overflown = A.t > 10;
      events.emit('jump');
      state.drop = { overflown: A.overflown };
      world.load('descent', 'jump');
    }

    const scene = { spots };
    scene.tick = (t, dt) => {
      A.t += dt;
      plane.tick(t, dt);
      spots.tick(t);
      // flak comes at its own pace, nearer once they are standing
      A.flakT -= dt;
      if (A.flakT <= 0) {
        const near = A.step === 'seated' ? rng.range(0, 0.6) : rng.range(0.2, 1);
        plane.flak(near);
        events.emit('cabin:flak', { near });
        A.flakT = rng.range(1.6, 5);
      }
      // the stand-up order comes as soon as the briefing is said; the men and things he can look at stay tappable
      // until the light goes green, so nothing is lost by moving on
      if (A.step === 'seated' && A.t > 4 && !busy()) {
        A.step = 'standcue';
        world.act([{ say: ['0.12'] }]);
        ctx.action('Stand up', standUp);
        spots.add('stand', 'Stand up', () => chest(reece), standUp, { pulse: true });
        ctx.hint('stand up');
        prompt('Tap here to stand up', () => chest(reece));
      }
      if (A.step === 'standing') {
        // the others follow him up, one after another down the fuselage
        const order = ['lofty', 'taff', 'joe', 'pryce'];
        for (let i = 0; i < order.length; i++) {
          const id = order[i];
          if (A.t > 0.5 + i * 0.45 && men[id].stance === 'sit') {
            if (id === 'pryce') standMan('pryce', C.door.x0 - 0.45, 0.1, Math.PI / 2);
            else standMan(id, STAND[id]);
          }
        }
        if (A.t > 1.8 && !reece.moving) {
          A.step = 'hook';
          A.t = 0;
          ctx.hint('tap the cable over his head to hook up');
          prompt('Tap here to clip in', () => [reece.x, C.cableY + 0.05, C.cableZ]);
          spots.add('cable', 'Hook up', () => [reece.x, C.cableY + 0.05, C.cableZ], () => hookUp(false), { pulse: true });
        }
      }
      // wait more than eight seconds and the sergeant clips it for him
      if (A.step === 'hook' && A.t > 6 && !busy()) hookUp(true);
      if (A.step === 'todoor') {
        // Lofty stays one pace behind him all the way
        if (Math.abs(men.lofty.x - (reece.x + 0.9)) > 0.15) men.lofty.goTo(reece.x + 0.9, 0);
        if (reece.x < PLATE_X + 0.35) atPlate();
      }
      // Taff follows Joe out a moment later (on the simulation clock, so it holds when the game is paused or stepped)
      if (A.step === 'green' && !A.taffSent && A.t > 0.35) {
        A.taffSent = true;
        exitMan('taff', () => {
          A.step = 'sill';
          A.t = 0;
          reece.goTo(DOOR.x, DOOR.z);
        });
      }
      if (A.step === 'sill' || A.step === 'atsill') {
        if (Math.abs(men.lofty.x - (reece.x + 0.9)) > 0.15 && reece.z > -0.5) men.lofty.goTo(Math.min(reece.x + 0.9, -1), 0);
        const atSill = men.taff.gone && Math.hypot(reece.x - DOOR.x, reece.z - DOOR.z) < 0.45;
        if (atSill && A.step === 'sill') {
          A.step = 'atsill';
          A.t = 0;
          reece.faceYaw = Math.PI;
          ctx.action('Jump', jump);
          spots.add('jump', 'Jump', () => [DOOR.x, 1.0, -C.halfWidth - 0.5], jump, { pulse: true });
          ctx.hint('jump');
          ui.objective('04:50 · Jump');
          prompt('Tap the door to jump', () => [DOOR.x, 1.0, -C.halfWidth - 0.5]);
        }
      }
      // straps from each hooked man up to the cable
      for (const id of Object.keys(men)) {
        const ch = men[id];
        const strap = straps[id];
        strap.visible = !!ch.hooked && ch.root.visible && ch.stance !== 'sit';
        if (!strap.visible) continue;
        const by = ch.y + 1.5 * ch.who.scale;
        const len = Math.hypot(C.cableY - by, C.cableZ - ch.z) + 0.01;
        strap.position.set(ch.x + 0.15, (C.cableY + by) / 2, (C.cableZ + ch.z) / 2);
        strap.scale.set(1, len, 1);
        strap.rotation.x = Math.atan2(C.cableZ - ch.z, C.cableY - by);
      }
      // keep the tutorial label over its target
      if (tutAt) {
        const p = tutAt();
        const sc = app.toScreen(p[0], p[1] + 0.35, p[2]);
        tut.style.transform = `translate(${Math.round(sc.x - tut.offsetWidth / 2)}px, ${Math.round(sc.y - tut.offsetHeight - 12)}px)`;
      }
      lights.sun.position.set(rig.target.x + 18, rig.target.y + 30, rig.target.z + 14);
      lights.sun.target.position.copy(rig.target);
    };
    // the camera keeps him and the door in view; on a narrow screen it follows him closely
    scene.camera = () => {
      const lead = narrow() ? 0.2 : 0.5;
      rig.want.set(THREE.MathUtils.clamp(reece.x - lead, -4.2, 1.5), 1.0, 0);
      rig.viewWant = narrow() ? 9.5 : 8.6;
    };
    scene.tap = (e) => {
      if (spots.tap(e.x, e.y)) return;
      scene.hold(e);
    };
    // walking: along the aisle only, never past the man in front, and into the door once it is clear
    scene.hold = (e) => {
      if (!['todoor', 'sill', 'atsill'].includes(A.step) || !e.ground) return;
      const front = !men.taff.gone ? men.taff.x + 0.8 : C.door.x0 + 0.2;
      let x = THREE.MathUtils.clamp(e.ground.x, Math.max(front, A.step === 'todoor' ? PLATE_X : C.door.x0 + 0.2), STAND.reece + 0.3);
      let z = 0;
      if (men.taff.gone && x < C.door.x1 - 0.1 && e.ground.z < -0.3) {
        x = DOOR.x;
        z = DOOR.z;
      }
      reece.goTo(x, z);
    };
    /** For the headless check: where things are and what can be done. */
    scene.debug = () => ({ step: A.step, t: +A.t.toFixed(1), examined: A.examined, spots: spots.list(), door: DOOR, plate: PLATE_X, lamp: plane.lampPos.toArray() });
    scene.surface = () => 'cabin';
    scene.dispose = () => {
      talk.pace = 1;
      tut.remove();
      spots.dispose();
      for (const id of Object.keys(straps)) app.scene.remove(straps[id]);
      app.scene.remove(plane.group);
      plane.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      for (const id of Object.keys(men)) {
        men[id].model.root.rotation.z = 0;
        men[id].hooked = false;
        men[id].gone = false;
      }
      squad.following = true;
    };
    return scene;
  },
};
