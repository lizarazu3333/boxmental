// Salas: decoración, objetos para agarrar, candado de ruedas, máquina de funciones y constelaciones.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, fitFont, roundRect } from './util.js';
import { Button } from './ui.js';
import { figPoints, dispTerm } from './patterns.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const CYAN = 0x2ee6ff;
export const COLOR_HEX = { rojo: 0xe53935, azul: 0x1e88e5, verde: 0x43a047, amarillo: 0xfdd835, morado: 0x8e24aa, naranja: 0xfb8c00 };
const metal = () => std({ color: 0xb9c0c8, roughness: 0.25, metalness: 0.9 });
const dark = () => std({ color: 0x252c35, roughness: 0.4, metalness: 0.6 });

function labelTex(text, { w = 256, h = 160, bg = '#0b1a2a', fg = '#e0f7fa', border = '#4dd0e1', size = 110 } = {}) {
  const t = canvasTex(w, h, (c) => {
    c.fillStyle = bg; roundRect(c, 4, 4, w - 8, h - 8, 22); c.fill();
    c.strokeStyle = border; c.lineWidth = 7; roundRect(c, 6, 6, w - 12, h - 12, 20); c.stroke();
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, text, w - 34, size, 800); c.fillText(text, w / 2, h / 2 + 4);
  });
  return t.tex;
}
const gapLabel = (term) => (typeof term === 'string' && term.startsWith('c:') ? '' : dispTerm(term));

// ======================================================================
//  OBJETOS QUE SE AGARRAN
// ======================================================================
export class Grabbable {
  constructor(kind, value, { visual = false, maxVal = 10 } = {}) {
    this.kind = kind; this.value = value; this.enabled = true; this.hover = false; this.state = 'tray'; this.onClick = null;
    this.group = new THREE.Group();
    const isColor = typeof value === 'string' && value.startsWith('c:');
    const colorHex = isColor ? COLOR_HEX[value.slice(2)] : (kind === 'tube' ? 0x26c6da : 0x00b8d4);
    this.glowMats = [];
    if (kind === 'tube') {
      const glass = std({ color: 0xe8f6ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false });
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.2, 24, 1, true), glass); tube.position.y = 0.1; this.group.add(tube);
      const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.028, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glass); this.group.add(bottom);
      const lvl = isColor ? 0.75 : (visual && typeof value === 'number' ? Math.max(0.08, Math.min(1, value / maxVal)) : 0.7);
      const liqMat = std({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.35, roughness: 0.2, transparent: true, opacity: 0.9 });
      const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.19 * lvl, 20), liqMat); liq.position.y = 0.005 + 0.095 * lvl; this.group.add(liq);
      const liqB = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), liqMat); liqB.position.y = 0.005; this.group.add(liqB);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.025, 20), std({ color: 0x37474f, roughness: 0.5 })); cap.position.y = 0.21; this.group.add(cap);
      this.glowMats.push(liqMat);
      if (!isColor) { const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.047), new THREE.MeshBasicMaterial({ map: labelTex(dispTerm(value), { w: 256, h: 160 }) })); tag.position.set(0, 0.26, 0); this.group.add(tag); this.tag = tag; }
      this.proxy = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), new THREE.MeshBasicMaterial({ visible: false })); this.proxy.position.y = 0.13;
    } else { // cartucho de datos
      const shellMat = std({ color: 0xdfe5eb, roughness: 0.35, metalness: 0.4 });
      const body = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.14, 0.026, 3, 0.008), shellMat); body.position.y = 0.07; this.group.add(body);
      const edgeMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.012, 0.028), edgeMat); edge.position.y = 0.137; this.group.add(edge);
      const pins = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.01), std({ color: 0xffc107, metalness: 0.9, roughness: 0.3 })); pins.position.y = 0.002; this.group.add(pins);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.07), new THREE.MeshBasicMaterial({ map: isColor ? labelTex('', { bg: '#' + colorHex.toString(16).padStart(6, '0'), border: '#ffffff' }) : labelTex(dispTerm(value), { w: 256, h: 220, size: 120 }) }));
      scr.position.set(0, 0.075, 0.0135); this.group.add(scr);
      this.glowMats.push(edgeMat); this.edgeBase = colorHex;
      this.proxy = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.06), new THREE.MeshBasicMaterial({ visible: false })); this.proxy.position.y = 0.07;
    }
    this.group.add(this.proxy);
    this.mesh = this.proxy; this.proxy.userData.button = this;
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(kind === 'tube' ? 0.045 : 0.08, 0.004, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0 }));
    this.halo.rotation.x = Math.PI / 2; this.halo.position.y = 0.003; this.group.add(this.halo);
    this.home = new THREE.Vector3(); this.homeParent = null;
    this.anim = null;
  }
  set(props) { Object.assign(this, props); this.halo.material.opacity = this.hover ? 0.95 : 0; }
  flash(color) { this.glowMats.forEach(m => { if (m.emissive) { m.emissive.setHex(color); m.emissiveIntensity = 1.2; } else m.color.setHex(color); }); this._flashT = 0.6; this._flashColor = color; }
  update(dt) {
    if (this._flashT > 0) { this._flashT -= dt; if (this._flashT <= 0) this.glowMats.forEach(m => { if (m.emissive) { m.emissiveIntensity = 0.35; } }); }
    if (this.anim) {
      const a = this.anim; a.t = Math.min(1, a.t + dt / a.dur); const e = 1 - Math.pow(1 - a.t, 3);
      this.group.position.lerpVectors(a.from, a.to, e); this.group.position.y += Math.sin(Math.PI * e) * a.arc;
      this.group.quaternion.slerpQuaternions(a.q0, a.q1, e);
      if (a.t >= 1) { this.anim = null; a.done && a.done(); }
    }
  }
  flyTo(parent, localPos, dur = 0.45, arc = 0.08, done) {
    parent.attach(this.group);
    this.anim = { t: 0, dur, arc, from: this.group.position.clone(), to: localPos.clone(), q0: this.group.quaternion.clone(), q1: new THREE.Quaternion(), done };
  }
}

