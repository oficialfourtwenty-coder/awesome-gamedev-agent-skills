// Mouse and touch through one API (Pointer Events). It only reports raw pointer facts: where it
// is on screen, and press / release. Turning that into game intents happens in main.js, and the
// screen -> floor conversion happens every frame there too (the camera moves, the cursor doesn't).
export function createPointerInput(canvas) {
  const state = { clientX: 0, clientY: 0, seen: false, down: false };
  const downHandlers = [];
  const upHandlers = [];

  const track = (e) => {
    state.clientX = e.clientX;
    state.clientY = e.clientY;
    state.seen = true;
  };

  canvas.addEventListener('pointermove', track);

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    track(e);
    state.down = true;
    canvas.setPointerCapture(e.pointerId); // still get the release if the finger/cursor leaves
    downHandlers.forEach((fn) => fn(state));
    e.preventDefault();
  });

  const release = (e) => {
    if (!state.down) return;
    if (e.clientX !== undefined) track(e);
    state.down = false;
    upHandlers.forEach((fn) => fn(state));
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => release({})); // never leave a charge stuck on
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    state,
    onDown: (fn) => downHandlers.push(fn),
    onUp: (fn) => upHandlers.push(fn),
  };
}
