// FIGHT RUNNER — what the action { fight: 'id' } does.
//
// It takes a fight from fights.js and runs it to its end, then hands control back to the sandbox's action list, exactly
// as { say } hands back when a line has been said. There are two ways to run one:
//
//   real         through the combat module (src/proto/combat, docs/COMBAT_MODULE.md), when one has been given to
//                createFightRunner as deps.combat and the fight has a `combat` block: the level's features restated as
//                cover, the five men lent to it, its events re-emitted, its bark moments answered with the script's barks.
//   placeholder  the fight as a marked beat: the five men go to their entry positions, the contact lines are said, a
//                notice says a fight belongs here, the scripted mid-fight lines play in the order they would fall, the
//                enemies go down, the flags are set and the clear lines are said. Every fight in fights.js can be
//                walked through this way today, so the level is continuous end to end before any of them is real.
//
// Either way the level's own emitter hears 'fight:start', 'fight:firstShot', 'fight:clear' (and, from the real one,
// 'fight:pinned', 'fight:manDown', 'fight:reload' and the rest), and the state gets the fight's flags.
import { FIGHTS } from './fights.js';
import { SQUAD } from './squad.js';
import * as SCRIPT from './script/index.js';

// read from the script by name, so a name the script does not export (yet, or any more) is an empty list and not a build error
const { RUN, SPEAKERS, holds } = SCRIPT;
const BARKS = SCRIPT.BARKS || {};
const BARK_VARIANTS = SCRIPT.BARK_VARIANTS || [];
const LULLS = SCRIPT.LULLS || [];
const known = (ids) => ids.filter((id) => SCRIPT.line(id));
// a fight's in-a-lull exchanges: named by id (the first script), or the script's own list for this fight ({ fight: id })
const lullsOf = (f) => (Array.isArray(f.talk.lulls) ? f.talk.lulls.map((id) => RUN[id]).filter(Boolean) : LULLS.filter((u) => u.fight === f.id));

