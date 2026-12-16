// What the level remembers: branch flags, the six numbers the replies move, which reply was chosen where, what has already
// happened (so a trigger or a run plays once), who has joined, and where the player is. Kept in memory and mirrored to
// localStorage (in a try/catch: storage may be missing) so a reload resumes at the entry of the current sandbox.
import { TALLIES } from './script/index.js';

// v2: the rewritten script. Its line ids reuse the first script's numbers for other lines, so a save from before it
// (which lists what has been said by id) is not resumed.
const KEY = 'marvaux.v2';
// The said-set and the lines owed are also written on their own, the moment a line is shown, so a reload never shows a
// line again. The rest of the state keeps its own rhythm (saved at each load and after each action list): writing it
// mid-fight would save the fight's trigger as done before the fight is won.
const SAID_KEY = 'marvaux.v2.said';

export function createState() {
  const fresh = () => ({
    version: 2,
    sandbox: null,
    entry: null,
    // 'lofty' | 'taff' | 'joe': who was found first in the pasture (the drop vignette will set this from the landing)
    firstFound: 'lofty',
    flags: {},
    tally: Object.fromEntries(TALLIES.map((k) => [k, 0])),
    // reply id -> option key, or 'silence'
    replies: {},
    // ids of triggers, hotspots, legs and runs already done: 'pasture:trigger:gap', 'leg:2a', 'run:W2a-L'; and THE SAID-SET:
    // 'said:<line id>' for every line that has been shown, so nothing is shown twice in a play-through (talk.js); a reply
    // moment that has opened is 'said:reply:R05'
    done: [],
    // `must` lines owed: a run was cut before them, and they go at the front of the next run (talk.js)
    carry: [],
    // squad members walking with Reece
    joined: [],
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
  /** The said-set. A line is noted as it is shown and written at once, so a reload a moment later does not show it again. */
  state.wasSaid = (id) => doneSet.has('said:' + id);
  state.saveSaid = () => {
    try {
      localStorage.setItem(SAID_KEY, JSON.stringify({ said: state.done.filter((d) => d.startsWith('said:')), carry: state.carry }));
    } catch (e) {
      // no storage: nothing to resume
    }
  };
  state.markSaid = (id) => {
    if (doneSet.has('said:' + id)) return;
    state.markDone('said:' + id);
    state.saveSaid();
  };
  state.unmark = (id) => {
    doneSet.delete(id);
    state.done = state.done.filter((d) => d !== id);
  };
  state.save = () => {
    try {
      const { isDone, markDone, unmark, save, load, reset, wasSaid, markSaid, saveSaid, ...plain } = state;
      localStorage.setItem(SAID_KEY, JSON.stringify({ said: state.done.filter((d) => d.startsWith('said:')), carry: state.carry }));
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
      if (data.version !== 2 || !data.sandbox) return false;
      Object.assign(state, fresh(), data);
      doneSet.clear();
      for (const id of state.done) doneSet.add(id);
      // what was said after the last full save is said all the same
      const said = JSON.parse(localStorage.getItem(SAID_KEY) || 'null');
      if (said) {
        for (const id of said.said || []) state.markDone(id);
        state.carry = said.carry || [];
      }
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
      localStorage.removeItem(SAID_KEY);
    } catch (e) {
      // nothing to clear
    }
  };
  return state;
}
