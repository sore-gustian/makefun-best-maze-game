// Synthesized sound for Lantern Deep: no audio files, everything is a
// WebAudio oscillator or filtered noise shaped into footsteps, chimes,
// the gate's hum, and a soft cave drone under it all.

let context = null;
let master = null;
let droneStarted = false;

export function ensureAudio() {
  if (context) {
    if (context.state === "suspended") context.resume();
    return context;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  context = new AC();
  master = context.createGain();
  master.gain.value = 0.5;
  master.connect(context.destination);
  return context;
}

function tone(freq, seconds, type, gain, slideTo) {
  if (!ensureAudio()) return;
  const t = context.currentTime;
  const osc = context.createOscillator();
  const env = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
  env.gain.setValueAtTime(gain, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(env).connect(master);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

function noiseBurst(seconds, filterFreq, gain) {
  if (!ensureAudio()) return;
  const t = context.currentTime;
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq;
  const env = context.createGain();
  env.gain.value = gain;
  source.connect(filter).connect(env).connect(master);
  source.start(t);
}

export function startDrone() {
  if (droneStarted || !ensureAudio()) return;
  droneStarted = true;
  const t = context.currentTime;
  for (const [freq, gain] of [[55, 0.05], [82.5, 0.03], [110, 0.018]]) {
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 2.5);
    osc.connect(env).connect(master);
    osc.start(t);
  }
  // Slow drip echo, far away in the dark.
  const drip = () => {
    tone(1180 + Math.random() * 500, 0.35, "sine", 0.035, 620);
    setTimeout(drip, 2600 + Math.random() * 5200);
  };
  setTimeout(drip, 1800);
}

export const sfx = {
  step() { noiseBurst(0.07, 420, 0.10); },
  bump() { tone(90, 0.12, "triangle", 0.16, 55); },
  rune(index) {
    const base = 523.25 * Math.pow(2, index / 6);
    tone(base, 0.5, "sine", 0.22);
    tone(base * 1.5, 0.65, "sine", 0.14);
    tone(base * 2, 0.8, "triangle", 0.08);
  },
  oil() { tone(392, 0.3, "sine", 0.16, 587); noiseBurst(0.18, 900, 0.05); },
  gateOpen() {
    tone(196, 1.1, "triangle", 0.22, 392);
    tone(294, 1.1, "sine", 0.16, 587);
    noiseBurst(0.7, 1400, 0.06);
  },
  gateLocked() { tone(147, 0.25, "square", 0.07, 110); },
  chalk() { noiseBurst(0.09, 2400, 0.06); },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      setTimeout(() => tone(f, 0.7, "triangle", 0.2), i * 140));
  },
  levelStart() { tone(330, 0.4, "sine", 0.14, 440); },
};
