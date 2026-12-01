// Suara sintetis WebAudio — tanpa file audio. Semua bunyi dibuat dari
// oscillator/noise, jadi game tetap tanpa network dan tanpa aset.
// AudioContext hanya dibuat setelah gestur pemain (ensureAudio).
let ctx = null;
let muted = false;

export function audio() {
  return ctx;
}

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(m) {
  muted = !!m;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ac.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.15, lowpass = 1200) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t0);
}

export function playChop() {
  noiseBurst(0.09, 0.2, 900);
  tone(140, 0.08, 'triangle', 0.1, 70);
}
export function playPickup() {
  tone(660, 0.09, 'sine', 0.1, 990);
}
export function playCraft() {
  tone(440, 0.1, 'triangle', 0.12);
  setTimeout(() => tone(660, 0.12, 'triangle', 0.12), 90);
}
export function playEat() {
  tone(520, 0.08, 'sine', 0.1, 380);
}
export function playHit() {
  tone(90, 0.18, 'sawtooth', 0.16, 50);
  noiseBurst(0.12, 0.18, 500);
}
export function playWolf() {
  tone(420, 0.5, 'sawtooth', 0.06, 180);
}
export function playFire() {
  noiseBurst(0.25, 0.06, 2400);
}
export function playCook() {
  noiseBurst(0.3, 0.1, 3200);
  tone(300, 0.15, 'sine', 0.05, 500);
}
