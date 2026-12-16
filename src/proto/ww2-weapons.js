// The weapons of the WWII combat prototype, as data. One entry per weapon; the firing code in ww2.js and the sound in
// ww2-sound.js both read this table, so a rate of fire is stated once and the trigger, the tracers and the sound all keep it.
//
//   key      short id (also the name of the sound recipe in ww2-sound.js)
//   name     shown on the HUD and the Weapon button
//   mode     'semi' or 'auto'. Both repeat while the finger is held; semi is the deliberate cadence of aimed single shots.
//   rpm      rounds a minute. Shots are fired on a fixed interval of 60 / rpm seconds of simulation time.
//   mag      rounds in a clip or magazine;  reload: seconds to change it
//   damage   per round (a rifleman has 100)
//   spread   half-angle of the cone in radians: steady in cover, kneeling in the open, on the run
//   heat     added to spread per round fired in quick succession, and its ceiling. It cools at 2 a second.
//   recoil   camera nudge against each shot, in metres at full camera strength
//   range    metres within which it is effective (the aim reticle warns beyond it; rounds still fly further)
//   tap      rounds fired by a single tap on a hostile
//   tracer   every n-th round shows a tracer (1 = every round)
//   rate     the small tag on the HUD
export const PLAYER_WEAPONS = [
  {
    key: 'm1', name: 'M1 rifle', mode: 'semi', rpm: 165, mag: 8, reload: 2.0, damage: 60,
    range: 60, spread: { cover: 0.004, kneel: 0.026, run: 0.085 }, heat: { per: 0.004, max: 0.012 }, recoil: 0.07, tap: 2, tracer: 1, rate: 'semi · 8', ping: true,
  },
  {
    // 30-round box magazine (the 20-round box also existed; 30 chosen so a held burst lasts about 2.6 s)
    key: 'thompson', name: 'Thompson', mode: 'auto', rpm: 680, mag: 30, reload: 1.6, damage: 20,
    range: 24, spread: { cover: 0.03, kneel: 0.045, run: 0.1 }, heat: { per: 0.003, max: 0.03 }, recoil: 0.035, tap: 5, tracer: 1, rate: 'auto 680',
  },
  {
    key: 'bar', name: 'BAR', mode: 'auto', rpm: 520, mag: 20, reload: 2.8, damage: 48,
    range: 50, spread: { cover: 0.01, kneel: 0.035, run: 0.11 }, heat: { per: 0.005, max: 0.04 }, recoil: 0.1, tap: 3, tracer: 1, rate: 'auto 520',
  },
];

// The others. `every` is seconds between rounds, kept by an accumulator in the same way.
export const OTHER_WEAPONS = {
  // squadmates' M1s: slower than the player's, they are covering, not winning the fight
  squad: { key: 'm1', every: 0.85 },
  // the riflemen's bolt-action: a bolt to work between rounds
  bolt: { key: 'bolt', every: 1.7 },
  // the machine gun: 500 rounds a minute, in bursts
  mg: { key: 'mg', every: 60 / 500 },
};
