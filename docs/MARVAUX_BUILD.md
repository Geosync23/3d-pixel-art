# Marvaux Halt: build notes

The WWII test level from `docs/WW2_CAMPAIGN.md`, built in phases. This file says what exists, how it is put together, and how
the next phases plug in. The script and design live in the campaign document; this file never repeats them.

## Phase 2b (built): aircraft to the outer points, with the fights

Everything before the halt: **sandbox 0 (the aircraft)**, **1 (the descent)**, **2 (the pasture, regroup and sunrise)**,
**3 (the lane and the crossing)**, **4 (the line)**, **5 (the outer points)** and all five branches: **A (orchard)**,
**B (cottage)**, **C (flak pit)**, **D (hut)**, **E (farm)**. The five fights before the halt (crossing, picket, flak pit,
hut, farm) run on the combat module (`src/proto/combat`, `docs/COMBAT_MODULE.md`). The halt, the signal box, the train
and the stand are not built. The locomotive that passes in sandbox 4 is a placeholder (three boxes).

```bash
npx vite build -c vite.marvaux.config.js     # -> build/marvaux/index.html, one self-contained file, no network
node src/marvaux/script/check.mjs            # script and map agree? line counts, leg lengths against the table
node tools/shot-marvaux.js [outDir] [wide|phone]   # drives the whole stretch headlessly and checks the transcript
```

Open `build/marvaux/index.html`. Address options, joined with hyphens: `#new` starts again, `#480` (230, 360, 480, 640) sets
the resolution, `#placeholder` plays every fight as its marked placeholder (lines and flags, no shooting) so the level can
be walked through. Buttons: Turn ◀, Turn ▶, Resolution, Start again, plus whatever the moment needs (Jump, Cut away, Click).

### What you do in it

