import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { genForRoom, classify, LEVELS, numTokens, pick, dispTerm, fmt } from './patterns.js';
import { loadVoice, resumeAudio, say, stopVoice, sfx } from './audio.js';
import { buildStation, H as ROOM_H } from './station.js';
import { buildDecor, roomWindows, presentSeq, presentMachine, presentFigure, DialLock, makeChoiceButtons } from './rooms.js';
import { makeSpaceGlove } from './hands.js';
import { Button, Panel, Pointer } from './ui.js';
import * as Data from './data.js';
import { CONFIG } from './config.js';

const Q = new URLSearchParams(location.search);
const DEBUG = Q.get('debug');
const $ = id => document.getElementById(id);
const ROOM_NAMES = { 1: 'Laboratorio', 2: 'Archivo de datos', 3: 'Sala de máquinas', 4: 'Observatorio' };
const OK_V = ['ok1', 'ok2', 'ok3', 'ok4'], OK_T = { ok1: '¡Candado abierto!', ok2: '¡Correcto!', ok3: '¡Excelente razonamiento!', ok4: '¡Muy bien pensado!' };

// ---------- Render ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
const QUALITY = { alta: 1.3, media: 1.15, baja: 1.0 }[Q.get('calidad') || 'alta'] || 1.3;
renderer.xr.setFramebufferScaleFactor(QUALITY);
if (renderer.xr.setFoveation) renderer.xr.setFoveation(0.6);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000004);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.02, 400);
camera.position.set(0, 1.62, 0.55); camera.lookAt(0, 1.25, -1.2);

const rig = new THREE.Group(); scene.add(rig);
const station = buildStation(scene, rig, renderer);
station.holo.group.visible = false;

// ---------- Guantes ----------
const gloves = [0, 1].map(i => {
  const grip = renderer.xr.getControllerGrip(i), ctrl = renderer.xr.getController(i);
  scene.add(grip); scene.add(ctrl);
  const G = { i, grip, ctrl, model: null, gamepad: null, hand: '?', held: null, near: null, bPrev: false, touch: new Map() };
  const setModel = side => { if (G.model) grip.remove(G.model); G.model = makeSpaceGlove(side); grip.add(G.model); };
  setModel(i === 0 ? -1 : 1);
  ctrl.addEventListener('connected', e => { G.gamepad = e.data.gamepad || null; G.hand = e.data.handedness === 'left' ? 'izquierda' : 'derecha'; setModel(e.data.handedness === 'left' ? -1 : 1); });
  ctrl.addEventListener('disconnected', () => { G.gamepad = null; });
  for (const ev of ['selectstart', 'squeezestart']) ctrl.addEventListener(ev, () => grabStart(G));
  for (const ev of ['selectend', 'squeezeend']) ctrl.addEventListener(ev, () => grabEnd(G));
  return G;
});
const pulse = (G, v, ms) => { try { const h = G && G.gamepad && G.gamepad.hapticActuators && G.gamepad.hapticActuators[0]; if (h) h.pulse(v, ms); } catch (e) {} };

// ---------- Paneles ----------
const pointer = new Pointer(renderer, camera, canvas);
pointer.onHoverSound = () => sfx.hover();
pointer.isBusy = i => !!(gloves[i].held || gloves[i].near);
const uiAnchor = new THREE.Group(); rig.add(uiAnchor);
const calibPanel = new Panel(1.1, 0.62), menuPanel = new Panel(1.36, 1.0), resultsPanel = new Panel(1.25, 0.95);
uiAnchor.add(calibPanel, menuPanel, resultsPanel);
const panels = [calibPanel, menuPanel, resultsPanel];
function showPanel(p, extra = []) { panels.forEach(x => (x.visible = x === p)); pointer.setTargets(p ? [...p.buttons, ...extra] : extra); }

