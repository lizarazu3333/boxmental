import * as THREE from 'three';
import { LEVELS, crear, tablero, clasificar, ERR, fmt, voz } from './secuencias.js';
import { loadVoice, resumeAudio, say, stopVoice, sfx } from './audio.js';
import { construirArena } from './arena.js';
import { Tablero, RADIO, colorPaso, hacerDardo } from './tablero.js';
import { makeHand } from './hands.js';
import { Button, Panel, Pointer } from './ui.js';
import { canvasTex, fitFont, wrapLines, roundRect } from './util.js';
import * as Data from './data.js';
import { CONFIG } from './config.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- Render ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(1.15);

const scene = new THREE.Scene(), player = new THREE.Group(); scene.add(player);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.03, 80); camera.rotation.order = 'YXZ'; player.add(camera);
const arena = construirArena(scene, renderer), tab = new Tablero(); scene.add(tab);
const LUGAR = 2.7;                                   // distancia del alumno al tablero, en metros

// Cortina negra para los cambios de escena (evita mareo)
const curtain = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
curtain.renderOrder = 999; curtain.visible = false; camera.add(curtain);
let fade = null;
function transition(fn) { if (fade && !fade.done) fade.fn(); fade = { t: 0, fn, done: false }; }

// ---------- Preferencias ----------
const ls = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const AYUDA = ['Apuntar y soltar', 'Mucha', 'Normal', 'Sin ayuda'];
const prefs = { level: +ls('dm_nivel', 1), aid: +ls('dm_ayuda', 1), sec: +ls('dm_secuencias', CONFIG.SECUENCIAS_DEFECTO), cas: +ls('dm_casillas', 1) };
const savePrefs = () => { try { localStorage.setItem('dm_nivel', prefs.level); localStorage.setItem('dm_ayuda', prefs.aid); localStorage.setItem('dm_secuencias', prefs.sec); localStorage.setItem('dm_casillas', prefs.cas); } catch (e) {} };

// ---------- Marcador con la secuencia (arriba del tablero) ----------
const BW = 2048, BH = 500, bar = canvasTex(BW, BH), barMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7 * BH / BW), new THREE.MeshBasicMaterial({ map: bar.tex, transparent: true, toneMapped: false, fog: false })); barMesh.visible = false; scene.add(barMesh);
function drawBar() {
  const { ctx: c, tex } = bar; c.clearRect(0, 0, BW, BH); if (!st || !st.s) { tex.needsUpdate = true; return; }
  const s = st.s, n = s.terms.length; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(12,15,38,.96)'; roundRect(c, 4, 4, BW - 8, BH - 8, 46); c.fill(); c.lineWidth = 9; c.strokeStyle = '#4dd0e1'; c.stroke();
  c.fillStyle = '#fff'; fitFont(c, s.titulo, 1050, 78, 900); c.fillText(s.titulo, BW / 2, 66);
  c.font = '600 40px system-ui, sans-serif'; c.fillStyle = '#b9c4e6'; c.textAlign = 'left'; c.fillText(`Secuencia ${st.k + 1} de ${st.total}`, 50, 66); c.textAlign = 'right'; c.fillText(`Nivel ${st.level}`, BW - 50, 66); c.textAlign = 'center';
  const gap = 20, w = Math.min(212, (BW - 100 - gap * (n - 1)) / n), h = 142, x0 = (BW - (w * n + gap * (n - 1))) / 2, y0 = 200;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (w + gap), on = st.hecho[i], act = i === st.i && state !== 'regla', cx = x + w / 2;
    c.fillStyle = on ? '#' + colorPaso(i / (n - 1)).getHexString(THREE.SRGBColorSpace) : act ? '#1f3f66' : '#20264a'; roundRect(c, x, y0, w, h, 24); c.fill();
    c.lineWidth = act ? 10 : 3; c.strokeStyle = act ? '#ffffff' : 'rgba(255,255,255,.25)'; c.stroke();
    c.fillStyle = on ? '#14204a' : act ? '#fff' : '#7180b3'; const t = on ? fmt(s.terms[i]) : '?'; fitFont(c, t, w - 24, 88, 800); c.fillText(t, cx, y0 + h / 2 + 4);
    if (s.tipo === 'formula') { c.fillStyle = '#b9c4e6'; c.font = '600 36px system-ui, sans-serif'; c.fillText('n = ' + (i + 1), cx, y0 - 30); }
    else if (i && st.hints >= 1 && st.hecho[i] && st.hecho[i - 1]) {        // pista: cuánto mide cada salto
      const a = cx - w / 2 - gap / 2, d = Math.round((s.terms[i] - s.terms[i - 1]) * 1000) / 1000; c.strokeStyle = '#ffd54f'; c.lineWidth = 5; c.beginPath(); c.moveTo(a - w * 0.36, y0 - 6); c.quadraticCurveTo(a, y0 - 34, a + w * 0.36, y0 - 6); c.stroke();
      c.fillStyle = '#ffd54f'; const L = (d < 0 ? '−' : '+') + fmt(Math.abs(d)); fitFont(c, L, w * 0.8, 44, 800); c.fillText(L, a, y0 - 50);
    }
  }
  c.fillStyle = st.msgColor || '#e6e9ef'; const L = wrapLines((fitFont(c, st.msg || '', BW * 1.75, 56, 700), c), st.msg || '', BW - 120).slice(0, 2); L.forEach((l, k) => c.fillText(l, BW / 2, (L.length > 1 ? 394 : 420) + k * 56));
  tex.needsUpdate = true;
}
const msg = (t, col = '#e6e9ef') => { st.msg = t; st.msgColor = col; drawBar(); };

