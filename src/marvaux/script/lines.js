// MARVAUX HALT — script data, part 1: set-piece beats and captions.
// Transcribed verbatim from docs/WW2_CAMPAIGN.md section 9. Ids are the document's ids; never renumber them here.
// Pure data: nothing in src/marvaux/script imports three.js, so script/check.mjs can load it in plain node.
//
// A line is [id, speaker, text, options]. Speakers: reece, pryce, lofty, joe, taff, caption (Reece's unspoken narration),
// and the non-squad voices aubert and boy.
// options:
//   m: 'objective text'   a mission line [M]: saying it also writes this one-line objective at the top of the screen.
//                          The objective wording is the build's own shortening; the document only marks which lines are [M].
//   opt: true             the player may never trigger it
//   if: 'cond'            plays only when the condition holds, e.g. 'lampTaken', '!wireCut', 'metWidow && !phoneAnswered'
//   trigger: '...'        the document's trigger note, kept for whoever wires the remaining sandboxes
// To add the remaining sandboxes: paste each block of section 9 into a new array below in the same shape and add it to ALL.

const S0 = [
  ['0.01', 'caption', '04:41. Still dark. Red light. Nine minutes.', { trigger: 'start, red light' }],
  ['0.02', 'lofty', 'Sunday, the Plough does a ham. Whole ham on the bar, and a knife. My mother watches how thick you cut.', { trigger: '+3s' }],
  ['0.03', 'taff', "Don't talk about ham.", { trigger: 'after' }],
  ['0.04', 'lofty', "He's counted the rivets his side twice. Tell the corporal the total, Rivets.", { trigger: 'after' }],
  ['0.05', 'taff', "Four hundred and twelve. It helps. I don't know why it helps.", { trigger: 'after' }],
  ['0.06', 'pryce', 'Kent. Name and number.', { opt: true, trigger: 'examine Joe' }],
  ['0.07', 'joe', 'Kent, Joseph. Two-one-four, seven-seven-oh.', { trigger: 'after' }],
  ['0.08', 'pryce', "Again when you're tired. That's when it matters.", { trigger: 'after' }],
  ['0.09', 'reece', 'The gun rides across his knees. One hand flat on it, like a dog.', { opt: true, trigger: 'examine Lofty' }],
  ['0.10', 'reece', 'Red. I held trains on that colour for six years. I never had to sit under it.', { opt: true, trigger: 'examine door lamp' }],
  ['0.11', 'taff', "Eight charges in that, Corp. If it goes in the sea I'm a rifleman with a shovel.", { opt: true, trigger: 'examine container' }],
  ['0.12', 'pryce', 'Stand up. Hook up.', { trigger: 'stand-up cue' }],
  ['0.13', 'pryce', "I've done yours, Corporal. Don't make it a habit.", { opt: true, trigger: 'hook delayed 8s' }],
  ['0.14', 'taff', 'Five okay. I think. Five okay.', { trigger: 'player checks Taff' }],
  ['0.15', 'lofty', "Four okay. You're all there, Corp. Unfortunately.", { trigger: 'Lofty checks player' }],
  ['0.16', 'pryce', 'Once more. A troop train comes up the branch at seven-ten. We cut the line at the outer points before it does. Then we take the halt and hold it.', { m: 'Cut the line at the outer points before the 07:10. Then take the halt.', trigger: 'walking to door' }],
  ['0.17', 'lofty', 'And the rest of the company, Sarge?', { trigger: 'after' }],
  ['0.18', 'pryce', "Other side of the estuary. Tonight you've got me. Rally on the west hedge: one click, two back.", { trigger: 'after' }],
  ['0.19', 'taff', "I can't see the ground.", { trigger: 'green; Taff freezes' }],
  ['0.20', 'reece', "It's there. It's always been there. Go and find it.", { opt: true, trigger: 'reply R02, first option' }],
  ['0.21', 'pryce', 'Morgan. Out.', { opt: true, trigger: 'Taff not tapped' }],
];

const S1 = [
  ['1.01', 'caption', 'The noise stops. That is the strange part.', { trigger: 'canopy opens' }],
  ['1.02', 'caption', "Four canopies and mine. And the long one with Taff's container, going where it likes.", { trigger: '+5s' }],
  ['1.03', 'caption', 'West: one line of rail, a few lamps, the sea. Nothing on it.', { trigger: '+5s' }],
  ['1.04', 'caption', 'Grass. Water under the grass. Down.', { trigger: 'good landing' }],
  ['1.05', 'caption', 'Down. Everything arrives at once.', { opt: true, trigger: 'hard landing' }],
  ['1.06', 'caption', 'Down, and then further down. The marsh keeps my boots.', { opt: true, trigger: 'marsh landing' }],
];

