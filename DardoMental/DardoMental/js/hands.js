// Mano deportiva con muñequera. Espacio del control (grip): -Z hacia el frente, +Y hacia el pulgar.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function makeHand(side /* 1 derecha, -1 izquierda */) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xb9805a, roughness: 0.6 });
  const band = new THREE.MeshStandardMaterial({ color: 0x00a6b8, roughness: 0.9 });
  const line = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.085, 0.095, 4, 0.014), skin); palm.position.z = -0.035; g.add(palm);
  const seg = (parent, r, l) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 5, 10), skin); m.rotation.x = Math.PI / 2; m.position.z = -l / 2; parent.add(m); };
  const fingers = [];
  [[0.032, 0.036], [0.011, 0.041], [-0.011, 0.038], [-0.031, 0.03]].forEach(([y, l]) => {
    const a = new THREE.Group(); a.position.set(0, y, -0.082); seg(a, 0.0095, l);
    const b = new THREE.Group(); b.position.z = -l; seg(b, 0.0088, l * 0.8); a.add(b); g.add(a); fingers.push([a, b]);
  });
  const th = new THREE.Group(); th.position.set(-0.008 * side, 0.042, -0.02); th.rotation.set(0.75, 0.25 * side, 0); seg(th, 0.011, 0.045); g.add(th);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.09, 20), skin); wrist.rotation.x = Math.PI / 2; wrist.position.z = 0.045; wrist.scale.y = 1; g.add(wrist);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.035, 0.05, 24), band); cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.055; g.add(cuff);
  const strip = new THREE.Mesh(new THREE.CylinderGeometry(0.0352, 0.0352, 0.01, 24), line); strip.rotation.x = Math.PI / 2; strip.position.z = 0.055; g.add(strip);
  // la palma mira hacia -side en X; los dedos se cierran hacia ese lado
  g.userData.curl = c => fingers.forEach(([a, b]) => { a.rotation.y = side * c * 0.7; b.rotation.y = side * c * 0.9; });
  g.userData.curl(0.45);
  return g;
}
