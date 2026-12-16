// Sandbox 3: the sunken lane and the level crossing. Early morning.
// The document gives 130 x 30. This is 151 x 34: leg 3a is 70 m, so that W3a's eight lines and its three opening lines all
// come a comfortable seven metres apart (the owner asked for the talk to be widened, not squeezed).
//
// Composition, west to east as he walks (+x): he comes out of the trees into a lane worn a man's depth below the fields.
// It wanders. North of it a hedgebank and a field of wheat on a rise; south of it the bank breaks and a small wet meadow
// opens out, with a hayrick, a pond, a leaning thorn and a rail fence that has seen better days. The field gate to the
// orchard is the gap in the north hedge by the wayside cross. Then the lane climbs out of its cutting, the land opens,
// and the level crossing is ahead: white gates shut across the road, the keeper's hut, the rails curving away.
//
// The tutorial contact at the crossing is NOT built yet: a marked beat plays its lines and the two sentries go down.
// Cover and enemy placements are listed for the phase that adds it.
const LANE = [[-104, 3], [-82, 0.6], [-70, -1], [-52, 3], [-34, -2], [-14, 0.5], [4, -1.5], [20, 1], [29, 1], [37, 3.6], [40.5, -6], [41.5, -17], [44, -34]];
const RAIL = [[10, 30], [24, 14], [37, 5], [50, 4], [84, 4]];

