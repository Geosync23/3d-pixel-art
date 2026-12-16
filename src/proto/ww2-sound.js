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
    own: { gain: 1.0, max: 4, muffled: false, lofi: true },
    friendly: { gain: 0.8, max: 4, lofi: true },
    enemy: { gain: 0.9, max: 5, lofi: true },
    mg: { gain: 0.9, max: 6, lofi: true },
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

// The weapons of this game, each a small change to a Dropship shot.
export const WEAPONS = {
  // the player's semi-automatic rifle: Dropship's player shot, heavier (everything a little lower) with a longer tail
  rifle: (k, p) => {
    k.noise(0.2, 'bandpass', 2100 * p, 380, 0.9, 0.7);
    k.tone(0.14, 'square', 165 * p, 40, 0.55);
    k.noise(0.05, 'highpass', 5000, 3000, 0.4);
    k.noise(0.3, 'lowpass', 900, 160, 0.2, 0.6, 0.02);
  },
  // the riflemen's bolt-action: Dropship's enemy shot with a sharper crack on the front, and a little lower and longer
  bolt: (k, p) => {
    k.noise(0.22, 'lowpass', 1700 * p, 260, 0.5, 0.6);
    k.tone(0.12, 'triangle', 120 * p, 36, 0.34);
    k.noise(0.035, 'highpass', 6000, 3500, 0.45);
  },
  // one round from the machine gun: the player shot made tight and short, with a small mechanical tick after it
  mg: (k, p) => {
    k.noise(0.07, 'bandpass', 1900 * p, 600, 0.62, 1.1);
    k.tone(0.05, 'square', 150 * p, 60, 0.36);
    k.noise(0.02, 'highpass', 4500, 3000, 0.25);
    k.tone(0.02, 'square', 900, 700, 0.05, 0.045);
  },
};
// reloading takes two seconds here, so Dropship's reload is split in two: the clip going in, then the bolt going home
const RELOAD_IN = (k) => { k.noise(0.04, 'highpass', 3000, 2000, 0.4); k.tone(0.05, 'square', 300, 200, 0.2, 0.02); };
const RELOAD_HOME = (k) => { k.noise(0.05, 'highpass', 2500, 1500, 0.5); k.tone(0.06, 'square', 420, 260, 0.25, 0.02); };
// a round into earth: Dropship's default impact with its low thump brought out
const IMPACT_EARTH = (k) => { k.noise(0.09, 'bandpass', 1100, 350, 0.4, 0.8); k.noise(0.1, 'lowpass', 500, 120, 0.4); };

