// MARVAUX HALT: how the script (doc.js, generated from docs/WW2_CAMPAIGN.md) is wired to the map. Hand-written.
//
// The map (level/*.js, scenes/*.js, regroup.js, fights.js) was built against the first script and names its moments by
// that script's line ids: { say: ['3.12', '3.13'] } at the gates. The rewrite renumbered every line, and the map is not
// this file's to change, so the map's ids are read here as CUES: the exact list a moment asks for, mapped to the lines of
// the rewrite that belong to that moment. talk.beat() looks a list up here first; a list that is not a cue is taken as
// the rewrite's own ids (the halt and the signal box are built against the rewrite and need no cue).
//   key      the ids the map names, joined with commas; 'sandbox|ids' when one list means different things in two places
//   value    the rewrite's line ids, in order; { m: 'text' } sets the objective there without a line; '@clear' is the next
//            unsaid line of that bark group (its [F] fallback when the pool is empty)
// When the map is moved onto the rewrite's ids, delete the cue it no longer uses: check.mjs lists cues nothing names.

export const CUES = {
  // ---- 0. the aircraft (scenes/aircraft.js) ----
  '0.01': ['0.01'],
  '0.02,0.03,0.04,0.05': ['0.02', '0.03', '0.04'],
  // examine Joe; Lofty; the jump lamp; the long container (Taff's: he introduces himself and his charges)
  '0.06,0.07,0.08': ['0.08', '0.09', '0.10'],
  '0.09': ['0.05'],
  '0.10': ['0.12'],
  '0.11': ['0.06', '0.13'],
  '0.12': ['0.14'],
  '0.13': ['0.15'],
  '0.14,0.15': ['0.16', '0.17'],
  '0.16,0.17,0.18': ['0.18', '0.19'],
  '0.19': ['0.20'],
  // ---- 1. the descent (scenes/descent.js), and the three landings (regroup.js) ----
  '1.01': ['1.01'],
  '1.02': ['1.02'],
  '1.03': [],
  '1.04': ['1.03'],
  '1.05': ['1.04'],
  '1.06': ['1.05'],
  // ---- 2. the pasture (regroup.js, level/pasture.js) ----
  '2.01': ['2.01'],
  '2.02': ['2.02'],
  // Lofty after a hard landing: the rewrite has one greeting for him
  '2.03': ['2.02'],
  '2.04': ['2.03'],
  '2.07': ['2.04'],
  '2.05,2.06': [],
  '2.13': ['2.05'],
  '2.14': ['2.06'],
  '2.08,2.09,2.10': ['2.07', '2.08', '2.09'],
  '2.16,2.17': ['2.13', '2.14'],
  '2.15,2.15a,2.15b': ['2.10', '2.11', '2.12'],
  '2.18': [{ m: 'Take the lane to the crossing, then west along the line' }],
  // ---- 3. the lane and the crossing (level/lane.js, fights.js crossing) ----
  '3.01': ['3.01'],
  '3.05': ['3.02', '3.03'],
  '3.06': ['3.04'],
  // the first shot, and Joe's mid-fight line with it (the crossing has no mid-fight moment of its own)
  '3.07': ['3.05', '3.07'],
  '3.08': ['3.06'],
  '3.09,3.10,3.11': ['3.08', '3.09'],
  // the gates; the smoke from the cottage comes here, on the way past it, if he has not been in
  '3.12,3.13': ['3.10', '3.11', '3.12', '3.14'],
  '3.14': ['3.13'],
  '3.15': ['3.15'],
  // the count-off after a fight: the crossing has its own (3.08); the others take the next Clear bark
  'lane|K.38,K.39': [],
  'K.38,K.39': ['@clear'],
  // ---- branch A, the orchard ----
  'A.01': [],
  'A.02,A.03,A.04,A.05': ['A.01', 'A.02', 'A.03', 'A.04', 'A.05'],
  'A.06,A.07,A.08': ['A.06', 'A.07'],
  'A.09,A.10': ['A.08', 'A.09'],
  // ---- branch B, the keeper's cottage ----
  'B.01': ['B.01'],
  'B.02,B.03,B.04,B.05': ['B.03', 'B.04', 'B.05', 'B.06', 'B.07'],
  'B.06,B.07,B.08,B.09,B.10': ['B.08', 'B.09', 'B.10'],
  'B.11,B.12': ['B.11', 'B.12'],
  'B.13,B.14,B.15,B.16,B.17': ['B.13', 'B.14', 'B.15'],
  'B.18,B.19': ['B.16'],
  // ---- 4. the line (level/line.js, fights.js picket) ----
  '4.01': ['4.01'],
  '4.02,4.03': ['4.02', '4.03'],
  '4.04,4.05,4.06': ['4.04', '4.05', '4.06'],
  '4.07,4.08': ['4.07', '4.08'],
  '4.09': ['4.09'],
  '4.10': [],
  '4.11,4.12,4.13': ['4.10', '4.11', '4.12'],
  '4.14,4.15': [],
  '4.16': ['4.13'],
  // Cover me at the picket; the culvert caption with it (the map has no moment for the culvert)
  '4.17': ['4.14', '4.15'],
  '4.18': ['4.16'],
  '4.19': ['4.17', '4.18', '4.19'],
  'C.01': [{ m: 'The flak pit, along the south ditch: go, or leave it' }],
  // ---- branch C, the flak pit ----
  'C.02': [{ m: 'Silence the gun. Move while it fires' }],
  // the first burst: Pryce's order and the caption (the walk out has said why)
  'C.03': ['C.01', 'C.02'],
  'C.04,C.05': ['C.03', 'C.04'],
  'C.06,C.07': ['C.05', 'C.06'],
  'C.08,C.09': ['C.07', 'C.08', 'C.09'],
  'C.10,C.11,C.12': ['C.10'],
  'C.13,C.14,C.15': [],
  // ---- 5. the outer points (level/points.js) ----
  '5.01,5.02': ['5.02', '5.03'],
  // arriving at the points: Pryce names the place (5.01, "enter" in the script) and gives Taff the job
  '5.03': ['5.01', '5.04'],
  '5.04': ['5.05'],
  '5.05': ['5.06'],
  '5.06': ['5.07'],
  '5.07,5.08,5.09,5.10,5.11': ['5.08', '5.09', '5.10', '5.11'],
  '5.12,5.13,5.14,5.15': ['5.12', '5.13', '5.14', '5.15', '5.16', '5.17'],
  '5.16,5.17,5.18,5.19,5.20,5.21': ['5.18', '5.19', '5.20', '5.21', '5.22', '5.23'],
  '5.22': ['5.24'],
  // ---- branch D, the hut (level/hut.js, fights.js hut) ----
  'D.01': ['D.01'],
  'D.02,D.03': ['D.02'],
  'D.04': ['D.03'],
  'D.07,D.08,D.09': ['D.07'],
  'D.05,D.06': ['D.04', 'D.05', 'D.06'],
  'D.10,D.11,D.12': ['D.08', 'D.09', 'D.10'],
  'D.13': ['D.11'],
  'D.14': ['D.12'],
  'D.15,D.16': [],
  // ---- branch E, the farm (level/farm.js, fights.js farm) ----
  'E.01,E.02': [{ m: 'The farm: seven men and two lorries. Clear the yard' }],
  // the first shot: what he sees, the order, and Joe hearing what they shout (the yard has no moment for it)
  'E.03': ['E.01', 'E.02', 'E.03'],
  'E.04': ['E.04'],
  'E.05,E.06,E.07': [],
  'E.08,E.09,E.10,E.11': ['E.05'],
  'E.12': ['E.06', 'E.07', 'E.08'],
};

