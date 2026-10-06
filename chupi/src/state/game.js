// The rules, as a small state machine. No Three.js, no Rapier: it asks `physics` to place cards,
// slap and report card state, and announces what happened through events.
//
//   place -> settle -> aim -> charge -> slap -> resolve -> result -> (aim | next round | over)
//
// Each round both sides lay one figurita face-down. Then the sides alternate slaps at the
// *other* side's figurita. Flip it and you keep it; miss and the turn passes.
import { FEEDBACK, HAND, HAND_ANIM, RULES } from '../config.js';
import { createEmitter } from '../core/emitter.js';
import { T } from '../text.js';
import { planAttack } from './ai.js';
import { clamp, distanceToFootprint, lerp, pushOutOfFootprint } from './geometry.js';

export const PHASE = {
  PLACE: 'place',
  SETTLE: 'settle',
  AIM: 'aim',
  CHARGE: 'charge',
  SLAP: 'slap',
  RESOLVE: 'resolve',
  RESULT: 'result',
  OVER: 'over',
};

const other = (who) => (who === 'player' ? 'ai' : 'player');
const smooth = (t) => t * t * (3 - 2 * t);

export function createGame({ physics, rng = Math.random }) {
  const bus = createEmitter();

  /** Read-only for everyone else: views and the HUD poll this every frame. */
  const state = {
    phase: PHASE.PLACE,
    round: 0,
    maxRounds: RULES.maxRounds,
    scores: { player: RULES.startingFiguritas, ai: RULES.startingFiguritas },
    attacker: 'player',
    defender: 'ai',
    attempts: { player: 0, ai: 0 },
    charge: 0,
    aimGap: null, // live gap (m) between palm rim and the target card's edge
    hand: { visible: false, owner: 'player', x: 0, z: 0.25, height: 0.1, charge: 0, contact: false },
    ghost: { visible: false, x: 0, z: 0.12, yaw: 0 },
    message: '',
    hint: '',
    last: null, // numbers from the last slap (force, gap, lift, turns, flipped)
    timeScale: 1, // physics clock speed; < 1 right after a slap
    winner: null,
  };

  const pointer = { x: 0, z: 0, seen: false, down: false };
  let t = 0; // real seconds in the current phase
  let plan = null; // the AI's plan for its current slap
  let handFrom = { x: 0, z: 0 };
  let swing = null; // { from, duration } while the palm comes down
  let impact = null; // the slap being resolved
  let slowT = 0;
  let collected = false;
  let resultDelay = 1; // how long the current result stays on screen

  function setPhase(phase, message = '', hint = '') {
    state.phase = phase;
    state.message = message;
    state.hint = hint;
    t = 0;
    bus.emit('phase', phase);
  }

  // -------------------------------------------------------------- helpers --

  /** Keep the palm inside the play area and never on top of a figurita. */
  function clampHand(x, z) {
    const b = RULES.handBounds;
    let p = { x: clamp(x, -b.x, b.x), z: clamp(z, -b.z, b.z) };
    const min = HAND.radius + HAND.margin;
    for (let pass = 0; pass < 2; pass++) {
      for (const id of physics.cardIds()) {
        const fp = physics.footprint(id);
        if (fp) p = pushOutOfFootprint(fp, p.x, p.z, min);
      }
    }
    return p;
  }

  function gapToTarget(x, z) {
    const fp = physics.footprint(state.defender);
    return fp ? distanceToFootprint(fp, x, z) - HAND.radius : null;
  }

  function randomSpot(zone) {
    return {
      x: lerp(zone.x[0], zone.x[1], rng()),
      z: lerp(zone.z[0], zone.z[1], rng()),
      yaw: (rng() * 2 - 1) * RULES.placeYaw,
    };
  }

  // ----------------------------------------------------------- game flow --

  function newGame() {
    state.scores.player = state.scores.ai = RULES.startingFiguritas;
    state.round = 0;
    state.winner = null;
    state.last = null;
    startRound();
  }

  function startRound() {
    physics.removeAll();
    if (state.round >= state.maxRounds || state.scores.player <= 0 || state.scores.ai <= 0) {
      endGame();
      return;
    }
    state.round++;
    state.attempts.player = state.attempts.ai = 0;
    state.attacker = state.round % 2 === 1 ? 'player' : 'ai';
    state.defender = other(state.attacker);
    state.hand.visible = false;
    state.ghost.visible = false;
    state.charge = 0;
    state.timeScale = 1;

    // the AI lays its figurita first; the player lays theirs on click
    const spot = randomSpot(RULES.zones.ai);
    physics.placeCard('ai', spot);
    bus.emit('place', { owner: 'ai', ...spot });
    bus.emit('round', { round: state.round });
    setPhase(PHASE.PLACE);
  }

  function placePlayerCard(x, z) {
    const zone = RULES.zones.player;
    const spot = {
      x: clamp(x, zone.x[0], zone.x[1]),
      z: clamp(z, zone.z[0], zone.z[1]),
      yaw: (rng() * 2 - 1) * RULES.placeYaw,
    };
    physics.placeCard('player', spot);
    bus.emit('place', { owner: 'player', ...spot });
    state.ghost.visible = false;
    setPhase(PHASE.SETTLE);
  }

  function beginAim() {
    state.charge = 0;
    state.aimGap = null;
    state.hand.owner = state.attacker;
    state.hand.contact = false;
    state.hand.charge = 0;
    state.hand.height = HAND_ANIM.hoverHeight;

    if (state.attacker === 'player') {
      state.hand.visible = pointer.seen;
      if (pointer.seen) {
        const p = clampHand(pointer.x, pointer.z);
        state.hand.x = p.x;
        state.hand.z = p.z;
      }
      setPhase(PHASE.AIM);
    } else {
      plan = planAttack(physics.footprint(state.defender), rng);
      const target = clampHand(plan.x, plan.z);
      plan.x = target.x;
      plan.z = target.z;
      // the AI's palm comes in from its end of the table
      handFrom = { x: target.x * 0.6, z: -RULES.handBounds.z };
      state.hand.visible = true;
      state.hand.x = handFrom.x;
      state.hand.z = handFrom.z;
      setPhase(PHASE.AIM);
    }
  }

  function beginCharge() {
    state.charge = 0;
    state.hand.charge = 0;
    if (state.attacker === 'player') {
      // a touch has no hover: the palm appears where the finger lands
      if (!state.hand.visible) {
        const p = clampHand(pointer.x, pointer.z);
        state.hand.x = p.x;
        state.hand.z = p.z;
        state.hand.visible = true;
      }
      setPhase(PHASE.CHARGE);
    } else {
      setPhase(PHASE.CHARGE);
    }
    bus.emit('chargeStart', { owner: state.attacker });
  }

  function beginSlap() {
    const duration = lerp(HAND_ANIM.slapTimeSoft, HAND_ANIM.slapTimeHard, state.charge);
    swing = { from: state.hand.height, duration };
    bus.emit('chargeEnd', { owner: state.attacker });
    setPhase(PHASE.SLAP);
  }

  /** The palm lands: this is the moment the air is displaced. */
  function landSlap() {
    const p = clampHand(state.hand.x, state.hand.z);
    state.hand.x = p.x;
    state.hand.z = p.z;
    state.hand.contact = true;
    state.hand.height = HAND_ANIM.contactHeight;

    const gap = gapToTarget(p.x, p.z);
    physics.slap({ x: p.x, z: p.z, charge: state.charge });
    impact = { x: p.x, z: p.z, force: state.charge, gap, attacker: state.attacker, simTime: physics.time };
    state.timeScale = FEEDBACK.slowmoScale;
    slowT = 0;
    bus.emit('slap', impact);
    setPhase(PHASE.RESOLVE);
  }

  function finishAttempt() {
    state.timeScale = 1;
    const target = physics.getCard(state.defender);
    const flipped = !!target && target.faceUp;
    const attacker = state.attacker;

    state.last = {
      attacker,
      flipped,
      force: impact.force,
      gap: impact.gap,
      lift: target ? target.peakTip : 0,
      turns: target ? target.turns : 0,
    };

    let message;
    let delay;
    if (flipped) {
      state.scores[attacker]++;
      state.scores[state.defender]--;
      message = attacker === 'player' ? T.flipYou : T.flipAi;
      delay = RULES.resultDelay.flip;
    } else {
      state.attempts[attacker]++;
      const drawn = state.attempts.player >= RULES.attemptsPerRound && state.attempts.ai >= RULES.attemptsPerRound;
      state.last.drawn = drawn;
      message = drawn ? T.draw : attacker === 'player' ? T.missYou : T.missAi;
      delay = drawn ? RULES.resultDelay.draw : RULES.resultDelay.miss;
    }
    collected = false;
    resultDelay = delay;
    bus.emit('result', { ...state.last });
    setPhase(PHASE.RESULT, message);
  }

  function afterResult() {
    const { flipped, drawn } = state.last;
    if (flipped || drawn) {
      startRound();
      return;
    }
    // missed: if the attacker's own card got flipped by the blast, turn it back face-down
    const own = physics.getCard(state.attacker);
    if (own && own.faceUp) physics.placeCard(state.attacker, { x: own.x, z: own.z, yaw: own.yaw, drop: 0.012 });
    state.attacker = other(state.attacker);
    state.defender = other(state.defender);
    setPhase(PHASE.SETTLE);
  }

  function endGame() {
    const { player, ai } = state.scores;
    state.winner = player > ai ? 'player' : ai > player ? 'ai' : 'draw';
    state.hand.visible = false;
    state.ghost.visible = false;
    const msg = state.winner === 'player' ? T.win(player, ai) : state.winner === 'ai' ? T.lose(player, ai) : T.tie(player);
    setPhase(PHASE.OVER, msg);
    bus.emit('over', { winner: state.winner, scores: { ...state.scores } });
  }

  // -------------------------------------------------------- per-phase tick --

  function followPointer(dt) {
    if (!pointer.seen) return;
    const target = clampHand(pointer.x, pointer.z);
    const k = 1 - Math.exp(-HAND_ANIM.follow * dt);
    state.hand.x += (target.x - state.hand.x) * k;
    state.hand.z += (target.z - state.hand.z) * k;
  }

  function update(dt) {
    t += dt;
    switch (state.phase) {
      case PHASE.PLACE: {
        const zone = RULES.zones.player;
        state.ghost.visible = pointer.seen;
        state.ghost.x = clamp(pointer.x, zone.x[0], zone.x[1]);
        state.ghost.z = clamp(pointer.z, zone.z[0], zone.z[1]);
        break;
      }
      case PHASE.SETTLE:
        if (t >= RULES.settleDelay) beginAim();
        break;
      case PHASE.AIM:
        if (state.attacker === 'player') {
          followPointer(dt);
        } else {
          const u = smooth(clamp(t / plan.aimTime, 0, 1));
          state.hand.x = lerp(handFrom.x, plan.x, u);
          state.hand.z = lerp(handFrom.z, plan.z, u);
          state.hand.height = HAND_ANIM.hoverHeight + (1 - u) * 0.05;
          if (t >= plan.aimTime + plan.thinkTime) beginCharge();
        }
        state.aimGap = gapToTarget(state.hand.x, state.hand.z);
        break;
      case PHASE.CHARGE:
        state.charge = Math.min(1, state.charge + dt / RULES.chargeTime);
        state.hand.charge = state.charge;
        state.hand.height = HAND_ANIM.hoverHeight + HAND_ANIM.chargeRise * state.charge;
        if (state.attacker === 'player') followPointer(dt);
        state.aimGap = gapToTarget(state.hand.x, state.hand.z);
        if (state.attacker === 'ai' && state.charge >= plan.charge) beginSlap();
        break;
      case PHASE.SLAP: {
        const u = Math.min(1, t / swing.duration);
        state.hand.height = lerp(swing.from, HAND_ANIM.contactHeight, u * u); // accelerates into the floor
        if (u >= 1) landSlap();
        break;
      }
      case PHASE.RESOLVE: {
        slowT += dt;
        const { slowmoHold: hold, slowmoRamp: ramp, slowmoScale: slow } = FEEDBACK;
        state.timeScale = slowT < hold ? slow : lerp(slow, 1, smooth(clamp((slowT - hold) / ramp, 0, 1)));
        if (t > HAND_ANIM.holdTime) {
          const u = clamp((t - HAND_ANIM.holdTime) / HAND_ANIM.riseTime, 0, 1);
          state.hand.contact = false;
          state.hand.height = lerp(HAND_ANIM.contactHeight, HAND_ANIM.hoverHeight + 0.09, smooth(u));
          if (u >= 1) state.hand.visible = false;
        }
        const elapsed = physics.time - impact.simTime;
        const still = physics.cardIds().every((id) => physics.getCard(id).restTime >= 0.25);
        if ((elapsed >= 0.3 && still) || elapsed > 6) finishAttempt();
        break;
      }
      case PHASE.RESULT:
        if (state.last.flipped && !collected && t >= resultDelay - 0.8) {
          collected = true;
          bus.emit('collect', { id: state.defender, to: state.attacker });
          physics.removeCard(state.defender);
        }
        if (t >= resultDelay) afterResult();
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------- input intents --

  return {
    state,
    on: bus.on,
    update,
    start: newGame,

    pointerMove(x, z) {
      pointer.x = x;
      pointer.z = z;
      pointer.seen = true;
    },
    pointerDown(x, z) {
      pointer.x = x;
      pointer.z = z;
      pointer.seen = true;
      pointer.down = true;
      if (state.phase === PHASE.PLACE) placePlayerCard(x, z);
      else if (state.phase === PHASE.AIM && state.attacker === 'player') beginCharge();
      else if (state.phase === PHASE.OVER) newGame();
    },
    pointerUp() {
      pointer.down = false;
      if (state.phase === PHASE.CHARGE && state.attacker === 'player') beginSlap();
    },
  };
}
