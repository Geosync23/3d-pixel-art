// A TEST HOST for the combat module: a compact mock of a railway halt, reached only by the debug address #ww2-halt
// (or #ww2-halt-hold, -protect, -noinput, -restart for the variants below). It is not a level and not a tab: it exists
// so the things a real level will ask of the module are exercised here first.
//
// What it puts in front of the module:
//   a platform (raised ground), a signal box with a balcony gun and a balcony rifleman three metres up (raised posts),
//   six pre-dug enemy foxholes the section can capture, a coal stage, a goods shed, a mined verge (one strip unrevealed,
//   one revealed), eleven defenders in groups (foxholes, coal, shed, box), a wave of three from the east, a section of
//   four (Joe is the gunner, Taff digs fastest), and objectives in sequence: silence the gun, take three foxholes,
//   reach the signal-box steps.
// Four ways in: north along the hedge past the hidden mines, straight up the middle under the gun, south round the wall
// and the coal stage, and the far south edge round the marked mines to the goods shed.
import * as THREE from 'three';
import { createFight, createFightCamera, createFightHud, createOrderBar, coverFromLandscape } from './combat/index.js';
import { rifle, makeCtx } from '../model-kit.js';
import { createApp, batcher, heightField, character, caption, hud, css } from './kit.js';
import { WW2_LOOKS, flat } from './palettes.js';

const BOUNDS = { x0: -22, x1: 26, z0: -12, z1: 12 };
// the six foxholes the defenders start in; the first three are the ones to take
const HOLES = [[3.0, -8.6], [4.6, -4.6], [3.6, -0.6], [4.8, 3.4], [3.2, 7.4], [8.6, 9.6]];
const PLATFORM = { x0: 8, x1: 23, z0: -3.2, z1: -0.6, h: 0.9 };
const BOX = { x0: 20.2, x1: 23.6, z0: -9.4, z1: -5.8, h: 3.0 };
const SHED = { x0: 14, x1: 20, z0: 7, z1: 11, h: 3.4 };
const BALCONY = { x: 19.3, zGun: -7.2, zRifle: -8.7, height: 3.0 };
const STEPS = { x: 19.4, z: -4.6 };
const MINES = [{ rect: { x0: -2.5, x1: 1, z0: -11.5, z1: -5.5 } }, { rect: { x0: -1, x1: 2, z0: 8.4, z1: 11.6 }, revealed: true }];

