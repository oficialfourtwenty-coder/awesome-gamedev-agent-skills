// Basic feedback sounds, synthesised with WebAudio (no audio files).
//   charge  : a tone that rises in pitch while you hold
//   slap    : noise crack + low thump, louder with force
//   success : three rising notes      fail : a falling "womp"
// Browsers keep audio locked until a user gesture: call unlock() from the first click/touch.
export function createSfx() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let charge = null; // { osc, filter, gain } while charging

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); // 1 s of white noise, reused
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  const safe = (fn) => (...args) => {
    try {
      if (!ensure() || ctx.state !== 'running') return;
      fn(...args);
    } catch {
      /* audio must never break the game */
    }
  };

  function noise(at, { dur, freq, q = 0.8, gain, type = 'bandpass' }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(at);
    src.stop(at + dur + 0.02);
  }

  function tone(at, { freq, to, dur, gain, type = 'sine' }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  return {
    unlock() {
      try {
        ensure();
        if (ctx && ctx.state === 'suspended') ctx.resume();
      } catch {
        /* ignore */
      }
    },

    place: safe(() => {
      const t = ctx.currentTime;
      noise(t, { dur: 0.05, freq: 3500, gain: 0.25, type: 'highpass' });
      tone(t, { freq: 140, to: 70, dur: 0.07, gain: 0.25 });
    }),

    chargeStart: safe(() => {
      if (charge) return;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 90;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 0.05);
      osc.connect(filter).connect(gain).connect(master);
      osc.start();
      charge = { osc, filter, gain };
    }),

    chargeUpdate: safe((level) => {
      if (!charge) return;
      const t = ctx.currentTime;
      charge.osc.frequency.setTargetAtTime(90 + 360 * level, t, 0.03);
      charge.filter.frequency.setTargetAtTime(500 + 2200 * level, t, 0.03);
    }),

    chargeEnd: safe(() => {
      if (!charge) return;
      const { osc, gain } = charge;
      charge = null;
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, 0.015);
      osc.stop(t + 0.1);
    }),

    slap: safe((force) => {
      const t = ctx.currentTime;
      noise(t, { dur: 0.09, freq: 1800 + 1400 * force, q: 0.7, gain: 0.35 + 0.65 * force });
      tone(t, { freq: 170, to: 45, dur: 0.15, gain: 0.5 + 0.5 * force });
    }),

    success: safe(() => {
      const t = ctx.currentTime;
      [659, 988, 1319].forEach((freq, i) => tone(t + i * 0.1, { freq, dur: 0.2, gain: 0.3, type: 'triangle' }));
    }),

    fail: safe(() => {
      const t = ctx.currentTime;
      tone(t, { freq: 230, to: 105, dur: 0.38, gain: 0.3, type: 'sawtooth' });
    }),

    over: safe((won) => {
      const t = ctx.currentTime;
      const notes = won ? [523, 659, 784, 1047] : [392, 330, 262, 196];
      notes.forEach((freq, i) => tone(t + i * 0.14, { freq, dur: 0.24, gain: 0.3, type: 'triangle' }));
    }),
  };
}
