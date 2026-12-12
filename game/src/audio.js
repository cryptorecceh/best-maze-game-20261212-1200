// Every sound is synthesised in the browser: soft steps, a gem's chime, the
// key's clink, a sentry's hiss, and the door grinding open. No audio files.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(140 + Math.random() * 40, 0.07, 'triangle', 0.025, 90); },
  bump() { tone(90, 0.1, 'square', 0.03, 60); },
  gem() { tone(1320, 0.16, 'sine', 0.07); tone(1980, 0.22, 'sine', 0.05, null, 0.06); },
  key() { tone(880, 0.12, 'triangle', 0.09); tone(1174, 0.18, 'triangle', 0.09, null, 0.09); tone(1568, 0.3, 'sine', 0.07, null, 0.18); },
  torch() { tone(520, 0.25, 'sawtooth', 0.03, 940); },
  heart() { tone(660, 0.18, 'sine', 0.08); tone(990, 0.26, 'sine', 0.08, null, 0.1); },
  hurt() { tone(320, 0.3, 'sawtooth', 0.09, 110); },
  locked() { tone(180, 0.14, 'square', 0.06); tone(150, 0.2, 'square', 0.06, null, 0.12); },
  door() { tone(98, 0.7, 'sawtooth', 0.06, 65); tone(392, 0.5, 'triangle', 0.06, null, 0.25); tone(587, 0.6, 'triangle', 0.06, null, 0.45); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.09, null, i * 0.16)); },
  click() { tone(740, 0.06, 'sine', 0.05); },
};
