// Sandbox 6: Marvaux Halt. The foxhole battle. 140 x 56: forty metres of approach down the bank, then the position.
// Directions as in the rest of the level: he walks +x (the script's west, toward the coast); +z is the script's north.
//
// Composition. He comes down a path between two shoulders of the bank with the single line beside him, to a hedge that is
// the last cover. Beyond it everything is laid out along the track like a diagram, and all of it faces away from him:
//   south of the rails, the platform (a stone-edged terrace, four lamps, the name board), and behind it in a row the brick
//   GOODS SHED (opened to the camera: the fourth route goes through it), the STATION BUILDING with its canopy, and at the
//   far end the SIGNAL BOX on its brick base, steps up its near end, a balcony along the front: the objective;
//   on the rails at the platform's far end, sleepers chained across: a stop block. Past it, the machine gun in a
//   sandbagged post, laid down the line toward the sea;
//   north of the rails, the COAL STAGE, then a low loading bank, then the verge that is mined; a ditch behind them all;
//   south of the buildings, the station yard and the road the lorry would come along.
// Six foxholes: three cut into the platform, two in the yard, one by the coal stage, each with its sandbag lip toward
// the coast. The four ways in read from above: the open track down the middle, the ditch and coal stage to the north,
// the pale verge with its wire (hatched with tape if the boy from the hut was held), and the shed to the south.
//
// The battle is fights.js 'halt'. Until the combat module has groups, an elevated position, the gun's turn, hazards and
// squad orders (docs/COMBAT_MODULE.md) it plays as a marked placeholder that says its lines in order and sets its flags.
// The words are section 6 of the script: this file only names their ids.
const MAIN = [[-130, 0.8], [-70, 0.4], [-34, -0.2], [0, 0], [46, 0], [70, 0.2], [130, 0.6]];
const SIDING = [[-56, 0.2], [-44, -1.4], [-30, -3.8], [-12, -4.6], [-5, -4.6]];
const ROAD = [[-130, -23], [-70, -22.4], [-30, -23.6], [10, -22.6], [50, -23.4], [130, -22.8]];
const PATH = [[-69.4, -8], [-60, -2.8], [-50, -8], [-40, -3.6], [-33, -5.2]];
export const HALT = {
  platform: { x0: -2, x1: 46, z0: -6.2, z1: -2.6 },
  pits: [[12, -4.4], [26, -4.4], [40, -4.4]],
  yardHoles: [[18, -17], [34, -16.4]],
  coalHole: [7.5, 9.2],
  shed: { x: 4, z: -10, w: 10, d: 5.6 },
  station: { x: 24, z: -9.6, w: 12, d: 5 },
  box: { x: 51, z: -6.4, w: 5, d: 3.6 },
  steps: [47.8, -7.2],
  gun: [56.5, -2.6],
  stop: [47, 0],
  coal: { x: 0, z: 8.6, w: 8 },
  bank: [[10, 6], [30, 6]],
  mines: { x0: 32, x1: 64, z0: 3.4, z1: 10 },
};
const H = HALT;

