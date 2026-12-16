// Sound for the WWII combat prototype: what plays for which game event, and how loud. The engine is audio.js.
//
// Weapons, impacts and handling are SYNTHESISED, in the style of the owner's Dropship game (src/audio.js there): each sound is
// a few short noise bursts through a sweeping filter plus a tone with a falling pitch. The recipes below start as faithful
// copies of Dropship's and are then changed a little per weapon. They pass a lo-fi bus (audio.js makeLofi) whose amount the
// "Guns" corner button sets, so they sound like an old recording and not like a clean synthesiser.
//
// The ambience is a REAL recording (audio/field.mp3, see audio/CREDITS.md): birdsong with artillery on a distant range.
// Nothing with people in it is used: no voices, no recorded footsteps, no handling sounds from films.
// Silent on purpose: footsteps and kit movement (Dropship has no recipe for them, and the recorded ones were removed).
import { createAudio, encodeWav } from './audio.js';
import field from './audio/field.mp3';

export const WW2_SOUNDS = {
  pools: {},
  beds: {
    // calm before contact; pulled down while the fight is on; back, and a little fuller, when it is over
    field: { url: field, fade: 6, offset: 0.2, states: { calm: { gain: 0.8 }, contact: { gain: 0.3, lp: 7000 }, after: { gain: 0.95 }, off: { gain: 0 } } },
  },
  // gain, most voices at once, whether the category goes dull when his head is down, and whether it passes the lo-fi bus
  categories: {
    own: { gain: 1.0, max: 24, muffled: false, lofi: true },
    friendly: { gain: 0.8, max: 4, lofi: true },
    enemy: { gain: 0.9, max: 5, lofi: true },
    mg: { gain: 0.9, max: 8, lofi: true },
    incoming: { gain: 0.9, max: 4, muffled: false, lofi: true },
    impact: { gain: 0.8, max: 6, lofi: true },
    handling: { gain: 0.9, max: 4, muffled: false, lofi: true },
    world: { gain: 0.8, max: 6, lofi: true },
  },
};

// ---------- recipes ----------
// k.noise(dur, filterType, f0, f1, vol, q, delay) and k.tone(dur, wave, f0, f1, vol, delay); p is a random pitch factor.
// DROPSHIP holds the originals, copied line for line, so a recipe here can always be compared with its source.
export const DROPSHIP = {
  shotPlayer: (k, p) => { k.noise(0.16, 'bandpass', 2400 * p, 500, 0.9, 0.7); k.tone(0.11, 'square', 190 * p, 45, 0.5); k.noise(0.05, 'highpass', 5000, 3000, 0.4); },
  shotEnemy: (k, p) => { k.noise(0.2, 'lowpass', 1500 * p, 300, 0.42, 0.6); k.tone(0.1, 'triangle', 130 * p, 40, 0.3); },
  impactMetal: (k) => { k.tone(0.18, 'triangle', 1800 + k.rand() * 1800, 1200 + k.rand() * 1200, 0.16); k.noise(0.05, 'highpass', 4000, 2500, 0.3); },
  impactWood: (k) => { k.noise(0.08, 'bandpass', 900, 300, 0.5, 1.5); },
  impactFlesh: (k) => { k.noise(0.09, 'lowpass', 700, 150, 0.8); k.tone(0.1, 'sine', 150, 60, 0.6); },
  impactOther: (k) => { k.noise(0.09, 'bandpass', 1500, 500, 0.4, 0.8); },
  whiz: (k) => { k.noise(0.18, 'bandpass', 2500 + k.rand() * 1500, 800, 0.18, 6); },
  thud: (k) => { k.tone(0.14, 'sine', 110, 45, 0.7); k.noise(0.1, 'lowpass', 400, 100, 0.5); },
  click: (k) => { k.tone(0.04, 'square', 1200, 900, 0.12); },
  reload: (k) => { k.noise(0.04, 'highpass', 3000, 2000, 0.4); k.tone(0.05, 'square', 300, 200, 0.2, 0.02); k.noise(0.05, 'highpass', 2500, 1500, 0.5, 1, 0.7); k.tone(0.06, 'square', 420, 260, 0.25, 0.72); },
  hurt: (k) => { k.tone(0.2, 'sawtooth', 220, 90, 0.35); k.noise(0.12, 'lowpass', 900, 200, 0.6); },
};

