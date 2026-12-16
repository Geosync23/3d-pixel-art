# Pixel look kit

> **Picking this project up?** Start with [`docs/HANDOFF.md`](docs/HANDOFF.md): what the demo is, how every part works, the
> performance budget and the known problems. The brief for the next phase is in [`docs/NEXT_PROMPT.md`](docs/NEXT_PROMPT.md).
> This README covers the reusable rendering look and its art rules.

A real-time 3D scene presented as pixel art, for three.js. The repository is self-contained and can be copied or pulled into another project as-is.

- `src/pixel-look.js` — **the look**. One function wraps any scene and camera; plus the helpers that keep assets inside the style.
- `src/model-kit.js` — optional modelling helpers used by the demo (lathed people with two-handed weapon holds, rounded boxes, canvas textures).
- `src/city.js` + `index.html` — the demo: a rain-soaked street in a near-future megacity.
  You walk a man in a trench coat along it (tap a spot, or press and hold); right-drag or two fingers turn the view, scroll or pinch zooms.
  The **Look** button cycles three looks — `midnight` (blend), `neon` (original) and `rain` (realistic). A look is a palette, a grade,
  a scene tint and a light balance switched together; see `LOOKS` and `setLook()` in `city.js`.
- `src/noir-audio.js` — the demo's generated noir-synth score (Web Audio only, no samples). Starts on the first tap.
- `src/rain-audio.js` + `src/audio/` — the rain: a public-domain (CC0) street recording, cross-faded against itself so it never audibly loops. Credits in `src/audio/CREDITS.md`.
- `build/index.html` — the demo prebuilt as a single file. Open it in a browser; no server or install needed.

## Pulling it into another project

The kit is the whole of the `Geosync23/3d-pixel-art` repository.

```bash
# copy it into a new project (no git history)
npx degit Geosync23/3d-pixel-art pixel-kit
```

Then:

```bash
cd pixel-kit
npm install
npm run dev      # live demo
npm run build    # -> build/index.html, one self-contained file
```

Only `src/pixel-look.js` is needed to use the look in your own scene. It depends on `three` (0.160 or newer; built against 0.187).

## Using the look

```js
import * as THREE from 'three';
import { createPixelLook, PALETTES, toon, glow, isoCamera, beam, rain } from './pixel-look.js';

const scene = new THREE.Scene();
const camera = isoCamera(27, new THREE.Vector3(0, 7, 0));          // 27 world units visible top to bottom
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.shadowMap.enabled = true;

const look = createPixelLook(renderer, scene, camera, { palette: PALETTES.rainCity, lines: 230 });
addEventListener('resize', () => look.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)));
look.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2));

scene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), toon(0x3a3f66)));   // lit surface
scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 0.2), glow(0xff4fb0))); // emitter

renderer.setAnimationLoop(() => look.render());
```

### `createPixelLook(renderer, scene, camera, options)`

| Option | Default | What it does |
|---|---|---|
| `lines` | `210` | Vertical resolution of the art, in big pixels. 150 is chunky, 230 is the demo, 320 is fine. The big-pixel size is derived from the canvas height, so the art keeps the same resolution on any screen. |
| `palette` | `PALETTES.nightDock` | Array of up to 32 hex colours. Every output pixel is snapped to the nearest one. |
| `normalEdge` | `0.25` | Strength of outlines where the surface direction changes (creases, box edges). |
| `depthEdge` | `0.5` | Strength of outlines where depth jumps (silhouettes). |
| `dither` | `0.055` | Amplitude of the 4×4 ordered dither applied before the palette snap. 0 = flat bands, 0.1 = heavy stipple. |
| `saturation`, `contrast`, `lift` | `1.15`, `1.12`, `0.02` | Pre-grade applied before dithering, so colours land on the palette ramps instead of between them. |

Returns `{ composer, render(), resize(w, h, pixelRatio), setPalette(hexes), setLines(n), uniforms, pixelPass }`.

### Helpers

