// Merged-geometry building. Dense detail is made of hundreds of small boxes; drawn one by one they would cost hundreds of draw
// calls, so they are collected per material and merged into one mesh each when flush() is called.
// (src/city.js has an older copy of this idea inside bayKit and car(); new world code should use this one.)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * batcher(parent, [ox, oy, oz]) -> { B, Bg, flush }
 *   B(w, h, d, material, x, y, z, rx, ry, rz)   a box centred on x, y, z (relative to the origin given above)
 *   Bg(geometry, material, x, y, z, rx, ry, rz) any indexed geometry (box, cylinder, sphere, cone, torus)
 *   flush({ shadows })                           build the meshes and add them to parent
 */
export function batcher(parent, origin = [0, 0, 0]) {
  const batch = new Map();
  const Bg = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(origin[0] + x, origin[1] + y, origin[2] + z);
    if (!batch.has(mat)) batch.set(mat, []);
    batch.get(mat).push(geo);
  };
  const B = (w, h, d, mat, x, y, z, rx, ry, rz) => Bg(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const flush = ({ shadows = false } = {}) => {
    const made = [];
    for (const [mat, geos] of batch) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      parent.add(mesh);
      made.push(mesh);
    }
    batch.clear();
    return made;
  };
  return { B, Bg, flush };
}
