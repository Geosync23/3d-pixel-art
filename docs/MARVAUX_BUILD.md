# Marvaux Halt: build notes

The WWII test level from `docs/WW2_CAMPAIGN.md`, built in phases. This file says what exists, how it is put together, and how
the next phases plug in. The script and design live in the campaign document; this file never repeats them.

## Phase 2a (built): aircraft to the level crossing, on real ground, without the fight

One continuous stretch: **sandbox 0 (the aircraft)**, **sandbox 1 (the descent)**, **sandbox 2 (the pasture, with the regroup
and the sunrise)**, **sandbox 3 (the lane and the crossing)**, **branch A (the orchard)** and **branch B (the keeper's
cottage)**. The contact at the crossing is still a marked placeholder. No sound; an `events` emitter is there for it.

```bash
npx vite build -c vite.marvaux.config.js     # -> build/marvaux/index.html, one self-contained file, no network
node src/marvaux/script/check.mjs            # script and map agree? line counts, leg lengths against the table
node tools/shot-marvaux.js [outDir] [wide|phone]   # drives the whole stretch headlessly and checks the transcript
```

Open `build/marvaux/index.html`. Address options, joined with hyphens: `#new` starts again, `#480` (230, 360, 480, 640) sets
the resolution. The buttons are the combat module's: Turn ◀, Turn ▶, Resolution, plus Start again and whatever the moment
needs (Jump, Cut away, Click).

### What you do in it

- Aircraft: red light. Tap men and things to look; stand up, hook up, check the man in front, answer Lofty and Pryce; the
  lamp goes green; walk to the door; Jump.
- Descent: hold on the side you want to drift toward. Where you come down, how hard, and whether you were seen are carried
  into the pasture.
- Pasture: night. Cut away the canopy. Click, and wait for two back; walk toward the answer. The first man found sets the
  form of leg 2a. Each man found moves the clock on, so the sun comes up during the regroup. Three in: the container in the
  willow, then the sergeant at the gap. The wheat parts as the men go through it.
- Lane: the sunken lane winds down to the field gate (orchard), on to the crossing (placeholder contact), cottage up the
  road beyond it, track bed off the end, where this build stops with a summary.
- Orchard: the boy in the tree with his lamp. Take it, or walk away.
- Cottage: the telephone pole (look, then cut), go in to Madame Aubert, or do neither.

### Files

```
marvaux.html                 page shell and all CSS (bubbles, reply targets, objective, caption strip)
vite.marvaux.config.js       build config
src/marvaux/
  main.js                    entry: app, lights, camera, input, buttons, the debug handle window.__marvaux
  state.js                   flags, the six numbers, replies, what has happened, who has joined, the drop and landing; save
  events.js                  the emitter sound will listen to (list below)
  squad.js                   the five men, night and day tints, how four follow the fifth and keep apart
  talk.js                    THE TALK RUNNER: one speech channel, beats, replies, walk-and-talk, filler, idle
  ui.js                      bubbles with the speaker's name, caption strip, objective, toasts, floats, replies, the fade
  world.js                   one sandbox live: loading and teardown, legs, triggers, hotspots, the action lists
  ground.js                  adapter over src/proto/landscape.js and daylight.js (the only file that draws ground)
  props.js                   props by kind (container, signpost, gates, hut, cottage cutaway, pole, figures ...)
  regroup.js                 the pasture's mechanic: chute, clicker, answers, sight radius, finding, the clock
  scenes/                    self-running sandboxes: aircraft.js, descent.js (spots.js: tap targets in the cabin)
  level/                     sandboxes as data: pasture.js, lane.js, orchard.js, cottage.js, index.js
  script/                    the script as data: lines.js, runs.js, replies.js, index.js, check.mjs
tools/shot-marvaux.js        headless driver and checks
```

Shared with the prototypes page, one source of truth each: `src/proto/drop-plane.js` (`buildPlane`), `drop-field.js`
(`buildMap`, `canopy`, `buildPasture`), `landscape.js`, `landscape-dress.js`, `daylight.js`, `kit.js`, `palettes.js`. The
aircraft and descent *logic* is written twice (once in `drop.js` for the Drop tab, once in `scenes/`); only the scene
builders are shared. Nothing is imported from `ww2.js`.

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
- From `landscape-dress.js`: `L.bush(kind, x, z, o)` (round, bramble, gorse, elder, thorn, sapling), `L.clump`,
  `L.fence('rail', points, { broken, gaps, stile })`, `L.prop(kind, x, z, o)` (hayrick, haycock, well, shrine, woodpile,
  trough, stile, barrel, waterbutt, churns, cartwheel, scarecrow, beehive, bench, stump, log, cart, pump),
  `L.dress(rules)` with `HOUSE_DRESS` as the default rule set, `L.dressing` (counts).