const S2 = [
  ['2.01', 'caption', 'Find the others. One click. Wait for two.', { m: 'Find the others', trigger: 'control returns' }],
  ['2.02', 'lofty', "Two clicks. That's me. I've been clicking at a cow for five minutes.", { trigger: 'find Lofty' }],
  ['2.03', 'lofty', 'You came down like a sack of coal, Corp. I heard it from here.', { opt: true, trigger: 'find Lofty, hard landing' }],
  ['2.04', 'taff', "Corp! I'm in a hole. It's the best hole I've ever been in.", { trigger: 'find Taff' }],
  ['2.05', 'lofty', 'Rivets! You walked out of an aeroplane.', { trigger: 'Lofty and Taff both found' }],
  ['2.06', 'taff', 'Half a mile of rock over my head since I was fifteen, never minded. That, up there, I mind.', { trigger: 'after' }],
  ['2.07', 'joe', 'Two clicks. I had begun to think mine was the only one that worked.', { trigger: 'find Joe' }],
  ['2.08', 'joe', '"Marvaux, three. Halt, two and a half."', { trigger: 'examine signpost' }],
  ['2.09', 'lofty', 'You read that quick.', { trigger: 'after' }],
  ['2.10', 'joe', 'It is a short sign.', { trigger: 'after' }],
  ['2.11', 'taff', 'How many languages have you got, Joe?', { trigger: 'leg 2c begins; then W2c' }],
  ['2.12', 'joe', 'Two and a half. The half is this one.', { trigger: 'after' }],
  ['2.13', 'taff', "That's my charges, up that willow. Cut the left riser, Corp. I'd rather catch it than hear it land.", { m: "Cut Taff's container down from the willow", trigger: 'tap container in willow' }],
  ['2.14', 'taff', 'Dry. All eight. Hello, my lovelies.', { trigger: 'container down' }],
  ['2.15', 'pryce', 'Five, and the stores. Good.', { trigger: 'all five at the gap' }],
  ['2.15a', 'lofty', 'Look at that. Pink. Like the inside of a ham.', { trigger: 'the sun clears the hedge' }],
  ['2.15b', 'pryce', "It shows us to them as well as them to us. From here on we're in daylight. Move like it.", { m: 'Daylight now. Move like it', trigger: 'after' }],
  ['2.16', 'reece', "A schoolmaster's hand. Every name printed.", { opt: true, trigger: "examine Pryce's map" }],
  ['2.17', 'pryce', 'Geography. I taught boys where places were. Then they sent the boys to them.', { opt: true, trigger: 'after' }],
  ['2.18', 'pryce', 'Lane to the crossing, then west along the line. Reece behind me. Morgan, watch our backs and your box.', { m: 'Take the lane to the crossing, then west along the line', trigger: 'leaving' }],
];

const S3 = [
  ['3.01', 'pryce', "Crossing's at the end of this lane. It'll be watched. Quietly.", { m: 'Down the lane to the level crossing. Quietly', trigger: 'enter lane' }],
  ['3.02', 'lofty', "I've a letter in my smock I've not opened.", { trigger: 'leg 3a begins; then W3a' }],
  ['3.03', 'taff', 'Why not?', { trigger: 'after' }],
  ['3.04', 'lofty', "Because then I'd have opened it.", { trigger: 'after' }],
  ['3.05', 'joe', 'Somebody up a tree in the orchard. Watching the line, not us.', { trigger: 'at field gate' }],
  ['3.06', 'pryce', 'Down. Two men and a lamp. Reece: the bank to the trough. Go when I say.', { m: 'Two sentries at the crossing. Bank to the trough, on the word', trigger: 'crossing in sight' }],
  ['3.07', 'pryce', 'Bell. Put them down.', { trigger: 'first shot' }],
  ['3.08', 'lofty', 'Talking to them now. Off you go, Corp.', { trigger: 'Cover me, first use' }],
  ['3.09', 'pryce', 'Anyone hit?', { trigger: 'crossing clear' }],
  ['3.10', 'taff', 'No, Sarge.', { trigger: 'after' }],
  ['3.11', 'lofty', "Only my feelings. He missed me by a yard. I'm six foot four.", { trigger: 'after' }],
  ['3.12', 'reece', 'Gates across the road, on a line with rust on it. Somebody expects a train.', { trigger: 'examine gates' }],
  ['3.13', 'pryce', 'So do we.', { trigger: 'after' }],
  ['3.14', 'reece', 'The keeper\'s board. "Down, light, 5.50. Up, 7.10." A pilot engine first. That\'s how I\'d work it.', { opt: true, trigger: 'examine chalk board' }],
  ['3.15', 'pryce', 'West, along the line. Outer points first.', { m: 'West along the line to the outer points', trigger: 'on the track bed' }],
];

