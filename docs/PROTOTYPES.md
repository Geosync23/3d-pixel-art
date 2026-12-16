# Genre prototypes

Three small playable vignettes that put the pixel look to work in other genres. They are quick comparables, not finished
games: one core mechanic each, placeholder text, no sound at all.

| Hash | Vignette | Mechanic |
|---|---|---|
| `#ww2` | A muddy field at overcast dawn, one soldier, a machine gun sweeping from off the right edge | Cover |
| `#breach` | A cutaway single-storey building at night, a team of four | Plan, then execute |
| `#whiteout` | An Antarctic research station in a daylight blizzard, generator down | Visibility and tether |

The corner buttons switch between them by reloading the page with a new hash.

## Build, run, check

```bash
npx vite build -c vite.proto.config.js     # -> build/proto/index.html, one self-contained file, no network requests
node tools/shot-proto.js [outDir] [ww2|breach|whiteout ...]   # headless check and screenshots
npx vite -c vite.proto.config.js           # dev server; open /proto.html#ww2
```

The main demo's `npm run build` is separate and does not touch `build/proto/`.

`tools/shot-proto.js` loads each vignette at 1400x800 and 420x860, reports page and console errors, any network request,
mesh and point-light counts, then drives the mechanic and saves a screenshot of each key state. Real clicks are used for
the first interaction of each vignette and for the whole of the breach plan when the target is on screen; the rest goes
through the debug handle. Software WebGL runs at a few frames a second, so the script advances the simulation itself with
`window.__proto.step(seconds)`. **Motion, timing feel and frame rate cannot be judged from it.**

Debug handle: `window.__proto` is the app (`name`, `scene`, `camera`, `look`, `state`, `time`, `step(seconds)`,
`stats()`, `toScreen(x, y, z)`, `groundAt(clientX, clientY)`, `captionLog`). `state` is the vignette's own state object.

## Files

```
proto.html                page shell: canvas, corner buttons, HUD, caption bubble (system monospace font, no web fonts)
vite.proto.config.js      single-file build to build/proto/, renames proto.html to index.html
src/proto/main.js         picks the vignette from the hash
src/proto/kit.js          the shared, genre-neutral layer (below)
src/proto/palettes.js     the three palettes, as named ramps
src/proto/ww2.js          vignette 1
src/proto/ballistics.js   ww2: collision world and ray casts
src/proto/firefight.js    ww2: cover slots, peek solver, enemy riflemen and their director
src/proto/breach.js       vignette 2
src/proto/whiteout.js     vignette 3
tools/shot-proto.js       headless check
```

Nothing in `src/proto/` imports `src/city.js` (it builds the whole city on import). The vignettes use `src/pixel-look.js`
and `src/model-kit.js` unchanged.

## The shared kit (`src/proto/kit.js`)

Written one statement per line. Nothing in it knows about a particular vignette.

| Export | What it is |
|---|---|
| `createApp(opts)` | Renderer, scene, isometric camera, pixel look, resize, frame loop with `dt`. Returns the app. `app.T(hex)` is the cached lit (toon) material and `app.G(hex, k, fog)` the cached emitter (glow) material. `app.onTick(fn)` registers a per-frame callback `(time, dt)`. `app.step(seconds)` advances the simulation in fixed steps for headless use. `viewHeight` may be a function of aspect ratio. `radialFog: true` measures fog from `app.fogCenter` on the ground instead of from the camera (whiteout). |
| `batcher(parent)` | `box`, `cyl`, `geo`, then `flush()` merges everything that shares a material into one mesh. The same idea as `bayKit` in `city.js`. |
| `heightField(parent, opts)` | A grid mesh whose height and vertex colour come from functions, with `rebuild()`. This is how terrain you can stand below is made: holes are real geometry, and the same height function gives the character his ground height. |
| `groundGlow(color, w, d, opacity, tint)` | The fake light: an oval on the ground. Additive for dark scenes; `tint = true` blends the colour in instead, for bright ground where adding light only clips to white. |
| `pointerInput(app, handlers)` | One finger / left button: `onTap`, `onHold` (every frame while pressed, with seconds held), `onRelease`, and optional drag-to-pan. |
| `cameraRig(app, opts)` | Follows a point with easing, or is nudged by a drag; optional bounds. |
| `character(app, opts)` | Wraps `human()`: tap-to-walk movement with turning and sliding collision, a gait cycle (`walk`, `run`, `trudge`), and stance switching by blending leg and spine angles (`stand`, `combat`, `kneel`, `duck`, `run`, `hero`, `reel`). You supply `groundY(x, z)` and `blocked(x, z)`. Arms holding a weapon keep the pose `human()` solved for them. |
| `caption(app, anchor)` | The typed speech bubble. `say(text)` queues a line; `once(key, text)` says it the first time only. Lines are triggered by events, never by a clock. |
| `hud` | `title`, `hint`, `theme` (CSS colours per vignette), `meter` (stepped blocks), `tag`, `button`, `panel`, `label` (a small numbered disc pinned to a world point). |
| `mulberry32`, `valueNoise` | Seeded random numbers and seeded 2D noise, so screenshots repeat. |
| `blink`, `stepped`, `css` | Stepped on/off, stepped fades, hex to CSS. |

