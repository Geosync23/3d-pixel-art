// Branch C: the flak pit. Combat, a decent battle. 44 x 32, thirty-five metres along the south ditch from the line.
//
// Composition: he comes in along a drainage ditch at the foot of a rise. The rise fills the far half of the view, gorse
// and pale dry grass on its crown, and on the crown the gun in its ring of sandbags, barrel at the sky, firing in bursts
// and vanishing in its own smoke. Between ditch and gun: a slit trench with a light machine gun looking straight down
// the approach, and off to the right a line of three shell craters climbing the slope, which is the way up. The
// ammunition trailer stands left of the pit, the searchlight cart right of it, the tent behind.
//
// The fight ('flak' in fights.js) is a marked placeholder until the combat module is wired.
const DITCH = [[-30, 12.6], [-10, 12], [4, 10.4], [14, 8.8], [30, 9.8]];

export default {
  id: 'flak',
  prepare() {
    return {
      id: 'flak',
      name: 'Branch C: the flak pit',
      section: 'C',
      bounds: { x0: -22, x1: 22, z0: -16, z1: 16 },
      clock: 1,
      startWith: ['lofty', 'taff', 'joe', 'pryce'],
      ground: {
        seed: 63,
        roll: { amp: 0.5, scale: 0.04, detail: 0.1 },
        mist: false,
        features: [
          ['knoll', 2, -5, 16, 3.4],
          ['knoll', -14, -12, 8, 0.9],
          // the crown is dry and pale; the foot of the slope is long dark grass; bare earth where the crew walk
          ['area', 'dry', { x: 2, z: -6, rx: 13, rz: 8, wobble: 0.35, lobes: 6 }],
          ['area', 'lush', { x: -2, z: 8.4, rx: 19, rz: 2.6, wobble: 0.35, lobes: 5 }],
          ['area', 'earth', { x: 2, z: -6, rx: 4.6, rz: 4.4, wobble: 0.2, lobes: 7 }],
          ['area', 'earth', { x: -8, z: -5, rx: 2.6, rz: 2, wobble: 0.3 }],
          ['area', 'earth', { x: -8.4, z: -11.6, rx: 3.2, rz: 2.2, wobble: 0.3 }],
          ['band', 'earth', [[-6, -5], [-1, -5.6]], { width: 1.1, wobble: 0.3 }],
          ['band', 'earth', [[-7, -10], [-2, -8]], { width: 0.9, wobble: 0.3 }],
          ['band', 'earth', [[5, -6.6], [10, -7]], { width: 0.9, wobble: 0.3 }],
          // the three craters going up the right of the slope: foxholes in all but name
          ['hollow', 10, 5, 1.9, 0.9],
          ['hollow', 12.5, 1, 1.8, 0.9],
          ['hollow', 9, -2.6, 1.8, 0.85],
          ['area', 'earth', { x: 10, z: 5, rx: 2.3, rz: 2.1, wobble: 0.3, lobes: 6 }],
          ['area', 'earth', { x: 12.5, z: 1, rx: 2.2, rz: 2, wobble: 0.3, lobes: 7 }],
          ['area', 'earth', { x: 9, z: -2.6, rx: 2.2, rz: 2, wobble: 0.3, lobes: 5 }],
          ['ditch', DITCH, { width: 2.0, depth: 1.0, wet: false }],
          // the slit trench that covers the approach
          ['ditch', [[-9, 1.5], [-3, 0.4], [2, 1.2]], { width: 1.3, depth: 1.0, wet: false }],
          ['path', 'track', [[34, -11], [16, -10], [7.4, -8.2]]],
          ['path', 'footpath', [[-34, 13.6], [-21, 13.4], [-10, 13.2], [3, 11.6], [12, 10.2]]],
          ['boundary', 'hedgebank', [[-30, 15.4], [-8, 15], [8, 14.2], [30, 13.6]], { trees: false }],
          ['boundary', 'wire', [[-22, -14], [-10, -15.2], [6, -14.6]]],
          ['fence', 'rail', [[15, 12.4], [19, 8], [21.4, 2]], { broken: 0.5 }],
          ['tree', -19, -6, 6.6, { lumps: 7, fat: 1.05 }],
          ['tree', 19, -13.4, 6.2, { lumps: 7 }],
          ['bush', -12, 3.6, { kind: 'gorse', size: 1.2 }],
          ['bush', -15, -2, { kind: 'gorse' }],
          ['bush', 6.4, 6.6, { kind: 'gorse', size: 0.9 }],
          ['bush', 16, -3, { kind: 'gorse', size: 1.2 }],
          ['bush', 17.6, 4.4, { kind: 'bramble' }],
          ['bush', -4, 6, { kind: 'thorn', size: 1.1, lean: 0.3 }],
          ['bush', -18, -9, { kind: 'elder' }],
          ['bush', 4, -13, { kind: 'gorse' }],
          ['prop', 'stump', -9, 8.4],
          ['prop', 'log', 1, 7.4, { yaw: 0.3, solid: false }],
          ['prop', 'barrel', -10.4, -6.4],
        ],
        dressMore: [
          { what: 'dryclump', where: 'dry', density: 12, cluster: 0.6 },
          { what: 'stone', where: 'dry', density: 3, cluster: 0.3 },
          { what: 'buttercup', where: 'meadow', density: 50, cluster: 0.7, in: { x0: -20, x1: 14, z0: 6.4, z1: 10 } },
        ],
      },
      props: [
        { kind: 'flakgun', id: 'gun', at: [2, -6], r: 2.7 },
        { kind: 'sandbags', line: [[-9.2, 2.5], [-3, 1.4], [2.2, 2.2]] },
        { kind: 'trailer', at: [-8, -5], yaw: 0.3 },
        { kind: 'searchlight', at: [11, -7], yaw: -0.4 },
        { kind: 'tent', at: [-9, -12], yaw: 0.2 },
        { kind: 'figure', id: 'flakSentry', who: 'sentry', at: [-6.5, -3.6], yaw: 0.4, down: 'flakSilent' },
        { kind: 'figure', id: 'flakLmgA', who: 'sentry', at: [-5, 0.9], yaw: 0.5, stance: 'kneel', down: 'flakSilent' },
        { kind: 'figure', id: 'flakLmgB', who: 'sentry', at: [-2.6, 0.8], yaw: 0.6, stance: 'kneel', down: 'flakSilent' },
        { kind: 'figure', id: 'flakCrewA', who: 'sentry', at: [0.9, -5], yaw: 2, down: 'flakSilent' },
        { kind: 'figure', id: 'flakCrewB', who: 'sentry', at: [3.2, -5.2], yaw: -2, down: 'flakSilent' },
        { kind: 'figure', id: 'flakCrewC', who: 'sentry', at: [2, -7.5], yaw: 0, stance: 'kneel', down: 'flakSilent' },
        { kind: 'note', id: 'flakNote', at: [2, 4.6, -6], text: 'FIGHT GOES HERE', gone: 'flakSilent' },
      ],
      solids: [{ x0: -9.3, x1: -6.7, z0: -5.8, z1: -4.2 }, { x0: 9.9, x1: 12.1, z0: -7.7, z1: -6.3 }, { x0: -10.6, x1: -7.4, z0: -12.9, z1: -11.1 }],
      entries: { ditch: { x: -19.4, z: 13.3, yaw: 1.57 } },
      legs: [
        { id: 'C-out', from: 'South ditch', to: 'the foot of the rise', table: 35, when: '!flakSilent', points: [[-19.4, 13.3], [-10, 13.2], [3, 11.6], [12, 10.2]], runs: ['WC-out'] },
        { id: 'C-back', from: 'The pit', to: 'the south ditch', table: 35, when: 'flakSat', anywhere: true, points: [[12, 10.2], [3, 11.6], [-10, 13.2], [-19.4, 13.3]], runs: ['WC-back'] },
      ],
      triggers: [
        { id: 'enter', at: [-19.4, 13.3], r: 5, when: '!flakSilent', do: [{ say: ['C.02'] }] },
        { id: 'foot', at: [12, 10.2], r: 3.6, when: '!flakSilent', do: [{ fight: 'flak' }, { objective: 'The gun is quiet. Look at the tent, then back to the line' }] },
        // Lofty sits down on the sandbags and opens the letter
        { id: 'pit', at: [2, -2.4], r: 3.4, when: 'flakSilent', do: [{ say: ['C.10', 'C.11', 'C.12'] }, { set: 'flakSat' }] },
        { id: 'leaving', at: [3, 11.6], r: 3, when: 'flakSilent', do: [{ set: 'flakSat' }, { set: 'flakDone' }, { say: ['C.13', 'C.14', 'C.15'] }] },
        { id: 'back', at: [-21.4, 13.4], r: 1.4, repeat: true, do: [{ exit: { to: 'line', entry: 'fromFlak' } }] },
      ],
      hotspots: [
        { id: 'tent', at: [-7.2, 1.7, -11.7], label: 'The tent pole', reach: 3.2, when: 'flakSilent', needs: ['joe'], do: [{ say: ['C.08', 'C.09'] }, { set: 'flakOrders' }] },
      ],
      exits: [],
    };
  },
};
