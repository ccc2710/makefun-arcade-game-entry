// NEON VOID — tiny WebAudio synth: every sound is generated, no audio files. The context
// is created lazily on the first user gesture (unlockSound), and every call is a no-op until
// then, so the title backdrop and the screenshot scenes stay silent.

let ctx = null;

export function unlockSound() {
  if (ctx === null) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
    } catch {
      ctx = null;
    }
  }
  if (ctx !== null && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, dur, type, vol, slideTo) {
  if (ctx === null) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(dur, vol, cutoff) {
  if (ctx === null) return;
  const now = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export const sound = {
  shoot() {
    tone(880, 0.07, 'square', 0.05, 440);
  },
  explode() {
    noise(0.28, 0.22, 900);
    tone(160, 0.22, 'sawtooth', 0.1, 40);
  },
  orb() {
    tone(1320, 0.09, 'sine', 0.09, 1760);
  },
  hit() {
    noise(0.35, 0.28, 500);
    tone(110, 0.35, 'sawtooth', 0.16, 30);
  },
  wave() {
    tone(523, 0.1, 'triangle', 0.12);
    setTimeout(() => tone(659, 0.1, 'triangle', 0.12), 90);
    setTimeout(() => tone(784, 0.16, 'triangle', 0.12), 180);
  },
  powerup() {
    tone(660, 0.08, 'sine', 0.1, 990);
    setTimeout(() => tone(990, 0.12, 'sine', 0.1, 1320), 80);
  },
  shield() {
    tone(440, 0.15, 'sine', 0.12, 220);
  },
};
