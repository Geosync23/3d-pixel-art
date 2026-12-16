// MARVAUX HALT — the script, gathered, with lookups, the map's cues and a validator.
//
// doc.js    every line of docs/WW2_CAMPAIGN.md section 9 that is built or being built (0 to 6b), the reply moments, tally
//           variants, barks and pick-ups: GENERATED from the document by tools/gen-marvaux-script.mjs
// cues.js   how the map's moments are wired to those lines, the objectives, the gates on the one-shot queues
// Nothing in src/marvaux/script imports three.js, so script/check.mjs can load it in plain node.
import { DOC_LINES, DOC_RUNS, DOC_PICKUPS, DOC_REPLIES, DOC_VARIANTS, DOC_BARKS, DOC_MUST } from './doc.js';
import { CUES, OBJECTIVES, GATES, LULL_RUNS, RUN_STOPS, RUN_AFTER, UNWIRED } from './cues.js';

export { CUES, OBJECTIVES, GATES, RUN_STOPS, RUN_AFTER, UNWIRED, DOC_MUST };

/** Every speaker the script knows, with the name shown on his bubble. */
export const SPEAKERS = {
  reece: 'Reece', pryce: 'Pryce', lofty: 'Lofty', joe: 'Joe', taff: 'Taff', aubert: 'Mme Aubert', boy: 'The boy', caption: '',
};

/** The numbers the replies move. */
export const TALLIES = ['pryce', 'lofty', 'joe', 'taff', 'doubt', 'open'];

/** id -> line: { id, speaker, text, thread, kind, section, sandbox, group, if, opt, reply, run, must, trigger } */
export const LINES = {};
for (const l of DOC_LINES) LINES[l.id] = { ...l, kind: l.group === 'beat' ? (l.speaker === 'caption' ? 'caption' : 'beat') : l.group };

const triple = (id) => [id, LINES[id].speaker, LINES[id].text];

/**
 * Runs by id, in the shape the map and the fight runner read: { id, leg, lines: [[id, speaker, text]], if, first, reply }.
 * Walk-and-talk runs (W), and the in-a-lull exchanges (L) that fights.js names.
 */
export const RUNS = DOC_RUNS.map((r) => {
  const leg = r.where ? (/leg (\w+)/.exec(r.where) || [])[1] : undefined;
  const first = r.where ? (/(Lofty|Taff|Joe) found first/.exec(r.where) || [])[1] : undefined;
  const last = LINES[r.lines[r.lines.length - 1]];
  return {
    id: r.id, leg: leg || r.id.replace(/^W/, '').replace(/-.*$/, ''), section: r.section, sandbox: r.sandbox,
    lines: r.lines.map(triple), if: r.if, first: first ? first.toLowerCase() : undefined, reply: last.reply, stop: RUN_STOPS[r.id],
  };
});
export const LULLS = LULL_RUNS.map((u) => ({ ...u, leg: 'lull', lines: u.lines.map(triple) }));
const byId = (list) => Object.fromEntries(list.map((r) => [r.id, r]));
export const RUN = byId([...RUNS, ...LULLS]);

/** The one-shot queues per sandbox: idle lines (standing) and second-pass lines (walking off the route), in order. */
export const IDLE = {};
export const SECOND = {};
for (const l of DOC_LINES) {
  if (l.group === 'idle') (IDLE[l.sandbox] ??= []).push(l.id);
  if (l.group === 'second') (SECOND[l.sandbox] ??= []).push(l.id);
}

/** Pick-up lines: the man who was cut off says his once when walking resumes. [id, speaker, text] */
export const PICKUPS = DOC_PICKUPS.map((p) => [p.id, p.speaker, p.text]);

/**
 * Reply moments, in the runner's shape:
 *   prompt  { ref: 'line id' } (the prompt is a line already said) or { speaker, text } (a prompt of its own)
 *   options [{ key, tag, text, answer: { speaker, text }, moves, effect }]
 *   def     { option } | { silence, then: 'line id' } | { silence, line: { speaker, text } } | { silence }
 */
export const REPLIES = DOC_REPLIES.map((r) => ({
  id: r.id, where: r.where, thread: r.thread, pressure: !!r.pressure,
  asks: r.prompt.speaker,
  prompt: r.prompt.text ? { speaker: r.prompt.speaker, text: r.prompt.text } : { ref: r.prompt.ref },
  options: r.options.map((o) => ({ key: o.key, tag: o.tag, text: o.text, answer: o.answer, moves: o.moves || {}, effect: o.effect })),
  def: r.def,
}));
export const REPLY = byId(REPLIES);
/** The noticing lines of the first script are gone: the rewrite's defaults name their own line or silence. */
export const NOTICES = [];
export const NOTICE = {};
/** Tally variants: { id, if, where: before | after | replaces, line, speaker, text, thread } */
export const VARIANTS = DOC_VARIANTS;

