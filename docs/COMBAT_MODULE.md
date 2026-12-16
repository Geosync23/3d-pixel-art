# The combat module

`src/proto/combat/` is a cover-and-fire fight that a level can start on its own ground and throw away afterwards. The WWII
tab of the prototypes page (`src/proto/ww2.js`) is nothing but a host for it, so there is one code path: what plays there is
what a level gets.

```
src/proto/combat/index.js    createFight(app, opts): the fight
src/proto/combat/cover.js    cover descriptions, coverFromLandscape(features, o), PROP_COVER
src/proto/combat/camera.js   createFightCamera(app, fight, opts): optional follow camera with turn, zoom, feel, edge arrows
src/proto/combat/hud.js      createFightHud(fight, opts): optional small HUD that needs nothing from the page
src/proto/firefight.js       the rules it runs on: slots, firing positions, riflemen, the squad director
src/proto/ballistics.js      the collision world: rays against ground, boxes and people; walking round boxes
src/proto/camera-feel.js     the camera-feel object the fight feeds
src/proto/ww2-weapons.js     the weapon table (M1, Thompson, BAR)
src/proto/ww2-sound.js       createWw2Sound: the sound object the fight calls
```

Everything exported from the first four is re-exported by `combat/index.js`.

## Who owns what

| The level (host) owns | The fight owns, from `createFight` to `dispose()` |
|---|---|
| the ground and scenery, and `heightAt(x, z)` | a collision world built from `heightAt`, the blockers and the cover |
| the player's and squadmates' characters (kit `character()`), lent to the fight | cover slots; who is in which |
| the look of the enemy (a `makeEnemy` factory) | the riflemen, their director, the machine guns, reinforcement waves |
| the camera (or `createFightCamera`) | the squad's fighting: bounding up behind the player, covering fire, wounded not dead |
| the HUD (or `createFightHud`), captions, buttons | the player's controls in a fight, suppression, health, going down and getting up |
| the sound object, started by its own gesture rule | tracers, muzzle flashes, dirt and chips, one pooled muzzle light, one light per gun |
| when the fight starts and what happens when it ends | the markers that make it readable; a camera-feel object |

`dispose()` removes every mesh, light, listener and DOM node the fight added, takes the enemy characters off the scene and
out of the frame loop, and hands the borrowed characters back **where they stand**, on their feet, with the ground function,
`blocked`, stance, gait, speed and facing they arrived with.

## A minimal host

```js
import { createFight, createFightCamera, coverFromLandscape } from '../proto/combat/index.js';
import { createWw2Sound } from '../proto/ww2-sound.js';
import { character } from '../proto/kit.js';
import { rifle, makeCtx } from '../model-kit.js';

// the level already has: app (kit createApp), L (a landscape), player and squad characters
const bounds = { x0: 40, x1: 90, z0: -14, z1: 14 };
const covers = coverFromLandscape([
  { kind: 'wall', points: [[52, -10], [54, 8]], gaps: [{ at: 0.5, width: 3 }] },
  { kind: 'ditch', points: [[46, -12], [46, 12]] },
  { kind: 'cart', x: 60, z: 3, yaw: 0.4 },
  { kind: 'hayrick', x: 72, z: -5 },
  { kind: 'foxhole', x: 43, z: 0, id: 'start' },
], { heightAt: L.heightAt, axis: { x: 1, z: 0 }, bounds });

let fight = null;
const snd = createWw2Sound({ app, player: () => player, muffled: () => (fight ? fight.muffled() : 0) });
fight = createFight(app, {
  heightAt: L.heightAt,
  blocked: L.blocked,                 // optional: the level's own no-go test (hedgebanks, water)
  bounds,
  axis: { x: 1, z: 0 },
  covers,
  player: { ch: player, start: covers.findIndex((c) => c.id === 'start') },
  squad: [{ ch: joe, name: 'Joe', color: '#b0bcc2' }, { ch: taff, name: 'Taff', color: '#7c8654' }],
  makeEnemy: (kind, x, z) => character(app, { x, z, scale: 1.2, build: BUILD, mats: fieldGrey, gun: rifle(makeCtx(new THREE.Group()), gunMats), stance: 'kneel', gait: 'run', speed: 4.3 }),
  enemies: [{ at: { x: 70, z: -3 } }, { at: { x: 74, z: 4 } }, { cover: 9 }],
  waves: [{ when: { remaining: 1 }, from: [[88, -2], [88, 5]] }],
  objectives: [{ type: 'eliminate' }],
  weapon: 'thompson',
  onDown: 'drag',
  sound: snd,
  bark: ({ text, who }) => talk.say(who ? who.name : 'you', text),
});
const stop = app.onTick((t, dt) => fight.update(dt));
fight.on('won', () => {
  // not inside update: dispose on the next frame
  requestAnimationFrame(() => { fight.dispose(); app.ticks.splice(app.ticks.indexOf(stop), 1); });
});
```

