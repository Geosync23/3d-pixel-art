// Branch E: the farm. Combat, a decent battle. 60 x 40, forty-two metres up the road from the points.
//
// Composition: the road comes in along the near side past a duck pond and an orchard, and the farm stands across it: a
// yard inside a stone wall taller than a man, the gateway on the road, the house in the far left corner with its
// shutters closed, the long barn down the right side with its loft door open over the double doors, the well in the
// middle, and two lorries nose to the gate with their engines warm. The yard is cobbled and pale against the grass. A
// gap in the back wall, by the house, is the other way in.
//
// The fight ('farm' in fights.js) is a marked placeholder until the combat module is wired.
const ROAD = [[-60, 15.6], [-34, 15.4], [-20, 14.4], [-8, 13.6], [10, 14.4], [26, 13.4], [50, 14]];

export default {
  id: 'farm',
  prepare() {
    return {
      id: 'farm',
      name: 'Branch E: the farm',
      section: 'E',
      bounds: { x0: -34, x1: 26, z0: -20, z1: 20 },
      clock: 1,
      startWith: ['lofty', 'taff', 'joe', 'pryce'],
      ground: {
        seed: 82,
        roll: { amp: 0.5, scale: 0.035, detail: 0.08 },
        mist: false,
        // the yard is cobbled: one plain grey, with the mud and earth drawn on it as shapes
        tones: { road: [['sky', 4], ['sky', 4]] },
        features: [
          ['knoll', -24, -12, 12, 1.4],
          ['hollow', -21, 8.6, 1, 0.8, { rx: 4.2, rz: 2.6, wet: true }],
          ['field', 'orchard', { x0: -33, x1: -17, z0: -18, z1: 3.6 }],
          ['field', 'plots', { x0: -11.6, x1: -3, z0: -19.6, z1: -16.6 }],
          ['strips', { x0: -32, x1: 24, z0: 16.8, z1: 20 }, { along: 'x', width: 1.5, tones: ['dry', 'grass'] }],
          ['field', 'wheat', { x0: 19.4, x1: 26, z0: -18, z1: 7 }],
          // the yard: cobbles, worn to mud at the gateway and the barn doors, dark round the heap
          ['area', 'road', { x: 2, z: -3, rx: 14.6, rz: 11.6, wobble: 0.04, lobes: 4 }],
          ['area', 'mud', { x: 8, z: 9.4, rx: 3.4, rz: 2.6, wobble: 0.3 }],
          ['area', 'mud', { x: 9.6, z: -4, rx: 2.4, rz: 3.2, wobble: 0.3 }],
          ['area', 'earth', { x: -9, z: -2, rx: 3.4, rz: 2.6, wobble: 0.3 }],
          ['area', 'mud', { x: -2, z: -15.4, rx: 2.2, rz: 1.8, wobble: 0.3 }],
          ['area', 'lush', { x: -21, z: 8.8, rx: 8, rz: 4, wobble: 0.35, lobes: 5 }],
          ['area', 'dry', { x: -24, z: -12, rx: 8, rz: 5, wobble: 0.4, lobes: 5 }],
          ['band', 'dry', ROAD, { width: 6.4, wobble: 0.2 }],
          ['band', 'dry', [[-2, -16], [-6, -19], [-14, -19.4]], { width: 0.9, wobble: 0.3 }],
          ['path', 'track', ROAD],
          ['path', 'track', [[8, 13.6], [8, 9], [7, 5]]],
          // the yard wall: the gateway on the road side, the gap in the back wall by the house
          ['boundary', 'wall', [[-13, 9], [17, 9]], { gaps: [{ at: 0.7, width: 4.4 }] }],
          ['boundary', 'wall', [[-13, -15], [17, -15]], { gaps: [{ at: 0.367, width: 2.6 }] }],
          ['boundary', 'wall', [[-13, 9], [-13, -15]], {}],
          ['boundary', 'wall', [[17, 9], [17, -15]], {}],
          ['boundary', 'hedgebank', [[-34, 11.6], [-26, 12.2], [-25.6, 12]], {}],
          ['boundary', 'hedgebank', [[-36, 18.6], [-10, 18.2], [12, 19], [30, 18]], { trees: false }],
          ['fence', 'rail', [[-16.6, 4], [-16, -8], [-17, -18]], { broken: 0.2 }],
          ['fence', 'rail', [[-26, 11], [-22, 12.4], [-15, 11.4]], { broken: 0.4 }],
          ['tree', -16, -16.8, 7.6, { lumps: 8, fat: 1.15 }],
          ['tree', 21.6, 10.4, 6.6, { lumps: 7 }],
          ['tree', -30, 8, 6.2, { lumps: 7 }],
          ['bush', -14.6, 10.4, { kind: 'elder', size: 1.2 }],
          ['bush', 18.6, 10.6, { kind: 'bramble' }],
          ['bush', 19, -16.4, { kind: 'elder' }],
          ['bush', -26, 5.6, { kind: 'thorn', size: 1.2, lean: 0.3 }],
          ['bush', 3, 11.2, { kind: 'round', size: 0.9 }],
          ['prop', 'well', 1, -3],
          ['prop', 'cart', -5, 3, { yaw: 0.5 }],
          ['prop', 'trough', -11.6, 4.6, { yaw: 1.57 }],
          ['prop', 'woodpile', -1.6, -9.6, { yaw: 0 }],
          ['prop', 'churns', -2, -7.6],
          ['prop', 'barrel', 10.2, 4.4],
          ['prop', 'bench', -8.6, -7.8, { yaw: 0 }],
          ['prop', 'cartwheel', 10.6, -10.4, { yaw: 1.4 }],
          ['prop', 'haycock', 14.6, 6.4],
          ['prop', 'beehive', -29, -4],
          ['prop', 'beehive', -27, -5.4],
        ],
        dressMore: [
          { what: 'buttercup', where: 'meadow', density: 50, cluster: 0.7, in: { x0: -30, x1: -14, z0: 4.6, z1: 12 } },
          { what: 'reed', where: 'water', density: 7 },
          { what: 'nettle', where: 'boundary', density: 5, within: 1.4, cluster: 0.4 },
          { what: 'stone', where: 'path', density: 2, within: 1.0 },
        ],
      },
      props: [
        { kind: 'farmhouse', at: [-7, -11.5], w: 9, d: 6 },
        { kind: 'barn', at: [14, -4], w: 6, d: 14 },
        { kind: 'lorry', id: 'lorryA', at: [3.6, 2], yaw: -Math.PI / 2 },
        { kind: 'lorry', id: 'lorryB', at: [7.4, 2.6], yaw: -Math.PI / 2 },
        { kind: 'manure', at: [-9, -2] },
        { kind: 'figure', id: 'farmGateA', who: 'sentry', at: [5.4, 9.8], yaw: 0, down: 'farmTaken' },
        { kind: 'figure', id: 'farmGateB', who: 'sentry', at: [10.6, 8.4], yaw: 0.3, down: 'farmTaken' },
        { kind: 'figure', id: 'farmLorryA', who: 'sentry', at: [1.6, 0], yaw: 0.6, down: 'farmTaken' },
        { kind: 'figure', id: 'farmLorryB', who: 'sentry', at: [5.5, -2.6], yaw: 0, down: 'farmTaken' },
        { kind: 'figure', id: 'farmLorryC', who: 'sentry', at: [9.6, 0.4], yaw: -0.4, down: 'farmTaken' },
        { kind: 'figure', id: 'farmLoftA', who: 'sentry', at: [10.5, -4.7], y: 3.45, yaw: -1.57, stance: 'kneel', down: 'farmTaken' },
        { kind: 'figure', id: 'farmLoftB', who: 'sentry', at: [10.5, -3.3], y: 3.45, yaw: -1.57, stance: 'kneel', down: 'farmTaken' },
        { kind: 'note', id: 'farmNote', at: [3, 5.4, -2], text: 'FIGHT GOES HERE', gone: 'farmTaken' },
      ],
      solids: [
        { x0: -11.5, x1: -2.5, z0: -14.5, z1: -8.5 },
        { x0: 11, x1: 17, z0: -11, z1: 3 },
        { x0: 2.6, x1: 4.6, z0: -1, z1: 5 },
        { x0: 6.4, x1: 8.4, z0: -0.4, z1: 5.6 },
        { x0: -10.6, x1: -7.4, z0: -3.2, z1: -0.8 },
      ],
      entries: { road: { x: -31.4, z: 15.4, yaw: 1.57 } },
      legs: [
        { id: 'E-out', from: 'The points', to: 'the farm gateway', table: 42, when: '!farmTaken', points: [[-31.4, 15.4], [-20, 14.4], [-8, 13.6], [4, 14], [8, 12.4]], runs: ['WE-out'] },
        { id: 'E-back', from: 'The farm gateway', to: 'the points', table: 42, when: 'farmTaken', anywhere: true, points: [[8, 12.4], [4, 14], [-8, 13.6], [-20, 14.4], [-31.4, 15.4]], runs: ['WE-back'] },
      ],
      triggers: [
        { id: 'enter', at: [-31.4, 15.4], r: 5, when: '!farmTaken', do: [{ say: ['E.01', 'E.02'] }] },
        { id: 'gateway', at: [7.4, 12.6], r: 3.4, when: '!farmTaken', do: [{ fight: 'farm' }, { objective: 'The yard is ours. Look in the lorries, then back to the points' }] },
        { id: 'back', at: [-33.4, 15.4], r: 1.3, repeat: true, do: [{ exit: { to: 'points', entry: 'fromFarm' } }] },
      ],
      hotspots: [
        { id: 'lorryBed', at: [3.6, 2.4, -1.6], label: 'The lorry bed', reach: 3.4, when: 'farmTaken', do: [{ say: ['E.12'] }, { set: 'sawLadders' }] },
      ],
      exits: [],
    };
  },
};