// ---------- Paneles ----------
const pointer = new Pointer(renderer, camera, canvas); pointer.onHoverSound = () => sfx.hover(); pointer.isBusy = i => !!hands[i].dardo;
const ui = new THREE.Group(); scene.add(ui);
const menuPanel = new Panel(1.5, 1.02), reglaPanel = new Panel(1.5, 0.86), resPanel = new Panel(1.5, 0.98), panels = [menuPanel, reglaPanel, resPanel]; ui.add(...panels);
panels.forEach(p => p.traverse(o => { if (o.material) { o.material.toneMapped = false; o.material.fog = false; } }));
const btn = (p, o, x, y) => { const b = p.addButton(new Button(o), x, y); b.mesh.material.toneMapped = false; b.mesh.material.fog = false; return b; };

const levelBtns = LEVELS.map((L, k) => btn(menuPanel, { w: 0.262, h: 0.17, label: String(k + 1), sub: L.short, onClick: () => { prefs.level = k + 1; sfx.click(); refreshMenu(); } }, -0.556 + (k % 5) * 0.278, k < 5 ? 0.175 : -0.01));
const aidBtn = btn(menuPanel, { w: 0.62, h: 0.1, label: '', onClick: () => { prefs.aid = (prefs.aid + 1) % 4; sfx.click(); refreshMenu(); } }, -0.385, -0.175);
const secBtn = btn(menuPanel, { w: 0.34, h: 0.1, label: '', onClick: () => { const o = CONFIG.SECUENCIAS_OPCIONES; prefs.sec = o[(o.indexOf(prefs.sec) + 1) % o.length]; sfx.click(); refreshMenu(); } }, 0.115, -0.175);
const casBtn = btn(menuPanel, { w: 0.38, h: 0.1, label: '', onClick: () => { prefs.cas = (prefs.cas + 1) % 3; sfx.click(); refreshMenu(); } }, 0.495, -0.175);
const medBtn = btn(menuPanel, { w: 0.4, h: 0.12, label: 'Ajustar altura', onClick: () => { medir(); colocar(); sfx.ok(4); refreshMenu('Tablero ajustado a la altura de tus ojos.'); } }, -0.49, -0.39);
btn(menuPanel, { w: 0.5, h: 0.16, label: '¡A JUGAR!', big: true, color: '#c2185b', onClick: () => { sfx.click(); startRound(); } }, 0, -0.39);
btn(menuPanel, { w: 0.4, h: 0.12, label: 'Salir', onClick: () => exitGame() }, 0.49, -0.39);
function refreshMenu(m) {
  const L = LEVELS[prefs.level - 1]; levelBtns.forEach((b, k) => b.set({ selected: prefs.level === k + 1 }));
  aidBtn.set({ label: 'Ayuda: ' + AYUDA[prefs.aid] }); aidBtn.mesh.visible = medBtn.mesh.visible = mode === 'vr'; secBtn.mesh.position.x = mode === 'vr' ? 0.115 : -0.21; casBtn.mesh.position.x = mode === 'vr' ? 0.495 : 0.19; secBtn.set({ label: 'Secuencias: ' + prefs.sec }); casBtn.set({ label: 'Casillas: ' + CONFIG.CASILLAS[prefs.cas].t });
  menuPanel.setContent({ title: 'Elige tu nivel', lines: [], note: m || `Nivel ${prefs.level}: ${L.name} (${L.etapa})`, noteColor: '#ffd54f', titleY: 0.07 }); savePrefs();
}
const opBtns = [0, 1, 2].map(k => btn(reglaPanel, { w: 1.2, h: 0.135, label: '', onClick: () => responderRegla(k) }, 0, 0.12 - k * 0.155));
const againBtn = btn(resPanel, { w: 0.4, h: 0.14, label: 'Otra ronda', color: '#c2185b', onClick: () => { sfx.click(); startRound(); } }, -0.48, -0.37);
const nextBtn = btn(resPanel, { w: 0.48, h: 0.14, label: '', color: '#2e7d32', onClick: () => { sfx.click(); prefs.level = nextBtn.level; refreshMenu(); startRound(); } }, 0, -0.37);
btn(resPanel, { w: 0.4, h: 0.14, label: 'Menú', onClick: () => { sfx.click(); showMenu(); } }, 0.48, -0.37);

