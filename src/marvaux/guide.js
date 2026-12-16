// Wayfinding for Marvaux Halt: where to go next, where the missing men are, and where the side paths start.
//
// One target at a time, chosen in this order:
//   1. while the squad is scattered: the nearest man not yet found
//   2. the end of the first open leg of the current sandbox (its "to" is the label: "the field gate")
//   3. a fight that is waiting to happen (its trigger point)
//   4. the way out to the next place on the main line (or, in a side path, the way back)
// The target gets a small chevron label hovering over it; when it is off the screen, one arrow at the screen edge points
// toward it. Side paths that have not been visited get a quieter label, shown only while they are on the screen.
// Nothing is shown in the aircraft or the descent (they have their own prompts), during a fight, or while loading.
import { holds } from './script/index.js';

// the main line, in order; anything else is a side path
const MAIN = ['aircraft', 'descent', 'pasture', 'lane', 'line', 'points', 'halt', 'box'];
const NAMES = {
  pasture: 'the pasture', lane: 'the lane', line: 'the line', points: 'the outer points', halt: 'the halt', box: 'the signal box',
  orchard: 'the orchard', cottage: "the keeper's cottage", flak: 'the flak pit', hut: 'the hut', farm: 'the farm',
};
const NAME_OF = { lofty: 'Lofty', taff: 'Taff', joe: 'Joe', pryce: 'Sgt. Pryce' };

/** The sandbox an action list leads to, if it contains an exit anywhere (including inside if/else branches). */
function exitOf(list) {
  if (!Array.isArray(list)) return null;
  for (const a of list) {
    if (!a || typeof a !== 'object') continue;
    if (a.exit && a.exit.to) return a.exit.to;
    const inner = exitOf(a.do) || exitOf(a.else);
    if (inner) return inner;
  }
  return null;
}
const hasFight = (list) => Array.isArray(list) && list.some((a) => a && (a.fight || hasFight(a.do) || hasFight(a.else)));

