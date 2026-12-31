// Tablero circular de casillas (Voronoi): cada número tiene su propia pieza, con relieve.
import * as THREE from 'three';
import { canvasTex } from './util.js';

export const RADIO = 1.0;
const TX = 2048, NAVY = '#14204a', BASE = new THREE.Color('#cfe0f7');
const PASOS = ['#ffd940', '#ffa62e', '#ff80b0'].map(c => new THREE.Color(c));
export function colorPaso(f, out = new THREE.Color()) { f = Math.min(1, Math.max(0, f)); return f < 0.5 ? out.copy(PASOS[0]).lerp(PASOS[1], f * 2) : out.copy(PASOS[1]).lerp(PASOS[2], f * 2 - 1); }

const cruz = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function recorta(poly, mx, my, nx, ny) {        // conserva el lado donde (p - m)·n <= 0
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = (a[0] - mx) * nx + (a[1] - my) * ny, db = (b[0] - mx) * nx + (b[1] - my) * ny;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function centro(p) { let A = 0, x = 0, y = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = a[0] * b[1] - b[0] * a[1]; A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; } return [x / (3 * A), y / (3 * A)]; }
export function voronoi(n, r = RADIO - 0.03) {
  const disco = Array.from({ length: 60 }, (_, k) => [Math.cos(k * Math.PI / 30) * r, Math.sin(k * Math.PI / 30) * r]);
  let s = Array.from({ length: n }, (_, k) => { const a = k * 2.39996 + Math.random() * 0.8, q = r * 0.96 * Math.sqrt((k + 0.5) / n); return [Math.cos(a) * q, Math.sin(a) * q]; }), polys;
  for (let it = 0; it < 7; it++) {
    polys = s.map((p, i) => { let q = disco; s.forEach((o, j) => { if (i !== j) q = recorta(q, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2, o[0] - p[0], o[1] - p[1]); }); return q; });
    if (it < 6) s = polys.map((q, i) => { const c = centro(q); return [c[0] * 0.8 + s[i][0] * 0.2, c[1] * 0.8 + s[i][1] * 0.2]; });
  }
  return { sitios: s, polys };
}
// Encoge un polígono convexo una distancia d
function encoge(poly, d) { let q = poly; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; q = recorta(q, a[0] - nx * d, a[1] - ny * d, nx, ny); } return q; }

