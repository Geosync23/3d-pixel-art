// Generative noir-synth score, built entirely with the Web Audio API (no samples, no files).
// A slow 12/8 loop in C minor: warm detuned pad, soft walking bass, brushes, a triplet synth arpeggio through a delay,
// and a muted-horn lead that picks sparse phrases. start() must be called from a user gesture, and may be called again:
// a context created before the browser counts the gesture stays suspended until a later call resumes it.
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [
  { root: 36, pad: [51, 55, 58, 62], arp: [60, 63, 67, 70, 74, 70, 67, 63], lead: [[[0.67, 67, 1], [2, 70, 0.6], [2.67, 72, 2.6]], [[1, 75, 0.6], [1.67, 74, 0.6], [2.33, 72, 0.6], [3, 67, 3]], [[4.67, 63, 0.6], [5.33, 65, 0.6], [6, 67, 1.6]]] },   // Cm9
  { root: 32, pad: [51, 56, 60, 67], arp: [60, 63, 68, 72, 75, 72, 68, 63], lead: [[[0.67, 72, 1.2], [2, 75, 0.6], [2.67, 79, 3]], [[1, 68, 1], [2, 67, 0.6], [2.67, 63, 3]]] },                                                     // Abmaj7
  { root: 29, pad: [53, 56, 60, 63], arp: [60, 65, 68, 72, 75, 72, 68, 65], lead: [[[0, 72, 0.6], [0.67, 68, 0.6], [1.33, 65, 2.6]], [[2, 77, 1], [3, 75, 0.6], [3.67, 72, 3]]] },                                                    // Fm9
  { root: 31, pad: [53, 56, 59, 62], arp: [59, 62, 65, 68, 71, 68, 65, 62], lead: [[[0.67, 71, 1], [2, 74, 0.6], [2.67, 68, 1], [3.67, 67, 3]], [[1, 65, 0.6], [1.67, 62, 0.6], [2.33, 59, 3]]] },                                     // G7b9
];