// Botones junto al tablero
const lado = new THREE.Group(); scene.add(lado); lado.visible = false;
const sideBtns = [['Dame una pista', '#1565c0', () => pedirPista()], ['Escuchar', '#2a2a3c', () => { sfx.click(); decirSecuencia(); }], ['Menú', '#2a2a3c', () => { sfx.click(); cerrar(false); showMenu(); }]].map(([label, color, onClick], k) => { const b = new Button({ w: 0.46, h: 0.15, label, color, onClick }); b.mesh.position.y = 0.2 - k * 0.2; b.mesh.material.toneMapped = false; b.mesh.material.fog = false; lado.add(b.mesh); return b; });
function showPanel(p) { if (p) quitarPops(); panels.forEach(x => { x.visible = x === p; }); lado.visible = !p && !!st; pointer.setTargets(p ? p.buttons : st ? sideBtns : []); fitView(); }

// ---------- Manos y dardos ----------
const hands = [0, 1].map(i => {
  const grip = renderer.xr.getControllerGrip(i), ctrl = renderer.xr.getController(i); player.add(grip, ctrl);
  const H = { i, grip, ctrl, model: null, gamepad: null, side: '', dardo: null, hist: [], held: 0, meta: -1, pt: null };
  const setModel = s => { if (H.model) grip.remove(H.model); H.model = makeHand(s); grip.add(H.model); H.side = s < 0 ? 'izquierda' : 'derecha'; H.s = s; };
  setModel(i === 0 ? -1 : 1);
  ctrl.addEventListener('connected', e => { H.gamepad = e.data.gamepad || null; setModel(e.data.handedness === 'left' ? -1 : 1); });
  ctrl.addEventListener('disconnected', () => { H.gamepad = null; H.held = 0; soltarSinTirar(H); });
  for (const ev of ['selectstart', 'squeezestart']) ctrl.addEventListener(ev, () => { H.held++; tomar(H); });
  for (const ev of ['selectend', 'squeezeend']) ctrl.addEventListener(ev, () => { H.held = Math.max(0, H.held - 1); if (!H.held) lanzar(H); });
  return H;
});
const pulse = (H, f, ms) => { try { H.gamepad.hapticActuators[0].pulse(f, ms); } catch (e) {} };
const TONOS = [0x00a6b8, 0xe0418f];
function tomar(H) { if (H.dardo || state !== 'juego' || pointer.ctrls[H.i].hover) return; H.dardo = hacerDardo(TONOS[H.i]); H.dardo.scale.setScalar(1); player.add(H.dardo); H.hist = []; H.meta = -1; sfx.grab(); pulse(H, 0.3, 30); poseDardo(H); }
function soltarSinTirar(H) { if (H.dardo) player.remove(H.dardo); H.dardo = null; H.hist = []; if (tab.apuntada >= 0) tab.apunta(-1); }
const _q = new THREE.Quaternion(), _a = V(), _b = V();
function poseDardo(H) {
  H.grip.updateMatrixWorld(true); H.ctrl.updateMatrixWorld(true); _a.set(-0.02 * H.s, 0.062, -0.1).applyMatrix4(H.grip.matrixWorld); H.ctrl.getWorldQuaternion(_q);
  _b.set(0, 0, -0.15).applyQuaternion(_q).add(_a); player.worldToLocal(_b); H.dardo.position.copy(_b); H.dardo.quaternion.copy(player.quaternion).invert().multiply(_q);
}
// Adónde apunta un rayo sobre el plano del tablero (coordenadas del tablero)
function enTablero(o, d) { if (d.z > -0.05) return null; const t = (0.034 - o.z) / d.z; return t > 0 ? { x: o.x + d.x * t, y: o.y + d.y * t - tab.position.y } : null; }
function seguir(H, now) {
  poseDardo(H); H.hist.push({ t: now, p: H.dardo.position.clone() }); while (H.hist.length > 16) H.hist.shift();
  const h = H.hist, a = h[Math.max(0, h.length - 5)], b = h[h.length - 1], vel = b.t > a.t ? b.p.distanceTo(a.p) / (b.t - a.t) * 1000 : 0;
  if (vel < 0.55) {                                  // con la mano casi quieta se fija la casilla; al lanzar ya no cambia
    H.ctrl.getWorldQuaternion(_q); _a.set(0, 0, -1).applyQuaternion(_q); _b.setFromMatrixPosition(H.ctrl.matrixWorld); const p = enTablero(_b, _a), k = p ? tab.en(p.x, p.y, 0.18) : -1; H.meta = k; H.pt = p;
    if (prefs.aid < 3) { if (tab.apunta(k)) sfx.aim(); } 
  }
}
function lanzar(H) {
  if (!H.dardo) return; const h = H.hist, now = performance.now(); let v = V();
  for (let k = 1; k < h.length; k++) { if (now - h[k].t > 170) continue; let j = k - 1; while (j > 0 && h[k].t - h[j].t < 32) j--; const d = (h[k].t - h[j].t) / 1000; if (d < 0.02) continue; const w = h[k].p.clone().sub(h[j].p).divideScalar(d); if (w.lengthSq() > v.lengthSq()) v = w; }
  v.applyQuaternion(player.quaternion); const p = H.dardo.getWorldPosition(V()), meta = H.meta; soltarSinTirar(H); if (state !== 'juego' || vuelo) return;
  const real = v.length() > 0.75 && v.z < -0.35; pulse(H, 0.3, 30);
  if (st.aid === 0 && meta >= 0) return tiro(p, tab.celdas[meta].c, H.i);
  if (!real) { msg('Mueve la mano hacia el tablero y suelta el gatillo.', '#ffd54f'); return; }
  if (st.aid <= 1 && meta >= 0) return tiro(p, tab.celdas[meta].c, H.i);
  // física: el dardo cae un poco en el camino
  v.multiplyScalar(Math.max(1.8, 5.5 / v.length())); const T = p.z / -v.z, L = [p.x + v.x * T, p.y + v.y * T - 2 * T * T - tab.position.y];
  if (st.aid === 2 && meta >= 0) { const c = tab.celdas[meta].c, d = Math.hypot(c[0] - L[0], c[1] - L[1]); if (d < 0.45) { L[0] += (c[0] - L[0]) * 0.65; L[1] += (c[1] - L[1]) * 0.65; } }
  else if (st.aid <= 1) { const k = tab.en(L[0], L[1], 0.25); if (k >= 0 && Math.hypot(L[0], L[1]) > RADIO - 0.05) { L[0] = tab.celdas[k].c[0]; L[1] = tab.celdas[k].c[1]; } }
  tiro(p, L, H.i);
}