## What the host must provide

- **`app`**: the kit's `createApp` object. The fight uses `scene`, `camera`, `canvas`, `T(hex)`, `G(hex, k)`, `rng` (seeded,
  with `.range(a, b)`), `time` (advanced by the app's frame loop), `groundAt`, `toScreen`, `pick`, `ticks`.
- **`heightAt(x, z)`**: the ground. A man in a hole, a ditch or behind a bank is protected because rays are marched against
  this function, so relief must be real in it. It is sampled once into a 0.25 m grid over `worldArea` (default: `bounds`
  grown by 8 m); call nothing if the ground changes except through `dig`.
- **Characters** made with the kit's `character(app, {...})`. Give them a rifle (`gun: rifle(...)`) or the firing stance
  holds nothing. The fight sets their `groundY`, `blocked`, `gait` (`run`), `speed`, `stance` and `faceYaw` while it has them.
- **`makeEnemy(kind, x, z)`**: returns a new kit character for `'rifleman'` or `'gunner'`. The fight positions it, fights
  with it, and removes it on `dispose()`.
- **`fight.update(dt)`** once a frame from an `app.onTick` handler (so `app.time` has advanced).
- A **sound object** with the methods of `createWw2Sound` (`shot`, `impact`, `nearMiss`, `hurt`, `reloadStart`, `reloadEnd`,
  `clipOut`, `settle`, `down`, `gunSilenced`, `contact`, `won`, `restart`, `tick`), or nothing for silence. The fight calls
  `sound.tick(dt, app.time)` itself; pass `tickSound: false` if the level already does. Starting audio from a gesture is
  the host's business (`snd.audio.attach(...)`).

## Options of `createFight(app, opts)`

| Option | Meaning |
|---|---|
| `heightAt` | required, see above |
| `bounds` `{ x0, x1, z0, z1 }` | required: where the player and squad may go |
| `enemyBounds` | where riflemen may go (default `bounds`) |
| `worldArea`, `worldPad`, `cell` | the area and grid of the collision world's ground |
| `blocked(x, z)` | extra no-go test of the level's (nobody walks there, no slot is placed there) |
| `axis` `{ x, z }` | unit vector from the player's side toward the enemy's. Default `+x`. Riflemen never take cover beside or behind the player along it; squadmates never go ahead of him along it |
| `blockers` `[{ x0, x1, z0, z1, h, solid }]` | boxes that stop rounds, `h` above the ground at their centre. `solid: false` stops rounds but not men |
| `covers` | cover descriptions, below. Indexes into this array name cover everywhere else |
| `player` `{ ch, start, speed }` | `start`: an index into `covers` (he begins in it), `{ x, z }`, or omitted (where he stands) |
| `squad` `[{ ch, name, color, start, speed }]` | squadmates. `start`: a cover index, or omitted (where he stands; he bounds to cover near the player) |
| `makeEnemy` | required if there are enemies |
| `enemies` `[{ cover }` or `{ at: { x, z } }, hp]` | riflemen in place at the start. `cover: i` puts him on the defender's side of that cover |
| `guns` `[{ at, muzzle, lane, over, hp, damage, burst, rest, first }]` | crewed machine guns. `lane` is the rectangle the gun owns: it sweeps across the lane's short side in bursts (`burst` seconds, default 1.5 to 2.1) with rests (`rest`, default 2.8 to 3.8; `first` before the first). Standing in the lane during a burst pins the player fast. Give it a breastwork with `blockers` |
| `waves` `[{ when, from, line, required }]` | reinforcements. `from`: `[[x, z], ...]`, one rifleman each, entering there. `when`: `{ remaining: n }` (riflemen left), `{ time: s }` (since first input), `{ gunsSilenced: true }`, or omitted (only `fight.callWave(i)`). `required: false` lets an `eliminate` objective finish without it |
| `objectives` | below. Default `[{ type: 'eliminate' }]` |
| `weapons`, `weapon` | weapon table (default `PLAYER_WEAPONS`) and the starting key. Keys 1 to n switch (`keys: false` to turn off) |
| `onDown` | `'restart'` (default): fade, and he is back where the fight began with full health. `'drag'`: a squadmate who is still up has pulled him into the last cover he held, at 60% health; with nobody up it is a restart |
| `dig(x, z)` | called when he finishes digging in: reshape the ground there. The fight then re-samples the ground and makes the scrape cover. Omit to disable `fight.dig()` |
| `sound`, `tickSound` | see above |
| `bark({ key, text, who, once })` | every line anyone says. `who` is `null` for the player or the squadmate object (`name`, `color`, `ch`). Lines marked `once` are only ever sent once per key |
| `lines` | replace any of the built-in lines by key (`near`, `nearCover`, `alert`, `heard`, `enemyDown`, `cover`, `coverGround`, `goal`, `clip`, `pinned`, `dig`, `restart`, `dragged`, `wave`, `gunSilenced`, `quiet`, `allyHit`, `covering`, `bound0`, `bound1`); a wave's `line` names its key. An empty string silences a line |
| `colors` | hex colours of what the fight draws: `tracerPlayer`, `tracerEnemy`, `flash`, `flashLight`, `dirt [2]`, `chip [2]`, `warn`, `pale`, `squad`, `hot`. Defaults are the WWII ramps; use the level's palette so they land on its ramps |
| `feel` | camera-feel strength 0..1 (default 0.5); or `feelObject` to share one |
| `markers: false` | no cover diamonds, no cones over heads, no foot ring, no goal marker (warnings over riflemen stay) |
| `input: false` | the fight attaches no pointer listeners; the host calls `fight.tap(x, y)`, `fight.hold(x, y)` every frame the finger is down past 0.18 s, and `fight.release()` |
| `tuning` | numbers, below |

### Cover descriptions

```js
{ kind, ground: true, x, z }                          // protection is the ground itself: one slot at (x, z)
{ kind, fp: { minX, maxX, minZ, maxZ }, h, tall }     // a box: slots round it, and a blocker of height h
```

Optional on either: `id`, `goal` (hot marker; the player says the `goal` line on reaching it), `noEnemy`, `noPlayer`,
`solid: false`, `block: false` (the host passed a blocker for it already). `tall` means a man cannot fire over it and goes
to an edge instead; use it above about 1.4 m. Low boxes get a slot per 1.15 m of each side, tall ones a slot per side.

### `coverFromLandscape(features, { heightAt, axis, bounds })`

Restate what the level told the landscape and get cover descriptions back. The landscape does not expose its features, so
the level passes the same points again.

| Feature | Becomes |
|---|---|
| `{ kind: 'wall', points, height = 1.1, thick = 0.6, gaps }` | low boxes 1.2 m long following the line; fired over |
| `{ kind: 'hedgebank', points, height = 2.4, thick = 1.6, gaps }` | tall boxes; fired round, so only at its ends and gaps |
| `{ kind: 'ditch' / 'sunkenLane', points, every = 3 }` | ground cover every 3 m along its bed |
| `{ kind: 'embankment', points, every = 3.5, drop = 1.15 }` | ground cover on the friendly slope (the side away from `axis`), 1.15 m below the crest |
| `{ kind: 'foxhole' / 'crater' / 'hollow', x, z }` | ground cover at the point |
| `{ kind: 'building', rect, height = 3.2 }` | one tall box |
| `{ kind: 'trough' / 'cart' / 'hayrick' / 'wagon' / 'logs' / 'bags' / 'crate' / 'wreck' / 'ruin', x, z, yaw }` | a box of the size in `PROP_COVER`, bounding the turned prop |
| anything with `fp` or `ground: true` | passed through |

`gaps` are `[{ at: 0..1, width }]` along the line, as the landscape takes them. Extra keys `id`, `goal`, `noEnemy`,
`noPlayer` are carried onto every piece. Ground cover only protects if the relief is deep enough in `heightAt`: a man kneeling
is checked 0.6 m above the floor of the hole, so a ditch needs about a metre of depth and steep enough sides.

### Objectives

In order; the fight is won when the last is done. Each completion emits `objective`.

| Objective | Done when |
|---|---|
| `{ type: 'eliminate', guns }` | no riflemen left, no required wave uncalled, and (unless `guns: false`) every gun silent |
| `{ type: 'silence', gun }` | that gun (index), or every gun, is silent |
| `{ type: 'reach', x, z, r = 3.2, orClear }` | the player is within `r`; with `orClear`, also when nobody is left. A hot marker shows the place |
| `{ type: 'hold', seconds }` | that long has passed since the objective began |
| `{ type: 'protect', who, seconds }` | `who` (a squadmate's name or character) has not gone down for `seconds`, or, with no `seconds`, until nobody is left. If he goes down the fight is `lost` |

### Tuning

`tuning: { playerHp 100, regenAfter 3.5, regenRate 20, enemyHp 100, enemyDamage 12, boltEvery 1.7, allyChance 0.3,
squadDamage 12, squadEvery 0.85, squadHp 100, gunDamage 9, gunEvery 0.12 }`.

Weapon damage, rate, magazine, spread and recoil are in `ww2-weapons.js`.

## What comes back

`fight.on(name, fn)`:

| Event | Data |
|---|---|
| `contact` | `{ seen }`: the enemy has seen or heard the section |
| `pinned` / `unpinned` | the player's suppression reached full / eased |
| `hit` | `{ who, hp }`: `who` is `null` for the player, or the squadmate |
| `manDown` | `{ who }`: the player (`null`) or a squadmate. A squadmate stays down in cover, alive |
| `recovered` | `{ dragged }`: the player is up again |
| `enemyHit`, `enemyDown` | `{ enemy, byPlayer }` |
| `gunSilenced` | `{ gun, index }` |
| `reload`, `weapon` | `{ weapon }` |
| `wave` | `{ index, count }` |
| `cover` | `{ cover }`: the player reached cover |
| `objective` | `{ index, type }` |
| `won` | `{ shots, hits, taken, restarts, seconds, squadUp, squad }` |
| `lost` | `{ why }` (only a failed `protect`) |
| `note` | short status text (`'hit'`, `'no clear shot from this cover'`, `'pinned · wait for the gap'`), `''` when it clears |
| `bark` | `{ key, text, who }`, the same as the `bark` option |
| `dug` | `{ cover }` |

`fight.state` (a fresh plain object each read): `mode` (`free`, `driven`, `down`, `won`, `lost`), `paused`, `time`, `hp` 0..1,
`pinned` 0..1, `pinnedDown`, `inCover`, `exposed`, `cover`, `weapon`, `ammo`, `reloading`, `hostiles`, `gunsUp`,
`gunFiring`, `inLane`, `squad [{ name, state, down, hp }]`, `objective`, `objectives`, `note`, `stats`.

Methods: `update(dt)`, `pause()` / `resume()` (nobody thinks, fires or walks, and the pointer is ignored), `dispose()`,
`tap(x, y)`, `hold(x, y)`, `release()`, `orderCover(cover)`, `orderMove(x, z)`, `fireAt(enemy | point | null)`, `reload()`,
`setWeapon(index | key)`, `dig()`, `callWave(i)`, `win()`, `symmetry()`.

For the host's camera, captions and sound: `feel`, `targets()` (live hostiles, each with `.ch`), `exposed()`, `inLane()`,
`muffled()` (0..1), `aimScreen()` (screen point his fire runs toward, or `null`: keep captions off it), `aimLead()`,
`progress()` (0..1 up the axis). Also `world`, `covers`, `slots`, `bounds`, `axis`, `player`, `soldier`, `squad`, `enemies`,
`guns`, and `S` (the fight's whole working state, for debugging and headless checks; not a stable interface).

## The camera and the HUD (optional)

`createFightCamera(app, fight, { clamp, zoom, lead, arrows, arrowColor, heightAt })` gives `update(dt)` (call after
`fight.update`), `turn(±1)` (45 degree steps), `zoomBy(k)`, `orbit()`, `dispose()` and `CAM` (`step`, `zoom`, `still`,
`orbitStepped`). It follows the player, leads toward the nearest hostile with a 0.9 m dead band, applies the fight's camera
feel, and draws edge arrows for hostiles off screen. A level with its own camera does this instead, each frame:

```js
fight.feel.setProgress(fight.progress());
fight.feel.update(dt);
fight.feel.apply(camera, target, offsetFromTarget, zoom);    // in place of positioning the camera itself
```

`createFightHud(fight, { parent, accent })` makes a small panel (health, pinned, weapon and rounds, hostiles, gun, note) with
its own elements; call its `update()` each frame and `dispose()` at the end. Or read `fight.state`.

## Rules worth knowing before designing a fight on it

- **Controls**: a short tap on ground runs there and he takes a knee; a tap on cover runs to its best slot (hidden from most
  threats); a tap on a hostile fires `weapon.tap` aimed rounds; a press held past 0.18 s fires along that bearing for as
  long as it is held and never also moves him. Elevation is automatic: the hostile nearest the line through the finger
  (1.4 m either side, including beyond the finger) is the target, and the rifle is laid on the part of him that shows.
- **Firing positions always clear the shooter's own cover**: up out of a hole (to 1.25 m, then a sidestep along the lip),
  over low cover, round the edge of tall cover. If there is none: the note "no clear shot from this cover".
- **Riflemen** move, take cover, aim (a blinking diamond and a short bar from the muzzle warn of it), fire two or three
  rounds 1.7 s apart, and go back down. At most two fire at once. They shuffle between cover and now and then advance.
  They only shoot at someone they can see: the player, or a squadmate (always when only a squadmate is in view, 30% of the
  time when both are).
- **Squadmates** bound up one at a time after the player settles, never ahead of him, and fire to keep heads down
  (12 damage a round against 100 hit points). The player has first call on any cover: a squadmate in it moves out. A
  squadmate hit to zero stays down in cover, alive, and is out of the fight.
- **Suppression**: near misses and standing in a gun's lane fill PINNED. Full in the open: he is driven back to his last
  cover. Full in cover: he cannot get his head up until it eases below 55%.
- **Health** regenerates after 3.5 s without a hit.

## Known limits

- Cover and blockers are axis-aligned boxes. A wall or hedge at an angle is a row of short boxes; a long diagonal prop is
  its bounding box. Tall cover at an angle works at its ends and gaps only.
- Paths go round boxes by their corners (no grid): fine for a field with a dozen obstacles, not for a maze or interiors.
  The level's own `blocked` test stops a man but is not pathed round: keep hedgebanks in `covers` or `blockers` as well.
- `axis` is one direction for the whole fight. A fight that turns a corner needs two fights, or a wide `axis` compromise.
- The ground is sampled once. Only `dig` re-samples it.
- Enemy and gunner characters are removed on `dispose()` but their geometry and materials are the host's (`makeEnemy`
  built them), so the fight does not free those. The fight's own meshes are freed.
- `dispose()` must not be called from inside `fight.update` or an event handler fired by it: do it on the next frame.
- Riflemen have one weapon and no grenades. Runners (men who ignore cover) are not implemented.
- `hold` and `protect` have had no playtest; `eliminate`, `silence` and `reach` are what the WWII tab exercises.
  `coverFromLandscape` has only been checked on a synthetic landscape in a script (slots, blockers, lines of sight), not
  yet in a level.
- No one has played any of this with a real hand on a real phone; all checks were headless.
