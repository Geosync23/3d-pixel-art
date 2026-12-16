// DROP vignette: the opening of the WWII paratrooper level, "Marvaux Halt".
// Three phases in one scene: the aircraft (stand up, hook up, green light, walk to the door, jump), the descent (steer the
// canopy down onto the pasture, away from tracer and a searchlight) and the pasture (cut away, find the others, form up).
// The squad, their silhouette cues and most lines follow docs/WW2_CAMPAIGN.md. That document is being revised, so every
// line here is provisional; nothing in this file says what the mission "really" is beyond what the men are told.
import * as THREE from 'three';
import { createApp, character, pointerInput, hud, blink, stepped, css, STANCES, groundGlow } from './kit.js';
import { DROP as P, flat } from './palettes.js';
import { buildPlane, CABIN } from './drop-plane.js';
import { buildMap, buildPasture, canopy, PASTURE } from './drop-field.js';
import { createDaylight, layMist, MORNING, SUNRISE_PEACH } from './daylight.js';

const LINES = [230, 360, 480, 640];
const ISO_AZ = Math.atan2(-1, 1.25);
const PLANE_AZ = -0.36;
// sitting on a bench: thighs level, shins down. Added to the kit's stance table under a new name; nothing else uses it.
STANCES.sit = { tL: -1.5, kL: 1.5, tR: -1.5, kR: 1.5, spine: 0.1 };
// hanging in a harness: legs together and slightly bent
STANCES.hang = { tL: -0.2, kL: 0.35, tR: -0.12, kR: 0.3, spine: 0.04 };

// who is who. accent is the colour of the man's speech bubble shadow, so the eye can tell speakers apart.
const WHO = {
  reece: { name: 'Reece', scale: 1.1, accent: P.pale[0] },
  pryce: { name: 'Pryce', scale: 1.12, accent: P.fire[1] },
  lofty: { name: 'Lofty', scale: 1.27, accent: P.green[4] },
  joe: { name: 'Joe', scale: 0.99, accent: P.night[6] },
  taff: { name: 'Taff', scale: 1.05, accent: P.red[4] },
};