// ---------- Vuelo ----------
let vuelo = null, clavados = [], caidos = [];
function tiro(p, L, i) {
  const m = hacerDardo(TONOS[i]); scene.add(m); m.position.copy(p); const k = tab.en(L[0], L[1]), dest = V(L[0], L[1] + tab.position.y, k >= 0 ? 0.02 + tab.celdas[k].z : 0.02);
  if (k >= 0) { dest.x += (Math.random() - 0.5) * 0.02; const ce = tab.celdas[k]; dest.y -= Math.min(0.06, 0.03 + ce.texto.length * 0.005) * (Math.hypot(L[0] - ce.c[0], L[1] - ce.c[1]) < 0.02 ? 1 : 0); }
  dest.y = Math.max(0.05, dest.y); const T = THREE.MathUtils.clamp(p.distanceTo(dest) / 8, 0.22, 0.45); vuelo = { m, p: p.clone(), d: dest, T, t: 0, k }; sfx.throw_(); intro = false;
}
function moverVuelo(dt) {
  const f = vuelo; if (!f) return; f.t += dt; const u = Math.min(1, f.t / f.T), g = 0.09; _a.copy(f.m.position); f.m.position.lerpVectors(f.p, f.d, u); f.m.position.y += g * 4 * u * (1 - u);
  _b.subVectors(f.d, f.p); _b.y += g * 4 * (1 - 2 * u); f.m.quaternion.setFromUnitVectors(V(0, 0, -1), _b.normalize());
  if (u >= 1) { vuelo = null; if (f.k < 0) fallo(f.m); else { clavados.push(f); sfx.thud(); acierta(f); } }
}
function tirarAlPiso(m) { caidos.push({ m, v: V((Math.random() - 0.5) * 0.4, 0.3, 0.55), t: 0 }); sfx.drop(); }
function moverCaidos(dt) { caidos = caidos.filter(c => { c.t += dt; if (c.m.position.y > 0.03 || c.v.y > 0) { c.v.y -= 9.8 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += dt * 5; if (c.m.position.y < 0.03) { c.m.position.y = 0.03; c.m.rotation.set(0, c.m.rotation.y, 0); } } if (c.t > 3.5) { scene.remove(c.m); return false; } return true; }); }
function limpiarDardos() { clavados.forEach(f => scene.remove(f.m)); caidos.forEach(f => scene.remove(f.m)); if (vuelo) scene.remove(vuelo.m); clavados = []; caidos = []; vuelo = null; hands.forEach(soltarSinTirar); }

// ---------- Estado ----------
let mode = null, state = 'landing';         // landing | menu | giro | juego | espera | regla | resultados
let st = null, intro = true, eye = 1.6, timers = [], lastSummary = null;
const PRAISE = { ok1: '¡Correcto!', ok2: '¡Muy bien!', ok3: '¡Excelente!', ok4: '¡Eso es!', ok6: '¡Vas muy bien!', ok7: '¡Así se hace!', ok8: '¡Lo lograste!', ok9: '¡Bien pensado!', ok13: '¡Muy bien pensado!' };
let lastPraise = ''; const praise = () => { const o = Object.keys(PRAISE).filter(k => k !== lastPraise); return (lastPraise = o[Math.floor(Math.random() * o.length)]); };
const later = (fn, ms) => timers.push(setTimeout(fn, ms)), clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

