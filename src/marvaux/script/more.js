// MARVAUX HALT — script data, part 4: sandboxes 4 and 5 and branches C, D, E, with the fight talk (barks, lulls).
// GENERATED from docs/WW2_CAMPAIGN.md section 9 by a one-off script, then left as plain data: edit it like the others.
// Verbatim, with one correction: the document numbers the line after 5.09 as "7.10" (a slip); it is 5.10 here.
// Objective texts (m:) are the build's own wording.

export const S4 = [
  ["4.01", "pryce", "Two kilometres of this to the outer points. Keep off the ballast. It talks.", {"m": "West along the line. Keep off the ballast", "trigger": "enter"}],
  ["4.02", "reece", "Rust on both rails. Nothing has run on this for a week.", {"trigger": "examine railhead"}],
  ["4.03", "pryce", "Kept clear for the one that matters.", {"trigger": "after"}],
  ["4.04", "joe", "Chalk. Nine days old. \"Hold.\"", {"trigger": "examine wagon"}],
  ["4.05", "reece", "You read, I'll worry.", {"trigger": "after"}],
  ["4.06", "joe", "That is the arrangement.", {"trigger": "after"}],
  ["4.07", "reece", "Sergeant. The rail.", {"trigger": "rails tick"}],
  ["4.08", "pryce", "Ditch. Faces down.", {"trigger": "after"}],
  ["4.09", "caption", "An old six-coupled engine and tender, running tender-first for the coast. No headboard. Two men on the footplate who do not look round.", {"trigger": "engine passing"}],
  ["4.10", "caption", "No tail lamp. I look for one. You always look.", {"trigger": "engine gone"}],
  ["4.11", "caption", "At the crossing it whistles. Long, short, short, long, long. A cock-crow.", {"trigger": "whistle at the crossing"}],
  ["4.12", "lofty", "Cheerful beggar.", {"trigger": "after"}],
  ["4.13", "pryce", "That's the pilot, going down to fetch our train. So it's real, and it's on time.", {"m": "On along the line to the outer points", "trigger": "after"}],
  ["4.14", "taff", "You're lying on my shovel.", {"trigger": "in the ditch"}],
  ["4.15", "lofty", "Your shovel's lying under me. There's a difference in law.", {"trigger": "after"}],
  ["4.16", "pryce", "Down! Gun on the bank. Reece: north ditch to the culvert, and come up behind him. Tell Bell when.", {"m": "Gun on the bank: north ditch, the culvert, up behind him", "trigger": "machine gun opens"}],
  ["4.17", "lofty", "Talking to him. Go on, Corp, I'll not let him look up.", {"trigger": "Cover me"}],
  ["4.18", "pryce", "Gun's out. Up.", {"trigger": "gun silenced"}],
  ["4.19", "reece", "Two mugs, still warm. They sat here and watched that engine go by.", {"opt": true, "trigger": "examine gun pit"}],
  ["4.20", "taff", "Lofty. Open the letter.", {"trigger": "leg 4d begins; then W4d"}],
  ["4.21", "lofty", "After.", {"trigger": "after"}],
  ["4.22", "taff", "After what?", {"trigger": "after"}],
  ["4.23", "lofty", "After there's an after, Rivets.", {"trigger": "after"}],
];

export const SC = [
  ["C.01", "pryce", "That gun's taking aircraft out of the sky. Ten minutes. We stop it.", {"m": "The flak pit, along the south ditch: go, or leave it", "trigger": "at the south ditch"}],
  ["C.02", "pryce", "It can't point down at us. The men round it can. Move while it's firing. They're deaf and looking up.", {"m": "Silence the gun. Move while it fires", "trigger": "enter"}],
  ["C.03", "caption", "When it fires, the pit vanishes in its own smoke. We run in the noise and lie still in the quiet.", {"trigger": "first burst"}],
  ["C.04", "taff", "What did you tell them, Joe? Teach me that one.", {"trigger": "Joe shouts at the pit"}],
  ["C.05", "joe", "Later. Badly, probably.", {"trigger": "after"}],
  ["C.06", "taff", "One of their own shells in backwards. Stand off.", {"trigger": "pit clear"}],
  ["C.07", "caption", "The gun stops. The morning is suddenly very quiet, and very large.", {"trigger": "breech fires"}],
  ["C.08", "joe", "\"Seven hours: cease fire at aircraft. Depress. Lay on the railway at the outer points.\"", {"trigger": "examine tent pole"}],
  ["C.09", "pryce", "For whatever follows the train. Not now.", {"trigger": "after"}],
  ["C.10", "lofty", "It's from Ellen. It came in March. March is nine months and a bit.", {"trigger": "Lofty sits on the sandbags"}],
  ["C.11", "taff", "You're a dad, you daft lump.", {"trigger": "after"}],
  ["C.12", "lofty", "Not till I open it. Let me be a publican's son another hour.", {"trigger": "after"}],
  ["C.13", "joe", "The phrase, Morgan. Listen. (g.l.)", {"trigger": "leaving"}],
  ["C.14", "taff", "(g.l., badly)", {"trigger": "after"}],
  ["C.15", "joe", "Good. You have just told me to put my feet up.", {"trigger": "after"}],
];

