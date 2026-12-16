// Branch D: the hut. Combat, very brief; then a choice by action. Twenty-five metres from the points.
//
// Composition: the tail of the long siding runs across the middle with two empty wagons at its buffer stop, and the
// siding fence in front of them with a gap where the path goes through. Beyond the wagons a cinder yard and the
// platelayers' hut, tarred boards, a stove pipe with smoke on it, opened to the camera like the cottage. A coal stage
// to the right of the path, a patch of garden beside the hut, nettles round everything.
//
// The contact ('hut' in fights.js): two men come round the end of the wagon at ten metres. A marked placeholder for now.
// Then inside: a boy asleep on the bench with his boots off, the wall timetable, and three things to tap:
// the rope (he is tied and left by the stove), the door (he is sent home), his rifle (the bolt comes out and he is left).
const SIDING = [[-44, -4], [-14, -4.6], [6.6, -4.3]];

export default {
  id: 'hut',
  prepare() {
    return {
      id: 'hut',
      name: 'Branch D: the hut',
      section: 'D',
      bounds: { x0: -18, x1: 18, z0: -16, z1: 15 },
      clock: 1,
      startWith: ['lofty', 'taff', 'joe', 'pryce'],
      ground: {
        seed: 71,
        roll: { amp: 0.4, scale: 0.04, detail: 0.08 },
        mist: false,
        features: [
          ['knoll', -12, 10, 9, 1.0],
          ['field', 'plots', { x0: 9.4, x1: 16.6, z0: -14, z1: -8.6 }],
          // the cinder yard round the hut, coal dust by the stage, the trodden gap in the fence
          ['area', 'earth', { x: 4.6, z: -10, rx: 6.6, rz: 4.4, wobble: 0.25, lobes: 6 }],
          ['area', 'earth', { x: 9, z: 2.4, rx: 4.6, rz: 2.6, wobble: 0.3, lobes: 5 }],
          ['area', 'mud', { x: 0, z: 8.6, rx: 2.2, rz: 1.8, wobble: 0.3 }],
          ['area', 'dry', { x: -11, z: 9.6, rx: 6.4, rz: 3.4, wobble: 0.4, lobes: 5 }],
          ['area', 'lush', { x: -10, z: -10.6, rx: 6.6, rz: 3.8, wobble: 0.35, lobes: 4 }],
          ['area', 'lush', { x: 12, z: 9.6, rx: 5, rz: 3, wobble: 0.35, lobes: 5 }],
          ['embankment', SIDING, { height: 0.5, top: 4.4 }],
          ['path', 'rail', SIDING],
          ['path', 'footpath', [[0, 30], [0, 12.4], [-3, 4], [1, -2], [1.4, -6.4], [4.6, -9.4], [5.5, -10.6]]],
          ['boundary', 'hedgebank', [[-24, -14.6], [-8, -15.4], [3, -15.2]], { trees: false }],
          ['boundary', 'wire', [[8, -15], [17.4, -14.6], [18, -6]]],
          ['fence', 'rail', [[-20, 8], [-10, 8.9], [-1.8, 8.6]], { broken: 0.15 }],
          ['fence', 'rail', [[1.8, 8.5], [9, 8.2], [20, 9.1]], { broken: 0.25 }],
          ['tree', -16.6, -13.4, 4.4, { lumps: 6, fat: 1.1 }],
          ['tree', 14.6, 11.6, 6, { lumps: 7 }],
          ['bush', -15, 2.4, { kind: 'bramble', size: 1.2 }],
          ['bush', -6.4, -9, { kind: 'elder' }],
          ['bush', 14.4, -5, { kind: 'elder', size: 1.2 }],
          ['bush', -8, 12, { kind: 'gorse' }],
          ['bush', 6, 12.4, { kind: 'round' }],
          ['prop', 'woodpile', 8.6, -11.6, { yaw: 1.57 }],
          ['prop', 'waterbutt', 2.6, -11.4],
          ['prop', 'barrel', 12.6, 1.6],
          ['prop', 'bench', 2.4, -9.6, { yaw: 0.2 }],
          ['prop', 'stump', -4.6, 2],
          ['prop', 'cartwheel', 8.2, -9.6, { yaw: 0.4 }],
        ],
        dressMore: [
          { what: 'nettle', where: 'grass', density: 6, cluster: 0.8, in: { x0: -4, x1: 10, z0: -15.6, z1: -13.8 } },
          { what: 'clover', where: 'meadow', density: 40, cluster: 0.8, in: { x0: -17, x1: -5, z0: 6.4, z1: 13 } },
          { what: 'dryclump', where: 'path', density: 3, within: 1.2 },
        ],
      },
      props: [
        { kind: 'wagon', at: [-3.2, -4.45], yaw: -0.02 },
        { kind: 'wagon', at: [-9.6, -4.55], yaw: -0.02, coal: true },
        { kind: 'buffer', at: [7.0, -4.3] },
        { kind: 'coalstage', at: [9, 2], w: 5 },
        { kind: 'platehut', at: [5.5, -12.5], w: 4, d: 3 },
        { kind: 'figure', id: 'reliefA', who: 'sentry', at: [-1.5, -7.2], yaw: 0.3, hidden: '!hutContact', down: 'hutClear' },
        { kind: 'figure', id: 'reliefB', who: 'sentry', at: [0.2, -8], yaw: 0.2, hidden: '!hutContact', down: 'hutClear' },
        { kind: 'figure', id: 'lad', who: 'sentry', at: [4.75, -13.5], yaw: 1.57, lying: true, y: 0.62, hidden: 'boyFreed' },
        { kind: 'note', id: 'hutNote', at: [-0.6, 3.2, -7.4], text: 'FIGHT GOES HERE', gone: 'hutClear' },
      ],
      // the hut's walls (the door is the gap in the wall facing the path), the wagons, the coal stage
      solids: [
        { x0: 3.3, x1: 7.7, z0: -14.2, z1: -13.9 },
        { x0: 3.3, x1: 3.6, z0: -14, z1: -11 },
        { x0: 7.4, x1: 7.7, z0: -14, z1: -11 },
        { x0: 3.3, x1: 4.8, z0: -11.15, z1: -10.85 },
        { x0: 6.2, x1: 7.7, z0: -11.15, z1: -10.85 },
        { x0: 3.8, x1: 5.9, z0: -13.8, z1: -13.2 },
        { x0: -5.8, x1: -0.6, z0: -5.5, z1: -3.4 },
        { x0: -12.2, x1: -7, z0: -5.6, z1: -3.5 },
        { x0: 6.5, x1: 11.5, z0: 0.8, z1: 3.2 },
      ],
      entries: { points: { x: 0, z: 12.2, yaw: Math.PI } },
      legs: [
        { id: 'D-out', from: 'The points', to: 'the hut', table: 25, when: '!hutClear', points: [[0, 12.2], [-3, 4], [1, -2], [1.4, -6.4], [5.5, -10.4]], runs: ['WD-out'] },
        { id: 'D-back', from: 'The hut', to: 'the points', table: 25, when: 'hutDone', anywhere: true, points: [[5.5, -10.4], [1.4, -6.4], [1, -2], [-3, 4], [0, 12.2]], runs: ['WD-back-h', 'WD-back-f', 'WD-back-b'] },
      ],
      triggers: [
        // no warning: they are round the wagon and on him
        { id: 'contact', at: [-2.4, 2.6], r: 3, when: '!hutClear', do: [{ set: 'hutContact' }, { fight: 'hut' }, { objective: 'The hut. Go in quietly' }] },
        { id: 'inside', at: [5.5, -12.2], r: 1.3, when: 'hutClear', do: [
          { say: ['D.04'] }, { set: 'inHut' }, { wait: 1.5 }, { figure: 'lad', state: 'up' }, { say: ['D.07', 'D.08', 'D.09'] },
          { objective: 'The boy: the rope, the door, or his rifle' },
        ] },
        { id: 'outside', at: [3.4, -7.4], r: 2.2, when: 'hutDone', do: [{ say: ['D.15', 'D.16'] }] },
        { id: 'back', at: [0, 14.4], r: 1.3, repeat: true, do: [{ exit: { to: 'points', entry: 'fromHut' } }] },
      ],
      hotspots: [
        { id: 'timetable', at: [3.75, 1.6, -12.2], label: 'The timetable', reach: 2.6, when: 'hutClear', do: [{ say: ['D.05', 'D.06'] }, { set: 'sawTimetable' }] },
        // the choice, by what he touches
        { id: 'rope', at: [5.3, 1.7, -13.7], label: 'The rope', reach: 2.6, when: 'inHut && !hutDone', do: [{ set: 'boyHeld' }, { set: 'hutDone' }, { say: ['D.10', 'D.11', 'D.12'] }, { objective: 'Back to the points' }] },
        { id: 'door', at: [6.5, 1.5, -10.6], label: 'The door', reach: 2.2, when: 'inHut && !hutDone', do: [{ set: 'boyFreed' }, { set: 'hutDone' }, { say: ['D.13'] }, { objective: 'Back to the points' }] },
        { id: 'rifle', at: [7.2, 1.3, -11.8], label: 'His rifle', reach: 2.4, when: 'inHut && !hutDone', do: [{ set: 'boyLeft' }, { set: 'hutDone' }, { say: ['D.14'] }, { objective: 'Back to the points' }] },
      ],
      exits: [],
    };
  },
};
