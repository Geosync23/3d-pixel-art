// Palettes for the prototype vignettes. Each is built from ramps (see README "Art rules") and holds at most 32 colours.
// Scene colours in each vignette are picked from these names, so lit surfaces land on a ramp instead of between two.

// ---- ww2: a muddy field at overcast dawn ----
export const WW2 = {
  // mud and earth, dark to light (8)
  mud: [0x14100c, 0x211a13, 0x32281c, 0x463826, 0x5c4a32, 0x766044, 0x94805e, 0xb5a380],
  // olive and khaki: uniform, grass, hedge, vehicle paint (5)
  olive: [0x1a2014, 0x2a331d, 0x3f4a2a, 0x5a663a, 0x7c8654],
  // cold sky grey: stone, steel, water, sky (7)
  sky: [0x1b2026, 0x2c343c, 0x434e58, 0x62707a, 0x8796a0, 0xb0bcc2, 0xd8dfdf],
  // warm: tracer, fire, muzzle flash (5)
  fire: [0x5a2410, 0xa0401a, 0xe07a26, 0xf8bc4e, 0xfff0b0],
  // skin (2)
  skin: [0xa87858, 0xd0a080],
};

// ---- ww2 looks: the same field in several art directions ----
// Every look has the same ramps with the same number of steps as WW2 above, so scene code written against the ramp names
// (P.mud[4], P.olive[2] ...) works in all of them. A look also carries its light, its grade and which ramp steps the ground uses.
//   tones: [dark, light] ramp picks for mud, grass, crater wall, spoil, water, pit floor, wheel rut, dry grass
//   sun / hemi: light colours and strengths; sunPos: where the one shadow-casting light stands
//   grade: dither, saturation, contrast, lift, normalEdge, depthEdge for the pixel look
const FIRE = [0x5a2410, 0xa0401a, 0xe07a26, 0xf8bc4e, 0xfff0b0];
const SKIN = [0xa87858, 0xd0a080];
const mudTones = (P) => [[P.mud[4], P.mud[5]], [P.olive[3], P.olive[4]], [P.mud[2], P.mud[1]], [P.mud[6], P.mud[7]], [P.sky[4], P.sky[5]], [P.mud[0], P.mud[1]], [P.mud[2], P.mud[3]], [P.olive[4], P.mud[6]]];
const look = (label, ramps, o) => ({ label, ramps, grass: 0.6, bg: ramps.sky[3], ...o, tones: (o.tones || mudTones)(ramps) });
export const WW2_LOOKS = {
  // overcast dawn, mud first: the original
  dawn: look('dawn mud', WW2, {
    sun: [0xfff0d8, 1.9], sunPos: [-20, 14, 6], hemi: [WW2.sky[5], WW2.mud[4], 2.3],
    grade: { dither: 0.02, saturation: 1.05, contrast: 1.1, lift: 0.01 },
  }),
  // high summer in hedgerow country: lush greens, warm low sun, blue shadows. The "cinematic" one.
  bocage: look('summer hedgerow', {
    mud: [0x17110b, 0x2a1e12, 0x40301c, 0x5a4426, 0x775b34, 0x957848, 0xb69a66, 0xd8c08e],
    olive: [0x13240e, 0x234018, 0x3a5c22, 0x5a7e30, 0x88a64a],
    sky: [0x1a2230, 0x2b3a4c, 0x45586c, 0x66809a, 0x90aabe, 0xbdd0dc, 0xe8f0f0],
    fire: FIRE, skin: SKIN,
  }, {
    grass: 0.38, sun: [0xfff2dc, 2.3], sunPos: [-18, 11, 9], hemi: [0xa8c4dc, 0x5a4a2a, 2.0],
    grade: { dither: 0.022, saturation: 1.06, contrast: 1.14, lift: 0.0 },
  }),
  // deep winter: frozen ground under snow, low cold light
  winter: look('winter', {
    mud: [0x121214, 0x1f1e20, 0x302c2c, 0x443e3a, 0x5a524a, 0x746a5e, 0x928878, 0xb4ac9c],
    olive: [0x181d16, 0x283024, 0x3c4636, 0x566250, 0x78846e],
    sky: [0x1c222c, 0x2e3846, 0x48566a, 0x6c7e92, 0x98a8b8, 0xc8d4de, 0xf2f6f8],
    fire: FIRE, skin: SKIN,
  }, {
    grass: 0.3, bgStep: 5,
    tones: (P) => [[P.mud[4], P.mud[5]], [P.sky[5], P.sky[6]], [P.mud[2], P.mud[1]], [P.sky[4], P.mud[6]], [P.sky[3], P.sky[4]], [P.mud[0], P.mud[1]], [P.mud[2], P.mud[3]], [P.sky[6], P.sky[5]]],
    sun: [0xf0f4ff, 1.7], sunPos: [-22, 9, 8], hemi: [0xc8d8ec, 0x6c7e92, 2.4],
    grade: { dither: 0.014, saturation: 1.0, contrast: 1.08, lift: 0.01 },
  }),
  // a hand-drawn tactical map: paper tones, flat bands, heavy ink line, almost no dither
  map: look('drawn map', {
    mud: [0x1c1610, 0x2e2418, 0x463824, 0x625034, 0x806a48, 0xa08a62, 0xc0ac84, 0xdccca8],
    olive: [0x20281a, 0x343e28, 0x4e5a3a, 0x6e7a52, 0x94a076],
    sky: [0x22221e, 0x36362e, 0x505046, 0x706f62, 0x949284, 0xbab8a8, 0xe0dece],
    fire: [0x5a2410, 0x963c1c, 0xc86a2a, 0xe8b058, 0xf8eccc], skin: [0xa07a5c, 0xc8a484],
  }, {
    grass: 0.5, bgStep: 5,
    tones: (P) => [[P.mud[6], P.mud[6]], [P.olive[4], P.olive[4]], [P.mud[4], P.mud[3]], [P.mud[7], P.mud[7]], [P.sky[4], P.sky[4]], [P.mud[2], P.mud[2]], [P.mud[5], P.mud[5]], [P.mud[7], P.mud[7]]],
    sun: [0xfff4e0, 1.5], sunPos: [-14, 20, 10], hemi: [0xe0dece, 0xa08a62, 2.9],
    grade: { dither: 0.0, saturation: 0.92, contrast: 1.06, lift: 0.02, normalEdge: 0.6, depthEdge: 0.9 },
    flatGround: true,
  }),
  // a newsreel frame: one warm-grey ramp, heavy grain
  newsreel: look('newsreel', {
    mud: [0x100f0d, 0x1e1c19, 0x302d28, 0x444039, 0x5a554c, 0x746e62, 0x928b7c, 0xb2aa98],
    olive: [0x171613, 0x282621, 0x3d3a33, 0x57534a, 0x7a7568],
    sky: [0x1a1917, 0x2c2a26, 0x45423c, 0x66625a, 0x8c877c, 0xb8b2a4, 0xe2dccc],
    fire: [0x4a463e, 0x807a6c, 0xb0a998, 0xd8d1c0, 0xf6f0e0], skin: [0x8e887a, 0xb6af9e],
  }, {
    sun: [0xffffff, 2.3], sunPos: [-20, 12, 6], hemi: [0xe2dccc, 0x746e62, 2.9],
    grade: { dither: 0.045, saturation: 1.0, contrast: 1.14, lift: 0.01 },
  }),
  // night: a cold moon, and the only warm things are fire and tracer
  night: look('night', {
    mud: [0x07090e, 0x0e1218, 0x171c24, 0x222a32, 0x303a42, 0x425054, 0x5a6a68, 0x788a80],
    olive: [0x0a100e, 0x121c16, 0x1c2a20, 0x2a3c2c, 0x3e543c],
    sky: [0x05070c, 0x0c1018, 0x161d2a, 0x24304a, 0x3a4c6a, 0x60789a, 0xa0b8d0],
    fire: FIRE, skin: [0x6a5a52, 0x9a8474],
  }, {
    bgStep: 0, fireK: 2.2,
    sun: [0xa8c0f0, 3.0], sunPos: [16, 18, 10], hemi: [0x60789a, 0x222a32, 3.4],
    grade: { dither: 0.03, saturation: 1.1, contrast: 1.14, lift: 0.0 },
  }),
};
for (const L of Object.values(WW2_LOOKS)) if (L.bgStep !== undefined) L.bg = L.ramps.sky[L.bgStep];