// Options thin the arrangement out: `horn` and `pluck` are the chance (0..1) that a horn phrase or an arpeggio note is played,
// `level` is the master gain. setIndoor(1) drops the level and rests the horn, for scenes behind a closed door.
export function createNoirAudio(options = {}) {
  const opt = { horn: 0.8, pluck: 0.9, level: 0.9, ...options };
  let indoor = 0;
  let ctx, master, wet, echo, noise, timer, tick = 0, nextT = 0, on = false;
  const BEAT = 60 / 66, TICK = BEAT / 3;   // 12 triplet ticks to the bar
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const out = (node, dry, rev = 0, del = 0) => { const g = ctx.createGain(); g.gain.value = dry; node.connect(g).connect(master); if (rev) { const r = ctx.createGain(); r.gain.value = rev; node.connect(r).connect(wet); } if (del) { const e = ctx.createGain(); e.gain.value = del; node.connect(e).connect(echo); } };
  const osc = (type, f, t, dur, detune = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.start(t); o.stop(t + dur); return o; };
  const burst = (t, dur) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.start(t, Math.random() * 1.5); s.stop(t + dur); return s; };

  function pad(ch, t, dur) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(1250, t + dur * 0.55); f.frequency.linearRampToValueAtTime(500, t + dur + 1.5);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.055, t + 1.4); g.gain.setValueAtTime(0.055, t + dur - 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.8);
    for (const m of ch.pad) for (const d of [-9, 8]) osc('sawtooth', mtof(m), t, dur + 2, d).connect(f); osc('sine', mtof(ch.root + 12), t, dur + 2).connect(f); f.connect(g); out(g, 1, 0.7); }
  function bass(m, t, vel = 1) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(160, t + 0.5); const g = ctx.createGain(); env(g, t, 0.012, 0.3 * vel, 0.75); osc('triangle', mtof(m), t, 0.9).connect(f); osc('sine', mtof(m), t, 0.9).connect(f); f.connect(g); out(g, 1, 0.12); }
  function kick(t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); o.start(t); o.stop(t + 0.3); env(g, t, 0.004, 0.22, 0.24); o.connect(g); out(g, 1, 0.1); }
  function brush(t, vel, long) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = long ? 3800 : 6500; f.Q.value = 0.8; const g = ctx.createGain(); env(g, t, long ? 0.03 : 0.004, 0.07 * vel, long ? 0.22 : 0.07); burst(t, 0.4).connect(f).connect(g); out(g, 1, 0.25); }
  function pluck(m, t, vel) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.3); const g = ctx.createGain(); env(g, t, 0.005, 0.05 * vel, 0.32); osc('square', mtof(m), t, 0.4, 4).connect(f); osc('triangle', mtof(m + 12), t, 0.4).connect(f); f.connect(g); out(g, 0.7, 0.4, 0.55); }
  // the horn: a filtered saw with a slow attack, late vibrato and a slide into each note
  function horn(notes, t0) { for (const [b, m, len] of notes) { const t = t0 + b * BEAT, dur = len * BEAT, o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; for (const x of [o, o2]) { x.frequency.setValueAtTime(mtof(m) * 0.955, t); x.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.09); x.start(t); x.stop(t + dur + 0.5); }
      lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(mtof(m) * 0.011, t + Math.min(dur, 0.9)); lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); lfo.start(t); lfo.stop(t + dur + 0.5);
      f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + 0.15); f.frequency.linearRampToValueAtTime(950, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.07); g.gain.linearRampToValueAtTime(0.075, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);
      const m2 = ctx.createGain(); m2.gain.value = 0.35; o.connect(f); o2.connect(m2).connect(f); f.connect(g); out(g, 0.8, 0.8, 0.3); } }

  function step(n, t) { const bar = Math.floor(n / 12), k = n % 12, ci = Math.floor(bar / 2) % 4, second = bar % 2, ch = CHORDS[ci], next = CHORDS[(ci + 1) % 4];
    if (k === 0 && !second) { pad(ch, t, BEAT * 8); if (bar >= 4 && Math.random() < opt.horn * (indoor ? 0.35 : 1)) horn(ch.lead[(Math.random() * ch.lead.length) | 0], t); }
    if (bar >= 2) { if (k === 0) bass(ch.root, t); else if (k === 6) bass(second ? ch.root + 7 : ch.root, t, 0.8); else if (k === 8 && Math.random() < 0.45) bass(ch.root + 12, t, 0.45); else if (k === 9 && second) bass(next.root - 1, t, 0.7); else if (k === 11 && second && Math.random() < 0.5) bass(next.root + 1, t, 0.4);
      if (k === 0) kick(t); if (k === 3 || k === 9) brush(t, 1, true); if ([0, 3, 5, 6, 9, 11].includes(k)) brush(t, k % 3 ? 0.35 : 0.6, false); }
    if (bar >= 1 && bar % 8 < 6 && Math.random() < opt.pluck * (indoor ? 0.6 : 1)) pluck(ch.arp[n % ch.arp.length], t, (k % 3 === 0 ? 1 : 0.6) * (bar % 4 === 3 ? 0.6 : 1)); }

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; master.connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate * 2; noise = ctx.createBuffer(1, len, ctx.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, ctx.sampleRate * 3.2, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
    const conv = ctx.createConvolver(); conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.5; wet.connect(conv).connect(master);
    const dl = ctx.createDelay(1.5), fb = ctx.createGain(), df = ctx.createBiquadFilter(); dl.delayTime.value = TICK * 2; fb.gain.value = 0.42; df.type = 'lowpass'; df.frequency.value = 2200; echo = ctx.createGain(); echo.connect(dl); dl.connect(df).connect(fb).connect(dl); df.connect(master); df.connect(wet);
  }
  const pump = () => { while (nextT < ctx.currentTime + 0.35) { step(tick++, nextT); nextT += TICK; } };
  return {
    get running() { return on && !!ctx && ctx.state === 'running'; },
    start() { try { if (!ctx) build(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (on) return true; on = true; nextT = Math.max(nextT, ctx.currentTime + 0.1); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(opt.level * (indoor ? 0.6 : 1), ctx.currentTime, 0.6); clearInterval(timer); timer = setInterval(pump, 90); pump(); return true; } catch (e) { return false; } },
    setIndoor(amount) { indoor = amount ? 1 : 0; if (ctx && on) master.gain.setTargetAtTime(opt.level * (indoor ? 0.6 : 1), ctx.currentTime, 0.5); },
    stop() { if (!ctx || !on) return; on = false; clearInterval(timer); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.15); },
  };
}