Rules the kit keeps from the main project: lit things are `T`, emitters are `G`, dense detail goes through a batcher,
randomness is seeded, flicker is stepped.

## 1. `ww2` — a small combat module: free movement, cover, fire

> **The fight is now a reusable module.** `src/proto/ww2.js` is a thin host: the field, its looks, the men, the HUD,
> captions and buttons. Everything that happens in the fight is `src/proto/combat/` (`createFight`), described exactly in
> [`docs/COMBAT_MODULE.md`](COMBAT_MODULE.md). The rules below are that module's; the field is handed to it as data
> (cover by index, blockers, six riflemen, one gun with its lane, two waves, objectives `silence` then `reach`).
>
> Since the module: riflemen also shoot at squadmates (always when only a squadmate is in view, 30% of the time when the
> player is too); the fight was retuned for the Thompson and BAR (riflemen 120 hit points instead of 100, six to start
> instead of five, a second wave of three when the gun is silenced as well as the three that come when three are left,
> squad rounds 9 damage instead of 12); the reticle and line of fire are off (`ww2-reticle.js` is kept but not used); and
> every setting (Look, Resolution, Detail, Camera, Orbit style, Sound, Guns) is behind one **Options** button, leaving
> Weapon, Reload, Dig in, Turn and Orbit on the bar.

A three-man section crosses a field under a machine gun and takes its position. About three to five minutes for a person.
Opens in the `bocage` look at 480 lines, high detail (`#ww2`); `#ww2-<look>-<lines>-<hi|base>` picks another
(looks: `dawn`, `bocage`, `winter`, `map`, `newsreel`, `night`; lines: 230, 360, 480, 640).

### Controls

