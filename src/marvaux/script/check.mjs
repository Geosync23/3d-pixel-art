// Check the script, the document and the map agree, without a browser:  node src/marvaux/script/check.mjs
//
// 1. DATA = DOCUMENT. Re-reads docs/WW2_CAMPAIGN.md (tools/marvaux-script-parse.mjs) and compares it with doc.js field by
//    field: every line of the built sections is in the data with identical text, speaker, thread, trigger, flags, reply
//    hang and `must` mark, and nothing is in the data that is not in the document. Likewise runs, replies (options,
//    answers, tags, moves, defaults), variants, barks (with [F]) and pick-ups.
// 2. THE MAP. Every list of line ids the map names (level data, scenes, regroup, fights) is a cue in cues.js or the
//    rewrite's own ids; every line in the data is said by something, or is listed in cues.js UNWIRED with the reason.
// 3. THE WALK. Each leg against its run: lines at one per 7 m, each held 0.28 s a word (2.2 s at least) at 2.5 m/s.
//    A run that does not fit its leg lands its last lines at the stop; the ones that do are listed.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readDoc } from '../../../tools/marvaux-script-parse.mjs';
import { DOC_LINES, DOC_RUNS, DOC_PICKUPS, DOC_REPLIES, DOC_VARIANTS, DOC_BARKS, DOC_MUST } from './doc.js';
import { validate, LINES, RUN, CUES, UNWIRED, IDLE, SECOND, REPLIES, RUN_STOPS, BARK_LINE } from './index.js';
import { LULL_RUNS } from './cues.js';
import { SANDBOXES, lengthOf } from '../level/index.js';
import { FIGHTS } from '../fights.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const errors = [];
const warnings = [];

// ---------- 1. data = document ----------
const doc = readDoc(root + 'docs/WW2_CAMPAIGN.md');
const same = (what, a, b) => {
  const ka = new Map(a.map((x) => [x.id, JSON.stringify(x)]));
  const kb = new Map(b.map((x) => [x.id, JSON.stringify(x)]));
  for (const [id, v] of kb) {
    if (!ka.has(id)) errors.push(`${what} ${id} is in the document and not in the data`);
    else if (ka.get(id) !== v) errors.push(`${what} ${id} differs from the document:\n    data ${ka.get(id)}\n    doc  ${v}`);
  }
  for (const id of ka.keys()) if (!kb.has(id)) errors.push(`${what} ${id} is in the data and not in the document`);
  return a.length;
};
const nLines = same('line', DOC_LINES, doc.lines);
same('run', DOC_RUNS, doc.runs);
same('pick-up', DOC_PICKUPS, doc.pickups);
same('reply', DOC_REPLIES, doc.replies);
same('variant', DOC_VARIANTS, doc.variants);
for (const g of new Set([...Object.keys(DOC_BARKS), ...Object.keys(doc.barks)])) same(`bark (${g})`, DOC_BARKS[g] || [], doc.barks[g] || []);
if (JSON.stringify(DOC_MUST) !== JSON.stringify(doc.must)) errors.push(`must list differs: data ${DOC_MUST} doc ${doc.must}`);
// and what the runtime reads is the data: every line's words as the document has them
for (const l of doc.lines) if (!LINES[l.id] || LINES[l.id].text !== l.text || LINES[l.id].speaker !== l.speaker || LINES[l.id].thread !== l.thread) errors.push(`runtime line ${l.id} does not match the document`);
for (const r of doc.runs) if (!RUN[r.id] || RUN[r.id].lines.map((x) => x[0]).join() !== r.lines.join()) errors.push(`runtime run ${r.id} does not match the document`);
for (const r of doc.replies) {
  const rr = REPLIES.find((x) => x.id === r.id);
  if (!rr || rr.options.map((o) => o.text + '|' + (o.answer.text || o.answer.ref)).join() !== r.options.map((o) => o.text + '|' + (o.answer.text || o.answer.ref)).join()) errors.push(`runtime reply ${r.id} does not match the document`);
}
console.log(`data = document: ${nLines} lines, ${DOC_RUNS.length} runs, ${DOC_REPLIES.length} replies, ${DOC_VARIANTS.length} variants, ${Object.values(DOC_BARKS).flat().length} barks, ${DOC_PICKUPS.length} pick-ups, ${DOC_MUST.length} must: ${errors.length ? errors.length + ' differences' : 'identical'}`);

