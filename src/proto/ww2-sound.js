// Sound for the WWII combat prototype: which recording plays for which game event, and how loud.
// The engine is audio.js; the recordings and their sources are in audio/ (see audio/CREDITS.md). No sound is synthesised.
//
// What is a recording of what:
//   rifle1-8   single rifle shots, outdoors (a 1966 US Army film; an M16, played lower to stand in for a .30 rifle)
//   burst1-4   three- and four-round automatic bursts from the same film: the machine gun
//   click1-4   small metallic clicks of a rifle being handled (a 1968 US Army film): reload and kit sounds
//   step1-10   single footsteps from a walk on a heath path: movement
//   field      birdsong in a forest with artillery on a distant range: the bed
// What is derived, by cutting and filtering those at play time: the crack of a near miss (the first instant of a shot,
// top end only), the thud of a round into earth (a shot's low end, slowed), the knock of being hit.
// What is silent because no free recording was found: the en-bloc clip's ping, ricochets, rounds on metal.
import { createAudio, encodeWav } from './audio.js';
import field from './audio/field.mp3';
import rifle1 from './audio/rifle1.mp3';
import rifle2 from './audio/rifle2.mp3';
import rifle3 from './audio/rifle3.mp3';
import rifle4 from './audio/rifle4.mp3';
import rifle5 from './audio/rifle5.mp3';
import rifle6 from './audio/rifle6.mp3';
import rifle7 from './audio/rifle7.mp3';
import rifle8 from './audio/rifle8.mp3';
import burst1 from './audio/burst1.mp3';
import burst2 from './audio/burst2.mp3';
import burst3 from './audio/burst3.mp3';
import burst4 from './audio/burst4.mp3';
import click1 from './audio/click1.mp3';
import click2 from './audio/click2.mp3';
import click3 from './audio/click3.mp3';
import click4 from './audio/click4.mp3';
import step1 from './audio/step1.mp3';
import step2 from './audio/step2.mp3';
import step3 from './audio/step3.mp3';
import step4 from './audio/step4.mp3';
import step5 from './audio/step5.mp3';
import step6 from './audio/step6.mp3';
import step7 from './audio/step7.mp3';
import step8 from './audio/step8.mp3';
import step9 from './audio/step9.mp3';
import step10 from './audio/step10.mp3';

export const WW2_SOUNDS = {
  pools: {
    rifle: [rifle1, rifle2, rifle3, rifle4, rifle5, rifle6, rifle7, rifle8],
    burst: [burst1, burst2, burst3, burst4],
    click: [click1, click2, click3, click4],
    step: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10],
  },
  beds: {
    // calm before contact; pulled down while the fight is on; back, and a little fuller, when it is over
    field: { url: field, fade: 6, offset: 0.2, states: { calm: { gain: 0.5 }, contact: { gain: 0.2, lp: 6000 }, after: { gain: 0.62 }, off: { gain: 0 } } },
  },
  // gain, most voices at once, and whether the category goes dull when his head is down
  categories: {
    own: { gain: 1.0, max: 4, muffled: false },
    friendly: { gain: 0.8, max: 4 },
    enemy: { gain: 0.9, max: 5 },
    mg: { gain: 0.95, max: 3 },
    incoming: { gain: 0.9, max: 4, muffled: false },
    impact: { gain: 0.8, max: 6 },
    move: { gain: 0.7, max: 4, muffled: false },
    world: { gain: 0.8, max: 6 },
  },
};

// how each event uses the pools. Rates below 1 play a recording lower and longer: the M16 shots are dropped toward a .30 rifle.
const PLAY = {
  playerShot: (a, p) => a.play('rifle', { cat: 'own', near: true, x: p.x, z: p.z, gain: 1.0, rate: 0.8, vary: 0.03 }),
  squadShot: (a, p) => a.play('rifle', { cat: 'friendly', x: p.x, z: p.z, gain: 0.85, rate: 0.84, vary: 0.05 }),
  // the riflemen's bolt-action: lower and slower again, so the two sides can be told apart by ear
  enemyShot: (a, p) => a.play('rifle', { cat: 'enemy', x: p.x, z: p.z, gain: 1.25, rate: 0.68, vary: 0.04 }),
  // one burst recording covers about four of the gun's rounds
  gunBurst: (a, p) => a.play('burst', { cat: 'mg', x: p.x, z: p.z, gain: 1.7, rate: 0.86, vary: 0.03 }),
  // a near miss: only the first instant of a shot, top end only, on the side it passed
  crack: (a, p, pan) => a.play('rifle', { cat: 'incoming', pan, gain: 0.55, rate: 1.7, vary: 0.1, hp: 1800, dur: 0.07 }),
  dirt: (a, p) => a.play('rifle', { cat: 'impact', x: p.x, z: p.z, gain: 0.5, rate: 0.5, vary: 0.12, lp: 520, dur: 0.14 }),
  stone: (a, p) => {
    a.play('click', { cat: 'impact', x: p.x, z: p.z, gain: 0.9, rate: 0.7, vary: 0.15 });
    a.play('rifle', { cat: 'impact', x: p.x, z: p.z, gain: 0.22, rate: 1.4, vary: 0.1, hp: 1200, dur: 0.05 });
  },
  hurt: (a) => a.play('rifle', { cat: 'own', near: true, gain: 0.9, rate: 0.45, vary: 0.05, lp: 320, dur: 0.28 }),
  click: (a, rate, gain = 0.9, at) => a.play('click', { cat: 'own', near: true, gain, rate, vary: 0.06, at }),
  step: (a, p, gain = 0.4, rate = 1) => a.play('step', { cat: 'move', near: true, x: p.x, z: p.z, gain, rate, vary: 0.07 }),
  bodyDown: (a, p) => {
    a.play('step', { cat: 'world', x: p.x, z: p.z, gain: 0.8, rate: 0.55, vary: 0.05 });
    a.play('click', { cat: 'world', x: p.x, z: p.z, gain: 0.5, rate: 0.6, vary: 0.1 });
  },
};