| Input | What happens |
|---|---|
| Short tap on open ground | He runs there (pathed round blockers) and takes a knee. No distance limit. |
| Short tap on cover (blinking pale diamond) | He runs to the best slot of that cover: the one hidden from most threats (Dropship's `orderCover` scoring). |
| Short tap on a hostile | Two aimed rounds. |
| Touch and hold (0.18 s or more) | Fires along that bearing for as long as it is held, from wherever he is: steady from cover, looser kneeling in the open, wild on the run. A press that fired never also moves him. |
| `Reload`, `Dig in` | New clip (2 s). Dig a scrape where he kneels (2.4 s, in the open). |
| `Turn ◀` / `Turn ▶` | Turn the view 45 degrees. Wheel or pinch zooms (0.6 to 1.8). |

### Rules

- **Elevation is automatic** (`setAimAt`, `solveFor`, `visiblePart`). The finger gives bearing and distance only. The hostile
  nearest that line, within 1.4 m either side and anywhere along it, including beyond the finger, is the target; the rifle is
  laid on the part of him that can be seen from the firing position (chest, else head), re-solved every frame. With nobody
  near the line he fires at chest height above the spot touched, never nearer than 4 m.
- **The firing position always clears his own cover** (`findFirePos` in `firefight.js`). In a hole or crater he climbs until
  the bore line clears the lip and parapet (up to 1.25 m), then tries a sidestep along the lip; over low cover he stands or
  stretches, else goes to an edge; at tall cover he steps out at an edge. When a target is given, a position must also show
  some part of him, so the solver keeps climbing until it finds one. Rounds ignore ground and blocks in the first 3 m, which
  that solve has already checked, so spread can never put a round into his own lip. Riflemen and squadmates use the same solve.
- **Symmetry**: `__proto.state.symmetry()` checks every player-side hole and crater against every enemy slot: wherever a
  rifleman has a line to a man firing from the hole, the man has a firing solution back. The driver logs it
  (274 of 274 pairs at the time of writing).
- **The machine gun** owns the northern and middle part of the field (z below 0.6). Standing in that lane during a burst
  fills the PINNED meter fast and he is driven back to his last cover. Its breastwork cannot be shot over from the front;
  it is open on the south side, so the way to silence it is up the south side (second hole, wall, crater, log pile, bag
  walls) and a shot from the flank.
- **Riflemen**: five to start, three more from the road when two are left. Dropship's state machine and squad director
  (move, cover, aim with a warning, burst, back to cover; at most two firing at once; shuffles and advances).
- **The squad**: two squadmates (`Radio`, with a pack and aerial, and `Vance`, pale helmet and bandolier) start in their own
  holes, bound up one at a time after the player settles, never go ahead of him, and give covering fire that suppresses but
  seldom kills (12 damage a round). The player has first call on any cover: a squadmate in it moves out. Riflemen only ever
  aim at the player; a squadmate can still be hit by the gun or a stray round and then stays down in cover, alive.
- **Winning**: silence the gun, then stand where it was (or have no riflemen left). A panel gives time, rounds, hits, times
  hit, restarts and how many of the squad are on their feet, with a Restart button.
- **Losing**: health regenerates after 3.5 s without a hit. At zero the picture fades in steps and he is back in the first hole.

### Reading the fight

- Player: pale cone over his head in cover, hot blinking cone when he can be hit; a ring round his feet. Squadmates: a smaller cone.
- Rifleman about to fire: blinking diamond over him and a short bar from his muzzle toward his target. Suppressed: a pale bar.
- Hostiles off the screen: an arrow on the screen edge (it dims in time with the warning when that man is about to fire).
- Player's line of fire: a blinking pale bar from muzzle to what the rifle is laid on. Tracers, star muzzle flashes, dirt and chips.

### Camera, camera feel and the edge of the world

The camera follows him and leads up to 5 m (8 m on a narrow screen) toward the nearest hostile, with a 0.9 m dead band so a
rifleman shuffling does not drag the view. On a narrow screen it starts turned one step and pulled back, so the enemy side
runs up the screen. Nothing depends on the facing: taps and aim are ray casts through the camera as it is that frame.

**Camera feel** (`src/proto/camera-feel.js`, reusable: `createCameraFeel`, `kick`, `kickAlong`, `setProgress`, `setLead`,
`update`, `apply`). Every channel is a damped spring snapped to exactly zero when small, so the view is perfectly still
when nothing is happening. The `Camera: calm / lively / still` button sets its strength to 0.5 / 1 / 0. Peak amounts at
strength 1 (they scale linearly with strength):

| Event | What the camera does |
|---|---|
| Round passes close | pushed 0.22 m the way the round was going, 0.8° roll, 0.7° orbit; halved in cover, up to 1.4 times when fully pinned |
| He is hit | 0.45 m sideways, 0.3 m down, 2° roll, 1.5° orbit, 2% push-in |
| His own shot | 0.07 m against the shot, 0.4% pull-out |
| Gun firing while he is in its lane | 0.05 m jitter per round, 0.2° roll |
| Gun silenced | 0.4 m down, 1.7° roll, 3% push-in |
| Takes a knee / drops into a hole | 0.10 m / 0.16 m dip |
| Fire held | view leans 2.4 m toward the aim, back when released |
| Getting up the field | a one-way orbit: 12° round, 2.5° of tilt and 3% closer from one end to the other, keyed to the furthest he has reached; walking back does not undo it |

"Orbit" is a small rotation about the point looked at, which slides near things against far things: the part a 2D screen
shake cannot do. A push-in is a zoom pulse, because moving an orthographic camera along its view axis shows nothing.
Springs settle in 0.6 to 1.0 s. `__proto.state.feelTest('near' | 'hit' | 'recoil' | 'burst' | 'thump' | 'dip')` triggers
one; `__proto.state.feel` is the object; `__proto.state.cam.still` says whether anything is moving the camera.

**Orbit** (`feel.orbitShow({ angle, duration, tilt, zoom, stepped })` in `camera-feel.js`; the `Orbit` button, and
`__proto.state.orbit()`). One slow move about the soldier: round to side-on to his advance (a quarter turn from the default
view, which passes through side-on; 78 degrees on a phone, which starts turned), a beat, and back to exactly where it began,
12 s in all, with 4 degrees of tilt and 7% closer at the far point. The fight keeps running at full speed and taps stay
correct throughout. A second click cancels and eases home in 2.5 s. It is not scaled by the camera strength setting.
`Orbit: smooth / stepped` chooses a continuous turn or one quantised to 3 degree steps. Rotation makes pixel art crawl
whichever is used: at the fastest part of the move about a third of all pixels change every frame when smooth, and about
40% on step frames with almost none between when stepped. Neither is clearly better in stills, hence the switch.

**Line of fire and reticle** (`src/proto/ww2-reticle.js`). While the fire is held, and for a moment round a tap-shot:
a trace of chalk dashes on the ground from his feet through the finger and on past it; an aperture sight (ring, front-sight
post, two ears, chalk with a dark edge) at the SOLVED point of aim, which is the visible part of the hostile the automatic
elevation picked, or where the round would land; a thin stake from the trace up to it. States, all stepped: clear (full
ring), blocked (every other arc and a bar: no clear shot from this cover, or pinned), far (thin dim ring: beyond
`S.weapon.range` when the weapon code provides one), reload (the eight arcs fill clockwise). The ring grows with
`S.weapon.spread` when that exists. When the finger is on the hostile or short of him, three chevrons light in turn on the
trace beyond him and he says, once, "Aim past him. Let the sights come back onto him." On a touch screen, when the thumb is
within 70 px of the point of aim, the sight is lifted 86 px up the screen with a tether and a pip on the true point.
`__proto.state.reticle` is what is being shown; `__proto.state.reticleForce = { status, fill }` forces a state for a check.

**Captions** are the kit's compact strip under the speaker (above him when he is aiming down the screen, so never across
his line of fire): bold with a dark edge, a bar in the speaker's colour, a stepped pop when a line starts.
`say.say(text, { who, color, anchor })` tags a squadmate's line with his name and hangs it under him.

