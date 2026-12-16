// Headless check of the Marvaux Halt test level: drives the whole built stretch, prints the transcript and checks it.
// Usage (after `npx vite build -c vite.marvaux.config.js`):  node tools/shot-marvaux.js [outDir] [wide|phone]
//
// The run: aircraft -> descent -> pasture (cut away, the clicker, three men found while the sun comes up, the container,
// the gap) -> lane -> orchard (lamp taken) -> lane -> crossing placeholder -> cottage (wire cut, then in) -> track bed ->
// end card; then, on the wide screen, the other outcomes of both branches from clean starts. The page is reloaded in
// every sandbox on the way to check that the save resumes there.
// The page is paused and stepped with __marvaux.runUntil(), so the talk is paced by the simulation clock and a run is
// repeatable; nothing is drawn except for a screenshot (software rendering is the slow part).
//
// What it asserts: no page errors; the script validates; no two lines overlap; every line said is in the script; no silent
// stretch of walking longer than 4 s once somebody is with him; walk-and-talk lines 2.5 to 3 s apart on average and never
// under 2.2 s; replies taken, defaulted and timed out; a run cut and resumed; every branch outcome; reload-resume in every
// sandbox; the renderer's geometry count back where it was after a round trip to a branch.
// What it cannot tell you: whether the talk is comfortable to read, how the walking and steering feel, or frame rate.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, copyFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const built = fileURLToPath(new URL('../build/marvaux/index.html', import.meta.url));
const out = process.argv[2] || '/tmp/marvaux-shots';
const only = process.argv[3] || null;
mkdirSync(out, { recursive: true });
// another worker may rebuild while this runs: test a copy
const page = `${out}/marvaux-under-test.html`;
copyFileSync(built, page);

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failures = 0;
const fail = (name, what) => {
  failures++;
  console.log(`[${name}] FAIL: ${what}`);
};

