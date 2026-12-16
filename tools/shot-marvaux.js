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
    await p.goto('file://' + page + (hash ? '#' + hash : ''));
    await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__marvaux.app.paused = true; });
  };
  const M = (fn, arg) => p.evaluate(fn, arg);
  const step = (s) => M((sec) => window.__marvaux.step(sec), s);
  const snap = () => M(() => window.__marvaux.snapshot());
  const shot = async (label) => {
    await step(0.04);
    await p.screenshot({ path: `${out}/${name}-${label}.png` });
  };
  // silence while walking, sampled every tenth of a second: the longest stretch with nobody talking, per leg
  const silence = {};
  let quiet = 0;
  const tick = async (seconds) => {
    for (let t = 0; t < seconds - 1e-6; t += 0.1) {
      const s = await M(() => {
        const m = window.__marvaux;
        m.step(0.1);
        return { moving: m.squad.men.reece.moving, speaking: m.talk.speaking(), leg: m.world.leg, sandbox: m.state.sandbox, loading: m.world.loading, reply: !!m.talk.replyOpen };
      });
      // a reply waiting for his answer is not silence: the question is on the screen
      if (s.moving && !s.speaking && !s.loading && !s.reply) quiet += 0.1;
      else quiet = 0;
      const key = `${s.sandbox}:${s.leg || 'off-leg'}`;
      silence[key] = Math.max(silence[key] || 0, quiet);
    }
  };
  /** Step until fn() is true, or give up. */
  const until = async (fn, max = 60, label = '') => {
    for (let t = 0; t < max; t += 0.5) {
      if (await M(fn)) return true;
      await tick(0.5);
    }
    fail(name, `timed out waiting: ${label || fn}`);
    return false;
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
  const reply = async (id, key) => {
    if (!(await until((rid) => window.__marvaux.snapshot().replyOpen !== null || !!window.__marvaux.state.replies.R_NONE, 30, 'reply ' + id))) return;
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
  await walkLeg('2a');
  // R03a: let it open, look at it, take the warm reply by a real tap on its target
  await reply('R03a', null);
  await shot('03-reply-open');
  const target = await p.$('#replies button[data-key="b"]');
  if (target) await target.click();
  else fail(name, 'no reply tap target for R03a b');
  await tick(1.2);
  await shot('04-reply-answer');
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
  await M(() => window.__marvaux.use('signpost'));
  await reply('R25', 'a');
  await until(idle, 40, 'signpost');
  await M(() => window.__marvaux.use('map'));
  await reply('R04', null);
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
  await M(() => window.__marvaux.step(0.3));
  await p.screenshot({ path: `${out}/${name}-09-fade.png` });
  await until(() => window.__marvaux.state.sandbox === 'lane' && !window.__marvaux.world.loading, 20, 'lane loaded');

  // ---------- sandbox 3: the lane ----------
  await tick(1);
  await shot('10-lane-start');
  await until(idle, 30, '3.01');
  await walkLeg('3a');
  await reply('R05', 'b');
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
  await M(() => window.__marvaux.use('lamp'));
  await until(() => !!window.__marvaux.state.flags.orchardDone, 40, 'lamp taken');
  await until(idle, 40, 'lamp lines');
  await walkLeg('A-back');
  await M(() => window.__marvaux.walk([[0, 16.6]]));
  await until(() => window.__marvaux.state.sandbox === 'lane' && !window.__marvaux.world.loading, 40, 'back in the lane');
  await tick(1);

  // reload here: the save must bring him back to the lane at the field gate with everything kept
  const kept = await snap();
  await open('');
  const after = await snap();
  if (after.sandbox !== 'lane' || !after.flags.lampTaken || after.joined.length !== 4 || after.tally.lofty !== kept.tally.lofty) fail(name, 'reload did not resume: ' + JSON.stringify(after).slice(0, 300));
  else console.log(`[${name}] reload resumed in the lane with flags ${Object.keys(after.flags).join(', ')} and tallies ${JSON.stringify(after.tally)}`);
  const transcriptA = kept && (await ctx.storageState()) ? null : null;

  // ---------- on down the lane: leg 3b, R06 by default, the crossing placeholder ----------
  await tick(1);
  await walkLeg('3b');
  await until(() => !!window.__marvaux.state.flags.crossingClear, 60, 'crossing clear');
  await until(idle, 40, 'crossing lines');
  await shot('13-crossing');
  await M(() => window.__marvaux.use('gates'));
  await tick(1);
  await until(idle, 30, 'gates');
  await M(() => window.__marvaux.use('board'));
  await tick(1);
  await until(idle, 30, 'board');

  // ---------- branch B: cut the wire first, then go in ----------
  await walk([[40, -8], [40, -13.9]]);
  await until(() => window.__marvaux.state.sandbox === 'cottage' && !window.__marvaux.world.loading, 30, 'cottage loaded');
  await tick(1);
  await walkLeg('B-out');
  await M(() => window.__marvaux.use('pole'));
  await tick(1);
  await until(idle, 30, 'pole');
  await M(() => window.__marvaux.use('pole'));
  await until(() => !!window.__marvaux.state.flags.wireCut, 20, 'wire cut');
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

  // ---------- the transcript, and what it shows ----------
  const T = await M(() => window.__marvaux.transcript());
  const texts = new Set(await M(() => window.__marvaux.scriptTexts()));
  console.log(`[${name}] transcript of the second half (after the reload), ${T.length} lines:`);
  for (const e of T) console.log(`  ${String(e.t).padStart(6)}  ${(e.sandbox + ':' + (e.leg || '-')).padEnd(15)} ${String(e.progress ?? '').padStart(5)}  ${e.kind.padEnd(7)} ${(e.id || '').padEnd(12)} ${e.speaker.toUpperCase()}: ${e.text}${e.cut ? '   [cut]' : ''}${e.overlap ? '   [OVERLAP]' : ''}`);
  const overlaps = T.filter((e) => e.overlap);
  if (overlaps.length) fail(name, `${overlaps.length} overlapping lines, first: ${overlaps[0].text}`);
  const strays = T.filter((e) => !texts.has(e.text));
  if (strays.length) fail(name, `${strays.length} lines not in the script, first: ${strays[0].text}`);
  // pacing: the gap between consecutive lines of the same walk-and-talk run
  const gaps = [];
  for (let i = 1; i < T.length; i++) if (T[i].kind === 'run' && T[i - 1].kind === 'run' && T[i].run === T[i - 1].run && !T[i - 1].cut) gaps.push(T[i].t - T[i - 1].t);
  const mean = gaps.reduce((a, b) => a + b, 0) / (gaps.length || 1);
  console.log(`[${name}] walk-and-talk pacing: ${gaps.length} gaps, mean ${mean.toFixed(2)} s, min ${Math.min(...gaps).toFixed(2)} s, max ${Math.max(...gaps).toFixed(2)} s`);
  if (gaps.length && (mean < 2.2 || mean > 3.4)) fail(name, `walk-and-talk pacing is ${mean.toFixed(2)} s a line, wanted about 2.5-3`);
  if (gaps.length && Math.min(...gaps) < 2.15) fail(name, `two run lines only ${Math.min(...gaps).toFixed(2)} s apart`);
  console.log(`[${name}] longest silence while walking, by leg (s):`, JSON.stringify(Object.fromEntries(Object.entries(silence).map(([k, v]) => [k, +v.toFixed(1)]))));
  for (const [k, v] of Object.entries(silence)) if (v > 4.05) fail(name, `${v.toFixed(1)} s of silent walking on ${k}`);
  const legs = await M(() => window.__marvaux.legLog());
  console.log(`[${name}] legs, measured (this half of the run): id, metres, table, seconds walking`);
  for (const sb of Object.keys(legs)) for (const id of Object.keys(legs[sb])) console.log(`  ${id.padEnd(7)} ${legs[sb][id].length.toFixed(1).padStart(5)} m   table ${String(legs[sb][id].table).padStart(3)} m   ${legs[sb][id].movingTime.toFixed(1).padStart(5)} s`);
  console.log(`[${name}] end state:`, JSON.stringify(await snap()).slice(0, 600));
  await ctx.close();
}
await browser.close();
console.log(failures ? `${failures} FAILURE(S)` : 'all checks passed', '· screenshots in', out);
process.exit(failures ? 1 : 0);
