# Handoff: the neon-street demo

This document is for whoever picks the project up next, person or AI agent. It assumes you have the repository and nothing else:
no chat history, no access to the previous account's published page, no memory of why things are the way they are.

Read this file, then `README.md` (the rendering look and its art rules), then skim `src/city.js` top to bottom once.
`docs/NEXT_PROMPT.md` holds the brief for the next phase of work.

---

## 1. What this is

A browser tech demo: a rain-soaked street in a near-future city, rendered in real 3D with three.js and presented as pixel art.

- It is now the playable introduction to a narrative adventure, **"Proof of Life"** (section 16, and `docs/STORY.md`
  for the whole script). You walk Ines Vale along the street, tap marked things to examine them and people to talk to them,
  and go into two interiors. It runs about fifteen minutes and ends on a title card.
- The street has traffic with headlights, a city bus you can see into, an elevated train, pedestrians, and a row of shops and
  row houses whose interiors are modelled.
- A generated noir-synth score plays over a recorded rain bed.
- Three colour "looks" can be cycled from a corner button.
- The camera makes one slow sweep round the scene while he talks, then holds.

It is a look-and-feel demo, not a game yet. There is no goal, no interaction with the world beyond walking, no saved state.

### Where it came from

It started as a folder called `pixel-kit/` inside a different repository (`Geosync23/Dropship`, an unrelated tactical game), as a
reusable "3D scene shown as pixel art" rendering kit with a small city demo. The demo grew into its own thing and was moved here.
`model-kit.js` still carries soldier-game leftovers (a `rifle()` builder, combat stances) that this demo does not use.

A stale copy of the early work still sits on the `claude/admiring-dirac-wpvvlo` branch of `Geosync23/Dropship` under `pixel-kit/`.
It stops at the "single camera sweep" stage and is **not** the current code. This repository is the only current source.

---

## 2. State of the repository

| | |
|---|---|
| Repository | `Geosync23/3d-pixel-art` |
| Branch with all the work | `claude/admiring-dirac-wpvvlo` |
| Other branches | none. There is **no `main`** yet: the repository was empty before this work. |
| Pull requests | none |
| Build output | `build/index.html` is committed, and is the exact file that was last published |
| Tests | none automated. `tools/shot.js` is a headless smoke check (section 9) |

Suggested first housekeeping step in the new account: create `main` from `claude/admiring-dirac-wpvvlo` and make it the default
branch, so later work can branch from it normally.

### Moving it to another account

Any of these works; nothing in the code refers to the owner or repository name except the `degit` line in `README.md`.

1. **Transfer the repository** on GitHub (Settings, then Transfer). History and the branch come with it.
2. **Fork or re-push**: clone it, add the new remote, push the branch.
3. **From the bundle**: a `git bundle` of this branch was handed over alongside this document. `git clone <file>.bundle` restores it.

The published web page does **not** move. It is a private page on the previous account. The new account must publish its own
copy from `build/index.html` (section 10).

---

## 3. Running and building

```bash
npm install
npm run dev      # vite dev server, live reload
npm run build    # writes build/index.html
```

- Node 20 or newer. Dependencies: `three` (0.187), `vite` 8, `vite-plugin-singlefile`.
- **The build is one self-contained HTML file.** `vite-plugin-singlefile` inlines the JavaScript, and `assetsInlineLimit` in
  `vite.config.js` is set very high so the rain MP3 is inlined as a data URI too. You can open `build/index.html` straight from
  disk; no server needed.
- The only thing loaded from the network at run time is one Google Fonts stylesheet (the typewriter face in the speech bubbles).
  If it is blocked, the bubbles fall back to Courier.
- Build size is about 3.85 MB, of which about 3.2 MB is the embedded rain recording.

---

## 4. File map

```
index.html            page shell: canvas, corner buttons, objective bar, speech bubble, fade and title card markup, all CSS
src/
  city.js             the street: scene, shops, traffic, people, looks, sound wiring, frame loop. Very long lines.
  adventure.js        the playable layer: zones, walking and routing, hotspots and markers, input, camera, cuts between zones
  (adventure.js also holds the camera drift)
  guide.js            wayfinding: the chevron over the next doorway, the edge-of-screen arrow, the ground chevrons
  engine/pathfind.js  grid A* and line-of-sight test, used for planned walks
  engine/story.js     the story runner (beats, flags, lines, speech bubble, objective, title card). Knows no story.
  engine/lightpaint.js  "light as geometry": painted surfaces, additive light patches, shafts, flicker rigs
  engine/build.js     batcher(parent, origin): merged-box builder (B, Bg, flush) for new modules
  story/proof-of-life.js  ALL the story data: speakers, hotspots, beats, every line of text
  world/layout.js     shared coordinates of the diner, the passage, the doors and the two interiors
  world/blocks.js     street additions: the corner diner, Larkin Passage, the Records door, the Kestrel notice
  world/interiors.js  room 9 of the hotel and the Records Office (stairwell and office)
  pixel-look.js       the rendering look: post-process pipeline, palettes, toon/glow materials, iso camera, beam, rain streaks
  actors/detectives.js  the two playable characters and their walks (knows nothing about the street)
  model-kit.js        modelling helpers: lathed posable human, rounded boxes, canvas textures (plus unused soldier-game parts)
  noir-audio.js       generated music (Web Audio, no samples)
  rain-audio.js       recorded-rain player with cross-fade looping and an indoor (muffled) setting
  audio/rain.mp3      the rain recording (CC0)
  audio/CREDITS.md    source and licence of the recording
  proto/              the genre prototypes (separate page, see docs/PROTOTYPES.md)
tools/shot.js         headless smoke check; --tour plays the whole chapter; --walk plays it by real clicks; --guide checks the wayfinding
docs/HANDOFF.md       this file
docs/STORY.md         the story: premise, twists, people, order of play, the full script (generated from the data)
docs/NEXT_PROMPT.md   brief for the next phase
build/index.html      last build, committed
README.md             the look kit: API, how the pipeline works, art rules
CLAUDE.md             short standing notes for AI agents working here
```

