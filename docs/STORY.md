# Proof of Life

The story of the playable introduction. The text the game shows lives in `src/story/proof-of-life.js`; the script at the bottom of
this file is generated from it (see "Regenerating the script"). If you change a line, change it there.

## Premise

**Ines Vale** works the night desk at the city Records Office, in the department called Discrepancies. It is 4:40 in the morning
and it is raining. One slip has come down the pneumatic tube tonight: a **proof-of-life verification** for **Odile Brandt**, recorded
age 104.

Mrs. Brandt holds the ground lease on **Larkin Row**, all sixteen lots of it: the street the game takes place on. The lease runs
"for the life of the lessee". At 6:00 a.m. it renews for another year, provided an officer of Records certifies that she is alive.
If she is not, the land reverts to the city, and the city sold its reversion four years ago to **Kestrel** (the hologram board over
the street: KESTREL, A SAFER TOMORROW). The form has two boxes: VERIFIED LIVING, and DECEASED.

The request was filed, at the priority rate, by Kestrel's compliance officer, **Mr. Hale**. He is polite, patient and correct, and he
is sitting in the diner tonight.

So Ines has an hour and twenty minutes to find one old woman and look at her.

## The truth (nothing in the game may contradict this)

- Odile Brandt died thirty-one years ago, on the fourteenth of March, and is buried at St. Anne's.
- She founded the corner diner, **Brandt's**. She held the lease for twenty-nine years before she died (sixty on paper).
- The street has kept her alive on paper ever since. They pay her taxes from a jar by the diner's till marked GROUND RENT. They sign
  her name. They take turns sitting in her booth, drinking her coffee, wearing her slippers, sleeping in her bed in **room nine** of
  the Larkin Hotel. They agreed long ago on what to say about her, which is why they all say it in the same words:
  "She walks slow, but she walks."
- Every year an officer from Discrepancies has gone up to room nine, come down, and ticked VERIFIED LIVING. Thirty-one forms.
  The last eleven were signed by **Teodor Lund**, who trained Ines and whose desk she now has. The desk has always known.
  Odile's death card is missing from the drawers because somebody carried it out.
- Kestrel suspects. Hale cannot prove it, which is why he needs Records to say it.

## The two turns

1. **Room nine.** The room is immaculate and lived in, and wrong: two sizes of slipper, a month of heart pills with the seal
   unbroken (and many months behind it), thirty-one framed renewals where there should be sixty, birthday cards signed by lot
   number that say *thank you for staying*. In the bible in the nightstand drawer is an order of service for her funeral.
2. **The office.** The file holds thirty-one forms and a letter from Lund "to the desk". He does not tell her what to tick. He tells
   her to look out of the window before she decides. She looks: the diner is lit, someone is in the booth, Dov is wiping down the
   stall, and over all of it is the Kestrel board.

## The hook

It is 5:58. The form is on the desk and the stamp is in her hand. There are three knocks at the office door, not loud, and an old
woman's voice says: *"Miss Vale? I understand you have been asking after me."* Cut to the title. The chapter does not say who is at
the door and does not let the player choose a box.

## People

| Who | Where | What they are doing tonight |
| --- | --- | --- |
| Ines Vale | everywhere | Her job. Precise, dry, a little funny about paperwork. She believes a form is a sworn statement. |
| Dov | the noodle stall | Feeding the night shift. First to say the sentence. |
| The woman with the umbrella | the bus shelter | Waiting for a bus that is not due. Second to say it. |
| Pilar | behind the counter at Brandt's | "Grand-niece. Near enough." She pours two coffees and puts the second on the ring left by the first. |
| Mr. Hale | the far booth, facing the door | Kestrel compliance. Has had the plum pie four mornings running and has not seen Mrs. Brandt. |
| Mr. Abbas | the hotel desk | Night clerk. Hands the key over, to Records, every year. |
| Teodor Lund | a letter in the file | Signed eleven of the forms. Left Ines his plant and his stapler. |
| Odile Brandt | a voice at the door | — |

## Tone rules for anyone adding lines

- Restraint. Plain sentences, concrete nouns. No similes about rain, no pulp.
- Ines notices paperwork: counts, dates, handwriting, where a staple is. Her jokes are dry and about procedure.
- Every examinable thing gets one to three short lines in her voice and should either give a fact or tighten the lie.
- The street's lies are consistent and visible on a second reading. Nobody is a villain in manner, Hale least of all.
- Not a murder mystery: no body, no gun, no chase.

