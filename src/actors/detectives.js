// The playable characters. Each builder returns the same shape, so the scene that hosts them does not care which one is active:
//
//   { name, rig, speed, turn, stride, hop, lookAfter, pose(s, t) }
//
//   rig        the bones from human() (root, hips, spine, neck, head, legL, legR, armL, armR)
//   speed      walking speed, world units a second
//   turn       how fast they turn to face where they are going, radians a second
//   stride     distance covered by one step; the walk phase advances by PI per stride, so feet do not slide
//   hop        height of the little jump when the ground level changes (a kerb), 0 for none
//   surge      how unevenly they cover ground inside one step: 0 is a steady glide, 0.28 is the plod
//   pose(s, t) sets every joint for this frame. s = { w, phase, idle }: w blends idle (0) to walk (1),
//              phase is the walk phase, idle is seconds spent standing still. t is the clock in seconds.
//
// The host owns position, facing, collision and the camera. Nothing in here knows about the street.
import * as THREE from 'three';
import { human, cyl, sph } from '../model-kit.js';

const lerp = THREE.MathUtils.lerp;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// ---------- the classic: a man in a trench coat, with a slow heavy plod ----------
export function createTrenchcoat(C, { lit, glow }) {
  const { add } = C;
  const build = { head: 1.25, limb: 1.32, sh: 0.235, chest: 0.215, waist: 0.185, hip: 0.185, depth: 0.74 };
  const COAT = lit(0xb08e60);
  const COAT2 = lit(0x7a5c3a);
  const HAT = lit(0x2a1a14);
  const SKIN = lit(0xd6a07c);
  const rig = human(C, {
    x: 0, z: 0, build, stance: 'stand', noHead: true,
    mats: { skin: SKIN, top: COAT, pants: lit(0x2a2e39), boot: lit(0x12141a), glove: SKIN },
    fkR: [0.1, -0.25], fkL: [0.3, -0.75, -0.22],
  });
  // head, fedora with a band
  add(rig.head, sph(0.105, 10, 8), SKIN);
  add(rig.head, cyl(0.2, 0.21, 0.025, 12), HAT, 0, 0.065, 0.01);
  add(rig.head, cyl(0.1, 0.118, 0.12, 10), HAT, 0, 0.13, 0);
  add(rig.head, cyl(0.121, 0.121, 0.03, 10), lit(0x6a2020), 0, 0.085, 0);
  // cigarette
  const ember = add(rig.head, box(0.05, 0.05, 0.05), glow(0xe89a40, 2.6), 0.03, -0.05, 0.13);
  // turned-up collar, belt
  add(rig.spine, cyl(0.1, 0.13, 0.12, 8), COAT2, 0, 0.57, -0.01);
  add(rig.spine, box(0.36, 0.07, 0.3), COAT2, 0, 0.1, 0);
  // coat skirt
  const skirt = new THREE.Group();
  rig.hips.add(skirt);
  skirt.position.y = 0.1;
  add(skirt, new THREE.CylinderGeometry(0.2, 0.31, 0.7, 9), COAT, 0, -0.33, 0).scale.z = 0.8;
  add(skirt, box(0.03, 0.6, 0.02), COAT2, 0, -0.35, 0.235);
  rig.root.scale.setScalar(1.1);
  const hipY = rig.hips.position.y;

  // the plod: long heavy steps, the body drops onto each foot, shoulders roll, the head follows a beat late
  function pose(s, t) {
    const w = s.w;
    const sL = Math.sin(s.phase);
    const cL = Math.cos(s.phase);
    const breathe = Math.sin(t * 1.6) * 0.012 * (1 - w);
    const shift = Math.sin(t * 0.45) * 0.05 * (1 - w);
    for (const [leg, sn, cs, base] of [[rig.legL, sL, cL, -0.08], [rig.legR, -sL, -cL, 0.1]]) {
      const th = lerp(base, -0.46 * sn, w);
      const kn = lerp(0.13, 0.1 + 0.8 * Math.pow(Math.max(0, cs), 1.4), w);
      leg.th.rotation.x = th;
      leg.sh.rotation.x = kn;
      leg.ft.rotation.x = -(th + kn) + w * 0.25 * Math.max(0, -sn) * Math.max(0, cs);
    }
    rig.hips.position.y = hipY - w * (0.025 + 0.075 * sL * sL) + breathe;
    rig.hips.position.x = w * 0.045 * cL;
    rig.hips.rotation.z = w * 0.075 * cL + shift;
    rig.hips.rotation.y = w * 0.14 * sL;
    rig.spine.rotation.set(0.06 + w * 0.13 + breathe * 2, -w * 0.26 * sL, -w * 0.06 * cL - shift * 0.8);
    const look = s.idle > 2.5 ? Math.sin((s.idle - 2.5) * 0.7) * 0.7 : 0;
    rig.neck.rotation.set(-0.02 - w * 0.02 + w * 0.07 * Math.sin(s.phase * 2 - 1.1), look + w * 0.14 * sL, 0);
    rig.armR.up.rotation.x = 0.1 - w * 0.34 * sL;
    rig.armR.fo.rotation.x = -0.25 - w * 0.15 * Math.max(0, -sL);
    skirt.rotation.set(w * 0.06 * Math.sin(s.phase * 2), 0, -w * 0.05 * cL);
    ember.visible = Math.sin(t * 1.3) > -0.6 || Math.floor(t * 8) % 2 === 0;
  }
  return { name: 'classic', rig, speed: 1.5, turn: 3.2, stride: 0.78, hop: 0, surge: 0.28, pose };
}

