// Reads the Marvaux Halt script of record (docs/WW2_CAMPAIGN.md, section 9) into plain data.
// Used by tools/gen-marvaux-script.mjs (which writes src/marvaux/script/doc.js from it) and by
// src/marvaux/script/check.mjs (which re-reads the document and proves the data still says exactly what it says).
//
// What is read: the sections that are built or being built (0, 1, 2, 3, A, B, 4, C, 5, D, E, 6, 6b), the pick-up lines,
// the reply moments that belong to them, the tally variants that fall in them, every bark, and the `must` list from
// section 10. The train (7) and the stand (8) are left to the phase that builds them.
//
// Line format in the document:  ID  [trigger]  (opt)  {flags}  <T>  SPEAKER: text   → R05
import { readFileSync } from 'node:fs';

/** The sections of section 9 in scope, by their heading, with the sandbox each belongs to. */
export const SECTIONS = [
  ['0', '### 0. The aircraft', 'aircraft'],
  ['1', '### 1. The descent', 'descent'],
  ['2', '### 2. The pasture', 'pasture'],
  ['3', '### 3. The lane and the crossing', 'lane'],
  ['A', '### Branch A: the orchard', 'orchard'],
  ['B', "### Branch B: the keeper's cottage", 'cottage'],
  ['4', '### 4. The line', 'line'],
  ['C', '### Branch C: the flak pit', 'flak'],
  ['5', '### 5. The outer points', 'points'],
  ['D', '### Branch D: the hut', 'hut'],
  ['E', '### Branch E: the farm', 'farm'],
  ['6', '### 6. The foxhole battle', 'halt'],
  ['6b', '### 6b. The signal box', 'box'],
];
/** Reply moments in scope: those that hang off a line in the sections above. */
export const REPLY_SCOPE = ['R01', 'R02', 'R03a', 'R03b', 'R03c', 'R04', 'R25', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R12', 'R26', 'R13', 'R14', 'R15', 'R16', 'R17', 'R18', 'R19'];
/** Tally variants in scope: those that change a line in the sections above. */
export const VARIANT_SCOPE = ['V.01', 'V.02', 'V.03', 'V.04'];
/** Bark groups, by the document's heading, with the key the fight runner asks for. */
export const BARK_GROUPS = [
  ['Move', 'move'], ['Cover me', 'coverMe'], ['Pinned', 'pinned'], ['Reloading', 'reload'], ['No clear shot', 'noShot'],
  ['Target called', 'target'], ['Hit on a defender', 'hit'], ['Man down', 'manDown'], ['Revived', 'revived'],
  ['Digging', 'digging'], ['Clear', 'clear'], ['On the train', 'train'],
];

const speakerOf = (s) => s.toLowerCase();
const cond = (s) => (s ? s.trim() : undefined);

/** The first fenced block after a heading (the heading must start a line). */
function blockAfter(md, heading) {
  // only section 9 and after: the level description in section 4 uses some of the same headings
  const at = md.indexOf('\n' + heading, md.indexOf('\n## 9. The complete script'));
  if (at < 0) throw new Error(`heading not found: ${heading}`);
  const open = md.indexOf('```', at);
  const close = md.indexOf('```', open + 3);
  return md.slice(md.indexOf('\n', open) + 1, close).split('\n');
}

const LINE = /^(\S+)\s+(?:\[([^\]]*)\]\s*)?(?:\((opt)\)\s*)?(?:\{([^}]*)\}\s*)?<(\w)>\s+([A-Z]+): (.*)$/;
const RUN_HEAD = /^(W[\w-]+)(?:\s+\[([^\]]*)\])?(?:\s+\{([^}]*)\})?\s*$/;

