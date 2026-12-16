// MARVAUX HALT — script data, part 3: the moments where Reece answers back, verbatim from docs/WW2_CAMPAIGN.md.
// These are replies, not dialogue trees: one choice at a time, never nested, and the game does not stop for them.
//
// A reply moment:
//   id        the document's id (R03 exists in three forms, a b c; only one is seen)
//   where     the document's placement note
//   asks      who Reece is answering (he answers back, or notices the silence)
//   prompt    { ref: 'line id' } when the prompt is a line already spoken, or { speaker, text } for a prompt of its own
//   pressure  true for the four under-pressure moments (shorter timeout, two options)
//   options   [{ key, tag, text, answer: { speaker, text }, moves: { tally: n } }]   tag is the attitude on the tap target
//   def       what happens if the player does not choose in time:
//               { option: 'b' }                         that option plays as if chosen
//               { silence: true, notice: 'N.1' }         Reece says nothing and the asker notices (N lines)
//               { silence: true, line: { speaker, text } }  silence, then a line of its own
//               { silence: true }                        silence and nothing said
import { REPLIES_MORE, VARIANTS_MORE } from './more.js';

const R = (id, where, asks, prompt, options, def, o = {}) => ({ id, where, asks, prompt, options, def, ...o });
const opt = (key, tag, text, speaker, answer, moves = {}) => ({ key, tag, text, answer: { speaker, text: answer }, moves });

export const REPLIES = [
  R('R01', 'aircraft; after 0.15', 'lofty', { ref: '0.15' }, [
    opt('a', 'dry', 'So are you. More of it.', 'lofty', "That's the spirit.", { lofty: 1 }),
    opt('b', 'straight', 'Check your own strap.', 'lofty', 'Yes, Corp.'),
  ], { silence: true, notice: 'N.1' }),
  R('R02', 'aircraft; Taff frozen in the door, 0.19', 'taff', { ref: '0.19' }, [
    // the button is the short form; what he says is the script's line 0.20
    { ...opt('a', 'warm', "It's there. Go and find it.", 'taff', 'Right. Finding it.', { taff: 1, open: 1 }), says: '0.20' },
    opt('b', 'straight', 'Nobody can. Go.', 'taff', 'Going. Going.', { taff: 1 }),
  ], { silence: true, then: '0.21' }),
  R('R03a', 'leg 2a; after W2a-L.5', 'lofty', { ref: 'W2a-L.5' }, [
    opt('a', 'dry', 'I expect to.', 'lofty', 'Good man.', { lofty: 1 }),
    opt('b', 'warm', "I'll hold you to it.", 'lofty', 'Sunday. Bring an appetite.', { lofty: 1, open: 1 }),
  ], { silence: true, notice: 'N.1' }),
  R('R03b', 'leg 2a; after W2a-T.5', 'taff', { ref: 'W2a-T.5' }, [
    opt('a', 'warm', 'You went. That counts.', 'taff', "It does, doesn't it.", { taff: 1, open: 1 }),
    opt('b', 'dry', 'First class post.', 'taff', 'Second. I hesitated.', { taff: 1 }),
  ], { silence: true, notice: 'N.2' }),
  R('R03c', 'leg 2a; after W2a-J.5', 'joe', { ref: 'W2a-J.5' }, [
    opt('a', 'dry', 'If you keep counting.', 'joe', 'I never stop. Ask my mother.', { joe: 1 }),
    opt('b', 'straight', 'Four metres was luck.', 'joe', 'I do not believe in it. But thank you.'),
  ], { silence: true, notice: 'N.3' }),
  R('R04', 'pasture; after 2.17', 'pryce', { ref: '2.17' }, [
    opt('a', 'straight', 'You came with them.', 'pryce', 'Somebody had to know the way.', { pryce: 1, open: 1 }),
    opt('b', 'dry', 'Did they pass?', 'pryce', 'Geography, yes. The rest is pending.', { pryce: 1 }),
  ], { silence: true }),
  R('R05', 'leg 3a; after W3a.8', 'taff', { speaker: 'taff', text: 'Did you know he was married, Corp?' }, [
    opt('a', 'sides with Lofty', 'His business.', 'lofty', 'Thank you, Corp.', { lofty: 1 }),
    opt('b', 'sides with Taff', 'He might have said.', 'taff', 'See? Even the corporal.', { taff: 1 }),
    opt('c', 'dry', 'I knew about the ham.', 'lofty', 'Everybody knows about the ham.', { open: 1 }),
  ], { option: 'c' }),
  R('R06', 'leg 3b; after W3b.7', 'pryce', { ref: 'W3b.7' }, [
    opt('a', 'lets him in', "I will. When I'm sure.", 'pryce', "Say it before. That's what a corporal's for.", { pryce: 1, doubt: 1 }),
    opt('b', 'dry', 'Marks out of ten?', 'pryce', "Seven. Don't spend it.", { pryce: 1 }),
  ], { silence: true, line: { speaker: 'pryce', text: 'As I said.' } }),
  R('R25', 'pasture; after 2.10', 'joe', { speaker: 'joe', text: 'You are looking at me also, Corporal.' }, [
    opt('a', 'dry', "I'm reading the sign.", 'joe', 'Then we both read. Good.', { joe: 1 }),
    opt('b', 'straight', 'You read fast. Useful.', 'joe', 'Useful. I will take useful.', { joe: 1, open: 1 }),
  ], { silence: true, notice: 'N.3' }),
  ...REPLIES_MORE,
];

/** When Reece says nothing, somebody notices. */
export const NOTICES = [
  ['N.1', 'lofty', 'He does that.'],
  ['N.2', 'taff', "That's a yes, from him."],
  ['N.3', 'joe', 'The corporal has answered. Quietly.'],
  ['N.4', 'pryce', 'Hm.'],
];

/**
 * Tally variants (V lines): a line that plays before, after or instead of another when a comparison on the six numbers
 * holds. None fall in sandboxes 2-3 or branches A-B; the first is V.01 at the outer points. The runner already looks here
 * before every line, so transcribing the rest of the table is all the later sandboxes need.
 *   { id, if: 'doubt >= 2', where: 'before' | 'after' | 'replaces', line: '5.15', speaker, text }
 */
export const VARIANTS = [...VARIANTS_MORE];

/** The numbers the replies move. */
export const TALLIES = ['pryce', 'lofty', 'joe', 'taff', 'doubt', 'open'];
