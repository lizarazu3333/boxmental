// Motor de secuencias: genera las series de cada nivel, los números del tablero, las pistas y el tipo de error.
// Sin dependencias, para poder probarlo aparte.
const R = Math.random;
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = a => a[Math.floor(R() * a.length)];
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const r2 = x => { const v = Math.round(x * 1000) / 1000; return v === 0 ? 0 : v; };
export const fmt = v => (v < 0 ? '−' : '') + String(Math.abs(r2(v)));
const sup = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
const signed = d => (d < 0 ? '− ' : '+ ') + fmt(Math.abs(d));
const sr = d => (d < 0 ? 'Restar ' : 'Sumar ') + fmt(Math.abs(d));

export const LEVELS = [
  { short: 'Contar', name: 'Contar de 1 en 1', etapa: 'primaria' },
  { short: '2, 5 y 10', name: 'Saltos de 2, de 5 y de 10', etapa: 'primaria' },
  { short: 'Tablas 2 a 5', name: 'Tablas del 2 al 5', etapa: 'primaria' },
  { short: 'Tablas 6 a 9', name: 'Tablas del 6 al 9', etapa: 'primaria' },
  { short: 'Saltos libres', name: 'Saltos desde cualquier número', etapa: 'primaria y secundaria' },
  { short: 'Dos reglas', name: 'Dos reglas que se turnan', etapa: 'secundaria' },
  { short: 'Crecientes', name: 'Saltos que van cambiando', etapa: 'secundaria' },
  { short: '− y decimales', name: 'Negativos y decimales', etapa: 'secundaria' },
  { short: 'Multiplicar', name: 'Multiplicar, dividir y Fibonacci', etapa: 'preparatoria' },
  { short: 'Fórmulas', name: 'Término general', etapa: 'universidad' },
];

const run = (a, n, f) => { const t = [a]; while (t.length < n) t.push(r2(f(t[t.length - 1], t.length, t))); return t; };
const REGLA = '¿Cuál es la regla de esta secuencia?';

// Serie aritmética
function arit(a, d, n, extra = {}) {
  return { tipo: 'aritmetica', terms: run(a, n, x => x + d), paso: (p, e) => `${fmt(p)} ${signed(d)} = ${fmt(e)}`, titulo: 'Completa la secuencia',
    pista: 'Fíjate en el salto de un número al siguiente. ¿Siempre es igual?',
    pregunta: { q: REGLA, ok: sr(d), mal: [sr(-d), sr(d + (Math.abs(d) < 1 ? d : Math.sign(d)))] }, ...extra };
}
function tabla(k, reves) {
  let t = Array.from({ length: 10 }, (_, i) => k * (i + 1)); if (reves) t.reverse();
  const si = shuffle(t).slice(0, 2); let no; do { no = k * ri(2, 9) + pick([-1, 1, 2]); } while (no % k === 0);
  return { tipo: 'tabla', k, terms: t, titulo: `Tabla del ${k}` + (reves ? ', de regreso' : ''), paso: (p, e) => `${k} × ${e / k} = ${e}`,
    pista: reves ? `Vas de regreso: a cada número réstale ${k}.` : `Cada número es el anterior más ${k}.`,
    pregunta: { q: `¿Qué número NO está en la tabla del ${k}?`, ok: String(no), mal: si.map(String) } };
}
// Diferencias dadas por una función del índice
function porSaltos(a, n, dif, o) { return { terms: run(a, n, (x, i) => x + dif(i)), titulo: 'Completa la secuencia', paso: (p, e) => `${fmt(p)} ${signed(r2(e - p))} = ${fmt(e)}`, ...o }; }

