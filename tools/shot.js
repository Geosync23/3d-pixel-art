// Headless check of the built demo: loads build/index.html, reports page errors, mesh and light counts, and saves screenshots.
// Usage (after `npm run build`):  node tools/shot.js [outDir]
// Needs Playwright with Chromium available (`npm i -D playwright && npx playwright install chromium` if it is not already on the machine).
// Software WebGL runs at a few frames a second, so anything timed (story, camera sweep, traffic) plays slower here than for a person.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');   // require, so a globally installed Playwright is found too
const page = fileURLToPath(new URL('../build/index.html', import.meta.url)), out = process.argv[2] || fileURLToPath(new URL('../shots', import.meta.url)); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, w, h] of [['wide', 1400, 800], ['phone', 420, 860]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  p.on('console', (m) => m.type() === 'error' && console.log(`[${name}] console error:`, m.text().slice(0, 300))); p.on('pageerror', (e) => console.log(`[${name}] PAGE ERROR:`, e.message));
  await p.goto('file://' + page); await p.waitForTimeout(5000); await p.screenshot({ path: `${out}/${name}-start.png` });
  const stats = await p.evaluate(() => { let meshes = 0, lights = 0; window.__city.scene.traverse((o) => { if (o.isMesh) meshes++; if (o.isPointLight && o.intensity > 0) lights++; }); return { meshes, lights, hero: window.__city.H }; });
  console.log(`[${name}]`, JSON.stringify(stats), '| render error text:', JSON.stringify(await p.textContent('#err')));
  await p.mouse.click(w * 0.7, h * 0.45); await p.waitForTimeout(6000);                                   // a tap: he walks, sound starts
  console.log(`[${name}] after tap: sound button "${await p.textContent('#snd')}", bubble "${(await p.textContent('#say')).slice(0, 60)}"`);
  await p.screenshot({ path: `${out}/${name}-walk.png` });
  if (name === 'wide') { await p.click('#pal'); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/wide-look2.png` }); await p.click('#pal'); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/wide-look3.png` });
    for (const x of [-80, -40, 40, 80]) { await p.evaluate((x) => { const c = window.__city; c.H.x = x; c.H.z = 6; c.H.goal = null; }, x); await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/wide-x${x}.png` }); } }
  await p.close();
}
await browser.close(); console.log('screenshots in', out);