// ======================================================================
//  CANDADO DE RUEDAS
// ======================================================================
export class DialLock {
  constructor(nWheels, api) {
    this.n = nWheels; this.vals = Array(nWheels).fill(0); this.api = api; this.buttons = [];
    this.group = new THREE.Group();
    const face = new THREE.Group(); face.rotation.x = -0.55; this.group.add(face); this.face = face;
    const ww = 0.075, totalW = nWheels * ww + 0.08;
    const box = new THREE.Mesh(new RoundedBoxGeometry(totalW + 0.06, 0.34, 0.07, 4, 0.02), dark()); box.position.set(0, 0, -0.04); face.add(box);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(totalW, 0.11), new THREE.MeshBasicMaterial({ color: 0x05121d })); plate.position.z = -0.004; face.add(plate);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.02, 0.006, 0.006), new THREE.MeshBasicMaterial({ color: CYAN })); glow.position.set(0, 0.165, -0.004); face.add(glow); this.glow = glow;
    const maskMat = new THREE.MeshBasicMaterial({ color: 0x05121d, transparent: true, opacity: 0.86 });
    for (const s of [-1, 1]) {
      const mask = new THREE.Mesh(new THREE.PlaneGeometry(totalW, 0.045), maskMat); mask.position.set(0, s * 0.047, 0.022); face.add(mask);
      const line = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0xffd54f })); line.position.set(0, s * 0.024, 0.023); face.add(line);
      this.selLines = (this.selLines || []).concat(line);
    }
    this.wheels = [];
    for (let i = 0; i < nWheels; i++) {
      const x = (i - (nWheels - 1) / 2) * ww;
      const wheel = new THREE.Group(); wheel.position.set(x, 0, -0.04); face.add(wheel);
      const r = 0.055;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r * 0.97, 0.062, 30), std({ color: 0x0d1b2a, roughness: 0.4, metalness: 0.4 })); drum.rotation.z = Math.PI / 2; wheel.add(drum);
      for (let d = 0; d < 10; d++) {
        const a = -d * Math.PI / 5;
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 2 * r * Math.tan(Math.PI / 10) * 0.96), new THREE.MeshBasicMaterial({ map: labelTex(String(d), { w: 160, h: 112, bg: '#0b1a2a', border: '#0b1a2a', size: 100 }) }));
        pl.position.set(0, Math.sin(-a) * r, Math.cos(-a) * r); pl.rotation.x = a; wheel.add(pl);
      }
      for (const s of [-1, 1]) { const rim = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.004, r + 0.004, 0.005, 30), metal()); rim.rotation.z = Math.PI / 2; rim.position.x = s * 0.033; wheel.add(rim); }
      this.wheels.push({ g: wheel, ang: 0, target: 0 });
      const up = new Button({ w: 0.062, h: 0.05, label: '▲', color: '#1b2738', accent: '#0097a7', onClick: () => this.turn(i, 1) });
      const dn = new Button({ w: 0.062, h: 0.05, label: '▼', color: '#1b2738', accent: '#0097a7', onClick: () => this.turn(i, -1) });
      up.mesh.position.set(x, 0.105, 0.002); dn.mesh.position.set(x, -0.105, 0.002); face.add(up.mesh, dn.mesh); this.buttons.push(up, dn);
    }
    const open = new Button({ w: 0.2, h: 0.065, label: 'ABRIR', color: '#00838f', accent: '#00838f', onClick: () => api.onAnswer(this.value(), 'ruedas') });
    open.mesh.position.set(0, -0.215, 0.03); open.mesh.rotation.x = 0; face.add(open.mesh); this.buttons.push(open);
    const openBase = new THREE.Mesh(new RoundedBoxGeometry(0.23, 0.085, 0.03, 3, 0.01), dark()); openBase.position.set(0, -0.215, 0.012); face.add(openBase);
  }
  turn(i, dir) { this.vals[i] = (this.vals[i] + dir + 10) % 10; this.wheels[i].target += dir * Math.PI / 5; this.api.sfx.tick(); this.api.onInteract && this.api.onInteract(); }
  value() { return Number(this.vals.join('')); }
  setGlow(hex) { this.glow.material.color.setHex(hex); }
  update(dt) { for (const w of this.wheels) { w.ang += (w.target - w.ang) * Math.min(1, dt * 14); w.g.rotation.x = w.ang; } }
}

