// 2D helpers on the floor plane (x, z) for card footprints: {x, z, yaw, hx, hz}.
// A footprint's local X axis is (cos yaw, -sin yaw) and its local Z axis is (sin yaw, cos yaw).

const tmp = { x: 0, z: 0, lx: 0, lz: 0, dist: 0 };

/** Nearest point of the footprint to floor point (x, z). Writes into `out`. */
export function nearestOnFootprint(fp, x, z, out = tmp) {
  const c = Math.cos(fp.yaw);
  const s = Math.sin(fp.yaw);
  const dx = x - fp.x;
  const dz = z - fp.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const cx = Math.min(Math.max(lx, -fp.hx), fp.hx);
  const cz = Math.min(Math.max(lz, -fp.hz), fp.hz);
  out.x = fp.x + cx * c + cz * s;
  out.z = fp.z - cx * s + cz * c;
  out.lx = lx;
  out.lz = lz;
  out.dist = Math.hypot(x - out.x, z - out.z);
  return out;
}

/** Distance from floor point (x, z) to the footprint (0 if inside). */
export function distanceToFootprint(fp, x, z) {
  return nearestOnFootprint(fp, x, z, tmp).dist;
}

/** Move (x, z) outward until it is at least `minDist` from the footprint. */
export function pushOutOfFootprint(fp, x, z, minDist) {
  const n = nearestOnFootprint(fp, x, z, tmp);
  if (n.dist >= minDist) return { x, z };
  if (n.dist > 1e-6) {
    const k = minDist / n.dist;
    return { x: n.x + (x - n.x) * k, z: n.z + (z - n.z) * k };
  }
  // centre is inside the card: leave through the nearest face
  const c = Math.cos(fp.yaw);
  const s = Math.sin(fp.yaw);
  let lx = n.lx;
  let lz = n.lz;
  if (fp.hx - Math.abs(lx) < fp.hz - Math.abs(lz)) lx = (lx < 0 ? -1 : 1) * (fp.hx + minDist);
  else lz = (lz < 0 ? -1 : 1) * (fp.hz + minDist);
  return { x: fp.x + lx * c + lz * s, z: fp.z - lx * s + lz * c };
}

export const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
export const lerp = (a, b, t) => a + (b - a) * t;
