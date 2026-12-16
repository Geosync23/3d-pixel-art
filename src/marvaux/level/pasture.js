// Sandbox 2: the pasture. 80 x 50 (docs/WW2_CAMPAIGN.md section 4). Phase 1 starts here with Reece on the ground and the
// first man already found; the click-and-answer regroup itself lives in the drop vignette and is joined on later.
// Coordinates: x runs along the corridor (the squad walks toward +x), z across it. Metres.
//
// A sandbox is data. prepare(state) may shape it from the state (here: which man was found first decides who waits where).
const FIND = { lofty: '2.02', taff: '2.04', joe: '2.07' };
const ORDERS = { lofty: ['lofty', 'taff', 'joe'], taff: ['taff', 'lofty', 'joe'], joe: ['joe', 'lofty', 'taff'] };

export default {
  id: 'pasture',
  prepare(state) {
    const [first, second, third] = ORDERS[state.firstFound] || ORDERS.lofty;
    // 2.05-2.06 need both Lofty and Taff: they play when the later of the two is found
    const pairAt = first === 'joe' ? 'third' : 'second';
    const both = [{ say: ['2.05', '2.06'] }];
    return {
      id: 'pasture',
      name: 'The pasture',
      section: 2,
      bounds: { x0: -40, x1: 41, z0: -25, z1: 25 },
      look: 'bocage',
      // early light: a low sun behind the squad (they walk away from it)
      sun: { pos: [-26, 9, 7], color: 0xffe6c4, k: 2.2 },
      ground: {
        seed: 21,
        roll: { amp: 0.5, scale: 0.04, detail: 0.1 },
        features: [
          ['field', 'pasture', { x0: -40, x1: 38, z0: -25, z1: 25 }],
          // the flooded low corner, and the two drainage ditches
          ['hollow', -14, 15, 1, 0.7, { rx: 15, rz: 6.5, wet: true }],
          ['ditch', [[-40, -21], [-16, -17], [4, -22], [20, -23]], { width: 1.8, depth: 0.8 }],
          ['ditch', [[-2, 25], [4, 12], [14, 6]], { width: 1.6, depth: 0.7 }],
          // the hedgerow bank along the far side, with the one gap; the signpost stands at it
          ['boundary', 'hedgebank', [[38.5, -25], [38.5, 25]], { gaps: [{ at: 0.84, width: 4.4 }] }],
          ['path', 'footpath', [[30, 15], [38.5, 17], [48, 17]]],
          ['tree', 24, -19, 6.5, { lumps: 7, fat: 1.15 }],
        ],
        scatter: { density: 1 },
      },
      props: [
        { kind: 'container', id: 'container', at: [24, -17.4], up: 3.3 },
        { kind: 'signpost', at: [36, 20.2] },
      ],
      entries: {
        start: { x: -35, z: -13.5, yaw: 1.2 },
        fromLane: { x: 37, z: 17, yaw: -1.57 },
      },
      // men not yet found wait at these places; the first is with Reece from the start
      waiting: { [second]: [-6, -1.2], [third]: [13, -9.5], pryce: [35.5, 14.5] },
      startWith: [first],
      legs: [
        { id: '2a', from: 'First man found', to: 'second man', table: 30, points: [[-35, -13.5], [-22, -4], [-8, -2]], runs: ['W2a-L', 'W2a-T', 'W2a-J'] },
        { id: '2b', from: 'Second man', to: 'the willow', table: 35, points: [[-8, -2], [6, -4], [22, -16.5]], runs: ['W2b'] },
        { id: '2c', from: 'The willow', to: 'the gap', table: 45, when: 'containerDown', points: [[22, -16.5], [19, 2], [27, 14.5], [37, 17]], runs: ['W2c'] },
      ],
      triggers: [
        { id: 'start', at: [-35, -13.5], r: 8, do: [{ say: ['2.01', FIND[first]] }] },
        { id: 'second', at: [-6.6, -1.6], r: 2.8, do: [{ join: second }, { say: [FIND[second]] }, ...(pairAt === 'second' ? both : [])] },
        { id: 'third', at: [13, -9.5], r: 5, do: [{ join: third }, { say: [FIND[third]] }, ...(pairAt === 'third' ? both : [])] },
        { id: 'gap', at: [35.5, 15.5], r: 6, when: 'containerDown', do: [{ join: 'pryce' }, { say: ['2.15', '2.15a', '2.15b'] }, { set: 'regrouped' }] },
        { id: 'leave', at: [40, 17], r: 2.2, when: 'regrouped', do: [{ say: ['2.18'] }, { exit: { to: 'lane', entry: 'fromPasture' } }] },
      ],
      hotspots: [
        { id: 'container', at: [24, 2.6, -17.4], label: 'Cut it down', do: [{ say: ['2.13'] }, { prop: 'container', state: 'down' }, { set: 'containerDown' }, { say: ['2.14'] }] },
        { id: 'signpost', at: [36, 2.0, 20.2], label: 'Signpost', needs: ['joe', 'lofty'], do: [{ say: ['2.08', '2.09', '2.10'] }, { reply: 'R25' }] },
        { id: 'map', follow: 'pryce', label: "Pryce's map", when: 'regrouped', do: [{ say: ['2.16', '2.17'] }, { reply: 'R04' }] },
      ],
      exits: [],
      // later phases: the regroup has no cover or enemies
      cover: [],
      enemies: [],
    };
  },
};
