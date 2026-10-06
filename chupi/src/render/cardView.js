// Draws the figuritas from physics poses. A card is a thin dark-green box with coloured plates on
// both sides: the back is green (a slightly different green per owner), the face is gold with an
// orange window, so a flipped card is unmistakable. Local +Y is the face, like in the physics.
import * as THREE from 'three';
import { CARD } from '../config.js';

const COLORS = { player: 0x37c43b, ai: 0x2b9e34, face: 0xffd23f, window: 0xff9d2f, paper: 0x1d6f25 };
const EPS = 0.00012; // plates float this far off the box so they never z-fight

const material = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const paper = material(COLORS.paper);
const faceMat = material(COLORS.face);
const windowMat = material(COLORS.window);
const backMat = { player: material(COLORS.player), ai: material(COLORS.ai) };

const boxGeo = new THREE.BoxGeometry(CARD.width, CARD.thickness, CARD.length);
const plateGeo = new THREE.PlaneGeometry(CARD.width * 0.84, CARD.length * 0.86);
const windowGeo = new THREE.PlaneGeometry(CARD.width * 0.5, CARD.length * 0.46);

function plate(geo, mat, y, facing) {
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = facing * (Math.PI / 2);
  m.position.y = y;
  return m;
}

function makeCard(owner) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(boxGeo, paper);
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);
  const top = CARD.thickness / 2;
  g.add(plate(plateGeo, faceMat, top + EPS, -1)); // face, looks +Y
  g.add(plate(windowGeo, windowMat, top + 2 * EPS, -1));
  g.add(plate(plateGeo, backMat[owner], -top - EPS, 1)); // back, looks -Y
  return g;
}

const pose = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };
const LEAVE_TIME = 0.4;
const PILE = { player: { x: 0, z: 0.34 }, ai: { x: 0, z: -0.34 } }; // where a won card flies to

export function createCardView(scene) {
  const live = new Map(); // id -> group
  const leaving = []; // { group, t, to }
  const collectTo = new Map(); // id -> who won it

  const ghost = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD.width, CARD.length),
    new THREE.MeshBasicMaterial({ color: COLORS.player, transparent: true, opacity: 0.4, depthWrite: false }),
  );
  ghost.rotation.x = -Math.PI / 2;
  ghost.position.y = 0.0008;
  ghost.visible = false;
  scene.add(ghost);

  return {
    /** Called before the card disappears from physics: it will fly to the winner's pile. */
    collect(id, winner) {
      collectTo.set(id, winner);
    },

    sync(physics, alpha, dt, ghostState) {
      const ids = physics.cardIds();
      for (const id of ids) {
        let g = live.get(id);
        if (!g) {
          g = makeCard(id);
          live.set(id, g);
          scene.add(g);
        }
        physics.getPose(id, alpha, pose);
        g.position.set(pose.x, pose.y, pose.z);
        g.quaternion.set(pose.qx, pose.qy, pose.qz, pose.qw);
      }

      // cards that left physics shrink away (or fly to the winner)
      for (const [id, g] of live) {
        if (ids.includes(id)) continue;
        live.delete(id);
        leaving.push({ group: g, t: 0, from: g.position.clone(), to: PILE[collectTo.get(id)] ?? null });
        collectTo.delete(id);
      }
      for (let i = leaving.length - 1; i >= 0; i--) {
        const L = leaving[i];
        L.t += dt / LEAVE_TIME;
        const u = Math.min(1, L.t);
        const e = u * u * (3 - 2 * u);
        L.group.scale.setScalar(Math.max(0.02, 1 - 0.98 * e));
        if (L.to) {
          L.group.position.x = L.from.x + (L.to.x - L.from.x) * e;
          L.group.position.z = L.from.z + (L.to.z - L.from.z) * e;
        }
        L.group.position.y = L.from.y + 0.04 * Math.sin(Math.PI * u);
        if (u >= 1) {
          scene.remove(L.group);
          leaving.splice(i, 1);
        }
      }

      // placement preview
      ghost.visible = !!ghostState?.visible;
      if (ghost.visible) ghost.position.set(ghostState.x, 0.0008, ghostState.z);
    },
  };
}
