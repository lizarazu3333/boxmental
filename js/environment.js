// Gimnasio de box: el jugador está parado sobre el ring (y = 0); el piso del gimnasio está 0.6 m abajo.
import * as THREE from 'three';
import { canvasTex, fitFont, roundRect, lambert } from './util.js';

const GYM_Y = -0.6, ROOM = 10, WALL_H = 6.6, RING = 3.0; // RING = medio lado del ring

function brickTex() {
  return canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#6b5a50'; c.fillRect(0, 0, w, h);
    const bh = 32, bw = 85;
    for (let r = 0; r < h / bh; r++) {
      const off = (r % 2) * bw / 2;
      for (let x = -bw; x < w + bw; x += bw) {
        const v = 0.75 + Math.random() * 0.35;
        c.fillStyle = `rgb(${Math.floor(150 * v)},${Math.floor(62 * v)},${Math.floor(45 * v)})`;
        c.fillRect(x + off + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, [6, 2.2]).tex;
}
function woodTex() {
  return canvasTex(512, 512, (c, w, h) => {
    const ph = 64;
    for (let r = 0; r < h / ph; r++) {
      const v = 0.8 + Math.random() * 0.3;
      c.fillStyle = `rgb(${Math.floor(150 * v)},${Math.floor(100 * v)},${Math.floor(58 * v)})`; c.fillRect(0, r * ph, w, ph - 2);
      c.fillStyle = 'rgba(40,20,5,0.6)'; c.fillRect(0, r * ph + ph - 2, w, 2);
      const cut = Math.random() * w; c.fillRect(cut, r * ph, 2, ph);
      for (let k = 0; k < 14; k++) { c.strokeStyle = `rgba(60,30,10,${0.08 + Math.random() * 0.1})`; c.beginPath(); const y = r * ph + Math.random() * ph; c.moveTo(0, y); c.bezierCurveTo(w / 3, y + 6, 2 * w / 3, y - 6, w, y); c.stroke(); }
    }
  }, [10, 10]).tex;
}
function matTex() {
  return canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#1b4f9c'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 20000; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    c.strokeStyle = '#ffffff'; c.lineWidth = 14; c.strokeRect(30, 30, w - 60, h - 60);
    c.beginPath(); c.arc(w / 2, h / 2, 230, 0, Math.PI * 2); c.lineWidth = 10; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.92)'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 120px system-ui, sans-serif'; c.fillText('BOX', w / 2, h / 2 - 60);
    c.font = '900 96px system-ui, sans-serif'; c.fillText('MENTAL', w / 2, h / 2 + 60);
    c.font = '700 34px system-ui, sans-serif'; c.fillText('discalculiaclub.com', w / 2, h / 2 + 150);
    // esquinas roja y azul
    c.fillStyle = '#c62828'; c.beginPath(); c.moveTo(30, 30); c.lineTo(190, 30); c.lineTo(30, 190); c.fill();
    c.fillStyle = '#0d2f6b'; c.beginPath(); c.moveTo(w - 30, h - 30); c.lineTo(w - 190, h - 30); c.lineTo(w - 30, h - 190); c.fill();
  }).tex;
}
function apronTex() {
  return canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#a3141c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#111'; c.fillRect(0, h - 14, w, 14);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 64px system-ui, sans-serif';
    c.fillText('BOX MENTAL  •  DISCALCULIA CLUB', w / 2, h / 2);
  }).tex;
}
function posterTex(top, big, sub, bg, fg) {
  return canvasTex(512, 768, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.15)'; for (let i = 0; i < 4000; i++) c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    c.strokeStyle = fg; c.lineWidth = 12; c.strokeRect(18, 18, w - 36, h - 36);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, top, w - 80, 54, 800); c.fillText(top, w / 2, 100);
    // dos guantes estilizados
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w / 2 + s * 95, 300, 70, 85, s * 0.3, 0, Math.PI * 2); c.fill(); c.fillRect(w / 2 + s * 95 - 40, 360, 80, 70); }
    c.fillStyle = bg; c.font = '900 60px system-ui, sans-serif'; c.fillText('VS', w / 2, 305);
    c.fillStyle = fg;
    const lines = big.split('\n'); lines.forEach((l, k) => { fitFont(c, l, w - 70, 90, 900); c.fillText(l, w / 2, 510 + k * 92); });
    fitFont(c, sub, w - 80, 36, 600); c.fillText(sub, w / 2, h - 70);
  }).tex;
}
function bannerTex(text, bg = '#111', fg = '#f5c518') {
  return canvasTex(1024, 192, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, text, w - 80, 100, 900); c.fillText(text, w / 2, h / 2 + 4);
  }).tex;
}

