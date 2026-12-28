import * as THREE from 'three';
import { LEVELS, pick, numTokens } from './questions.js';
import { loadVoice, resumeAudio, say, stopVoice, sfx } from './audio.js';
import { buildGym } from './environment.js';
import { makeGlove, makeBag, drawBagLabel, setBagHeight, BAG_R, BAG_H } from './props.js';
import { Button, Panel, Pointer } from './ui.js';
import { canvasTex, fitFont, wrapLines } from './util.js';
import * as Data from './data.js';
import { CONFIG } from './config.js';

const DEBUG = new URLSearchParams(location.search).get('debug');
const $ = id => document.getElementById(id);

// ---------- Ajustes de dificultad ----------
const limitMs = lvl => (7 + lvl * 1.2) * 1000;      // tiempo máximo por pregunta (fuera de modo calma)
const fastMs = lvl => (3 + lvl * 0.7) * 1000;       // respuesta "rápida" para subir de nivel
const BAG_ANGLE = THREE.MathUtils.degToRad(40);     // separación angular de los sacos
const OK_WORDS = ['ok1', 'ok2', 'ok3', 'ok4', 'ok6', 'ok7', 'ok8', 'ok9', 'ok10', 'g_racha'];
const OK_TEXT = { ok1: '¡Correcto!', ok2: '¡Muy bien!', ok3: '¡Excelente!', ok4: '¡Eso es!', ok6: '¡Vas muy bien!', ok7: '¡Así se hace!', ok8: '¡Lo lograste!', ok9: '¡Bien pensado!', ok10: '¡Golpe perfecto!', g_racha: '¡Llevas una gran racha!' };

// ---------- Render ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
if (renderer.xr.setFoveation) renderer.xr.setFoveation(1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.03, 60);
camera.position.set(0, 1.65, 0.5); camera.lookAt(0, 1.35, -1.2);
const gym = buildGym(scene);

// ---------- Rig: todo lo que se acomoda según la calibración ----------
const rig = new THREE.Group(); scene.add(rig);
const standGroup = new THREE.Group(); rig.add(standGroup); standGroup.visible = false;
const bags = [-1, 0, 1].map(k => { const b = makeBag(); b.k = k; standGroup.add(b.root); return b; });

// Marcador
const BD = canvasTex(1024, 512);
const BOARD_W = 1.5, BOARD_H = 0.75;
const boardGroup = new THREE.Group(); rig.add(boardGroup); boardGroup.visible = false;
const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W, BOARD_H), new THREE.MeshBasicMaterial({ map: BD.tex }));
const boardBack = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.08, BOARD_H + 0.08, 0.05), new THREE.MeshLambertMaterial({ color: 0x111111 }));
boardBack.position.z = -0.03; boardGroup.add(boardBack, boardMesh);
const boardChains = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), new THREE.MeshLambertMaterial({ color: 0x777777 })); m.position.x = s * (BOARD_W / 2 - 0.1); boardGroup.add(m); return m; });
const B = { big: '', sub: '', msg: '', msgColor: '#8FD3FF' };

// Guantes
const gloves = [0, 1].map(i => {
  const grip = renderer.xr.getControllerGrip(i), ctrl = renderer.xr.getController(i);
  scene.add(grip); scene.add(ctrl);
  const G = { i, grip, model: null, hit: null, prev: new THREE.Vector3(), hasPrev: false, speed: 0, inside: [false, false, false], gamepad: null, hand: '?', bPrev: false };
  const setModel = side => { if (G.model) grip.remove(G.model); G.model = makeGlove(side); G.hit = G.model.userData.hitPoint; grip.add(G.model); };
  setModel(i === 0 ? -1 : 1);
  ctrl.addEventListener('connected', e => {
    G.gamepad = e.data.gamepad || null; G.hand = e.data.handedness === 'left' ? 'izquierda' : 'derecha';
    setModel(e.data.handedness === 'left' ? -1 : 1);
  });
  ctrl.addEventListener('disconnected', () => { G.gamepad = null; });
  return G;
});

