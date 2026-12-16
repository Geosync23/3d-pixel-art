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

## 1. `ww2` — cover

**What it shows.** A field with a shattered treeline, a hedgerow, a broken stone wall, shell craters with standing water,
four dug foxholes with sandbagged parapets, knife-rest obstacles, a burning half-track wreck, a ruined farmhouse in the
haze. One soldier with a rifle. A wounded man sits in the far crater. No insignia, no national symbols.

**Controls.** Tap cover within one bound (about 10 m; small pale diamonds mark it) and he runs to the best slot on it
and gets down. Tap open ground within a bound and he runs there, exposed. Touch and hold (0.22 s or longer) and he fires
at the point under the finger for as long as it is held; a hold on a hostile tracks that man. A tap on a hostile, or on
cover too far for one bound, is a two-round burst. `Reload` and `Dig in` are buttons (digging used to be a hold; the
hold is now fire).

**Mechanic.** Ported from the Dropship cover shooter (`Geosync23/Dropship`: `player.js`, `combat.js`, `enemy.js`,
`cover.js`), without its physics engine.
- `src/proto/ballistics.js` is the collision world: a ground height grid, box blockers with a height, sphere hit
  volumes for chest and head, `raycast`, `losClear`, corner-graph paths. Every round is a ray through it, so the wall,
  the wreck, a parapet or a crater lip really stops a bullet, in both directions.
- `src/proto/firefight.js` holds the cover slots (`makeSlots`, `bestSlot`), the peek solver (`findFirePos`,
  `clearFrom`) and the enemy side (`createFirefight`).
- Cover is low (fire over the top), tall (step out to an edge) or ground (a pit: he lifts to the lip). Choosing a slot
  scores how much of him is hidden from every known threat, whether the slot faces them, and distance from the tap.
- He never fires into his own cover. The solver looks for a position the bore line clears from; if there is none the
  note reads `no clear shot from this cover` and nothing is fired.
- Rifle: 8 rounds, about 3 a second, 2 s reload, spread that grows with heat. Fire on the run is from the hip and
  much wider.
- Five riflemen in field grey and a two-man machine-gun nest. Each rifleman runs move, cover, aim (a blinking marker
  over him is the telegraph), burst, back to cover. A director hands out at most two fire tokens, reshuffles men to
  better slots and advances one at intervals. They fire only at a man they can see, and share what they see and hear.
- Suppression both ways. A round passing within 1.5 m of a hostile keeps his head down and delays his burst; the gun
  pauses while its gunner is suppressed and is silenced when he is down. Near misses on the player raise `pinned`; full
  in the open drives him back to his last cover, full in cover keeps his head down until it drains.
- Health regenerates after 3.5 s without a hit. At zero the screen steps to black and he restarts in the first foxhole.
- A man who is hit drops and lies still. Nothing else.
- Goal unchanged: reach the wounded man (orange marker).

**Below ground.** Foxholes and craters are cut into the height-field. In a foxhole his feet are 1.1 below the surface
and only head and shoulders show; the ground mesh shadows itself, which is what makes the hole read as depth. The wall
of each pit toward the camera is cut back slightly so the view reaches him.

**Palette (27).** mud ×8, olive/khaki ×5, cold sky grey ×7, fire ×5, skin ×2.

**Captions.** First cover, being seen or heard, first near miss, first hostile down, driven back, the clip running out,
first sight of the wounded man, digging, reaching him, the field going quiet. Each fires once, on its event.

**Counts.** About 410 to 420 meshes (tracer, puff and flash pools and seven more figures account for the rise). Point
lights: 1 (the wreck fire) plus one pooled muzzle light shared by every weapon.

**Debug handle.** `__proto.state` has `player`, `enemies`, `gunner`, `covers`, `slots`, `world`, `ff`, and the calls
`orderCover(index)`, `orderMove(x, z)`, `fireAt(enemy | Vector3 | null)`, `reload()`, `finishDig()`. The old
`state.cover`, `state.runTo` and `state.lastCover` are gone.

**Rough.**
- On a phone-width screen the hostiles start off the right edge. Holding toward the edge still fires that way, but you
  cannot pick a man you cannot see. The camera needs to pull back or lead further toward the threat on narrow screens.
- Simplified from Dropship: hitscan rays and boxes instead of a physics engine; single tap instead of double tap;
  bolt-action two or three round bursts for the riflemen; a blinking marker instead of a laser as the telegraph.
- Not carried over: destructible cover, grenades, the dive, hiding unseen hostiles, callouts, ragdolls, sound.
- The telegraph marker is small at 480 lines and easy to miss against the wall.
- Feel (bound length, cadence, how fast `pinned` climbs, enemy accuracy) was tuned by numbers in a headless browser,
  not by playing. Expect to retune.
- No touch device was used; a real mouse press-and-hold was.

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
- The pasture is dark by design, so each man stands in a ring of his speech-bubble colour once found.
- No sound.