/**
 * Objectives. The document marks no line [M] and words no objective, so the objective each moment sets is this build's
 * own wording, kept from the first script's mission lines and hung on the rewrite's line for the same moment. A line
 * here writes its objective when it is shown. (Other objectives are set by the map itself: { objective } actions.)
 */
export const OBJECTIVES = {
  '0.19': 'Cut the line at the outer points before the 07:10. Then take the halt.',
  '2.01': 'Find the others',
  '2.05': "Cut Taff's container down from the willow",
  '2.12': 'Daylight now. Move like it',
  '3.01': 'Down the lane to the level crossing. Quietly',
  '3.04': 'Two sentries at the crossing. Bank to the trough, on the word',
  '3.15': 'West along the line to the outer points',
  'B.01': 'The cottage: cut the telephone wire, go in, or walk past',
  '4.01': 'West along the line. Keep off the ballast',
  '4.11': 'On along the line to the outer points',
  '4.13': 'Gun on the bank: north ditch, the culvert, up behind him',
  '5.04': 'Lay the charge: hand Taff what he asks for, in order',
  '5.19': 'Down the bank to the halt',
  '5.20': 'The halt: take the signal box',
  '5.21': 'The halt: find who gives the orders, somewhere high',
  '5.22': 'The halt: in by the coal stage. The north verge is mined',
  '5.23': 'The halt: north by the coal stage, or south through the shed',
  'E.02': 'The well, then get under the loft',
};

