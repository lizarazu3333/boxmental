// Matemáticas del juego: valores de las canastas por nivel, operaciones, pistas y tipos de error.
// Todos los valores son fracciones exactas {n, d}, así no hay errores de redondeo.
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
export const Q = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g || 0, d: d / g }; };
export const add = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
export const mulK = (a, k) => Q(a.n * k, a.d);
export const eq = (a, b) => !!a && !!b && a.n === b.n && a.d === b.d;
export const num = q => q.n / q.d;

const I = n => ({ t: neg(String(n)), ...Q(n) });
const D = s => ({ t: s, ...Q(Math.round(parseFloat(s) * 100), 100) });
const F = (n, d) => ({ t: `${n}/${d}`, ...Q(n, d) });
const X = (t, n, exp, ...traps) => ({ t, ...Q(n), exp, traps });
function neg(s) { return s.replace('-', '−'); }

// Las canastas van de la más baja a la más alta.
export const LEVELS = [
  { short: '1 al 8', name: 'Del 1 al 8', etapa: '1.º y 2.º de primaria', kind: 'ent', paso: true, v: [1, 2, 3, 4, 5, 6, 7, 8].map(I) },
  { short: 'Fáciles', name: 'Dobles, cincos y dieces', etapa: '2.º y 3.º de primaria', kind: 'ent', paso: true, v: [1, 2, 3, 4, 5, 6, 10, 20].map(I) },
  { short: 'Tablas', name: 'Tablas del 2 al 9', etapa: '3.º y 4.º de primaria', kind: 'ent', paso: true, v: [2, 3, 4, 5, 6, 7, 8, 9].map(I) },
  { short: 'Al 12', name: 'Tablas hasta el 12', etapa: '4.º y 5.º de primaria', kind: 'ent', paso: true, v: [4, 6, 7, 8, 9, 10, 11, 12].map(I) },
  { short: 'Decenas', name: 'Decenas y quincenas', etapa: '5.º y 6.º de primaria', kind: 'ent', paso: true, v: [10, 15, 20, 25, 30, 40, 50, 60].map(I) },
  { short: '2 cifras', name: 'Números de dos cifras', etapa: '6.º y 1.º de secundaria', kind: 'ent', paso: false, v: [12, 13, 15, 18, 21, 24, 25, 32].map(I) },
  { short: 'Signos', name: 'Positivos y negativos', etapa: 'secundaria', kind: 'ent', paso: true, meta: 'Reto: que tu total quede lo más cerca posible de cero', v: [-6, 4, -3, 7, -8, 5, -2, 9].map(I) },
  { short: 'Decimales', name: 'Números decimales', etapa: 'secundaria', kind: 'dec', paso: true, v: ['0.5', '0.8', '1.2', '1.5', '2.5', '3.4', '4.25', '5.75'].map(D) },
  { short: 'Fracciones', name: 'Fracciones', etapa: 'secundaria y bachillerato', kind: 'frac', paso: true, v: [F(1, 6), F(1, 4), F(1, 3), F(1, 2), F(2, 3), F(3, 4), F(5, 6), F(3, 2)] },
  { short: 'Potencias', name: 'Potencias, raíces y valor absoluto', etapa: 'bachillerato y universidad', kind: 'ent', paso: false, v: [
    X('5⁰', 1, '5⁰ = 1: todo número distinto de cero elevado a la cero es 1', 0, 5), X('√16', 4, '√16 = 4, porque 4 × 4 = 16', 8), X('−2²', -4, '−2² = −(2 × 2) = −4: el exponente no toca al signo', 4), X('|−6|', 6, '|−6| = 6: es su distancia al cero', -6),
    X('2³', 8, '2³ = 2 × 2 × 2 = 8', 6), X('3²', 9, '3² = 3 × 3 = 9', 6), X('√100', 10, '√100 = 10, porque 10 × 10 = 100', 50), X('(−2)³', -8, '(−2)³ = (−2)(−2)(−2) = −8', 8, -6)] },
];

export function fmt(q, kind = 'ent') {
  if (q.d === 1) return neg(String(q.n));
  if (kind === 'frac') return neg(`${q.n}/${q.d}`);
  return neg(String(+(q.n / q.d).toFixed(4)));
}
const par = s => (/^−/.test(s) ? `(${s})` : s);

// Convierte lo que tecleó el alumno en un valor exacto; null si está incompleto.
export function parse(txt) {
  const s = txt.replace('−', '-');
  let m = s.match(/^(-?\d+)\/(\d+)$/);
  if (m) return +m[2] === 0 ? null : Q(+m[1], +m[2]);
  m = s.match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (!m || (!m[2] && !m[3])) return null;
  const f = m[3] || '', k = 10 ** f.length;
  return Q((m[1] ? -1 : 1) * (+(m[2] || 0) * k + +(f || 0)), k);
}

