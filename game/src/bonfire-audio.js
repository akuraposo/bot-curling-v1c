'use strict';
/* Ember & Ice Bonspiel — WebAudio sound, synthesised, no audio files.
   Stone rumble follows speed, granite clicks scale with impact, the sweep
   crew shouts in filtered noise bursts, and a soft bonfire crackle sits
   under the menu. Everything is created lazily after a user gesture. */

const BonfireAudio = (() => {
  let ctx = null, master = null, rumble = null, rumbleGain = null, muted = false, unlocked = false;
  function ensure() {
    if (!unlocked) return false; // never create AudioContext before a user gesture
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // Looping filtered noise = stone rumble, gain driven by speed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
    rumble = ctx.createBufferSource(); rumble.buffer = buf; rumble.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
    rumble.connect(lp); lp.connect(rumbleGain); rumbleGain.connect(master);
    rumble.start();
    return true;
  }
  function setRumble(speed) {
    if (!ctx || !rumbleGain) return;
    const target = Math.min(0.5, speed / 900);
    rumbleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  }
  function blip(freq, dur, type, gain, slideTo) {
    if (!ensure()) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + dur + 0.02);
  }
  function noiseBurst(dur, filterFreq, gain, type) {
    if (!ensure()) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = filterFreq; f.Q.value = 1.1;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(master); src.start();
  }
  return {
    unlock() { unlocked = true; ensure(); },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },
    deliver() { noiseBurst(0.25, 900, 0.12, 'lowpass'); blip(190, 0.18, 'triangle', 0.10, 120); },
    collide(impact) {
      const v = Math.min(1, impact / 260);
      noiseBurst(0.07, 2400 + v * 1600, 0.10 + v * 0.30, 'highpass');
      blip(720 + v * 500, 0.09, 'sine', 0.06 + v * 0.16, 420);
    },
    sweepPerfect(combo) { blip(520 + combo * 60, 0.14, 'triangle', 0.16, 780 + combo * 70); noiseBurst(0.16, 1800, 0.10); },
    sweepMiss() { noiseBurst(0.12, 700, 0.06, 'lowpass'); },
    crewCall() { noiseBurst(0.22, 1100, 0.10); blip(330, 0.16, 'sawtooth', 0.03, 260); },
    score(points) { [523, 659, 784, 1047].slice(0, 2 + points).forEach((f, i) => setTimeout(() => blip(f, 0.28, 'triangle', 0.16), i * 110)); },
    concede() { blip(392, 0.3, 'triangle', 0.12, 262); },
    achievement() { [880, 1175, 1568].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'sine', 0.14), i * 90)); },
    uiClick() { blip(660, 0.06, 'triangle', 0.08); },
    setRumble,
    stopRumble() { setRumble(0); }
  };
})();
