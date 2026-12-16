// Where things are. One file, so the world builders, the collision and the story all agree on the same numbers.
// The street runs along x. Interiors that are cut to (room 9, the records office) live far away on +z, out of sight of the street.

// The corner diner: a single-storey pavilion on the corner of Larkin Row and Larkin Passage. Local x is measured from its centre,
// local z from its shopfront (negative going in), exactly like a shop bay.
export const DINER = { x: 67, z: -7.5, w: 11, depth: 5.2, floor: 0.33 };
export const dinerAt = (lx, lz) => [DINER.x + lx, DINER.z + lz];

// Larkin Passage: the paved lane that runs away from the camera between the row houses and the diner, and the back lane it meets.
// (walkZ0: how deep she may go. Beyond it the elevated railway cuts across the camera's view of her.)
export const LANE = { x0: 49.5, x1: 60.5, z0: -24, z1: -3.6, walkZ0: -17.6 };

// Street doors
export const HOTEL_DOOR = { x: -11.75, z: -7.5 };
export const RECORDS_DOOR = { x: 37, z: -7.6 };

// Room 9 of the hotel. A box 9 wide and 7 deep; the window is in the back wall, the HOTEL sign hangs outside it.
export const ROOM9 = { x: 0, y: 0, z: 400, x0: -4.5, x1: 4.5, z0: -3.5, z1: 3.5, h: 3.4, win: { x0: -0.5, x1: 2.9, y0: 0.9, y1: 3.0 } };

// The records sub-office: a street door, one flight of stairs, and the office on the floor above.
// STAIR: the flight rises along +x from x0 to x1, between z0 and z1. UP is the height of the office floor.
export const RECORDS = { x: 60, y: 0, z: 400, UP: 3.2, STAIR: { x0: -8.6, x1: -4.6, z0: -1.2, z1: 0.4 }, x0: -10.3, x1: 6.8, z0: -3.5, z1: 3.0, win: { x0: 0, x1: 4, y0: 0.9, y1: 2.9 } };

// local -> world helpers for the two cut-to interiors
export const r9 = (x, z) => [ROOM9.x + x, ROOM9.z + z];
export const rec = (x, z) => [RECORDS.x + x, RECORDS.z + z];
