// Branch A: the orchard. Non-combat; the choice is an action. A branch is a sandbox too: it holds its own spur (35 m from
// the field gate to the ladder) and the 24 x 24 orchard at the end of it.
// Choice: tap the lamp and Reece takes it (lampTaken); or walk away and the boy shows his flag (lampLeft).
//
// Composition: through the gate a footpath wanders up between a walled paddock and a row of hives, then into old apple
// trees in rows. The orchard climbs: the corner tree with the ladder stands on the highest ground, which is why a lookout
// would choose it. A broken rail fence, a well by the gate, long grass under the trees.
const PATH = [[0, 26], [0, 14.2], [-4, 4], [-2, -6], [4.6, -15], [6.2, -17.4]];

export default {
  id: 'orchard',
  prepare() {
    return {
      id: 'orchard',
      name: 'Branch A: the orchard',
      section: 'A',
      bounds: { x0: -14, x1: 14, z0: -33, z1: 17 },
      clock: 1,
      ground: {
        seed: 41,
        roll: { amp: 0.5, scale: 0.05, detail: 0.1 },
        mist: false,
        features: [
          ['knoll', 7, -22, 13, 2.2],
          ['hollow', -9, 3, 5, 0.6],
          ['field', 'orchard', { x0: -12.5, x1: 12.5, z0: -32, z1: -8.5 }],
          ['area', 'dry', { x: 7.5, z: 2.5, rx: 4.6, rz: 3.4, wobble: 0.3 }],
          ['area', 'lush', { x: -8.6, z: 3, rx: 4.4, rz: 5.5, wobble: 0.35, lobes: 4 }],
          ['area', 'mud', { x: 0, z: 13.4, rx: 2.6, rz: 2, wobble: 0.3 }],
          // the paddock before the trees: mown in strips on one side, a trodden line to the hives, a pale verge by the path
          ['strips', { x0: -6.5, x1: 3.6, z0: -7.6, z1: 8.6 }, { along: 'z', width: 2.0, tones: ['dry', 'grass'], skew: 0.2 }],
          ['band', 'dry', [[0.6, 9], [4, 6], [7.4, 4]], { width: 0.9, wobble: 0.3 }],
          ['band', 'dry', PATH, { width: 2.6, wobble: 0.25 }],
          ['path', 'footpath', PATH],
          ['boundary', 'hedgebank', [[-15, 12.6], [-6, 13.2], [6, 12.4], [15, 13]], { gaps: [{ at: 0.5, width: 3.6, gate: true }] }],
          ['boundary', 'wall', [[-13, 9.5], [-12, 0], [-13.4, -7]], { gaps: [{ at: 0.6, width: 2 }] }],
          ['fence', 'rail', [[12.6, 10], [11.4, 2], [12.8, -7.6]], { broken: 0.45 }],
          ['fence', 'rail', [[-12, -8.2], [-4, -9], [4, -8.4], [12, -9]], { broken: 0.35, gaps: [{ at: 0.42, width: 3 }] }],
          // the corner tree with the ladder against it: it overlooks the line, the road and the crossing
          ['tree', 8.6, -20.6, 6.2, { lumps: 8, fat: 1.15 }],
          ['prop', 'well', 4.6, 9.6, { yaw: 0.5 }],
          ['prop', 'beehive', 6.6, 3.6, { yaw: -0.3 }],
          ['prop', 'beehive', 8.4, 2.0, { yaw: -0.5 }],
          ['prop', 'beehive', 9.4, 4.0, { yaw: -0.2 }],
          ['prop', 'haycock', -8.5, -4.2],
          ['prop', 'barrel', -3.4, -10.4],
          ['prop', 'bench', 2.6, -11.6, { yaw: 0.3 }],
          ['prop', 'cartwheel', -11.6, 8.6, { yaw: 0.6 }],
          ['bush', -10.4, 9.8, { kind: 'elder' }],
          ['bush', 10.6, 8.6, { kind: 'bramble' }],
          ['bush', -8, -1.6, { kind: 'gorse', size: 0.9 }],
          ['bush', 11, -12, { kind: 'bramble', size: 1.2 }],
        ],
        dressMore: [
          { what: 'buttercup', where: 'meadow', density: 55, cluster: 0.7, in: { x0: -13, x1: -5, z0: -3, z1: 9 } },
          { what: 'clover', where: 'meadow', density: 40, cluster: 0.8, in: { x0: 4, x1: 12.5, z0: -7, z1: 1 } },
          { what: 'daisy', where: 'grass', density: 20, cluster: 0.9, in: { x0: -12, x1: 12, z0: -32, z1: -9 } },
        ],
      },
      props: [
        { kind: 'ladder', at: [7.5, -19.5], yaw: 0.8 },
        { kind: 'perch', at: [8.0, -19.9], y: 2.5, yaw: 0.8 },
        { kind: 'figure', id: 'boy', who: 'boy', at: [8.0, -19.9], y: 2.62, yaw: -2.5, seated: true, hidden: '!boySeen' },
      ],
      entries: { gate: { x: 0, z: 14.4, yaw: Math.PI } },
      legs: [
        { id: 'A-out', from: 'Field gate', to: 'the ladder', table: 35, when: '!boySeen', points: [[0, 14.4], [-4, 4], [-2, -6], [6.2, -17.4]], runs: ['WA-out'] },
        { id: 'A-back', from: 'The ladder', to: 'the field gate', table: 35, when: 'orchardDone', anywhere: true, points: [[6.2, -17.4], [-2, -6], [-4, 4], [0, 14.4]], runs: ['WA-back-t', 'WA-back-l'] },
      ],
      triggers: [
        { id: 'inSight', at: [-3.6, 1], r: 4, do: [{ say: ['A.01'] }] },
        { id: 'boy', at: [6.0, -17.0], r: 3.4, do: [{ set: 'boySeen' }, { say: ['A.02', 'A.03', 'A.04', 'A.05'] }, { objective: 'The boy and his lamp: take it, or leave him be' }] },
        // walking away is the other choice
        { id: 'walkAway', at: [-2, -6.4], r: 3, when: 'boySeen && !lampTaken', do: [{ set: 'lampLeft' }, { set: 'orchardDone' }, { say: ['A.09', 'A.10'] }] },
        { id: 'back', at: [0, 16.3], r: 1.6, repeat: true, do: [{ exit: { to: 'lane', entry: 'fromOrchard' } }] },
      ],
      hotspots: [
        { id: 'lamp', at: [8.0, 3.7, -19.9], label: 'Take the lamp', when: 'boySeen && !lampLeft', do: [{ set: 'lampTaken' }, { set: 'orchardDone' }, { say: ['A.06', 'A.07', 'A.08'] }] },
      ],
      exits: [],
      cover: [],
      enemies: [],
    };
  },
};