// ---------- Paneles ----------
const pointer = new Pointer(renderer, camera, canvas);
pointer.onHoverSound = () => sfx.hover();
const uiAnchor = new THREE.Group(); rig.add(uiAnchor);

const calibPanel = new Panel(1.1, 0.62); uiAnchor.add(calibPanel);
const menuPanel = new Panel(1.36, 1.0); uiAnchor.add(menuPanel);
const resultsPanel = new Panel(1.2, 0.9); uiAnchor.add(resultsPanel);
const panels = [calibPanel, menuPanel, resultsPanel];

const prefs = { level: +(localStorage.getItem('bm_nivel') || 1), calm: localStorage.getItem('bm_calma') === '1', auto: localStorage.getItem('bm_auto') !== '0', rounds: +(localStorage.getItem('bm_rondas_n') || CONFIG.RONDAS_DEFECTO) };
const savePrefs = () => { try { localStorage.setItem('bm_nivel', prefs.level); localStorage.setItem('bm_calma', prefs.calm ? '1' : '0'); localStorage.setItem('bm_auto', prefs.auto ? '1' : '0'); localStorage.setItem('bm_rondas_n', prefs.rounds); } catch (e) {} };

const levelBtns = LEVELS.map((L, k) => {
  const b = new Button({ w: 0.235, h: 0.17, label: String(k + 1), sub: L.short, color: '#2b2f3a', accent: '#e53935', onClick: () => { prefs.level = k + 1; sfx.click(); refreshMenu(); } });
  menuPanel.addButton(b, -0.5 + (k % 5) * 0.25, k < 5 ? 0.2 : 0.015); return b;
});
const calmBtn = menuPanel.addButton(new Button({ w: 0.4, h: 0.1, label: '', onClick: () => { prefs.calm = !prefs.calm; sfx.click(); refreshMenu(); } }), -0.43, -0.16);
const autoBtn = menuPanel.addButton(new Button({ w: 0.44, h: 0.1, label: '', onClick: () => { prefs.auto = !prefs.auto; sfx.click(); refreshMenu(); } }), 0.02, -0.16);
const roundsBtn = menuPanel.addButton(new Button({ w: 0.3, h: 0.1, label: '', onClick: () => { const o = CONFIG.RONDAS_OPCIONES; prefs.rounds = o[(o.indexOf(prefs.rounds) + 1) % o.length]; sfx.click(); refreshMenu(); } }), 0.45, -0.16);
const recalBtn = menuPanel.addButton(new Button({ w: 0.3, h: 0.12, label: 'Recalibrar', onClick: () => { sfx.click(); startCalibration(); } }), -0.45, -0.37);
const fightBtn = menuPanel.addButton(new Button({ w: 0.48, h: 0.15, label: '¡A PELEAR!', big: true, color: '#c62828', accent: '#c62828', onClick: () => { sfx.click(); startMatch(); } }), 0.0, -0.37);
const exitBtn1 = menuPanel.addButton(new Button({ w: 0.26, h: 0.12, label: 'Salir', onClick: () => exitGame() }), 0.45, -0.37);

function refreshMenu() {
  levelBtns.forEach((b, k) => b.set({ selected: prefs.level === k + 1 }));
  calmBtn.set({ label: 'Modo calma: ' + (prefs.calm ? 'Sí' : 'No'), selected: prefs.calm, accent: '#2e7d32' });
  autoBtn.set({ label: 'Ajuste automático: ' + (prefs.auto ? 'Sí' : 'No'), selected: prefs.auto, accent: '#1565c0' });
  roundsBtn.set({ label: 'Rondas: ' + prefs.rounds });
  const L = LEVELS[prefs.level - 1];
  menuPanel.setContent({ title: 'Elige tu nivel', lines: [], note: `Nivel ${prefs.level}: ${L.name}  (${L.etapa})`, noteColor: '#ffd54f', titleY: 0.07 });
  // la nota se dibuja debajo del título; los botones empiezan más abajo
  savePrefs();
}