export const S5 = [
  ["5.01", "reece", "Outer home at danger, the arm rusted to the post and the wire slack. For a troop train they'd have that working.", {"trigger": "examine outer home signal"}],
  ["5.02", "pryce", "Noted.", {"trigger": "after"}],
  ["5.03", "pryce", "This is it. The outer points. Morgan: she'll be climbing, down to a walk and a half. Lay it here.", {"m": "Lay the charge: hand Taff what he asks for, in order", "trigger": "at the points"}],
  ["5.04", "taff", "Hand me them as I ask, Corp. Two charges, snug to the rail.", {"trigger": "tap charges"}],
  ["5.05", "taff", "The switch, under the rail foot. First wheel over it.", {"trigger": "tap pressure switch"}],
  ["5.06", "taff", "Pull igniter, wired to the sleeper. So lifting it does it.", {"trigger": "tap pull igniter"}],
  ["5.07", "taff", "Ballast back, by hand, so it looks like yesterday.", {"trigger": "tap ballast"}],
  ["5.08", "reece", "Could you lift it?", {"trigger": "after"}],
  ["5.09", "taff", "Me, ten minutes, steady hands. Nobody else. You build it not to be undone.", {"trigger": "after"}],
  ["5.10", "pryce", "It's a good job, Morgan.", {"trigger": "after"}],
  ["5.11", "lofty", "He'll be unbearable now.", {"trigger": "after"}],
  ["5.12", "reece", "I passed a goods onto an occupied section once. Wrong lever. The driver saw the tail lamp and stopped a wagon short. Nobody ever said a word.", {"trigger": "resting under the tower"}],
  ["5.13", "lofty", "Best kind of telling-off.", {"trigger": "after"}],
  ["5.14", "reece", "Worst. I've looked for the tail lamp on every train since. That engine had none.", {"trigger": "after"}],
  ["5.15", "pryce", "Last time I had a doubt, I held the firing an hour. It cost me two of the second row. Tonight it goes in on time, Corporal, and I carry it.", {"trigger": "after"}],
  ["5.16", "reece", "Fair shares, then. You carry the order. I'll carry the doubt.", {"trigger": "after reply R14 and its answer"}],
  ["5.17", "pryce", "Now the halt. Fourteen hundred metres down the bank. We take it and sit on it, so nobody clears the wreck.", {"m": "Down the bank to the halt", "trigger": "the plan"}],
  ["5.18", "pryce", "A dozen, and their officer's in the signal box. Take the box and the rest will stop.", {"m": "The halt: take the signal box", "if": "metWidow", "trigger": "plan"}],
  ["5.19", "pryce", "More than us. Whoever gives the orders will be somewhere high. That's where we go.", {"m": "The halt: find who gives the orders, somewhere high", "if": "!metWidow", "trigger": "plan"}],
  ["5.20", "pryce", "North verge is mined. We go in by the coal stage.", {"m": "The halt: in by the coal stage. The north verge is mined", "if": "boyHeld", "trigger": "plan"}],
  ["5.21", "pryce", "North by the coal stage or south through the shed. Reece picks.", {"m": "The halt: north by the coal stage, or south through the shed", "if": "!boyHeld", "trigger": "plan"}],
  ["5.22", "caption", "From the coast, a long way off, a whistle. 06:20.", {"trigger": "whistle, very far, west"}],
];