// Opciones como botones (cuando la respuesta no cabe en las ruedas: negativos, fracciones…)
export function makeChoiceButtons(options, api) {
  const group = new THREE.Group(); const buttons = [];
  options.forEach((o, k) => {
    const b = new Button({ w: 0.16, h: 0.1, label: dispTerm(o.v), color: '#1b2738', accent: '#0097a7', onClick: () => api.onAnswer(o.v, 'opcion') });
    b.mesh.position.set((k - 1) * 0.19, 0, 0); b.value = o.v; group.add(b.mesh); buttons.push(b);
  });
  group.rotation.x = -0.9;
  return { group, buttons };
}

// Engrane (forma extruida)
function gearGeo(r, teeth, depth, hole = 0.3) {
  const s = new THREE.Shape(), ri = r * 0.8;
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? ri : r;
    if (i === 0) s.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    s.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr); s.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  const h = new THREE.Path(); h.absarc(0, 0, r * hole, 0, Math.PI * 2, true); s.holes.push(h);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: r * 0.02, bevelThickness: r * 0.02, bevelSegments: 1, curveSegments: 6 });
}

// ======================================================================
//  DECORACIÓN DE CADA SALA
// ======================================================================
// Posición frente a un panel i (0 = frente). d = distancia desde el centro.
const atPanel = (i, d) => { const t = i * Math.PI / 4; return { x: -Math.sin(t) * d, z: -Math.cos(t) * d, ry: t }; };

