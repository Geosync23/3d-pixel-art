// MARVAUX HALT — the script, gathered, with lookups and a validator.
import { LINES, BLOCKS } from './lines.js';
import { RUNS, SECOND_PASS, PICKUPS, IDLES } from './runs.js';
import { REPLIES, NOTICES, VARIANTS, TALLIES } from './replies.js';
import { LULLS, BARKS, BARK_VARIANTS } from './more.js';
import { THREADS } from './threads.js';

export { LULLS, BARKS, BARK_VARIANTS };
export { THREADS } from './threads.js';
export { LINES, BLOCKS, RUNS, SECOND_PASS, PICKUPS, IDLES, REPLIES, NOTICES, VARIANTS, TALLIES };

/** Every speaker the script knows, with the name shown on his bubble. */
export const SPEAKERS = {
  reece: 'Reece', pryce: 'Pryce', lofty: 'Lofty', joe: 'Joe', taff: 'Taff', aubert: 'Mme Aubert', boy: 'The boy', caption: '',
};

const byId = (list) => Object.fromEntries(list.map((r) => [r.id, r]));
export const RUN = byId([...RUNS, ...SECOND_PASS, ...IDLES, ...LULLS]);
export const REPLY = byId(REPLIES);
export const NOTICE = Object.fromEntries(NOTICES.map(([id, speaker, text]) => [id, { id, speaker, text, kind: 'notice' }]));

/** Any spoken line by id: a beat line, a run line, a pick-up or a noticing line. Returns { id, speaker, text, kind } or null. */
const RUN_LINE = {};
for (const r of [...RUNS, ...SECOND_PASS, ...IDLES, ...LULLS]) for (const [id, speaker, text] of r.lines) RUN_LINE[id] = { id, speaker, text, kind: r.leg === 'idle' ? 'idle' : r.leg === 'lull' ? 'lull' : 'run', run: r.id };
/** Barks by id (K lines), for the fights. */
export const BARK_LINE = {};
for (const g of Object.keys(BARKS)) for (const [id, speaker, text] of BARKS[g]) BARK_LINE[id] = { id, speaker, text, kind: 'bark', group: g };
for (const v of BARK_VARIANTS) BARK_LINE[v.id] = { id: v.id, speaker: v.speaker, text: v.text, kind: 'bark' };
/** Thread lines by id (threads.js): the beats of the continuing conversations, drawn by the runs that name a thread. */
export const THREAD_LINE = {};
for (const name of Object.keys(THREADS)) for (const [id, speaker, text] of THREADS[name]) THREAD_LINE[id] = { id, speaker, text, kind: 'run', thread: name };
const PICKUP_LINE = Object.fromEntries(PICKUPS.map(([id, speaker, text]) => [id, { id, speaker, text, kind: 'pickup' }]));
export const line = (id) => LINES[id] || RUN_LINE[id] || THREAD_LINE[id] || PICKUP_LINE[id] || NOTICE[id] || BARK_LINE[id] || null;

/**
 * A condition on the state: flags and the six numbers. 'lampTaken', '!wireCut', 'metWidow && !phoneAnswered', 'doubt >= 2'.
 * Terms are joined with && (or a comma, as the document writes them).
 */
export function holds(cond, state) {
  if (!cond) return true;
  for (const raw of cond.split(/&&|,/)) {
    const term = raw.trim();
    const cmp = term.match(/^(\w+)\s*(>=|<=|=|<|>)\s*(-?\d+)$/);
    if (cmp) {
      const v = state.tally[cmp[1]] ?? 0;
      const n = +cmp[3];
      const ok = cmp[2] === '>=' ? v >= n : cmp[2] === '<=' ? v <= n : cmp[2] === '=' ? v === n : cmp[2] === '<' ? v < n : v > n;
      if (!ok) return false;
    } else if (term.startsWith('!')) {
      if (state.flags[term.slice(1)]) return false;
    } else if (!state.flags[term]) return false;
  }
  return true;
}

/** Every text that may legitimately appear in a bubble, for the transcript check: "every line said is in the script". */
export function allTexts() {
  const set = new Set();
  for (const id of Object.keys(LINES)) set.add(LINES[id].text);
  for (const id of Object.keys(RUN_LINE)) set.add(RUN_LINE[id].text);
  for (const id of Object.keys(PICKUP_LINE)) set.add(PICKUP_LINE[id].text);
  for (const id of Object.keys(NOTICE)) set.add(NOTICE[id].text);
  for (const r of REPLIES) {
    if (r.prompt.text) set.add(r.prompt.text);
    if (r.def.line) set.add(r.def.line.text);
    for (const o of r.options) {
      set.add(o.text);
      set.add(o.answer.text);
    }
  }
  for (const v of VARIANTS) set.add(v.text);
  for (const id of Object.keys(BARK_LINE)) set.add(BARK_LINE[id].text);
  for (const id of Object.keys(THREAD_LINE)) set.add(THREAD_LINE[id].text);
  return set;
}