export function createFightRunner(deps) {
  const { app, state, squad, talk, ui, events } = deps;
  // mode: 'real' when a combat module was handed in; a fight without a `combat` block always plays as a placeholder
  const runner = { active: null, fight: null, last: null, mode: deps.combat ? 'real' : 'placeholder' };

  /** The five men to their entry positions; the four stop following until the fight hands them back. */
  const takePositions = (f) => {
    squad.following = false;
    for (const id of SQUAD) {
      const m = squad.men[id];
      const at = f.entry[id];
      if (!at || !m.joined || id === 'reece') continue;
      m.goTo(at[0], at[1]);
    }
  };
  const handBack = () => {
    squad.following = true;
    for (const id of SQUAD) squad.men[id].stance = 'stand';
  };

  function placeholder(f, world, done) {
    const t = f.talk;
    const list = [];
    list.push({ event: 'fight:start', data: { id: f.id, placeholder: true } });
    if (t.contact.length) list.push({ say: t.contact });
    list.push({ event: 'fight:firstShot', data: { id: f.id } });
    if (t.firstShot.length) list.push({ say: t.firstShot });
    list.push({ toast: `Fight goes here: ${f.name} (${f.size}). Placeholder` });
    for (const r of t.replies) if (!/lull/.test(r.when || '')) list.push({ reply: r.id });
    if (t.coverMe) list.push({ say: t.coverMe });
    // the scripted moments of the fight, in the order they would fall: a list of line ids, or { say, if }
    for (const key of Object.keys(t.events || {})) {
      const ev = t.events[key];
      const say = Array.isArray(ev) ? ev : ev.say;
      list.push({ wait: 0.8 }, { event: 'fight:' + key.replace(/[#:].*$/, ''), data: { id: f.id, placeholder: true } });
      list.push(Array.isArray(ev) || !ev.if ? { say } : { if: ev.if, do: [{ say }] });
    }
    // the in-a-lull exchanges this fight owns, and the reply that hangs off one of them
    for (const u of Array.isArray(t.lulls) ? [] : lullsOf(f)) {
      list.push({ wait: 0.6 }, { say: known(u.lines.map((l) => l[0])) });
      if (u.reply) list.push({ reply: u.reply });
    }
    list.push({ wait: 1.0 });
    for (const e of f.enemies) if (e.figure) list.push({ figure: e.figure, state: 'down' });
    list.push({ prop: `${f.id}Note`, state: 'hide' });
    for (const flag of f.win.sets) list.push({ set: flag });
    if (f.noise) list.push({ set: 'noise' });
    list.push({ event: 'fight:clear', data: { id: f.id } });
    if (f.win.say.length) list.push({ say: f.win.say });
    for (const a of f.win.then || []) list.push(a);
    world.run(list, done);
  }

  // ---------- barks: the module says WHEN, the script says WHAT ----------
  // The module's own lines are never shown. Each of its bark keys names a group of the script's barks (BARKS); one bark
  // at most every 2.5 s, never the same line twice running, and never over a scripted line.
  const GROUP = {
    pinned: 'pinned', clip: 'reload', enemyDown: 'hit', cover: 'move', coverGround: 'move', bound0: 'move', bound1: 'move',
    allyHit: 'manDown', covering: 'coverMe', dragged: 'revived', restart: 'revived', near: 'noShot', gunSilenced: 'hit', dig: 'digging',
  };
  let lastBark = { t: -10, id: null };
  const bark = (f, group) => {
    const allow = f.talk.barks && f.talk.barks[group];
    if (!allow || talk.speaking() || talk.busy() || app.time - lastBark.t < 2.5) return;
    let pool = BARKS[group] || [];
    if (Array.isArray(allow)) pool = pool.filter(([id]) => allow.includes(id));
    // the corporal's own lines and captions are his: a squadmate who is down does not speak
    pool = pool.filter(([id, who]) => who === 'reece' || who === 'caption' || (squad.men[who] && squad.men[who].joined));
    // never twice: a bark that has been heard is out of the pool for the rest of the play-through, and when a pool is
    // used up that moment passes in silence (the fight's own sound carries it)
    pool = pool.filter(([id]) => !talk.wasSaid(id) && !BARK_VARIANTS.some((x) => x.bark === id && talk.wasSaid(x.id)));
    if (!pool.length) return;
    let [id] = pool[Math.floor(app.rng() * pool.length)];
    const v = BARK_VARIANTS.find((x) => x.bark === id && holds(x.if, state));
    // the variant is said in place of the bark: both are then spent
    if (v) {
      state.markDone('said:' + id);
      id = v.id;
    }
    lastBark = { t: app.time, id };
    talk.beat([id]);
  };

  // ---------- the real fight, on the combat module ----------
  function real(f, world, done) {
    const C = deps.combat;
    const c = f.combat;
    const g = world.ground;
    const reece = squad.men.reece;
    const others = SQUAD.filter((id) => id !== 'reece' && squad.men[id].joined);
    const covers = C.coverFromLandscape(c.features, { heightAt: g.heightAt, axis: c.axis, bounds: f.area });
    const made = [];
    const fig = (id) => world.props && world.props.items[id];
    let fight = null;
    let hudPanel = null;
    let tick = null;
    let lull = 0;
    let saidFirst = false;
    let saidCoverMe = false;
    const P = deps.P;
    const begin = () => {
      // the standing figures are the same men the module now builds for itself, armed
      for (const e of f.enemies) if (e.figure && fig(e.figure)) fig(e.figure).set('gone');
      if (fig(`${f.id}Note`)) fig(`${f.id}Note`).set('hide');
      const snd = deps.sound ? deps.sound() : null;
      fight = C.createFight(app, {
        heightAt: g.heightAt,
        blocked: g.blocked,
        bounds: f.area,
        axis: c.axis,
        covers,
        blockers: c.blockers || [],
        player: { ch: reece },
        squad: others.map((id) => ({ ch: squad.men[id], name: SPEAKERS[id], color: deps.colorOf ? deps.colorOf(id) : '#cfd6c0' })),
        makeEnemy: (kind, x, z) => {
          const ch = squad.figure('sentry', x, z, 0, { armed: true });
          made.push(ch);
          return ch;
        },
        enemies: c.enemies,
        guns: (c.guns || []).map((gun) => ({
          ...gun,
          at: { x: gun.at[0], z: gun.at[1] },
          muzzle: { x: gun.muzzle[0], y: g.heightAt(gun.muzzle[0], gun.muzzle[1]) + (gun.up ?? 0.9), z: gun.muzzle[1] },
        })),
        waves: c.waves || [],
        objectives: c.objectives,
        // the Thompson, as the owner asked; the others are on keys 2 and 3
        weapon: 'thompson',
        onDown: c.onDown || 'restart',
        sound: snd,
        feel: 0.4,
        colors: {
          tracerPlayer: P.fire[4], tracerEnemy: P.fire[3], flash: P.fire[4], flashLight: P.fire[3],
          dirt: [P.mud[6], P.mud[5]], chip: [P.sky[5], P.sky[4]], warn: P.fire[2], pale: P.sky[6], squad: P.sky[5], hot: P.fire[3],
        },
        tuning: c.tuning || {},
        bark: ({ key }) => {
          if (key === 'covering' && !saidCoverMe && f.talk.coverMe) {
            saidCoverMe = true;
            if (!talk.busy() && known(f.talk.coverMe).length) talk.beat(known(f.talk.coverMe));
            return;
          }
          if (key === 'quiet' && lullsOf(f).length && !talk.busy() && !talk.speaking()) {
            const all = lullsOf(f);
            const run = all[lull++ % all.length];
            const ids = known(run.lines.map((l) => l[0]));
            if (ids.length) talk.beat(ids);
            return;
          }
          if (GROUP[key]) bark(f, GROUP[key]);
        },
      });
      runner.fight = fight;
      hudPanel = C.createFightHud(fight, { parent: document.getElementById('game') || document.body, accent: deps.accent || '#e07a26', top: innerWidth < 600 ? 152 : 64 });
      if (deps.hint) deps.hint('tap ground or cover to move · tap a man to fire at him · touch and hold to fire that way');
      for (const name of ['contact', 'pinned', 'unpinned', 'hit', 'manDown', 'recovered', 'enemyDown', 'gunSilenced', 'reload', 'wave', 'cover', 'objective', 'lost']) {
        fight.on(name, (data) => events.emit('fight:' + name, { id: f.id }));
      }
      // the first exchange of fire: the scripted line for it
      const first = () => {
        if (saidFirst) return;
        saidFirst = true;
        events.emit('fight:firstShot', { id: f.id });
        if (known(f.talk.firstShot).length) talk.beat(known(f.talk.firstShot));
        for (const key of Object.keys(f.talk.events || {})) if (/#1$/.test(key) && known(f.talk.events[key]).length) talk.beat(known(f.talk.events[key]));
      };
      fight.on('contact', first);
      fight.on('enemyHit', first);
      fight.on('hit', first);
      // no reply while pinned: one that is open closes with its default
      fight.on('pinned', () => {
        if (talk.replyOpen) talk.replyOpen.closes = 0;
      });
      fight.on('manDown', ({ who }) => bark(f, 'manDown'));
      fight.on('enemyDown', () => {
        const left = fight.state.hostiles;
        for (const key of Object.keys(f.talk.events || {})) {
          const m = /^left:(\d+)$/.exec(key);
          if (m && +m[1] === left) talk.beat(f.talk.events[key]);
        }
      });
      fight.on('won', (stats) => {
        runner.last = { id: f.id, ...stats };
        // never from inside update: the fight is taken down on the next frame
        runner.ending = true;
      });
      tick = (t, dt) => {
        if (runner.ending) {
          runner.ending = false;
          end();
          return;
        }
        fight.update(dt);
        hudPanel.update();
      };
      app.onTick(tick);
      events.emit('fight:start', { id: f.id, real: true });
    };
    const end = () => {
      const at = app.ticks.indexOf(tick);
      if (at >= 0) app.ticks.splice(at, 1);
      hudPanel.dispose();
      fight.dispose();
      if (deps.hint) deps.hint(null);
      runner.fight = null;
      // the module takes its men off the scene; their geometry is ours to free
      for (const ch of made) ch.model.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      // the fallen lie where the sandbox had them standing
      for (const e of f.enemies) if (e.figure && fig(e.figure)) { fig(e.figure).set('back'); fig(e.figure).set('down'); }
      for (const id of SQUAD) squad.shoulder(squad.men[id]);
      const list = [{ prop: `${f.id}Note`, state: 'hide' }];
      for (const flag of f.win.sets) list.push({ set: flag });
      if (f.noise) list.push({ set: 'noise' });
      list.push({ event: 'fight:clear', data: { id: f.id } });
      // the count-off is heard after the first fight only (a line is never said twice); later fights go straight to their own clear lines
      if (f.talk.barks && f.talk.barks.clear) list.push({ say: ['K.38', 'K.39'] });
      if (f.win.say.length) list.push({ say: f.win.say });
      for (const a of f.win.then || []) list.push(a);
      world.run(list, done);
    };
    // the lines that call the fight come first (and the reply that belongs to its opening); then the module has it
    const opening = [];
    if (f.talk.contact.length) opening.push({ say: f.talk.contact });
    for (const r of f.talk.replies) opening.push({ reply: r.id });
    world.run(opening, begin);
  }

  /** Run a fight; `done` is called when it is won. A fight already won is skipped. */
  runner.run = (id, world, done) => {
    const f = FIGHTS[id];
    if (!f || f.notBuilt) {
      console.warn('fight-runner: no such fight', id);
      return done();
    }
    if (f.win.sets.every((flag) => state.flags[flag])) return done();
    runner.active = id;
    ui.objective(f.objective.text);
    const isReal = runner.mode === 'real' && !!f.combat;
    runner.real = isReal;
    if (!isReal) takePositions(f);
    else squad.following = false;
    const finish = () => {
      runner.active = null;
      handBack();
      state.save();
      done();
    };
    return (isReal ? real : placeholder)(f, world, finish);
  };
  return runner;
}