export function buildDecor(room) {
  const g = new THREE.Group(); const updates = [];
  if (room === 1) {
    // Pared de cultivo hidropónico (izquierda al frente)
    const p = atPanel(1, 2.2); const wall = new THREE.Group(); wall.position.set(p.x, 0, p.z); wall.rotation.y = p.ry; g.add(wall);
    const frame = metal();
    for (const x of [-0.75, 0.75]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.2, 0.3), frame); post.position.set(x, 1.1, 0); wall.add(post); }
    const leaf = std({ color: 0x2e7d32, roughness: 0.6, emissive: 0x0a2e0c, emissiveIntensity: 0.4 }), leaf2 = std({ color: 0x66bb6a, roughness: 0.6 });
    const pot = std({ color: 0xeceff1, roughness: 0.4 });
    for (const y of [0.55, 1.15, 1.75]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.3), frame); shelf.position.set(0, y, 0); wall.add(shelf);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 0.05), new THREE.MeshBasicMaterial({ color: 0xff4fd8 })); lamp.position.set(0, y + 0.5, 0.05); wall.add(lamp);
      for (let k = 0; k < 6; k++) {
        const x = -0.62 + k * 0.25;
        const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 16), pot); pp.position.set(x, y + 0.065, 0); wall.add(pp);
        for (let l = 0; l < 5; l++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.045 + Math.random() * 0.03, 10, 8), l % 2 ? leaf : leaf2); lf.scale.y = 1.4; lf.position.set(x + (Math.random() - 0.5) * 0.08, y + 0.17 + Math.random() * 0.12, (Math.random() - 0.5) * 0.08); wall.add(lf); }
      }
    }
    const glowL = new THREE.PointLight(0xff66e0, 1.5, 2.5, 2); glowL.position.set(0, 1.4, 0.4); wall.add(glowL);
    // Gabinete con frascos y microscopio (derecha al frente)
    const q = atPanel(7, 2.15); const cab = new THREE.Group(); cab.position.set(q.x, 0, q.z); cab.rotation.y = q.ry; g.add(cab);
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.9, 0.5, 3, 0.03), std({ color: 0xe3e8ee, roughness: 0.4 })); body.position.y = 0.45; cab.add(body);
    const counter = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.05, 0.56, 3, 0.015), dark()); counter.position.y = 0.925; cab.add(counter);
    const upper = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.8, 0.35, 3, 0.03), std({ color: 0xe3e8ee, roughness: 0.4 })); upper.position.set(0, 1.75, -0.07); cab.add(upper);
    const glassDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), std({ color: 0xbfe9ff, transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false })); glassDoor.position.set(0, 1.75, 0.11); cab.add(glassDoor);
    const bottleCols = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa, 0x00acc1, 0xfb8c00];
    for (let k = 0; k < 9; k++) {
      const c = bottleCols[k % bottleCols.length]; const m = std({ color: c, transparent: true, opacity: 0.75, roughness: 0.1, emissive: c, emissiveIntensity: 0.15 });
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16 + (k % 3) * 0.04, 16), m); b.position.set(-0.52 + k * 0.13, 1.47 + (0.08 + (k % 3) * 0.02), -0.05); cab.add(b);
      const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.05, 10), m); nk.position.set(b.position.x, b.position.y + 0.1 + (k % 3) * 0.02, -0.05); cab.add(nk);
    }
    // microscopio
    const mic = new THREE.Group(); mic.position.set(-0.35, 0.95, 0.05); cab.add(mic);
    const mb = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.03, 0.22, 2, 0.01), dark()); mic.add(mb);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.28, 12), std({ color: 0xf5f5f5, roughness: 0.4 })); arm.position.set(0, 0.15, -0.06); arm.rotation.x = 0.25; mic.add(arm);
    const tubeM = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.16, 16), dark()); tubeM.position.set(0, 0.27, 0.02); tubeM.rotation.x = -0.5; mic.add(tubeM);
    // centrífuga
    const cen = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.16, 28), std({ color: 0xf0f3f6, roughness: 0.3 })); cen.position.set(0.32, 1.03, 0.02); cab.add(cen);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.13, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0x80deea, transparent: true, opacity: 0.4, roughness: 0.05 })); lid.scale.y = 0.4; lid.position.set(0.32, 1.11, 0.02); cab.add(lid);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.01, 0.03), metal()); rotor.position.set(0.32, 1.12, 0.02); cab.add(rotor);
    updates.push((dt) => { rotor.rotation.y += dt * 9; });
    // Señal
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: labelTex('BIO-3', { w: 256, h: 256, bg: '#fdd835', fg: '#111', border: '#111', size: 70 }) }));
    sg.position.set(0.45, 1.75, 0.12); cab.add(sg);
  }
  if (room === 2) {
    const ledTex = canvasTex(256, 1024, (c, W, Hh) => {
      c.fillStyle = '#0d1117'; c.fillRect(0, 0, W, Hh);
      for (let y = 30; y < Hh - 20; y += 64) { c.fillStyle = '#1c2430'; roundRect(c, 14, y, W - 28, 52, 6); c.fill(); for (let x = 30; x < W - 40; x += 18) { const r = Math.random(); c.fillStyle = r < 0.55 ? '#00e676' : r < 0.75 ? '#00e5ff' : r < 0.85 ? '#ffab00' : '#263238'; c.fillRect(x, y + 20, 8, 8); } c.fillStyle = '#37474f'; c.fillRect(W - 60, y + 14, 34, 24); }
    }).tex;
    ledTex.wrapT = THREE.RepeatWrapping;
    for (const pi of [1, 7]) {
      const p = atPanel(pi, 2.15); const grp = new THREE.Group(); grp.position.set(p.x, 0, p.z); grp.rotation.y = p.ry; g.add(grp);
      for (const x of [-0.5, 0, 0.5]) {
        const rack = new THREE.Mesh(new RoundedBoxGeometry(0.46, 2.1, 0.55, 3, 0.02), dark()); rack.position.set(x, 1.05, 0); grp.add(rack);
        const front = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 1.95), new THREE.MeshBasicMaterial({ map: ledTex.clone() })); front.material.map.needsUpdate = true; front.position.set(x, 1.05, 0.28); grp.add(front);
        updates.push((dt, t) => { if (Math.random() < dt * 3) front.material.map.offset.y = Math.floor(Math.random() * 8) / 16; });
      }
      const cable = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 8, 24, Math.PI), std({ color: 0x1565c0, roughness: 0.5 })); cable.rotation.x = Math.PI / 2; cable.position.set(0, 0.02, 0.5); grp.add(cable);
    }
    // Globo de datos holográfico
    const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 2), new THREE.MeshBasicMaterial({ color: CYAN, wireframe: true, transparent: true, opacity: 0.55 }));
    const pd = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.9, 24), dark()); const p = atPanel(6, 1.6);
    pd.position.set(p.x, 0.45, p.z + 0.6); globe.position.set(p.x, 1.25, p.z + 0.6); g.add(pd, globe);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.006, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffd54f })); ring.position.copy(globe.position); g.add(ring);
    updates.push((dt, t) => { globe.rotation.y += dt * 0.5; globe.rotation.x = Math.sin(t * 0.4) * 0.2; ring.rotation.x = Math.PI / 2 + Math.sin(t) * 0.3; ring.rotation.y += dt; });
  }
  if (room === 3) {
    const pipeMat = std({ color: 0xb0bec5, roughness: 0.3, metalness: 0.85 }), redPipe = std({ color: 0xc62828, roughness: 0.4, metalness: 0.5 }), yel = std({ color: 0xf2b01e, roughness: 0.5 });
    for (const pi of [1, 7]) {
      const p = atPanel(pi, 2.2); const grp = new THREE.Group(); grp.position.set(p.x, 0, p.z); grp.rotation.y = p.ry; g.add(grp);
      [-0.55, -0.3, 0.55].forEach((x, k) => {
        const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.75, 20), k === 1 ? redPipe : pipeMat); pp.position.set(x, 1.375, 0.05); grp.add(pp);
        for (const y of [0.4, 1.3, 2.2]) { const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 20), pipeMat); fl.position.set(x, y, 0.05); grp.add(fl); }
      });
      const hp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 16), yel); hp.rotation.z = Math.PI / 2; hp.position.set(0.1, 1.9, 0.06); grp.add(hp);
      // engrane grande en la pared
      const gear = new THREE.Mesh(gearGeo(0.32, 14, 0.05), std({ color: 0x8d6e63, metalness: 0.8, roughness: 0.35 })); gear.position.set(0.15, 1.05, 0.02); grp.add(gear);
      const gear2 = new THREE.Mesh(gearGeo(0.18, 9, 0.05), std({ color: 0xb08d57, metalness: 0.8, roughness: 0.35 })); gear2.position.set(0.15 + 0.47, 1.33, 0.03); grp.add(gear2);
      updates.push((dt) => { gear.rotation.z += dt * 0.5; gear2.rotation.z -= dt * 0.5 * 14 / 9; });
      // manómetro
      const gaugeT = canvasTex(256, 256); const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), new THREE.MeshBasicMaterial({ map: gaugeT.tex })); gauge.position.set(-0.3, 1.55, 0.13); grp.add(gauge);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 8, 32), pipeMat); rim.position.copy(gauge.position); grp.add(rim);
      updates.push((dt, t) => {
        const c = gaugeT.ctx; c.fillStyle = '#f5f5f5'; c.beginPath(); c.arc(128, 128, 126, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#c62828'; c.lineWidth = 14; c.beginPath(); c.arc(128, 128, 100, -0.3, 0.5); c.stroke();
        c.fillStyle = '#222'; for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i * Math.PI * 0.15; c.fillRect(128 + Math.cos(a) * 96 - 3, 128 + Math.sin(a) * 96 - 3, 6, 6); }
        const a = Math.PI * 0.75 + (0.55 + Math.sin(t * 1.3 + pi) * 0.12) * Math.PI * 1.5;
        c.strokeStyle = '#111'; c.lineWidth = 7; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); c.stroke();
        gaugeT.tex.needsUpdate = true;
      });
    }
  }
  if (room === 4) {
    // Telescopio
    const p = atPanel(6, 1.75); const tel = new THREE.Group(); tel.position.set(p.x, 0, p.z - 0.5); g.add(tel);
    const white = std({ color: 0xf1f3f5, roughness: 0.35 });
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.2, 10), metal()); leg.position.set(Math.cos(a) * 0.22, 0.55, Math.sin(a) * 0.22); leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); tel.add(leg); }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 28), white); tube.position.set(0, 1.25, 0); tube.rotation.set(0.9, 0, 0.5); tel.add(tube);
    const lensT = new THREE.Mesh(new THREE.CircleGeometry(0.1, 28), std({ color: 0x223344, metalness: 0.9, roughness: 0.05 })); lensT.position.set(0, 0.451, 0); lensT.rotation.x = -Math.PI / 2; tube.add(lensT);
    // Planetario (sistema solar en miniatura)
    const q = atPanel(3, 1.75); const orr = new THREE.Group(); orr.position.set(q.x, 0, q.z); g.add(orr);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.9, 28), dark()); base.position.y = 0.45; orr.add(base);
    const sunB = new THREE.Mesh(new THREE.SphereGeometry(0.08, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffc107 })); sunB.position.y = 1.15; orr.add(sunB);
    const arms = new THREE.Group(); arms.position.y = 1.15; orr.add(arms);
    [[0.18, 0.025, 0x90a4ae, 1.6], [0.28, 0.035, 0xffb74d, 1.1], [0.4, 0.04, 0x42a5f5, 0.8], [0.52, 0.03, 0xef5350, 0.6]].forEach(([r, s, c, sp]) => {
      const piv = new THREE.Group(); arms.add(piv);
      const pl = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), std({ color: c, roughness: 0.5 })); pl.position.x = r; piv.add(pl);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, r, 6), metal()); rod.rotation.z = Math.PI / 2; rod.position.x = r / 2; piv.add(rod);
      updates.push((dt) => { piv.rotation.y += dt * sp * 0.4; });
    });
  }
  return { group: g, update: (dt, t) => updates.forEach(f => f(dt, t)) };
}