function headLocal() { return renderer.xr.isPresenting ? { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y } : { x: 0, y: 1.6, z: 0, yaw: 0 }; }
function medir() { eye = mode === 'vr' ? THREE.MathUtils.clamp(headLocal().y, 0.9, 2.05) : 1.6; const y = Math.max(1.14, eye - 0.22); tab.altura(y); barMesh.position.set(0, y + RADIO + 0.14 + 0.33, 0.1); barMesh.rotation.x = 0.2; lado.position.set(1.62, y, 0.55); lado.rotation.y = -0.55; ui.position.set(0, eye - 0.06, LUGAR - 1.35); }
function colocar() {                                 // pone al alumno frente al tablero, mire hacia donde mire
  const h = headLocal(), ry = -h.yaw, c = Math.cos(ry), s = Math.sin(ry); player.rotation.y = ry; player.position.set(-(h.x * c + h.z * s), 0, LUGAR - (-h.x * s + h.z * c)); player.updateMatrixWorld(true);
  if (mode !== 'vr') { camera.position.set(0, 1.6, 0); camera.rotation.set(0, 0, 0); }
}
function fitView() {
  if (renderer.xr.isPresenting) return; const asp = innerWidth / innerHeight; camera.aspect = asp; const p = panels.find(q => q.visible);
  if (p) { camera.rotation.x = -0.045; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(p.h / 2 + 0.05, (p.w / 2 + 0.05) / asp) / 1.35)); }
  else { camera.rotation.x = 0.035; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(1.5, 1.98 / asp) / 2.62)); }
  camera.updateProjectionMatrix();
}

function showMenu() { clearTimers(); stopVoice(); limpiarDardos(); transition(() => { state = 'menu'; st = null; barMesh.visible = false; tab.anim = null; tab.giro.rotation.y = 0; colocar(); refreshMenu(); showPanel(menuPanel); say(['elige']); drawHud(); }); }
function startRound() {
  clearTimers(); stopVoice(); resumeAudio(); savePrefs(); limpiarDardos(); const id = Data.identity();
  transition(() => {
    st = { usuario: id.id, token: id.token, level: prefs.level, aid: mode === 'vr' ? prefs.aid : 0, cas: CONFIG.CASILLAS[prefs.cas].n, total: prefs.sec, k: -1, rows: [], firmas: [], racha: 0, session: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), inicio: new Date().toISOString(), s: null };
    intro = true; colocar(); showPanel(null); barMesh.visible = true; siguiente();
  });
}
function siguiente() {
  st.k++; if (st.k >= st.total) return finish();
  const s = crear(st.level, st.firmas); st.firmas.push(s.firma); st.s = null; state = 'giro'; limpiarDardos(); sfx.spin(); const yo = st;
  tab.cambiar(tablero(s, st.cas), fmt, () => {
    if (st !== yo) return; Object.assign(st, { s, hecho: s.visible.slice(), i: s.visible.indexOf(false) }); nuevoTermino();
    s.terms.forEach((v, i) => { if (s.visible[i]) prender(i); }); st.msg = s.tipo === 'formula' ? 'Calcula cada término en orden y lanza tu dardo.' : intro ? (mode === 'vr' ? 'Aprieta el gatillo para tomar un dardo, apunta al número que sigue y lánzalo.' : 'Haz clic en el número que sigue.') : '¿Qué número sigue?'; st.msgColor = '#e6e9ef'; drawBar();
  }, () => { if (st !== yo) return; state = 'juego'; st.tT = performance.now(); drawHud(); decirSecuencia(); });
}
function nuevoTermino() { Object.assign(st, { tries: [], errs: [], hints: 0, fallos: 0, tT: performance.now(), t1: null, brilla: false }); }
function prender(i) { const k = tab.indice(st.s.terms[i]); tab.celdas[k].hecha = true; tab.celdas[k].tenue = false; tab.color(k, colorPaso(i / (st.s.terms.length - 1))); tab.hundir(k, 0.02); }
function decirSecuencia() { if (!st || !st.s) return; const p = []; for (let i = 0; i < st.i; i++) if (st.hecho[i]) p.push(...voz(st.s.terms[i]), '_'); say(p.length > 26 ? p.slice(-26) : p); }