### Code style you will meet

The modules added for the introduction are written one statement per line with comments. `city.js` is still written dense: many statements per line, short helper names, long lines. That was a deliberate trade for speed while
exploring a look. It is the single biggest obstacle to further work. Section 13 recommends splitting it before building much more.

Three real bugs came from that style, all the same mistake (the third hid the parked police cruiser until it was found in the next session): **a `//` comment added in the middle of a multi-statement line silently
commented out the rest of the line** (once it removed the event listeners, once a variable declaration, once the `scene.add` of the cruiser). If you keep the style,
put comments on their own line. If you reformat, this hazard goes away.

---

## 5. World layout

Units are roughly metres. A person is about 1.8 tall.

```
                         -z  (far side: buildings)
        backdrop towers            z = -28 .. -34
        street towers              z = -12 (centre), fronts at z = -7.5
        ground-floor shops         z = -10.7 .. -7.5   (SD = 3.2 deep, GF = 3.7 high)
        far pavement               z = -7.5 .. -3.5    (top at y = 0.25)
        rail pillars               z = -3.6, elevated track at y = 11.5, z = -1.8
        far lane                   z = -1.5   traffic runs toward -x
  -x  ------------------- road centre z = 0.5, road surface y = 0 ------------------ +x
        near lane                  z = 2.5    traffic runs toward +x, the bus uses this lane
        near pavement              z = 4.5 .. 12.5     (top at y = 0.25)
        planters, bus shelter      z ≈ 10.8
        railing                    z = 12.3
        retaining wall, then the lower city (rooftops below street level)   z > 12.8
                         +z  (near side: the camera is out here)
```

- The street runs along **x**. `LEN = 196` is its length (x from -98 to +98). `XMAX = LEN/2 - 12` is how far the hero may walk.
- The camera is orthographic, out on the +z side, looking down at about 28 degrees. It sees the front (+z) faces of the far-side
  buildings. Nothing is built to be seen from behind.
- The elevated rail does not hide the shopfronts: from the camera's angle it only covers things above about y = 7.

Street-level tenants, left to right (x of the building centre): grocery (-89), pawn + bar (-77), three row houses (-65),
laundry + row house (-53), two row houses + bar (-41), market (-28.5), row house + **hotel** (-16), **noodle bar** (-4.5, with a
street stall in front), **arcade** (6.5), clinic + pawn (18), tattoo + laundry (30.5), three row houses (43, the **Records Office street door** is at x = 37), **Larkin Passage** (an
alley, x = 48.5 to 61.5, where a tower used to stand), the **corner diner "Brandt's"** (x = 61.5 to 72.5), arcade (79), clinic + row house (91). The hero starts at x = 0.5 on the near pavement.

There is exactly one hotel, on purpose: the story sends you to room 9 of it. Its street door is at x = -11.75.

The two interiors are in the same scene, far away on +z where the street camera never looks: room 9 at (0, 0, 400) and the
Records Office at (60, 0, 400). `src/world/layout.js` holds these coordinates. Going through a door is a cut (a stepped fade),
not a walk.

---

## 6. How `city.js` is organised

The file runs top to bottom once, building the scene, then starts the frame loop. Sections are marked with
`// ---------- name ----------` comments. In order:

1. **Imports and registries.** `ticks` (per-frame callbacks taking time `t`), `reg` (every lit material with its authored colour,
   so a look can re-tint the scene), `solid` (boxes the hero cannot enter), `indoor` (people to place inside shops), `cars`.
   `T(color)` is the registered toon material; **use it, not `toon()` directly, for anything that should follow the look.**
2. **Street.** Road and pavement canvas textures, kerbs, crosswalk.
3. **Towers.** `facade()` draws a wall texture and a matching emission texture so only lit windows glow. `tower()` builds a
   building standing on an open ground floor and fills it with bays.
4. **Street level (`bayKit`, `BAYS`).** See section 7. This is where most of the visible detail lives.
5. **Signs.** `sign()` makes a neon sign with canvas text, a point light, and a soft reflection oval on the ground.
6. **Shopfronts, stall, street furniture.** The noodle stall, vending machines, lamps (`lamps`), steam vents, the elevated rail
   and train, the parked police cruiser. The `flyer()` function for flying cars is still here; its calls are commented out.
7. **Near side.** Bus shelter, planters with trees, railing, retaining wall, the lower city.
8. **Street traffic.** `car(kind, lane, x0, speed, opts)`; kinds are `sedan`, `taxi`, `van`, `sport`, `bus`. See section 7.
9. **People.** `person()` wraps `human()` from the model kit: pedestrians with umbrellas, standing figures, people in shops.
10. **The playable character.** Model, `solid` list, `blocked()`, state `H`, and `heroTick()` (movement and the walk cycle).
11. **Light, camera, look.** Hemisphere + one shadow-casting directional light, the camera, `createPixelLook`, OrbitControls,
    pointer input for walking.
