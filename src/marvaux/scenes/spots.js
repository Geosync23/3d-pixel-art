// Hotspots for a scene that runs itself (the aircraft, the pasture's regroup): a blinking diamond over a thing, tapped to
// use it. The data-driven sandboxes have their own in world.js; this is the same marker for hand-written scenes.
import * as THREE from 'three';

export function createSpots(app, color) {
  const geo = new THREE.OctahedronGeometry(0.16, 0);
  const mat = app.G(color, 1.3);
  const spots = [];
  const api = {
    /** pos() -> [x, y, z]. use(spot) is called on a tap. once: remove after the first use. pulse: a larger marker. */
    add(id, label, pos, use, o = {}) {
      api.drop(id);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = false;
      mesh.scale.setScalar(o.pulse ? 1.5 : 1);
      app.scene.add(mesh);
      spots.push({ id, label, pos, use, mesh, once: o.once !== false });
    },
    drop(id) {
      for (let i = spots.length - 1; i >= 0; i--) {
        if (id !== undefined && spots[i].id !== id) continue;
        app.scene.remove(spots[i].mesh);
        spots.splice(i, 1);
      }
    },
    /** The spot under a screen point, or null. */
    at: (x, y) => app.pick(spots, x, y, (s) => s.pos(), 46),
    /** Use the spot under a screen point. Returns true if there was one. */
    tap(x, y) {
      const s = api.at(x, y);
      if (!s) return false;
      api.use(s.id);
      return true;
    },
    use(id) {
      const s = spots.find((sp) => sp.id === id);
      if (!s) return false;
      if (s.once) api.drop(id);
      s.use(s);
      return true;
    },
    has: (id) => spots.some((s) => s.id === id),
    list: () => spots.map((s) => ({ id: s.id, label: s.label })),
    tick(t) {
      for (const s of spots) {
        const p = s.pos();
        s.mesh.position.set(p[0], p[1], p[2]);
        s.mesh.visible = Math.floor(t * 3) % 3 !== 0;
        s.mesh.rotation.y = Math.floor(t * 4) * 0.4;
      }
    },
    dispose() {
      api.drop();
      geo.dispose();
    },
  };
  return api;
}