// The weapons of this game. Each is Dropship's shot (a band of noise sweeping down, plus a tone dropping in pitch) rebuilt in
// three parts so it cracks: a SNAP (k.snap: bright noise at full level from the first sample, 12 to 25 ms, kept out of the
// lo-fi bus), a BODY (the sweeping noise and a thump falling from about 180 to 55 Hz), and a short TAIL.
export const WEAPONS = {
  // M1 rifle, .30: a sharp crack with weight behind it
  m1: (k, p) => {
    k.snap(0.02, 2400, 1.0);
    k.noise(0.085, 'bandpass', 2700 * p, 700, 0.85, 0.8);
    k.tone(0.075, 'triangle', 185 * p, 58, 0.8);
    k.tone(0.06, 'sine', 105, 48, 0.35);
    k.noise(0.2, 'lowpass', 1300, 220, 0.14, 0.6, 0.012);
  },
  // Thompson, .45: a lower, drier pop with almost no tail, and the bolt ticking behind each round
  thompson: (k, p) => {
    k.snap(0.012, 1500, 0.8, 0, 5200);
    k.noise(0.04, 'bandpass', 1500 * p, 620, 0.85, 1.2);
    k.tone(0.038, 'square', 250 * p, 115, 0.42);
    k.tone(0.012, 'square', 1400, 950, 0.05, 0.03);
  },
  // BAR, .30: slower and heavier: the same crack as the M1 on more low end, and a longer tail
  bar: (k, p) => {
    k.snap(0.024, 2200, 1.0);
    k.noise(0.11, 'bandpass', 2300 * p, 480, 0.85, 0.7);
    k.tone(0.095, 'triangle', 160 * p, 50, 0.95);
    k.tone(0.085, 'sine', 92, 40, 0.55);
    k.noise(0.28, 'lowpass', 950, 150, 0.2, 0.6, 0.015);
  },
  // the riflemen's bolt-action: a hard crack and a short body; heard from across the field
  bolt: (k, p) => {
    k.snap(0.022, 2600, 1.0);
    k.noise(0.09, 'bandpass', 2500 * p, 600, 0.75, 0.8);
    k.tone(0.075, 'triangle', 165 * p, 55, 0.55);
    k.noise(0.2, 'lowpass', 1100, 200, 0.14, 0.6, 0.012);
  },
  // one round from the machine gun: tight and short, with a mechanical tick
  mg: (k, p) => {
    k.snap(0.012, 2200, 0.8);
    k.noise(0.05, 'bandpass', 2200 * p, 700, 0.7, 1.0);
    k.tone(0.045, 'square', 170 * p, 70, 0.4);
    k.tone(0.014, 'square', 950, 700, 0.05, 0.04);
  },
};
// reloading takes two seconds here, so Dropship's reload is split in two: the clip going in, then the bolt going home
const RELOAD_IN = (k) => { k.noise(0.04, 'highpass', 3000, 2000, 0.4); k.tone(0.05, 'square', 300, 200, 0.2, 0.02); };
const RELOAD_HOME = (k) => { k.noise(0.05, 'highpass', 2500, 1500, 0.5); k.tone(0.06, 'square', 420, 260, 0.25, 0.02); };
// a round into earth: Dropship's default impact with its low thump brought out
const IMPACT_EARTH = (k) => { k.noise(0.09, 'bandpass', 1100, 350, 0.4, 0.8); k.noise(0.1, 'lowpass', 500, 120, 0.4); };

