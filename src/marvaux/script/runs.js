// MARVAUX HALT — script data, part 2: everything said on the move or while standing about.
// Walk-and-talk runs (W), second-pass runs (S), pick-up lines (P) and idle exchanges (I), verbatim from
// docs/WW2_CAMPAIGN.md section 9. A run is { id, leg, pair, purpose, lines: [[id, speaker, text]], reply, if }.
//   leg      the leg of the map it covers (the leg table in section 4)
//   pair     the pair thread it moves; purpose: what it is for, in a word or two
//   reply    the reply moment that hangs off its last line ("→ R05" in the document)
//   after    the line after which the reply opens, when that is not the last line of the run
//   if       the flags that select this variant (branch back-runs)

import { RUNS_LINE, RUNS_BRANCH, SECOND_MORE } from './more.js';

const run = (id, leg, pair, purpose, lines, o = {}) => ({ id, leg, pair, purpose, lines: lines.map(([speaker, text], i) => [`${id}.${i + 1}`, speaker, text]), ...o });

export const RUNS = [
  run('W2a-L', '2a', 'Reece–Lofty', 'first footing; plants the Plough', [
    ['lofty', 'You ever been in a pub, Corp?'],
    ['reece', "I've been past one."],
    ['lofty', 'Signalmen. All tea.'],
    ['reece', 'Tin can on the stove. Twelve years.'],
    ['lofty', "I'll stand you a proper drink. You'll hate it."],
  ], { reply: 'R03a', first: 'lofty' }),
  run('W2a-T', '2a', 'Reece–Taff', 'the door of the aircraft', [
    ['taff', 'You talked me out that door.'],
    ['reece', 'You walked.'],
    ['taff', "I'd have stood there till Christmas."],
    ['reece', 'Sergeant would have posted you.'],
    ['taff', 'Like a letter. Aye.'],
  ], { reply: 'R03b', first: 'taff' }),
  run('W2a-J', '2a', 'Reece–Joe', 'two exact men', [
    ['joe', 'You landed four metres from me.'],
    ['reece', 'You measured?'],
    ['joe', 'I counted the steps. Habit.'],
    ['reece', 'I count levers.'],
    ['joe', 'Then we will get on.'],
  ], { reply: 'R03c', first: 'joe' }),
  run('W2b', '2b', 'Lofty–Taff', 'the box up a tree (Joe–Reece: he takes the rifle)', [
    ['lofty', 'Your box is up a tree, Rivets.'],
    ['taff', 'I can see that.'],
    ['lofty', 'Heights again.'],
    ['taff', "I'm not climbing it."],
    ['lofty', 'No. The corporal is.'],
    ['joe', 'I will hold his rifle. It is the safest job.'],
  ]),
  run('W2c', '2c', 'Joe–Taff', 'the other language is not for fun', [
    ['taff', 'Say something in the other one.'],
    ['joe', 'No.'],
    ['taff', 'Go on.'],
    ['joe', 'Not here. Not for fun.'],
    ['taff', 'Right. Sorry, Joe.'],
    ['joe', 'Ask me again in a pub.'],
  ], { opens: ['2.11', '2.12'] }),
  run('W3a', '3a', 'Lofty–Taff', 'the letter is from a wife', [
    ['taff', "Who's it from?"],
    ['lofty', 'A woman.'],
    ['taff', 'Your mam?'],
    ['lofty', 'Mam writes on brewery invoices.'],
    ['taff', 'A girl, then.'],
    ['lofty', 'A wife, Rivets.'],
    ['taff', 'You never said you were married!'],
    ['lofty', 'You never stopped counting rivets.'],
  ], { reply: 'R05', opens: ['3.02', '3.03', '3.04'] }),
  run('W3b', '3b', 'Pryce–Reece', 'each has been watching the other', [
    ['pryce', 'You look at everything twice, Corporal.'],
    ['reece', 'Once. Then I check.'],
    ['pryce', 'Signal box habit.'],
    ['reece', "You mark things. I've watched you."],
    ['pryce', 'Eleven years of red ink.'],
    ['reece', 'What do I get?'],
    ['pryce', '"Sees much. Says little. Could say more."'],
  ], { reply: 'R06' }),
  run('W3c', '3c', 'Pryce–Lofty', "six foot four and a half (Joe–Lofty: the short man's view)", [
    ['pryce', 'Six foot four, Bell?'],
    ['lofty', 'And a half, Sarge.'],
    ['pryce', 'Then walk in the ditch.'],
    ['lofty', 'I am in the ditch.'],
    ['joe', 'I am five foot five. I have never been so comfortable.'],
  ]),
  // ---- branch walks, out and back ----
  run('WA-out', 'A-out', 'Joe–Taff', 'the tree in the yard', [
    ['taff', 'Apples.'],
    ['joe', 'Not yet. June apples will hurt you.'],
    ['taff', 'You know apples?'],
    ['joe', 'There was a tree in our yard.'],
    ['taff', "In the street you won't talk about."],
    ['joe', 'In that one.'],
  ]),
  run('WA-back-t', 'A-back', 'Reece–Lofty', 'the lamp', [
    ['lofty', "He'd have given it you, if you'd asked."],
    ['reece', "I couldn't ask."],
    ['lofty', 'No. I gave him the chocolate.'],
    ['reece', 'I saw.'],
    ['lofty', 'It really is terrible.'],
  ], { if: 'lampTaken' }),
  run('WA-back-l', 'A-back', 'Reece–Lofty', 'a boy with a job', [
    ['lofty', 'You left a boy his lamp, Corp.'],
    ['reece', "It's his job."],
    ['lofty', 'At twelve.'],
    ['reece', 'I had a bell at fourteen.'],
    ['lofty', 'I had a bar towel. Fair enough.'],
  ], { if: 'lampLeft' }),
  run('WB-out', 'B-out', 'Pryce–Lofty', '"nothing about ham"', [
    ['pryce', 'Bell. In there, you say nothing.'],
    ['lofty', 'Nothing.'],
    ['pryce', 'Nothing about ham.'],
    ['lofty', 'What if she asks?'],
  ]),
  run('WB-back-p', 'B-back', 'Pryce–Joe', 'the voice that does not shake', [
    ['pryce', 'That was well done, Kent.'],
    ['joe', 'My hands shook.'],
    ['pryce', "Your voice didn't."],
    ['joe', 'It never has. That is the trouble with it.'],
  ], { if: 'phoneAnswered' }),
  run('WB-back-m', 'B-back', 'Lofty–Taff', "everybody's nan", [
    ['taff', 'She gave you the big cup.'],
    ['lofty', "I'm a big man."],
    ['taff', 'She liked you.'],
    ['lofty', "Everybody's nan likes me. It's a curse."],
  ], { if: 'metWidow && !phoneAnswered' }),
  ...RUNS_LINE,
  ...RUNS_BRANCH,
];

