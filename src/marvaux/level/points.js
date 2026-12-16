// Sandbox 5: the outer points. Morning. 116 x 36.
//
// Composition, as he walks (+x): the line comes in along the middle with its cinder path on the south shoulder this time,
// because the long siding leaves it to the north at the points. The outer home signal stands on the north side, its red
// arm level and rusted there. At the points: the ground frame, and beside the rail the place Taff picks. Just south of
// them the water tower, brick and iron, the tallest thing for a mile: the place to rest and to hear the plan. Along the
// siding the coal stage and four empty wagons in a row, a fence behind them, and beyond the fence the path to the
// platelayers' hut (branch D): its path leaves the points northward over the rails. South, a road comes in beside the
// line and turns away by the tower toward a farm (branch E).
//
// What happens: the signal; the charge, laid by handing Taff four things in the order he asks; the rest under the tower,
// where Reece says his piece about tail lamps and Pryce answers it; the plan for the halt; a whistle from the coast.
const MAIN = [[-100, 1], [-58, 0.6], [-30, -0.6], [-2, 0], [30, -0.8], [58, 0], [100, 0.5]];
const SIDING = [[-2, 0.2], [8, 1.8], [18, 4.8], [30, 6.4], [58, 6.8], [90, 6.8]];
const WALK = [[-66, -2.4], [-56, -2.7], [-30, -3.9], [-4, -3.3], [2, -7.2], [20, -5.2], [40, -4.4], [57, -3.3], [66, -3.3]];
const ROAD = [[-100, -13], [-58, -12.6], [-30, -14.2], [-8, -15], [6, -15.2], [11, -16.4], [12, -20], [12.4, -40]];
const KIT = [[0, -4.6], [1.9, -4.9], [3.8, -4.5]];