12. **Looks.** `LOOKS` and `setLook()`.
13. **Music and rain wiring.** The gesture handling that starts sound.
14. **Monologue.** `STORIES`, `storyTick()`, the bubble positioning.
15. **Camera sweep**, then the **frame loop**, then `window.__city` (a debug handle: `{ look, scene, camera, H, setLook, LOOKS }`).

---

## 7. The systems, one by one

### Rendering look (`pixel-look.js`)

Three passes: a low-resolution render with depth/normal outlines (`RenderPixelatedPass`), conversion to display colour, then an
ordered dither and a snap of every pixel to a fixed palette of at most 32 colours. `README.md` covers this and the art rules.

Things that matter in practice:

- **Lit surfaces use `toon()` (three-band cel shading). Anything that emits uses `glow()`**, an unlit over-bright colour.
- The palette search is a loop over at most 32 colours in the shader (`MAX = 32`). A bigger palette needs a lookup texture.
- Transparent things dither; they do not blend. Use them sparingly.
- Text on signs is only readable when large. The speech bubbles are HTML on top of the canvas for exactly this reason.

### Looks (`LOOKS`, `setLook`)

A look is switched as one unit: palette, dither/saturation/contrast, a tint for the scene's materials, facade window brightness,
sky and moon light, sign and lamp power, puddle strength, rain colour, background and fog.

- `rain (realistic)`: the baseline. All scene colours are **authored for this one** (`rainCity` palette, neutral greys).
- `neon (original)`: the first palette (`neonCity`, all indigo). The scene is pushed back toward it by tinting: any material
  with low saturation is cast to indigo, saturated ones are boosted. It approximates the original; it is not identical.
- `midnight (blend)`: half-way between, and the default.

`setLook` walks `reg`. A material is in `reg` only if it was made with `T()`, `M()` or `facade()`. The hero's materials are made
with plain `toon()` so his colours stay his own in every look (the same goes for both playable characters).

### Street-level bays (`bayKit`, `BAYS`, `tower`)

`tower(x, z, w, h, d, wall, lit, { bays: [...], seed, glow, dark, roof, mast })` splits its ground floor evenly between the
listed bay kinds. Kinds: `grocery`, `hotel`, `bar`, `noodle`, `arcade`, `clinic`, `pawn`, `tattoo`, `laundry`, `row` (row house).

- A bay builder gets a kit `K` with `B(w, h, d, material, x, y, z, rotX, rotZ)` (a box) and `Bg(geometry, material, x, y, z)`.
  Coordinates are local to the bay: x from the bay centre, y above the shop floor, **z = 0 at the shopfront, negative going in,
  positive out onto the pavement.**
- Nothing is added to the scene one box at a time. `K.flush()` **merges all boxes that share a material into one mesh.** A bay
  is hundreds of boxes and only a handful of draw calls. Keep to this for any dense detail; `car()` does the same.
- `M(hex)` and `G(hex, k)` are cached toon and glow materials. Reusing the same hex keeps the merge effective.
- `K.front()` builds the standard glazed shopfront and the lit interior shell. Interiors look lit because their back and side
  walls and floor are `glow()` surfaces; there is one real point light per tower at most, and none in the outer towers
  (`dark: true`). **There is no glass**: windows are open frames, which is why you can see in.
- Bays can push to `solid` (stoops, crates) and `indoor` (people inside).

### Traffic (`car`, the traffic tick)

- Lanes are identified by their z value: `-1.5` (runs toward -x) and `2.5` (runs toward +x). Direction is derived from the lane.
- Each car: merged body, two animated wiper blades, two headlight cones (`beam`) tipped onto the road, additive light pools on
  the ground, one real point light ahead of the bumper, ten spray particles, tail lights that brighten under braking.
- Cars wrap at `±(LEN/2 + 8)`. A car with `rest` (the bus) hides for that many seconds after leaving before it re-enters.
- Cars brake for the car ahead and **for the hero** if he is in their lane ahead of them. The hero cannot walk into a car
  (`carAt`), unless he is somehow already inside one, in which case he can walk out.
- Pedestrians never leave the pavements and do not interact with traffic.

### The hero (`hero`, `H`, `heroTick`)

- There are now **two playable characters**, built in `src/actors/detectives.js` and swapped by the **Feel** corner button
  (`setFeel(i)`, `CHARS`, `CH` in `city.js`). Each builder returns `{ name, rig, speed, turn, stride, hop, surge, pose(s, t) }`;
  the file's header comment documents the contract. `city.js` owns position, facing, collision and kerb height and calls
  `CH.pose(H, t)` once a frame. The module knows nothing about the street, so other scenes can reuse it.
- **Ines** (`first light`, the default): short, mustard rain cape hung from the spine, hair in a bun, satchel, and a glowing
  reflective strap across the body front and back (her one bright feature). Speed 2.55, short quick strides, rises over each
  planted foot, pumps the free arm, left hand on the strap, cape lags behind. She hops kerbs (`hop`). Idle: rocks heel to toe,
  taps a foot every few seconds, looks about after 1.2 s. Until step 2 gives her a palette, the mustard snaps to the amber ramp.