// how each event uses them
const PLAY = {
  // the player's own weapon: never placed (it is at the listener), and its category's cap is high enough never to drop a round
  playerShot: (a, key, p, at) => a.synth(WEAPONS[key] || WEAPONS.m1, { name: key || 'm1', cat: 'own', near: true, x: p && p.x, z: p && p.z, gain: 0.85, life: 0.3, at }),
  squadShot: (a, p, at) => a.synth(WEAPONS.m1, { name: 'm1', cat: 'friendly', x: p.x, z: p.z, gain: 0.8, life: 0.3, at }),
  enemyShot: (a, p, at) => a.synth(WEAPONS.bolt, { name: 'bolt', cat: 'enemy', x: p.x, z: p.z, gain: 1.5, life: 0.3, at }),
  gunRound: (a, p, at) => a.synth(WEAPONS.mg, { name: 'mg', cat: 'mg', x: p.x, z: p.z, gain: 1.5, life: 0.1, at }),
  whiz: (a, pan, at) => a.synth(DROPSHIP.whiz, { name: 'whiz', cat: 'incoming', pan, gain: 1.6, life: 0.25, at }),
  earth: (a, p, at) => a.synth(IMPACT_EARTH, { name: 'earth', cat: 'impact', x: p.x, z: p.z, gain: 0.9, life: 0.15, at }),
  stone: (a, p, at) => a.synth(DROPSHIP.impactOther, { name: 'stone', cat: 'impact', x: p.x, z: p.z, gain: 1.0, life: 0.15, at }),
  hurt: (a, at) => a.synth(DROPSHIP.hurt, { name: 'hurt', cat: 'own', near: true, gain: 0.9, life: 0.3, at }),
  thud: (a, p, gain, at, near) => a.synth(DROPSHIP.thud, { name: 'thud', cat: near ? 'handling' : 'world', near, x: p && p.x, z: p && p.z, gain, life: 0.2, at }),
  reloadIn: (a, at) => a.synth(RELOAD_IN, { name: 'reload-in', cat: 'handling', near: true, gain: 0.9, life: 0.15, at }),
  reloadHome: (a, at) => a.synth(RELOAD_HOME, { name: 'reload-home', cat: 'handling', near: true, gain: 0.9, life: 0.15, at }),
  // the clip leaving the rifle on the eighth round: Dropship's metal impact is the nearest thing it has to a ping
  ping: (a, at) => a.synth(DROPSHIP.impactMetal, { name: 'ping', cat: 'handling', near: true, gain: 0.9, life: 0.25, at }),
};

export const GUN_FEELS = [['lo-fi', 0.5], ['heavy lo-fi', 1], ['clean', 0]];

/**
 * Wire the combat prototype to the engine. `game` gives what the mapping needs to know each frame:
 *   app (for the screen position of a sound), player() -> { x, z }, muffled() -> 0..1.
 * Returns the hooks the game calls: shot, impact, nearMiss, hurt, reloadStart, reloadEnd, clipOut, settle, down,
 * gunSilenced, contact, won, restart, tick(dt), and `audio` (the engine) for the Sound and Guns buttons.
 */
