// The player's hand, low-poly and built in code (no model files): orange skin, hairy back of the
// hand, black sleeve coming in from the shoulder side of the screen. Fingers curl up as you charge
// (a cupped palm is what makes the air jet) and flatten on impact.
//
// Hand space: origin = middle of the hand, -Z = fingers, +Z = wrist, +Y = back of the hand.
import * as THREE from 'three';
import { HAND } from '../config.js';

const lambert = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const skin = lambert(0xe07a1c);
const hairMat = lambert(0x8a420c);
const sleeveMat = lambert(0x141416);

function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  return m;
}

/** A digit: two phalanges on nested joints so it can curl. Returns {root, j1, j2}. */
function digit({ x, z = -0.042, l1, l2, w, yaw = 0 }) {
  const j1 = new THREE.Group();
  j1.position.set(x, 0, z);
  j1.rotation.y = yaw;
  const a = box(w, 0.016, l1, skin);
  a.position.z = -l1 / 2;
  j1.add(a);
  const j2 = new THREE.Group();
  j2.position.z = -l1;
  const b = box(w * 0.92, 0.014, l2, skin);
  b.position.z = -l2 / 2;
  j2.add(b);
  j1.add(j2);
  return { j1, j2 };
}

function buildHand() {
  const hand = new THREE.Group(); // origin: centre of the whole hand
  const model = new THREE.Group(); // offset so the footprint ring sits at the middle of the hand
  model.position.z = 0.033;
  hand.add(model);

  model.add(box(0.082, 0.022, 0.084, skin)); // palm

  const digits = [
    digit({ x: -0.027, l1: 0.036, l2: 0.026, w: 0.016 }), // index
    digit({ x: -0.009, l1: 0.04, l2: 0.028, w: 0.017 }), // middle
    digit({ x: 0.009, l1: 0.036, l2: 0.026, w: 0.016 }), // ring
    digit({ x: 0.026, l1: 0.029, l2: 0.021, w: 0.014 }), // pinky
  ];
  const thumb = digit({ x: -0.04, z: -0.012, l1: 0.034, l2: 0.026, w: 0.019, yaw: 0.8 });
  for (const d of [...digits, thumb]) model.add(d.j1);

  // hairy back of the hand and wrist: little cones lying back toward the arm
  const hairGeo = new THREE.ConeGeometry(0.0042, 0.02, 4);
  const hairs = new THREE.InstancedMesh(hairGeo, hairMat, 110);
  const o = new THREE.Object3D();
  let seed = 11;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 110; i++) {
    const wrist = i > 55;
    o.position.set((rnd() - 0.5) * (wrist ? 0.06 : 0.07), wrist ? 0.012 : 0.012, wrist ? 0.04 + rnd() * 0.05 : -0.012 + rnd() * 0.06);
    o.rotation.set(Math.PI / 2 - 0.35 + (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.5);
    o.updateMatrix();
    hairs.setMatrixAt(i, o.matrix);
  }
  hairs.castShadow = false;
  model.add(hairs);

  // forearm + black sleeve running off toward the shoulder (+Z)
  const wristBox = box(0.052, 0.034, 0.06, skin);
  wristBox.position.set(0, 0.004, 0.09);
  model.add(wristBox);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.5, 10), sleeveMat);
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.set(0, 0.014, 0.4);
  sleeve.castShadow = true;
  model.add(sleeve);

  return { hand, digits, thumb };
}

// where each side's shoulder is: the arm always comes in from there
const SHOULDER = { player: { x: 0.24, z: 0.62 }, ai: { x: -0.24, z: -0.62 } };

export function createHandView(scene) {
  const { hand, digits, thumb } = buildHand();
  hand.visible = false;
  scene.add(hand);

  // the footprint the air is pushed out from
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(HAND.radius - 0.002, HAND.radius, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.0006;
  ring.visible = false;
  scene.add(ring);

  const cool = new THREE.Color(0xffffff);
  const hot = new THREE.Color(0xff5a2a);
  const tint = new THREE.Color();
  let curl = 0.3;

  return {
    sync(h, dt = 1 / 60) {
      hand.visible = ring.visible = h.visible;
      if (!h.visible) return;

      const sh = SHOULDER[h.owner];
      const tremble = h.charge * h.charge * 0.003; // a charged hand shakes
      hand.position.set(h.x + (Math.random() - 0.5) * tremble, h.height + 0.011, h.z + (Math.random() - 0.5) * tremble);
      hand.rotation.y = Math.atan2(-(h.x - sh.x), -(h.z - sh.z)); // fingers point away from the shoulder

      // cupped while charging, nearly flat when it lands, relaxed otherwise
      const target = h.contact ? 0.45 : 0.28 + 0.62 * h.charge;
      curl += (target - curl) * Math.min(1, dt * 18);
      for (const d of digits) {
        d.j1.rotation.x = -curl * 0.55;
        d.j2.rotation.x = -curl * 0.95;
      }
      thumb.j1.rotation.x = -curl * 0.3;
      thumb.j2.rotation.x = -curl * 0.5;

      ring.position.set(h.x, 0.0006, h.z);
      tint.copy(cool).lerp(hot, h.charge);
      ringMat.color.copy(tint);
    },
  };
}
