// The opponent. Deliberately simple: it picks a random side of your card, a random gap, and a
// noisy force based on a rule of thumb ("the farther away, the harder"). It makes the same
// kind of decisions a human does (where to put the palm, how long to charge).
import { AI, HAND } from '../config.js';
import { clamp } from './geometry.js';

function gaussian(rng) {
  const u = Math.max(rng(), 1e-9);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const between = (rng, [lo, hi]) => lo + rng() * (hi - lo);

/** One slap at a card footprint {x, z, yaw, hx, hz}: palm position, force, and timing. */
export function planAttack(fp, rng = Math.random) {
  const angle = rng() * Math.PI * 2;
  const gap = AI.gapMin + rng() * (AI.gapMax - AI.gapMin);
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);

  // distance from the card centre to its edge along this direction
  const c = Math.cos(fp.yaw);
  const s = Math.sin(fp.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const edge = 1 / Math.max(Math.abs(lx) / fp.hx, Math.abs(lz) / fp.hz);
  const reach = edge + HAND.radius + gap;

  const wanted = 0.35 + 17 * gap; // rule of thumb: 0.35 + 17% per cm of gap
  return {
    x: fp.x + dx * reach + gaussian(rng) * AI.aimNoise,
    z: fp.z + dz * reach + gaussian(rng) * AI.aimNoise,
    charge: clamp(wanted + gaussian(rng) * AI.chargeNoise, 0.2, 1),
    aimTime: between(rng, AI.aimTime),
    thinkTime: between(rng, AI.thinkTime),
  };
}
