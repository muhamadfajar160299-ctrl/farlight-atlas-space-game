// Farlight Atlas v2 — small synthesized sounds. Everything is guarded:
// no AudioContext, no crash, and nothing starts before the first input.
export function createAudio() {
  const sys = { ctx: null, thrustGain: null, thrustOsc: null };
  sys.ensure = () => {
    if (sys.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      sys.ctx = new AC();
      return true;
    } catch (e) {
      return false;
    }
  };
  sys.tone = (freq, dur, type, vol, slideTo) => {
    if (!sys.ensure()) return;
    try {
      const t0 = sys.ctx.currentTime;
      const osc = sys.ctx.createOscillator();
      const gain = sys.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(vol || 0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(sys.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) { /* silent */ }
  };
  sys.blip = () => sys.tone(660, 0.09, 'sine', 0.06, 880);
  sys.chime = () => { sys.tone(523, 0.16, 'sine', 0.09); sys.tone(784, 0.28, 'sine', 0.08); };
  sys.scanPing = () => sys.tone(440, 0.4, 'sine', 0.07, 220);
  sys.warn = () => sys.tone(180, 0.25, 'sawtooth', 0.05, 140);
  sys.setThrust = (on) => {
    if (!sys.ensure()) return;
    try {
      if (on && !sys.thrustOsc) {
        sys.thrustOsc = sys.ctx.createOscillator();
        sys.thrustGain = sys.ctx.createGain();
        sys.thrustOsc.type = 'sawtooth';
        sys.thrustOsc.frequency.value = 55;
        sys.thrustGain.gain.value = 0.03;
        sys.thrustOsc.connect(sys.thrustGain);
        sys.thrustGain.connect(sys.ctx.destination);
        sys.thrustOsc.start();
      } else if (!on && sys.thrustOsc) {
        sys.thrustOsc.stop();
        sys.thrustOsc = null;
        sys.thrustGain = null;
      }
    } catch (e) { /* silent */ }
  };
  return sys;
}