const againBtn = resultsPanel.addButton(new Button({ w: 0.34, h: 0.13, label: 'Otra vez', color: '#c62828', accent: '#c62828', onClick: () => { sfx.click(); startMatch(); } }), -0.38, -0.33);
const changeBtn = resultsPanel.addButton(new Button({ w: 0.36, h: 0.13, label: 'Cambiar nivel', onClick: () => { sfx.click(); showMenu(); } }), 0.0, -0.33);
const exitBtn2 = resultsPanel.addButton(new Button({ w: 0.3, h: 0.13, label: 'Salir', onClick: () => exitGame() }), 0.38, -0.33);

function showPanel(p) {
  panels.forEach(x => x.visible = x === p);
  pointer.setTargets(p ? p.buttons : []);
}

// ---------- Estado ----------
let mode = null;            // 'vr' | 'pantalla'
let state = 'landing';      // landing | calib | menu | intro | question | feedback | results
let cal = null, spaceArea = null, st = null, cur = null, qStart = 0, accepting = false, timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
const ident = () => Data.identity();

// ---------- Calibración y colocación ----------
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function headPose(out, dir) {
  const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : null;
  if (cam) { cam.getWorldPosition(out); if (dir) { cam.getWorldDirection(dir); } }
  else { out.set(0, 1.6, 0); if (dir) dir.set(0, 0, -1); }
  if (dir) { dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize(); }
  return out;
}
function placeRig(headPos, fwd) {
  rig.position.set(headPos.x, 0, headPos.z);
  rig.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0);
}
function layoutForCalibration() {
  const R = THREE.MathUtils.clamp(cal.reach * 0.75 + 0.27, 0.5, 0.95);
  cal.bagDist = R;
  const bagCenterY = cal.shoulderY - 0.12;            // centro del saco a la altura del pecho
  bags.forEach(b => {
    const a = b.k * BAG_ANGLE;
    b.root.position.set(Math.sin(a) * R, 0, -Math.cos(a) * R);
    b.root.rotation.set(0, -a, 0);
    setBagHeight(b, bagCenterY);
  });
  // Marcador: por encima de los sacos desde la vista del jugador, sin obligar a levantar mucho la cabeza
  const D = 2.3;
  const bagTopElev = Math.atan2(bagCenterY + BAG_H / 2 + 0.06 - cal.headY, R);
  const bottom = Math.max(cal.headY + 0.1, cal.headY + Math.tan(bagTopElev + THREE.MathUtils.degToRad(5)) * D);
  const cy = Math.min(bottom + BOARD_H / 2, cal.headY + 0.8);
  boardGroup.position.set(0, cy, -D);
  const top = cy + BOARD_H / 2, chainLen = Math.max(0.1, 4.3 - top);
  boardChains.forEach(m => { m.scale.y = chainLen; m.position.y = BOARD_H / 2 + chainLen / 2; });
  uiAnchor.position.set(0, cal.headY - 0.08, -1.05);
}
function defaultCalibration() {
  cal = { headY: 1.6, shoulderY: 1.35, reach: 0.65 };
  placeRig(new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(0, 0, -1));
  layoutForCalibration();
}

