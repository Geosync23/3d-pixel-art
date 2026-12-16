// Branch B: the keeper's cottage. Non-combat; the choice is an action.
//   Tap the pole (twice: look, then cut): Joe cuts the wire (wireCut). Then go in or not.
//   Go in with the wire whole: the telephone rings and Joe answers it as the sentry (phoneAnswered).
//   Walk past: nothing is set, and the halt rings at 06:00 and stands to (a later sandbox reads the flags).
// Going in sets metWidow. The cottage is 8 x 6, one room, drawn cut away: its walls stand a metre high.
export default {
  id: 'cottage',
  prepare() {
    return {
      id: 'cottage',
      name: "Branch B: the keeper's cottage",
      section: 'B',
      bounds: { x0: -15, x1: 15, z0: -22, z1: 18.5 },
      look: 'bocage',
      sun: { pos: [-22, 13, 9], color: 0xfff0d8, k: 2.3 },
      ground: {
        seed: 52,
        roll: { amp: 0.3, scale: 0.05, detail: 0.08 },
        features: [
          ['field', 'plots', { x0: -13, x1: -5, z0: -18, z1: -6 }, { along: 'z' }],
          ['field', 'pasture', { x0: 6, x1: 14, z0: -4, z1: 14 }],
          ['path', 'lane', [[0, 30], [0, 15], [1, 3], [0, -9]]],
          ['boundary', 'wall', [[-13, -4.5], [-4, -5]], {}],
        ],
        scatter: { density: 1 },
      },
      props: [
        { kind: 'cottage', at: [0, -13], w: 8, d: 6 },
        { kind: 'pole', at: [5.6, -11.2] },
        { kind: 'figure', id: 'aubert', who: 'aubert', at: [-1.6, -14.2], yaw: 0.6, seated: true },
      ],
      // walls a man cannot walk through: the door is the gap in the south wall
      solids: [
        { x0: -4.2, x1: 4.2, z0: -16.3, z1: -15.7 },
        { x0: -4.3, x1: -3.7, z0: -16, z1: -10 },
        { x0: 3.7, x1: 4.3, z0: -16, z1: -10 },
        { x0: -4.2, x1: -0.9, z0: -10.3, z1: -9.7 },
        { x0: 0.9, x1: 4.2, z0: -10.3, z1: -9.7 },
        { x0: -2.6, x1: -0.9, z0: -14.9, z1: -13.4 },
        { x0: 5.2, x1: 6.0, z0: -11.6, z1: -10.8 },
      ],
      entries: { road: { x: 0, z: 16, yaw: Math.PI } },
      legs: [
        { id: 'B-out', from: 'Crossing', to: 'the cottage door', table: 25, when: '!metWidow', points: [[0, 16], [1, 3], [0, -8.6]], runs: ['WB-out'] },
        { id: 'B-back', from: 'The cottage door', to: 'the crossing', table: 25, when: 'cottageDone', anywhere: true, points: [[0, -8.6], [1, 3], [0, 16]], runs: ['WB-back-p', 'WB-back-m'] },
      ],
      triggers: [
        { id: 'inside', at: [0.6, -12.2], r: 1.7, do: [
          { set: 'metWidow' }, { say: ['B.02', 'B.03', 'B.04', 'B.05'] }, { wait: 4 }, { say: ['B.06', 'B.07', 'B.08', 'B.09', 'B.10'] },
          { unless: 'wireCut', do: [{ toast: 'The telephone rings' }, { say: ['B.11', 'B.12'] }, { set: 'phoneAnswered' }, { say: ['B.13', 'B.14', 'B.15', 'B.16', 'B.17'] }] },
          { set: 'cottageDone' },
        ] },
        { id: 'leaving', at: [0, -8.2], r: 1.5, when: 'cottageDone', do: [{ say: ['B.18', 'B.19'] }] },
        { id: 'back', at: [0, 17.8], r: 1.6, repeat: true, do: [{ exit: { to: 'lane', entry: 'fromCottage' } }] },
      ],
      hotspots: [
        { id: 'pole', at: [5.6, 2.6, -11.2], label: 'The telephone pole', when: '!phoneAnswered', needs: ['joe'], do: [{ say: ['B.01'] }], again: [{ toast: 'Joe cuts the wire' }, { prop: 'wire', state: 'cut' }, { set: 'wireCut' }] },
      ],
      exits: [],
      cover: [],
      enemies: [],
    };
  },
};
