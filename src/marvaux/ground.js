// The ground of a sandbox, behind one small interface, so the level shell does not care what draws it.
// It is src/proto/landscape.js driven from the sandbox's data ("ground": roll, features, dress, scatter), lit by
// src/proto/daylight.js. A sandbox may instead name a builder of its own (`ground.builder(app)`: the pasture uses the drop
// vignette's, so the field he steers for and the field he lands in are one model).
//
//   const g = buildGround(app, sandbox, P, { sun, hemi });
//   g.heightAt(x, z)   g.blocked(x, z)   g.slow(x, z)   g.clampTarget(v)   g.maxView(aspect)   g.day.set(clock)
//   g.track(figure)    g.stats   g.dispose()
//
// HOUSE STYLE for these sandboxes (the owner's brief: clear, not muddy; not a hallway):
//  - plain grass with no noise blotches; every other tone is a deliberate shape (L.area, a path, a field)
//  - no thin same-coloured tufts; long grass is clumps that contrast with the ground (L.dress)
//  - the sun stands at thirty degrees or more, so flat ground sits in the middle band of the cel ramp, banks and dips
//    take the dark and the light band, and a man's shadow is a shape and not a line
import * as THREE from 'three';
import { createLandscape, tonesFor } from '../proto/landscape.js';
import { HOUSE_DRESS } from '../proto/landscape-dress.js';
import { createDaylight, layMist, SUNRISE_PEACH } from '../proto/daylight.js';

export function buildGround(app, sandbox, P, lights) {
  const spec = sandbox.ground;
  let L;
  let extraBlocked = null;
  let own = null;
  if (spec.builder) {
    own = spec.builder(app);
    L = own.L;
    extraBlocked = own.blocked;
  } else {
    // three plain greens with clear edges between them, not two greens speckled together: mown or grazed grass, long
    // dark grass, pale dry grass. The texture of the ground is drawn on it (ticks, clumps, flowers), not mottled into it.
    const tones = tonesFor(P);
    tones.grass = [P.olive[3], P.olive[3]];
    tones.lush = [P.olive[2], P.olive[2]];
    tones.dry = [P.olive[4], P.olive[4]];
    // the lane floor a step lighter than the stock mud: khaki men have to read against it
    tones.mud = [P.mud[5], P.mud[5]];
    tones.earth = [P.mud[4], P.mud[5]];
    tones.rut = [P.mud[3], P.mud[4]];
    // a sandbox may repaint a tone: { road: [['sky', 4], ['sky', 4]] } makes the 'road' tone plain cobble grey
    for (const name of Object.keys(spec.tones || {})) tones[name] = spec.tones[name].map(([ramp, i]) => P[ramp][i]);
    L = createLandscape(app, {
      bounds: sandbox.bounds, cell: spec.cell ?? 0.5, tones, seed: spec.seed ?? 1, margin: spec.margin ?? 32,
      // no noise blotches: the ground is plain grass until the sandbox draws a shape on it
      patch: spec.patch || { lush: 0, dry: 1 },
      // an interior stands on a bare board with nothing round it
      forest: spec.forest !== false,
    });
    if (spec.roll) L.roll(spec.roll);
    const late = [];
    for (const [kind, ...args] of spec.features || []) {
      // trees, bushes and props stand on the finished relief: they go in after everything that shapes the ground
      if (['tree', 'bush', 'prop', 'clump', 'fence'].includes(kind)) late.push([kind, args]);
      else if (typeof L[kind] === 'function') L[kind](...args);
      else console.warn('ground: unknown feature', kind);
    }
    for (const [kind, args] of late) L[kind](...args);
    for (const rect of sandbox.solids || []) L.solid(rect);
    // the house rules for what grows where, plus this sandbox's own drifts (buttercups in one meadow, clover in another)
    L.dress([...(spec.dress || HOUSE_DRESS), ...(spec.dressMore || [])]);
    L.scatter({ density: 0.6, tufts: false, ...(spec.scatter || {}) });
    L.build();
  }
  // the light of this sandbox: a clock from night (0) to clear morning (1), with the softened, peach sunrise
  const mist = spec.mist === false ? [] : layMist(app, L, { extra: spec.mist || [] });
  const day = createDaylight(app, { sun: lights.sun, hemi: lights.hemi, water: L.water, glint: L.glint, stream: L.stream, mist, keys: SUNRISE_PEACH });
  const untrack = [];
  return {
    L,
    own,
    day,
    group: L.group,
    heightAt: L.heightAt,
    blocked: extraBlocked || L.blocked,
    slow: L.slow,
    cropAt: L.cropAt,
    toneAt: L.toneAt,
    clampTarget: L.clampTarget,
    maxView: L.maxView,
    edgeFree: L.edgeFree,
    stats: L.stats,
    dressing: L.dressing,
    /** Crop parts and bends round this figure while it is in it. */
    track: (fig) => untrack.push(L.trackFigure(fig)),
    tick: (t, dt) => {
      if (own && own.tick) own.tick(t, dt);
    },
    /** Remove it from the scene and free its geometry. */
    dispose() {
      for (const stop of untrack) stop();
      for (const m of mist) {
        if (m.parent) m.parent.remove(m);
        m.geometry.dispose();
        m.material.dispose();
      }
      L.dispose();
    },
  };
}

/** A straight-line walk from a to b in short hops round what blocks it: enough for followers to get through a gap. */
export const clearBetween = (ground, ax, az, bx, bz) => {
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(d / 0.6));
  for (let i = 1; i <= n; i++) if (ground.blocked(THREE.MathUtils.lerp(ax, bx, i / n), THREE.MathUtils.lerp(az, bz, i / n))) return false;
  return true;
};