const prefs = { level: +(localStorage.getItem('ec_nivel') || 1), calm: localStorage.getItem('ec_calma') === '1', auto: localStorage.getItem('ec_auto') !== '0', salas: +(localStorage.getItem('ec_salas') || CONFIG.SALAS_DEFECTO) };
const savePrefs = () => { try { localStorage.setItem('ec_nivel', prefs.level); localStorage.setItem('ec_calma', prefs.calm ? '1' : '0'); localStorage.setItem('ec_auto', prefs.auto ? '1' : '0'); localStorage.setItem('ec_salas', prefs.salas); } catch (e) {} };
const levelBtns = LEVELS.map((L, k) => menuPanel.addButton(new Button({ w: 0.235, h: 0.17, label: String(k + 1), sub: L.short, onClick: () => { prefs.level = k + 1; sfx.click(); refreshMenu(); } }), -0.5 + (k % 5) * 0.25, k < 5 ? 0.2 : 0.015));
const calmBtn = menuPanel.addButton(new Button({ w: 0.4, h: 0.1, label: '', onClick: () => { prefs.calm = !prefs.calm; sfx.click(); refreshMenu(); } }), -0.43, -0.16);
const autoBtn = menuPanel.addButton(new Button({ w: 0.44, h: 0.1, label: '', onClick: () => { prefs.auto = !prefs.auto; sfx.click(); refreshMenu(); } }), 0.02, -0.16);
const salasBtn = menuPanel.addButton(new Button({ w: 0.3, h: 0.1, label: '', onClick: () => { const o = CONFIG.SALAS_OPCIONES; prefs.salas = o[(o.indexOf(prefs.salas) + 1) % o.length]; sfx.click(); refreshMenu(); } }), 0.45, -0.16);
const recalBtn = menuPanel.addButton(new Button({ w: 0.3, h: 0.12, label: 'Recalibrar', onClick: () => { sfx.click(); startCalibration(); } }), -0.45, -0.37);
menuPanel.addButton(new Button({ w: 0.48, h: 0.15, label: '¡DESPEGAR!', big: true, color: '#00838f', accent: '#00838f', onClick: () => { sfx.click(); startMission(); } }), 0, -0.37);
menuPanel.addButton(new Button({ w: 0.26, h: 0.12, label: 'Salir', onClick: () => exitGame() }), 0.45, -0.37);
function refreshMenu() {
  levelBtns.forEach((b, k) => b.set({ selected: prefs.level === k + 1 }));
  calmBtn.set({ label: 'Modo calma: ' + (prefs.calm ? 'Sí' : 'No'), selected: prefs.calm, accent: '#2e7d32' });
  autoBtn.set({ label: 'Ajuste automático: ' + (prefs.auto ? 'Sí' : 'No'), selected: prefs.auto, accent: '#1565c0' });
  salasBtn.set({ label: 'Salas: ' + prefs.salas });
  const L = LEVELS[prefs.level - 1];
  menuPanel.setContent({ title: 'Elige tu nivel', lines: [], note: `Nivel ${prefs.level}: ${L.name}  (${L.etapa})`, noteColor: '#ffd54f', titleY: 0.07 });
  savePrefs();
}
resultsPanel.addButton(new Button({ w: 0.34, h: 0.13, label: 'Otra misión', color: '#00838f', accent: '#00838f', onClick: () => { sfx.click(); startMission(); } }), -0.38, -0.36);
resultsPanel.addButton(new Button({ w: 0.36, h: 0.13, label: 'Cambiar nivel', onClick: () => { sfx.click(); showMenu(); } }), 0, -0.36);
resultsPanel.addButton(new Button({ w: 0.3, h: 0.13, label: 'Salir', onClick: () => exitGame() }), 0.38, -0.36);

// ---------- Estado ----------
let mode = null, state = 'landing', cal = null, L = null, spaceArea = null;
let st = null, cp = null, decor = null, timers = [];
const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
let pistasMap = {};
fetch('audio/pistas.json').then(r => r.json()).then(m => (pistasMap = m)).catch(() => {});

// ---------- Calibración ----------
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function headPose(out, dir) {
  const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : null;
  if (cam) { cam.getWorldPosition(out); if (dir) cam.getWorldDirection(dir); } else { out.set(0, 1.6, 0); if (dir) dir.set(0, 0, -1); }
  if (dir) { dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize(); }
  return out;
}
function placeRig(h, f) { rig.position.set(h.x, 0, h.z); rig.rotation.set(0, Math.atan2(-f.x, -f.z), 0); }
function applyCalibration() {
  L = station.layoutBench(cal);
  uiAnchor.position.set(0, cal.headY - 0.08, -1.05);
}
function defaultCalibration() { cal = { headY: 1.6, shoulderY: 1.35, reach: 0.65 }; placeRig(new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(0, 0, -1)); applyCalibration(); }

function startCalibration() {
  state = 'calib'; clearTimers(); stopVoice(); clearPuzzle();
  station.holo.group.visible = false;
  const h = headPose(v1, v2); placeRig(h, v2); uiAnchor.position.set(0, h.y - 0.05, -1.0);
  let note = spaceArea !== null && spaceArea < 2 ? `Tu espacio de juego mide ${spaceArea.toFixed(1)} m². Se recomiendan al menos 2 m².` : spaceArea === null ? 'Si usas el límite estacionario, deja al menos 1.5 m libres a tu alrededor.' : '';
  calibPanel.setContent({ title: 'Vamos a medir tu espacio', lines: ['Párate en el centro de tu espacio libre.', 'Extiende un brazo al frente, a la altura del hombro, y aprieta el gatillo.'], note, noteColor: '#ffb74d' });
  showPanel(calibPanel); pointer.setTargets([]);
  say(['calib']);
  if (spaceArea !== null && spaceArea < 2) later(() => say(['espacio_peq']), 7000);
}
function doCalibration(idx) {
  if (state !== 'calib' || idx === null || idx === undefined) return;
  const head = headPose(new THREE.Vector3()); const hand = new THREE.Vector3(); gloves[idx].grip.getWorldPosition(hand);
  const d = new THREE.Vector3(hand.x - head.x, 0, hand.z - head.z), reach = d.length();
  if (reach < 0.33) { calibPanel.setContent({ note: 'Extiende un poco más el brazo y vuelve a apretar el gatillo.', noteColor: '#ff8a65' }); say(['calib_mas']); return; }
  cal = { headY: head.y, shoulderY: THREE.MathUtils.clamp(hand.y, 0.7, head.y - 0.05), reach: Math.min(reach, 0.95) };
  placeRig(head, d.normalize()); applyCalibration();
  sfx.ok(); say(['calib_ok']);
  calibPanel.setContent({ note: `¡Listo! Alcance: ${Math.round(cal.reach * 100)} cm.`, noteColor: '#7CFC9A' });
  later(showMenu, 1600);
}
pointer.onTrigger = idx => { if (state === 'calib') doCalibration(idx); };

