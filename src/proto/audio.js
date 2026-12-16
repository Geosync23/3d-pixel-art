// Sound engine for the prototypes, through Web Audio. Genre-neutral: it knows about recipes, pools of samples, categories,
// a listener and beds; it knows nothing about rifles or fields (ww2-sound.js maps a game onto it).
//
//   const audio = createAudio({ seed, panOf: (x, z) => -1..1, lofi: 0.5 });
//   audio.load({ pools: { name: [url...] }, beds: { field: url }, categories: { own: { gain, max, muffled, lofi } } });
//   audio.attach({ ignore: (event) => true if the gesture should NOT start sound });   // sound starts on the first gesture
//   audio.synth(recipe, { x, z, gain, cat });   audio.play('pool', { x, z, gain, rate, cat });
//   audio.listener(x, z);   audio.muffle(0..1);   audio.setLofi(0..1);
//   audio.bed('field', 'calm');   audio.duck(0.25, 0.6, 1.5);   audio.setEnabled(false);
//
// Two kinds of one-shot:
//   - synth(): a synthesised transient (weapons, impacts), built from short noise bursts and falling tones. See A.synth.
//   - play(): the next sample of a pool, with a small seeded variation of pitch and level.
// Either way the sound is panned from where its source is on screen (the view is orthographic, so screen x is the honest
// left-right), made quieter, duller and a little later with world distance from the listener (sound takes ~3 ms a metre),
// and counted against its category's cap on voices so a burst cannot pile up hundreds of nodes.
// Categories marked `lofi` pass a lo-fi bus (band-limit, soft clip, a short slap) with one amount, 0..1. See makeLofi.
// Everything then passes one compressor set as a limiter, so stacked gunfire cannot clip.
// Ambience is never synthesised: beds are real recordings, cross-faded into themselves so they have no loop point.
//
// Browsers only allow sound after a user gesture. attach() retries on every gesture until the context is really running, and
// `running` is true only then. With sound off, or if decoding fails, every call is a harmless no-op.

const SPEED_OF_SOUND = 340;

/** Small seeded generator, so variation is repeatable in tests. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Index of the first sample that is not silence. MP3 files start with a few milliseconds of encoder padding. */
function leadIn(buffer) {
  const data = buffer.getChannelData(0);
  const limit = Math.min(data.length, Math.floor(buffer.sampleRate * 0.08));
  for (let i = 0; i < limit; i++) if (Math.abs(data[i]) > 0.004) return Math.max(0, i - 32) / buffer.sampleRate;
  return 0;
}

/**
 * opts: seed, panOf(x, z) -> -1..1 (optional), context (optional: pass an OfflineAudioContext to render a mixdown),
 * distanceRef (metres at which a sound is half as loud, default 22).
 */