// how each event uses them
const PLAY = {
  playerShot: (a, p, at) => a.synth(WEAPONS.rifle, { name: 'rifle', cat: 'own', near: true, x: p && p.x, z: p && p.z, gain: 0.9, life: 0.4, at }),
  squadShot: (a, p, at) => a.synth(WEAPONS.rifle, { name: 'rifle', cat: 'friendly', x: p.x, z: p.z, gain: 0.8, life: 0.4, at }),
  enemyShot: (a, p, at) => a.synth(WEAPONS.bolt, { name: 'bolt', cat: 'enemy', x: p.x, z: p.z, gain: 1.5, life: 0.4, at }),
  gunRound: (a, p, at) => a.synth(WEAPONS.mg, { name: 'mg', cat: 'mg', x: p.x, z: p.z, gain: 1.5, life: 0.12, at }),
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
    /** A round leaves a muzzle. who: 'player' | 'squad' | 'rifleman' | 'gun'. */
    shot(who, from) {
      if (who === 'player') PLAY.playerShot(audio, from);
      else if (who === 'squad') PLAY.squadShot(audio, from);
      else if (who === 'gun') PLAY.gunRound(audio, from);
      else PLAY.enemyShot(audio, from);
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
    clipOut() {
      if (audio.ctx) PLAY.ping(audio, audio.ctx.currentTime + 0.06);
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
    tick() {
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
 */
export function renderWw2Demo(seconds = 20, sampleRate = 44100, lofi = 0.5) {
  return render(seconds, sampleRate, lofi, (audio) => {
    audio.bed('field', 'calm', 0.01, 0);
    // 0-3 s: the field. 3 s: contact.
    audio.bed('field', 'contact', 1.2, 3);
    // the player empties a clip, about three rounds a second; the ping; the reload
    for (let i = 0; i < 8; i++) PLAY.playerShot(audio, null, 3 + i * 0.33);
    PLAY.ping(audio, 3 + 7 * 0.33 + 0.06);
    PLAY.reloadIn(audio, 5.75);
    PLAY.reloadHome(audio, 7.7);
    // riflemen answer from 18 to 30 m, with rounds into the earth and the wall, and whizzes past his head
    const shots = [[4.1, 18, -4], [4.9, 24, 3], [6.2, 20, -6], [6.9, 28, 2], [8.4, 19, 5], [9.0, 25, -3]];
    shots.forEach(([t, x, z], i) => {
      PLAY.enemyShot(audio, { x, z }, t);
      if (i % 2) PLAY.stone(audio, { x: 1.5, z: 1 }, t + 0.12);
      else PLAY.earth(audio, { x: 1.5, z: 1 }, t + 0.12);
      if (x > 20) PLAY.whiz(audio, 0.6, t + 0.1);
    });
    // squadmates cover him
    for (const [t, x, z] of [[5.2, -3, 2], [5.9, -4, -2], [7.3, -3, 2], [8.1, -4, -2], [9.6, -3, 2]]) PLAY.squadShot(audio, { x, z }, t);
    // 10-12 s: the machine gun sweeps (a round every 0.09 s), he is in its lane and goes to ground (muffled)
    for (let i = 0; i < 22; i++) PLAY.gunRound(audio, { x: 26, z: -6 }, 10 + i * 0.09);
    for (let i = 0; i < 5; i++) PLAY.whiz(audio, i % 2 ? 0.6 : -0.6, 10.2 + i * 0.4);
    for (let i = 0; i < 6; i++) PLAY.earth(audio, { x: 2 + i * 0.4, z: -1 }, 10.3 + i * 0.3);
    audio.muffle(0.8, 10.6);
    audio.muffle(0, 12.6);
    // he is hit once
    PLAY.hurt(audio, 11.4);
    audio.duck(0.45, 0.25, 0.9, 11.4);
    // 13-16 s: he runs for the flank (silent: no footsteps) and drops into a hole
    PLAY.thud(audio, null, 0.5, 15.8, true);
    // 16-17 s: two aimed rounds; the gunner goes down; the gun stops; the quiet
    for (const t of [16.4, 16.75]) PLAY.playerShot(audio, null, t);
    PLAY.thud(audio, { x: 6, z: -2 }, 1.2, 16.95);
    audio.duck(0.2, 0.7, 1.8, 17);
    audio.bed('field', 'after', 4, 17.6);
  });
}

/**
 * Debug: one shot of each weapon a second apart (the rifle, a squadmate's at 5 m, a bolt-action at 25 m, eight machine-gun
 * rounds at 30 m), then a whiz, both impacts, the ping, the reload, the thud and the hit. No ambience. For comparing lo-fi
 * amounts by ear.
 */
export function renderWw2Weapons(lofi = 0.5, sampleRate = 44100) {
  return render(12, sampleRate, lofi, (audio) => {
    PLAY.playerShot(audio, null, 0.5);
    PLAY.squadShot(audio, { x: -4, z: 3 }, 1.5);
    PLAY.enemyShot(audio, { x: 24, z: -3 }, 2.5);
    for (let i = 0; i < 8; i++) PLAY.gunRound(audio, { x: 28, z: -6 }, 3.5 + i * 0.09);
    PLAY.whiz(audio, 0.6, 5);
    PLAY.earth(audio, { x: 2, z: 1 }, 6);
    PLAY.stone(audio, { x: 2, z: 1 }, 6.6);
    PLAY.ping(audio, 7.4);
    PLAY.reloadIn(audio, 8.2);
    PLAY.reloadHome(audio, 8.9);
    PLAY.thud(audio, { x: 6, z: -2 }, 1.2, 9.8);
    PLAY.hurt(audio, 10.6);
  });
}
