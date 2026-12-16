// Rain ambience from real recordings (see src/audio/CREDITS.md). Each layer is a long recording played on a pair of <audio> elements
// that cross-fade into each other near the end, so there is no audible loop point; layers start at different offsets so the mix drifts.
// start() must be called from a user gesture; it is safe to call again until `running` is true.
//
// setIndoor(amount) is the same rain heard from inside: 0 is the street, 1 is behind a closed window. The first time it is asked
// for, the elements are routed through a Web Audio low-pass filter (so the hiss goes and the drumming stays); until that graph is
// really running, and on any browser where it cannot be built, the fallback is simply a lower volume. No noise is synthesised.
const OUTDOOR_HZ = 18000;
const INDOOR_HZ = 650;
const INDOOR_GAIN = 0.62;       // with the filter in place
const INDOOR_VOLUME = 0.45;     // fallback: no filter, just quieter

export function createRain(layers, fade = 5) {
  let on = false, timer;
  let indoor = 0;
  let graph = null;             // { ctx, filter, gain } once the elements have been routed through Web Audio
  let wantGraph = false;
  const L = layers.map((l) => ({ ...l, els: [0, 1].map(() => { const a = new Audio(l.url); a.preload = 'auto'; a.volume = 0; return a; }), cur: 0, k: [0, 0], started: false }));

  // build the filter graph, but only once a context is actually running: an element moved into a suspended context goes silent
  function tryGraph() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { wantGraph = false; return; }
      if (!tryGraph.ctx) tryGraph.ctx = new AC();
      const ctx = tryGraph.ctx;
      if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return; }
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = OUTDOOR_HZ;
      filter.Q.value = 0.4;
      const gain = ctx.createGain();
      filter.connect(gain).connect(ctx.destination);
      for (const l of L) for (const e of l.els) ctx.createMediaElementSource(e).connect(filter);
      graph = { ctx, filter, gain };
      wantGraph = false;
      apply();
    } catch (e) {
      wantGraph = false;        // stay on the volume fallback
    }
  }
  function apply() {
    if (!graph) return;
    const now = graph.ctx.currentTime;
    graph.filter.frequency.setTargetAtTime(OUTDOOR_HZ + (INDOOR_HZ - OUTDOOR_HZ) * indoor, now, 0.2);
    graph.gain.gain.setTargetAtTime(1 + (INDOOR_GAIN - 1) * indoor, now, 0.25);
  }

  const tick = () => {
    if (wantGraph && on) tryGraph();
    const duck = graph ? 1 : 1 + (INDOOR_VOLUME - 1) * indoor;
    for (const l of L) {
      const a = l.els[l.cur], b = l.els[1 - l.cur], d = a.duration || 0;
      if (on && d && d - a.currentTime < fade && b.paused) { b.currentTime = 0; b.play().catch(() => {}); l.cur = 1 - l.cur; }
      l.els.forEach((e, i) => {
        const want = on && i === l.cur ? 1 : 0;
        l.k[i] += Math.sign(want - l.k[i]) * Math.min(Math.abs(want - l.k[i]), 0.1 / fade);
        e.volume = Math.max(0, Math.min(1, l.vol * l.k[i] * l.k[i] * duck));
        if (!want && l.k[i] === 0 && !e.paused) e.pause();
      });
    }
  };
  return {
    get running() { return on && L.every((l) => !l.els[l.cur].paused); },
    get filtered() { return !!graph; },
    start() { on = true; for (const l of L) { const a = l.els[l.cur]; if (a.paused) a.play().then(() => { if (!l.started && a.duration) { l.started = true; a.currentTime = (l.offset || 0) * a.duration; } }).catch(() => {}); } clearInterval(timer); timer = setInterval(tick, 100); },
    stop() { on = false; },
    setIndoor(amount) {
      indoor = Math.max(0, Math.min(1, amount));
      if (indoor > 0 && !graph) wantGraph = true;
      apply();
    },
  };
}