const GEN = [
  () => pick([() => arit(1, 1, 10), () => arit(ri(5, 40), 1, 9), () => arit(ri(12, 50), -1, 9)])(),
  () => { const d = pick([2, 2, 5, 5, 10, 10]), n = d === 10 ? 9 : 10; return R() < 0.3 ? arit(d * n + (d === 10 ? ri(0, 9) : 0), -d, n - 1) : arit(d === 10 ? ri(1, 9) : d === 2 ? ri(1, 20) : 5 * ri(1, 5), d, n); },
  () => tabla(ri(2, 5), R() < 0.2),
  () => tabla(ri(6, 9), R() < 0.3),
  () => { const d = ri(3, 9); return R() < 0.5 ? arit(ri(1, 30), d, 8) : arit(d * 7 + ri(1, 25), -d, 8); },
  () => { const a = ri(3, 9); let b = ri(1, 5); if (b === a) b = a - 1; const s = R() < 0.6 ? -1 : 1;
    if (s < 0 && b >= a) b = a - 1;
    return porSaltos(ri(1, 15), 9, i => i % 2 ? a : s * b, { tipo: 'dos_reglas', pista: 'Aquí hay dos reglas que se turnan: mira un salto sí y otro no.',
      pregunta: { q: REGLA, ok: `${sr(a)} y luego ${sr(s * b).toLowerCase()}`, mal: [`${sr(a)} siempre`, `${sr(s * b)} y luego ${sr(-a).toLowerCase()}`] } }); },
  () => pick([
    () => { const a = ri(1, 9), c = ri(1, 3); return porSaltos(a, 8, i => i * c, { tipo: 'saltos_crecientes', pista: 'Los saltos no son iguales: escribe cuánto crece cada uno.', pregunta: { q: '¿Qué pasa con los saltos?', ok: `Cada salto crece ${c}`, mal: ['Todos los saltos son iguales', 'Cada salto es el doble del anterior'] } }); },
    () => ({ tipo: 'cuadrados', terms: Array.from({ length: 9 }, (_, i) => (i + 1) ** 2), titulo: 'Completa la secuencia', paso: (p, e) => `${Math.sqrt(e)} × ${Math.sqrt(e)} = ${e}`, pista: 'Prueba multiplicar cada posición por ella misma: 1 × 1, 2 × 2…',
      pregunta: { q: REGLA, ok: 'Posición por ella misma', mal: ['Posición por 2', 'Sumar siempre 3'] } }),
    () => { const a = ri(40, 60), c = 1; return porSaltos(a, 8, i => -i * c, { tipo: 'saltos_crecientes', pista: 'Baja cada vez más: mira cuánto se resta en cada salto.', pregunta: { q: '¿Qué pasa con los saltos?', ok: 'Cada vez se resta 1 más', mal: ['Siempre se resta 1', 'Cada vez se resta 1 menos'] } }); },
  ])(),
  () => pick([
    () => { const d = -ri(2, 7); return arit(ri(5, 15), d, 8, { pista: 'Sigue restando aunque pases del cero: del otro lado están los negativos.' }); },
    () => { const d = ri(2, 6); return arit(-d * 4 + ri(1, d - 1 || 1), d, 8, { pista: 'Al sumar te acercas al cero y luego lo pasas.' }); },
    () => { const d = pick([0.5, 0.25, 1.5, 0.2, 2.5]); return arit(r2(d * ri(1, 5)), d, 8, { pista: `Cada salto mide lo mismo. Compara los dos primeros números.` }); },
    () => { const d = -pick([0.5, 0.25, 1.5]); return arit(r2(-d * ri(8, 10)), d, 8); },
  ])(),
  () => pick([
    () => { const r = pick([2, 2, 3]), a = r === 2 ? ri(1, 6) : ri(1, 3); return { tipo: 'geometrica', r, terms: run(a, r === 2 ? 8 : 6, x => x * r), titulo: 'Completa la secuencia', paso: (p, e) => `${p} × ${r} = ${e}`, pista: 'Los saltos crecen muy rápido: prueba multiplicar en vez de sumar.', pregunta: { q: REGLA, ok: `Multiplicar por ${r}`, mal: [`Sumar ${a * (r - 1)}`, `Multiplicar por ${r + 1}`] } }; },
    () => { const a = pick([1, 3, 5]) * 64; return { tipo: 'geometrica', r: 0.5, terms: run(a, 7, x => x / 2), titulo: 'Completa la secuencia', paso: (p, e) => `${p} ÷ 2 = ${e}`, pista: 'Cada número es una parte del anterior. ¿Qué parte?', pregunta: { q: REGLA, ok: 'Dividir entre 2', mal: ['Restar 2', `Restar ${a / 2}`] } }; },
    () => { const a = ri(1, 3), b = a + ri(1, 3); const t = [a, b]; while (t.length < 9) t.push(t[t.length - 1] + t[t.length - 2]); return { tipo: 'fibonacci', terms: t, minShown: 4, titulo: 'Completa la secuencia', paso: (p, e, i) => `${t[i - 2]} + ${p} = ${e}`, pista: 'Mira dos números seguidos: juntos forman el que sigue.', pregunta: { q: REGLA, ok: 'Sumar los dos anteriores', mal: ['Multiplicar por 2', `Sumar siempre ${b - a}`] } }; },
    () => { const a = ri(1, 4), c = pick([1, -1]); if (a + c === 0) return GEN[8](); const A = a + (c < 0 ? 1 : 0); return { tipo: 'doble_y_mas', terms: run(A, 7, x => 2 * x + c), titulo: 'Completa la secuencia', paso: (p, e) => `${p} × 2 ${signed(c)} = ${e}`, pista: 'Son dos pasos: primero el doble y luego un pequeño ajuste.', pregunta: { q: REGLA, ok: `El doble ${c > 0 ? 'más' : 'menos'} 1`, mal: ['El doble', `El doble ${c > 0 ? 'menos' : 'más'} 1`] } }; },
  ])(),
  () => { const c = ri(1, 5), m = ri(3, 7);
    const F = pick([
      { f: `${m}n − ${c}`, v: n => m * n - c, s: n => `${m}(${n}) − ${c}`, g: 'lineal' }, { f: `n² + ${c}`, v: n => n * n + c, s: n => `${n}² + ${c}`, g: 'cuadrático' },
      { f: 'n² − n', v: n => n * n - n, s: n => `${n}² − ${n}`, g: 'cuadrático' }, { f: `2n² − ${c}`, v: n => 2 * n * n - c, s: n => `2(${n}²) − ${c}`, g: 'cuadrático' },
      { f: `2ⁿ − ${c}`, v: n => 2 ** n - c, s: n => `2${sup(n)} − ${c}`, g: 'exponencial' }, { f: 'n(n + 1) / 2', v: n => n * (n + 1) / 2, s: n => `${n}(${n + 1}) / 2`, g: 'cuadrático' },
      { f: `${20 + c} − ${m}n`, v: n => 20 + c - m * n, s: n => `${20 + c} − ${m}(${n})`, g: 'lineal' }, { f: '(−1)ⁿ · n²', v: n => (n % 2 ? -1 : 1) * n * n, s: n => `(−1)${sup(n)} · ${n}²`, g: 'alternante' },
    ]);
    const ok = F.g === 'alternante' ? 'Cambia de signo en cada término' : `Crecimiento ${F.g}`;
    const all = ['Crecimiento lineal', 'Crecimiento cuadrático', 'Crecimiento exponencial', 'Cambia de signo en cada término'];
    if (F.f === `${20 + c} − ${m}n`) return { tipo: 'formula', terms: [1, 2, 3, 4, 5, 6, 7].map(F.v), minShown: 0, titulo: `aₙ = ${F.f}`, paso: (p, e, i) => `${F.s(i + 1)} = ${fmt(e)}`, pista: 'Empieza con n = 1, luego n = 2… y sustituye n en la fórmula.', pregunta: { q: '¿Cómo cambia la secuencia?', ok: `Baja ${m} en cada término`, mal: [`Baja ${20 + c} en cada término`, `Sube ${m} en cada término`] } };
    return { tipo: 'formula', terms: [1, 2, 3, 4, 5, 6, 7].map(F.v), minShown: 0, titulo: `aₙ = ${F.f}`, paso: (p, e, i) => `${F.s(i + 1)} = ${fmt(e)}`, pista: 'Empieza con n = 1, luego n = 2… y sustituye n en la fórmula.', pregunta: { q: '¿Cómo cambia la secuencia?', ok, mal: shuffle(all.filter(x => x !== ok)).slice(0, 2) } }; },
];

