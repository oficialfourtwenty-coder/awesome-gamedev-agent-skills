// Every tunable lives here. SI units (m, kg, s, Pa) unless a comment says otherwise.

// ---------------------------------------------------------------- physics --
export const PHYSICS = {
  hz: 480, // fixed simulation rate: the slap pulse only lasts ~40 ms
  gravity: 9.81,
  airDensity: 1.2, // kg/m^3
  lengthUnit: 0.1, // tells Rapier our bodies are cm-sized so its tolerances scale down
  solverIterations: 8,
  maxStepsPerFrame: 64, // spiral-of-death guard
};

// A figurita: a thin box. Local +Y is the picture side ("face"), -Y the back.
export const CARD = {
  width: 0.05, // local X
  length: 0.075, // local Z
  thickness: 0.002, // real ones are ~0.4 mm; a bit thicker keeps contacts robust
  mass: 0.0008, // ~0.8 g: a real sticker is very light
  friction: 0.5,
  restitution: 0.05,
  linearDamping: 0, // extra air drag on top of the aerodynamic model (1/s)
  angularDamping: 8, // extra spin damping: a tumbling paper plate sheds spin fast (1/s)
  dropHeight: 0.02, // placed this high, then falls flat onto the floor
  panels: [4, 6], // aerodynamic sampling grid across the card (x, z)
};

export const FLOOR = {
  friction: 0.6,
  restitution: 0.05,
  halfWidth: 0.75, // visible area (x)
  halfDepth: 0.45, // visible area (z)
};

// The slap. The hand compresses the air, which jets out along the floor
// (push), then rushes back in (suction). Forces on the card come from
//   1. pressure lift: air getting under the card edge / low pressure above it
//   2. flat-plate aerodynamics of the card moving through that airflow
export const BLAST = {
  speedMin: 6, // m/s air speed at the hand rim for a 0% charge slap
  speedMax: 29, // ... and for a 100% charge slap
  radialExponent: 1.3, // jet speed falls off as (handRadius / r)^exponent (ideal radial wall jet 1.0, losses add)
  pushTime: 0.012, // s, outward pulse
  suctionTime: 0.03, // s, inward pulse that follows
  suctionInflow: 0.45, // inflow speed relative to the outflow peak
  underflowCoeff: 2, // pressure under the card edge, in dynamic-pressure units
  underflowReach: 0.02, // m, how far under the card that pressure reaches
  suctionLiftCoeff: 0.5, // low pressure above the card near the hand
  suctionReach: 0.035, // m
  jetHeight: 0.015, // m, the jet hugs the floor: speed fades with height
  liftGateHeight: 0.005, // m, pressure under the card leaks away once the edge is this high
  plateMaxCn: 2.4, // unsteady drag of a light paper plate tumbling in air (steady flow is ~1.3)
  plateLiftSlope: 6.283, // 2*pi: small-angle slope
  plateTangentialCd: 0.1,
  cutoffRadius: 0.3, // m, ignore the blast beyond this distance
  maxForce: 3, // N, sanity clamp (a strong slap is well under this)
};

// ------------------------------------------------------------------- hand --
export const HAND = {
  radius: 0.045, // palm footprint
  margin: 0.003, // min gap between palm rim and any card (no hand-on-card hits)
};

// Hand animation (seconds / metres). The palm only exists visually; the physics is the blast.
export const HAND_ANIM = {
  hoverHeight: 0.03, // palm height while aiming
  chargeRise: 0.05, // extra height at 100% charge (the palm winds up)
  contactHeight: 0.007, // palm height when it lands
  slapTimeSoft: 0.13, // swing time at 0% charge
  slapTimeHard: 0.06, // swing time at 100% charge
  holdTime: 0.08, // palm stays down this long after impact
  riseTime: 0.35, // then lifts away
  follow: 22, // how quickly the palm follows the pointer (1/s)
};

// ------------------------------------------------------------------ rules --
export const RULES = {
  startingFiguritas: 5, // per side
  maxRounds: 10,
  attemptsPerRound: 2, // misses each before a round is called a draw
  chargeTime: 1.4, // seconds to charge 0 -> 100% while holding
  settleDelay: 0.55, // wait after placing so the card lies still
  resultDelay: { flip: 1.8, miss: 1.1, draw: 1.3 },
  // where each side lays its figurita (x range, z range). Player is nearest the camera (+z).
  zones: {
    player: { x: [-0.16, 0.16], z: [0.07, 0.17] },
    ai: { x: [-0.16, 0.16], z: [-0.17, -0.07] },
  },
  placeYaw: 0.25, // random tilt (rad) of a freshly laid card
  handBounds: { x: 0.4, z: 0.34 }, // the palm can't leave this area
};

// ------------------------------------------------------------- simple AI --
export const AI = {
  gapMin: 0.005, // m between palm rim and card edge it aims for
  gapMax: 0.028,
  aimNoise: 0.004, // m, positional error
  chargeNoise: 0.15, // error on the force it picks
  aimTime: [0.7, 1.2], // s to move the palm into place
  thinkTime: [0.2, 0.5], // s pause before charging
};

// --------------------------------------------------------------- feedback --
export const FEEDBACK = {
  slowmoScale: 0.3, // world speed right after a slap (1 = off)
  slowmoHold: 0.7, // real seconds at that speed...
  slowmoRamp: 0.35, // ...then ease back to normal
  shakeMax: 0.012, // camera shake (m) at 100% charge
};

// ----------------------------------------------------------------- camera --
export const CAMERA = {
  fov: 50,
  pitch: 62, // degrees above the floor: first person, looking down at the ground
  wide: 0.8, // distance while laying figuritas: both zones in view
  close: 0.5, // distance while someone is slapping: the target figurita fills the view
  follow: 3.5, // how quickly it glides to a new focus (1/s)
};

// PS1-ish rendering: low internal resolution, no antialiasing, nearest-neighbour upscale
export const RENDER = { pixelScale: 0.6 };
