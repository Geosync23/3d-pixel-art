// PROOF OF LIFE: the introduction chapter, as data. docs/STORY.md has the premise and is generated from this file's text.
//
// HOTSPOTS are things she can walk up to and examine:
//   { id, zone, at: [x, y, z] (where the marker floats), stand: [x, z] (where she walks to),
//     if / not: flags that must / must not be set for it to show }
//   Getting through doorways is the host's job (see `rooms` on the zones in src/city.js), not the data's.
// BEATS are what happens:
//   { id, zone, start | tap: hotspotId | area: [x0, x1, z0, z1] | auto, if / not: flags, once, run: [actions] }
//   For a tap, the first beat in the list whose flags match is the one that plays, so put the special cases first.
//   Actions: ['say', speaker, text]  ['flag', name]  ['goal', text]  ['clock', text]  ['zone', name]  ['sit', true|false]
//            ['wait', seconds]  ['card']
import { dinerAt as D, HOTEL_DOOR, RECORDS_DOOR, r9, rec, RECORDS } from '../world/layout.js';

export const TITLE = 'Proof of Life';

const UP = RECORDS.UP;
// who can speak: the name shown on their bubble, and where their head is (a bubble with no `at` hangs over Ines herself)
export const SPEAKERS = {
  ines: { name: '' },
  dov: { name: 'Dov', at: [-4.6, 2.35, -6.2] },
  woman: { name: 'Woman with umbrella', at: [6.4, 2.9, 9.8] },
  pilar: { name: 'Pilar', at: [D(0.6, -4.5)[0], 2.3, D(0.6, -4.5)[1]] },
  hale: { name: 'Mr. Hale', at: [D(4.35, -0.85)[0], 2.05, D(4.35, -0.85)[1]] },
  abbas: { name: 'Mr. Abbas', at: [-14.35, 2.4, -10.25] },
  note: { name: 'T. Lund, to the desk', paper: true },
  voice: { name: 'At the door', at: [rec(-4.6, -0.4)[0], UP + 2.3, rec(-4.6, -0.4)[1]] },
};

const inDiner = (id, lx, ly, lz, sx, sz, extra = {}) => ({ id, zone: 'street', at: [D(lx, lz)[0], ly, D(lx, lz)[1]], stand: D(sx, sz), ...extra });
const inRoom = (id, x, y, z, sx, sz, extra = {}) => ({ id, zone: 'room9', at: [r9(x, z)[0], y, r9(x, z)[1]], stand: r9(sx, sz), ...extra });
const inRec = (id, x, y, z, sx, sz, extra = {}) => ({ id, zone: 'records', at: [rec(x, z)[0], y, rec(x, z)[1]], stand: rec(sx, sz), ...extra });