/**
 * One-shot queues: idle (standing twelve seconds) and second pass (walking off the route), per sandbox, in the
 * document's order. A line is gated so it is never said before what it refers to, or after its moment has passed:
 *   after: a line that must have been said first (the queue waits for it: it is in order)
 *   when:  a condition on the state; a line whose condition fails is passed over
 */
export const GATES = {
  '2.i1': { when: '!regrouped' },
  '2.i2': { when: '!regrouped' },
  '2.i3': { after: '2.12' },
  '3.i1': { when: '!crossingClear' },
  '3.i2': { after: 'W3a.4' },
  '3.i3': { after: 'W3b.2' },
  'S3.2': { after: '3.02' },
  'A.i1': { after: 'A.01' },
  'B.i1': { after: 'B.03' },
  '4.i2': { after: '4.05' },
  '4.i4': { after: 'W4c.4' },
  // "The points are west": not while he is going the other way into the flak pit's branch
  'S4.1': { when: '!picketClear || flakSilent' },
  'S4.2': { after: '4.02' },
  'C.i1': { when: '!flakSilent' },
  '5.i1': { after: '5.24' },
  '5.i2': { after: '5.08' },
  '5.i3': { after: '5.02' },
  '5.i4': { after: '5.19' },
  'S5.1': { after: '5.08' },
  'D.i1': { when: 'inHut && !hutDone' },
  'E.i1': { when: '!farmTaken' },
  '6.i1': { when: '!haltContact' },
  '6.i2': { when: '!haltContact' },
};

/**
 * In-a-lull exchanges, by the ids fights.js names them by (a list of ids), or by fight (fights.js `lulls: 'halt'`).
 * Each is said once. L.C3 and L.E3 are named by fights.js and are empty: the rewrite has two exchanges at each.
 */
export const LULL_RUNS = [
  { id: 'L.P1', fight: 'picket', lines: ['4.L1', '4.L2'] },
  { id: 'L.C1', fight: 'flak', lines: ['C.L1', 'C.L2'] },
  { id: 'L.C2', fight: 'flak', lines: ['C.L3', 'C.L4', 'C.L5'] },
  { id: 'L.C3', fight: 'flak', lines: [] },
  { id: 'L.E1', fight: 'farm', lines: ['E.L1', 'E.L2'] },
  { id: 'L.E2', fight: 'farm', lines: ['E.L3', 'E.L4'] },
  { id: 'L.E3', fight: 'farm', lines: [] },
  { id: 'L.H1', fight: 'halt', lines: ['6.L1', '6.L2'] },
  { id: 'L.H2', fight: 'halt', lines: ['6.L3', '6.L4'] },
  { id: 'L.H3', fight: 'halt', lines: ['6.L5', '6.L6'], reply: 'R17' },
];

/**
 * Where a run's walk is stopped short of its leg's end by a set piece on the leg (metres along it). The run closes its
 * spacing to fit before the stop (never under 5.5 m, the 2.2 s gap at walking pace) and what still does not fit lands at
 * the stop, as the document's lever has it, instead of being cut by the fight.
 *   W4c     the picket's gun opens 40.5 m into the 48 m leg 4c (level/line.js trigger `picket`)
 * Not WD-out: the hut's contact is 7.5 m into the 26 m leg D-out (level/hut.js trigger `contact`), too soon for four
 * lines; the relief come round the wagon and cut the run, which the document allows ("a run cut by a fight never resumes").
 */
export const RUN_STOPS = {
  W4c: 39,
};

/**
 * When a run may start on its leg, where the leg's start is also the way into a branch, or a set-up comes first:
 *   from   not before he is this far along the leg (a step onto the leg on the way into a branch is not the walk)
 *   after  the set-up's last line (the rust looked at before the squad argues about it) ...
 *   or     ... or this far along the leg without stopping for the set-up: then it starts anyway
 */
export const RUN_AFTER = {
  W3b: { from: 2.5 },
  W3c: { after: '3.12', from: 2.5, or: 6 },
  W4a: { after: '4.03', or: 8 },
  W4b: { after: '4.06', or: 6 },
};

/**
 * Lines in the data that nothing in the map says yet, and why. check.mjs lists any line that is neither cued nor here.
 */
export const UNWIRED = {
  '0.07': 'examine Taff a second time: the aircraft has no Taff hotspot (0.06 is said with the container)',
  '0.11': 'examine Pryce: the aircraft has no Pryce hotspot',
  'B.02': 'cutting the wire: the pole hotspot\'s second use (level/cottage.js `again`) says nothing',
  '4.L1': 'the picket has no lulls in fights.js (lulls: []); L.P1 is ready for it',
  '4.L2': 'as 4.L1',
};