- **The classic** (`classic`): the trench-coat man, ported unchanged. Built with `human()`, then dressed: coat skirt, collar,
  belt, fedora, cigarette ember. Scaled 1.1. Speed 1.5, deliberately slow: a per-step surge, a body drop onto each foot,
  shoulder roll, a late head bob, one swinging arm and one hand in a pocket. Idle: weight shifts, looks around after 2.5 s.
- `H = { x, z, yaw, phase, w, goal, idle, ground, hopT, base }`. `goal` is where they are walking to; `w` blends idle to walk
  (0..1); `phase` advances with distance walked, so the feet do not slide.
- Collision is a list of axis-aligned boxes (`solid`) plus street bounds. He slides along obstacles. **There is no pathfinding.**
- He steps up and down kerbs by height lookup: pavement (y = 0.25) if `z < -3.6` or `z > 4.6`, else road.
- Walking, routing, kerb height and collision now live in `src/adventure.js` (`heroTick`, `route`, `blocked`), not in `city.js`.
  See "The playable layer" below.

### The playable layer (`src/adventure.js`)

`createAdventure(ctx)` is given the scene, camera, controls, hero and story by `city.js` and owns everything about playing.

- **Zones.** `ZONES` has three: `street`, `room9`, `records`. A zone is a walkable area made of rectangles (`rects`), a list
  of `solids`, a `groundAt(x, z)` height function (kerbs, the diner floor, the stairs), a camera setting
  (`cam {az, azMin, azMax, zoom, lift}`), a `spawn` per entrance, and `indoor`.
- **Rooms and doorways.** There is still no general pathfinding. Instead a zone may list `rooms`: `{inside(x, z), path}`. When
  the goal is inside a room and she is not, `route()` walks the room's `path` (through its doorway) first. The diner, the
  passage, the stair landing and the hall behind the stairs are rooms. Add a room rather than hoping a straight line works.
- **Hotspots.** Things you can tap come from the story data (`HOTSPOTS`): `{id, zone, at, stand, r, if, not}`. Each shows a
  floating gem marker (unlit, with a small additive halo, sized so it stays the same on screen at any zoom). Tapping one walks
  her to `stand` and then calls `story.trigger(id)`. If a line is still playing, the examine is queued (`pending`).
- **Input.** A tap while a line is typing finishes it; a tap on a finished line advances. Otherwise a tap on a marker examines,
  and a tap on the ground walks. Press and hold still walks continuously. Right-drag or two fingers rotate within the zone's
  `azMin..azMax`; wheel or pinch zooms.
- **Camera.** Follows her, eased. `hint(H)` in a zone may move the target or zoom for a place (the diner pulls in and looks
  through the glass). The opening is a slow settle from azimuth -0.95 to -0.35; the old story-length sweep is gone.
- **Cuts.** `goZone(name, key)` fades to black in steps, moves her to the zone's spawn, calls `ctx.onZone` (which in `city.js`
  hides street rain, freezes the shadow map, muffles the sound) and `relight()`, then fades back.
- **Sitting.** `sit(on)` puts her in the diner's window booth with a seated pose; any walk order stands her up.
- Testing hooks on `window.__city.adv`: `teleport`, `examineNow`, `screenOf`, `setCamera`, `goZone(name, key, true)`.

### The story runner (`src/engine/story.js`) and the story data (`src/story/proof-of-life.js`)

- The runner knows no story. `createStory(data, host)` takes `{SPEAKERS, HOTSPOTS, BEATS, TITLE}`.
- A **beat** is `{id, zone, start | tap | area | auto, if, not, once, run}`. `start` plays on entering the zone, `tap` when a
  hotspot of that id is examined, `area` when she walks into a rectangle, `auto` as soon as its flags allow. `if` / `not` are
  flag names. `run` is a list of actions: `say(who, text)`, `flag`, `goal` (the objective line), `clock` (the time shown),
  `zone` (a cut), `sit`, `wait`, `card` (the title card).
- Lines type at 38 characters a second and move on by themselves after 2.6 s plus 0.06 s a character, or at a tap.
- The bubble is the HTML element `#say`, placed each frame over whoever is speaking (`SPEAKERS[who].at` is a world anchor for
  people who are not the hero; `note` is styled as paper, `voice` has no body). `#obj` shows the clock and the objective.
- **To add something to examine:** add a hotspot and a `tap` beat with the same id to `proof-of-life.js`. Nothing else.
  Then edit the script section of `docs/STORY.md` to match (it was generated once from the data; the generator is not in the repository).
- `docs/STORY.md` has the premise, both twists, the people, the order of play, the flags and the full script.

### Wayfinding (`src/guide.js`, `GUIDE` in the story data, the **Guide** corner button)

The owner asked for arrows to the next doorway, clear but not obnoxious. Nothing is stored: the target is worked out
every frame from the story's flags, so it is right after a restart or a skipped beat.

- **What she is after** comes from `GUIDE` in `src/story/proof-of-life.js`: a short list of `{if, not, to}` where `to` is a
  hotspot id. The first entry whose flags match wins, so the latest stage is listed first.
  **To give a new objective a destination, add one line there.** Say what she is after, never which door.
