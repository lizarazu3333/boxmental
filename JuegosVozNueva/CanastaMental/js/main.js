import * as THREE from 'three';
import { LEVELS, buildOps, parse, eq, fmt, hint, classify, ERR_TXT, numTokens, opTokens, valTokens } from './math.js';
import { loadVoice, resumeAudio, say, stopVoice, sfx } from './audio.js';
import { buildCourt, makeBallMaterial } from './court.js';
import { HoopTree, COLORS, drawChip } from './tree.js';
import { BALL_R, assist, solve, step } from './physics.js';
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
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(1.15);

const scene = new THREE.Scene();
const player = new THREE.Group(); scene.add(player);              // el alumno: se mueve por la cancha
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.03, 120); camera.rotation.order = 'YXZ'; player.add(camera);
buildCourt(scene);
const tree = new HoopTree(); scene.add(tree);

// Cortina negra para los cambios de lugar (evita mareo)
const curtain = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
curtain.renderOrder = 999; curtain.visible = false; camera.add(curtain);
let fade = null;
function transition(fn) { if (fade && !fade.done) fade.fn(); fade = { t: 0, fn, done: false }; }

// ---------- Registro de encestes (marcadores de la cancha y muñequera) ----------
const REG = canvasTex(768, 960);
const regMat = new THREE.MeshBasicMaterial({ map: REG.tex, toneMapped: false });
const courtBoards = new THREE.Group(); scene.add(courtBoards); courtBoards.visible = false;
for (let k = 0; k < 4; k++) {
  const b = new THREE.Group(), a = Math.PI / 4 + k * Math.PI / 2; b.position.set(Math.cos(a) * 9.6, 2.35, Math.sin(a) * 9.6); b.lookAt(0, 2.35, 0); courtBoards.add(b);
  b.add(new THREE.Mesh(new THREE.PlaneGeometry(2.72, 3.4), regMat));
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.58, 0.12), new THREE.MeshStandardMaterial({ color: 0x20242c, metalness: 0.5, roughness: 0.5 })); back.position.z = -0.07; b.add(back);
}
const wristReg = new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.14), regMat.clone()); wristReg.material.side = THREE.DoubleSide; wristReg.visible = false;

