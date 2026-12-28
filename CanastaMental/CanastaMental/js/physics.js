// Física del balón: vuelo, rebotes, aros, poste y ayuda de tiro. Sin dependencias, para poder probarla aparte.
export const G = 9.8, BALL_R = 0.12, RING_R = 0.29, TUBE = 0.014, POST_R = 0.065;

const len = v => Math.hypot(v.x, v.y, v.z);

// Velocidad exacta para llegar de p al centro del aro h en un tiempo T.
export function solve(p, h, T) { return { x: (h.x - p.x) / T, y: (h.y - p.y) / T + 0.5 * G * T, z: (h.z - p.z) / T }; }

// Busca el aro que el alumno quiso tirar y corrige el tiro si iba suficientemente cerca.
// tol: 0 (sin ayuda) … 0.5 (mucha). gaze: dirección de la mirada (opcional).
export function assist(p, v, hoops, tol, gaze = null, eye = null) {
  if (tol <= 0) return null;
  let best = null; const s = len(v) || 1;
  for (const h of hoops) {
    let w = 1;
    if (gaze) { const d = { x: h.x - eye.x, y: h.y - eye.y, z: h.z - eye.z }; const c = (d.x * gaze.x + d.y * gaze.y + d.z * gaze.z) / len(d); w = 1 + 1.2 * Math.acos(Math.max(-1, Math.min(1, c))); }
    for (let T = 0.4; T <= 2.0; T += 0.04) {
      const u = solve(p, h, T);
      if (u.y - G * T > -1.8) continue;                       // debe caer dentro del aro, no pasar de lado
      const dv = Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z) / s * w;
      if (!best || dv < best.dv) best = { dv, v: u, i: h.i };
    }
  }
  return best && best.dv < tol ? best : null;
}

// Avanza un balón. ball: {p, v, target, scored, rest}. Devuelve eventos: {tipo:'aro'|'enceste'|'piso'|'poste', i, f}
export function step(ball, dt, hoops, treeTop, bound = 9.4) {
  const ev = [], N = Math.max(1, Math.ceil(dt / 0.004)), h = dt / N, p = ball.p, v = ball.v;
  for (let k = 0; k < N; k++) {
    const y0 = p.y;
    v.y -= G * h / 2; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h; v.y -= G * h / 2;
    for (const H of hoops) {
      const dx = p.x - H.x, dz = p.z - H.z, dy = p.y - H.y;
      if (Math.abs(dy) > 0.5 || Math.abs(dx) > 0.7 || Math.abs(dz) > 0.7) continue;
      const r = Math.hypot(dx, dz);
      if (!ball.scored && y0 >= H.y && p.y < H.y && r < RING_R - 0.05) {
        ball.scored = true; ball.hoop = H.i; v.x *= 0.25; v.z *= 0.25; v.y *= 0.55; ev.push({ tipo: 'enceste', i: H.i }); continue;
      }
      if (ball.scored || (ball.target !== undefined && ball.target !== null)) continue;   // el tiro corregido entra limpio
      if (r < 1e-5) continue;
      const nx = dx - dx / r * RING_R, nz = dz - dz / r * RING_R, d = Math.hypot(nx, dy, nz), min = BALL_R + TUBE;
      if (d < min && d > 1e-6) {
        const ux = nx / d, uy = dy / d, uz = nz / d, vn = v.x * ux + v.y * uy + v.z * uz;
        p.x += ux * (min - d); p.y += uy * (min - d); p.z += uz * (min - d);
        if (vn < 0) { const j = -(1 + 0.55) * vn; v.x += j * ux; v.y += j * uy; v.z += j * uz; ev.push({ tipo: 'aro', i: H.i, f: Math.min(1, -vn / 4) }); }
      }
    }
    const pr = Math.hypot(p.x, p.z), pm = BALL_R + POST_R;
    if (pr < pm && p.y < treeTop && pr > 1e-6) {
      const ux = p.x / pr, uz = p.z / pr, vn = v.x * ux + v.z * uz; p.x = ux * pm; p.z = uz * pm;
      if (vn < 0) { v.x -= 1.5 * vn * ux; v.z -= 1.5 * vn * uz; if (!ball.scored) ball.target = null; ev.push({ tipo: 'poste', f: Math.min(1, -vn / 4) }); }
    }
    if (p.y < BALL_R && v.y < 0) {
      p.y = BALL_R; ev.push({ tipo: 'piso', f: Math.min(1, -v.y / 6) });
      v.y = -v.y > 0.6 ? -v.y * 0.68 : 0; v.x *= 0.85; v.z *= 0.85; ball.floor = true;
    }
    for (const a of ['x', 'z']) if (Math.abs(p[a]) > bound) { p[a] = Math.sign(p[a]) * bound; v[a] *= -0.6; }
  }
  return ev;
}
