// Check the script and the map hang together, without a browser:  node src/marvaux/script/check.mjs
// Prints the line counts, each leg's length against the document's table, and any id that is named but not transcribed.
import { validate } from './index.js';
import { SANDBOXES, lengthOf } from '../level/index.js';

// a free leg has no line on the ground: it is paced by the distance walked, and says how far that is
const len = (leg) => (leg.points ? lengthOf(leg.points) : leg.length ?? 0);
const state = { firstFound: 'lofty', flags: {}, tally: {} };
const levels = Object.values(SANDBOXES).filter((s) => s.prepare).map((s) => s.prepare(state));
const { errors, counts } = validate(levels);
console.log('counts', counts);
for (const lv of levels) for (const leg of lv.legs) console.log(`leg ${leg.id.padEnd(7)} ${len(leg).toFixed(1).padStart(5)} m   table ${leg.table} m   ${(len(leg) / 2.5).toFixed(1)} s at 2.5 m/s   runs ${leg.runs.join(', ')}`);
if (errors.length) {
  console.log('ERRORS\n' + errors.join('\n'));
  process.exit(1);
}
console.log('script and map agree');