function showMenu() {
  clearTimers(); clearPuzzle(); state = 'menu';
  station.holo.group.visible = false; station.closeDoor(true);
  refreshMenu(); recalBtn.mesh.visible = mode === 'vr';
  showPanel(menuPanel); say(['elige']);
}

// ---------- Misión ----------
function startMission() {
  clearTimers(); resumeAudio(); savePrefs();
  const id = Data.identity();
  st = { usuario: id.id, token: id.token, mode, level: prefs.level, startLevel: prefs.level, maxLevel: prefs.level, calm: prefs.calm, auto: prefs.auto,
    rooms: prefs.salas === 2 ? [1, 3] : [1, 2, 3, 4], roomIdx: 0, puzzleIdx: 0, global: 0, digits: [null, null, null], rows: [], streak: 0, announce: null,
    session: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), inicio: new Date().toISOString(), t0: performance.now() };
  showPanel(null);
  enterRoom(true);
}
function roomN() { return st.rooms[st.roomIdx]; }
function enterRoom(first = false) {
  clearPuzzle();
  const n = roomN();
  station.setWindows(roomWindows(n));
  if (decor) station.shell.remove(decor.group);
  decor = buildDecor(n); station.shell.add(decor.group);
  station.setSign(`MÓDULO ${n} · ${ROOM_NAMES[n].toUpperCase()}`);
  const last = st.roomIdx === st.rooms.length - 1;
  station.setDoorLabel(last ? 'SALIDA' : 'M' + st.rooms[st.roomIdx + 1]);
  station.closeDoor(true);
  st.digits = [null, null, null]; st.puzzleIdx = 0;
  station.code.set(st.digits, false);
  // pantalla holográfica
  const holo = station.holo;
  holo.group.position.set(0, n === 4 ? cal.headY + 0.62 : cal.headY + 0.3, n === 4 ? -1.75 : -1.55);
  holo.setCeiling(ROOM_H); holo.group.visible = true;
  state = 'intro';
  const intro = first ? ['bienvenida', '_', 'sala' + n] : ['sala' + n];
  drawHolo({ msg: 'Nova: ' + (first ? 'Bienvenido a la estación Cifra. ' : '') + introText(n) });
  const dur = say(intro);
  later(() => startPuzzle(), Math.max(2500, dur * 1000 + 400));
}
const introText = n => ({ 1: 'Toma el tubo correcto de la bandeja y colócalo en el espacio vacío.', 2: 'Toma el cartucho que falta y colócalo en su lugar.', 3: 'Prueba la máquina con los botones y descubre su regla. Después gira las ruedas.', 4: 'Observa cómo crecen las constelaciones y gira las ruedas con tu respuesta.' })[n];

