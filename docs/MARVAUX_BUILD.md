# Marvaux Halt: build notes

The WWII test level from `docs/WW2_CAMPAIGN.md`, built in phases. This file says what exists, how it is put together, and how
the next phases plug in. The script and design live in the campaign document; this file never repeats them.

## Phase 1 (built): the level shell and the talk systems

A grey-box of **sandbox 2 (the pasture)**, **sandbox 3 (the lane and the level crossing)**, **branch A (the orchard)** and
**branch B (the keeper's cottage)**, with every system the talk needs. No fights, no sound, no sunrise, no aircraft.

```bash
npx vite build -c vite.marvaux.config.js     # -> build/marvaux/index.html, one self-contained file, no network
node src/marvaux/script/check.mjs            # script and map agree? line counts, leg lengths against the table
node tools/shot-marvaux.js [outDir] [wide|phone]   # drives the whole of phase 1 headlessly and checks the transcript
```

Open `build/marvaux/index.html`. Address options, joined with hyphens: `#new` starts again, `#480` (230, 360, 480, 640) sets
the resolution, `#new-taff` or `#new-joe` chooses who was found first (it changes leg 2a's run and reply).

### What you do in it

Tap or hold to walk. The four men follow. They talk on every stretch; now and then one of them says something to Reece and
two or three replies appear beside him. Blinking diamonds mark things to look at or use. The yellow line at the top is the job.

- Pasture: Lofty is with you. Walk to Taff, then toward the willow (Joe is found on the way), cut the container down, go to
  the gap in the hedge where Pryce is, read the signpost, look at Pryce's map, leave through the gap.
- Lane: down to the field gate (the orchard is through it), on to the crossing. The contact there is a placeholder: its lines
  play and the two sentries go down. Look at the gates and the chalk board. The cottage is up the road past the crossing.
  The track bed leads off the end, and phase 1 stops there with a summary.
- Orchard: the boy up the ladder. Tap his lamp to take it, or walk away.
- Cottage: tap the telephone pole (once to look, again to cut the wire), go in, or do neither.

### Files

```
marvaux.html                 page shell and all CSS (bubbles, reply targets, objective, caption strip)
vite.marvaux.config.js       build config
src/marvaux/
  main.js                    entry: app, light, camera, input, buttons, the debug handle window.__marvaux
  state.js                   flags, the six numbers, replies chosen, what has happened, who has joined; save and resume
  squad.js                   the five men (builders copied from the drop vignette) and how four follow the fifth
  talk.js                    THE TALK RUNNER: one speech channel, beats, replies, walk-and-talk, filler, idle
  ui.js                      bubbles, caption strip, objective, toasts, reply tap targets, the stepped fade
  world.js                   one sandbox live: loading, legs and progress, triggers, hotspots, the action lists
  ground.js                  adapter over src/proto/landscape.js (the only file that knows what draws the ground)
  props.js                   grey-box props by kind (container, signpost, gates, cottage, pole, figures ...)
  level/                     sandboxes as data: pasture.js, lane.js, orchard.js, cottage.js, index.js
  script/                    the script as data: lines.js (beats), runs.js (W, S, P, I), replies.js (R, N, V),
                             index.js (lookups, conditions, validate), check.mjs (node validator)
tools/shot-marvaux.js        headless driver and checks
```

Read-only imports from elsewhere: `src/proto/kit.js` (app shell, character, batcher, input, hud), `src/proto/palettes.js`
(the `bocage` look), `src/proto/landscape.js` (through `ground.js`), three.js. Nothing outside the files above was changed.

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
`jump(sandbox, entry)`, `place(x, z)`, `walk(points)`, `walkLeg(id)`, `use(hotspotId)`, `choose(key)`, `autoReply`
(`{ R05: 'b' }`), `setFlag`, `setTally`, `transcript()` (every line with time, sandbox, leg, metres along it, distance
walked), `legLog()`, `snapshot()`, `silence`, `check`.

### What the headless check covers, and what it cannot

It walks every leg, takes a reply by a real tap and others by the handle, lets two time out, has a run cut and resumed,
plays both branches with every outcome (lamp taken, walked away; wire cut then in, in with the wire whole, walked past),
crosses the sandbox boundaries, reloads mid-way, and tries the other two forms of leg 2a. It asserts: no page errors; the
script validates; no overlapping speech; every line said is in the script; no silent walking over 4 s; run lines 2.5 to 3 s
apart on average and never under 2.2 s.

It cannot say whether the talk is comfortable to read at that pace, whether the bubbles feel in the way, whether the reply
timeouts are fair, or how the walking feels. Nobody has played this yet.

### Rough edges in phase 1

- The regroup itself (click, and wait for two) is not here: the pasture starts with the first man found. The drop vignette
  has that mechanic and is the natural front end.
- The tutorial contact at the crossing is a marked placeholder. Line 3.08 ("Cover me, first use") never plays.
- The sunrise lines 2.15a and 2.15b play, but the light does not change: every sandbox is the `bocage` look with its own sun.
- Props are grey-box. The boy sits in the air beside the tree; Madame Aubert sits near her table, not at it.
- Followers walk the leader's trail with no collision of their own; they can clip a wall corner or each other.
- A beat queued by walking into a trigger waits for the talk in progress, so an exit can take a moment to answer if somebody
  is mid-sentence.
- The "three seconds after a beat" and "pinned" limits on replies are not implemented (nothing in scope needs them yet).
- Objective wording is this build's, not the script's.

## How the next phases plug in

| Phase | What it adds | Where it plugs in |
|---|---|---|
| Fights | The crossing contact, then the line's picket, branches C, D, E and the halt | A sandbox's `cover` and `enemies` lists feed `src/proto/ballistics.js` (`createWorld` with `ground.heightAt` as its height function and blockers from `props`/`solids`) and `src/proto/firefight.js`. A new action `{ fight: 'crossing' }` starts it and resolves when it is won, exactly as `{ say }` resolves when it has been said; the placeholder in `level/lane.js` is that action's slot. While a fight is on, `talk.walk` is not fed (runs wait), barks and in-cover exchanges go through `talk` as two more sources (priorities are already ordered for them), and hold-to-fire replaces hold-to-walk in `main.js`'s input. Squadmates leave `squad.js`'s follow and take slots; `{ join }` puts them back. |
| Real ground per sandbox | Richer, bespoke dressing | Only `ground.js` and each sandbox's `ground` data. The interface the rest uses is `heightAt`, `blocked`, `slow`, `clampTarget`, `maxView`, `dispose`. |
| Sunrise | Night to morning across the pasture | `src/proto/daylight.js` driven from a new action `{ daylight: 0..1 }` or a per-sandbox clock; `main.js` owns `sun` and `sky` and hands them over. Needs the palette to step, so the squad's and props' materials must come from ramps the daylight controller recolours (they already use `app.T` / `app.G` with ramp colours). |
| Aircraft and descent | Sandboxes 0 and 1, and the regroup | The drop vignette (`src/proto/drop*.js`) already plays them. Either port its three phases in as sandboxes with their own `build`, or have it hand over: it writes `firstFound`, landing accuracy and "spotted" into this state and loads `pasture` at `start`. Sections 0 and 1 of the script are already transcribed here, and R01 and R02 with them. |
| The rest of the main line | Sandboxes 4 to 8, the train | New files in `level/`, the rest of section 9 in `script/`. The train needs moving platforms: legs and triggers measured in the train's frame, which `world.js` does not do yet. |
| Shared with the detective game | One script runner for both | `talk.js`, `ui.js` and `script/index.js` know nothing about soldiers; the detective introduction's beats and hotspots are the same shapes. |

## What is wanted from the modules this build only reads

- `src/proto/kit.js`: a way to remove a `character` (it registers its own tick; `props.js` splices it out of `app.ticks` by
  hand); a `step` that does not draw (the check steps `app.ticks` itself); `caption()` is single-speaker, so this build has
  its own bubbles in `ui.js`.
- `src/proto/landscape.js`: a `dispose()` (today `ground.js` removes `L.group` and frees its geometry); a way to mark a
  rect as solid (the cottage walls are checked in `ground.js`); trees planted by `L.tree` are solid by default, which is
  right for the willow but should be noted by anyone placing them on a path.