export default {
  id: 'points',
  prepare() {
    return {
      id: 'points',
      name: 'The outer points',
      section: 5,
      bounds: { x0: -58, x1: 58, z0: -18, z1: 18 },
      clock: 1,
      startWith: ['lofty', 'taff', 'joe', 'pryce'],
      ground: {
        seed: 55,
        roll: { amp: 0.8, scale: 0.03, detail: 0.1 },
        mist: false,
        features: [
          ['knoll', -40, 13, 13, 1.6],
          ['knoll', 46, -13, 12, 1.2],
          ['hollow', -14, 13.2, 1, 0.6, { rx: 3.6, rz: 2.2, wet: true }],
          ['field', 'pasture', { x0: -58, x1: -6, z0: 8.6, z1: 18 }, { plain: true }],
          ['strips', { x0: -56, x1: -8, z0: -11.2, z1: -6.4 }, { along: 'x', width: 1.6, tones: ['dry', 'grass'] }],
          ['field', 'plots', { x0: 44, x1: 56, z0: 12, z1: 17 }],
          ['field', 'stubble', { x0: 40, x1: 58, z0: -18, z1: -8.4 }, { along: 'z' }],
          // worn and trodden ground: where engines take water, where coal is shovelled, where men cross the line
          ['area', 'earth', { x: 3, z: -8.4, rx: 6.5, rz: 3.6, wobble: 0.3, lobes: 5 }],
          ['area', 'earth', { x: 22, z: 10.6, rx: 6.5, rz: 3, wobble: 0.3, lobes: 4 }],
          ['area', 'mud', { x: 6, z: 14.6, rx: 2.4, rz: 2.4, wobble: 0.3 }],
          ['area', 'mud', { x: 11.6, z: -16.4, rx: 3, rz: 2, wobble: 0.3 }],
          ['area', 'lush', { x: -16, z: 13, rx: 9, rz: 4, wobble: 0.35, lobes: 5 }],
          ['area', 'dry', { x: -40, z: 13, rx: 10, rz: 3.6, wobble: 0.4, lobes: 4 }],
          ['area', 'lush', { x: 28, z: -14, rx: 10, rz: 3, wobble: 0.35 }],
          ['embankment', MAIN, { height: 0.9, top: 9.2 }],
          ['embankment', SIDING, { height: 0.9, top: 4.6 }],
          ['ditch', [[-66, 7.4], [-30, 6.6], [-8, 7.6]], { width: 1.6, depth: 0.7, wet: false }],
          ['band', 'dry', MAIN.map(([x, z]) => [x, z + 3.5]), { width: 3.6, only: ['ballast'], wobble: 0.12 }],
          ['band', 'dry', MAIN.map(([x, z]) => [x, z - 3.5]), { width: 3.6, only: ['ballast'], wobble: 0.12 }],
          ['band', 'dry', [[-56, 16], [-44, 12.6], [-30, 13.6], [-17, 12.4]], { width: 0.9, wobble: 0.3 }],
          ['band', 'dry', [[-8, 10], [-15, 12.6]], { width: 0.9, wobble: 0.3 }],
          ['band', 'dry', ROAD, { width: 6.2, wobble: 0.2 }],
          ['path', 'rail', MAIN],
          ['path', 'rail', SIDING],
          ['path', 'footpath', WALK],
          ['path', 'lane', ROAD],
          // the two side paths leave from the points themselves: north over the rails to the hut, south by the tower to the road
          ['path', 'footpath', [[1.6, 3.6], [5, 9], [6, 16], [6.4, 24], [6, 40]]],
          ['path', 'footpath', [[-3.4, -4.4], [-3, -9.6], [-1.6, -13.6]]],
          ['boundary', 'hedgebank', [[-66, -17.4], [-40, -17], [-12, -17.6]], {}],
          ['boundary', 'hedgebank', [[-5.6, 9.4], [-5, 13], [-6, 20]], { gaps: [{ at: 0.2, width: 2.6, gate: true }] }],
          ['boundary', 'wall', [[40, -8.6], [41, -13], [40.4, -20]], { gaps: [{ at: 0.5, width: 2.2 }] }],
          ['boundary', 'wire', [[-58, 8.6], [-30, 8], [-7, 8.8]]],
          ['fence', 'rail', [[10, 9.6], [20, 13.4], [30, 13.6], [35.4, 13]], { broken: 0.2 }],
          ['fence', 'rail', [[40.6, 13], [48, 11.4], [58, 11.6]], { broken: 0.25 }],
          ['fence', 'rail', [[15, -11.6], [24, -12.4], [36, -11.6]], { broken: 0.4 }],
          ['tree', -50, 15, 7.2, { lumps: 8, fat: 1.1 }],
          ['tree', -24, -16.6, 6.6, { lumps: 7 }],
          ['tree', 50, -12.4, 6.8, { lumps: 7, fat: 1.05 }],
          ['tree', 13, 15.8, 6.2, { lumps: 7 }],
          ['bush', -44, 6.6, { kind: 'gorse' }],
          ['bush', -20, -8.4, { kind: 'bramble', size: 1.2 }],
          ['bush', -12, 7.4, { kind: 'elder' }],
          ['bush', 12, -9.4, { kind: 'elder', size: 1.3 }],
          ['bush', 36, -9.2, { kind: 'bramble' }],
          ['bush', 52, 9.4, { kind: 'round' }],
          ['bush', 28, 15, { kind: 'thorn', size: 1.2, lean: 0.3 }],
          ['prop', 'trough', -15, 10.6, { yaw: 0.5 }],
          ['prop', 'barrel', 5.6, -9.4],
          ['prop', 'woodpile', 15.6, 11.4, { yaw: 0.3 }],
          ['prop', 'bench', -1.4, -9.6, { yaw: 1.57 }],
          ['prop', 'cartwheel', 15.4, -13.2, { yaw: 0.6 }],
          ['prop', 'stump', -36, -8.2],
          ['prop', 'churns', 8.6, -13.2],
          ['prop', 'log', 46, 8.6, { yaw: 0.3, solid: false }],
        ],
        dressMore: [
          { what: 'clover', where: 'meadow', density: 40, cluster: 0.8, in: { x0: -56, x1: -24, z0: 9, z1: 17.6 } },
          { what: 'buttercup', where: 'meadow', density: 60, cluster: 0.7, in: { x0: -26, x1: -6, z0: 9.4, z1: 17 } },
          { what: 'dryclump', where: 'path', density: 3, within: 1.2 },
          { what: 'molehill', where: 'grass', density: 2.5, cluster: 0.8, in: { x0: -56, x1: -8, z0: -11, z1: -6.4 } },
        ],
      },
      props: [
        { kind: 'points', at: [-2, 0] },
        { kind: 'signal', at: [-30, 5.0] },
        { kind: 'watertower', at: [3, -11.2] },
        { kind: 'coalstage', at: [22, 10.6], w: 6 },
        { kind: 'wagon', at: [29.5, 6.35] },
        { kind: 'wagon', at: [35.4, 6.45], coal: true },
        { kind: 'wagon', at: [41.3, 6.55] },
        { kind: 'wagon', at: [47.2, 6.65] },
        { kind: 'kit', id: 'kit', at: [1.9, -4.7], spots: KIT },
        { kind: 'poles', line: MAIN, every: 26 },
      ],
      solids: [{ x0: 1.4, x1: 4.6, z0: -12.8, z1: -9.6 }, { x0: 19, x1: 25, z0: 9.4, z1: 11.8 }],
      entries: {
        fromLine: { x: -56, z: -2.7, yaw: 1.57 },
        fromHut: { x: 6, z: 14.4, yaw: Math.PI },
        fromFarm: { x: 11, z: -14.6, yaw: 0 },
      },
      legs: [
        { id: '5a', from: 'Sandbox entry', to: 'the points', table: 56, points: [[-56, -2.7], [-30, -3.9], [-4, -3.3], [-1, -3.4]], runs: ['W5a'] },
        { id: '5b', from: 'The water tower', to: 'down the bank', table: 56, when: 'planGiven', points: [[2, -7.2], [20, -5.2], [40, -4.4], [57, -3.3]], runs: ['W5b'] },
      ],
      triggers: [
        { id: 'atPoints', at: [-1, -3.4], r: 4.5, do: [{ say: ['5.03'] }, { set: 'atPoints' }] },
        { id: 'tower', at: [2.4, -7.4], r: 3.2, when: 'chargeLaid', do: [
          { say: ['5.12', '5.13', '5.14', '5.15'] }, { reply: 'R14' }, { say: ['5.16', '5.17', '5.18', '5.19', '5.20', '5.21'] },
          { event: 'whistle:far' }, { say: ['5.22'] }, { set: 'planGiven' },
        ] },
        { id: 'toHut', at: [6, 17], r: 1.6, repeat: true, do: [{ exit: { to: 'hut', entry: 'points' } }] },
        { id: 'toFarm', at: [12, -17.2], r: 1.4, repeat: true, do: [{ exit: { to: 'farm', entry: 'road' } }] },
        { id: 'toHalt', at: [57, -3.3], r: 2.2, repeat: true, when: 'planGiven', do: [{ exit: { to: 'halt', entry: 'fromPoints' } }] },
      ],
      hotspots: [
        { id: 'signal', at: [-30, 3.2, 5.0], label: 'The outer home', reach: 6.5, do: [{ say: ['5.01', '5.02'] }] },
        // the charge: four things handed over in the order he asks for them
        { id: 'charges', at: [KIT[0][0], 1.0, KIT[0][1]], label: 'The charges', when: 'atPoints && !chargeLaid', needs: ['taff'],
          do: [{ say: ['5.04'] }, { set: 'laid1' }, { objective: 'Now the pressure switch' }] },
        { id: 'switch', at: [KIT[1][0], 1.0, KIT[1][1]], label: 'The pressure switch', when: 'atPoints && !chargeLaid', needs: ['taff'], only: 'laid1', wrong: [{ toast: 'Not yet. The charges first' }],
          do: [{ say: ['5.05'] }, { set: 'laid2' }, { objective: 'Now the pull igniter' }] },
        { id: 'igniter', at: [KIT[2][0], 1.0, KIT[2][1]], label: 'The pull igniter', when: 'atPoints && !chargeLaid', needs: ['taff'], only: 'laid2', wrong: [{ toast: 'Not yet. He has not asked for that' }],
          do: [{ say: ['5.06'] }, { set: 'laid3' }, { objective: 'Now the ballast, back by hand' }] },
        { id: 'ballast', at: [2.4, 1.3, -1.3], label: 'The ballast', when: 'atPoints && !chargeLaid', needs: ['taff'], only: 'laid3', wrong: [{ toast: 'Not yet. The ballast goes back last' }],
          do: [{ say: ['5.07', '5.08', '5.09', '5.10', '5.11'] }, { set: 'chargeLaid' }, { reply: 'R13' }, { objective: 'Rest under the water tower' }] },
      ],
      exits: [],
    };
  },
};
