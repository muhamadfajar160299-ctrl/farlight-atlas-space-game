// audio.js — all sound is synthesized with the Web Audio API: short
// oscillator blips, no audio files, nothing fetched. Audio starts only
// after the player's first gesture, as browsers require.

export function makeAudio() {
  return { ctx: null, muted: false };
}

function ensure(audio) {
  if (!audio.ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.ctx = new Ctor();
  }
  if (audio.ctx.state === "suspended") audio.ctx.resume();
  return audio.ctx;
}

// One blip: a sine tone that slides from freq to freq * slide over ms.
function blip(audio, freq, ms, slide, gainValue) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), now + ms / 1000);
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + ms / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + ms / 1000 + 0.02);
}

export function playScan(audio) {
  blip(audio, 880, 320, 0.5, 0.12);
}

export function playDiscovery(audio) {
  blip(audio, 523, 180, 1.0, 0.14);
  setTimeout(() => blip(audio, 784, 260, 1.0, 0.14), 140);
  setTimeout(() => blip(audio, 1046, 340, 1.0, 0.1), 300);
}

export function playWarning(audio) {
  blip(audio, 220, 240, 0.7, 0.16);
  setTimeout(() => blip(audio, 220, 240, 0.7, 0.16), 260);
}

export function playClick(audio) {
  blip(audio, 660, 70, 1.0, 0.08);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