export const HOTSPOTS = [
  // ---- the street ----
  { id: 'dov', zone: 'street', at: [-4.6, 2.5, -6.0], stand: [-4.5, -3.9] },
  { id: 'kestrel', zone: 'street', at: [-3.0, 3.1, 9.6], stand: [-3.0, 8.5] },
  { id: 'notice', zone: 'street', at: [1.0, 3.4, 10.9], stand: [1.0, 10.2] },
  { id: 'woman', zone: 'street', at: [6.4, 2.7, 9.8], stand: [5.5, 9.0] },
  { id: 'cruiser', zone: 'street', at: [13.2, 2.5, 9.5], stand: [13.2, 7.8] },
  { id: 'stoop', zone: 'street', at: [43.8, 2.6, -6.6], stand: [43.8, -5.4] },
  { id: 'passage', zone: 'street', at: [55.5, 4.6, -13.4], stand: [55.2, -11.2] },
  { id: 'bins', zone: 'street', at: [50.2, 2.1, -16.5], stand: [51.3, -16.4] },
  { id: 'hotel', zone: 'street', at: [HOTEL_DOOR.x, 2.7, HOTEL_DOOR.z + 0.3], stand: [HOTEL_DOOR.x, -6.4] },
  { id: 'records', zone: 'street', at: [RECORDS_DOOR.x, 2.7, RECORDS_DOOR.z + 0.3], stand: [RECORDS_DOOR.x, -6.5] },
  // ---- the diner (part of the street: you look in from outside) ----
  inDiner('booth', -1.6, 1.9, -0.85, -1.6, -2.3),
  inDiner('pilar', 0.6, 2.5, -4.5, 0.6, -2.7),
  inDiner('jar', -1.5, 1.8, -3.7, -1.5, -2.7),
  inDiner('pie', 2.6, 1.8, -3.7, 2.6, -2.7),
  inDiner('photos', 5.3, 2.2, -2.5, 4.6, -2.5),
  inDiner('jukebox', -4.7, 2.1, -4.5, -4.2, -3.6),
  inDiner('hale', 4.35, 2.5, -0.85, 3.6, -2.3),
  // ---- room 9 ----
  inRoom('slippers', -2.6, 0.7, 0.8, -1.8, 1.3),
  inRoom('kettle', 3.6, 1.5, -2.8, 3.0, -2.0),
  inRoom('radio', 0.2, 1.4, -3.2, 0.2, -2.5),
  inRoom('pills', -4.0, 1.5, -1.8, -3.0, -2.0, { not: ['ajar'] }),
  inRoom('drawer', -4.0, 1.5, -1.8, -3.0, -2.0, { if: ['ajar'] }),
  inRoom('wardrobe', -2.1, 2.9, -2.9, -2.1, -2.1),
  inRoom('cards', -4.1, 1.7, 2.3, -3.2, 2.3),
  inRoom('receipts', -4.3, 2.6, -0.4, -1.6, -0.4),
  inRoom('window9', 1.2, 2.2, -3.4, 1.2, -2.6),
  inRoom('leave9', 4.0, 1.8, 2.6, 3.6, 2.6),
  // ---- the stairs and the office ----
  inRec('mail', -4.8, 2.0, 1.6, -5.5, 1.3),
  inRec('leaveRec', -9.3, 2.3, -1.4, -9.3, -0.8),
  inRec('tube', -3.4, UP + 2.0, -3.2, -3.4, -2.4),
  inRec('plant', -1.0, UP + 1.7, -2.9, -1.0, -2.3),
  inRec('plate', 0.8, UP + 1.3, -0.6, 0.6, 0.4),
  inRec('desk', 1.9, UP + 1.3, -0.6, 1.9, 0.4),
  inRec('cabinets', 6.4, UP + 2.2, 0.6, 5.6, 0.6),
  inRec('file', 5.6, UP + 2.4, -3.0, 5.4, -2.3),
  inRec('window', 2.0, UP + 2.2, -3.4, 2.0, -2.5),
];

// GUIDE: where the story wants her next, for the wayfinding arrows (src/guide.js). The first entry whose flags match
// wins, so the latest stage comes first. `to` is a hotspot id. The guide works out the doors in between by itself, from
// the beats that change zone; only say WHAT she is after here, never which door.
// To give a new objective a destination: add a line here with the flags that mean "this is now the objective".
export const GUIDE = [
  { if: ['looked'], to: 'desk' },                       // the form is on the desk
  { if: ['note'], to: 'window' },                       // look out of the window
  { if: ['truth'], to: 'file' },                        // back to the office, pull the Brandt file
  { if: ['ajar'], to: 'drawer' },                       // room nine: the drawer has come open
  { if: ['hale'], not: ['cards'], to: 'cards' },        // room nine: the two things that open the drawer
  { if: ['hale'], not: ['receipts'], to: 'receipts' },
  { if: ['booth'], to: 'hale' },                        // the man in the far booth
  { if: ['heardIt'], to: 'booth' },                     // ask at the diner: her booth
  { to: 'dov' },                                        // the start: the noodle stall is the nearest person to ask
];

