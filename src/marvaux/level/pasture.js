// Sandbox 2: the pasture. He lands where he steered, in the dark; finds the others with the clicker while the sun comes
// up; cuts Taff's container out of the willow; and goes out by the gap in the east hedge where the sergeant is.
// The field is the drop vignette's model (src/proto/drop-field.js, 70 x 50; the document says 80 x 50), so the map he
// steered over and the ground he walks on are the same thing. Coordinates: the gap is on the +x side.
//
// Legs 2a and 2b are "free": the regroup has no fixed route (he goes to whichever man answers), so their talk is paced by
// the distance he walks, whichever way he walks it. Leg 2c, willow to gap, is a line on the ground like the others.
import { buildPasture, PASTURE as A } from '../../proto/drop-field.js';
import { DROP } from '../../proto/palettes.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export default {
  id: 'pasture',
  prepare(state) {
    const land = state.landing || { x: -12, z: -4 };
    return {
      id: 'pasture',
      name: 'The pasture · 04:52',
      section: 2,
      bounds: { x0: A.x0, x1: A.x1 + 2.6, z0: A.z0, z1: A.z1 },
      // the hour: night when he lands (or wherever the regroup had got to, on a reload). The regroup moves it.
      clock: state.flags.regrouped ? 1 : state.clock ?? 0,
      mechanic: 'regroup',
      hint: 'tap or hold to walk · Click, and wait for two back',
      ground: {
        builder: (app) => buildPasture(app, DROP),
        mist: [[A.taff.x, A.taff.z, 9, 6], [-22, -3, 15, 9], [22, 12, 16, 10]],
      },
      props: [
        { kind: 'container', id: 'container', at: [A.willow.x + 0.5, A.willow.z + 0.9], up: 2.7 },
      ],
      entries: {
        landing: { x: clamp(land.x, A.x0 + 3, A.x1 - 6), z: clamp(land.z, A.z0 + 3, A.z1 - 4), yaw: 1.2 },
        fromLane: { x: A.gap.x + 0.6, z: A.gap.z, yaw: -1.57 },
      },
      startWith: [],
      legs: [
        { id: '2a', from: 'First man found', to: 'second man', table: 30, free: true, length: 30, when: 'found1', until: 'found2', runs: ['W2a-L', 'W2a-T', 'W2a-J'] },
        { id: '2b', from: 'Second man', to: 'the willow', table: 35, free: true, length: 35, when: 'found2', until: 'containerDown', runs: ['W2b'] },
        { id: '2c', from: 'The willow', to: 'the gap', table: 45, when: 'containerDown && found3', anywhere: true, points: [[A.willow.x + 1.5, A.willow.z + 2], [-4, 0], [12.3, 0.4], [24, 0.2], [A.gap.x - 1.4, A.gap.z]], runs: ['W2c'] },
      ],
      triggers: [
        { id: 'gap', at: [A.pryce.x - 1, A.pryce.z], r: 5, when: 'containerDown && found3', do: [{ join: 'pryce' }, { say: ['2.15', '2.15a', '2.15b'] }, { set: 'regrouped' }, { objective: 'Out by the gap. The lane, then the crossing' }] },
        { id: 'leave', at: [A.gap.x + 1.9, A.gap.z], r: 1.7, when: 'regrouped', do: [{ say: ['2.18'] }, { exit: { to: 'lane', entry: 'fromPasture' } }] },
      ],
      hotspots: [
        { id: 'container', at: [A.willow.x + 0.5, 2.9, A.willow.z + 0.9], label: 'Cut it down', needs: ['taff'], do: [{ say: ['2.13'] }, { prop: 'container', state: 'down' }, { set: 'containerDown' }, { say: ['2.14'] }] },
        { id: 'signpost', at: [A.signpost.x, 2.7, A.signpost.z], label: 'Signpost', needs: ['joe', 'lofty'], do: [{ say: ['2.08', '2.09', '2.10'] }, { reply: 'R25' }] },
        { id: 'map', follow: 'pryce', label: "Pryce's map", when: 'regrouped', do: [{ say: ['2.16', '2.17'] }, { reply: 'R04' }] },
      ],
      exits: [],
      cover: [],
      enemies: [],
    };
  },
};