**No fog.** Nothing is tinted by distance in any look or at any turn. The field is a clearing (`ringForest`): a forest floor
far wider than the detailed ground, a ten-metre belt of whole trees starting 12.5 m beyond the walkable area (far enough
that trees on the camera's side never cover the fight), then a roof of crowns that gets darker by colour the deeper it
goes. The camera's centre and zoom are clamped. Checked at all eight turns from the corners of the walkable area at the
widest zoom: no end of ground shows. This is a stopgap until the field adopts the shared landscape module.

### Files

- `src/proto/ww2.js`: scene, looks, forest ring, cover, soldier, squad, machine gun, input, camera, win and fail.
- `src/proto/firefight.js`: slots, `bestSlot`, `findFirePos` (with an `accept` test), `visiblePart`, riflemen and director.
- `src/proto/ballistics.js`: the collision world (ground height grid, blocks, hit spheres, `raycast` with `nearFree`, paths).
- `src/proto/camera-feel.js`: the camera feel layer and the show orbit described above.
- `src/proto/ww2-reticle.js`: the line of fire and the reticle.

### Debug handle

`__proto.paused = true` stops the page's own clock so only `__proto.step(seconds)` advances it. `__proto.state` has
`orderCover(cover)`, `orderMove(x, z)`, `fireAt(enemy | point | null)`, `symmetry()`, `win()`, `cam` (`step`, `zoom`),
`player`, `allies`, `enemies`, `gunner`, `covers`, `stats`. `WW2_LOOK=winter node tools/shot-proto.js <out> ww2` runs the
driver in a look.

### Rough

- Riflemen never aim at squadmates, and squadmates do not use the player's first-call rule among themselves beyond slot
  occupancy; two can pick neighbouring slots and overlap a little.
- Cover is still by slot: standing behind something that is not a registered cover gives no slot, though rounds are stopped
  by any block or by the ground.
- The forest ring adds about 250 thousand triangles. Frame rate on a phone has not been measured.
- On a phone the bottom rows of buttons take a fifth of the screen.
- No sound.

### Weapons and rate of fire

The player's weapon is one entry of `PLAYER_WEAPONS` in `src/proto/ww2-weapons.js`, changed with the **Weapon** button or
keys 1, 2, 3. Each keeps its own magazine. The HUD shows its name, rounds and a rate tag.

| | Mode | Rounds a minute | Magazine | Reload | Damage | Spread: cover / kneel / run | Effective range |
|---|---|---|---|---|---|---|---|
| M1 rifle | semi (repeats while held) | 165 | 8, with the ping on the last | 2.0 s | 60 | 0.004 / 0.026 / 0.085 | 60 m |
| Thompson | automatic | 680 | 30 | 1.6 s | 20 | 0.03 / 0.045 / 0.1 | 24 m |
| BAR | automatic | 520 | 20 | 2.8 s | 48 | 0.01 / 0.035 / 0.11 | 50 m |

Squadmates fire an M1 every 0.85 s, riflemen a bolt-action every 1.7 s, the machine gun 500 rounds a minute in bursts.

**How the rate is kept.** A round is due at an exact simulation time (`PL.nextShot`); every round due by the end of a frame
is fired in that frame with its own time, and `60 / rpm` is added, so the remainder carries over. Nothing about the frame, the
camera or the animation decides when a round leaves. Coming up to fire waits once for him to settle and rise; after the first
round of a hold it does not ask again. The same accumulator runs the squad, the riflemen and the machine gun. Before this,
each shooter reset a countdown to a fixed value after firing and fired on the first frame it reached zero, so the real
interval was rounded up to a whole number of frames and changed with the frame rate.

**One sound a round, on time.** Every round passes `fxApi.tracer` with its time; `audio.at(simTime)` turns that into a time on
the audio clock a fixed 90 ms ahead, so a round that fell between two frames is still heard at its own moment. The player's
category has a cap of 24 voices, which a magazine cannot reach, so none of his rounds is ever dropped.

`tools/shot-proto.js` holds each weapon for 3 s at 60 and at 20 frames a second and fails if any interval is more than 2% from
`60 / rpm`. Measured: 0.000% for all three at both rates.

### Sound

Started by the first tap on the field (never by a corner button). **Sound** reads "on" only while audio is really running.
**Guns** cycles `lo-fi` (default) / `heavy lo-fi` / `clean`.

- **Weapons are synthesised**, in the style of the owner's Dropship game (`src/audio.js` there): noise through a sweeping
  filter plus a tone with a falling pitch. `src/proto/ww2-sound.js` holds Dropship's recipes copied line for line
  (`DROPSHIP`) and this game's weapons (`WEAPONS`), each rebuilt in three parts so it cracks: a **snap** (bright noise at
  full level from the first sample, 12 to 25 ms), a **body** (the sweeping noise and a thump falling from about 180 to 55 Hz)
  and a short **tail**. M1: sharp crack with weight, and the ping. Thompson: a lower, drier pop with no tail and a bolt tick.
  BAR: the M1's crack on more low end with a longer tail. Bolt-action and machine gun likewise. Also from Dropship: the whiz
  of a near miss, impacts, the knock of a hit, the reload, the thud of a man going down.