// ---------- Cada dardo ----------
function fallo(m) { tirarAlPiso(m); if (state !== 'juego') return; st.fallos++; msg('El dardo no tocó ningún número. ¡Lanza otra vez!', '#ffd54f'); }
function acierta(f) {
  if (state !== 'juego') return; const cel = tab.celdas[f.k], s = st.s, e = s.terms[st.i], now = performance.now(); if (st.t1 === null) st.t1 = now - st.tT; st.tries.push(fmt(cel.v)); hands.forEach(H => pulse(H, 0.4, 50));
  if (cel.v === e) return bien(f);
  clavados = clavados.filter(x => x !== f); tirarAlPiso(f.m); tab.destello(f.k, '#ff7043', 1); sfx.soft(); st.racha = 0; st.errs.push(clasificar(s, st.i, cel.v)); st.hints = Math.max(st.hints, Math.min(3, st.errs.length)); pista(false);
}
function bien(f) {
  const i = st.i, s = st.s, n = s.terms.length, first = st.tries.length === 1 && !st.hints; st.hecho[i] = true; tab.restaurar(); prender(i); f.m.position.z += 0.02; st.racha = first ? st.racha + 1 : 0;
  registrar({ fase: 'termino', posicion: i + 1, respuesta_correcta: fmt(s.terms[i]), respuestas_dadas: st.tries.join(' | '), intentos: st.tries.length, acierto_primer_intento: first ? 1 : 0, resuelto: st.brilla ? 0 : 1, tipo_error_primero: st.errs[0] || '', errores: st.errs.join(' | '), pistas: st.hints, fallos_punteria: st.fallos, tiempo_primera_ms: Math.round(st.t1), tiempo_ms: Math.round(performance.now() - st.tT) });
  sfx.ok(i); popText(f.d, s.paso(i ? s.terms[i - 1] : null, s.terms[i], i));
  let j = st.hecho.indexOf(false); const puente = j > i + 1;
  if (j < 0) {
    st.i = n; state = 'espera'; nuevoTermino(); const pr = praise(); msg('¡Secuencia completa! ' + PRAISE[pr], '#7CFC9A'); tab.fiesta = 2.6; arena.fiesta(true); sfx.win(); sfx.cheer(true); later(() => say([pr]), 500); const yo = st; later(() => { if (st === yo) preguntaRegla(); }, 2700); return;
  }
  st.i = j; nuevoTermino(); const gran = st.racha && st.racha % 5 === 0; if (gran) { arena.animar(); sfx.cheer(); }
  msg(gran ? `¡Llevas ${st.racha} aciertos seguidos!` : puente ? 'Ese número ya estaba. ¿Cuál va después?' : s.tipo === 'formula' ? `Ahora n = ${j + 1}` : '¿Qué número sigue?', gran ? '#7CFC9A' : '#e6e9ef'); say(gran ? [...voz(s.terms[i]), '_', 'g_racha'] : voz(s.terms[i]));
}
// Tres ayudas: 1) la idea y el tamaño de los saltos, 2) quedan solo cuatro casillas, 3) brilla la respuesta
function pista(pedida) {
  const s = st.s, e = s.terms[st.i], h = st.hints, k = tab.indice(e);
  if (h >= 3) { st.brilla = true; tab.brillar(k); msg(`${s.paso(st.i ? s.terms[st.i - 1] : null, e, st.i)}. Lanza tu dardo a la casilla que brilla.`, '#ffd54f'); say(['respuesta_es', ...voz(e)]); return; }
  if (h === 2) { const otras = tab.celdas.map((c, i) => ({ i, c })).filter(o => o.i !== k && !o.c.hecha).sort((a, b) => Math.abs(a.c.v - e) - Math.abs(b.c.v - e)).slice(0, 7).sort(() => Math.random() - 0.5).slice(0, 3).map(o => o.i); tab.atenuar([k, ...otras]); }
  const t = h === 2 ? 'La respuesta es una de las cuatro casillas claras.' : s.pista; msg((pedida ? 'Pista: ' : 'Casi. ') + t, '#ffd54f'); say(pedida ? ['pista'] : h === 2 ? ['g_paso'] : [Math.random() < 0.5 ? 'casi' : 'casi2']);
}
function pedirPista() { if (state !== 'juego' || vuelo) return; sfx.click(); st.hints = Math.min(3, st.hints + 1); pista(true); }

// ---------- La regla ----------
function preguntaRegla() { state = 'regla'; limpiarDardos(); const q = st.s.pregunta; st.rg = { t: performance.now(), dadas: [] }; opBtns.forEach((b, k) => b.set({ label: q.opciones[k], enabled: true, color: '#26305c', selected: false })); reglaPanel.setContent({ title: q.q, lines: [], note: '', titleY: 0.13 }); showPanel(reglaPanel); drawBar(); drawHud(); }
function responderRegla(k) {
  if (state !== 'regla' || st.rg.fin) return; const q = st.s.pregunta, op = q.opciones[k], ok = op === q.ok, r = st.rg; r.dadas.push(op);
  if (!ok) { sfx.soft(); opBtns[k].set({ enabled: false, color: '#3a2a33' }); if (r.dadas.length < 2) { reglaPanel.setContent({ note: '' }); reglaPanel.setContent({ title: 'Casi. Mira la secuencia y elige otra vez', titleY: 0.13 }); return; } }
  r.fin = true; opBtns.forEach((b, j) => { if (q.opciones[j] === q.ok) b.set({ color: '#2e7d32', enabled: true }); });
  registrar({ fase: 'regla', posicion: '', respuesta_correcta: q.ok, respuestas_dadas: r.dadas.join(' | '), intentos: r.dadas.length, acierto_primer_intento: ok && r.dadas.length === 1 ? 1 : 0, resuelto: ok ? 1 : 0, tipo_error_primero: r.dadas.length > 1 || !ok ? 'regla' : '', errores: '', pistas: 0, fallos_punteria: 0, tiempo_primera_ms: '', tiempo_ms: Math.round(performance.now() - r.t) });
  const pr = praise(); reglaPanel.setContent({ title: ok ? PRAISE[pr] : 'La respuesta es la verde', titleY: 0.13 }); if (ok) { sfx.ok(7); say([pr]); arena.animar(); } const yo = st; later(() => { if (st === yo) { showPanel(null); siguiente(); } }, ok ? 1900 : 3800);
}

