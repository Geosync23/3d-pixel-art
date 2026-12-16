# Handoff: the neon-street demo

This document is for whoever picks the project up next, person or AI agent. It assumes you have the repository and nothing else:
no chat history, no access to the previous account's published page, no memory of why things are the way they are.

Read this file, then `README.md` (the rendering look and its art rules), then skim `src/city.js` top to bottom once.
`docs/NEXT_PROMPT.md` holds the brief for the next phase of work.

---

## 1. What this is

A browser tech demo: a rain-soaked street in a near-future city, rendered in real 3D with three.js and presented as pixel art.

- You walk a man in a trench coat along the street (tap a spot, or press and hold).
- His thoughts type out in speech bubbles: a short story opening. Two openings exist; both are placeholders.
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
index.html            page shell: canvas, corner buttons, speech-bubble markup and all CSS
src/
  city.js             THE DEMO. Scene, shops, traffic, people, hero, camera, looks, story, sound wiring. ~380 very long lines.
  pixel-look.js       the rendering look: post-process pipeline, palettes, toon/glow materials, iso camera, beam, rain streaks
  actors/detectives.js  the two playable characters and their walks (knows nothing about the street)
  model-kit.js        modelling helpers: lathed posable human, rounded boxes, canvas textures (plus unused soldier-game parts)
  noir-audio.js       generated music (Web Audio, no samples)
  rain-audio.js       recorded-rain player with cross-fade looping
  audio/rain.mp3      the rain recording (CC0)
  audio/CREDITS.md    source and licence of the recording
tools/shot.js         headless smoke check and screenshots
docs/HANDOFF.md       this file
docs/NEXT_PROMPT.md   brief for the next phase
build/index.html      last build, committed
README.md             the look kit: API, how the pipeline works, art rules
CLAUDE.md             short standing notes for AI agents working here
```

### Code style you will meet

`city.js` is written dense: many statements per line, short helper names, long lines. That was a deliberate trade for speed while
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
street stall in front), **arcade** (6.5), clinic + pawn (18), tattoo + laundry (30.5), three row houses (43), bar + tattoo (55),
three row houses (67), arcade (79), clinic + row house (91). The hero starts at x = 0.5 on the near pavement.

There is exactly one hotel, on purpose: a story line refers to "the hotel across the street" and "the clerk behind the desk".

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
- **He cannot enter buildings.** Shop interiors are scenery only; the collision bound stops him at z = -7.1.

### Input and camera

- Left button or one finger is the hero's: tap sets `goal`; while held, `goal` is recomputed every frame from the pointer, so he
  keeps walking as the camera follows.
- OrbitControls is reconfigured so right-drag or two fingers rotate, wheel or pinch zooms, and panning is off.
- The camera follows the hero by moving target and position together.
- **The sweep**: `orbit(t)` rotates the camera about the target from azimuth `AZ0 = -1.2` to `AZ1 = +1.2` radians, eased, over
  80% of the first story's duration (`STORY_END`), then stops. It is applied as a per-frame delta, so manual rotation adds to it.
  It runs once; replaying a story does not rerun it.

### Story bubbles (`STORIES`, `storyTick`, `#say` in `index.html`)

- `STORIES[0]` is the train story (plays first), `STORIES[1]` the envelope story. The corner button switches and replays.
- Lines type at 30 characters a second and hold for `2.0 + 0.04 × length` seconds.
- The bubble is an HTML element positioned each frame by projecting the hero's head to the screen. The untyped remainder of the
  line is rendered invisibly so the bubble does not resize as it types.
- Timing is by wall-clock only. Nothing is tied to where he is or what he does. For a real introduction this needs to become a
  trigger-driven sequence (section 13).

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

---

## 8. Performance budget

Measured on the last build: about **3,190 meshes** and **47 active point lights**. The **Stats** corner button shows the live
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
node tools/shot.js            # writes shots/*.png, prints page errors, mesh and light counts
```

`window.__city` lets a script move the hero (`__city.H.x = 40`), switch looks (`__city.setLook(__city.LOOKS[1])`) and inspect the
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
2. The hero cannot go indoors; interiors have no floor collision, no doors that open, no camera handling for being inside.
3. No pathfinding. Tapping behind an obstacle makes him slide or stop.
4. The story is two placeholder monologues on a timer. No triggers, no choices, no state.
5. The camera sweep is hard-wired to the first story's length and runs once.
6. The `neon (original)` look is an approximation of the first version, not a restoration of it.
7. Lamps and signs in the outer blocks do not light people, only the ground (faked light).
8. Pedestrians are unaware of the hero, the cars and each other. They can walk through him.
9. If you zoom all the way out near a street end, the edge of the world is visible.
10. (Fixed.) Random content is now seeded: `Math.random` is swapped for a seeded generator (`SEED` at the top of `city.js`) while
    the scene is built and restored before the frame loop. The city is identical on every load. Change `SEED` for a different city.
11. `model-kit.js` contains unused code from the other project (`rifle`, combat stances, a second `beam`).
12. The old flying cars are commented out, not deleted (`flyer` in the street-furniture section).
13. No `main` branch; no licence file; no CI.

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