export const SD = [
  ["D.01", "pryce", "Two, on the fence. They've seen us. Now!", {"trigger": "two men round the wagon"}],
  ["D.02", "taff", "I never got my rifle up.", {"trigger": "contact over"}],
  ["D.03", "lofty", "You never do. That's why they gave you a shovel.", {"trigger": "after"}],
  ["D.04", "caption", "A stove, a bench. A boy off the night watch, asleep in a greatcoat with his boots off. He slept through that. I lower my rifle.", {"trigger": "enter hut"}],
  ["D.05", "reece", "Five-ten, \"Military\", struck out nine days ago. Under it, in pencil: \"7.10, special. M.\"", {"trigger": "examine wall timetable"}],
  ["D.06", "pryce", "Then it runs. Under whatever name.", {"trigger": "after"}],
  ["D.07", "joe", "He says he was not asleep.", {"trigger": "Joe wakes him"}],
  ["D.08", "lofty", "Course he wasn't.", {"trigger": "after"}],
  ["D.09", "pryce", "Go gently with him, Kent. He'll hear home in you.", {"trigger": "after"}],
  ["D.10", "joe", "He says the north verge at the halt is mined. And they are to stop the seven-ten, and not fire on the wagons. He does not know why.", {"trigger": "tap rope: boyHeld"}],
  ["D.11", "pryce", "They've been told the line's cut. They want their men off alive.", {"if": "boyHeld", "trigger": "after"}],
  ["D.12", "taff", "I've left the stove door open for him. He'll not freeze.", {"if": "boyHeld", "trigger": "after"}],
  ["D.13", "caption", "Joe gives him his boots and points east. He does not put them on until he is past the wagons.", {"trigger": "tap door: boyFreed"}],
  ["D.14", "caption", "I take the bolt out of his rifle and put it in my pocket. He watches me do it.", {"trigger": "tap rifle: boyLeft"}],
  ["D.15", "joe", "He is from forty kilometres from my street. Five years ago I was his height, going the other way.", {"trigger": "outside"}],
  ["D.16", "lofty", "Glad you came our way, Kent.", {"trigger": "after"}],
];

export const SE = [
  ["E.01", "caption", "A walled yard by the road. Two lorries, engines warm, pointed at the halt. Seven men.", {"trigger": "enter"}],
  ["E.02", "pryce", "That's who comes when we start shooting at the halt. I'd sooner meet them here, on our terms.", {"m": "The farm: seven men and two lorries. Clear the yard", "trigger": "after"}],
  ["E.03", "pryce", "Two in the loft over the barn. Bell, hold the gate. Reece: the well, then get under them.", {"m": "The well, then get under the loft", "trigger": "first shot"}],
  ["E.04", "pryce", "Loft's quiet. The lorries.", {"trigger": "loft silenced"}],
  ["E.05", "joe", "Down, Morgan!", {"trigger": "Taff caught in the open"}],
  ["E.06", "taff", "I was down!", {"trigger": "after"}],
  ["E.07", "joe", "Further down.", {"trigger": "after"}],
  ["E.08", "lofty", "Two lorries, Sarge. We could drive to the halt.", {"trigger": "yard clear"}],
  ["E.09", "pryce", "Can you drive, Bell?", {"trigger": "after"}],
  ["E.10", "lofty", "No, Sarge.", {"trigger": "after"}],
  ["E.11", "pryce", "Then we'll walk. Morgan: distributor caps. Both.", {"trigger": "after"}],
  ["E.12", "reece", "Planks and rope ladders, cut to the height of a wagon floor. They meant to get onto something.", {"trigger": "examine lorry bed"}],
];

const run = (id, leg, pair, purpose, lines, o = {}) => ({ id, leg, pair, purpose, lines: lines.map(([speaker, text], i) => [`${id}.${i + 1}`, speaker, text]), ...o });