// ---------- Retos ----------
let grabs = [], puzzleButtons = [], statics = [];
function clearPuzzle() {
  if (cp && cp.root) station.shell.remove(cp.root);
  gloves.forEach(G => { if (G.held) { G.held = null; } G.near = null; });
  grabs = []; puzzleButtons = []; statics = []; cp = null;
  pointer.setTargets([]);
}
function startPuzzle() {
  clearPuzzle();
  const n = roomN(), p = genForRoom(n, st.level, st.prevP && st.prevRoom === n ? st.prevP : null);
  st.prevP = p; st.prevRoom = n;
  cp = { p, room: n, t0: performance.now(), firstAct: null, attempts: 0, answers: [], errs: [], hints: 0, tests: 0, table: [p.example ? p.example : null].filter(Boolean), tableNew: -1, solved: false, byNova: false, form: '' };
  const root = new THREE.Group(); station.shell.add(root); cp.root = root;
  const api = {
    sfx, onAnswer: (v, form, obj) => answer(v, form, obj), onTest: (x, y) => machineTest(x, y), onInteract: markAct,
    addGrab: g => { grabs.push(g); g.onClick = () => laserPlace(g); }, addStatic: o => statics.push(o),
  };
  if (n === 1 || n === 2) {
    cp.pres = presentSeq(p, n, L, api); root.add(cp.pres.group);
  } else {
    if (n === 3) { cp.pres = presentMachine(p, L, api); root.add(cp.pres.group); puzzleButtons.push(...cp.pres.buttons); }
    else { cp.pres = presentFigure(p, cal, api); root.add(cp.pres.group); }
    const zAns = -(L.near + (L.far - L.near) * 0.5);
    const xAns = n === 3 ? 0.36 : 0.1;
    if (p.answerNum !== null) {
      const wheels = st.level <= 3 ? Math.max(2, String(p.answerNum).length) : 3;
      cp.dial = new DialLock(wheels, api); cp.dial.group.position.set(xAns, L.top + 0.17, zAns); root.add(cp.dial.group); puzzleButtons.push(...cp.dial.buttons);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0x252c35, metalness: 0.6, roughness: 0.4 })); stand.position.set(xAns, L.top + 0.05, zAns + 0.03); root.add(stand);
    } else {
      const ch = makeChoiceButtons(p.options, api); ch.group.position.set(xAns, L.top + 0.06, zAns + 0.05); root.add(ch.group); puzzleButtons.push(...ch.buttons); cp.chips = ch.buttons;
    }
  }
  // Botón de ayuda
  const help = new Button({ w: 0.15, h: 0.08, label: '? AYUDA', color: '#5d4037', accent: '#5d4037', onClick: () => { markAct(); giveHint(false); } });
  const hx = n === 3 ? 0.62 : -0.44; help.mesh.position.set(hx, L.top + 0.035, -(L.near + 0.11)); help.mesh.rotation.x = -1.0;
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.1), new THREE.MeshStandardMaterial({ color: 0x252c35, metalness: 0.6, roughness: 0.4 })); hb.position.set(hx, L.top + 0.01, -(L.near + 0.11)); root.add(hb); root.add(help.mesh); puzzleButtons.push(help); cp.help = help;
  pointer.setTargets([...puzzleButtons, ...grabs]);
  state = 'puzzle';
  drawHolo();
  const pre = st.announce ? [st.announce, '_'] : []; st.announce = null;
  say([...pre, ...p.voz]);
}
function markAct() { if (cp && cp.firstAct === null) cp.firstAct = performance.now(); }

function holoBig() {
  const p = cp.p;
  if (p.kind === 'seq') return p.isColor ? 'Patrón de colores' : p.text.replace('?', '__');
  if (p.kind === 'machine') return 'Máquina de funciones';
  return 'Constelaciones que crecen';
}
function drawHolo(extra = {}) {
  const n = st ? roomN() : 1;
  const s = { title: `Módulo ${n} · ${ROOM_NAMES[n]}`, right: cp ? `Reto ${st.puzzleIdx + 1}/3   ·   Nivel ${st.level}` : `Nivel ${st.level}`, digits: st.digits,
    time: st.calm ? null : missionTime(), ...extra };
  if (cp && !extra.msgOnly) {
    s.big = s.big ?? holoBig(); s.question = s.question ?? cp.p.question; s.hintLevel = cp.hints;
    if (cp.p.kind === 'machine') { s.table = cp.table; s.tableNew = cp.tableNew; }
    if (cp.showDiffs) s.diffs = cp.showDiffs;
  }
  station.holo.draw(s);
}
function missionTime() { const sec = Math.floor((performance.now() - st.t0) / 1000); return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }

function machineTest(x, y) {
  markAct(); cp.tests++;
  cp.table.push([x, y]); cp.tableNew = cp.table.length - 1;
  drawHolo({ msg: `Entró ${x} y salió ${y}.`, msgColor: '#b2ebf2' });
}

// ---------- Pistas (mediación) ----------
function giveHint(auto) {
  if (!cp || cp.solved || cp.hints >= 3) return;
  cp.hints++;
  const p = cp.p, h = cp.hints;
  let msg = '', voz = [];
  if (h === 1) { msg = 'Pista 1: ' + p.hints[0]; voz = pistasMap[p.hints[0]] ? [pistasMap[p.hints[0]]] : []; }
  if (h === 2) { cp.showDiffs = diffsView(p); msg = 'Pista 2: ' + diffsText(p); voz = ['pista2']; }
  if (h === 3) { msg = 'Pista 3: ' + p.hints[2]; voz = p.hint3Voz || ['pista3_lee']; }
  sfx.click(); drawHolo({ msg, msgColor: '#ffe082' }); say(voz);
}
function diffsView(p) {
  const H2 = p.hints[1] || {};
  if (p.kind === 'seq') {
    const items = p.terms.map((t, i) => (i === p.gap ? '?' : dispTerm(t)));
    if (p.isColor) return { items, arrows: [] };
    if (p.nth) return { items: [...p.terms.slice(0, 4).map(dispTerm), '…'], arrows: p.terms.slice(1, 4).map((t, i) => '+' + fmt(t - p.terms[i])) };
    const arrows = p.terms.map((t, i) => {
      if (i === p.terms.length - 1 || i === p.gap || i + 1 === p.gap) return '';
      const a = p.terms[i], b = p.terms[i + 1];
      if (typeof a !== 'number') { const [na] = a.split('/').map(Number), [nb, d] = b.split('/').map(Number); return `+${nb - na}/${d}`; }
      if (H2.ratios) return '×' + fmt(b / a);
      const dd = b - a; return (dd >= 0 ? '+' : '−') + fmt(Math.abs(Math.round(dd * 1000) / 1000));
    }).slice(0, p.terms.length - 1);
    return { items, arrows };
  }
  if (p.kind === 'figure') { const v = H2.figDiffs; return { items: [...v.map(String), '?'], arrows: v.slice(1).map((x, i) => '+' + (x - v[i])) }; }
  return null;
}
function diffsText(p) {
  const H2 = p.hints[1] || {};
  if (p.kind === 'machine') return 'Ordena lo que probaste: cuando lo que entra aumenta 1, ¿cuánto aumenta lo que sale?';
  if (p.isColor) return `El grupo que se repite tiene ${H2.groups} colores.`;
  if (H2.second) return 'Mira cómo cambian las flechas: las diferencias también siguen un patrón.';
  if (H2.pairs) return 'Suma cada par de números vecinos y compara con el siguiente.';
  return 'Las flechas muestran cómo cambia cada término.';
}