export function drop(options = []) {
  const lines = LINES.includes(+options[0]) ? +options[0] : 360;
  hud.title('Night drop · Marvaux', '');
  hud.theme({ a1: css(P.fire[1]), a2: css(P.night[5]), ui: css(P.night[6]), uiline: css(P.night[4]), paper: '#e6e1d0' });
  const narrow = () => innerWidth / innerHeight < 0.8;

  const app = createApp({
    name: 'drop',
    seed: 140,
    palette: flat(P),
    lines,
    viewHeight: 20,
    target: new THREE.Vector3(-1.5, 1, 0),
    background: P.night[0],
    look: { dither: 0.028, saturation: 1.12, contrast: 1.12, lift: 0.0, normalEdge: 0.3, depthEdge: 0.5 },
  });
  const { scene, T, G, rng } = app;
  const S = app.state;
  app.captionLog = [];

  // ---------- light: a dim sky and a moon. The cabin brings its own lamps; the moon is turned right down in there. ----------
  const sky = new THREE.HemisphereLight(P.night[4], P.night[1], 0.5);
  scene.add(sky);
  const moon = new THREE.DirectionalLight(0xa8c0f0, 0.3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera;
  sc.left = -32;
  sc.right = 32;
  sc.top = 32;
  sc.bottom = -32;
  sc.far = 120;
  moon.shadow.bias = -0.001;
  moon.shadow.normalBias = 0.05;
  scene.add(moon);
  scene.add(moon.target);

  // ---------- camera rig: follows a point, turns in 45-degree steps, and has a view height per phase ----------
  const rig = { target: new THREE.Vector3(-1.5, 1, 0), want: new THREE.Vector3(-1.5, 1, 0), az: Math.atan2(-1, 1.25), azWant: Math.atan2(-1, 1.25), view: 10, viewWant: 10, rate: 4 };
  const placeCamera = () => {
    const r = 1.6;
    app.camera.position.set(rig.target.x + Math.sin(rig.az) * r * 52, rig.target.y + 0.85 * 52, rig.target.z + Math.cos(rig.az) * r * 52);
    app.camera.lookAt(rig.target);
    app.camera.zoom = 20 / rig.view;
    app.camera.updateProjectionMatrix();
    if (S.phase !== 'field') {
      moon.position.set(rig.target.x + 18, rig.target.y + 30, rig.target.z + 14);
      moon.target.position.copy(rig.target);
    }
  };
  rig.snap = () => {
    rig.target.copy(rig.want);
    rig.view = rig.viewWant;
    placeCamera();
  };
  hud.button('Turn left', () => { rig.azWant -= Math.PI / 4; });
  hud.button('Turn right', () => { rig.azWant += Math.PI / 4; });
  hud.button(`Resolution: ${lines}`, () => { location.hash = `drop-${LINES[(LINES.indexOf(lines) + 1) % LINES.length]}`; });

  // ---------- a stepped fade between phases ----------
  const fadeEl = document.createElement('div');
  fadeEl.style.cssText = `position:fixed;inset:0;background:${css(P.night[0])};opacity:0;pointer-events:none`;
  document.body.insertBefore(fadeEl, document.getElementById('title'));
  const fade = { t: -1, mid: null, done: false };
  const fadeThrough = (mid) => {
    fade.t = 0;
    fade.mid = mid;
    fade.done = false;
  };

  // ---------- the scenery of each phase ----------
  const plane = buildPlane(app, P);
  const map = buildMap(app, P);
  const pasture = buildPasture(app, P);
  map.group.visible = false;
  pasture.group.visible = false;
  // the pasture has a clock: night when he lands, then a quick, colourful sunrise (see daylight.js)
  const day = createDaylight(app, {
    // the softened sunrise: the rose hour turned toward peach (the owner found the pink too much)
    keys: SUNRISE_PEACH,
    sun: moon,
    hemi: sky,
    water: pasture.L.water,
    glint: pasture.L.glint,
    stream: pasture.L.stream,
    mist: layMist(app, pasture.L, { extra: [[PASTURE.taff.x, PASTURE.taff.z, 9, 6], [-22, -3, 15, 9], [22, 12, 16, 10]] }),
  });
  // out of the pasture the picture goes back to the night palette and the plain moon
  const nightLook = () => {
    scene.fog = null;
    app.look.setPalette(flat(P));
    moon.color.setHex(0xa8c0f0);
    sky.groundColor.setHex(P.night[1]);
    uniform.top.color.setHex(P.olive[4]);
    uniform.pants.color.setHex(P.olive[3]);
    day.refresh();
  };

  // ---------- the men ----------
  const uniform = { skin: T(P.skin[1]), top: T(P.olive[4]), pants: T(P.olive[3]), boot: T(P.mud[0]), glove: T(P.skin[1]) };
  const BUILD = { head: 1.22, limb: 1.3, sh: 0.22, chest: 0.2, waist: 0.17, hip: 0.175, depth: 0.72 };
  const part = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  // Kit that tells them apart at forty pixels: one cue each, as the campaign document lists them.
  function dress(id, model) {
    const helmet = part(model.head, new THREE.SphereGeometry(0.128, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), T(P.olive[2]), 0, 0.02, 0);
    helmet.scale.set(1, 0.95, 1.08);
    part(model.head, new THREE.CylinderGeometry(0.135, 0.14, 0.022, 10), T(P.olive[1]), 0, 0.0, 0);
    // everyone: reserve on the chest; all but the sergeant: the main pack low on the back
    part(model.spine, box(0.3, 0.2, 0.15), T(P.mud[2]), 0, 0.2, 0.2);
    if (id !== 'pryce') part(model.spine, box(0.34, 0.4, 0.17), T(P.olive[1]), 0, 0.3, -0.21);
    if (id === 'reece') {
      // the one pale band on any helmet, and a toggle rope coiled on the hip
      part(model.head, new THREE.CylinderGeometry(0.133, 0.136, 0.04, 10), G(P.pale[0], 0.8), 0, 0.03, 0);
      part(model.spine, new THREE.TorusGeometry(0.09, 0.03, 4, 8), T(P.mud[3]), 0.21, 0.04, 0.03).rotation.y = Math.PI / 2;
    }
    if (id === 'pryce') {
      // a wool cap comforter showing under the rim, and the big square haversack worn high
      part(model.head, new THREE.CylinderGeometry(0.118, 0.118, 0.06, 10), T(P.mud[3]), 0, -0.03, 0);
      part(model.spine, box(0.46, 0.46, 0.26), T(P.mud[3]), 0, 0.42, -0.26);
      part(model.spine, box(0.48, 0.06, 0.28), T(P.mud[1]), 0, 0.5, -0.26);
      part(model.spine, box(0.2, 0.16, 0.06), T(P.mud[2]), -0.2, 0.08, 0.12);
    }
    if (id === 'lofty') {
      // the long gun across the shoulders, bipod legs standing up at one end
      part(model.spine, box(1.5, 0.08, 0.08), T(P.night[1]), 0.05, 0.62, -0.13);
      part(model.spine, box(0.28, 0.12, 0.1), T(P.mud[1]), -0.5, 0.6, -0.13);
      for (const s of [-0.05, 0.05]) part(model.spine, box(0.03, 0.3, 0.03), T(P.night[4]), 0.62, 0.78, -0.13 + s);
    }
    if (id === 'joe') {
      // round spectacles that catch the light as two pale pixels, and the lamp box on his chest
      for (const s of [-0.042, 0.042]) part(model.head, box(0.04, 0.04, 0.02), G(P.pale[0], 1.3), s, -0.005, 0.105).castShadow = false;
      part(model.spine, box(0.2, 0.2, 0.13), T(P.night[3]), 0, 0.4, 0.2);
      part(model.spine, box(0.1, 0.1, 0.03), G(P.night[5], 1.0), 0, 0.4, 0.27);
    }
    if (id === 'taff') {
      // the shovel handle standing up behind the right shoulder, a pale medical satchel on the left hip
      part(model.spine, box(0.045, 0.74, 0.045), T(P.mud[3]), -0.15, 0.62, -0.24);
      part(model.spine, box(0.17, 0.22, 0.03), T(P.night[4]), -0.15, 0.36, -0.3);
      part(model.spine, box(0.2, 0.22, 0.1), T(P.pale[0]), 0.21, 0.02, 0.06);
    }
  }
  const men = {};
  for (const id of Object.keys(WHO)) {
    const ch = character(app, { x: 0, z: 0, scale: WHO[id].scale, build: BUILD, mats: uniform, stance: 'sit', gait: 'walk', speed: 1.5 });
    dress(id, ch.model);
    ch.id = id;
    ch.who = WHO[id];
    men[id] = ch;
  }
  // the corn parts round every one of them, and keeps a trail where they went
  for (const id of Object.keys(men)) pasture.L.trackFigure(men[id]);
  const reece = men.reece;
  S.men = men;
  const chest = (ch) => [ch.x, ch.y + 1.25 * ch.who.scale, ch.z];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // ---------- speech: one bubble, whoever is talking. Lines queue; a line may run a function when it ends. ----------
  const sayEl = document.getElementById('say');
  const sayA = document.getElementById('sayA');
  const sayB = document.getElementById('sayB');
  const speech = { queue: [], line: null, age: 0, said: new Set() };
  const head = new THREE.Vector3();
  /** Queue a line. who is a man's id, or 'caption' for Reece's own thoughts. */
  const say = (who, text, then = null) => {
    speech.queue.push({ who, text, then });
    app.captionLog.push((who === 'caption' ? '' : WHO[who].name.toUpperCase() + ': ') + text);
  };
  const once = (key, who, text, then) => {
    if (speech.said.has(key)) return false;
    speech.said.add(key);
    say(who, text, then);
    return true;
  };
  const talking = () => !!speech.line || speech.queue.length > 0;
  app.onTick((t, dt) => {
    if (!speech.line && speech.queue.length) {
      speech.line = speech.queue.shift();
      speech.age = 0;
      sayEl.classList.add('on');
      const accent = speech.line.who === 'caption' ? P.night[5] : WHO[speech.line.who].accent;
      document.documentElement.style.setProperty('--a1', css(accent));
    }
    const line = speech.line;
    if (line) {
      speech.age += dt;
      const label = line.who === 'caption' ? '' : WHO[line.who].name.toUpperCase() + '  ';
      const full = label + line.text;
      const n = Math.min(full.length, label.length + Math.floor(speech.age * 36));
      sayA.textContent = full.slice(0, n);
      sayB.textContent = full.slice(n);
      if (speech.age > line.text.length / 36 + 1.5 + line.text.length * 0.032) {
        speech.line = null;
        if (!speech.queue.length) sayEl.classList.remove('on');
        if (line.then) line.then();
      }
    }
    const speaker = men[line && line.who !== 'caption' ? line.who : 'reece'];
    speaker.headPos(head);
    const s = app.toScreen(head.x, head.y + 0.45, head.z);
    const w = sayEl.offsetWidth;
    const bx = THREE.MathUtils.clamp(s.x + w * 0.18, w / 2 + 10, innerWidth - w / 2 - 12);
    const by = Math.max(sayEl.offsetHeight + 62, s.y - 14);
    sayEl.style.transform = `translate(${Math.round(bx - w / 2)}px, ${Math.round(by - sayEl.offsetHeight - 18)}px) rotate(-1deg)`;
    sayEl.style.setProperty('--tx', `${THREE.MathUtils.clamp(s.x - (bx - w / 2), 22, w - 22)}px`);
  });

  // ---------- hotspots: things to tap. A small round label marks each; a hot one blinks. ----------
  const spots = [];
  /** pos() -> [x, y, z]. onTap(spot) runs when tapped. hot: it is the thing to do next. */
  const addSpot = (id, pos, onTap, hot = false) => {
    const spot = { id, pos, onTap, hot, uses: 0, label: hud.label(app, hot ? '!' : '?', css(hot ? P.fire[1] : P.night[6])) };
    spots.push(spot);
    return spot;
  };
  const dropSpot = (id) => {
    for (let i = spots.length - 1; i >= 0; i--) if (!id || spots[i].id === id) {
      spots[i].label.remove();
      spots.splice(i, 1);
    }
  };
  app.onTick((t) => {
    for (const spot of spots) {
      const p = spot.pos();
      spot.label.at(p[0], p[1], p[2]);
      spot.label.place();
      spot.label.el.style.opacity = spot.hot && !blink(t, 3) ? '0.35' : '1';
    }
  });
  // small text that floats at a world point for a moment: the clicker and its answers
  const floats = [];
  const floatText = (text, at, seconds = 1.8, color = P.pale[0]) => {
    const label = hud.label(app, text, css(color));
    label.el.style.borderRadius = '3px';
    label.el.style.padding = '1px 5px';
    label.el.style.height = 'auto';
    floats.push({ label, at, t: seconds });
  };
  app.onTick((t, dt) => {
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.t -= dt;
      f.label.at(f.at[0], f.at[1] + (1.8 - f.t) * 0.25, f.at[2]);
      f.label.place();
      if (f.t <= 0) {
        f.label.remove();
        floats.splice(i, 1);
      }
    }
  });

  // HUD pieces that only some phases use
  const hudBox = document.getElementById('hud');
  const objective = hud.tag('');
  const meters = { alt: hud.meter('Height', 12), spotted: hud.meter('Spotted', 8) };
  const canopyTag = hud.tag('Canopy: sound');
  const showDescentHud = (on) => {
    for (const el of [hudBox.children[1], hudBox.children[2], hudBox.children[3]]) el.style.display = on ? '' : 'none';
  };
  showDescentHud(false);
  let actionButton = null;
  /** One big context button at a time (Stand up, Jump, Cut away, Click ...). Pass null to remove it. */
  const action = (label, onClick) => {
    if (actionButton) actionButton.remove();
    actionButton = null;
    if (!label) return;
    actionButton = hud.button(label, onClick);
    actionButton.classList.add('on');
  };

  // =====================================================================================================================
  // Phase 1: the aircraft
  // =====================================================================================================================
  const C = CABIN;
  const SEAT = {
    taff: { x: -2.5, side: -1 }, reece: { x: -1.5, side: -1 }, lofty: { x: -0.4, side: -1 },
    pryce: { x: -4.2, side: 1 }, joe: { x: -3.1, side: 1 },
  };
  // standing in the aisle, facing the tail: Joe leads, then Taff, Reece, Lofty. Pryce stands aft of the door, facing them.
  const STAND = { joe: -3.3, taff: -2.4, reece: -1.5, lofty: -0.6 };
  const DOOR = { x: (C.door.x0 + C.door.x1) / 2, z: -0.82 };
  const PLATE_X = -3.25;
  const A1 = { step: 'idle', t: 0, examined: 0, wait: 0, flakT: 3 };
  // stores lashed down forward of the men, by the bulkhead: containers and kit bags
  {
    const stores = new THREE.Group();
    plane.body.add(stores);
    for (const [x, side, w] of [[2.2, -1, 1.2], [3.6, -1, 1.0], [4.9, -1, 1.3], [1.5, 1, 1.1], [3.0, 1, 1.3], [4.6, 1, 1.0]]) {
      part(stores, new THREE.CylinderGeometry(0.27, 0.27, w, 8).rotateZ(Math.PI / 2), T(P.olive[3]), x, C.seatY + 0.3, side * C.benchZ);
      for (const s of [-0.3, 0.3]) part(stores, box(0.07, 0.6, 0.6), T(P.mud[2]), x + s * w, C.seatY + 0.3, side * C.benchZ);
    }
    part(stores, box(0.7, 0.5, 0.5), T(P.mud[2]), 5.9, 0.25, -0.75);
    part(stores, box(0.6, 0.36, 0.5), T(P.mud[3]), 5.9, 0.68, -0.75);
  }
  // static lines: a thin strap from each standing man's pack up to the cable, drawn once he has hooked up
  const straps = {};
  for (const id of Object.keys(men)) {
    const strap = new THREE.Mesh(box(0.03, 1, 0.03), T(P.mud[3]));
    strap.visible = false;
    strap.castShadow = false;
    scene.add(strap);
    straps[id] = strap;
  }
  const plate = groundGlow(P.pale[0], 0.9, 0.7, 0.4);
  plate.position.set(PLATE_X, 0.04, 0);
  plate.visible = false;
  plane.body.add(plate);
  const aisleOk = (x, z) => {
    const inAisle = Math.abs(z) <= 0.34 && x > C.x0 + 0.6 && x < C.x1 - 0.8;
    const inDoor = x > C.door.x0 + 0.12 && x < C.door.x1 - 0.12 && z > -1.0 && z <= 0.34;
    return inAisle || inDoor;
  };

  function seatMan(id) {
    const ch = men[id];
    const seat = SEAT[id];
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
    ch.place(seat.x, seat.side * (C.benchZ - 0.16));
    ch.model.root.rotation.z = 0;
  }
  function standMan(id, x, z = 0, yaw = -Math.PI / 2) {
    const ch = men[id];
    ch.stance = 'stand';
    ch.faceYaw = yaw;
    ch.goTo(x, z);
    ch.hooked = true;
  }
  function enterPlane() {
    S.phase = 'plane';
    nightLook();
    plane.group.visible = true;
    map.group.visible = false;
    pasture.group.visible = false;
    for (const id of Object.keys(men)) {
      rings[id].visible = false;
      seatMan(id);
      men[id].hooked = false;
      straps[id].visible = false;
    }
    plane.setLamp('red');
    sky.color.setHex(P.night[4]);
    sky.intensity = 1.0;
    moon.intensity = 1.0;
    // seen a little more from the side than the other phases, so the fuselage runs across the screen
    rig.az = rig.azWant = PLANE_AZ;
    scene.background.setHex(P.night[1]);
    rig.viewWant = narrow() ? 9.5 : 8.6;
    rig.want.set(narrow() ? -1.5 : -1.2, 1.0, 0);
    rig.snap();
    showDescentHud(false);
    objective.set('01:31 · nine minutes out');
    hud.hint('tap a man or a thing to look at it');
    A1.step = 'seated';
    A1.t = 0;
    A1.examined = 0;
    dropSpot();
    // the opening talk
    say('caption', '01:31. Nine minutes.');
    say('lofty', 'Sunday, the Plough does a ham. Whole ham, on the bar, and a knife.');
    say('lofty', 'You cut your own. My mother watches how thick.');
    say('taff', "Don't talk about ham.");
    const look = (id, pos, lines) => addSpot(id, pos, (spot) => {
      const line = lines[Math.min(spot.uses, lines.length - 1)];
      if (spot.uses < lines.length) for (const [who, text] of line) say(who, text);
      spot.uses++;
      if (spot.uses === 1) A1.examined++;
      if (spot.uses >= lines.length) dropSpot(id);
    });
    look('taff', () => chest(men.taff), [
      [['reece', 'He is counting the rivets. He started again at the door.']],
      [['taff', "Four hundred and twelve this side. I don't know why that helps. It helps."]],
    ]);
    look('lofty', () => chest(men.lofty), [[['reece', 'The gun rides across his shoulders. He keeps one hand flat on it, like a dog.']]]);
    look('joe', () => chest(men.joe), [
      [['reece', 'New paybook. New name on it. He has read it more than once.']],
      [['pryce', 'Kent. Name and number.'], ['joe', 'Kent, Joseph. Two-one-four, seven-seven-oh.'], ['pryce', "Again when you're tired. That's when it matters."]],
    ]);
    look('pryce', () => chest(men.pryce), [[['reece', 'He has checked every static line himself. Twice. He is thinking about a third time.']]]);
    look('window', () => [plane.windowPos.x, plane.windowPos.y, plane.windowPos.z + 0.2], [[['reece', 'Cloud, then a gap, then the coast as a line of white. Then cloud.']]]);
    look('lamp', () => [plane.lampPos.x, plane.lampPos.y + 0.1, plane.lampPos.z + 0.2], [[['reece', 'Red. I used to hold trains on that colour. I never had to sit under it.']]]);
  }

  function standUp() {
    if (A1.step !== 'standcue') return;
    A1.step = 'standing';
    A1.t = 0;
    action(null);
    dropSpot();
    reece.stance = 'stand';
    reece.faceYaw = -Math.PI / 2;
    reece.goTo(STAND.reece, 0);
    hud.hint('');
  }
  function hookUp(byPryce) {
    if (A1.step !== 'hook') return;
    dropSpot('cable');
    reece.hooked = true;
    if (byPryce) say('pryce', "I've done yours, Corporal. Don't make it a habit.");
    say('pryce', 'Check equipment.', () => {
      A1.step = 'check';
      hud.hint('tap the man in front to check his kit');
      addSpot('check', () => chest(men.taff), () => {
        dropSpot('check');
        A1.step = 'brief';
        say('taff', 'Five okay. I think. Five okay.');
        say('lofty', "Four okay. You're all there, Corp. Unfortunately.");
        say('pryce', 'Marvaux Halt. Three kilometres up the branch from where we land.');
        say('pryce', 'Points at the west end of the yard. They go before the five-ten does.');
        say('pryce', 'Rally on the gap in the east hedge. One click. Two back.', () => {
          A1.step = 'todoor';
          plate.visible = true;
          hud.hint('tap or hold along the aisle to walk aft');
          objective.set('Stand in the door');
          // the two ahead of him close up to the door
          men.joe.goTo(DOOR.x + 0.25, -0.3);
          men.joe.faceYaw = Math.PI;
          men.taff.goTo(DOOR.x + 0.75, 0);
        });
      }, true);
    });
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
      if (then) then();
    });
  }
  function goGreen() {
    A1.step = 'green';
    A1.t = 0;
    plate.visible = false;
    plane.setLamp('green');
    plane.shake = 0.8;
    hud.theme({ a2: css(P.green[3]) });
    objective.set('Green on');
    say('pryce', 'Green on. Go.');
    exitMan('joe', () => {
      men.taff.goTo(DOOR.x + 0.1, -0.35, () => {
        men.taff.faceYaw = Math.PI;
        A1.step = 'taff';
        A1.t = 0;
        say('taff', "I can't see the ground.");
        addSpot('taff2', () => chest(men.taff), () => sendTaff(true), true);
        hud.hint('tap him');
      });
    });
  }
  function sendTaff(byReece) {
    if (A1.step !== 'taff') return;
    dropSpot('taff2');
    A1.step = 'sill';
    A1.t = 0;
    S.steadied = byReece;
    if (byReece) say('reece', "It's there. It's always been there. Go and find it.");
    else say('pryce', 'Morgan. Out.');
    exitMan('taff');
    hud.hint('walk to the door');
    objective.set('Stand in the door');
  }
  function jump() {
    if (A1.step !== 'atsill') return;
    A1.step = 'gone';
    action(null);
    reece.goTo(DOOR.x, DOOR.z - 0.3);
    S.overflown = A1.t > 10;
    fadeThrough(() => enterDescent());
  }
  function tickPlane(t, dt) {
    A1.t += dt;
    plane.tick(t, dt);
    // flak comes at its own pace, nearer once they are standing
    A1.flakT -= dt;
    if (A1.flakT <= 0) {
      const near = A1.step === 'seated' ? rng.range(0, 0.6) : rng.range(0.2, 1);
      plane.flak(near);
      A1.flakT = rng.range(1.6, 5);
      if (near > 0.45) once('flak', 'taff', 'Was that us?') && say('lofty', "If it was us you wouldn't be asking.");
    }
    if (A1.step === 'seated' && (A1.examined >= 3 || A1.t > 40) && !talking()) {
      A1.step = 'standcue';
      say('pryce', 'Stand up.');
      action('Stand up', standUp);
      addSpot('stand', () => chest(reece), standUp, true);
      hud.hint('stand up');
    }
    if (A1.step === 'standing') {
      // the others follow him up, one after another down the fuselage
      const order = ['lofty', 'taff', 'joe', 'pryce'];
      for (let i = 0; i < order.length; i++) {
        const id = order[i];
        if (A1.t > 0.5 + i * 0.45 && men[id].stance === 'sit') {
          if (id === 'pryce') standMan('pryce', C.door.x0 - 0.45, 0.1, Math.PI / 2);
          else standMan(id, STAND[id]);
        }
      }
      if (A1.t > 2.8 && !reece.moving) {
        A1.step = 'hook';
        A1.t = 0;
        say('pryce', 'Hook up.');
        hud.hint('tap the cable over his head');
        addSpot('cable', () => [reece.x, C.cableY + 0.05, C.cableZ], () => hookUp(false), true);
      }
    }
    if (A1.step === 'hook' && A1.t > 8 && !talking()) hookUp(true);
    if (A1.step === 'todoor') {
      // Lofty stays one pace behind him all the way
      if (Math.abs(men.lofty.x - (reece.x + 0.9)) > 0.15) men.lofty.goTo(reece.x + 0.9, 0);
      if (reece.x < PLATE_X + 0.35) goGreen();
    }
    if (A1.step === 'taff' && A1.t > 3.5 && !talking()) sendTaff(false);
    if (A1.step === 'sill' || A1.step === 'atsill') {
      if (Math.abs(men.lofty.x - (reece.x + 0.9)) > 0.15 && reece.z > -0.5) men.lofty.goTo(Math.min(reece.x + 0.9, -1), 0);
      const atSill = men.taff.gone && Math.hypot(reece.x - DOOR.x, reece.z - DOOR.z) < 0.45;
      if (atSill && A1.step === 'sill') {
        A1.step = 'atsill';
        A1.t = 0;
        reece.faceYaw = Math.PI;
        once('0140', 'caption', '01:40.');
        action('Jump', jump);
        addSpot('jump', () => [DOOR.x, 1.0, -C.halfWidth - 0.5], jump, true);
        hud.hint('jump');
      }
      if (A1.step === 'atsill' && A1.t > 5) once('go', 'pryce', 'Go.');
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
    // the camera keeps him and the door in view; on a narrow screen it follows him closely
    const lead = narrow() ? 0.2 : 0.5;
    rig.want.set(THREE.MathUtils.clamp(reece.x - lead, -4.2, 1.5), 1.0, 0);
  }
  function tapPlane(e) {
    const spot = app.pick(spots, e.x, e.y, (s) => s.pos(), 46);
    if (spot) {
      spot.onTap(spot);
      return;
    }
    walkPlane(e);
  }
  function walkPlane(e) {
    if (!['todoor', 'sill', 'green', 'taff'].includes(A1.step) || !e.ground) return;
    // he cannot pass the man in front, or go forward past the man behind
    const front = !men.taff.gone ? men.taff.x + 0.8 : C.door.x0 + 0.2;
    let x = THREE.MathUtils.clamp(e.ground.x, Math.max(front, A1.step === 'todoor' ? PLATE_X : C.door.x0 + 0.2), STAND.reece + 0.3);
    let z = 0;
    if (men.taff.gone && x < C.door.x1 - 0.1 && e.ground.z < -0.3) {
      x = DOOR.x;
      z = DOOR.z;
    }
    reece.goTo(x, z);
  }

  // =====================================================================================================================
  // Phase 2: the descent
  // =====================================================================================================================
  const HANG = 10;
  const D = { x: 0, z: 0, alt: 1, holed: false, holedT: 0, spotted: 0, t: 0, steer: new THREE.Vector2(), open: 0, done: false };
  const myCanopy = canopy(app, P, 1);
  myCanopy.visible = false;
  scene.add(myCanopy);
  const hole = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 4), T(P.night[0]));
  hole.position.set(0.9, 5.3, 0.6);
  hole.visible = false;
  myCanopy.add(hole);
  // where he will come down: a dark disc with a pale ring, lying on the map straight below him
  const below = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.1, 14).rotateX(-Math.PI / 2), G(P.pale[0], 1.1));
  // drawn over the map whatever is in the way, so a hedge or a roof never cuts it
  below.material = below.material.clone();
  below.material.depthTest = false;
  below.renderOrder = 5;
  below.visible = false;
  scene.add(below);
  // the others in the air: a canopy and a small dark figure each, at fixed offsets that drift
  const others = [];
  for (const [id, ox, oy, oz] of [['joe', 9, -3.6, -7], ['taff', -8, -1.8, -10], ['lofty', -11, 3.0, 6], ['pryce', 8, 5.0, 10]]) {
    const g = new THREE.Group();
    const c = canopy(app, P, 0.62);
    g.add(c);
    part(g, box(0.4, 0.7, 0.3), T(P.olive[2]), 0, -0.2, 0);
    part(g, box(0.34, 0.6, 0.26), T(P.olive[1]), 0, -0.8, 0);
    g.visible = false;
    scene.add(g);
    others.push({ id, g, ox, oy, oz });
  }
  // an aircraft on fire, crossing low and going in beyond the hedge
  const burning = new THREE.Group();
  part(burning, box(9, 1.2, 1.6), T(P.night[1]), 0, 0, 0);
  part(burning, box(2.2, 0.3, 12), T(P.night[1]), 0.6, 0, 0);
  part(burning, box(1.6, 1.0, 1.6), G(P.fire[0], 1.6), 0.6, 0.3, 3);
  part(burning, box(3.0, 0.7, 0.9), G(P.fire[1], 1.5), -2.4, 0.5, 3);
  burning.visible = false;
  map.group.add(burning);

  function enterDescent(opts = {}) {
    S.phase = 'descent';
    nightLook();
    plane.group.visible = false;
    pasture.group.visible = false;
    map.group.visible = true;
    dropSpot();
    action(null);
    for (const id of Object.keys(men)) {
      rings[id].visible = false;
      men[id].root.visible = id === 'reece';
      straps[id].visible = false;
      men[id].gone = false;
    }
    D.x = -40 + (S.overflown ? 16 : 0);
    D.z = -8;
    D.alt = opts.alt ?? 1;
    D.holed = false;
    D.spotted = 0;
    D.t = 0;
    D.done = false;
    D.steer.set(0, 0);
    reece.stop();
    reece.stance = 'hang';
    reece.pose = { ...STANCES.hang };
    reece.groundY = () => HANG;
    reece.blocked = () => false;
    reece.faceYaw = ISO_AZ + Math.PI;
    reece.yaw = reece.faceYaw;
    reece.armsLocked = true;
    reece.place(0, 0);
    myCanopy.visible = true;
    hole.visible = false;
    below.visible = true;
    for (const o of others) o.g.visible = true;
    sky.color.setHex(P.night[4]);
    sky.intensity = 3.2;
    moon.intensity = 2.6;
    rig.az = rig.azWant = ISO_AZ;
    scene.background.setHex(P.night[0]);
    rig.viewWant = narrow() ? 30 : 24;
    rig.want.set(0, 4.3, 0);
    rig.snap();
    showDescentHud(true);
    canopyTag.set('Canopy: sound');
    objective.set('Steer for the marked pasture');
    hud.hint('hold on the side you want to drift toward · keep out of the light and away from the guns');
    say('caption', 'The noise stops. That is the strange part.');
    say('caption', 'Marsh to the south, shining. Ditches. One hedge with a gap in it.');
  }
  function tickDescent(t, dt) {
    map.tick(t, dt);
    if (D.done) return;
    D.t += dt;
    D.open = Math.min(1, D.t / 0.5);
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
    // sway under the canopy, a little more when it is holed
    const sway = Math.sin(t * 1.7) * (D.holed ? 0.16 : 0.08);
    reece.model.root.rotation.z = sway + D.steer.x * 0.12;
    reece.model.armL.up.rotation.x = -2.9;
    reece.model.armR.up.rotation.x = -2.9;
    reece.model.armL.fo.rotation.x = -0.2;
    reece.model.armR.fo.rotation.x = -0.2;
    myCanopy.position.set(0, HANG + 1.45, 0);
    myCanopy.rotation.z = sway * 0.6 - D.steer.x * 0.2;
    myCanopy.rotation.x = D.steer.y * 0.2;
    myCanopy.scale.set(stepped(D.open, 4), 0.4 + 0.6 * stepped(D.open, 4), stepped(D.open, 4));
    for (const o of others) {
      const k = 1 + fallen * 0.25;
      o.g.position.set(o.ox * k + Math.sin(t * 0.4 + o.ox) * 1.5, HANG + 1 + o.oy + Math.sin(t * 0.3 + o.oz) * 0.6, o.oz * k + Math.cos(t * 0.33 + o.oy) * 1.5);
      o.g.rotation.z = Math.sin(t * 1.5 + o.ox) * 0.08;
    }
    // the burning aircraft, once, a third of the way down
    const bt = D.t - 11;
    burning.visible = bt > 0 && bt < 9;
    if (burning.visible) {
      burning.position.set(-70 + bt * 20, 60 - bt * 6.5, 48 + bt * 2);
      burning.rotation.z = -0.25;
      burning.children[2].visible = blink(t, 9);
      burning.children[3].visible = blink(t, 6);
    }
    // tracer: in a lane while it fires, and still high enough to be in it, holes the canopy
    D.holedT -= dt;
    let nearest = 999;
    for (const lane of map.lanes) {
      const d = Math.hypot(lane.x - D.x, lane.z - D.z);
      nearest = Math.min(nearest, d);
      if (lane.state !== 'quiet' && d < 46) once('tracer', 'caption', 'Tracer climbs slowly until it is close.');
      if (lane.state === 'fire' && d < 8 && D.alt > 0.14 && D.holedT <= 0) {
        D.holed = true;
        D.holedT = 4;
        hole.visible = true;
        canopyTag.set('Canopy: holed', true);
        once('holed', 'caption', 'A hole the size of a plate. The ground comes faster.');
      }
    }
    // the searchlight: time spent in it is time somebody on the ground spends counting canopies
    const inLight = Math.hypot(map.light.x - D.x, map.light.z - D.z) < map.light.r && D.alt > 0.08;
    D.spotted = THREE.MathUtils.clamp(D.spotted + (inLight ? dt * 0.4 : 0), 0, 1);
    if (inLight) once('light', 'caption', 'The light finds me and stays. I am very easy to count.');
    if (D.t > 7) once('train', 'caption', 'A lamp on the branch line, moving north. Something is running tonight.');
    if (D.alt < 0.14) once('feet', 'caption', 'Feet together.');
    meters.alt.set(D.alt);
    meters.spotted.set(D.spotted);
    // the camera frames both the man and the ground under him, and closes in as they meet
    rig.want.set(0, gy + (HANG - gy) * 0.5 + 0.8, 0);
    rig.viewWant = (narrow() ? 31 : 25) - fallen * 6;
    if (D.alt <= 0) {
      D.done = true;
      fadeThrough(() => enterField({ x: D.x, z: D.z, hard: D.holed, spotted: D.spotted }));
    }
  }
  function steerDescent(e) {
    // the point under the finger at his own height, seen from wherever the camera is now
    const at = app.groundAt(e.x, e.y, HANG);
    if (!at) return;
    const len = Math.hypot(at.x, at.z);
    if (len < 0.8) D.steer.set(0, 0);
    else D.steer.set(at.x / len, at.z / len).multiplyScalar(Math.min(1, len / 6));
  }

  // =====================================================================================================================
  // Phase 3: the pasture
  // =====================================================================================================================
  const F = { step: 'down', slowT: 0, found: [], hard: false, spotted: 0, zone: 'lofty', hear: 34, clickT: 0 };
  const myChute = new THREE.Mesh(new THREE.SphereGeometry(2.3, 10, 5).scale(1, 0.13, 0.8), T(P.pale[0]));
  myChute.visible = false;
  myChute.castShadow = true;
  scene.add(myChute);
  // Joe's canopy, caught across the hedge above him
  const joeChute = canopy(app, P, 0.9, false);
  joeChute.visible = false;
  scene.add(joeChute);
  const SLOT = [[-1.3, -1.1], [1.2, -1.4], [0, -2.4], [-1.8, -2.6]];
  // a ring on the ground under each man in the dark field: pale for the player, the speaker's colour for each man found
  const rings = {};
  for (const id of Object.keys(men)) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.64, 14).rotateX(-Math.PI / 2), G(WHO[id].accent, id === 'reece' ? 1.0 : 0.75));
    ring.visible = false;
    scene.add(ring);
    rings[id] = ring;
  }

  function enterField(landing = {}) {
    S.phase = 'field';
    plane.group.visible = false;
    map.group.visible = false;
    pasture.group.visible = true;
    myCanopy.visible = false;
    below.visible = false;
    for (const o of others) o.g.visible = false;
    dropSpot();
    action(null);
    showDescentHud(false);
    const A = PASTURE;
    F.hard = !!landing.hard;
    F.spotted = landing.spotted || 0;
    F.found = [];
    // a scattered stick: if he was seen coming down, the others have gone to ground further off and answer from less far
    const scatter = F.spotted >= 0.5;
    F.hear = scatter ? 24 : 34;
    S.scattered = scatter;
    const lx = THREE.MathUtils.clamp(landing.x ?? -12, A.x0 + 3, A.x1 - 6);
    const lz = THREE.MathUtils.clamp(landing.z ?? -4, A.z0 + 3, A.z1 - 4);
    S.accuracy = Math.round(Math.hypot((landing.x ?? lx) - lx, (landing.z ?? lz) - lz));
    const wet = pasture.wet(lx, lz);
    F.marsh = wet;
    // which of them is nearest decides who he finds first, and what that man says about the landing
    F.zone = ['lofty', 'taff', 'joe'].sort((a, b) => Math.hypot(A[a].x - lx, A[a].z - lz) - Math.hypot(A[b].x - lx, A[b].z - lz))[0];
    for (const id of Object.keys(men)) {
      const ch = men[id];
      ch.root.visible = false;
      ch.stop();
      ch.armsLocked = false;
      ch.model.root.rotation.z = 0;
      ch.groundY = pasture.groundY;
      ch.blocked = pasture.blocked;
      ch.gait = 'walk';
      ch.speed = 3.0;
      ch.found = false;
      ch.revealed = false;
      ch.hooked = false;
      ch.lift = 0;
      if (id === 'reece') continue;
      const push = scatter && id !== 'pryce' && id !== 'taff' ? 1.18 : 1;
      ch.stance = id === 'pryce' ? 'stand' : 'kneel';
      ch.pose = { ...STANCES[ch.stance] };
      ch.faceYaw = Math.atan2(lx - A[id].x, lz - A[id].z);
      ch.yaw = ch.faceYaw;
      ch.place(THREE.MathUtils.clamp(A[id].x * push, A.x0 + 1.5, A.x1 - 1.5), THREE.MathUtils.clamp(A[id].z * push, A.z0 + 2, A.z1 - 1));
    }
    // Joe came down in the hedge and is hanging in his harness, boots a foot off the ground
    men.joe.place(A.joe.x - 1.2, A.joe.z);
    men.joe.lift = 0.85;
    men.joe.stance = 'hang';
    men.joe.pose = { ...STANCES.hang };
    men.joe.armsLocked = true;
    men.joe.faceYaw = Math.PI / 2;
    men.joe.yaw = Math.PI / 2;
    joeChute.position.set(men.joe.x - 1.2, pasture.groundY(men.joe.x, men.joe.z) - 0.9, men.joe.z);
    joeChute.rotation.z = 0.75;
    joeChute.visible = true;
    reece.root.visible = true;
    reece.stance = 'kneel';
    reece.pose = { ...STANCES.kneel };
    reece.faceYaw = null;
    reece.place(lx, lz);
    myChute.position.set(lx - 2.2, pasture.groundY(lx - 2.2, lz + 0.8) + 0.2, lz + 0.8);
    myChute.visible = true;
    // khaki smocks: against the grass they read as men once there is light to see them by
    uniform.top.color.setHex(MORNING.mud[5]);
    uniform.pants.color.setHex(MORNING.mud[4]);
    F.clock = landing.clock ?? 0;
    F.clockHeld = landing.clock !== undefined;
    day.refresh();
    day.set(F.clock);
    rig.viewWant = narrow() ? 18 : 13.5;
    rig.want.set(lx, 1.2, lz);
    rig.snap();
    objective.set('Cut away the canopy');
    hud.hint('');
    F.step = 'down';
    if (F.hard) say('caption', 'Down. Everything arrives at once.');
    else if (wet) say('caption', 'Down, and then further down. The marsh keeps my boots.');
    else say('caption', 'Grass. Water under the grass. Down.');
    F.slowT = F.hard ? 15 : wet ? 10 : 0;
    action('Cut away', cutAway);
    addSpot('chute', () => [myChute.position.x, myChute.position.y + 0.5, myChute.position.z], cutAway, true);
  }
  function cutAway() {
    if (F.step !== 'down') return;
    F.step = 'search';
    dropSpot('chute');
    reece.stance = 'stand';
    objective.set('Find the others · 0 of 4');
    hud.hint('tap or hold to walk · Click, and wait for two back');
    say('caption', 'One click. Wait for two.');
    action('Click', click);
    const A = PASTURE;
    const look = (id, pos, lines) => addSpot(id, pos, (spot) => {
      for (const [who, text] of lines()) say(who, text);
      dropSpot(spot.id);
    });
    look('silk', () => [myChute.position.x, myChute.position.y + 0.5, myChute.position.z], () => [['reece', 'Silk. In a month somebody here will be wearing it.']]);
    look('cow', () => [A.cow.x, pasture.groundY(A.cow.x, A.cow.z) + 1, A.cow.z], () => [['reece', 'It was dead before tonight. I am glad of that, which is a strange thing to be glad of.']]);
    look('ditch', () => [-12, pasture.groundY(-12, -11.2) + 0.6, -11.2], () => [['reece', 'Cut straight, kept clear. Somebody loves this field.']]);
    look('willow', () => [A.willow.x, pasture.groundY(A.willow.x, A.willow.z) + 2.6, A.willow.z + 0.8], () => [['reece', 'A pollard willow. Somebody cuts it every few years, and means to again.']]);
    look('bundle', () => [A.bundle.x, pasture.groundY(A.bundle.x, A.bundle.z) + 0.9, A.bundle.z], () => [['reece', "The gun's container, with its lamp still going. Lofty will want this more than he wants me."]]);
    look('sign', () => [A.signpost.x, pasture.groundY(A.signpost.x, A.signpost.z) + 2.6, A.signpost.z], () => (men.joe.found
      ? [['joe', '"Marvaux, three. Halt, two and a half." They have painted the old name out and it is still the nearer one.'], ['lofty', 'You read that quick.'], ['joe', 'It is a short sign.']]
      : [['reece', 'Two arms and a name painted out. I cannot read the rest in this light.']]));
  }
  function click() {
    if (F.step !== 'search' || F.clickT > 0) return;
    F.clickT = 1.6;
    floatText('click', chest(reece), 1.2);
    let answered = false;
    for (const id of ['lofty', 'taff', 'joe', 'pryce']) {
      const ch = men[id];
      if (ch.found) continue;
      // the sergeant keeps quiet until the others are in
      if (id === 'pryce' && F.found.length < 3) continue;
      if (dist(ch, reece) > F.hear) continue;
      answered = true;
      F.pending = F.pending || [];
      F.pending.push({ ch, t: 0.7 + F.pending.length * 0.25 });
    }
    if (!answered) once('noanswer', 'caption', 'Nothing. Wind. Somewhere a cow.');
  }
  function find(id) {
    const ch = men[id];
    ch.found = true;
    ch.revealed = true;
    F.found.push(id);
    // each man found brings the morning on, so the light keeps pace with the regroup
    F.clock = Math.max(F.clock, [0.3, 0.5, 0.7, 0.88][F.found.length - 1]);
    objective.set(`Find the others · ${F.found.length} of 4`);
    if (id === 'lofty') {
      if (F.hard && F.zone === 'lofty') say('lofty', 'You came down like a sack of coal, Corp. I heard it from here.');
      else say('lofty', "Two clicks. That's me. I've been clicking at a cow for five minutes.");
      say('lofty', "I landed on the gun. The gun's fine. Don't ask about me.");
      ch.stance = 'stand';
    }
    if (id === 'taff') {
      say('taff', "Corp! Corp, I'm in a hole. It's the best hole I've ever been in.");
      say('taff', 'I went down pits at fifteen. Half a mile of rock on top, never minded. That, up there, I mind.');
      ch.stance = 'stand';
    }
    if (id === 'joe') {
      say('joe', 'Two clicks. I was beginning to think I had the only one that worked.');
      say('joe', 'I would get down, Corporal, but the hedge has not finished with me.');
      F.step = 'cutjoe';
      action('Cut him down', () => {
        if (F.step !== 'cutjoe') return;
        F.step = 'search';
        ch.lift = 0;
        ch.armsLocked = false;
        ch.stance = 'stand';
        joeChute.rotation.z = 1.1;
        say('joe', 'Thank you. I shall tell nobody how that looked.');
        action('Click', click);
      });
      return;
    }
  }
  function formUp() {
    F.step = 'formup';
    action(null);
    dropSpot();
    reece.stop();
    hud.hint('');
    say('pryce', 'Five. Good.');
    if (S.scattered) say('pryce', 'They had a light on us coming down. They know roughly how many. So we go now.');
    say('lofty', 'Which way is the war, Sarge?');
    say('pryce', "Through the gap. Lane to the crossing, then up the branch. The halt is three kilometres and we have the dark for two of them.");
    say('pryce', 'Reece behind me. Bell, then Kent. Morgan, watch our backs.');
    say('caption', '02:05. Three hours and five minutes to the train.', () => {
      F.step = 'end';
      objective.set('Marvaux Halt · 3 km up the line');
      const first = WHO[F.found[0]].name;
      hud.panel(`<b>Move in</b><br>to be continued<br><br>landed ${S.accuracy ? S.accuracy + ' m off the pasture' : 'on the pasture'}${F.hard ? ', hard' : ''}<br>first man found: ${first}<br>${S.scattered ? 'seen coming down' : 'not seen coming down'}`);
      action('Restart', () => location.reload());
    });
  }
  function tickField(t, dt) {
    pasture.tick(t, dt);
    // the sunrise: about seventy-five seconds from landing to clear morning. It waits for him at first (it will not get
    // far ahead of the regroup), creeps if he dawdles, and is pulled on by every man he finds.
    if (!F.clockHeld) {
      const cap = F.step === 'down' ? 0.08 : Math.min(1, 0.42 + F.found.length * 0.15);
      F.clock = Math.min(1, F.clock + (dt / 75) * (F.clock < cap ? 1 : 0.12));
    }
    day.set(F.clock);
    if (F.clock > 0.47) once('firstlight', 'caption', 'First light. Sooner than I wanted it.');
    F.clickT -= dt;
    F.slowT -= dt;
    // wet ground and a hard landing both slow him
    reece.speed = 3.3 * pasture.slow(reece.x, reece.z) * (F.slowT > 0 ? 0.5 : 1);
    reece.gait = F.slowT > 0 || pasture.slow(reece.x, reece.z) < 1 ? 'trudge' : 'walk';
    if (F.pending) {
      for (let i = F.pending.length - 1; i >= 0; i--) {
        const p = F.pending[i];
        p.t -= dt;
        if (p.t > 0) continue;
        p.ch.revealed = true;
        floatText('click-clack', chest(p.ch), 2.4, p.ch.who.accent);
        F.pending.splice(i, 1);
      }
      if (!F.pending.length) F.pending = null;
    }
    if (F.found.length === 3 && F.step === 'search' && once('three', 'caption', 'Three. The sergeant will be at the gap. He will have been there some time.')) objective.set('Rally on the gap in the east hedge');
    const followers = F.found.filter((id) => id !== 'pryce');
    for (const id of ['lofty', 'taff', 'joe', 'pryce']) {
      const ch = men[id];
      const d = dist(ch, reece);
      if (!ch.revealed && d < 12 && (id !== 'pryce' || F.found.length >= 3)) ch.revealed = true;
      ch.root.visible = ch.revealed;
      if (id === 'joe') joeChute.visible = true;
      if (ch.lift) ch.model.root.position.y += ch.lift;
      if (ch.armsLocked) {
        ch.model.armL.up.rotation.x = -2.8;
        ch.model.armR.up.rotation.x = -2.7;
      }
      if (F.step === 'search' && !ch.found && ch.revealed && d < 2.8 && !talking()) {
        if (id === 'pryce') {
          if (F.found.length >= 3) {
            find('pryce');
            formUp();
          }
        } else find(id);
      }
      // found men fall in behind him and keep up
      const slot = followers.indexOf(id);
      if (ch.found && slot >= 0 && !ch.lift && F.step !== 'formup' && F.step !== 'end') {
        const fx = reece.x + SLOT[slot][0] * Math.cos(reece.yaw) + SLOT[slot][1] * Math.sin(reece.yaw);
        const fz = reece.z - SLOT[slot][0] * Math.sin(reece.yaw) + SLOT[slot][1] * Math.cos(reece.yaw);
        if (Math.hypot(fx - ch.x, fz - ch.z) > 1.2) ch.goTo(fx, fz);
        ch.speed = reece.speed * 1.05 + 0.3;
        ch.gait = 'walk';
      }
    }
    for (const id of Object.keys(men)) {
      const ch = men[id];
      // the rings are for the dark: once there is light to see the men by, they go
      rings[id].visible = ch.root.visible && (id === 'reece' || ch.found) && F.clock < 0.62;
      rings[id].position.set(ch.x, pasture.groundY(ch.x, ch.z) + 0.07, ch.z);
    }
    rig.want.set(reece.x, 1.2 + reece.y, reece.z);
  }
  function tapField(e) {
    const spot = app.pick(spots, e.x, e.y, (s) => s.pos(), 44);
    if (spot) {
      spot.onTap(spot);
      return;
    }
    walkField(e);
  }
  function walkField(e) {
    if (F.step !== 'search' || !e.ground) return;
    reece.stance = 'stand';
    reece.goTo(THREE.MathUtils.clamp(e.ground.x, PASTURE.x0 + 0.6, PASTURE.x1 + 2), THREE.MathUtils.clamp(e.ground.z, PASTURE.z0 + 0.6, PASTURE.z1 + 2.5));
  }

  // ---------- input: one finger does whatever the phase needs ----------
  pointerInput(app, {
    onTap: (e) => {
      if (fade.t >= 0) return;
      if (S.phase === 'plane') tapPlane(e);
      else if (S.phase === 'field') tapField(e);
    },
    onHold: (e) => {
      if (fade.t >= 0) return;
      if (S.phase === 'descent') steerDescent(e);
      else if (e.seconds > 0.25 && S.phase === 'plane') walkPlane(e);
      else if (e.seconds > 0.25 && S.phase === 'field') walkField(e);
    },
    onRelease: () => D.steer.set(0, 0),
  });

  // ---------- the frame ----------
  app.onTick((t, dt) => {
    if (S.phase === 'plane') tickPlane(t, dt);
    else if (S.phase === 'descent') tickDescent(t, dt);
    else tickField(t, dt);
    // fade: up in four steps, swap the scene in the dark, down in four steps
    if (fade.t >= 0) {
      fade.t += dt;
      if (fade.t >= 0.5 && !fade.done) {
        fade.done = true;
        fade.mid();
      }
      const k = fade.t < 0.5 ? fade.t / 0.5 : 1 - (fade.t - 0.6) / 0.5;
      fadeEl.style.opacity = String(stepped(Math.min(1, k), 4));
      if (fade.t > 1.1) {
        fade.t = -1;
        fadeEl.style.opacity = '0';
      }
    }
    const k = 1 - Math.exp(-dt * rig.rate);
    rig.target.lerp(rig.want, k);
    rig.view += (rig.viewWant - rig.view) * k;
    rig.az += (rig.azWant - rig.az) * Math.min(1, dt * 8);
    placeCamera();
    if (S.phase === 'field') day.follow(rig.target, t);
  });

  // ---------- debug handle: jump straight to a phase, and a few shortcuts for the headless driver ----------
  S.rig = rig;
  S.plane = A1;
  S.descent = D;
  S.field = F;
  S.spots = spots;
  S.map = map;
  S.say = say;
  S.goto = (phase, opts = {}) => {
    speech.queue.length = 0;
    speech.line = null;
    sayEl.classList.remove('on');
    hud.panel(null);
    fade.t = -1;
    fadeEl.style.opacity = '0';
    if (phase === 'plane') enterPlane();
    if (phase === 'descent') enterDescent(opts);
    if (phase === 'field') enterField(opts);
  };
  /** Tap a hotspot by id, as a finger would. */
  S.tapSpot = (id) => {
    const spot = spots.find((s) => s.id === id);
    if (spot) spot.onTap(spot);
    return !!spot;
  };
  S.skipTalk = () => {
    while (speech.line || speech.queue.length) {
      const line = speech.line || speech.queue.shift();
      speech.line = null;
      if (line.then) line.then();
    }
    sayEl.classList.remove('on');
  };
  S.actions = { standUp, jump, cutAway, click };
  S.day = day;
  /** Scrub the sunrise: 0 night .. 1 morning. It stays where it is put; pass null to let it run again. */
  S.setClock = (v) => {
    F.clockHeld = v !== null;
    if (v !== null) F.clock = v;
  };

  enterPlane();
  return app;
}