// Crea una secuencia completa. visibles: qué términos se dan ya resueltos.
export function crear(level, evitar = []) {
  for (let k = 0; k < 200; k++) {
    const s = GEN[level - 1](), t = s.terms;
    if (new Set(t).size !== t.length || t.some(v => Math.abs(v) > 999 || (level < 8 && v < 0))) continue;
    const firma = t.join(); if (evitar.includes(firma) && k < 150) continue;
    s.firma = firma; s.nivel = level;
    const vis = s.minShown ?? (level === 1 ? 1 : level <= 4 ? 2 : level === 6 ? 5 : level === 7 ? 4 : 3);
    s.visible = t.map((_, i) => i < vis);
    // En los niveles 5 a 8 la mitad de las secuencias trae además un término ya puesto más adelante (hay que rellenar el hueco)
    if (level >= 5 && level <= 8 && R() < 0.5) s.visible[t.length - 2] = true;
    s.pregunta.opciones = shuffle([s.pregunta.ok, ...s.pregunta.mal]);
    if (new Set(s.pregunta.opciones).size < 3) continue;
    return s;
  }
  throw new Error('No se pudo crear la secuencia del nivel ' + level);
}

const rev = v => { const s = String(Math.abs(v)); return Number.isInteger(v) && s.length > 1 ? Math.sign(v) * +s.split('').reverse().join('') : null; };