// ---------- Respuestas ----------
function answer(value, form, obj) {
  if (!cp || cp.solved || state !== 'puzzle') return;
  markAct();
  const p = cp.p, v = typeof value === 'number' ? fmt(value) : value;
  cp.attempts++; cp.answers.push(dispTerm(v)); cp.form = form;
  if (v === p.answer) return solve(false, obj);
  const err = classify(p, v); cp.errs.push(err);
  sfx.bad(); if (cp.dial) cp.dial.setGlow(0xff5252);
  if (obj) { obj.flash(0xff1744); later(() => returnHome(obj), 550); }
  const msg = cp.attempts >= 3 && cp.hints < 3 ? 'Todavía no. Te doy una pista.' : pick(['Todavía no. Observa otra vez el patrón.', 'Casi. Inténtalo de nuevo.']);
  drawHolo({ msg, msgColor: '#ff8a80' });
  say([msg.startsWith('Casi') ? 'no2' : 'no1']);
  if (cp.attempts >= 5) { later(() => solve(true), 1800); return; }
  if (cp.attempts >= 3 && cp.hints < cp.attempts - 2) later(() => giveHint(true), 1700);
  later(() => { if (cp && cp.dial && !cp.solved) cp.dial.setGlow(0x2ee6ff); }, 900);
}
function solve(byNova, obj) {
  cp.solved = true; cp.byNova = byNova;
  const p = cp.p;
  pointer.setTargets([]);
  if (byNova) {
    const correct = grabs.find(g => g.option && g.option.ok);
    if (correct && cp.pres.gapSlot) { correct.state = 'placed'; correct.flyTo(cp.pres.gapSlot, new THREE.Vector3(), 0.5, 0.08); }
    say(['nova_resuelve', ...p.answerVoz]);
    drawHolo({ msg: `Nova te ayuda: la respuesta era ${dispTerm(p.answer)}.`, msgColor: '#ffe082' });
  } else {
    const w = pick(OK_V); say([w]); gloves.forEach(G => pulse(G, 0.8, 120));
    drawHolo({ msg: OK_T[w] + `  La respuesta es ${dispTerm(p.answer)}.`, msgColor: '#69f0ae' });
  }
  sfx.unlock();
  if (obj) obj.flash(0x00e676);
  if (cp.pres.gapSlot && cp.pres.gapSlot.userData.ring) { cp.pres.gapSlot.userData.ring.visible = false; cp.pres.gapSlot.userData.q.visible = false; }
  if (cp.dial) { cp.dial.setGlow(0x00e676); }
  grabs.forEach(g => (g.enabled = false));
  // dígito del código
  const digit = [...String(p.answer)].filter(ch => /\d/.test(ch)).reduce((a, b) => a + +b, 0) % 10;
  st.digits[st.puzzleIdx] = byNova ? digit : digit;
  station.code.set(st.digits, false);
  record();
  adapt();
  later(() => drawHolo({ msg: byNova ? 'Sigamos.' : '¡Dígito obtenido!', msgColor: '#69f0ae' }), 1600);
  later(nextStep, 2900);
}
function record() {
  const p = cp.p, now = performance.now();
  const row = { usuario: st.usuario, sesion: st.session, fecha_hora: new Date().toLocaleString('sv-SE'), modo: st.mode, modo_calma: st.calm ? 1 : 0, ajuste_auto: st.auto ? 1 : 0,
    sala: `${cp.room}-${ROOM_NAMES[cp.room]}`, reto: st.global + 1, nivel: st.level, tipo_patron: p.tipo, enunciado: p.text, respuesta_correcta: dispTerm(p.answer),
    respuestas_dadas: cp.answers.join(' | '), intentos: cp.attempts, acierto_primer_intento: !cp.byNova && cp.attempts === 1 ? 1 : 0, resuelto: 1, resuelto_por_nova: cp.byNova ? 1 : 0,
    tipo_error_primero: cp.errs[0] || '', errores: cp.errs.join(' | '), pistas: cp.hints, pruebas_maquina: cp.tests,
    tiempo_exploracion_ms: Math.round((cp.firstAct ?? now) - cp.t0), tiempo_total_ms: Math.round(now - cp.t0), forma_respuesta: cp.form || (cp.byNova ? 'nova' : '') };
  st.rows.push(row); Data.saveRound(row);
}
function adapt() {
  if (!st.auto) return;
  const clean = !cp.byNova && cp.attempts === 1 && cp.hints === 0;
  const struggled = cp.byNova || cp.hints >= 3 || cp.attempts >= 3;
  if (clean) st.streak++; else st.streak = 0;
  if (st.streak >= 2 && st.level < 10) { st.level++; st.maxLevel = Math.max(st.maxLevel, st.level); st.streak = 0; st.announce = 'sube'; sfx.levelUp(); }
  else if (struggled && st.level > 1) { st.level--; st.streak = 0; st.announce = 'baja'; }
}
function nextStep() {
  st.global++; st.puzzleIdx++;
  if (st.puzzleIdx < CONFIG.RETOS_POR_SALA) return startPuzzle();
  // sala completa: se abre la puerta
  state = 'door'; clearPuzzle();
  station.code.set(st.digits, true); station.openDoor(); sfx.door();
  drawHolo({ msgOnly: true, big: '¡Código completo!', msg: 'La puerta se abre.', msgColor: '#69f0ae' });
  say(['puerta']);
  later(() => { station.fadeTo(1); sfx.whoosh(); }, 3000);
  later(() => {
    st.roomIdx++;
    if (st.roomIdx >= st.rooms.length) { finishMission(); station.fadeTo(0); return; }
    enterRoom(false); station.fadeTo(0);
  }, 3900);
}