// ---------- Letrero flotante ----------
const pops = [], quitarPops = () => { pops.forEach(p => { scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); }); pops.length = 0; };
function popText(p, t) { quitarPops(); const T = canvasTex(768, 160, c => { c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, t, 720, 96, 900); c.lineJoin = 'round'; c.lineWidth = 20; c.strokeStyle = '#10132c'; c.strokeText(t, 384, 82); c.fillStyle = '#fff176'; c.fillText(t, 384, 82); }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.tex, transparent: true, depthTest: false, toneMapped: false, fog: false })); s.renderOrder = 20; s.scale.set(0.96, 0.2, 1); s.position.set(THREE.MathUtils.clamp(p.x, -0.7, 0.7), p.y + 0.17, 0.3); scene.add(s); pops.push({ s, t: 0 }); }
function updatePops(dt) { for (let k = pops.length - 1; k >= 0; k--) { const p = pops[k]; p.t += dt; p.s.position.y += dt * 0.08; p.s.material.opacity = Math.min(1, (2 - p.t) * 2); if (p.t > 2) { scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); pops.splice(k, 1); } } }

// ---------- Resultados ----------
function registrar(o) { const row = { usuario: st.usuario, sesion: st.session, fecha_hora: new Date().toLocaleString('sv-SE'), modo: mode, nivel: st.level, ayuda_tiro: mode === 'vr' ? AYUDA[st.aid] : 'clic', casillas: st.cas, secuencia_num: st.k + 1, tipo_secuencia: st.s.tipo, secuencia: st.s.terms.map((v, i) => (st.s.visible[i] ? fmt(v) : `[${fmt(v)}]`)).join(' '), ...o }; st.rows.push(row); Data.saveRound(row); }
function payload(fin) {
  const t = st.rows.filter(r => r.fase === 'termino'), g = st.rows.filter(r => r.fase === 'regla');
  return { juego: CONFIG.JUEGO, version: CONFIG.VERSION, usuario: st.usuario, token: st.token, sesion_id: st.session, inicio: st.inicio, fin: new Date().toISOString(), dispositivo: mode === 'vr' ? 'quest' : 'pantalla', nivel: st.level, ayuda_tiro: mode === 'vr' ? AYUDA[st.aid] : 'clic', casillas: st.cas, secuencias: st.total, completada: fin,
    resumen: { terminos: t.length, al_primer_intento: t.filter(r => r.acierto_primer_intento).length, reglas: g.length, reglas_al_primer_intento: g.filter(r => r.acierto_primer_intento).length, fallos_punteria: t.reduce((a, r) => a + r.fallos_punteria, 0), tiempo_medio_ms: t.length ? Math.round(t.reduce((a, r) => a + r.tiempo_ms, 0) / t.length) : null }, registros: st.rows.map(({ usuario, sesion, ...r }) => r) };
}
function cerrar(fin) { if (!st || st.enviada || !st.rows.length) return null; st.enviada = true; const p = payload(fin); lastSummary = p; Data.finishSession(p).then(updateLanding); return p; }
function finish() {
  clearTimers(); const p = cerrar(true), s = p.resumen, lvl = st.level, q = s.al_primer_intento / s.terminos, up = q >= 0.8 && s.reglas_al_primer_intento >= s.reglas / 2 && lvl < 10, down = q < 0.4 && lvl > 1; nextBtn.level = up ? lvl + 1 : down ? lvl - 1 : lvl; nextBtn.set({ label: up ? `Subir al nivel ${lvl + 1}` : `Practicar nivel ${lvl - 1}` }); nextBtn.mesh.visible = up || down;
  const errs = {}; st.rows.forEach(r => { if (r.fase === 'termino' && r.tipo_error_primero) errs[r.tipo_error_primero] = (errs[r.tipo_error_primero] || 0) + 1; }); const top = Object.entries(errs).sort((a, b) => b[1] - a[1])[0];
  const lines = [`Números correctos a la primera, sin pistas: ${s.al_primer_intento} de ${s.terminos}`, `Preguntas de la regla a la primera: ${s.reglas_al_primer_intento} de ${s.reglas}`, `Tiempo promedio por número: ${(s.tiempo_medio_ms / 1000).toFixed(1)} s`]; if (top) lines.push(`Para practicar: ${ERR[top[0]]}.`);
  transition(() => { state = 'resultados'; limpiarDardos(); barMesh.visible = false; resPanel.setContent({ title: `¡Completaste ${st.total} secuencias!`, lines, note: up ? '¡Dominas este nivel! Ya puedes subir.' : '', noteColor: '#7CFC9A', titleY: 0.11, lineSize: 0.046 }); showPanel(resPanel); drawHud(); arena.fiesta(true); sfx.win(); sfx.cheer(true); say(['acertaste', ...voz(s.al_primer_intento), 'de', ...voz(s.terminos)]); });
}

// ---------- Entrar / salir ----------
async function enterVR() {
  resumeAudio(); if (!navigator.xr) { $('msg').textContent = 'Este navegador no tiene realidad virtual. Ábrelo en el navegador de los Quest.'; return; }
  let s; try { s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); } catch (e) { $('msg').textContent = 'No se pudo entrar a la realidad virtual: ' + e.message; return; }
  s.addEventListener('end', () => { cerrar(false); backToLanding(); }); await renderer.xr.setSession(s); mode = 'vr'; $('landing').style.display = 'none'; showPanel(null); setTimeout(() => { if (mode === 'vr') { medir(); showMenu(); } }, 900);
}
function enterFlat() { resumeAudio(); mode = 'pantalla'; $('landing').style.display = 'none'; $('hud').style.display = 'flex'; medir(); showMenu(); }
function exitGame() { if (renderer.xr.isPresenting) { renderer.xr.getSession().end(); return; } cerrar(false); backToLanding(); }
function backToLanding() { clearTimers(); stopVoice(); limpiarDardos(); fade = null; curtain.visible = false; state = 'landing'; mode = null; st = null; barMesh.visible = false; tab.anim = null; tab.giro.rotation.y = 0; showPanel(null); $('hud').style.display = 'none'; $('landing').style.display = 'flex'; updateLanding(); medir(); player.rotation.set(0, 0, 0); player.position.set(0, 0, LUGAR); colocar(); fitView(); }
function drawHud() { if (mode === 'pantalla') $('hudTxt').style.visibility = state === 'menu' ? 'visible' : 'hidden'; $('hudTxt').textContent = 'Usa el ratón para elegir'; }