// Las operaciones de la ronda, a partir de los encestes: una multiplicación por canasta usada y luego la suma.
export function buildOps(counts, level) {
  const L = LEVELS[level - 1], ops = [], parts = [];
  counts.forEach((c, i) => {
    if (!c) return;
    const v = L.v[i], ans = mulK(v, c);
    parts.push(ans);
    ops.push({ fase: 'multiplicacion', i, c, v, ans, kind: L.kind, text: `${c} × ${par(v.t)}` });
  });
  if (parts.length > 1) {
    if (L.paso) {
      let acc = parts[0];
      for (let k = 1; k < parts.length; k++) {
        const ans = add(acc, parts[k]);
        ops.push({ fase: 'suma', terms: [acc, parts[k]], ans, kind: L.kind, paso: k, pasos: parts.length - 1, text: sumText([acc, parts[k]], L.kind) });
        acc = ans;
      }
    } else {
      ops.push({ fase: 'suma', terms: parts, ans: parts.reduce(add), kind: L.kind, paso: 1, pasos: 1, text: sumText(parts, L.kind) });
    }
  }
  return { ops, total: parts.length ? parts.reduce(add) : Q(0) };
}
export const sumText = (ts, kind) => ts.map((t, k) => (k ? par(fmt(t, kind)) : fmt(t, kind))).join(' + ');

// ---------- Pistas (de menos a más ayuda) ----------
export function hint(op, n) {
  const f = q => fmt(q, op.kind);
  if (op.fase === 'multiplicacion') {
    const { c, v } = op, val = f(v), plain = { ...v, t: val };
    if (n === 1 && v.exp) return `Primero la canasta: ${v.exp}`;
    if (n === 1) return c === 1 ? 'Es un solo enceste: vale lo que dice la canasta.' : `Multiplicar es sumar grupos iguales: ${Array(Math.min(c, 6)).fill(par(plain.t)).join(' + ')}${c > 6 ? ` … (${c} veces)` : ''}`;
    if (c === 1) return `1 × ${par(val)} es el mismo ${val}.`;
    if (op.kind === 'ent' && v.n > 10 && v.n % 10 && !v.exp) { const t = Math.floor(v.n / 10) * 10; return `Sepáralo: ${c} × ${t} = ${c * t}  y  ${c} × ${v.n - t} = ${c * (v.n - t)}. Ahora súmalos.`; }
    if (op.kind === 'frac') return `Multiplica solo el numerador: ${c} × ${v.n} = ${c * v.n}. El denominador ${v.d} se queda igual.`;
    const seq = []; for (let k = Math.max(1, c - 4); k < c; k++) seq.push(f(mulK(v, k)));
    return `Cuenta de ${val} en ${val}: ${c > 5 ? '… ' : ''}${seq.join(', ')}, ¿?`;
  }
  const ts = op.terms;
  if (op.kind === 'frac') {
    const d = ts.reduce((m, t) => m * t.d / gcd(m, t.d), 1), ns = ts.map(t => t.n * d / t.d);
    return n === 1 ? `Busca un denominador común: ${d}.` : `${ns.map(x => `${x}/${d}`).join(' + ')}. Ahora suma los numeradores.`;
  }
  if (ts.length > 2) {
    if (n === 1) return 'Ve de dos en dos: suma los primeros dos y al resultado agrégale el siguiente.';
    let acc = ts[0]; const seq = []; for (let k = 1; k < ts.length - 1; k++) { acc = add(acc, ts[k]); seq.push(f(acc)); }
    return `Vas sumando: ${seq.join(' → ')}. Falta agregar ${f(ts[ts.length - 1])}.`;
  }
  const [a, b] = ts;
  if (a.n < 0 || b.n < 0) {
    if (n === 1) return (a.n < 0) === (b.n < 0) ? 'Tienen el mismo signo: suma los números y conserva el signo.' : 'Tienen signos distintos: resta los números y pon el signo del que está más lejos del cero.';
    return b.n < 0 ? `En la recta numérica, empieza en ${f(a)} y avanza ${f(Q(-b.n, b.d))} hacia la izquierda.` : `En la recta numérica, empieza en ${f(a)} y avanza ${f(b)} hacia la derecha.`;
  }
  if (op.kind === 'dec') return n === 1 ? 'Alinea los puntos: enteros con enteros y décimos con décimos.' : `Enteros: ${Math.floor(num(a))} + ${Math.floor(num(b))}. Decimales: ${dec(a)} + ${dec(b)}.`;
  const T = x => Math.floor(x / 10) * 10;
  if (n === 1 || a.n < 10 || b.n < 10) return `Empieza en ${Math.max(a.n, b.n)} y agrega ${Math.min(a.n, b.n)}.`;
  return `Decenas: ${T(a.n)} + ${T(b.n)} = ${T(a.n) + T(b.n)}. Unidades: ${a.n % 10} + ${b.n % 10} = ${a.n % 10 + b.n % 10}. Júntalas.`;
}
const dec = q => String(+(num(q) - Math.floor(num(q))).toFixed(2));