## Order of play (about fifteen minutes)

1. **The street, 4:40.** The opening lines give the job. Dov sends her to the diner. Optional: the Kestrel pillar, the public notice
   in the bus shelter, the woman with the umbrella, the empty patrol car, the freshly painted door of lot 7, Larkin Passage and its
   bins, the hotel door (she will not go up yet), the Records door (she cannot fill the form in from behind her desk).
2. **Brandt's, 4:52.** Seen from the street; she walks in and sits in Odile's booth by the window. Pilar. The jar, the pie card,
   the photographs, the jukebox. Then Hale, in the far booth.
3. **The Larkin Hotel, 5:16.** Mr. Abbas gives her the key. Room nine: everything, then the drawer.
4. **Back along the street, 5:38.** People answer differently now. The Records door opens.
5. **The office, 5:46.** The stairwell and its mailboxes; the tube, the plant, the name plate, the card cabinets; the file and
   Lund's letter; the window; the desk. The knock.

The gates are flags set by the beats: `booth` (sat in the booth) opens Hale; `hale` opens the hotel; `cards` and `receipts`
together open the drawer (`ajar`); `truth` (the funeral card) opens the Records door; `note` (Lund's letter) changes the window;
`looked` (the window) changes the desk.

## Regenerating the script

The section below was produced from the data with a short Node script (import `BEATS` and `SPEAKERS`, print each beat's `say`
actions under its id). It is a reading copy; the data is the source.

## The script

### The street, the passage and the diner

**open** (at the start, once)

- *clock: 4:40*
- INES: Twenty to five. One slip came down the tube tonight. One is plenty.
- INES: Proof-of-life verification. Brandt, Odile. Recorded age: one hundred and four.
- INES: She holds the ground lease on Larkin Row. That is this street, all sixteen lots of it.
- INES: The lease runs for the life of the lessee. At six it renews, if an officer of Records certifies she is alive.
- INES: Tonight the officer is me. Two boxes on the form. I only have to find one old woman and look at her.
- *objective: Find Odile Brandt · the form is due at 6:00*

**dov-after** (on examining `dov`, after `truth`)

- DOV: You find her?
- INES: I found her room.
- DOV: …
- DOV: Soup is on me tonight, Records. Whatever you write.

**dov-again** (on examining `dov`, after `metDov`)

- DOV: Diner on the corner. End of the street, where the passage starts. You cannot miss her name.

**dov** (on examining `dov`)

- DOV: Night desk. The usual?
- INES: Later. I am looking for Odile Brandt.
- DOV: Mrs. Brandt? She had her usual an hour ago. Sat right there.
- DOV: She walks slow, but she walks.
- INES: Where does she go after?
- DOV: The diner on the corner. Her name is on it. Then home. The hotel, room nine.
- INES: An hour ago. He did not look at the clock to say it.
- *clock: 4:46*
- *objective: Ask at Brandt’s, the diner on the corner*

**kestrel** (on examining `kestrel`)

- INES: KESTREL. A SAFER TOMORROW. The same words are forty feet tall on the tower across the road. Nobody here looks at either.
- INES: The city sold them its reversion on this block four years ago. If the lease ends, the ground is theirs by breakfast.
- INES: The paperwork is very clean. I know. I spent a weekend hoping it was not.

**notice** (on examining `notice`)

- INES: Public notice, posted thirty days. “Ground lease, Larkin Row, lots 1 to 16. Renewal subject to proof of life.”
- INES: Nobody has drawn a moustache on it. Nobody has drawn anything on it.
- INES: A notice people leave alone is a notice people have read.

**woman-after** (on examining `woman`, after `truth`)

- WOMAN WITH UMBRELLA: Did you see her, dear?
- INES: I saw where she lives.
- WOMAN WITH UMBRELLA: Then you saw how well she is looked after.

**woman** (on examining `woman`)

- INES: Excuse me. Do you know Mrs. Brandt?
- WOMAN WITH UMBRELLA: Odile? Everybody knows Odile. I saw her this week. She walks slow, but she walks.
- INES: Which day this week?
- WOMAN WITH UMBRELLA: Oh, one of the wet ones.
- INES: The same sentence from two mouths. I write that down. I do not yet know under what heading.

**cruiser** (on examining `cruiser`)

- INES: A patrol car. Lights going, nobody in it. One officer, over there, watching the diner.
- INES: Kestrel pays for the extra patrols on Larkin Row. It says so on the door, under the city crest, in the same paint.

**stoop** (on examining `stoop`)

- INES: Lot 7. The door was painted this autumn. So were the railings.
- INES: People do not paint what they expect to lose at six in the morning.

**passage** (on examining `passage`)

- INES: Larkin Passage. The market sets up here at seven. The awnings are already tied down for it.
- INES: They are planning on a seven o’clock. Noted.

**bins** (on examining `bins`)

- INES: Bins for sixteen lots, numbered by hand, in one hand.
- INES: A street that labels its bins keeps its books. I should like to see those books.

**hotel-done** (on examining `hotel`, after `truth`)

- INES: Mr. Abbas has put the key back on its hook. He did not ask what I thought of the room.

**hotel-go** (on examining `hotel`, after `booth` + `hale`)

- INES: Records Office. I need to see Mrs. Brandt. Room nine.
- MR. ABBAS: At this hour.
- INES: The form has an hour on it. It was not my choice.
- MR. ABBAS: Take the key. She will not hear a knock. Do not knock loud, please. The others are sleeping.
- INES: You hand out her key?
- MR. ABBAS: To Records. Every year.
- INES: Every year. He has had this conversation before. I have not.
- *clock: 5:16*
- *cut to: room9*

**hotel-hale** (on examining `hotel`, after `booth`)

- INES: The man in the far booth watched me the whole time I sat there.
- INES: I would rather know why before I go knocking on doors.

**hotel-early** (on examining `hotel`)

- INES: The Larkin Hotel. Residential rates, weekly. The file gives her address as room nine.
- INES: I would rather meet her over a coffee than knock on her door at five in the morning. Diner first.

**records-go** (on examining `records`, after `truth`)

- INES: One flight up. The files are older than I am and they have never once been wrong on purpose.
- *cut to: records*

**records-early** (on examining `records`)

- INES: RECORDS OFFICE, DISCREPANCIES. One flight up, above the laundry. My desk.
- INES: I cannot fill this form in from behind it. That is the whole point of the form.

**diner-in** (on walking in, once)

- PILAR: Morning, Records. Coffee?
- INES: How do you know I am Records?
- PILAR: The bag. And nobody else is awake on purpose.
- *clock: 4:52*

**booth-again** (on examining `booth`, after `booth`)

- INES: RESERVED, O. BRANDT. Two cups now. Mine is the one going cold.

**booth** (on examining `booth`)

- *she sits*
- INES: A card on the table, hand-lettered. RESERVED, O. BRANDT. The corner booth, with the whole street in the window.
- INES: One cup. Half drunk, and warm. Lipstick on the rim.
- INES: The crossword is finished, in ink. Three different hands. One of them crosses its sevens.
- PILAR: You just missed her.
- PILAR: Stay where you are, she likes company at her table. I will bring two.
- INES: Two?
- PILAR: One is hers. She will be back for it.
- INES: She sets the second cup down on the ring the first one left. Exactly on it. That takes practice.
- *clock: 5:01*
- *objective: Someone in the far booth is watching you*
- *she stands*

**pilar-after** (on examining `pilar`, after `truth`)

- PILAR: You went up to nine.
- INES: I did.
- PILAR: She would have liked you. She liked people who read things properly.

**pilar-heard** (on examining `pilar`, after `heardIt`)

- INES: You are family?
- PILAR: Grand-niece. Near enough.
- INES: Near enough is not a degree of kinship.
- PILAR: It is on this street.
- INES: When was she last in?
- PILAR: An hour ago. She walks slow, but she walks.
- INES: So I keep hearing. In those words.

**pilar** (on examining `pilar`)

- INES: You are family?
- PILAR: Grand-niece. Near enough.
- INES: Near enough is not a degree of kinship.
- PILAR: It is on this street.
- INES: When was she last in?
- PILAR: An hour ago. She walks slow, but she walks.
- INES: That is a tidy way to put it. It sounds like something that has been said before.

**jar** (on examining `jar`)

- INES: A jar by the till. The label says GROUND RENT. Coins, notes, one button.
- INES: The rent of a woman of a hundred and four is being collected in a pie shop. In small change. It is nearly full.

**pie** (on examining `pie`)

- INES: Pie of the day: Odile’s plum. The card is older than the case it stands in.
- INES: It has been the pie of the day for some time.

**photos** (on examining `photos`)

- INES: Opening day. The founder at the door, about forty, under the same sign. The year has been torn off the corner.
- INES: Then the staff, every year since. She is in all of them, at the back. The same dress. The same angle of the head.
- INES: People do have a best side.

**jukebox** (on examining `jukebox`)

- INES: Three songs for a coin. Every title card is typed, except one in pencil.
- INES: “Odile’s. Do not remove.”

**hale-after** (on examining `hale`, after `truth`)

- MR. HALE: Miss Vale. You have the look of someone who has seen a room.
- INES: You will have my form at six, Mr. Hale. Like everyone else.
- MR. HALE: That is all I have ever asked for.

**hale-again** (on examining `hale`, after `hale`)

- MR. HALE: Room nine, at the Larkin. I am told she is always just out.

**hale-early** (on examining `hale`, before `booth`)

- MR. HALE: Good morning. Do try the corner booth. I understand it is the one with the history.

**hale** (on examining `hale`)

- MR. HALE: Miss Vale. Hale, Kestrel compliance. I filed the request you are carrying.
- INES: Then you know I cannot discuss it.
- MR. HALE: I would never ask. I only want it done properly. Whichever box.
- MR. HALE: I have sat here four mornings. I have had the plum pie four times. I have not seen Mrs. Brandt.
- INES: She was here an hour ago.
- MR. HALE: So everyone tells me. In those words.
- MR. HALE: You are the one person on this street who is paid to look. I am glad it is you.
- INES: He is polite. He is right about the words. I dislike both.
- *clock: 5:09*
- *objective: The Larkin Hotel, room nine*

### Room nine

**room-in** (on walking in, once)

- INES: Mrs. Brandt? Records Office.
- *a pause*
- INES: Nobody. The bed is made. The sign outside does what it likes with the walls.
- *objective: Room nine · look around*

**slippers** (on examining `slippers`)

- INES: Slippers by the bed, side by side.
- INES: One is a five. One is a seven. Both are worn.

**kettle** (on examining `kettle`)

- INES: The kettle is warm. One cup, rinsed, upside down on a cloth.
- INES: Someone was here tonight. Someone tidy.

**radio** (on examining `radio`)

- INES: A radio, tuned to the shipping forecast. The dial is taped in place.
- INES: The tape has gone yellow.

**pills** (on examining `pills`)

- INES: Heart pills. A month’s supply, dated this month. The seal is not broken.
- INES: Nor on the bottle behind it. There are a great many bottles behind it.

**wardrobe** (on examining `wardrobe`)

- INES: Six dresses, pressed. One of them is the dress in the diner’s photographs.
- INES: The mothballs are fresh.

**cards** (on examining `cards`)

- INES: Birthday cards. A hundred and four, last spring. “Many happy returns.”
- INES: “Thank you for staying.” “Thank you for staying.” “Stay as long as you like.”
- INES: Lot 3. Lot 7. Lot 12. The whole street signs, and signs by lot.

**receipts** (on examining `receipts`)

- INES: Lease renewals, framed, one a year. Each one stamped by my office: VERIFIED LIVING.
- INES: I count thirty-one frames. The file says she has held the lease for sixty years.
- INES: So for twenty-nine years nobody framed them. Then somebody started.
- INES: There is a nail in the wall already, for this year’s.

**window9** (on examining `window9`)

- INES: HOTEL, from the inside, backwards. It buzzes, and it drops out, and it comes back.
- INES: You would think she would have asked them to fix that, in sixty years.

**ajar** (by itself, after `cards` + `receipts`, once)

- INES: Thirty-one frames. Thirty-one years of cards, I expect, if I looked.
- INES: The drawer of the nightstand is not quite shut.

**drawer-again** (on examining `drawer`, after `truth`)

- INES: I have put the card back where it was, at the same page. It seemed the thing to do.

**drawer** (on examining `drawer`)

- INES: A bible. Something is marking a page.
- INES: An order of service. “Odile Marie Brandt. In loving memory.” St. Anne’s, the fourteenth of March.
- INES: Thirty-one years ago.
- *a pause*
- INES: She died, and the street did not mention it.
- INES: They pay her taxes. They sign her name. They take turns with her coffee, and her slippers, and her bed.
- INES: And every year someone from my office comes up here, and goes back down, and ticks a box.
- INES: The day anyone ticks the other one, sixteen lots belong to Kestrel by breakfast.
- INES: That is not my concern. My concern is which box is true.
- INES: I want to see the file.
- *clock: 5:38*
- *objective: Back to the office · the door beside the laundry*

**leave9** (on examining `leave9`, after `truth`)

- *cut to: street*

**leave9-early** (on examining `leave9`)

- INES: I came to see a woman of a hundred and four. So far I have seen her furniture.
- INES: A room this tidy is hiding its one untidy thing. I am not done.

### The stairs and the office

**mail** (on examining `mail`)

- INES: RECORDS, DISCREPANCIES, first floor. Somebody has added “if any” in biro.
- INES: It was there before I came. I think I know the handwriting now.

**leaveRec** (on examining `leaveRec`, after `note`)

- INES: It is nearly six. Whatever I do, I do it upstairs.

**leaveRec-free** (on examining `leaveRec`)

- *cut to: street*

**office-in** (on walking in, once)

- INES: The night desk. One lamp, one tube, eleven thousand drawers.
- *objective: Pull the Brandt file*
- *clock: 5:46*

**tube** (on examining `tube`)

- INES: The tube. One canister tonight, with Kestrel’s seal on the slip.
- INES: They paid the priority rate. For a form that has gone through at the ordinary rate for sixty years.

**plant** (on examining `plant`)

- INES: Teodor’s plant. He left it to me with the stapler.
- INES: It is doing better under me. I have not told him.

**plate** (on examining `plate`)

- INES: T. LUND. I never took the plate off the desk. Eleven years he sat here.
- INES: He taught me to count the staples. He taught me that a form is a sworn statement.

**cabinets** (on examining `cabinets`)

- INES: Births, deaths, and the drawers in between. BRA to BRE.
- INES: Her birth card is here. Her death card is not.
- INES: Cards do not walk. Somebody carried it.

**file-again** (on examining `file`, after `note`)

- INES: Thirty-one forms and one letter. I have read them. They have not changed.

**file** (on examining `file`)

- INES: Brandt, Odile. Proof of life, annual.
- INES: Thirty-one forms. VERIFIED LIVING, every one, signed by the discrepancies officer of the day.
- INES: Okafor, for nine years. Brill, for eleven. Then eleven more, in a hand I would know anywhere: T. Lund.
- INES: There is an envelope stapled inside the cover. One staple, dead centre. “To the desk.”
- T. LUND, TO THE DESK: You will have been to room nine by now. I went, my first year. So did Brill.
- T. LUND, TO THE DESK: She was real, and she was kind, and she is buried at St. Anne’s. All of that is on record, somewhere you will not find it.
- T. LUND, TO THE DESK: I will not tell you what to tick. I ticked what I ticked, eleven times, and I slept.
- T. LUND, TO THE DESK: Before you decide, look out of the window. T.L.
- *clock: 5:54*
- *objective: Look out of the window*

**window-after** (on examining `window`, after `looked`)

- INES: Sixteen lots. One sign. It is all still there.

**window-look** (on examining `window`, after `note`)

- INES: The diner’s lights are on. Someone is sitting in her booth, with her cup.
- INES: At this distance it could be anyone. It is meant to be able to be anyone.
- INES: Dov is wiping down the stall. The hotel sign is still dropping its letters. Sixteen lots, with the paint fresh.
- INES: And over all of it, very large: A SAFER TOMORROW.
- *clock: 5:57*
- *objective: The form is on the desk*

**window** (on examining `window`)

- INES: From here you can see the diner, and above it the Kestrel sign.
- INES: Teodor said the view was the only perk of the night desk. He said it as if it were a joke.

**desk-end** (on examining `desk`, after `looked`, once)

- *clock: 5:58*
- INES: The form. Two boxes. VERIFIED LIVING. DECEASED.
- INES: My stamp is in my hand. It is two minutes to six.
- INES: A form is a sworn statement.
- *a pause*
- AT THE DOOR: (Three knocks. Not loud.)
- AT THE DOOR: Miss Vale? I understand you have been asking after me.
- *a pause*
- *title card: Proof of Life*

**desk** (on examining `desk`)

- INES: The form. Two boxes, and a line for my name.
- INES: It can sit there until I know which box is true.

---

176 lines of dialogue in 61 beats; 36 things to examine.