export function haltTest(options = []) {
  const variant = options[0] || '';
  const LOOK = WW2_LOOKS.bocage;
  const P = LOOK.ramps;
  hud.theme({ a1: css(P.fire[2]), a2: css(P.sky[4]), ui: css(P.sky[6]), uiline: css(P.sky[3]), paper: '#e9e2cf' });
  const app = createApp({
    name: 'ww2-halt',
    seed: 44,
    palette: flat(P),
    lines: 480,
    viewHeight: (aspect) => (aspect < 1 ? 25 : 23),
    target: new THREE.Vector3(-14, 1, 0),
    background: P.olive[0],
    look: LOOK.grade,
  });
  const { scene, T } = app;
  scene.add(new THREE.HemisphereLight(LOOK.hemi[0], LOOK.hemi[1], LOOK.hemi[2]));
  const sun = new THREE.DirectionalLight(LOOK.sun[0], LOOK.sun[1]);
  sun.position.set(...LOOK.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 26, bottom: -26, far: 90 });
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.05;
  scene.add(sun);

  // ---- ground: flat, with the start ditch, the foxholes and the platform as real relief ----
  const pit = (x, z, px, pz, rx, rz) => {
    const d = (Math.abs((x - px) / rx) ** 3 + Math.abs((z - pz) / rz) ** 3) ** (1 / 3);
    return THREE.MathUtils.clamp((1 - d) / 0.22, 0, 1);
  };
  const groundY = (x, z) => {
    let y = 0;
    // the ditch the section starts in, along x = -19
    const ditch = THREE.MathUtils.clamp((1.1 - Math.abs(x + 19)) / 0.35, 0, 1) * (Math.abs(z) < 10 ? 1 : 0);
    y -= ditch * 1.05;
    for (const [hx, hz] of HOLES) y -= pit(x, z, hx, hz, 1.5, 1.25) * 1.1;
    if (x > PLATFORM.x0 && x < PLATFORM.x1 && z > PLATFORM.z0 && z < PLATFORM.z1) y = PLATFORM.h;
    return y;
  };
  const tone = (x, z) => {
    if (groundY(x, z) < -0.2) return P.mud[1];
    if (x > PLATFORM.x0 && x < PLATFORM.x1 && z > PLATFORM.z0 && z < PLATFORM.z1) return P.sky[4];
    // the track bed north of the platform, a cinder yard round the buildings, grass elsewhere
    if (z > -5.6 && z < -3.2) return (Math.floor(x * 1.2) % 2 ? P.mud[3] : P.mud[2]);
    if (x > 10) return ((Math.floor(x) + Math.floor(z)) % 3 ? P.mud[4] : P.mud[5]);
    return ((Math.floor(x * 0.7) + Math.floor(z * 0.9)) % 4 ? P.olive[3] : P.olive[4]);
  };
  heightField(scene, { width: 110, depth: 80, cell: 0.4, height: groundY, color: tone, material: T(0xffffff, { vertexColors: true }) }).mesh.castShadow = true;

  // ---- scenery (boxes): rails, platform face, signal box with its balcony, goods shed, coal stage, wagon, wall, crates ----
  const K = batcher(scene);
  for (const z of [-4.9, -3.9]) K.box(70, 0.12, 0.14, T(P.sky[2]), 0, 0.08, z);
  for (let x = -30; x < 34; x += 1.3) K.box(0.3, 0.08, 1.7, T(P.mud[1]), x, 0.04, -4.4);
  K.box(PLATFORM.x1 - PLATFORM.x0, PLATFORM.h, 0.2, T(P.sky[2]), (PLATFORM.x0 + PLATFORM.x1) / 2, PLATFORM.h / 2, PLATFORM.z0);
  K.box(PLATFORM.x1 - PLATFORM.x0, PLATFORM.h, 0.2, T(P.sky[3]), (PLATFORM.x0 + PLATFORM.x1) / 2, PLATFORM.h / 2, PLATFORM.z1);
  K.box(0.2, PLATFORM.h, PLATFORM.z1 - PLATFORM.z0, T(P.sky[3]), PLATFORM.x0, PLATFORM.h / 2, (PLATFORM.z0 + PLATFORM.z1) / 2);
  // signal box: brick base, a glazed cabin on top, a balcony along its west side on brackets, steps down to the south
  const bx = (BOX.x0 + BOX.x1) / 2;
  const bz = (BOX.z0 + BOX.z1) / 2;
  K.box(BOX.x1 - BOX.x0, BOX.h, BOX.z1 - BOX.z0, T(P.fire[0]), bx, BOX.h / 2, bz);
  K.box(BOX.x1 - BOX.x0 + 0.3, 1.9, BOX.z1 - BOX.z0 + 0.3, T(P.sky[5]), bx, BOX.h + 0.95, bz);
  K.box(BOX.x1 - BOX.x0 + 0.9, 0.25, BOX.z1 - BOX.z0 + 0.9, T(P.sky[1]), bx, BOX.h + 2.0, bz);
  K.box(1.6, 0.2, BOX.z1 - BOX.z0, T(P.mud[2]), BALCONY.x, BALCONY.height - 0.1, bz);
  K.box(0.12, 0.9, BOX.z1 - BOX.z0, T(P.mud[1]), BALCONY.x - 0.7, BALCONY.height + 0.45, bz);
  for (const z of [BOX.z0 + 0.3, bz, BOX.z1 - 0.3]) K.box(0.12, BALCONY.height, 0.12, T(P.mud[1]), BALCONY.x - 0.6, BALCONY.height / 2, z);
  for (let i = 0; i < 6; i++) K.box(1.0, 0.18, 0.4, T(P.mud[2]), STEPS.x, 0.25 + i * 0.5, BOX.z1 + 1.3 - i * 0.28);
  // goods shed, coal stage (a low timber staging heaped with coal), a wagon on the siding, a field wall, crates, a cart
  K.box(SHED.x1 - SHED.x0, SHED.h, SHED.z1 - SHED.z0, T(P.mud[3]), (SHED.x0 + SHED.x1) / 2, SHED.h / 2, (SHED.z0 + SHED.z1) / 2);
  K.box(SHED.x1 - SHED.x0 + 0.6, 0.3, SHED.z1 - SHED.z0 + 0.6, T(P.sky[1]), (SHED.x0 + SHED.x1) / 2, SHED.h + 0.15, (SHED.z0 + SHED.z1) / 2);
  K.box(4, 1.0, 2, T(P.mud[2]), 12, 0.5, 4.6);
  K.box(3.6, 0.5, 1.6, T(P.sky[0]), 12, 1.2, 4.6);
  K.box(5, 2.2, 2.2, T(P.mud[2]), -8, 1.5, -7.6);
  K.box(5.2, 0.3, 2.3, T(P.sky[1]), -8, 0.35, -7.6);
  for (let z = 2; z < 8; z += 0.8) K.box(0.6, 1.05 + ((z * 7) % 3) * 0.04, 0.78, T(Math.floor(z * 3) % 2 ? P.sky[3] : P.sky[4]), -10, 0.52, z + 0.4);
  for (const [x, z] of [[-3, 0], [-4, 5.2], [0, -2.4]]) K.box(1.2, 0.9, 1.2, T(P.mud[5]), x, 0.45, z);
  K.box(2.6, 1.1, 1.4, T(P.mud[3]), -13, 0.55, -3);
  // sandbags on the west lip of each foxhole
  for (const [hx, hz] of HOLES) for (let i = -1; i <= 1; i++) K.box(0.34, 0.3, 0.66, T(i ? P.mud[6] : P.mud[5]), hx - 1.9, 0.15, hz + i * 0.7);
  K.flush();

  // ---- the fight, as data ----
  const blockers = [
    { ...BOX },
    { ...SHED, block: true },
    // the lips of the foxholes: they stop rounds, a man steps over them
    ...HOLES.map(([hx, hz]) => ({ x0: hx - 2.1, x1: hx - 1.7, z0: hz - 1.05, z1: hz + 1.05, h: 0.45, solid: false })),
  ];
  const features = [
    // 0..6: the ditch the section starts in (ground cover every 3 m along it)
    { kind: 'ditch', points: [[-19, -9], [-19, 9]], every: 3, noEnemy: true },
    // then the wall, the wagon, three crates and the cart on the way up
    { kind: 'wall', points: [[-10, 2.4], [-10, 8]] },
    { kind: 'wagon', x: -8, z: -7.6 },
    { kind: 'crate', x: -3, z: 0 }, { kind: 'crate', x: -4, z: 5.2 }, { kind: 'crate', x: 0, z: -2.4 },
    { kind: 'cart', x: -13, z: -3 },
    // the six foxholes, the coal stage, and the corners of the shed
    ...HOLES.map(([x, z], i) => ({ kind: 'foxhole', x, z, id: 'hole' + i })),
    { kind: 'logs', x: 12, z: 4.6, height: 1.2, id: 'coal' },
    { kind: 'crate', x: 13.2, z: 6.2, id: 'shedA' }, { kind: 'crate', x: 13.2, z: 11.4, id: 'shedB' },
  ];
  const covers = coverFromLandscape(features, { heightAt: groundY, axis: { x: 1, z: 0 }, bounds: BOUNDS });
  const at = (id) => covers.findIndex((c) => c.id === id);
  const holeIdx = HOLES.map((h, i) => at('hole' + i));
  const startIdx = covers.findIndex((c) => c.kind === 'ditch' && Math.abs(c.z) < 1.6);
  const ditchIdx = covers.map((c, i) => (c.kind === 'ditch' ? i : -1)).filter((i) => i >= 0 && i !== startIdx);

  // ---- the men ----
  const BUILD = { head: 1.25, limb: 1.3, sh: 0.23, chest: 0.21, waist: 0.175, hip: 0.18, depth: 0.74 };
  const uniform = { skin: T(P.skin[1]), top: T(P.mud[7]), pants: T(P.olive[3]), boot: T(P.mud[0]), glove: T(P.skin[0]) };
  const fieldGrey = { skin: T(P.skin[1]), top: T(P.sky[3]), pants: T(P.sky[2]), boot: T(P.mud[0]), glove: T(P.skin[0]) };
  const newRifle = () => rifle(makeCtx(new THREE.Group()), { gun: T(P.mud[2]), gun2: T(P.sky[0]) }, { suppressor: false, light: false });
  const helmet = (model, hex) => {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), T(hex));
    dome.position.y = 0.02;
    model.head.add(dome);
  };
  const man = (mats, lid) => {
    const ch = character(app, { x: 0, z: 0, yaw: Math.PI / 2, scale: 1.2, build: BUILD, mats, gun: newRifle(), stance: 'kneel', gait: 'run', speed: 4.7 });
    helmet(ch.model, lid);
    return ch;
  };
  const sol = man(uniform, P.olive[3]);
  const squadDefs = [
    { name: 'Joe', color: css(P.sky[5]), gunner: true, lid: P.olive[2] },
    { name: 'Taff', color: css(P.olive[4]), digSeconds: 2.5, lid: P.mud[6] },
    { name: 'Mac', color: css(P.fire[3]), lid: P.olive[1] },
    { name: 'Pell', color: css(P.sky[6]), lid: P.mud[4] },
  ];
  const squad = squadDefs.map((d, i) => ({ ch: man(uniform, d.lid), name: d.name, color: d.color, gunner: d.gunner, digSeconds: d.digSeconds, start: ditchIdx[i] }));
  const makeEnemy = (kind, x, z) => {
    const ch = character(app, { x, z, yaw: -Math.PI / 2, scale: 1.2, build: BUILD, mats: fieldGrey, gun: newRifle(), stance: 'kneel', gait: 'run', speed: 4.3 });
    helmet(ch.model, P.sky[1]);
    return ch;
  };

  // ---- objectives, by variant ----
  const OBJECTIVES = {
    '': [{ type: 'silence', group: 'box' }, { type: 'take', covers: holeIdx.slice(0, 3) }, { type: 'reach', x: STEPS.x, z: STEPS.z, r: 2.6 }],
    hold: [{ type: 'hold', seconds: 6, cover: startIdx }],
    protect: [{ type: 'protect', who: 'Taff', seconds: 8 }],
  };
  const TEXT = {
    '': ['Silence the gun on the signal-box balcony', 'Take three of the foxholes', 'Reach the signal-box steps'],
    hold: ['Hold the ditch for six seconds'],
    protect: ['Keep Taff on his feet for eight seconds'],
  };
  const objectives = OBJECTIVES[variant] || OBJECTIVES[''];
  const text = TEXT[variant] || TEXT[''];

  const say = caption(app, (out) => sol.headPos(out), { compact: true, avoid: () => (fight ? fight.aimScreen() : null) });
  const voice = (A) => ({ who: A.name, color: A.color, anchor: (out) => A.ch.headPos(out) });
  let fight = null;
  fight = createFight(app, {
    heightAt: groundY,
    bounds: BOUNDS,
    axis: { x: 1, z: 0 },
    blockers: blockers.map((b) => ({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, h: b.h, solid: b.solid })),
    covers,
    hazards: MINES,
    player: { ch: sol, start: startIdx },
    squad,
    makeEnemy,
    enemies: [
      ...holeIdx.map((i) => ({ cover: i, group: 'foxholes' })),
      { cover: at('coal'), group: 'coal' }, { at: { x: 13.6, z: 3.2 }, group: 'coal' },
      { cover: at('shedA'), group: 'shed' }, { cover: at('shedB'), group: 'shed' },
      // a rifleman up on the balcony beside the gun
      { at: { x: BALCONY.x, z: BALCONY.zRifle }, height: BALCONY.height, lip: { h: 0.9, w: 1.4 }, deck: false, group: 'box' },
    ],
    guns: [{
      at: { x: BALCONY.x, z: BALCONY.zGun }, height: BALCONY.height, lip: { h: 0.9, w: 1.6 }, deck: false, group: 'box',
      lane: { x0: -8, x1: 18, z0: -6, z1: 2 },
      // four seconds of fire, five of quiet while they change the belt and see nothing
      cycle: { fire: 4, quiet: 5, blind: true }, first: 2,
    }],
    // the balcony deck itself: one slab the whole length, so nobody is shot through the floor
    waves: [{ when: { remaining: 4 }, from: [[25.4, -1.6], [25.4, 2.4], [25.4, 5.6]], group: 'reserve' }],
    objectives,
    weapon: 'thompson',
    onDown: variant === 'restart' ? 'restart' : 'drag',
    input: variant !== 'noinput',
    colors: {
      tracerPlayer: P.fire[4], tracerEnemy: P.fire[3], flash: P.fire[4], flashLight: P.fire[3],
      dirt: [P.mud[6], P.mud[5]], chip: [P.sky[5], P.sky[4]], warn: P.fire[2], pale: P.sky[6], squad: P.sky[5], hot: P.fire[3],
    },
    bark: ({ key, text: line, who, once }) => (once ? say.once(key, line, who ? voice(who) : null) : say.say(line, who ? voice(who) : null)),
  });
  // the balcony floor, as one slab under both posts (the posts were told not to make their own decks)
  fight.world.addBlock({ x0: BALCONY.x - 0.8, x1: BALCONY.x + 0.8, z0: BOX.z0, z1: BOX.z1, y0: BALCONY.height - 0.25, y1: BALCONY.height, solid: false });

  const S = fight.S;
  app.state = S;
  S.fight = fight;
  S.variant = variant;
  S.holeIdx = holeIdx;
  S.startIdx = startIdx;
  S.steps = STEPS;
  S.balcony = BALCONY;
  S.groundY = groundY;
  S.events = [];
  for (const name of ['contact', 'firstShot', 'playerFirstShot', 'groupDown', 'gunCycle', 'gunSilenced', 'blind', 'order', 'orderDone', 'orderRefused', 'dug', 'hazard', 'hazardRevealed', 'manDown', 'rescue', 'recovered', 'revived', 'restart', 'taken', 'objective', 'wave', 'won', 'lost']) {
    fight.on(name, (d) => S.events.push({ name, t: +app.time.toFixed(2), group: d && d.group, firing: d && d.firing, by: d && d.by && (d.by.name || d.by), who: d && d.who && (d.who.name || (Array.isArray(d.who) ? d.who.map((w) => w.name).join('+') : '')), order: d && d.name, why: d && d.why, index: d && d.index, type: d && d.type }));
  }

  const cam = createFightCamera(app, fight, { arrowColor: css(P.fire[2]) });
  S.cam = cam.CAM;
  const panel = createFightHud(fight, { accent: css(P.fire[2]) });
  const bar = createOrderBar(fight, { orders: ['cover', 'digIn', 'advance', 'hold'], accent: css(P.fire[2]) });
  S.hudRoot = panel.root;
  const objectiveLine = () => {
    const i = fight.state.objective;
    hud.title('Halt · module test' + (variant ? ` (${variant})` : ''), i < text.length ? `${i + 1}/${text.length} · ${text[i]}` : 'done');
  };
  objectiveLine();
  fight.on('objective', objectiveLine);
  fight.on('won', (r) => hud.panel(`<b>Halt taken</b><br>time ${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}<br>rounds ${r.shots} · hits ${r.hits}<br>squad up ${r.squadUp} of ${r.squad}`));
  fight.on('lost', (r) => hud.panel(`<b>Lost</b><br>${r.why}`));
  hud.button('Weapon', () => fight.setWeapon((fight.S.weapons.indexOf(fight.S.weapon) + 1) % fight.S.weapons.length));
  hud.button('Reload', () => fight.reload());
  hud.button('Dig in', () => fight.dig());
  hud.button('Turn ◀', () => cam.turn(-1));
  hud.button('Turn ▶', () => cam.turn(1));
  app.onTick((t, dt) => {
    fight.update(dt);
    cam.update(dt);
    panel.update();
    bar.update();
  });
  return app;
}