// ---- breach: a building at night, lit rooms against dark ones ----
export const BREACH = {
  // cold blue-black: everything unlit or unseen (6)
  dark: [0x05070c, 0x0b1019, 0x131b29, 0x1d293c, 0x2b3b52, 0x3f546e],
  // neutral interior: floors, walls, furniture under lamp light (6)
  room: [0x3a3833, 0x55524a, 0x757063, 0x979080, 0xbab3a0, 0xdcd6c4],
  // warm lamp (4)
  lamp: [0x7a4a1c, 0xc8862c, 0xf2c45a, 0xfff0b4],
  // one small ramp per operator accent (4 x 2)
  cyan: [0x1e7f8c, 0x6fe6e0],
  amber: [0xb06a14, 0xffb43c],
  green: [0x2c7a3a, 0x7fe070],
  violet: [0x6a3ca0, 0xc08cff],
  // threat red (2)
  red: [0x8c1c1c, 0xf04038],
  // skin (2)
  skin: [0xa87858, 0xd0a080],
};

// ---- whiteout: Antarctic station in daylight blizzard. The first bright palette. ----
export const WHITEOUT = {
  // snow, white down to deep blue-grey shadow (9): close steps at the top so lit snow has form without stipple
  snow: [0xffffff, 0xe9f1f7, 0xd2dfeb, 0xb8cadb, 0x9cb2c8, 0x8099b2, 0x66809b, 0x4e6782, 0x3a4f68],
  // structures: cold dark ramp (6)
  dark: [0x0d1117, 0x19202a, 0x27313e, 0x394656, 0x4e5e71, 0x69798c],
  // orange and red: parka, hut trim, drums, flags (5)
  orange: [0x4a1408, 0x8c2a0e, 0xd04a14, 0xf5781e, 0xffb060],
  // warm lamp (4)
  lamp: [0xc88a30, 0xf2c050, 0xffe38e, 0xfff6cc],
  // cold cyan: ice, instrument lights (3)
  cyan: [0x1c6c80, 0x38b0c4, 0x9ce8f0],
  // mast warning light (2)
  red: [0xc81e1e, 0xff5040],
  // skin (2)
  skin: [0xb07a58, 0xd6a07c],
};

