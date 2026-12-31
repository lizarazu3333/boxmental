// Foro de concurso de noche: escenario circular, gradas con público, reflectores, pantallas y confeti.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { canvasTex, fitFont } from './util.js';

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function pisoTex() {
  return canvasTex(2048, 2048, (c, w) => {
    const C = w / 2, m = w / 9; c.fillStyle = '#0d1230'; c.fillRect(0, 0, w, w);
    for (let r = 0; r < 9; r++) { c.fillStyle = r % 2 ? 'rgba(80,110,220,.10)' : 'rgba(0,0,0,.12)'; c.beginPath(); c.arc(C, C, C * (1 - r / 9), 0, 7); c.fill(); }
    for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; c.strokeStyle = 'rgba(140,175,255,.16)'; c.lineWidth = 4; c.beginPath(); c.moveTo(C + Math.cos(a) * m * 0.9, C + Math.sin(a) * m * 0.9); c.lineTo(C + Math.cos(a) * C, C + Math.sin(a) * C); c.stroke(); }
    c.font = `800 ${m * 0.3}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let k = 0; k < 24; k++) { c.save(); c.translate(C, C); c.rotate(k * Math.PI / 12 + Math.PI / 24); c.fillStyle = 'rgba(180,205,255,.42)'; c.fillText(String((k + 1) * 3), 0, -m * 3.7); c.restore(); }
    const g = c.createRadialGradient(C, C, 0, C, C, C); g.addColorStop(0, 'rgba(120,160,255,.28)'); g.addColorStop(0.6, 'rgba(60,40,140,.10)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = g; c.fillRect(0, 0, w, w);
  }).tex;
}
const haloTex = () => canvasTex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }).tex;

export function construirArena(scene, renderer) {
  const g = new THREE.Group(); scene.add(g);
  scene.background = new THREE.Color(0x060818); scene.fog = new THREE.Fog(0x0a0d26, 12, 34);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42; pm.dispose();
  g.add(new THREE.HemisphereLight(0xbfd0ff, 0x2a1f4a, 0.75));
  const key = new THREE.DirectionalLight(0xfff4e2, 2.1); key.position.set(1.6, 5.2, 5); key.target.position.set(0, 1.3, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.01;
  Object.assign(key.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 1, far: 12 }); g.add(key, key.target);
  const contra = new THREE.DirectionalLight(0xff5fa8, 0.7); contra.position.set(-5, 4, -4); g.add(contra);

  // Escenario
  const Z = 1.4;
  const piso = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.2, 96), [new THREE.MeshStandardMaterial({ color: 0x1a2046, roughness: 0.4, metalness: 0.5 }), new THREE.MeshStandardMaterial({ map: pisoTex(), roughness: 0.22, metalness: 0.25 }), new THREE.MeshBasicMaterial({ color: 0 })]); piso.position.set(0, -0.1, Z); piso.receiveShadow = true; g.add(piso);
  const aro = (r, t, color, y) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 120), new THREE.MeshBasicMaterial({ color, toneMapped: false })); o.rotation.x = Math.PI / 2; o.position.set(0, y, Z); g.add(o); return o; };
  const a1 = aro(4.5, 0.022, 0x29d3f5, 0), a2 = aro(4.72, 0.03, 0xe0418f, -0.38);
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x0b0e22, roughness: 0.6 })); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.42; g.add(suelo);
  const marca = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.38, 48), new THREE.MeshBasicMaterial({ color: 0x29d3f5, transparent: true, opacity: 0.75, toneMapped: false })); marca.rotation.x = -Math.PI / 2; marca.position.set(0, 0.004, 2.7); g.add(marca);

  // Gradas y público (un solo objeto instanciado que se anima en la tarjeta gráfica)
  const FILAS = 7, grada = new THREE.MeshStandardMaterial({ color: 0x161b3c, roughness: 0.8 });
  for (let f = 0; f < FILAS; f++) { const r = 7.4 + f * 0.85, o = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.85, r + 0.85, 0.42, 72, 1, true), grada); o.material.side = THREE.DoubleSide; o.position.set(0, -0.2 + f * 0.42, Z); g.add(o); const t = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.86, 72), grada); t.rotation.x = -Math.PI / 2; t.position.set(0, -0.41 + f * 0.42, Z); g.add(t); }
  const lugares = []; for (let f = 0; f < FILAS; f++) { const r = 7.75 + f * 0.85, n = Math.floor(r * 2 * Math.PI / 0.62); for (let k = 0; k < n; k++) if (rnd() < 0.9) lugares.push([r, (k + rnd() * 0.35) / n * Math.PI * 2, -0.4 + f * 0.42]); }
  const uni = { t: { value: 0 }, salto: { value: 0 } };
  const vivo = m => { m.onBeforeCompile = s => { s.uniforms.uT = uni.t; s.uniforms.uS = uni.salto; s.vertexShader = 'uniform float uT; uniform float uS;\n' + s.vertexShader.replace('#include <project_vertex>', 'float fz=instanceMatrix[3].x*3.1+instanceMatrix[3].z*5.7; transformed.y+=sin(uT*1.3+fz)*0.012+uS*abs(sin(uT*7.+fz))*0.22;\n#include <project_vertex>'); }; return m; };
  const N = lugares.length, cuerpos = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.19, 0.34, 3, 8), vivo(new THREE.MeshLambertMaterial()), N), cabezas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.125, 10, 8), vivo(new THREE.MeshLambertMaterial()), N);
  const ropa = ['#3b4a8c', '#6d3b7a', '#2f6d80', '#8c4a55', '#4f5d6e', '#7a6a3b', '#3f7a5a'], piel = ['#6b4632', '#8a5a40', '#a87455', '#c08c6c', '#54382a'], m = new THREE.Matrix4(), q = new THREE.Color();
  lugares.forEach(([r, a, y], i) => { const x = Math.cos(a) * r, z = Math.sin(a) * r + Z; m.makeTranslation(x, y + 0.36, z); cuerpos.setMatrixAt(i, m); cuerpos.setColorAt(i, q.set(ropa[Math.floor(rnd() * 7)]).multiplyScalar(0.62)); m.makeTranslation(x, y + 0.86, z); cabezas.setMatrixAt(i, m); cabezas.setColorAt(i, q.set(piel[Math.floor(rnd() * 5)]).multiplyScalar(0.7)); });
  cuerpos.frustumCulled = cabezas.frustumCulled = false; g.add(cuerpos, cabezas);

  // Pantallas laterales
  const pant = (txt, col) => canvasTex(1024, 512, (c, w, h) => { const k = c.createLinearGradient(0, 0, w, h); k.addColorStop(0, col[0]); k.addColorStop(1, col[1]); c.fillStyle = k; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 5; for (let i = -6; i < 16; i++) { c.beginPath(); c.moveTo(i * 90, 0); c.lineTo(i * 90 + 260, h); c.stroke(); } c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, txt, w * 0.86, 150, 900); c.fillText(txt, w / 2, h / 2); }).tex;
  [[-1, 'DARDO MENTAL', ['#7b1fa2', '#c2185b']], [1, 'DISCALCULIA CLUB', ['#00695c', '#1565c0']]].forEach(([s, t, col]) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshBasicMaterial({ map: pant(t, col), color: 0xb8b8b8, fog: false })); o.position.set(s * 6.6, 4.9, -4.6); o.lookAt(0, 2, 2.7); g.add(o); const b = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.5, 0.12), grada); b.position.copy(o.position); b.quaternion.copy(o.quaternion); b.translateZ(-0.08); g.add(b); });

  // Estructura de luces y haces
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a5170, metalness: 0.8, roughness: 0.4 });
  for (const r of [4.2, 4.5]) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 80), metal); o.rotation.x = Math.PI / 2; o.position.set(0, 6.4, Z); g.add(o); }
  const haz = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {}, vertexShader: 'varying vec2 u; varying vec3 c; attribute vec3 tono; void main(){u=uv;c=tono;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; varying vec3 c; void main(){ gl_FragColor=vec4(c, pow(u.y,2.2)*.17); }' });
  /* solo detrás del tablero y a los lados, para no taparlo */ const cono = new THREE.CylinderGeometry(0.07, 0.75, 6.4, 24, 1, true); cono.translate(0, -3.2, 0); const NH = 12, haces = new THREE.InstancedMesh(cono, haz, NH), tonos = [], cols = ['#4fc3f7', '#f06292', '#b388ff', '#ffd54f'];
  for (let k = 0; k < NH; k++) { q.set(cols[k % 4]); tonos.push(q.r, q.g, q.b); } cono.setAttribute('tono', new THREE.InstancedBufferAttribute(new Float32Array(tonos), 3)); haces.frustumCulled = false; g.add(haces);
  const halo = haloTex(); for (let k = 0; k < NH; k++) { const a = Math.PI + (k + 0.5) / NH * Math.PI, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: cols[k % 4], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(0.8); s.position.set(Math.cos(a) * 4.35, 6.35, Math.sin(a) * 4.35 + Z); g.add(s); }

  // Confeti
  const NC = 160, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.055), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), NC), pc = Array.from({ length: NC }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: rnd() * 8 }));
  pc.forEach((_, i) => conf.setColorAt(i, q.set(['#ffe066', '#ff8fb8', '#4dd0e1', '#b388ff', '#a5e65a'][i % 5]))); conf.visible = false; conf.frustumCulled = false; g.add(conf); let tc = 0; const Q = new THREE.Quaternion(), U = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), PP = new THREE.Vector3();

  return {
    fiesta(grande) { uni.salto.value = 1; this.ts = grande ? 3.2 : 1.6; if (!grande && grande !== undefined) return; tc = 4.5; conf.visible = true; pc.forEach(o => { const s = rnd() < 0.5 ? -1 : 1; o.p.set(s * 1.7, 1, -0.1); o.v.set(-s * (rnd() * 1.6 - 0.3), 3.4 + rnd() * 2.4, rnd() * 1.4 - 0.1); }); },
    animar() { this.ts = 1.1; uni.salto.value = 0.6; },
    ts: 0,
    update(dt) {
      uni.t.value += dt; if (this.ts > 0) this.ts -= dt; else uni.salto.value *= Math.max(0, 1 - dt * 4);
      for (let k = 0; k < NH; k++) { const a = Math.PI + (k + 0.5) / NH * Math.PI, w = uni.t.value * 0.35 + k * 1.7; E.set(0.08 * Math.sin(w * 0.8), 0, 0.3 * Math.sin(w), 'XYZ'); m.compose(PP.set(Math.cos(a) * 4.35, 6.35, Math.sin(a) * 4.35 + Z), Q.setFromEuler(E), U); haces.setMatrixAt(k, m); } haces.instanceMatrix.needsUpdate = true;
      a1.material.color.setHSL(0.52 + 0.04 * Math.sin(uni.t.value), 0.9, 0.55); a2.material.color.setHSL(0.9 + 0.05 * Math.sin(uni.t.value * 0.7), 0.8, 0.5);
      if (tc > 0) { tc -= dt; pc.forEach((o, i) => { o.v.y -= 3.6 * dt; o.v.multiplyScalar(1 - dt * 0.9); if (o.v.y < -0.9) o.v.y = -0.9; o.p.addScaledVector(o.v, dt); o.r.set(o.w + tc * 5, o.w * 2 + tc * 3, 0); m.compose(o.p, Q.setFromEuler(o.r), U); conf.setMatrixAt(i, m); }); conf.instanceMatrix.needsUpdate = true; if (tc <= 0) conf.visible = false; }
    },
  };
}
