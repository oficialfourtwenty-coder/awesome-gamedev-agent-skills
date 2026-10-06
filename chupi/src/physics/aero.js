// Air forces on one figurita, sampled over a grid of small panels so that both the
// net force and the torque (which is what flips the card) come out right.
//
// Per panel:
//   * pressure lift  - from the slap, only while the panel is close to the floor
//   * flat-plate aero - normal force + a bit of tangential drag from the air moving
//                       relative to the panel (slap jet minus the panel's own velocity).
//                       With no slap this is plain air resistance, which is what makes a
//                       light card float down instead of dropping like a stone.
import { BLAST, CARD, HAND, PHYSICS } from '../config.js';
import { airVelocity, pressureLift } from './slapBlast.js';

const HX = CARD.width / 2;
const HZ = CARD.length / 2;
const HT = CARD.thickness / 2;
const [NX, NZ] = CARD.panels;
const N = NX * NZ;
const PANEL_AREA = (CARD.width / NX) * (CARD.length / NZ);
const HALF_PITCH = 0.5 * Math.min(CARD.width / NX, CARD.length / NZ);
const RHO = PHYSICS.airDensity;

const PANEL_X = new Float64Array(N);
const PANEL_Z = new Float64Array(N);
for (let i = 0; i < NX; i++) {
  for (let j = 0; j < NZ; j++) {
    PANEL_X[i * NZ + j] = ((i + 0.5) / NX) * CARD.width - HX;
    PANEL_Z[i * NZ + j] = ((j + 0.5) / NZ) * CARD.length - HZ;
  }
}

// scratch buffers (module level: this runs 480x per second)
const RX = new Float64Array(N);
const RY = new Float64Array(N);
const RZ = new Float64Array(N);
const air = { x: 0, z: 0 };
const reachBlast = [];
const reachEdge = [];

/**
 * @param s       card state {px,py,pz, qx,qy,qz,qw, vx,vy,vz, wx,wy,wz}
 * @param blasts  active slap blasts
 * @param dtHalf  half a step: forces use the pulse value at mid-step
 * @param out     receives {fx,fy,fz, tx,ty,tz} (world frame, torque about the centre of mass)
 */
export function computeAeroLoad(s, blasts, dtHalf, out) {
  const { qx, qy, qz, qw } = s;
  const xx = qx * qx, yy = qy * qy, zz = qz * qz;
  const xy = qx * qy, xz = qx * qz, yz = qy * qz;
  const wx_ = qw * qx, wy_ = qw * qy, wz_ = qw * qz;
  const r00 = 1 - 2 * (yy + zz), r01 = 2 * (xy - wz_), r02 = 2 * (xz + wy_);
  const r10 = 2 * (xy + wz_), r11 = 1 - 2 * (xx + zz), r12 = 2 * (yz - wx_);
  const r20 = 2 * (xz - wy_), r21 = 2 * (yz + wx_), r22 = 1 - 2 * (xx + yy);
  const nx = r01, ny = r11, nz = r21; // card normal (local +Y) in world

  for (let k = 0; k < N; k++) {
    const lx = PANEL_X[k], lz = PANEL_Z[k];
    RX[k] = r00 * lx + r02 * lz;
    RY[k] = r10 * lx + r12 * lz;
    RZ[k] = r20 * lx + r22 * lz;
  }

  // Which blasts reach this card, and where does the jet first meet it?
  let reach = 0;
  for (const b of blasts) {
    let rMin = Infinity;
    for (let k = 0; k < N; k++) {
      const r = Math.hypot(s.px + RX[k] - b.x, s.pz + RZ[k] - b.z);
      if (r < rMin) rMin = r;
    }
    if (rMin > BLAST.cutoffRadius) continue;
    reachBlast[reach] = b;
    reachEdge[reach] = Math.max(HAND.radius, rMin - HALF_PITCH);
    reach++;
  }

  let fx = 0, fy = 0, fz = 0, tx = 0, ty = 0, tz = 0;
  const halfRho = 0.5 * RHO;

  for (let k = 0; k < N; k++) {
    const rx = RX[k], ry = RY[k], rz = RZ[k];
    const px = s.px + rx, py = s.py + ry, pz = s.pz + rz;
    const h = Math.max(0, py - HT);

    // velocity of this panel
    const vx = s.vx + s.wy * rz - s.wz * ry;
    const vy = s.vy + s.wz * rx - s.wx * rz;
    const vz = s.vz + s.wx * ry - s.wy * rx;

    // air velocity here (sum of all blasts) and pressure lift
    let ux = 0, uz = 0, lift = 0;
    const gate = Math.exp(-((h * h) / (BLAST.liftGateHeight * BLAST.liftGateHeight)));
    for (let i = 0; i < reach; i++) {
      const b = reachBlast[i];
      const tm = b.t + dtHalf;
      airVelocity(b, px, pz, h, tm, air);
      ux += air.x;
      uz += air.z;
      const r = Math.hypot(px - b.x, pz - b.z);
      lift += pressureLift(b, tm, reachEdge[i], r);
    }

    // flat-plate aerodynamics on the flow relative to the panel
    const wx = ux - vx, wy = -vy, wz = uz - vz;
    const wn = wx * nx + wy * ny + wz * nz;
    const w2 = wx * wx + wy * wy + wz * wz;
    let pfx = 0, pfy = 0, pfz = 0;
    if (w2 > 1e-8) {
      const w = Math.sqrt(w2);
      const cn = Math.min(BLAST.plateLiftSlope * Math.abs(wn / w), BLAST.plateMaxCn);
      const fN = halfRho * PANEL_AREA * w2 * cn * Math.sign(wn);
      const ttx = wx - wn * nx, tty = wy - wn * ny, ttz = wz - wn * nz;
      const tMag = Math.sqrt(ttx * ttx + tty * tty + ttz * ttz);
      const fT = halfRho * PANEL_AREA * BLAST.plateTangentialCd * tMag;
      pfx = fN * nx + fT * ttx;
      pfy = fN * ny + fT * tty;
      pfz = fN * nz + fT * ttz;
    }
    pfy += lift * gate * PANEL_AREA;

    fx += pfx; fy += pfy; fz += pfz;
    tx += ry * pfz - rz * pfy;
    ty += rz * pfx - rx * pfz;
    tz += rx * pfy - ry * pfx;
  }

  const fMag = Math.hypot(fx, fy, fz);
  const k = fMag > BLAST.maxForce ? BLAST.maxForce / fMag : 1;
  out.fx = fx * k; out.fy = fy * k; out.fz = fz * k;
  out.tx = tx * k; out.ty = ty * k; out.tz = tz * k;
}