function startCalibration() {
  state = 'calib'; clearTimers(); stopVoice();
  standGroup.visible = false; boardGroup.visible = false;
  const h = headPose(v1, v2); placeRig(h, v2);
  uiAnchor.position.set(0, h.y - 0.05, -1.0);
  let note = '';
  if (spaceArea !== null && spaceArea < 2) note = `Tu espacio de juego mide ${spaceArea.toFixed(1)} m². Se recomiendan al menos 2 m²: aléjate de paredes y muebles.`;
  else if (spaceArea === null) note = 'Si usas el límite estacionario, deja al menos 1.5 m libres a tu alrededor.';
  calibPanel.setContent({ title: 'Vamos a medir tu espacio', lines: ['Párate en el centro de tu espacio libre.', 'Extiende un brazo al frente, a la altura del hombro, y aprieta el gatillo.'], note, noteColor: '#ffb74d' });
  showPanel(calibPanel);
  pointer.setTargets([]);
  say(['calib']);
  if (spaceArea !== null && spaceArea < 2) later(() => say(['espacio_peq']), 7000);
}
function doCalibration(idx) {
  if (state !== 'calib' || idx === null || idx === undefined) return;
  const head = headPose(new THREE.Vector3());
  const G = gloves[idx]; const hand = new THREE.Vector3(); G.grip.getWorldPosition(hand);
  const d = new THREE.Vector3(hand.x - head.x, 0, hand.z - head.z);
  const reach = d.length();
  if (reach < 0.33) { calibPanel.setContent({ note: 'Extiende un poco más el brazo y vuelve a apretar el gatillo.', noteColor: '#ff8a65' }); say(['calib_mas']); return; }
  cal = { headY: head.y, shoulderY: THREE.MathUtils.clamp(hand.y, 0.7, head.y - 0.05), reach: Math.min(reach, 0.95) };
  placeRig(head, d.normalize());
  layoutForCalibration();
  sfx.ok(); say(['calib_ok']);
  calibPanel.setContent({ note: `¡Listo! Alcance: ${Math.round(cal.reach * 100)} cm.`, noteColor: '#7CFC9A' });
  later(showMenu, 1600);
}
pointer.onTrigger = idx => { if (state === 'calib') doCalibration(idx); };

function showMenu() {
  clearTimers(); state = 'menu'; standGroup.visible = false; boardGroup.visible = false;
  refreshMenu(); recalBtn.mesh.visible = mode === 'vr';
  showPanel(menuPanel); say(['elige']);
}

// ---------- Marcador ----------
function drawBoard() {
  const c = BD.ctx;
  c.fillStyle = '#0d1016'; c.fillRect(0, 0, 1024, 512);
  c.strokeStyle = '#e53935'; c.lineWidth = 12; c.strokeRect(6, 6, 1012, 500);
  if (st) {
    c.fillStyle = '#9aa4b2'; c.font = '600 30px system-ui, sans-serif'; c.textBaseline = 'top';
    c.textAlign = 'left'; c.fillText(`Nivel ${st.level} · ${LEVELS[st.level - 1].short}`, 34, 26);
    c.textAlign = 'right'; c.fillText(`Ronda ${st.round}/${st.total}   ★ ${st.hits}`, 990, 26);
  }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff';
  fitFont(c, B.big, 940, 140, 800);
  c.fillText(B.big, 512, B.sub ? 205 : 235);
  if (B.sub) { fitFont(c, B.sub, 940, 70, 700); c.fillText(B.sub, 512, 305); }
  if (B.msg) {
    c.fillStyle = B.msgColor; c.font = '600 38px system-ui, sans-serif';
    const lines = wrapLines(c, B.msg, 950).slice(0, 2);
    lines.forEach((l, k) => c.fillText(l, 512, (lines.length > 1 ? 378 : 395) + k * 46));
  }
  if (st && state === 'question' && !st.calm) {
    const frac = Math.max(0, 1 - (performance.now() - qStart) / limitMs(st.level));
    c.fillStyle = '#2a2f3a'; c.fillRect(42, 462, 940, 18);
    c.fillStyle = frac > 0.3 ? '#43a047' : '#ff7043'; c.fillRect(42, 462, 940 * frac, 18);
  }
  BD.tex.needsUpdate = true;
}

// ---------- Partida ----------
function startMatch() {
  clearTimers(); resumeAudio(); savePrefs();
  const id = ident();
  st = { usuario: id.id, token: id.token, mode, level: prefs.level, startLevel: prefs.level, maxLevel: prefs.level, total: prefs.rounds,
    calm: prefs.calm, auto: prefs.auto, round: 0, hits: 0, streak: 0, errStreak: 0, rts: [], rows: [],
    session: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), inicio: new Date().toISOString(), announce: null };
  showPanel(null);
  state = 'intro'; standGroup.visible = true; boardGroup.visible = true;
  bags.forEach(b => { drawBagLabel(b, ''); b.leather.emissive.setHex(0); });
  B.big = '¡A pelear!'; B.sub = 'Golpea el saco con la respuesta'; B.msg = mode === 'vr' ? 'Para terminar antes, presiona el botón B o Y' : (st.calm ? 'Modo calma: sin límite de tiempo' : ''); B.msgColor = '#8FD3FF';
  drawBoard(); sfx.bell(); gym.cheer(0.8);
  later(() => say(['intro']), 900);
  later(newRound, 5800);
}

