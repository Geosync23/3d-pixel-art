// Branch A: the orchard. Non-combat; the choice is an action. A branch is a sandbox too: it holds its own spur (35 m from
// the field gate to the ladder) and the 24 x 24 orchard at the end of it.
// Choice: tap the lamp and Reece takes it (lampTaken); or walk away and the boy shows his flag (lampLeft).
export default {
  id: 'orchard',
  prepare() {
    return {
      id: 'orchard',
      name: 'Branch A: the orchard',
      section: 'A',
      bounds: { x0: -13, x1: 13, z0: -32, z1: 17 },
      look: 'bocage',
      sun: { pos: [-22, 13, 9], color: 0xfff0d8, k: 2.3 },
      ground: {
        seed: 41,
        roll: { amp: 0.4, scale: 0.05, detail: 0.1 },
        features: [
          ['field', 'orchard', { x0: -12, x1: 12, z0: -31, z1: -7 }],
          ['field', 'pasture', { x0: -12, x1: 12, z0: -6, z1: 12 }],
          ['path', 'footpath', [[0, 24], [0, 13], [-3, -2], [6, -17]]],
          ['boundary', 'hedgebank', [[-13, 12.5], [13, 12.5]], { gaps: [{ at: 0.5, width: 3.6, gate: true }] }],
          // the corner tree with the ladder against it: it overlooks the line, the road and the crossing
          ['tree', 8.6, -20.6, 5.6, { lumps: 7, fat: 1.1 }],
        ],
        scatter: { density: 1 },
      },
      props: [
        { kind: 'ladder', at: [7.6, -19.6], yaw: 0.8 },
        { kind: 'figure', id: 'boy', who: 'boy', at: [8.0, -20.0], y: 2.5, yaw: -2.4, hidden: '!boySeen' },
        { kind: 'hive', at: [-6, -12] },
        { kind: 'hive', at: [-7.6, -13.2] },
        { kind: 'hive', at: [-5, -24] },
      ],
      entries: { gate: { x: 0, z: 14.2, yaw: Math.PI } },
      legs: [
        { id: 'A-out', from: 'Field gate', to: 'the ladder', table: 35, when: '!boySeen', points: [[0, 14.2], [-3, -2], [6.4, -17.6]], runs: ['WA-out'] },
        { id: 'A-back', from: 'The ladder', to: 'the field gate', table: 35, when: 'orchardDone', anywhere: true, points: [[6.4, -17.6], [-3, -2], [0, 14.2]], runs: ['WA-back-t', 'WA-back-l'] },
      ],
      triggers: [
        { id: 'inSight', at: [-2, -5], r: 4.5, do: [{ say: ['A.01'] }] },
        { id: 'boy', at: [6.6, -17.4], r: 3.6, do: [{ set: 'boySeen' }, { say: ['A.02', 'A.03', 'A.04', 'A.05'] }, { objective: 'The boy and his lamp: take it, or leave him be' }] },
        // walking away is the other choice
        { id: 'walkAway', at: [0.5, -8.5], r: 3.2, when: 'boySeen && !lampTaken', do: [{ set: 'lampLeft' }, { set: 'orchardDone' }, { say: ['A.09', 'A.10'] }] },
        { id: 'back', at: [0, 16.2], r: 1.7, repeat: true, do: [{ exit: { to: 'lane', entry: 'fromOrchard' } }] },
      ],
      hotspots: [
        { id: 'lamp', at: [8.0, 3.4, -20.0], label: 'Take the lamp', when: 'boySeen && !lampLeft', do: [{ set: 'lampTaken' }, { set: 'orchardDone' }, { say: ['A.06', 'A.07', 'A.08'] }] },
      ],
      exits: [],
      cover: [],
      enemies: [],
    };
  },
};
