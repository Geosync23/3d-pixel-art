// MARVAUX HALT — the entry: the app, the lights, the camera, the input, the buttons and the debug handle.
// Sandboxes are data loaded one at a time across a stepped fade; the script is data; one speech channel carries beats,
// replies, walk-and-talk, barks and lulls; the fights run on the combat module (src/proto/combat) through fight-runner.js.
// See docs/MARVAUX_BUILD.md.
import { createFightRunner } from './fight-runner.js';
import * as combat from '../proto/combat/index.js';
import { createWw2Sound } from '../proto/ww2-sound.js';
import * as THREE from 'three';
import { createApp, pointerInput, hud, css } from '../proto/kit.js';
import { WW2_LOOKS, DROP, flat } from '../proto/palettes.js';
import { MORNING, flatRamps } from '../proto/daylight.js';
import { createState } from './state.js';
import { createSquad, WHO } from './squad.js';
import { createTalk } from './talk.js';
import { createTalkUI, createFade } from './ui.js';
import { createWorld } from './world.js';
import { createEvents } from './events.js';
import { SANDBOXES, FIRST } from './level/index.js';
import { validate, allTexts, TALLIES } from './script/index.js';
import { createGuide } from './guide.js';
import { createMenu } from './menu.js';
import { findPath, lineClear } from '../engine/pathfind.js';

const ISO_AZ = Math.atan2(-1, 1.25);
const LINES = [230, 360, 480, 640];
const LOOK = WW2_LOOKS.bocage;
// the day palette: the ramps of clear morning, which the daylight clock ends on (the same greens and earths as the
// combat field's summer look, plus a five-step ramp for the colours of the dawn sky)
const P = MORNING;
// the address may carry options: #480 for resolution, #new to start again, #first-taff to choose who was found first
const options = location.hash.replace('#', '').split('-').filter(Boolean);
// #placeholder: every fight plays as its marked placeholder (lines, flags, no shooting), for walking the level through
const NO_COMBAT = options.includes('placeholder');
const lines = LINES.find((n) => options.includes(String(n))) || 480;

hud.title('Marvaux Halt', '');
const DEFAULT_HINT = 'tap or hold to walk · tap a blinking marker to look or act · answer back when asked, or say nothing';
hud.theme({ a1: css(P.fire[2]), a2: css(P.sky[4]), ui: css(P.sky[6]), uiline: css(P.sky[3]), paper: '#e9e2cf' });

const app = createApp({
  name: 'marvaux',
  seed: 510,
  palette: flatRamps(P),
  lines,
  viewHeight: 20,
  target: new THREE.Vector3(0, 1, 0),
  // no fog: distance never tints the field. Beyond the last tree is simply the dark of the wood.
  background: P.olive[0],
  look: LOOK.grade,
});
const { scene } = app;

// ---------- light: one sky, one sun that casts shadows; each sandbox sets the sun's place and colour ----------
const sky = new THREE.HemisphereLight(LOOK.hemi[0], LOOK.hemi[1], LOOK.hemi[2]);
scene.add(sky);
const sun = new THREE.DirectionalLight(LOOK.sun[0], LOOK.sun[1]);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const sc = sun.shadow.camera;
sc.left = -40;
sc.right = 40;
sc.top = 40;
sc.bottom = -40;
sc.far = 140;
sun.shadow.bias = -0.001;
sun.shadow.normalBias = 0.06;
scene.add(sun);
scene.add(sun.target);

// ---------- state, squad, talk ----------
const state = createState();
// There is no save system yet (the owner: "we'll create a save system later"): every visit starts fresh, which also
// clears the record of what has been said, so nothing is silently skipped on a second visit. #resume (used by the
// headless check) still resumes at the start of the last sandbox.
const resumed = options.includes('resume') && state.load();
if (!resumed) state.reset();
// the main menu shows on a plain visit; #new, #resume and #placeholder go straight into the level
const SHOW_MENU = !options.some((o) => ['new', 'resume', 'placeholder'].includes(o));
const firstOpt = options.find((o) => ['lofty', 'taff', 'joe'].includes(o));
if (firstOpt && !resumed) state.firstFound = firstOpt;

const squad = createSquad(app, P, DROP);
const reece = squad.men.reece;
// the camera rig: follows a point, turns in 45-degree steps, and has a view height. A scene that runs itself steers it.
const rig = { target: new THREE.Vector3(), want: new THREE.Vector3(), az: ISO_AZ, azWant: ISO_AZ, view: 17, viewWant: 17 };
const events = createEvents();
const fade = createFade(app, css(P.olive[0]));

