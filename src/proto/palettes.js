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
