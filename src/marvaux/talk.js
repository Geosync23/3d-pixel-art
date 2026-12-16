// TALK — one speech channel for the whole squad, and everything that feeds it.
//
// Nobody ever talks over anybody. In order of priority:
//   1. scripted beats          talk.beat(['2.15', '2.15a'], done)      cut a run at once, in the middle of a bubble if need be
//   2. a reply moment          talk.reply('R05', done)                 prompt, two or three tap targets, an answer
//   3. walk-and-talk runs      talk.walk({ leg, run, progress, ... })   paced by DISTANCE walked along the leg, not by the clock
//   4. filler when walking     second-pass run for the sandbox, then idle exchanges, so no walk is ever silent
//   5. idle exchanges          after twelve seconds standing still
// Time is the simulation clock (app.time), so a headless run that steps the clock gets the same talk as a person does.
//
// Pacing rules (docs/WW2_CAMPAIGN.md section 10): a run releases a line about every 7 m and never less than 2.2 s after the
// last; lines left when the leg ends play 2.6 s apart; a run cut by a beat resumes with the cut speaker's pick-up line
// unless it was within its last two lines, in which case it is dropped.
import { line as scriptLine, RUN, REPLY, NOTICE, PICKUPS, IDLES, SECOND_PASS, VARIANTS, SPEAKERS, THREADS, holds } from './script/index.js';

const SPACING = 7;          // metres between run lines
const MIN_GAP = 2.2;        // seconds between run lines
const LEFTOVER_GAP = 2.6;   // seconds between lines left over at the end of a leg
const STALL_GAP = 3.6;      // seconds of walking without progress before the next run line comes anyway
const IDLE_AFTER = 12;      // seconds standing still before an idle exchange
const FILL_AFTER = 2.0;     // seconds of silent walking before filler starts
const words = (text) => text.split(/\s+/).filter(Boolean).length;
/** How long a line stays up: long enough to read, short enough that the next one is due. */
export const readTime = (text, kind) => Math.min(7, Math.max(kind === 'run' || kind === 'idle' || kind === 'pickup' ? 1.7 : 1.9, 0.85 + words(text) * 0.3));

/**
 * opts: state, present(speakerId) -> bool, onLine(entry) (draws the bubble), onObjective(text), replyUI { open, close },
 *       context() -> { sandbox, leg, progress, odo, moving } for the transcript.
 */