export class Tablero extends THREE.Group {
  constructor() {
    super();
    this.giro = new THREE.Group(); this.add(this.giro);
    const metal = new THREE.MeshStandardMaterial({ color: 0x39415e, metalness: 0.85, roughness: 0.32 }), dark = new THREE.MeshStandardMaterial({ color: 0x10142a, metalness: 0.3, roughness: 0.6 });
    const back = new THREE.Mesh(new THREE.CylinderGeometry(RADIO + 0.05, RADIO + 0.05, 0.08, 72), dark); back.rotation.x = Math.PI / 2; back.position.z = -0.045; this.giro.add(back);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(RADIO + 0.055, 0.055, 20, 96), metal); aro.position.z = 0.005; this.giro.add(aro);
    this.nl = 48; this.luces = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), this.nl);
    const m = new THREE.Matrix4(); for (let k = 0; k < this.nl; k++) { const a = k / this.nl * Math.PI * 2; m.makeTranslation(Math.cos(a) * (RADIO + 0.055), Math.sin(a) * (RADIO + 0.055), 0.06); this.luces.setMatrixAt(k, m); this.luces.setColorAt(k, new THREE.Color(1, 1, 1)); }
    this.giro.add(this.luces);
    // Base: dos brazos y pie
    this.base = new THREE.Group(); this.add(this.base);
    for (const s of [-1, 1]) { const eje = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 20), metal); eje.rotation.z = Math.PI / 2; eje.position.x = s * (RADIO + 0.17); this.add(eje); }
    this.brazos = [-1, 1].map(s => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1, 24), metal); b.position.x = s * (RADIO + 0.26); this.base.add(b); return b; });
    this.t = canvasTex(TX, TX); this.t.tex.anisotropy = 8;
    this.mat = new THREE.MeshStandardMaterial({ map: this.t.tex, vertexColors: true, roughness: 0.8, metalness: 0, envMapIntensity: 0.35, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.giro.add(this.mesh);
    // contorno de la casilla a la que se apunta
    this.mira = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x00b8d4, toneMapped: false, side: THREE.DoubleSide })); this.mira.visible = false; this.giro.add(this.mira);
    this.celdas = []; this.anim = null; this.t0 = 0; this.fiesta = 0; this.apuntada = -1;
  }
  altura(y) { this.position.y = y; this.brazos.forEach(b => { b.scale.y = y + 0.05; b.position.y = -y / 2; }); }
  poner(valores, texto) {
    const { sitios, polys } = voronoi(valores.length), c = this.t.ctx, k = TX / (2 * RADIO);
    c.fillStyle = '#fff'; c.fillRect(0, 0, TX, TX); c.fillStyle = NAVY; c.textAlign = 'center'; c.textBaseline = 'middle';
    const pos = [], nor = [], uv = [], col = []; this.celdas = [];
    const P = (x, y, z, nx, ny, nz, blanco) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(blanco ? 0.002 : 0.5 + x / (2 * RADIO), blanco ? 0.002 : 0.5 + y / (2 * RADIO)); col.push(BASE.r, BASE.g, BASE.b); };
    valores.forEach((v, i) => {
      const ext = encoge(polys[i], 0.007), int = encoge(polys[i], 0.022), ce = centro(int), ini = pos.length / 3;
      const cel = { v, texto: texto(v), c: ce, ini, base: BASE.clone(), z: 0, zt: 0, poly: int };
      for (let j = 0; j < int.length; j++) { const a = int[j], b = int[(j + 1) % int.length]; P(ce[0], ce[1], 0.034, 0, 0, 1); P(a[0], a[1], 0.034, 0, 0, 1); P(b[0], b[1], 0.034, 0, 0, 1); }
      // bisel y canto
      for (let j = 0; j < ext.length; j++) {
        const a = ext[j], b = ext[(j + 1) % ext.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
        P(a[0], a[1], 0.022, nx * 0.6, ny * 0.6, 0.8, 1); P(b[0], b[1], 0.022, nx * 0.6, ny * 0.6, 0.8, 1); P(ce[0], ce[1], 0.031, 0, 0, 1, 1);
        P(a[0], a[1], -0.01, nx, ny, 0, 1); P(b[0], b[1], -0.01, nx, ny, 0, 1); P(b[0], b[1], 0.022, nx, ny, 0, 1);
        P(a[0], a[1], -0.01, nx, ny, 0, 1); P(b[0], b[1], 0.022, nx, ny, 0, 1); P(a[0], a[1], 0.022, nx, ny, 0, 1);
      }
      cel.fin = pos.length / 3;
      let inr = 9; for (let j = 0; j < int.length; j++) { const a = int[j], b = int[(j + 1) % int.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 1e-6) inr = Math.min(inr, Math.abs(cruz(a, b, ce)) / l); }
      let fs = inr * 1.25 * k; c.font = `800 ${fs}px system-ui, Roboto, sans-serif`; const w = c.measureText(cel.texto).width, mx = inr * 1.72 * k; if (w > mx) fs *= mx / w;
      c.font = `800 ${Math.round(fs)}px system-ui, Roboto, sans-serif`; c.fillText(cel.texto, TX / 2 + ce[0] * k, TX / 2 - ce[1] * k + fs * 0.05);
      this.celdas.push(cel);
    });
    this.t.tex.needsUpdate = true; this.sitios = sitios;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.mesh.geometry.dispose(); this.mesh.geometry = g; this.z0 = Float32Array.from(pos); this.apunta(-1);
  }
  // Gira el tablero y cambia los números a la mitad del giro
  cambiar(valores, texto, enMedio, alFinal) { this.anim = { t: 0, valores, texto, enMedio, alFinal, puesto: false }; }
  indice(v) { return this.celdas.findIndex(c => c.v === v); }
  // Casilla en un punto (coordenadas del tablero); margen: cuánto se perdona fuera del aro
  en(x, y, margen = 0) { if (Math.hypot(x, y) > RADIO - 0.03 + margen) return -1; let b = -1, m = 9; this.sitios.forEach((s, i) => { const d = Math.hypot(s[0] - x, s[1] - y); if (d < m) { m = d; b = i; } }); return b; }
  _pinta(i, c) { const cel = this.celdas[i], a = this.mesh.geometry.attributes.color; for (let k = cel.ini; k < cel.fin; k++) a.setXYZ(k, c.r, c.g, c.b); a.needsUpdate = true; }
  color(i, c) { this.celdas[i].base.copy(c); this._pinta(i, c); }
  hundir(i, z) { this.celdas[i].zt = z; }
  destello(i, hex, s = 1) { this.celdas[i].flash = { c: new THREE.Color(hex), t: s, s }; }
  brillar(i) { this.celdas.forEach((c, k) => { c.brilla = k === i; if (k !== i && !c.flash) this._pinta(k, c.base); }); }
  atenuar(dejar) { const g = new THREE.Color('#56648a'); this.celdas.forEach((c, i) => { if (!c.hecha && !dejar.includes(i)) { c.tenue = true; this.color(i, g); } }); }
  restaurar() { this.celdas.forEach((c, i) => { c.brilla = false; if (c.tenue) { c.tenue = false; this.color(i, BASE); } else this._pinta(i, c.base); }); }
  apunta(i) {
    if (i === this.apuntada && i >= 0) return false; this.apuntada = i; this.mira.visible = i >= 0; if (i < 0) return false;
    const a = this.celdas[i].poly, b = encoge(a, 0.012), ce = this.celdas[i].c, p = [];
    const fuera = a.map(q => { const d = Math.hypot(q[0] - ce[0], q[1] - ce[1]); const f = 1 + 0.012 / d; return [ce[0] + (q[0] - ce[0]) * f, ce[1] + (q[1] - ce[1]) * f]; });
    const dentro = a.map(q => { const d = Math.hypot(q[0] - ce[0], q[1] - ce[1]); const f = 1 - 0.008 / d; return [ce[0] + (q[0] - ce[0]) * f, ce[1] + (q[1] - ce[1]) * f]; });
    for (let j = 0; j < a.length; j++) { const n = (j + 1) % a.length, z = 0.04; p.push(...fuera[j], z, ...fuera[n], z, ...dentro[n], z, ...fuera[j], z, ...dentro[n], z, ...dentro[j], z); }
    this.mira.geometry.dispose(); this.mira.geometry = new THREE.BufferGeometry(); this.mira.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.mira.position.z = this.celdas[i].z; return true;
  }
  update(dt) {
    this.t0 += dt; this.fiesta = Math.max(0, this.fiesta - dt);
    const A = this.anim; if (A) {
      A.t += dt; const h = 0.42; if (A.t < h) { const u = A.t / h; this.giro.rotation.y = u * u * Math.PI / 2; }
      else { if (!A.puesto) { A.puesto = true; this.poner(A.valores, A.texto); A.enMedio && A.enMedio(); } const u = Math.min(1, (A.t - h) / h); this.giro.rotation.y = -Math.PI / 2 * (1 - u) ** 2; if (u >= 1) { this.giro.rotation.y = 0; this.anim = null; A.alFinal && A.alFinal(); } }
    }
    const c = new THREE.Color(); this._lt = (this._lt || 0) + dt;
    if (this._lt > 0.07) { this._lt = 0; const f = Math.floor(this.t0 * (this.fiesta ? 14 : 3)); for (let k = 0; k < this.nl; k++) { const on = (k + f) % 4 === 0; if (this.fiesta) c.setHSL(((k + f) % 12) / 12, 1, 0.6); else c.set(on ? '#ffffff' : '#2a6f9e'); this.luces.setColorAt(k, c); } this.luces.instanceColor.needsUpdate = true; }
    const pa = this.mesh.geometry.attributes.position; let mov = false;
    this.celdas.forEach((q, i) => {
      if (Math.abs(q.zt - q.z) > 0.0002) { q.z += (q.zt - q.z) * Math.min(1, dt * 14); for (let k = q.ini; k < q.fin; k++) pa.array[k * 3 + 2] = this.z0[k * 3 + 2] + q.z; mov = true; }
      if (q.flash) { q.flash.t -= dt; const u = Math.max(0, q.flash.t / q.flash.s); this._pinta(i, c.copy(q.base).lerp(q.flash.c, Math.min(1, u * 2))); if (u <= 0) q.flash = null; }
      else if (q.brilla) this._pinta(i, c.copy(q.base).lerp(PASOS[0], 0.5 + 0.5 * Math.sin(this.t0 * 6)));
    });
    if (mov) pa.needsUpdate = true;
  }
}

