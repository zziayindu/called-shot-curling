// Generated sound only: granite clack, brush swish, a soft score chime.
let ctx = null;
let slideGain = null;

export function ensureAudio(muted) {
  if (muted || ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (err) {
    ctx = null;
  }
  return ctx;
}

export function playClack(force, muted) {
  if (!ensureAudio(muted) || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(620 + Math.min(500, force * 3), t);
  osc.frequency.exponentialRampToValueAtTime(180, t + 0.09);
  gain.gain.setValueAtTime(Math.min(0.22, 0.05 + force / 900), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.13);
}

export function playChime(made, muted) {
  if (!ensureAudio(muted) || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const notes = made ? [523.25, 783.99] : [330, 262];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + i * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.09, t + i * 0.11 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.34);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + i * 0.11);
    osc.stop(t + i * 0.11 + 0.36);
  });
}

export function setSlideLevel(level, muted) {
  if (!ensureAudio(muted)) return;
  if (!slideGain) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    slideGain = ctx.createGain();
    slideGain.gain.value = 0;
    source.connect(filter).connect(slideGain).connect(ctx.destination);
    source.start();
  }
  if (ctx.state === 'running') {
    slideGain.gain.setTargetAtTime(muted ? 0 : level, ctx.currentTime, 0.08);
  }
}