- **Which door** is derived, not written down. A hotspot whose tap beat runs `['zone', name]` is a door to that place
  (`links` in `guide.js`); the first door toward the target's place is found by a breadth-first search. If a doorway of
  the current zone (`rooms` in `adventure.js`: the diner door, the foot of the office stairs) lies between her and the
  target, that doorway is shown first. A room's `door: [x, y, z]` is where the chevron hovers, `foot` where its light lies.
- **What is shown** (`resolve()` returns a `kind`):
  - `door` / `room`: a cyan double chevron over the doorway (glow material, top of the cyan ramp; examine markers are
    amber), bobbing in three steps, same size on screen at any zoom, turned to face the camera, plus a soft additive
    patch on the threshold (on `LIGHT_LAYER`).
  - `spot`: the target is an ordinary hotspot more than 14 m away; it gets the same chevron.
  - `near`: the target is an ordinary hotspot close by. No arrow. After about seven quiet seconds its own marker pulses
    harder (`guide.pulse`, used in `markTick`). If it is out of view (narrow phone screens), the edge arrow points to it.
  - When the chevron is off screen: one HTML arrow (`#nav`) on the border of the free screen area (clear of the
    objective line and the corner buttons), with the distance rounded to 5 m. Hidden within 6 m.
  - Setting **on** only: three faint chevrons on the ground ahead of her feet, along the first leg of the planned
    route, once she has stood still or walked the wrong way for three seconds; gone once she is heading the right way.
- **Manners.** Nothing appears until 2.2 quiet seconds after the target changes. While anyone is talking the chevron
  dims and stops bobbing, the edge arrow dims and is removed if it would touch the speech bubble. Nothing blinks.
- **Tapping** the chevron or the edge arrow walks her there (`guide.go()`). For a street door that means walking to it
  and through it.
- **Planned walks.** Examining something and guide walks use `route(x, z, true)`: each leg that is not a clear straight
  line is planned with A* on a 0.4 m grid (`engine/pathfind.js`) over the zone's rectangles and solids. Such a walk
  waits up to ten seconds for a passing car instead of giving up. Plain ground taps and press-and-hold are unchanged
  (straight line, slide along obstacles).
- **Guide: subtle / on / off** (corner button, remembered in `localStorage`). Subtle is the default: door chevron and
  edge arrow. On adds the ground chevrons. Off removes everything, including the stronger marker pulse.
- Debug: `__city.adv.guide.dest`, `.state`, `.check()` (every guide step from every zone), `.hurry()` (skip the delay).

### Camera drift (`driftTick` in `src/adventure.js`, the **Drift** corner button)

The owner asked for a slow orbit while walking that does not go far and comes back the other way.

- While she is walking the view swings about her: a sine, one swing there and back per 30 seconds **of walking**
  (`DRIFT_PERIOD`), with a tilt of 12% of the turn. Arc each way (`driftArc()`): 9° on the open street, 5.7° in the
  passage, 4° at the diner corner, 3.2° in room 9 and the Records Office (a zone may set `cam.drift`, radians).
- It is an **offset**, applied as a small change each frame and remembered in `drift.az` / `drift.tilt`. So right-drag
  simply moves the centre of the swing, the area camera hints still work (they compare against the angle without the
  offset), and `orbitBy()` never pushes past the zone's azimuth limits or the polar limits.
- Everything is scaled by `drift.speed`, which eases to exactly 0 within about 1.5 s of her stopping; at 0 the function
  returns before touching the camera. Standing still, in dialogue, seated or during a cut, the camera does not move.
  It resumes from where it stopped. A cut to another place restarts the swing from the middle.
- **Drift: smooth / stepped / off** (remembered in `localStorage`, default smooth). Stepped moves the same swing in
  0.75° steps at most 8 times a second. Measured with only the drift moving (30 frames a second of game time, fastest
  part of the swing): on the street smooth changes 4.4% of screen pixels every frame (worst frame 4.9%); stepped changes
  nothing on 137 of 149 frames and about 29% of the pixels at once on the other 12. In room 9: smooth 0.95% a frame;
  stepped one jump of 32% in 149 frames. Which is calmer to the eye is a matter of taste and has not been judged by a
  person, hence both are offered.
- `node tools/shot.js out --drift` photographs both ends and the middle of the swing in every place, checks the rest
  state and a tap mid-swing, and prints the frame-difference numbers.

### Interior lighting: light as geometry (`src/engine/lightpaint.js`)

The interiors use **no point lights**. The owner asked for a new approach to interior lighting; this is it.

- Walls and floors are **painted**: `painted(w, h, draw)` makes an unlit plane from a canvas drawing (wallpaper, boards,
  stains, a baked dark gradient toward the corners). Unlit, so the palette pass sees the paint exactly.