/** Barks, by group: [id, speaker, text]. FALLBACK: the [F] lines, the only ones that may be said again. */
export const BARKS = Object.fromEntries(Object.entries(DOC_BARKS).map(([g, list]) => [g, list.map((b) => [b.id, b.speaker, b.text])]));
export const BARK_VARIANTS = [];
export const BARK_LINE = {};
export const FALLBACK = new Set();
for (const g of Object.keys(DOC_BARKS)) {
  for (const b of DOC_BARKS[g]) {
    BARK_LINE[b.id] = { id: b.id, speaker: b.speaker, text: b.text, kind: 'bark', group: g, fallback: !!b.fallback, thread: null };
    if (b.fallback) FALLBACK.add(b.id);
  }
}

const PICKUP_LINE = Object.fromEntries(DOC_PICKUPS.map((p) => [p.id, { ...p, kind: 'pickup' }]));
const VARIANT_LINE = Object.fromEntries(DOC_VARIANTS.map((v) => [v.id, { ...v, kind: 'beat' }]));
// every id a cue key names: the map still asks for these, so they count as known (world.js passes over unknown ids)
const CUE_IDS = new Set(Object.keys(CUES).flatMap((k) => k.replace(/^\w+\|/, '').split(',')));

/**
 * Any line by id: a beat, a run line, an idle, second-pass or lull line, a pick-up, a variant or a bark. An id the map
 * names that is only a cue (a line of the first script) answers { id, cue: true }, so the map's lists reach talk.beat whole.
 */
export const line = (id) => LINES[id] || PICKUP_LINE[id] || VARIANT_LINE[id] || BARK_LINE[id] || (CUE_IDS.has(id) ? { id, cue: true } : null);

/**
 * What a list the map asks for means: the rewrite's ids (and { m } objectives, '@group' barks) for that moment.
 * A list that is a cue is looked up by sandbox first; anything else is taken as the rewrite's own ids.
 */
export function resolveCue(ids, sandbox) {
  const key = ids.join(',');
  if (sandbox && CUES[`${sandbox}|${key}`]) return CUES[`${sandbox}|${key}`];
  if (CUES[key]) return CUES[key];
  return ids;
}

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
  for (const id of Object.keys(PICKUP_LINE)) set.add(PICKUP_LINE[id].text);
  for (const id of Object.keys(VARIANT_LINE)) set.add(VARIANT_LINE[id].text);
  for (const id of Object.keys(BARK_LINE)) set.add(BARK_LINE[id].text);
  for (const r of REPLIES) {
    if (r.prompt.text) set.add(r.prompt.text);
    if (r.def.line) set.add(r.def.line.text);
    for (const o of r.options) {
      set.add(o.text);
      if (o.answer.text) set.add(o.answer.text);
    }
  }
  return set;
}

/**
 * Check the script hangs together. `levels` is optional: the sandbox data, so ids used by the map are checked too.
 * Returns { errors: [..], counts: {..} }.
 */
