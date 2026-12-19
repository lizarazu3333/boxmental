// Guantes de box y sacos (con su base en arco).
import * as THREE from 'three';
import { canvasTex, fitFont, roundRect } from './util.js';

// ---------- Guante ----------
// Espacio del control (grip): -Z hacia el frente del puño, +Y hacia el pulgar.
const leatherTex = (() => canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#b3121f'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  for (let i = 0; i < 1200; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
}).tex)();

export function makeGlove(side /* 1 = derecho, -1 = izquierdo */, colorHex = 0xc8102e) {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: colorHex, map: leatherTex, roughness: 0.32, metalness: 0.05 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const sph = new THREE.SphereGeometry(1, 32, 24);

  const body = new THREE.Mesh(sph, red); body.scale.set(0.064, 0.06, 0.088); body.position.set(0, 0.004, -0.058); g.add(body);
  const knuckle = new THREE.Mesh(sph, red); knuckle.scale.set(0.068, 0.052, 0.056); knuckle.position.set(0, 0.022, -0.108); g.add(knuckle);
  const palm = new THREE.Mesh(sph, red); palm.scale.set(0.056, 0.05, 0.07); palm.position.set(0, -0.022, -0.05); g.add(palm);
  // Pulgar pegado al costado
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.06, 8, 16), red);
  thumb.rotation.set(Math.PI / 2 - 0.25, 0, side * 0.22); thumb.position.set(-side * 0.05, 0.022, -0.05); g.add(thumb);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.004, 8, 40, Math.PI), white);
  seam.rotation.set(0, Math.PI / 2, 0); seam.position.set(0, 0.0, -0.075); seam.scale.set(1, 1.05, 1.5); g.add(seam);
  // Puño (muñeca) con banda blanca y correa
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.1, 28), red);
  cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.04; g.add(cuff);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0575, 0.0575, 0.022, 28), white);
  band.rotation.x = Math.PI / 2; band.position.z = 0.012; g.add(band);
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.0555, 0.0575, 0.04, 28), dark);
  strap.rotation.x = Math.PI / 2; strap.position.z = 0.058; g.add(strap);
  const opening = new THREE.Mesh(new THREE.CircleGeometry(0.047, 24), dark);
  opening.position.z = 0.0905; g.add(opening);
  // Logotipo en el dorso
  const logo = canvasTex(128, 64, (c) => { c.fillStyle = '#fff'; c.font = '900 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BM', 64, 34); });
  const logoMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.025), new THREE.MeshBasicMaterial({ map: logo.tex, transparent: true }));
  logoMesh.position.set(side * 0.0, 0.069, -0.06); logoMesh.rotation.x = -Math.PI / 2 + 0.12; g.add(logoMesh);

  g.userData.hitPoint = knuckle; // punto que golpea
  return g;
}

// ---------- Sacos ----------
const bagTex = (() => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#5a1414'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6000; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 4;
  for (let x = 0; x <= w; x += w / 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  c.strokeStyle = 'rgba(255,220,200,0.18)'; c.lineWidth = 2; c.setLineDash([6, 6]);
  for (let x = 6; x <= w; x += w / 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
}).tex)();

export const BAG_R = 0.17, BAG_H = 0.66, CHAIN_LEN = 0;

// Saco de pie: base pesada en el piso, cuello flexible y cuerpo de cuero. Se tambalea desde la base.
export function makeBag() {
  const root = new THREE.Group();              // en el piso
  const pivot = new THREE.Group(); root.add(pivot);
  const leather = new THREE.MeshStandardMaterial({ map: bagTex, roughness: 0.55, metalness: 0.05, emissive: 0x000000 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.6, metalness: 0.1 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.2, 32), baseMat); base.position.y = 0.1; root.add(base);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.015, 8, 32), new THREE.MeshStandardMaterial({ color: 0xf2b01e, roughness: 0.5 }));
  baseRing.rotation.x = Math.PI / 2; baseRing.position.y = 0.15; root.add(baseRing);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1, 20), dark); pivot.add(stem);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(BAG_R, BAG_R * 0.94, BAG_H, 32), leather); pivot.add(body);
  const top = new THREE.Mesh(new THREE.SphereGeometry(BAG_R, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), leather);
  top.scale.y = 0.3; top.position.y = BAG_H / 2; body.add(top);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(BAG_R * 0.94, 0.08, 0.1, 32), dark); bottom.position.y = -BAG_H / 2 - 0.05; body.add(bottom);
  for (const y of [-BAG_H / 2 + 0.07, BAG_H / 2 - 0.06]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(BAG_R + 0.004, BAG_R + 0.004, 0.035, 32), dark); band.position.y = y; body.add(band);
  }
  const L = canvasTex(320, 220);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.172), new THREE.MeshBasicMaterial({ map: L.tex }));
  label.position.set(0, 0.04, BAG_R + 0.004); body.add(label);
  const bag = { root, pivot, body, stem, leather, label, L, ang: 0, vel: 0 };
  setBagHeight(bag, 1.2);
  return bag;
}
export function setBagHeight(bag, centerY) {
  bag.body.position.y = centerY;
  const stemTop = centerY - BAG_H / 2 - 0.1, stemBottom = 0.18;
  const len = Math.max(0.05, stemTop - stemBottom);
  bag.stem.scale.y = len; bag.stem.position.y = stemBottom + len / 2;
}

export function drawBagLabel(bag, text) {
  const c = bag.L.ctx, w = 320, h = 220;
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#fff8e1'; roundRect(c, 4, 4, w - 8, h - 8, 26); c.fill();
  c.lineWidth = 10; c.strokeStyle = '#111'; roundRect(c, 8, 8, w - 16, h - 16, 22); c.stroke();
  c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle';
  fitFont(c, text, w - 50, 150, 800);
  c.fillText(text, w / 2, h / 2 + 8);
  bag.L.tex.needsUpdate = true;
}