- Light that falls into the room is **geometry**: `patch()` is an additive quad laid on a surface, shaped by a mask
  (`paneMask` draws a window's panes and bars, sheared like a real projection). `shaft()` is the beam in the air,
  `shadow()` a multiply quad under furniture.
- `createRig()` groups patches into named channels. Room 9's `sign` channel is the hotel's neon outside the window:
  `neonOn(t, rate)` flickers it, and now and then it drops out for seconds, the pink patches vanish and the room falls
  back to cold blue. The office has a `street` channel (blind stripes) and a `kestrel` channel (the tower's sign).
- People and furniture are still toon-lit, by one shared `DirectionalLight` (`key` in `city.js`, intensity 0 on the
  street). Each interior returns a `light` description (sky, ground, key colour, direction) and a `level` that follows the
  flicker, so the hero dims and blushes with the sign. `relight()` in `adventure.js` applies it on entering a zone.
- All light quads are on `LIGHT_LAYER` (1). `city.js` disables that layer while the outline (normals) pass renders, in
  `scene.onBeforeRender`, otherwise every patch would get an ink outline. Put any new additive quad on that layer.
- The diner is the exception: it is on the street, seen from outside, and has one real warm point light.

### Sound (`noir-audio.js`, `rain-audio.js`, wiring in `city.js`)

- **Music** is generated: a 66 bpm 12/8 loop in C minor over Cm9, Abmaj7, Fm9, G7b9. Detuned saw pad, walking bass, brushes,
  a triplet arpeggio through a delay, and a filtered-saw "horn" that chooses sparse phrases at random. It layers in over the
  first few bars. No audio files.
- **Rain** is one 200-second CC0 recording played as two layers of itself, half a recording apart, each cross-fading into its
  own restart so there is no loop point. Source and licence are in `src/audio/CREDITS.md`.
- **Starting sound**: browsers allow audio only after a user gesture, and the first event of a tap (`pointerdown`) often does not
  count. `wake()` is attached to several event types and retries on every gesture until both music and rain report `running`.
  It ignores taps on the corner buttons, because relabelling a button mid-click shifts the row and the click is lost.
  The **Sound** button reads "on" only when audio is really playing.
- **Indoors** the music drops (`audio.setIndoor`) and the rain is muffled (`rainSnd.setIndoor`): a 650 Hz low-pass on the
  recording when a Web Audio context is already running, otherwise just quieter. The music was also thinned for the
  dialogue: `createNoirAudio({horn: 0.3, pluck: 0.55, level: 0.6})`. None of this has been listened to.

---

## 8. Performance budget

Measured on the latest build (headless): about **3,460 meshes** and **49 point lights** on the street (the diner added one),
plus one directional `key` light used only indoors. Street: about 5,800 draw calls and 1.0 million triangles a frame.
Room 9: about 230 draw calls, 24,000 triangles. Records Office: about 210 draw calls, 29,000 triangles. The interiors are
cheap to draw, but the street's point lights still sit in every lit shader while indoors (their loop cost stays).
Figures before the introduction: about **3,190 meshes** and **47 active point lights**. The **Stats** corner button shows the live
numbers: on the start view it reports roughly **5,300 draw calls and 0.9 million triangles a frame**. That is every mesh drawn
more than once (the colour pass, the normal pass the outlines need, and the shadow map), with nothing culled by distance.
It is a lot for a phone and is the first thing to cut if the frame rate there is poor.

- **Point lights are the scarce resource.** Every lit pixel loops over every point light, and each light uses several shader
  uniforms. 47 is already above the guaranteed minimum for WebGL 2 on weak phones. The last street extension therefore added
  **no** real lights: its lamps and signs fake their light with additive ovals on the ground. Follow that pattern. If you need
  more real lights, cull by distance from the hero first.
- Only one light casts shadows (the moon). Its shadow camera spans the whole street; lengthening the street further will coarsen
  the shadows unless the shadow camera starts following the hero.
- Fill cost is tiny: the scene is drawn about 230 pixels tall whatever the screen size.
- Draw calls: shop bays and car bodies are merged. **People are not** (about 40 meshes each, roughly 60 people). If the
  population grows, merge or instance them.
- Frame rate on a real phone has **never been measured**. All testing was desktop-class or headless. **To measure:** open the
  published page on the phone, tap **Stats**, and read the top-right box (frames a second, worst frame, draw calls, triangles,
  active point lights, GPU name). It refreshes once a second.

---

## 9. Checking your work

There are no unit tests. The working method throughout was: build, load the built file in headless Chromium, read the console,
look at screenshots.

```bash
npm run build
node tools/shot.js            # smoke check: writes shots/*.png, prints page errors, mesh and light counts
node tools/shot.js out --tour # plays the whole chapter by triggering every beat, wide and phone, a shot per step (slow)
node tools/shot.js out --walk # plays key stretches by real clicks on markers: diner booth, passage, stairs (slow)
node tools/shot.js out --guide # checks the wayfinding arrows for every objective, wide and phone (slow)
```

`--guide` asserts that every guide step resolves to a target and a route from every zone, photographs the arrow for each
objective (on screen, off screen, with dialogue, in each setting) and clicks the edge arrow and a chevron for real.

`--tour` proves the story data runs to the title card and gives a picture of every location. It teleports, so it does not
prove the walking. `--walk` does, for the routes it covers.

`window.__city` lets a script move the hero (`__city.adv.teleport(x, z)`), read the story (`__city.story.flags`), switch looks (`__city.setLook(__city.LOOKS[1])`) and inspect the
scene. Headless software rendering runs at a few frames a second, so timed things play slowly there.

`docs/reference/` holds screenshots of the build as handed over (the three looks, a mid-street view, a phone-sized view). Compare
against them after a refactor.

What headless checks **cannot** tell you, and nobody has yet confirmed by hand:

- how the music and rain mix actually sound (levels were measured for clipping, never listened to),
- frame rate on a phone,
- touch input on a real device (pinch, two-finger rotate),
- how the walk cycle, wipers and spray read in motion (only still frames were reviewed).

---

## 10. Publishing

The demo was shared as a hosted single-page artifact on the previous account. That page is private to that account and will not
transfer. To publish again: build, then publish `build/index.html` as a single HTML page on whatever host the new account uses.

If the host applies a content-security policy, the page needs: inline script and style, `data:` audio, WebGL, and (optionally)
`fonts.googleapis.com` / `fonts.gstatic.com`. Audio must start from a user gesture, which the page already handles.

`index.html` carries a `<meta name="claude:search">` description. Keep it truthful when features change.

---

## 11. Assets, licences, network

- **Rain recording**: "Urban Street on a Rainy Afternoon" by Extemporalist, Wikimedia Commons, **CC0 1.0** (public domain).
  A 200 s excerpt, processed. The full 30-minute original is not in the repository; re-download it from Commons if you want a
  different or longer excerpt. The exact ffmpeg treatment is described in `src/audio/CREDITS.md`.
- **Music**: generated by code in this repository.
- **Font**: Special Elite, from Google Fonts (Apache 2.0), loaded at run time.
- **Code**: three.js (MIT) and its example modules. Everything else was written for this project.
- No licence file has been chosen for the project's own code. Decide before making the repository public.

Finding more public-domain audio: most sound libraries were unreachable from the build environment used so far, and Wikimedia
Commons rate-limits automated requests hard. Browsing category pages worked where the search API did not, with pauses between
requests. Many rain recordings on Commons are CC BY-SA, not public domain: check each file's page.

---

## 12. Known issues and rough edges

1. `city.js` is one 380-line file of very long lines. Hard to read, easy to break (see the comment hazard in section 4).
2. (Changed.) She can enter the diner, the passage and two interiors. The other shops are still scenery only.
3. Pathfinding exists only for planned walks (examining a marker, the guide's arrows). A plain tap on the ground still walks a straight line and slides or stops at obstacles.
4. (Fixed.) The story is trigger-driven with flags (section 16). There are no dialogue choices yet.
5. (Fixed.) The sweep is replaced by a short opening settle.
6. The `neon (original)` look is an approximation of the first version, not a restoration of it.
7. Lamps and signs in the outer blocks do not light people, only the ground (faked light).
8. Pedestrians are unaware of the hero, the cars and each other. They can walk through him.
9. If you zoom all the way out near a street end, the edge of the world is visible.
10. (Fixed.) Random content is now seeded: `Math.random` is swapped for a seeded generator (`SEED` at the top of `city.js`) while
    the scene is built and restored before the frame loop. The city is identical on every load. Change `SEED` for a different city.
11. `model-kit.js` contains unused code from the other project (`rifle`, combat stances, a second `beam`).
12. The old flying cars are commented out, not deleted (`flyer` in the street-furniture section).
13. No licence file; no CI.
14. The elevated rail and its trains hide the back of Larkin Passage from the camera. The passage's content was pulled
    forward and walking is limited to z >= -17.6 (`LANE.walkZ0`). It reads as a shallow alley, not a deep one.
15. Painted surfaces (interior walls and floors, the diner floor and sign) are drawn in fixed colours. They pass through the
    palette like everything else but were only looked at in the default look.
16. Pedestrians walk through the diner's street door area and through her, as before.
17. The chapter has no save, and no way back to a line you tapped past. "Start again" on the title card reloads the page.
18. Kerb hops: she hops only when the ground jumps by 0.2 or more. The stairs in the Records Office are climbed by height
    lookup with no stair-climbing animation.
19. `CLAUDE.md` still says the story text is placeholder. It is not any more.

---

## 13. Recommendations before building much more

These are opinions from having built it, in rough priority order.

1. **Split `city.js` into modules before adding an interior.** A natural cut: `world/street.js`, `world/buildings.js`,
   `world/bays/*.js`, `world/traffic.js`, `actors/people.js`, `actors/hero.js`, `camera.js`, `looks.js`, `story.js`, `main.js`.
   Reformat to one statement per line as you go. Do it as a pure refactor with screenshots before and after.
2. **Introduce a scene or "zone" concept.** Going into an office means: a second space with its own collision, lighting and
   camera rules, and a transition. The cheapest honest version is a separate interior scene you cut or fade to, not a hole
   in the existing building.
3. **Replace timed monologue with a small script runner**: a list of beats, each started by a trigger (time, position, entering
   a zone, an interaction) and able to move the camera, lock or release control, and play lines.
4. **Give the hero a proper walkable-area description** (polygons or a grid) and simple pathfinding, so "tap the office door"
   works from across the street.
5. ~~Seed the random generator~~ Done (see section 12, item 10).
6. **Light budget**: add distance culling for point lights before adding any.
7. **Measure on a phone** before committing to more density.

---

## 14. What the owner has asked for and liked so far

Useful context for taste. These are observations from the working sessions, recorded as faithfully as possible.

- The stylised pixel look is the point; keep it. The first all-indigo palette was "hard to read"; pulling colour toward realistic
  materials improved readability. The preferred default is the in-between look, "midnight".
- Wants things switchable in the corner (resolution, look) so versions can be compared, not replaced.
- Asked for street level to be "very detailed", with shop windows you can see into and row houses. Responded well to that.
- Wanted the character's walk slow, plodding, and full of personality.
- Speech bubbles should be stylised but easy to read.
- Monologue tone: an interesting set-up like a film opening, **not too pulpy, not too noir**.
- Disliked synthesised white-noise rain strongly; wanted real, public-domain rain with a long sample. Likes the music.
- Camera: one smooth slow move, not back-and-forth.
- Removed the flying cars "for now": liked how they looked, but they did not feel future enough. Street cars stay.
- Wanted cars with strong headlight cones on the wet road, spray, wipers, and a bus with a modelled interior and passengers.

### Direction for the next phase, as stated by the owner

In this order:

**First: the detective introduction, with a new look and feel.** Turn the demo into the hypothetical opening of a detective
game (crime scenes you poke around in, a story, maybe a small open world). Redesign the detective and move away from "this
classic noir thing" to a different look and feel; which one is undecided and should be proposed. Build a more complete
**introduction chapter**, a vertical slice and a little more, in which the player walks all the way into **the office, fully
modelled**, with the story continuing there. The current story text is placeholder. Later that world grows **upward**, then
outward by a few blocks.

**Then: prototype the engine in other genres**, as small vignettes compared side by side. The owner thinks the engine is strong
and wants to see what else it suits:

1. **World War II, narrative-heavy, with cover mechanics**: "foxhole gameplay", and it tells a story.
2. **Tactical entry strategy**, isometric.
3. **Possibly something else.**

All stay isometric and keep the pixel-art look.

What this means for the code:

- Today only `pixel-look.js` is genre-neutral. The character rig, movement, input, camera follow, story bubbles and sound start
  logic are all inside `city.js` and wired to the street. Several prototypes on one base means lifting those out first
  (see section 13).
- `model-kit.js` already has what a soldier needs (`human()` with `combat`, `kneel`, `run`, `hero`, `reel` stances, two-handed
  weapon IK, `rifle()`), left over from the tactical game this kit was cut from. That is a head start for genres 1 and 2.
- Each genre needs its own palette, built from ramps as `README.md` describes. Daylight and mud are untested ground: every
  palette and look so far is a neon city at night.
- The demo's ground is flat with two kerb heights. Foxholes and trenches need terrain the character can be *below*, and a
  camera that still reads him there.

The brief is in `docs/NEXT_PROMPT.md`.

---

## 15. Work since the handoff

The owner chose the direction **"First light"** for the detective introduction: the end of a night shift, rain thinning toward
dawn. The detective is Ines, who works "discrepancies" for the city Records Office: short, mustard waterproof cape, satchel with
a reflective strap, a brisk bouncing walk. She buys breakfast at the noodle stall, crosses, climbs to a records room above the
laundry, and finds that the one death certificate delivered overnight names the man who just served her. Agreed build steps:

0. Housekeeping: cruiser fix, seeded city, Stats readout. **Done.**
1. New detective and walk, with a **Feel** corner button to swap classic and new. **Done** (Feel swaps only the character so far).
2. Dawn palette, light and weather.
3. Office building front, door, stairwell, grey-box office; indoor camera; rain filtered indoors. This introduces "zones".
4. Story beats triggered by position and actions; new text.
5. The office fully modelled.
6. New music and indoor mix.
7. Tap-to-door pathfinding and polish.

Genre-neutral parts (character controller, camera, story runner, sound start) move out of `city.js` as each step touches them.
`main` now exists (created from the handover commit). Genre prototypes are being built separately under `src/proto/`
(see `docs/PROTOTYPES.md` once present); they do not touch the city demo.


---

## 16. The introduction: "Proof of Life"

The "First light" plan in section 15 was superseded at the owner's request by a full playable introduction. The story is
written in `src/story/proof-of-life.js` and documented in `docs/STORY.md`. In short: Ines Vale works the night desk at the
city Records Office. A proof-of-life form for Odile Brandt, aged 104, leaseholder of Larkin Row, is due at 6:00. If she is
certified alive the street's lease renews; if not, Kestrel Holdings takes the land. It is not a murder mystery. Nobody is
killed. The street has been keeping a dead woman alive on paper for 31 years, and the last eleven forms were signed by
Ines's own predecessor. It ends on a knock at the office door.

Order of play:

1. **Street** (4:40). Opening lines, the Kestrel notice on the near pavement, the bus-shelter regular, the noodle stall.
2. **The corner diner, Brandt's.** Seen from the street through tall glazing; the camera never goes in. Pilar at the
   counter, the GROUND RENT jar, the photographs, the jukebox. Sit in the window booth; Mr. Hale of Kestrel is at the
   next table.
3. **Larkin Passage.** The tailor's window, the stalls, the bins, the bench under the tree.
4. **Hotel, room 9** (cut). The room that is paid for and kept. The hotel's neon sign is outside the window, mirrored,
   pouring pink into the room and failing now and then. Pills, cards, 31 framed rent receipts and one empty nail.
   First twist.
5. **Records Office** (cut): stairwell with mailboxes, sixteen steps, the office. Card cabinets, the file, the tube
   terminal, the desk, the blinds. Second twist, then the knock and the title card.

What was built for it: the diner block and passage replace two towers and their signs (x = 48.5 to 72.5); a street door
for the Records Office; a Kestrel notice; the two interiors; the playable layer; the story runner; the light-as-geometry
kit; indoor sound.

How it was checked, and what was not: section 9. Every location was looked at in still screenshots at 1400x800 and
420x860. Walking by real clicks was checked for the diner booth, the passage and the office stairs. **Motion, sound and
frame rate on a phone have not been judged by anyone.**
