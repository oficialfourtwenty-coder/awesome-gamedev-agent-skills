// Headless sweep of the slap physics (no browser, no rendering).
//
//   npm run sim                         outcome grids: charge (columns) x gap (rows), per side of the card
//   npm run sim -- trace +x 1 60        time series for one slap: side, gap in cm, charge in %
//
// Cell legend:  .  nothing   ^  edge lifted, fell back   F  flipped (face-up)
//               2  turned over twice -> face-down again  3  three turns -> face-up   *  other
import { createPhysics, FIXED_DT } from '../src/physics/physicsWorld.js';
import { CARD, HAND } from '../src/config.js';

const phys = await createPhysics();
const HX = CARD.width / 2;
const HZ = CARD.length / 2;
const R = HAND.radius;

/** Palm centre for a slap with `gap` metres between palm rim and the card edge/corner. */
function handAt(side, gap) {
  const d = R + gap;
  switch (side) {
    case '+x': return { x: HX + d, z: 0 };
    case '-x': return { x: -HX - d, z: 0 };
    case '+z': return { x: 0, z: HZ + d };
    case '-z': return { x: 0, z: -HZ - d };
    case 'corner': return { x: HX + d * Math.SQRT1_2, z: HZ + d * Math.SQRT1_2 };
    default: throw new Error(`unknown side ${side}`);
  }
}

function setup() {
  phys.removeAll();
  phys.placeCard('t', { x: 0, z: 0, yaw: 0, faceUp: false, drop: 0.0002 });
  for (let i = 0; i < 0.4 / FIXED_DT; i++) phys.step();
  return phys.getCard('t');
}

function trial(side, gap, charge, onStep) {
  const card = setup();
  const x0 = card.x, z0 = card.z;
  const p = handAt(side, gap);
  phys.slap({ x: p.x, z: p.z, charge });
  const t0 = phys.time;
  while (phys.time - t0 < 5) {
    phys.step();
    if (onStep) onStep(phys.time - t0, card);
    if (phys.time - t0 > 0.15 && card.restTime > 0.3) break;
  }
  return {
    faceUp: card.faceUp,
    turns: card.turns,
    tip: card.peakTip,
    moved: Math.hypot(card.x - x0, card.z - z0),
    settle: phys.time - t0,
  };
}

function symbol(r) {
  if (r.faceUp && r.turns === 1) return 'F';
  if (r.faceUp && r.turns >= 3) return '3';
  if (!r.faceUp && r.turns === 0) return r.tip > 0.004 ? '^' : '.';
  if (!r.faceUp && r.turns === 2) return '2';
  return '*';
}

const [cmd, ...args] = process.argv.slice(2);

if (cmd === 'trace') {
  const [side = '+x', gapCm = '1', chargePct = '60', everyMs = '20'] = args;
  const gap = Number(gapCm) / 100;
  const charge = Number(chargePct) / 100;
  console.log(`trace: side ${side}, gap ${gapCm} cm, charge ${chargePct}%`);
  console.log('   t(ms)  tip(mm)  upY    speed(m/s)  spin(rad/s)  x(cm)   z(cm)  turns');
  let next = 0;
  const r = trial(side, gap, charge, (t, c) => {
    if (t >= next) {
      console.log(
        `${(t * 1000).toFixed(0).padStart(7)} ${(c.tip * 1000).toFixed(1).padStart(8)} ${c.upY.toFixed(2).padStart(6)} ` +
          `${c.speed.toFixed(2).padStart(11)} ${c.angSpeed.toFixed(1).padStart(12)} ${(c.x * 100).toFixed(1).padStart(7)} ${(c.z * 100).toFixed(1).padStart(7)}  ${c.turns}`,
      );
      next += Number(everyMs) / 1000;
    }
  });
  console.log(`result: ${r.faceUp ? 'FLIPPED (face-up)' : 'face-down'}  turns=${r.turns}  peak tip=${(r.tip * 100).toFixed(1)} cm  moved=${(r.moved * 100).toFixed(1)} cm  settled after ${r.settle.toFixed(2)} s`);
} else {
  const gaps = [0, 0.005, 0.01, 0.02, 0.03, 0.04, 0.06, 0.08];
  const charges = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
  const sides = args.length ? args : ['+x', '+z', 'corner'];
  const started = Date.now();
  for (const side of sides) {
    console.log(`\nside ${side}   (columns: charge ${charges.map((c) => Math.round(c * 100)).join(' ')} %)`);
    for (const gap of gaps) {
      let row = '';
      let stats = '';
      let best = null;
      for (const charge of charges) {
        const r = trial(side, gap, charge);
        row += ` ${symbol(r)}  `.slice(0, 4);
        if (r.faceUp && (!best || charge < best.charge)) best = { charge, moved: r.moved, tip: r.tip };
      }
      if (best) stats = `  first flip at ${Math.round(best.charge * 100)}%  (tip ${(best.tip * 100).toFixed(1)} cm, moved ${(best.moved * 100).toFixed(1)} cm)`;
      console.log(`gap ${(gap * 100).toFixed(1).padStart(4)} cm |${row}|${stats}`);
    }
  }
  console.log(`\n${((Date.now() - started) / 1000).toFixed(1)} s`);
}
