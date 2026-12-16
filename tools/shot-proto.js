// Headless check of the built prototypes page: loads build/proto/index.html#<vignette>, reports page errors, mesh and
// point-light counts, drives each mechanic and saves screenshots of the key states.
// Usage (after `npx vite build -c vite.proto.config.js`):  node tools/shot-proto.js [outDir] [vignette ...]
// Needs Playwright with Chromium on the machine. Software WebGL runs at a few frames a second, so the script advances
// the simulation with window.__proto.step(seconds) instead of waiting; motion and frame rate cannot be judged from this.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const pagePath = fileURLToPath(new URL('../build/proto/index.html', import.meta.url));
const out = process.argv[2] || fileURLToPath(new URL('../shots-proto', import.meta.url));
const only = process.argv.slice(3);
mkdirSync(out, { recursive: true });

// Each driver gets (page, shot, log). shot(label) advances nothing; it waits for a frame and saves a screenshot.
const DRIVERS = {
  async ww2(p, shot, log) {
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const state = () => ev(() => {
      const a = window.__proto;
      const s = a.state;
      const P = s.player;
      return JSON.stringify({
        cover: P.slot && P.slot.cover.kind, inCover: P.inCover, y: +s.soldier.y.toFixed(2), stance: s.soldier.stance, hp: Math.round(P.hp),
        pinned: +s.pinned.toFixed(2), ammo: P.ammo, mode: s.mode, note: s.note, alert: s.ff.alert,
        hostiles: s.enemies.filter((e) => !e.dead).length, gunner: s.gunner.dead ? 'down' : 'up',
      });
    });
    // screen position of the nearest living rifleman's chest
    const nearest = () => ev(() => {
      const a = window.__proto;
      const s = a.state;
      const live = s.enemies.filter((e) => !e.dead).sort((p, q) => Math.hypot(p.ch.x - s.soldier.x, p.ch.z - s.soldier.z) - Math.hypot(q.ch.x - s.soldier.x, q.ch.z - s.soldier.z));
      if (!live.length) return null;
      const c = live[0].ch.chest(new (a.camera.position.constructor)());
      return { ...a.toScreen(c.x, c.y, c.z), i: s.enemies.indexOf(live[0]) };
    });
    await shot('start');
    // a real click on the first crater's marker: he bounds there (Dropship's orderCover picks the slot) and drops in
    const at = await ev(() => { const a = window.__proto; const c = a.state.covers[4]; return a.toScreen(c.x, Math.max(c.y, 0) + 0.6, c.z); });
    await p.mouse.click(at.x, at.y);
    await p.waitForTimeout(300);
    await ev(() => window.__proto.step(0.6));
    await shot('ff-bounding');
    await ev(() => window.__proto.step(3));
    log('after click on crater: ' + await state());
    // on to the third foxhole, then a real press-and-hold on the nearest rifleman until he drops
    await ev(() => { const a = window.__proto; a.state.orderCover(a.state.covers[2]); a.step(4); });
    log('in foxhole: ' + await state());
    await shot('ff-in-foxhole');
    const before = JSON.parse(await state()).hostiles;
    let target = await nearest();
    if (target && target.x > 0 && target.x < p.viewportSize().width && target.y > 0 && target.y < p.viewportSize().height) {
      await p.mouse.move(target.x, target.y);
      await p.mouse.down();
      await ev(() => window.__proto.step(0.9));
      log('holding fire from the foxhole: ' + await state());
      await shot('ff-fire-from-foxhole');
      await ev((i) => { const a = window.__proto; for (let k = 0; k < 160 && !a.state.enemies[i].dead; k++) a.step(0.1); }, target.i);
      await p.mouse.up();
      await ev(() => window.__proto.step(0.4));
      log(`held fire with a real press: hostiles ${before} -> ` + JSON.parse(await state()).hostiles);
    } else log('nearest rifleman is off screen here; real-press fire skipped');
    await shot('ff-enemy-down');
    // catch a rifleman with his warning up, and a machine-gun burst while the soldier is in the open
    await ev(() => { const a = window.__proto; for (let k = 0; k < 300 && !a.state.enemies.some((e) => e.telegraph); k++) a.step(0.05); });
    await shot('ff-enemy-telegraph');
    await ev(() => { const a = window.__proto; a.state.orderMove(2.5, 0.8); for (let k = 0; k < 400 && !a.state.burst; k++) a.step(0.05); a.step(0.6); });
    log('in the open under the gun: ' + await state());
    await shot('ff-suppressed-in-open');
    await ev(() => { const a = window.__proto; for (let k = 0; k < 600 && a.state.mode === 'free' && a.state.pinned < 1; k++) a.step(0.05); a.step(0.3); });
    log('pinned out in the open: ' + await state());
    await ev(() => window.__proto.step(4));
    // behind the wreck (tall cover): a point just past the wreck has no clean line; a rifleman is reached by sliding to an edge
    await ev(() => { const a = window.__proto; const s = a.state; s.player.hp = 100; s.pinned = 0; s.orderCover(s.covers[3]); a.step(4); s.orderCover(s.covers[7], { x: 6, z: -4.3 }); a.step(5); });
    log('behind the wreck: ' + await state());
    await ev(() => { const a = window.__proto; const s = a.state; const V = a.camera.position.constructor; s.fireAt(new V(10.5, 0.6, -4.4)); a.step(0.6); });
    log('aiming into own cover: ' + await state());
    await shot('ff-no-clear-shot');
    await ev(() => { const a = window.__proto; const s = a.state; s.fireAt(null); a.step(0.6); const e = s.enemies.filter((q) => !q.dead)[0]; if (e) { s.fireAt(e); a.step(1.2); } });
    await shot('ff-edge-of-tall-cover');
    await ev(() => { const a = window.__proto; const s = a.state; for (let k = 0; k < 400 && s.enemies.some((q) => !q.dead); k++) { if (!s.player.script) s.fireAt(s.enemies.filter((q) => !q.dead)[0]); a.step(0.1); } s.fireAt(null); });
    log('riflemen dealt with: ' + await state());
    // silence the gun from the forward foxhole, then go to the wounded man
    await ev(() => { const a = window.__proto; const s = a.state; s.pinned = 0; s.orderCover(s.covers[3]); a.step(5); s.fireAt(s.gunner); for (let k = 0; k < 300 && !s.gunner.dead; k++) a.step(0.1); s.fireAt(null); a.step(0.5); });
    log('gun: ' + await state());
    await shot('ff-gun-silenced');
    await ev(() => { const a = window.__proto; const s = a.state; s.pinned = 0; s.orderCover(s.covers[8]); a.step(5); });
    await p.waitForTimeout(2500);
    await shot('goal');
    log('done: ' + await ev(() => window.__proto.state.done) + ' ' + await state() + ' ' + JSON.stringify(await ev(() => window.__proto.stats())));
  },
  async breach(p, shot, log, { w, h }) {
    await shot('start');
    // plan with real clicks where the target is on screen; fall back to the debug handle where it is not (phone)
    const tap = async (kind, op, id) => {
      const at = await p.evaluate(([kind, op, id]) => {
        const a = window.__proto;
        const s = a.state;
        if (kind === 'op') return a.toScreen(s.ops[op].ch.x, 1.1, s.ops[op].ch.z);
        if (kind === 'door') { const d = s.doors.find((q) => q.id === id); return a.toScreen(d.x, 0.8, d.z); }
        const r = s.areas[id].at; return a.toScreen(r[0] + 1.2, 0, r[1] - 0.6);
      }, [kind, op, id]);
      const onScreen = at.x > 10 && at.x < w - 10 && at.y > 60 && at.y < h - 120;
      if (onScreen) { await p.mouse.click(at.x, at.y); await p.waitForTimeout(250); return 'click'; }
      await p.evaluate(([kind, op, id]) => { const s = window.__proto.state; if (kind === 'op') s.select(op); else if (kind === 'door') s.addDoor(s.ops.indexOf(s.selected), id); else s.addRoom(s.ops.indexOf(s.selected), id); }, [kind, op, id]);
      return 'handle';
    };
    // wide: a careful plan. phone: Cyan goes alone into the store room past its blind corner; Violet is left unassigned.
    const careful = w > h;
    const plan = careful
      ? [['op', 0], ['door', 0, 'd0'], ['door', 0, 'd1'], ['room', 0, 'A'], ['op', 1], ['door', 1, 'd3'], ['room', 1, 'C'], ['door', 1, 'd8'], ['room', 1, 'B'], ['op', 2], ['door', 2, 'd6'], ['door', 2, 'd6'], ['room', 2, 'D'], ['door', 2, 'd7'], ['op', 3], ['door', 3, 'd5'], ['room', 3, 'E']]
      : [['op', 0], ['door', 0, 'd0'], ['door', 0, 'd2'], ['room', 0, 'B'], ['op', 1], ['door', 1, 'd1'], ['room', 1, 'A'], ['op', 2], ['door', 2, 'd4'], ['door', 2, 'd4'], ['room', 2, 'D']];
    const how = [];
    for (const step of plan) how.push(await tap(...step));
    log('plan input: ' + how.filter((x) => x === 'click').length + ' real clicks, ' + how.filter((x) => x === 'handle').length + ' via handle; routes: ' + await p.evaluate(() => JSON.stringify(window.__proto.state.ops.map((o) => o.route.map((r) => (r.door ? r.door.id + (r.hold ? 'H' : '') : r.area)).join('>')))));
    await shot('plan');
    await p.click('#game button:text-is("Go")');
    await p.evaluate(() => window.__proto.step(4.5));
    await shot('execute-1');
    await p.evaluate(() => window.__proto.step(4));
    await shot('execute-2');
    await p.click('#game button:text-is("Release holds")');
    await p.evaluate(() => { const a = window.__proto; for (let i = 0; i < 900 && !a.state.finished; i++) a.step(0.1); });
    await p.waitForTimeout(600);
    await shot('outcome');
    log('summary: ' + await p.evaluate(() => JSON.stringify(window.__proto.state.summary)) + ' ' + JSON.stringify(await p.evaluate(() => window.__proto.stats())));
  },
  async whiteout(p, shot, log) {
    await shot('start-lull');
    // a real click on the second post of the first rope: he walks to it and clips on
    const post = await p.evaluate(() => { const a = window.__proto; const q = a.state.posts[1]; return a.toScreen(q.x, q.y, q.z); });
    await p.mouse.click(post.x, post.y);
    await p.waitForTimeout(300);
    await p.evaluate(() => window.__proto.step(4));
    log('after click on post: ' + await p.evaluate(() => { const s = window.__proto.state; return JSON.stringify({ clipped: !!s.rope, s: +s.s.toFixed(1), bearing: s.bearing }); }));
    await shot('clipped-lull');
    await p.evaluate(() => { const a = window.__proto; a.state.setGust(true, 40); a.state.goPost(3); a.step(3); });
    await shot('gust-on-rope');
    await p.evaluate(() => { const a = window.__proto; a.state.goPost(4); a.step(9); });
    log('end of first rope in gust: ' + await p.evaluate(() => { const s = window.__proto.state; return JSON.stringify({ clipped: !!s.rope, x: +s.me.x.toFixed(1), z: +s.me.z.toFixed(1), bearing: +s.bearing.toFixed(2) }); }));
    // step off the line into the open while it blows: bearing should drain and he is put back
    await p.evaluate(() => { const a = window.__proto; a.state.goGround(2.6, 3.5); a.step(2.6); });
    await shot('gust-in-open');
    await p.evaluate(() => { const a = window.__proto; for (let i = 0; i < 300 && !a.state.lostCount; i++) a.step(0.1); a.step(1.5); });
    log('lost in the open: ' + await p.evaluate(() => { const s = window.__proto.state; return JSON.stringify({ lostCount: s.lostCount, clipped: !!s.rope, x: +s.me.x.toFixed(1), z: +s.me.z.toFixed(1) }); }));
    await shot('put-back');
    // lull: cross to the second rope, the third, then the generator
    await p.evaluate(() => { const a = window.__proto; const s = a.state; s.setGust(false, 200); a.step(2); s.goPost(5); a.step(9); s.goPost(7); a.step(6); });
    await shot('second-rope-lull');
    await p.evaluate(() => { const a = window.__proto; const s = a.state; s.goPost(8); a.step(7); s.goPost(10); a.step(3); });
    await shot('at-generator');
    await p.evaluate(() => window.__proto.step(8));
    await p.waitForTimeout(1500);
    await shot('relit-lull');
    log('power: ' + await p.evaluate(() => JSON.stringify({ power: window.__proto.state.power, done: !!window.__proto.state.done, ...window.__proto.stats() })));
    await p.evaluate(() => { const a = window.__proto; a.state.setGust(true, 60); a.step(3); });
    await shot('relit-gust');
  },
};

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const name of Object.keys(DRIVERS)) {
  if (only.length && !only.includes(name)) continue;
  for (const [size, w, h] of [['wide', 1400, 800], ['phone', 420, 860]]) {
    const tag = `${name}-${size}`;
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    const requests = [];
    p.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) requests.push(r.url()); });
    p.on('console', (m) => m.type() === 'error' && console.log(`[${tag}] console error:`, m.text().slice(0, 300)));
    p.on('pageerror', (e) => console.log(`[${tag}] PAGE ERROR:`, e.message));
    await p.goto('file://' + pagePath + '#' + name);
    await p.waitForTimeout(3500);
    const log = (text) => console.log(`[${tag}] ${text}`);
    const shot = async (label) => { await p.evaluate(() => window.__proto.step(0)); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${tag}-${label}.png` }); };
    log(JSON.stringify(await p.evaluate(() => ({ name: window.__proto.name, ...window.__proto.stats() }))) + ' | render error text: ' + JSON.stringify(await p.textContent('#err')));
    await DRIVERS[name](p, shot, log, { w, h });
    log('captions: ' + JSON.stringify(await p.evaluate(() => window.__proto.captionLog || [])));
    if (requests.length) log('NETWORK REQUESTS: ' + requests.join(', '));
    await p.close();
  }
}
await browser.close();
console.log('screenshots in', out);