export function createWw2Sound(game) {
  const audio = createAudio({
    seed: 1944,
    lofi: GUN_FEELS[0][1],
    panOf: (x, z) => (game.app.toScreen(x, 1, z).x / innerWidth) * 2 - 1,
  });
  audio.load(WW2_SOUNDS);
  audio.bed('field', 'calm');
  const here = () => game.player();
  const snd = {
    audio,
    /**
     * A round leaves a muzzle: exactly one sound for it, at the round's own time. who: 'player' | 'squad' | 'rifleman' | 'gun';
     * simTime is the simulation time the round was fired at (it can fall between two frames); key is the player's weapon.
     */
    shot(who, from, simTime, key) {
      const at = audio.at(simTime);
      if (who === 'player') PLAY.playerShot(audio, key, from, at);
      else if (who === 'squad') PLAY.squadShot(audio, from, at);
      else if (who === 'gun') PLAY.gunRound(audio, from, at);
      else PLAY.enemyShot(audio, from, at);
    },
    /** A round lands. kind is the ballistics hit kind: 'ground' or 'block' ('char' makes no sound: there is no gore). */
    impact(point, kind) {
      if (kind === 'ground') PLAY.earth(audio, point);
      else if (kind === 'block') PLAY.stone(audio, point);
    },
    /** An enemy round passes close. `from` is where it was fired from: the whiz comes from that side of the screen. */
    nearMiss(from) {
      const p = here();
      const side = from ? Math.sign(game.app.toScreen(from.x, 1, from.z).x - game.app.toScreen(p.x, 1, p.z).x) : 0;
      PLAY.whiz(audio, side * 0.6);
    },
    hurt() {
      PLAY.hurt(audio);
      audio.duck(0.45, 0.25, 0.9);
    },
    reloadStart() {
      PLAY.reloadIn(audio);
    },
    reloadEnd() {
      PLAY.reloadHome(audio);
    },
    /** The eighth round: the clip leaves the rifle. */
    clipOut(simTime) {
      if (audio.ctx) PLAY.ping(audio, (audio.at(simTime) ?? audio.ctx.currentTime) + 0.06);
    },
    /** He stops and takes a knee, or drops into a hole: a soft thud, a little more for the hole. */
    settle(intoHole) {
      PLAY.thud(audio, null, intoHole ? 0.5 : 0.28, undefined, true);
    },
    /** A man goes down. No voice: a thud where he was. */
    down(point) {
      PLAY.thud(audio, point, 1.2);
    },
    /** The gun stops for good. The sudden quiet is the sound. */
    gunSilenced() {
      audio.duck(0.2, 0.7, 1.8);
    },
    contact() {
      audio.bed('field', 'contact', 1.2);
    },
    won() {
      audio.bed('field', 'after', 4);
    },
    restart() {
      audio.bed('field', 'calm', 2);
    },
    /** Once a frame: the listener and the muffle. (No footsteps: see the top of the file.) */
    tick(dt, simNow) {
      audio.clock(simNow);
      const p = here();
      audio.listener(p.x, p.z);
      if (audio.running) audio.muffle(game.muffled());
    },
  };
  return snd;
}

async function render(seconds, sampleRate, lofi, script) {
  const ctx = new OfflineAudioContext(2, seconds * sampleRate, sampleRate);
  const audio = createAudio({ context: ctx, seed: 1944, lofi, panOf: (x) => x / 20 });
  audio.trace = [];
  await audio.load(WW2_SOUNDS);
  audio.listener(0, 0);
  script(audio);
  const rendered = await ctx.startRendering();
  const channels = [rendered.getChannelData(0), rendered.getChannelData(1)];
  let peak = 0;
  for (const c of channels) for (let i = 0; i < c.length; i++) if (Math.abs(c[i]) > peak) peak = Math.abs(c[i]);
  return { wav: encodeWav(channels, sampleRate), peak, trace: audio.trace, failed: audio.failed, dropped: audio.dropped };
}

/**
 * Debug: render a scripted 20-second fight through an OfflineAudioContext and return it as a WAV (Uint8Array) with its peak.
 * Nobody can hear the page in a headless run, so this is how levels are measured and how a person can listen afterwards.
 * `weapon` is the player's weapon (an entry of PLAYER_WEAPONS): he empties a magazine at its rate of fire.
 */