// ---------- Dardo ---------- (la punta está en el origen y apunta hacia -Z)
const mats = {};
export function hacerDardo(color = 0x00a6b8) {
  const g = new THREE.Group(), M = mats[color] || (mats[color] = { a: new THREE.MeshStandardMaterial({ color: 0xdfe5ee, metalness: 0.9, roughness: 0.25 }), b: new THREE.MeshStandardMaterial({ color: 0x8b93a7, metalness: 0.85, roughness: 0.35 }), c: new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.25 }), d: new THREE.MeshStandardMaterial({ color: 0x20243a, roughness: 0.6 }) });
  const cil = (r1, r2, l, z, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 14), m); o.rotation.x = Math.PI / 2; o.position.z = z + l / 2; o.castShadow = true; g.add(o); };
  cil(0.0042, 0.0008, 0.04, 0, M.a); cil(0.0085, 0.0048, 0.018, 0.04, M.b); cil(0.0085, 0.0085, 0.05, 0.058, M.b); for (let k = 0; k < 4; k++) cil(0.0094, 0.0094, 0.005, 0.063 + k * 0.011, M.d); cil(0.0045, 0.0075, 0.05, 0.108, M.d);
  const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(0.026, 0.016); f.lineTo(0.03, 0.05); f.lineTo(0, 0.058); const fg = new THREE.ShapeGeometry(f);
  for (let k = 0; k < 4; k++) { const h = new THREE.Group(), o = new THREE.Mesh(fg, M.c); o.rotation.x = Math.PI / 2; o.castShadow = true; h.add(o); h.position.z = 0.142; h.rotation.z = k * Math.PI / 2 + Math.PI / 4; g.add(h); }
  g.scale.setScalar(1.25); return g;
}