// ---------- Agarrar y colocar ----------
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function nearestGrab(G) {
  if (!G.model || state !== 'puzzle' || !cp || cp.solved) return null;
  G.model.userData.grab.getWorldPosition(tmp);
  let best = null, bd = 0.11;
  for (const g of grabs) { if (!g.enabled || g.state !== 'tray') continue; g.proxy.getWorldPosition(tmp2); const d = tmp.distanceTo(tmp2); if (d < bd) { bd = d; best = g; } }
  return best;
}
function grabStart(G) {
  if (!renderer.xr.isPresenting || G.held) return;
  const g = G.near || nearestGrab(G); if (!g) return;
  markAct(); g.anim = null; g.state = 'held'; G.held = g; G.grip.attach(g.group); sfx.grab(); pulse(G, 0.4, 40); g.set({ hover: false });
}
function grabEnd(G) {
  const g = G.held; if (!g) return; G.held = null;
  if (!cp || cp.solved || !cp.pres.gapSlot) { returnHome(g); return; }
  g.group.getWorldPosition(tmp); cp.pres.gapSlot.getWorldPosition(tmp2);
  if (tmp.distanceTo(tmp2) < 0.17) placeInGap(g); else returnHome(g);
}
function laserPlace(g) { if (!cp || cp.solved || g.state !== 'tray') return; markAct(); placeInGap(g); }
function placeInGap(g) {
  g.state = 'placing'; sfx.place();
  g.flyTo(cp.pres.gapSlot, new THREE.Vector3(), 0.32, 0.05, () => { g.state = 'placed'; answer(g.value, renderer.xr.isPresenting ? 'agarrar' : 'rayo', g); });
}
function returnHome(g) { if (!g.homeParent) return; g.state = 'returning'; g.flyTo(g.homeParent, new THREE.Vector3(), 0.45, 0.07, () => { g.state = 'tray'; }); }

// ---------- Fin de misión ----------
const ERR_TXT = { calculo: 'cálculo de la diferencia', salto_doble: 'saltarse un término', direccion_invertida: 'dirección del patrón', repite_termino: 'repetir el último término', cuenta_de_uno: 'contar de uno en uno',
  aditivo_por_multiplicativo: 'confundir sumar con multiplicar', factor_equivocado: 'el factor de multiplicación', regla_alternada: 'reglas que se turnan', promedio_reglas: 'mezclar dos reglas',
  error_signo: 'el signo', valor_posicional: 'valor posicional', decimal_posicion: 'posición decimal', redondeo: 'redondear', cambia_denominador: 'cambiar el denominador',
  diferencia_constante: 'suponer que siempre se suma lo mismo', solo_primera_diferencia: 'mirar solo la primera diferencia', duplica: 'duplicar en vez de sumar', regla_incorrecta: 'la regla general',
  regla_incompleta: 'reglas de dos pasos', desfase_n: 'contar la posición del término', olvida_inicio: 'el primer término', siguiente_termino: 'buscar un término lejano', regla_aditiva: 'suponer una suma simple',
  regla_proporcional: 'suponer una multiplicación simple', desfase: 'el valor de entrada', conteo: 'contar estrellas', figura_siguiente: 'qué figura se pregunta', patron_color: 'el grupo que se repite',
  color_nuevo: 'los colores del patrón', repite_ultimo: 'repetir el último color', otro: 'otros errores' };
