// MARVAUX HALT — every fight before the train, as DATA.
//
// Written against the interface the combat module is being cut to (docs/COMBAT_MODULE.md, src/proto/combat/):
//   createFight(app, { heightAt, blocked, cover | coverFromLandscape, enemies, waves, player, squad, events, ... })
// so that wiring a fight is: hand this object over, borrow the five men, listen to its events, and take them back.
// Nothing here imports the combat module or three.js; coordinates are the sandbox's own (metres, x east, z south).
//
// A fight:
//   id, sandbox        which sandbox it happens in; the action { fight: id } in that sandbox's data starts it
//   size               'tutorial' | 'brief' | 'decent' | 'set piece' (the document's words; a budget, not a rule)
//   area               the rect the fight may use (the camera and the enemy stay inside it)
//   entry              where the five men stand when it starts: { reece: [x, z], pryce, lofty, joe, taff }
//                      (the men walk there from wherever the talk left them; the module borrows them from here)
//   coverFromLandscape which landscape features become cover without being listed: boundary kinds, ditches, lane
//                      banks, and L.prop kinds. { banks: 'tall', walls: 'tall', ditch: 'ground', props: { trough: 'low' } }
//   cover              explicit cover the script calls for: { kind: 'tall' | 'low' | 'ground' | 'foxhole', what, at | line
//                      | rect, soft (Taff digs in 3 s), taken (cover only once this enemy group is down) }
//   blockers           rects that stop rounds and men (buildings, lorries); lorries let rounds pass under: { under: true }
//   enemies            { id, role, at: [x, z], up (metres above ground, for the loft), faces, cover, wave, weapon,
//                        behaviour, figure (the id of the standing figure in the sandbox's props that this man IS) }
//   waves              { id, when: 'start' | 'down:<n>' | 'time:<s>' | 'event:<name>', enemies: [ids], from: [x, z] }
//   rules              anything particular: the flak gun's fire cycle, the loft pinning the yard
//   objective          { type: 'clear' | 'silence' | 'reach', text (the build's wording), target }
//   win                { sets: [flags], say: [line ids, said when it is over], then: [actions for the sandbox to run] }
//   lose               { restart: the sandbox entry to load again, clears: [flags to drop] }: all five down, or Reece
//                      down with nobody free to reach him. The fight starts again from its entry, the talk does not replay
//   talk               which script lines fire on which fight events. Lines are said through the talk runner (one
//                      speech channel); barks are groups in script/more.js (BARKS), rate-limited to one per 2.5 s.
//       contact        said when the fight is called (before the first shot); [M] lines set the objective
//       firstShot      said on the first round fired by either side
//       coverMe        the scripted line for the FIRST use of Cover me (after that, the coverMe bark group)
//       events         { '<fight event>': [line ids] }  scripted lines tied to a moment only this fight has
//       barks          { move, coverMe, pinned, reload, noShot, target, hit, manDown, revived, digging, clear }:
//                      true to use the group, or a list of bark ids to narrow it
//       lulls          in-cover exchanges (LULLS in script/more.js): nobody has fired for 4 s and the player is in cover
//       replies        reply moments inside the fight: { id, when: '<event>' }. Under pressure: 2.5 s, two options
//       clear          said when the last enemy is down (after the clear bark)
//   suspend            what stands aside while it runs: walk-and-talk runs are cut (the speaker says his pick-up line
//                      when walking resumes and the run goes on from the next line), idle exchanges stop, hotspots
//                      close, and reply moments obey 'noReplyWhilePinned': a reply never opens, and an open one closes
//                      with its default, while the player is pinned (the document's rule)
//   noise              true where the document says the fight costs noise (a later sandbox reads the flag)
//
// Events the runner expects from the module (and re-emits on the level's own emitter as 'fight:<name>'):
//   start, firstShot, pinned { who }, unpinned, manDown { who }, revived { who }, reload { who }, coverMe { first },
//   enemyDown { id, left }, wave { id }, lull, clear, lost.
//
// Until the module lands, fight-runner.js plays each fight as a marked placeholder from this same data: the contact lines,
// the scripted mid-fight lines in order, the enemies go down, the flags are set, the clear lines are said.

