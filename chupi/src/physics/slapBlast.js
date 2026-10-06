// The air disturbance made by one slap. Pure functions, no engine imports, so it
// can be reasoned about (and swept in Node) on its own.
//
//   t = 0                    the palm hits the floor
//   0 .. pushTime            air squeezed out of the palm: ground-hugging jet, outward
//   pushTime .. +suctionTime air rushes back in: low-pressure pocket around the palm
import { BLAST, HAND, PHYSICS } from '../config.js';

export const BLAST_DURATION = BLAST.pushTime + BLAST.suctionTime;

/** Air speed at the palm rim for a charge in 0..1. */
export function rimSpeedFor(charge) {
  const c = Math.min(Math.max(charge, 0), 1);
  return BLAST.speedMin + (BLAST.speedMax - BLAST.speedMin) * c;
}

export function createBlast(x, z, charge) {
  return { x, z, charge, rimSpeed: rimSpeedFor(charge), t: 0 };
}

export const isBlastActive = (b) => b.t < BLAST_DURATION;

/** Smooth outward pulse, 0..1..0 over pushTime. */
export function pushEnvelope(t) {
  return t > 0 && t < BLAST.pushTime ? Math.sin((Math.PI * t) / BLAST.pushTime) : 0;
}

/** Smooth inward pulse, 0..1..0 over suctionTime, starting right after the push. */
export function suctionEnvelope(t) {
  const s = t - BLAST.pushTime;
  return s > 0 && s < BLAST.suctionTime ? Math.sin((Math.PI * s) / BLAST.suctionTime) : 0;
}

/** Jet speed relative to the rim speed at distance r from the palm centre. */
export function radialDecay(r) {
  return Math.pow(HAND.radius / Math.max(r, HAND.radius), BLAST.radialExponent);
}

/**
 * Horizontal air velocity at floor position (px, pz) and height h above the floor.
 * Positive radial speed is outward (push), negative is inward (suction).
 */
export function airVelocity(b, px, pz, h, t, out) {
  const dx = px - b.x;
  const dz = pz - b.z;
  const dist = Math.hypot(dx, dz) || 1e-9;
  const signed = pushEnvelope(t) - BLAST.suctionInflow * suctionEnvelope(t);
  const fade = Math.exp(-((h * h) / (BLAST.jetHeight * BLAST.jetHeight)));
  const speed = b.rimSpeed * radialDecay(dist) * signed * fade;
  out.x = (speed * dx) / dist;
  out.z = (speed * dz) / dist;
}

/**
 * Net upward pressure (Pa) on a card panel that is lying on the floor.
 * rEdge  = distance palm centre -> nearest card edge (where the jet meets the card)
 * rPanel = distance palm centre -> this panel
 *
 * push:    the jet gets under the near edge; pressure decays with depth under the card
 * suction: low pressure above the card near the palm, with the floor-side still at ambient
 */
export function pressureLift(b, t, rEdge, rPanel) {
  const q = 0.5 * PHYSICS.airDensity;
  let p = 0;

  const push = pushEnvelope(t);
  if (push > 0) {
    const vEdge = b.rimSpeed * radialDecay(rEdge) * push;
    p += BLAST.underflowCoeff * q * vEdge * vEdge * Math.exp(-(rPanel - rEdge) / BLAST.underflowReach);
  }

  const suck = suctionEnvelope(t);
  if (suck > 0) {
    const vIn = b.rimSpeed * BLAST.suctionInflow * suck;
    p += BLAST.suctionLiftCoeff * q * vIn * vIn * Math.exp(-(rPanel - HAND.radius) / BLAST.suctionReach);
  }
  return p;
}
