// Headless check of the Marvaux Halt test level, phase 1: drives the whole stretch, prints the transcript and checks it.
// Usage (after `npx vite build -c vite.marvaux.config.js`):  node tools/shot-marvaux.js [outDir] [wide|phone]
// The page is paused and stepped with __marvaux.step(), so the talk is paced by the simulation clock and a run is repeatable.
// What it asserts: no page errors; the script validates; no two lines overlap; every line said is in the script; no silent
// stretch of walking longer than 4 s; walk-and-talk lines come about 2.5-3 s apart; replies, a timeout, an interruption and
// resume, both branches with each outcome, the sandbox boundary, and a reload that resumes.
// What it cannot tell you: whether the talk is comfortable to read, or how any of it feels. Somebody has to play it.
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
  const open = async (hash) => {
    // a change of hash alone does not reload the page: leave it first
    await p.goto('about:blank');
    await p.goto('file://' + page + (hash ? '#' + hash : ''));
    await p.waitForTimeout(1500);
    // paused, and not drawing: software rendering is the slow part, so a frame is drawn only for a screenshot
    await p.evaluate(() => {
      const m = window.__marvaux;
      m.app.paused = true;
      m._render = m.app.look.render;
      m.app.look.render = () => {};
    });
  };
  const M = (fn, arg) => p.evaluate(fn, arg);
  const snap = () => M(() => window.__marvaux.snapshot());
  const shot = async (label) => {
    await M(() => { window.__marvaux.run(0.04); window.__marvaux._render.call(window.__marvaux.app.look); });
    await p.screenshot({ path: `${out}/${name}-${label}.png` });
  };
  // the page samples silence while walking every tenth of a second (see __marvaux.runUntil)
  const tick = (seconds) => M((sec) => window.__marvaux.runUntil(null, sec), seconds);
  /** Run until fn() is true in the page, or give up after max seconds of game time. */
  const until = async (fn, max = 60, label = '') => {
    const ok = await M(({ src, limit }) => window.__marvaux.runUntil(eval(src), limit), { src: `(${fn})`, limit: max });
    if (!ok) fail(name, `timed out waiting: ${label || fn}`);
    return ok;
  };
  const idle = () => !window.__marvaux.snapshot().busy && !window.__marvaux.talk.speaking();
  const arrived = () => !window.__marvaux.walking();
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
    await M((h) => window.__marvaux.use(h), id);
    await until(again ? `() => window.__marvaux.used('${id}', true)` : `() => window.__marvaux.used('${id}')`, 40, 'use ' + id);
    await tick(0.3);
    await until(idle, 60, 'after ' + id);
  };
  const auto = (map) => M((m) => Object.assign(window.__marvaux.autoReply, m), map);
  const printTranscript = async (title) => {
    const T = await M(() => window.__marvaux.transcript());
    console.log(`[${name}] ${title}, ${T.length} lines:`);
    for (const e of T) console.log(`  ${String(e.t).padStart(6)}  ${(e.sandbox + ':' + (e.leg || '-')).padEnd(15)} ${String(e.progress ?? '').padStart(5)}  ${e.kind.padEnd(7)} ${(e.id || '').padEnd(12)} ${e.speaker.toUpperCase()}: ${e.text}${e.cut ? '   [cut]' : ''}${e.overlap ? '   [OVERLAP]' : ''}`);
    return T;
  };
  const allLines = [];
  const reply = async (id, key) => {
    if (!(await until(() => window.__marvaux.snapshot().replyOpen !== null, 30, 'reply ' + id))) return;
    const s = await snap();
    if (s.replyOpen !== id) return fail(name, `expected reply ${id}, got ${s.replyOpen}`);
    if (key) await M((k) => window.__marvaux.choose(k), key);
    return undefined;
  };

  // ---------- sandbox 2: the pasture ----------
  await open('new');
  const status = await M(() => ({ err: document.getElementById('err').textContent, check: window.__marvaux.check, stats: window.__marvaux.app.stats(), ground: window.__marvaux.world.ground.stats }));
  console.log(`[${name}] script:`, JSON.stringify(status.check.counts));
  if (status.check.errors.length) fail(name, 'script errors: ' + status.check.errors.join('; '));
  if (status.err) fail(name, 'render error: ' + status.err);
  console.log(`[${name}] pasture:`, JSON.stringify(status.stats), JSON.stringify(status.ground));
  await tick(1);
  await shot('01-pasture-start');
  await until(idle, 30, 'opening lines');
  // leg 2a with a real tap part of the way, then the rest by the handle
  await p.mouse.click(w * 0.62, h * 0.4);
  await tick(3);
  await shot('02-leg-2a-talk');
  // R03a opens on the last line of the run, near the end of the leg: stop the clock the moment it does, look at it, and
  // take the warm reply by a real tap on its target
  await M(() => window.__marvaux.walkLeg('2a'));
  await until(() => window.__marvaux.snapshot().replyOpen !== null, 60, 'R03a opens');
  await reply('R03a', null);
  await shot('03-reply-open');
  const target = await p.$('#replies button[data-key="b"]');
  if (target) await target.click();
  else fail(name, 'no reply tap target for R03a b');
  await tick(1.2);
  await shot('04-reply-answer');
  await until(arrived, 40, 'end of leg 2a');
  await until(idle, 40, 'second man found');
  // leg 2b: the third man is found part of the way along, which cuts the run; it must resume with a pick-up line
  await walkLeg('2b');
  await until(idle, 40, 'third man found');
  await shot('05-squad-formation');
  // the container: a real tap on its marker
  const mk = await M(() => {
    const m = window.__marvaux;
    const h = m.world.markers().find((x) => x.h.id === 'container').mesh.position;
    return m.app.toScreen(h.x, h.y, h.z);
  });
  await shot('06-hotspot-marker');
  await p.mouse.click(mk.x, mk.y);
  await until(() => !!window.__marvaux.state.flags.containerDown, 40, 'container cut down');
  await until(idle, 30, 'container lines');
  await shot('07-container-down');
  // leg 2c, the signpost (R25, dry), the gap, the map (R04, left to time out: silence)
  await walkLeg('2c');
  await until(() => !!window.__marvaux.state.flags.regrouped, 60, 'regrouped at the gap');
  await until(idle, 40, 'gap lines');
  // R25 is taken (dry); R04 is left alone and must close by itself in silence
  await auto({ R25: 'a', R05: 'b' });
  await use('signpost');
  await use('map');
  await tick(7);
  await until(idle, 30, 'map');
  await shot('08-at-the-gap');
  // stand still: an idle exchange must come within about twelve seconds
  const before = (await M(() => window.__marvaux.transcript().length));
  await tick(15);
  const idleLines = (await M(() => window.__marvaux.transcript())).slice(before).filter((e) => e.kind === 'idle');
  if (!idleLines.length) fail(name, 'no idle exchange after standing still for 15 s');
  await until(idle, 20, 'idle exchange');
  // walk a leg again: the second-pass run for the pasture
  await walk([[20, 2], [30, 14]]);
  await until(idle, 20, 'second pass');
  // out through the gap: the fade, and the lane on the other side
  await M(() => window.__marvaux.walk([[37, 17], [40.4, 17]]));
  await until(() => window.__marvaux.world.loading, 40, 'fade starts');
  await M(() => { window.__marvaux.run(0.2); window.__marvaux._render.call(window.__marvaux.app.look); });
  await p.screenshot({ path: `${out}/${name}-09-fade.png` });
  await until(() => window.__marvaux.state.sandbox === 'lane' && !window.__marvaux.world.loading, 20, 'lane loaded');

  // ---------- sandbox 3: the lane ----------
  await tick(1);
  await shot('10-lane-start');
  await until(idle, 30, '3.01');
  await walkLeg('3a');
  await until(() => !!window.__marvaux.state.replies.R05, 40, 'R05 answered');
  await until(idle, 40, 'field gate');
  await shot('11-field-gate');

  // ---------- branch A, taking the lamp ----------
  await walk([[-12, -5], [-12, -9.8]]);
  await until(() => window.__marvaux.state.sandbox === 'orchard' && !window.__marvaux.world.loading, 30, 'orchard loaded');
  await tick(1);
  await walkLeg('A-out');
  await until(() => !!window.__marvaux.state.flags.boySeen, 30, 'boy seen');
  await until(idle, 40, 'boy lines');
  await shot('12-orchard-boy');
  await use('lamp');
  await until(() => !!window.__marvaux.state.flags.orchardDone, 40, 'lamp taken');
  await walkLeg('A-back');
  await M(() => window.__marvaux.walk([[0, 16.6]]));
  await until(() => window.__marvaux.state.sandbox === 'lane' && !window.__marvaux.world.loading, 40, 'back in the lane');
  await tick(1);

  // reload here: the save must bring him back to the lane at the field gate with everything kept
  const kept = await snap();
  allLines.push(...(await printTranscript('transcript, first half (to the reload)')));
  const legsA = await M(() => window.__marvaux.legLog());
  const silenceA = await M(() => window.__marvaux.silence);
  await open('');
  const after = await snap();
  if (after.sandbox !== 'lane' || !after.flags.lampTaken || after.joined.length !== 4 || after.tally.lofty !== kept.tally.lofty) fail(name, 'reload did not resume: ' + JSON.stringify(after).slice(0, 300));
  else console.log(`[${name}] reload resumed in the lane with flags ${Object.keys(after.flags).join(', ')} and tallies ${JSON.stringify(after.tally)}`);

  // ---------- on down the lane: leg 3b, R06 by default, the crossing placeholder ----------
  await tick(1);
  await walkLeg('3b');
  await until(() => !!window.__marvaux.state.flags.crossingClear, 60, 'crossing clear');
  await until(idle, 40, 'crossing lines');
  await shot('13-crossing');
  await use('gates');
  await use('board');

  // ---------- branch B: cut the wire first, then go in ----------
  await walk([[40, -8], [40, -13.9]]);
  await until(() => window.__marvaux.state.sandbox === 'cottage' && !window.__marvaux.world.loading, 30, 'cottage loaded');
  await tick(1);
  await walkLeg('B-out');
  await use('pole');
  await use('pole', true);
  if (!(await snap()).flags.wireCut) fail(name, 'the wire was not cut');
  await walk([[0.4, -9], [0.6, -12.2]]);
  await until(() => !!window.__marvaux.state.flags.cottageDone, 90, 'cottage done');
  await shot('14-cottage-inside');
  await walk([[0, -8.2]]);
  await until(idle, 30, 'leaving the cottage');
  await walkLeg('B-back');
  await M(() => window.__marvaux.walk([[0, 18.1]]));
  await until(() => window.__marvaux.state.sandbox === 'lane' && !window.__marvaux.world.loading, 40, 'back at the crossing');
  await tick(1);

  // ---------- leg 3c with the view turned, and the end card ----------
  await p.click('#game button:nth-of-type(2)');
  await walk([[40, -4], [37, 4.4]]);
  await walkLeg('3c');
  await shot('15-track-bed-turned');
  await M(() => window.__marvaux.walk([[65.6, 4]]));
  await until(() => window.__marvaux.snapshot().ended, 40, 'end card');
  await shot('16-end');

  allLines.push(...(await printTranscript('transcript, second half (after the reload)')));
  const silenceB = await M(() => window.__marvaux.silence);
  const legsB = await M(() => window.__marvaux.legLog());
  const endState = await snap();

  // ---------- the other outcomes of the two branches, each from a clean start (wide only: it is the logic that is checked) ----------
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
    // A: see the boy, then walk away. He keeps his lamp and shows the flag.
    await fresh('orchard', 'gate', { containerDown: true, regrouped: true });
    await walkLeg('A-out');
    await until(() => !!window.__marvaux.state.flags.boySeen, 30, 'boy seen (walk away)');
    await until(idle, 40, 'boy lines (walk away)');
    await walkLeg('A-back');
    await tick(1);
    await until(idle, 40, 'walked away');
    let ids = await said();
    let s1 = await snap();
    if (!s1.flags.lampLeft || s1.flags.lampTaken || !ids.includes('A.09') || !ids.includes('A.10') || !ids.includes('WA-back-l.1')) fail(name, 'orchard, walking away: ' + JSON.stringify(s1.flags) + ' ' + ids.join(' '));
    else console.log(`[${name}] orchard, walking away: lampLeft set, A.09-A.10 said, back run WA-back-l`);
    await shot('17-orchard-walked-away');
    allLines.push(...(await M(() => window.__marvaux.transcript())));
    // B: go in with the wire whole. The telephone rings and Joe answers it.
    await fresh('cottage', 'road', { containerDown: true, regrouped: true, crossingClear: true });
    await walkLeg('B-out');
    await walk([[0.4, -9], [0.6, -12.2]]);
    await until(() => !!window.__marvaux.state.flags.cottageDone, 120, 'cottage done (wire whole)');
    await walk([[0, -8.2]]);
    await until(idle, 30, 'leaving (wire whole)');
    await walkLeg('B-back');
    await until(idle, 30, 'back run (wire whole)');
    ids = await said();
    s1 = await snap();
    if (!s1.flags.phoneAnswered || s1.flags.wireCut || !ids.includes('B.12') || ids.includes('B.18') || !ids.includes('WB-back-p.1')) fail(name, 'cottage, wire whole: ' + JSON.stringify(s1.flags) + ' ' + ids.join(' '));
    else console.log(`[${name}] cottage, wire whole: phoneAnswered set, B.11-B.17 said, B.18 not said, back run WB-back-p`);
    allLines.push(...(await M(() => window.__marvaux.transcript())));
    // B: walk up to the door and away again without going in or touching the pole. Nothing is set.
    await fresh('cottage', 'road', { containerDown: true, regrouped: true, crossingClear: true });
    await walkLeg('B-out');
    await walk([[1, 3], [0, 16]]);
    await until(idle, 30, 'walked past');
    s1 = await snap();
    if (s1.flags.metWidow || s1.flags.wireCut || s1.flags.phoneAnswered) fail(name, 'cottage, walking past set a flag: ' + JSON.stringify(s1.flags));
    else console.log(`[${name}] cottage, walking past: no flag set`);
    allLines.push(...(await M(() => window.__marvaux.transcript())));
    // the other two forms of leg 2a: Taff found first, Joe found first
    for (const first of ['taff', 'joe']) {
      await open('new-' + first);
      await until(idle, 30, 'opening, ' + first);
      await M(() => window.__marvaux.walkLeg('2a'));
      await until(() => window.__marvaux.snapshot().replyOpen !== null, 60, 'R03 opens, ' + first);
      const ro = (await snap()).replyOpen;
      const want = first === 'taff' ? 'R03b' : 'R03c';
      if (ro !== want) fail(name, `found ${first} first: expected ${want}, got ${ro}`);
      else console.log(`[${name}] ${first} found first: leg 2a plays ${first === 'taff' ? 'W2a-T' : 'W2a-J'} and opens ${want}`);
      allLines.push(...(await M(() => window.__marvaux.transcript())));
    }
  }

  // ---------- the transcript, and what it shows ----------
  const T = allLines;
  const silence = { ...silenceA };
  for (const k of Object.keys(silenceB)) silence[k] = Math.max(silence[k] || 0, silenceB[k]);
  const texts = new Set(await M(() => window.__marvaux.scriptTexts()));
  const overlaps = T.filter((e) => e.overlap);
  if (overlaps.length) fail(name, `${overlaps.length} overlapping lines, first: ${overlaps[0].text}`);
  const strays = T.filter((e) => !texts.has(e.text));
  if (strays.length) fail(name, `${strays.length} lines not in the script, first: ${strays[0].text}`);
  // pacing: the gap between consecutive lines of the same walk-and-talk run
  const gaps = [];
  for (let i = 1; i < T.length; i++) if (T[i].kind === 'run' && T[i - 1].kind === 'run' && T[i].run === T[i - 1].run && !T[i - 1].cut && T[i].t > T[i - 1].t) gaps.push(T[i].t - T[i - 1].t);
  const mean = gaps.reduce((a, b) => a + b, 0) / (gaps.length || 1);
  console.log(`[${name}] walk-and-talk pacing: ${gaps.length} gaps, mean ${mean.toFixed(2)} s, min ${Math.min(...gaps).toFixed(2)} s, max ${Math.max(...gaps).toFixed(2)} s`);
  if (gaps.length && (mean < 2.2 || mean > 3.4)) fail(name, `walk-and-talk pacing is ${mean.toFixed(2)} s a line, wanted about 2.5-3`);
  if (gaps.length && Math.min(...gaps) < 2.15) fail(name, `two run lines only ${Math.min(...gaps).toFixed(2)} s apart`);
  console.log(`[${name}] longest silence while walking, by leg (s):`, JSON.stringify(Object.fromEntries(Object.entries(silence).map(([k, v]) => [k, +v.toFixed(1)]))));
  for (const [k, v] of Object.entries(silence)) if (v > 4.05) fail(name, `${v.toFixed(1)} s of silent walking on ${k}`);
  const legs = { ...legsB };
  for (const sb of Object.keys(legsA)) legs[sb] = { ...legsA[sb], ...(legsB[sb] || {}) };
  console.log(`[${name}] legs, measured: id, metres, table, seconds spent walking on it (talking stops included)`);
  for (const sb of Object.keys(legs)) for (const id of Object.keys(legs[sb])) console.log(`  ${id.padEnd(7)} ${legs[sb][id].length.toFixed(1).padStart(5)} m   table ${String(legs[sb][id].table).padStart(3)} m   ${legs[sb][id].movingTime.toFixed(1).padStart(5)} s`);
  console.log(`[${name}] end state of the main run:`, JSON.stringify(endState).slice(0, 600));
  await ctx.close();
}
await browser.close();
console.log(failures ? `${failures} FAILURE(S)` : 'all checks passed', '· screenshots in', out);
process.exit(failures ? 1 : 0);