for (const [name, w, h] of [['wide', 1400, 800], ['phone', 420, 860]]) {
  if (only && only !== name) continue;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && fail(name, 'console error: ' + m.text().slice(0, 300)));
  p.on('pageerror', (e) => fail(name, 'page error: ' + e.message));
  const M = (fn, arg) => p.evaluate(fn, arg);
  // a play-through is everything from one fresh start (#new) to the next: nothing may be said twice inside one
  let playthrough = 0;
  const open = async (hash) => {
    if (hash === 'new') playthrough++;
    // a change of hash alone does not reload the page: leave it first
    await p.goto('about:blank');
    await p.goto('file://' + page + (hash ? '#' + hash : ''));
    await p.waitForTimeout(1200);
    // paused, and not drawing: a frame is drawn only for a screenshot
    await M(() => {
      const m = window.__marvaux;
      m.app.paused = true;
      m._render = m.app.look.render;
      m.app.look.render = () => {};
    });
  };
  const snap = () => M(() => window.__marvaux.snapshot());
  const shot = async (label) => {
    await M(() => { window.__marvaux.run(0.04); window.__marvaux._render.call(window.__marvaux.app.look); });
    await p.screenshot({ path: `${out}/${name}-${label}.png` });
  };
  const tick = (seconds) => M((sec) => window.__marvaux.runUntil(null, sec), seconds);
  /** Run until fn() is true in the page, or give up after max seconds of game time. */
  const until = async (fn, max = 60, label = '') => {
    const ok = await M(({ src, limit }) => window.__marvaux.runUntil(eval(src), limit), { src: `(${fn})`, limit: max });
    if (!ok) fail(name, `timed out waiting: ${label || fn}`);
    return ok;
  };
  const idle = () => !window.__marvaux.snapshot().busy && !window.__marvaux.talk.speaking();
  const arrived = () => !window.__marvaux.walking();
  const inSandbox = (id) => `() => window.__marvaux.state.sandbox === '${id}' && !window.__marvaux.world.loading`;
  const walkLeg = async (id) => {
    await M((leg) => window.__marvaux.walkLeg(leg), id);
    await until(arrived, 80, 'walk leg ' + id);
  };
  const walk = async (points) => {
    await M((pts) => window.__marvaux.walk(pts), points);
    await until(arrived, 80, 'walk');
  };
  /** Use a hotspot and wait until it has been used and everything it set off has been said. */
  const use = async (id, again = false) => {
    await M((hid) => window.__marvaux.use(hid), id);
    await until(again ? `() => window.__marvaux.used('${id}', true)` : `() => window.__marvaux.used('${id}')`, 60, 'use ' + id);
    await tick(0.3);
    await until(idle, 60, 'after ' + id);
  };
  /**
   * A fight on the combat module, played by the page itself: he fires at the nearest hostile and now and then moves to
   * other cover. Screenshots at the start, in the middle and (by the caller) when it is won. If it is not won by play
   * in the time allowed the fight is ended with win() and the log says so. With #placeholder there is nothing to do.
   */
  const fightLog = [];
  const fightThrough = async (id, prefix, allow = 150) => {
    if ((await M(() => window.__marvaux.fights.mode)) !== 'real') return;
    if (!(await until(() => !!window.__marvaux.fights.fight, 90, id + ' begins'))) return;
    await tick(0.6);
    await shot(prefix + '-start');
    const play = (seconds) => M((sec) => {
      const m = window.__marvaux;
      let n = 0;
      for (let t = 0; t < sec && m.fights.fight; t += 0.5) {
        const f = m.fights.fight;
        const ts = f.targets();
        const r = m.squad.men.reece;
        if (ts.length) {
          ts.sort((a, b) => Math.hypot(a.ch.x - r.x, a.ch.z - r.z) - Math.hypot(b.ch.x - r.x, b.ch.z - r.z));
          f.fireAt(ts[0]);
        }
        if (n++ % 12 === 11 && f.state.mode === 'free') {
          const c = f.covers[Math.floor(m.app.rng() * f.covers.length)];
          if (c && !c.noPlayer && c.slots) f.orderCover(c);
        }
        m.runUntil(null, 0.5);
      }
      return m.fights.fight ? { hostiles: m.fights.fight.state.hostiles, gunsUp: m.fights.fight.state.gunsUp, hp: m.fights.fight.state.hp } : null;
    }, seconds);
    let left = await play(3);
    if (left) await shot(prefix + '-mid');
    if (left) left = await play(allow);
    if (left) {
      await M(() => { window.__marvaux.fights.fight.win(); });
      await tick(0.4);
    }
    await until(() => !window.__marvaux.fights.fight, 20, id + ' taken down');
    const last = await M(() => window.__marvaux.fights.last);
    fightLog.push(`${id}: ${left ? 'NOT won by the scripted player in ' + allow + ' s (ended with win(); ' + JSON.stringify(left) + ' left)' : 'won by play'} · ${last.seconds} s, ${last.shots} rounds, ${last.hits} hits, hit ${last.taken} times, ${last.restarts} restarts, ${last.squadUp} of ${last.squad} squadmates up`);
    console.log(`[${name}] fight ${fightLog[fightLog.length - 1]}`);
  };
  const auto = (map) => M((m) => Object.assign(window.__marvaux.autoReply, m), map);
  // everything said, the longest silences and the leg timings are gathered across reloads
  const allLines = [];
  const silence = {};
  const legs = {};
  const perf = {};
  const gather = async (title) => {
    const T = await M(() => window.__marvaux.transcript());
    if (title) {
      console.log(`[${name}] ${title}, ${T.length} lines:`);
      for (const e of T) console.log(`  ${String(e.t).padStart(6)}  ${(e.sandbox + ':' + (e.leg || '-')).padEnd(15)} ${String(e.progress ?? '').padStart(5)}  ${e.kind.padEnd(7)} ${(e.id || '').padEnd(12)} ${e.speaker.toUpperCase()}: ${e.text}${e.cut ? '   [cut]' : ''}${e.overlap ? '   [OVERLAP]' : ''}`);
    }
    allLines.push(...T.map((e) => ({ ...e, pt: playthrough })));
    const s = await M(() => window.__marvaux.silence);
    for (const k of Object.keys(s)) silence[k] = Math.max(silence[k] || 0, s[k]);
    const l = await M(() => window.__marvaux.legLog());
    for (const sb of Object.keys(l)) legs[sb] = { ...(legs[sb] || {}), ...l[sb] };
    for (const e of await M(() => [...new Set(window.__marvaux.events.log)])) eventsSeen.add(e);
  };
  const eventsSeen = new Set();
  /** Reload the page and check the save brings him back to this sandbox with what he had. */
  const reload = async (title) => {
    const before = await snap();
    await gather(title);
    await open('');
    const after = await snap();
    const same = after.sandbox === before.sandbox && JSON.stringify(after.tally) === JSON.stringify(before.tally) && Object.keys(before.flags).every((k) => after.flags[k] === before.flags[k]) && after.joined.length === before.joined.length;
    if (!same) fail(name, `reload in ${before.sandbox} did not resume: ${JSON.stringify({ sandbox: after.sandbox, joined: after.joined, flags: after.flags }).slice(0, 300)}`);
    else console.log(`[${name}] reload in ${before.sandbox}: resumed there, ${after.joined.length} joined, flags [${Object.keys(after.flags).join(', ')}]`);
    await tick(0.5);
  };
  /** What this sandbox costs to draw, measured on one real frame. */
  const measure = async (id) => {
    perf[id] = await M(() => {
      const m = window.__marvaux;
      // the look draws several passes: count them all, not just the last
      m.app.renderer.info.autoReset = false;
      m.app.renderer.info.reset();
      m._render.call(m.app.look);
      return { ...m.perf(), ...m.app.stats(), ground: m.world.ground ? m.world.ground.stats : null, dressing: m.world.ground ? Object.values(m.world.ground.dressing || {}).reduce((a, b) => a + b, 0) : 0 };
    });
  };

  // ---------- sandbox 0: the aircraft ----------
  await open('new');
  const status = await M(() => ({ err: document.getElementById('err').textContent, check: window.__marvaux.check }));
  console.log(`[${name}] script:`, JSON.stringify(status.check.counts));
  if (status.check.errors.length) fail(name, 'script errors: ' + status.check.errors.join('; '));
  if (status.err) fail(name, 'render error: ' + status.err);
  await tick(2);
  await measure('aircraft');
  await shot('01-aircraft-red');
  await reload(null);
  // look at three things (one by a real tap on its marker), then stand up
  const spotAt = (id) => M((sid) => {
    const m = window.__marvaux;
    const s = m.world.custom.spots;
    const mesh = m.app.scene.children.find((o) => o.isMesh && o.geometry.type === 'OctahedronGeometry' && s.list().length);
    return { ok: s.has(sid), mesh: !!mesh };
  }, id);
  for (const id of ['joe', 'lofty', 'lamp']) {
    if (!(await spotAt(id)).ok) fail(name, 'no hotspot ' + id + ' in the aircraft');
    await M((sid) => window.__marvaux.world.custom.spots.use(sid), id);
    await until(idle, 60, 'examine ' + id);
  }
  await until(() => window.__marvaux.actionLabel() === 'Stand up', 40, 'stand-up cue');
  await p.click('#game button.act');
  await until(() => window.__marvaux.world.custom.spots.has('cable'), 20, 'standing');
  await shot('02-aircraft-standing');
  await M(() => window.__marvaux.world.custom.spots.use('cable'));
  await until(() => window.__marvaux.world.custom.spots.has('check'), 10, 'hooked');
  await M(() => window.__marvaux.world.custom.spots.use('check'));
  await until(() => window.__marvaux.snapshot().replyOpen === 'R01', 40, 'R01 opens');
  await shot('03-aircraft-reply');
  const r01 = await p.$('#replies button[data-key="a"]');
  if (r01) await r01.click();
  else fail(name, 'no reply tap target for R01');
  await until(() => window.__marvaux.snapshot().scene.step === 'todoor', 40, 'to the door');
  // turn the view once, and walk aft by a real press on the aisle
  await p.click('#game button:nth-of-type(2)');
  await M(() => window.__marvaux.squad.men.reece.goTo(-3.3, 0));
  await until(() => window.__marvaux.snapshot().scene.step === 'taff', 60, 'green, Taff in the door');
  await shot('04-aircraft-green');
  // Taff freezes: say nothing, and the sergeant puts him out (R02's default)
  await until(() => window.__marvaux.snapshot().scene.step === 'sill', 40, 'Taff out');
  await M(() => { const d = window.__marvaux.snapshot().scene.door; window.__marvaux.squad.men.reece.goTo(d.x, d.z); });
  await until(() => window.__marvaux.actionLabel() === 'Jump', 40, 'at the sill');
  await shot('05-aircraft-sill');
  await p.click('#game button.act');
  await until(inSandbox('descent'), 20, 'descent');

  // ---------- sandbox 1: the descent ----------
  await tick(3);
  await measure('descent');
  await shot('06-descent-open');
  await reload(`transcript: the aircraft`);
  // steer for the pasture; one real press-and-hold to check the finger steers, then by numbers
  await p.mouse.move(w * 0.75, h * 0.45);
  await p.mouse.down();
  await tick(1.5);
  const steered = await M(() => window.__marvaux.snapshot().scene);
  await p.mouse.up();
  console.log(`[${name}] descent after a real hold: x ${steered.x}, z ${steered.z}`);
  for (let i = 0; i < 60; i++) {
    const s = await snap();
    if (s.sandbox !== 'descent' || s.loading) break;
    await M(() => {
      const m = window.__marvaux;
      if (!m.world.custom || !m.world.custom.steer) return;
      const d = m.world.custom.debug();
      const dx = -12 - d.x;
      const dz = -4 - d.z;
      const l = Math.hypot(dx, dz) || 1;
      m.world.custom.steer((dx / l) * Math.min(1, l / 10), (dz / l) * Math.min(1, l / 10));
    });
    await tick(1);
    if (i === 14) await shot('07-descent-mid');
    if (i === 30) await shot('08-descent-low');
  }
  await until(inSandbox('pasture'), 30, 'landed');

  // ---------- sandbox 2: the pasture and the regroup ----------
  await tick(1.5);
  await measure('pasture');
  await shot('09-pasture-landed-night');
  console.log(`[${name}] landed:`, JSON.stringify(await M(() => window.__marvaux.state.landing)), JSON.stringify((await snap()).mech));
  await until(() => window.__marvaux.actionLabel() === 'Cut away', 20, 'cut away offered');
  await p.click('#game button.act');
  await until(() => window.__marvaux.actionLabel() === 'Click', 20, 'the clicker');
  await until(idle, 30, '2.01');
  await p.click('#game button.act');
  await tick(2.5);
  await shot('10-pasture-click');
  const afterClick = (await snap()).mech;
  if (!afterClick.revealed.length) fail(name, 'nobody answered the clicker: ' + JSON.stringify(afterClick));
  await auto({ R03a: 'b', R03b: 'a', R03c: 'a', R25: 'a', R05: 'b' });
  // walk to each man in turn, nearest first; click again on the way if nobody is showing
  const nextMan = () => M(() => {
    const m = window.__marvaux;
    const r = m.squad.men.reece;
    const left = ['lofty', 'taff', 'joe'].filter((id) => !m.squad.men[id].joined).map((id) => ({ id, x: m.squad.men[id].x, z: m.squad.men[id].z, d: Math.hypot(m.squad.men[id].x - r.x, m.squad.men[id].z - r.z) }));
    left.sort((a, b) => a.d - b.d);
    return left[0] || null;
  });
  let n = 0;
  for (let man = await nextMan(); man; man = await nextMan()) {
    await M(() => window.__marvaux.press('Click'));
    // there is no pathfinding yet: a man on the far side of the hedgebank is reached through its gate
    await M((t) => {
      const m = window.__marvaux;
      const r = m.squad.men.reece;
      const viaGate = (r.x < 12) !== (t.x < 12) ? [[12.3, 0.4]] : [];
      m.walk([...viaGate, [t.x, t.z]]);
    }, man);
    await until(`() => window.__marvaux.squad.men['${man.id}'].joined || !window.__marvaux.walking()`, 90, 'reach ' + man.id);
    if (!(await M((id) => window.__marvaux.squad.men[id].joined, man.id))) {
      fail(name, 'could not reach ' + man.id);
      break;
    }
    await M(() => window.__marvaux.stop());
    await tick(1);
    await until(idle, 60, 'found ' + man.id);
    n++;
    await shot(`1${n}-pasture-found-${n}`);
    console.log(`[${name}] found ${man.id}: clock ${(await snap()).clock.toFixed(2)}, first found ${await M(() => window.__marvaux.state.firstFound)}`);
    if (n === 2) await reload('transcript: descent and the first two men');
  }
  await auto({ R03a: 'b', R03b: 'a', R03c: 'a', R25: 'a', R05: 'b' });
  // through the wheat on the way to the willow: the corn should part round them
  if ((await M(() => window.__marvaux.squad.men.reece.x)) < 12) await walk([[12.3, 0.4]]);
  await walk([[20, -12]]);
  await shot('14-pasture-in-the-wheat');
  await walk([[12.3, 0.4], [-6, -6]]);
  await until(idle, 60, 'before the willow');
  await use('container');
  await shot('15-pasture-container-down');
  await walkLeg('2c');
  await until(() => !!window.__marvaux.state.flags.regrouped, 90, 'regrouped at the gap');
  await until(idle, 60, 'gap lines');
  await use('signpost');
  // R04 is left alone: it must close by itself, in silence
  await use('map');
  await tick(8);
  await until(idle, 30, 'map');
  await tick(14);
  await shot('16-pasture-morning-at-the-gap');
  // stand still: an idle exchange must have come
  if (!(await M(() => window.__marvaux.transcript())).some((e) => e.kind === 'idle')) fail(name, 'no idle exchange while standing at the gap');
  await until(idle, 30, 'idle exchange');
  await M(() => window.__marvaux.walk([[37.2, 0.3]]));
  await until(() => window.__marvaux.world.loading, 60, 'fade starts');
  await M(() => { window.__marvaux.run(0.2); window.__marvaux._render.call(window.__marvaux.app.look); });
  await p.screenshot({ path: `${out}/${name}-17-fade.png` });
  await until(inSandbox('lane'), 20, 'lane loaded');

  // ---------- sandbox 3: the lane ----------
  await tick(1);
  await measure('lane');
  await shot('18-lane-start');
  await until(idle, 30, '3.01');
  await walkLeg('3a');
  await until(() => !!window.__marvaux.state.replies.R05, 60, 'R05 answered');
  await until(idle, 60, 'field gate');
  await shot('19-lane-field-gate');

  // ---------- branch A, taking the lamp ----------
  await walk([[-14, -4], [-13.2, -9.7]]);
  await until(inSandbox('orchard'), 30, 'orchard loaded');
  await tick(1);
  await measure('orchard');
  await reload('transcript: the pasture and the lane to the field gate');
  await walkLeg('A-out');
  await until(() => !!window.__marvaux.state.flags.boySeen, 30, 'boy seen');
  await until(idle, 60, 'boy lines');
  await shot('20-orchard-boy');
  await use('lamp');
  if (!(await snap()).flags.lampTaken) fail(name, 'lamp not taken');
  await walkLeg('A-back');
  await M(() => window.__marvaux.walk([[0, 16.6]]));
  await until(inSandbox('lane'), 40, 'back in the lane');
  await tick(1);
  // a round trip to a branch must leave the renderer holding what it held before
  await measure('laneAgain');
  await reload('transcript: the orchard');

  // ---------- on down the lane: leg 3b, R06 left to its default, the crossing placeholder ----------
  await tick(1);
  await M(() => window.__marvaux.walkLeg('3b'));
  await until(`() => !!window.__marvaux.fights.active || !!window.__marvaux.state.flags.crossingClear`, 90, 'the crossing contact');
  await fightThrough('crossing', '20a-crossing');
  await until(() => !!window.__marvaux.state.flags.crossingClear, 120, 'crossing clear');
  await until(idle, 60, 'crossing lines');
  await shot('21-lane-crossing');
  await use('gates');
  await use('board');

  // ---------- branch B: cut the wire first, then go in ----------
  await walk([[40.5, -6], [41.4, -15.9]]);
  await until(inSandbox('cottage'), 30, 'cottage loaded');
  await tick(1);
  await measure('cottage');
  await reload('transcript: the lane to the crossing');
  await walkLeg('B-out');
  await shot('22-cottage-outside');
  await use('pole');
  await use('pole', true);
  if (!(await snap()).flags.wireCut) fail(name, 'the wire was not cut');
  await walk([[0.4, -9], [0.6, -12.2]]);
  await until(() => !!window.__marvaux.state.flags.cottageDone, 120, 'cottage done');
  await shot('23-cottage-inside');
  await walk([[0, -8.2]]);
  await until(idle, 30, 'leaving the cottage');
  await walkLeg('B-back');
  await M(() => window.__marvaux.walk([[0, 19.2]]));
  await until(inSandbox('lane'), 40, 'back at the crossing');
  await tick(1);
  await measure('laneThird');

  // ---------- leg 3c with the view turned, and on to the line ----------
  await p.click('#game button:nth-of-type(2)');
  await walk([[40.5, -6], [37, 4.4]]);
  await walkLeg('3c');
  await shot('24-lane-track-bed-turned');
  await M(() => window.__marvaux.walk([[65.6, 4]]));
  await until(inSandbox('line'), 40, 'the line loaded');

  // ---------- sandbox 4: the line ----------
  const REPLIES2 = { R07: 'a', R08: 'a', R09: 'a', R11: 'a', R12: 'a', R13: 'a', R14: 'a', R15: 'a', R26: 'b' };
  const saidId = (id) => `() => window.__marvaux.transcript().some((e) => e.id === '${id}')`;
  const flag = (f) => `() => !!window.__marvaux.state.flags['${f}']`;
  await tick(1);
  await measure('line');
  await shot('26-line-start');
  await reload('transcript: the cottage and the track bed');
  await auto(REPLIES2);
  await until(idle, 30, '4.01');
  await use('railhead');
  await until(() => !!window.__marvaux.state.replies.R07, 30, 'R07 answered');
  await until(idle, 30, 'R07 answer');
  await walkLeg('4a');
  await until(idle, 60, 'W4a and R08');
  await use('wagon');
  await shot('27-line-wagon');
  await walkLeg('4b');
  await until(saidId('4.09'), 120, 'the engine passing');
  await tick(1.6);
  await shot('28-line-engine-passing');
  await until(flag('enginePassed'), 120, 'engine passed');
  await until(idle, 30, 'after the engine');
  await M(() => window.__marvaux.walkLeg('4c'));
  await until(saidId('4.16'), 90, 'the picket opens');
  await fightThrough('picket', '29-picket');
  await until(flag('picketClear'), 120, 'picket clear');
  await until(idle, 60, 'picket lines');
  await shot('31-picket-won');
  await M(() => window.__marvaux.place(50, 3.6));
  await walk([[56, 1.2]]);
  await use('gunpit');

  // ---------- branch C: the flak pit ----------
  await walk([[76, 4], [76, -5.6]]);
  await until(idle, 30, 'C.01');
  await M(() => window.__marvaux.walk([[76, -15.2]]));
  await until(inSandbox('flak'), 40, 'flak pit loaded');
  await tick(1);
  await measure('flak');
  await reload('transcript: the line');
  await auto(REPLIES2);
  await until(idle, 30, 'C.02');
  await shot('32-flak-start');
  await M(() => window.__marvaux.walkLeg('C-out'));
  await until(`() => !!window.__marvaux.fights.active || !!window.__marvaux.state.flags.flakSilent`, 90, 'the foot of the rise');
  await fightThrough('flak', '33-flak', 240);
  await until(flag('flakSilent'), 180, 'flak silent');
  await until(idle, 60, 'flak clear lines');
  await shot('34-flak-won');
  await M(() => window.__marvaux.place(6, 4));
  await walk([[-4, -8], [-6.6, -10.4]]);
  await use('tent');
  await walk([[-4, -4], [2, -2.4]]);
  await until(flag('flakSat'), 40, 'Lofty and the letter');
  await until(idle, 60, 'the letter');
  await shot('35-flak-letter');
  await walkLeg('C-back');
  await until(idle, 60, 'C.13-C.15 and the back run');
  await M(() => window.__marvaux.walk([[-21.7, 13.4]]));
  await until(inSandbox('line'), 40, 'back on the line');
  await tick(1);
  await measure('lineAgain');
  await walk([[76, -6], [76, 4]]);
  await M(() => window.__marvaux.walkLeg('4d'));
  await until(inSandbox('points'), 90, 'the outer points loaded');

  // ---------- sandbox 5: the outer points ----------
  await tick(1);
  await measure('points');
  await shot('36-points-start');
  await reload('transcript: the flak pit and the rest of the line');
  await auto(REPLIES2);
  await walk([[-30, -3.9]]);
  await use('signal');
  await walkLeg('5a');
  await until(flag('atPoints'), 60, 'at the points');
  await until(idle, 60, '5.03 and R26');
  // out of turn: the igniter before the charges is refused and nothing is set
  await M(() => window.__marvaux.use('igniter'));
  await tick(5);
  const early = await snap();
  if (early.flags.laid3 || early.flags.laid1) fail(name, 'the charge could be laid out of order');
  else console.log(`[${name}] the charge: a thing handed over out of turn is refused`);
  await until(idle, 20, 'refusal');
  await use('charges');
  await shot('37-points-laying');
  await use('switch');
  await use('igniter');
  await use('ballast');
  if (!(await snap()).flags.chargeLaid) fail(name, 'the charge was not laid');
  await walk([[2.4, -7.4]]);
  await until(flag('planGiven'), 180, 'the plan');
  await until(idle, 30, 'plan lines');
  await shot('38-points-under-the-tower');

  // ---------- branch D: the hut, the rope ----------
  await walk([[-3.4, -4.4], [1.6, 3.6], [5, 9], [6, 16.9]]);
  await until(inSandbox('hut'), 40, 'the hut loaded');
  await tick(1);
  await measure('hut');
  await shot('39-hut-start');
  await reload('transcript: the outer points');
  await auto(REPLIES2);
  await M(() => window.__marvaux.walkLeg('D-out'));
  await until(saidId('D.01'), 60, 'the relief come round the wagon');
  await fightThrough('hut', '40-hut');
  await until(flag('hutClear'), 90, 'hut clear');
  await until(idle, 30, 'D.02-D.03');
  await shot('41-hut-won');
  await M(() => window.__marvaux.place(1.4, -6.4));
  await walk([[5.5, -10.2], [5.5, -12.2]]);
  await until(flag('inHut'), 30, 'in the hut');
  await until(idle, 60, 'D.04, D.07-D.09');
  await shot('42-hut-inside');
  await use('timetable');
  await use('rope');
  if (!(await snap()).flags.boyHeld) fail(name, 'the rope did not hold the boy');
  await walk([[5.5, -10.2], [3.4, -7.4]]);
  await until(idle, 30, 'D.15-D.16');
  await walkLeg('D-back');
  await until(idle, 60, 'WD-back');
  await M(() => window.__marvaux.walk([[0, 14.6]]));
  await until(inSandbox('points'), 40, 'back at the points from the hut');
  await tick(1);
  await measure('pointsAgain');

  // ---------- branch E: the farm ----------
  await walk([[5, 9], [1.6, 3.6], [-3.4, -4.4], [-3, -9.6], [-1.6, -14.6], [12, -17.3]]);
  await until(inSandbox('farm'), 40, 'the farm loaded');
  await tick(1);
  await measure('farm');
  await reload('transcript: the hut');
  await auto(REPLIES2);
  await until(idle, 30, 'E.01-E.02');
  await shot('43-farm-start');
  await M(() => window.__marvaux.walkLeg('E-out'));
  await until(`() => !!window.__marvaux.fights.active || !!window.__marvaux.state.flags.farmTaken`, 90, 'the gateway');
  await fightThrough('farm', '44-farm', 240);
  await until(flag('farmTaken'), 180, 'farm taken');
  await until(idle, 60, 'E.08-E.11');
  // (there is no pathfinding outside a fight: he is put down by the lorry and at the gateway instead of walked round the yard)
  await M(() => window.__marvaux.place(3.6, -3.6));
  await tick(0.5);
  await shot('45-farm-won');
  await use('lorryBed');
  await M(() => window.__marvaux.place(8, 11.6));
  await walk([[8, 12.4]]);
  await walkLeg('E-back');
  await until(idle, 60, 'WE-back');
  await M(() => window.__marvaux.walk([[-33.6, 15.4]]));
  await until(inSandbox('points'), 40, 'back at the points from the farm');
  await tick(1);
  await measure('pointsThird');

  // ---------- leg 5b and the end card ----------
  await walk([[-1.6, -14.6], [-3, -9.6], [2, -7.2]]);
  await walkLeg('5b');
  await until(() => window.__marvaux.snapshot().ended, 60, 'end card');
  await shot('46-end');
  await gather('transcript: the farm and the bank');
  const endState = await snap();

  // ---------- the other outcomes, each from a clean start (wide only: it is the logic that is checked) ----------
  if (name === 'wide') {
    const fresh = async (sandbox, entry, flags) => {
      await open('new');
      await M(({ sb, en, fl }) => {
        const m = window.__marvaux;
        m.state.joined = ['lofty', 'taff', 'joe', 'pryce'];
        Object.assign(m.state.flags, fl);
        m.jump(sb, en);
      }, { sb: sandbox, en: entry, fl: flags });
      await tick(0.5);
    };
    const said = async () => (await M(() => window.__marvaux.transcript())).map((e) => e.id);
    const base = { cutAway: true, found1: true, found2: true, found3: true, containerDown: true, regrouped: true };
    // A: see the boy, then walk away. He keeps his lamp and shows the flag.
    await fresh('orchard', 'gate', base);
    await walkLeg('A-out');
    await until(() => !!window.__marvaux.state.flags.boySeen, 30, 'boy seen (walk away)');
    await until(idle, 60, 'boy lines (walk away)');
    await walkLeg('A-back');
    await tick(1);
    await until(idle, 60, 'walked away');
    let ids = await said();
    let s1 = await snap();
    if (!s1.flags.lampLeft || s1.flags.lampTaken || !ids.includes('A.09') || !ids.includes('A.10') || !ids.includes('WA-back-l.1')) fail(name, 'orchard, walking away: ' + JSON.stringify(s1.flags) + ' ' + ids.join(' '));
    else console.log(`[${name}] orchard, walking away: lampLeft set, A.09-A.10 said, back run WA-back-l`);
    await gather(null);
    // B: go in with the wire whole. The telephone rings and Joe answers it.
    await fresh('cottage', 'road', { ...base, crossingClear: true });
    await walkLeg('B-out');
    await walk([[0.4, -9], [0.6, -12.2]]);
    await until(() => !!window.__marvaux.state.flags.cottageDone, 120, 'cottage done (wire whole)');
    await walk([[0, -8.2]]);
    await until(idle, 30, 'leaving (wire whole)');
    await walkLeg('B-back');
    await tick(1);
    await until(idle, 60, 'back run (wire whole)');
    ids = await said();
    s1 = await snap();
    if (!s1.flags.phoneAnswered || s1.flags.wireCut || !ids.includes('B.12') || ids.includes('B.18') || !ids.includes('WB-back-p.1')) fail(name, 'cottage, wire whole: ' + JSON.stringify(s1.flags) + ' ' + ids.join(' '));
    else console.log(`[${name}] cottage, wire whole: phoneAnswered set, B.11-B.17 said, B.18 not said, back run WB-back-p`);
    await gather(null);
    // B: walk up to the door and away again without going in or touching the pole. Nothing is set.
    await fresh('cottage', 'road', { ...base, crossingClear: true });
    await walkLeg('B-out');
    await walk([[-1, 0], [0, 17]]);
    await until(idle, 30, 'walked past');
    s1 = await snap();
    if (s1.flags.metWidow || s1.flags.wireCut || s1.flags.phoneAnswered) fail(name, 'cottage, walking past set a flag: ' + JSON.stringify(s1.flags));
    else console.log(`[${name}] cottage, walking past: no flag set`);
    await gather(null);
    // D: the other two things in the hut. The door sends him home; the rifle leaves him a boy with a stick.
    for (const [thing, want, lineId, back] of [['door', 'boyFreed', 'D.13', 'WD-back-f.1'], ['rifle', 'boyLeft', 'D.14', 'WD-back-b.1']]) {
      await fresh('hut', 'points', { ...base, crossingClear: true, enginePassed: true, picketClear: true, hutContact: true, hutClear: true });
      await walk([[-3, 4], [1, -2], [1.4, -6.4], [5.5, -10.2], [5.5, -12.2]]);
      await until(flag('inHut'), 30, 'in the hut, ' + thing);
      await until(idle, 60, 'hut lines, ' + thing);
      await use(thing);
      await walk([[5.5, -10.2], [3.4, -7.4]]);
      await until(idle, 30, 'outside, ' + thing);
      await walkLeg('D-back');
      await tick(1);
      await until(idle, 60, 'back run, ' + thing);
      ids = await said();
      s1 = await snap();
      if (!s1.flags[want] || s1.flags.boyHeld || !ids.includes(lineId) || !ids.includes(back)) fail(name, `hut, the ${thing}: ` + JSON.stringify(s1.flags) + ' ' + ids.join(' '));
      else console.log(`[${name}] hut, the ${thing}: ${want} set, ${lineId} said, back run ${back.split('.')[0]}`);
      await gather(null);
    }
    // the plan at the points reads what was learned: with the widow met and the boy held it is 5.18 and 5.20
    await fresh('points', 'fromLine', { ...base, crossingClear: true, enginePassed: true, picketClear: true, atPoints: true, chargeLaid: true, metWidow: true, boyHeld: true });
    await walk([[-30, -3.9], [-4, -3.3], [2.4, -7.4]]);
    await until(flag('planGiven'), 180, 'the plan (informed)');
    ids = await said();
    if (!ids.includes('5.18') || ids.includes('5.19') || !ids.includes('5.20') || ids.includes('5.21')) fail(name, 'the plan did not read the flags: ' + ids.join(' '));
    else console.log(`[${name}] the plan, with the widow met and the boy held: 5.18 and 5.20 said, 5.19 and 5.21 not`);
    await gather(null);
    // the other forms of leg 2a: whoever is found first decides the run and the reply
    for (const first of ['lofty', 'joe']) {
      await open('new');
      await M((id) => {
        const m = window.__marvaux;
        m.state.joined = [];
        for (const k of Object.keys(m.squad.men)) m.squad.men[k].joined = k === 'reece';
        m.state.landing = { x: id === 'lofty' ? 18 : -28, z: id === 'lofty' ? -10 : 10, hard: id === 'lofty', spotted: 0 };
        m.jump('pasture', 'landing');
      }, first);
      await tick(1);
      await M(() => window.__marvaux.press('Cut away'));
      await until(idle, 30, 'cut away, ' + first);
      await M((id) => { const m = window.__marvaux; m.press('Click'); const t = m.squad.men[id]; m.walk([[t.x, t.z]]); }, first);
      await until(`() => window.__marvaux.squad.men['${first}'].joined`, 60, 'find ' + first);
      await until(idle, 30, 'find line, ' + first);
      await M(() => window.__marvaux.walk(window.__marvaux.squad.men.reece.x > 12 ? [[12.3, 0.4], [-14, 0]] : [[12.3, 0.4], [26, 0.4]]));
      await until(() => window.__marvaux.snapshot().replyOpen !== null, 60, 'R03 opens, ' + first);
      const ro = (await snap()).replyOpen;
      const want = first === 'lofty' ? 'R03a' : 'R03c';
      const idsNow = await said();
      const hardLine = first !== 'lofty' || idsNow.includes('2.03');
      if (ro !== want || !hardLine) fail(name, `found ${first} first: expected ${want}, got ${ro}; lines ${idsNow.join(' ')}`);
      else console.log(`[${name}] ${first} found first${first === 'lofty' ? ' after a hard landing (2.03 said)' : ''}: leg 2a plays its ${first} form and opens ${want}`);
      await gather(null);
    }
  }

  // ---------- what the transcript shows ----------
  const T = allLines;
  const texts = new Set(await M(() => window.__marvaux.scriptTexts()));
  const overlaps = T.filter((e) => e.overlap);
  if (overlaps.length) fail(name, `${overlaps.length} overlapping lines, first: ${overlaps[0].text}`);
  const strays = T.filter((e) => !texts.has(e.text));
  if (strays.length) fail(name, `${strays.length} lines not in the script, first: ${strays[0].text}`);
  if (!T.some((e) => e.kind === 'pickup')) fail(name, 'no run was cut and resumed with a pick-up line');
  // NOTHING IS SAID TWICE in a play-through: not across reloads, sandbox re-entry, a branch out and back or a fight.
  // Counted on the text a player reads (speaker and words), so two ids with the same words count too.
  const heard = new Map();
  for (const e of T) {
    const k = `${e.pt}|${e.speaker}|${e.text}`;
    if (!heard.has(k)) heard.set(k, []);
    heard.get(k).push(e);
  }
  const repeats = [...heard.values()].filter((v) => v.length > 1);
  for (const v of repeats) console.log(`[${name}] HEARD ${v.length} TIMES: ${v[0].speaker.toUpperCase()}: ${v[0].text}   (${v.map((e) => `${e.id || e.kind} in ${e.sandbox}${e.leg ? ':' + e.leg : ''} at ${e.t}`).join('; ')})`);
  const mainRepeats = repeats.filter((v) => v[0].pt === 1).length;
  console.log(`[${name}] lines heard more than once: ${repeats.length} in all play-throughs, ${mainRepeats} in the main run of ${T.filter((e) => e.pt === 1).length} lines`);
  if (repeats.length) fail(name, `${repeats.length} lines were said more than once`);
  // pacing: the gap between consecutive lines of the same walk-and-talk run
  const gaps = [];
  for (let i = 1; i < T.length; i++) if (T[i].kind === 'run' && T[i - 1].kind === 'run' && T[i].run === T[i - 1].run && !T[i - 1].cut && T[i].t > T[i - 1].t) gaps.push(T[i].t - T[i - 1].t);
  const mean = gaps.reduce((a, b) => a + b, 0) / (gaps.length || 1);
  console.log(`[${name}] ${T.length} lines said in all. Walk-and-talk pacing: ${gaps.length} gaps, mean ${mean.toFixed(2)} s, min ${Math.min(...gaps).toFixed(2)} s, max ${Math.max(...gaps).toFixed(2)} s`);
  if (gaps.length && (mean < 2.2 || mean > 3.4)) fail(name, `walk-and-talk pacing is ${mean.toFixed(2)} s a line, wanted about 2.5-3`);
  if (gaps.length && Math.min(...gaps) < 2.15) fail(name, `two run lines only ${Math.min(...gaps).toFixed(2)} s apart`);
  console.log(`[${name}] longest silence while walking, by leg (s):`, JSON.stringify(Object.fromEntries(Object.entries(silence).map(([k, v]) => [k, +v.toFixed(1)]))));
  // on a leg the walk is talked through. Off the legs (wandering, a branch walked a second time) the men talk only while
  // they have something new to say: the one-shot idle lines run out and then they are quiet, which is reported, not failed
  for (const [k, v] of Object.entries(silence)) {
    if (v <= 4.05) continue;
    if (/:off-leg$/.test(k)) console.log(`[${name}] quiet: ${v.toFixed(1)} s of walking with nothing said, ${k}`);
    else fail(name, `${v.toFixed(1)} s of silent walking on ${k}`);
  }
  console.log(`[${name}] legs, measured: id, metres, table, seconds spent on it`);
  for (const sb of Object.keys(legs)) for (const id of Object.keys(legs[sb])) console.log(`  ${id.padEnd(7)} ${legs[sb][id].length.toFixed(1).padStart(5)} m   table ${String(legs[sb][id].table).padStart(3)} m   ${legs[sb][id].movingTime.toFixed(1).padStart(5)} s`);
  console.log(`[${name}] cost per sandbox (one frame): draw calls, triangles drawn, meshes, point lights, geometries held, dressing pieces`);
  // the renderer must not be holding geometry that is no longer in the scene: everything is freed on a sandbox change
  for (const id of Object.keys(perf)) if (perf[id].geometries > perf[id].sceneGeometries + 12) fail(name, `${id}: the renderer holds ${perf[id].geometries} geometries, the scene has ${perf[id].sceneGeometries}: something was not freed`);
  for (const id of Object.keys(perf)) console.log(`  cost ${id.padEnd(11)} ${String(perf[id].calls).padStart(5)} calls  ${String(Math.round(perf[id].triangles / 1000)).padStart(5)}k tris  ${String(perf[id].meshes).padStart(4)} meshes  ${perf[id].lights} lights  ${perf[id].geometries} geometries held (${perf[id].sceneGeometries} in the scene)  ${perf[id].dressing} dressing`);
  for (const l of fightLog) console.log(`[${name}] fight ${l}`);
  console.log(`[${name}] events emitted:`, [...eventsSeen].join(', '));
  console.log(`[${name}] end state of the main run:`, JSON.stringify({ flags: endState.flags, tally: endState.tally, replies: endState.replies, objective: endState.objective }));
  await ctx.close();
}
await browser.close();
console.log(failures ? `${failures} FAILURE(S)` : 'all checks passed', '· screenshots in', out);
process.exit(failures ? 1 : 0);
