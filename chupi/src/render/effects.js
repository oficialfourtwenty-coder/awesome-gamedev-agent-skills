// Transient visuals. The impact rings run on the *physics* clock, so they slow down with the
// slow-motion and stay in step with the card; the result marker runs on the real clock.
//   white ring expanding   = the push (air thrown outward)
//   blue ring contracting  = the suction (air rushing back in)
import * as THREE from 'three';
import { HAND } from '../config.js';

const geo = new THREE.RingGeometry(0.96, 1, 72);
const easeOut = (u) => 1 - (1 - u) * (1 - u);

export function createEffects(scene) {
  const simRings = [];
  const realRings = [];

  function addRing({ x, z, from, to, duration, color, delay = 0, opacity = 0.9, real = false }) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.0012, z);
    mesh.scale.setScalar(from);
    mesh.visible = false;
    scene.add(mesh);
    (real ? realRings : simRings).push({ mesh, mat, t: -delay, from, to, duration, opacity });
  }

  function advance(list, dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const r = list[i];
      r.t += dt;
      if (r.t < 0) continue;
      const u = r.t / r.duration;
      if (u >= 1) {
        scene.remove(r.mesh);
        r.mat.dispose();
        list.splice(i, 1);
        continue;
      }
      r.mesh.visible = true;
      r.mesh.scale.setScalar(r.from + (r.to - r.from) * easeOut(u));
      r.mat.opacity = r.opacity * (1 - u);
    }
  }

  return {
    slap(x, z, force) {
      addRing({ x, z, from: HAND.radius, to: 0.12 + 0.12 * force, duration: 0.14, color: 0xffffff });
      addRing({ x, z, from: 0.1 + 0.1 * force, to: HAND.radius, duration: 0.12, color: 0x66ccff, delay: 0.05, opacity: 0.8 });
    },
    /** Green / red pulse around a figurita when the slap is judged. */
    verdict(x, z, flipped) {
      const color = flipped ? 0x39d98a : 0xff4d4d;
      addRing({ x, z, from: 0.04, to: 0.1, duration: 0.9, color, opacity: 1, real: true });
      addRing({ x, z, from: 0.04, to: 0.14, duration: 0.9, color, opacity: 0.6, delay: 0.15, real: true });
    },
    update(simDt, realDt) {
      advance(simRings, simDt);
      advance(realRings, realDt);
    },
  };
}
