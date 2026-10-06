# El Jueguito del Chupi

El *chupi* de las figuritas, en el navegador: poné una figurita boca abajo, cargá la fuerza y pegale al piso. El golpe mueve el aire (empuje y succión) y, si está bien calculado, la figurita se da vuelta y te la quedás.

Vite + Three.js + Rapier (física) + JS vanilla en módulos. Sin assets externos: el arte es procedural (low-poly estilo PS1) y los sonidos están sintetizados.

## Correrlo

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # bundle estático en dist/
npm run sim        # barridos de física en Node, sin navegador
```

Agregá `?debug` a la URL para ver la fuerza, la distancia al borde, cuánto se levantó la figurita y cuántas vueltas dio (y para tener `window.__chupi` en la consola).

## Cómo se juega

- Cada ronda los dos ponen **una figurita boca abajo**. Tocá el piso para poner la tuya.
- Después se turnan para pegarle a **la figurita del otro**. Movés la mano con el mouse o el dedo (no se puede apoyar encima de una figurita), **mantené [X]** (clic o toque) para cargar fuerza y **soltá** para golpear.
- Si la figurita se da vuelta, **te la quedás** (+1 para vos, −1 para el rival). Si no, pasa el turno.
- Termina cuando alguien se queda sin figuritas o después de 10 rondas: gana quien tenga más.

## Qué probar

- Un golpe **cerca del borde** (1–3 cm) y **firme** la da vuelta. Muy lejos (más de ~4 cm) no pasa nada.
- Más lejos pide más fuerza; **a quemarropa con fuerza máxima** la manda de largo en vez de girarla.
- El **borde largo** de la figurita es más fácil que el corto; las **esquinas** son lo más difícil.
- Después de cada golpe hay **cámara lenta** (0,3×) unos 0,7 s, con anillos de impacto, vibración de cámara y sonido distinto para acierto y falla.
- La IA tira con puntería y fuerza imperfectas: a veces falla.

## Estructura

```
src/
  config.js              todos los números ajustables
  text.js                todos los textos
  main.js                cablea todo: input → intents, eventos → sonido/efectos, loop
  core/                  loop de paso fijo (480 Hz) + emitter
  physics/               mundo Rapier, modelo del golpe de aire, aerodinámica de la placa
  state/                 reglas y turnos (game.js), IA (ai.js), geometría
  input/pointerInput.js  mouse + touch (Pointer Events)
  audio/sfx.js           sonidos sintetizados (WebAudio)
  render/                escena Three.js, figuritas, mano, rival, pilas, efectos, HUD
scripts/simulate.mjs     barridos de física en Node
```

La lógica de juego (`state/`) no sabe nada de Three.js ni de Rapier: le pide cosas a `physics` y avisa lo que pasó con eventos. La IA toma las mismas decisiones que el jugador (dónde apoyar la mano, cuánto cargar).

## La física, en dos líneas

Rapier a 480 Hz con una figurita de 5 × 7,5 cm × 2 mm y 0,8 g (con CCD). El golpe no es un empujón mágico: es un chorro radial de aire bajo la palma (empuje de 12 ms y después succión de 30 ms) aplicado como fuerzas sobre una grilla de paneles de la figurita, más sustentación y arrastre de placa plana. De ahí sale una banda diagonal de (distancia, fuerza) que la da vuelta.

## Para ajustar

Todo en `src/config.js`: `BLAST` (velocidades del chorro, succión, alcance), `CARD` (tamaño, masa, rozamiento), `RULES` (figuritas iniciales, rondas, tiempo de carga), `AI`, `FEEDBACK` (cámara lenta), `CAMERA`, `RENDER.pixelScale` (cuán pixelado se ve).

## Notas

- Los dos escudos de la barra de título son marcadores genéricos (dos SVG en `index.html`): poné los tuyos.
- Probado en Chromium headless; los sonidos arrancan con el primer clic o toque (política de autoplay).
