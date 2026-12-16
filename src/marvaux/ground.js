// The ground of a sandbox, behind one small interface, so the level shell does not care what draws it.
// Today it is src/proto/landscape.js driven from the sandbox's data ("ground": roll, features, scatter). If that module
// changes shape, or a sandbox wants something else underfoot, only this file moves.
//
//   const g = buildGround(app, sandbox, P);
//   g.heightAt(x, z)   g.blocked(x, z)   g.slow(x, z)   g.clampTarget(v)   g.maxView(aspect)   g.batch(x)   g.dispose()
import * as THREE from 'three';
import { createLandscape, tonesFor } from '../proto/landscape.js';

export function buildGround(app, sandbox, P) {
  const spec = sandbox.ground;
  const L = createLandscape(app, { bounds: sandbox.bounds, cell: 0.5, tones: tonesFor(P), seed: spec.seed ?? 1, margin: spec.margin ?? 32 });
  if (spec.roll) L.roll(spec.roll);
  const trees = [];
  for (const [kind, ...args] of spec.features || []) {
    // trees are planted after the relief is laid, so they stand on the finished ground
    if (kind === 'tree') trees.push(args);
    else if (typeof L[kind] === 'function') L[kind](...args);
    else console.warn('ground: unknown feature', kind);
  }
  for (const args of trees) L.tree(...args);
  L.scatter(spec.scatter || {});
  L.build();
  const solids = sandbox.solids || [];
  const inSolid = (x, z) => solids.some((r) => x > r.x0 - 0.25 && x < r.x1 + 0.25 && z > r.z0 - 0.25 && z < r.z1 + 0.25);
  return {
    L,
    group: L.group,
    heightAt: L.heightAt,
    blocked: (x, z) => L.blocked(x, z) || inSolid(x, z),
    slow: L.slow,
    clampTarget: L.clampTarget,
    maxView: L.maxView,
    edgeFree: L.edgeFree,
    stats: L.stats,
    /** Remove it from the scene and free its geometry. Materials are shared and cached by the app, so they stay. */
    dispose() {
      app.scene.remove(L.group);
      L.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    },
  };
}

/** A straight-line walk from a to b in short hops around what blocks it: enough for followers to get through a gap. */
export const clearBetween = (ground, ax, az, bx, bz) => {
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(d / 0.6));
  for (let i = 1; i <= n; i++) if (ground.blocked(THREE.MathUtils.lerp(ax, bx, i / n), THREE.MathUtils.lerp(az, bz, i / n))) return false;
  return true;
};
