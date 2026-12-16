// FIGHT RUNNER — what the action { fight: 'id' } does.
//
// It takes a fight from fights.js and runs it to its end, then hands control back to the sandbox's action list, exactly
// as { say } hands back when a line has been said. There are two ways to run one:
//
//   real         through the combat module (src/proto/combat, docs/COMBAT_MODULE.md), when one has been given to
//                createFightRunner as deps.combat. NOT WIRED YET: the module does not exist at the time of writing.
//                The shape of the hand-over is written out in real() below so that wiring it is filling in one function.
//   placeholder  the fight as a marked beat: the five men go to their entry positions, the contact lines are said, a
//                notice says a fight belongs here, the scripted mid-fight lines play in the order they would fall, the
//                enemies go down, the flags are set and the clear lines are said. Every fight in fights.js can be
//                walked through this way today, so the level is continuous end to end before any of them is real.
//
// Either way the level's own emitter hears 'fight:start', 'fight:firstShot', 'fight:clear' (and, from the real one,
// 'fight:pinned', 'fight:manDown', 'fight:reload' and the rest), and the state gets the fight's flags.
import { FIGHTS } from './fights.js';
import { SQUAD } from './squad.js';

export function createFightRunner(deps) {
  const { state, squad, ui, events } = deps;
  const runner = { active: null, mode: deps.combat ? 'real' : 'placeholder' };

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
    for (const r of t.replies) list.push({ reply: r.id });
    if (t.coverMe) list.push({ say: t.coverMe });
    for (const key of Object.keys(t.events || {})) list.push({ wait: 0.8 }, { say: t.events[key] });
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

  // The real hand-over, as it will be once src/proto/combat exists. Kept as a description, not dead code that pretends:
  //   const fight = deps.combat.createFight(deps.app, {
  //     heightAt: world.ground.heightAt, blocked: world.ground.blocked,
  //     coverFromLandscape: { L: world.ground.L, ...f.coverFromLandscape }, cover: f.cover, blockers: f.blockers,
  //     enemies: f.enemies, waves: f.waves, rules: f.rules, area: f.area,
  //     player: squad.men.reece, squad: SQUAD.filter((id) => id !== 'reece').map((id) => squad.men[id]), entry: f.entry,
  //   });
  //   fight.on('*', (name, data) => events.emit('fight:' + name, { id: f.id, ...data }));
  //   fight.on('firstShot', () => talk.beat(f.talk.firstShot));        fight.on('coverMe', first use -> f.talk.coverMe)
  //   fight.on('pinned' | 'reload' | 'manDown' | ..., () => bark(group))   one bark per 2.5 s, never the same twice
  //   fight.on('lull', () => talk.beat(next of f.talk.lulls))           fight.on('pinned', () => talk.closeReply())
  //   fight.on('clear', () => { fight.dispose(); handBack(); set flags; talk.beat(f.win.say, done); });
  //   fight.on('lost', () => { fight.dispose(); handBack(); world.load(f.sandbox, f.lose.restart); });
  function real(f, world, done) {
    console.warn(`fight ${f.id}: the combat module is not wired; playing the placeholder`);
    placeholder(f, world, done);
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
    takePositions(f);
    const finish = () => {
      runner.active = null;
      handBack();
      state.save();
      done();
    };
    return (runner.mode === 'real' ? real : placeholder)(f, world, finish);
  };
  return runner;
}