let lastSummary = null;
function sessionPayload() {
  const rows = st.rows, first = rows.filter(r => r.acierto_primer_intento).length;
  return { juego: CONFIG.JUEGO, version: CONFIG.VERSION, usuario: st.usuario, token: st.token, sesion_id: st.session, inicio: st.inicio, fin: new Date().toISOString(),
    dispositivo: st.mode === 'vr' ? 'quest' : 'pantalla', nivel_inicial: st.startLevel, nivel_final: st.level, nivel_maximo: st.maxLevel, modo_calma: st.calm, ajuste_auto: st.auto,
    salas: st.rooms, retos_resueltos: rows.length, primer_intento: first, pistas_total: rows.reduce((a, r) => a + r.pistas, 0), resueltos_por_nova: rows.filter(r => r.resuelto_por_nova).length,
    tiempo_mision_s: Math.round((performance.now() - st.t0) / 1000),
    calibracion: cal ? { alcance_m: +cal.reach.toFixed(2), altura_hombro_m: +cal.shoulderY.toFixed(2), espacio_m2: spaceArea === null ? null : +spaceArea.toFixed(2) } : null,
    retos: rows.map(({ usuario, sesion, ...r }) => r) };
}
function finishMission(early = false) {
  clearTimers(); clearPuzzle(); state = 'results';
  station.holo.group.visible = false;
  const pl = sessionPayload(); lastSummary = pl; Data.finishSession(pl).then(updateLanding);
  const errs = {}; st.rows.forEach(r => r.errores && r.errores.split(' | ').forEach(e => (errs[e] = (errs[e] || 0) + 1)));
  const top = Object.entries(errs).sort((a, b) => b[1] - a[1])[0];
  const lines = [
    `Retos resueltos: ${pl.retos_resueltos}   ·   al primer intento: ${pl.primer_intento}`,
    `Pistas usadas: ${pl.pistas_total}   ·   tiempo de misión: ${Math.floor(pl.tiempo_mision_s / 60)} min ${pl.tiempo_mision_s % 60} s`,
    `Nivel: ${pl.nivel_inicial} → ${pl.nivel_final}   (máximo ${pl.nivel_maximo})`,
  ];
  if (top) lines.push(`A practicar: ${ERR_TXT[top[0]] || top[0]}`);
  resultsPanel.setContent({ title: early ? 'Misión terminada' : '¡Escapaste de la estación!', lines, note: '', titleY: 0.09, lineSize: 0.04 });
  uiAnchor.position.set(0, cal.headY - 0.05, -1.05);
  showPanel(resultsPanel);
  sfx.levelUp(); if (!early) say(['fin']);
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
  mode = 'vr'; $('landing').style.display = 'none'; spaceArea = null;
  try { const bf = await session.requestReferenceSpace('bounded-floor'); const pts = bf.boundsGeometry || []; if (pts.length >= 3) { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.z - q.x * p.z; } spaceArea = Math.abs(a) / 2; } } catch (e) { spaceArea = null; }
  setTimeout(startCalibration, 700);
}
function enterFlat() { resumeAudio(); mode = 'pantalla'; $('landing').style.display = 'none'; $('hud').style.display = 'flex'; defaultCalibration(); showMenu(); }
function abortIfPlaying() { if (st && ['intro', 'puzzle', 'door'].includes(state) && st.rows.length) { const pl = sessionPayload(); lastSummary = pl; Data.finishSession(pl); } }
function exitGame() { if (renderer.xr.isPresenting) { renderer.xr.getSession().end(); return; } abortIfPlaying(); backToLanding(); }
function onSessionEnd() { abortIfPlaying(); backToLanding(); }
function backToLanding() {
  clearTimers(); stopVoice(); clearPuzzle(); state = 'landing'; mode = null; st = null;
  showPanel(null); station.holo.group.visible = false; station.fadeTo(0);
  $('hud').style.display = 'none'; $('landing').style.display = 'flex'; updateLanding();
}
function updateLanding() {
  const id = Data.identity();
  $('who').textContent = id.origen === 'sitio' ? `Astronauta: ${id.id} (conectado desde el sitio)` : `Astronauta: ${id.id}`;
  $('changeId').style.display = id.origen === 'sitio' ? 'none' : 'inline';
  const pend = Data.pendingCount();
  $('store').textContent = CONFIG.API_URL ? (pend ? `${pend} misión(es) pendientes de enviar; se reintentará automáticamente.` : 'Los resultados se envían al servidor.') : 'Los resultados se guardan en este dispositivo (puedes descargarlos en CSV).';
  if (lastSummary) { const s = lastSummary; $('last').style.display = 'block'; $('lastTxt').textContent = `Última misión: ${s.retos_resueltos} retos · ${s.primer_intento} al primer intento · nivel ${s.nivel_inicial} → ${s.nivel_final}`; }
}
$('btnVR').onclick = enterVR; $('btnFlat').onclick = enterFlat; $('btnQuit').onclick = exitGame;
$('changeId').onclick = e => { e.preventDefault(); const v = prompt('ID del jugador (por ejemplo A01):', Data.identity().id); if (v !== null) { Data.setManualId(v); updateLanding(); } };
$('btnCSV').onclick = () => { const rows = Data.allRows(); if (!rows.length) { $('msg').textContent = 'Aún no hay datos guardados.'; return; } Data.downloadCSV(`escape_cifra_${new Date().toLocaleString('sv-SE').replace(/[: ]/g, '-')}.csv`, rows); };
(function checkXR() {
  const msg = $('msg');
  if (!window.isSecureContext) { msg.textContent = 'Para entrar a la realidad virtual la página debe abrirse desde una dirección https.'; return; }
  if (!navigator.xr) { msg.textContent = 'Este navegador no tiene realidad virtual: usa "Probar en esta pantalla" o ábrelo en los Quest.'; return; }
  navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (!ok) msg.textContent = 'Este equipo no tiene realidad virtual: usa "Probar en esta pantalla" o ábrelo en los Quest.'; }).catch(() => {});
})();
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- Bucle ----------
const clock = new THREE.Clock(); let elapsed = 0, lastHolo = 0;
const tipPos = new THREE.Vector3(), loc = new THREE.Vector3(), headV = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), now = performance.now(); elapsed += dt;
  const xr = renderer.xr.isPresenting;
  station.update(dt, headPose(headV));
  if (decor) decor.update(dt, elapsed);
  if (cp && cp.pres && cp.pres.update) cp.pres.update(dt, elapsed);
  if (cp && cp.dial) cp.dial.update(dt);
  grabs.forEach(g => g.update(dt)); statics.forEach(o => o.update(dt));
  pointer.update();
  for (const G of gloves) {
    if (G.model) G.model.visible = xr;
    if (!xr) continue;
    // cercanía a objetos para agarrar
    const n = G.held ? null : nearestGrab(G);
    if (n !== G.near) { if (G.near) G.near.set({ hover: false }); if (n) { n.set({ hover: true }); pulse(G, 0.15, 15); } G.near = n; }
    // botones que se presionan con el dedo
    if (state === 'puzzle' && G.model && G.model.userData.tip && !G.held) {
      G.model.userData.tip.getWorldPosition(tipPos);
      for (const b of puzzleButtons) {
        if (!b.enabled || !b.mesh.parent) continue;
        loc.copy(tipPos); b.mesh.worldToLocal(loc);
        const inside = Math.abs(loc.x) < b.w / 2 + 0.006 && Math.abs(loc.y) < b.h / 2 + 0.006;
        const prev = G.touch.get(b);
        const pressed = inside && loc.z < 0.01 && loc.z > -0.05;
        if (pressed && (!prev || !prev.pressed) && (!prev || now - (prev.t || 0) > 350)) { b.onClick && b.onClick(b); pulse(G, 0.6, 35); G.touch.set(b, { pressed: true, t: now }); }
        else if (!pressed) G.touch.set(b, { pressed: false, t: prev ? prev.t : 0 });
      }
    }
    // B / Y termina la misión
    const bb = G.gamepad && G.gamepad.buttons && G.gamepad.buttons[5]; const pr = !!(bb && bb.pressed);
    if (pr && !G.bPrev && ['puzzle', 'intro', 'door'].includes(state) && st) finishMission(true);
    G.bPrev = pr;
  }
  if (st && !st.calm && state === 'puzzle' && now - lastHolo > 1000) { lastHolo = now; const s = station.holo.state; station.holo.draw({ ...s, time: missionTime() }); }
  renderer.render(scene, camera);
});

