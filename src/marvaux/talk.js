// TALK — one speech channel for the whole squad, and everything that feeds it.
//
// Nobody ever talks over anybody. In order of priority:
//   1. scripted beats          talk.beat(ids, done)                     cut a run at once, in the middle of a bubble if need be
//   2. a reply moment          talk.reply('R05', done)                  prompt, two or three tap targets, an answer
//   3. walk-and-talk runs      talk.walk({ leg, run, progress, ... })   paced by DISTANCE walked along the leg, not by the clock
//   4. second pass             walking well off the route: the sandbox's second-pass lines, one at a time
//   5. idle                    twelve seconds standing still: the next line of the sandbox's idle queue
// Time is the simulation clock (app.time), so a headless run that steps the clock gets the same talk as a person does.
//
// NOTHING IS SAID TWICE (docs/WW2_CAMPAIGN.md section 10). Every line shown goes into the said-set in the state, which is
// saved at once and checked by everything that speaks: beats, runs, idle and second-pass lines, lulls, pick-ups, reply
// prompts and answers, barks. It holds across reloads, coming back into a sandbox, a branch out and back, a fight begun
// again. Only the barks marked [F] are exempt: they are said when their group has nothing new left, and never twice running.
// Idle and second-pass lines are one-shot queues: when a queue is empty the men are quiet. Nothing loops.
//
// Pacing (section 10): a run releases a line about every 7 m walked and never less than 2.2 s after the last; a line stays
// up 0.28 s a word, never less than 2.2 s, and the next waits for it. Lines left when the leg ends land at the stop, 2.6 s
// apart. A run cut by a beat resumes with the cut man's pick-up line, unless it was within its last two lines; a run that
// is dropped carries its unsaid `must` lines (the first statement of a fact) to the front of the next run.
//
// The map still names its moments by the first script's ids: talk.beat() reads them through script/cues.js.
import {
  line as scriptLine, RUN, REPLY, PICKUPS, VARIANTS, SPEAKERS, IDLE, SECOND, GATES, OBJECTIVES, BARK_LINE, BARKS, FALLBACK, RUN_AFTER,
  resolveCue, holds,
} from './script/index.js';

const SPACING = 7;          // metres between run lines
const WIDEST = 8;           // metres between run lines at most, on a leg with room to spare
const MIN_GAP = 2.2;        // seconds between run lines
const LEFTOVER_GAP = 2.6;   // seconds between lines left over at the end of a leg
const STALL_GAP = 3.6;      // seconds of walking without progress before the next run line comes anyway
const IDLE_AFTER = 12;      // seconds standing still before an idle line
const FILL_AFTER = 2.0;     // seconds of silent walking off the route before a second-pass line
const OFF_ROUTE = 25;       // metres walked off every leg before he counts as going back over ground
const words = (text) => text.split(/\s+/).filter(Boolean).length;
/** How long a line stays up: 0.28 s a word, never less than 2.2 s. */
export const readTime = (text) => Math.max(2.2, 0.28 * words(text));

/**
 * opts: state, present(speakerId) -> bool, onLine(entry, seconds) (draws the bubble), onCut(entry), onObjective(text),
 *       replyUI { open, close, progress }, events, quiet() -> bool, context() -> { sandbox, leg, progress, odo, moving }.
 */
