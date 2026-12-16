// A small optional bar of squad-order buttons for a fight. It makes its own elements and styles.
//
//   const bar = createOrderBar(fight, { orders: ['cover', 'digIn', 'advance'], labels: { cover: 'Cover me' } });
//   app.onTick(() => bar.update());     // greys a button while its order is cooling down
//   bar.dispose();
//
// Pressing 'advance' again while the squad is advancing gives 'follow' (the default), and the same for 'hold'.
// Presses on the bar are ordinary clicks: they never reach the canvas, so they neither move the player nor fire.

const LABELS = { cover: 'Cover me', digIn: 'Dig in', advance: 'Advance', hold: 'Hold' };

/**
 * opts: orders (which buttons, in order; default cover, digIn, advance), labels, parent (default document.body),
 * corner ('bottom-right' default, 'bottom-left', 'top-right', 'top-left'), bottom / right / left / top in px, accent (css).
 */
export function createOrderBar(fight, opts = {}) {
  const names = opts.orders || ['cover', 'digIn', 'advance'];
  const labels = { ...LABELS, ...opts.labels };
  const accent = opts.accent || '#e07a26';
  const corner = opts.corner || 'bottom-right';
  const v = corner.startsWith('top') ? `top:${opts.top ?? 64}px` : `bottom:${opts.bottom ?? 150}px`;
  const hz = corner.endsWith('right') ? `right:${opts.right ?? 8}px` : `left:${opts.left ?? 8}px`;
  const root = document.createElement('div');
  root.style.cssText = `position:fixed;${v};${hz};display:flex;flex-direction:column;gap:6px;z-index:4`;
  const buttons = names.map((name) => {
    const el = document.createElement('button');
    el.textContent = labels[name];
    el.dataset.order = name;
    el.style.cssText = 'min-width:104px;min-height:44px;padding:8px 12px;font:bold 12px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;color:#e9e2cf;background:rgba(10,12,16,.82);border:1px solid rgba(233,226,207,.5);cursor:pointer';
    el.addEventListener('click', () => {
      // a standing order pressed again is lifted
      const mode = fight.orders.mode;
      fight.order((name === 'advance' || name === 'hold') && mode === name ? 'follow' : name);
      update();
    });
    root.appendChild(el);
    return el;
  });
  (opts.parent || document.body).appendChild(root);
  const update = () => {
    const o = fight.orders;
    buttons.forEach((el) => {
      const name = el.dataset.order;
      const wait = o.cooldown[name] || 0;
      const active = o.mode === name || o.busy.some((b) => (name === 'cover' && b.order === 'cover') || (name === 'digIn' && b.order === 'dig'));
      const text = wait > 0.5 && !active ? `${labels[name]} ${Math.ceil(wait)}` : labels[name];
      if (el.textContent !== text) el.textContent = text;
      el.style.opacity = wait > 0 && !active ? '0.5' : '1';
      el.style.background = active ? accent : 'rgba(10,12,16,.82)';
      el.style.color = active ? '#14100c' : '#e9e2cf';
    });
  };
  update();
  return { root, update, dispose: () => root.remove() };
}
