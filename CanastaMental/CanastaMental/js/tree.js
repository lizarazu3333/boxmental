// Árbol de canastas: un poste con 8 aros a distintas alturas y direcciones.
import * as THREE from 'three';
import { canvasTex, fitFont } from './util.js';
import { RING_R, TUBE, POST_R } from './physics.js';

export const COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#00acc1', '#1e88e5', '#8e24aa', '#ec407a'];
const REACH = 1.3;                          // distancia del poste al centro del aro
const DIRS = [0, 3, 6, 1, 4, 7, 2, 5];      // vueltas de 135°: aros con altura parecida quedan separados

function netTex() {
  return canvasTex(512, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round';
    const n = 12, s = w / n, rows = 5, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let i = -1; i <= n; i++) { const o = (r % 2) * s / 2; c.beginPath(); c.moveTo(i * s + o, r * rh); c.lineTo(i * s + o + s / 2, (r + 1) * rh); c.lineTo(i * s + o + s, r * rh); c.stroke(); }
  }).tex;
}

export function drawChip(c, x, y, r, text, color) {
  c.save(); c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.lineWidth = r * 0.12; c.strokeStyle = '#fff'; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, text, r * 1.6, Math.round(r * 1.15), 900, 8);
  c.lineJoin = 'round'; c.lineWidth = r * 0.22; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(text, x, y + r * 0.05); c.fillStyle = '#fff'; c.fillText(text, x, y + r * 0.05); c.restore();
}

export class HoopTree extends THREE.Group {
  constructor() {
    super();
    this.hoops = []; this.top = 4;
    const paint = new THREE.MeshStandardMaterial({ color: 0xc06a80, roughness: 0.45, metalness: 0.1 });
    this.post = new THREE.Mesh(new THREE.CylinderGeometry(POST_R * 0.8, POST_R, 1, 20), paint); this.post.castShadow = true; this.add(this.post);
    this.cap = new THREE.Mesh(new THREE.SphereGeometry(POST_R * 0.85, 16, 10), paint); this.add(this.cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.03, 28), paint); base.position.y = 0.015; base.receiveShadow = true; this.add(base);
    for (let k = 0; k < 4; k++) {
      const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.22, 0); s.lineTo(0, 0.3);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), paint); m.position.y = 0.03; m.rotation.y = k * Math.PI / 2; m.castShadow = true; this.add(m);
    }
    const net = netTex();
    const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(0, -0.22, 0), new THREE.Vector3(0.22, 0.42, 0), new THREE.Vector3(REACH - 0.55, 0.42, 0), new THREE.Vector3(REACH - RING_R - 0.01, 0, 0));
    const armGeo = new THREE.TubeGeometry(curve, 36, 0.019, 10), ringGeo = new THREE.TorusGeometry(RING_R, TUBE, 12, 48);
    const prof = [[RING_R - 0.005, 0], [0.24, -0.12], [0.195, -0.25], [0.175, -0.34], [0.185, -0.42]].map(([x, y]) => new THREE.Vector2(x, y));
    const netGeo = new THREE.LatheGeometry(prof, 36);
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group(), a = DIRS[i] * Math.PI / 4 + Math.PI / 8; g.rotation.y = -a; this.add(g);
      const arm = new THREE.Mesh(armGeo, paint); arm.castShadow = true; g.add(arm);
      const mat = new THREE.MeshStandardMaterial({ color: COLORS[i], roughness: 0.35, metalness: 0.2, emissive: COLORS[i], emissiveIntensity: 0.35 });
      const ring = new THREE.Mesh(ringGeo, mat); ring.rotation.x = Math.PI / 2; ring.position.x = REACH; ring.castShadow = true; g.add(ring);
      const nm = new THREE.Mesh(netGeo, new THREE.MeshStandardMaterial({ map: net, alphaMap: null, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.9, emissive: 0x8899aa, emissiveIntensity: 0.35, emissiveMap: net }));
      nm.position.x = REACH; g.add(nm);
      const T = canvasTex(256, 256), sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.tex, transparent: true, depthWrite: false })); sign.scale.setScalar(0.36); sign.position.set(REACH - 0.52, 0.5, 0); g.add(sign);
      this.hoops.push({ i, g, a, ring, net: nm, mat, T, sign, pulse: 0, x: Math.cos(a) * REACH, y: 0, z: Math.sin(a) * REACH });
    }
    this.fit(1.6);
  }
  // Alturas según la estatura: la más baja queda un poco arriba de la cabeza.
  fit(headY) {
    this.headY = headY;
    this.hoops.forEach((h, i) => { h.y = headY + 0.22 + i * 0.235; h.g.position.y = h.y; });
    this.top = this.hoops[7].y + 0.25; this.post.scale.y = this.top; this.post.position.y = this.top / 2; this.cap.position.y = this.top;
  }
  setValues(vals) {
    vals.forEach((v, i) => { const { ctx, tex } = this.hoops[i].T; ctx.clearRect(0, 0, 256, 256); drawChip(ctx, 128, 128, 116, v.t, COLORS[i]); tex.needsUpdate = true; });
  }
  hit(i) { this.hoops[i].pulse = 1; }
  highlight(i) { this.hoops.forEach(h => { h.hot = h.i === i; }); }
  update(dt) {
    for (const h of this.hoops) {
      if (h.pulse > 0) h.pulse = Math.max(0, h.pulse - dt * 1.4);
      const w = Math.sin((1 - h.pulse) * 14) * h.pulse;
      h.net.scale.set(1 + w * 0.12, 1 + w * 0.22, 1 + w * 0.12);
      h.mat.emissiveIntensity = 0.35 + h.pulse * 1.6 + (h.hot ? 0.8 : 0); h.sign.scale.setScalar(0.36 * (1 + h.pulse * 0.5 + (h.hot ? 0.15 : 0)));
    }
  }
}