export default {
  id: 'lane',
  prepare() {
    return {
      id: 'lane',
      name: 'The lane and the crossing',
      section: 3,
      bounds: { x0: -84, x1: 67, z0: -17, z1: 17 },
      clock: 1,
      ground: {
        seed: 33,
        roll: { amp: 0.9, scale: 0.03, detail: 0.1 },
        mist: false,
        features: [
          // relief: the wheat stands on a rise, the meadow lies in a dip with a pond in the bottom of it
          ['knoll', -46, -13, 16, 2.0],
          ['knoll', 6, 13, 12, 1.4],
          ['hollow', -21, 12.5, 1, 1.0, { rx: 7.5, rz: 3.6, wet: true }],
          ['field', 'wheat', { x0: -72, x1: -24, z0: -17, z1: -8.6 }],
          ['field', 'stubble', { x0: -82, x1: -44, z0: 9.5, z1: 17 }, { along: 'z' }],
          // deliberate shapes on the grass: the long wet grass of the meadow, bare earth where carts turn, a worn gateway
          ['area', 'lush', { x: -20, z: 12, rx: 15, rz: 5.2, wobble: 0.35, lobes: 4 }],
          ['area', 'dry', { x: 8, z: 12, rx: 9, rz: 3.6, wobble: 0.4, lobes: 5 }],
          ['area', 'mud', { x: -14, z: -5.2, rx: 3.2, rz: 2.4, wobble: 0.3 }],
          ['area', 'mud', { x: 4.5, z: 4.6, rx: 3.6, rz: 2.2, wobble: 0.35 }],
          ['area', 'dry', { x: 50, z: -8, rx: 11, rz: 5, wobble: 0.4 }],
          ['area', 'earth', { x: 33, z: 1.5, rx: 5.5, rz: 4.2, wobble: 0.3 }],
          // two scrapes short of the crossing: real holes, so a man in one is covered
          ['hollow', 30.5, -2.6, 1.7, 0.95],
          ['hollow', 31.5, 6.4, 1.7, 0.95],
          ['area', 'earth', { x: 30.5, z: -2.6, rx: 2, rz: 1.8, wobble: 0.3, lobes: 6 }],
          ['area', 'earth', { x: 31.5, z: 6.4, rx: 2, rz: 1.8, wobble: 0.3, lobes: 5 }],
          ['sunkenLane', LANE.slice(0, 8), { depth: 1.5, width: 3.8 }],
          ['embankment', RAIL, { height: 0.8, top: 4.4 }],
          // ground you can read: the meadow mown in strips, a pale verge where the lane leaves its cutting, cattle tracks
          ['strips', { x0: -10, x1: 19, z0: 8.6, z1: 16.6 }, { along: 'z', width: 2.3, tones: ['dry', 'grass'], skew: 0.25 }],
          ['band', 'dry', LANE.slice(6, 10), { width: 6.4, wobble: 0.2 }],
          ['band', 'dry', [[27, 7], [40, 12.4], [56, 10.4], [66, 12]], { width: 0.9, wobble: 0.3 }],
          ['band', 'dry', [[46, -4.6], [54, -8], [64, -6.4]], { width: 0.9, wobble: 0.3 }],
          ['path', 'lane', LANE],
          ['path', 'rail', RAIL],
          ['path', 'footpath', [[-14, -3], [-13.4, -9], [-12, -20], [-12, -34]]],
          ['path', 'footpath', [[-10, 3], [-16, 8], [-22, 10]]],
          // boundaries: none of them straight. The field gate is the gap in the north hedge.
          ['boundary', 'hedgebank', [[-86, -6.5], [-70, -8.2], [-52, -4.6], [-34, -9], [-14, -7.2], [4, -8.6], [18, -6.4], [27, -7.4]], { gaps: [{ at: 0.642, width: 3.8, gate: true }], trees: false }],
          // (no hedgerow trees on this bank: from the north and east they stood between the camera and the crossing fight)
          ['boundary', 'hedgebank', [[-86, 8.2], [-70, 6.2], [-52, 10], [-38, 6.4]], {}],
          ['boundary', 'hedgebank', [[-2, 6.2], [10, 5.6], [20, 7.8]], { trees: false }],
          ['boundary', 'wall', [[44.5, -2.4], [52, -3.2], [60, -2.2], [67, -3]], { gaps: [{ at: 0.4, width: 2.4 }] }],
          ['boundary', 'wire', [[43, 8.6], [56, 8], [68, 8.8]]],
          ['fence', 'rail', [[-36, 7], [-30, 9.4], [-26, 15], [-27.5, 17.5]], { broken: 0.5 }],
          ['fence', 'rail', [[-4, 7.5], [-8, 12], [-12, 16.5]], { broken: 0.3, stile: [0.45] }],
          ['fence', 'rail', [[28, -8], [34, -9.5], [39.4, -9]], { broken: 0.2 }],
          // landmarks, near and far
          ['tree', -60, -13.5, 7.5, { lumps: 8, fat: 1.1 }],
          ['tree', -80, -11.6, 6.2, { lumps: 7, fat: 1.05 }],
          ['tree', -22, -12.6, 5.6, { lumps: 7, fat: 1.05 }],
          ['bush', 14, -12.4, { kind: 'elder', size: 1.5 }],
          ['tree', 60, -11, 6.5, { lumps: 7 }],
          ['bush', -31, 12.6, { kind: 'thorn', size: 1.5, lean: 0.34 }],
          ['bush', -13.5, 14.8, { kind: 'elder', size: 1.2 }],
          ['bush', -24.5, 8.2, { kind: 'bramble', size: 1.2 }],
          ['bush', 24, -3.6, { kind: 'gorse' }],
          ['bush', 27, 6.4, { kind: 'round', size: 1.1 }],
          ['bush', 47, -6.5, { kind: 'gorse', size: 0.9 }],
          ['bush', 56, 10.5, { kind: 'bramble' }],
          ['bush', 31, 9.6, { kind: 'elder' }],
          ['prop', 'hayrick', -14, 10.6],
          ['prop', 'haycock', -9.5, 13.2],
          ['prop', 'haycock', -7.4, 10.4],
          ['prop', 'shrine', -17.4, -5.6, { yaw: 0.4 }],
          ['prop', 'cart', 5, 4.8, { yaw: 0.3 }],
          ['prop', 'trough', 22, -4.8, { yaw: 0.15 }],
          ['prop', 'woodpile', 45.6, -5.2, { yaw: 1.3 }],
          ['prop', 'churns', 39.2, -3.8],
          ['prop', 'log', -62, 4.6, { yaw: 1.2, solid: false }],
          ['prop', 'stump', 12.5, -4.6],
          ['prop', 'scarecrow', -50, -12.5, { yaw: 0.6 }],
          ['prop', 'cartwheel', -3.4, 6.2, { yaw: 1.1 }],
        ],
        dressMore: [
          { what: 'buttercup', where: 'meadow', density: 55, cluster: 0.7, in: { x0: -36, x1: -12, z0: 7, z1: 16.6 } },
          { what: 'clover', where: 'meadow', density: 40, cluster: 0.8, in: { x0: 44, x1: 66, z0: -16, z1: -4 } },
          { what: 'clover', where: 'meadow', density: 30, cluster: 0.8, in: { x0: 22, x1: 40, z0: 8, z1: 16 } },
          { what: 'molehill', where: 'grass', density: 2.5, cluster: 0.8, in: { x0: 44, x1: 66, z0: 9, z1: 16 } },
        ],
      },
      props: [
        { kind: 'gates', at: [37, 3.8], yaw: 0.55 },
        { kind: 'hut', at: [43.2, -1.2] },
        { kind: 'board', at: [41.9, 0.3] },
        { kind: 'poles', line: RAIL, every: 26 },
        { kind: 'figure', id: 'sentryA', who: 'sentry', at: [35.5, 1.5], yaw: -1.6 },
        { kind: 'figure', id: 'sentryB', who: 'sentry', at: [39.5, 6.2], yaw: -1.9 },
        { kind: 'note', id: 'crossingNote', at: [33, 2.6, 2.5], text: 'FIGHT GOES HERE' },
      ],
      entries: {
        fromPasture: { x: -81.5, z: 0.6, yaw: 1.57 },
        fromOrchard: { x: -13.8, z: -4.6, yaw: 0 },
        fromCottage: { x: 41, z: -13.4, yaw: 0 },
        atCrossing: { x: 20, z: 1, yaw: 1.57 },
      },
      legs: [
        { id: '3a', from: 'The gap', to: 'the field gate', table: 55, points: [[-81.5, 0.6], [-70, -1], [-52, 3], [-34, -2], [-14, 0.5]], runs: ['W3a'] },
        { id: '3b', from: 'The field gate', to: 'sight of the crossing', table: 42, points: [[-14, 0.5], [4, -1.5], [20, 1], [29, 1]], runs: ['W3b'] },
        { id: '3c', from: 'The crossing', to: 'the track bed', table: 30, when: 'crossingClear', points: [[37, 4.4], [50, 4], [66, 4]], runs: ['W3c'] },
      ],
      triggers: [
        { id: 'enter', at: [-81.5, 0.6], r: 6, do: [{ say: ['3.01'] }] },
        { id: 'fieldGate', at: [-14, 0.5], r: 3.5, do: [{ say: ['3.05'] }] },
        // the tutorial contact, as a marked placeholder: its lines, and the sentries go down
        // the tutorial contact (fight 'crossing' in fights.js): a marked placeholder until the combat module is wired
        { id: 'crossing', at: [29, 1], r: 4, do: [{ fight: 'crossing' }] },
        { id: 'trackBed', at: [51, 4], r: 4, when: 'crossingClear', do: [{ say: ['3.15'] }] },
        { id: 'toOrchard', at: [-13.2, -9.4], r: 1.8, repeat: true, do: [{ exit: { to: 'orchard', entry: 'gate' } }] },
        { id: 'toCottage', at: [41.4, -15.6], r: 1.6, repeat: true, when: 'crossingClear', do: [{ exit: { to: 'cottage', entry: 'road' } }] },
        { id: 'toLine', at: [65.5, 4], r: 2.4, repeat: true, when: 'crossingClear', do: [{ exit: { to: 'line', entry: 'fromLane' } }] },
      ],
      hotspots: [
        { id: 'gates', at: [37, 1.7, 3.8], label: 'The gates', when: 'crossingClear', do: [{ say: ['3.12', '3.13'] }] },
        { id: 'board', at: [41.9, 1.9, 0.3], label: 'Chalk board', when: 'crossingClear', do: [{ say: ['3.14'] }] },
      ],
      exits: [],
      // for the phase that builds the contact (section 4: "the banks (tall, with gaps), the cart (tall), the trough (low),
      // two scrapes at the crossing"; two sentries)
      cover: [
        { kind: 'tall', what: 'north bank', line: [[4, -7.6], [27, -6.6]] },
        { kind: 'tall', what: 'cart', at: [5, 4.8] },
        { kind: 'low', what: 'trough', at: [22, -4.8] },
        { kind: 'ground', what: 'scrape', at: [33.5, -1] },
        { kind: 'ground', what: 'scrape', at: [34.5, 7] },
      ],
      enemies: [
        { role: 'sentry', at: [35.5, 1.5] },
        { role: 'sentry', at: [39.5, 6.2] },
      ],
    };
  },
};
