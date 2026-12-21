// Guante de astronauta. Espacio del control (grip): -Z hacia el frente, +Y hacia el pulgar.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const white = () => new THREE.MeshStandardMaterial({ color: 0xeef1f4, roughness: 0.55, metalness: 0.0 });
const gray = () => new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.45, metalness: 0.3 });
const blue = () => new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.4, metalness: 0.2 });
const metal = () => new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.2, metalness: 0.9 });
const orange = () => new THREE.MeshStandardMaterial({ color: 0xff8f00, roughness: 0.4, emissive: 0x331a00 });

function finger(len, r, mat, curl) {
  const g = new THREE.Group();
  const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(r, len * 0.5, 6, 12), mat);
  seg1.rotation.x = Math.PI / 2; seg1.position.z = -len * 0.3; g.add(seg1);
  const joint = new THREE.Group(); joint.position.z = -len * 0.58; joint.rotation.x = -curl; g.add(joint);
  const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.95, len * 0.38, 6, 12), mat);
  seg2.rotation.x = Math.PI / 2; seg2.position.z = -len * 0.22; joint.add(seg2);
  const tip = new THREE.Object3D(); tip.position.z = -len * 0.45; joint.add(tip);
  g.userData.tip = tip;
  return g;
}

export function makeSpaceGlove(side /* 1 derecho, -1 izquierdo */) {
  const g = new THREE.Group();
  const W = white(), G = gray(), B = blue(), M = metal(), O = orange();
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.085, 0.034, 0.095, 4, 0.016), W);
  palm.position.set(0, 0, -0.035); g.add(palm);
  const pad = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.012, 0.05, 3, 0.005), G);
  pad.position.set(0, 0.018, -0.05); g.add(pad);
  // dedos: índice recto (para presionar), los demás un poco doblados
  const fingersX = [0.03, 0.01, -0.01, -0.029].map(x => x * side);
  const lens = [0.075, 0.08, 0.075, 0.062], curls = [0.15, 0.9, 1.0, 1.05];
  let indexTip = null;
  fingersX.forEach((x, i) => {
    const f = finger(lens[i], 0.0095, W, curls[i]);
    f.position.set(x, 0.002, -0.082); f.rotation.x = i === 0 ? 0.05 : 0.35; g.add(f);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 10, 8), G);
    f.userData.tip.add(cap);
    if (i === 0) indexTip = f.userData.tip;
  });
  const thumb = finger(0.06, 0.011, W, 0.4);
  thumb.position.set(0.045 * side, -0.004, -0.04); thumb.rotation.set(0.2, 0.75 * side, 0); g.add(thumb);
  // muñeca y manga del traje (se extiende hacia el antebrazo para que no se vea el corte)
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.046, 0.05, 28, 1, true), W);
  wrist.rotation.x = Math.PI / 2; wrist.position.z = 0.02; g.add(wrist);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.006, 10, 36), M); ring.position.z = 0.045; g.add(ring);
  const ringB = new THREE.Mesh(new THREE.CylinderGeometry(0.0475, 0.0475, 0.012, 28, 1, true), B);
  ringB.rotation.x = Math.PI / 2; ringB.position.z = 0.055; g.add(ringB);
  // manga que se desvanece hacia el codo (así no se ve dónde termina el brazo)
  const fadeCv = document.createElement('canvas'); fadeCv.width = 4; fadeCv.height = 64;
  const fc = fadeCv.getContext('2d'); const gr = fc.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#000'); gr.addColorStop(0.55, '#666'); gr.addColorStop(1, '#fff');
  fc.fillStyle = gr; fc.fillRect(0, 0, 4, 64);
  const fadeTex = new THREE.CanvasTexture(fadeCv);
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xe3e7ec, roughness: 0.75, alphaMap: fadeTex, transparent: true, depthWrite: false });
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.055, 0.16, 28, 1, true), sleeveMat);
  sleeve.rotation.x = Math.PI / 2; sleeve.position.z = 0.14; sleeve.renderOrder = 2; g.add(sleeve);
  const plug = new THREE.Mesh(new THREE.CircleGeometry(0.045, 28), new THREE.MeshStandardMaterial({ color: 0xcfd5dc, roughness: 0.8 })); plug.position.z = 0.03; g.add(plug);
  const fold = new THREE.Mesh(new THREE.TorusGeometry(0.0505, 0.0045, 8, 32), new THREE.MeshStandardMaterial({ color: 0xe3e7ec, roughness: 0.75 })); fold.position.z = 0.075; g.add(fold);
  const tab = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.012, 0.03, 2, 0.004), O); tab.position.set(0, 0.05, 0.075); g.add(tab);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
  led.position.set(0, 0.058, 0.075); g.add(led);

  const grabPoint = new THREE.Object3D(); grabPoint.position.set(0, -0.01, -0.09); g.add(grabPoint);
  g.userData.tip = indexTip; g.userData.grab = grabPoint; g.userData.led = led;
  g.scale.setScalar(1.1);
  return g;
}
