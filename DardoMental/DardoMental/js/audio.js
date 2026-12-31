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
      fetch(base + 'voz.mp3').then(r => r.arrayBuffer()).then(ab => new OfflineAudioContext(1, 1, 32000).decodeAudioData(ab)),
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
  grab() { tone(520, 0.05, 'triangle', 0.1); },
  throw_() { noise(0.16, 'bandpass', 1500, 0.16, 0.04); },
  thud() { noise(0.06, 'lowpass', 900, 0.6, 0.002); tone(150, 0.12, 'sine', 0.4); },
  aim() { tone(1200, 0.015, 'sine', 0.025); },
  ok(k = 0) { const f = 523 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][Math.min(k, 9)] / 12); tone(f, 0.16, 'triangle', 0.24); tone(f * 1.5, 0.28, 'sine', 0.14, 0.08); },
  soft() { tone(330, 0.18, 'sine', 0.14); tone(262, 0.25, 'sine', 0.14, 0.14); },
  drop() { tone(900, 0.05, 'triangle', 0.08, 0.35); tone(700, 0.05, 'triangle', 0.05, 0.45); },
  win() { [523, 659, 784, 1047].forEach((f, k) => tone(f, 0.25, 'triangle', 0.2, k * 0.11)); },
  spin() { noise(0.7, 'bandpass', 500, 0.16, 0.3); },
  cheer(big = false) { noise(big ? 2.4 : 1.2, 'bandpass', 1200, big ? 0.28 : 0.12, 0.25); noise(big ? 2.2 : 1, 'bandpass', 2600, 0.06, 0.3); },
  click() { tone(1400, 0.04, 'square', 0.06); },
  hover() { tone(900, 0.02, 'sine', 0.03); },
};
