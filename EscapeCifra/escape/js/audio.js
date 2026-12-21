// Voz propia del juego (piezas pregrabadas que se encadenan) y efectos de sonido sintetizados.

let ctx = null, voiceBuf = null, voiceMap = null, active = [], master = null;
export let voiceReady = false;

export function audioCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
  }
  return ctx;
}
export function resumeAudio() { const c = audioCtx(); if (c.state === 'suspended') c.resume(); }

export async function loadVoice(base = 'audio/') {
  try {
    const c = audioCtx();
    const [map, buf] = await Promise.all([
      fetch(base + 'voz.json').then(r => r.json()),
      fetch(base + 'voz.mp3').then(r => r.arrayBuffer()).then(ab => c.decodeAudioData(ab)),
    ]);
    voiceMap = map; voiceBuf = buf; voiceReady = true;
  } catch (e) { console.warn('No se pudo cargar la voz', e); }
}

export function stopVoice() { active.forEach(s => { try { s.stop(); } catch (e) {} }); active = []; }

// Dice una lista de piezas, p. ej. ['n7','por','n8']. Devuelve la duración en segundos.
export function say(tokens, enabled = true) {
  stopVoice();
  if (!enabled || !voiceReady || !tokens || !tokens.length) return 0;
  const c = audioCtx();
  const t0 = c.currentTime + 0.05; let t = t0;
  for (const id of tokens) {
    if (id === '_') { t += 0.22; continue; }          // pausa breve entre términos
    const seg = voiceMap[id];
    if (!seg) { console.warn('Falta audio:', id); continue; }
    const s = c.createBufferSource(); s.buffer = voiceBuf; s.connect(master);
    s.start(t, seg[0], seg[1]); active.push(s);
    t += seg[1] + 0.03;
  }
  return t - t0;
}
export const hasVoice = id => !!(voiceMap && voiceMap[id]);

// ---------- Efectos ----------
function tone(freq, dur, type = 'sine', vol = 0.25, delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, filterType, freq, vol, attack = 0.005, delay = 0) {
  if (!ctx) return;
  const len = Math.floor(dur * ctx.sampleRate), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq;
  const g = ctx.createGain(); const t = ctx.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur);
}
export const sfx = {
  door() { noise(1.4, 'lowpass', 400, 0.5, 0.05); tone(80, 1.2, 'sawtooth', 0.05); tone(160, 0.3, 'sine', 0.1, 1.1); },
  unlock() { tone(520, 0.08, 'square', 0.08); tone(780, 0.08, 'square', 0.08, 0.09); tone(1040, 0.25, 'sine', 0.15, 0.18); },
  grab() { tone(600, 0.05, 'sine', 0.08); },
  place() { tone(300, 0.08, 'triangle', 0.15); noise(0.08, 'highpass', 3000, 0.08); },
  tick() { tone(1800, 0.02, 'square', 0.04); },
  machine() { noise(0.9, 'bandpass', 220, 0.18, 0.1); tone(110, 0.8, 'sawtooth', 0.04); tone(880, 0.12, 'sine', 0.12, 0.85); },
  whoosh() { noise(0.9, 'bandpass', 900, 0.25, 0.3); },
  hum() {},
  punch() { noise(0.18, 'lowpass', 700, 0.9, 0.002); tone(85, 0.18, 'sine', 0.6); },
  ok() { tone(660, 0.12, 'sine', 0.22); tone(880, 0.22, 'sine', 0.22, 0.12); },
  bad() { tone(170, 0.35, 'sawtooth', 0.1); },
  levelUp() { [523, 659, 784, 1047].forEach((f, k) => tone(f, 0.2, 'triangle', 0.2, k * 0.1)); },
  bell() { for (const d of [0, 0.4, 0.8]) { tone(1180, 0.9, 'triangle', 0.22, d); tone(2360, 0.5, 'sine', 0.06, d); } },
  cheer(big = false) { noise(big ? 2.2 : 1.2, 'bandpass', 1200, big ? 0.35 : 0.2, 0.25); noise(big ? 2 : 1, 'bandpass', 2600, 0.08, 0.3); },
  click() { tone(1400, 0.04, 'square', 0.06); },
  hover() { tone(900, 0.02, 'sine', 0.03); },
};