function newRound() {
  if (st.round >= st.total) return endMatch();
  st.round++;
  cur = LEVELS[st.level - 1].gen();
  cur.options.forEach((o, k) => { drawBagLabel(bags[k], o.v); bags[k].leather.emissive.setHex(0); bags[k].ang = 0; bags[k].vel = 0; });
  B.big = cur.text; B.sub = cur.text2 || '';
  B.msg = st.announce ? st.announce.text : ''; B.msgColor = '#8FD3FF';
  say([...(st.announce ? st.announce.voz : []), ...cur.voz]); st.announce = null;
  qStart = performance.now(); state = 'question'; accepting = false;
  later(() => { if (state === 'question') accepting = true; }, 250);
  drawBoard();
}

function hit(i, G) {
  if (!accepting) return;
  accepting = false;
  const rt = Math.round(performance.now() - qStart);
  sfx.punch(); bags[i].vel += 1.6;
  const opt = cur.options[i];
  try { const h = G && G.gamepad && G.gamepad.hapticActuators && G.gamepad.hapticActuators[0]; if (h) h.pulse(opt.ok ? 1.0 : 0.5, opt.ok ? 90 : 170); } catch (e) {}
  resolve(opt, rt, G ? G.hand : 'ratón', i);
}
function timeout() { accepting = false; resolve(null, Math.round(limitMs(st.level)), '', -1); }

function resolve(opt, rt, hand, i) {
  const ok = !!(opt && opt.ok);
  const ci = cur.options.findIndex(o => o.ok);
  const row = { usuario: st.usuario, sesion: st.session, fecha_hora: new Date().toLocaleString('sv-SE'), modo: st.mode, modo_calma: st.calm ? 1 : 0,
    ajuste_auto: st.auto ? 1 : 0, alcance_m: cal ? +cal.reach.toFixed(2) : '', ronda: st.round, nivel: st.level,
    operacion: cur.text + (cur.text2 ? ' ; ' + cur.text2 : ''), respuesta_correcta: cur.answer, respuesta_elegida: opt ? opt.v : '',
    acierto: ok ? 1 : 0, tipo_error: ok ? '' : (opt ? opt.type : 'sin_respuesta'), tiempo_ms: rt, mano: hand };
  st.rows.push(row); Data.saveRound(row);
  if (ok) {
    st.hits++; bags[i].leather.emissive.setHex(0x1b7a35); sfx.ok(); gym.cheer(0.6);
    const w = st.streak >= 3 && st.streak % 5 === 3 ? 'g_racha' : pick(OK_WORDS.slice(0, -1)); B.msg = OK_TEXT[w]; B.msgColor = '#7CFC9A';
    later(() => say([w]), 250);
  } else {
    if (i >= 0) bags[i].leather.emissive.setHex(0x8a0010);
    bags[ci].leather.emissive.setHex(0x1b7a35); sfx.bad();
    B.msg = (opt ? 'Casi. ' : 'Se acabó el tiempo. ') + `Era ${cur.answer}. Pista: ${cur.hint}`; B.msgColor = '#FFD166';
    later(() => say([opt ? 'casi' : 'tiempo', ...cur.answerVoz]), 250);
  }
  state = 'feedback';
  adapt(ok, rt); drawBoard();
  later(newRound, ok ? 1900 : 5200);
}

