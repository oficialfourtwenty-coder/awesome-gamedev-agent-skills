// Tiny pub/sub. The game emits discrete events (slap, result, ...); sound, effects and the
// HUD subscribe. Nothing in the game logic knows who is listening.
export function createEmitter() {
  const handlers = new Map();
  return {
    on(type, fn) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(fn);
      return () => handlers.get(type).delete(fn);
    },
    emit(type, payload) {
      handlers.get(type)?.forEach((fn) => fn(payload));
    },
  };
}