// Ventanas de cada sala (en el observatorio los paneles del frente son ventanales)
export function roomWindows(room) {
  const base = { 2: { w: 1.3, h: 1.05, y: 1.0 }, 6: { w: 1.3, h: 1.05, y: 1.0 }, 3: { w: 1.2, h: 0.95, y: 1.05 }, 5: { w: 1.2, h: 0.95, y: 1.05 } };
  if (room === 4) return { ...base, 1: { w: 1.75, h: 2.1, y: 0.35, r: 0.3 }, 7: { w: 1.75, h: 2.1, y: 0.35, r: 0.3 }, 2: { w: 1.6, h: 1.6, y: 0.6, r: 0.3 } };
  if (room === 1 || room === 2 || room === 3) { const b = { ...base }; return b; }
  return base;
}

// ======================================================================
//  PRESENTACIÓN DE CADA RETO SOBRE LA CONSOLA
// ======================================================================
// Secuencias con objetos (salas 1 y 2)
export function presentSeq(p, room, L, api) {
  const group = new THREE.Group(); const kind = room === 1 ? 'tube' : 'cart';
  const n = p.terms.length, step = Math.min(kind === 'tube' ? 0.15 : 0.16, (L.width - 0.25) / n);
  const zRack = -(L.far - 0.09), zTray = -(L.near + 0.11);
  const rackG = new THREE.Group(); rackG.position.set(0, L.top, zRack); group.add(rackG);
  // soporte
  if (kind === 'tube') {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(step * n + 0.06, 0.035, 0.09, 3, 0.012), metal()); bar.position.y = 0.09; rackG.add(bar);
    const bar2 = bar.clone(); bar2.position.y = 0.012; rackG.add(bar2);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.08), metal()); leg.position.set(s * (step * n / 2 + 0.02), 0.05, 0); rackG.add(leg); }
  } else {
    const base = new THREE.Mesh(new RoundedBoxGeometry(step * n + 0.08, 0.05, 0.1, 3, 0.012), std({ color: 0x1b2129, roughness: 0.35, metalness: 0.6 })); base.position.y = 0.02; rackG.add(base);
    const back = new THREE.Mesh(new RoundedBoxGeometry(step * n + 0.08, 0.22, 0.02, 3, 0.008), std({ color: 0x1b2129, roughness: 0.35, metalness: 0.6 })); back.position.set(0, 0.11, -0.045); rackG.add(back);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(step * n + 0.06, 0.006, 0.006), new THREE.MeshBasicMaterial({ color: CYAN })); strip.position.set(0, 0.047, 0.05); rackG.add(strip);
  }
  const maxVal = Math.max(10, ...p.terms.filter(t => typeof t === 'number').map(Math.abs));
  const slots = [];
  let gapSlot = null;
  p.terms.forEach((t, i) => {
    const x = (i - (n - 1) / 2) * step;
    const slot = new THREE.Object3D(); slot.position.set(x, kind === 'tube' ? 0.0 : 0.045, 0); rackG.add(slot); slots.push(slot);
    if (i === p.gap) {
      gapSlot = slot;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(kind === 'tube' ? 0.04 : 0.07, 0.006, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.9 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = kind === 'tube' ? 0.105 : 0.005; slot.add(ring); slot.userData.ring = ring;
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), new THREE.MeshBasicMaterial({ map: labelTex(p.nth ? 'T' + p.nth : '?', { w: 160, h: 160, bg: '#3e2723', fg: '#ffe082', border: '#ffd54f', size: 90 }), transparent: true }));
      q.position.set(0, kind === 'tube' ? 0.3 : 0.24, 0); slot.add(q); slot.userData.q = q;
    } else {
      const obj = new Grabbable(kind, t, { visual: p.visual, maxVal }); obj.enabled = false; obj.proxy.userData.button = null; slot.add(obj.group); obj.fixed = true;
      api.addStatic(obj);
    }
  });
  if (p.nth) { // puntos suspensivos entre los términos y el término pedido
    const dots = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), new THREE.MeshBasicMaterial({ map: labelTex('…', { w: 128, h: 64, bg: '#0b1a2a', border: '#0b1a2a', size: 60 }) }));
    dots.position.set((p.gap - 0.5 - (n - 1) / 2) * step, 0.2, 0); rackG.add(dots);
  }
  // bandeja con opciones
  const trayG = new THREE.Group(); trayG.position.set(0.05, L.top, zTray); group.add(trayG);
  const tray = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.025, 0.14, 3, 0.01), std({ color: 0xe0e6ec, roughness: 0.4, metalness: 0.2 })); tray.position.y = 0.012; trayG.add(tray);
  const trayLed = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.005, 0.005), new THREE.MeshBasicMaterial({ color: 0xffd54f })); trayLed.position.set(0, 0.026, 0.07); trayG.add(trayLed);
  const grabs = p.options.map((o, k) => {
    const obj = new Grabbable(kind, o.v, { visual: p.visual, maxVal }); obj.option = o;
    const holder = new THREE.Object3D(); holder.position.set((k - 1) * 0.2, 0.025, 0); trayG.add(holder);
    holder.add(obj.group); obj.homeParent = holder; api.addGrab(obj); return obj;
  });
  return { group, grabs, gapSlot, slots,
    update(dt, t) { if (gapSlot && gapSlot.userData.ring) { const s = 1 + Math.sin(t * 5) * 0.12; gapSlot.userData.ring.scale.set(s, s, s); } } };
}