/**
 * Check the script hangs together. `levels` is optional: the sandbox data, so ids used by the map are checked too.
 * Returns { errors: [..], counts: {..} }.
 */
export function validate(levels = []) {
  const errors = [];
  const seen = new Set();
  const note = (id, where) => {
    if (seen.has(id)) errors.push(`duplicate id ${id} (${where})`);
    seen.add(id);
  };
  for (const id of Object.keys(LINES)) note(id, 'lines');
  for (const id of Object.keys(RUN_LINE)) note(id, 'runs');
  for (const id of Object.keys(PICKUP_LINE)) note(id, 'pickups');
  for (const id of Object.keys(NOTICE)) note(id, 'notices');
  for (const id of Object.keys(THREAD_LINE)) note(id, 'threads');
  for (const id of Object.keys(THREAD_LINE)) if (!SPEAKERS.hasOwnProperty(THREAD_LINE[id].speaker)) errors.push(`thread line ${id}: unknown speaker`);
  for (const r of [...RUNS, ...SECOND_PASS, ...IDLES]) for (const name of r.threads || []) if (!THREADS[name]) errors.push(`run ${r.id}: thread ${name} is not in threads.js`);
  for (const id of Object.keys(LINES)) if (!SPEAKERS.hasOwnProperty(LINES[id].speaker)) errors.push(`line ${id}: unknown speaker ${LINES[id].speaker}`);
  for (const id of Object.keys(RUN_LINE)) if (!SPEAKERS.hasOwnProperty(RUN_LINE[id].speaker)) errors.push(`run line ${id}: unknown speaker`);
  for (const r of [...RUNS, ...SECOND_PASS, ...IDLES]) {
    if (r.reply && !REPLY[r.reply]) errors.push(`run ${r.id}: reply ${r.reply} is not transcribed`);
    for (const id of r.opens || []) if (!LINES[id]) errors.push(`run ${r.id}: opening line ${id} missing`);
  }
  for (const r of REPLIES) {
    if (r.prompt.ref && !line(r.prompt.ref)) errors.push(`reply ${r.id}: prompt line ${r.prompt.ref} missing`);
    if (r.def.option && !r.options.some((o) => o.key === r.def.option)) errors.push(`reply ${r.id}: default option ${r.def.option} missing`);
    if (r.def.notice && !NOTICE[r.def.notice]) errors.push(`reply ${r.id}: notice ${r.def.notice} missing`);
    if (r.def.then && !line(r.def.then)) errors.push(`reply ${r.id}: follow-on line ${r.def.then} missing`);
    if (r.options.length < 2 || r.options.length > 3) errors.push(`reply ${r.id}: ${r.options.length} options`);
    for (const o of r.options) for (const k of Object.keys(o.moves)) if (!TALLIES.includes(k)) errors.push(`reply ${r.id}${o.key}: unknown tally ${k}`);
  }
  for (const v of VARIANTS) if (!line(v.line)) errors.push(`variant ${v.id}: line ${v.line} missing`);
  // the map: every id a sandbox names must exist
  for (const lv of levels) {
    const where = `sandbox ${lv.id}`;
    const needLines = (ids, what) => { for (const id of ids || []) if (!line(id)) errors.push(`${where}: ${what} names line ${id}, which is not in the script`); };
    for (const leg of lv.legs || []) {
      for (const id of leg.runs || []) if (!RUN[id]) errors.push(`${where}: leg ${leg.id} names run ${id}, which is not in the script`);
    }
    const acts = [];
    const gather = (list) => { for (const a of list || []) { acts.push(a); if (a.do) gather(a.do); } };
    for (const h of lv.hotspots || []) { gather(h.do); gather(h.again); }
    for (const t of lv.triggers || []) gather(t.do);
    for (const a of acts) {
      needLines(a.say, 'an action');
      if (a.reply && !REPLY[a.reply]) errors.push(`${where}: reply ${a.reply} is not in the script`);
    }
  }
  const words = (t) => t.split(/\s+/).filter(Boolean).length;
  const runLines = Object.values(RUN_LINE).filter((l) => l.kind === 'run');
  const counts = {
    beatLinesSpoken: Object.values(LINES).filter((l) => l.kind === 'beat').length,
    captions: Object.values(LINES).filter((l) => l.kind === 'caption').length,
    missionLines: Object.values(LINES).filter((l) => l.m).length,
    runs: RUNS.length,
    runLines: runLines.length - SECOND_PASS.reduce((n, r) => n + r.lines.length, 0),
    secondPassLines: SECOND_PASS.reduce((n, r) => n + r.lines.length, 0),
    pickups: PICKUPS.length,
    idleExchanges: IDLES.length,
    idleLines: IDLES.reduce((n, r) => n + r.lines.length, 0),
    replyMoments: REPLIES.length,
    replyOptions: REPLIES.reduce((n, r) => n + r.options.length, 0),
    notices: NOTICES.length,
    variants: VARIANTS.length,
    averageWordsPerRunLine: +(runLines.reduce((n, l) => n + words(l.text), 0) / runLines.length).toFixed(2),
  };
  return { errors, counts };
}