/** One section's block: lines (each with its group), and the runs it declares. */
function readSection(key, heading, sandbox, md) {
  const rows = blockAfter(md, heading);
  const lines = [];
  const runs = [];
  // what the lines under the current label are: a beat, a run's line, an idle line, a second-pass line, a lull line
  let group = 'beat';
  let run = null;
  for (const raw of rows) {
    const row = raw.replace(/\s+$/, '');
    if (!row.trim()) {
      group = 'beat';
      run = null;
      continue;
    }
    const m = LINE.exec(row);
    if (m) {
      let [, id, trigger, opt, flags, thread, speaker, text] = m;
      let reply;
      const hang = /^(.*?)\s+→ (R\d+[a-c]?)$/.exec(text);
      if (hang) {
        text = hang[1];
        reply = hang[2];
      }
      const l = { id, section: key, sandbox, speaker: speakerOf(speaker), text, thread, group };
      if (trigger) l.trigger = trigger;
      if (opt) l.opt = true;
      if (flags) l.if = cond(flags);
      if (reply) l.reply = reply;
      if (group === 'run') {
        // a run's id is its lines' id without the number: the header "WA-back {lampTaken}" has lines WA-back-t.1 ...
        const runId = id.replace(/\.\d+$/, '');
        if (!run.id) run.id = runId;
        if (run.id !== runId) throw new Error(`run ${run.id}: line ${id} does not belong to it`);
        run.lines.push(id);
        l.run = runId;
      }
      lines.push(l);
      continue;
    }
    const h = RUN_HEAD.exec(row.trim());
    if (h) {
      run = { id: null, section: key, sandbox, header: h[1] };
      if (h[2]) run.where = h[2];
      if (h[3]) run.if = cond(h[3]);
      run.lines = [];
      runs.push(run);
      group = 'run';
      continue;
    }
    if (/^Idle/.test(row)) group = 'idle';
    else if (/^Second pass/.test(row)) group = 'second';
    else if (/^In a lull/.test(row)) group = 'lull';
    else throw new Error(`section ${key}: cannot read "${row}"`);
    run = null;
  }
  return { lines, runs };
}

function readPickups(md) {
  return blockAfter(md, '### Pick-up lines').filter((r) => r.trim()).map((r) => {
    const m = /^(P\.\d+) ([A-Z]+): (.*)$/.exec(r.trim());
    if (!m) throw new Error(`pick-up: cannot read "${r}"`);
    return { id: m[1], speaker: speakerOf(m[2]), text: m[3] };
  });
}

function readMoves(s) {
  const moves = {};
  let effect;
  const [nums, ...rest] = s.split(';');
  if (rest.length) effect = rest.join(';').trim();
  for (const part of nums.split(',')) {
    const m = /([+-]\d+)\s+(\w+)/.exec(part);
    if (m) moves[m[2]] = +m[1];
  }
  return { moves, effect };
}

function readReplies(md) {
  const rows = blockAfter(md, '### Reply moments');
  const out = [];
  let r = null;
  for (const raw of rows) {
    const row = raw.replace(/\s+$/, '');
    if (!row.trim()) continue;
    const head = /^(R\d+[a-c]?)\s+\[([^\]]*)\]\s+prompt: (.*?)\s+<(\w)>$/.exec(row);
    if (head) {
      r = { id: head[1], where: head[2], thread: head[4], options: [] };
      const p = head[3];
      const ref = /^([A-Z]+) \(([^)]+)\)(?:\s+(.*))?$/.exec(p);
      const own = /^([A-Z]+): (.*)$/.exec(p);
      if (ref) {
        r.prompt = { ref: ref[2], speaker: speakerOf(ref[1]) };
        if (ref[3]) r.then = ref[3];
      } else if (own) r.prompt = { speaker: speakerOf(own[1]), text: own[2] };
      else throw new Error(`${r.id}: cannot read the prompt "${p}"`);
      if (/UNDER PRESSURE/.test(head[2])) r.pressure = true;
      out.push(r);
      continue;
    }
    const opt = /^\s+([a-c]) \[([^\]]+)\]\s+REECE: (.*?)\s+→ (.*)$/.exec(row);
    if (opt) {
      const ans = /^([A-Z]+): (.*?)(?:\s{2,}(.*))?$/.exec(opt[4]);
      const o = { key: opt[1], tag: opt[2], text: opt[3] };
      if (ans) {
        o.answer = { speaker: speakerOf(ans[1]), text: ans[2] };
        const mv = readMoves(ans[3] || '');
        o.moves = mv.moves;
        if (mv.effect) o.effect = mv.effect;
      } else {
        // the answer is a line of the script: "→ 8.04   +1 pryce"
        const ln = /^(\S+)\s+(.*)$/.exec(opt[4]);
        o.answer = { ref: ln[1] };
        o.moves = readMoves(ln[2]).moves;
      }
      r.options.push(o);
      continue;
    }
    const def = /^\s+default: (.*)$/.exec(row);
    if (def) {
      const d = def[1];
      const named = /^([a-c])\b(?:\s+\((.*)\))?/.exec(d);
      const silLine = /^silence → ([A-Z]+): (.*?)(?:\s+\((.*)\))?$/.exec(d);
      const silRef = /^silence → (\d+\.\d+)(?:\s+\((.*)\))?$/.exec(d);
      const silNote = /^silence → (.*)$/.exec(d);
      if (named) r.def = { option: named[1] };
      else if (silLine) r.def = { silence: true, line: { speaker: speakerOf(silLine[1]), text: silLine[2] }, ...(silLine[3] ? { note: silLine[3] } : {}) };
      else if (silRef) r.def = { silence: true, then: silRef[1] };
      else if (silNote) r.def = { silence: true, note: silNote[1] };
      else throw new Error(`${r.id}: cannot read the default "${d}"`);
      continue;
    }
    throw new Error(`replies: cannot read "${row}"`);
  }
  return out;
}