// ---------- Tipo de error ----------
export const ERR_TXT = { sumo_en_vez_de_multiplicar: 'sumar en vez de multiplicar', un_grupo_de_mas: 'contar un grupo de más', un_grupo_de_menos: 'contar un grupo de menos',
  tabla_vecina: 'confundir con la tabla vecina', signo: 'el signo', digitos_invertidos: 'invertir los dígitos', punto_decimal: 'la posición del punto decimal',
  multiplico_denominador: 'multiplicar también el denominador', valor_de_la_canasta: 'calcular el valor de la potencia o raíz', omitio_un_sumando: 'olvidar un sumando',
  olvido_llevada: 'la llevada', resto_en_vez_de_sumar: 'restar en vez de sumar', sumo_denominadores: 'sumar los denominadores', cercano: 'un resultado muy cercano', otro: 'otro cálculo' };
export function classify(op, r) {
  const a = op.ans, same = q => eq(r, q);
  const rev = q => q.d === 1 && Math.abs(q.n) > 9 ? Q(Math.sign(q.n) * +String(Math.abs(q.n)).split('').reverse().join('')) : null;
  if (op.fase === 'multiplicacion') {
    const { c, v } = op;
    if (v.traps && v.traps.some(t => same(Q(t * c)))) return 'valor_de_la_canasta';
    if (same(Q(-a.n, a.d))) return 'signo';
    if (op.kind === 'frac' && c > 1 && same(v)) return 'multiplico_denominador';
    if (same(add(v, Q(c)))) return 'sumo_en_vez_de_multiplicar';
    if (same(mulK(v, c + 1))) return 'un_grupo_de_mas';
    if (same(mulK(v, c - 1))) return 'un_grupo_de_menos';
    if (same(add(a, Q(c))) || same(add(a, Q(-c)))) return 'tabla_vecina';
  } else {
    const ts = op.terms;
    if (ts.length > 1 && ts.some(t => same(add(a, Q(-t.n, t.d))))) return 'omitio_un_sumando';
    if (ts.length === 2 && (same(add(ts[0], Q(-ts[1].n, ts[1].d))) || same(add(ts[1], Q(-ts[0].n, ts[0].d))))) return op.terms.some(t => t.n < 0) ? 'signo' : 'resto_en_vez_de_sumar';
    if (op.kind === 'frac' && same(Q(ts.reduce((s, t) => s + t.n, 0), ts.reduce((s, t) => s + t.d, 0)))) return 'sumo_denominadores';
    if (same(Q(-a.n, a.d))) return 'signo';
    const carry = op.kind === 'dec' ? [1] : [10, 100];
    if (op.kind !== 'frac' && carry.some(k => same(add(a, Q(-k))))) return 'olvido_llevada';
  }
  if (rev(a) && same(rev(a))) return 'digitos_invertidos';
  if (op.kind === 'dec' && [10, 100].some(k => same(mulK(a, k)) || same(Q(a.n, a.d * k)))) return 'punto_decimal';
  if (Math.abs(num(r) - num(a)) <= (op.kind === 'ent' ? 2 : 0.2)) return 'cercano';
  return 'otro';
}

// ---------- Voz ----------
const HUND = [null, 'ciento', 'h200', 'h300', 'h400', 'h500', 'h600', 'h700', 'h800', 'h900'];
export function numTokens(n) {
  if (n < 0) return ['menos', ...numTokens(-n)];
  if (n <= 130) return ['n' + n];
  if (n >= 1000) { const k = Math.floor(n / 1000), r = n % 1000; return [...(k > 1 ? numTokens(k) : []), 'mil', ...(r ? numTokens(r) : [])]; }
  const h = Math.floor(n / 100), r = n % 100;
  return [HUND[h], ...(r ? ['n' + r] : [])];
}
export function valTokens(q, kind) {
  if (q.d === 1) return numTokens(q.n);
  if (kind === 'frac') return [];
  const [e, f] = String(Math.abs(+num(q).toFixed(2))).split('.');
  return [...(q.n < 0 ? ['menos'] : []), ...numTokens(+e), 'punto', ...(f[0] === '0' ? ['n0', 'n' + f[1]] : ['n' + +f])];
}
export function opTokens(op) {
  if (op.fase === 'multiplicacion') return [...(op.c === 1 ? ['un_enceste'] : [...numTokens(op.c), 'encestes']), 'de_' + op.v.t, 'cuantos'];
  if (op.kind === 'frac' || op.terms.length > 2) return ['suma_pantalla'];
  return [...valTokens(op.terms[0], op.kind), 'mas', ...valTokens(op.terms[1], op.kind)];
}
