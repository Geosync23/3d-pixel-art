// "Light as geometry": the lighting of an interior is drawn and built, not computed.
//
// A room made this way has no point lights at all. Instead:
//   - walls and floor are PAINTED: unlit planes whose canvas texture already holds the room's shading (dark corners, a
//     lighter band near the window, wallpaper, boards). See painted().
//   - light that falls through a window is a PATCH: an additive four-cornered quad laid on the floor, the bed or a wall,
//     masked with the shape of the window panes. See patch() and paneMask().
//   - the air the light passes through is a SHAFT: a faint additive quad from the window to its patch. See shaft().
//   - shadows are dark quads under furniture. See shadow().
//   - furniture and people are ordinary toon-lit meshes, lit by one directional "key" light that comes from the window's side
//     and has the colour of whatever is outside. That is the one real light a room is allowed.
// Everything that should react when the light outside changes (a neon sign that drops out) is registered on a rig under a
// channel name, and the room's tick sets each channel's level in a few hard steps. See createRig().
//
// The post pass then dithers and palette-snaps all of it, which is what turns smooth additive gradients into pixel art.
import * as THREE from 'three';

// Light quads live on their own layer. The look's outline pass redraws the scene with a normals material, which would turn
// every translucent quad into a solid one and ink an edge round it; the host leaves this layer out of that pass
// (see scene.onBeforeRender in src/city.js). Anything else that must not be outlined can be put on it too.
export const LIGHT_LAYER = 1;

const _canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const texture = (canvas) => {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/**
 * A painted surface: a w x h plane with a canvas you draw on. draw(ctx, W, H, pxPerUnit) works in pixels.
 * opts.cutout: true keeps transparent pixels transparent (use ctx.clearRect to cut a window out of a wall).
 * The plane is created in the XY plane facing +Z; rotate and place the returned mesh.
 */
export function painted(w, h, draw, opts = {}) {
  const ppu = opts.ppu || 48;
  const c = _canvas(Math.round(w * ppu), Math.round(h * ppu));
  draw(c.getContext('2d'), c.width, c.height, ppu);
  const mat = new THREE.MeshBasicMaterial({ map: texture(c), alphaTest: opts.cutout ? 0.5 : 0, side: opts.double ? THREE.DoubleSide : THREE.FrontSide });
  if (opts.k) mat.color.setScalar(opts.k);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

/** Vertical or horizontal shading over what is already drawn: stops = [[0..1, 'rgba()'], ...]. */
export function wash(ctx, W, H, stops, horizontal = false) {
  const g = horizontal ? ctx.createLinearGradient(0, 0, W, 0) : ctx.createLinearGradient(0, 0, 0, H);
  for (const [at, col] of stops) g.addColorStop(at, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** A soft dark vignette at chosen corners of a painted surface. */
export function corner(ctx, x, y, r, col = 'rgba(4,4,10,0.8)') {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/**
 * The mask for light through a window: white panes on black, with glazing bars, optional blind slats over the top part,
 * and a fade toward the far edge so the patch dies away across the floor.
 *   cols, rows   panes across and up
 *   slats        number of blind slats (0 for none); they cover the top `slatPart` of the window
 *   fade         0..1 how much dimmer the far (top) edge is
 */
export function paneMask({ cols = 2, rows = 2, slats = 0, slatPart = 0.4, fade = 0.6, soft = 6 } = {}) {
  const S = 128;
  const c = _canvas(S, S);
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, S, S);
  const g = x.createLinearGradient(0, S, 0, 0);
  g.addColorStop(0, '#fff');
  g.addColorStop(1, `rgb(${Math.round(255 * (1 - fade))},${Math.round(255 * (1 - fade))},${Math.round(255 * (1 - fade))})`);
  x.fillStyle = g;
  x.fillRect(soft, soft, S - soft * 2, S - soft * 2);
  x.fillStyle = '#000';
  for (let i = 1; i < cols; i++) x.fillRect(Math.round(S * i / cols) - 3, 0, 6, S);
  for (let i = 1; i < rows; i++) x.fillRect(0, Math.round(S * i / rows) - 3, S, 6);
  // canvas y runs down, and v = 1 (the top of the canvas) is the top of the window, which lands farthest from it
  for (let i = 0; i < slats; i++) x.fillRect(0, Math.round(S * slatPart * i / slats), S, Math.max(2, Math.round(S * slatPart / slats * 0.55)));
  const t = texture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** A soft round mask, for lamp pools. */
export function poolMask() {
  const S = 64;
  const c = _canvas(S, S);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.45, '#8a8a8a');
  g.addColorStop(1, '#000');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  const t = texture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// a quad through four points given in order: near-left, near-right, far-right, far-left (uv 0,0  1,0  1,1  0,1)
function quad(p) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.flat()), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

/** Light lying on a surface: an additive quad through four points, shaped by a mask texture. */
export function patch(points, color, opacity, mask) {
  const mat = new THREE.MeshBasicMaterial({ color, map: mask || null, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const m = new THREE.Mesh(quad(points), mat);
  m.renderOrder = 3;
  m.layers.set(LIGHT_LAYER);
  return m;
}

/** Light in the air between a window edge and its patch: the same thing, much fainter, drawn after everything else. */
export function shaft(points, color, opacity, mask) {
  const m = patch(points, color, opacity, mask);
  m.renderOrder = 6;
  return m;
}

/** A streaky mask for shafts: brighter at the window (v = 0), gone by the far end. */
export function shaftMask() {
  const c = _canvas(64, 64);
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 64, 0, 0);
  g.addColorStop(0, '#fff');
  g.addColorStop(1, '#000');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(0,0,0,0.5)';
  for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 3, 64);
  const t = texture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** A shadow under something: a dark soft-edged quad a hair above the floor. */
let _shadowMask;
export function shadow(w, d, strength = 0.55) {
  if (!_shadowMask) {
    const c = _canvas(64, 64);
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 8, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.8)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    _shadowMask = texture(c);
  }
  const mat = new THREE.MeshBasicMaterial({ color: 0x05050c, map: _shadowMask, transparent: true, opacity: strength, depthWrite: false, fog: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat);
  m.renderOrder = 2;
  return m;
}

/**
 * A rig remembers the full strength of everything that belongs to a light, by channel, so a room can dim a whole light at once.
 *   rig.add('sign', meshOrMaterial)   register (the current opacity, or colour for opaque things, is taken as full strength)
 *   rig.set('sign', 0.3)              scale everything on that channel
 */
export function createRig() {
  const channels = new Map();
  return {
    add(name, thing) {
      const mat = thing.material || thing;
      if (!channels.has(name)) channels.set(name, []);
      channels.get(name).push(mat.transparent ? { mat, opacity: mat.opacity } : { mat, color: mat.color.clone() });
      return thing;
    },
    set(name, k) {
      for (const e of channels.get(name) || []) {
        if (e.color) e.mat.color.copy(e.color).multiplyScalar(k);
        else e.mat.opacity = e.opacity * k;
      }
    },
  };
}

/** The street's neon flicker: mostly on, with short hard drop-outs. Same formula as sign() in city.js, so they stay in step. */
export const neonOn = (t, rate) => Math.sin(t * rate) > -0.86 && Math.sin(t * rate * 2.7) > -0.95;
