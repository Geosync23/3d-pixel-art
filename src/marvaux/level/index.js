// The level: its sandboxes, by id. One is live at a time; a branch is a sandbox too.
// The rest of the main line (4 the line, 5 outer points, 6 the halt, 7 the train) and branches C, D, E are added here.
import aircraft from '../scenes/aircraft.js';
import descent from '../scenes/descent.js';
import pasture from './pasture.js';
import lane from './lane.js';
import orchard from './orchard.js';
import cottage from './cottage.js';
import line from './line.js';
import points from './points.js';
import flak from './flak.js';
import hut from './hut.js';
import farm from './farm.js';
import halt from './halt.js';
import box from './box.js';

export const SANDBOXES = { aircraft, descent, pasture, lane, orchard, cottage, line, points, flak, hut, farm, halt, box };
export const FIRST = { sandbox: 'aircraft', entry: 'start' };

/** Length of a polyline of [x, z] points. */
export const lengthOf = (points) => {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return d;
};