export const BEATS = [
  // ================= THE STREET =================
  { id: 'open', zone: 'street', start: true, once: true, run: [
    ['clock', '4:40'],
    ['say', 'ines', 'Twenty to five. One slip came down the tube tonight. One is plenty.'],
    ['say', 'ines', 'Proof-of-life verification. Brandt, Odile. Recorded age: one hundred and four.'],
    ['say', 'ines', 'She holds the ground lease on Larkin Row. That is this street, all sixteen lots of it.'],
    ['say', 'ines', 'The lease runs for the life of the lessee. At six it renews, if an officer of Records certifies she is alive.'],
    ['say', 'ines', 'Tonight the officer is me. Two boxes on the form. I only have to find one old woman and look at her.'],
    ['goal', 'Find Odile Brandt · the form is due at 6:00'],
  ] },

  { id: 'dov-after', tap: 'dov', if: ['truth'], run: [
    ['say', 'dov', 'You find her?'],
    ['say', 'ines', 'I found her room.'],
    ['say', 'dov', '…'],
    ['say', 'dov', 'Soup is on me tonight, Records. Whatever you write.'],
  ] },
  { id: 'dov-again', tap: 'dov', if: ['metDov'], run: [
    ['say', 'dov', 'Diner on the corner. End of the street, where the passage starts. You cannot miss her name.'],
  ] },
  { id: 'dov', tap: 'dov', run: [
    ['say', 'dov', 'Night desk. The usual?'],
    ['say', 'ines', 'Later. I am looking for Odile Brandt.'],
    ['say', 'dov', 'Mrs. Brandt? She had her usual an hour ago. Sat right there.'],
    ['say', 'dov', 'She walks slow, but she walks.'],
    ['say', 'ines', 'Where does she go after?'],
    ['say', 'dov', 'The diner on the corner. Her name is on it. Then home. The hotel, room nine.'],
    ['say', 'ines', 'An hour ago. He did not look at the clock to say it.'],
    ['flag', 'metDov'],
    ['flag', 'heardIt'],
    ['clock', '4:46'],
    ['goal', 'Ask at Brandt’s, the diner on the corner'],
  ] },

  { id: 'kestrel', tap: 'kestrel', run: [
    ['say', 'ines', 'KESTREL. A SAFER TOMORROW. The same words are forty feet tall on the tower across the road. Nobody here looks at either.'],
    ['say', 'ines', 'The city sold them its reversion on this block four years ago. If the lease ends, the ground is theirs by breakfast.'],
    ['say', 'ines', 'The paperwork is very clean. I know. I spent a weekend hoping it was not.'],
  ] },

  { id: 'notice', tap: 'notice', run: [
    ['say', 'ines', 'Public notice, posted thirty days. “Ground lease, Larkin Row, lots 1 to 16. Renewal subject to proof of life.”'],
    ['say', 'ines', 'Nobody has drawn a moustache on it. Nobody has drawn anything on it.'],
    ['say', 'ines', 'A notice people leave alone is a notice people have read.'],
  ] },

  { id: 'woman-after', tap: 'woman', if: ['truth'], run: [
    ['say', 'woman', 'Did you see her, dear?'],
    ['say', 'ines', 'I saw where she lives.'],
    ['say', 'woman', 'Then you saw how well she is looked after.'],
  ] },
  { id: 'woman', tap: 'woman', run: [
    ['say', 'ines', 'Excuse me. Do you know Mrs. Brandt?'],
    ['say', 'woman', 'Odile? Everybody knows Odile. I saw her this week. She walks slow, but she walks.'],
    ['say', 'ines', 'Which day this week?'],
    ['say', 'woman', 'Oh, one of the wet ones.'],
    ['say', 'ines', 'The same sentence from two mouths. I write that down. I do not yet know under what heading.'],
    ['flag', 'heardIt'],
  ] },

  { id: 'cruiser', tap: 'cruiser', run: [
    ['say', 'ines', 'A patrol car. Lights going, nobody in it. One officer, over there, watching the diner.'],
    ['say', 'ines', 'Kestrel pays for the extra patrols on Larkin Row. It says so on the door, under the city crest, in the same paint.'],
  ] },

  { id: 'stoop', tap: 'stoop', run: [
    ['say', 'ines', 'Lot 7. The door was painted this autumn. So were the railings.'],
    ['say', 'ines', 'People do not paint what they expect to lose at six in the morning.'],
  ] },

  { id: 'passage', tap: 'passage', run: [
    ['say', 'ines', 'Larkin Passage. The market sets up here at seven. The awnings are already tied down for it.'],
    ['say', 'ines', 'They are planning on a seven o’clock. Noted.'],
  ] },

  { id: 'bins', tap: 'bins', run: [
    ['say', 'ines', 'Bins for sixteen lots, numbered by hand, in one hand.'],
    ['say', 'ines', 'A street that labels its bins keeps its books. I should like to see those books.'],
  ] },

  // ---- the hotel door ----
  { id: 'hotel-done', tap: 'hotel', if: ['truth'], run: [
    ['say', 'ines', 'Mr. Abbas has put the key back on its hook. He did not ask what I thought of the room.'],
  ] },
  { id: 'hotel-go', tap: 'hotel', if: ['booth', 'hale'], run: [
    ['say', 'ines', 'Records Office. I need to see Mrs. Brandt. Room nine.'],
    ['say', 'abbas', 'At this hour.'],
    ['say', 'ines', 'The form has an hour on it. It was not my choice.'],
    ['say', 'abbas', 'Take the key. She will not hear a knock. Do not knock loud, please. The others are sleeping.'],
    ['say', 'ines', 'You hand out her key?'],
    ['say', 'abbas', 'To Records. Every year.'],
    ['say', 'ines', 'Every year. He has had this conversation before. I have not.'],
    ['clock', '5:16'],
    ['zone', 'room9'],
  ] },
  { id: 'hotel-hale', tap: 'hotel', if: ['booth'], run: [
    ['say', 'ines', 'The man in the far booth watched me the whole time I sat there.'],
    ['say', 'ines', 'I would rather know why before I go knocking on doors.'],
  ] },
  { id: 'hotel-early', tap: 'hotel', run: [
    ['say', 'ines', 'The Larkin Hotel. Residential rates, weekly. The file gives her address as room nine.'],
    ['say', 'ines', 'I would rather meet her over a coffee than knock on her door at five in the morning. Diner first.'],
  ] },

  // ---- the records door ----
  { id: 'records-go', tap: 'records', if: ['truth'], run: [
    ['say', 'ines', 'One flight up. The files are older than I am and they have never once been wrong on purpose.'],
    ['zone', 'records'],
  ] },
  { id: 'records-early', tap: 'records', run: [
    ['say', 'ines', 'RECORDS OFFICE, DISCREPANCIES. One flight up, above the laundry. My desk.'],
    ['say', 'ines', 'I cannot fill this form in from behind it. That is the whole point of the form.'],
  ] },

  // ================= THE DINER =================
  { id: 'diner-in', zone: 'street', area: [62.0, 72.3, -12.4, -7.9], once: true, run: [
    ['say', 'pilar', 'Morning, Records. Coffee?'],
    ['say', 'ines', 'How do you know I am Records?'],
    ['say', 'pilar', 'The bag. And nobody else is awake on purpose.'],
    ['clock', '4:52'],
  ] },

  { id: 'booth-again', tap: 'booth', if: ['booth'], run: [
    ['say', 'ines', 'RESERVED, O. BRANDT. Two cups now. Mine is the one going cold.'],
  ] },
  { id: 'booth', tap: 'booth', run: [
    ['sit', true],
    ['say', 'ines', 'A card on the table, hand-lettered. RESERVED, O. BRANDT. The corner booth, with the whole street in the window.'],
    ['say', 'ines', 'One cup. Half drunk, and warm. Lipstick on the rim.'],
    ['say', 'ines', 'The crossword is finished, in ink. Three different hands. One of them crosses its sevens.'],
    ['say', 'pilar', 'You just missed her.'],
    ['say', 'pilar', 'Stay where you are, she likes company at her table. I will bring two.'],
    ['say', 'ines', 'Two?'],
    ['say', 'pilar', 'One is hers. She will be back for it.'],
    ['say', 'ines', 'She sets the second cup down on the ring the first one left. Exactly on it. That takes practice.'],
    ['flag', 'booth'],
    ['clock', '5:01'],
    ['goal', 'Someone in the far booth is watching you'],
    ['sit', false],
  ] },

  { id: 'pilar-after', tap: 'pilar', if: ['truth'], run: [
    ['say', 'pilar', 'You went up to nine.'],
    ['say', 'ines', 'I did.'],
    ['say', 'pilar', 'She would have liked you. She liked people who read things properly.'],
  ] },
  { id: 'pilar-heard', tap: 'pilar', if: ['heardIt'], run: [
    ['say', 'ines', 'You are family?'],
    ['say', 'pilar', 'Grand-niece. Near enough.'],
    ['say', 'ines', 'Near enough is not a degree of kinship.'],
    ['say', 'pilar', 'It is on this street.'],
    ['say', 'ines', 'When was she last in?'],
    ['say', 'pilar', 'An hour ago. She walks slow, but she walks.'],
    ['say', 'ines', 'So I keep hearing. In those words.'],
  ] },
  { id: 'pilar', tap: 'pilar', run: [
    ['say', 'ines', 'You are family?'],
    ['say', 'pilar', 'Grand-niece. Near enough.'],
    ['say', 'ines', 'Near enough is not a degree of kinship.'],
    ['say', 'pilar', 'It is on this street.'],
    ['say', 'ines', 'When was she last in?'],
    ['say', 'pilar', 'An hour ago. She walks slow, but she walks.'],
    ['say', 'ines', 'That is a tidy way to put it. It sounds like something that has been said before.'],
    ['flag', 'heardIt'],
  ] },

  { id: 'jar', tap: 'jar', run: [
    ['say', 'ines', 'A jar by the till. The label says GROUND RENT. Coins, notes, one button.'],
    ['say', 'ines', 'The rent of a woman of a hundred and four is being collected in a pie shop. In small change. It is nearly full.'],
  ] },

  { id: 'pie', tap: 'pie', run: [
    ['say', 'ines', 'Pie of the day: Odile’s plum. The card is older than the case it stands in.'],
    ['say', 'ines', 'It has been the pie of the day for some time.'],
  ] },

  { id: 'photos', tap: 'photos', run: [
    ['say', 'ines', 'Opening day. The founder at the door, about forty, under the same sign. The year has been torn off the corner.'],
    ['say', 'ines', 'Then the staff, every year since. She is in all of them, at the back. The same dress. The same angle of the head.'],
    ['say', 'ines', 'People do have a best side.'],
  ] },

  { id: 'jukebox', tap: 'jukebox', run: [
    ['say', 'ines', 'Three songs for a coin. Every title card is typed, except one in pencil.'],
    ['say', 'ines', '“Odile’s. Do not remove.”'],
  ] },

  { id: 'hale-after', tap: 'hale', if: ['truth'], run: [
    ['say', 'hale', 'Miss Vale. You have the look of someone who has seen a room.'],
    ['say', 'ines', 'You will have my form at six, Mr. Hale. Like everyone else.'],
    ['say', 'hale', 'That is all I have ever asked for.'],
  ] },
  { id: 'hale-again', tap: 'hale', if: ['hale'], run: [
    ['say', 'hale', 'Room nine, at the Larkin. I am told she is always just out.'],
  ] },
  { id: 'hale-early', tap: 'hale', not: ['booth'], run: [
    ['say', 'hale', 'Good morning. Do try the corner booth. I understand it is the one with the history.'],
  ] },
  { id: 'hale', tap: 'hale', run: [
    ['say', 'hale', 'Miss Vale. Hale, Kestrel compliance. I filed the request you are carrying.'],
    ['say', 'ines', 'Then you know I cannot discuss it.'],
    ['say', 'hale', 'I would never ask. I only want it done properly. Whichever box.'],
    ['say', 'hale', 'I have sat here four mornings. I have had the plum pie four times. I have not seen Mrs. Brandt.'],
    ['say', 'ines', 'She was here an hour ago.'],
    ['say', 'hale', 'So everyone tells me. In those words.'],
    ['say', 'hale', 'You are the one person on this street who is paid to look. I am glad it is you.'],
    ['say', 'ines', 'He is polite. He is right about the words. I dislike both.'],
    ['flag', 'hale'],
    ['clock', '5:09'],
    ['goal', 'The Larkin Hotel, room nine'],
  ] },

  // ================= ROOM NINE =================
  { id: 'room-in', zone: 'room9', area: [-999, 999, -999, 999], once: true, run: [
    ['say', 'ines', 'Mrs. Brandt? Records Office.'],
    ['wait', 1.2],
    ['say', 'ines', 'Nobody. The bed is made. The sign outside does what it likes with the walls.'],
    ['goal', 'Room nine · look around'],
  ] },

  { id: 'slippers', tap: 'slippers', run: [
    ['say', 'ines', 'Slippers by the bed, side by side.'],
    ['say', 'ines', 'One is a five. One is a seven. Both are worn.'],
  ] },
  { id: 'kettle', tap: 'kettle', run: [
    ['say', 'ines', 'The kettle is warm. One cup, rinsed, upside down on a cloth.'],
    ['say', 'ines', 'Someone was here tonight. Someone tidy.'],
  ] },
  { id: 'radio', tap: 'radio', run: [
    ['say', 'ines', 'A radio, tuned to the shipping forecast. The dial is taped in place.'],
    ['say', 'ines', 'The tape has gone yellow.'],
  ] },
  { id: 'pills', tap: 'pills', run: [
    ['say', 'ines', 'Heart pills. A month’s supply, dated this month. The seal is not broken.'],
    ['say', 'ines', 'Nor on the bottle behind it. There are a great many bottles behind it.'],
    ['flag', 'pills'],
  ] },
  { id: 'wardrobe', tap: 'wardrobe', run: [
    ['say', 'ines', 'Six dresses, pressed. One of them is the dress in the diner’s photographs.'],
    ['say', 'ines', 'The mothballs are fresh.'],
  ] },
  { id: 'cards', tap: 'cards', run: [
    ['say', 'ines', 'Birthday cards. A hundred and four, last spring. “Many happy returns.”'],
    ['say', 'ines', '“Thank you for staying.” “Thank you for staying.” “Stay as long as you like.”'],
    ['say', 'ines', 'Lot 3. Lot 7. Lot 12. The whole street signs, and signs by lot.'],
    ['flag', 'cards'],
  ] },
  { id: 'receipts', tap: 'receipts', run: [
    ['say', 'ines', 'Lease renewals, framed, one a year. Each one stamped by my office: VERIFIED LIVING.'],
    ['say', 'ines', 'I count thirty-one frames. The file says she has held the lease for sixty years.'],
    ['say', 'ines', 'So for twenty-nine years nobody framed them. Then somebody started.'],
    ['say', 'ines', 'There is a nail in the wall already, for this year’s.'],
    ['flag', 'receipts'],
  ] },
  { id: 'window9', tap: 'window9', run: [
    ['say', 'ines', 'HOTEL, from the inside, backwards. It buzzes, and it drops out, and it comes back.'],
    ['say', 'ines', 'You would think she would have asked them to fix that, in sixty years.'],
  ] },
  { id: 'ajar', zone: 'room9', auto: true, if: ['cards', 'receipts'], once: true, run: [
    ['say', 'ines', 'Thirty-one frames. Thirty-one years of cards, I expect, if I looked.'],
    ['say', 'ines', 'The drawer of the nightstand is not quite shut.'],
    ['flag', 'ajar'],
  ] },
  { id: 'drawer-again', tap: 'drawer', if: ['truth'], run: [
    ['say', 'ines', 'I have put the card back where it was, at the same page. It seemed the thing to do.'],
  ] },
  { id: 'drawer', tap: 'drawer', run: [
    ['say', 'ines', 'A bible. Something is marking a page.'],
    ['say', 'ines', 'An order of service. “Odile Marie Brandt. In loving memory.” St. Anne’s, the fourteenth of March.'],
    ['say', 'ines', 'Thirty-one years ago.'],
    ['wait', 1.4],
    ['say', 'ines', 'She died, and the street did not mention it.'],
    ['say', 'ines', 'They pay her taxes. They sign her name. They take turns with her coffee, and her slippers, and her bed.'],
    ['say', 'ines', 'And every year someone from my office comes up here, and goes back down, and ticks a box.'],
    ['say', 'ines', 'The day anyone ticks the other one, sixteen lots belong to Kestrel by breakfast.'],
    ['say', 'ines', 'That is not my concern. My concern is which box is true.'],
    ['say', 'ines', 'I want to see the file.'],
    ['flag', 'truth'],
    ['clock', '5:38'],
    ['goal', 'Back to the office · the door beside the laundry'],
  ] },
  { id: 'leave9', tap: 'leave9', if: ['truth'], run: [
    ['zone', 'street', 'hotel'],
  ] },
  { id: 'leave9-early', tap: 'leave9', run: [
    ['say', 'ines', 'I came to see a woman of a hundred and four. So far I have seen her furniture.'],
    ['say', 'ines', 'A room this tidy is hiding its one untidy thing. I am not done.'],
  ] },

  // ================= THE STAIRS AND THE OFFICE =================
  { id: 'mail', tap: 'mail', run: [
    ['say', 'ines', 'RECORDS, DISCREPANCIES, first floor. Somebody has added “if any” in biro.'],
    ['say', 'ines', 'It was there before I came. I think I know the handwriting now.'],
  ] },
  { id: 'leaveRec', tap: 'leaveRec', if: ['note'], run: [
    ['say', 'ines', 'It is nearly six. Whatever I do, I do it upstairs.'],
  ] },
  { id: 'leaveRec-free', tap: 'leaveRec', run: [
    ['zone', 'street', 'records'],
  ] },
  { id: 'office-in', zone: 'records', area: [RECORDS.x - 4.3, 999, -999, 999], once: true, run: [
    ['say', 'ines', 'The night desk. One lamp, one tube, eleven thousand drawers.'],
    ['goal', 'Pull the Brandt file'],
    ['clock', '5:46'],
  ] },
  { id: 'tube', tap: 'tube', run: [
    ['say', 'ines', 'The tube. One canister tonight, with Kestrel’s seal on the slip.'],
    ['say', 'ines', 'They paid the priority rate. For a form that has gone through at the ordinary rate for sixty years.'],
  ] },
  { id: 'plant', tap: 'plant', run: [
    ['say', 'ines', 'Teodor’s plant. He left it to me with the stapler.'],
    ['say', 'ines', 'It is doing better under me. I have not told him.'],
  ] },
  { id: 'plate', tap: 'plate', run: [
    ['say', 'ines', 'T. LUND. I never took the plate off the desk. Eleven years he sat here.'],
    ['say', 'ines', 'He taught me to count the staples. He taught me that a form is a sworn statement.'],
  ] },
  { id: 'cabinets', tap: 'cabinets', run: [
    ['say', 'ines', 'Births, deaths, and the drawers in between. BRA to BRE.'],
    ['say', 'ines', 'Her birth card is here. Her death card is not.'],
    ['say', 'ines', 'Cards do not walk. Somebody carried it.'],
  ] },
  { id: 'file-again', tap: 'file', if: ['note'], run: [
    ['say', 'ines', 'Thirty-one forms and one letter. I have read them. They have not changed.'],
  ] },
  { id: 'file', tap: 'file', run: [
    ['say', 'ines', 'Brandt, Odile. Proof of life, annual.'],
    ['say', 'ines', 'Thirty-one forms. VERIFIED LIVING, every one, signed by the discrepancies officer of the day.'],
    ['say', 'ines', 'Okafor, for nine years. Brill, for eleven. Then eleven more, in a hand I would know anywhere: T. Lund.'],
    ['say', 'ines', 'There is an envelope stapled inside the cover. One staple, dead centre. “To the desk.”'],
    ['say', 'note', 'You will have been to room nine by now. I went, my first year. So did Brill.'],
    ['say', 'note', 'She was real, and she was kind, and she is buried at St. Anne’s. All of that is on record, somewhere you will not find it.'],
    ['say', 'note', 'I will not tell you what to tick. I ticked what I ticked, eleven times, and I slept.'],
    ['say', 'note', 'Before you decide, look out of the window. T.L.'],
    ['flag', 'note'],
    ['clock', '5:54'],
    ['goal', 'Look out of the window'],
  ] },
  { id: 'window-after', tap: 'window', if: ['looked'], run: [
    ['say', 'ines', 'Sixteen lots. One sign. It is all still there.'],
  ] },
  { id: 'window-look', tap: 'window', if: ['note'], run: [
    ['say', 'ines', 'The diner’s lights are on. Someone is sitting in her booth, with her cup.'],
    ['say', 'ines', 'At this distance it could be anyone. It is meant to be able to be anyone.'],
    ['say', 'ines', 'Dov is wiping down the stall. The hotel sign is still dropping its letters. Sixteen lots, with the paint fresh.'],
    ['say', 'ines', 'And over all of it, very large: A SAFER TOMORROW.'],
    ['flag', 'looked'],
    ['clock', '5:57'],
    ['goal', 'The form is on the desk'],
  ] },
  { id: 'window', tap: 'window', run: [
    ['say', 'ines', 'From here you can see the diner, and above it the Kestrel sign.'],
    ['say', 'ines', 'Teodor said the view was the only perk of the night desk. He said it as if it were a joke.'],
  ] },
  { id: 'desk-end', tap: 'desk', if: ['looked'], once: true, run: [
    ['clock', '5:58'],
    ['say', 'ines', 'The form. Two boxes. VERIFIED LIVING. DECEASED.'],
    ['say', 'ines', 'My stamp is in my hand. It is two minutes to six.'],
    ['say', 'ines', 'A form is a sworn statement.'],
    ['wait', 1.6],
    ['say', 'voice', '(Three knocks. Not loud.)'],
    ['say', 'voice', 'Miss Vale? I understand you have been asking after me.'],
    ['wait', 1.0],
    ['card'],
  ] },
  { id: 'desk', tap: 'desk', run: [
    ['say', 'ines', 'The form. Two boxes, and a line for my name.'],
    ['say', 'ines', 'It can sit there until I know which box is true.'],
  ] },
];