// ---------- Arranque ----------
loadVoice(); Data.flush().then(updateLanding); updateLanding(); defaultCalibration();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (DEBUG && DEBUG.startsWith('vista')) { camera.position.set(0, 1.6, 0); camera.fov = 92; camera.updateProjectionMatrix(); camera.lookAt(0, 1.45, -1); }
if (DEBUG === 'guantes') { const a = makeSpaceGlove(1), b = makeSpaceGlove(-1); a.position.set(0.16, 1.3, -0.25); b.position.set(-0.16, 1.3, -0.25); a.rotation.set(-0.15, -0.25, -0.5); b.rotation.set(-0.15, 0.25, 0.5); scene.add(a, b); camera.position.set(0, 1.62, 0.2); camera.fov = 75; camera.updateProjectionMatrix(); camera.lookAt(0, 1.3, -0.3); }
window.__ec = { state: () => state, cp: () => cp, st: () => st, prefs, enterFlat, startMission, answer: v => answer(v, 'prueba'), hint: () => giveHint(false), grabs: () => grabs, laserPlace, solve: () => solve(true),
  goRoom: (n, level = 5) => { prefs.level = level; startMission(); st.roomIdx = st.rooms.indexOf(n); clearTimers(); enterRoom(false); clearTimers(); startPuzzle(); }, camera, puzzleButtons: () => puzzleButtons };