/**
 * Wire the combat prototype to the engine. `game` gives what the mapping needs to know each frame:
 *   app (for the screen position of a sound), player() -> { x, z }, muffled() -> 0..1.
 * Returns the hooks the game calls: shot, impact, nearMiss, hurt, reloadStart, reloadEnd, clipOut, settle, down,
 * gunSilenced, contact, won, restart, tick(dt), and `audio` (the engine) for the Sound button.
 */
export function createWw2Sound(game) {
  const audio = createAudio({
    seed: 1944,
    panOf: (x, z) => (game.app.toScreen(x, 1, z).x / innerWidth) * 2 - 1,
  });
  audio.load(WW2_SOUNDS);
  audio.bed('field', 'calm');
  let gunRounds = 0;
  let gunQuiet = 0;
  let walked = 0;
  let last = null;
  const here = () => game.player();
  const snd = {
    audio,
    /** A round leaves a muzzle. who: 'player' | 'squad' | 'rifleman' | 'gun'. */
    shot(who, from) {
      if (who === 'player') PLAY.playerShot(audio, from);
      else if (who === 'squad') PLAY.squadShot(audio, from);
      else if (who === 'gun') {
        // the gun fires a round every 0.09 s; one recording of a burst stands for four of them
        if (gunQuiet > 0.25) gunRounds = 0;
        if (gunRounds % 4 === 0) PLAY.gunBurst(audio, from);
        gunRounds++;
        gunQuiet = 0;
      } else PLAY.enemyShot(audio, from);
    },
    /** A round lands. kind is the ballistics hit kind: 'ground' or 'block' ('char' makes no sound: there is no gore). */
    impact(point, kind) {
      if (kind === 'ground') PLAY.dirt(audio, point);
      else if (kind === 'block') PLAY.stone(audio, point);
    },
    /** An enemy round passes close. `from` is where it was fired from: the crack comes from that side of the screen. */
    nearMiss(from) {
      const p = here();
      const side = from ? Math.sign(game.app.toScreen(from.x, 1, from.z).x - game.app.toScreen(p.x, 1, p.z).x) : 0;
      PLAY.crack(audio, p, side * 0.6);
    },
    hurt() {
      PLAY.hurt(audio);
      audio.duck(0.45, 0.25, 0.9);
    },
    reloadStart() {
      PLAY.click(audio, 0.9);
      if (audio.ctx) PLAY.click(audio, 1.15, 0.7, audio.ctx.currentTime + 0.35);
    },
    reloadEnd() {
      PLAY.click(audio, 0.72, 1.0);
      if (audio.ctx) PLAY.click(audio, 1.0, 0.8, audio.ctx.currentTime + 0.12);
    },
    /** The eighth round: the clip leaves the rifle. Silent: no free recording of the ping was found. */
    clipOut() {},
    /** He stops and takes a knee, or drops into a hole. */
    settle(intoHole) {
      const p = here();
      PLAY.step(audio, p, 0.6, 0.72);
      if (intoHole) PLAY.step(audio, p, 0.7, 0.55);
      PLAY.click(audio, 1.3, 0.35);
    },
    /** A man goes down. No voice: the sound is his kit meeting the ground. */
    down(point) {
      PLAY.bodyDown(audio, point);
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
    /** Once a frame: the listener, the muffle, footsteps by distance covered. */
    tick(dt) {
      const p = here();
      audio.listener(p.x, p.z);
      gunQuiet += dt;
      if (audio.running) audio.muffle(game.muffled());
      if (last) {
        const d = Math.hypot(p.x - last.x, p.z - last.z);
        // a restart or being put back moves him a long way in one frame: that is not walking
        if (d < 1) walked += d;
        if (walked > 0.85) {
          walked = 0;
          PLAY.step(audio, p);
        }
      }
      last = { x: p.x, z: p.z };
    },
  };
  return snd;
}

/**
 * Debug: render a scripted 20-second fight through an OfflineAudioContext and return it as a WAV (Uint8Array) with its peak.
 * Nobody can hear the page in a headless run, so this is how levels are measured and how a person can listen afterwards.
 */
export async function renderWw2Demo(seconds = 20, sampleRate = 44100) {
  const ctx = new OfflineAudioContext(2, seconds * sampleRate, sampleRate);
  const audio = createAudio({ context: ctx, seed: 1944, panOf: (x) => x / 20 });
  audio.trace = [];
  await audio.load(WW2_SOUNDS);
  audio.listener(0, 0);
  audio.bed('field', 'calm', 0.01, 0);
  const at = (t, f) => f(t);
  // 0-3 s: the field. 3 s: contact.
  audio.bed('field', 'contact', 1.2, 3);
  // the player empties a clip, about three rounds a second, then reloads
  for (let i = 0; i < 8; i++) at(3 + i * 0.33, (t) => audio.play('rifle', { cat: 'own', near: true, gain: 1.0, rate: 0.8, vary: 0.03, at: t }));
  at(5.75, (t) => audio.play('click', { cat: 'own', near: true, gain: 0.9, rate: 0.9, at: t }));
  at(6.1, (t) => audio.play('click', { cat: 'own', near: true, gain: 0.7, rate: 1.15, at: t }));
  at(7.7, (t) => audio.play('click', { cat: 'own', near: true, gain: 1.0, rate: 0.72, at: t }));
  // riflemen answer from 18 to 30 m, with rounds into the earth and cracks past his head
  for (const [t, x, z] of [[4.1, 18, -4], [4.9, 24, 3], [6.2, 20, -6], [6.9, 28, 2], [8.4, 19, 5], [9.0, 25, -3]]) {
    audio.play('rifle', { cat: 'enemy', x, z, gain: 1.25, rate: 0.68, at: t });
    audio.play('rifle', { cat: 'impact', x: 1.5, z: 1, gain: 0.5, rate: 0.5, lp: 520, dur: 0.14, at: t + 0.12 });
    if (x > 20) audio.play('rifle', { cat: 'incoming', pan: 0.6, gain: 0.55, rate: 1.7, hp: 1800, dur: 0.07, at: t + 0.1 });
  }
  // squadmates cover him
  for (const [t, x, z] of [[5.2, -3, 2], [5.9, -4, -2], [7.3, -3, 2], [8.1, -4, -2], [9.6, -3, 2]]) audio.play('rifle', { cat: 'friendly', x, z, gain: 0.85, rate: 0.84, at: t });
  // 10-12 s: the machine gun sweeps, he is in its lane and goes to ground (muffled)
  for (let i = 0; i < 6; i++) audio.play('burst', { cat: 'mg', x: 26, z: -6, gain: 1.7, rate: 0.86, at: 10 + i * 0.36 });
  for (let i = 0; i < 5; i++) audio.play('rifle', { cat: 'incoming', pan: i % 2 ? 0.6 : -0.6, gain: 0.55, rate: 1.7, hp: 1800, dur: 0.07, at: 10.2 + i * 0.4 });
  audio.muffle(0.8, 10.6);
  audio.muffle(0, 12.6);
  // he is hit once
  audio.play('rifle', { cat: 'own', near: true, gain: 0.9, rate: 0.45, lp: 320, dur: 0.28, at: 11.4 });
  audio.duck(0.45, 0.25, 0.9, 11.4);
  // 13-16 s: he runs for the flank and drops into a hole
  for (let i = 0; i < 9; i++) audio.play('step', { cat: 'move', near: true, gain: 0.4, at: 13 + i * 0.3 });
  audio.play('step', { cat: 'move', near: true, gain: 0.6, rate: 0.72, at: 15.8 });
  audio.play('step', { cat: 'move', near: true, gain: 0.7, rate: 0.55, at: 15.85 });
  // 16-17 s: two aimed rounds; the gun stops; the quiet
  for (const t of [16.4, 16.75]) audio.play('rifle', { cat: 'own', near: true, gain: 1.0, rate: 0.8, at: t });
  audio.play('step', { cat: 'world', x: 6, z: -2, gain: 0.8, rate: 0.55, at: 16.95 });
  audio.duck(0.2, 0.7, 1.8, 17);
  audio.bed('field', 'after', 4, 17.6);
  const rendered = await ctx.startRendering();
  const channels = [rendered.getChannelData(0), rendered.getChannelData(1)];
  let peak = 0;
  for (const c of channels) for (let i = 0; i < c.length; i += 1) if (Math.abs(c[i]) > peak) peak = Math.abs(c[i]);
  return { wav: encodeWav(channels, sampleRate), peak, trace: audio.trace, peakVoices: audio.peakVoices, failed: audio.failed, dropped: audio.dropped };
}
