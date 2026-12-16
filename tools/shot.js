// Headless check of the built game: loads build/index.html, reports page errors and scene cost, and saves screenshots.
// Usage (after `npm run build`):  node tools/shot.js [outDir] [--tour]
//   without --tour: the quick smoke check (start, a tap, the three looks)
//   with --tour:    also drives the whole chapter through the testing hooks on window.__city and photographs every location
//   with --walk:    instead, really walks two routes by clicking markers (through the diner door to the booth; up the stairs)
//   with --guide:   instead, checks the wayfinding (src/guide.js): every guide step resolves from every place, and for each
//                   objective of the chapter a screenshot of the arrow on screen, off screen, and with dialogue showing
// Needs Playwright with Chromium available (`npm i -D playwright && npx playwright install chromium` if it is not already on the machine).
// Software WebGL runs at a few frames a second, so anything timed (typing, the camera, traffic) plays slower here than for a person.
// A screenshot cannot judge motion, sound or frame rate on a phone.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');   // require, so a globally installed Playwright is found too
const args = process.argv.slice(2);
const tour = args.includes('--tour');
const walk = args.includes('--walk');
const guide = args.includes('--guide');
const page = fileURLToPath(new URL('../build/index.html', import.meta.url));
const out = args.find((a) => !a.startsWith('--')) || fileURLToPath(new URL('../shots', import.meta.url));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// scene cost as the page sees it: meshes in the whole scene, point lights that are on, draw calls and triangles of the last frame
const cost = (p) => p.evaluate(() => {
  const c = window.__city;
  let meshes = 0, lights = 0;
  c.scene.traverse((o) => { if (o.isMesh) meshes++; if (o.isPointLight && o.intensity > 0) lights++; });
  const r = c.renderer.info.render;
  return { zone: c.adv.zone.name, meshes, pointLights: lights, drawCalls: r.calls, triangles: r.triangles };
});