function readVariants(md) {
  const rows = blockAfter(md, '#### What the tallies change');
  const out = [];
  for (const row of rows) {
    const m = /^(V\.\d+)\s+\{([^}]*)\}\s+(before|after|replaces) (\S+)(?: end)?\s+<(\w)>\s+([A-Z]+): (.*)$/.exec(row.trim());
    if (m) out.push({ id: m[1], if: m[2].trim(), where: m[3], line: m[4], thread: m[5], speaker: speakerOf(m[6]), text: m[7] });
  }
  return out;
}

function readBarks(md) {
  const rows = blockAfter(md, '### Barks');
  const out = {};
  let group = null;
  for (const raw of rows) {
    const row = raw.trim();
    if (!row) continue;
    const m = /^(K\.\d+) (\[F\] )?([A-Z]+): (.*)$/.exec(row);
    if (m) {
      out[group].push({ id: m[1], speaker: speakerOf(m[3]), text: m[4], ...(m[2] ? { fallback: true } : {}) });
      continue;
    }
    const g = BARK_GROUPS.find(([title]) => row === title || row.startsWith(title + ' ('));
    if (!g) throw new Error(`barks: cannot read "${row}"`);
    group = g[1];
    out[group] = [];
  }
  return out;
}

/** "W2c.4–W2c.6, W3a.2–W3a.8, W3b.2" -> every id in those ranges. */
function readMust(md) {
  const m = /Mark those lines `must` \(([^)]*)\)/s.exec(md);
  if (!m) throw new Error('the must list in section 10 is not where it was');
  const ids = [];
  for (const part of m[1].replace(/\s+/g, ' ').split(',')) {
    const [a, b] = part.trim().split('–');
    if (!b) {
      ids.push(a);
      continue;
    }
    const [base, from] = a.split(/\.(?=\d+$)/);
    const to = +b.split('.').pop();
    for (let n = +from; n <= to; n++) ids.push(`${base}.${n}`);
  }
  return ids;
}

/** Everything in scope, read from the document. */
export function parseScript(md) {
  const lines = [];
  const runs = [];
  for (const [key, heading, sandbox] of SECTIONS) {
    const s = readSection(key, heading, sandbox, md);
    lines.push(...s.lines);
    runs.push(...s.runs);
  }
  const must = readMust(md);
  for (const l of lines) if (must.includes(l.id)) l.must = true;
  const replies = readReplies(md).filter((r) => REPLY_SCOPE.includes(r.id));
  const variants = readVariants(md).filter((v) => VARIANT_SCOPE.includes(v.id));
  return { lines, runs, pickups: readPickups(md), replies, variants, barks: readBarks(md), must };
}

export const readDoc = (path) => parseScript(readFileSync(path, 'utf8'));
