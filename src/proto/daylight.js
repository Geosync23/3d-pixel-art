// DAYLIGHT — a clock for a scene: palette, sun, sky light, background, water and mist all keyed to one number.
//
// The scene's own colours (its albedo) never change. What changes is the light falling on them and the palette the picture
// is snapped to. A keyframe holds a full palette built from ramps (the WWII ramp structure plus a five-step `dawn` ramp for
// the colours of the sky itself), the sun, the hemisphere light, the background and the colour of water and mist. The
// controller blends between neighbouring keyframes, entry by entry, and re-snaps in steps (never smoothly: a few steps a
// second at most), as the art rules ask of anything that fades.
//
//   const day = createDaylight(app, { sun, hemi, water: L.water, glint: L.glint, mist: layMist(app, L) });
//   day.set(0.4);              // 0 = night, 1 = clear early morning (with the SUNRISE keys)
//   day.follow(target);        // each frame: keeps the one shadow-casting light centred on what the camera looks at
//
// day.clock is the current value; day.now holds the blended numbers (sun elevation, colours) if a scene wants them.
import * as THREE from 'three';
import { groundGlow } from './kit.js';

const FIRE = [0x5a2410, 0xa0401a, 0xe07a26, 0xf8bc4e, 0xfff0b0];
const ORDER = ['mud', 'olive', 'sky', 'fire', 'skin', 'dawn'];

/** The ramps of clear early morning: also the albedo a landscape under this clock should be authored in. */
export const MORNING = {
  mud: [0x17110b, 0x2a1e12, 0x40301c, 0x5a4426, 0x775b34, 0x957848, 0xb69a66, 0xd8c08e],
  olive: [0x13240e, 0x234018, 0x3a5c22, 0x5a7e30, 0x88a64a],
  sky: [0x1a2230, 0x2b3a4c, 0x45586c, 0x66809a, 0x90aabe, 0xbdd0dc, 0xe8f0f0],
  fire: FIRE,
  skin: [0xa87858, 0xd0a080],
  dawn: [0x5a4430, 0xa07848, 0xd8a860, 0xf4d48c, 0xfff4cc],
};

// Sunrise in five keys. The `fire` ramp of each key holds the warmest colours the light of that hour can make, so the
// early keys have nothing orange to snap to and the colour arrives with the sun.
// sun: [colour, strength, elevation in degrees, bearing in radians from +x (east) toward +z].
// Before the sun is up the one directional light is the moon, standing in the west.
export const SUNRISE = [
  { at: 0, name: 'night',
    ramps: { mud: [0x07090e, 0x0e1218, 0x171c24, 0x222a32, 0x303a42, 0x425054, 0x5a6a68, 0x788a80], olive: [0x0a100e, 0x121c16, 0x1c2a20, 0x2a3c2c, 0x3e543c], sky: [0x05070c, 0x0c1018, 0x161d2a, 0x24304a, 0x3a4c6a, 0x60789a, 0xa0b8d0], fire: [0x1a1830, 0x2c2848, 0x4a4468, 0x7a7498, 0xb8b4cc], skin: [0x6a5a52, 0x9a8474], dawn: [0x100c24, 0x221840, 0x3a2458, 0x5a3470, 0x8a5088] },
    sun: [0xa8c0f0, 1.9, 52, 2.5], hemi: [0x60789a, 0x222a32, 2.5], bg: 0x05070c, water: 0x24304a, glint: 0x60789a, mist: [0x3a4c6a, 0.3] },
  { at: 0.25, name: 'blue hour',
    ramps: { mud: [0x0c0e16, 0x171a26, 0x242838, 0x343a4c, 0x485062, 0x5e6878, 0x7a8690, 0x9aa6a8], olive: [0x0e1618, 0x182628, 0x24383a, 0x345050, 0x4c6c66], sky: [0x0a0e1a, 0x141c30, 0x22304c, 0x36486e, 0x526a94, 0x7c96bc, 0xb8cce0], fire: [0x2a2440, 0x4a3a60, 0x7a5a80, 0xb088a0, 0xe0c0c8], skin: [0x7a6660, 0xa89084], dawn: [0x1c1438, 0x3a2260, 0x643080, 0x9a4888, 0xc86c90] },
    sun: [0x90a8e8, 1.6, 48, 2.5], hemi: [0x7c96bc, 0x343a4c, 2.9], bg: 0x0a0e1a, water: 0x3a3a70, glint: 0x9a88c0, mist: [0x526a94, 0.42] },
  { at: 0.46, name: 'rose',
    ramps: { mud: [0x12100f, 0x22201e, 0x383430, 0x524a42, 0x706458, 0x908270, 0xb4a48c, 0xd8c8a8], olive: [0x121a16, 0x203028, 0x324a38, 0x4a6646, 0x6c8858], sky: [0x14121e, 0x242436, 0x3a3c52, 0x5c5a70, 0x8c7c88, 0xc8a498, 0xf4d0b0], fire: [0x4a3030, 0x8a5448, 0xd08a60, 0xf4b880, 0xffe4c0], skin: [0x9a7262, 0xc89c84], dawn: [0x4a2a40, 0x8a4a5c, 0xd0786c, 0xf4a070, 0xffd090] },
    sun: [0xffc4a0, 1.5, 6, 0.75], hemi: [0x8a9c9c, 0x3c4440, 2.5], bg: 0x242436, water: 0xe8907c, glint: 0xffd090, mist: [0xf4b890, 0.45] },
  { at: 0.68, name: 'gold',
    ramps: { mud: [0x18110a, 0x2c1e12, 0x44301c, 0x604628, 0x806036, 0xa4804a, 0xc8a468, 0xecd090], olive: [0x16220e, 0x283c18, 0x405824, 0x627a30, 0x94a448], sky: [0x1c1c2c, 0x30324a, 0x4c5470, 0x74809a, 0xa4aebc, 0xd4d4cc, 0xfff0d0], fire: [0x5a3410, 0xa0601a, 0xe0962e, 0xf8c85e, 0xfff0b0], skin: [0xa87858, 0xd8a880], dawn: [0x6a2c34, 0xb04a3c, 0xe87a3c, 0xfcb04c, 0xffe49a] },
    sun: [0xffc060, 2.9, 11, 0.75], hemi: [0xa4aebc, 0x806036, 2.0], bg: 0x30324a, water: 0xf0a84c, glint: 0xfff0d0, mist: [0xffe49a, 0.5] },
  { at: 1, name: 'morning',
    ramps: MORNING,
    sun: [0xfff2dc, 2.4, 30, 0.75], hemi: [0xa8c4dc, 0x5a4a2a, 2.0], bg: 0x2b3a4c, water: 0x90aabe, glint: 0xe8f0f0, mist: [0xe8f0f0, 0.14] },
];

