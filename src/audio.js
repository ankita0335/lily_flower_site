// Procedural ambient pad + chimes (no audio files). Starts muted; user opts in.
export function createAudio() {
  let ctx = null;
  let master = null;
  let on = false;

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    master.connect(lp);
    lp.connect(ctx.destination);
    [110, 164.81, 220, 277.18, 329.63, 554.37].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = (i % 2 ? 1 : -1) * 6;
      const g = ctx.createGain();
      g.gain.value = 0.05 / (1 + i * 0.3);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.03;
      const lg = ctx.createGain();
      lg.gain.value = g.gain.value * 0.6;
      lfo.connect(lg);
      lg.connect(g.gain);
      o.connect(g);
      g.connect(master);
      o.start();
      lfo.start();
    });
    return true;
  }

  return {
    async toggle() {
      if (!ctx && !init()) return false;
      await ctx.resume();
      on = !on;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(on ? 0.9 : 0, now + 1.5);
      return on;
    },
    chime() {
      if (!on || !ctx) return;
      const notes = [659.25, 739.99, 880, 987.77, 1108.73, 1318.5];
      const now = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = notes[(Math.random() * notes.length) | 0];
        const g = ctx.createGain();
        const t0 = now + i * 0.09;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.08, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t0);
        o.stop(t0 + 1.7);
      }
    },
    setHidden(h) {
      if (!ctx) return;
      if (h) ctx.suspend();
      else if (on) ctx.resume();
    },
  };
}