// ---------- 2. the map ----------
const state = { firstFound: 'lofty', flags: {}, tally: {} };
const levels = Object.values(SANDBOXES).filter((s) => s.prepare).map((s) => s.prepare(state));
const v = validate(levels);
errors.push(...v.errors);
// every list of ids in the map's source: [ '3.12', '3.13' ] and the lone ids ('1.05')
const ID = /^(?:\d\.(?:\d\d|i\d|L\d)|[A-E]\.(?:\d\d|i\d|L\d)|K\.\d\d|\d\.\d\d[ab]?)$/;
const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (e.name !== 'script') walk(dir + e.name + '/');
    } else if (/\.js$/.test(e.name) && e.name !== 'talk.js') files.push(dir + e.name);
  }
};
walk(root + 'src/marvaux/');
const named = new Set();
const cueUsed = new Set();
const cueKeys = Object.keys(CUES).map((k) => [k, k.replace(/^\w+\|/, '')]);
for (const f of files) {
  // comments are not the map
  let src = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  for (const m of src.matchAll(/\[\s*('[^'\n]+'(?:\s*,\s*'[^'\n]+')*)\s*\]/g)) {
    const ids = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    if (!ids.every((id) => ID.test(id))) continue;
    src = src.replace(m[0], '[]');
    const key = ids.join(',');
    // a fight's allow-list of barks by id
    if (ids.every((id) => /^K\./.test(id)) && !cueKeys.some(([, k]) => k === key)) {
      const groups = new Set(ids.map((id) => (BARK_LINE[id] ? BARK_LINE[id].group : 'missing')));
      warnings.push(`${f.replace(root, '')}: barks [${key}] are ${[...groups].join(' and ')} barks in the rewrite (a fight's allow-list by id: check it still means what it meant)`);
      continue;
    }
    const cues = cueKeys.filter(([, k]) => k === key);
    if (cues.length) {
      for (const [k] of cues) cueUsed.add(k);
      for (const [k] of cues) for (const x of CUES[k]) if (typeof x === 'string') named.add(x);
    } else if (ids.every((id) => LINES[id])) ids.forEach((id) => named.add(id));
    else errors.push(`${f.replace(root, '')}: the list [${key}] is neither a cue nor the rewrite's ids`);
  }
  for (const m of src.matchAll(/'([0-9A-EK]\.[\w.]+)'/g)) {
    const id = m[1];
    if (!ID.test(id)) continue;
    const cue = cueKeys.find(([, k]) => k === id);
    if (cue) {
      cueUsed.add(cue[0]);
      for (const x of CUES[cue[0]]) if (typeof x === 'string') named.add(x);
    } else if (LINES[id]) named.add(id);
  }
}
// fights.js by its data too (events may be objects { say, if })
for (const f of Object.values(FIGHTS)) {
  const t = f.talk || {};
  const lists = [t.contact, t.firstShot, t.coverMe, f.win && f.win.say, ...Object.values(t.events || {}).map((e) => (Array.isArray(e) ? e : e.say))];
  for (const list of lists) {
    if (!list || !list.length) continue;
    const key = list.join(',');
    const cue = cueKeys.find(([, k]) => k === key);
    if (cue) cueUsed.add(cue[0]);
    for (const id of cue ? CUES[cue[0]].filter((x) => typeof x === 'string') : list) named.add(id);
  }
}
for (const [k] of cueKeys) if (!cueUsed.has(k)) warnings.push(`cue ${k} is not named by the map any more`);
// what says each line: a cue or the map, a run on a leg, a queue, a lull, a reply's default
const said = new Set(named);
for (const lv of levels) for (const leg of lv.legs || []) for (const id of leg.runs || []) if (RUN[id]) RUN[id].lines.forEach((x) => said.add(x[0]));
for (const list of [...Object.values(IDLE), ...Object.values(SECOND)]) list.forEach((id) => said.add(id));
for (const u of LULL_RUNS) {
  const f = FIGHTS[u.fight];
  const named = f && f.talk && (Array.isArray(f.talk.lulls) ? f.talk.lulls.includes(u.id) : f.talk.lulls === u.fight);
  if (named) u.lines.forEach((id) => said.add(id));
}
for (const r of REPLIES) if (r.def.then) said.add(r.def.then);
const unsaid = Object.keys(LINES).filter((id) => !said.has(id) && LINES[id].section !== '6' && LINES[id].section !== '6b');
for (const id of unsaid) if (!UNWIRED[id]) errors.push(`line ${id} is said by nothing in the map and is not listed as unwired`);
for (const id of Object.keys(UNWIRED)) if (said.has(id)) warnings.push(`line ${id} is listed as unwired but something says it now`);
console.log(`the map: ${cueUsed.size} of ${cueKeys.length} cues named; ${said.size} of ${Object.keys(LINES).length} lines said by something; unwired: ${unsaid.join(' ') || 'none'}`);

