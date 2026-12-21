// Estructura de la estación: módulo octagonal, espacio exterior, puerta, panel de código, pantalla holográfica y consola.
// Todo se construye dentro del "rig" (el jugador está en el origen mirando hacia -Z).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, fitFont, roundRect, wrapLines } from './util.js';

export const R = 2.5, H = 2.75;
const SIDE_W = 2 * R * Math.tan(Math.PI / 8);
const RV = R / Math.cos(Math.PI / 8);
const DOOR_W = 1.2, DOOR_H = 2.15;
const CYAN = 0x2ee6ff;

const std = (o) => new THREE.MeshStandardMaterial(o);
const panelDir = i => { const t = i * Math.PI / 4; return { t, x: -Math.sin(t) * R, z: -Math.cos(t) * R }; };

// ---------- Texturas de la estación ----------
function wallTexture(accent = '#1e88e5', label = 'ECS') {
  const W = 1024, Hp = Math.round(1024 * H / SIDE_W);
  return canvasTex(W, Hp, (c) => {
    const g = c.createLinearGradient(0, 0, 0, Hp); g.addColorStop(0, '#e9edf1'); g.addColorStop(1, '#cfd6de');
    c.fillStyle = g; c.fillRect(0, 0, W, Hp);
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.025})`; c.fillRect(Math.random() * W, Math.random() * Hp, 2, 2); }
    const inset = (x, y, w, h, r) => {
      c.fillStyle = 'rgba(0,0,0,0.06)'; roundRect(c, x + 4, y + 6, w, h, r); c.fill();
      const gg = c.createLinearGradient(0, y, 0, y + h); gg.addColorStop(0, '#f6f8fa'); gg.addColorStop(1, '#dde3e9');
      c.fillStyle = gg; roundRect(c, x, y, w, h, r); c.fill();
      c.strokeStyle = 'rgba(70,85,100,0.45)'; c.lineWidth = 3; roundRect(c, x, y, w, h, r); c.stroke();
      c.fillStyle = '#9aa6b2'; for (const [bx, by] of [[x + 18, y + 18], [x + w - 18, y + 18], [x + 18, y + h - 18], [x + w - 18, y + h - 18]]) { c.beginPath(); c.arc(bx, by, 6, 0, Math.PI * 2); c.fill(); }
    };
    inset(60, 60, W - 120, Hp * 0.28, 26);
    inset(60, Hp * 0.28 + 90, (W - 150) / 2, Hp * 0.42, 22);
    inset(W / 2 + 15, Hp * 0.28 + 90, (W - 150) / 2, Hp * 0.42, 22);
    inset(60, Hp * 0.74 + 30, W - 120, Hp * 0.2, 22);
    // rejilla de ventilación
    c.fillStyle = '#7d8893'; for (let k = 0; k < 9; k++) roundRect(c, 120, Hp * 0.78 + 40 + k * 16, 260, 7, 3), c.fill();
    // franja de color y etiquetas
    c.fillStyle = accent; c.fillRect(0, Hp * 0.28 + 66, W, 12);
    c.fillStyle = '#56616d'; c.font = '700 30px monospace'; c.fillText(`${label}-${String(Math.floor(Math.random() * 90 + 10))}`, W - 230, Hp * 0.74 + 70);
    c.fillStyle = '#ffb300'; roundRect(c, W - 240, Hp * 0.78 + 50, 150, 50, 8); c.fill(); c.fillStyle = '#222'; c.font = '700 26px sans-serif'; c.fillText('220 V', W - 210, Hp * 0.78 + 84);
  });
}
function floorTexture() {
  const t = canvasTex(2048, 2048, (c, W) => {
    c.fillStyle = '#3a4048'; c.fillRect(0, 0, W, W);
    const tile = W / 12;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      const v = 0.92 + Math.random() * 0.12;
      c.fillStyle = `rgb(${Math.floor(70 * v)},${Math.floor(77 * v)},${Math.floor(86 * v)})`; c.fillRect(i * tile + 4, j * tile + 4, tile - 8, tile - 8);
      c.fillStyle = 'rgba(255,255,255,0.05)'; for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { c.beginPath(); c.arc(i * tile + 20 + a * (tile - 40) / 5, j * tile + 20 + b * (tile - 40) / 5, 4, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#8a939d'; for (const [bx, by] of [[10, 10], [tile - 10, 10], [10, tile - 10], [tile - 10, tile - 10]]) { c.beginPath(); c.arc(i * tile + bx, j * tile + by, 4, 0, Math.PI * 2); c.fill(); }
    }
    for (let i = 0; i < 30000; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; c.fillRect(Math.random() * W, Math.random() * W, 2, 2); }
    // círculo de trabajo
    const cx = W / 2, cy = W / 2, rr = W * 0.11;
    c.lineWidth = 18; c.strokeStyle = '#f2b01e'; c.setLineDash([60, 36]); c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#f2b01e'; c.font = '800 44px sans-serif'; c.textAlign = 'center'; c.fillText('ZONA DE TRABAJO', cx, cy + rr + 70);
  });
  t.tex.anisotropy = 8; return t.tex;
}
function doorTexture(label, right = false) {
  return canvasTex(512, 1024, (c, W, Hh) => {
    if (right) { c.translate(W, 0); c.scale(-1, 1); }
    const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#c9d0d8'); g.addColorStop(1, '#e8ecf0'); c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    c.save(); c.beginPath(); c.rect(W - 70, 0, 70, Hh); c.clip();
    for (let y = -100; y < Hh + 100; y += 60) { c.fillStyle = '#f2b01e'; c.beginPath(); c.moveTo(W - 70, y); c.lineTo(W, y - 40); c.lineTo(W, y - 10); c.lineTo(W - 70, y + 30); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.moveTo(W - 70, y + 30); c.lineTo(W, y - 10); c.lineTo(W, y + 20); c.lineTo(W - 70, y + 60); c.fill(); }
    c.restore();
    if (right) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1b2738'; roundRect(c, 150, 220, 280, 120, 20); c.fill(); c.fillStyle = '#4dd0e1'; c.font = '800 44px sans-serif'; c.textAlign = 'center'; c.fillText('ESTACIÓN', 290, 295); return; }
    c.fillStyle = '#1b2738'; roundRect(c, 90, 220, 280, 120, 20); c.fill();
    c.fillStyle = '#4dd0e1'; c.font = '800 54px sans-serif'; c.textAlign = 'center'; c.fillText(label, 230, 300);
    c.strokeStyle = 'rgba(60,70,80,0.5)'; c.lineWidth = 4; for (const y of [450, 700, 900]) { c.beginPath(); c.moveTo(40, y); c.lineTo(W - 90, y); c.stroke(); }
  }).tex;
}

// ---------- Geometría de paneles ----------
function panelShape(hole) {
  const s = new THREE.Shape(); const w = SIDE_W / 2;
  if (hole && hole.door) {
    s.moveTo(-w, 0); s.lineTo(-hole.w / 2, 0); s.lineTo(-hole.w / 2, hole.h); s.lineTo(hole.w / 2, hole.h); s.lineTo(hole.w / 2, 0); s.lineTo(w, 0); s.lineTo(w, H); s.lineTo(-w, H); s.lineTo(-w, 0);
    return s;
  }
  s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, H); s.lineTo(-w, H); s.lineTo(-w, 0);
  if (hole) { const p = new THREE.Path(); rr(p, -hole.w / 2, hole.y, hole.w, hole.h, hole.r || 0.18); s.holes.push(p); }
  return s;
}
function rr(p, x, y, w, h, r) { p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); }
function windowFrame(hole, mat) {
  const s = new THREE.Shape(); rr(s, -hole.w / 2 - 0.09, hole.y - 0.09, hole.w + 0.18, hole.h + 0.18, (hole.r || 0.18) + 0.06);
  const p = new THREE.Path(); rr(p, -hole.w / 2, hole.y, hole.w, hole.h, hole.r || 0.18); s.holes.push(p);
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 10 }), mat);
}
function uvToPanel(geo) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / SIDE_W + 0.5, pos.getY(i) / H);
  uv.needsUpdate = true; return geo;
}

// ---------- Espacio exterior ----------
function buildSpace(parent, loader) {
  const g = new THREE.Group(); parent.add(g);
  // estrellas
  const N = 7000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 180;
    const s = Math.sqrt(1 - u * u); pos.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
    const t = Math.random(), b = 0.55 + Math.random() * 0.45;
    col.set(t < 0.15 ? [b, b * 0.85, b * 0.7] : t < 0.3 ? [b * 0.75, b * 0.85, b] : [b, b, b], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }).tex;
  g.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.9, map: dot, vertexColors: true, transparent: true, depthWrite: false, fog: false })));
  // nebulosas
  const neb = loader.load('img/nebulosa.png'); neb.colorSpace = THREE.SRGBColorSpace;
  for (const [x, y, z, s, rot, op] of [[-90, 40, -120, 140, 0.3, 0.75], [120, -30, 60, 120, 1.8, 0.5], [30, 90, 130, 110, 2.6, 0.45]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: neb, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); m.rotateZ(rot); g.add(m);
  }
  // Sol
  const sunTex = canvasTex(256, 256, (c) => { const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,250,230,1)'); gr.addColorStop(0.3, 'rgba(255,210,140,0.35)'); gr.addColorStop(1, 'rgba(255,180,80,0)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); }).tex;
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sun.position.set(140, 60, 40); sun.scale.set(40, 40, 1); g.add(sun);
  // Tierra
  const earthMap = loader.load('img/tierra.jpg'); earthMap.colorSpace = THREE.SRGBColorSpace; earthMap.anisotropy = 8;
  const cloudMap = loader.load('img/nubes.jpg');
  const earth = new THREE.Group(); earth.position.set(-38, -44, -70); g.add(earth);
  const ER = 36;
  const planet = new THREE.Mesh(new THREE.SphereGeometry(ER, 96, 64), new THREE.MeshStandardMaterial({ map: earthMap, roughness: 0.85, metalness: 0, fog: false }));
  planet.rotation.z = 0.4; earth.add(planet);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.012, 96, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: cloudMap, transparent: true, depthWrite: false, roughness: 1, fog: false }));
  clouds.rotation.z = 0.4; earth.add(clouds);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.07, 64, 48), new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false,
    uniforms: { sunDir: { value: new THREE.Vector3(1, 0.5, 0.6).normalize() } },
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 sunDir; varying vec3 vN; varying vec3 vW; void main(){ vec3 V = normalize(cameraPosition - vW); float rim = pow(1.0 - abs(dot(V, vN)), 2.5); float lit = clamp(dot(-vN, sunDir)*0.6+0.5, 0.15, 1.0); gl_FragColor = vec4(vec3(0.35,0.65,1.0)*rim*1.6*lit, rim*lit); }',
  }));
  earth.add(atmo);
  // Paneles solares exteriores (se ven por las ventanas laterales)
  const cellTex = canvasTex(512, 256, (c, W, Hh) => { c.fillStyle = '#0d1b3e'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#3a5b9a'; c.lineWidth = 3; for (let x = 0; x <= W; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hh); c.stroke(); } for (let y = 0; y <= Hh; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.fillStyle = 'rgba(120,170,255,0.15)'; c.fillRect(0, 0, W, Hh / 2); }).tex;
  cellTex.anisotropy = 8;
  const solarMat = std({ map: cellTex, roughness: 0.25, metalness: 0.6 }), truss = std({ color: 0x9aa1aa, roughness: 0.4, metalness: 0.8 });
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 0.35), truss); arm.position.set(s * 10, 2.2, 1.5); g.add(arm);
    for (const k of [0, 1]) for (const up of [-1, 1]) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.06, 2.6), solarMat); pnl.position.set(s * (7 + k * 6), 2.2, 1.5 + up * 1.5); pnl.rotation.x = 0.35; g.add(pnl); }
  }
  return { group: g, update(dt) { planet.rotation.y += dt * 0.006; clouds.rotation.y += dt * 0.009; } };
}

// ---------- Pantalla holográfica ----------
export class Holo {
  constructor(w = 1.55, h = 0.82) {
    this.w = w; this.h = h;
    this.t = canvasTex(1860, Math.round(1860 * h / w));
    this.group = new THREE.Group();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t.tex, transparent: true, depthWrite: false, fog: false }));
    this.mesh.renderOrder = 5; this.group.add(this.mesh);
    // proyector en el techo
    const beam = new THREE.Mesh(new THREE.ConeGeometry(w * 0.48, 1, 32, 1, true), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = h / 2 + 0.5; this.group.add(beam); this.beam = beam;
    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.08, 24), std({ color: 0x2b3440, metalness: 0.8, roughness: 0.3 })); this.group.add(emitter); this.emitter = emitter;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), new THREE.MeshBasicMaterial({ color: CYAN })); lens.rotation.x = Math.PI / 2; emitter.add(lens); lens.position.y = -0.041;
    this.state = {};
  }
  setCeiling(y) { const top = this.group.position.y + this.h / 2; const len = Math.max(0.1, y - top); this.beam.scale.set(1, len, 1); this.beam.position.y = this.h / 2 + len / 2; this.emitter.position.y = this.h / 2 + len; }
  draw(s) {
    this.state = s;
    const c = this.t.ctx, W = this.t.cv.width, Hh = this.t.cv.height;
    c.clearRect(0, 0, W, Hh);
    c.fillStyle = 'rgba(3,16,30,0.96)'; roundRect(c, 6, 6, W - 12, Hh - 12, 40); c.fill();
    c.strokeStyle = 'rgba(77,208,225,0.9)'; c.lineWidth = 6; roundRect(c, 10, 10, W - 20, Hh - 20, 36); c.stroke();
    c.fillStyle = 'rgba(77,208,225,0.05)'; for (let y = 20; y < Hh; y += 8) c.fillRect(14, y, W - 28, 2);
    // encabezado
    c.textBaseline = 'middle';
    c.fillStyle = '#4dd0e1'; c.font = '700 42px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(s.title || '', 50, 62);
    c.textAlign = 'right'; c.fillStyle = '#9fe9f3'; c.font = '600 40px system-ui, sans-serif'; c.fillText(s.right || '', W - 50, 62);
    c.fillStyle = 'rgba(77,208,225,0.5)'; c.fillRect(40, 100, W - 80, 3);
    // contenido principal
    c.textAlign = 'center'; c.fillStyle = '#ffffff';
    let y = 190;
    if (s.big) { fitFont(c, s.big, W - 120, 124, 800); c.fillText(s.big, W / 2, y + 6); y += 118; }
    if (s.question) { c.fillStyle = '#ffe082'; fitFont(c, s.question, W - 120, 70, 700); c.fillText(s.question, W / 2, y); y += 88; }
    if (s.diffs) { this._diffs(c, s.diffs, W, y); y += 120; }
    if (s.table) { this._table(c, s.table, W, y, s.tableNew); y += 70 + 58 * Math.min(4, s.table.length); }
    if (s.msg) {
      c.font = '600 52px system-ui, sans-serif'; c.fillStyle = s.msgColor || '#b2ebf2';
      const lines = wrapLines(c, s.msg, W - 140).slice(0, 3);
      lines.forEach((l, k) => c.fillText(l, W / 2, Math.min(Hh - 170, y + 10) + k * 56)); y += 60 * lines.length;
    }
    // código y tiempo
    if (s.digits) {
      const n = s.digits.length, bw = 92, gap = 22, x0 = W / 2 - (n * bw + (n - 1) * gap) / 2, by = Hh - 115;
      c.textAlign = 'right'; c.fillStyle = '#80deea'; c.font = '700 38px system-ui'; c.fillText('CÓDIGO', x0 - 30, by + 46);
      c.textAlign = 'center';
      for (let i = 0; i < n; i++) {
        const d = s.digits[i];
        c.fillStyle = d === null ? 'rgba(255,255,255,0.08)' : 'rgba(0,229,255,0.25)'; roundRect(c, x0 + i * (bw + gap), by, bw, 92, 14); c.fill();
        c.strokeStyle = d === null ? 'rgba(255,255,255,0.3)' : '#00e5ff'; c.lineWidth = 4; roundRect(c, x0 + i * (bw + gap), by, bw, 92, 14); c.stroke();
        c.fillStyle = '#fff'; c.font = '800 64px monospace'; c.fillText(d === null ? '·' : String(d), x0 + i * (bw + gap) + bw / 2, by + 50);
      }
    }
    if (s.time) { c.textAlign = 'left'; c.fillStyle = '#80deea'; c.font = '600 38px monospace'; c.fillText('Tiempo ' + s.time, 50, Hh - 70); }
    if (s.hintLevel !== undefined) { c.textAlign = 'right'; c.fillStyle = '#80deea'; c.font = '600 36px system-ui'; c.fillText(`Pistas: ${s.hintLevel}/3`, W - 50, Hh - 70); }
    this.t.tex.needsUpdate = true;
  }
  _diffs(c, d, W, y) {
    // d = { items: [texto...], arrows: [texto...] }
    const n = d.items.length, step = Math.min(220, (W - 200) / n), x0 = W / 2 - (step * (n - 1)) / 2;
    c.font = '700 56px system-ui'; c.textAlign = 'center';
    d.items.forEach((t, i) => { c.fillStyle = t === '?' ? '#ffe082' : '#fff'; c.fillText(t, x0 + i * step, y); });
    c.font = '700 40px system-ui';
    (d.arrows || []).forEach((t, i) => {
      if (!t) return; const xa = x0 + i * step, xb = xa + step;
      c.strokeStyle = '#ffab40'; c.lineWidth = 5; c.beginPath(); c.moveTo(xa + 20, y + 40); c.quadraticCurveTo((xa + xb) / 2, y + 95, xb - 20, y + 40); c.stroke();
      c.fillStyle = '#ffab40'; c.beginPath(); c.moveTo(xb - 20, y + 40); c.lineTo(xb - 38, y + 52); c.lineTo(xb - 24, y + 64); c.fill();
      c.fillText(t, (xa + xb) / 2, y + 100);
    });
  }
  _table(c, rows, W, y, newIdx) {
    const x0 = W / 2 - 300;
    c.font = '700 40px system-ui'; c.fillStyle = '#80deea'; c.textAlign = 'center';
    c.fillText('ENTRA', x0 + 120, y); c.fillText('SALE', x0 + 480, y);
    rows.slice(-4).forEach((r, k) => {
      const yy = y + 58 * (k + 1), isNew = newIdx === rows.length - Math.min(4, rows.length) + k;
      c.fillStyle = isNew ? 'rgba(255,213,79,0.2)' : 'rgba(255,255,255,0.06)'; roundRect(c, x0, yy - 26, 600, 52, 10); c.fill();
      c.fillStyle = '#fff'; c.font = '700 44px monospace'; c.fillText(String(r[0]), x0 + 120, yy); c.fillText('→', x0 + 300, yy); c.fillText(String(r[1]), x0 + 480, yy);
    });
  }
}

// ---------- Panel de código junto a la puerta ----------
class CodePanel {
  constructor() {
    this.t = canvasTex(512, 360);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.295), new THREE.MeshBasicMaterial({ map: this.t.tex }));
    const box = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.35, 0.05, 3, 0.02), std({ color: 0x2a323c, metalness: 0.6, roughness: 0.35 }));
    box.position.z = -0.03; this.group = new THREE.Group(); this.group.add(box, this.mesh);
    this.set([null, null, null], false);
  }
  set(digits, open) {
    const c = this.t.ctx, W = 512, Hh = 360;
    c.fillStyle = '#071521'; c.fillRect(0, 0, W, Hh);
    c.fillStyle = open ? '#00e676' : '#ff5252'; c.font = '800 40px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(open ? 'ABIERTO' : 'BLOQUEADO', W / 2, 52);
    const n = digits.length, bw = 110, gap = 24, x0 = W / 2 - (n * bw + (n - 1) * gap) / 2;
    for (let i = 0; i < n; i++) {
      const d = digits[i];
      c.fillStyle = d === null ? '#13283a' : '#00363f'; roundRect(c, x0 + i * (bw + gap), 110, bw, 150, 16); c.fill();
      c.strokeStyle = d === null ? '#2c4a63' : '#00e5ff'; c.lineWidth = 5; roundRect(c, x0 + i * (bw + gap), 110, bw, 150, 16); c.stroke();
      c.fillStyle = '#e0f7fa'; c.font = '800 96px monospace'; c.fillText(d === null ? '–' : String(d), x0 + i * (bw + gap) + bw / 2, 190);
    }
    c.fillStyle = '#4dd0e1'; c.font = '600 30px system-ui'; c.fillText('CÓDIGO DE LA PUERTA', W / 2, 315);
    this.t.tex.needsUpdate = true;
  }
}

// ======================================================================
export function buildStation(scene, rig, renderer) {
  const loader = new THREE.TextureLoader();
  const shell = new THREE.Group(); rig.add(shell);
  const space = buildSpace(rig, loader);

  // Luces
  scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x3a4250, 0.9));
  const sunLight = new THREE.DirectionalLight(0xfff2dd, 1.6); sunLight.position.set(140, 60, 40); scene.add(sunLight);
  const roomLight = new THREE.PointLight(0xdff6ff, 6, 9, 1.6); roomLight.position.set(0, H - 0.3, 0); shell.add(roomLight);

  const wallTex = wallTexture(); wallTex.tex.colorSpace = THREE.SRGBColorSpace;
  const wallMat = std({ map: wallTex.tex, roughness: 0.6, metalness: 0.05 });
  const accentWall = {};
  const trimMat = std({ color: 0x2c343e, roughness: 0.35, metalness: 0.75 });
  const ledMat = new THREE.MeshBasicMaterial({ color: CYAN });
  const glassMat = std({ color: 0x9fd8ff, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, depthWrite: false });

  const panels = [];
  function buildPanels(windows) {
    panels.forEach(p => shell.remove(p)); panels.length = 0;
    for (let i = 0; i < 8; i++) {
      const { t, x, z } = panelDir(i);
      const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = t;
      const hole = i === 0 ? { door: true, w: DOOR_W, h: DOOR_H } : windows[i] || null;
      const mesh = new THREE.Mesh(uvToPanel(new THREE.ShapeGeometry(panelShape(hole), 12)), wallMat); grp.add(mesh);
      if (hole && !hole.door) { const f = windowFrame(hole, trimMat); f.position.z = -0.05; grp.add(f); const gl = new THREE.Mesh(new THREE.PlaneGeometry(hole.w, hole.h), glassMat); gl.position.set(0, hole.y + hole.h / 2, -0.02); grp.add(gl); }
      for (const ly of [0.07, H - 0.12]) { const s = new THREE.Mesh(new THREE.BoxGeometry(SIDE_W - 0.2, 0.025, 0.02), ledMat); s.position.set(0, ly, 0.03); grp.add(s); }
      const base = new THREE.Mesh(new THREE.BoxGeometry(SIDE_W, 0.05, 0.08), trimMat); base.position.set(0, 0.025, 0.03); grp.add(base);
      shell.add(grp); panels.push(grp);
    }
  }
  // columnas en los vértices
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + Math.PI / 8;
    const col = new THREE.Mesh(new RoundedBoxGeometry(0.26, H, 0.26, 3, 0.04), trimMat);
    col.position.set(-Math.sin(a) * RV * 0.985, H / 2, -Math.cos(a) * RV * 0.985); col.rotation.y = a; shell.add(col);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, H - 0.4, 0.01), ledMat);
    led.position.set(-Math.sin(a) * (RV * 0.985 - 0.135), H / 2, -Math.cos(a) * (RV * 0.985 - 0.135)); led.rotation.y = a; shell.add(led);
  }
  // piso y techo
  const verts = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 + Math.PI / 8; return new THREE.Vector2(-Math.sin(a) * RV, -Math.cos(a) * RV); });
  const floorShape = new THREE.Shape(verts.map(v => new THREE.Vector2(v.x, -v.y)));
  const fgeo = new THREE.ShapeGeometry(floorShape); const fp = fgeo.attributes.position, fuv = fgeo.attributes.uv;
  for (let i = 0; i < fp.count; i++) fuv.setXY(i, fp.getX(i) / (2 * RV) + 0.5, fp.getY(i) / (2 * RV) + 0.5);
  const floor = new THREE.Mesh(fgeo, std({ map: floorTexture(), roughness: 0.55, metalness: 0.45 })); floor.rotation.x = -Math.PI / 2; shell.add(floor);
  const ringLed = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.66, 64), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.55 }));
  ringLed.rotation.x = -Math.PI / 2; ringLed.position.y = 0.004; shell.add(ringLed);
  const ceil = new THREE.Mesh(new THREE.ShapeGeometry(floorShape), std({ color: 0x252b33, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; shell.add(ceil);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xf2fbff });
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const l = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.22), lampMat); l.position.set(-Math.sin(a) * 1.5, H - 0.03, -Math.cos(a) * 1.5); l.rotation.y = a; shell.add(l); }
  const ceilRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 10, 48), lampMat); ceilRing.rotation.x = Math.PI / 2; ceilRing.position.y = H - 0.05; shell.add(ceilRing);

  // Puerta
  const door = new THREE.Group(); const dp = panelDir(0); door.position.set(dp.x, 0, dp.z + 0.04); shell.add(door);
  const leafGeo = new THREE.BoxGeometry(DOOR_W / 2, DOOR_H, 0.06);
  const leafMatL = std({ map: doorTexture('M2'), roughness: 0.45, metalness: 0.3 }), leafMatR = std({ map: doorTexture('', true), roughness: 0.45, metalness: 0.3 });
  const leafL = new THREE.Mesh(leafGeo, leafMatL), leafR = new THREE.Mesh(leafGeo, leafMatR);
  leafL.position.set(-DOOR_W / 4, DOOR_H / 2, -0.06); leafR.position.set(DOOR_W / 4, DOOR_H / 2, -0.06); door.add(leafL, leafR);
  for (const [x, y, w, h] of [[-DOOR_W / 2 - 0.07, DOOR_H / 2, 0.14, DOOR_H + 0.14], [DOOR_W / 2 + 0.07, DOOR_H / 2, 0.14, DOOR_H + 0.14], [0, DOOR_H + 0.07, DOOR_W + 0.28, 0.14]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), trimMat); f.position.set(x, y, 0); door.add(f);
  }
  const doorLight = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: 0xff3d3d })); doorLight.position.set(0, DOOR_H + 0.16, 0.09); door.add(doorLight);
  // pasillo detrás de la puerta
  const corridor = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.2, DOOR_H + 0.2, 4), std({ color: 0x1b222b, side: THREE.BackSide, roughness: 0.6, metalness: 0.4 }));
  corridor.position.set(0, DOOR_H / 2, -2.1); door.add(corridor);
  for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W * 0.8, 0.02, 0.1), lampMat); l.position.set(0, DOOR_H + 0.08, -0.5 - k * 0.8); door.add(l); }
  const endGlow = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ color: 0xbfefff })); endGlow.position.set(0, DOOR_H / 2, -4.05); door.add(endGlow);
  let doorOpen = 0, doorTarget = 0;
  function setDoorLabel(text) { leafMatL.map = doorTexture(text); leafMatL.needsUpdate = true; }

  const code = new CodePanel(); code.group.position.set(dp.x + DOOR_W / 2 + 0.42, 1.45, dp.z + 0.05); shell.add(code.group);

  // Letrero del módulo sobre la puerta
  const sign = canvasTex(1024, 160); const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.25), new THREE.MeshBasicMaterial({ map: sign.tex, transparent: true }));
  signMesh.position.set(dp.x, DOOR_H + 0.42, dp.z + 0.04); shell.add(signMesh);
  function setSign(text) { const c = sign.ctx; c.clearRect(0, 0, 1024, 160); c.fillStyle = 'rgba(10,25,40,0.9)'; roundRect(c, 4, 4, 1016, 152, 24); c.fill(); c.strokeStyle = '#4dd0e1'; c.lineWidth = 5; roundRect(c, 6, 6, 1012, 148, 22); c.stroke(); c.fillStyle = '#e0f7fa'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, text, 940, 84, 800); c.fillText(text, 512, 84); sign.tex.needsUpdate = true; }

  // Pantalla holográfica
  const holo = new Holo(); shell.add(holo.group);

  // Consola (mesa de trabajo)
  const bench = new THREE.Group(); shell.add(bench);
  function layoutBench(cal) {
    bench.clear();
    const top = THREE.MathUtils.clamp(cal.shoulderY - 0.4, 0.62, 1.15);
    const near = 0.26, far = THREE.MathUtils.clamp(cal.reach * 0.9 + 0.08, 0.6, 0.85);
    const depth = far - near, width = 1.45;
    const topMesh = new THREE.Mesh(new RoundedBoxGeometry(width, 0.05, depth, 4, 0.02), std({ color: 0x2b333d, roughness: 0.35, metalness: 0.6 }));
    topMesh.position.set(0, top - 0.025, -(near + depth / 2)); bench.add(topMesh);
    const inlay = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.12, depth - 0.1), std({ color: 0x1a2129, roughness: 0.25, metalness: 0.5 }));
    inlay.rotation.x = -Math.PI / 2; inlay.position.set(0, top + 0.001, -(near + depth / 2)); bench.add(inlay);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.012, 0.012), ledMat); edge.position.set(0, top - 0.035, -near + 0.012); bench.add(edge);
    const ped = new THREE.Mesh(new RoundedBoxGeometry(width * 0.7, top - 0.05, 0.16, 3, 0.03), std({ color: 0xdfe4ea, roughness: 0.5, metalness: 0.1 }));
    ped.position.set(0, (top - 0.05) / 2, -(near + depth * 0.65)); bench.add(ped);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(width * 0.8, 0.05, depth * 0.8, 3, 0.02), trimMat); foot.position.set(0, 0.025, -(near + depth / 2)); bench.add(foot);
    return { top, near, far, depth, width };
  }

  // Fundido para cambiar de sala
  const fade = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  fade.renderOrder = 999; scene.add(fade);
  let fadeTarget = 0;

  buildPanels({ 2: { w: 1.3, h: 1.05, y: 1.0 }, 6: { w: 1.3, h: 1.05, y: 1.0 }, 3: { w: 1.2, h: 0.95, y: 1.05 }, 5: { w: 1.2, h: 0.95, y: 1.05 } });

  return {
    shell, holo, code, bench, layoutBench, setSign, setDoorLabel, space,
    setWindows(windows) { buildPanels(windows); },
    openDoor() { doorTarget = 1; doorLight.material.color.setHex(0x00e676); },
    closeDoor(now = false) { doorTarget = 0; if (now) doorOpen = 0; doorLight.material.color.setHex(0xff3d3d); },
    fadeTo(v) { fadeTarget = v; },
    fadeValue: () => fade.material.opacity,
    update(dt, headPos) {
      space.update(dt);
      doorOpen += (doorTarget - doorOpen) * Math.min(1, dt * 2.2);
      leafL.position.x = -DOOR_W / 4 - doorOpen * (DOOR_W / 2 + 0.05); leafR.position.x = DOOR_W / 4 + doorOpen * (DOOR_W / 2 + 0.05);
      const m = fade.material; m.opacity += (fadeTarget - m.opacity) * Math.min(1, dt * 3.5); if (Math.abs(m.opacity - fadeTarget) < 0.01) m.opacity = fadeTarget;
      fade.visible = m.opacity > 0.005; if (headPos) fade.position.copy(headPos);
    },
  };
}