- `toon(color, opts)` — three-band cel material. Use it for everything that is lit.
- `glow(color, k)` — unlit over-bright colour for anything that emits: neon, lamps, windows, visors, tracers.
- `isoCamera(viewHeight, target, dir)` — orthographic camera at an isometric-style angle.
- `beam(length, radius, color, strength)` — visible light cone (lamps, headlights, searchlights). Points along +Z.
- `rain(scene, opts)` — line-segment rain; returns `update(timeSeconds)`.
- `rampTexture(steps)` — build a different cel ramp if three bands is not what you want.

## How the look works

Three passes, in this order:

1. **Low-resolution render with outlines.** three.js's `RenderPixelatedPass` draws the scene into a small target (canvas height ÷
   big-pixel size) and reads depth and normals to darken silhouettes and lighten creases. This is where the "drawn" edges come from.
2. **Convert to display colour** (`OutputPass`). The palette is authored in display (sRGB) colour, so matching has to happen after this.
3. **Dither and palette snap.** For each big pixel: take one sample, apply the pre-grade, add a 4×4 Bayer threshold, then pick the
   nearest palette colour (distance weighted slightly toward green, which the eye resolves best). The dither is computed on the
   big-pixel grid, not the screen grid, so the stipple scales with the art.

Because the scene is truly 3D, lighting, shadows, moving lights and camera moves all work, and the result still reads as hand-placed pixels.

## Art rules that make it read as pixel art

These matter more than the shader.

**Palette**
- Build the palette from **ramps**, not a rainbow: a dark-to-light run for the environment (6–8 steps), then 3–5 step ramps for each
  accent light colour. `neonCity` is indigo ×8, cyan ×4, pink ×5, amber ×5, plus one green and one red for signage.
  `rainCity` (the demo's default) is the subdued version: a neutral blue-grey ramp ×9 for concrete and asphalt, steel blue, brick and
  skin tones, with the cyan, pink and amber ramps pulled back a step. Neutral materials under coloured light read more clearly than
  coloured materials under coloured light.
- Light the scene **in palette colours**. A lamp whose colour is not on a ramp turns into dithered mud.
- Keep ambient light low and coloured (deep blue here); let point lights do the work. Dark-to-bright contrast is what sells night scenes.

**Shapes**
- Street level carries the detail. Each tower in the demo stands on an open ground floor (`BAYS` in `city.js`): shopfronts with lit
  interiors, goods, furniture and people, and row houses with stoops and bay windows. A bay is hundreds of small boxes merged into one
  mesh per material (`bayKit`), so the detail is nearly free to draw. Interiors use `glow()` walls so they read as lit without extra lights.
- Prefer hard-edged boxes and low-segment cylinders for architecture: they give the outline pass clean lines.
- Characters need to be **chunkier than real** to survive ~200 lines: head ×1.25, limbs ×1.3. A person is about 14 big pixels tall in the demo.
- Give every character one glowing or high-contrast feature (visor, hat, umbrella rim) so they separate from the background.
- Detail smaller than one big pixel shimmers. Either make it bigger or leave it out.

**Light and motion**
- Emitters use `glow()`, never lit materials with emissive — they must sit at the top of their ramp regardless of lighting.
- Put a faint coloured additive patch on the ground under each sign (see `sign()` in `city.js`): it reads as a wet reflection for almost no cost.
- Animate at stepped rates (flicker at 5–10 Hz, lights that are simply on or off). Smooth fades fight the palette.
- Rain, steam and blinking lights keep a still camera alive. A slowly rotating camera makes every pixel crawl; keep it fixed or let the user drag it.

**Camera**
- Orthographic. Perspective works but far objects dissolve into noise.
- Pick `viewHeight` so the hero subject is 12–20 big pixels tall.

## Cost

The scene is drawn at roughly 200 lines regardless of screen size, so fill cost is tiny; the demo's cost is its lights and shadow
map. Point lights without shadows are cheap enough to use liberally (the demo has about twenty); keep to one shadow-casting light.

## Limits

- Text on signs is only legible above roughly 12 big pixels of cap height. Design signage as shapes first.
- Transparent surfaces dither rather than blend. Use them sparingly (steam, light cones) and let the dither be part of the look.
- The palette snap is a nearest-colour search over up to 32 entries per big pixel; larger palettes need a lookup texture instead.
