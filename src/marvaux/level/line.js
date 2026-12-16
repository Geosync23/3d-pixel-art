// Sandbox 4: the line. Morning. 217 x 32 (the document gives 210 x 28; the extra is ground to look at either side).
//
// Composition, as he walks (+x): a single track on a low bank runs the length of it, never quite straight, with a cinder
// path on its north shoulder and a ditch each side. The fields change every forty or fifty metres so there is always a
// new thing ahead: cattle pasture with its worn tracks, a hay meadow mown in strips, plough with a pale headland, a wet
// meadow gone to buttercups, standing wheat. A spur leaves the line to the south with one open wagon forgotten on it.
// Past the middle a brick culvert carries a stream under the bank; beyond it the picket's gun sits on the south shoulder
// looking back down the track. The telegraph poles march along the south side and lead the eye to it.
//
// What happens: Reece reads the rail; the wagon chalked "Hold"; the rails tick, everyone goes down, and the pilot engine
// passes (a PLACEHOLDER engine: three boxes on the rails for eight seconds); the picket's gun (fight 'picket', a marked
// placeholder until the combat module is wired); branch C leaves by the south ditch; the line goes on to the outer points.
const RAIL = [[-150, 0.8], [-105, 0.4], [-62, -1.2], [-20, 0.6], [20, -0.8], [60, 0.9], [112, 0], [150, -0.6]];
const WALK = [[-112, 4.0], [-102, 3.8], [-80, 2.6], [-56, 2.2], [-30, 3.4], [-8, 3.8], [16, 2.6], [40, 3.2], [56, 4.2], [76, 4.0], [111, 3.2], [120, 3.2]];
const SPUR = [[-78, -0.6], [-68, -2.4], [-60, -4.6], [-46, -5.0]];
const NORTH_DITCH = [[-112, 9], [-60, 8.2], [-20, 9.6], [20, 8.2], [60, 9.6], [118, 8.6]];
const SOUTH_DITCH = [[-112, -9], [-62, -10.8], [-20, -8.6], [20, -9.8], [60, -8.2], [118, -9]];