// ---------- Modo pantalla ----------
const ray = new THREE.Raycaster(), mv = new THREE.Vector2();
const celdaEn = e => { mv.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mv, camera); const p = enTablero(ray.ray.origin, ray.ray.direction); return p ? tab.en(p.x, p.y) : -1; };
canvas.addEventListener('pointermove', e => { if (mode === 'pantalla' && state === 'juego') tab.apunta(celdaEn(e)); });
canvas.addEventListener('pointerdown', e => { if (mode !== 'pantalla' || state !== 'juego' || vuelo) return; const k = celdaEn(e); if (k >= 0) tiro(V(0.25, 1.35, LUGAR - 0.6), tab.celdas[k].c, 0); });
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight); fitView(); });

// ---------- Página de inicio ----------
function updateLanding() {
  const id = Data.identity(), pend = Data.pendingCount(); $('who').textContent = id.origen === 'sitio' ? `Jugador: ${id.id} (conectado desde el sitio)` : `Jugador: ${id.id}`; $('changeId').style.display = id.origen === 'sitio' ? 'none' : 'inline';
  $('store').textContent = CONFIG.API_URL ? (pend ? `${pend} sesión(es) pendientes de enviar; se reintentará automáticamente.` : 'Los resultados se envían al servidor.') : 'Los resultados se guardan en este dispositivo (puedes descargarlos en CSV).';
  if (lastSummary) { const s = lastSummary; $('last').style.display = 'block'; $('lastTxt').textContent = `Última ronda: ${s.resumen.al_primer_intento} de ${s.resumen.terminos} números a la primera · nivel ${s.nivel}`; }
}
$('btnVR').onclick = enterVR; $('btnFlat').onclick = enterFlat; $('btnQuit').onclick = exitGame;
$('changeId').onclick = e => { e.preventDefault(); const v = prompt('ID del jugador (por ejemplo A01):', Data.identity().id); if (v !== null) { Data.setManualId(v); updateLanding(); } };
$('btnCSV').onclick = () => { const r = Data.allRows(); if (!r.length) { $('msg').textContent = 'Aún no hay datos guardados.'; return; } Data.downloadCSV(`dardomental_${new Date().toLocaleString('sv-SE').replace(/[: ]/g, '-')}.csv`, r); };
if (!window.isSecureContext) $('msg').textContent = 'Para entrar a la realidad virtual la página debe abrirse desde una dirección https.';
else if (!navigator.xr) $('msg').textContent = 'Este navegador no tiene realidad virtual: usa "Probar en esta pantalla" o ábrelo en los Quest.';
else navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (!ok) $('msg').textContent = 'Este equipo no tiene realidad virtual: usa "Probar en esta pantalla" o ábrelo en los Quest.'; }).catch(() => {});

// ---------- Bucle principal ----------
const clock = new THREE.Clock();
function tick(dt) {
  const now = performance.now(), xr = renderer.xr.isPresenting;
  if (fade) { fade.t += dt; if (!fade.done && fade.t >= 0.22) { fade.done = true; fade.fn(); } if (fade) { curtain.visible = true; curtain.material.opacity = fade.t < 0.22 ? fade.t / 0.22 : Math.max(0, 1 - (fade.t - 0.26) / 0.3); if (fade.done && fade.t > 0.6) { fade = null; curtain.visible = false; } } }
  for (const H of hands) { if (H.model) { H.model.visible = xr; H.model.userData.curl(H.dardo ? 0.75 : H.held ? 0.95 : 0.45); } if (xr && H.dardo) { if (state === 'juego') seguir(H, now); else soltarSinTirar(H); } }
  if (state !== 'juego' && tab.apuntada >= 0) tab.apunta(-1);
  moverVuelo(dt); moverCaidos(dt); tab.update(dt); arena.update(dt); updatePops(dt); pointer.update();
}
renderer.setAnimationLoop(() => { if (window.__dm.pause) return; tick(Math.min(clock.getDelta(), 0.05)); renderer.render(scene, camera); });
window.__dm = { get state() { return state; }, get st() { return st; }, get mode() { return mode; }, prefs, tab, camera, player, hands, renderer, scene, pause: false, startRound, showMenu, pedirPista, responderRegla, enterFlat };

tab.poner(Array.from({ length: 36 }, (_, i) => i + 1), fmt); refreshMenu(); backToLanding(); loadVoice(); Data.flush().then(updateLanding);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