let world = null;
const headTmp = new THREE.Vector3();
const ui = createTalkUI(app, {
  who: WHO,
  // where a speaker's bubble is pinned: his head, if he is in the scene
  anchor(speaker, out) {
    const m = squad.men[speaker] || (world && world.props && (world.props.figures.find((f) => f.id === speaker)));
    if (!m || !m.root.visible) return false;
    m.headPos(out);
    return true;
  },
  player: (out) => reece.headPos(out),
});
const talk = createTalk(app, {
  state,
  present: (speaker) => (world ? world.present(speaker) : speaker === 'reece'),
  onLine: (entry, dur) => ui.line(entry, dur),
  onCut: (entry) => ui.cut(entry),
  onObjective: (text) => ui.objective(text),
  replyUI: ui.replyUI,
  events,
  context: () => (world ? world.context() : { sandbox: null, leg: null, progress: null, odo: 0, moving: false }),
  // nothing idle is said while a sandbox is loading or the end card is up
  quiet: () => !world || world.loading || ended || !!world.custom || !!fights.active,
});
let ended = false;
// one button that means whatever the moment needs: Stand up, Jump, Cut away, Click
let actionButton = null;
const action = (label, onClick) => {
  if (actionButton) actionButton.remove();
  actionButton = null;
  if (!label) return;
  actionButton = hud.button(label, onClick);
  actionButton.classList.add('act');
  actionButton.dataset.action = label;
};
const hint = (text) => hud.hint(text);
// the sound of the fights: the combat module's own engine, started by the first gesture that is not a corner button
let snd = null;
const sound = () => {
  if (!snd) {
    snd = createWw2Sound({ app, player: () => reece, muffled: () => (fights.fight ? fights.fight.muffled() : 0) });
    snd.audio.attach({ ignore: (e) => !!(e.target && e.target.closest && e.target.closest('#hud')) });
  }
  return snd;
};
const fights = createFightRunner({
  app, state, squad, talk, ui, events, P, combat: NO_COMBAT ? null : combat, sound,
  colorOf: (id) => WHO[id].color, accent: css(P.fire[3]),
  hint: (text) => hud.hint(text || (world.sandbox && world.sandbox.hint) || DEFAULT_HINT),
});
world = createWorld(app, {
  state, squad, talk, ui, P, fade, sun, hemi: sky, rig, events, action,
  fight: (id, w, done) => fights.run(id, w, done),
  fighting: () => !!fights.fight,
  // what a scene or a mechanic is handed
  ctx: () => ({ app, state, squad, talk, ui, world, rig, P, N: DROP, lights: { sun, hemi: sky }, events, action, hint }),
  onLoad(sb) {
    if (!sb.scene) {
      rig.target.set(reece.x, 1 + reece.y, reece.z);
      // a sandbox may ask to be seen from another quarter to begin with (turn: eighths of a circle)
      rig.az = rig.azWant = ISO_AZ + ((sb.turn || 0) * Math.PI) / 4;
    }
    document.getElementById('where').textContent = sb.name;
    hint(sb.hint || DEFAULT_HINT);
  },
  onEnd() {
    ended = true;
    reece.stop();
    const t = state.tally;
    const flags = Object.keys(state.flags).filter((k) => state.flags[k]).join(', ') || 'none';
    hud.panel(`<b>The train is on the section.</b><br>To be continued: the 07:10, and the stand.<br><br>Replies: ${Object.keys(state.replies).length}<br>` +
      `Pryce ${t.pryce} · Lofty ${t.lofty} · Joe ${t.joe} · Taff ${t.taff}<br>doubt ${t.doubt} · open ${t.open}<br>Flags: ${flags}`);
    state.save();
  },
});