export default {
  id: 'halt',
  prepare(state) {
    const f = (state && state.flags) || {};
    // the halt has been warned if nobody stopped the keeper's telephone, or a loud branch was fought with the wire whole
    const warned = !(f.wireCut || f.phoneAnswered) || (f.noise && !f.wireCut);
    return {
      id: 'halt',
      name: 'Marvaux Halt',
      section: 6,
      warned,
      bounds: { x0: -70, x1: 70, z0: -28, z1: 28 },
      clock: 1,
      startWith: ['lofty', 'taff', 'joe', 'pryce'],
      ground: {
        seed: 66,
        roll: { amp: 0.6, scale: 0.028, detail: 0.08 },
        mist: false,
        // paving and cobbles are one plain grey; the mud and earth are drawn on them as shapes
        tones: { road: [['sky', 4], ['sky', 4]] },
        features: [
          // the bank he comes down: a shoulder either side of the line
          ['knoll', -60, -15, 15, 3.2],
          ['knoll', -58, 15, 16, 3.4],
          ['knoll', 52, 22, 13, 1.4],
          // the fields round it
          ['field', 'wheat', { x0: -68, x1: -36, z0: 19, z1: 28 }],
          ['strips', { x0: -26, x1: 26, z0: 15.4, z1: 27.4 }, { along: 'x', width: 2.2, tones: ['dry', 'grass'], skew: 0.1 }],
          ['field', 'stubble', { x0: -68, x1: -36, z0: -28, z1: -25.6 }],
          // the station yard: earth, worn pale where carts turn; coal dust north of the line; the verge left to go rank
          ['area', 'earth', { x: 22, z: -17.4, rx: 27, rz: 4.6, wobble: 0.12, lobes: 7 }],
          ['area', 'dry', { x: 26, z: -17, rx: 9, rz: 2.4, wobble: 0.3, lobes: 5 }],
          ['area', 'mud', { x: -3, z: -10, rx: 2.6, rz: 2.2, wobble: 0.3 }],
          ['area', 'mud', { x: 46.6, z: -9.4, rx: 2.4, rz: 2, wobble: 0.3 }],
          ['area', 'earth', { x: 1, z: 9, rx: 8, rz: 3.4, wobble: 0.25, lobes: 6 }],
          ['area', 'dry', { x: 48, z: 6.8, rx: 18, rz: 3.6, wobble: 0.14, lobes: 6 }],
          ['area', 'lush', { x: 50, z: 20, rx: 17, rz: 6, wobble: 0.3, lobes: 5 }],
          ['area', 'lush', { x: -48, z: -14, rx: 9, rz: 4, wobble: 0.35, lobes: 4 }],
          ['area', 'dry', { x: -46, z: 9, rx: 8, rz: 3.4, wobble: 0.4, lobes: 5 }],
          // the railway: the line, the goods siding, the platform as a terrace men can stand and dig on, the loading bank
          ['embankment', MAIN, { height: 0.5, top: 7.4 }],
          ['embankment', SIDING, { height: 0.5, top: 4.0 }],
          ['embankment', [[-1.4, -4.4], [45.4, -4.4]], { height: 0.72, top: 3.5, slope: 0.5 }],
          ['embankment', H.bank, { height: 0.85, top: 3.0, slope: 0.9 }],
          ['band', 'road', [[-1.6, -4.4], [45.6, -4.4]], { width: 3.5, only: ['ballast', 'dry', 'lush'], wobble: 0 }],
          ['band', 'dry', H.bank, { width: 3.2, only: ['ballast'], wobble: 0.1 }],
          ['band', 'dry', MAIN.map(([x, z]) => [x, z + 2.9]), { width: 2.2, only: ['ballast'], wobble: 0.12 }],
          ['band', 'dry', MAIN.map(([x, z]) => [x, z - 2.9]), { width: 2.2, only: ['ballast'], wobble: 0.12 }],
          // the garrison's foxholes: three cut into the platform, two in the yard, one by the coal stage
          ...H.pits.map(([x, z]) => ['hollow', x, z, 1.35, 1.55]),
          ...H.yardHoles.map(([x, z]) => ['hollow', x, z, 1.6, 1.05]),
          ['hollow', H.coalHole[0], H.coalHole[1], 1.6, 1.05],
          ...[...H.yardHoles, H.coalHole].map(([x, z]) => ['area', 'earth', { x, z, rx: 2.0, rz: 1.8, wobble: 0.3, lobes: 6 }]),
          // the north ditch: the way to the coal stage
          ['ditch', [[-46, 13], [-24, 11.6], [-6, 12.6], [9, 11.6]], { width: 1.8, depth: 1.0, wet: false }],
          ['band', 'dry', ROAD, { width: 6.4, wobble: 0.2 }],
          ['band', 'dry', [[-30, 11], [-16, 9.4], [-5, 9]], { width: 0.9, wobble: 0.3 }],
          ['band', 'dry', [[9, -13.4], [16, -15.4], [30, -14.6], [46, -11]], { width: 1.0, wobble: 0.3 }],
          ['path', 'rail', MAIN],
          ['path', 'rail', SIDING],
          ['path', 'lane', ROAD],
          ['path', 'footpath', [[-110, -10], ...PATH]],
          ['path', 'track', [[22, -22.6], [22, -17], [26, -13.6]]],
          // the last cover: a hedge across the foot of the bank, broken where the line and the siding go through
          ['boundary', 'hedgebank', [[-31, -27], [-30, -14], [-31, -7.6]], { trees: false }],
          ['boundary', 'hedgebank', [[-30, 4.8], [-31, 14], [-30, 27]], { trees: false, gaps: [{ at: 0.3, width: 2.6 }] }],
          // wire: behind the mined verge, and across the coast end
          ['boundary', 'wire', [[30, 11.6], [48, 11.2], [66, 12]]],
          ['boundary', 'wire', [[67, -27], [66, -8], [67, 4], [66, 14]], { gaps: [{ at: 0.52, width: 6 }] }],
          ['boundary', 'wall', [[-2, -20.4], [10, -20], [16, -20.6]], {}],
          ['boundary', 'wall', [[28, -20.4], [40, -20], [48, -20.6]], {}],
          ['fence', 'rail', [[-28, -7], [-20, -8.4], [-10, -8]], { broken: 0.3 }],
          ['fence', 'rail', [[-6, 14.6], [6, 14], [20, 14.8], [28, 14.2]], { broken: 0.35 }],
          // no tall tree stands inside the position: from some rotation it would be between the camera and a man
          ['tree', -64, 23, 6.8, { lumps: 8, fat: 1.1 }],
          ['tree', -52, -24, 6.2, { lumps: 7 }],
          ['bush', -36, -12, { kind: 'elder', size: 1.2 }],
          ['bush', -38, 8, { kind: 'gorse' }],
          ['bush', -22, 13.4, { kind: 'bramble', size: 1.2 }],
          ['bush', -18, -12, { kind: 'bramble' }],
          ['bush', 38, 13, { kind: 'gorse', size: 0.9 }],
          ['bush', 60, 16, { kind: 'bramble' }],
          ['bush', 60, -14, { kind: 'gorse' }],
          ['bush', 12, -24.6, { kind: 'elder' }],
          ['prop', 'trough', 40, -18.6, { yaw: 0.2 }],
          ['prop', 'cart', 12, -16, { yaw: 0.7 }],
          ['prop', 'barrel', 31.4, -12.8],
          ['prop', 'barrel', 17.2, -12.6],
          ['prop', 'woodpile', 44, -13, { yaw: 1.4 }],
          ['prop', 'churns', 15.4, -6.9],
          ['prop', 'bench', 34, -6.6, { yaw: 0 }],
          ['prop', 'cartwheel', -2.4, -13.6, { yaw: 0.4 }],
          ['prop', 'log', -40, -9.4, { yaw: 0.5, solid: false }],
          ['prop', 'stump', -44, 5],
          ['prop', 'haycock', -12, 20],
          ['prop', 'haycock', 8, 23],
        ],
        dressMore: [
          { what: 'reed', where: 'lush', density: 10, cluster: 0.7, in: { x0: 36, x1: 66, z0: 15, z1: 27 } },
          { what: 'buttercup', where: 'meadow', density: 45, cluster: 0.7, in: { x0: -56, x1: -38, z0: -18, z1: -10 } },
          { what: 'clover', where: 'meadow', density: 40, cluster: 0.8, in: { x0: -28, x1: 0, z0: 15, z1: 27 } },
          { what: 'dryclump', where: 'dry', density: 14, cluster: 0.5, in: { x0: 31, x1: 65, z0: 3, z1: 10.4 } },
          { what: 'dryclump', where: 'path', density: 3, within: 1.2 },
          { what: 'stone', where: 'path', density: 2, within: 1.0 },
        ],
      },
      props: [
        { kind: 'platform', rect: H.platform, pits: H.pits, name: [34, -5.8] },
        ...[[4, -5.9], [14, -5.9], [36, -5.9], [44.6, -5.9]].map((at) => ({ kind: 'lamp', at })),
        { kind: 'goodsshed', at: [H.shed.x, H.shed.z], w: H.shed.w, d: H.shed.d },
        { kind: 'station', at: [H.station.x, H.station.z], w: H.station.w, d: H.station.d },
        { kind: 'signalbox', id: 'box', at: [H.box.x, H.box.z], w: H.box.w, d: H.box.d },
        { kind: 'stopblock', at: H.stop },
        { kind: 'watercolumn', at: [34, 3.1] },
        { kind: 'coalstage', at: [H.coal.x, H.coal.z], w: H.coal.w },
        { kind: 'mgnest', at: H.gun, yaw: 0 },
        { kind: 'minefield', rect: H.mines, marked: 'boyHeld' },
        ...H.pits.map((at, i) => ({ kind: 'foxlip', at, r: 1.45, blanket: i === 2 ? 'boyFreed' : null })),
        ...H.yardHoles.map((at) => ({ kind: 'foxlip', at, r: 1.7 })),
        { kind: 'foxlip', at: H.coalHole, r: 1.7 },
        { kind: 'wagon', at: [-13, -4.55], yaw: 0.03 },
        { kind: 'buffer', at: [-4.6, -4.6] },
        { kind: 'wagon', at: [-23, -4.2], yaw: 0.12, coal: true },
        { kind: 'poles', line: MAIN, every: 28 },
        // the garrison: eleven, facing the sea. The third platform hole is empty if the boy from the hut was sent home
        { kind: 'figure', id: 'haltFox1', who: 'sentry', at: H.pits[0], yaw: 1.57, stance: 'kneel', down: 'haltTaken' },
        { kind: 'figure', id: 'haltFox2', who: 'sentry', at: H.pits[1], yaw: 1.57, stance: 'kneel', down: 'haltTaken' },
        { kind: 'figure', id: 'haltFox3', who: 'sentry', at: H.pits[2], yaw: 1.57, stance: 'kneel', down: 'haltTaken', hidden: 'boyFreed' },
        { kind: 'figure', id: 'haltYard1', who: 'sentry', at: H.yardHoles[0], yaw: 1.57, stance: 'kneel', down: 'haltTaken' },
        { kind: 'figure', id: 'haltYard2', who: 'sentry', at: H.yardHoles[1], yaw: 1.57, stance: 'kneel', down: 'haltTaken' },
        { kind: 'figure', id: 'haltCoal', who: 'sentry', at: H.coalHole, yaw: 1.57, stance: 'kneel', down: 'haltTaken' },
        { kind: 'figure', id: 'haltGunA', who: 'sentry', at: [56, -2.2], yaw: 1.57, stance: 'kneel', down: 'haltTaken' },
        { kind: 'figure', id: 'haltGunB', who: 'sentry', at: [56.9, -3.4], yaw: 1.57, stance: 'kneel', down: 'haltTaken' },
        { kind: 'figure', id: 'haltStnA', who: 'sentry', at: [20.4, -6.4], yaw: 1.2, down: 'haltTaken' },
        { kind: 'figure', id: 'haltStnB', who: 'sentry', at: [27.4, -6.5], yaw: 1.8, down: 'haltTaken' },
        // the officer, on the balcony of the box: when the halt is taken he is inside it
        { kind: 'figure', id: 'haltOfficer', who: 'sentry', at: [51, -4.05], y: 2.84, yaw: 1.2, hidden: 'haltTaken' },
        { kind: 'note', id: 'haltNote', at: [26, 5.4, -4.4], text: 'FIGHT GOES HERE', gone: 'haltTaken' },
      ],
      solids: [
        // the goods shed: its back wall, the stubs of its end walls and its sills; the doorways and the aisle are open
        { x0: H.shed.x - 5.2, x1: H.shed.x + 5.2, z0: H.shed.z - 3.0, z1: H.shed.z - 2.6 },
        { x0: H.shed.x + 4.8, x1: H.shed.x + 5.2, z0: H.shed.z - 2.8, z1: H.shed.z - 0.95 },
        { x0: H.shed.x + 4.8, x1: H.shed.x + 5.2, z0: H.shed.z + 0.95, z1: H.shed.z + 2.8 },
        { x0: H.shed.x - 5.2, x1: H.shed.x - 4.8, z0: H.shed.z - 2.8, z1: H.shed.z - 0.95 },
        { x0: H.shed.x - 5.2, x1: H.shed.x - 4.8, z0: H.shed.z + 0.95, z1: H.shed.z + 2.8 },
        { x0: H.shed.x - 5, x1: H.shed.x - 2, z0: H.shed.z + 2.6, z1: H.shed.z + 3.0 },
        { x0: H.shed.x + 2, x1: H.shed.x + 5, z0: H.shed.z + 2.6, z1: H.shed.z + 3.0 },
        { x0: H.station.x - 6, x1: H.station.x + 6, z0: H.station.z - 2.5, z1: H.station.z + 2.5 },
        { x0: H.box.x - 2.5, x1: H.box.x + 2.5, z0: H.box.z - 1.8, z1: H.box.z + 1.8 },
        { x0: H.coal.x - 4, x1: H.coal.x + 4, z0: H.coal.z - 1.3, z1: H.coal.z + 1.3 },
        { x0: -15.7, x1: -10.3, z0: -5.6, z1: -3.5 },
        { x0: -25.7, x1: -20.3, z0: -5.4, z1: -3.1 },
      ],
      entries: {
        fromPoints: { x: -69.4, z: -8, yaw: 1.57 },
        firstCover: { x: -36, z: -5.2, yaw: 1.57 },
        fromBox: { x: 46.4, z: -10.2, yaw: -1.57 },
      },
      legs: [
        { id: '6a', from: 'The bank', to: 'the first cover at the halt', table: 42, when: '!haltContact', points: PATH, runs: ['W6a'] },
      ],
      triggers: [
        { id: 'enter', at: PATH[0], r: 6, do: [{ say: ['6.01', '6.02', '6.03'] }] },
        // the foxhole battle begins at the hedge (fights.js 'halt')
        { id: 'firstCover', at: [-33, -5.2], r: 4.6, when: '!haltTaken', do: [{ set: 'haltContact' }, { fight: 'halt' }, { prop: 'box', state: 'taken' }, { objective: 'Up the steps of the signal box' }] },
        { id: 'emptyHole', at: [H.pits[2][0], -2.2], r: 3.2, when: 'boyFreed && haltTaken', do: [{ say: ['6.14'] }] },
        { id: 'steps', at: H.steps, r: 1.9, repeat: true, when: 'haltTaken', do: [{ exit: { to: 'box', entry: 'door' } }] },
      ],
      hotspots: [
        { id: 'sleepers', at: [H.stop[0], 1.5, H.stop[1]], label: 'The sleepers', reach: 3.6, when: 'haltTaken', do: [{ say: ['6.04'] }, { set: 'sawStopBlock' }] },
      ],
      exits: [],
    };
  },
};