export default {
  id: 'line',
  prepare() {
    return {
      id: 'line',
      name: 'The line',
      section: 4,
      bounds: { x0: -105, x1: 112, z0: -16, z1: 16 },
      clock: 1,
      startWith: ['lofty', 'taff', 'joe', 'pryce'],
      ground: {
        seed: 44,
        roll: { amp: 0.7, scale: 0.028, detail: 0.1 },
        mist: false,
        features: [
          // relief off the line: a swell under the wheat, a dip where the stream gathers before the culvert
          ['knoll', 92, 13, 12, 1.3],
          ['knoll', -84, -14, 12, 1.2],
          ['hollow', 50, 12.4, 1, 0.7, { rx: 5.5, rz: 2.6, wet: true }],
          // the fields, north side then south, west to east
          ['field', 'pasture', { x0: -105, x1: -62, z0: 10.4, z1: 16 }, { plain: true }],
          ['strips', { x0: -60, x1: -16, z0: 10.2, z1: 16 }, { along: 'z', width: 2.4, tones: ['dry', 'grass'], skew: 0.3 }],
          ['field', 'plough', { x0: -12, x1: 30, z0: 11.2, z1: 16 }],
          ['field', 'wheat', { x0: 72, x1: 112, z0: 11, z1: 16 }],
          ['field', 'wheat', { x0: -105, x1: -72, z0: -16, z1: -11.4 }],
          ['field', 'stubble', { x0: -44, x1: -8, z0: -16, z1: -11 }, { along: 'z' }],
          ['field', 'roots', { x0: -4, x1: 34, z0: -16, z1: -11.4 }],
          // deliberate shapes on the grass
          ['area', 'lush', { x: 50, z: 12.6, rx: 13, rz: 3.4, wobble: 0.3, lobes: 5 }],
          ['area', 'lush', { x: 54, z: -12.6, rx: 13, rz: 3.2, wobble: 0.35, lobes: 4 }],
          ['area', 'dry', { x: 92, z: -13, rx: 14, rz: 3, wobble: 0.4, lobes: 5 }],
          ['area', 'mud', { x: -62, z: 12.6, rx: 2.4, rz: 2.0, wobble: 0.3 }],
          ['area', 'earth', { x: -86, z: 12.4, rx: 2.6, rz: 1.6, wobble: 0.3 }],
          ['area', 'mud', { x: 76, z: -11.6, rx: 2.4, rz: 1.8, wobble: 0.3 }],
          // the line itself: bank, spur, ditches, the stream through the culvert
          ['embankment', RAIL, { height: 1.0, top: 9.2 }],
          ['embankment', SPUR, { height: 1.0, top: 4.2 }],
          ['ditch', NORTH_DITCH, { width: 1.7, depth: 0.8, wet: false }],
          ['ditch', SOUTH_DITCH, { width: 1.8, depth: 0.9 }],
          ['ditch', [[50, 9], [50, 6.4]], { width: 1.5, depth: 0.9 }],
          ['ditch', [[50, -6.4], [50, -8.4]], { width: 1.5, depth: 0.9 }],
          // the cinder path on the shoulder (the ballast "talks"), cattle tracks, the headland round the plough
          ['band', 'dry', RAIL.map(([x, z]) => [x, z + 3.5]), { width: 3.6, only: ['ballast'], wobble: 0.12 }],
          ['band', 'dry', RAIL.map(([x, z]) => [x, z - 3.5]), { width: 3.6, only: ['ballast'], wobble: 0.12 }],
          ['band', 'dry', [[-104, 14.6], [-92, 12.2], [-86, 12.4], [-74, 14.4], [-63, 12.8]], { width: 0.9, wobble: 0.3 }],
          ['band', 'dry', [[-100, 11], [-90, 12], [-86, 12.4]], { width: 0.8, wobble: 0.3 }],
          ['band', 'dry', [[-13, 10.6], [30.6, 10.6]], { width: 1.5, wobble: 0.2 }],
          ['band', 'dry', [[36, -12], [50, -13.6], [70, -12.4]], { width: 0.8, wobble: 0.3 }],
          ['path', 'rail', RAIL],
          ['path', 'rail', SPUR],
          ['path', 'footpath', WALK],
          ['path', 'footpath', [[76, 4], [76.4, -4], [76, -9], [76.4, -16], [76, -40]]],
          // boundaries across the grain, so the fields are rooms and not one strip
          ['boundary', 'hedgebank', [[-61, 10.6], [-62.2, 13.4], [-61.4, 18]], { gaps: [{ at: 0.3, width: 2.6, gate: true }] }],
          ['boundary', 'hedgebank', [[-14, 10.8], [-13.2, 14], [-14.2, 18]], { trees: false }],
          ['boundary', 'hedgebank', [[32, 10.8], [33.4, 14], [32.6, 18]], { trees: false }],
          ['boundary', 'wire', [[70, 10.8], [70.8, 14], [70, 18]]],
          ['boundary', 'hedgebank', [[-70.6, -11.4], [-71.6, -14], [-70.8, -18]], {}],
          ['boundary', 'wire', [[-6, -11.2], [-5.4, -14], [-6, -18]]],
          ['boundary', 'hedgebank', [[36, -11], [37, -14], [36.2, -18]], { trees: false }],
          ['boundary', 'hedgebank', [[82, -10.8], [96, -11.6], [112, -10.6]], { gaps: [{ at: 0.5, width: 3 }] }],
          ['fence', 'rail', [[-60, -7.4], [-52, -8.2], [-44, -7.6]], { broken: 0.4 }],
          ['fence', 'rail', [[66, 10.6], [58, 11.4], [44, 10.6]], { broken: 0.3 }],
          ['fence', 'rail', [[72, -10.4], [74.6, -11.4]], {}],
          // landmarks, near and far
          ['tree', -92, 14.6, 7, { lumps: 8, fat: 1.1 }],
          ['tree', -36, -14.4, 6.4, { lumps: 7 }],
          ['tree', 6, 15.2, 5.6, { lumps: 7, fat: 1.05 }],
          ['tree', 86, -15, 6.2, { lumps: 8 }],
          ['tree', 102, -14, 6.2, { lumps: 7 }],
          ['bush', -98, -9.6, { kind: 'bramble', size: 1.2 }],
          ['bush', -48, -8.6, { kind: 'elder', size: 1.2 }],
          ['bush', -42, 7.8, { kind: 'gorse' }],
          ['bush', -2, -7.4, { kind: 'bramble' }],
          ['bush', 12, 7.4, { kind: 'thorn', size: 1.3, lean: 0.3 }],
          ['bush', 46, 7.6, { kind: 'elder' }],
          ['bush', 54, -7.2, { kind: 'bramble', size: 1.1 }],
          ['bush', 64, 7.6, { kind: 'gorse', size: 0.9 }],
          ['bush', 88, -8, { kind: 'gorse' }],
          ['bush', 96, 8.4, { kind: 'round', size: 1.1 }],
          ['prop', 'trough', -86, 12.6, { yaw: 0.2 }],
          ['prop', 'haycock', -52, 12.4],
          ['prop', 'haycock', -40, 14.2],
          ['prop', 'haycock', -27, 12.2],
          ['prop', 'hayrick', -20, 14.2],
          ['prop', 'scarecrow', 8, 13.6, { yaw: 2.6 }],
          ['prop', 'stump', 40, 8.6],
          ['prop', 'log', -72, 7.6, { yaw: 0.2, solid: false }],
          ['prop', 'woodpile', 78.6, -10.6, { yaw: 1.5 }],
          ['prop', 'stile', 74.8, -11.2, { yaw: 1.57 }],
        ],
        dressMore: [
          { what: 'buttercup', where: 'meadow', density: 60, cluster: 0.7, in: { x0: 38, x1: 64, z0: 10, z1: 15.6 } },
          { what: 'buttercup', where: 'meadow', density: 40, cluster: 0.7, in: { x0: 42, x1: 68, z0: -15.6, z1: -10 } },
          { what: 'clover', where: 'meadow', density: 40, cluster: 0.8, in: { x0: -104, x1: -64, z0: 10.5, z1: 15.6 } },
          { what: 'molehill', where: 'grass', density: 2.5, cluster: 0.8, in: { x0: 80, x1: 111, z0: -15.6, z1: -11.6 } },
          { what: 'dryclump', where: 'path', density: 3, within: 1.2 },
        ],
      },
      props: [
        { kind: 'wagon', at: [-53, -4.9], yaw: 0.04, chalk: true, chalkSide: 1 },
        { kind: 'buffer', at: [-45.6, -5.0] },
        { kind: 'culvert', at: [50, 0], half: 6.0 },
        { kind: 'mgnest', at: [56, -2.8], yaw: Math.PI },
        { kind: 'poles', line: [...RAIL].reverse(), every: 26 },
        { kind: 'engine', id: 'engine', line: RAIL },
        { kind: 'tracer', at: [70, -44] },
        { kind: 'figure', id: 'picketA', who: 'sentry', at: [55.4, -2.2], yaw: -1.57, stance: 'kneel', down: 'picketClear' },
        { kind: 'figure', id: 'picketB', who: 'sentry', at: [56.8, -3.4], yaw: -1.57, stance: 'kneel', down: 'picketClear' },
        { kind: 'note', id: 'picketNote', at: [56, 3.4, -2.8], text: 'FIGHT GOES HERE', gone: 'picketClear' },
      ],
      entries: {
        fromLane: { x: -102, z: 3.8, yaw: 1.57 },
        beforePicket: { x: 34, z: 3, yaw: 1.57 },
        fromFlak: { x: 76, z: -12.4, yaw: 0 },
        fromPoints: { x: 108, z: 3.2, yaw: -1.57 },
      },
      legs: [
        { id: '4a', from: 'Track bed', to: 'the stalled wagon', table: 50, points: [[-102, 3.8], [-80, 2.6], [-56, 2.2], [-52, 2.2]], runs: ['W4a'] },
        { id: '4b', from: 'The wagon', to: 'where the rails tick', table: 50, points: [[-52, 2.2], [-30, 3.4], [-8, 3.8], [-3, 3.6]], runs: ['W4b'] },
        { id: '4c', from: 'The ditch', to: "the picket's gun", table: 50, when: 'enginePassed', points: [[-3, 3.6], [16, 2.6], [40, 3.2], [45, 3.4]], runs: ['W4c'] },
        { id: '4d', from: 'The gun pit', to: 'the outer points', table: 55, when: 'picketClear', points: [[56, 4.2], [76, 4.0], [111, 3.2]], runs: ['W4d'] },
      ],
      triggers: [
        { id: 'enter', at: [-102, 3.8], r: 6, do: [{ say: ['4.01'] }] },
        // the rails tick; everyone down; the pilot engine goes by, tender-first, and crows at the crossing
        { id: 'tick', at: [-3, 3.6], r: 5, do: [
          { event: 'rails:tick' }, { say: ['4.07', '4.08'] }, { objective: 'Down. Faces down' }, { stance: 'duck' },
          { wait: 1.2 }, { prop: 'engine', state: 'pass' }, { say: ['4.09'] }, { wait: 2.5 }, { say: ['4.10'] },
          { event: 'whistle:crow' }, { say: ['4.11', '4.12', '4.13'] }, { reply: 'R10' }, { say: ['4.14', '4.15'] },
          { stance: 'stand' }, { set: 'enginePassed' },
        ] },
        { id: 'picket', at: [42, 3.2], r: 4.5, when: 'enginePassed', do: [{ fight: 'picket' }] },
        { id: 'southDitch', at: [76, -5.6], r: 3.4, when: 'picketClear && !flakSilent', do: [{ say: ['C.01'] }] },
        { id: 'toFlak', at: [76, -15], r: 1.7, repeat: true, when: 'picketClear', do: [{ exit: { to: 'flak', entry: 'ditch' } }] },
        { id: 'toPoints', at: [110.6, 3.2], r: 1.8, repeat: true, when: 'picketClear', do: [{ exit: { to: 'points', entry: 'fromLine' } }] },
      ],
      hotspots: [
        { id: 'railhead', at: [-92, 1.5, 0.5], label: 'The rail', reach: 3.4, do: [{ say: ['4.02', '4.03'] }, { reply: 'R07' }] },
        { id: 'wagon', at: [-53, 2.6, -3.4], label: 'The wagon', reach: 4.2, needs: ['joe'], do: [{ say: ['4.04', '4.05', '4.06'] }, { set: 'wagonRead' }] },
        { id: 'gunpit', at: [56, 1.7, -2.8], label: 'The gun pit', reach: 3.4, when: 'picketClear', do: [{ say: ['4.19'] }] },
      ],
      exits: [],
    };
  },
};