const SUSPEND = { runs: 'cut', idle: true, hotspots: true, noReplyWhilePinned: true };
const BARKS_ALL = { move: true, coverMe: true, pinned: true, reload: true, noShot: true, target: true, hit: true, manDown: true, revived: true, clear: true };

export const FIGHTS = {
  // ---------------------------------------------------------------------------------------------------------------
  // Sandbox 3. The tutorial contact: cover, fire, Cover me. Two sentries at the level crossing.
  crossing: {
    id: 'crossing',
    sandbox: 'lane',
    name: 'The level crossing',
    size: 'tutorial',
    area: { x0: 0, x1: 48, z0: -10, z1: 12 },
    entry: { reece: [27, -5.6], pryce: [24.5, -6.2], lofty: [21, -4.2], joe: [18.5, -5.8], taff: [16, -6.2] },
    coverFromLandscape: { banks: 'tall', hedgebank: 'tall', wall: 'tall', props: { trough: 'low', cart: 'tall', woodpile: 'low', hayrick: 'tall' } },
    cover: [
      { kind: 'tall', what: 'north bank', line: [[4, -7.6], [27, -6.6]] },
      { kind: 'tall', what: 'cart', at: [5, 4.8] },
      { kind: 'low', what: 'trough', at: [22, -4.8] },
      { kind: 'ground', what: 'scrape', at: [30.5, -2.6] },
      { kind: 'ground', what: 'scrape', at: [31.5, 6.4] },
    ],
    blockers: [{ what: 'sentry hut', rect: { x0: 42.4, x1: 44, z0: -2, z1: -0.4 } }],
    enemies: [
      { id: 'sentryA', figure: 'sentryA', role: 'sentry', weapon: 'rifle', at: [35.5, 1.5], faces: [20, 0], cover: 'gate post', behaviour: 'holds; fires slowly; ducks when suppressed' },
      { id: 'sentryB', figure: 'sentryB', role: 'sentry', weapon: 'rifle', at: [39.5, 6.2], faces: [22, 2], cover: 'gate', behaviour: 'runs for the hut bell once sentryA is down (never reaches it)' },
    ],
    waves: [{ id: 'sentries', when: 'start', enemies: ['sentryA', 'sentryB'] }],
    rules: { teaches: ['cover', 'fire', 'coverMe'], playerCannotDie: true, note: 'the first fight: a man who goes down is revived at once' },
    objective: { type: 'clear', text: 'Two sentries at the crossing. Bank to the trough, on the word' },
    win: { sets: ['crossingClear'], say: ['3.09', '3.10', '3.11'] },
    lose: { restart: 'atCrossing', clears: [] },
    talk: {
      contact: ['3.06'],
      firstShot: ['3.07'],
      coverMe: ['3.08'],
      barks: { move: ['K.01', 'K.04'], pinned: ['K.11', 'K.13'], reload: true, hit: true, clear: true },
      lulls: [],
      replies: [],
      clear: [],
    },
    // what is handed to the combat module (see the header of fight-runner.js): the level's features restated as cover
    combat: {
      axis: { x: 1, z: 0 },
      features: [
        { kind: 'sunkenLane', points: [[4, -1.5], [20, 1]], every: 4 },
        { kind: 'hedgebank', points: [[4, -8.6], [18, -6.4], [27, -7.4]] },
        { kind: 'hedgebank', points: [[-2, 6.2], [10, 5.6], [20, 7.8]] },
        { kind: 'cart', x: 5, z: 4.8, yaw: 0.3 },
        { kind: 'trough', x: 22, z: -4.8, yaw: 0.15, id: 'trough' },
        { kind: 'hollow', x: 30.5, z: -2.6 },
        { kind: 'hollow', x: 31.5, z: 6.4 },
        { kind: 'wall', points: [[35.8, 1.4], [38.2, 6.2]], height: 1.2 },
        { kind: 'wall', points: [[44.5, -2.4], [48, -2.8]] },
        { kind: 'building', rect: { x0: 42.4, x1: 44, z0: -2, z1: -0.4 }, height: 2.3 },
      ],
      enemies: [{ at: { x: 36.4, z: 2.2 } }, { at: { x: 39.2, z: 6.6 } }],
      objectives: [{ type: 'eliminate' }],
      onDown: 'drag',
      tuning: { enemyHp: 80, enemyDamage: 8 },
    },
    suspend: SUSPEND,
    noise: false,
  },

  // ---------------------------------------------------------------------------------------------------------------
  // Sandbox 4. The picket's machine gun on the bank pins the track. North ditch, the culvert, up behind him.
  picket: {
    id: 'picket',
    sandbox: 'line',
    name: "The picket's gun",
    size: 'brief',
    area: { x0: 30, x1: 70, z0: -14, z1: 14 },
    entry: { reece: [40, 8.6], pryce: [37.5, 8.8], lofty: [35, 8.4], joe: [33, 8.9], taff: [38.5, 9.6] },
    coverFromLandscape: { ditch: 'ground', embankment: 'tall', props: {} },
    cover: [
      { kind: 'ground', what: 'north ditch', line: [[20, 8], [60, 9.6]] },
      { kind: 'tall', what: 'the culvert (a way through, and cover inside it)', rect: { x0: 49, x1: 51, z0: -5.8, z1: 5.8 } },
      { kind: 'ground', what: 'south ditch', line: [[44, -8.6], [66, -8]] },
      { kind: 'tall', what: 'the back of the bank, behind the gun', line: [[52, -6], [62, -6]] },
    ],
    blockers: [],
    enemies: [
      { id: 'gunner', figure: 'picketA', role: 'mg', weapon: 'mg', at: [55.4, -2.2], faces: [20, 2], cover: 'sandbags', behaviour: 'fires down the track bed; cannot traverse past the culvert; cannot see into the north ditch' },
      { id: 'loader', figure: 'picketB', role: 'rifle', weapon: 'rifle', at: [56.8, -3.2], faces: [20, 2], cover: 'sandbags', behaviour: 'turns to the rear when he hears the culvert; the one the player has to beat' },
    ],
    waves: [{ id: 'picket', when: 'start', enemies: ['gunner', 'loader'] }],
    rules: {
      pinsTrack: { rect: { x0: 20, x1: 54, z0: -4.6, z1: 4.6 }, note: 'anyone on the track bed in front of the gun is pinned; Lofty answering it (Cover me) keeps its head down for the crossing to the culvert' },
      route: [[40, 8.6], [50, 8.8], [50, 0], [50, -8], [58, -6.4], [56.4, -3.4]],
      taffFollows: 'R12a: Taff comes through the culvert on the corporal\'s heels; R12b or default: he stays in the ditch with Lofty',
    },
    objective: { type: 'silence', target: 'gunner', text: 'Gun on the bank: north ditch, the culvert, up behind him' },
    win: { sets: ['picketClear'], say: ['4.18'] },
    lose: { restart: 'beforePicket', clears: [] },
    talk: {
      contact: ['4.16'],
      firstShot: [],
      coverMe: ['4.17'],
      events: {},
      barks: { move: true, coverMe: true, pinned: true, reload: true, hit: true, manDown: true, revived: true },
      lulls: [],
      replies: [{ id: 'R12', when: 'event:playerInNorthDitch', pressure: true, effect: { a: 'taffFollows', b: 'taffStays' } }],
      clear: [],
    },
    combat: {
      axis: { x: 1, z: 0 },
      features: [
        { kind: 'ditch', points: [[30, 8.6], [60, 9.6], [70, 9.2]], every: 3.5 },
        { kind: 'ditch', points: [[44, -8.6], [60, -8.2], [70, -8.5]], every: 3.5 },
        { kind: 'ditch', points: [[50, 9], [50, 6.4]], every: 2 },
        { kind: 'ditch', points: [[50, -6.4], [50, -8.4]], every: 2 },
        { kind: 'bags', x: 54.6, z: -2.8, yaw: 1.57 },
      ],
      enemies: [{ at: { x: 57.4, z: -3.6 } }],
      guns: [{ at: [56, -2.8], muzzle: [54.9, -2.8], up: 0.9, lane: { x0: 30, x1: 54, z0: -4.6, z1: 4.6 }, over: 0.6 }],
      objectives: [{ type: 'silence' }, { type: 'eliminate' }],
      onDown: 'restart',
    },
    suspend: SUSPEND,
    noise: false,
  },

  // ---------------------------------------------------------------------------------------------------------------
  // Branch C. The flak pit: a decent battle. Six men round a gun pit, uphill from a ditch.
  flak: {
    id: 'flak',
    sandbox: 'flak',
    name: 'The flak pit',
    size: 'decent',
    area: { x0: -22, x1: 22, z0: -16, z1: 14 },
    entry: { reece: [12, 9.2], pryce: [9.4, 9.8], lofty: [6.4, 10.2], joe: [3.6, 10.5], taff: [14.6, 8.9] },
    coverFromLandscape: { ditch: 'ground', hollow: 'foxhole', props: { log: 'low', stump: 'low' } },
    cover: [
      { kind: 'ground', what: 'the ditch lip', line: [[-10, 12], [4, 10.4], [14, 8.8]] },
      { kind: 'foxhole', what: 'crater', at: [10, 5] },
      { kind: 'foxhole', what: 'crater', at: [12.5, 1] },
      { kind: 'foxhole', what: 'crater', at: [9, -2.6] },
      { kind: 'tall', what: 'ammunition trailer', at: [-8, -5] },
      { kind: 'tall', what: 'searchlight cart', at: [11, -7] },
      { kind: 'ground', what: 'the slit trench, once taken', line: [[-9, 1.5], [-3, 0.4], [2, 1.2]], taken: 'lmg' },
      { kind: 'low', what: 'the pit parapet, from outside', ring: { at: [2, -6], r: 3.1 }, taken: 'crew' },
    ],
    blockers: [{ what: 'trailer', rect: { x0: -9.4, x1: -6.6, z0: -5.9, z1: -4.1 } }, { what: 'searchlight cart', rect: { x0: 9.8, x1: 12.2, z0: -7.8, z1: -6.2 } }],
    enemies: [
      { id: 'sentry', figure: 'flakSentry', group: 'sentry', role: 'sentry', weapon: 'rifle', at: [-6.5, -3.6], faces: [0, 10], cover: 'trailer', behaviour: 'the first to see them; shouts; fights from the trailer' },
      { id: 'lmg1', figure: 'flakLmgA', group: 'lmg', role: 'mg', weapon: 'lmg', at: [-5, 0.9], faces: [6, 10], cover: 'trench', behaviour: 'covers the approach from the ditch; the reason for the craters on the right' },
      { id: 'lmg2', figure: 'flakLmgB', group: 'lmg', role: 'rifle', weapon: 'rifle', at: [-2.6, 0.8], faces: [8, 10], cover: 'trench', behaviour: 'feeds the gun; takes it over if lmg1 is down' },
      { id: 'crew1', figure: 'flakCrewA', group: 'crew', role: 'crew', weapon: 'pistol', at: [1, -5], faces: 'up', cover: 'parapet', behaviour: 'serving the gun: blind and deaf while it fires, looks round between bursts' },
      { id: 'crew2', figure: 'flakCrewB', group: 'crew', role: 'crew', weapon: 'rifle', at: [3, -5.4], faces: 'up', cover: 'parapet', behaviour: 'as crew1; picks up his rifle once the pit is under fire' },
      { id: 'crew3', figure: 'flakCrewC', group: 'crew', role: 'crew', weapon: 'rifle', at: [2, -7.4], faces: 'up', cover: 'parapet', behaviour: 'as crew2' },
    ],
    waves: [
      { id: 'outer', when: 'start', enemies: ['sentry', 'lmg1', 'lmg2'] },
      { id: 'crew', when: 'down:2', enemies: ['crew1', 'crew2', 'crew3'], note: 'the crew only turn to fight once two of the outer three are down, or a round lands in the pit' },
    ],
    rules: {
      gunCycle: { fire: 4, quiet: 3, event: ['flak:burst', 'flak:quiet'], note: 'while it fires the crew are deaf, looking up and wrapped in smoke: men moving are not seen by the pit. Between bursts they look round. The gun cannot depress to the ditch' },
      joeShouts: { when: 'down:3', event: 'joeShouts', note: 'Joe shouts at the pit in their language; the crew hesitate for four seconds' },
      breech: { when: 'clear', note: 'Taff puts one of their own shells in backwards: C.06, then the breech fires (C.07) and the gun is silent' },
    },
    objective: { type: 'silence', target: 'the gun', text: 'Silence the gun. Move while it fires' },
    win: { sets: ['flakSilent'], say: ['C.06', 'C.07'], then: [{ event: 'flak:silenced' }] },
    lose: { restart: 'ditch', clears: [] },
    talk: {
      contact: [],
      firstShot: [],
      events: { 'flak:burst#1': ['C.03'], joeShouts: ['C.04', 'C.05'] },
      barks: BARKS_ALL,
      lulls: ['L.C1', 'L.C2', 'L.C3'],
      replies: [],
      clear: [],
    },
    combat: {
      axis: { x: 0, z: -1 },
      features: [
        { kind: 'ditch', points: [[-20, 12.4], [-10, 12], [4, 10.4], [14, 8.8], [21, 9.4]], every: 3, noEnemy: true },
        { kind: 'hedgebank', points: [[-22, 15.2], [-8, 15], [8, 14.2], [22, 13.8]] },
        { kind: 'crater', x: 10, z: 5 },
        { kind: 'crater', x: 12.5, z: 1 },
        { kind: 'crater', x: 9, z: -2.6 },
        { kind: 'ditch', points: [[-9, 1.5], [-3, 0.4], [2, 1.2]], every: 2.5 },
        { fp: { minX: -9.3, maxX: -6.7, minZ: -5.8, maxZ: -4.2 }, h: 1.7, tall: true, kind: 'trailer' },
        { fp: { minX: 9.9, maxX: 12.1, minZ: -7.7, maxZ: -6.3 }, h: 1.9, tall: true, kind: 'searchlight' },
        { fp: { minX: -10.6, maxX: -7.4, minZ: -12.9, maxZ: -11.1 }, h: 1.6, tall: true, kind: 'tent', noPlayer: true },
        // the parapet of the pit: short runs of sandbags round the ring
        { kind: 'bags', x: 2, z: -3.3, yaw: 0 }, { kind: 'bags', x: -0.3, z: -4.3, yaw: 0.9 }, { kind: 'bags', x: 4.3, z: -4.3, yaw: -0.9 },
        { kind: 'bags', x: -0.7, z: -6.4, yaw: 1.57 }, { kind: 'bags', x: 4.7, z: -6.4, yaw: 1.57 },
        { kind: 'logs', x: 1, z: 7.4, yaw: 0.3 },
      ],
      enemies: [{ at: { x: -6.5, z: -3.6 } }, { at: { x: -2.6, z: 0.8 } }, { at: { x: 0.9, z: -5 } }, { at: { x: 3.2, z: -5.2 } }, { at: { x: 2, z: -7.5 } }],
      // the light machine gun in the slit trench owns the straight way up from the ditch
      guns: [{ at: [-5, 0.9], muzzle: [-4.6, 1.9], up: 0.5, lane: { x0: -11, x1: 6.5, z0: 2.2, z1: 9.6 }, over: 0.5 }],
      objectives: [{ type: 'eliminate' }],
      onDown: 'drag',
    },
    suspend: SUSPEND,
    noise: true,
  },

  // ---------------------------------------------------------------------------------------------------------------
  // Branch D. The hut: very brief. Two men round the end of a wagon at ten metres. Under thirty seconds.
  hut: {
    id: 'hut',
    sandbox: 'hut',
    name: 'The relief',
    size: 'brief',
    area: { x0: -16, x1: 16, z0: -14, z1: 10 },
    entry: { reece: [-1, 1], pryce: [-2.6, 2.6], lofty: [0.8, 3.4], joe: [-3.4, 4.6], taff: [0.2, 5.4] },
    coverFromLandscape: { props: { woodpile: 'low', waterbutt: 'low' } },
    cover: [
      { kind: 'tall', what: 'the end wagon', rect: { x0: -5.8, x1: -0.6, z0: -5.5, z1: -3.3 } },
      { kind: 'tall', what: 'the second wagon', rect: { x0: -12.2, x1: -7, z0: -5.7, z1: -3.5 } },
      { kind: 'low', what: 'coal stage', rect: { x0: 6.5, x1: 11.5, z0: 0.7, z1: 3.3 } },
    ],
    blockers: [{ what: 'the hut', rect: { x0: 3.4, x1: 7.6, z0: -14.1, z1: -10.9 } }],
    enemies: [
      { id: 'reliefA', figure: 'reliefA', role: 'rifle', weapon: 'rifle', at: [-1.5, -7.2], faces: [-1, 1], cover: 'wagon end', behaviour: 'comes round the wagon already walking; fires from the hip, then goes to ground' },
      { id: 'reliefB', figure: 'reliefB', role: 'rifle', weapon: 'smg', at: [0.2, -8], faces: [-1, 1], cover: 'none', behaviour: 'a step behind; breaks for the hut door and is caught in the open' },
    ],
    waves: [{ id: 'relief', when: 'start', enemies: ['reliefA', 'reliefB'], from: [-1, -6.6] }],
    rules: { noWarning: true, range: 10, limit: 30, note: 'no telegraph: the contact line and the first shot are the same moment. Whoever is slow goes down for a revive. Fire is not available inside the hut afterwards' },
    objective: { type: 'clear', text: 'Two, on the fence. Now' },
    win: { sets: ['hutClear'], say: ['D.02', 'D.03'] },
    lose: { restart: 'points', clears: [] },
    talk: {
      contact: ['D.01'],
      firstShot: [],
      events: {},
      barks: { pinned: true, hit: true, manDown: true, revived: true, reload: true },
      lulls: [],
      replies: [],
      clear: [],
    },
    combat: {
      axis: { x: 0, z: -1 },
      features: [
        { kind: 'wagon', x: -3.2, z: -4.45, yaw: 0 },
        { kind: 'wagon', x: -9.6, z: -4.55, yaw: 0 },
        { fp: { minX: 6.5, maxX: 11.5, minZ: 0.8, maxZ: 3.2 }, h: 1.3, kind: 'coal stage' },
        { kind: 'building', rect: { x0: 3.3, x1: 7.7, z0: -14.1, z1: -10.9 }, height: 2.2 },
        { kind: 'logs', x: 8.6, z: -11.6, yaw: 1.57 },
        { kind: 'crate', x: 2.6, z: -11.4 },
      ],
      enemies: [{ at: { x: -1.5, z: -7.2 } }, { at: { x: 0.2, z: -8 } }],
      objectives: [{ type: 'eliminate' }],
      onDown: 'drag',
      tuning: { enemyHp: 80 },
    },
    suspend: SUSPEND,
    noise: false,
  },

  // ---------------------------------------------------------------------------------------------------------------
  // Branch E. The farm: a decent battle. Seven men and two lorries in a walled yard; two of them in the barn loft.
  farm: {
    id: 'farm',
    sandbox: 'farm',
    name: 'The farm',
    size: 'decent',
    area: { x0: -16, x1: 22, z0: -18, z1: 17 },
    entry: { reece: [7, 12.4], pryce: [4.4, 12.2], lofty: [9.6, 11.6], joe: [2, 13], taff: [11.6, 12.8] },
    coverFromLandscape: { wall: 'tall', props: { well: 'low', cart: 'tall', trough: 'low', woodpile: 'low' } },
    cover: [
      { kind: 'tall', what: 'the yard wall, either side of the gateway', line: [[-13, 9], [6, 9]] },
      { kind: 'tall', what: 'the yard wall, east of the gateway', line: [[10, 9], [17, 9]] },
      { kind: 'low', what: 'the well (cover all round)', at: [1, -3] },
      { kind: 'tall', what: 'the dung cart', at: [-5, 3] },
      { kind: 'low', what: 'the manure heap', at: [-9, -2], soft: true },
      { kind: 'tall', what: 'lorry', rect: { x0: 2.5, x1: 4.7, z0: -1, z1: 5 }, under: true },
      { kind: 'tall', what: 'lorry', rect: { x0: 6.3, x1: 8.5, z0: -0.4, z1: 5.6 }, under: true },
      { kind: 'tall', what: 'under the loft: the barn wall and its doors (the loft cannot fire straight down)', line: [[10.9, -11], [10.9, 3]] },
      { kind: 'tall', what: 'the back wall, outside, to the gap', line: [[-13, -15], [-3.2, -15]] },
    ],
    blockers: [
      { what: 'farmhouse', rect: { x0: -11.5, x1: -2.5, z0: -14.5, z1: -8.5 } },
      { what: 'barn', rect: { x0: 11, x1: 17, z0: -11, z1: 3 } },
      { what: 'lorry', rect: { x0: 2.5, x1: 4.7, z0: -1, z1: 5 }, under: true },
      { what: 'lorry', rect: { x0: 6.3, x1: 8.5, z0: -0.4, z1: 5.6 }, under: true },
    ],
    enemies: [
      { id: 'gateA', figure: 'farmGateA', group: 'gate', role: 'sentry', weapon: 'rifle', at: [6.6, 9.6], faces: [0, 14], cover: 'gate pier', behaviour: 'the two at the gateway: the first shots are theirs' },
      { id: 'gateB', figure: 'farmGateB', group: 'gate', role: 'sentry', weapon: 'rifle', at: [9.6, 8.4], faces: [4, 14], cover: 'gate pier', behaviour: 'falls back to the lorries when gateA is down' },
      { id: 'lorryA', figure: 'farmLorryA', group: 'lorries', role: 'rifle', weapon: 'rifle', at: [2, 0], faces: [8, 9], cover: 'lorry', behaviour: 'fights from behind the lorries; rounds pass under them' },
      { id: 'lorryB', figure: 'farmLorryB', group: 'lorries', role: 'rifle', weapon: 'smg', at: [5.6, -2.2], faces: [8, 9], cover: 'lorry', behaviour: 'tries for a cab once the loft is quiet (the lorry keys: nobody has them)' },
      { id: 'lorryC', figure: 'farmLorryC', group: 'lorries', role: 'rifle', weapon: 'rifle', at: [9, 0.5], faces: [8, 9], cover: 'barn door', behaviour: 'holds the barn door' },
      { id: 'loftA', figure: 'farmLoftA', group: 'loft', role: 'loft', weapon: 'rifle', at: [10.6, -4.6], up: 3.4, faces: [1, -3], cover: 'loft opening', behaviour: 'pins the yard: anyone in the open inside the wall is pinned until someone is under the loft or Lofty has its heads in' },
      { id: 'loftB', figure: 'farmLoftB', group: 'loft', role: 'loft', weapon: 'lmg', at: [10.6, -3.2], up: 3.4, faces: [1, -3], cover: 'loft opening', behaviour: 'as loftA' },
    ],
    waves: [
      { id: 'gate', when: 'start', enemies: ['gateA', 'gateB'] },
      { id: 'yard', when: 'firstShot', enemies: ['lorryA', 'lorryB', 'lorryC', 'loftA', 'loftB'] },
    ],
    rules: {
      ways: [{ what: 'the gateway', at: [8, 9] }, { what: 'the gap in the back wall', at: [-2, -15] }],
      loftPins: { rect: { x0: -12, x1: 10.5, z0: -14, z1: 8 }, lifts: ['a man under the loft', 'Cover me from the gateway'], note: 'Lofty at the gateway can keep the loft\'s heads in while the player crosses to the well' },
      under: 'rounds pass under the lorries: a man lying behind one can be hit and can hit',
      taffDigs: { at: [-9, -2], seconds: 3, note: 'the manure heap is soft: Taff digs into it in three seconds' },
      taffCaught: { when: 'event:taffInOpen', note: 'once per fight, the first time Taff is pinned in the open inside the wall' },
    },
    objective: { type: 'clear', text: 'The well, then get under the loft' },
    win: { sets: ['farmTaken'], say: ['E.08', 'E.09', 'E.10', 'E.11'], then: [{ toast: 'Taff pulls both distributor caps' }] },
    lose: { restart: 'road', clears: [] },
    talk: {
      contact: [],
      firstShot: ['E.03'],
      events: { 'group:loft:down': ['E.04'], taffCaught: ['E.05', 'E.06', 'E.07'] },
      barks: BARKS_ALL,
      lulls: ['L.E1', 'L.E2', 'L.E3'],
      replies: [],
      clear: [],
    },
    combat: {
      axis: { x: 0, z: -1 },
      features: [
        { kind: 'wall', points: [[-13, 9], [17, 9]], gaps: [{ at: 0.7, width: 4.4 }], height: 1.25 },
        { kind: 'wall', points: [[-13, -15], [17, -15]], gaps: [{ at: 0.367, width: 2.6 }], height: 1.25 },
        { kind: 'wall', points: [[-13, 9], [-13, -15]], height: 1.25 },
        { kind: 'wall', points: [[17, 9], [17, 3.4]], height: 1.25 },
        { kind: 'building', rect: { x0: -11.5, x1: -2.5, z0: -14.5, z1: -8.5 }, height: 4.4 },
        { kind: 'building', rect: { x0: 11, x1: 17, z0: -11, z1: 3 }, height: 5.2 },
        { fp: { minX: 2.6, maxX: 4.6, minZ: -1, maxZ: 5 }, h: 2.6, tall: true, kind: 'lorry' },
        { fp: { minX: 6.4, maxX: 8.4, minZ: -0.4, maxZ: 5.6 }, h: 2.6, tall: true, kind: 'lorry' },
        { fp: { minX: 0.3, maxX: 1.7, minZ: -3.7, maxZ: -2.3 }, h: 0.95, kind: 'well', id: 'well', goal: true },
        { kind: 'cart', x: -5, z: 3, yaw: 0.5 },
        { fp: { minX: -10.6, maxX: -7.4, minZ: -3.2, maxZ: -0.8 }, h: 0.9, kind: 'manure' },
        { kind: 'trough', x: -11.6, z: 4.6, yaw: 1.57 },
        { kind: 'logs', x: -1.6, z: -9.6, yaw: 0 },
        { kind: 'hedgebank', points: [[-16, 18.4], [-10, 18.2], [12, 19], [22, 18.4]] },
      ],
      enemies: [{ at: { x: 5.4, z: 8.2 } }, { at: { x: 10.6, z: 8.2 } }, { at: { x: 1.6, z: 0 } }, { at: { x: 5.5, z: -2.6 } }, { at: { x: 9.6, z: 0.4 } }],
      // the two in the loft are the module's reinforcement wave: they come out of the barn door when the yard thins
      waves: [{ when: { remaining: 3 }, from: [[10.4, -4.7], [10.4, -3.3]] }],
      objectives: [{ type: 'eliminate' }],
      onDown: 'drag',
    },
    suspend: SUSPEND,
    noise: true,
  },

  // ---------------------------------------------------------------------------------------------------------------
  // Sandbox 6. The foxhole battle at the halt: NOT BUILT. Noted here so the earlier fights' flags have somewhere to land.
  halt: {
    id: 'halt',
    sandbox: 'halt',
    name: 'Marvaux Halt',
    size: 'set piece',
    notBuilt: true,
    reads: {
      wireCut: 'B: the halt is not warned by telephone',
      metWidow: 'B: garrison numbers known; the officer is in the signal box (5.18)',
      flakSilent: 'C: no tracer on the train roofs later; nothing at the halt',
      boyHeld: 'D: the mines on the north verge are marked and the coal-stage route is given (5.20)',
      boyFreed: 'D: one platform foxhole is empty',
      farmTaken: 'E: no counter-attack from the east during the foxhole battle; no lorry alongside the train',
      noise: 'C or E fought: the garrison is stood to when the squad arrives',
    },
    needs: ['foxholes the garrison holds and Taff digs (digging bark group)', 'squad orders', 'the two routes (coal stage, shed)', 'R17 under pressure', 'lulls L.H1 to L.H4', 'section 6 and 6b of the script (not transcribed yet)'],
  },
};

/** The fights of one sandbox, in the order they can happen. */
export const fightsIn = (sandboxId) => Object.values(FIGHTS).filter((f) => f.sandbox === sandboxId && !f.notBuilt);