for (const [name, w, h] of [['wide', 1400, 800], ['phone', 420, 860]]) {
  if (walk && name !== 'wide') continue;
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  p.on('console', (m) => m.type() === 'error' && console.log(`[${name}] console error:`, m.text().slice(0, 300)));
  p.on('pageerror', (e) => console.log(`[${name}] PAGE ERROR:`, e.message));
  const shot = async (label, wait = 2500) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${name}-${label}.png` }); };
  const run = (fn, arg) => p.evaluate(fn, arg);

  await p.goto('file://' + page);
  await shot('01-start', 6000);
  console.log(`[${name}]`, JSON.stringify(await cost(p)), '| render error text:', JSON.stringify(await p.textContent('#err')));
  console.log(`[${name}] opening line: "${(await p.textContent('#say')).slice(0, 70)}" | objective: "${await p.textContent('#obj')}"`);
  await p.mouse.click(w * 0.7, h * 0.45);                                        // a tap: the line moves on, sound starts
  await p.waitForTimeout(1500);
  console.log(`[${name}] after tap: sound button "${await p.textContent('#snd')}"`);
  await run(() => window.__city.story.skip());
  await p.mouse.click(w * 0.3, h * 0.62);                                        // a tap on the ground: she walks
  await shot('02-walk', 5000);
  console.log(`[${name}] after walking: hero`, JSON.stringify(await run(() => { const H = window.__city.H; return { x: +H.x.toFixed(2), z: +H.z.toFixed(2) }; })), `objective: "${await p.textContent('#obj')}"`);

  if (name === 'wide' && !tour) {
    for (const i of [2, 3]) { await p.click('#pal'); await shot(`look${i}`, 1500); }
    await p.click('#pal');
  }
  if (walk && name === 'wide') {
    const where = () => run(() => { const c = window.__city; return { zone: c.adv.zone.name, x: +c.H.x.toFixed(2), z: +c.H.z.toFixed(2), sitting: !!c.H.sit, busy: c.story.busy, line: (document.getElementById('say').textContent || '').slice(0, 50) }; });
    const clickMarker = async (id) => { for (let i = 0; i < 3; i++) { await run(() => window.__city.story.skip()); await p.waitForTimeout(1200); } const s = await run((i) => window.__city.adv.screenOf(i), id); await p.mouse.click(s.x, s.y + 10); };
    // from the pavement outside the diner to Odile's booth: through the door, round the end of the booths
    await run(() => { const a = window.__city.adv; a.teleport(60.5, -5.5); a.setCamera(-0.3, 1.2); });
    await p.waitForTimeout(2500);
    await clickMarker('booth');
    await p.waitForTimeout(45000);
    console.log('[walk] to the booth:', JSON.stringify(await where()));
    await shot('walk-booth', 500);
    await run(() => window.__city.story.skip());
    await p.waitForTimeout(2000);
    await run(() => window.__city.story.skip());
    // and out again, to the passage
    await clickMarker('passage');
    await p.waitForTimeout(45000);
    console.log('[walk] out to the passage:', JSON.stringify(await where()));
    await run(() => window.__city.story.skip());
    // the records office: from the street door up the stairs to the file cabinet
    await run(() => { const c = window.__city; c.story.setFlags(['truth']); c.adv.goZone('records', 'start', true); });
    await p.waitForTimeout(3000);
    await clickMarker('tube');
    await p.waitForTimeout(70000);
    console.log('[walk] up to the tube terminal:', JSON.stringify(await where()), 'height', await run(() => +window.__city.H.base.toFixed(2)));
    await shot('walk-tube', 500);
    await run(() => window.__city.story.skip());
    await p.waitForTimeout(1500);
    await run(() => window.__city.story.skip());
    await clickMarker('mail');
    await p.waitForTimeout(70000);
    console.log('[walk] back down to the mailboxes:', JSON.stringify(await where()), 'height', await run(() => +window.__city.H.base.toFixed(2)));
  }
  if (guide) {
    const G = () => run(() => { const c = window.__city; const g = c.adv.guide; const d = g.dest; const s = d ? c.adv.screenAt(d.point) : null; return { zone: c.adv.zone.name, mode: g.mode, kind: g.state.kind, chevron: g.state.chevron, edge: g.state.edge, trail: g.state.trail, pulse: g.state.pulse, via: d ? (d.kind === 'room' ? 'doorway' : d.target.id) : null, final: d ? d.final.id : null, screen: s ? [Math.round(s.x), Math.round(s.y)] : null }; });
    const flags = (list) => run((l) => window.__city.story.setFlags(l), list);
    const at = (x, z, az, zoom) => run(([x, z, az, zoom]) => { const a = window.__city.adv; a.teleport(x, z); if (az !== null) a.setCamera(az, zoom); }, [x, z, az ?? null, zoom ?? null]);
    const zoneTo = (z, key) => run(([z, key]) => window.__city.adv.goZone(z, key, true), [z, key]);
    const quiet = async () => { for (let i = 0; i < 3; i++) { await run(() => window.__city.story.skip()); await p.waitForTimeout(700); } };
    // settle: let any beat finish, skip the guide's delay, wait for a few frames, photograph and report
    const see = async (label, expect) => {
      await quiet();
      await run(() => window.__city.adv.guide.hurry());
      await p.waitForTimeout(2500);
      const g = await G();
      const ok = Object.entries(expect).every(([k, v]) => g[k] === v);
      console.log(`[${name}] ${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(g)}${ok ? '' : ' expected ' + JSON.stringify(expect)}`);
      await p.screenshot({ path: `${out}/${name}-guide-${label}.png` });
    };
    if (name === 'wide') {
      // every guide step, from every place: there must be a target in that place
      const table = await run(() => window.__city.adv.guide.check());
      const bad = table.filter((r) => !r.shadowed && !r.ok);
      console.log(`[guide] ${table.length} step/place pairs, ${table.filter((r) => r.shadowed).length} shadowed by an earlier step, ${bad.length} unresolved`);
      for (const r of table) console.log(`   ${r.to.padEnd(9)} from ${r.from.padEnd(8)} ${r.shadowed ? 'shadowed' : r.ok ? `${r.kind} via ${r.via}` : 'UNRESOLVED'}`);
      // and a walkable route for each: the planner must reach the target from each place's spawn
      console.log('[guide] routes:', JSON.stringify(await run(() => { const c = window.__city; const a = c.adv; const out = {}; for (const z of ['street', 'room9', 'records']) { a.goZone(z, 'start', true); for (const f of [[], ['heardIt'], ['heardIt', 'booth'], ['heardIt', 'booth', 'hale'], ['hale', 'cards', 'receipts', 'ajar'], ['truth'], ['note'], ['looked']]) { const d = a.guide.resolve(z, c.H.x, c.H.z, new Set(f)); if (!d) { out[`${z}/${f.join('+')}`] = 'none'; continue; } const w = d.walk.hotspot ? d.walk.hotspot.stand : d.walk.to; const pts = a.route(w[0], w[1], true); const end = pts[pts.length - 1]; out[`${z}/${f.join('+') || 'start'}`] = `${pts.length} pts${Math.hypot(end[0] - w[0], end[1] - w[1]) < 0.01 ? '' : ' SHORT'}`; } } a.goZone('street', 'start', true); return out; })));
    }
    // 1. the start: the stall is close, so no arrow, only its marker pulsing; from far off it gets a chevron and an edge arrow
    await at(0.5, 6.4, -0.35, 1);
    await see('01-start-near', { kind: 'near', chevron: false, pulse: 'dov' });
    await at(40, 6, -0.35, 1);
    await see('02-start-far-edge', { kind: 'spot', chevron: true, edge: true });
    // 2. "ask at the diner": edge arrow from the start, chevron over the diner door when it is in view, nothing inside
    await flags(['metDov', 'heardIt']);
    await at(0.5, 6.4, -0.35, 1);
    await see('03-diner-offscreen', { kind: 'room', chevron: true, edge: true });
    await run(() => window.__city.adv.examineNow('kestrel'));
    await p.waitForTimeout(3500);
    console.log(`[${name}] with dialogue: ${JSON.stringify(await G())} opacity ${await run(() => document.getElementById('nav').style.opacity)}`);
    await p.screenshot({ path: `${out}/${name}-guide-04-dialogue.png` });
    await at(58, 4, -0.3, 1);
    await see('05-diner-door', { kind: 'room', chevron: true, edge: false });
    await at(64, -10.5, -0.3, 1.35);
    await see('06-in-diner-booth', { kind: 'near', chevron: false, pulse: 'booth' });
    // 3. the man in the far booth
    await flags(['booth']);
    await see('07-in-diner-hale', { kind: 'near', chevron: false, pulse: 'hale' });
    // 4. "the hotel, room nine": the door out of the diner, then an edge arrow down the street, then the hotel door
    await flags(['hale']);
    await see('08-diner-way-out', { kind: 'room', chevron: true });
    await at(40, 5, -0.35, 1);
    await see('09-hotel-offscreen', { kind: 'door', via: 'hotel', chevron: true, edge: true });
    await at(40, 5, 0.9, 0.7);
    await see('10-hotel-offscreen-turned', { kind: 'door', via: 'hotel', chevron: true, edge: true });
    await run(() => window.__city.adv.guide.setMode('on'));
    await at(20, 6, -0.35, 1);
    await p.waitForTimeout(6000);
    await see('11-ground-chevrons', { kind: 'door', via: 'hotel', trail: true });
    await run(() => window.__city.adv.guide.setMode('subtle'));
    await at(-11.5, 4, -0.35, 1);
    await see('12-hotel-door', { kind: 'door', via: 'hotel', chevron: true, edge: false });
    // 5. room nine: things to look at, no arrows
    await zoneTo('room9', 'start');
    await see('13-room9-look', { zone: 'room9', kind: 'near', chevron: false, pulse: 'cards' });
    await flags(['cards', 'receipts']);
    await see('14-room9-drawer', { zone: 'room9', kind: 'near', pulse: 'drawer' });
    // 6. "back to the office": the door of the room, then down the street to the records door, then the stairs
    await flags(['truth']);
    await see('15-room9-door', { zone: 'room9', kind: 'door', via: 'leave9', chevron: true });
    await zoneTo('street', 'hotel');
    await see('16-records-offscreen', { zone: 'street', kind: 'door', via: 'records', chevron: true, edge: true });
    await at(33, 4, -0.35, 1);
    await see('17-records-door', { kind: 'door', via: 'records', chevron: true, edge: false });
    await zoneTo('records', 'start');
    await see('18-stairs', { zone: 'records', kind: 'room', chevron: true });
    await at(60 + 0.5, 400 + 1.2, null);
    await see('19-office-file', { kind: 'near', pulse: 'file' });
    // 7. the window, then the desk
    await flags(['note']);
    await see('20-office-window', { kind: 'near', pulse: 'window' });
    await flags(['looked']);
    await see('21-office-desk', { kind: 'near', pulse: 'desk' });
    // off: nothing at all
    await zoneTo('street', 'records');
    await run(() => window.__city.adv.guide.setMode('off'));
    await see('22-off', { chevron: false, edge: false, pulse: null });
    await run(() => window.__city.adv.guide.setMode('subtle'));
    if (name === 'wide') {
      // tapping: a fresh page, the edge arrow is clicked at the "room nine" stage and she must end up in room nine;
      // then the chevron over the room's door is clicked and she must come out on the street
      await p.reload();
      await p.waitForTimeout(6000);
      await flags(['metDov', 'heardIt', 'booth', 'hale']);
      await at(24, 5, -0.35, 1);
      await quiet();
      await run(() => window.__city.adv.guide.hurry());
      await p.waitForTimeout(2500);
      await p.click('#nav');
      await p.waitForFunction(() => window.__city.adv.zone.name === 'room9', null, { timeout: 240000 }).catch(() => {});
      console.log('[guide] after clicking the edge arrow:', JSON.stringify(await run(() => { const c = window.__city; return { zone: c.adv.zone.name, x: +c.H.x.toFixed(1), z: +c.H.z.toFixed(1) }; })));
      await flags(['cards', 'receipts', 'ajar', 'truth']);
      await quiet();
      await run(() => window.__city.adv.guide.hurry());
      await p.waitForTimeout(2500);
      const s = await run(() => { const c = window.__city; const d = c.adv.guide.dest; return c.adv.screenAt([d.point[0], d.point[1] + 0.3, d.point[2]]); });
      await p.mouse.click(s.x, s.y);
      await p.waitForFunction(() => window.__city.adv.zone.name === 'street', null, { timeout: 120000 }).catch(() => {});
      console.log('[guide] after clicking the chevron in room nine:', JSON.stringify(await run(() => { const c = window.__city; return { zone: c.adv.zone.name, x: +c.H.x.toFixed(1), z: +c.H.z.toFixed(1) }; })));
    }
  }
  if (tour) {
    const A = 'window.__city.adv';
    const ex = async (id, label, wait) => { const ok = await run((i) => window.__city.adv.examineNow(i), id); if (!ok) console.log(`[${name}] hotspot ${id} did not trigger`); await shot(label, wait); };
    const skip = () => run(() => window.__city.story.skip());
    const at = (x, z, az, zoom) => run(([x, z, az, zoom]) => { const a = window.__city.adv; a.teleport(x, z); if (az !== null) a.setCamera(az, zoom); }, [x, z, az ?? null, zoom ?? null]);
    // the street
    await ex('dov', '03-dov', 3500);
    await skip();
    await ex('kestrel', '04-kestrel', 3500);
    await skip();
    await ex('woman', '05-woman', 3500);
    await skip();
    await at(0.5, 6.4, -0.35, 1);
    await shot('06-street-markers', 3500);
    await at(37, -6, -0.2, 1.2);
    await shot('07-records-door', 3000);
    await at(44, -5.4, -0.2, 1.2);
    await shot('08-stoop', 3000);
    // the corner: diner from the street, the passage
    await at(60, 2, -0.3, 1.0);
    await shot('09-diner-from-street', 3500);
    await at(64, -5.5, -0.3, 1.35);
    await shot('10-diner-close', 3500);
    await at(66, -5.5, 0.35, 1.35);
    await shot('11-diner-other-side', 3500);
    await at(55, -12, 0.14, 1.05);
    await shot('12-passage', 3500);
    await at(53, -16.5, 0.14, 1.05);
    await shot('13-passage-far', 3500);
    await ex('booth', '14-booth-sitting', 4000);
    await skip();
    await p.waitForTimeout(1500);
    await skip();
    await ex('pilar', '15-pilar', 3500);
    await skip();
    await ex('hale', '16-hale', 3500);
    await skip();
    await ex('photos', '17-photos', 3000);
    await skip();
    console.log(`[${name}] street`, JSON.stringify(await cost(p)));
    // the hotel door and room nine
    await ex('hotel', '18-hotel-door', 3500);
    await skip();
    await shot('19-room9-arrive', 5000);
    await skip();
    await shot('20-room9', 2500);
    console.log(`[${name}] room9`, JSON.stringify(await cost(p)), 'sign level', await run(() => window.__city.adv.zone.room.level));
    await at(0, 400, null);
    await shot('21-room9-centre', 2500);
    await at(-1.5, 401, 0.25, null);
    await shot('22-room9-turned', 2500);
    await ex('receipts', '23-receipts', 3000);
    await skip();
    await ex('cards', '24-cards', 3000);
    await skip();
    await shot('25-drawer-ajar', 4000);
    await skip();
    await ex('drawer', '26-drawer', 3500);
    await skip();
    await shot('27-objective-back', 2000);
    await ex('leave9', '28-back-on-street', 5000);
    // the records office
    await ex('records', '29-records-door-line', 3000);
    await skip();
    await shot('30-stairwell', 5000);
    console.log(`[${name}] records`, JSON.stringify(await cost(p)));
    await at(60 - 6.6, 400 - 0.4, null);
    await shot('31-on-the-stairs', 3000);
    await at(60 + 0.5, 400 + 1.2, null);
    await shot('32-office', 4000);
    await skip();
    await at(60 + 3.5, 400 + 0.8, -0.2, null);
    await shot('33-office-turned', 3000);
    await ex('file', '34-file', 3000);
    for (let i = 0; i < 4; i++) await p.mouse.click(w * 0.5, h * 0.5), await p.waitForTimeout(700);
    await shot('35-note', 3500);
    await skip();
    await ex('window', '36-window', 3500);
    await skip();
    await ex('desk', '37-desk', 3500);
    await skip();
    await shot('38-title-card', 3000);
    console.log(`[${name}] ended: ${await run(() => window.__city.story.ended)} | flags: ${await run(() => [...window.__city.story.flags].join(','))}`);
  }
  await p.close();
}
await browser.close();
console.log('screenshots in', out);