- **Lo-fi bus** (`makeLofi` in `src/proto/audio.js`): band-limit (about 185 Hz to 7.4 kHz at the default), soft clip, coarser
  level steps near the top, one short dulled slap. The snap does not pass it: it takes a bright path round the bus and comes
  forward a little as the amount rises, so the dirt never blunts the crack. One amount, 0 to 1: `audio.setLofi()`.
- **Ambience is a real recording** (`src/proto/audio/field.mp3`, 0.79 MB, public domain, see `audio/CREDITS.md`): birdsong
  with artillery on a distant range, with the voice band filtered out. Ambience is never synthesised.
- **Nothing with people in it**: no voices, no recorded footsteps, no film soundtracks. Footsteps and kit are silent.
- **Engine** (`src/proto/audio.js`, genre-neutral): `synth(recipe, opts)` and `play(pool, opts)`; `clock()` / `at()` for exact
  timing; pan from where the source is on screen; quieter, duller and later with world distance; categories with a level and
  a cap on voices; a muffle for when his head is down; a duck for sudden quiet; beds cross-faded into themselves; one limiter.
  `data:` URIs are unpacked by hand because a hosted page's content policy can block `fetch()` of them.
- **Checking**: `__proto.state.renderWeapons(lofi)` renders each player weapon held for 3 s, then a bolt-action shot and a
  machine-gun burst; `renderSoundDemo(20, 44100, lofi, weapon)` a scripted fight; `renderSingle(key, lofi)` one round. All are
  offline renders returning `{ wav, peak, trace }`.
- **Measured** (one round, at the listener): attack to peak 0.2 to 0.7 ms clean and 0.3 ms lo-fi (was 1.6 and 4.8 ms for
  the previous rifle); crest factor 18 to 20 dB clean and 15 to 18 dB lo-fi (was 14.7 and 10.6). Fights peak near -3 dBFS.
- **Not known**: how it sounds. Recipes and amounts are settings to tune by ear.

## 2. `breach` — plan, then execute

**What it shows.** Five rooms and a corridor, no roof, interior walls cut to 1.1 so every room is open to view, far walls
left tall as a backdrop. Nine doors, two of them from outside. Four operators in dark kit, each with shoulder lights and
a helmet strip in their own colour (cyan, amber, green, violet). Unseen rooms are black. Seen rooms with a lamp turn
warm; seen rooms without one turn blue.

**Controls (plan).** Nothing moves. Tap an operator (or their button), then tap doors and rooms in order. The route is
drawn on the floor in the operator's colour with numbered waypoints. If you tap something that is not next door, the
shortest way through the door graph is filled in. Tap the route's last door again to toggle a hold there (the label
shows `H`). `Undo` removes the last waypoint. Drag to pan (needed on a phone). `Go` starts.

**Execute.** Operators walk their routes, stack on doors in number order, and open them after half a second (the leaf
swings in three steps, with a flash). Anyone held at a door waits for `Release holds`. A room is revealed when an
operator is in it or has a clear line to its centre; a contact is revealed when an operator has a clear line to it within
14 metres. Sight lines are tested against the same wall segments the geometry is built from, and closed doors block.
Hostile contacts are red target silhouettes that fall flat with a flash; people who must not be shot are pale figures
with raised hands and are left alone. When everyone has finished: rooms cleared, time, targets down, unarmed found, and
whether anyone walked into an unseen contact. `Reset` reloads to plan again.

**The catch.** Two hostiles stand in the blind corner beside a door (store room from the corridor, lounge from the
corridor). An operator who first sees a hostile at under 2.6 metres has been surprised and is out (kneels, lights
blink). Both corners can be seen safely from another door, or by a second operator passing the open door at an angle, so
the plan matters.

**Palette (28).** blue-black ×6, neutral interior ×6, warm lamp ×4, four accent ramps ×2, threat red ×2, skin ×2.

**Captions.** Radio lines from whoever did the thing: first route, first hold, first door, first room seen, first
contact, first unarmed, surprise, release, the end.

**Counts.** 254 meshes at the start, 286 with every room shown (the four operators are about 55 meshes each and are not
merged). Point lights: 1 at the start (the lot lamp), 4 with all three lit rooms revealed, plus 1 flash for a few frames.
Operator lights are glow patches and ground ovals, not real lights.

**Rough.**
- Operators do not collide with each other or with furniture, and overlap when stacked.
- A room counts as cleared on first sight of its centre, not when every corner has been seen.
- Operators never miss and are never shot at; a surprise is the only failure.
- Toggling a hold by tapping the same door again is easy to do by accident.
- On a phone the building does not fit and operators are about 13 big pixels tall; pan by dragging.
- `Reset` is a page reload.

