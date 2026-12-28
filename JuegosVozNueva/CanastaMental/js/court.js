// Cancha urbana de noche: pista, muro, árboles, edificios con ventanas encendidas, reflectores y luna.
import * as THREE from 'three';
import { canvasTex, fitFont } from './util.js';

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const HALF = 10;

function grain(c, w, h, n, a) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; c.fillRect(rnd() * w, rnd() * h, 2, 2); } }

function floorTex() {
  return canvasTex(2048, 2048, (c, w) => {
    const m = w / (HALF * 2), C = w / 2;
    c.fillStyle = '#7c3f3c'; c.fillRect(0, 0, w, w);
    c.fillStyle = '#566170'; c.fillRect(C - 7.2 * m, C - 7.2 * m, 14.4 * m, 14.4 * m);
    c.fillStyle = '#3f6f8c'; c.beginPath(); c.arc(C, C, 3 * m, 0, 7); c.fill();
    c.fillStyle = '#c1693f'; c.beginPath(); c.arc(C, C, 1.7 * m, 0, 7); c.fill();
    grain(c, w, w, 90000, 0.12);
    c.strokeStyle = '#f2f2ee'; c.lineWidth = 0.06 * m;
    c.strokeRect(C - 7.2 * m, C - 7.2 * m, 14.4 * m, 14.4 * m);
    for (const r of [1.7, 3, 5]) { c.beginPath(); c.arc(C, C, r * m, 0, 7); c.stroke(); }
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.beginPath(); c.moveTo(C + Math.cos(a) * 3 * m, C + Math.sin(a) * 3 * m); c.lineTo(C + Math.cos(a) * 5 * m, C + Math.sin(a) * 5 * m); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.9)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${0.62 * m}px system-ui, sans-serif`;
    for (let k = 0; k < 4; k++) { c.save(); c.translate(C, C); c.rotate(k * Math.PI / 2); c.fillText(k % 2 ? 'DISCALCULIA CLUB' : 'CANASTA MENTAL', 0, 6.2 * m); c.restore(); }
    // luz de los reflectores ya pintada en el piso
    const g = c.createRadialGradient(C, C, 0, C, C, C * 1.35); g.addColorStop(0, 'rgba(255,240,205,.20)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,10,.62)'); c.fillStyle = g; c.fillRect(0, 0, w, w);
  }).tex;
}
function wallTex() {
  return canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = '#8d918f'; c.fillRect(0, 0, w, h); grain(c, w, h, 16000, 0.1);
    for (let i = 0; i < 26; i++) { const x = rnd() * w, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(40,45,40,${0.1 + rnd() * 0.2})`); g.addColorStop(1, 'rgba(40,45,40,0)'); c.fillStyle = g; c.fillRect(x, 0, 8 + rnd() * 30, h * (0.4 + rnd() * 0.6)); }
    c.strokeStyle = 'rgba(40,40,40,.5)'; c.lineWidth = 3; for (let x = 0; x < w; x += 256) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  }, [4, 1]).tex;
}
function facadeTex(base) {
  const lit = [];
  const day = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h); grain(c, w, h, 15000, 0.07);
    const nx = 8, ny = 7, cw = w / nx, ch = h / ny;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const X = x * cw + cw * 0.26, Y = y * ch + ch * 0.2, W = cw * 0.48, H = ch * 0.6; c.fillStyle = '#d8cfc0'; c.fillRect(X - 7, Y - 7, W + 14, H + 14); c.fillStyle = '#18202c'; c.fillRect(X, Y, W, H); lit.push([X, Y, W, H, rnd() < 0.42]); }
  }).tex;
  const glow = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    for (const [X, Y, W, H, on] of lit) if (on) { const g = c.createLinearGradient(0, Y, 0, Y + H); const t = rnd() < 0.75 ? ['#ffd793', '#d98c3a'] : ['#d6e6ff', '#7f9cc4']; g.addColorStop(0, t[0]); g.addColorStop(1, t[1]); c.fillStyle = g; c.fillRect(X, Y, W, H); c.fillStyle = 'rgba(40,20,10,.75)'; c.fillRect(X + W / 2 - 3, Y, 6, H); c.fillRect(X, Y + H * 0.4, W, 5); }
  }).tex;
  return { day, glow };
}