function adapt(ok, rt) {
  if (ok) { st.streak++; st.errStreak = 0; st.rts.push(rt); } else { st.errStreak++; st.streak = 0; st.rts = []; }
  if (!st.auto) return;
  const last3 = st.rts.slice(-3), avg = last3.reduce((a, b) => a + b, 0) / (last3.length || 1);
  if (st.level < 10 && (st.streak >= 4 || (st.streak >= 3 && avg < fastMs(st.level)))) {
    st.level++; st.maxLevel = Math.max(st.maxLevel, st.level); st.streak = 0; st.rts = [];
    st.announce = { text: `¡Subes al nivel ${st.level}!`, voz: ['sube', ...numTokens(st.level)] }; sfx.levelUp(); gym.cheer(1.2);
  } else if (st.level > 1 && st.errStreak >= 2) {
    st.level--; st.errStreak = 0;
    st.announce = { text: `Vamos a practicar el nivel ${st.level}`, voz: ['practica', ...numTokens(st.level)] };
  }
}

function sessionPayload() {
  const okRows = st.rows.filter(r => r.acierto);
  return { juego: CONFIG.JUEGO, version: CONFIG.VERSION, usuario: st.usuario, token: st.token, sesion_id: st.session,
    inicio: st.inicio, fin: new Date().toISOString(), dispositivo: st.mode === 'vr' ? 'quest' : 'pantalla',
    nivel_inicial: st.startLevel, nivel_final: st.level, nivel_maximo: st.maxLevel, modo_calma: st.calm, ajuste_auto: st.auto,
    rondas_planeadas: st.total, rondas_jugadas: st.rows.length,
    calibracion: cal ? { alcance_m: +cal.reach.toFixed(2), altura_hombro_m: +cal.shoulderY.toFixed(2), espacio_m2: spaceArea === null ? null : +spaceArea.toFixed(2) } : null,
    resumen: { aciertos: okRows.length, total: st.rows.length, tiempo_medio_acierto_ms: okRows.length ? Math.round(okRows.reduce((a, r) => a + r.tiempo_ms, 0) / okRows.length) : null },
    rondas: st.rows.map(({ usuario, sesion, ...r }) => r) };
}

const ERR_TXT = { conteo_mas_1: 'contar uno de más', conteo_menos_1: 'contar uno de menos', operacion_confundida: 'confundir la operación', valor_posicional: 'valor posicional (decenas)',
  olvido_llevada: 'olvidar la llevada', resta_invertida: 'restar al revés', olvido_prestamo: 'olvidar el préstamo', tabla_vecina: 'tabla vecina', error_signo: 'el signo',
  suma_como_resta: 'sumar como resta', resta_como_suma: 'restar como suma', suma_denominadores: 'sumar denominadores', olvido_llevada_decimal: 'llevada en decimales',
  complemento: 'calcular lo que falta', potencia_como_producto: 'potencia como multiplicación', exponente_confundido: 'el exponente', jerarquia: 'el orden de las operaciones',
  olvido_dividir: 'olvidar dividir', cercano: 'un resultado cercano', sin_respuesta: 'tiempo agotado' };

let lastSummary = null;
function endMatch(early = false) {
  clearTimers(); accepting = false; state = 'results';
  standGroup.visible = false; boardGroup.visible = false;
  const p = sessionPayload(); lastSummary = p;
  Data.finishSession(p).then(updateLanding);
  const n = p.rondas_jugadas, okN = p.resumen.aciertos;
  const errs = {}; st.rows.filter(r => !r.acierto).forEach(r => errs[r.tipo_error] = (errs[r.tipo_error] || 0) + 1);
  const top = Object.entries(errs).sort((a, b) => b[1] - a[1])[0];
  const lines = [
    `Aciertos: ${okN} de ${n}${n ? ` (${Math.round(100 * okN / n)}%)` : ''}`,
    `Tiempo medio en aciertos: ${p.resumen.tiempo_medio_acierto_ms ? (p.resumen.tiempo_medio_acierto_ms / 1000).toFixed(1) + ' s' : '—'}`,
    `Nivel: ${p.nivel_inicial} → ${p.nivel_final}   (máximo ${p.nivel_maximo})`,
  ];
  if (top) lines.push(`A practicar: ${ERR_TXT[top[0]] || top[0]}`);
  resultsPanel.setContent({ title: early ? 'Sesión terminada' : '¡Gran pelea!', lines, note: '', titleY: 0.09, lineSize: 0.042 });
  showPanel(resultsPanel);
  sfx.bell(); gym.cheer(1.5);
  say(['fin', ...numTokens(okN), 'de', ...numTokens(n)]);
}

