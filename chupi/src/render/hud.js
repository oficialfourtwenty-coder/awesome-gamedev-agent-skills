// DOM HUD in the style of the reference: turn + figuritas box (top left), a prompt with a blue
// [X] button glyph (bottom), a big toast for the verdict, and a charge bar. Add ?debug to the URL
// to see the numbers behind the physics (force, gap, how high the card lifted, turns made).
import { T } from '../text.js';

export function createHud() {
  const $ = (id) => document.getElementById(id);
  const el = {
    turn: $('turn'),
    count: $('count'),
    round: $('round'),
    toast: $('toast'),
    prompt: $('prompt'),
    charge: $('charge'),
    fill: $('charge-fill'),
    debug: $('debug'),
  };
  if (new URLSearchParams(location.search).has('debug')) document.body.classList.add('debug');

  const cache = {};
  const setText = (key, node, text) => {
    if (cache[key] !== text) {
      cache[key] = text;
      node.textContent = text;
    }
  };

  /** "[X]" in our own strings is drawn as a blue button glyph. */
  function setPrompt(text) {
    if (cache.prompt === text) return;
    cache.prompt = text;
    el.prompt.replaceChildren();
    el.prompt.hidden = !text;
    for (const part of text.split(/(\[X\])/)) {
      if (part === '[X]') {
        const x = document.createElement('span');
        x.className = 'btn';
        x.textContent = 'X';
        el.prompt.append('[', x, ']');
      } else if (part) {
        el.prompt.append(part);
      }
    }
  }

  function promptFor(s) {
    switch (s.phase) {
      case 'place':
        return T.place;
      case 'aim':
        return s.attacker === 'player' ? T.playerAim : T.aiAim;
      case 'charge':
        return s.attacker === 'player' ? T.playerCharge : T.aiCharge;
      case 'over':
        return T.again;
      default:
        return '';
    }
  }

  const cm = (m) => (m * 100).toFixed(1);
  function debugLine(s) {
    if ((s.phase === 'aim' || s.phase === 'charge') && s.aimGap != null) {
      return `${T.force} ${Math.round(s.charge * 100)}% · ${T.gap} ${cm(Math.max(0, s.aimGap))} cm`;
    }
    if (s.last) {
      const l = s.last;
      return `${T.force} ${Math.round(l.force * 100)}% · ${T.gap} ${cm(Math.max(0, l.gap ?? 0))} cm · ${T.lift} ${cm(l.lift)} cm · ${T.turns} ${l.turns}`;
    }
    return '';
  }

  return {
    update(s) {
      setText('turn', el.turn, T.turn(s.phase === 'place' ? 'player' : s.attacker));
      setText('count', el.count, T.count(s.scores.player, s.scores.ai));
      setText('round', el.round, s.round > 0 ? T.round(s.round, s.maxRounds) : '');
      setPrompt(promptFor(s));
      setText('debug', el.debug, debugLine(s));

      // verdict toast (re-triggers its pop animation whenever the text changes)
      const toast = s.phase === 'result' || s.phase === 'over' ? s.message : '';
      if (cache.toast !== toast) {
        cache.toast = toast;
        el.toast.textContent = toast;
        el.toast.classList.remove('pop');
        if (toast) {
          void el.toast.offsetWidth; // restart the animation
          el.toast.classList.add('pop');
        }
      }
      const l = s.last;
      el.toast.dataset.tone = toast && l && s.phase === 'result' ? (l.flipped === (l.attacker === 'player') ? 'good' : 'bad') : '';

      el.charge.classList.toggle('on', s.phase === 'charge');
      el.charge.dataset.owner = s.attacker;
      el.fill.style.width = `${Math.round(s.charge * 100)}%`;
    },
  };
}
