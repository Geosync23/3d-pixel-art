// Branch B: the keeper's cottage. Non-combat; the choice is an action.
//   Tap the pole (twice: look, then cut): Joe cuts the wire (wireCut). Then go in or not.
//   Go in with the wire whole: the telephone rings and Joe answers it as the sentry (phoneAnswered).
//   Walk past: nothing is set, and the halt rings at 06:00 and stands to (a later sandbox reads the flags).
// Going in sets metWidow.
//
// The cottage is 8 x 6, one room, drawn cut away like the shop bays of the city demo: the two walls on the far side stand
// to the eaves with their windows and a strip of roof over them; the two on the near side stop at the sill, so the room is
// seen into. Outside it is a place somebody lives: a walled garden with bean rows, a pump, a wood pile, a water butt, a
// bench by the door, the chalk board, hives, an apple tree, washing on a line.
const ROAD = [[0.5, 32], [0, 17.2], [2.2, 8], [-1, 0], [0, -8.6]];

export default {
  id: 'cottage',
  prepare() {
    return {
      id: 'cottage',
      name: "Branch B: the keeper's cottage",
      section: 'B',
      bounds: { x0: -16, x1: 16, z0: -24, z1: 19.5 },
      clock: 1,
      ground: {
        seed: 52,
        roll: { amp: 0.4, scale: 0.05, detail: 0.08 },
        mist: false,
        features: [
          ['knoll', -9, 9, 8, 1.2],
          ['field', 'plots', { x0: -14.5, x1: -5.2, z0: -19.5, z1: -7 }, { along: 'z' }],
          ['area', 'dry', { x: 8.6, z: 4, rx: 5.6, rz: 7, wobble: 0.35, lobes: 4 }],
          ['area', 'lush', { x: -9, z: 9, rx: 5, rz: 5, wobble: 0.4 }],
          ['area', 'earth', { x: 0.4, z: -8, rx: 3.6, rz: 2.2, wobble: 0.25 }],
          // the green in front of the cottage: scythed in strips, worn bare at the gate, a path trodden to the hives
          ['strips', { x0: 3.4, x1: 12, z0: -3, z1: 12 }, { along: 'z', width: 2.0, tones: ['dry', 'grass'], skew: 0.2 }],
          ['band', 'dry', ROAD, { width: 6.0, wobble: 0.2 }],
          ['band', 'dry', [[6, -5.4], [9, -7.4], [10.6, -9]], { width: 0.9, wobble: 0.3 }],
          ['area', 'mud', { x: 4.6, z: -5.2, rx: 1.8, rz: 1.4, wobble: 0.3 }],
          ['path', 'lane', ROAD],
          ['path', 'footpath', [[1, -8], [4.4, -6.4], [6, -5.4]]],
          ['boundary', 'wall', [[-15.4, -5.6], [-9, -6.4], [-3.2, -5.6]], {}],
          ['boundary', 'wall', [[3.6, -5.2], [9, -4.2], [13.4, -6], [14.2, -14]], { gaps: [{ at: 0.2, width: 2.2 }] }],
          ['fence', 'rail', [[-13.6, 16], [-12.4, 6], [-14, -4]], { broken: 0.4 }],
          ['fence', 'rail', [[12.6, 17], [13.6, 8], [12.4, 0]], { broken: 0.3, stile: [0.5] }],
          ['tree', -9.6, -21.6, 5.4, { lumps: 7, fat: 1.2 }],
          ['tree', 11.4, -19.8, 6.2, { lumps: 7 }],
          ['prop', 'pump', 6.2, -5.2, { yaw: 0.4 }],
          ['prop', 'woodpile', 7.2, -14.6, { yaw: 1.57 }],
          ['prop', 'waterbutt', -4.9, -16.4],
          ['prop', 'bench', -2.5, -9.25],
          ['prop', 'beehive', 10.6, -9.4, { yaw: -0.6 }],
          ['prop', 'beehive', 11.8, -11.2, { yaw: -0.8 }],
          ['prop', 'barrel', -4.9, -10.4],
          ['prop', 'churns', 2.9, -8.9],
          ['prop', 'haycock', 9.4, 9.6],
          ['prop', 'stump', -6.4, 3.4],
          ['bush', -4.8, -5.2, { kind: 'elder', size: 0.9 }],
          ['bush', 12.4, -3.6, { kind: 'bramble' }],
          ['bush', -11, 12.4, { kind: 'gorse' }],
          ['bush', 9.6, 14.6, { kind: 'round' }],
        ],
        dressMore: [
          { what: 'buttercup', where: 'meadow', density: 55, cluster: 0.7, in: { x0: -14, x1: -4, z0: 4, z1: 15 } },
          { what: 'clover', where: 'meadow', density: 40, cluster: 0.8, in: { x0: 3, x1: 13, z0: 12, z1: 19 } },
          { what: 'daisy', where: 'grass', density: 14, cluster: 0.9, in: { x0: -4, x1: 3, z0: -1, z1: 12 } },
        ],
      },
      props: [
        { kind: 'cottage', at: [0, -13], w: 8, d: 6 },
        { kind: 'pole', at: [5.6, -11.2] },
        { kind: 'washing', from: [-13.2, -4.2], to: [-6.2, -3.2] },
        { kind: 'figure', id: 'aubert', who: 'aubert', at: [-1.75, -14.6], yaw: 0, seated: true, stool: true },
      ],
      // walls a man cannot walk through: the door is the gap in the wall facing the road
      solids: [
        { x0: -4.2, x1: 4.2, z0: -16.3, z1: -15.7 },
        { x0: -4.3, x1: -3.7, z0: -16, z1: -10 },
        { x0: 3.7, x1: 4.3, z0: -16, z1: -10 },
        { x0: -4.2, x1: -0.9, z0: -10.3, z1: -9.7 },
        { x0: 0.9, x1: 4.2, z0: -10.3, z1: -9.7 },
        { x0: -2.6, x1: -0.9, z0: -14.4, z1: -13.3 },
        { x0: 5.2, x1: 6.0, z0: -11.6, z1: -10.8 },
      ],
      entries: { road: { x: 0, z: 17.2, yaw: Math.PI } },
      legs: [
        { id: 'B-out', from: 'Crossing', to: 'the cottage door', table: 25, when: '!metWidow', points: [[0, 17.2], [2.2, 8], [-1, 0], [0, -8.6]], runs: ['WB-out'] },
        { id: 'B-back', from: 'The cottage door', to: 'the crossing', table: 25, when: 'cottageDone', anywhere: true, points: [[0, -8.6], [-1, 0], [2.2, 8], [0, 17.2]], runs: ['WB-back-p', 'WB-back-m'] },
      ],
      triggers: [
        { id: 'inside', at: [0.6, -12.2], r: 1.7, do: [
          { set: 'metWidow' }, { say: ['B.02', 'B.03', 'B.04', 'B.05'] }, { wait: 4 }, { say: ['B.06', 'B.07', 'B.08', 'B.09', 'B.10'] },
          { unless: 'wireCut', do: [{ toast: 'The telephone rings' }, { say: ['B.11', 'B.12'] }, { set: 'phoneAnswered' }, { say: ['B.13', 'B.14', 'B.15', 'B.16', 'B.17'] }] },
          { set: 'cottageDone' },
        ] },
        { id: 'leaving', at: [0, -8.2], r: 1.5, when: 'cottageDone', do: [{ say: ['B.18', 'B.19'] }] },
        { id: 'back', at: [0, 19], r: 1.5, repeat: true, do: [{ exit: { to: 'lane', entry: 'fromCottage' } }] },
      ],
      hotspots: [
        { id: 'pole', at: [5.6, 2.6, -11.2], reach: 4.4, label: 'The telephone pole', when: '!phoneAnswered', needs: ['joe'], do: [{ say: ['B.01'] }], again: [{ toast: 'Joe cuts the wire' }, { prop: 'wire', state: 'cut' }, { set: 'wireCut' }] },
      ],
      exits: [],
      cover: [],
      enemies: [],
    };
  },
};
