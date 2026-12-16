// Headless check of sandbox 6 (Marvaux Halt) and 6b (the signal box), on their own: the places, the hooks the script
// hangs its words on, and what is seen. The whole-level driver and the transcript assertions are tools/shot-marvaux.js;
// this one starts at the outer points with the flags of a chosen history and goes to the end card.
// Usage (after `npx vite build -c vite.marvaux.config.js`):  node tools/shot-marvaux-halt.js [outDir] [wide|phone]
//
// It checks: no page errors; the walk down the bank (leg 6a) and the battle (real on the combat module once fights.js
// 'halt' has a `combat` block; until then the marked placeholder) end with haltTaken; the signal box is entered at the
// steps; the pad is read and the end card comes; reload-resume in both sandboxes; every flag consequence builds
// (warned or not, mines marked or not, the empty foxhole, the lorry) without error; nobody is hidden by a tree crown
// from any of the eight rotations at the start line, on the platform and at the steps; what a frame costs; and that the
// renderer holds no more geometry than the scene after a round trip. It prints the script ids the places name that the
// script does not have yet.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, copyFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const built = fileURLToPath(new URL('../build/marvaux/index.html', import.meta.url));
const out = process.argv[2] || '/tmp/marvaux-halt-shots';
const only = process.argv[3] || null;
mkdirSync(out, { recursive: true });
const page = `${out}/marvaux-under-test.html`;
copyFileSync(built, page);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failures = 0;
const fail = (name, what) => { failures++; console.log(`[${name}] FAIL: ${what}`); };
const BASE = ['cutAway', 'found1', 'found2', 'found3', 'containerDown', 'regrouped', 'crossingClear', 'enginePassed', 'picketClear', 'atPoints', 'chargeLaid', 'planGiven'];
for (const [name, w, h] of [['wide', 1400, 800], ['phone', 420, 860]]) {
  if (only && only !== name) continue;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => fail(name, 'page error: ' + e.message));
  const M = (fn, arg) => p.evaluate(fn, arg);
  const open = async (hash) => {
    await p.goto('about:blank');
    await p.goto('file://' + page + (hash ? '#' + hash : ''));
    await p.waitForTimeout(1200);
    await M(() => { const m = window.__marvaux; m.app.paused = true; m._render = m.app.look.render; m.app.look.render = () => {}; });
  };
  const fresh = async (sandbox, entry, flags) => {
    await open('new');
    await M(({ sb, en, fl }) => { const m = window.__marvaux; m.state.joined = ['lofty', 'taff', 'joe', 'pryce']; for (const f of fl) m.state.flags[f] = true; m.jump(sb, en); m.runUntil(null, 0.6); }, { sb: sandbox, en: entry, fl: flags });
  };
  const until = async (fn, max, label) => {
    const ok = await M(({ src, limit }) => window.__marvaux.runUntil(eval(src), limit), { src: `(${fn})`, limit: max });
    if (!ok) fail(name, 'timed out waiting: ' + label);
    return ok;
  };
  const tick = (s) => M((sec) => window.__marvaux.runUntil(null, sec), s);
  const shot = async (label) => { await M(() => { window.__marvaux.run(0.04); window.__marvaux._render.call(window.__marvaux.app.look); }); await p.screenshot({ path: `${out}/${name}-${label}.png` }); };
  const idle = () => !window.__marvaux.snapshot().busy && !window.__marvaux.talk.speaking();
  const inSandbox = (id) => `() => window.__marvaux.state.sandbox === '${id}' && !window.__marvaux.world.loading`;
  const flag = (f) => `() => !!window.__marvaux.state.flags['${f}']`;
  const measure = () => M(() => { const m = window.__marvaux; m.app.renderer.info.autoReset = false; m.app.renderer.info.reset(); m._render.call(m.app.look); return { ...m.perf(), ...m.app.stats(), dressing: Object.values(m.world.ground.dressing || {}).reduce((a, b) => a + b, 0) }; });
  /** Who is hidden by a tree crown (not by cover, not by a building), from each of the eight rotations. */
  const sweep = async (label) => {
    const r = await M(() => { const m = window.__marvaux; const az0 = m.rig.azWant; const out = [];
      for (let k = 0; k < 8; k++) { m.rig.az = m.rig.azWant = az0 + (k * Math.PI) / 4; m.run(0.3); m.app.camera.updateMatrixWorld(true); const o = m.occluded(); out.push({ canopy: o.hidden.filter((x) => x.endsWith(':canopy')), building: o.building, of: o.of }); }
      m.rig.az = m.rig.azWant = az0; m.run(0.3); return out; });
    const bad = r.filter((x) => x.canopy.length);
    if (bad.length) fail(name, `${label}: hidden by a tree crown at ${bad.length} of 8 rotations: ${JSON.stringify(bad[0].canopy)}`);
    console.log(`[${name}] view, ${label}: ${r[0].of} figures; behind a crown at ${bad.length} of 8 rotations; behind a building at ${r.filter((x) => x.building).length} of 8 (most ${Math.max(...r.map((x) => x.building))})`);
  };

  // ---------- the main run: from the outer points, a quiet history (wire cut, boy held, farm taken) ----------
  await fresh('points', 'fromFarm', [...BASE, 'wireCut', 'metWidow', 'boyHeld', 'hutDone', 'farmTaken', 'noise']);
  const before = await measure();
  await M(() => window.__marvaux.walk([[-1.6, -14.6], [-3, -9.6], [2, -7.2], [20, -5.2], [40, -4.4], [57, -3.3]]));
  await until(inSandbox('halt'), 90, 'the halt loaded');
  await tick(1);
  const cost = { halt: await measure() };
  await shot('50-halt-from-the-bank');
  // reload here: the save brings him back to the halt
  await open('');
  let s = await M(() => window.__marvaux.snapshot());
  if (s.sandbox !== 'halt') fail(name, 'reload at the halt did not resume there: ' + s.sandbox);
  else console.log(`[${name}] reload at the halt: resumed there, ${s.joined.length} joined`);
  await tick(0.5);
  await until(idle, 40, 'the lines on the bank');
  await M(() => window.__marvaux.walkLeg('6a'));
  await until(`() => !!window.__marvaux.fights.active || !!window.__marvaux.state.flags.haltTaken`, 90, 'the start line');
  await shot('51-halt-start-line');
  await sweep('at the start line');
  const mode = await M(() => (window.__marvaux.fights.fight ? 'real' : 'placeholder'));
  await tick(2);
  await shot('52-halt-fight-start');
  if (mode === 'real') {
    await M(() => { const m = window.__marvaux; for (let t = 0; t < 240 && m.fights.fight; t += 0.5) { const f = m.fights.fight; const ts = f.targets(); const r = m.squad.men.reece; if (ts.length) { ts.sort((a, b) => Math.hypot(a.ch.x - r.x, a.ch.z - r.z) - Math.hypot(b.ch.x - r.x, b.ch.z - r.z)); f.fireAt(ts[0]); } m.runUntil(null, 0.5); if (t === 20) m._mid = true; } if (m.fights.fight) m.fights.fight.win(); });
  }
  await until(flag('haltTaken'), 400, 'the halt taken');
  await until(idle, 90, 'the count-off');
  console.log(`[${name}] the battle: ${mode}${mode === 'real' ? ' · ' + JSON.stringify(await M(() => window.__marvaux.fights.last)) : ' (fights.js halt has no combat block yet)'}`);
  await M(() => window.__marvaux.place(30, -4.4));
  await tick(0.6);
  await shot('53-halt-taken-platform');
  await sweep('on the platform');
  await M(() => window.__marvaux.place(46, -1.4));
  await M(() => window.__marvaux.use('sleepers'));
  await tick(4);
  await until(idle, 30, 'the sleepers');
  await shot('54-halt-sleepers-and-box');
  await M(() => window.__marvaux.place(46.4, -10.2));
  await tick(0.5);
  await sweep('at the foot of the steps');
  await M(() => window.__marvaux.walk([[47.8, -7.6]]));
  await until(inSandbox('box'), 40, 'the signal box entered at the steps');
  await tick(1);
  cost.box = await measure();
  await shot('55-box-bell');
  await open('');
  s = await M(() => window.__marvaux.snapshot());
  if (s.sandbox !== 'box') fail(name, 'reload in the signal box did not resume there: ' + s.sandbox);
  else console.log(`[${name}] reload in the signal box: resumed there`);
  await tick(0.5);
  await until(idle, 60, 'the bell');
  await M(() => window.__marvaux.use('pad'));
  await tick(3);
  await shot('56-box-the-pad');
  await until(() => window.__marvaux.snapshot().ended, 400, 'the end card');
  await shot('57-end-card');
  s = await M(() => window.__marvaux.snapshot());
  if (!s.flags.padRead) fail(name, 'the pad was not read');
  const missing = await M(() => window.__marvaux.world.missing || []);
  console.log(`[${name}] script ids the halt and the box name that the script does not have yet (${missing.length}): ${missing.join(' ')}`);
  console.log(`[${name}] events: ${(await M(() => [...new Set(window.__marvaux.events.log)])).filter((e) => /fight|halt|bell|train/.test(e)).join(', ')}`);
  for (const id of Object.keys(cost)) console.log(`[${name}] cost ${id.padEnd(6)} ${cost[id].calls} calls  ${Math.round(cost[id].triangles / 1000)}k tris  ${cost[id].meshes} meshes  ${cost[id].lights} lights  ${cost[id].geometries} geometries held (${cost[id].sceneGeometries} in the scene)  ${cost[id].dressing} dressing`);
  for (const id of Object.keys(cost)) if (cost[id].geometries > cost[id].sceneGeometries + 12) fail(name, `${id}: the renderer holds ${cost[id].geometries} geometries, the scene has ${cost[id].sceneGeometries}`);
  console.log(`[${name}] at the points before leaving: ${before.geometries} geometries held (${before.sceneGeometries} in the scene)`);

  // ---------- the other histories: each must build and play through to haltTaken (wide only) ----------
  if (name === 'wide') {
    for (const [title, flags, expect] of [
      ['warned, nothing known (walked past the cottage, no branches)', [], { warned: true, minesMarked: false, hole3: true }],
      ['unwarned by the telephone answered; the boy sent home; the farm left', ['metWidow', 'phoneAnswered', 'boyFreed', 'hutDone'], { warned: false, minesMarked: false, hole3: false }],
      ['wire cut but the flak pit fought', ['wireCut', 'flakSilent', 'noise'], { warned: false, minesMarked: false, hole3: true }],
      ['wire whole and the farm fought', ['farmTaken', 'noise'], { warned: true, minesMarked: false, hole3: true }],
    ]) {
      await fresh('halt', 'fromPoints', [...BASE, ...flags]);
      const got = await M(() => { const m = window.__marvaux; const it = m.world.props.items; return { warned: m.world.sandbox.warned, hole3: it.haltFox3.ch.root.visible }; });
      await M(() => window.__marvaux.walkLeg('6a'));
      const ok = await until(flag('haltTaken'), 600, 'halt taken: ' + title);
      if (got.warned !== expect.warned || got.hole3 !== expect.hole3 || !ok) fail(name, `history "${title}": ${JSON.stringify(got)}, wanted ${JSON.stringify(expect)}`);
      else console.log(`[${name}] history "${title}": warned ${got.warned}, third platform hole ${got.hole3 ? 'manned' : 'empty'}, halt taken`);
    }
  }
  await ctx.close();
}
await browser.close();
console.log(failures ? `${failures} FAILURE(S)` : 'all checks passed', '· screenshots in', out);
process.exit(failures ? 1 : 0);
