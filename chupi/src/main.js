// Wires the modules together. The only file that knows about all of them:
//   input -> game intents  |  game events -> sound / effects  |  loop drives physics + render
import { CAMERA, PHYSICS } from './config.js';
import { createLoop } from './core/loop.js';
import { createSfx } from './audio/sfx.js';
import { createPointerInput } from './input/pointerInput.js';
import { createPhysics, FIXED_DT } from './physics/physicsWorld.js';
import { createCardView } from './render/cardView.js';
import { createEffects } from './render/effects.js';
import { createHandView } from './render/handView.js';
import { createHud } from './render/hud.js';
import { createOpponentView } from './render/opponentView.js';
import { createPileView } from './render/pileView.js';
import { createView } from './render/scene.js';
import { createGame, PHASE } from './state/game.js';

async function main() {
  const canvas = document.getElementById('game');
  const physics = await createPhysics();
  const view = createView(canvas);
  const cards = createCardView(view.scene);
  const hand = createHandView(view.scene);
  const effects = createEffects(view.scene);
  const opponent = createOpponentView(view.scene);
  const piles = createPileView(view.scene);
  const hud = createHud();
  const sfx = createSfx();
  const input = createPointerInput(canvas);
  const game = createGame({ physics });
  const { state } = game;

  // ---- input -> intents. The cursor is re-projected onto the floor every frame because the
  // camera glides; a stored floor point would drift away from what the pointer is over.
  const floorUnderPointer = () => view.floorPoint(input.state.clientX, input.state.clientY);
  input.onDown(() => {
    sfx.unlock();
    const p = floorUnderPointer();
    if (p) game.pointerDown(p.x, p.z);
  });
  input.onUp(() => game.pointerUp());

  // ---- game events -> feedback
  game.on('place', () => sfx.place());
  game.on('chargeStart', () => sfx.chargeStart());
  game.on('chargeEnd', () => sfx.chargeEnd());
  game.on('slap', ({ x, z, force }) => {
    sfx.slap(force);
    effects.slap(x, z, force);
    view.shake(0.25 + 0.75 * force);
  });
  game.on('result', ({ flipped, attacker }) => {
    const target = attacker === 'player' ? 'ai' : 'player';
    const card = physics.getCard(target);
    if (card) effects.verdict(card.x, card.z, flipped);
    if (flipped) sfx.success();
    else sfx.fail();
  });
  game.on('collect', ({ id, to }) => cards.collect(id, to));
  game.on('over', ({ winner }) => sfx.over(winner === 'player'));

  // ---- loop
  const loop = createLoop({
    fixedDt: FIXED_DT,
    maxSteps: PHYSICS.maxStepsPerFrame,
    getTimeScale: () => state.timeScale,

    update(dt) {
      if (input.state.seen) {
        const p = floorUnderPointer();
        if (p) game.pointerMove(p.x, p.z);
      }
      game.update(dt);
      if (state.phase === PHASE.CHARGE) sfx.chargeUpdate(state.charge);

      // camera: wide while laying cards, otherwise on the figurita being slapped
      const target = physics.getCard(state.defender);
      if (state.phase === PHASE.PLACE || state.phase === PHASE.OVER || !target) view.setFocus(0, 0, CAMERA.wide);
      else view.setFocus(target.x, target.z, CAMERA.close);

      hud.update(state);
    },

    fixedUpdate() {
      physics.step();
    },

    render(alpha, dt, simDt) {
      cards.sync(physics, alpha, dt, state.ghost);
      hand.sync(state.hand, dt);
      effects.update(simDt, dt);
      view.update(dt);

      // the rival kneels at the top of the screen; the stacks sit at its edges (figuritas held)
      const knees = view.floorFromNdc(-0.04, 0.5);
      if (knees) opponent.place(knees.x, knees.z);
      piles.sync(view, {
        player: state.scores.player - (physics.getCard('player') ? 1 : 0),
        ai: state.scores.ai - (physics.getCard('ai') ? 1 : 0),
      });
      view.render();
    },
  });

  game.start();
  view.renderer.setAnimationLoop(loop);

  // handy for poking at the game from the console / automated tests (dev server or ?debug)
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
    window.__chupi = { game, physics, view, input, frame: loop };
  }
}

main().catch((err) => {
  console.error(err);
  const msg = document.getElementById('message');
  if (msg) msg.textContent = `Error: ${err.message}`;
});