export function validate(levels = []) {
  const errors = [];
  const seen = new Set();
  const all = [...Object.keys(LINES), ...Object.keys(PICKUP_LINE), ...Object.keys(VARIANT_LINE), ...Object.keys(BARK_LINE)];
  for (const id of all) {
    if (seen.has(id)) errors.push(`duplicate id ${id}`);
    seen.add(id);
  }
  for (const l of [...Object.values(LINES), ...Object.values(PICKUP_LINE), ...Object.values(BARK_LINE)]) if (!SPEAKERS.hasOwnProperty(l.speaker)) errors.push(`line ${l.id}: unknown speaker ${l.speaker}`);
  for (const l of Object.values(LINES)) if (!l.thread) errors.push(`line ${l.id}: no thread`);
  for (const l of Object.values(LINES)) if (l.reply && !REPLY[l.reply]) errors.push(`line ${l.id}: reply ${l.reply} is not transcribed`);
  for (const r of REPLIES) {
    if (r.prompt.ref && !LINES[r.prompt.ref]) errors.push(`reply ${r.id}: prompt line ${r.prompt.ref} missing`);
    if (r.def.option && !r.options.some((o) => o.key === r.def.option)) errors.push(`reply ${r.id}: default option ${r.def.option} missing`);
    if (r.def.then && !LINES[r.def.then]) errors.push(`reply ${r.id}: follow-on line ${r.def.then} missing`);
    if (r.options.length < 2 || r.options.length > 3) errors.push(`reply ${r.id}: ${r.options.length} options`);
    for (const o of r.options) for (const k of Object.keys(o.moves)) if (!TALLIES.includes(k)) errors.push(`reply ${r.id}${o.key}: unknown tally ${k}`);
  }
  for (const v of VARIANTS) if (!LINES[v.line]) errors.push(`variant ${v.id}: line ${v.line} missing`);
  for (const g of Object.keys(DOC_BARKS)) if (DOC_BARKS[g].filter((b) => b.fallback).length !== 1) errors.push(`bark group ${g}: wants exactly one [F] fallback`);
  // the wiring: every id a cue or an objective or a gate names is a line of the rewrite
  for (const [k, list] of Object.entries(CUES)) for (const x of list) if (typeof x === 'string' && x[0] !== '@' && !LINES[x]) errors.push(`cue ${k}: ${x} is not a line`);
  for (const [k, list] of Object.entries(CUES)) for (const x of list) if (typeof x === 'string' && x[0] === '@' && !BARKS[x.slice(1)]) errors.push(`cue ${k}: no bark group ${x}`);
  for (const id of Object.keys(OBJECTIVES)) if (!LINES[id]) errors.push(`objective on ${id}: not a line`);
  for (const [id, g] of Object.entries(GATES)) if (!LINES[id] || (g.after && !LINES[g.after])) errors.push(`gate ${id}: names a line that is not there`);
  for (const [id, g] of Object.entries(RUN_AFTER)) if (!RUN[id] || (g.after && !LINES[g.after])) errors.push(`run gate ${id}: names a run or line that is not there`);
  for (const u of LULL_RUNS) for (const id of u.lines) if (!LINES[id] || LINES[id].group !== 'lull') errors.push(`lull ${u.id}: ${id} is not a lull line`);
  for (const id of DOC_MUST) if (!LINES[id] || LINES[id].group !== 'run') errors.push(`must ${id}: not a run line`);
  // the map: every id a sandbox names must exist (as a line of the rewrite, or as a cue)
  for (const lv of levels) {
    const where = `sandbox ${lv.id}`;
    for (const leg of lv.legs || []) for (const id of leg.runs || []) if (!RUN[id]) errors.push(`${where}: leg ${leg.id} names run ${id}, which is not in the script`);
    const acts = [];
    const gather = (list) => { for (const a of list || []) { acts.push(a); if (a.do) gather(a.do); if (a.else) gather(a.else); } };
    for (const h of lv.hotspots || []) { gather(h.do); gather(h.again); gather(h.wrong); }
    for (const t of lv.triggers || []) gather(t.do);
    for (const a of acts) {
      if (a.say && !CUES[a.say.join(',')] && !CUES[`${lv.id}|${a.say.join(',')}`]) for (const id of a.say) if (!LINES[id]) errors.push(`${where}: an action names line ${id}, which is neither a line nor a cue`);
      if (a.reply && !REPLY[a.reply]) errors.push(`${where}: reply ${a.reply} is not in the script`);
    }
  }
  const words = (t) => t.split(/\s+/).filter(Boolean).length;
  const runLines = Object.values(LINES).filter((l) => l.group === 'run');
  const counts = {
    lines: Object.keys(LINES).length,
    beats: Object.values(LINES).filter((l) => l.kind === 'beat').length,
    captions: Object.values(LINES).filter((l) => l.kind === 'caption').length,
    runs: RUNS.length,
    runLines: runLines.length,
    secondPassLines: Object.values(LINES).filter((l) => l.group === 'second').length,
    idleLines: Object.values(LINES).filter((l) => l.group === 'idle').length,
    lullLines: Object.values(LINES).filter((l) => l.group === 'lull').length,
    pickups: PICKUPS.length,
    replyMoments: REPLIES.length,
    replyOptions: REPLIES.reduce((n, r) => n + r.options.length, 0),
    variants: VARIANTS.length,
    barks: Object.keys(BARK_LINE).length,
    fallbacks: FALLBACK.size,
    must: DOC_MUST.length,
    cues: Object.keys(CUES).length,
    averageWordsPerRunLine: +(runLines.reduce((n, l) => n + words(l.text), 0) / runLines.length).toFixed(2),
  };
  return { errors, counts };
}