export function createAudio(opts = {}) {
  const rand = seeded(opts.seed ?? 7);
  const offline = !!opts.context;
  const distanceRef = opts.distanceRef ?? 22;
  const A = {
    ctx: opts.context || null,
    ready: false,
    failed: [],
    // every play() is recorded here while tracing is on: { t, name, cat, gain, pan, dist, rate, delay }
    trace: null,
    dropped: 0,
    peakVoices: {},
  };
  let enabled = true;
  let manifest = null;
  let graph = null;
  const pools = new Map();
  const beds = new Map();
  const cats = new Map();
  const turn = new Map();
  const lx = { x: 0, z: 0 };
  let muffleAmount = 0;
  let loading = null;

  // ---- graph: voice -> category gain -> (muffle filter | straight) -> duck gain -> limiter -> out ----
  function build() {
    if (graph || !A.ctx) return;
    const ctx = A.ctx;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 14;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.16;
    const out = ctx.createGain();
    out.gain.value = opts.master ?? 0.8;
    const duck = ctx.createGain();
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 20000;
    muffle.Q.value = 0.5;
    muffle.connect(duck);
    duck.connect(limiter);
    limiter.connect(out);
    out.connect(ctx.destination);
    graph = { limiter, out, duck, muffle };
    // two lo-fi buses for weapon sounds: one for the world (goes dull when his head is down) and one for his own weapon
    graph.lofiWorld = makeLofi(muffle);
    graph.lofiOwn = makeLofi(duck);
    A.setLofi(lofiAmount);
    for (const [name, c] of cats) wireCategory(name, c);
  }

  // ---- the lo-fi bus: makes clean synthesised shots sound like an old recording ----
  // input -> dry ------------------------------------------> dest
  //       -> high-pass -> low-pass -> soft clip -> wet ----> dest
  //                                            -> short slap (one early echo, dulled, a little feedback) -> wet
  // One amount, 0..1, sets everything: how much goes through the wet path, how narrow the band is (about 185 Hz to 7.4 kHz
  // at 0.5), how hard it is driven into the clip, how coarse the level steps are (only near 1), and how loud the slap is.
  function makeLofi(dest) {
    const ctx = A.ctx;
    const input = ctx.createGain();
    const dry = ctx.createGain();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.Q.value = 0.6;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.6;
    const shaper = ctx.createWaveShaper();
    shaper.oversample = '2x';
    const wet = ctx.createGain();
    const slap = ctx.createDelay(0.25);
    slap.delayTime.value = 0.031;
    const slapTone = ctx.createBiquadFilter();
    slapTone.type = 'lowpass';
    slapTone.frequency.value = 2200;
    const slapGain = ctx.createGain();
    const slapBack = ctx.createGain();
    slapBack.gain.value = 0.12;
    input.connect(dry);
    dry.connect(dest);
    input.connect(hp);
    hp.connect(lp);
    lp.connect(shaper);
    shaper.connect(wet);
    shaper.connect(slap);
    slap.connect(slapTone);
    slapTone.connect(slapGain);
    slapTone.connect(slapBack);
    slapBack.connect(slap);
    slapGain.connect(wet);
    wet.connect(dest);
    const set = (a) => {
      const w = Math.min(1, a * 1.6);
      dry.gain.value = 1 - w;
      hp.frequency.value = 100 + a * 170;
      lp.frequency.value = 9600 - a * 4400;
      slapGain.gain.value = a > 0 ? 0.05 + 0.13 * a : 0;
      const drive = 1 + a * 4;
      // the clip makes quiet things louder; the wet level comes down to match, so the body of a shot does not bury its crack
      wet.gain.value = (w * (1 - 0.25 * a)) / (1 + 0.45 * (drive - 1));
      // level steps: 16 bits until 0.75, coming down to about 6 at 1
      const bits = a <= 0.75 ? 16 : 16 - (a - 0.75) * 40;
      const steps = 2 ** (bits - 1);
      const curve = new Float32Array(2048);
      for (let i = 0; i < curve.length; i++) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        const y = Math.tanh(drive * x) / Math.tanh(drive);
        curve[i] = Math.round(y * steps) / steps;
      }
      shaper.curve = curve;
    };
    return { input, set };
  }
  let lofiAmount = opts.lofi ?? 0.5;
  /** How old the weapon sounds are made to sound: 0 clean, 0.5 lo-fi, 1 heavy lo-fi. Affects categories marked `lofi`. */
  A.setLofi = (amount) => {
    lofiAmount = Math.max(0, Math.min(1, amount));
    if (!graph) return;
    graph.lofiWorld.set(lofiAmount);
    graph.lofiOwn.set(lofiAmount);
    // the crack is kept clean and comes forward a little as the rest gets dirtier
    for (const c of cats.values()) if (c.bright) c.bright.gain.value = (c.gain ?? 1) * (c.lofi ? 1 + 0.6 * lofiAmount : 1);
  };
  Object.defineProperty(A, 'lofi', { get: () => lofiAmount });
  function wireCategory(name, c) {
    if (!graph || c.node) return;
    c.node = A.ctx.createGain();
    c.node.gain.value = c.gain ?? 1;
    if (c.lofi) c.node.connect(c.muffled === false ? graph.lofiOwn.input : graph.lofiWorld.input);
    else c.node.connect(c.muffled === false ? graph.duck : graph.muffle);
    // the bright path: the first crack of a shot goes round the lo-fi bus, so nothing dulls or smears the transient
    c.bright = A.ctx.createGain();
    c.bright.gain.value = (c.gain ?? 1) * (c.lofi ? 1 + 0.6 * lofiAmount : 1);
    c.bright.connect(c.muffled === false ? graph.duck : graph.muffle);
    c.voices = [];
  }

  // ---- loading: decode once. In the single-file build the URLs are data: URIs, and those are unpacked by hand: a hosted
  // page's content-security policy can block fetch() of a data: URI, which left the whole game silent when published. ----
  async function bytes(url) {
    const m = /^data:[^,]*?(;base64)?,/.exec(url);
    if (!m) return (await fetch(url)).arrayBuffer();
    const body = url.slice(m[0].length);
    const text = m[1] ? atob(body) : decodeURIComponent(body);
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
    return out.buffer;
  }
  async function decode(url) {
    const data = await bytes(url);
    return await new Promise((resolve, reject) => {
      const p = A.ctx.decodeAudioData(data, resolve, reject);
      if (p && p.catch) p.catch(reject);
    });
  }
  async function loadAll() {
    build();
    const jobs = [];
    for (const [name, urls] of Object.entries(manifest.pools || {})) {
      pools.set(name, []);
      urls.forEach((url, i) => jobs.push(decode(url).then(
        (buffer) => { pools.get(name)[i] = { buffer, lead: leadIn(buffer) }; },
        () => { A.failed.push(`${name}[${i}]`); },
      )));
    }
    for (const [name, def] of Object.entries(manifest.beds || {})) {
      const bed = { ...(typeof def === 'string' ? { url: def } : def), name, buffer: null, next: 0, gain: null, filter: null, state: null, sources: [] };
      beds.set(name, bed);
      jobs.push(decode(bed.url).then((buffer) => { bed.buffer = buffer; }, () => { A.failed.push(`bed ${name}`); }));
    }
    await Promise.all(jobs);
    for (const [name, list] of pools) pools.set(name, list.filter(Boolean));
    A.ready = true;
    while (pending.length) A.bed(...pending.shift());
    for (const bed of beds.values()) if (bed.state) applyBed(bed, 0.01);
    // the label may need to change now that it is known whether anything could be decoded
    if (A.onChange) A.onChange();
  }

  /** Describe the sounds. Decoding starts when the context exists (after the first gesture, or at once when offline). */
  A.load = (m) => {
    manifest = m;
    for (const [name, c] of Object.entries(m.categories || {})) cats.set(name, { ...c });
    if (!cats.has('world')) cats.set('world', { gain: 1, max: 8 });
    if (A.ctx) loading = loadAll();
    return loading;
  };
  A.whenReady = () => loading || Promise.resolve();

  // ---- gesture unlock ----
  function wake() {
    if (!enabled || !manifest) return;
    try {
      if (!A.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        A.ctx = new AC();
        loading = loadAll();
        timer = setInterval(tick, 250);
      }
      if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
    } catch (e) {
      A.failed.push('context');
    }
  }
  let timer = null;
  /** Start sound on the first user gesture. `ignore(event)` returns true for gestures that must not start it (corner buttons). */
  A.attach = ({ ignore, onChange } = {}) => {
    A.onChange = onChange;
    const handler = (e) => {
      if (ignore && ignore(e)) return;
      wake();
      setTimeout(() => A.onChange && A.onChange(), 250);
    };
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, handler);
  };
  /** Turn sound on or off (the Sound button). Turning it on counts as a gesture. */
  A.setEnabled = (on) => {
    enabled = on;
    if (on) wake();
    else if (A.ctx && A.ctx.state === 'running') A.ctx.suspend().catch(() => {});
    setTimeout(() => A.onChange && A.onChange(), 250);
  };
  Object.defineProperty(A, 'enabled', { get: () => enabled });
  /** False once loading has finished and not one recording could be decoded: there is nothing to hear. */
  Object.defineProperty(A, 'usable', { get: () => !A.ready || !!graph });
  /** True only while sound can really be heard: wanted, and the browser has let the context run. */
  Object.defineProperty(A, 'running', { get: () => enabled && !!A.ctx && A.ctx.state === 'running' });

  // ---- one-shots ----
  /** Where the listener is, in world x/z. Distances are measured from here. */
  A.listener = (x, z) => {
    lx.x = x;
    lx.z = z;
  };
  /**
   * Play the next sample of a pool. o: x, z (world; omit for a sound with no place), gain, rate, vary (pitch spread, default 0.04),
   * cat (category, default 'world'), lp / hp (filter cut-offs in Hz), dur (seconds: cut short with a fade), at (context time),
   * near (true: no distance loss, delay or dulling: the player's own sounds), pan (-1..1, overrides the screen position).
   */
  A.play = (name, o = {}) => {
    const ctx = A.ctx;
    const list = pools.get(name);
    const cat = cats.get(o.cat || 'world') || cats.get('world');
    if (!ctx || !A.ready || !list || !list.length || !graph || (!offline && !A.running)) {
      A.dropped++;
      return null;
    }
    wireCategory(o.cat || 'world', cat);
    const i = (turn.get(name) || 0) % list.length;
    turn.set(name, i + 1);
    const sample = list[i];
    const placed = o.x !== undefined && !o.near;
    const dist = placed ? Math.hypot(o.x - lx.x, o.z - lx.z) : 0;
    const loss = placed ? 1 / (1 + (dist / distanceRef) ** 1.6) : 1;
    const gain = (o.gain ?? 1) * loss * (1 + (rand() - 0.5) * 0.16);
    const rate = (o.rate ?? 1) * (1 + (rand() - 0.5) * 2 * (o.vary ?? 0.04));
    const delay = placed ? Math.min(0.3, dist / SPEED_OF_SOUND) : 0;
    let pan = o.pan;
    if (pan === undefined) pan = o.x !== undefined && opts.panOf ? Math.max(-1, Math.min(1, opts.panOf(o.x, o.z))) * 0.85 : 0;
    const when = Math.max(ctx.currentTime, o.at ?? ctx.currentTime) + delay;

    // voice limiting: the oldest voice of the category gives way
    // (not when rendering offline: there every sound is scheduled up front, so nothing has 'ended' yet)
    while (!offline && cat.voices.length >= (cat.max ?? 8)) {
      const old = cat.voices.shift();
      try { old.stop(); } catch (e) { /* already ended */ }
    }
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.playbackRate.value = rate;
    let node = src;
    // distance dulls: the further the source, the lower the cut-off
    const lp = o.lp ?? (placed ? Math.max(900, 16000 / (1 + dist / 14) ** 1.3) : 0);
    if (lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      f.Q.value = 0.4;
      node.connect(f);
      node = f;
    }
    if (o.hp) {
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = o.hp;
      f.Q.value = 0.5;
      node.connect(f);
      node = f;
    }
    const g = ctx.createGain();
    g.gain.value = gain;
    node.connect(g);
    node = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node.connect(p);
      node = p;
    }
    node.connect(cat.node);
    const length = (sample.buffer.duration - sample.lead) / rate;
    const dur = o.dur ? Math.min(o.dur, length) : length;
    if (o.dur && o.dur < length) {
      g.gain.setValueAtTime(gain, when + dur * 0.55);
      g.gain.linearRampToValueAtTime(0, when + dur);
    }
    src.start(when, sample.lead);
    src.stop(when + dur + 0.02);
    cat.voices.push(src);
    src.onended = () => {
      const k = cat.voices.indexOf(src);
      if (k >= 0) cat.voices.splice(k, 1);
    };
    const catName = o.cat || 'world';
    A.peakVoices[catName] = Math.max(A.peakVoices[catName] || 0, cat.voices.length);
    if (A.trace) A.trace.push({ t: +when.toFixed(3), name, cat: catName, gain: +gain.toFixed(3), pan: +pan.toFixed(2), dist: +dist.toFixed(1), rate: +rate.toFixed(3), delay: +delay.toFixed(3) });
    return src;
  };

  // ---- synthesised transients: short noise bursts and tones with falling pitch, the way the Dropship game makes its guns ----
  // A recipe is a function (k, p) that calls k.noise(dur, type, f0, f1, vol, q, delay) and k.tone(dur, wave, f0, f1, vol, delay);
  // p is a small random pitch factor (0.92..1.08). Each burst is a filter sweeping from f0 to f1 over a decaying envelope.
  // The whole recipe is then placed like a sample: panned, and made quieter, duller and later with distance.
  let noiseBuf = null;
  function noiseBuffer() {
    if (noiseBuf) return noiseBuf;
    const ctx = A.ctx;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
    return noiseBuf;
  }
  /**
   * Play a recipe. o: as for play() (x, z, gain, cat, near, pan, at, lp), plus name (for the trace) and life (seconds the
   * voice counts against its category's cap, default 0.5).
   */
  A.synth = (recipe, o = {}) => {
    const ctx = A.ctx;
    const catName = o.cat || 'world';
    const cat = cats.get(catName) || cats.get('world');
    if (!ctx || !graph || (!offline && !A.running)) {
      A.dropped++;
      return;
    }
    wireCategory(catName, cat);
    const placed = o.x !== undefined && !o.near;
    const dist = placed ? Math.hypot(o.x - lx.x, o.z - lx.z) : 0;
    const loss = placed ? 1 / (1 + (dist / distanceRef) ** 1.6) : 1;
    const gain = (o.gain ?? 1) * loss;
    const delay = placed ? Math.min(0.3, dist / SPEED_OF_SOUND) : 0;
    let pan = o.pan;
    if (pan === undefined) pan = o.x !== undefined && opts.panOf ? Math.max(-1, Math.min(1, opts.panOf(o.x, o.z))) * 0.85 : 0;
    const when = Math.max(ctx.currentTime, o.at ?? ctx.currentTime) + delay;
    const head = ctx.createGain();
    head.gain.value = gain;
    let node = head;
    const lp = o.lp ?? (placed ? Math.max(900, 16000 / (1 + dist / 14) ** 1.3) : 0);
    if (lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      f.Q.value = 0.4;
      node.connect(f);
      node = f;
    }
    if (ctx.createStereoPanner) {
      const pn = ctx.createStereoPanner();
      pn.pan.value = pan;
      node.connect(pn);
      node = pn;
    }
    node.connect(cat.node);
    // a second, bright chain made only if the recipe asks for a snap
    let bright = null;
    const brightHead = () => {
      if (bright) return bright;
      bright = ctx.createGain();
      bright.gain.value = gain;
      let b = bright;
      if (lp) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = lp;
        f.Q.value = 0.4;
        b.connect(f);
        b = f;
      }
      if (ctx.createStereoPanner) {
        const pn = ctx.createStereoPanner();
        pn.pan.value = pan;
        b.connect(pn);
        b = pn;
      }
      b.connect(cat.bright);
      return bright;
    };
    const kit = {
      /**
       * The crack at the very front of a shot: noise above `f` Hz, at full level from the first sample (no attack ramp, so
       * nothing rings before it), gone in `dur` seconds. It takes the bright path round the lo-fi bus.
       */
      snap(dur, f, vol, at = 0, top = 9000) {
        const t = when + at;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer();
        src.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = f;
        hp.Q.value = 0.5;
        const lo = ctx.createBiquadFilter();
        lo.type = 'lowpass';
        lo.frequency.value = top;
        lo.Q.value = 0.5;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, 0);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(hp);
        hp.connect(lo);
        lo.connect(g);
        g.connect(brightHead());
        // the filters are run in a few milliseconds early, silently, so they have settled when the gain opens
        src.start(Math.max(0, t - 0.004), rand() * 1.5);
        src.stop(t + dur + 0.02);
      },
      noise(dur, type, f0, f1, vol, q = 1, at = 0) {
        const t = when + at;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer();
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.Q.value = q;
        f.frequency.setValueAtTime(f0, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(f);
        f.connect(g);
        g.connect(head);
        src.start(t, rand() * 1.5);
        src.stop(t + dur + 0.02);
      },
      tone(dur, wave, f0, f1, vol, at = 0) {
        const t = when + at;
        const osc = ctx.createOscillator();
        osc.type = wave;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g);
        g.connect(head);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      },
      rand,
    };
    recipe(kit, 0.92 + rand() * 0.16);
    // voice limiting, as for samples: the oldest voice of the category is cut off
    if (!offline) {
      const voice = { stop: () => { try { head.disconnect(); if (bright) bright.disconnect(); } catch (e) { /* gone */ } } };
      while (cat.voices.length >= (cat.max ?? 8)) cat.voices.shift().stop();
      cat.voices.push(voice);
      setTimeout(() => {
        const k = cat.voices.indexOf(voice);
        if (k >= 0) cat.voices.splice(k, 1);
        voice.stop();
      }, ((o.life ?? 0.5) + delay + Math.max(0, when - ctx.currentTime)) * 1000 + 80);
      A.peakVoices[catName] = Math.max(A.peakVoices[catName] || 0, cat.voices.length);
    }
    if (A.trace) A.trace.push({ t: +when.toFixed(3), name: o.name || 'synth', cat: catName, gain: +gain.toFixed(3), pan: +pan.toFixed(2), dist: +dist.toFixed(1), rate: 1, delay: +delay.toFixed(3) });
  };

  // ---- keeping time: a round fired at simulation time T is heard at a fixed moment after it ----
  // The game calls clock(simNow) once a frame; at(simTime) then gives the context time for anything that happened at a known
  // simulation time. Sounds are scheduled a little ahead (`lookAhead`), so a shot that fell between two frames is still
  // heard at its exact moment and a steady rate of fire sounds steady whatever the frame rate.
  const lookAhead = opts.lookAhead ?? 0.09;
  let clockOffset = null;
  A.clock = (simNow) => {
    if (!A.ctx) return;
    const want = A.ctx.currentTime - simNow;
    // a pause, a slow frame or a restart moves the two clocks apart at once: start again from here
    if (clockOffset === null || Math.abs(want - clockOffset) > 0.06) clockOffset = want;
    else clockOffset += (want - clockOffset) * 0.02;
  };
  A.at = (simTime) => (A.ctx && clockOffset !== null && simTime !== undefined ? simTime + clockOffset + lookAhead : undefined);

  // ---- muffle and duck ----
  /** 0 = open air, 1 = head down in a hole: everything in a muffled category loses its top and the beds drop a little. */
  A.muffle = (amount, at) => {
    amount = Math.max(0, Math.min(1, amount));
    if (!graph || Math.abs(amount - muffleAmount) < 0.02) return;
    muffleAmount = amount;
    const t = at ?? A.ctx.currentTime;
    graph.muffle.frequency.setTargetAtTime(20000 * (1 - amount) ** 3 + 700, t, 0.12);
    for (const bed of beds.values()) if (bed.gain) bed.duck.gain.setTargetAtTime(1 - 0.35 * amount, t, 0.2);
  };
  /** Drop everything to `level` for `hold` seconds, then let it come back over `back` seconds. The sudden quiet is the effect. */
  A.duck = (level, hold, back, at) => {
    if (!graph) return;
    const t = at ?? A.ctx.currentTime;
    const g = graph.duck.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(level, t, 0.03);
    g.setTargetAtTime(1, t + hold, back / 3);
  };

  // ---- beds: one long recording, cross-faded into itself so it has no loop point ----
  // Each bed has named states: { gain, lp }. Changing state glides over a couple of seconds.
  function ensureBedNodes(bed) {
    if (bed.gain || !graph) return;
    const ctx = A.ctx;
    bed.filter = ctx.createBiquadFilter();
    bed.filter.type = 'lowpass';
    bed.filter.frequency.value = 18000;
    bed.gain = ctx.createGain();
    bed.gain.gain.value = 0;
    bed.duck = ctx.createGain();
    bed.filter.connect(bed.gain);
    bed.gain.connect(bed.duck);
    bed.duck.connect(graph.duck);
  }
  function scheduleBed(bed, horizon) {
    if (!bed.buffer || !bed.gain) return;
    const ctx = A.ctx;
    const fade = bed.fade ?? 5;
    const d = bed.buffer.duration;
    if (!bed.next) bed.next = ctx.currentTime + 0.05;
    while (bed.next < horizon) {
      const src = ctx.createBufferSource();
      src.buffer = bed.buffer;
      const g = ctx.createGain();
      const first = bed.sources.length === 0;
      // the first pass starts part-way in, so every visit does not open on the same bird
      const offset = first ? (bed.offset ?? 0) * d : 0;
      const span = d - offset;
      g.gain.setValueAtTime(first ? 1 : 0, bed.next);
      if (!first) g.gain.linearRampToValueAtTime(1, bed.next + fade);
      g.gain.setValueAtTime(1, bed.next + span - fade);
      g.gain.linearRampToValueAtTime(0, bed.next + span);
      src.connect(g);
      g.connect(bed.filter);
      src.start(bed.next, offset);
      bed.sources.push(src);
      if (bed.sources.length > 3) bed.sources.shift();
      bed.next += span - fade;
    }
  }
  function applyBed(bed, glide = 2.5, at) {
    ensureBedNodes(bed);
    if (!bed.gain) return;
    const s = (bed.states && bed.states[bed.state]) || { gain: 0 };
    const t = at ?? A.ctx.currentTime;
    bed.gain.gain.setTargetAtTime(s.gain ?? 0, t, glide / 3);
    bed.filter.frequency.setTargetAtTime(s.lp ?? 18000, t, glide / 3);
    scheduleBed(bed, offline ? A.ctx.length / A.ctx.sampleRate : A.ctx.currentTime + 20);
  }
  /** Put a bed into one of its named states (declared in the manifest). Safe to call before sound has started. */
  A.bed = (name, state, glide, at) => {
    const bed = beds.get(name);
    if (!bed) {
      // remembered until the manifest is decoded
      pending.push([name, state]);
      return;
    }
    bed.state = state;
    if (A.ready && graph) applyBed(bed, glide, at);
  };
  const pending = [];
  function tick() {
    if (!A.ready || !A.running) return;
    while (pending.length) A.bed(...pending.shift());
    for (const bed of beds.values()) if (bed.state) scheduleBed(bed, A.ctx.currentTime + 20);
  }

  if (offline) build();
  return A;
}

/** Encode rendered channels as a 16-bit WAV file (for a mixdown someone can listen to). Returns a Uint8Array. */
export function encodeWav(channels, sampleRate) {
  const n = channels[0].length;
  const out = new DataView(new ArrayBuffer(44 + n * channels.length * 2));
  const text = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  text(0, 'RIFF');
  out.setUint32(4, 36 + n * channels.length * 2, true);
  text(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, channels.length, true);
  out.setUint32(24, sampleRate, true);
  out.setUint32(28, sampleRate * channels.length * 2, true);
  out.setUint16(32, channels.length * 2, true);
  out.setUint16(34, 16, true);
  text(36, 'data');
  out.setUint32(40, n * channels.length * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (const c of channels) {
      out.setInt16(o, Math.max(-1, Math.min(1, c[i])) * 32767, true);
      o += 2;
    }
  }
  return new Uint8Array(out.buffer);
}