export function createTalk(app, opts) {
  const { state } = opts;
  const talk = { transcript: [], current: null, replyOpen: null };
  let now = 0;
  // the line on screen: { entry, until, kind }
  let current = null;
  let lastEnd = -10;
  const speaking = () => current && now < current.until;

  // ---------- the said-set ----------
  // the last bark said from each group: a fallback is never said twice running
  const lastOfGroup = {};
  const said = (id) => !!id && state.wasSaid(id);
  const presentOrMine = (who) => who === 'reece' || who === 'caption' || opts.present(who);
  /**
   * Has this line been said (so it must not be said again)? For an [F] fallback bark the answer is "yes" while its group
   * still has an unsaid line somebody here can say, and when it was the last thing said from its group.
   */
  const wasSaid = (id) => {
    if (!id) return false;
    if (FALLBACK.has(id)) {
      const g = BARK_LINE[id].group;
      if (lastOfGroup[g] === id) return true;
      return BARKS[g].some(([bid, who]) => !FALLBACK.has(bid) && !said(bid) && presentOrMine(who));
    }
    return said(id);
  };
  talk.wasSaid = wasSaid;

  // ---------- showing one line ----------
  function show(l, kind, extra = {}) {
    if (!FALLBACK.has(l.id) && said(l.id)) return 0;
    if (l.id && !FALLBACK.has(l.id)) state.markSaid(l.id);
    const ctx = opts.context();
    const bark = BARK_LINE[l.id];
    if (bark) lastOfGroup[bark.group] = l.id;
    const entry = {
      t: +now.toFixed(2), id: l.id || null, speaker: l.speaker, text: l.text, kind: bark ? 'bark' : kind,
      // the thread the line belongs to (section 9, "The threads"), so one thread can be read straight through
      thread: extra.thread || l.thread || null,
      sandbox: ctx.sandbox, leg: ctx.leg, progress: ctx.progress === null || ctx.progress === undefined ? null : +ctx.progress.toFixed(1), odo: +ctx.odo.toFixed(1),
      ...extra,
    };
    if (bark) entry.group = bark.group;
    if (l.must) entry.must = true;
    if (l.carried) entry.carried = true;
    // talk.pace scales how long a line stays up: a scene that should move quickly (the aircraft) sets it below 1
    const dur = Math.max(2.2, readTime(l.text) * (talk.pace || 1));
    // a line that starts while another is still up overlaps it: that must never happen, and the check counts them
    if (speaking()) entry.overlap = true;
    current = { entry, until: now + dur, kind: entry.kind };
    talk.current = current;
    talk.transcript.push(entry);
    still = 0;
    const objective = l.m || OBJECTIVES[l.id];
    if (objective) opts.onObjective(objective);
    if (opts.events) opts.events.emit('line', { id: l.id, speaker: l.speaker, kind: entry.kind, thread: entry.thread });
    opts.onLine(entry, dur);
    return dur;
  }
  /** Stop the line on screen now (a beat cutting a run). */
  function cutCurrent() {
    if (!speaking()) return;
    current.until = now;
    current.entry.cut = true;
    opts.onCut(current.entry);
  }

  // How fast lines go by: 1 is the script's pacing; the aircraft runs faster (owner: the opening dragged).
  talk.pace = 1;

  // ---------- 1. beats ----------
  const beats = [];
  /** The next unsaid line of a bark group, in order; its fallback when there is none. */
  const nextBark = (group) => {
    for (const [id, who] of BARKS[group] || []) if (!FALLBACK.has(id) && !said(id) && presentOrMine(who)) return BARK_LINE[id];
    const f = (BARKS[group] || []).find(([id]) => FALLBACK.has(id));
    return f && !wasSaid(f[0]) ? BARK_LINE[f[0]] : null;
  };
  /**
   * Queue a scripted exchange. ids are what the map names (a cue, read through script/cues.js) or the script's own ids.
   * Lines whose condition fails, whose speaker is absent or which have been said are left out; a tally variant may
   * replace a line or stand before or after it. A beat with nothing left to say does not interrupt anything.
   */
  talk.beat = (ids, done) => {
    const ctx = opts.context();
    const items = resolveCue(ids, ctx.sandbox);
    const lines = [];
    for (const it of items) {
      if (typeof it === 'object') {
        lines.push({ objective: it.m });
        continue;
      }
      if (it[0] === '@') {
        const b = nextBark(it.slice(1));
        if (b) lines.push(b);
        continue;
      }
      const l = scriptLine(it);
      if (!l || l.cue) {
        console.warn(`talk.beat: ${it} is not a line of the script`);
        continue;
      }
      if (!holds(l.if, state) || wasSaid(it)) continue;
      const before = VARIANTS.filter((v) => v.line === it && v.where === 'before' && holds(v.if, state));
      const replace = VARIANTS.find((v) => v.line === it && v.where === 'replaces' && holds(v.if, state));
      const after = VARIANTS.filter((v) => v.line === it && v.where === 'after' && holds(v.if, state));
      lines.push(...[...before, replace || l, ...after].filter((x) => !wasSaid(x.id)));
    }
    if (!lines.some((l) => !l.objective)) {
      for (const l of lines) opts.onObjective(l.objective);
      if (done) done();
      return;
    }
    // a beat nobody waits on (a fight's own moments, a lull) opens the reply that hangs off its last line itself
    const last = lines[lines.length - 1];
    beats.push({ lines, i: 0, done, hang: !done && last.reply && !state.replies[last.reply] ? last.reply : null });
    interruptRun();
    if (talk.replyOpen) closeReply('beat');
  };
  talk.busy = () => beats.length > 0 || !!talk.replyOpen || replyTail.length > 0 || !!pendingReply || !!replyDone || !!lateReply;
  let lastBeatEnd = -10;
  function tickBeats() {
    const b = beats[0];
    if (!b) return false;
    // a beat cuts walking talk in mid-bubble; it lets a reply, an answer or a bark finish
    if (speaking() && ['run', 'idle', 'second', 'pickup'].includes(current.kind)) cutCurrent();
    if (speaking() || now < lastEnd + 0.22) return true;
    while (b.i < b.lines.length && b.lines[b.i].objective) opts.onObjective(b.lines[b.i++].objective);
    if (b.i < b.lines.length) {
      const l = b.lines[b.i++];
      // a speaker who is not here (he has not joined, or he is down) says nothing
      if (presentOrMine(l.speaker) || BARK_LINE[l.id]) show(l, l.speaker === 'caption' ? 'caption' : 'beat');
      return true;
    }
    beats.shift();
    lastBeatEnd = now;
    if (b.hang) lateReply = b.hang;
    if (b.done) b.done();
    return beats.length > 0;
  }

  // ---------- 2. replies ----------
  // lines owed after a choice: Reece's reply, then the answer
  const replyTail = [];
  let replyDone = null;
  let pendingReply = null;
  /** Open a reply moment. The game goes on; it closes on a tap or on its timeout. */
  talk.reply = (id, done) => {
    const r = REPLY[id];
    if (!r) throw new Error(`talk.reply: no reply ${id}`);
    // never more than one at a time: a moment that would open during another is skipped; and each opens once
    if (talk.replyOpen || state.replies[id] || said('reply:' + id)) {
      if (done) done();
      return;
    }
    // a prompt of its own must wait for the line before it to finish: nobody talks over anybody
    if (r.prompt.text && speaking()) {
      pendingReply = { id, done };
      return;
    }
    // a prompt that was a line which was never shown (it was passed over): the moment has no question, so it does not open
    if (r.prompt.ref && !said(r.prompt.ref)) {
      state.replies[id] = 'skipped';
      if (done) done();
      return;
    }
    replyDone = done || null;
    state.markSaid('reply:' + id);
    const ctx = opts.context();
    const timeout = Math.max(2.5, (r.pressure ? 2.5 : ctx.moving ? 4 : 6) * (talk.pace || 1));
    // a prompt of its own is spoken first; a prompt that was the last line said is already on screen
    let promptDur = 0;
    if (r.prompt.text) promptDur = show({ id: `${id}.prompt`, speaker: r.prompt.speaker, text: r.prompt.text, thread: r.thread }, 'prompt');
    talk.replyOpen = { r, opened: now, closes: now + timeout + promptDur * 0.35, timeout };
    opts.replyUI.open(r, (key) => choose(key));
    if (opts.events) opts.events.emit('reply:open', { id });
  };
  function choose(key, how = 'chosen') {
    const ro = talk.replyOpen;
    if (!ro) return;
    const o = ro.r.options.find((x) => x.key === key);
    if (!o) return;
    state.replies[ro.r.id] = key;
    if (opts.events) opts.events.emit('reply:choose', { id: ro.r.id, key, how });
    for (const k of Object.keys(o.moves)) state.tally[k] += o.moves[k];
    replyTail.push({ l: { id: `${ro.r.id}${key}`, speaker: 'reece', text: o.text, thread: ro.r.thread }, kind: 'reply', extra: { tag: o.tag, reply: ro.r.id, how } });
    if (o.answer.text) replyTail.push({ l: { id: `${ro.r.id}${key}.answer`, speaker: o.answer.speaker, text: o.answer.text, thread: ro.r.thread }, kind: 'answer', extra: { reply: ro.r.id } });
    else if (o.answer.ref && scriptLine(o.answer.ref)) replyTail.push({ l: scriptLine(o.answer.ref), kind: 'answer', extra: { reply: ro.r.id } });
    endReply();
  }
  talk.choose = (key) => choose(key, 'chosen');
  function closeReply(why) {
    const ro = talk.replyOpen;
    if (!ro) return;
    const d = ro.r.def;
    if (why === 'beat') {
      // a beat arrived: the moment closes without a word
      state.replies[ro.r.id] = 'skipped';
      endReply();
      return;
    }
    if (d.option) return choose(d.option, 'default');
    state.replies[ro.r.id] = 'silence';
    if (opts.events) opts.events.emit('reply:choose', { id: ro.r.id, key: null, how: 'silence' });
    if (d.line) replyTail.push({ l: { id: `${ro.r.id}.default`, ...d.line, thread: ro.r.thread }, kind: 'notice', extra: { reply: ro.r.id } });
    else if (d.then && scriptLine(d.then)) replyTail.push({ l: scriptLine(d.then), kind: 'beat', extra: { reply: ro.r.id } });
    endReply();
  }
  function endReply() {
    talk.replyOpen = null;
    opts.replyUI.close();
    // the choice and the numbers are kept at once, except in a fight or a scene (a save mid-fight would keep the fight's
    // trigger as done before the fight is won); there the next save after the fight keeps them
    if (!opts.quiet || !opts.quiet()) state.save();
  }
  function tickReply() {
    if (talk.replyOpen) {
      opts.replyUI.progress(1 - (now - talk.replyOpen.opened) / (talk.replyOpen.closes - talk.replyOpen.opened));
      if (now >= talk.replyOpen.closes) closeReply('timeout');
      return true;
    }
    if (pendingReply) {
      if (speaking()) return true;
      const p = pendingReply;
      pendingReply = null;
      talk.reply(p.id, p.done);
      return true;
    }
    if (replyTail.length) {
      // Reece's reply comes in as the prompt fades; the answer waits its turn
      if (speaking() && replyTail[0].kind !== 'reply') return true;
      if (speaking()) cutCurrent();
      const item = replyTail.shift();
      show(item.l, item.kind, item.extra || {});
      return true;
    }
    if (replyDone && !speaking()) {
      const d = replyDone;
      replyDone = null;
      d();
    }
    return false;
  }

  // ---------- 3. walk-and-talk runs ----------
  // { run, lines, i, legId, base, lastP, lastT, stop, cut: speaker | null, finished }
  let rs = null;
  let lateReply = null;
  const asLine = ([id]) => scriptLine(id);
  /**
   * A run's lines still to say: any lines carried from a run that was given up, then its own. A carried line stays owed
   * (in the state, so a reload keeps it) until it has been shown, whichever run shows it.
   */
  const linesOf = (run) => {
    state.carry = (state.carry || []).filter((id) => !said(id));
    const carried = state.carry.map((id) => scriptLine(id)).filter(Boolean).map((l) => ({ ...l, carried: true }));
    const own = run.lines.map(asLine).filter((l) => !state.carry.includes(l.id));
    return [...carried, ...own].filter((l) => !said(l.id));
  };
  /** A run is being given up: what it owes that states a fact for the first time goes to the front of the next run. */
  const carryFrom = (r, all) => {
    const owed = r.lines.slice(r.i).filter((l) => !said(l.id) && (all || l.must)).map((l) => l.id);
    if (owed.length) state.carry = [...new Set([...(state.carry || []), ...owed])];
    state.saveSaid();
  };
  function interruptRun() {
    if (!rs || rs.finished || rs.i === 0) return;
    const left = rs.lines.length - rs.i;
    // cut within its last two lines, or cut while playing out what was left at the end of its leg: dropped
    if (left <= 2 || state.isDone('leg:' + rs.legId)) {
      carryFrom(rs, false);
      finishRun();
      return;
    }
    rs.cut = rs.lines[rs.i - 1].speaker;
  }
  function finishRun() {
    if (!rs) return;
    rs.finished = true;
    state.markDone('run:' + rs.run.id);
    state.saveSaid();
  }
  /** Leaving a sandbox: whatever walking talk was going is dropped, an open reply closes unanswered, the screen clears. */
  talk.leave = () => {
    if (talk.replyOpen) {
      state.replies[talk.replyOpen.r.id] = 'skipped';
      talk.replyOpen = null;
      opts.replyUI.close();
    }
    beats.length = 0;
    replyTail.length = 0;
    replyDone = null;
    pendingReply = null;
    lateReply = null;
    // a run under way whose leg was walked to the end (he went straight on through an exit while its last lines were still
    // to come) is given up, and those lines land at the next stop: the front of the next run. A run on a leg he has not
    // finished (he turned off it into a branch) stays owed: when he is back on the leg it picks up where it stopped.
    if (rs && !rs.finished && rs.i > 0 && state.isDone('leg:' + rs.legId)) {
      carryFrom(rs, true);
      finishRun();
    }
    rs = null;
    for (const k of Object.keys(suspended)) delete suspended[k];
    still = 0;
    silentWalk = 0;
    offRoute = 0;
    if (current) current.until = Math.min(current.until, now);
    walkInfo = { leg: null, run: null, progress: 0, length: 0, moving: false, sandbox: null };
  };
  /**
   * Called every frame with where the player is on the map:
   * { leg: id | null, run: id | null, progress, length, moving, sandbox }. progress is metres along the leg (it only grows).
   */
  talk.walk = (w) => {
    walkInfo = w;
  };
  let walkInfo = { leg: null, run: null, progress: 0, length: 0, moving: false, sandbox: null };
  // runs left behind on a leg he walked off before it was finished: they pick up again if he comes back
  const suspended = {};
  const legDone = () => !!rs && state.isDone('leg:' + rs.legId);
  // where the run's talk must be over: the leg's end, or a set piece part-way along it (script/cues.js RUN_STOPS)
  const endOf = (w) => Math.min(w.length, rs && rs.stop ? rs.stop : w.length);
  const nearEnd = () => legDone() || (rs.legId === walkInfo.leg && walkInfo.progress >= endOf(walkInfo) - 6);
  /**
   * Should a beat that is about to start wait? Always for an open reply and its answer, and for a run on its last two
   * lines. A beat set off by ARRIVING somewhere (a trigger) also waits for whatever the run still owes once the leg is at
   * its end: the last lines land while the squad forms up. A beat the player asked for (a tap on a hotspot) does not.
   */
  talk.holding = (arrival) => !!talk.replyOpen || !!pendingReply || replyTail.length > 0 || !!replyDone
    || (!!rs && !rs.finished && rs.i > 0 && !rs.cut && rs.lines.length - rs.i <= 2)
    || !!lateReply
    || (!!arrival && !!rs && !rs.finished && rs.i > 0 && nearEnd())
    || (speaking() && current.kind === 'run' && !!rs && rs.finished);
  /** Lines still owed by a run whose leg is already walked (they come by the clock). */
  talk.owed = () => !!rs && !rs.finished && legDone();
  /** Something is waiting on the talk: lines still owed come by the clock, not by distance. */
  talk.hurry = false;
  function tickRun() {
    const w = walkInfo;
    const legOver = rs && !rs.finished && state.isDone('leg:' + rs.legId);
    if (rs && !rs.finished && rs.legId !== w.leg && !legOver && w.leg) {
      // he has left this leg for another before its run was through
      suspended[rs.legId] = rs;
      rs = null;
    }
    if (w.leg && suspended[w.leg] && (!rs || rs.finished)) {
      rs = suspended[w.leg];
      delete suspended[w.leg];
    }
    // a run that follows a set-up on its leg (the rail looked at, the wagon read) waits for it, or for him to walk past it
    const gate = w.run ? RUN_AFTER[w.run] : null;
    const gated = !!gate && ((gate.from && w.progress < gate.from) || (gate.after && !said(gate.after) && w.progress < gate.or));
    if (w.leg && w.run && !gated && (!rs || (rs.finished && rs.legId !== w.leg)) && !state.isDone('run:' + w.run)) {
      const run = RUN[w.run];
      const lines = linesOf(run);
      // about one line every 7 m. A run whose leg is stopped short by a set piece (script/cues.js RUN_STOPS) closes its
      // spacing to fit before it, never tighter than the 2.2 s gap at walking pace; whatever still does not fit lands at
      // the stop. A run with room to spare on its leg opens out to 8 m a line (3.2 s), so the walk is not silent at the end.
      const room = (run.stop ? Math.min(run.stop, w.length) : w.length) - 2 - w.progress;
      const fit = lines.length > 1 ? room / (lines.length - 1) : SPACING;
      const spacing = run.stop ? Math.min(SPACING, Math.max(5.5, fit)) : Math.min(WIDEST, Math.max(SPACING, fit));
      // and a short run on a long leg starts a few metres in, so the quiet is shared between the start and the end
      const lead = run.stop || (gate && gate.from) ? 0 : Math.min(4, Math.max(0, (room - (lines.length - 1) * spacing) / 2));
      // a run held back to a point on its leg starts the moment he reaches it
      const base = gate && gate.from ? w.progress - 0.8 : w.progress;
      rs = { run, lines, i: 0, legId: w.leg, base, lastP: w.progress, lastT: -10, t0: now, stop: run.stop, spacing, lead, cut: null, finished: false };
      // a run that was under way when he left this leg (into a branch, or a reload) goes on with the cut man's pick-up line
      const before = run.lines.filter(([id]) => said(id));
      if (before.length && lines.length) rs.cut = before[before.length - 1][1];
      if (!lines.length) finishRun();
    }
    if (!rs || rs.finished) return false;
    // off the leg with the leg unfinished (he wandered away): the run waits
    if (rs.legId !== w.leg && !legOver) return false;
    if (speaking() || lateReply) return true;
    if (rs.cut) {
      if (!w.moving && !talk.hurry) return false;
      // walking again: the man who was cut off picks it up with his pick-up line, once; after that he simply goes on.
      // Reece's own ("You were saying.") is said to the other man: it is his when the next line is somebody else's and that
      // man's own pick-up is spent. When Reece himself was cut, the next speaker picks it up.
      const next = rs.lines[rs.i];
      const who = rs.cut === 'reece' && next ? next.speaker : rs.cut;
      let p = PICKUPS.find((x) => x[1] === who && who !== 'reece' && !said(x[0]));
      if (!p && next && next.speaker !== 'reece') p = PICKUPS.find((x) => x[1] === 'reece' && !said(x[0]));
      rs.cut = null;
      if (p && opts.present(p[1])) {
        show({ id: p[0], speaker: p[1], text: p[2] }, 'pickup', { run: rs.run.id, thread: next ? next.thread : null });
        rs.lastP = w.progress;
        rs.lastT = now;
        return true;
      }
    }
    // the leg is walked (or its stop reached), or something is waiting: what is left comes by the clock
    const atEnd = legOver || talk.hurry || (rs.legId === w.leg && w.progress >= endOf(w) - 1.2);
    // the first line: a step into the leg, or a moment of walking on it (he may come at it from the side, or from its end)
    const due = rs.i === 0
      ? atEnd || w.progress - rs.base >= 0.8 + rs.lead || (w.moving && now - rs.t0 >= 1.2 + rs.lead / 2.5)
      : atEnd ? now - rs.lastT >= LEFTOVER_GAP
        // by distance; but a man who is walking and not getting anywhere along the leg (round a pond, back for a look)
        // still hears the next line before the quiet gets long
        : (w.progress - rs.lastP >= rs.spacing && now - rs.lastT >= MIN_GAP) || (w.moving && now - rs.lastT >= STALL_GAP);
    if (!due) return rs.i > 0 && rs.i < rs.lines.length;
    // a line whose speaker has not joined yet is passed over, and so is the answer to a question nobody asked
    let l = rs.lines[rs.i++];
    while (l && (!opts.present(l.speaker) || said(l.id))) {
      if (!opts.present(l.speaker) && /\?$/.test(l.text) && rs.lines[rs.i]) rs.i++;
      l = rs.lines[rs.i++];
    }
    if (l) {
      show(l, 'run', { run: rs.run.id });
      rs.lastP = w.progress;
      rs.lastT = now;
      // a reply hangs off this line: it opens when the line is up (its prompt is the line), or after it
      if (l.reply && !state.replies[l.reply]) lateReply = l.reply;
    }
    if (rs.i >= rs.lines.length) finishRun();
    return true;
  }
  talk.runState = () => rs;

  // ---------- 4 and 5. second pass and idle: one-shot queues, one line at a time ----------
  let still = 0;
  let silentWalk = 0;
  let offRoute = 0;
  let lastOdo = null;
  /** The next line of a queue that may be said now, or null. In order: a line waiting on its set-up holds the queue. */
  function nextOf(list) {
    for (const id of list || []) {
      if (said(id)) continue;
      const l = scriptLine(id);
      const g = GATES[id] || {};
      if (g.when && !holds(g.when, state)) continue;
      if (g.after && !said(g.after)) return null;
      if (!holds(l.if, state) || !presentOrMine(l.speaker)) continue;
      return l;
    }
    return null;
  }
  function tickMinor(dt) {
    const w = walkInfo;
    const ctx = opts.context();
    // how far he has walked off every leg (going back over ground, or wandering): the odometer, while off a leg
    if (lastOdo !== null && !w.leg && w.moving) offRoute += Math.max(0, ctx.odo - lastOdo);
    if (w.leg) offRoute = 0;
    lastOdo = ctx.odo;
    still = w.moving ? 0 : still + dt;
    silentWalk = w.moving && !speaking() ? silentWalk + dt : 0;
    // the aircraft is a scene that runs itself; its idle queue still plays between the beats while he sits
    const inAircraft = w.sandbox === 'aircraft' && !state.drop;
    if (opts.quiet && opts.quiet() && !inAircraft) return;
    if (speaking()) return;
    if (still >= IDLE_AFTER) {
      still = 0;
      const l = nextOf(IDLE[w.sandbox]);
      if (l) show(l, 'idle');
    } else if (silentWalk >= FILL_AFTER) {
      // walking over ground already walked: the second-pass lines, then the idle queue. On a leg whose run has been said
      // (the leg is longer than its talk): the idle queue. Each line once; when the queues are empty, quiet.
      const legTalked = !!w.leg && (!w.run || state.isDone('run:' + w.run));
      let l = null;
      if (offRoute >= OFF_ROUTE) l = nextOf(SECOND[w.sandbox]) || nextOf(IDLE[w.sandbox]);
      else if (legTalked) l = nextOf(IDLE[w.sandbox]);
      if (l) {
        silentWalk = 0;
        show(l, SECOND[w.sandbox] && SECOND[w.sandbox].includes(l.id) ? 'second' : 'idle');
      }
    }
  }

  // ---------- the clock ----------
  app.onTick((t, dt) => {
    now = t;
    if (current && now >= current.until && lastEnd < current.until) lastEnd = current.until;
    if (tickBeats()) return;
    if (lateReply && now >= lastBeatEnd + 3 && !talk.replyOpen && !pendingReply) {
      const id = lateReply;
      lateReply = null;
      talk.reply(id, null);
    }
    if (tickReply()) return;
    // nothing lower starts within a moment of a beat ending, so a beat's last line can breathe
    if (now < lastBeatEnd + 0.3) return;
    if (tickRun()) return;
    tickMinor(dt);
  });
  talk.speaking = speaking;
  talk.now = () => now;
  talk.names = SPEAKERS;
  return talk;
}