## 3. `whiteout` — visibility and tether

**What it shows.** Four prefab huts on stilts with snow on their roofs, a lattice radio mast with a blinking red light, a
snowcat, fuel drums, a line of route flags, six dead pole lamps, two battery beacons, and three guide ropes strung on
posts with two gaps of open ground between them. One figure in an orange parka with a chest lamp.

**Controls.** Tap to walk, or hold to keep walking toward the pointer. Tap a rope post to walk to it and clip on. While
clipped, taps near the line slide you along it; a tap well away from it unclips you.

**Mechanic.** Gusts and lulls alternate every 6 to 9 seconds, changing in quarter steps. In a gust the fog closes to a
few metres around you, the light goes flat, the snow streaks lengthen and you walk at about half speed. The `bearing`
meter holds while you are clipped on or within reach of a lit lamp. In the open in a gust it drains in about four
seconds and your heading starts to wander; at zero the screen blanks and you are back at the last post you passed,
clipped on. Goal: reach the generator shed (cyan light, exhaust stack). The pole lamps and hut windows then come on one
at a time, outward from the shed, and every lamp is a bearing.

**How the whiteout is drawn.** Fog distance is measured on the ground from the player (`radialFog`), not from the
camera, so the scene closes in around him. Lamps, windows, the chest lamp and the mast light are `G` materials with fog
off, so they show through. The outline pass draws silhouettes from depth after fog, which traced every hidden hut, so
its strength is faded out with the gust and crease highlights are off in this vignette.

**Palette (31), the first bright one.** snow ×9 (white down to deep blue-grey, close steps at the top), cold dark ×6,
orange/red ×5, warm lamp ×4, cyan ×3, warning red ×2, skin ×2. Grade: dither 0.012, saturation 1, contrast 1, lift 0.
Lit snow lands on the top two steps and shadow on the third and fourth, without stipple. Light pools use the `tint`
mode of `groundGlow`, because additive light on white snow only clips.

**Captions.** First full gust, first clip, leaving the line in a gust, bearing falling in the open, turned around,
reaching the shed, the last light coming on.

**Counts.** 60 meshes, 67 with the power on. Point lights: 0 until the generator runs, then 6 (one per pole lamp).

**Rough.**
- The station is compact so the routes fit; huts hide what is behind them, and there is no fade for a hut standing in
  front of the player.
- In a lull the lamps' real point lights add almost nothing on white snow; the pools and glowing heads carry it.
- White streaks are invisible against lit snow in a lull; a second, blue-grey set of streaks carries the motion there.
- With outlines faded in a gust, nearby objects lose their ink line too.
- Being put back at the last post is a blank and a jump, not an animation.

## What was checked, and how

The script ran clean at both sizes (no page errors, no network requests, every mechanic reached its end state). The
screenshots that were actually read: at 1400x800, the soldier at the start, running, in a foxhole, behind the wall,
beside the wreck, in a dug scrape, under a burst in the open and at the goal; the breach plan with four routes and a
hold, two points mid-execute and the clean outcome; the station in a lull, clipped on, in a gust on the rope, in a gust
in the open, put back at the post, on the second rope, at the generator, relit in a lull and relit in a gust. At 420x860
only a sample was read: the foxhole and a burst in the open, breach mid-execute and the outcome with two surprises,
the whiteout in a gust in the open and relit. The phone layouts of the other states were not looked at.

Not checked: anything that depends on real time or a real device. Run speed against burst timing, gust rhythm, walk
cycles, door swing, flicker rates, touch input and frame rate on a phone all need a person at a real screen.

---

## `drop`: the night drop (opening of the WWII level "Marvaux Halt")

`#drop`, or the **Drop · jump** button. Source: `src/proto/drop.js` (phases, men, speech, hotspots), `src/proto/drop-plane.js`
(the aircraft), `src/proto/drop-field.js` (the map seen from the air, the pasture, the parachute). Palette `DROP` in
`src/proto/palettes.js`. Options in the address: `drop-480` sets the resolution (230, 360, 480, 640; default 360).

One continuous sequence of about three to four minutes, in three phases with a stepped fade between them:

1. **The aircraft.** A cutaway twin-engine transport: far wall, half the roof, floor, benches, static-line cable, the door and
   its red/green lamp, stores lashed forward, wings, engines with stepped propellers, cloud sliding aft, flak. Five men, each
   with the silhouette cue from `docs/WW2_CAMPAIGN.md`: Reece (the player: pale helmet band), Pryce (cap comforter, big
   haversack), Lofty (tallest, the long gun across his shoulders), Joe (two pale spectacle pixels, lamp box), Taff (shovel
   handle, pale satchel). Tap the `?` marks to look at men and things; after three (or forty seconds) Pryce stands the stick
   up. Then: **Stand up** (button, or tap him), tap the cable to hook up, tap the man in front to check him, walk aft along the
   aisle (tap or hold), the lamp goes green at the marked plate, tap Taff when he freezes in the door (or Pryce puts him out),
   walk to the sill, **Jump**.