// ---------- input: tap or hold to walk; a tap on a marker walks there and uses it ----------
// waypoints still to walk, one after another (a planned path, or the headless check's walk)
const walkQueue = [];
const bounds = () => world.sandbox.bounds;
// Walking somewhere: straight there if the way is clear, otherwise round hedges, walls and banks by the gaps
// (the owner tapped toward a man across a hedgebank and the corporal walked into it and stopped).
// A path is worked out once per target; a held finger that stays on the same spot does not re-plan every frame.
let planned = null;
function travel(x, z) {
  const g = world.ground;
  if (!g || !world.sandbox) {
    reece.goTo(x, z);
    return;
  }
  const free = (px, pz) => !g.blocked(px, pz);
  if (planned && Math.hypot(planned[0] - x, planned[1] - z) < 0.8 && (reece.goal || walkQueue.length)) return;
  planned = [x, z];
  walkQueue.length = 0;
  if (lineClear(free, [reece.x, reece.z], [x, z])) {
    reece.goTo(x, z);
    return;
  }
  const b = world.sandbox.bounds;
  const pts = findPath(free, [b.x0, b.x1, b.z0, b.z1], [reece.x, reece.z], [x, z]);
  if (!pts || !pts.length) {
    reece.goTo(x, z);
    return;
  }
  walkQueue.push(...pts.slice(1));
  reece.goTo(pts[0][0], pts[0][1]);
}
// the world and the regroup send him walking through this as well (to a hotspot, to a man who has answered)
reece.travel = travel;
const walkTo = (e) => {
  if (!e.ground || ended || world.loading) return;
  const b = bounds();
  reece.faceYaw = null;
  travel(THREE.MathUtils.clamp(e.ground.x, b.x0 + 0.4, b.x1 - 0.4), THREE.MathUtils.clamp(e.ground.z, b.z0 + 0.4, b.z1 - 0.4));
};
pointerInput(app, {
  onTap(e) {
    // in a fight the combat module has the pointer
    if (ended || world.loading || fights.fight) return;
    if (world.custom) return world.custom.tap(e);
    if (world.mech && world.mech.tap(e)) return undefined;
    const m = world.hotspotAt(e.x, e.y);
    if (m) world.use(m);
    else walkTo(e);
    return undefined;
  },
  onHold(e) {
    if (ended || world.loading || fights.fight) return;
    if (world.custom) world.custom.hold(e);
    else if (e.seconds > 0.2) walkTo(e);
  },
  onRelease() {
    if (world.custom && world.custom.release) world.custom.release();
  },
});

// ---------- buttons ----------
hud.button('Turn ◀', () => { rig.azWant -= Math.PI / 4; });
hud.button('Turn ▶', () => { rig.azWant += Math.PI / 4; });
hud.button(`Resolution: ${lines}`, () => {
  location.hash = String(LINES[(LINES.indexOf(lines) + 1) % LINES.length]);
  location.reload();
});
hud.button('Start again', () => {
  state.reset();
  location.hash = 'new';
  location.reload();
});

// ---------- camera: follows him, turns in 45-degree steps, never wider than the forest margin allows ----------
app.onTick((t, dt) => {
  if (world.loading) return;
  if (world.custom) world.custom.camera(rig, dt);
  else if (world.ground) {
    rig.want.set(reece.x, 1 + reece.y, reece.z);
    // in a fight the view leans toward the nearest hostile, so what he is shooting at is on the screen with him
    if (fights.fight) {
      let best = null;
      for (const e of fights.fight.targets()) {
        const d = Math.hypot(e.ch.x - reece.x, e.ch.z - reece.z);
        if (!best || d < best.d) best = { d, x: e.ch.x, z: e.ch.z };
      }
      if (best) {
        const k = Math.min(0.45, 7 / Math.max(best.d, 0.1));
        rig.want.x += (best.x - reece.x) * k;
        rig.want.z += (best.z - reece.z) * k;
      }
    }
    world.ground.clampTarget(rig.want);
    // an interior says how much of itself the camera shows (sandbox.view); outdoors the forest margin decides
    rig.viewWant = world.sandbox.view ? world.sandbox.view * (innerWidth < innerHeight ? 1.5 : 1) : Math.min(innerWidth < innerHeight ? 21 : 17, world.ground.maxView(innerWidth / innerHeight));
  } else return;
  rig.target.lerp(rig.want, 1 - Math.exp(-dt * 4));
  rig.view += (rig.viewWant - rig.view) * Math.min(1, dt * 4);
  rig.az += (rig.azWant - rig.az) * Math.min(1, dt * 8);
  app.camera.position.set(rig.target.x + Math.sin(rig.az) * 1.6 * 52, rig.target.y + 0.85 * 52, rig.target.z + Math.cos(rig.az) * 1.6 * 52);
  app.camera.lookAt(rig.target);
  app.camera.zoom = 20 / rig.view;
  app.camera.updateProjectionMatrix();
  // what is in reach, said in the hint line
  const near = world.near;
  document.getElementById('near').textContent = near && !world.custom ? `tap: ${near.label}` : '';
});