function tallies(c, x, y, n, h, maxW) {
  const u = Math.min(h * 0.24, maxW / (Math.ceil(n / 5) * 5.4)); c.lineWidth = Math.max(2, u * 0.38); c.lineCap = 'round'; c.strokeStyle = '#ffe082';
  for (let k = 0; k < n; k++) { const gx = x + Math.floor(k / 5) * u * 5.4, r = k % 5; c.beginPath(); if (r < 4) { c.moveTo(gx + r * u, y - h / 2); c.lineTo(gx + r * u, y + h / 2); } else { c.moveTo(gx - u * 0.5, y + h * 0.36); c.lineTo(gx + u * 3.5, y - h * 0.36); } c.stroke(); }
}
// Lista: canasta · marcas · número de encestes · puntos ya calculados
function drawRegister(c, x, y, w, h, title) {
  const L = LEVELS[(st ? st.level : prefs.level) - 1], counts = st ? st.counts : Array(8).fill(0);
  c.fillStyle = '#0f1420'; roundRect(c, x, y, w, h, w * 0.04); c.fill();
  const th = h * 0.105, rh = (h - th * 1.12) / 8;
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, title, w * 0.92, Math.round(th * 0.5), 800, 10); c.fillText(title, x + w / 2, y + th * 0.55);
  for (let r = 0; r < 8; r++) {
    const i = 7 - r, cy = y + th + rh * (r + 0.5), n = counts[i];           // la más alta arriba, como en el árbol
    c.fillStyle = r % 2 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.08)'; c.fillRect(x + w * 0.02, cy - rh / 2, w * 0.96, rh);
    if (st && st.op && st.op.i === i && st.op.fase === 'multiplicacion' && state === 'calc') { c.strokeStyle = '#ffd54f'; c.lineWidth = w * 0.008; c.strokeRect(x + w * 0.025, cy - rh / 2 + 3, w * 0.95, rh - 6); }
    c.globalAlpha = n || state !== 'calc' ? 1 : 0.35;
    drawChip(c, x + w * 0.115, cy, rh * 0.41, L.v[i].t, COLORS[i]);
    if (n) tallies(c, x + w * 0.255, cy, n, rh * 0.52, w * 0.36);
    c.fillStyle = n ? '#fff' : '#66708a'; c.font = `800 ${Math.round(rh * 0.5)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillText(String(n), x + w * 0.69, cy + 2);
    const s = st && st.solved[i]; if (s) { c.fillStyle = '#7CFC9A'; c.textAlign = 'right'; fitFont(c, '= ' + s, w * 0.23, Math.round(rh * 0.46), 800, 10); c.fillText('= ' + s, x + w * 0.965, cy + 2); }
    c.globalAlpha = 1;
  }
}
function refreshRegister() {
  const { ctx: c, tex } = REG; c.clearRect(0, 0, 768, 960);
  drawRegister(c, 0, 0, 768, 960, st ? `ENCESTES   ·   Tiro ${Math.min(st.thrown, st.total)} de ${st.total}` : 'ENCESTES'); tex.needsUpdate = true;
}

// ---------- Manos ----------
const hands = [0, 1].map(i => {
  const grip = renderer.xr.getControllerGrip(i), ctrl = renderer.xr.getController(i); player.add(grip, ctrl);
  const H = { i, grip, ctrl, model: null, gamepad: null, side: '', ball: null, hist: [], stick: false, snap: false, bPrev: false };
  const setModel = s => { if (H.model) grip.remove(H.model); H.model = makeHand(s); grip.add(H.model); H.side = s < 0 ? 'izquierda' : 'derecha'; if (s < 0) { grip.add(wristReg); wristReg.position.set(0, 0.06, 0.11); wristReg.rotation.set(-Math.PI / 2 + 0.5, 0, 0); } };
  setModel(i === 0 ? -1 : 1);
  ctrl.addEventListener('connected', e => { H.gamepad = e.data.gamepad || null; setModel(e.data.handedness === 'left' ? -1 : 1); });
  ctrl.addEventListener('disconnected', () => { H.gamepad = null; if (H.ball) dropBall(H); });
  for (const ev of ['selectstart', 'squeezestart']) ctrl.addEventListener(ev, () => { H.held = (H.held || 0) + 1; takeBall(H); });
  for (const ev of ['selectend', 'squeezeend']) ctrl.addEventListener(ev, () => { H.held = Math.max(0, (H.held || 1) - 1); if (!H.held) releaseBall(H); });
  return H;
});
const pulse = (H, f, ms) => { try { H.gamepad.hapticActuators[0].pulse(f, ms); } catch (e) {} };

// ---------- Preferencias ----------
const ls = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const AID = [{ t: 'Mucha', tol: 0.5, k: 1.35 }, { t: 'Normal', tol: 0.28, k: 1.2 }, { t: 'Sin ayuda', tol: 0, k: 1 }];
const MOVE = ['Saltos', 'Deslizar'];
const prefs = { level: +ls('cm_nivel', 1), aid: +ls('cm_ayuda', 0), shots: +ls('cm_tiros', CONFIG.TIROS_DEFECTO), move: +ls('cm_mover', 0) };
const savePrefs = () => { try { localStorage.setItem('cm_nivel', prefs.level); localStorage.setItem('cm_ayuda', prefs.aid); localStorage.setItem('cm_tiros', prefs.shots); localStorage.setItem('cm_mover', prefs.move); } catch (e) {} };

// ---------- Paneles ----------
const pointer = new Pointer(renderer, camera, canvas); pointer.onHoverSound = () => sfx.hover();
const ui = new THREE.Group(); scene.add(ui);
const menuPanel = new Panel(1.5, 1.02), calcPanel = new Panel(1.74, 1.02), resPanel = new Panel(1.4, 0.95); ui.add(menuPanel, calcPanel, resPanel);
const panels = [menuPanel, calcPanel, resPanel];
panels.forEach(p => p.traverse(o => { if (o.material) o.material.toneMapped = false; }));
const btn = (p, o, x, y) => { const b = p.addButton(new Button(o), x, y); b.mesh.material.toneMapped = false; return b; };

const levelBtns = LEVELS.map((L, k) => btn(menuPanel, { w: 0.262, h: 0.17, label: String(k + 1), sub: L.short, onClick: () => { prefs.level = k + 1; sfx.click(); refreshMenu(); } }, -0.556 + (k % 5) * 0.278, k < 5 ? 0.175 : -0.01));
const aidBtn = btn(menuPanel, { w: 0.52, h: 0.1, label: '', onClick: () => { prefs.aid = (prefs.aid + 1) % 3; sfx.click(); refreshMenu(); } }, -0.435, -0.175);
const shotsBtn = btn(menuPanel, { w: 0.3, h: 0.1, label: '', onClick: () => { const o = CONFIG.TIROS_OPCIONES; prefs.shots = o[(o.indexOf(prefs.shots) + 1) % o.length]; sfx.click(); refreshMenu(); } }, 0.0, -0.175);
const moveBtn = btn(menuPanel, { w: 0.5, h: 0.1, label: '', onClick: () => { prefs.move = 1 - prefs.move; sfx.click(); refreshMenu(); } }, 0.43, -0.175);
const measureBtn = btn(menuPanel, { w: 0.4, h: 0.12, label: 'Medir estatura', onClick: () => { measure(); sfx.ok(); refreshMenu('Altura de las canastas ajustada a tu estatura.'); } }, -0.49, -0.39);
btn(menuPanel, { w: 0.5, h: 0.16, label: '¡A JUGAR!', big: true, color: '#ef6c00', onClick: () => { sfx.click(); startRound(); } }, 0, -0.39);
btn(menuPanel, { w: 0.4, h: 0.12, label: 'Salir', onClick: () => exitGame() }, 0.49, -0.39);
function refreshMenu(msg) {
  const L = LEVELS[prefs.level - 1];
  levelBtns.forEach((b, k) => b.set({ selected: prefs.level === k + 1 }));
  aidBtn.set({ label: 'Ayuda de tiro: ' + AID[prefs.aid].t }); shotsBtn.set({ label: 'Tiros: ' + prefs.shots }); moveBtn.set({ label: 'Moverse: ' + MOVE[prefs.move] });
  measureBtn.mesh.visible = moveBtn.mesh.visible = mode === 'vr';
  menuPanel.setContent({ title: 'Elige tu nivel', lines: [], note: msg || `Nivel ${prefs.level}: ${L.name} (${L.etapa}) — Canastas: ${L.v.map(v => v.t).join(',  ')}`, noteColor: '#ffd54f', titleY: 0.07 });
  tree.setValues(L.v); savePrefs();
}

// Teclado numérico de la fase de cálculo
const KX = 0.365, KD = 0.158, KY = 0.13;
const key = (label, x, y, fn, o = {}) => btn(calcPanel, { w: 0.148, h: 0.118, label, onClick: () => { sfx.click(); fn(); }, ...o }, x, y);
['7', '8', '9', '4', '5', '6', '1', '2', '3'].forEach((d, k) => key(d, KX + (k % 3) * KD, KY - Math.floor(k / 3) * 0.128, () => type(d)));
const signKey = key('−', KX, KY - 0.384, () => type('−')); key('0', KX + KD, KY - 0.384, () => type('0')); const sepKey = key('.', KX + 2 * KD, KY - 0.384, () => type(sepKey.label));
key('⌫', KX, KY - 0.52, () => type('<'), { color: '#5d4037' });
key('OK', KX + 1.5 * KD, KY - 0.52, () => answer(), { w: 0.306, color: '#2e7d32' });
const hintBtn = btn(calcPanel, { w: 0.306, h: 0.1, label: 'Dame una pista', color: '#1565c0', onClick: () => { sfx.click(); giveHint(true); } }, KX + 0.5 * KD, KY + 0.135);
const repeatBtn = btn(calcPanel, { w: 0.148, h: 0.1, label: 'Repetir', onClick: () => st && st.op && say(opTokens(st.op)) }, KX + 2 * KD, KY + 0.135);

const againBtn = btn(resPanel, { w: 0.38, h: 0.14, label: 'Otra ronda', color: '#ef6c00', onClick: () => { sfx.click(); startRound(); } }, -0.44, -0.36);
const nextBtn = btn(resPanel, { w: 0.44, h: 0.14, label: '', color: '#2e7d32', onClick: () => { sfx.click(); prefs.level = nextBtn.level; refreshMenu(); startRound(); } }, 0, -0.36);
btn(resPanel, { w: 0.38, h: 0.14, label: 'Menú', onClick: () => { sfx.click(); showMenu(); } }, 0.44, -0.36);

function showPanel(p) { panels.forEach(x => { x.visible = x === p; }); pointer.setTargets(p ? p.buttons : []); fitView(); }

// ---------- Estado ----------
let mode = null, state = 'landing';       // landing | menu | play | wait | calc | results
let st = null, headY = 1.6, timers = [], lastSummary = null;
const PRAISE = { ok1: '¡Correcto!', ok2: '¡Muy bien!', ok3: '¡Excelente!', ok4: '¡Eso es!', ok6: '¡Vas muy bien!', ok7: '¡Así se hace!', ok8: '¡Lo lograste!', ok9: '¡Bien pensado!', ok13: '¡Muy bien pensado!' };
let lastPraise = '';
const praise = () => { const o = Object.keys(PRAISE).filter(k => k !== lastPraise); return (lastPraise = o[Math.floor(Math.random() * o.length)]); };
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

// ---------- Posición del alumno ----------
const STATION = { x: 0, z: 6.0 };
const flat = { a: Math.PI / 2, r: 4.2 };
function headLocal() { return renderer.xr.isPresenting ? { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y } : { x: 0, y: 1.6, z: 0, yaw: 0 }; }
function placePlayer(x, z, yaw) {
  const h = headLocal(), ry = yaw - h.yaw, c = Math.cos(ry), s = Math.sin(ry);
  player.rotation.y = ry; player.position.set(x - (h.x * c + h.z * s), 0, z - (-h.x * s + h.z * c)); player.updateMatrixWorld(true);
}
function headWorld() { const h = headLocal(); return V(h.x, h.y, h.z).applyMatrix4(player.matrixWorld); }
function measure() { headY = mode === 'vr' ? THREE.MathUtils.clamp(headLocal().y, 0.9, 2.05) : 1.6; tree.fit(headY); }
function toStation() {
  placePlayer(STATION.x, STATION.z, 0); const eye = mode === 'vr' ? headLocal().y : 1.6;
  ui.position.set(0, eye - 0.06, STATION.z - 1.32);
  if (mode === 'pantalla') { camera.position.set(0, 1.6, 0); camera.rotation.set(-0.045, 0, 0); }
}
function flatCam() {
  camera.position.set(0, 1.6, 0); const x = Math.cos(flat.a) * flat.r, z = Math.sin(flat.a) * flat.r;
  player.position.set(x, 0, z); player.rotation.y = Math.atan2(x, z); camera.rotation.set(Math.atan2(1.05, flat.r), 0, 0); player.updateMatrixWorld(true);
}
function fitView() {
  if (renderer.xr.isPresenting) return;
  const asp = innerWidth / innerHeight; camera.aspect = asp; const p = panels.find(q => q.visible);
  const need = p ? Math.max(p.h / 2 + 0.04, (p.w / 2 + 0.04) / asp) / 1.32 : Math.max(0.72, 0.62 / asp);
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(need)); camera.updateProjectionMatrix();
}
const _c = V();
function clampPlayer() {                    // no atravesar el poste ni salir de la cancha con la palanca
  const h = headWorld(), r = Math.hypot(h.x, h.z); _c.set(0, 0, 0);
  if (r < 0.7) { const k = r > 0.01 ? (0.7 - r) / r : 0; _c.x = h.x * k; _c.z = h.z * k; }
  for (const a of ['x', 'z']) if (Math.abs(h[a]) > 8.8) _c[a] = Math.sign(h[a]) * 8.8 - h[a];
  player.position.add(_c); player.updateMatrixWorld(true);
}
function snapTurn(da) { const h = headWorld(), l = headLocal(); placePlayer(h.x, h.z, l.yaw + player.rotation.y + da); }
function locomotion(H, dt) {
  const ax = H.gamepad && H.gamepad.axes; if (!ax || ax.length < 4) return;
  const x = ax[2], y = ax[3];
  if (H.side === 'derecha') { if (Math.abs(x) > 0.7 && !H.snap) { H.snap = true; snapTurn(-Math.sign(x) * Math.PI / 6); } else if (Math.abs(x) < 0.3) H.snap = false; return; }
  const m = Math.hypot(x, y); if (m < 0.2) { H.stick = false; return; }
  const yaw = headLocal().yaw + player.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), dx = x * c + y * s, dz = -x * s + y * c;
  if (prefs.move === 1) { const k = 2.0 * dt; player.position.x += dx * k; player.position.z += dz * k; clampPlayer(); }
  else if (m > 0.7 && !H.stick) { H.stick = true; player.position.x += dx / m * 0.9; player.position.z += dz / m * 0.9; clampPlayer(); sfx.step(); }
}

// ---------- Balones ----------
const ballGeo = new THREE.SphereGeometry(BALL_R, 40, 28), ballMat = makeBallMaterial(); let balls = [];
const newBallMesh = () => { const m = new THREE.Mesh(ballGeo, ballMat); m.castShadow = true; m.rotation.set(0.5, 0.3, 0.2); return m; };
const inFlight = () => balls.filter(b => !b.resolved).length;
const available = () => st && state === 'play' && st.thrown + hands.filter(h => h.ball).length < st.total;
function takeBall(H) { if (H.ball || !available()) return; introMesh.visible = false; H.ball = newBallMesh(); H.ball.position.set(H.side === 'izquierda' ? 0.135 : -0.135, 0, -0.07); H.grip.add(H.ball); H.hist = []; sfx.grab(); pulse(H, 0.4, 40); }
function dropBall(H) { if (H.ball) H.grip.remove(H.ball); H.ball = null; }
const _w = V(), _q = new THREE.Quaternion();
function track(H, now) {                    // historial en el espacio del alumno: moverse con la palanca no cuenta como lanzar
  H.ball.getWorldPosition(_w); player.worldToLocal(_w); H.hist.push({ t: now, p: _w.clone() }); while (H.hist.length > 14) H.hist.shift();
}
function releaseBall(H) {
  if (!H.ball) return;
  const p = H.ball.getWorldPosition(V()), h = H.hist, now = performance.now(); let best = V();
  for (let k = 1; k < h.length; k++) { if (now - h[k].t > 160) continue; let j = k - 1; while (j > 0 && h[k].t - h[j].t < 32) j--; const d = (h[k].t - h[j].t) / 1000; if (d < 0.02) continue; const v = h[k].p.clone().sub(h[j].p).divideScalar(d); if (v.lengthSq() > best.lengthSq()) best = v; }
  dropBall(H); if (state !== 'play') return;
  best.applyAxisAngle(V(0, 1, 0), player.rotation.y);
  const real = best.length() > 1.1, A = AID[prefs.aid]; if (real) best.multiplyScalar(A.k);
  const gaze = V(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(_q));
  launch(p, best, real ? A.tol : 0, gaze, real, H.side); pulse(H, 0.3, 30);
}
function launch(p, v, tol, gaze, counts, hand) {
  const a = assist(p, v, tree.hoops, tol, gaze, headWorld()); if (a) v = a.v;
  const mesh = newBallMesh(); mesh.position.copy(p); scene.add(mesh);
  const h = headWorld(), b = { mesh, p: { x: p.x, y: p.y, z: p.z }, v: { x: v.x, y: v.y, z: v.z }, target: a ? a.i : null, scored: false, counts, resolved: !counts, age: 0, hand, dist: Math.hypot(h.x, h.z) };
  b.spin = V(-v.z, 0, v.x).normalize(); balls.push(b); sfx.throw_();
  if (counts) { st.thrown++; b.n = st.thrown; refreshRegister(); drawHud(); }
  return b;
}
function resolveShot(b) {
  if (b.resolved) return; b.resolved = true;
  const i = b.scored ? b.hoop : -1, L = LEVELS[st.level - 1], now = performance.now();
  record({ fase: 'tiro', numero: b.n, canasta: i >= 0 ? L.v[i].t : '', distancia_m: +b.dist.toFixed(1), encesto: i >= 0 ? 1 : 0, tiempo_ms: Math.round(now - st.t0) });
  if (i >= 0) { st.counts[i]++; tree.hit(i); sfx.swish(); sfx.cheer(i >= 6); hands.forEach(H => pulse(H, 0.6, 80)); popText(tree.hoops[i], L.v[i].t); say(['canasta_' + L.v[i].t]); }
  refreshRegister(); drawHud();
  if (st.thrown >= st.total && !inFlight()) { state = 'wait'; later(startCalc, 2600); }
}
function updateBalls(dt) {
  for (const b of balls) {
    b.age += dt;
    for (const e of step(b, dt, tree.hoops, tree.top)) {
      if (e.tipo === 'enceste') { if (b.counts && !b.resolved) resolveShot(b); else { tree.hit(e.i); sfx.swish(); } }
      else if (e.tipo === 'piso') { if (e.f > 0.12) sfx.bounce(e.f); if (!b.resolved) resolveShot(b); }
      else if (e.f > 0.1) sfx.rim(e.f);
    }
    if (!b.resolved && b.age > 6) resolveShot(b);
    b.mesh.position.set(b.p.x, b.p.y, b.p.z); const s = Math.hypot(b.v.x, b.v.z); if (s > 0.05) b.mesh.rotateOnWorldAxis(b.spin, -s * dt * 2.2);
    if (b.age > 7) scene.remove(b.mesh);
  }
  balls = balls.filter(b => b.age <= 7 || !b.resolved);
}
const clearBalls = () => { balls.forEach(b => scene.remove(b.mesh)); balls = []; hands.forEach(dropBall); };

// Letrero flotante al encestar
const pops = [];
function popText(h, t) {
  const T = canvasTex(512, 160, c => { c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, `¡Canasta de ${t}!`, 480, 84, 900); c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = '#10131c'; c.strokeText(`¡Canasta de ${t}!`, 256, 80); c.fillStyle = '#ffeb3b'; c.fillText(`¡Canasta de ${t}!`, 256, 80); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.tex, transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 20; s.scale.set(1.5, 0.47, 1); s.position.set(h.x, h.y + 0.75, h.z); scene.add(s); pops.push({ s, t: 0 });
}
function updatePops(dt) { for (let k = pops.length - 1; k >= 0; k--) { const p = pops[k]; p.t += dt; p.s.position.y += dt * 0.3; p.s.material.opacity = Math.min(1, (1.7 - p.t) * 2); if (p.t > 1.7) { scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); pops.splice(k, 1); } } }

// ---------- Aviso al empezar (frente al árbol) ----------
const INTRO = canvasTex(1024, 300), introMesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: INTRO.tex, transparent: true, depthTest: false, toneMapped: false })); introMesh.scale.set(2.6, 0.76, 1); introMesh.renderOrder = 19; introMesh.visible = false; scene.add(introMesh);
function showIntro(lines) {
  const { ctx: c, tex } = INTRO; c.clearRect(0, 0, 1024, 300); c.fillStyle = 'rgba(16,16,28,.9)'; roundRect(c, 4, 4, 1016, 292, 40); c.fill(); c.strokeStyle = '#ff9800'; c.lineWidth = 8; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((l, k) => { c.fillStyle = k ? '#e6e9ef' : '#ffd54f'; fitFont(c, l, 960, k ? 40 : 56, k ? 600 : 900); c.fillText(l, 512, lines.length > 2 ? 65 + k * 85 : 95 + k * 100); });
  tex.needsUpdate = true; introMesh.position.set(0, headY + 0.02, 1.75); introMesh.visible = true; later(() => { introMesh.visible = false; }, 9000);
}

// ---------- Ronda de tiros ----------
function showMenu() {
  clearTimers(); stopVoice(); clearBalls(); introMesh.visible = false;
  transition(() => { state = 'menu'; st = null; courtBoards.visible = false; wristReg.visible = false; toStation(); refreshMenu(); showPanel(menuPanel); say(['elige']); drawHud(); });
}
function startRound() {
  clearTimers(); resumeAudio(); savePrefs(); clearBalls(); showPanel(null);
  const id = Data.identity(), L = LEVELS[prefs.level - 1];
  transition(() => {
    st = { usuario: id.id, token: id.token, level: prefs.level, aid: prefs.aid, total: prefs.shots, thrown: 0, counts: Array(8).fill(0), solved: {}, rows: [], ops: [], k: -1, op: null, t0: performance.now(),
      session: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), inicio: new Date().toISOString(), cerrada: false };
    state = 'play'; tree.setValues(L.v); courtBoards.visible = true; wristReg.visible = mode === 'vr'; refreshRegister();
    if (mode === 'vr') placePlayer(0, 3.4, 0); else { flat.a = Math.PI / 2; flat.r = 4.2; flatCam(); fitView(); }
    const l = [`¡${st.total} tiros!`, mode === 'vr' ? 'Aprieta el gatillo: aparece tu balón. Lanza y suéltalo.' : 'Mantén presionada una canasta y suelta cuando la barra esté en verde.', L.meta || 'Camina alrededor del árbol y busca tu mejor tiro.'];
    showIntro(l); sfx.whistle(); later(() => say([mode === 'vr' ? 'intro_vr' : 'intro_pantalla', ...(L.meta ? ['meta_cero'] : ['camina'])]), 500); drawHud();
  });
}

// ---------- Fase de cálculo ----------
function startCalc() {
  if (!st) return; clearTimers(); introMesh.visible = false;
  const hits = st.counts.reduce((a, b) => a + b, 0), b = buildOps(st.counts, st.level); st.ops = b.ops; st.totalQ = b.total; st.hits = hits;
  if (!hits) { finish(); return; }
  transition(() => {
    clearBalls(); state = 'calc'; wristReg.visible = false; toStation();
    const kind = LEVELS[st.level - 1].kind; sepKey.set({ label: kind === 'frac' ? '/' : '.', enabled: kind !== 'ent' }); signKey.set({ enabled: LEVELS[st.level - 1].v.some(v => v.n < 0) });
    showPanel(calcPanel); say(['ahora_calcula']); drawHud(); st.k = -1; nextOp(4400);
  });
}
function nextOp(delay = 0) {
  st.k++; if (st.k >= st.ops.length) return finish();
  st.op = st.ops[st.k]; Object.assign(st, { input: '', tries: [], errs: [], hints: 0, msg: '', msgColor: '#8FD3FF', lock: false, opT: performance.now() + delay });
  refreshRegister(); drawCalc(); const k = st.k, s = st; later(() => { if (st === s && st.k === k && !st.tries.length) say(st.op.fase === 'suma' && st.op.paso === 1 && st.op.terms.length === 2 && st.op.pasos > 1 ? ['suma_todo', ...opTokens(st.op)] : opTokens(st.op)); }, delay);
}
function type(d) {
  if (state !== 'calc' || !st || st.lock) return; let s = st.input;
  if (d === '<') s = s.slice(0, -1); else if (d === '−') s = s.startsWith('−') ? s.slice(1) : '−' + s; else if (d === '.' || d === '/') { if (!s.includes(d) && /\d$/.test(s)) s += d; } else if (s.length < 9) s += d;
  st.input = s; drawCalc();
}
function answer() {
  if (state !== 'calc' || st.lock) return; const r = parse(st.input), op = st.op;
  if (!r) { st.msg = 'Escribe tu respuesta con los números.'; st.msgColor = '#ffd54f'; drawCalc(); return; }
  st.tries.push(st.input);
  if (eq(r, op.ans)) return solved(true);
  st.errs.push(classify(op, r)); sfx.soft(); st.input = '';
  if (st.errs.length >= 3) return solved(false);
  st.hints = Math.max(st.hints, st.errs.length - 1); giveHint(false);
}
function giveHint(asked) {
  if (state !== 'calc' || st.lock) return; if (st.hints < 2) st.hints++;
  st.msg = (asked ? 'Pista: ' : 'Casi. ') + hint(st.op, st.hints); st.msgColor = '#ffd54f'; drawCalc(); say(asked ? ['pista'] : st.errs.length > 1 ? ['g_paso'] : [Math.random() < 0.5 ? 'casi' : 'casi2']);
}
function solved(ok) {
  const op = st.op, a = fmt(op.ans, op.kind), first = ok && st.tries.length === 1; st.lock = true; const pr = praise(); st.racha = first && !st.hints ? (st.racha || 0) + 1 : 0;
  record({ fase: op.fase, numero: st.k + 1, canasta: op.v ? op.v.t : '', operacion: op.text, respuesta_correcta: a, respuestas_dadas: st.tries.join(' | '), intentos: st.tries.length,
    acierto_primer_intento: first && !st.hints ? 1 : 0, resuelto: ok ? 1 : 0, tipo_error_primero: st.errs[0] || '', errores: st.errs.join(' | '), pistas: st.hints, tiempo_ms: Math.max(0, Math.round(performance.now() - st.opT)) });
  if (op.fase === 'multiplicacion') st.solved[op.i] = a; st.input = a;
  st.msg = ok ? (st.racha && st.racha % 4 === 0 ? '¡Llevas una gran racha!' : PRAISE[pr]) : `La respuesta es ${a}. ${op.v && op.v.exp ? op.v.exp + '.' : hint(op, 2)}`; st.msgColor = ok ? '#7CFC9A' : '#ffd54f';
  if (ok) { sfx.ok(); say([st.racha && st.racha % 4 === 0 ? 'g_racha' : pr]); } else say(op.kind === 'frac' && op.ans.d > 1 ? ['g_verlo'] : ['respuesta_es', ...valTokens(op.ans, op.kind)]);
  refreshRegister(); drawCalc(); later(() => nextOp(), ok ? 1900 : 5500);
}
function drawCalc() {
  const p = calcPanel, op = st.op; p.setContent({ title: '', lines: [], note: '' });
  const { ctx: c, cv, tex } = p.t, W = cv.width, H = cv.height, LW = W * 0.265; drawRegister(c, 22, 22, LW, H - 44, 'TUS ENCESTES');
  const x0 = LW + 40, x1 = W * 0.632, cx = (x0 + x1) / 2, mw = x1 - x0; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#9aa4b2'; c.font = '600 24px system-ui, sans-serif'; c.fillText(`Operación ${st.k + 1} de ${st.ops.length}`, cx, 48);
  const mul = op.fase === 'multiplicacion', q = mul ? `${op.c} ${op.c === 1 ? 'enceste' : 'encestes'} en la canasta de ${op.v.t}. ¿Cuántos puntos son?` : op.pasos > 1 ? `Suma tus puntos (${op.paso} de ${op.pasos})` : 'Suma todos tus puntos';
  c.fillStyle = '#fff'; c.font = '700 30px system-ui, sans-serif'; const ql = wrapLines(c, q, mw - 10); ql.forEach((l, k) => c.fillText(l, cx, 98 + k * 37));
  let y = 98 + ql.length * 37 + 48; c.fillStyle = '#ffd54f';
  if (op.text.length > 16) { c.font = '800 38px system-ui, sans-serif'; const ls = wrapLines(c, op.text, mw - 10).slice(0, 3); y -= 14; ls.forEach((l, k) => c.fillText(l, cx, y + k * 44)); y += (ls.length - 1) * 44; } else { fitFont(c, op.text, mw - 20, 76, 900); c.fillText(op.text, cx, y + 4); y += 12; }
  y += 44; c.fillStyle = st.lock ? '#1d3b2a' : '#242b3d'; roundRect(c, cx - 140, y, 280, 84, 18); c.fill(); c.lineWidth = 4; c.strokeStyle = st.lock ? '#7CFC9A' : '#ff9800'; c.stroke();
  c.fillStyle = '#fff'; fitFont(c, st.input || '?', 250, 56, 800); if (!st.input) c.fillStyle = '#5c6680'; c.fillText(st.input || '?', cx, y + 45);
  y += 112;
  if (st.msg) { c.fillStyle = st.msgColor; let fs = 27, l; do { fs--; c.font = `600 ${fs}px system-ui, sans-serif`; l = wrapLines(c, st.msg, mw - 6); } while (l.length * fs * 1.25 > 130 && fs > 17); l.forEach((t, k) => c.fillText(t, cx, y + 8 + k * fs * 1.25)); y += l.length * fs * 1.25 + 8; }
  if (mul && st.hints && op.kind === 'ent' && !op.v.exp && op.v.n > 0 && op.v.n <= 12 && op.c <= 10) {   // grupos de puntos: c filas de v
    const s = Math.min(26, (H - 34 - y) / op.c, (mw - 20) / op.v.n); if (s > 7) for (let r = 0; r < op.c; r++) for (let k = 0; k < op.v.n; k++) { c.fillStyle = COLORS[op.i]; c.beginPath(); c.arc(cx + (k - (op.v.n - 1) / 2) * s, y + (r + 0.5) * s, s * 0.38, 0, 7); c.fill(); }
  }
  tex.needsUpdate = true;
}

// ---------- Resultados ----------
function record(o) {
  const row = { usuario: st.usuario, sesion: st.session, fecha_hora: new Date().toLocaleString('sv-SE'), modo: mode, nivel: st.level, ayuda_tiro: AID[st.aid].t, ...o };
  st.rows.push(row); Data.saveRound(row);
}
function payload() {
  const calc = st.rows.filter(r => r.fase !== 'tiro'), L = LEVELS[st.level - 1];
  return { juego: CONFIG.JUEGO, version: CONFIG.VERSION, usuario: st.usuario, token: st.token, sesion_id: st.session, inicio: st.inicio, fin: new Date().toISOString(), dispositivo: mode === 'vr' ? 'quest' : 'pantalla',
    nivel: st.level, ayuda_tiro: AID[st.aid].t, tiros: st.thrown, completada: st.cerrada, encestes: L.v.map((v, i) => ({ canasta: v.t, encestes: st.counts[i] })), puntos: st.totalQ ? fmt(st.totalQ, L.kind) : null,
    resumen: { encestes: st.counts.reduce((a, b) => a + b, 0), operaciones: calc.length, al_primer_intento: calc.filter(r => r.acierto_primer_intento).length, tiempo_medio_ms: calc.length ? Math.round(calc.reduce((a, r) => a + r.tiempo_ms, 0) / calc.length) : null },
    registros: st.rows.map(({ usuario, sesion, ...r }) => r) };
}
function close(done) { if (!st || st.cerrada || st.enviada || !st.rows.length) return null; st.cerrada = done; st.enviada = true; const p = payload(); lastSummary = p; Data.finishSession(p).then(updateLanding); return p; }
function finish() {
  clearTimers(); const p = close(true), s = p ? p.resumen : { encestes: 0, operaciones: 0, al_primer_intento: 0 }, lvl = st.level, ok = s.al_primer_intento, n = s.operaciones;
  const up = n >= 2 && ok / n >= 0.8 && lvl < 10, down = n >= 2 && ok / n < 0.4 && lvl > 1; nextBtn.level = up ? lvl + 1 : down ? lvl - 1 : lvl;
  nextBtn.set({ label: up ? `Subir al nivel ${lvl + 1}` : `Practicar nivel ${lvl - 1}` }); nextBtn.mesh.visible = up || down;
  const errs = {}; st.rows.filter(r => r.tipo_error_primero).forEach(r => { errs[r.tipo_error_primero] = (errs[r.tipo_error_primero] || 0) + 1; }); const top = Object.entries(errs).sort((a, b) => b[1] - a[1])[0];
  const lines = s.encestes ? [`Encestes: ${s.encestes} de ${st.thrown} tiros`, `Operaciones correctas a la primera, sin pistas: ${ok} de ${n}`, `Tiempo promedio por operación: ${(s.tiempo_medio_ms / 1000).toFixed(1)} s`] : ['Esta vez no cayó ninguna canasta. ¡Pasa!', 'Prueba con la ayuda de tiro en "Mucha" y acércate más al árbol.'];
  if (top) lines.push(`Para practicar: ${ERR_TXT[top[0]] || top[0]}`);
  const title = s.encestes ? `¡Hiciste ${p.puntos} ${p.puntos === '1' ? 'punto' : 'puntos'}!` : 'Vamos otra vez';
  const go = () => { state = 'results'; clearBalls(); courtBoards.visible = false; wristReg.visible = false; toStation(); resPanel.setContent({ title, lines, note: up ? '¡Dominas este nivel! Ya puedes subir.' : '', noteColor: '#7CFC9A', titleY: 0.11, lineSize: 0.046 }); showPanel(resPanel); drawHud();
    if (s.encestes) { sfx.win(); sfx.cheer(true); say(LEVELS[lvl - 1].kind === 'frac' && st.totalQ.d > 1 ? ['g_resultados'] : ['fin', ...valTokens(st.totalQ, LEVELS[lvl - 1].kind), '_', 'g_resultados']); } else say(['sin_canastas']); };
  if (state === 'calc') go(); else transition(go);
}

// ---------- Entrar / salir ----------
async function enterVR() {
  resumeAudio(); if (!navigator.xr) { $('msg').textContent = 'Este navegador no tiene realidad virtual. Ábrelo en el navegador de los Quest.'; return; }
  let s; try { s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); } catch (e) { $('msg').textContent = 'No se pudo entrar a la realidad virtual: ' + e.message; return; }
  s.addEventListener('end', () => { close(false); backToLanding(); }); await renderer.xr.setSession(s);
  mode = 'vr'; $('landing').style.display = 'none'; setTimeout(() => { if (mode === 'vr') { measure(); showMenu(); } }, 900);
}
function enterFlat() { resumeAudio(); mode = 'pantalla'; $('landing').style.display = 'none'; $('hud').style.display = 'flex'; measure(); showMenu(); }
function exitGame() { if (renderer.xr.isPresenting) { renderer.xr.getSession().end(); return; } close(false); backToLanding(); }
function backToLanding() {
  clearTimers(); stopVoice(); clearBalls(); fade = null; curtain.visible = false; state = 'landing'; mode = null; st = null; charge = null; showPanel(null); introMesh.visible = false; courtBoards.visible = false; wristReg.visible = false;
  $('hud').style.display = 'none'; $('bar').style.display = 'none'; $('landing').style.display = 'flex'; updateLanding(); flat.a = Math.PI / 2; flat.r = 4.8; flatCam(); fitView();
}
function drawHud() {
  if (mode !== 'pantalla') return;
  $('hudTxt').textContent = state === 'play' ? `Tiro ${st.thrown} de ${st.total}  ·  ← → rodear el árbol  ·  ↑ ↓ acercarte  ·  mantén presionada una canasta y suelta en verde` : state === 'calc' ? 'Escribe con el teclado o con los botones y presiona OK' : 'Usa el ratón para elegir';
}

// ---------- Modo pantalla ----------
let charge = null; const keys = {}, ray = new THREE.Raycaster(), mv = new THREE.Vector2();
const barVal = () => { const t = (performance.now() - charge.t) / 750; return 1 - Math.abs((t % 2) - 1); };
canvas.addEventListener('pointerdown', e => {
  if (mode !== 'pantalla' || state !== 'play' || !available() || charge) return;
  mv.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); let best = null;
  for (const h of tree.hoops) { for (const q of [V(h.x, h.y - 0.1, h.z), h.sign.getWorldPosition(V())]) { q.project(camera); const d = Math.hypot((q.x - mv.x) * camera.aspect, q.y - mv.y); if (d < 0.17 && (!best || d < best.d)) best = { d, h }; } }
  if (best) { introMesh.visible = false; charge = { h: best.h, t: performance.now() }; tree.highlight(best.h.i); $('bar').style.display = 'block'; }
});
function shootFlat() {
  if (!charge) return; const b = charge.v ?? barVal(), h = charge.h; charge = null; tree.highlight(-1); $('bar').style.display = 'none'; if (state !== 'play') return;
  const p = V(0.18, 1.55, -0.45).applyMatrix4(player.matrixWorld), d = Math.hypot(h.x - p.x, h.z - p.z), v = solve(p, h, 0.75 + d * 0.11 + Math.max(0, h.y - 2) * 0.12);
  const off = b < 0.6 ? b - 0.6 : b > 0.88 ? b - 0.88 : 0, good = off === 0; if (!good) { const k = 1 + off * 0.55 + Math.sign(off) * 0.05; v.x *= k; v.y *= k; v.z *= k; }
  const ball = launch(p, V(v.x, v.y, v.z), 0, null, true, 'ratón'); if (good) ball.target = h.i;
}
addEventListener('pointerup', shootFlat); addEventListener('pointercancel', () => { charge = null; tree.highlight(-1); $('bar').style.display = 'none'; });
addEventListener('keydown', e => {
  keys[e.key] = true; if (mode !== 'pantalla') return; if (e.key.startsWith('Arrow')) e.preventDefault();
  if (state === 'calc') { if (/^\d$/.test(e.key)) type(e.key); else if (e.key === 'Backspace') type('<'); else if (e.key === '-' && signKey.enabled) type('−'); else if (['.', ',', '/'].includes(e.key) && sepKey.enabled) type(sepKey.label); else if (e.key === 'Enter') { e.preventDefault(); answer(); } }
});
addEventListener('keyup', e => { keys[e.key] = false; });
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight); fitView(); });

// ---------- Página de inicio ----------
function updateLanding() {
  const id = Data.identity(), pend = Data.pendingCount();
  $('who').textContent = id.origen === 'sitio' ? `Jugador: ${id.id} (conectado desde el sitio)` : `Jugador: ${id.id}`; $('changeId').style.display = id.origen === 'sitio' ? 'none' : 'inline';
  $('store').textContent = CONFIG.API_URL ? (pend ? `${pend} sesión(es) pendientes de enviar; se reintentará automáticamente.` : 'Los resultados se envían al servidor.') : 'Los resultados se guardan en este dispositivo (puedes descargarlos en CSV).';
  if (lastSummary) { const s = lastSummary; $('last').style.display = 'block'; $('lastTxt').textContent = `Última ronda: ${s.resumen.encestes} encestes · ${s.resumen.al_primer_intento} de ${s.resumen.operaciones} operaciones a la primera · nivel ${s.nivel}`; }
}
$('btnVR').onclick = enterVR; $('btnFlat').onclick = enterFlat; $('btnQuit').onclick = exitGame;
$('changeId').onclick = e => { e.preventDefault(); const v = prompt('ID del jugador (por ejemplo A01):', Data.identity().id); if (v !== null) { Data.setManualId(v); updateLanding(); } };
$('btnCSV').onclick = () => { const r = Data.allRows(); if (!r.length) { $('msg').textContent = 'Aún no hay datos guardados.'; return; } Data.downloadCSV(`canastamental_${new Date().toLocaleString('sv-SE').replace(/[: ]/g, '-')}.csv`, r); };
if (!window.isSecureContext) $('msg').textContent = 'Para entrar a la realidad virtual la página debe abrirse desde una dirección https.';
else if (!navigator.xr) $('msg').textContent = 'Este navegador no tiene realidad virtual: usa "Probar en esta pantalla" o ábrelo en los Quest.';
else navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (!ok) $('msg').textContent = 'Este equipo no tiene realidad virtual: usa "Probar en esta pantalla" o ábrelo en los Quest.'; }).catch(() => {});

// ---------- Bucle principal ----------
const clock = new THREE.Clock();
function tick(dt) {
  const now = performance.now(), xr = renderer.xr.isPresenting;
  if (fade) { fade.t += dt; if (!fade.done && fade.t >= 0.22) { fade.done = true; fade.fn(); } curtain.visible = true; curtain.material.opacity = fade.t < 0.22 ? fade.t / 0.22 : Math.max(0, 1 - (fade.t - 0.26) / 0.3); if (fade.done && fade.t > 0.6) { fade = null; curtain.visible = false; } }
  for (const H of hands) {
    if (H.model) { H.model.visible = xr; H.model.userData.curl(H.ball ? 0.3 : H.held ? 0.95 : 0.45); }
    if (!xr) continue; if (H.ball) track(H, now); if (state === 'play') locomotion(H, dt);
    const b = H.gamepad && H.gamepad.buttons && H.gamepad.buttons[5], on = !!(b && b.pressed); if (on && !H.bPrev && state === 'play' && st.thrown && !inFlight()) { state = 'wait'; startCalc(); } H.bPrev = on;
  }
  if (mode === 'pantalla' && state === 'play') {
    if (!charge) { flat.a += ((keys.ArrowLeft || keys.a ? 1 : 0) - (keys.ArrowRight || keys.d ? 1 : 0)) * dt * 1.3; flat.r = THREE.MathUtils.clamp(flat.r + ((keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0)) * dt * 2.4, 2.6, 7.5); flatCam(); }
    else { const v = charge.v = barVal(); $('fill').style.left = `calc(${v * 100}% - 3px)`; }
  }
  if (mode === null) { flat.a += dt * 0.06; flatCam(); }
  if (state === 'play' || state === 'wait') updateBalls(dt);
  updatePops(dt); tree.update(dt); pointer.update();
}
renderer.setAnimationLoop(() => { if (window.__cm.pause) return; tick(Math.min(clock.getDelta(), 0.05)); renderer.render(scene, camera); });

window.__cm = { get state() { return state; }, get st() { return st; }, prefs, tree, player, camera, hands, renderer, scene, flat, flatCam, tick, startRound, showMenu, startCalc, type, answer, giveHint, launch, measure, enterFlat, pause: false, render: () => renderer.render(scene, camera), setMode: m => { mode = m; }, regRefresh: refreshRegister };
refreshMenu(); refreshRegister(); backToLanding(); loadVoice(); Data.flush().then(updateLanding);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