2. **The descent.** The country below as a patchwork map that grows and rises as he falls: fields and hedges, the marsh
   shining, the pasture marked with pale corner brackets, the branch line with a train working north, a village with a church.
   Hold on the side you want to drift toward; the wind sets him east. A searchlight wanders the fields (time in it fills
   **Spotted**) and four guns fire straight up in a cycle with a two-second warning (being in a lane while it fires holes the
   canopy: faster fall, less steering, a hard landing). Nothing here can kill him.
3. **The pasture.** He lands where he steered to. **Cut away**, then walk (tap or hold) and use **Click**: any man within
   hearing answers "click-clack" and shows himself. Lofty is by the north ditch near the weapons container with its blinking
   lamp, Taff is in a hole at the marsh edge, Joe is hung up in the west hedge (**Cut him down**), and Pryce waits at the gap
   in the east hedge and answers only when the other three are in. Being spotted on the way down puts the others further off
   and shortens how far a click carries; a holed canopy or a wet landing slows him at first. Forming up at the gap ends on a
   card: "Move in, to be continued", with what happened on the way down.

**Turn left / Turn right** rotate the camera 45 degrees at a time in every phase.

### How it is lit

The cabin is the one place in the prototypes that leans on real lights, because the colour change is the scene: one lamp by
the door and one fill on the open side, both the lamp's colour, plus a short flak pulse (three point lights at most). Every
cabin surface is plain olive or steel, so the palette snaps the whole cabin onto the `red` ramp and then onto the `green`
ramp. The descent and the pasture use no point lights: water, tracer, fires, the searchlight disc and the container lamp are
emitters or additive patches.

### Debug handle

`__proto.state.goto('plane' | 'descent' | 'field', opts)` jumps to a phase (`field` takes `{ x, z, hard, spotted }`).
`state.tapSpot(id)`, `state.skipTalk()`, `state.actions.{standUp, jump, cutAway, click}`, `state.descent`, `state.field`,
`state.men`. `tools/shot-proto.js <outDir> drop` drives the whole sequence.

### Rough

- All lines are provisional: they were taken from `docs/WW2_CAMPAIGN.md` while it was being revised. Nothing in this vignette
  says more about the mission than the men are told (stop the 05:10 at Marvaux Halt by blowing the points).
- The men are about 45 unmerged meshes each (the same `human()` rig as elsewhere).
- Walking in the aircraft is a clamp along the aisle, not collision: he cannot pass the man in front.
- The other four canopies in the descent hold station round him; they do not really steer or land.
- The pasture starts dark, so each man stands in a ring of his speech-bubble colour until the light comes up (the rings
  go at about two thirds of the way through the sunrise).
- The descent map still shows the first pasture layout (two straight ditches); the pasture itself was rebuilt since.
- No sound.

### The pasture since the landscape and daylight modules

The pasture is now described with `landscape.js` and lit by `daylight.js` (both below). It has rolling relief, a flooded low
corner fed by a drain, a hedgebank with a gate dividing the pasture from standing wheat and a stubble field, a farm track
through the gate that leaves through the trees (that is "the gap"), a footpath, and forest on every side. Lofty and the
weapons container are down in the wheat (a man kneeling in it is hidden until he answers a click or you are close), Taff
is in a hole at the edge of the flood, Joe is hung up in the trees to the west, Pryce is where the track enters the trees.

He lands at night. From the moment he is on the ground a sunrise runs for about 75 seconds: night, blue hour, a rose and
magenta stage, gold raking light with long shadows, clear early morning. It holds back if he has not moved (it will not get
far ahead of the regroup), creeps if he dawdles, and each man found pulls it on, so the squad forms up in full morning light.
`__proto.state.setClock(v)` scrubs it (0 night .. 1 morning; `null` lets it run), and `state.goto('field', { clock })` starts
the pasture at a given stage.

---

## `landscape.js`: countryside for a wide linear level

`createLandscape(app, { bounds, margin = 32, cell = 0.5, slab = 40, tones, seed, forest = true })` returns `L`. Describe the
sandbox, then `L.build()`. Points are `[x, z]`; a list is smoothed into a curve. Rects are `{ x0, x1, z0, z1 }`.