// Números del tablero: todos los de la secuencia más distractores que delatan errores comunes.
export function tablero(s, celdas) {
  const t = s.terms, out = new Set(t), neg = t.some(v => v < 0), ent = t.every(Number.isInteger), cand = [];
  const ok = v => v !== null && Number.isFinite(v) && !out.has(v) && Math.abs(v) <= 999 && (neg || v >= 0) && (!ent || Number.isInteger(v));
  t.forEach((e, i) => {
    if (s.visible[i]) return; const p = i ? t[i - 1] : e, d = i ? e - p : 1, pd = i > 1 ? p - t[i - 2] : d, u = ent ? 1 : Math.abs(d);
    const c = [e + u, e - u, p - d, p + pd, rev(e), e + 10, e - 10];
    if (neg) c.push(-e); if (s.k) c.push((s.k + 1) * (e / s.k), (s.k - 1) * (e / s.k)); if (s.r) c.push(p + s.r, p + pd); if (!ent) c.push(r2(e + 0.1), r2(e * 10));
    cand.push(...shuffle(c.map(v => v === null ? v : r2(v))).slice(0, 5));
  });
  for (const v of shuffle(cand)) if (out.size < celdas && ok(v)) out.add(v);
  const lo = Math.min(...t), hi = Math.max(...t), span = Math.max(hi - lo, ent ? celdas : 6); let g = 0;
  const q = ent ? 1 : t.some(v => (v * 100) % 10 !== 0) ? 0.25 : t.every(v => Number.isInteger(v * 2)) ? 0.5 : 0.1;   // rejilla de valores posibles
  while (out.size < celdas && g++ < 8000) { const a = Math.max(neg ? -999 : ent ? 1 : 0, lo - (neg ? span * 0.1 + g / 100 : span * 0.1)), z = Math.min(999, Math.min(hi, lo + span) + span * 0.15 + g / 50), v = r2(ri(Math.ceil(a / q), Math.floor(z / q)) * q); if (ok(v)) out.add(v); }
  return shuffle([...out]);
}

export const ERR = {
  repitio_termino: 'no repetir números que ya están en la secuencia', salto_termino: 'ir paso a paso, sin saltarte números', signo: 'cuidar el signo',
  direccion_contraria: 'ver si la secuencia sube o baja', mismo_salto: 'revisar si el salto cambia', sumo_en_vez_de_multiplicar: 'distinguir sumar de multiplicar',
  otro_multiplo: 'el orden de la tabla', tabla_vecina: 'no mezclar tablas vecinas', digitos_invertidos: 'el orden de las cifras', por_diez: 'las decenas', por_uno: 'contar bien el salto', cercano: 'calcular el salto exacto', otro: 'encontrar la regla',
};
export function clasificar(s, i, v) {
  const t = s.terms, e = t[i], p = i ? t[i - 1] : null, d = p === null ? null : r2(e - p), k = t.indexOf(v);
  if (k >= 0) return k < i || s.visible[k] ? 'repitio_termino' : 'salto_termino';
  if (v === -e) return 'signo';
  if (d !== null && r2(p - d) === v) return 'direccion_contraria';
  if (s.r && p !== null && r2(p + s.r) === v) return 'sumo_en_vez_de_multiplicar';
  if (i > 1 && r2(p + (p - t[i - 2])) === v) return 'mismo_salto';
  if (s.k) { const m = e / s.k; if (v === (s.k + 1) * m || v === (s.k - 1) * m) return 'tabla_vecina'; if (v % s.k === 0) return 'otro_multiplo'; }
  if (rev(e) === v) return 'digitos_invertidos';
  if (Math.abs(r2(v - e)) === 10) return 'por_diez';
  if (Math.abs(r2(v - e)) === 1) return 'por_uno';
  return Math.abs(v - e) <= Math.max(3, Math.abs(d || 0) * 0.5) ? 'cercano' : 'otro';
}

// Piezas de voz de un número
const HUND = ['', 'ciento', 'h200', 'h300', 'h400', 'h500', 'h600', 'h700', 'h800', 'h900'];
export function voz(v) {
  if (v < 0) return ['menos', ...voz(-v)];
  const [e, f] = String(r2(v)).split('.'), n = +e, h = Math.floor(n / 100), r = n % 100;
  const a = n <= 130 ? ['n' + n] : [HUND[h], ...(r ? ['n' + r] : [])];
  return f ? [...a, 'punto', ...(f[0] === '0' ? ['n0', 'n' + +f] : ['n' + +f])] : a;
}
