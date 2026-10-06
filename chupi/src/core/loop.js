// Fixed-timestep game loop (accumulator pattern).
//
//   update(dt)        once per frame, real time: game rules, hand animation, AI, timers
//   fixedUpdate(dt)   0..n times per frame at a constant dt: physics
//   render(alpha, dt) once per frame: alpha = how far we are between two physics steps
//
// The physics clock can run slower than real time (getTimeScale() < 1) for the slow-motion
// replay feel after a slap; game logic keeps running on the real clock.
export function createLoop({ fixedDt, maxSteps, getTimeScale, update, fixedUpdate, render }) {
  let last = null;
  let acc = 0;

  return function frame(nowMs) {
    if (last === null) last = nowMs;
    // clamp huge gaps (tab in background, breakpoint) so we don't try to catch up for seconds
    const dt = Math.min((nowMs - last) / 1000, 0.1);
    last = nowMs;

    update(dt);

    acc += dt * getTimeScale();
    let steps = 0;
    while (acc >= fixedDt && steps < maxSteps) {
      fixedUpdate(fixedDt);
      acc -= fixedDt;
      steps++;
    }
    if (steps === maxSteps) acc = 0; // fell behind: drop the backlog instead of spiralling

    render(acc / fixedDt, dt, steps * fixedDt);
  };
}
