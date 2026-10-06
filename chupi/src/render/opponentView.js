// The rival, kneeling at the far side: two upright thighs on the knees, shins folded back along the
// floor, olive cargo pants (low-poly). It is placed relative to the camera so it always sits at the
// top of the screen, like in the reference; its shadow falls across the asphalt.
import * as THREE from 'three';

const pants = new THREE.MeshLambertMaterial({ color: 0x7d8955, flatShading: true });
const seam = new THREE.MeshLambertMaterial({ color: 0x5d6a3b, flatShading: true });
const shoe = new THREE.MeshLambertMaterial({ color: 0x2b2b30, flatShading: true });

const R = 0.062; // thigh radius
const THIGH = 0.36; // straight part of the thigh capsule
const SHIN = 0.2;

function mesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function leg(side, yaw) {
  const g = new THREE.Group();
  // thigh: upright, knee on the floor
  g.add(mesh(new THREE.CapsuleGeometry(R, THIGH, 3, 7), pants, 0, THIGH / 2 + R, 0));
  // shin: folded back along the floor, away from the camera
  const shin = mesh(new THREE.CapsuleGeometry(R * 0.8, SHIN, 3, 7), pants, 0, R * 0.8, -(SHIN / 2 + R));
  shin.rotation.x = Math.PI / 2;
  g.add(shin);
  g.add(mesh(new THREE.BoxGeometry(0.075, 0.05, 0.1), shoe, 0, 0.026, -(SHIN + R + 0.06))); // sneaker
  // cargo pocket on the outer side of the thigh, with its flap
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.11, 0.1), seam, side * (R + 0.006), 0.2, 0.012));
  g.add(mesh(new THREE.BoxGeometry(0.034, 0.03, 0.105), pants, side * (R + 0.008), 0.255, 0.012));
  g.position.x = side * 0.11;
  g.rotation.y = yaw;
  return g;
}

export function createOpponentView(scene) {
  const g = new THREE.Group();
  g.add(leg(-1, 0.14));
  g.add(leg(1, -0.1));
  scene.add(g);
  return {
    /** Put the knees at floor point (x, z); the shins run away from the camera. */
    place(x, z) {
      g.position.set(x, 0, z);
    },
  };
}
