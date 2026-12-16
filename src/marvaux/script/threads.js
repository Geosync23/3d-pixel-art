// MARVAUX HALT — script data, part 5: THREADS. The continuing conversations.
//
// A thread is one story the men keep coming back to (the letter in Lofty's smock, Joe's street, the sergeant's red ink),
// written as ONE ordered list of beats for the whole level. No leg owns a topic: a run names the thread or threads it
// draws from and takes the NEXT beats that have not been said, so the conversation goes on from where it stopped,
// whichever legs and branches the player walked in between, and nothing is ever said twice.
//
//   export const THREADS = {
//     letter: [
//       ['T.letter.01', 'lofty', "…"],
//       ['T.letter.02', 'taff', "…", { with: 1 }],         // with: n  keeps this line with the n lines after it
//       ['T.letter.03', 'lofty', "…"],
//       ['T.letter.04', 'taff', "…", { if: 'flakSilent' }], // if: a condition on the state (flags and the six numbers)
//     ],
//   };
//
// and in runs.js a run that draws from threads instead of owning lines:
//
//   run('W4a', '4a', 'Joe–Lofty', 'over there', [], { threads: ['joe', 'letter'], take: { joe: 5, letter: 3 }, reply: 'R08' })
//   { take: 6 } takes six in all, thread by thread in the order given.
//
// One-shot idle lines keyed to place and stage go in IDLES (runs.js) with { sandbox: 'line' | [..], if: 'cond' }.
// Every line shown carries its thread into the transcript: window.__marvaux.transcript({ thread: 'letter' }) reads one
// thread straight through. Until the rewrite lands the fixed runs are tagged with their pair ('Lofty–Taff'), so
// transcript({ thread: 'Lofty–Taff' }) already shows what one pair has said to each other in order.
//
// EMPTY until the rewritten docs/WW2_CAMPAIGN.md is transcribed.
export const THREADS = {};
