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
  // The WW2 combat module. The page's own clock is paused and every advance is a fixed-step __proto.step(), so a run repeats.
  async ww2(p, shot, log, { w, h }) {
    const ev = (fn, arg) => p.evaluate(fn, arg);
    // First, on the fresh page and before any fight: the rate of fire. Then the page is loaded again, so the fight below
    // starts from an untouched field. (Measured after a win, nobody can fire and every weapon reads zero rounds.)
    // rate of fire: hold each weapon for 3 s at 60 and at 20 frames a second; every interval must be within 2% of 60 / rpm
    const rates = await ev(() => {
      const a = window.__proto;
      const s = a.state;
      // nothing else happens during the measurement: the clock is the script's, and the enemy does not answer
      a.paused = true;
      s.ff.over = true;
      const out = [];
      for (const fps of [60, 20]) {
        for (let i = 0; i < s.weapons.length; i++) {
          const w = s.weapons[i];
          s.setWeapon(i);
          s.fireAt(null);
          a.step(3.2, 1 / fps);
          if (s.player.ammo < w.mag) { s.reload(); a.step(w.reload + 0.3, 1 / fps); }
          s.shotLog.length = 0;
          s.fireAt({ x: s.soldier.x + 14, y: 1.3, z: s.soldier.z + 2 });
          a.step(3, 1 / fps);
          s.fireAt(null);
          const t = s.shotLog.slice();
          const d = t.slice(1).map((x, k) => x - t[k]);
          const want = 60 / w.rpm;
          const worst = d.length ? Math.max(...d.map((x) => Math.abs(x - want) / want)) : 1;
          out.push({ weapon: w.name, fps, rounds: t.length, want: +want.toFixed(4), worstPct: +(100 * worst).toFixed(3), ok: d.length > 1 && worst <= 0.02 });
        }
      }
      return out;
    });
    for (const r of rates) log(`rate of fire ${r.ok ? 'OK  ' : 'FAIL'} ` + JSON.stringify(r));
    if (rates.some((r) => !r.ok)) log('RATE OF FIRE ASSERTION FAILED');
    await p.reload();
    await p.waitForTimeout(3500);
    // sound: nothing before a gesture; a corner button must not start it; any other gesture must; the label must be truthful
    const sound = () => ev(() => {
      const a = window.__proto.state.snd.audio;
      const label = [...document.querySelectorAll('#ui button')].map((x) => x.textContent).find((x) => x.startsWith('Sound'));
      return JSON.stringify({ context: a.ctx ? a.ctx.state : 'none', running: a.running, ready: a.ready, failed: a.failed.length, label });
    });
    log('sound before any gesture: ' + await sound());
    // the settings live behind Options: open it, press one of them three times, close it. None of that may start sound.
    await p.click('#game button:text-is("Options")');
    await p.click('text=/^Camera:/');
    await p.click('text=/^Camera:/');
    await p.click('text=/^Camera:/');
    await p.click('#game button:text-is("Options")');
    await p.waitForTimeout(400);
    log('sound after corner-button taps (must still be off): ' + await sound());
    // a key press is a gesture too, and unlike a tap it gives the soldier no order, so the scripted fight is undisturbed
    await ev(() => { document.activeElement && document.activeElement.blur(); });
    await p.keyboard.press('a');
    await p.waitForTimeout(1500);
    log('sound after a gesture that is not a corner button (must be running): ' + await sound());
    await ev(() => { window.__proto.state.snd.audio.trace = []; });
    await ev(() => { window.__proto.paused = true; });
    const state = () => ev(() => {
      const a = window.__proto;
      const s = a.state;
      const P = s.player;
      return JSON.stringify({
        cover: P.slot && P.slot.cover.kind, inCover: P.inCover, x: +s.soldier.x.toFixed(1), z: +s.soldier.z.toFixed(1), y: +s.soldier.y.toFixed(2), stance: s.soldier.stance,
        hp: Math.round(P.hp), pinned: +s.pinned.toFixed(2), ammo: P.ammo, mode: s.mode, note: s.note, peekOK: P.peekOK, lift: +P.peek.lift.toFixed(2),
        hostiles: s.enemies.filter((e) => !e.dead).length, gunner: s.gunner.dead ? 'down' : 'up',
        squad: s.allies.map((A) => `${A.name}:${A.state}@${A.ch.x.toFixed(0)},${A.ch.z.toFixed(0)}`).join(' '), stats: s.stats,
      });
    });
    const onScreen = (q) => q && q.x > 8 && q.x < w - 8 && q.y > 60 && q.y < h - 150;
    const screenOf = (x, y, z) => ev(([x, y, z]) => window.__proto.toScreen(x, y, z), [x, y, z]);
    const coverAt = (i) => ev((i) => { const a = window.__proto; const c = a.state.covers[i]; return a.toScreen(c.x, c.rimY + 0.6, c.z); }, i);
    const top = () => ev(() => { const s = window.__proto.state; s.player.hp = 100; s.pinned = 0; });
    await shot('start');
    log('start: ' + await state());
    // symmetry: wherever a rifleman can hit a man firing from a hole, that man must have a firing solution back
    log('symmetry: ' + JSON.stringify(await ev(() => window.__proto.state.symmetry())));

    // 1. free movement: a real tap on open ground. He runs there and takes a knee.
    const g = await screenOf(-11.5, 0.2, 4.6);
    await p.mouse.click(g.x, g.y);
    await ev(() => window.__proto.step(0.5));
    await shot('free-move-running');
    await ev(() => window.__proto.step(2.5));
    log('after a tap on open ground: ' + await state());
    await shot('kneel-in-open');

    // 2. being hit until he drops: the picture fades and he is back in the first hole
    await ev(() => { const a = window.__proto; a.state.player.takeHit(500); a.step(0.8); });
    log('hit hard: ' + await state());
    await shot('down-fading');
    await ev(() => window.__proto.step(1.5));
    log('after the fade: ' + await state());

    // 3. foxhole to foxhole: a real tap on the next hole's marker, then on to the wall and the crater; the squad bounds up
    const hole = await coverAt(1);
    await p.mouse.click(hole.x, hole.y);
    await ev(() => window.__proto.step(3.5));
    log('second foxhole: ' + await state());
    await shot('foxhole-below-ground');
    await ev(() => window.__proto.step(5));
    log('squad after he settled: ' + await state());
    await shot('squad-bounded-up');
    await top();
    await ev(() => { const a = window.__proto; a.state.orderCover(a.state.covers[6]); a.step(4.5); });
    log('behind the low wall: ' + await state());
    await ev(() => { const a = window.__proto; a.state.orderCover(a.state.covers[5]); a.step(4.5); });
    log('in the crater: ' + await state());
    await shot('crater');

    // 4. firing out of a hole at a rifleman who is shooting back: wait for one to come up, then a real press-and-hold on him
    await top();
    const up = await ev(() => { const a = window.__proto; const s = a.state; for (let k = 0; k < 500 && !s.enemies.some((e) => e.telegraph && !e.dead); k++) a.step(0.05); const e = s.enemies.find((q) => q.telegraph && !q.dead) || s.enemies.find((q) => !q.dead); const c = e.ch.chest(new (a.camera.position.constructor)()); return { ...a.toScreen(c.x, c.y, c.z), i: s.enemies.indexOf(e), tele: e.telegraph }; });
    const shotsBefore = JSON.parse(await state()).stats.shots;
    if (onScreen(up)) {
      await p.mouse.move(up.x, up.y);
      await p.mouse.down();
      await ev(() => window.__proto.step(1.0));
      log(`real press-and-hold on rifleman ${up.i} (warning up: ${up.tele}): ` + await state());
      await shot('fire-from-hole-under-fire');
      await ev(() => window.__proto.step(2.0));
      await p.mouse.up();
    } else {
      await ev((i) => { const a = window.__proto; a.state.fireAt(a.state.enemies[i]); a.step(1.0); }, up.i);
      log(`rifleman ${up.i} is off screen; fired by script: ` + await state());
      await shot('fire-from-hole-under-fire');
      await ev(() => { const a = window.__proto; a.step(2.0); a.state.fireAt(null); });
    }
    const st1 = JSON.parse(await state());
    log(`rounds fired from the hole: ${st1.stats.shots - shotsBefore}, hits so far ${st1.stats.hits}`);
    // where did those rounds go? none may end within 3 m of him (his own lip)
    await ev(() => window.__proto.step(0.5));

    // 5. the gun: run north into its lane and stay until he is driven back
    await top();
    await ev(() => { const a = window.__proto; const s = a.state; s.orderMove(1.5, -1.5); for (let k = 0; k < 400 && !s.burst; k++) a.step(0.05); a.step(0.7); });
    log('in the lane under the gun: ' + await state());
    await shot('pinned-by-gun');
    await ev(() => { const a = window.__proto; const s = a.state; for (let k = 0; k < 600 && s.mode === 'free' && s.pinned < 1; k++) a.step(0.05); a.step(0.4); });
    log('driven back: ' + await state());
    await ev(() => window.__proto.step(4));

    // 6. tall cover (the wreck): a point just behind it has no line; a rifleman is reached from its edge
    await top();
    await ev(() => { const a = window.__proto; const s = a.state; s.orderCover(s.covers[7], { x: 6, z: -4.3 }); a.step(6); });
    await top();
    await ev(() => { const a = window.__proto; const s = a.state; const V = a.camera.position.constructor; s.fireAt(new V(10.5, 0.6, -4.4)); a.step(0.7); });
    log('behind the wreck, aiming through it: ' + await state());
    await shot('no-clear-shot');
    await ev(() => { const a = window.__proto; const s = a.state; s.fireAt(null); a.step(0.5); const e = s.enemies.filter((q) => !q.dead)[0]; if (e) { s.fireAt(e); a.step(1.4); } });
    log('from the edge of the wreck: ' + await state());
    await shot('tall-cover-edge');
    await ev(() => { const a = window.__proto; a.state.fireAt(null); a.step(0.3); });

    // 7. low cover on the south side, with the view turned one step; a real tap must still land on the cover tapped
    await top();
    await ev(() => { const a = window.__proto; const s = a.state; s.orderCover(s.covers[5]); a.step(6); s.cam.step += 1; a.step(1.2); });
    await shot('rotated-view');
    const logs = await coverAt(14);
    if (onScreen(logs)) {
      await p.mouse.click(logs.x, logs.y);
      await ev(() => window.__proto.step(5));
      log('real tap on the log pile in the turned view: ' + await state());
    } else {
      await ev(() => { const a = window.__proto; a.state.orderCover(a.state.covers[14]); a.step(5); });
      log('log pile off screen in the turned view; ordered by script: ' + await state());
    }
    await top();
    await ev(() => { const a = window.__proto; const s = a.state; const e = s.enemies.filter((q) => !q.dead).sort((p, q) => Math.hypot(p.ch.x - s.soldier.x, p.ch.z - s.soldier.z) - Math.hypot(q.ch.x - s.soldier.x, q.ch.z - s.soldier.z))[0]; if (e) { s.fireAt(e); a.step(1.2); } });
    log('firing over the logs: ' + await state());
    await shot('low-cover-rotated-firing');
    await ev(() => { const a = window.__proto; a.state.fireAt(null); a.state.cam.step -= 1; a.step(1.2); });

    // 8. clear the riflemen by scripted fire, moving up the south side as they fall
    const clear = async (coverIndex, seconds) => {
      await top();
      await ev(([i, seconds]) => { const a = window.__proto; const s = a.state; const c = s.covers[i]; if (!c.slots.some((q) => q.occupant && !q.occupant.ally && q.occupant !== s.player)) { s.orderCover(c); a.step(5); } for (let k = 0; k < seconds * 10 && s.enemies.some((q) => !q.dead) && s.mode !== 'won'; k++) { if (s.mode === 'free' && !s.player.script) { const e = s.enemies.filter((q) => !q.dead).sort((p, q) => Math.hypot(p.ch.x - s.soldier.x, p.ch.z - s.soldier.z) - Math.hypot(q.ch.x - s.soldier.x, q.ch.z - s.soldier.z))[0]; s.fireAt(e); } if (s.player.hp < 50) s.player.hp = 100; a.step(0.1); } s.fireAt(null); a.step(0.3); }, [coverIndex, seconds]);
      log(`fought from cover ${coverIndex}: ` + await state());
    };
    await clear(14, 45);
    await shot('fight-from-logs');
    await clear(10, 45);
    await clear(12, 45);
    // 9. the flank: from the south-side bags the gunner's breastwork no longer covers him
    await top();
    await ev(() => { const a = window.__proto; const s = a.state; s.fireAt(s.gunner); a.step(0.8); });
    log('laying on the gunner from the flank: ' + await state());
    await shot('flank-on-the-gun');
    await ev(() => { const a = window.__proto; const s = a.state; for (let k = 0; k < 300 && !s.gunner.dead; k++) { if (!s.player.script) s.fireAt(s.gunner); a.step(0.1); } s.fireAt(null); a.step(0.5); });
    log('gun: ' + await state());
    // 10. take the position
    await ev(() => { const a = window.__proto; const s = a.state; if (s.mode !== 'won') { s.orderMove(20.6, -4.4); for (let k = 0; k < 120 && s.mode !== 'won'; k++) a.step(0.1); } a.step(0.5); });
    await p.waitForTimeout(1500);
    await shot('position-taken');
    log('sound events through the fight: ' + await ev(() => {
      const a = window.__proto.state.snd.audio;
      const n = {};
      for (const t of a.trace) n[`${t.cat}:${t.name}`] = (n[`${t.cat}:${t.name}`] || 0) + 1;
      return JSON.stringify({ played: a.trace.length, by: n, peakVoices: a.peakVoices, dropped: a.dropped });
    }));
    log('end: ' + await state() + ' | panel: ' + JSON.stringify((await p.textContent('#panel')).slice(0, 160)) + ' ' + JSON.stringify(await ev(() => window.__proto.stats())));
  },
  // The combat module's test host (#ww2-halt and its variants): assertions on everything the WWII tab does not exercise.
  // Each group of checks starts from a freshly loaded page. The clock is the script's: adv() advances the simulation
  // without drawing, so a run repeats and is quick; pictures are drawn only where one is saved.
  async 'ww2-halt'(p, shot, log, { w, h }) {
    const ev = (fn, arg) => p.evaluate(fn, arg);
    let fails = 0;
    const check = (name, ok, detail = '') => {
      if (!ok) fails++;
      log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' · ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
    };
    const open = async (variant = '') => {
      await p.goto('file://' + pagePath + '#ww2-halt' + (variant ? '-' + variant : ''));
      await p.reload();
      await p.waitForTimeout(3000);
      await ev(() => {
        const a = window.__proto;
        a.paused = true;
        window.adv = (sec, dt = 1 / 30) => { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) { a.time += dt; for (const f of a.ticks) f(a.time, dt); } };
        window.heal = () => { const s = a.state; s.player.hp = 100; s.pinned = 0; };
        // stop the gun where a check is about something else
        window.gunOff = () => { const g = a.state.fight.guns[0]; g.timer = 1e9; g.firing = false; };
        window.names = (n) => a.state.events.filter((e) => e.name === n);
      });
    };
    const draw = async (label) => { await ev(() => window.__proto.step(0)); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/ww2-halt-${w > 600 ? 'wide' : 'phone'}-${label}.png` }); };

    // ---- 1. size, groups, the HUD clear of the objective line ----
    await open();
    const size = await ev(() => { const a = window.__proto, f = a.state.fight; let tris = 0; a.scene.traverse((o) => { if (o.isMesh && o.visible) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
      const t0 = performance.now(); adv(10); const ms = (performance.now() - t0) / 300;
      const hud = a.state.hudRoot.getBoundingClientRect(), title = document.getElementById('title').getBoundingClientRect();
      return { ...a.stats(), tris: Math.round(tris / 1000) + 'k', live: f.count(), groups: ['foxholes', 'coal', 'shed', 'box', 'reserve'].map((g) => g + ':' + f.count(g)).join(' '), reserve: f.count('reserve', { reserve: true }), squad: f.squad.length, guns: f.guns.length, msPerUpdate: +ms.toFixed(2), maxFiring: f.S.ff.director.max, hudTop: Math.round(hud.top), titleBottom: Math.round(title.bottom), hudRight: Math.round(hud.right), titleRight: Math.round(title.right), hudLeft: Math.round(hud.left) }; });
    log('halt: ' + JSON.stringify(size));
    check('eleven defenders, a gun, three in reserve, a section of four', size.live === 12 && size.reserve === 3 && size.squad === 4 && size.guns === 1, size.groups);
    check('more than two riflemen may fire at once in a big fight', size.maxFiring >= 3, 'tokens ' + size.maxFiring);
    check('the HUD does not overlap the objective line', size.hudTop >= size.titleBottom || size.hudLeft >= size.titleRight, `hud top ${size.hudTop}, title bottom ${size.titleBottom}`);
    await draw('start');
    const grp = await ev(() => { const s = window.__proto.state, f = s.fight; for (const e of f.enemies.filter((q) => q.group === 'coal')) e.takeHit(999, null, null, false); adv(0.2); return { coal: f.count('coal'), down: names('groupDown').map((e) => e.group) }; });
    check('groupDown fires when the last of a group falls', grp.coal === 0 && grp.down.includes('coal') && grp.down.length === 1, grp);

    // ---- 2. raised posts: he stands up there, the rifle aims up at him, he can be hit, and height changes what cover hides ----
    const up = await ev(() => { const a = window.__proto, s = a.state, f = s.fight, W = f.world; const e = f.enemies.find((q) => q.height); const gun = f.guns[0];
      const V = a.camera.position.constructor; const chest = e.ch.chest(new V());
      const pk = { ok: false, ox: 0, oz: 0, h: 0, lift: 0 }; const ok = s.solveFor(f.player.slot, e, null, pk);
      // a kneeling man's head behind the 1.1 m wall, six metres from an eye at 1.5 m and at 4.5 m; and a man in a foxhole
      const head = { x: -10.75, y: 1.0, z: 5 }; const low = W.losClear({ x: -4, y: 1.5, z: 5 }, head); const high = W.losClear({ x: -4, y: 4.5, z: 5 }, head);
      // a man kneeling in a foxhole (checked 0.6 m above its floor), from a rifle on the ground and from the balcony gun
      const hole = f.covers[s.startIdx]; const inHole = { x: hole.x, y: s.groundY(hole.x, hole.z) + 0.6, z: hole.z };
      const holeLow = W.losClear({ x: 5, y: 1.5, z: 0 }, inHole); const holeHigh = W.losClear({ x: gun.from.x, y: gun.from.y, z: gun.from.z }, inHole);
      return { y: +e.ch.y.toFixed(2), gunY: +gun.ch.y.toFixed(2), chestY: +chest.y.toFixed(2), solution: ok, fixed: e.fixed, wallHidesFromLow: !low, wallHidesFromHigh: !high, holeHidesFromLow: !holeLow, holeHidesFromHigh: !holeHigh }; });
    check('a rifleman and the gun crew stand three metres up', Math.abs(up.y - 3) < 0.2 && Math.abs(up.gunY - 3) < 0.2 && up.fixed, up);
    check('the player has a firing solution up at the balcony from the ditch', up.solution && up.chestY > 3.5, 'chest at y ' + up.chestY);
    check('from above, a low wall hides less; a man down in a hole is still hidden from the balcony', up.wallHidesFromLow && !up.wallHidesFromHigh && up.holeHidesFromLow && up.holeHidesFromHigh, up);
    const shotUp = await ev(() => { const s = window.__proto.state, f = s.fight; const e = f.enemies.find((q) => q.height); f.setWeapon('m1'); f.blind('all', 60); gunOff();
      let aimY = 0;
      for (let k = 0; k < 600 && !e.dead; k++) { heal(); if (!f.player.script) f.fireAt(e); adv(0.1); aimY = Math.max(aimY, f.player.aim.y); } f.fireAt(null);
      return { dead: e.dead, aimY: +aimY.toFixed(2), shots: s.stats.shots, suppressed: e.suppress > 0 || e.dead }; });
    check('scripted fire from the ground aims up and brings the balcony rifleman down', shotUp.dead && shotUp.aimY > 3.3, shotUp);
    await draw('balcony');

    // ---- 3. perception: blind(), and the gun's fire / quiet cycle ----
    await open();
    const per = await ev(() => { const s = window.__proto.state, f = s.fight; gunOff(); f.blind('all', 6);
      // the page ran for a moment before the script took the clock: put the enemy back to knowing nothing
      s.ff.alert = false; s.ff.intel.known = false; s.events.length = 0;
      // the section is told to stay in the ditch, out of sight, so only the player can give the game away
      f.order('hold'); f.orderMove(-13, 6); adv(4.5); const during = { alert: s.ff.alert, contact: names('contact').length };
      adv(5); return { during, after: { alert: s.ff.alert, contact: names('contact').length }, blindEvents: names('blind').length }; });
    check('blind: nobody notices a man in the open until it wears off', !per.during.alert && per.during.contact === 0 && per.after.alert && per.after.contact >= 1, per);
    await open();
    const cyc = await ev(() => { const s = window.__proto.state, f = s.fight; const g = f.guns[0]; const e = f.enemies.find((q) => q.height);
      adv(2.5); const firing1 = g.firing; adv(4.2); const quiet = { firing: g.firing, gunBlind: g.blindUntil > window.__proto.time, mateBlind: (e.blindUntil || 0) > window.__proto.time }; adv(5.2);
      const ev2 = names('gunCycle').map((x) => [x.t, x.firing]); const d = ev2.slice(1).map((x, i) => +(x[0] - ev2[i][0]).toFixed(1));
      return { firing1, quiet, firingAgain: g.firing, gaps: d, events: ev2.length }; });
    check('gun cycle: fires four seconds, quiet five, with gunCycle events', cyc.firing1 && !cyc.quiet.firing && cyc.firingAgain && Math.abs(cyc.gaps[0] - 4) < 0.3 && Math.abs(cyc.gaps[1] - 5) < 0.3, cyc);
    check('while the gun is quiet its group sees nothing', cyc.quiet.gunBlind && cyc.quiet.mateBlind, cyc.quiet);

    // ---- 4. squad orders ----
    await open();
    const ordC = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; f.blind('foxholes', 30); const g = f.guns[0];
      const first = f.order('cover'); const again = f.order('cover'); adv(0.5); const joe = f.squad.find((A) => A.gunner);
      const setUp = { order: joe.order && joe.order.type, shots: joe.order ? joe.order.shots : -1 }; adv(3); const mid = { shots: joe.order ? joe.order.shots : -1, stance: joe.ch.stance, gunSuppress: +g.suppress.toFixed(2), target: joe.order && joe.order.target === g, othersHeld: a.time < s.holdUntil };
      adv(5); return { first, again, refused: names('orderRefused').map((e) => e.why), setUp, mid, done: names('orderDone').map((e) => e.order), cooldown: +f.orders.cooldown.cover.toFixed(1), busyAfter: f.orders.busy.length, who: names('order')[0].who }; });
    check('cover: the gunner sets up, then lays sustained fire on the nearest gun and suppresses it', ordC.first && ordC.who === 'Joe' && ordC.setUp.shots === 0 && ordC.mid.shots >= 10 && ordC.mid.stance === 'combat' && ordC.mid.gunSuppress > 0.6 && ordC.mid.target, ordC);
    check('cover: refused while cooling down; finishes; the others hold meanwhile', !ordC.again && ordC.refused.includes('cooldown') && ordC.done.includes('cover') && ordC.busyAfter === 0 && ordC.mid.othersHeld && ordC.cooldown > 3, { cooldown: ordC.cooldown, done: ordC.done });
    await draw('cover-order-done');
    const ordD = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; f.blind('all', 60); gunOff();
      // out of the ditch and onto open ground first: a man already in a hole has nothing to dig
      f.squad.forEach((A, i) => { A.release(); A.ch.stop(); A.ch.place(-15.5, -6 + i * 4); A.state = 'cover'; });
      const before = f.covers.length; const y0 = f.squad.map((A) => f.world.heightAt(A.ch.x, A.ch.z)); const ok = f.order('digIn'); adv(0.5); const digging = f.orders.busy.map((b) => b.order).join(','); const stances = f.squad.map((A) => A.ch.stance).join(',');
      adv(2.3); const afterTaff = names('dug').map((e) => e.who); adv(3); const dug = names('dug').map((e) => e.who);
      return { ok, digging, stances, afterTaff, dug, covers: f.covers.length - before, inHoles: f.squad.every((A) => A.slot && A.slot.cover.kind === 'scrape'), drop: f.squad.map((A, i) => +(y0[i] - f.world.heightAt(A.ch.x, A.ch.z)).toFixed(2)), bodiesDown: f.squad.map((A) => +A.ch.y.toFixed(2)),
        hidden: f.squad.map((A) => !f.world.losClear({ x: A.ch.x + 14, y: 1.5, z: A.ch.z }, { x: A.ch.x, y: f.world.heightAt(A.ch.x, A.ch.z) + 0.6, z: A.ch.z })) }; });
    check('digIn: all four dig, Taff finishes first, each ends in a real hole', ordD.ok && ordD.afterTaff.length === 1 && ordD.afterTaff[0] === 'Taff' && ordD.dug.length === 4 && ordD.covers === 4 && ordD.inHoles && ordD.drop.every((d) => d > 0.45), ordD);
    check('digIn: a man in his scrape is hidden from a rifle fourteen metres off', ordD.hidden.every(Boolean), ordD.hidden);
    await draw('dug-in');
    await open();
    const ordA = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; f.blind('all', 90); gunOff(); const ax = (A) => A.ch.x;
      f.orderCover(f.covers.findIndex((c) => c.kind === 'cart')); adv(5); f.order('hold'); const held0 = f.squad.map(ax); adv(8); const held1 = f.squad.map(ax);
      adv(1); f.order('advance'); adv(14); const adv1 = f.squad.map(ax);
      return { px: +s.soldier.x.toFixed(1), held: held0.every((x, i) => Math.abs(x - held1[i]) < 0.2), ahead: adv1.filter((x) => x > s.soldier.x + 1).length, mode: f.orders.mode, xs: adv1.map((x) => +x.toFixed(1)), byIndex: f.player.slot && f.player.slot.cover.kind }; });
    check('orderCover accepts an index', ordA.byIndex === 'cart', ordA.byIndex);
    check('hold: nobody moves; advance: men go to cover ahead of the player', ordA.held && ordA.ahead >= 2 && ordA.mode === 'advance', ordA);

    // ---- 5. mines, and going down in 'drag' ----
    await open();
    const mine = await ev(() => { const a = window.__proto, s = a.state, f = s.fight, W = f.world; f.blind('all', 120); gunOff();
      // the marked strip is walked round: no leg of a path across it enters it
      const r = f.hazards[1].rect; const path = [{ x: -6, z: 10 }, ...W.findPath({ x: -6, z: 10 }, { x: 7, z: 10 })]; let inside = 0;
      for (let i = 0; i + 1 < path.length; i++) for (let k = 0; k <= 20; k++) { const x = path[i].x + (path[i + 1].x - path[i].x) * k / 20, z = path[i].z + (path[i + 1].z - path[i].z) * k / 20; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) inside++; }
      const last = f.player.slot.cover; f.orderMove(-0.6, -8.5); let t = 0; for (; t < 12 && s.mode !== 'down'; t += 0.1) adv(0.1);
      const down = { mode: s.mode, hazard: names('hazard').length, revealed: f.hazards[0].revealed, manDown: names('manDown').length, at: [+s.soldier.x.toFixed(1), +s.soldier.z.toFixed(1)] };
      adv(1.0); const coming = { rescue: names('rescue').map((e) => e.by), fade: document.querySelector('div[style*="z-index: 5"]').style.opacity };
      let u = 0; for (; u < 40 && s.mode !== 'free'; u += 0.2) adv(0.2);
      return { waypoints: path.length, inside, down, coming, seconds: +u.toFixed(1), mode: s.mode, hp: Math.round(f.player.hp), backIn: f.player.slot && f.player.slot.cover === last, recovered: names('recovered').length, restarts: names('restart').length, helperFree: f.orders.busy.length === 0 }; });
    check('a marked minefield is walked round', mine.inside === 0 && mine.waypoints > 2, { waypoints: mine.waypoints });
    check('stepping into an unmarked one downs the man and marks it', mine.down.mode === 'down' && mine.down.hazard === 1 && mine.down.revealed, mine.down);
    check("drag: a squadmate comes, brings him to his last cover, and he is up hurt, with no restart", mine.coming.rescue.length === 1 && mine.coming.fade === '0' && mine.mode === 'free' && mine.backIn && mine.hp === 60 && mine.recovered === 1 && mine.restarts === 0 && mine.helperFree, mine);
    await draw('after-drag');
    const rev = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; const [A, B] = f.squad; gunOff(); f.blind('all', 200);
      // the others well away from the first man, so only time can get him up
      f.squad.forEach((M, i) => { if (M !== A) { M.release(); M.ch.stop(); M.ch.place(-19, -8 + i * 2.5); } }); f.order('hold'); f.orderMove(-19, 8); adv(4);
      A.takeHit(999); adv(0.2); const down = A.down;
      adv(24); const still = A.down; adv(2); const byTime = !A.down;
      // the second is revived by the player standing beside him
      B.takeHit(999); adv(0.2); f.orderMove(B.ch.x - 0.9, B.ch.z + 0.6); let t = 0; for (; t < 14 && B.down; t += 0.2) adv(0.2);
      return { down, still, byTime, byNear: !B.down, nearSeconds: +t.toFixed(1), revived: names('revived').map((e) => e.who + ':' + e.by) }; });
    check('a squadmate who is down gets up after a time, or sooner with someone beside him', rev.down && rev.still && rev.byTime && rev.byNear && rev.nearSeconds < 12, rev);
    const all = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; for (const A of f.squad) A.takeHit(999); adv(0.2); f.player.takeHit(999); adv(0.5); const mode = s.mode; adv(2.2);
      const start = f.covers[s.startIdx]; return { mode, after: s.mode, restarts: names('restart').length, atEntry: Math.hypot(s.soldier.x - start.x, s.soldier.z - start.z) < 0.6, squadUp: f.squad.filter((A) => !A.down).length, hp: Math.round(f.player.hp) }; });
    check('everyone down: the section restarts from the entry, all on their feet', all.mode === 'down' && all.after === 'free' && all.restarts === 1 && all.atEntry && all.squadUp === 4 && all.hp === 100, all);

    // ---- 6. the objectives in sequence: silence the gun, take three foxholes, reach the steps ----
    await open();
    const seq = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; const out = { first: null };
      f.fireAt({ x: 5, y: 1, z: 0 }); adv(1.5); f.fireAt(null); out.first = names('firstShot').map((e) => e.by).concat(names('playerFirstShot').length ? ['playerFirstShot'] : []);
      // the gun and the men in the first three foxholes are removed by hand: this checks the sequence, not marksmanship
      f.guns[0].takeHit(999, null, null, false); for (const e of f.enemies.filter((q) => q.height)) e.takeHit(999, null, null, false); adv(0.3);
      out.afterGun = { objective: f.state.objective, boxDown: names('groupDown').some((e) => e.group === 'box') };
      for (const e of f.enemies) if (!e.dead && !e.reserve) e.takeHit(999, null, null, false); adv(0.3); out.wave = names('wave').length; out.reserveIn = f.count('reserve');
      for (const e of f.enemies) if (!e.dead) e.takeHit(999, null, null, false); adv(0.3);
      // the mines on the north route are marked first, so he is not walked across them
      f.reveal(0);
      const inHole = []; for (const i of s.holeIdx.slice(0, 3)) { heal(); f.orderCover(i); adv(9); inHole.push({ kind: f.player.slot && f.player.slot.cover.kind, inCover: f.player.inCover, y: +s.soldier.y.toFixed(2) }); }
      out.inHole = inHole; out.taken = names('taken').length; out.afterTake = f.state.objective; out.modeBefore = s.mode;
      f.orderMove(s.steps.x, s.steps.z); for (let k = 0; k < 200 && s.mode !== 'won'; k++) adv(0.1);
      out.mode = s.mode; out.objectives = names('objective').map((e) => e.type); out.won = names('won').length; return out; });
    check('firstShot and playerFirstShot are sent once', seq.first.length === 2 && seq.first[1] === 'playerFirstShot', seq.first);
    check('silence (by group), then the wave comes in', seq.afterGun.objective === 1 && seq.afterGun.boxDown && seq.wave === 1 && seq.reserveIn === 3, seq.afterGun);
    check('captured enemy foxholes are real cover for the player, and count toward take', seq.inHole.every((q) => q.kind === 'hole' && q.inCover && q.y < -0.8) && seq.taken === 3 && seq.afterTake === 2, seq.inHole);
    check('reach ends the fight: silence, take, reach in order, then won', seq.mode === 'won' && seq.objectives.join(',') === 'silence,take,reach' && seq.won === 1, seq.objectives);
    await draw('won');

    // ---- 7. the variants: hold, protect, input: false ----
    await open('hold');
    const hold = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; f.blind('all', 90); gunOff(); adv(3); const early = s.mode;
      // three seconds out of the ditch do not count
      f.orderMove(-15, 0); adv(3); f.orderCover(s.startIdx); adv(2.5); const mid = s.mode; let t = 0; for (; t < 10 && s.mode !== 'won'; t += 0.1) adv(0.1); return { early, mid, mode: s.mode, extra: +t.toFixed(1) }; });
    check('hold: six seconds in the named cover, and time out of it does not count', hold.early === 'free' && hold.mid === 'free' && hold.mode === 'won' && hold.extra > 0.5, hold);
    await open('protect');
    const prot = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; f.blind('all', 90); gunOff(); adv(8.5); return { mode: s.mode, won: names('won').length }; });
    await open('protect');
    const prot2 = await ev(() => { const a = window.__proto, s = a.state, f = s.fight; f.blind('all', 90); gunOff(); adv(2); f.squad.find((A) => A.name === 'Taff').takeHit(999); adv(0.3); return { mode: s.mode, lost: names('lost').map((e) => e.why) }; });
    check('protect: won if he stays up for the time, lost the moment he goes down', prot.mode === 'won' && prot2.mode === 'lost' && prot2.lost[0] === 'protect', { prot, prot2 });
    await open('noinput');
    const spot = await ev(() => window.__proto.toScreen(-14, 0, 3));
    await p.mouse.click(spot.x, spot.y);
    const ni = await ev((spot) => { const a = window.__proto, s = a.state, f = s.fight; f.blind('all', 90); gunOff(); adv(1.5); const ignored = !s.soldier.moving && f.player.inCover;
      f.tap(spot.x, spot.y); adv(0.3); const moving = s.soldier.moving; adv(4); const tgt = a.toScreen(5, 1, 0); for (let k = 0; k < 20; k++) { f.hold(tgt.x, tgt.y); adv(0.1); } f.release(); adv(0.3);
      return { ignored, moving, x: +s.soldier.x.toFixed(1), shots: s.stats.shots, heldAfter: f.player.fireHeld }; }, spot);
    check('input: false: the pointer does nothing; tap(), hold() and release() drive him', ni.ignored && ni.moving && ni.shots > 5 && !ni.heldAfter, ni);
    log(fails ? `HALT ASSERTIONS FAILED: ${fails}` : 'halt: every assertion passed');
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
  // drop: aircraft -> jump -> steer -> land -> regroup. Real clicks for the first tap, the context buttons and one steer hold;
  // the walking between places is done by placing him near and letting him walk the last few metres.
  async drop(p, shot, log) {
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const step = (seconds) => ev((s) => window.__proto.step(s), seconds);
    const skip = () => ev(() => window.__proto.state.skipTalk());
    const spotAt = (id) => ev((id) => { const a = window.__proto; const s = a.state.spots.find((q) => q.id === id); if (!s) return null; const q = s.pos(); return a.toScreen(q[0], q[1], q[2]); }, id);
    const clickAction = async () => { await p.click('#game button.on'); await p.waitForTimeout(150); };
    const phase = () => ev(() => { const s = window.__proto.state; return JSON.stringify({ phase: s.phase, plane: s.plane.step, field: s.field.step, found: s.field.found, ...window.__proto.stats() }); });
    await step(1);
    await shot('plane-seated');
    // a real tap on the hotspot over Taff, then two more examines through the handle
    const taff = await spotAt('taff');
    await p.mouse.click(taff.x, taff.y);
    await p.waitForTimeout(200);
    await ev(() => { const s = window.__proto.state; s.tapSpot('joe'); s.tapSpot('window'); });
    await step(2);
    await shot('plane-examine');
    await skip();
    await step(0.5);
    await skip();
    log('after three examines: ' + await phase());
    await clickAction();
    await step(4);
    await skip();
    await shot('plane-standing');
    const cable = await spotAt('cable');
    await p.mouse.click(cable.x, cable.y);
    await p.waitForTimeout(200);
    await step(0.3);
    await skip();
    await step(0.2);
    await ev(() => window.__proto.state.tapSpot('check'));
    await step(0.2);
    await skip();
    await step(2);
    await shot('plane-hooked');
    log('hooked and checked: ' + await phase());
    await ev(() => window.__proto.state.men.reece.goTo(-3.25, 0));
    await step(2.5);
    await shot('plane-green');
    await step(3);
    await skip();
    await ev(() => window.__proto.state.tapSpot('taff2'));
    await step(0.5);
    await skip();
    await step(3);
    await ev(() => window.__proto.state.men.reece.goTo(-4.825, -0.82));
    await step(3);
    await shot('plane-sill');
    log('at the sill: ' + await phase());
    await ev(() => { window.__proto.state.rig.azWant += Math.PI / 2; });
    await step(1.5);
    await shot('plane-rotated');
    await ev(() => { window.__proto.state.rig.azWant -= Math.PI / 2; });
    await step(1);
    await clickAction();
    await step(1.4);
    await step(2);
    await shot('descent-open');
    await step(12);
    await shot('descent-mid');
    // a real press held to the right of him: the canopy should slip that way
    const before = await ev(() => window.__proto.state.descent.z);
    const centre = await ev(() => window.__proto.toScreen(0, 10, 0));
    await p.mouse.move(centre.x + 160, centre.y + 40);
    await p.mouse.down();
    await p.waitForTimeout(250);
    await step(6);
    const steer = await ev(() => { const d = window.__proto.state.descent; return JSON.stringify({ steer: [+d.steer.x.toFixed(2), +d.steer.y.toFixed(2)], z: +d.z.toFixed(1), spotted: +d.spotted.toFixed(2), holed: d.holed }); });
    await shot('descent-steer');
    await p.mouse.up();
    log('held to steer (z before ' + before.toFixed(1) + '): ' + steer);
    await ev(() => { const d = window.__proto.state.descent; d.x = -8; d.z = -3; });
    await step(9);
    await shot('descent-low');
    await step(12);
    log('landed: ' + await phase());
    await step(1.5);
    await shot('field-landed');
    await skip();
    await clickAction();
    await step(0.5);
    await skip();
    await clickAction();
    await step(1.4);
    await shot('field-click');
    // wherever the landing put each man (they stand further off if he was seen coming down), start a few metres short and walk in
    const goNear = (id, seconds) => ev(([id, seconds]) => { const a = window.__proto; const m = a.state.men[id]; const r = a.state.men.reece; const dx = m.x > 0 ? -1 : 1; r.place(m.x + dx * 5, m.z + 1); r.goTo(m.x + dx * 1.6, m.z + 0.3); a.step(seconds); }, [id, seconds]);
    await goNear('lofty', 5);
    await shot('field-lofty');
    await skip();
    await goNear('joe', 5);
    await shot('field-joe-hung');
    await skip();
    await clickAction();
    await step(1);
    await skip();
    await goNear('taff', 5);
    await shot('field-taff');
    await skip();
    await step(0.3);
    await skip();
    await goNear('pryce', 6);
    await shot('field-pryce');
    await step(1);
    await skip();
    await step(0.5);
    await shot('field-end');
    log('end: ' + await phase() + ' panel: ' + JSON.stringify(await p.textContent('#panel')));
    await ev(() => { window.__proto.state.rig.azWant += Math.PI / 4; });
    await step(1.5);
    await shot('field-rotated');
    // the sunrise, scrubbed: five stages from night to clear morning
    for (const [i, clock] of [0, 0.25, 0.5, 0.75, 1].entries()) {
      await ev((clock) => { const a = window.__proto; a.state.goto('field', { x: -6, z: 6, clock }); a.step(0.3); a.state.skipTalk(); a.state.actions.cutAway(); a.step(0.3); a.state.skipTalk(); for (const id of ['lofty', 'taff', 'joe', 'pryce']) a.state.men[id].revealed = true; a.step(0.4); }, clock);
      await shot('sunrise-' + i);
    }
    log('landscape: ' + await ev(() => JSON.stringify(window.__proto.state.day && { key: window.__proto.state.day.now.key })));
  },
  // fields: the landscape reference scene. Corners and the middle from several rotations; edgeFree must be true everywhere.
  async fields(p, shot, log) {
    const ev = (fn, arg) => p.evaluate(fn, arg);
    log('landscape stats: ' + await ev(() => JSON.stringify(window.__proto.state.L.stats)));
    const views = [[-44, -6, 0], [-8, -10, 2], [0, 18, 0], [40, 20, 1], [57.5, 34.5, 0], [57.5, 34.5, 3], [-57.5, -34.5, 4], [-57.5, 34.5, 7], [57.5, -34.5, 1], [57.5, 34.5, 5]];
    let n = 0;
    for (const v of views) {
      const free = await ev((v) => { const a = window.__proto; a.state.view(v[0], v[1], v[2]); a.step(0.2); return a.state.L.edgeFree(); }, v);
      log(`view ${v.join(',')}: edgeFree ${free}`);
      await shot('view-' + n++);
    }
    // a real tap walks him: into the wheat from the lane
    await ev(() => { const a = window.__proto; a.state.view(-44, 4, 0); a.step(0.2); });
    const before = await ev(() => window.__proto.state.soldier.z);
    await p.mouse.click(p.viewportSize().width * 0.5, p.viewportSize().height * 0.3);
    await p.waitForTimeout(200);
    await ev(() => window.__proto.step(4));
    log(`tap to walk: z ${before.toFixed(1)} -> ` + await ev(() => { const s = window.__proto.state; return s.soldier.z.toFixed(1) + ', crop height here ' + s.L.cropAt(s.soldier.x, s.soldier.z); }));
    await shot('walked');
  },
};

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const name of Object.keys(DRIVERS)) {
  if (only.length && !only.includes(name)) continue;
  for (const [size, w, h] of [['wide', 1400, 800], ['phone', 420, 860]]) {
    // WW2_LOOK=winter (or dawn, bocage, ...) runs the WW2 module in that look and puts it in the file names
    const tag = `${name}${name === 'ww2' && process.env.WW2_LOOK ? '-' + process.env.WW2_LOOK : ''}-${size}`;
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    const requests = [];
    p.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) requests.push(r.url()); });
    p.on('console', (m) => m.type() === 'error' && console.log(`[${tag}] console error:`, m.text().slice(0, 300)));
    p.on('pageerror', (e) => console.log(`[${tag}] PAGE ERROR:`, e.message));
    await p.goto('file://' + pagePath + '#' + name + (name === 'ww2' && process.env.WW2_LOOK ? `-${process.env.WW2_LOOK}-480-hi` : ''));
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