export function buildGym(scene) {
  const g = new THREE.Group(); scene.add(g);
  scene.background = new THREE.Color(0x1c1714);
  scene.fog = new THREE.Fog(0x1c1714, 12, 26);

  // Luces
  g.add(new THREE.HemisphereLight(0xfff1e0, 0x3a2a20, 1.4));
  const amb = new THREE.AmbientLight(0xffffff, 0.35); g.add(amb);
  const spot = new THREE.SpotLight(0xfff4e0, 14, 0, 0.8, 0.7, 0); spot.position.set(0, 5.5, 0); spot.target.position.set(0, 0, 0);
  g.add(spot, spot.target);
  const dir = new THREE.DirectionalLight(0xbfd8ff, 0.6); dir.position.set(-6, 5, 3); g.add(dir);

  // Piso y paredes
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM * 2, ROOM * 2), lambert(0xffffff, { map: woodTex() }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = GYM_Y; g.add(floor);
  const wallMat = lambert(0xffffff, { map: brickTex() });
  for (const [x, z, ry] of [[0, -ROOM, 0], [-ROOM, 0, Math.PI / 2], [ROOM, 0, -Math.PI / 2], [0, ROOM, Math.PI]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(ROOM * 2, WALL_H), wallMat); w.position.set(x, GYM_Y + WALL_H / 2, z); w.rotation.y = ry; g.add(w);
    const base = new THREE.Mesh(new THREE.PlaneGeometry(ROOM * 2, 0.9), lambert(0x2a2a2a)); base.position.set(x, GYM_Y + 0.45, z); base.rotation.y = ry;
    base.position.x -= Math.sin(ry) * 0.01; base.position.z += Math.cos(ry) * 0.01; g.add(base);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM * 2, ROOM * 2), lambert(0x1e1b19)); ceil.rotation.x = Math.PI / 2; ceil.position.y = GYM_Y + WALL_H; g.add(ceil);
  const beamMat = lambert(0x34302c);
  for (let x = -8; x <= 8; x += 4) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, ROOM * 2), beamMat); b.position.set(x, GYM_Y + WALL_H - 0.2, 0); g.add(b); }

  // Ventanas altas con luz de día
  const winMat = new THREE.MeshBasicMaterial({ color: 0xcfe6ff });
  const frameMat = lambert(0x222222);
  for (const x of [-6, -2, 2, 6]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), winMat); win.position.set(x, GYM_Y + 4.8, -ROOM + 0.02); g.add(win);
    for (const dx of [-0.55, 0, 0.55]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.05), frameMat); bar.position.set(x + dx, GYM_Y + 4.8, -ROOM + 0.05); g.add(bar); }
    const hb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.05), frameMat); hb.position.set(x, GYM_Y + 4.8, -ROOM + 0.05); g.add(hb);
  }

  // ---------- Ring ----------
  const apron = apronTex();
  const platform = new THREE.Mesh(new THREE.BoxGeometry(RING * 2 + 0.4, -GYM_Y, RING * 2 + 0.4),
    [lambert(0xffffff, { map: apron }), lambert(0xffffff, { map: apron }), lambert(0x1b4f9c), lambert(0x111111), lambert(0xffffff, { map: apron }), lambert(0xffffff, { map: apron })]);
  platform.position.y = GYM_Y / 2; g.add(platform);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(RING * 2 + 0.4, RING * 2 + 0.4), lambert(0xd0d0d0, { map: matTex() }));
  mat.rotation.x = -Math.PI / 2; mat.position.y = 0.003; g.add(mat);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: 0.8, roughness: 0.3 });
  const corners = [[-RING, -RING, 0xc62828], [RING, -RING, 0xf2f2f2], [RING, RING, 0x1e4fb5], [-RING, RING, 0xf2f2f2]];
  for (const [x, z, col] of corners) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 14), postMat); p.position.set(x, 0.8, z); g.add(p);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.3, 0.24), lambert(col)); pad.position.set(x * 0.985, 0.85, z * 0.985); pad.rotation.y = Math.PI / 4; g.add(pad);
  }
  const ropeCols = [0xc62828, 0xf2f2f2, 0xf2f2f2, 0x1e4fb5];
  [0.38, 0.72, 1.06, 1.4].forEach((h, k) => {
    const rm = new THREE.MeshStandardMaterial({ color: ropeCols[k], roughness: 0.5 });
    for (const [x, z, rot] of [[0, -RING, 0], [0, RING, 0], [-RING, 0, Math.PI / 2], [RING, 0, Math.PI / 2]]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, RING * 2, 8), rm);
      r.rotation.z = Math.PI / 2; r.rotation.y = rot; r.position.set(x, h, z); g.add(r);
    }
  });
  // escalones
  for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2 * (k + 1), 0.35), lambert(0x3a3a3a)); st.position.set(-RING - 0.9 + k * 0.0, GYM_Y + 0.1 * (k + 1), RING + 0.9 - k * 0.35); st.rotation.y = Math.PI / 4; g.add(st); }

  // Estructura de luces sobre el ring
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.7, roughness: 0.4 });
  const TY = 4.3;
  for (const [x, z, sx, sz] of [[0, -2.4, 4.8, 0.12], [0, 2.4, 4.8, 0.12], [-2.4, 0, 0.12, 4.8], [2.4, 0, 0.12, 4.8]]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.12, sz), trussMat); t.position.set(x, TY, z); g.add(t);
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.3, 14), trussMat); housing.position.set(x, TY - 0.2, z); g.add(housing);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.2, 18), lampMat); lens.rotation.x = Math.PI / 2; lens.position.set(x, TY - 0.36, z); g.add(lens);
  }
  for (const [x, z] of [[-2.4, -2.4], [2.4, 2.4]]) { const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, WALL_H + GYM_Y - TY, 4), trussMat); cable.position.set(x, (TY + WALL_H + GYM_Y) / 2, z); g.add(cable); }

  // ---------- Decoración ----------
  const posters = [
    posterTex('GRAN PELEA', 'TÚ\nvs LOS NÚMEROS', 'Esta noche • Arena Mental', '#f2c14e', '#1a1a1a'),
    posterTex('CAMPEONATO', 'CÁLCULO\nMENTAL', '10 niveles • Sin rendirse', '#c62828', '#fff5e1'),
    posterTex('REVANCHA', 'TABLAS\nDEL 7', 'Entrena todos los días', '#1e3a6b', '#f2c14e'),
    posterTex('TÍTULO MUNDIAL', 'LEYENDA\nNIVEL 10', 'Ecuaciones • Final', '#2e2e2e', '#e8e8e8'),
  ];
  const posterSpots = [[-5.5, -ROOM + 0.03, 0], [5.5, -ROOM + 0.03, 0], [-ROOM + 0.03, -4, Math.PI / 2], [ROOM - 0.03, 4, -Math.PI / 2],
    [-ROOM + 0.03, 4, Math.PI / 2], [ROOM - 0.03, -4, -Math.PI / 2], [-3, ROOM - 0.03, Math.PI], [3, ROOM - 0.03, Math.PI]];
  posterSpots.forEach(([x, z, ry], k) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), new THREE.MeshLambertMaterial({ map: posters[k % 4] }));
    p.position.set(x, GYM_Y + 2.4, z); p.rotation.y = ry; g.add(p);
  });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), new THREE.MeshLambertMaterial({ map: bannerTex('EL QUE PRACTICA, GANA') }));
  banner.position.set(0, GYM_Y + 3.3, -ROOM + 0.04); g.add(banner);
  const banner2 = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshLambertMaterial({ map: bannerTex('CADA ERROR ES UN ENTRENAMIENTO', '#a3141c', '#ffffff') }));
  banner2.position.set(0, GYM_Y + 4.6, ROOM - 0.04); banner2.rotation.y = Math.PI; g.add(banner2);

  // Reloj
  const clock = canvasTex(256, 256, (c) => {
    c.fillStyle = '#f5f5f5'; c.beginPath(); c.arc(128, 128, 120, 0, Math.PI * 2); c.fill(); c.lineWidth = 12; c.strokeStyle = '#222'; c.stroke();
    c.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.fillRect(128 + Math.sin(a) * 96 - 4, 128 - Math.cos(a) * 96 - 10, 8, 20); }
    c.lineWidth = 8; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 60); c.stroke(); c.beginPath(); c.moveTo(128, 128); c.lineTo(180, 140); c.stroke();
  });
  const clk = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.MeshLambertMaterial({ map: clock.tex })); clk.position.set(ROOM - 0.04, GYM_Y + 4.2, 0); clk.rotation.y = -Math.PI / 2; g.add(clk);

  // Sacos de entrenamiento al fondo (lado izquierdo)
  const bagMat = lambert(0x3b2a20), bagMat2 = lambert(0x8e1b1b), chainMat = lambert(0x888888);
  for (let k = 0; k < 4; k++) {
    const x = -ROOM + 1.3, z = -4.5 + k * 3;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.1, 16), k % 2 ? bagMat : bagMat2); b.position.set(x, GYM_Y + 1.5, z); g.add(b);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, WALL_H - 2.05, 4), chainMat); ch.position.set(x, GYM_Y + 2.05 + (WALL_H - 2.05) / 2, z); g.add(ch);
  }
  // Pera de velocidad
  const board = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 20), lambert(0x5a3a22)); board.position.set(-ROOM + 0.6, GYM_Y + 2.3, 6.5); g.add(board);
  const pera = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), lambert(0xb71c1c)); pera.scale.y = 1.4; pera.position.set(-ROOM + 0.6, GYM_Y + 2.05, 6.5); g.add(pera);
  // Banca y pesas (al fondo)
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.4), lambert(0x222222)); bench.position.set(4, GYM_Y + 0.45, ROOM - 1.4); g.add(bench);
  for (const dx of [-0.6, 0.6]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.35), lambert(0x555555)); leg.position.set(4 + dx, GYM_Y + 0.2, ROOM - 1.4); g.add(leg); }
  const rack = new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 0.5), lambert(0x333333)); rack.position.set(-3, GYM_Y + 0.7, ROOM - 0.6); g.add(rack);
  const dbMat = lambert(0x1a1a1a);
  for (let k = 0; k < 6; k++) { const db = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 12), dbMat); db.rotation.z = Math.PI / 2; db.position.set(-3.8 + k * 0.32, GYM_Y + 0.82, ROOM - 0.6); g.add(db); }
  // Casilleros
  const lockerTex = canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = '#4a6b7a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2c4250'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#2c4250'; for (let y = 40; y < 140; y += 18) c.fillRect(60, y, w - 120, 8); c.fillRect(w - 50, h / 2, 14, 50);
  }).tex;
  for (let k = 0; k < 8; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.9, 0.5), [lambert(0x3e5a68), lambert(0x3e5a68), lambert(0x3e5a68), lambert(0x3e5a68), lambert(0xffffff, { map: lockerTex }), lambert(0x3e5a68)]); l.position.set(-ROOM + 1.4 + k * 0.52, GYM_Y + 0.95, ROOM - 0.3); l.rotation.y = Math.PI; g.add(l); }
  // Guantes colgados en la pared
  const hookGloveMat = lambert(0xc8102e), hookGloveMat2 = lambert(0x1e4fb5);
  for (let k = 0; k < 5; k++) { const gl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), k % 2 ? hookGloveMat2 : hookGloveMat); gl.scale.set(0.85, 1.1, 0.7); gl.position.set(ROOM - 0.12, GYM_Y + 1.8, 6 - k * 0.4); g.add(gl); }

  // ---------- Público en gradas (lado derecho) ----------
  const tiers = 4, perRow = 14;
  for (let t = 0; t < tiers; t++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1, 0.45 * (t + 1), 9), lambert(0x2f2f35)); step.position.set(5.2 + t * 1, GYM_Y + 0.225 * (t + 1), 0); g.add(step);
  }
  const n = tiers * perRow;
  const bodyG = new THREE.CapsuleGeometry(0.17, 0.32, 4, 8), headG = new THREE.SphereGeometry(0.12, 10, 8);
  const bodies = new THREE.InstancedMesh(bodyG, new THREE.MeshLambertMaterial(), n);
  const heads = new THREE.InstancedMesh(headG, new THREE.MeshLambertMaterial(), n);
  const shirt = [0xc62828, 0x1e4fb5, 0xf2c14e, 0x2e7d32, 0xeeeeee, 0x6a1b9a, 0xef6c00, 0x263238];
  const skin = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const base = [], m4 = new THREE.Matrix4(), col = new THREE.Color();
  let i = 0;
  for (let t = 0; t < tiers; t++) for (let k = 0; k < perRow; k++) {
    const x = 5.2 + t * 1, y = GYM_Y + 0.45 * (t + 1), z = -4 + k * (8 / (perRow - 1)) + (Math.random() - 0.5) * 0.2;
    base.push({ x, y, z, ph: Math.random() * Math.PI * 2 });
    bodies.setColorAt(i, col.setHex(shirt[(Math.random() * shirt.length) | 0]));
    heads.setColorAt(i, col.setHex(skin[(Math.random() * skin.length) | 0]));
    i++;
  }
  g.add(bodies, heads);
  let excite = 0;
  function updateCrowd(time, dt) {
    excite = Math.max(0, excite - dt * 0.6);
    for (let j = 0; j < n; j++) {
      const b = base[j];
      const bob = Math.sin(time * 2 + b.ph) * 0.01 + Math.max(0, Math.sin(time * 12 + b.ph)) * 0.12 * excite;
      m4.makeTranslation(b.x, b.y + 0.33 + bob, b.z); bodies.setMatrixAt(j, m4);
      m4.makeTranslation(b.x, b.y + 0.72 + bob, b.z); heads.setMatrixAt(j, m4);
    }
    bodies.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
  }
  updateCrowd(0, 0);
  return { update: updateCrowd, cheer: (amount = 1) => { excite = Math.min(1.5, excite + amount); } };
}