/**
 * A gentler sunrise: the same five keys with the pink taken out of the 'rose' hour. Every colour of that key whose hue
 * lies in the pinks and magentas is turned toward peach and loses some of its saturation, and the water and the mist with
 * it. The owner found the rose key too pink; use these keys for the WWII level.
 */
export const softenRose = (keys) => keys.map((key) => {
  if (key.name !== 'rose') return key;
  const c = new THREE.Color();
  const hsl = {};
  const peach = (hex, strength = 1) => {
    c.setHex(hex).getHSL(hsl);
    // hue runs 0..1: pinks and magentas sit above 0.8 and just above 0 (below about 0.04)
    const pink = hsl.h > 0.8 || hsl.h < 0.045;
    if (pink) {
      const h = hsl.h > 0.5 ? hsl.h - 1 : hsl.h;
      hsl.h = ((h + (0.075 - h) * 0.85 * strength) + 1) % 1;
    }
    if (hsl.h < 0.12 || pink) hsl.s *= 0.72;
    return c.setHSL(hsl.h, hsl.s, hsl.l).getHex();
  };
  const ramps = {};
  for (const name of Object.keys(key.ramps)) ramps[name] = name === 'fire' || name === 'skin' ? key.ramps[name] : key.ramps[name].map((hex) => peach(hex));
  return { ...key, ramps, sun: [peach(key.sun[0]), key.sun[1], key.sun[2], key.sun[3]], water: peach(key.water), glint: peach(key.glint), mist: [peach(key.mist[0]), key.mist[1] * 0.85], bg: peach(key.bg) };
});
export const SUNRISE_PEACH = softenRose(SUNRISE);

/** The 32 colours of a keyframe's ramps, in a fixed order. */
export const flatRamps = (ramps) => ORDER.flatMap((name) => ramps[name]);

/**
 * Mist for a landscape: low pale patches over its water and in its hollows. Returns the meshes; pass them to
 * createDaylight, which colours them and moves them in steps.
 */
export function layMist(app, L, o = {}) {
  const mist = [];
  const add = (x, z, w, d, y) => {
    for (let layer = 0; layer < 2; layer++) {
      const patch = groundGlow(0xffffff, w * (1 + layer * 0.35), d * (1 + layer * 0.35), 0.3, true);
      patch.position.set(x + layer * 1.5, y + 0.5 + layer * 0.5, z - layer);
      patch.userData.home = patch.position.clone();
      patch.userData.phase = mist.length * 1.7;
      patch.renderOrder = 4;
      L.group.add(patch);
      mist.push(patch);
    }
  };
  for (const w of L.wet) {
    if (w.kind === 'pond') add(w.x, w.z, w.rx * 3.2, w.rz * 3.2, w.y);
    else for (let i = 4; i < w.line.length; i += o.every ?? 12) add(w.line[i][0], w.line[i][1], 9, 6, L.heightAt(w.line[i][0], w.line[i][1]) + 0.4);
  }
  for (const [x, z, w, d] of o.extra || []) add(x, z, w, d, L.heightAt(x, z));
  return mist;
}