// ---------- first light: Ines, records office, discrepancies. Short, mustard rain cape, satchel, a brisk bouncing walk ----------
export function createInes(C, { lit, glow }) {
  const { add } = C;
  // shorter legs and a bigger head than the classic: she has to read as a different person from the silhouette alone
  const build = { head: 1.36, limb: 1.3, sh: 0.2, chest: 0.19, waist: 0.165, hip: 0.18, depth: 0.74, leg: 0.92 };
  const CAPE = lit(0xe2a62e);
  const CAPE2 = lit(0xb47a1e);
  const SKIN = lit(0xb07a58);
  const HAIR = lit(0x1d1418);
  const BAG = lit(0x34506a);
  const STRAP = glow(0x7fe0d4, 1.5);
  const rig = human(C, {
    x: 0, z: 0, build, stance: 'stand', noHead: true,
    mats: { skin: SKIN, top: CAPE, pants: lit(0x2a2e39), boot: lit(0x1b5a60), glove: SKIN },
    // right arm swings; left hand is up on the satchel strap
    fkR: [0.1, -0.5], fkL: [-0.55, -1.75, 0.2],
  });
  // head: hair cap and a bun high at the back. The bun is her hat: it is what the head silhouette is made of.
  add(rig.head, sph(0.105, 10, 8), SKIN);
  add(rig.head, sph(0.112, 10, 8), HAIR, 0, 0.022, -0.022).scale.set(1, 0.92, 1);
  add(rig.head, sph(0.062, 8, 6), HAIR, 0, 0.115, -0.075);
  // the cape: a wide cone from the shoulders to mid-thigh, hung from the spine so it leans and sways with her
  const cape = new THREE.Group();
  cape.position.y = 0.56;
  rig.spine.add(cape);
  add(cape, new THREE.CylinderGeometry(0.12, 0.37, 0.74, 9), CAPE, 0, -0.37, 0).scale.z = 0.82;
  add(cape, new THREE.CylinderGeometry(0.375, 0.375, 0.05, 9), CAPE2, 0, -0.74, 0).scale.z = 0.82;
  // hood, down: a soft roll behind the neck
  add(rig.spine, sph(0.13, 8, 6), CAPE2, 0, 0.56, -0.1).scale.set(1.15, 0.6, 0.9);
  // satchel on her right hip, and the reflective strap across the body: the one bright line on her, front and back
  const bag = new THREE.Group();
  bag.position.set(-0.3, -0.1, 0.02);
  rig.spine.add(bag);
  add(bag, box(0.13, 0.26, 0.34), BAG, 0, 0, 0);
  add(bag, box(0.14, 0.1, 0.35), lit(0x223246), 0, 0.09, 0);
  for (const z of [1, -1]) {
    const strap = add(rig.spine, box(0.07, 0.72, 0.035), STRAP, -0.02, 0.2, z * 0.215);
    strap.rotation.set(z * -0.3, 0, -0.62);
    strap.castShadow = false;
  }
  const hipY = rig.hips.position.y;

  // the walk: quick short steps with a spring in them. She rises over each planted foot instead of dropping onto it,
  // carries her weight forward, pumps the free arm, and the cape lags a beat behind everything else.
  function pose(s, t) {
    const w = s.w;
    const sL = Math.sin(s.phase);
    const cL = Math.cos(s.phase);
    const still = 1 - w;
    const breathe = Math.sin(t * 2.1) * 0.01 * still;
    // standing still does not suit her: she rocks heel to toe and, every few seconds, taps a foot
    const rock = Math.sin(t * 1.9) * 0.03 * still;
    const tapping = s.idle > 1.5 && Math.floor((s.idle - 1.5) / 2.4) % 2 === 0;
    const tap = tapping ? Math.max(0, Math.sin(t * 11)) * 0.45 * still : 0;
    for (const [leg, sn, cs, base, isR] of [[rig.legL, sL, cL, -0.05, 0], [rig.legR, -sL, -cL, 0.07, 1]]) {
      const th = lerp(base, -0.6 * sn, w);
      const kn = lerp(0.1, 0.12 + 1.05 * Math.pow(Math.max(0, cs), 1.2), w);
      leg.th.rotation.x = th;
      leg.sh.rotation.x = kn;
      // toe-off behind, heel strike in front, and the idle foot tap on the right
      leg.ft.rotation.x = -(th + kn) + w * 0.4 * Math.max(0, sn) * Math.max(0, cs) - w * 0.25 * Math.max(0, -sn) - (isR ? tap : 0);
    }
    rig.hips.position.y = hipY + w * (0.05 * cL * cL - 0.03) + breathe;
    rig.hips.position.x = w * 0.02 * cL;
    rig.hips.rotation.z = w * 0.05 * cL;
    rig.hips.rotation.y = w * 0.2 * sL;
    rig.spine.rotation.set(0.04 + w * 0.12 + rock + breathe * 2, -w * 0.3 * sL, -w * 0.03 * cL);
    // head stays level and looks where she is going; standing, she looks about sooner and faster than he does
    const look = s.idle > 1.2 ? Math.sin((s.idle - 1.2) * 1.3) * 0.6 : 0;
    rig.neck.rotation.set(-0.06 - w * 0.08 - rock, look + w * 0.18 * sL, 0);
    rig.armR.up.rotation.x = 0.08 - w * 0.62 * sL;
    rig.armR.fo.rotation.x = -0.45 - w * (0.55 + 0.3 * Math.max(0, sL));
    cape.rotation.set(w * (0.1 + 0.07 * Math.sin(s.phase * 2 - 0.9)) - rock * 0.5, 0, -w * 0.08 * Math.cos(s.phase - 0.5));
    bag.rotation.x = w * 0.22 * Math.sin(s.phase * 2 - 1.4);
  }
  return { name: 'first light', rig, speed: 2.55, turn: 7.5, stride: 0.6, hop: 0.2, surge: 0.08, pose };
}