export const RUNS_LINE = [
  run("W4a", "4a", "Joe–Lofty", "\"over there\"; plants Joe's street", [["lofty", "Where'd you learn it, then? Their talk."], ["joe", "At school."], ["lofty", "Posh school."], ["joe", "An ordinary school. An ordinary street."], ["lofty", "Over there."], ["joe", "Yes. Over there."], ["lofty", "Right. What's the beer like?"], ["joe", "Better than yours. I am sorry."]], {"reply": "R08"}),
  run("W4b", "4b", "Reece–Joe", "the arrangement; story: a wagon left nine days", [["joe", "What do you worry about, when I read?"], ["reece", "What it's for."], ["joe", "And \"Hold\"?"], ["reece", "Somebody stopped a wagon and never came back."], ["joe", "Nine days."], ["reece", "A long time to leave a wagon."], ["joe", "You mind about wagons."], ["reece", "Somebody has to."]], {"reply": "R09"}),
  run("W4c", "4c", "Reece–Lofty", "the crow; Ellen gets a name (Joe–Lofty: he keeps the secret, exactly)", [["lofty", "Crows for his wife."], ["reece", "Passing the house. So she puts the kettle on."], ["lofty", "Ellen'd throw the kettle."], ["reece", "Ellen."], ["lofty", "Did I say Ellen?"], ["reece", "You said Ellen."], ["lofty", "Don't tell Rivets. He'll write to her."], ["joe", "Ellen. I have it written down."]], {"reply": "R11", "after": "W4c.7"}),
  run("W4d", "4d", "Pryce–Taff", "who taught him to check twice (Joe–Taff)", [["pryce", "Morgan. Your box."], ["taff", "Dry, Sarge. I checked."], ["pryce", "Check again at the points."], ["taff", "I check everything twice."], ["pryce", "Who taught you?"], ["taff", "Shot-firer. Dai Pugh. Nine fingers."], ["pryce", "Then he taught you well. Once."], ["joe", "Nine fingers. He kept count for you."]], {"opens": ["4.20", "4.21", "4.22", "4.23"]}),
  run("W5a", "5a", "Pryce–Joe", "why the drill", [["pryce", "Kent. Name and number."], ["joe", "Now?"], ["pryce", "You're tired. Now."], ["joe", "Kent, Joseph. Two-one-four, seven-seven-oh."], ["pryce", "Good."], ["joe", "You do this so I will not die, Sergeant."], ["pryce", "So you'll answer in your sleep."], ["joe", "It is the same thing."], ["pryce", "Yes."]], {"reply": "R26"}),
  run("W5b", "5b", "Lofty and everybody", "the invitation; Pryce does not answer (pays off at 7.35–7.38)", [["lofty", "You'll all come. After."], ["taff", "To the pub?"], ["lofty", "Mam'll feed you till you can't see."], ["taff", "I'm chapel."], ["lofty", "There's lemonade. Barely."], ["joe", "Am I invited?"], ["lofty", "You're carving, Kent. Thin. Mam's rules."], ["lofty", "Sarge?"], ["pryce", "Watch your front, Bell."]], {"reply": "R15"}),
];

export const RUNS_BRANCH = [
  run("WC-out", "C-out", "Lofty–Taff", "who stands behind whom", [["taff", "How many on a gun like that?"], ["lofty", "Enough."], ["taff", "Stay near me."], ["lofty", "You stay near me. I'm the big one."], ["taff", "You're the one they aim at."], ["lofty", "Then stay behind me. That's what I'm for."]], {}),
  run("WC-back", "C-back", "Joe–Lofty", "a sister", [["joe", "A daughter."], ["lofty", "Could be a son with neat handwriting."], ["joe", "You know."], ["lofty", "I know."], ["joe", "I have a sister. I do not know if I have a sister."], ["lofty", "We'll find out, Kent. Both of us. After."]], {}),
  run("WD-out", "D-out", "Reece–Taff", "the brew", [["taff", "Smoke from that pipe. Somebody's got a brew on."], ["reece", "Don't."], ["taff", "I only said."], ["reece", "Think it quietly."]], {}),
  run("WD-back-h", "D-back", "Joe–Taff", "the parcel", [["taff", "Did I tie him too tight?"], ["joe", "You tied him like a parcel."], ["taff", "My mam's parcels never came undone."], ["joe", "Then he is safe from everybody. Good."]], {"if": "boyHeld"}),
  run("WD-back-f", "D-back", "Pryce–Joe", "what Pryce would have done", [["pryce", "He'll be found by noon."], ["joe", "By then he is only a boy on a road."], ["pryce", "I'd have done the same, Kent."], ["pryce", "Don't tell the corporal."]], {"if": "boyFreed"}),
  run("WD-back-b", "D-back", "Reece–Lofty", "the bolt", [["lofty", "You took his bolt."], ["reece", "Now he's a boy with a stick."], ["lofty", "Kindest thing you've done all day."]], {"if": "boyLeft"}),
  run("WE-out", "E-out", "Pryce–Reece", "\"that's twice you've asked\"", [["reece", "Seven of them, Sergeant."], ["pryce", "Five of us and a wall."], ["reece", "You're sure?"], ["pryce", "No. That's twice today you've asked."], ["reece", "Fair shares."], ["pryce", "Stop saying that."], ["reece", "It's a good rule."]], {}),
  run("WE-back", "E-back", "Pryce–Lofty", "what Pryce can do", [["lofty", "I can pull a pint with either hand."], ["pryce", "Noted."], ["lofty", "You never say what you can do, Sarge."], ["pryce", "Long division. And capitals."], ["lofty", "Capital of here, then."], ["pryce", "Marvaux. Population twelve, and us."]], {}),
];