// ---------- 3. the walk ----------
const len = (leg) => (leg.points ? lengthOf(leg.points) : leg.length ?? 0);
const read = (t) => Math.max(2.2, 0.28 * t.split(/\s+/).filter(Boolean).length);
const levers = [];
console.log('legs: id, metres, table, run, lines, metres the run needs at 7 m a line and its reading time, fits?');
for (const lv of levels) {
  for (const leg of lv.legs || []) {
    for (const id of leg.runs || []) {
      const run = RUN[id];
      if (!run) continue;
      const lines = run.lines.map((x) => LINES[x[0]]);
      // talk.js: a run with a stop closes its spacing to fit before it, never under 5.5 m
      const spacing = RUN_STOPS[id] ? Math.min(7, Math.max(5.5, (RUN_STOPS[id] - 2) / (lines.length - 1))) : 7;
      let need = 0.8;
      for (let i = 0; i < lines.length - 1; i++) need += Math.max(spacing, 2.5 * read(lines[i].text));
      const end = Math.min(len(leg), RUN_STOPS[id] ?? len(leg)) - 1.2;
      // the last line landing on arrival is the design (legs are cut one line short); more than that is the lever
      let fits = true;
      // lines that come after the end, at the stop, 2.6 s apart (or as long as the line before takes to read)
      let at = 0.8;
      let landed = 0;
      for (let i = 0; i < lines.length; i++) {
        if (at > end) landed++;
        if (i < lines.length - 1) at += Math.max(spacing, 2.5 * read(lines[i].text));
      }
      fits = landed <= 1;
      console.log(`  ${lv.id.padEnd(8)} ${leg.id.padEnd(7)} ${len(leg).toFixed(1).padStart(5)} m  table ${String(leg.table).padStart(3)}  ${id.padEnd(10)} ${String(lines.length).padStart(2)} lines  needs ${need.toFixed(1).padStart(5)} m${RUN_STOPS[id] ? `  stop at ${RUN_STOPS[id]} m` : ''}  ${landed === 0 ? 'fits' : landed === 1 ? 'fits, the last line on arrival' : `${landed} lines land at the stop`}`);
      if (!fits) levers.push(`${id} on ${leg.id}: ${landed} lines land at the stop`);
    }
  }
}
console.log('counts', v.counts);
if (levers.length) console.log('the lever (the last lines land at the stop):\n  ' + levers.join('\n  '));
if (warnings.length) console.log('WARNINGS\n  ' + warnings.join('\n  '));
if (errors.length) {
  console.log('ERRORS\n  ' + errors.join('\n  '));
  process.exit(1);
}
console.log('script, document and map agree');