| Call | What it makes |
|---|---|
| `L.roll({ amp, scale, detail })` | rolling ground |
| `L.knoll(x, z, r, h)` · `L.hollow(x, z, r, depth, { rx, rz, wet })` | a rise; a dip (a pond if `wet`) |
| `L.ditch(points, { width, depth, wet })` | a cut drain with water in the bottom |
| `L.sunkenLane(points, { width, depth })` | a lane worn down below the fields, a lip each side |
| `L.embankment(points, { height, top, slope })` | a railway embankment; negative height is a cutting |
| `L.path(kind, points)` | `'track'` (twin ruts), `'footpath'`, `'lane'` (metalled, crowned), `'rail'` (ballast, sleepers, rails): a ribbon with its own cross-section, the ground cut slightly beneath it |
| `L.field(kind, rect, { along, height })` | `'wheat'`, `'stubble'`, `'plough'` (real ridges), `'roots'`, `'pasture'`, `'orchard'`, `'plots'` |
| `L.boundary(kind, points, { gaps: [{ at, width, gate }], trees })` | `'hedgebank'` (bank is real relief; solid), `'wall'` (solid), `'wire'` |
| `L.scatter({ density })` | tufts, flowers, stones, fallen branches, reeds, placed by the tone of the ground |
| `L.tree(x, z, h, opts)` · `L.batch(x)` | plant one tree; the batcher for your own props at x (merged and culled with the rest) |
| `L.build()` | ground, paths, fields, boundaries, water, scatter, and the forest that closes every side |

After `build()`: `L.heightAt(x, z)` (the same function the ground was built from: hand it to `ballistics.js` and to
characters), `L.blocked(x, z)`, `L.slow(x, z)`, `L.cropAt(x, z)` (height of standing crop: 1.15 m of wheat hides a kneeling
man), `L.toneAt(x, z)`, `L.clampTarget(v)`, `L.maxView(aspect)`, `L.edgeFree()`, `L.stats`, `L.water` / `L.glint` /
`L.wet` (for the daylight clock and mist), `L.group`.

`tonesFor(P, { snow })` makes the tone table from any palette with the WWII ramps (every look in `WW2_LOOKS`, and
`daylight.js`'s `MORNING`). Every colour the module uses comes from that table.

**Crops that part and bend.** Wheat stays merged; every vertex of a stalk carries `aRoot` (where the stalk stands and how
tall it is). A small texture over the whole landscape (one cell per 0.4 m) holds a push and a flattening per cell, updated on
the CPU eight times a second: `L.disturb(x, z, radius, strength, flatten)` once a frame per figure, or `L.trackFigure(fig)`
to follow a kit character (a kneeling one presses a smaller, flatter patch). The vertex shader leans each stalk away from
whoever is in it. Stalks spring back in about a second; the flattening fades over several, so a trail shows where someone
went. The same lines are patched into the normal material the outline pass uses, so the ink follows the bent stalk. Any
number of figures can be tracked (32 disturbances a frame). Only wheat reacts; tufts, roots and reeds do not.

**Edges.** The ground and a forest belt run `margin` metres beyond the walkable bounds on every side. Nothing in the belt is
taller than its distance from the sandbox divided by 1.9, so the trees on the camera's side never hide a man standing at
the very edge, and the trees on the far side still fill the frame to its top. `L.maxView(aspect)` is the largest view
height that keeps every screen corner on built ground from any rotation; `L.edgeFree()` tests it.

**Cost** (the `fields` scene, 116 x 70 m plus margin): about 566,000 triangles in 137 meshes (ground about 113,000 of
them, in slabs; the rest is crops, hedges and forest). A frame draws about 300 to 400 calls and 1.3 to 1.8 million
triangles across the look's three passes (shadow, colour, normal). Small plants do not cast shadows. Nobody has measured
this on a phone.

## `daylight.js`: a clock for a scene

`createDaylight(app, { sun, hemi, water, glint, mist, keys = SUNRISE, steps = 72 })` returns `day`; `day.set(0..1)` and,
each frame, `day.follow(target, t)`. A keyframe holds a full 32-colour palette built from ramps (the WWII ramps plus a
five-step `dawn` ramp), the sun (colour, strength, elevation, bearing), the hemisphere light, the background colour,
and the colour of water and mist. Neighbouring keys are blended entry by entry and the picture re-snapped in 72 steps over
the whole run, never smoothly. The scene's own colours do not change: author it in `MORNING` and let the light and the
palette make the night. `layMist(app, L, { extra })` lays mist over a landscape's water and any extra low ground: separate soft-edged patches lying
in the hollows, not a wash. Neither module uses scene fog: distance never tints the field, and the level's edges are hidden
by the forest alone.

## `fields`: the reference landscape

`#fields`, or **Fields · land**. Options: `fields-bocage-480` (any look in `WW2_LOOKS`; 230, 360, 480 or 640 lines).
A compact stretch of the corridor, 116 m by 70 m: wheat (two fields), roots, plough, stubble (two), vegetable plots, an
orchard, a pasture with a pond, two men walking a beat across the first wheat field (to show trails), a sunken lane that is the main line, a farm track with a level crossing, a footpath, a
railway on an embankment along the north side, hedgebanks with gates, dry stone walls, post and wire, a drain, and forest
all round. Tap or hold to walk; **Kneel / stand** shows the wheat hiding him; **Turn left / right**, **Look**, **Resolution**.
`__proto.state.view(x, z, turns)` places him and turns the camera for checks.

Rough: the deep forest is crowns only, with dark
floor showing between them; gates are always half open; paths have no junction pieces where they meet.