- A rule is `{ what, where, density, cluster, in, within }`: ticks and clumps on meadow, nettle and parsley and bushes at
  boundaries, reeds at water, poppies at a crop's edge, clumps and stones along paths, puddles in ruts, branches under
  trees, a bush in a corner. Everything goes through the landscape's batchers: dressing adds no draw calls of its own.

Why phase 1 looked muddy, and what the rules are now: the sun stood at about 18 degrees, which put flat ground in the dark
band of the toon ramp and drew every man's shadow as a long thin dark line from his feet (the "green line"). The combat
field's sun is at 29 to 34 degrees. So: **sun at 30 degrees or more**; plain greens with a few deliberate `L.area` shapes
instead of noise blotches; no thin same-coloured tufts (they only show as outline squiggles); lane floor one step lighter
than stock mud so khaki reads on it. `daylight.js` gained `SUNRISE_PEACH` (the rose keys turned toward peach and
desaturated); `kit.js` gained `app.run(seconds, dt)` and `character().dispose()`.

### Events (for sound, later)

`events.on(name, fn)`; `events.log` keeps the last ones. Emitted now: `sandbox:enter`, `footstep { who, surface }`,
`cabin:start`, `cabin:flak`, `cabin:stand`, `cabin:hook`, `cabin:lamp`, `cabin:exit`, `jump`, `canopy:open`,
`descent:holed`, `descent:light`, `landing`, `chute:cut`, `click`, `found`, `container:down`, `reply:open`, `reply:choose`,
`line`, `fade`.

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

At 1400x800 and 420x860 it plays aircraft, descent, regroup with the sunrise, lane, both branches, the crossing placeholder
and the end card, reloading in every sandbox to check the save resumes there; on the wide screen it then plays the other
outcomes (orchard walked away; cottage with the wire whole; cottage walked past) and the other two forms of leg 2a. It
asserts: no page errors; the script validates; no overlapping speech; every line said is in the script; no silent walking
over 4 s once somebody is with him; run lines 2.5 to 3 s apart on average and never under 2.2 s; the renderer holds no more
geometry than the scene has after round trips to the branches. It prints draw calls and triangles per sandbox.

It cannot say whether the talk is comfortable to read, how walking, steering and the clicker feel, what the frame rate is on
a phone (it renders in software), or whether touch targets are comfortable. Nobody has played this yet.

### Rough edges in phase 2a

- The contact at the crossing is a placeholder. Line 3.08 never plays; line 0.20 is not spoken (R02's option carries it).
- No pathfinding: a tap across a hedge walks him into it. Gaps and gates are where the paths go.
- The pasture is 70 by 50 m, not 80 by 50. Leg 3a is 69 m against the table's 55 (lengthened so W3a is not compressed).
- Joe hung in the hedge is not staged; the stalled-wagon tease belongs to sandbox 4; the chalk board is on the crossing hut.
- The "no reply while pinned" rule waits for the fight. Idle exchanges are off inside the two scenes.
- At first light the flooded corner of the pasture reads as one large pale shape.
- The bubbles are still this build's own (`ui.js`), not moved into `kit.js`.
- Objective wording is this build's, not the script's, wherever the script gives none.

## How the next phases plug in

| Phase | What it adds | Where it plugs in |
|---|---|---|
| The crossing fight | The tutorial contact | An action `{ fight: 'crossing' }` in the `crossing` trigger of `level/lane.js`, resolving when the fight is won exactly as `{ say }` resolves when said. `lane.js` already lists `cover` and `enemies`. Needed from the combat module, as importable pieces rather than the body of `ww2.js`: (1) a fight controller that takes a height function, blockers and cover points and owns enemies, shots, suppression and hits (`ballistics.js` and `firefight.js` are most of this); (2) the hold-to-fire and reticle input as a mode `main.js` can switch to; (3) squadmates taking cover slots and firing, in place of `squad.js`'s follow, with `{ join }` putting them back; (4) cover derived from landscape features (bank, wall, trough, cart) instead of ww2's own field; (5) weapon and hit feedback, camera feel and sound hooks, fed through `events`; (6) "pinned", "down" and "won" as states the talk runner can read, so barks go through `talk` as one more source and replies stay shut while pinned; (7) dispose. |
| The rest of the main line | Sandboxes 4 to 8, the train | New files in `level/`, the rest of the script in `script/`. The train needs legs and triggers measured in a moving frame, which `world.js` does not do yet. |
| Sound | Everything | Listen on `events`; nothing else needs to change. |
| Shared with the detective game | One script runner for both | `talk.js`, `ui.js` and `script/index.js` know nothing about soldiers. |