// Máquina de funciones (sala 3)
export function presentMachine(p, L, api) {
  const group = new THREE.Group();
  const mG = new THREE.Group(); mG.position.set(-0.3, L.top, -(L.near + (L.far - L.near) * 0.62)); group.add(mG);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.26, 0.26, 4, 0.03), std({ color: 0xe8edf2, roughness: 0.35, metalness: 0.3 })); body.position.y = 0.13; mG.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.402, 0.03, 0.262), std({ color: 0xf2b01e, roughness: 0.5 })); stripe.position.y = 0.035; mG.add(stripe);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xbfefff, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false })); dome.position.set(0.06, 0.26, 0); mG.add(dome);
  const g1 = new THREE.Mesh(gearGeo(0.06, 10, 0.012), std({ color: 0xffb300, metalness: 0.8, roughness: 0.3 })); g1.position.set(0.03, 0.31, -0.006); mG.add(g1);
  const g2 = new THREE.Mesh(gearGeo(0.04, 7, 0.012), std({ color: 0x90a4ae, metalness: 0.8, roughness: 0.3 })); g2.position.set(0.123, 0.31, -0.006); mG.add(g2);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.07, 20, 1, true), metal()); hopper.position.set(-0.12, 0.3, 0); mG.add(hopper);
  const scrT = canvasTex(512, 256); const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: scrT.tex })); scr.position.set(0, 0.14, 0.131); mG.add(scr);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: 0x4caf50 })); lamp.position.set(-0.17, 0.27, 0.1); mG.add(lamp);
  const drawScr = (x, y, busy) => {
    const c = scrT.ctx; c.fillStyle = '#04121c'; c.fillRect(0, 0, 512, 256); c.strokeStyle = '#4dd0e1'; c.lineWidth = 8; c.strokeRect(4, 4, 504, 248);
    c.fillStyle = '#80deea'; c.font = '700 34px system-ui'; c.textAlign = 'center'; c.fillText('ENTRA        SALE', 256, 60);
    c.fillStyle = '#fff'; c.font = '800 96px monospace'; c.fillText(String(x ?? '–'), 130, 175); c.fillText('→', 256, 175); c.fillStyle = busy ? '#ffd54f' : '#fff'; c.fillText(busy ? '…' : String(y ?? '–'), 385, 175);
    scrT.tex.needsUpdate = true;
  };
  drawScr(p.example[0], p.example[1]);
  let spin = 0, busyUntil = 0;
  const buttons = p.tests.map((x, k) => {
    const b = new Button({ w: 0.1, h: 0.075, label: String(x), sub: 'probar', color: '#1b2738', accent: '#00838f', onClick: () => {
      if (performance.now() < busyUntil) return; busyUntil = performance.now() + 950; spin = 0.9; drawScr(x, null, true); lamp.material.color.setHex(0xffd54f); api.sfx.machine();
      setTimeout(() => { const y = p.rule(x); drawScr(x, y); lamp.material.color.setHex(0x4caf50); api.onTest(x, y); }, 900);
    } });
    b.mesh.position.set(-0.13 + k * 0.13, 0.02, 0.2); b.mesh.rotation.x = -1.1; mG.add(b.mesh);
    const base = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.02, 0.085, 2, 0.006), dark()); base.position.set(-0.13 + k * 0.13, 0.01, 0.2); mG.add(base);
    return b;
  });
  return { group, buttons, update(dt) { if (spin > 0) { spin -= dt; g1.rotation.z += dt * 8; g2.rotation.z -= dt * 11; } else { g1.rotation.z += dt * 0.4; g2.rotation.z -= dt * 0.55; } } };
}