export function createTalk(app, opts) {
  const { state } = opts;
  const talk = { transcript: [], current: null, replyOpen: null };
  let now = 0;
  // the line on screen: { entry, until }
  let current = null;
  let lastEnd = -10;
  const speaking = () => current && now < current.until;

  // ---------- showing one line ----------
  // NOTHING IS SAID TWICE. Every line with an id is one-shot for the save: it is noted in the state when it is shown
  // (so it holds across reloads, coming back into a sandbox, a branch out and back, a fight begun again), and a line
  // that has been said is never shown again, whoever asks for it. The queues below also leave said lines out when they
  // are built, so an exchange does not stall on one.
  const wasSaid = (id) => !!id && state.isDone('said:' + id);
  talk.wasSaid = wasSaid;
  function show(l, kind, extra = {}) {
    if (wasSaid(l.id)) return 0;
    if (l.id) state.markDone('said:' + l.id);
    const ctx = opts.context();
    const entry = {
      t: +now.toFixed(2), id: l.id || null, speaker: l.speaker, text: l.text, kind,
      // the thread a line belongs to (a story the men come back to), so one thread can be read straight through
      thread: l.thread || extra.thread || null,
      sandbox: ctx.sandbox, leg: ctx.leg, progress: ctx.progress === null ? null : +ctx.progress.toFixed(1), odo: +ctx.odo.toFixed(1), ...extra,
    };
    const dur = readTime(l.text, kind);
    // a line that starts while another is still up overlaps it: that must never happen, and the check counts them
    if (speaking()) entry.overlap = true;
    current = { entry, until: now + dur, kind };
    talk.current = current;
    talk.transcript.push(entry);
    if (l.m) opts.onObjective(l.m);
    if (opts.events) opts.events.emit('line', { speaker: l.speaker, kind });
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

  // ---------- 1. beats ----------
  const beats = [];
  /** Queue a scripted exchange. ids are line ids; lines whose condition fails or whose speaker is absent are skipped. */
  talk.beat = (ids, done) => {
    const lines = [];
    for (const id of ids) {
      const l = scriptLine(id);
      if (!l) throw new Error(`talk.beat: no line ${id}`);
      if (!holds(l.if, state) || wasSaid(id)) continue;
      // tally variants: a V line may replace this one or sit before or after it
      const before = VARIANTS.filter((v) => v.line === id && v.where === 'before' && holds(v.if, state));
      const replace = VARIANTS.find((v) => v.line === id && v.where === 'replaces' && holds(v.if, state));
      const after = VARIANTS.filter((v) => v.line === id && v.where === 'after' && holds(v.if, state));
      lines.push(...[...before, replace || l, ...after].filter((x) => !wasSaid(x.id)));
    }
    beats.push({ lines, i: 0, done });
    interruptRun();
    stopMinor();
    if (talk.replyOpen) closeReply('beat');
  };
  talk.busy = () => beats.length > 0 || !!talk.replyOpen || replyTail.length > 0 || !!pendingReply || !!replyDone || !!lateReply;
  function tickBeats() {
    const b = beats[0];
    if (!b) return false;
    // a beat cuts walking talk in mid-bubble; it lets a reply, an answer or a noticing line finish
    if (speaking() && ['run', 'idle', 'pickup'].includes(current.kind)) cutCurrent();
    if (speaking() || now < lastEnd + 0.22) return true;
    if (b.i < b.lines.length) {
      const l = b.lines[b.i++];
      show(l, l.speaker === 'caption' ? 'caption' : 'beat');
      return true;
    }
    beats.shift();
    lastBeatEnd = now;
    if (b.done) b.done();
    return beats.length > 0;
  }
  let lastBeatEnd = -10;

  // ---------- 2. replies ----------
  // lines owed after a choice: Reece's reply, then the answer
  const replyTail = [];
  let replyDone = null;
  let pendingReply = null;
  /** Open a reply moment. The game goes on; it closes on a tap or on its timeout. */
  talk.reply = (id, done) => {
    const r = REPLY[id];
    if (!r) throw new Error(`talk.reply: no reply ${id}`);
    // never more than one at a time: a moment that would open during another is skipped
    if (talk.replyOpen || state.replies[id]) {
      if (done) done();
      return;
    }
    // a prompt of its own must wait for the line before it to finish: nobody talks over anybody
    if (r.prompt.text && speaking()) {
      pendingReply = { id, done };
      return;
    }
    replyDone = done || null;
    const ctx = opts.context();
    const timeout = r.pressure ? 2.5 : ctx.moving ? 4 : 6;
    // a prompt of its own is spoken first; a prompt that was the last line said is already on screen
    let promptDur = 0;
    if (r.prompt.text) promptDur = show({ id: `${id}.prompt`, speaker: r.prompt.speaker, text: r.prompt.text }, 'prompt');
    talk.replyOpen = { r, opened: now, closes: now + timeout + promptDur * 0.35, timeout };
    opts.replyUI.open(r, (key) => choose(key));
    if (opts.events) opts.events.emit('reply:open', { id });
  };
  function choose(key) {
    const ro = talk.replyOpen;
    if (!ro) return;
    const o = ro.r.options.find((x) => x.key === key);
    if (!o) return;
    state.replies[ro.r.id] = key;
    if (opts.events) opts.events.emit('reply:choose', { id: ro.r.id, key });
    for (const k of Object.keys(o.moves)) state.tally[k] += o.moves[k];
    // an option's button is short; what he then says may be a fuller line of the script (o.says)
    const full = o.says ? scriptLine(o.says) : null;
    replyTail.push({ l: full && !wasSaid(full.id) ? full : { id: `${ro.r.id}${key}`, speaker: 'reece', text: o.text }, kind: 'reply', extra: { tag: o.tag } });
    replyTail.push({ l: { id: `${ro.r.id}${key}.answer`, speaker: o.answer.speaker, text: o.answer.text }, kind: 'answer' });
    endReply();
  }
  talk.choose = choose;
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
    if (d.option) return choose(d.option);
    state.replies[ro.r.id] = 'silence';
    // somebody notices the silence, once: the same remark is not made again
    if (d.notice && !wasSaid(d.notice)) replyTail.push({ l: NOTICE[d.notice], kind: 'notice' });
    else if (d.notice) { /* said before: the silence stands */ }
    else if (d.line) replyTail.push({ l: { id: `${ro.r.id}.default`, ...d.line }, kind: 'notice' });
    else if (d.then) replyTail.push({ l: scriptLine(d.then), kind: 'beat' });
    endReply();
  }
  function endReply() {
    talk.replyOpen = null;
    opts.replyUI.close();
    state.save();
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
  // { run, lines, i, legId, base, lastP, lastT, spacing, cut: speaker | null, finished }
  let rs = null;
  let pickupTurn = 0;
  // A run's lines. Either its own fixed lines (run.lines), or, for a run that names threads, the NEXT unplayed beats of
  // those threads: { threads: ['letter', 'joe'], take: 6 } draws up to six lines, thread by thread in the order given
  // ({ take: { letter: 4, joe: 2 } } to split it), so a conversation goes on from where it stopped on an earlier leg
  // instead of each leg owning a topic. A thread line is [id, speaker, text, { if, with }]: `if` a condition on the
  // state, `with: n` keeps it with the n lines after it (a question is not drawn without its answer).
  const drawThread = (name, n) => {
    const out = [];
    const list = THREADS[name] || [];
    for (let i = 0; i < list.length && out.length < n; i++) {
      const [id, speaker, text, o = {}] = list[i];
      if (wasSaid(id) || !holds(o.if, state)) continue;
      const group = [{ id, speaker, text, thread: name }];
      for (let k = 1; k <= (o.with || 0) && list[i + k]; k++) group.push({ id: list[i + k][0], speaker: list[i + k][1], text: list[i + k][2], thread: name });
      i += o.with || 0;
      out.push(...group.filter((l) => !wasSaid(l.id)));
    }
    return out;
  };
  talk.threadLeft = (name) => (THREADS[name] || []).filter(([id]) => !wasSaid(id)).length;
  const linesOf = (run) => {
    const out = [];
    const tag = run.thread || run.pair || null;
    for (const id of run.opens || []) out.push({ ...scriptLine(id), thread: scriptLine(id).thread || tag });
    for (const [id, speaker, text] of run.lines || []) out.push({ id, speaker, text, thread: tag });
    for (const name of run.threads || []) {
      const n = typeof run.take === 'object' ? run.take[name] ?? 0 : Math.max(0, (run.take ?? 6) - out.filter((l) => l.fromThread).length);
      out.push(...drawThread(name, n).map((l) => ({ ...l, fromThread: true })));
    }
    return out.filter((l) => !wasSaid(l.id));
  };
  function interruptRun() {
    if (!rs || rs.finished || rs.i === 0) return;
    const left = rs.lines.length - rs.i;
    // cut within its last two lines, or cut while playing out what was left at the end of its leg: dropped
    if (left <= 2 || state.isDone('leg:' + rs.legId)) {
      finishRun(true);
      return;
    }
    rs.cut = rs.lines[rs.i - 1].speaker;
  }
  function finishRun(dropped) {
    if (!rs) return;
    rs.finished = true;
    state.markDone('run:' + rs.run.id);
    // a reply that hangs off a run never opens within three seconds of a scripted beat: it waits its moment
    if (!dropped && rs.run.reply && !state.replies[rs.run.reply]) lateReply = rs.run.reply;
  }
  let lateReply = null;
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
    // a run that had not said a line yet is still owed when he comes back to its leg
    if (rs && !rs.finished && rs.i > 0) finishRun(true);
    rs = null;
    for (const k of Object.keys(suspended)) delete suspended[k];
    minor = null;
    still = 0;
    silentWalk = 0;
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
  const nearEnd = () => legDone() || (rs.legId === walkInfo.leg && walkInfo.progress >= walkInfo.length - 6);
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
    if (w.leg && w.run && (!rs || (rs.finished && rs.legId !== w.leg)) && !state.isDone('run:' + w.run)) {
      const run = RUN[w.run];
      const lines = linesOf(run);
      // the lines are spread over what is left of the leg, never tighter than the minimum gap allows at walking pace
      const room = Math.max(0, w.length - w.progress - 1);
      const spacing = lines.length > 1 ? Math.min(SPACING, Math.max(5.5, room / (lines.length - 1))) : SPACING;
      rs = { run, lines, i: 0, legId: w.leg, base: w.progress, lastP: w.progress, lastT: -10, spacing, cut: null, finished: lines.length === 0 };
      stopMinor();
    }
    if (!rs || rs.finished) return false;
    // off the leg with the leg unfinished (he wandered away): the run waits
    if (rs.legId !== w.leg && !legOver) return false;
    if (speaking()) return true;
    if (rs.cut) {
      if (!w.moving && !talk.hurry) return false;
      // walking again: the man who was cut off picks it up
      // each pick-up line once; when a man has used his, he simply goes on
      const mine = PICKUPS.filter((p) => p[1] === rs.cut && !wasSaid(p[0]));
      const p = mine[0];
      rs.cut = null;
      if (p && opts.present(p[1])) {
        show({ id: p[0], speaker: p[1], text: p[2] }, 'pickup', { run: rs.run.id });
        rs.lastP = w.progress;
        rs.lastT = now;
        return true;
      }
    }
    // the leg is walked, or something is waiting: what is left comes by the clock
    const atEnd = legOver || talk.hurry || (rs.legId === w.leg && w.progress >= w.length - 1.2);
    const due = rs.i === 0
      ? atEnd || w.progress - rs.base >= 0.8
      : atEnd ? now - rs.lastT >= LEFTOVER_GAP
        // by distance; but a man who is walking and not getting anywhere along the leg (round a pond, back for a look)
        // still hears the next line before the quiet gets long
        : (w.progress - rs.lastP >= rs.spacing && now - rs.lastT >= MIN_GAP) || (w.moving && now - rs.lastT >= STALL_GAP);
    if (!due) return rs.i > 0 && rs.i < rs.lines.length;
    // a line whose speaker has not joined yet is passed over
    let l = rs.lines[rs.i++];
    while (l && !opts.present(l.speaker)) l = rs.lines[rs.i++];
    if (l) {
      stopMinor();
      show(l, 'run', { run: rs.run.id, thread: l.thread });
      rs.lastP = w.progress;
      rs.lastT = now;
    }
    if (rs.i >= rs.lines.length) finishRun(false);
    return true;
  }
  talk.runState = () => rs;

  // ---------- 4 and 5. filler and idle: short exchanges paced by the clock ----------
  let minor = null;
  let still = 0;
  let silentWalk = 0;
  const stopMinor = () => {
    minor = null;
  };
  function startMinor(run, kind) {
    const lines = run.lines.map(([id, speaker, text]) => ({ id, speaker, text, thread: run.thread || (kind === 'idle' ? 'idle' : run.pair) || null })).filter((l) => !wasSaid(l.id));
    if (!lines.length || !lines.every((l) => opts.present(l.speaker))) return false;
    minor = { run, lines, i: 0, kind, nextAt: now };
    return true;
  }
  function nextIdle() {
    // ONE-SHOT: each idle exchange is heard once in a play-through, and when they have all been heard the men are quiet.
    // An exchange may be keyed to a place and a point in the story: { sandbox: 'line' | ['line', 'points'], if: 'cond' };
    // the first one in the list that fits, whose speakers are all here, is the one that plays.
    const w = walkInfo;
    for (const run of IDLES) {
      if (state.isDone('run:' + run.id)) continue;
      if (run.sandbox && ![].concat(run.sandbox).includes(w.sandbox)) continue;
      if (!holds(run.if, state)) continue;
      if (startMinor(run, 'idle')) {
        state.markDone('run:' + run.id);
        return true;
      }
    }
    return false;
  }
  function tickMinor(dt) {
    const w = walkInfo;
    if (minor) {
      if (speaking() || now < minor.nextAt) return;
      if (minor.i >= minor.lines.length) {
        minor = null;
        return;
      }
      const l = minor.lines[minor.i++];
      const dur = show(l, minor.kind === 'second' ? 'run' : 'idle', { run: minor.run.id, thread: l.thread });
      minor.nextAt = now + Math.max(dur + 0.3, minor.kind === 'second' ? LEFTOVER_GAP : 2.4);
      return;
    }
    still = w.moving ? 0 : still + dt;
    silentWalk = w.moving && !speaking() ? silentWalk + dt : 0;
    if (opts.quiet && opts.quiet()) return;
    if (still >= IDLE_AFTER) {
      still = 0;
      nextIdle();
    } else if (silentWalk >= FILL_AFTER) {
      silentWalk = 0;
      // a leg already walked gets the sandbox's second-pass run once; after that, the idle rotation covers the walking
      const second = SECOND_PASS.find((r) => r.sandbox === w.sandbox && !state.isDone('run:' + r.id));
      if (second && w.wandering && startMinor(second, 'second')) state.markDone('run:' + second.id);
      else nextIdle();
    }
  }

  // ---------- the clock ----------
  app.onTick((t, dt) => {
    now = t;
    if (current && now >= current.until && lastEnd < current.until) lastEnd = current.until;
    if (tickBeats()) return;
    if (lateReply && now >= lastBeatEnd + 3 && !talk.replyOpen) {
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
