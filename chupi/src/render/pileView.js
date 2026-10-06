// The figuritas each side still holds, drawn as two stacks of green cards at the edges of the
// screen (like in the reference). The stack height is the score.
import * as THREE from 'three';
import { CARD } from '../config.js';

const mat = new THREE.MeshLambertMaterial({ color: 0x2fae33, flatShading: true });
const geo = new THREE.BoxGeometry(CARD.width, 0.0025, CARD.length);

function makePile(scene, yaw) {
  const g = new THREE.Group();
  g.rotation.y = yaw;
  g.count = -1;
  scene.add(g);
  return g;
}

function setCount(pile, n) {
  if (pile.count === n) return;
  pile.count = n;
  pile.clear();
  let seed = 3 + n;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    m.position.set((rnd() - 0.5) * 0.008, 0.0013 + i * 0.0027, (rnd() - 0.5) * 0.008);
    m.rotation.y = (rnd() - 0.5) * 0.4;
    pile.add(m);
  }
}

export function createPileView(scene) {
  const piles = { ai: makePile(scene, 0.5), player: makePile(scene, -0.3) };
  const anchor = { ai: [-0.8, 0.2], player: [-0.28, -0.82] }; // screen positions (NDC)

  return {
    /** counts = figuritas held but not currently on the floor, per side. */
    sync(view, counts) {
      for (const side of ['ai', 'player']) {
        setCount(piles[side], Math.max(0, counts[side]));
        const p = view.floorFromNdc(anchor[side][0], anchor[side][1]);
        if (p) piles[side].position.set(p.x, 0, p.z);
      }
    },
  };
}