/**
 * opts: sun (the scene's DirectionalLight), hemi (its HemisphereLight), keys (default SUNRISE), steps (how many distinct
 * states the whole run has, default 72), water / glint / stream (materials to recolour), mist (meshes from layMist), fog (true to
 * keep scene.fog's colour on the background), distance (how far from the target the light stands, default 60).
 */
export function createDaylight(app, opts) {
  const keys = opts.keys || SUNRISE;
  const steps = opts.steps ?? 72;
  const a = new THREE.Color();
  const b = new THREE.Color();
  const mix = (ha, hb, f) => a.setHex(ha).lerp(b.setHex(hb), f).getHex();
  const day = { clock: -1, now: {}, keys };
  const offset = new THREE.Vector3(18, 30, 14);
  let shown = -1;
  /** Set the clock (0..1). Nothing happens unless it has moved on by a whole step. */
  day.set = (clock) => {
    day.clock = THREE.MathUtils.clamp(clock, 0, 1);
    const q = Math.round(day.clock * steps) / steps;
    if (q === shown) return;
    shown = q;
    let i = 0;
    while (i < keys.length - 2 && q > keys[i + 1].at) i++;
    const k0 = keys[i];
    const k1 = keys[i + 1];
    const f = THREE.MathUtils.clamp((q - k0.at) / (k1.at - k0.at), 0, 1);
    // palette: every entry blended between the two keys, then the picture is re-snapped to it
    const p0 = flatRamps(k0.ramps);
    const p1 = flatRamps(k1.ramps);
    app.look.setPalette(p0.map((hex, n) => mix(hex, p1[n], f)));
    // the sun. If the light has to cross the sky between two keys (moon in the west, sun in the east) it is dimmed to
    // nothing in the middle and moved while it is dark, so no shadow is ever seen swinging round.
    const jump = Math.abs(k0.sun[3] - k1.sun[3]) > 1;
    const from = jump ? (f < 0.5 ? k0 : k1) : null;
    const el = THREE.MathUtils.degToRad(from ? from.sun[2] : THREE.MathUtils.lerp(k0.sun[2], k1.sun[2], f));
    const az = from ? from.sun[3] : THREE.MathUtils.lerp(k0.sun[3], k1.sun[3], f);
    const strength = THREE.MathUtils.lerp(k0.sun[1], k1.sun[1], f) * (jump ? Math.max(0.12, Math.abs(1 - 2 * f)) : 1);
    opts.sun.color.setHex(from ? from.sun[0] : mix(k0.sun[0], k1.sun[0], f));
    opts.sun.intensity = strength;
    const dist = opts.distance ?? 60;
    offset.set(Math.cos(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.sin(az) * Math.cos(el) * dist);
    opts.hemi.color.setHex(mix(k0.hemi[0], k1.hemi[0], f));
    opts.hemi.groundColor.setHex(mix(k0.hemi[1], k1.hemi[1], f));
    opts.hemi.intensity = THREE.MathUtils.lerp(k0.hemi[2], k1.hemi[2], f);
    const bg = mix(k0.bg, k1.bg, f);
    app.scene.background.setHex(bg);
    if (app.scene.fog) app.scene.fog.color.setHex(bg);
    if (opts.water) opts.water.color.setHex(mix(k0.water, k1.water, f));
    if (opts.glint) opts.glint.color.setHex(mix(k0.glint, k1.glint, f));
    // a drain takes the sky's colour at half strength: it is narrow water down in a cut
    if (opts.stream) opts.stream.color.setHex(mix(k0.water, k1.water, f)).multiplyScalar(0.5);
    const mistColor = mix(k0.mist[0], k1.mist[0], f);
    const mistOpacity = THREE.MathUtils.lerp(k0.mist[1], k1.mist[1], f);
    for (const m of opts.mist || []) {
      m.material.color.setHex(mistColor);
      m.material.opacity = mistOpacity;
      m.visible = mistOpacity > 0.02;
    }
    day.now = { key: f < 0.5 ? k0.name : k1.name, elevation: el, bearing: az, bg, sunUp: !from || from === k1 ? k1.sun[2] < 40 : false };
  };
  /** Forget what is showing, so the next set() applies everything again (after another phase changed the palette). */
  day.refresh = () => {
    shown = -1;
  };
  /** Keep the shadow-casting light centred on the camera's target, and drift the mist. Call every frame. */
  day.follow = (target, t = 0) => {
    opts.sun.position.copy(target).add(offset);
    opts.sun.target.position.copy(target);
    const tick = Math.floor(t * 2);
    for (const m of opts.mist || []) {
      const home = m.userData.home;
      m.position.set(home.x + Math.sin(tick * 0.11 + m.userData.phase) * 1.6, home.y, home.z + Math.cos(tick * 0.07 + m.userData.phase) * 1.0);
    }
  };
  return day;
}