/** Flatten a ramp table into the array the pixel look wants. Throws if it would not fit. */
export function flat(ramps) {
  const all = Object.values(ramps).flat();
  if (all.length > 32) throw new Error('palette has ' + all.length + ' colours; the look holds 32');
  return all;
}

// ---- drop: a night parachute drop. Cabin lit red then green, night blues outside, a dark pasture ----
// The cabin's surfaces are plain olive and steel under one coloured lamp, so the red and green ramps are what the lit cabin
// snaps to: they are the "red-lit" and "green-lit" versions of the same materials.
export const DROP = {
  // night sky, steel, water, moonlit edges (7)
  night: [0x05070c, 0x0c1018, 0x161d2a, 0x24304a, 0x3a4c6a, 0x60789a, 0xa0b8d0],
  // olive: uniforms, aircraft paint, grass and hedge at night (5)
  olive: [0x0c120e, 0x17201a, 0x243226, 0x364a34, 0x506848],
  // anything under the red jump lamp (5)
  red: [0x1c0606, 0x3c0c0a, 0x6c1610, 0xa82818, 0xf04a2a],
  // the same things under the green lamp (5)
  green: [0x06180c, 0x0c3016, 0x165424, 0x24883a, 0x4ce070],
  // earth, canvas, webbing, timber (4)
  mud: [0x1a1510, 0x30281c, 0x4c4030, 0x74644a],
  // flak, fire, tracer (3)
  fire: [0xe07a26, 0xf8bc4e, 0xfff0b0],
  // skin at night (2)
  skin: [0x6a5a52, 0x9a8474],
  // silk, a helmet band, spectacles (1)
  pale: [0xd8dcd0],
};
