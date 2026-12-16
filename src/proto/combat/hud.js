// A small optional HUD for a fight: health, pinned, weapon and rounds, hostiles, and the note of the moment.
// It makes its own elements and styles, so it needs nothing from the page. A level with its own HUD reads fight.state
// instead and never mounts this.
//
//   const hud = createFightHud(fight, { parent: document.body, accent: '#e07a26' });
//   app.onTick(() => hud.update());     // after fight.update
//   hud.dispose();

/** opts: parent (default document.body), accent (css colour of filled cells), top / right (px), cells (default 10). */
export function createFightHud(fight, opts = {}) {
  const cells = opts.cells ?? 10;
  const accent = opts.accent || '#e07a26';
  const root = document.createElement('div');
  root.style.cssText = `position:fixed;top:${opts.top ?? 8}px;right:${opts.right ?? 8}px;display:flex;flex-direction:column;align-items:flex-end;gap:4px;font:bold 10px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:#e9e2cf;pointer-events:none;z-index:3`;
  const meter = (label) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:6px';
    const name = document.createElement('span');
    name.textContent = label;
    const bar = document.createElement('span');
    bar.style.cssText = 'display:flex;gap:2px';
    for (let i = 0; i < cells; i++) {
      const c = document.createElement('i');
      c.style.cssText = 'width:7px;height:9px;background:rgba(10,12,16,.7);outline:1px solid rgba(233,226,207,.35)';
      bar.appendChild(c);
    }
    row.append(name, bar);
    root.appendChild(row);
    let shown = -1;
    return (v) => {
      const n = Math.round(Math.max(0, Math.min(1, v)) * cells);
      if (n === shown) return;
      shown = n;
      for (let i = 0; i < cells; i++) bar.children[i].style.background = i < n ? accent : 'rgba(10,12,16,.7)';
    };
  };
  const tag = () => {
    const el = document.createElement('div');
    el.style.cssText = 'padding:3px 7px;background:rgba(10,12,16,.78);outline:1px solid rgba(233,226,207,.35)';
    root.appendChild(el);
    return (text, hot = false) => {
      if (el.textContent !== text) el.textContent = text;
      el.style.display = text ? '' : 'none';
      el.style.background = hot ? accent : 'rgba(10,12,16,.78)';
      el.style.color = hot ? '#14100c' : '#e9e2cf';
    };
  };
  const health = meter('health');
  const pinned = meter('pinned');
  const rounds = tag();
  const hostiles = tag();
  const gun = tag();
  const note = tag();
  (opts.parent || document.body).appendChild(root);
  const update = () => {
    const s = fight.state;
    health(s.hp);
    pinned(s.pinned);
    rounds(s.reloading ? `${s.weapon.name} · reloading` : `${s.weapon.name} · ${s.ammo}/${s.weapon.mag}`, s.reloading || s.ammo <= Math.ceil(s.weapon.mag / 5));
    hostiles(`hostiles ${s.hostiles}`);
    gun(fight.guns.length ? (s.gunsUp === 0 ? 'gun: silent' : s.gunFiring ? 'gun: firing' : 'gun: quiet') : '', s.gunFiring);
    note(s.note, true);
  };
  update();
  return { root, update, dispose: () => root.remove() };
}