- Aircraft, descent, pasture, lane, orchard, cottage: as in phase 2a (red light to green, steer, regroup by clicker while
  the sun comes up, the lane to the crossing, the boy's lamp, Madame Aubert and the telephone wire).
- The crossing: the tutorial contact. Tap ground or cover to move, tap a man to fire at him, hold to fire that way.
- The line: read the rail; the wagon chalked "Hold"; the rails tick and the pilot engine passes; the picket's gun on the
  bank (north ditch, culvert, behind him); the south ditch leads to the flak pit; on to the outer points.
- Flak pit: up the rise from the ditch by the craters; the gun; the tent pole; Lofty's letter.
- Outer points: the signal; hand Taff the charges, the switch, the igniter and then the ballast, in that order; rest under
  the water tower for Reece's tail lamp and the plan; a path north to the hut, the road south to the farm; then down the
  bank, where this build stops with a summary.
- Hut: two men round the wagon; inside, the timetable and the boy: the rope, the door or his rifle.
- Farm: the walled yard, two lorries, seven men; the lorry bed afterwards.

### Files

```
marvaux.html                 page shell and all CSS (bubbles, reply targets, objective, caption strip)
vite.marvaux.config.js       build config
src/marvaux/
  main.js                    entry: app, lights, camera, input, buttons, sound, the debug handle window.__marvaux
  state.js                   flags, the six numbers, replies, what has happened, who has joined, the drop and landing; save
  events.js                  the emitter sound and anything else listens to (list below)
  squad.js                   the five men (armed), night and day tints, how four follow the fifth; armed enemy figures
  talk.js                    THE TALK RUNNER: one speech channel, beats, replies, walk-and-talk, filler, idle
  ui.js                      bubbles with the speaker's name, caption strip, objective, toasts, floats, replies, the fade
  world.js                   one sandbox live: loading and teardown, legs, triggers, hotspots, the action lists
  ground.js                  adapter over src/proto/landscape.js and daylight.js (the only file that draws ground)
  props.js, props-rail.js    props by kind: container, gates, cottage ... wagon, culvert, gun nest, engine (placeholder),
                             points, signal, water tower, coal stage, hut cutaway, flak gun, trailer, tent, searchlight,
                             farmhouse, barn, lorry, manure heap
  regroup.js                 the pasture's mechanic: chute, clicker, answers, sight radius, finding, the clock
  fights.js                  EVERY FIGHT AS DATA: crossing, picket, flak, hut, farm (and the halt, noted)
  fight-runner.js            the action { fight }: the hand-over to the combat module, or the placeholder
  scenes/                    self-running sandboxes: aircraft.js, descent.js (spots.js: tap targets in the cabin)
  level/                     sandboxes as data: pasture, lane, orchard, cottage, line, points, flak, hut, farm, index
  script/                    the script as data: lines.js, runs.js, replies.js, more.js (sections 4, 5, C, D, E, barks,
                             lulls; generated from the document), index.js, check.mjs
tools/shot-marvaux.js        headless driver and checks
```

Shared with the prototypes page, one source of truth each: `src/proto/drop-plane.js` (`buildPlane`), `drop-field.js`
(`buildMap`, `canopy`, `buildPasture`), `landscape.js`, `landscape-dress.js`, `daylight.js`, `kit.js`, `palettes.js`,
`combat/`, `ww2-sound.js`. The aircraft and descent *logic* is written twice (once in `drop.js` for the Drop tab, once in
`scenes/`); only the scene builders are shared.

### Fights

`fights.js` describes each fight twice over, on purpose. The first description is the design in the document's terms
(entry positions, cover the script calls for, each enemy and what he does, waves, the rule particular to the fight,
objective, win and lose, which lines fire on which events, what is suspended). The second, `combat`, is what the combat
module can take today: one `axis`, the level's features restated for `coverFromLandscape`, `enemies` and `guns` by
position, `waves`, `objectives`, `onDown`. Where the two differ, the design is waiting on the module (list under rough edges).

`fight-runner.js` runs `{ fight: 'id' }`:

1. the contact lines are said (and the reply that belongs to the opening, R12 for the picket);
2. the standing enemy figures are hidden and `createFight` is called with the ground's `heightAt` and `blocked`, the
   covers, the five men (`player: reece`, `squad: the others who have joined`), a `makeEnemy` that builds armed
   field-grey figures, the Thompson as the starting weapon, the combat sound object, and the level's palette for colours;
3. each frame `fight.update(dt)` and the module's small HUD; the world's own walking, legs, triggers and hotspots stand
   aside (`deps.fighting()`), and `main.js` ignores the pointer (the module has it) and leans the camera toward the
   nearest hostile;
4. the module's events are re-emitted as `fight:<name>`; its bark moments are answered with the script's barks (`BARKS`
   in `script/more.js`: one every 2.5 s at most, never the same twice, tally variants honoured, never over a scripted
   line); `quiet` plays the fight's next lull exchange; the first exchange of fire says the fight's `firstShot` line; the
   first `covering` says its `coverMe` line; `pinned` closes an open reply with its default;
5. on `won`, on the NEXT frame: the HUD and the fight are disposed, the enemy figures' geometry freed, the sandbox's
   figures lie down where they stood, the men get their weapon hold and their following back, the flags are set, "Clear.
   Count off." and the fight's clear lines are said, and the action list goes on.

Going down is the module's business (`onDown`): `drag` where a squadmate can pull him into his last cover, `restart` at
the picket. Nothing of the talk replays.

New actions for sandbox data: `{ fight: id }`, `{ play: propId }` (a prop's staged moment, waited for), `{ prop: 'engine',
state: 'pass' }` (the same, not waited for), `{ if: cond, do, else }`, `{ event: name, data }`, `{ stance: 'duck' }`,
`{ clear: flag }`. A hotspot may carry `only: cond, wrong: [actions]`: used out of turn it answers with `wrong` and stays.

### Two kinds of sandbox

A **scene** exports `{ id, scene: true, enter(ctx) }` and runs itself: `enter` builds, returns `{ tick, tap, hold, release,
dispose }`, and calls `ctx.world.load(next, entry)` when it is over. The aircraft and the descent are scenes. A **data
sandbox** exports `{ id, prepare(state) }` and is run by `world.js`; it may name a `mechanic` (the pasture names `regroup`).
Either way `world.teardown()` disposes everything on the way out.

### Free legs

A leg normally is a line on the ground and the run is paced by progress along it. In the pasture he may walk anywhere, so
legs 2a and 2b are `free`: `{ id, free: true, length, when, until, runs }`, paced by the distance walked while `when` holds.
If a leg ends while a beat is still being said, its run is owed and plays as a `tail`.

### Ground, dressing and light

`ground.js` builds a landscape from a sandbox's `ground` data (or calls `spec.builder(app)`), dresses it, and makes the
daylight controller. Additions to `src/proto/landscape.js`, all backward compatible:

- `opts.patch { lush, dry }`: thresholds of the noise blotches (set `{ lush: 0, dry: 1 }` for none);
  `L.field('pasture', rect, { plain: true })`; `L.scatter({ tufts: false })`.
- `L.area(tone, { x, z, rx, rz, wobble, lobes, dip })`: a deliberate patch of tone with a wandering edge.
- `L.solid(rect)`: a rect that blocks walking. `L.dispose()`. `L.batchSoft`.
- `L.band(tone, points, { width, wobble, only })`: a band of tone along a line that only recolours grass (or the tones in
  `only`): the pale verge of a road, a cattle track, a plough headland, the cinder shoulder of the railway.
  `L.strips(rect, { along, width, tones, skew })`: a meadow mown in strips.
- From `landscape-dress.js`: `L.bush(kind, x, z, o)` (round, bramble, gorse, elder, thorn, sapling), `L.clump`,
  `L.fence('rail', points, { broken, gaps, stile })`, `L.prop(kind, x, z, o)` (hayrick, haycock, well, shrine, woodpile,
  trough, stile, barrel, waterbutt, churns, cartwheel, scarecrow, beehive, bench, stump, log, cart, pump),
  `L.dress(rules)` with `HOUSE_DRESS` as the default rule set, `L.dressing` (counts).
- A rule is `{ what, where, density, cluster, in, within }`: ticks and clumps on meadow, nettle and parsley and bushes at
  boundaries, reeds at water, poppies at a crop's edge, clumps and stones along paths, puddles in ruts, branches under
  trees, a bush in a corner; `buttercup` and `clover` for drifts (give the rule an `in` rect and a high density). Everything goes through the landscape's batchers: dressing adds no draw calls of its own.

Why phase 1 looked muddy, and what the rules are now: the sun stood at about 18 degrees, which put flat ground in the dark
band of the toon ramp and drew every man's shadow as a long thin dark line from his feet (the "green line"). The combat
field's sun is at 29 to 34 degrees. So: **sun at 30 degrees or more**; plain greens with a few deliberate `L.area` shapes
instead of noise blotches; no thin same-coloured tufts (they only show as outline squiggles); lane floor one step lighter
than stock mud so khaki reads on it. `daylight.js` gained `SUNRISE_PEACH` (the rose keys turned toward peach and
desaturated); `kit.js` gained `app.run(seconds, dt)` and `character().dispose()`.

### Events

`events.on(name, fn)`; `events.log` keeps the last ones. Emitted now: `sandbox:enter`, `footstep { who, surface }`,
`cabin:start`, `cabin:flak`, `cabin:stand`, `cabin:hook`, `cabin:lamp`, `cabin:exit`, `jump`, `canopy:open`,
`descent:holed`, `descent:light`, `landing`, `chute:cut`, `click`, `found`, `container:down`, `reply:open`, `reply:choose`,
`line`, `fade`; and from this phase `rails:tick`, `engine:pass { seconds }`, `engine:gone`, `whistle:crow`, `whistle:far`,
`flak:burst`, `flak:quiet`, `flak:silenced`, `fight:start { id, real }`, `fight:contact`, `fight:firstShot`, `fight:pinned`,
`fight:unpinned`, `fight:hit`, `fight:manDown`, `fight:recovered`, `fight:enemyDown`, `fight:gunSilenced`, `fight:reload`,
`fight:wave`, `fight:cover`, `fight:objective`, `fight:clear`.

Sound: only the fights have any (the combat module's engine, `createWw2Sound`, made at the first fight and started by
the first gesture after that which is not a corner button). Everything else is still silent and waiting on these events.

### Sandboxes as data

A sandbox module exports `{ id, prepare(state) }`; `prepare` returns the data (it may read the state: the pasture uses it to
decide which man waits where). Fields:

| Field | What it is |
|---|---|
| `bounds`, `look`, `sun` | walkable rect, palette look, the sun's place and colour |
| `ground` | `{ seed, roll, features: [[method, ...args]], scatter }`: calls on the landscape kit, as data |
| `props` | `[{ kind, at, id? ... }]`: built by `props.js`; a prop with an `id` can be given a state by an action |
| `solids` | rects a man cannot walk through (the cottage walls) |
| `entries` | named places to arrive at: `{ x, z, yaw }` |
| `waiting`, `startWith` | men not yet found and where they wait; who is with Reece on arrival |
| `legs` | `{ id, points, runs, when, table, anywhere }`: polylines with the ids of the document's leg table |
| `triggers` | `{ id, at, r, when, repeat, do }`: walked into, with the condition true; once, or `repeat` for exits |
| `hotspots` | `{ id, at | follow, label, when, needs, do, again }`: a marker to tap; `again` is a second use |
| `cover`, `enemies` | placements for the phase that adds the fights (listed for the lane; unused today) |

What happens is always a list of small actions: `{ say: [ids] }`, `{ reply: 'R25' }`, `{ set: 'flag' }`, `{ join: 'taff' }`,
`{ wait: 4 }`, `{ toast }`, `{ objective }`, `{ prop, state }`, `{ figure, state }`, `{ unless: cond, do: [...] }`,
`{ exit: { to, entry } }`, `{ end: true }`. Conditions are the script's: `'lampTaken'`, `'!wireCut'`,
`'metWidow && !phoneAnswered'`, `'doubt >= 2'`.

Loading: `world.load(id, entry)` fades to dark in four steps, disposes the old ground and props, builds the new sandbox,
places the squad behind Reece and lifts the fade. Flags, numbers and who has joined carry across; the state is saved at each
load and after each action list, and a reload resumes at the entry of the current sandbox.

**To add a sandbox:** write `level/<name>.js` in the same shape, add it to `level/index.js`, give an existing sandbox a
trigger with `{ exit: { to: '<name>', entry: '...' } }`. A branch is a sandbox too: it holds its own spur.

### The script as data

Ids are the document's ids and must stay identical. `script/lines.js` holds the numbered and lettered blocks, one array per
section; `runs.js` the W runs, second-pass runs, pick-up lines and idle exchanges; `replies.js` the R moments, the N lines and
(empty so far) the V tally variants. A mission line carries `m: 'objective text'`: the document marks which lines are `[M]`
but does not word the objective, so the nine objective lines here are this build's own shortenings and want the writer's eye.

**To transcribe the rest:** paste each remaining block of section 9 into a new array in `lines.js` and add it to `BLOCKS`; add
the remaining W runs to `RUNS`, the R blocks to `REPLIES`, the V table to `VARIANTS`. `node src/marvaux/script/check.mjs` (and
the same check at load) reports any id the map names that the script lacks, duplicate ids, bad defaults and unknown tallies.
In scope today: sections 0, 1, 2, 3, A, B (91 lines), 14 runs, 2 second-pass runs, 7 pick-ups, 12 idle exchanges, 9 reply
moments (R01, R02, R03a-c, R04, R05, R06, R25), 4 noticing lines. Sections 0 and 1 are transcribed but nothing plays them yet.

### The talk runner (`talk.js`)

One speech channel. In order of priority: scripted beats; a reply moment and its answer; walk-and-talk runs; filler while
walking (the sandbox's second-pass run once, then idle exchanges); idle exchanges after twelve seconds standing. The clock is
the simulation clock, so a stepped headless run hears what a person hears.

- **Paced by distance.** `world.js` tells the runner which leg he is on and how many metres along it (progress only grows).
  A run releases a line every 7 m and never less than 2.2 s after the last. Where a run has more lines than its leg has room
  for at 7 m (W3a with its three opening lines is eleven lines in 54 m), the spacing tightens to fit, down to 5.5 m, which is
  the 2.2 s gap at walking pace.
- **Left-over lines** at the end of a leg come 2.6 s apart. A beat set off by *arriving* somewhere waits for them, and for an
  open reply and its answer; a beat the player asked for by tapping a hotspot does not wait for run lines.
- **Interruption and resume.** A beat cuts a run in mid-bubble. When walking resumes the man who was cut off says one of his
  pick-up lines and the run goes on. A run cut within its last two lines, or while playing out its left-overs, is dropped
  (and a reply hanging off it is lost with it, as the document allows).
- **Stalls.** If he is walking but not getting anywhere along the leg (round the pond, back for a look), the next line comes
  after 3.6 s anyway. Off any leg, silence for 2 s while walking starts filler. So there is no silent walking.
- **Absent speakers.** A line whose speaker has not joined yet is passed over (Joe's line in W2b if he is found late).
- **Bubbles** (`ui.js`): small, the speaker's name in his colour and a bar of that colour down the side, pinned over his head,
  slid off the player's figure and off the dead centre of the screen; the line before stays a moment, faded, stepped up out
  of the way. Captions are a strip under the objective, not a bubble.

### Replies

`talk.reply(id)` shows the prompt (if it is a line of its own), then two or three tap targets beside Reece, on the side away
from whoever asked; on a narrow screen they go under his feet so they never cover the question. Each is at least 46 px high:
the attitude as a small tag, then the words. A bar runs down the time: 4 s walking, 6 s standing (2.5 s under pressure). The
game does not stop. A tap on a target is never a move. On timeout the document's default plays: a named option, or silence
and the asker's noticing line, or silence and nothing. The choice moves the numbers (`pryce`, `lofty`, `joe`, `taff`,
`doubt`, `open`) and is remembered by id. Who walks at Reece's shoulder is the man with the highest number (ties: Pryce),
except that the speakers of the run in progress close up to him first.


### Debug handle

`window.__marvaux`: `step(s)` / `run(s)` (with and without drawing; set `app.paused = true` first), `runUntil(fn, max)`,
`jump(sandbox, entry)`, `place(x, z)`, `walk(points)`, `walkLeg(id)`, `use(hotspotId)`, `press(label)`, `choose(key)`,
`autoReply` (`{ R05: 'b' }`), `setFlag`, `setTally`, `transcript()`, `legLog()`, `snapshot()`, `silence`, `perf()`, `check`,
`events`.

### What the headless check covers, and what it cannot

At 1400x800 and 420x860 it plays the whole stretch: aircraft, descent, regroup with the sunrise, lane, orchard, the
crossing fight, cottage, the line with the engine and the picket, the flak pit, the outer points and the charge (trying
one thing out of turn first), the hut (the rope), the farm, the bank and the end card, reloading in every sandbox to
check the save resumes there. Each fight is played by a scripted player (fire at the nearest man, change cover now and
then) with a screenshot at the start, in the middle and when it is won; if a fight is not won in its time it is ended
with `fight.win()` and the log says so. On the wide screen it then plays the other outcomes: orchard walked away; cottage
with the wire whole; cottage walked past; the hut's door and rifle; the plan as it is said with the widow met and the boy
held; the other two forms of leg 2a. It asserts: no page errors; the script validates; no overlapping speech; every line
said is in the script; no silent walking over 4 s once somebody is with him (fights excepted); run lines 2.5 to 3 s apart
on average and never under 2.2 s; the renderer holds no more geometry than the scene has after round trips to branches.
It prints draw calls and triangles per sandbox.

It cannot say whether the talk is comfortable to read, how walking, steering, the clicker or a fight feel, whether a
fight is fair, what the frame rate is on a phone (it renders in software), whether sound plays (there is no audio device),
or whether touch targets are comfortable. Nobody has played this yet.

### Rough edges in phase 2b

- **Fights against the design.** The combat module has one axis, axis-aligned boxes, ground-level men and no scripted
  rules, so: the two men in the barn loft come out of the barn door as a reinforcement wave instead of firing from above
  and pinning the yard; the flak gun's fire-and-quiet cycle is seen and heard (events `flak:burst`, `flak:quiet`) but does
  not blind its crew; Joe's shout (C.04, C.05), "loft's quiet" (E.04), Taff caught in the open (E.05 to E.07) and Taff
  digging into the manure heap have no trigger and are not said in a real fight (they are in the placeholder); R12's
  choice does not move Taff; the hut's relief are in place rather than walking round the wagon; "Cover me" is the
  module's own covering fire, not an order the player gives.
- Nobody has played a fight here with a hand. The headless player fires at the nearest man and wins all five; that says
  the fights run and end, not that they are fair or fun.
- The locomotive is three boxes with a label. The halt, the signal box, the train and the stand are not built.
- No pathfinding outside fights: a tap across a hedge walks him into it.
- The pasture is 70 by 50 m, not 80 by 50; leg 3a is 69 m against 55; the line is 217 by 32 against 210 by 28.
- The document numbers the line after 5.09 as "7.10": it is 5.10 here.
- Line 0.20 is not spoken (R02's option carries it). Idle exchanges are off inside the two scenes and during fights.
- The men now carry their weapons everywhere, the aircraft included.
- The bubbles are still this build's own (`ui.js`), not moved into `kit.js`.

## How the next phases plug in

| Phase | What it adds | Where it plugs in |
|---|---|---|
| The halt | The foxhole battle, the signal box | `level/halt.js`, sections 6 and 6b of the script (run the generator in the same way as `script/more.js` was made), a `halt` entry in `fights.js` (its notes are there: which flags it reads). Needs from the combat module: digging (`dig` exists), squad orders, two routes, and `protect`/`hold` if the design keeps them. |
| The train | Sandboxes 7 and 8 | Legs and triggers measured in a moving frame, which `world.js` does not do yet; the engine model replaces the `engine` prop kind. |
| Scripted fight rules | Loft, gun cycle, Joe's shout | Either the module grows `rules` hooks (a per-enemy `canSee` override, an elevated firing position, a "blind while" window), or the runner drives them from outside with `fight.pause()`, `callWave` and `fight.S`. The data is already in `fights.js` under `rules`. |
| Shared with the detective game | One script runner for both | `talk.js`, `ui.js` and `script/index.js` know nothing about soldiers. |