// ---------- go ----------
const check = validate(Object.values(SANDBOXES).filter((s) => s.prepare).map((s) => s.prepare(state)));
if (check.errors.length) console.error('script errors:\n' + check.errors.join('\n'));
// ---------- wayfinding: where to go next, where the missing men are, where the side paths start ----------
const guide = createGuide(app, { world, squad, state, fights, isEnded: () => ended });
const guideButton = hud.button('Guide: on', () => {
  guide.setEnabled(!guide.enabled);
  guideButton.textContent = `Guide: ${guide.enabled ? 'on' : 'off'}`;
});

if (SHOW_MENU) {
  // the men stand nowhere until the aircraft puts them on its benches
  for (const id of Object.keys(squad.men)) squad.men[id].root.visible = false;
  const menu = createMenu(app, {
    P,
    sun,
    hemi: sky,
    onStart: () => {
      menu.dispose();
      state.reset();
      world.load(FIRST.sandbox, FIRST.entry, { fade: false });
    },
  });
} else {
  world.load(resumed ? state.sandbox : FIRST.sandbox, resumed ? state.entry : FIRST.entry, { fade: false });
  if (resumed) ui.toast('Resumed at the start of this stretch', 3);
}

// ---------- debug handle, for the headless check and for anyone poking at it ----------
// replies the check wants taken: { R05: 'b' }. Taken one second after the moment opens, as a quick player would.
const autoReply = {};
app.onTick(() => {
  const ro = talk.replyOpen;
  if (ro && autoReply[ro.r.id] && talk.now() - ro.opened > 1) talk.choose(autoReply[ro.r.id]);
  if (walkQueue.length && !reece.goal && !world.loading) {
    const [x, z] = walkQueue.shift();
    reece.goTo(x, z);
  }
});
window.__marvaux = {
  app, state, talk, world, squad, ui, rig, check, autoReply, events, fights,
  /** Press the action button, if it shows this label (or any, with no label). */
  press(label) {
    if (!actionButton || (label && actionButton.dataset.action !== label)) return false;
    actionButton.click();
    return true;
  },
  actionLabel: () => (actionButton ? actionButton.dataset.action : null),
  /** What the renderer is holding and what the last frame cost: for checking that a sandbox is freed when it is left. */
  perf() {
    const i = app.renderer.info;
    // geometries in the scene now, against geometries the renderer is holding: the second must not exceed the first by
    // more than the few the passes own, or something from an earlier sandbox was never freed
    const live = new Set();
    scene.traverse((o) => { if (o.geometry) live.add(o.geometry); });
    return { geometries: i.memory.geometries, sceneGeometries: live.size, textures: i.memory.textures, calls: i.render.calls, triangles: i.render.triangles, programs: i.programs ? i.programs.length : 0 };
  },
  /** Has this hotspot of the current sandbox been used? (again: its second use) */
  used: (id, again = false) => state.isDone(`${state.sandbox}:${again ? 'hot2' : 'hot'}:${id}`),
  /** Advance the simulation by this many seconds (the page must be paused: app.paused = true). */
  step: (seconds, dt = 1 / 30) => app.step(seconds, dt),
  /** The same, without drawing a frame: for a headless check, where drawing is the slow part. */
  run(seconds, dt = 1 / 30) {
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) {
      app.time += dt;
      for (const fn of app.ticks) fn(app.time, dt);
    }
  },
  /**
   * Run until done() is true or `max` seconds pass, in tenths of a second, noting the longest stretch of walking with
   * nobody talking on each leg (in this.silence). Returns true if done() came true.
   */
  silence: {},
  _quiet: 0,
  runUntil(done, max) {
    for (let t = 0; t < max - 1e-6; t += 0.1) {
      if (done && done()) return true;
      this.run(0.1);
      // a reply waiting for his answer is not silence: the question is on the screen
      // (and a man alone has nobody to talk to: the count starts once somebody has joined him)
      const walkingInSilence = reece.moving && !talk.speaking() && !world.loading && !talk.replyOpen && !world.custom && !fights.active && state.joined.length > 0;
      this._quiet = walkingInSilence ? this._quiet + 0.1 : 0;
      const key = `${state.sandbox}:${world.leg || 'off-leg'}`;
      this.silence[key] = Math.max(this.silence[key] || 0, this._quiet);
    }
    return done ? !!done() : true;
  },
  /** Load a sandbox at one of its entries, at once. */
  jump(sandbox, entry) {
    walkQueue.length = 0;
    ended = false;
    world.load(sandbox, entry, { fade: false });
  },
  /** Walk through these [x, z] points in turn. */
  walk(points) {
    walkQueue.length = 0;
    reece.stop();
    walkQueue.push(...points);
  },
  /** Walk a leg of the current sandbox end to end, by id. */
  walkLeg(id) {
    const leg = world.legs.find((l) => l.id === id);
    if (!leg) throw new Error('no leg ' + id);
    this.walk(leg.points.map((p) => [p[0], p[1]]));
  },
  walking: () => walkQueue.length > 0 || !!reece.goal,
  stop() {
    walkQueue.length = 0;
    reece.stop();
  },
  /** Put him somewhere in the current sandbox, at once (the squad forms up behind him). */
  place(x, z) {
    reece.place(x, z);
    squad.formUp();
    rig.target.set(x, 1 + reece.y, z);
  },
  /** Take an open reply by its key ('a', 'b', 'c'). */
  choose: (key) => talk.choose(key),
  setFlag(name, value = true) {
    state.flags[name] = value;
  },
  setTally(name, value) {
    if (!TALLIES.includes(name)) throw new Error('no tally ' + name);
    state.tally[name] = value;
  },
  /** Use a hotspot of the current sandbox by id (he walks to it first if he is not beside it). */
  use(id) {
    const m = world.markers().find((mm) => mm.h.id === id);
    if (!m) throw new Error('no hotspot ' + id);
    world.use(m);
  },
  /** Everything said so far: [{ t, id, speaker, text, kind, sandbox, leg, progress, odo, run }]. */
  /**
   * Who cannot be seen from the camera as it stands: for each of the five (and each hostile in a fight), is the middle
   * of him behind scenery (a crown, a hedge, a roof)? Returns { hidden: [names], seen: n, of: n }. For the view checks.
   */
  occluded() {
    const dir = new THREE.Vector3();
    app.camera.getWorldDirection(dir);
    const ray = new THREE.Raycaster();
    const groups = [world.ground && world.ground.group, world.props && world.props.group].filter(Boolean);
    const who = [];
    for (const id of Object.keys(squad.men)) if (squad.men[id].joined) who.push([id, squad.men[id]]);
    if (fights.fight) fights.fight.targets().forEach((e, i) => who.push(['hostile' + i, e.ch]));
    else if (world.props) world.props.figures.forEach((ch, i) => ch.root.visible && who.push(['figure' + i, ch]));
    const hidden = [];
    for (const [id, ch] of who) {
      const at = new THREE.Vector3(ch.x, ch.y + 1.0, ch.z);
      ray.set(at.clone().addScaledVector(dir, -90), dir);
      ray.far = 90 - 0.7;
      const hits = ray.intersectObjects(groups, true);
      if (!hits.length) continue;
      // what is in the way: a tree crown or the forest edge (landscape, well above the ground), a building or other
      // tall prop, or just the cover he is behind (anything low)
      let why = 'cover';
      for (const hit of hits) {
        const up = hit.point.y - world.ground.heightAt(hit.point.x, hit.point.z);
        let o = hit.object;
        let inLand = false;
        while (o) {
          if (o === world.ground.group) inLand = true;
          o = o.parent;
        }
        if (up > 2.6 && inLand) why = 'canopy';
        else if (up > 2.6 && why !== 'canopy') why = 'building';
      }
      hidden.push(`${id}:${why}`);
    }
    const count = (w) => hidden.filter((x) => x.endsWith(':' + w)).length;
    return { hidden, seen: who.length - hidden.length, of: who.length, canopy: count('canopy'), building: count('building'), cover: count('cover') };
  },
  /** Everything said, in order. transcript({ thread: 'letter' }) is one thread read straight through; { speaker }, { kind } and { sandbox } filter the same way. */
  transcript: (f = {}) => talk.transcript.filter((e) => Object.keys(f).every((k) => e[k] === f[k])),
  scriptTexts: () => [...allTexts()],
  legLog: () => world.legLog,
  snapshot: () => ({
    sandbox: state.sandbox, loading: world.loading, action: actionButton ? actionButton.dataset.action : null, scene: world.custom && world.custom.debug ? world.custom.debug() : null, mech: world.mech && world.mech.debug ? world.mech.debug() : null, clock: world.clock, leg: world.leg, x: +reece.x.toFixed(1), z: +reece.z.toFixed(1), flags: { ...state.flags }, tally: { ...state.tally },
    replies: { ...state.replies }, joined: [...state.joined], order: [...squad.order], replyOpen: talk.replyOpen ? talk.replyOpen.r.id : null,
    busy: talk.busy() || world.busy() || talk.owed(), ended, objective: document.getElementById('objective').textContent, bubbles: ui.bubbles(),
  }),
};

try {
  app.start();
} catch (e) {
  document.getElementById('err').textContent = String(e && e.stack ? e.stack : e);
  throw e;
}
