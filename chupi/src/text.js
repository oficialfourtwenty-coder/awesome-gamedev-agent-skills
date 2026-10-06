// Every string the player sees, in one place (Rioplatense Spanish, arcade-caps like the reference).
// "[X]" is drawn as a blue button glyph by the HUD.
export const T = {
  title: 'EL JUEGUITO DEL CHUPI',
  turn: (who) => (who === 'player' ? 'TURNO: JUGADOR 1' : 'TURNO: IA'),
  count: (you, ai) => `FIGURITAS: ${you}  ·  IA: ${ai}`,
  round: (n, max) => `RONDA ${n}/${max}`,

  // bottom prompt, per phase
  place: 'TOCÁ EL PISO PARA PONER TU FIGURITA',
  playerAim: 'MANTENÉ [X] PARA CHUPI',
  playerCharge: 'SOLTÁ [X] PARA GOLPEAR',
  aiAim: 'LA IA APUNTA A TU FIGURITA…',
  aiCharge: 'LA IA CARGA EL GOLPE…',
  again: 'TOCÁ [X] PARA JUGAR DE NUEVO',

  // big toast after a slap
  flipYou: '¡LA DIERON VUELTA!  +1',
  flipAi: 'LA IA SE LLEVÓ LA TUYA  −1',
  missYou: 'NO SE DIO VUELTA',
  missAi: 'LA IA FALLÓ',
  draw: 'NADIE LA DIO VUELTA',
  win: (a, b) => `¡GANASTE ${a} A ${b}!`,
  lose: (a, b) => `PERDISTE ${a} A ${b}`,
  tie: (a) => `EMPATE ${a} A ${a}`,

  // debug readout (?debug)
  force: 'fuerza',
  gap: 'distancia',
  lift: 'altura',
  turns: 'vueltas',
};
