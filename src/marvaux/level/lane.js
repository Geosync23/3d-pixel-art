// Sandbox 3: the sunken lane and the level crossing. The document gives 130 x 30; this is 134 x 30 so the three legs come
// out at their table lengths. The tutorial contact at the crossing is NOT built in phase 1: a marked beat plays its lines
// and the two sentries simply go down ("fight goes here"). Cover and enemy placements are listed for the phase that adds it.
export default {
  id: 'lane',
  prepare() {
    return {
      id: 'lane',
      name: 'The lane and the crossing',
      section: 3,
      bounds: { x0: -68, x1: 67, z0: -15, z1: 15 },
      look: 'bocage',
      sun: { pos: [-24, 12, 8], color: 0xfff0d8, k: 2.3 },
      ground: {
        seed: 33,
        roll: { amp: 0.6, scale: 0.035, detail: 0.1 },
        features: [
          ['field', 'wheat', { x0: -66, x1: -18, z0: -15, z1: -9 }],
          ['field', 'stubble', { x0: -66, x1: -30, z0: 9, z1: 15 }],
          ['field', 'pasture', { x0: -26, x1: 14, z0: 9, z1: 15 }],
          ['sunkenLane', [[-80, 0], [-40, 1], [-12, -0.5], [10, 1], [26, 1]], { depth: 1.2 }],
          ['embankment', [[14, 24], [26, 12], [37, 5], [50, 4], [80, 4]], { height: 0.7, top: 4.4 }],
          ['path', 'lane', [[-80, 0], [-40, 1], [-12, -0.5], [10, 1], [29, 1], [37, 3.5], [40, -8], [40, -24]]],
          ['path', 'rail', [[14, 24], [26, 12], [37, 5], [50, 4], [80, 4]]],
          // the banks carry hedges; the field gate is the gap in the north one
          ['boundary', 'hedgebank', [[-68, -7.5], [-40, -7], [-12, -7.6], [10, -7], [28, -7.5]], { gaps: [{ at: 0.585, width: 3.6, gate: true }] }],
          ['boundary', 'hedgebank', [[-68, 7.5], [-40, 8], [-12, 7.2], [8, 8]], {}],
          ['boundary', 'wire', [[44, 8], [67, 8.5]]],
          ['boundary', 'wire', [[46, -1], [67, 0]]],
        ],
        scatter: { density: 1 },
      },
      props: [
        { kind: 'trough', at: [22, -4.5] },
        { kind: 'cart', at: [4, 4.2], yaw: 0.3 },
        { kind: 'gates', at: [37, 3.8], yaw: 0.55 },
        { kind: 'hut', at: [42.5, -2.6] },
        { kind: 'board', at: [41.2, -1.2] },
        { kind: 'figure', id: 'sentryA', who: 'sentry', at: [35.5, 1.5], yaw: -1.6 },
        { kind: 'figure', id: 'sentryB', who: 'sentry', at: [39.5, 6.2], yaw: -1.9 },
        { kind: 'note', id: 'fightNote', at: [33, 2.4, 2.5], text: 'FIGHT GOES HERE' },
      ],
      entries: {
        fromPasture: { x: -65.5, z: 0, yaw: 1.57 },
        fromOrchard: { x: -12, z: -5.2, yaw: 0 },
        fromCottage: { x: 40, z: -11.5, yaw: 0 },
      },
      legs: [
        { id: '3a', from: 'The gap', to: 'the field gate', table: 55, points: [[-65.5, 0], [-40, 1], [-12, -0.5]], runs: ['W3a'] },
        { id: '3b', from: 'The field gate', to: 'sight of the crossing', table: 42, points: [[-12, -0.5], [10, 1], [29, 1]], runs: ['W3b'] },
        { id: '3c', from: 'The crossing', to: 'the track bed', table: 30, when: 'crossingClear', points: [[37, 4.4], [50, 4], [66, 4]], runs: ['W3c'] },
      ],
      triggers: [
        { id: 'enter', at: [-65.5, 0], r: 6, do: [{ say: ['3.01'] }] },
        { id: 'fieldGate', at: [-12, -0.5], r: 5, do: [{ say: ['3.05'] }] },
        // the tutorial contact, as a marked placeholder: its lines, and the sentries go down
        { id: 'crossing', at: [29, 1], r: 5, do: [{ say: ['3.06'] }, { toast: 'Fight goes here: the tutorial contact is a later phase' }, { say: ['3.07'] }, { figure: 'sentryA', state: 'down' }, { figure: 'sentryB', state: 'down' }, { prop: 'fightNote', state: 'hide' }, { set: 'crossingClear' }, { say: ['3.09', '3.10', '3.11'] }] },
        { id: 'trackBed', at: [51, 4], r: 4, when: 'crossingClear', do: [{ say: ['3.15'] }] },
        { id: 'toOrchard', at: [-12, -9.6], r: 2, repeat: true, do: [{ exit: { to: 'orchard', entry: 'gate' } }] },
        { id: 'toCottage', at: [40, -13.6], r: 1.6, repeat: true, when: 'crossingClear', do: [{ exit: { to: 'cottage', entry: 'road' } }] },
        { id: 'end', at: [65.5, 4], r: 2.4, when: 'crossingClear', do: [{ end: true }] },
      ],
      hotspots: [
        { id: 'gates', at: [37, 1.6, 3.8], label: 'The gates', when: 'crossingClear', do: [{ say: ['3.12', '3.13'] }] },
        { id: 'board', at: [41.2, 1.7, -1.2], label: 'Chalk board', when: 'crossingClear', do: [{ say: ['3.14'] }] },
      ],
      exits: [],
      // for the phase that builds the contact (section 4: "the banks (tall, with gaps), the cart (tall), the trough (low),
      // two scrapes at the crossing"; two sentries)
      cover: [
        { kind: 'tall', what: 'north bank', line: [[10, -6], [28, -6.5]] },
        { kind: 'tall', what: 'cart', at: [4, 4.2] },
        { kind: 'low', what: 'trough', at: [22, -4.5] },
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
