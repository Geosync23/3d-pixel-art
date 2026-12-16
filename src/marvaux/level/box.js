// Sandbox 6b: the signal box, inside. The cabin opened to the camera: the lever frame under the long window over the
// line, the block shelf with its instruments and the bell, the desk with the train register (the officer's pistol on it)
// and his message pad, the telephone, the stove. The officer stands by the frame with his hands where they can be seen.
//
// What happens (section 6b of the script; this file names the ids, the words are the script's): the block bell rings
// "train entering section"; Joe reads the message pad and the morning turns over; Reece, Pryce and Taff find they cannot
// stop it from here; they will board it. Smoke over the trees. The build ends there, because the train is not built.
export default {
  id: 'box',
  prepare() {
    return {
      id: 'box',
      name: 'The signal box',
      section: '6b',
      bounds: { x0: -5.4, x1: 5.4, z0: -3.4, z1: 3.6 },
      clock: 1,
      view: 8.5,
      // seen from the door end, so the tall end wall with the clock and the telephone is the far one
      turn: 2,
      startWith: ['lofty', 'taff', 'joe', 'pryce'],
      hint: 'tap the blinking marker to look · answer back when asked, or say nothing',
      ground: {
        seed: 7,
        roll: { amp: 0, scale: 0.03, detail: 0 },
        mist: false,
        forest: false,
        margin: 3,
        // nothing grows in here: the ground under and round the cabin is one dark tone
        tones: { grass: [['sky', 0], ['sky', 0]], lush: [['sky', 0], ['sky', 0]], dry: [['sky', 0], ['sky', 0]] },
        dress: [],
        scatter: { density: 0 },
        features: [],
      },
      props: [
        { kind: 'boxinterior', at: [0, 0], w: 9, d: 5 },
        { kind: 'figure', id: 'officer', who: 'sentry', at: [-3.2, 0.7], yaw: 1.3 },
      ],
      solids: [
        { x0: -4.7, x1: 4.7, z0: -2.7, z1: -2.3 },
        { x0: -4.75, x1: -4.35, z0: -2.5, z1: 2.5 },
        { x0: -4.6, x1: 4.6, z0: 2.3, z1: 2.7 },
        { x0: 4.3, x1: 4.7, z0: -2.5, z1: 1.2 },
        { x0: -3.8, x1: 2.7, z0: -2.2, z1: -1.4 },
        { x0: 2.1, x1: 3.7, z0: 0.45, z1: 1.35 },
        { x0: -4.3, x1: -3.3, z0: 1.3, z1: 2.3 },
      ],
      entries: { door: { x: 3.7, z: 1.85, yaw: -1.57 } },
      legs: [],
      triggers: [
        // the block bell: two beats, "train entering section"
        { id: 'bell', at: [3.7, 1.85], r: 3, do: [{ wait: 0.8 }, { event: 'bell:block', data: { beats: 2 } }, { say: ['6.20', '6.21', '6.22'] }, { objective: "The officer's message pad, on the desk" }] },
      ],
      hotspots: [
        { id: 'pad', at: [3.3, 1.35, 0.95], label: 'The message pad', reach: 2.6, needs: ['joe'], do: [
          { say: ['6.23', '6.24', '6.25', '6.26', '6.27', '6.28', '6.29', '6.30', '6.31'] }, { reply: 'R18' },
          { say: ['6.32', '6.33', '6.34', '6.35'] }, { reply: 'R19' }, { say: ['6.36', '6.37', '6.38'] }, { set: 'padRead' },
          { wait: 1.2 }, { event: 'train:sight' }, { say: ['6.39'] }, { wait: 0.8 }, { end: true },
        ] },
      ],
      exits: [],
    };
  },
};
