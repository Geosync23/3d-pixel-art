// Rain ambience from real recordings (see src/audio/CREDITS.md). Each layer is a long recording played on a pair of <audio> elements
// that cross-fade into each other near the end, so there is no audible loop point; layers start at different offsets so the mix drifts.
// start() must be called from a user gesture; it is safe to call again until `running` is true.
export function createRain(layers, fade = 5) {
  let on = false, timer; const L = layers.map((l) => ({ ...l, els: [0, 1].map(() => { const a = new Audio(l.url); a.preload = 'auto'; a.volume = 0; return a; }), cur: 0, k: [0, 0], started: false }));
  const tick = () => { for (const l of L) { const a = l.els[l.cur], b = l.els[1 - l.cur], d = a.duration || 0;
      if (on && d && d - a.currentTime < fade && b.paused) { b.currentTime = 0; b.play().catch(() => {}); l.cur = 1 - l.cur; }
      l.els.forEach((e, i) => { const want = on && i === l.cur ? 1 : 0; l.k[i] += Math.sign(want - l.k[i]) * Math.min(Math.abs(want - l.k[i]), 0.1 / fade); e.volume = Math.max(0, Math.min(1, l.vol * l.k[i] * l.k[i])); if (!want && l.k[i] === 0 && !e.paused) e.pause(); }); } };
  return {
    get running() { return on && L.every((l) => !l.els[l.cur].paused); },
    start() { on = true; for (const l of L) { const a = l.els[l.cur]; if (a.paused) a.play().then(() => { if (!l.started && a.duration) { l.started = true; a.currentTime = (l.offset || 0) * a.duration; } }).catch(() => {}); } clearInterval(timer); timer = setInterval(tick, 100); },
    stop() { on = false; },
  };
}
