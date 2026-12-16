// What the level remembers: branch flags, the six numbers the replies move, which reply was chosen where, what has already
// happened (so a trigger or a run plays once), who has joined, and where the player is. Kept in memory and mirrored to
// localStorage (in a try/catch: storage may be missing) so a reload resumes at the entry of the current sandbox.
import { TALLIES } from './script/index.js';

const KEY = 'marvaux.phase2.v1';

export function createState() {
  const fresh = () => ({
    version: 1,
    sandbox: null,
    entry: null,
    // 'lofty' | 'taff' | 'joe': who was found first in the pasture (the drop vignette will set this from the landing)
    firstFound: 'lofty',
    flags: {},
    tally: Object.fromEntries(TALLIES.map((k) => [k, 0])),
    // reply id -> option key, or 'silence'
    replies: {},
    // ids of triggers, hotspots, legs and runs already done: 'pasture:trigger:gap', 'leg:2a', 'run:W2a-L'
    done: [],
    // squad members walking with Reece
    joined: [],
    idleNext: 0,
    // what the aircraft and the descent hand on: { overflown }, { x, z, hard, spotted }; and the hour the regroup has reached
    drop: null,
    landing: null,
    clock: null,
  });
  const state = fresh();
  const doneSet = new Set();
  state.isDone = (id) => doneSet.has(id);
  state.markDone = (id) => {
    if (doneSet.has(id)) return;
    doneSet.add(id);
    state.done.push(id);
  };
  state.unmark = (id) => {
    doneSet.delete(id);
    state.done = state.done.filter((d) => d !== id);
  };
  state.save = () => {
    try {
      const { isDone, markDone, unmark, save, load, reset, ...plain } = state;
      localStorage.setItem(KEY, JSON.stringify(plain));
    } catch (e) {
      // no storage: the level still plays, it just will not resume
    }
  };
  state.load = () => {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (data.version !== 1 || !data.sandbox) return false;
      Object.assign(state, fresh(), data);
      doneSet.clear();
      for (const id of state.done) doneSet.add(id);
      return true;
    } catch (e) {
      return false;
    }
  };
  state.reset = () => {
    Object.assign(state, fresh());
    doneSet.clear();
    try {
      localStorage.removeItem(KEY);
    } catch (e) {
      // nothing to clear
    }
  };
  return state;
}