export const SECOND_MORE = [
  run("S4", "line", "Pryce–Reece", "second pass", [["pryce", "Forgotten something, Corporal?"], ["reece", "Looking twice."], ["pryce", "\"Could say more.\""]], {"sandbox": "line"}),
  run("S5", "points", "Lofty–Taff", "second pass", [["taff", "Don't walk on my ballast."], ["lofty", "It's the railway's ballast."], ["taff", "It's mine now. I made it look like yesterday."]], {"sandbox": "points"}),
];

export const LULLS = [
  run("L.C1", "lull", "Lofty–Taff", "lull", [["lofty", "Still with me, Rivets?"], ["taff", "Where else would I be?"]], {"fight": "flak"}),
  run("L.C2", "lull", "Reece–Joe", "lull", [["joe", "They are arguing in the pit."], ["reece", "About what?"], ["joe", "Whose fault we are."]], {"fight": "flak"}),
  run("L.C3", "lull", "Pryce–Reece", "lull", [["pryce", "Count your clips, Corporal."], ["reece", "Counted."]], {"fight": "flak"}),
  run("L.E1", "lull", "Lofty–Taff", "lull", [["taff", "Is that a manure heap?"], ["lofty", "Dig in, Rivets. Feel at home."]], {"fight": "farm"}),
  run("L.E2", "lull", "Pryce–Joe", "lull", [["pryce", "Kent, what are they shouting?"], ["joe", "For the lorry keys. Nobody has them."]], {"fight": "farm"}),
  run("L.E3", "lull", "Reece–Lofty", "lull", [["lofty", "Corp. Left of the well."], ["reece", "Seen. Thanks."]], {"fight": "farm"}),
];