// Constelaciones (sala 4): figuras 1, 2, 3 y el lugar de la que se pregunta
export function presentFigure(p, cal, api) {
  const group = new THREE.Group();
  group.position.set(0, cal.headY - 0.12, -1.25);
  const starTex = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,236,170,1)'); gr.addColorStop(0.6, 'rgba(255,200,80,0.35)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }).tex;
  const frames = [...p.shown, p.askN];
  const fw = 0.34, gap = 0.05, x0 = -((fw + gap) * 4 - gap) / 2 + fw / 2;
  const twinkles = [];
  frames.forEach((n, k) => {
    const fg = new THREE.Group(); fg.position.set(x0 + k * (fw + gap), 0, 0); group.add(fg);
    const isAsk = k === 3;
    const border = new THREE.Mesh(new THREE.PlaneGeometry(fw, fw * 1.15), new THREE.MeshBasicMaterial({ map: canvasTex(256, 294, (c, W, Hh) => {
      c.fillStyle = isAsk ? 'rgba(30,20,0,0.92)' : 'rgba(2,14,28,0.92)'; roundRect(c, 4, 4, W - 8, Hh - 8, 22); c.fill();
      c.strokeStyle = isAsk ? '#ffd54f' : '#4dd0e1'; c.lineWidth = 5; c.setLineDash(isAsk ? [14, 10] : []); roundRect(c, 6, 6, W - 12, Hh - 12, 20); c.stroke();
      c.fillStyle = isAsk ? '#ffe082' : '#b2ebf2'; c.font = '700 34px system-ui'; c.textAlign = 'center'; c.fillText(isAsk ? `Figura ${n}` : `Figura ${n}`, W / 2, Hh - 22);
      if (isAsk) { c.font = '800 120px system-ui'; c.fillText('?', W / 2, Hh / 2 + 20); }
    }).tex, transparent: true }));
    fg.add(border);
    if (isAsk) return;
    const pts = figPoints(p.figType, n);
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const span = Math.max(maxX - minX, maxY - minY, 2);
    const sc = Math.min(0.06, (fw * 0.74) / span);
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(pts.length * 3);
    pts.forEach((q, i) => { arr[i * 3] = (q[0] - (minX + maxX) / 2) * sc; arr[i * 3 + 1] = (q[1] - (minY + maxY) / 2) * sc + 0.02; arr[i * 3 + 2] = 0.01; });
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({ size: Math.min(0.075, sc * 1.25), map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const stars = new THREE.Points(geo, mat); fg.add(stars); twinkles.push(mat);
    // líneas que unen estrellas vecinas (como constelación)
    const lines = [];
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const dx = pts[i][0] - pts[j][0], dy = pts[i][1] - pts[j][1]; if (Math.abs(Math.hypot(dx, dy) - 1) < 0.05) lines.push(arr[i * 3], arr[i * 3 + 1], 0.005, arr[j * 3], arr[j * 3 + 1], 0.005); }
    if (lines.length) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); fg.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.35 }))); }
  });
  // base del proyector
  const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.08, 28), dark()); proj.position.set(0, -0.42, 0.25); group.add(proj);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.42, 32, 1, true), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.04, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  cone.rotation.x = Math.PI; cone.position.set(0, -0.2, 0.18); group.add(cone);
  return { group, update(dt, t) { twinkles.forEach((m, k) => { m.opacity = 0.85 + Math.sin(t * 3 + k) * 0.15; }); } };
}