// ---------- Entrar / salir ----------
async function enterVR() {
  resumeAudio();
  if (!navigator.xr) { $('msg').textContent = 'Este navegador no tiene realidad virtual. Ábrelo en el navegador de los Quest.'; return; }
  let session;
  try { session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); }
  catch (e) { $('msg').textContent = 'No se pudo entrar a la realidad virtual: ' + e.message; return; }
  session.addEventListener('end', onSessionEnd);
  await renderer.xr.setSession(session);
  mode = 'vr'; $('landing').style.display = 'none';
  spaceArea = null;
  try {
    const bf = await session.requestReferenceSpace('bounded-floor');
    const pts = bf.boundsGeometry || [];
    if (pts.length >= 3) { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.z - q.x * p.z; } spaceArea = Math.abs(a) / 2; }
  } catch (e) { spaceArea = null; }
  setTimeout(startCalibration, 700);
}
function enterFlat() {
  resumeAudio(); mode = 'pantalla';
  $('landing').style.display = 'none'; $('hud').style.display = 'flex';
  defaultCalibration(); showMenu();
}
function abortIfPlaying() { if (st && ['intro', 'question', 'feedback'].includes(state) && st.rows.length) { const p = sessionPayload(); lastSummary = p; Data.finishSession(p); } }
function exitGame() {
  if (renderer.xr.isPresenting) { renderer.xr.getSession().end(); return; }
  abortIfPlaying(); backToLanding();
}
function onSessionEnd() { abortIfPlaying(); backToLanding(); }
function backToLanding() {
  clearTimers(); stopVoice(); state = 'landing'; mode = null; st = null;
  showPanel(null); standGroup.visible = false; boardGroup.visible = false;
  $('hud').style.display = 'none'; $('landing').style.display = 'flex';
  updateLanding();
}