export function buildCourt(scene) {
  const g = new THREE.Group(); scene.add(g);
  scene.fog = new THREE.Fog(0x141c33, 22, 70);

  // Cielo con degradado, estrellas y luna
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 d; void main(){ float h=clamp(normalize(d).y,0.,1.); vec3 a=vec3(.36,.22,.28), b=vec3(.08,.10,.24), c=vec3(.012,.018,.06); vec3 k=mix(a,b,smoothstep(0.,.28,h)); k=mix(k,c,smoothstep(.2,.8,h)); gl_FragColor=vec4(k,1.); }' }));
  g.add(sky);
  const sp = [], sc = []; for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, y = 0.15 + rnd() * 0.85, r = Math.sqrt(1 - y * y), b = 0.35 + rnd() * 0.65; sp.push(Math.cos(a) * r * 76, y * 76, Math.sin(a) * r * 76); sc.push(b, b, b * (0.9 + rnd() * 0.2)); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  g.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true })));
  const moonT = canvasTex(256, 256, c => { const r = c.createRadialGradient(128, 128, 40, 128, 128, 128); r.addColorStop(0, 'rgba(235,235,215,.55)'); r.addColorStop(1, 'rgba(200,210,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 256, 256); c.fillStyle = '#f4f1de'; c.beginPath(); c.arc(128, 128, 46, 0, 7); c.fill(); c.fillStyle = 'rgba(150,150,140,.4)'; for (const [x, y, q] of [[115, 115, 11], [142, 132, 8], [122, 146, 6], [146, 108, 5]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } }).tex;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonT, fog: false, transparent: true, depthWrite: false })); moon.position.set(-34, 42, -46); moon.scale.setScalar(16); g.add(moon);

  // Luces
  g.add(new THREE.HemisphereLight(0xb8c8ff, 0x4a3b34, 1.25));
  const key = new THREE.DirectionalLight(0xfff0d2, 2.3); key.position.set(5, 11, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 }); g.add(key);
  const rim = new THREE.DirectionalLight(0x9db8ff, 0.9); rim.position.set(-7, 8, -8); g.add(rim);

  // Piso y pasto
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.82 })); floor.material.map.anisotropy = 8; floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const grassT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#26371f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { c.fillStyle = `hsl(${80 + rnd() * 35},${25 + rnd() * 20}%,${10 + rnd() * 18}%)`; c.fillRect(rnd() * w, rnd() * h, 2, 3 + rnd() * 5); } }, [22, 22]).tex;
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), new THREE.MeshLambertMaterial({ map: grassT })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.03; g.add(grass);

  // Muro alrededor y reja
  const wm = new THREE.MeshLambertMaterial({ map: wallTex() }), capM = new THREE.MeshLambertMaterial({ color: 0x777b7a });
  const fenceT = canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#aab4bd'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); }, [90, 8]).tex;
  const fm = new THREE.MeshBasicMaterial({ map: fenceT, color: 0x77808c, transparent: true, side: THREE.DoubleSide, depthWrite: false }), pm = new THREE.MeshStandardMaterial({ color: 0x56606a, metalness: 0.6, roughness: 0.4 });
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 2, 8), pm, 44); let pi = 0; const M = new THREE.Matrix4();
  for (let k = 0; k < 4; k++) {
    const s = new THREE.Group(); s.rotation.y = k * Math.PI / 2; g.add(s); const z = -HALF - 1.2;
    const w = new THREE.Mesh(new THREE.BoxGeometry(22.8, 1.25, 0.3), wm); w.position.set(0, 0.62, z); s.add(w);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(22.9, 0.07, 0.4), capM); cap.position.set(0, 1.28, z); s.add(cap);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(22.8, 2), fm); f.position.set(0, 2.3, z); s.add(f);
    s.updateMatrixWorld(); for (let x = -11; x <= 10.9; x += 2.2) { M.makeTranslation(x, 2.3, z).premultiply(s.matrixWorld); posts.setMatrixAt(pi++, M); }
  }
  posts.count = pi; g.add(posts);

  // Edificios
  const fac = [facadeTex('#a8826a'), facadeTex('#7e8796'), facadeTex('#9a7468')];
  [[-9, -26, 17, 13, 0], [12, -29, 19, 17, 1], [-28, -6, 16, 15, 2], [-29, 14, 18, 11, 0], [28, 2, 18, 14, 2], [29, -16, 12, 19, 1], [-4, 30, 20, 12, 1], [17, 28, 15, 16, 0]].forEach(([x, z, w, h, f]) => {
    const side = Math.abs(x) > Math.abs(z), m = new THREE.MeshLambertMaterial({ map: fac[f].day, emissive: 0xffffff, emissiveMap: fac[f].glow, emissiveIntensity: 1.0, color: 0x9098b0 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(side ? 9 : w, h, side ? w : 9), m); b.position.set(x, h / 2, z); g.add(b);
    const r = new THREE.Mesh(new THREE.BoxGeometry(side ? 9.6 : w + 0.6, 0.5, side ? w + 0.6 : 9.6), capM); r.position.set(x, h, z); g.add(r);
  });

  // Árboles (instanciados)
  const leaf = new THREE.IcosahedronGeometry(1, 2); { const p = leaf.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + 0.2 * Math.sin(p.getX(i) * 9 + p.getY(i) * 7) * Math.cos(p.getZ(i) * 8 + p.getY(i) * 3); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n); } leaf.setAttribute("normal", leaf.attributes.position.clone()); leaf.normalizeNormals(); }
  const spots = []; for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) { const t = -13 + j * 5.2 + rnd() * 2, r = 13.5 + rnd() * 3.5, a = k * Math.PI / 2; spots.push([Math.cos(a) * t - Math.sin(a) * r, Math.sin(a) * t + Math.cos(a) * r]); }
  const per = 9, leaves = new THREE.InstancedMesh(leaf, new THREE.MeshLambertMaterial({ color: 0xffffff }), spots.length * per), trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.22, 1, 8), new THREE.MeshLambertMaterial({ color: 0x4a382c }), spots.length);
  const o = new THREE.Object3D(), col = new THREE.Color(); let li = 0;
  spots.forEach(([x, z], k) => {
    const h = 3 + rnd() * 1.8; o.position.set(x, h / 2, z); o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); o.updateMatrix(); trunks.setMatrixAt(k, o.matrix);
    for (let q = 0; q < per; q++) { const a = rnd() * 6.28, r = rnd() * 1.5; o.position.set(x + Math.cos(a) * r, h + rnd() * 2.4 - 0.3, z + Math.sin(a) * r); o.rotation.set(rnd() * 3, rnd() * 3, 0); o.scale.setScalar(0.8 + rnd() * 0.75); o.updateMatrix(); leaves.setMatrixAt(li, o.matrix); leaves.setColorAt(li++, col.setHSL(0.25 + rnd() * 0.09, 0.35, 0.13 + rnd() * 0.12)); }
  });
  g.add(leaves, trunks);

  // Reflectores
  const glowT = canvasTex(128, 128, c => { const r = c.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,230,1)'); r.addColorStop(0.2, 'rgba(255,236,190,.55)'); r.addColorStop(1, 'rgba(255,220,160,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); }).tex;
  const lampM = new THREE.MeshBasicMaterial({ color: 0xfff6de });
  for (const [x, z] of [[-9.6, -9.6], [9.6, -9.6], [-9.6, 9.6], [9.6, 9.6]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 7.5, 12), pm); p.position.set(x, 3.75, z); g.add(p);
    const head = new THREE.Group(); head.position.set(x, 7.4, z); head.lookAt(0, 0, 0); g.add(head);
    for (const dx of [-0.42, 0.42]) { const bx = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.18), pm); bx.position.x = dx; head.add(bx); const l = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.34), lampM); l.position.set(dx, 0, 0.1); head.add(l); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(4.2); s.position.set(x * 0.975, 7.3, z * 0.975); g.add(s);
  }

  // Bancas, mochila y grafiti con el nombre
  const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a34 });
  for (const [x, z, r] of [[-9.2, 2.4, Math.PI / 2], [-9.2, -2.4, Math.PI / 2], [9.2, 2.4, Math.PI / 2], [9.2, -2.4, Math.PI / 2]]) {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = r; g.add(b);
    for (const d of [-0.13, 0, 0.13]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.11), wood); m.position.set(0, 0.45, d); b.add(m); }
    for (const d of [-0.7, 0.7]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.36), pm); m.position.set(d, 0.22, 0); b.add(m); }
  }
  const mural = canvasTex(1024, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; fitFont(c, 'CANASTA MENTAL', w - 60, 118, 900); c.lineWidth = 22; c.strokeStyle = '#16233f'; c.strokeText('CANASTA MENTAL', w / 2, h / 2 + 5); const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#ff9800'); q.addColorStop(0.5, '#ffeb3b'); q.addColorStop(1, '#26c6da'); c.fillStyle = q; c.fillText('CANASTA MENTAL', w / 2, h / 2 + 5); }).tex;
  for (let k = 0; k < 4; k++) { const s = new THREE.Group(); s.rotation.y = k * Math.PI / 2; g.add(s); const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.09), new THREE.MeshLambertMaterial({ map: mural, transparent: true })); m.position.set(0, 0.62, -HALF - 1.04); s.add(m); }
  g.traverse(x => { if (x.isMesh && x !== sky) { x.updateMatrixWorld(); x.matrixAutoUpdate = false; } });
  return g;
}

export function makeBallMaterial() {
  const t = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#d2691e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(80,25,0,.22)' : 'rgba(255,180,110,.16)'; c.beginPath(); c.arc(rnd() * w, rnd() * h, 1.8, 0, 7); c.fill(); }
    c.strokeStyle = '#1a1210'; c.lineWidth = 10; const L = f => { c.beginPath(); for (let x = 0; x <= w; x += 8) { const y = f(x / w); x ? c.lineTo(x, y * h) : c.moveTo(x, y * h); } c.stroke(); };
    L(() => 0.5); for (const x of [0, 0.5, 1]) { c.beginPath(); c.moveTo(x * w, 0); c.lineTo(x * w, h); c.stroke(); }
    L(u => 0.5 + 0.27 * Math.cos(u * Math.PI * 4)); 
  }).tex;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.62 });
}