/** Second-pass runs: a leg walked again, or walked backwards. Keyed by sandbox. */
export const SECOND_PASS = [
  run('S2', 'pasture', 'Lofty–Taff', 'second pass', [
    ['lofty', "We've been here."],
    ['taff', 'I recognise the cow.'],
    ['lofty', "Don't get attached."],
  ], { sandbox: 'pasture' }),
  run('S3', 'lane', 'Reece–Joe', 'second pass', [
    ['joe', 'This way is back.'],
    ['reece', 'I know.'],
    ['joe', 'I only read the signs.'],
    ['reece', "And I worry. I'm worrying."],
  ], { sandbox: 'lane' }),
  ...SECOND_MORE,
];

/** Pick-up lines: the speaker who was cut off says one when walking resumes. */
export const PICKUPS = [
  ['P.1', 'lofty', 'Where was I. Ham. No.'],
  ['P.2', 'lofty', 'As I was saying, before all that.'],
  ['P.3', 'taff', 'Anyway.'],
  ['P.4', 'taff', 'What was I on about?'],
  ['P.5', 'joe', 'To continue.'],
  ['P.6', 'pryce', 'Where were we.'],
  ['P.7', 'reece', 'You were saying.'],
];

/** Idle exchanges: the player has stood still for twelve seconds; one at a time, in rotation, never during a fight. */
export const IDLES = [
  run('I.01', 'idle', 'Reece–Lofty', 'idle', [['lofty', "Corp's thinking."], ['taff', 'Does it hurt him?']]),
  run('I.02', 'idle', 'Pryce–Reece', 'idle', [['pryce', "When you're ready, Corporal."], ['reece', 'Checking.']]),
  run('I.03', 'idle', 'Joe–Taff', 'idle', [['taff', "Joe. What's their word for shovel?"], ['joe', 'You will not need it. You will point.']]),
  run('I.04', 'idle', 'Pryce–Lofty', 'idle', [['lofty', 'Sarge, what do you teach when it rains?'], ['pryce', 'The same. Rivers, mostly.']]),
  run('I.05', 'idle', 'Joe–Lofty', 'idle', [['lofty', 'Your specs are steamed, Kent.'], ['joe', 'I see better like this. Less of you.']]),
  run('I.06', 'idle', 'Pryce–Taff', 'idle', [['taff', 'Sarge, am I doing all right?'], ['pryce', 'Ask me when we stop.']]),
  run('I.07', 'idle', 'Reece–Taff', 'idle', [['reece', "Taff. Your satchel's open."], ['taff', "Ta, Corp. You'd make somebody a good mam."]]),
  run('I.08', 'idle', 'Reece–Joe', 'idle', [['joe', 'You are counting something, Corporal.'], ['reece', 'Poles. Forty yards apart. Always.']]),
  run('I.09', 'idle', 'Pryce–Joe', 'idle', [['pryce', 'Kent. Drink some water.'], ['joe', 'I am not thirsty.'], ['pryce', "That wasn't a question."]]),
  run('I.10', 'idle', 'Lofty–Taff', 'idle', [['lofty', 'Give us a hymn, Rivets.'], ['taff', "Not for you. You'd join in."]]),
  run('I.11', 'idle', 'Reece–Joe', 'idle', [['joe', 'Corporal. My watch says we are standing.'], ['reece', 'Mine agrees.']]),
  run('I.12', 'idle', 'Joe–Taff', 'idle', [['taff', 'Joe, do they have chapels, over there?'], ['joe', 'Bigger. Colder. The same hymns, slower.']]),
];