// ---------- Página de inicio (2D) ----------
function updateLanding() {
  const id = ident();
  $('who').textContent = id.origen === 'sitio' ? `Jugador: ${id.id} (conectado desde el sitio)` : `Jugador: ${id.id}`;
  $('changeId').style.display = id.origen === 'sitio' ? 'none' : 'inline';
  const pend = Data.pendingCount();
  $('store').textContent = CONFIG.API_URL
    ? (pend ? `${pend} sesión(es) pendientes de enviar; se reintentará automáticamente.` : 'Los resultados se envían al servidor.')
    : 'Los resultados se guardan en este dispositivo (puedes descargarlos en CSV).';
  if (lastSummary) {
    const s = lastSummary;
    $('last').style.display = 'block';
    $('lastTxt').textContent = `Última sesión: ${s.resumen.aciertos} de ${s.resumen.total} aciertos · nivel ${s.nivel_inicial} → ${s.nivel_final}`;
  }
}
$('btnVR').onclick = enterVR;
$('btnFlat').onclick = enterFlat;
$('btnQuit').onclick = exitGame;
$('changeId').onclick = e => { e.preventDefault(); const v = prompt('ID del jugador (por ejemplo A01):', ident().id); if (v !== null) { Data.setManualId(v); updateLanding(); } };
$('btnCSV').onclick = () => { const rows = Data.allRows(); if (!rows.length) { $('msg').textContent = 'Aún no hay datos guardados.'; return; } Data.downloadCSV(`boxmental_${new Date().toLocaleString('sv-SE').replace(/[: ]/g, '-')}.csv`, rows); };
(function checkXR() {
  const msg = $('msg');
  if (!window.isSecureContext) { msg.textContent = 'Para entrar a la realidad virtual la página debe abrirse desde una dirección https.'; return; }
  if (!navigator.xr) { msg.textContent = 'Este navegador no tiene realidad virtual: usa "Probar en esta pantalla" o ábrelo en los Quest.'; return; }
  navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (!ok) msg.textContent = 'Este equipo no tiene realidad virtual: usa "Probar en esta pantalla" o ábrelo en los Quest.'; }).catch(() => {});
})();
addEventListener('keydown', e => { if (['1', '2', '3'].includes(e.key) && state === 'question' && accepting && !renderer.xr.isPresenting) hit(+e.key - 1, null); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// Clic con el ratón sobre los sacos (modo pantalla)
const mray = new THREE.Raycaster(), mvec = new THREE.Vector2();
canvas.addEventListener('pointerdown', e => {
  if (state !== 'question' || !accepting || renderer.xr.isPresenting) return;
  mvec.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); mray.setFromCamera(mvec, camera);
  const h = mray.intersectObjects(bags.flatMap(b => [b.body, b.label]), true);
  if (h.length) { const idx = bags.findIndex(b => { let o = h[0].object; while (o) { if (o === b.body) return true; o = o.parent; } return false; }); if (idx >= 0) hit(idx, null); }
});

// ---------- Bucle principal ----------
const clock = new THREE.Clock(), tmp = new THREE.Vector3(), bc = new THREE.Vector3();
let lastBoard = 0, elapsed = 0;
if (DEBUG === 'vista') { camera.position.set(0, 1.6, 0); camera.fov = 88; camera.updateProjectionMatrix(); camera.lookAt(0, 1.6, -1); }
if (DEBUG === 'guantes') { camera.position.set(0, 1.6, 0.45); camera.lookAt(0, 1.55, 0);  const gl = makeGlove(1), gr = makeGlove(-1); gl.position.set(0.11, 1.55, 0.1); gr.position.set(-0.11, 1.55, 0.1); gl.rotation.set(0.2, 0.9, 0); gr.rotation.set(0.2, -0.9, 0); scene.add(gl, gr); }

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), now = performance.now(); elapsed += dt;
  gym.update(elapsed, dt);
  pointer.update();
  for (const b of bags) { b.vel += (-30 * b.ang - 4 * b.vel) * dt; b.ang += b.vel * dt; b.pivot.rotation.x = -b.ang; }
  const xr = renderer.xr.isPresenting;
  for (const G of gloves) {
    if (G.model) G.model.visible = xr;
    if (!xr || !G.hit) { G.hasPrev = false; continue; }
    G.hit.getWorldPosition(tmp);
    if (G.hasPrev) G.speed = G.speed * 0.5 + 0.5 * tmp.distanceTo(G.prev) / Math.max(dt, 1e-3);
    G.prev.copy(tmp); G.hasPrev = true;
    for (let i = 0; i < 3; i++) {
      bags[i].body.getWorldPosition(bc);
      const inside = standGroup.visible && Math.hypot(tmp.x - bc.x, tmp.z - bc.z) < BAG_R + 0.06 && Math.abs(tmp.y - bc.y) < BAG_H / 2 + 0.04;
      if (inside && !G.inside[i] && state === 'question' && accepting && G.speed > (st && st.calm ? 0.45 : 0.8)) hit(i, G);
      G.inside[i] = inside;
    }
    // Botón B / Y para terminar antes
    const bBtn = G.gamepad && G.gamepad.buttons && G.gamepad.buttons[5];
    const pressed = !!(bBtn && bBtn.pressed);
    if (pressed && !G.bPrev && ['intro', 'question', 'feedback'].includes(state)) endMatch(true);
    G.bPrev = pressed;
  }
  if (state === 'question' && accepting && st && !st.calm && now - qStart > limitMs(st.level)) timeout();
  if (state === 'question' && now - lastBoard > 100) { drawBoard(); lastBoard = now; }
  renderer.render(scene, camera);
});

// ---------- Arranque ----------
loadVoice();
Data.flush().then(updateLanding);
updateLanding();
defaultCalibration();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__bm = { state: () => state, startMatch, enterFlat, prefs, hit: i => hit(i, null), cur: () => cur, startCalibration, doCalibration, gloves, cal: () => cal, bagPos: () => bags.map(b => { const v = new THREE.Vector3(); b.body.getWorldPosition(v); return [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; }) };