const SA = [
  ['A.01', 'taff', "There's somebody up that tree, Corp.", { trigger: 'ladder in sight' }],
  ['A.02', 'caption', 'A boy, twelve perhaps, a railway lamp in his lap and a green flag rolled beside it. He looks at us the way you look at weather.', { trigger: 'boy revealed' }],
  ['A.03', 'lofty', "Come down, son. You'll catch your death.", { trigger: 'after' }],
  ['A.04', 'boy', '(in the local language) No.', { trigger: 'after' }],
  ['A.05', 'joe', 'I have only the other language. I do not think he would like the other language.', { trigger: 'after' }],
  ['A.06', 'caption', 'I take the lamp. He lets go one finger at a time.', { trigger: 'tap lamp: lampTaken' }],
  ['A.07', 'lofty', "Here, son. Ration chocolate. It's terrible. You'll like it.", { if: 'lampTaken', trigger: 'after' }],
  ['A.08', 'pryce', "Right thing, Corporal. I don't have to like it and neither do you.", { if: 'lampTaken', trigger: 'after' }],
  ['A.09', 'caption', 'I leave him his lamp. Behind us he unrolls the flag and shows it twice. Green. On the railway that means "all right".', { trigger: 'walk away: lampLeft' }],
  ['A.10', 'pryce', "I saw it. Your call. I'd have made it too.", { if: 'lampLeft', trigger: 'after' }],
];

const SB = [
  ['B.01', 'joe', 'Her telephone wire comes down here, and runs to the halt. One cut and nobody at the halt hears about us.', { m: 'The cottage: cut the telephone wire, go in, or walk past', trigger: 'examine pole' }],
  ['B.02', 'caption', 'One room. A clock that is right. A woman of seventy, dressed, with the gate key on the table in front of her.', { trigger: 'enter' }],
  ['B.03', 'aubert', 'You are late. We thought it would be last summer.', { trigger: 'after' }],
  ['B.04', 'aubert', 'Sit. There is milk. You, the tall one: mind the beam.', { trigger: 'after' }],
  ['B.05', 'lofty', 'Every house in this country was built by short men.', { trigger: 'after' }],
  ['B.06', 'aubert', 'A dozen at the halt. Boys and grandfathers, and one officer who is neither. It is not their train tonight.', { trigger: 'player waits 4s' }],
  ['B.07', 'pryce', 'Whose, then?', { trigger: 'after' }],
  ['B.08', 'aubert', 'What will you do at the halt, sergeant?', { trigger: 'after' }],
  ['B.09', 'pryce', "That's not for telling, madame.", { trigger: 'after' }],
  ['B.10', 'aubert', 'No. Then drink your milk.', { trigger: 'after' }],
  ['B.11', 'pryce', 'Kent.', { if: '!wireCut', trigger: 'telephone rings' }],
  ['B.12', 'joe', '(g.l.) Crossing. ... Two-fifty, it passed down. ... All quiet. Goodnight.', { trigger: 'Joe answers' }],
  ['B.13', 'joe', 'He asked if the engine went down. And he said: when it comes back, it stops at the platform. Twice.', { trigger: 'after' }],
  ['B.14', 'lofty', 'You sound just like them.', { trigger: 'after' }],
  ['B.15', 'joe', 'I sound like my father. I left at fifteen, with a cardboard suitcase and another name.', { trigger: 'after' }],
  ['B.16', 'lofty', "Well. You're stuck with ours now.", { trigger: 'after' }],
  ['B.17', 'lofty', 'Have the rest of my milk.', { trigger: 'after' }],
  ['B.18', 'aubert', 'You cut my telephone. But you are polite. Go.', { if: 'wireCut', trigger: 'leaving' }],
  ['B.19', 'pryce', "Three of my first section sat in my second row. She'd have had every one of them by the ear.", { opt: true, trigger: 'outside' }],
];

/** Every transcribed block, by the document's section. */
import { S4, SC, S5, SD, SE } from './more.js';

export const BLOCKS = { 0: S0, 1: S1, 2: S2, 3: S3, A: SA, B: SB, 4: S4, C: SC, 5: S5, D: SD, E: SE };

/** id -> { id, speaker, text, m, opt, if, trigger, kind: 'beat' } */
export const LINES = {};
for (const key of Object.keys(BLOCKS)) {
  for (const [id, speaker, text, o = {}] of BLOCKS[key]) LINES[id] = { id, speaker, text, kind: speaker === 'caption' ? 'caption' : 'beat', block: key, ...o };
}
