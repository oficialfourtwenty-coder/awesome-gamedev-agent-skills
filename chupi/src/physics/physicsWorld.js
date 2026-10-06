// Rapier world + figuritas + slap blasts. No rendering, no game rules: just physics.
// Works in the browser and in Node (scripts/simulate.mjs uses it headless).
import RAPIER from '@dimforge/rapier3d-compat';
import { CARD, FLOOR, PHYSICS } from '../config.js';
import { createBlast, isBlastActive } from './slapBlast.js';
import { computeAeroLoad } from './aero.js';

export const FIXED_DT = 1 / PHYSICS.hz;
const HT = CARD.thickness / 2;
const CARD_VOLUME = CARD.width * CARD.length * CARD.thickness;

export async function createPhysics() {
  await RAPIER.init();

  const world = new RAPIER.World({ x: 0, y: -PHYSICS.gravity, z: 0 });
  world.timestep = FIXED_DT;
  world.lengthUnit = PHYSICS.lengthUnit;
  world.numSolverIterations = PHYSICS.solverIterations;

  // The floor is a thick static slab, far bigger than what the camera sees, so a
  // card can never tunnel through it or slide off the world.
  const floorBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(5, 0.5, 5)
      .setTranslation(0, -0.5, 0)
      .setFriction(FLOOR.friction)
      .setRestitution(FLOOR.restitution),
    floorBody,
  );

  const cards = new Map();
  let blasts = [];
  let time = 0;
  const load = { fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0 };
  const vec = { x: 0, y: 0, z: 0 };

  function readState(card) {
    const b = card.body;
    const t = b.translation(), q = b.rotation(), v = b.linvel(), w = b.angvel();
    const s = card.s;
    s.px = t.x; s.py = t.y; s.pz = t.z;
    s.qx = q.x; s.qy = q.y; s.qz = q.z; s.qw = q.w;
    s.vx = v.x; s.vy = v.y; s.vz = v.z;
    s.wx = w.x; s.wy = w.y; s.wz = w.z;
  }

  function derive(card, dt) {
    const { s, info } = card;
    const { qx, qy, qz, qw } = s;
    const upY = 1 - 2 * (qx * qx + qz * qz);
    const r00 = 1 - 2 * (qy * qy + qz * qz);
    const r20 = 2 * (qx * qz - qy * qw);
    const r10 = 2 * (qx * qy + qz * qw);
    const r12 = 2 * (qy * qz - qx * qw);

    info.x = s.px; info.y = s.py; info.z = s.pz;
    info.upY = upY;
    info.faceUp = upY > 0;
    info.yaw = Math.atan2(-r20, r00); // orientation of the (flat) footprint
    info.speed = Math.hypot(s.vx, s.vy, s.vz);
    info.angSpeed = Math.hypot(s.wx, s.wy, s.wz);
    info.height = Math.max(0, s.py - HT);
    // how far the card's highest point is above where a flat card's top surface sits (0 at rest)
    info.tip = s.py + Math.abs(r10) * (CARD.width / 2) + Math.abs(upY) * HT + Math.abs(r12) * (CARD.length / 2) - CARD.thickness;
    if (info.tip > info.peakTip) info.peakTip = info.tip;

    // count real turn-overs (with hysteresis so wobbling near vertical doesn't count)
    const side = upY > 0.3 ? 1 : upY < -0.3 ? -1 : 0;
    if (side !== 0) {
      if (info.lastSide !== 0 && side !== info.lastSide) info.turns++;
      info.lastSide = side;
    }

    const flat = Math.abs(upY) > 0.99;
    info.settled = flat && info.height < 0.0015 && info.speed < 0.004 && info.angSpeed < 0.15;
    info.restTime = info.settled ? info.restTime + dt : 0;
  }

  function removeCard(id) {
    const card = cards.get(id);
    if (!card) return;
    world.removeRigidBody(card.body);
    cards.delete(id);
  }

  /** Lay a card on the floor, face-down unless faceUp. It drops from `drop` metres. */
  function placeCard(id, { x, z, yaw = 0, faceUp = false, drop = CARD.dropHeight }) {
    removeCard(id);
    const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2);
    // face-down = yaw composed with a half turn about the horizontal X axis
    const q = faceUp ? { x: 0, y: sy, z: 0, w: cy } : { x: cy, y: 0, z: -sy, w: 0 };
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, HT + drop, z)
        .setRotation(q)
        .setCcdEnabled(true) // a 2 mm plate moving several mm per step must not tunnel
        .setLinearDamping(CARD.linearDamping)
        .setAngularDamping(CARD.angularDamping)
        .setCanSleep(true),
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(CARD.width / 2, HT, CARD.length / 2)
        .setDensity(CARD.mass / CARD_VOLUME)
        .setFriction(CARD.friction)
        .setRestitution(CARD.restitution),
      body,
    );
    const card = {
      id,
      body,
      s: {},
      prev: { x, y: HT + drop, z, qx: q.x, qy: q.y, qz: q.z, qw: q.w },
      info: { id, peakTip: 0, turns: 0, lastSide: 0, restTime: 0, settled: false },
      hasForce: false,
    };
    readState(card);
    derive(card, 0);
    card.info.peakTip = 0;
    card.info.turns = 0;
    card.info.lastSide = card.info.upY > 0 ? 1 : -1;
    cards.set(id, card);
    return card.info;
  }

  /** The palm hits the floor at (x, z). charge is 0..1. */
  function slap({ x, z, charge }) {
    const blast = createBlast(x, z, charge);
    blasts.push(blast);
    for (const c of cards.values()) {
      c.info.peakTip = 0;
      c.info.turns = 0;
      c.info.lastSide = c.info.upY > 0 ? 1 : -1;
      c.body.wakeUp();
    }
    return blast;
  }

  /** Advance the simulation by one fixed step. */
  function step() {
    const half = FIXED_DT * 0.5;
    const blasting = blasts.length > 0;

    for (const c of cards.values()) {
      const s = c.s;
      c.prev.x = s.px; c.prev.y = s.py; c.prev.z = s.pz;
      c.prev.qx = s.qx; c.prev.qy = s.qy; c.prev.qz = s.qz; c.prev.qw = s.qw;

      const moving = c.info.speed > 1e-3 || c.info.angSpeed > 1e-2 || c.info.height > 5e-4;
      if (blasting || moving) {
        computeAeroLoad(s, blasts, half, load);
        c.body.resetForces(false);
        c.body.resetTorques(false);
        vec.x = load.fx; vec.y = load.fy; vec.z = load.fz;
        c.body.addForce(vec, true);
        vec.x = load.tx; vec.y = load.ty; vec.z = load.tz;
        c.body.addTorque(vec, true);
        c.hasForce = true;
      } else if (c.hasForce) {
        c.body.resetForces(false);
        c.body.resetTorques(false);
        c.hasForce = false;
      }
    }

    world.step();
    time += FIXED_DT;

    for (const b of blasts) b.t += FIXED_DT;
    if (blasting) blasts = blasts.filter(isBlastActive);

    for (const c of cards.values()) {
      readState(c);
      derive(c, FIXED_DT);
    }
  }

  return {
    placeCard,
    removeCard,
    removeAll: () => [...cards.keys()].forEach(removeCard),
    slap,
    step,
    /** live, read-only snapshot of one card (null if absent) */
    getCard: (id) => cards.get(id)?.info ?? null,
    cardIds: () => [...cards.keys()],
    /** Flat-card footprint for aim clamping: centre, yaw, half extents. */
    footprint(id) {
      const c = cards.get(id);
      if (!c) return null;
      return { x: c.info.x, z: c.info.z, yaw: c.info.yaw, hx: CARD.width / 2, hz: CARD.length / 2 };
    },
    /** Interpolated render pose between the last two physics steps. */
    getPose(id, alpha, out) {
      const c = cards.get(id);
      if (!c) return null;
      const p = c.prev, s = c.s;
      out.x = p.x + (s.px - p.x) * alpha;
      out.y = p.y + (s.py - p.y) * alpha;
      out.z = p.z + (s.pz - p.z) * alpha;
      // nlerp is plenty accurate for the tiny rotation of one 2 ms step
      const dot = p.qx * s.qx + p.qy * s.qy + p.qz * s.qz + p.qw * s.qw;
      const sign = dot < 0 ? -1 : 1;
      let qx = p.qx + (sign * s.qx - p.qx) * alpha;
      let qy = p.qy + (sign * s.qy - p.qy) * alpha;
      let qz = p.qz + (sign * s.qz - p.qz) * alpha;
      let qw = p.qw + (sign * s.qw - p.qw) * alpha;
      const n = Math.hypot(qx, qy, qz, qw) || 1;
      out.qx = qx / n; out.qy = qy / n; out.qz = qz / n; out.qw = qw / n;
      return out;
    },
    get time() {
      return time;
    },
    get blastActive() {
      return blasts.length > 0;
    },
  };
}