export function createGuide(app, { world, squad, state, fights, isEnded }) {
  const css = `
    .gd { position: fixed; left: 0; top: 0; z-index: 5; pointer-events: none; font: bold 12px/1.2 ui-monospace, Menlo, Consolas, monospace;
      letter-spacing: .03em; white-space: nowrap; display: none; }
    .gd-main { padding: 4px 9px 4px 7px; color: #10111f; background: #8ff0d8; border: 2px solid #15131c; box-shadow: 2px 2px 0 #15131c; }
    .gd-main::after { content: ''; position: absolute; left: 50%; top: 100%; margin-left: -6px; border: 6px solid transparent; border-top-color: #15131c; }
    .gd-side { padding: 3px 7px; color: #e9e2cf; background: rgba(16,17,31,.78); border: 1px solid #8ff0d8; }
    .gd-edge { width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; background: #8ff0d8; border: 2px solid #15131c;
      color: #10111f; font-size: 18px; line-height: 30px; text-align: center; box-shadow: 2px 2px 0 #15131c; }
    .gd-edgel { padding: 2px 6px; color: #e9e2cf; background: rgba(16,17,31,.8); font-size: 11px; }
    .gd.dim { opacity: .45; }`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  const el = (cls) => {
    const d = document.createElement('div');
    d.className = 'gd ' + cls;
    document.body.appendChild(d);
    return d;
  };
  const mainTag = el('gd-main');
  const edge = el('gd-edge');
  edge.textContent = '➜';
  const edgeLabel = el('gd-edgel');
  const sideTags = [el('gd-side'), el('gd-side'), el('gd-side')];

  const guide = { enabled: true, target: null };
  const visited = new Set();
  let sandboxSince = 0;
  let lastSandbox = null;

  const groundY = (x, z) => (world.ground && world.ground.heightAt ? world.ground.heightAt(x, z) : 0);
  const show = (d, on) => {
    d.style.display = on ? 'block' : 'none';
  };
  const hideAll = () => {
    show(mainTag, false);
    show(edge, false);
    show(edgeLabel, false);
    for (const s of sideTags) show(s, false);
  };

  /** The one place to go next, as { x, z, label }, or null. */
  function pickTarget() {
    const sb = world.sandbox;
    const reece = squad.men.reece;
    // 1. men still to be found
    let best = null;
    // the sergeant waits at the gap and answers only once the other three are in, so he is the last to point at
    const others = ['lofty', 'taff', 'joe'].filter((id) => !state.joined.includes(id));
    for (const id of others.length ? others : ['pryce']) {
      const m = squad.men[id];
      if (!m || state.joined.includes(id)) continue;
      const d = Math.hypot(m.x - reece.x, m.z - reece.z);
      if (!best || d < best.d) best = { d, x: m.x, z: m.z, label: `find ${NAME_OF[id]}`, kind: 'man' };
    }
    if (best && sb && sb.id === 'pasture') return best;
    // 2. the end of the first open leg that has a line on the ground
    for (const leg of world.legs || []) {
      if (state.isDone('leg:' + leg.id) || !holds(leg.when, state)) continue;
      if (leg.free || !leg.points || leg.points.length < 2) continue;
      const end = leg.points[leg.points.length - 1];
      return { x: end[0], z: end[1], label: leg.to ? `to ${leg.to}` : 'this way', kind: 'leg' };
    }
    const triggers = (sb && sb.triggers) || [];
    // 3. a fight still to come
    for (const tr of triggers) {
      if (!tr.at || !holds(tr.when, state) || state.isDone(`${sb.id}:trigger:${tr.id}`)) continue;
      if (hasFight(tr.do)) return { x: tr.at[0], z: tr.at[1], label: 'contact ahead', kind: 'fight' };
    }
    // 4. the way on (main line) or, in a side path, the way back
    const inBranch = sb && !MAIN.includes(sb.id);
    for (const tr of triggers) {
      if (!tr.at || !holds(tr.when, state)) continue;
      const to = exitOf(tr.do);
      if (!to) continue;
      if (inBranch || MAIN.includes(to)) return { x: tr.at[0], z: tr.at[1], label: `on to ${NAMES[to] || to}`, kind: 'exit' };
    }
    return best;
  }

  /** Side paths not yet taken, on this sandbox's map. */
  function sidePaths() {
    const sb = world.sandbox;
    if (!sb || !MAIN.includes(sb.id)) return [];
    const out = [];
    for (const tr of sb.triggers || []) {
      if (!tr.at || !holds(tr.when, state)) continue;
      const to = exitOf(tr.do);
      if (!to || MAIN.includes(to) || visited.has(to)) continue;
      out.push({ x: tr.at[0], z: tr.at[1], label: `side path: ${NAMES[to] || to}` });
    }
    return out;
  }

  const place = (d, sx, sy) => {
    d.style.transform = `translate(${Math.round(sx - d.offsetWidth / 2)}px, ${Math.round(sy)}px)`;
  };

  app.onTick((t, dt) => {
    const sb = world.sandbox;
    if (sb && sb.id !== lastSandbox) {
      lastSandbox = sb.id;
      sandboxSince = 0;
      visited.add(sb.id);
    }
    sandboxSince += dt;
    const off = !guide.enabled || !sb || world.loading || world.custom || (fights && fights.active) || (isEnded && isEnded()) || !world.ground || sandboxSince < 1.5;
    if (off) {
      guide.target = null;
      hideAll();
      return;
    }
    const target = pickTarget();
    guide.target = target;
    const W = innerWidth;
    const H = innerHeight;
    const M = 46;
    if (target) {
      const reece = squad.men.reece;
      const near = Math.hypot(target.x - reece.x, target.z - reece.z) < 2.5;
      const s = app.toScreen(target.x, groundY(target.x, target.z) + 2.4, target.z);
      const onScreen = s.x > M && s.x < W - M && s.y > M + 30 && s.y < H - 120;
      mainTag.textContent = '▼ ' + target.label;
      show(mainTag, onScreen && !near);
      if (onScreen && !near) place(mainTag, s.x, s.y - mainTag.offsetHeight - 6);
      // off the screen: an arrow on the edge, pointing at it from the middle of the view
      if (!onScreen) {
        const cx = W / 2;
        const cy = H / 2;
        let dx = s.x - cx;
        let dy = s.y - cy;
        const k = Math.min((W / 2 - M) / Math.max(1e-3, Math.abs(dx)), (H / 2 - M - 50) / Math.max(1e-3, Math.abs(dy)));
        const ex = cx + dx * k;
        const ey = cy + dy * k;
        edge.style.transform = `translate(${Math.round(ex)}px, ${Math.round(ey)}px) rotate(${Math.atan2(dy, dx)}rad)`;
        edgeLabel.textContent = target.label;
        show(edge, true);
        show(edgeLabel, true);
        const lx = Math.min(W - edgeLabel.offsetWidth / 2 - 6, Math.max(edgeLabel.offsetWidth / 2 + 6, ex));
        const ly = ey + (ey > cy ? -40 : 22);
        place(edgeLabel, lx, ly);
      } else {
        show(edge, false);
        show(edgeLabel, false);
      }
    } else {
      show(mainTag, false);
      show(edge, false);
      show(edgeLabel, false);
    }
    // side paths: a quiet label where each starts, only while it is on the screen
    const sides = sidePaths();
    for (let i = 0; i < sideTags.length; i++) {
      const sp = sides[i];
      if (!sp) {
        show(sideTags[i], false);
        continue;
      }
      const s = app.toScreen(sp.x, groundY(sp.x, sp.z) + 1.6, sp.z);
      const on = s.x > M && s.x < W - M && s.y > M + 30 && s.y < H - 120;
      sideTags[i].textContent = sp.label;
      show(sideTags[i], on);
      if (on) place(sideTags[i], s.x, s.y - sideTags[i].offsetHeight);
    }
  });

  guide.setEnabled = (on) => {
    guide.enabled = on;
    if (!on) hideAll();
  };
  return guide;
}