export function renderWw2Demo(seconds = 20, sampleRate = 44100, lofi = 0.5, weapon = { key: 'm1', rpm: 165, mag: 8, ping: true }) {
  return render(seconds, sampleRate, lofi, (audio) => {
    audio.bed('field', 'calm', 0.01, 0);
    // 0-3 s: the field. 3 s: contact.
    audio.bed('field', 'contact', 1.2, 3);
    // the player empties a magazine at the weapon's rate; the ping if it has one; the reload
    const every = 60 / weapon.rpm;
    const n = Math.min(weapon.mag, Math.floor(2.6 / every) + 1);
    for (let i = 0; i < n; i++) PLAY.playerShot(audio, weapon.key, null, 3 + i * every);
    if (weapon.ping) PLAY.ping(audio, 3 + (n - 1) * every + 0.06);
    PLAY.reloadIn(audio, 5.9);
    PLAY.reloadHome(audio, 7.7);
    // riflemen answer from 18 to 30 m, with rounds into the earth and the wall, and whizzes past his head
    const shots = [[4.1, 18, -4], [4.9, 24, 3], [6.2, 20, -6], [6.9, 28, 2], [8.4, 19, 5], [9.0, 25, -3]];
    shots.forEach(([t, x, z], i) => {
      PLAY.enemyShot(audio, { x, z }, t);
      if (i % 2) PLAY.stone(audio, { x: 1.5, z: 1 }, t + 0.12);
      else PLAY.earth(audio, { x: 1.5, z: 1 }, t + 0.12);
      if (x > 20) PLAY.whiz(audio, 0.6, t + 0.1);
    });
    // squadmates cover him, 0.85 s apart
    for (let i = 0; i < 5; i++) PLAY.squadShot(audio, { x: -3, z: 2 }, 5.2 + i * 0.85);
    // 10-12 s: the machine gun sweeps at 500 rounds a minute, he is in its lane and goes to ground (muffled)
    for (let i = 0; i < 17; i++) PLAY.gunRound(audio, { x: 26, z: -6 }, 10 + i * 0.12);
    for (let i = 0; i < 5; i++) PLAY.whiz(audio, i % 2 ? 0.6 : -0.6, 10.2 + i * 0.4);
    for (let i = 0; i < 6; i++) PLAY.earth(audio, { x: 2 + i * 0.4, z: -1 }, 10.3 + i * 0.3);
    audio.muffle(0.8, 10.6);
    audio.muffle(0, 12.6);
    // he is hit once
    PLAY.hurt(audio, 11.4);
    audio.duck(0.45, 0.25, 0.9, 11.4);
    // 13-16 s: he runs for the flank (silent: no footsteps) and drops into a hole
    PLAY.thud(audio, null, 0.5, 15.8, true);
    // 16-17 s: a short burst; the gunner goes down; the gun stops; the quiet
    for (let i = 0; i < (weapon.mode === 'auto' ? 5 : 2); i++) PLAY.playerShot(audio, weapon.key, null, 16.4 + i * every);
    PLAY.thud(audio, { x: 6, z: -2 }, 1.2, 16.95);
    audio.duck(0.2, 0.7, 1.8, 17);
    audio.bed('field', 'after', 4, 17.6);
  });
}

/**
 * Debug: each player weapon held for three seconds (or until its magazine is empty) at its rate of fire, four seconds apart,
 * then one bolt-action shot at 25 m and a machine-gun burst at 30 m. No ambience. For judging the weapons and the lo-fi amount.
 * `weapons` is PLAYER_WEAPONS. Returns the times each part starts in `marks`.
 */
export async function renderWw2Weapons(lofi = 0.5, weapons = [], sampleRate = 44100) {
  const marks = {};
  const r = await render(4 * weapons.length + 4, sampleRate, lofi, (audio) => {
    weapons.forEach((w, i) => {
      const t0 = 0.5 + i * 4;
      const every = 60 / w.rpm;
      const n = Math.min(w.mag, Math.floor(3 / every) + 1);
      marks[w.key] = { start: t0, every, rounds: n };
      for (let j = 0; j < n; j++) PLAY.playerShot(audio, w.key, null, t0 + j * every);
      if (w.ping) PLAY.ping(audio, t0 + (n - 1) * every + 0.06);
    });
    const t1 = 0.5 + weapons.length * 4;
    marks.bolt = { start: t1 };
    PLAY.enemyShot(audio, { x: 24, z: -3 }, t1);
    marks.mg = { start: t1 + 1.2, every: 0.12, rounds: 12 };
    for (let i = 0; i < 12; i++) PLAY.gunRound(audio, { x: 28, z: -6 }, t1 + 1.2 + i * 0.12);
  });
  r.marks = marks;
  return r;
}

/** Debug: one round of one recipe, alone, at the listener: for measuring its attack, crest factor and brightness. */
export function renderWw2Single(key, lofi = 0.5, sampleRate = 44100) {
  return render(1, sampleRate, lofi, (audio) => { PLAY.playerShot(audio, key, null, 0.1); });
}