/** Barks, by group. Chosen at random within a group, never the same twice running, at most one every 2.5 s. */
export const BARKS = {
  move: [
    ["K.01", "pryce", "Go, Reece. I have you."],
    ["K.02", "pryce", "Next cover. Don't stop in the open."],
    ["K.03", "lofty", "Moving, Corp. He's looking at me. They always look at me."],
    ["K.04", "taff", "With you, Corp!"],
    ["K.05", "joe", "Behind you. Go."],
  ],
  coverMe: [
    ["K.06", "lofty", "Talking to him now."],
    ["K.07", "lofty", "Heads down over there. That's it."],
    ["K.08", "lofty", "Go on, Corp. I'll keep him busy."],
    ["K.09", "lofty", "Changing. Twenty seconds. Don't be clever."],
    ["K.10", "lofty", "Back on. Miss me?"],
  ],
  pinned: [
    ["K.11", "pryce", "Stay down, Reece. Let it pass."],
    ["K.12", "pryce", "He's on you. Wait for Bell."],
    ["K.13", "taff", "Keep your head in, Corp!"],
    ["K.14", "lofty", "Stay small, Corp. Ask Rivets how."],
  ],
  reload: [
    ["K.15", "reece", "Loading."],
    ["K.16", "lofty", "Take your time. I'm not."],
    ["K.17", "taff", "I've clips, Corp, if you want them."],
  ],
  noShot: [
    ["K.18", "pryce", "Wrong side of it, Corporal. Shift."],
    ["K.19", "caption", "Nothing to hit from here but my own cover."],
  ],
  target: [
    ["K.20", "pryce", "Left of the shed. Kneeling."],
    ["K.21", "pryce", "Second hole along. He's coming up."],
    ["K.22", "pryce", "The gun. Always the gun first."],
    ["K.23", "joe", "By the lorry. Two."],
  ],
  hit: [
    ["K.24", "pryce", "He's down."],
    ["K.25", "lofty", "That's him sat down."],
    ["K.26", "taff", "Got him, Corp!"],
  ],
  manDown: [
    ["K.27", "pryce", "Bell's hit! Morgan, to him!"],
    ["K.28", "lofty", "I'm all right. I'm not, but I'm all right."],
    ["K.29", "joe", "I am down. I am not going anywhere. Do not hurry."],
    ["K.30", "taff", "Stay still, you great lump. It's a scratch with opinions."],
    ["K.31", "pryce", "I'm hit. Reece, it's yours till I'm up."],
    ["K.32", "lofty", "Rivets is down! Somebody get the boy!"],
  ],
  revived: [
    ["K.33", "lofty", "Up. Where's my gun? There's my gun."],
    ["K.34", "taff", "Ta, Corp. Don't tell Lofty I yelled."],
    ["K.35", "pryce", "Enough. Carry on."],
  ],
  digging: [
    ["K.36", "taff", "Digging. Keep them off me."],
    ["K.37", "taff", "Hole's in. Lofty, it's not deep enough for you. Nothing is."],
  ],
  clear: [
    ["K.38", "pryce", "Clear. Count off."],
    ["K.39", "pryce", "Five. Good."],
  ],
  train: [
    ["K.40", "pryce", "Gap's closing. Jump."],
    ["K.41", "pryce", "Flat! She's surging."],
    ["K.42", "lofty", "Don't look down, Rivets. Look at me. Worse view, safer."],
    ["K.43", "pryce", "Forward. The engine's the only thing that matters."],
    ["K.44", "caption", "Nine hundred. The cutting."],
    ["K.45", "caption", "Four hundred. The water tower."],
    ["K.46", "caption", "One hundred. The outer home, at danger. He goes by it without a glance."],
  ],
};

/** Bark variants: said instead of the bark when the tally holds. */
export const BARK_VARIANTS = [
  { id: "K.08v", bark: "K.08", if: "lofty >= 3", speaker: "lofty", text: "Go on, Dan. I'll keep him busy." },
  { id: "K.13v", bark: "K.13", if: "taff >= 3", speaker: "taff", text: "Head in, Dan!" },
  { id: "K.01v", bark: "K.01", if: "pryce >= 3", speaker: "pryce", text: "Go. I have you. I've had you all morning." },
];

export const VARIANTS_MORE = [
  { id: "V.01", if: "doubt >= 2", where: "before", line: "5.15", speaker: "pryce", text: "You've said it twice since the crossing. I heard you both times." },
  { id: "V.02", if: "doubt = 0", where: "before", line: "5.15", speaker: "pryce", text: "You've been quiet since that wagon, Corporal. I noticed." },
  { id: "V.03", if: "open >= 4", where: "before", line: "5.12", speaker: "lofty", text: "Go on, Corp. What is it with you and tail lamps?" },
];

const R = (id, where, asks, prompt, options, def, o = {}) => ({ id, where, asks, prompt, options, def, ...o });
const opt = (key, tag, text, speaker, answer, moves = {}, o = {}) => ({ key, tag, text, answer: { speaker, text: answer }, moves, ...o });

export const REPLIES_MORE = [
  R("R07", "the line; after 4.03 \"Kept clear for the one that matters.\"", "pryce", { ref: "4.03" }, [
    opt("a", "doubts aloud", "Or shut.", "pryce", "Or shut. Keep looking.", {"doubt": 1, "pryce": 1}),
    opt("b", "keeps it", "Could be.", "pryce", "Could be.", {}),
  ], { option: "b" }),
  R("R08", "leg 4a; after W4a.8", "lofty", { speaker: "lofty", text: "Corp. Did you know about Kent?" }, [
    opt("a", "for Joe", "I knew he could read.", "joe", "It is my best quality.", {"joe": 1}),
    opt("b", "straight", "It's why he's here.", "joe", "Yes. Exactly that.", {"joe": 1}),
    opt("c", "for Lofty", "No. Should I have?", "joe", "The sergeant did. That was enough.", {"lofty": 1}),
  ], { option: "b" }),
  R("R09", "leg 4b; after W4b.8 \"Somebody has to.\"", "joe", { speaker: "joe", text: "Who minded about you, Corporal?" }, [
    opt("a", "lets him in", "A driver. Once.", "joe", "You will tell me. Not now.", {"joe": 1, "open": 1}),
    opt("b", "dry", "The timetable.", "joe", "A jealous god.", {"joe": 1}),
    opt("c", "keeps it", "Nobody needed to.", "joe", "Nobody says that who believes it.", {}),
  ], { option: "b" }),
  R("R10", "the line; after 4.13 \"So it's real, and it's on time.\"", "pryce", { ref: "4.13" }, [
    opt("a", "doubts aloud", "Tender-first. No tail lamp. That's wrong.", "pryce", "Then find out how wrong, and tell me.", {"doubt": 1}),
    opt("b", "keeps it", "On time.", "pryce", "Up.", {}),
  ], { option: "b" }),
  R("R11", "leg 4c; after W4c.7", "lofty", { speaker: "lofty", text: "You got anyone, Corp?" }, [
    opt("a", "lets him in", "A cat. Called Distant.", "lofty", "A signal-box cat. Course you have.", {"lofty": 1, "open": 1}),
    opt("b", "dry", "A lever frame.", "lofty", "Cold in bed.", {"lofty": 1}),
    opt("c", "keeps it", "No.", "lofty", "Right. Sorry.", {}),
  ], { option: "b" }),
  R("R12", "UNDER PRESSURE; the picket's gun, player entering the north ditch", "taff", { speaker: "taff", text: "Corp! Do I come?" }, [
    opt("a", "trusts him", "On my heels!", "taff", "Coming!", {"taff": 1}, { effect: "Taff follows through the culvert" }),
    opt("b", "shields him", "Stay with Lofty!", "taff", "Staying!", {}, { effect: "Taff stays in the ditch" }),
  ], { option: "b" }, { pressure: true }),
  R("R13", "outer points; after 5.11 \"He'll be unbearable now.\"", "taff", { speaker: "taff", text: "Corp?" }, [
    opt("a", "warm", "Best I've seen laid.", "taff", "You've only seen the one. I'll take it.", {"taff": 1, "open": 1}),
    opt("b", "dry", "It'll do the job.", "taff", "High praise, from him.", {"taff": 1}),
  ], { silence: true, notice: "N.2" }),
  R("R14", "outer points; after 5.15 \"...and I carry it.\"", "pryce", { ref: "5.15" }, [
    opt("a", "pushes", "It's wrong, Sergeant. I can't say how.", "pryce", "Then it goes in, and you keep looking. That's an order and a favour.", {"doubt": 2}),
    opt("b", "backs him", "Your decision. I'm with it.", "pryce", "I know you are. It doesn't help. Thank you.", {"pryce": 1}),
  ], { silence: true, line: { speaker: "pryce", text: "Hm." } }),
  R("R15", "leg 5b; after W5b.9 \"Watch your front, Bell.\"", "lofty", { speaker: "lofty", text: "You'll come, Corp?" }, [
    opt("a", "warm", "I'll come.", "lofty", "Thin for you. You'd waste it.", {"lofty": 1, "open": 1}),
    opt("b", "dry", "If the trains run.", "lofty", "They'd better. You'll be working them.", {"lofty": 1}),
  ], { silence: true, notice: "N.1" }),
  R("R26", "leg 5a; after W5a.9 \"Yes.\"", "joe", { speaker: "joe", text: "Corporal. If I say the wrong name, you will correct me." }, [
    opt("a", "warm", "You won't.", "joe", "That is not an answer. Thank you.", {"joe": 1, "open": 1}),
    opt("b", "dry", "I'll kick your ankle.", "joe", "Agreed. The left one.", {"joe": 1}),
  ], { option: "b" }),
];
