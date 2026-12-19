// Generadores de preguntas por nivel.
// Cada pregunta trae: texto (lo que se ve), voz (piezas de audio que se dicen),
// la respuesta correcta y dos distractores etiquetados con el tipo de error que representan.

export const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export function sh(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
export function fmt(v) { if (typeof v === 'string') return v; if (Object.is(v, -0)) v = 0; if (Number.isInteger(v)) return String(v); return String(Math.round(v * 100) / 100); }
const disp = n => (n < 0 ? `(${fmt(n)})` : fmt(n));
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = n => String(n).split('').map(d => SUP[+d]).join('');

// ---------- Voz: convierte números y fracciones en piezas de audio ----------
export function numTokens(v) {
  if (typeof v === 'string') {
    if (v.includes('/')) { const [n, d] = v.split('/').map(Number); return fracTokens(n, d); }
    v = Number(v);
  }
  if (Object.is(v, -0)) v = 0;
  if (v < 0) return ['menos', ...numTokens(-v)];
  if (!Number.isInteger(v)) {
    const [ent, dec] = fmt(v).split('.');
    const decT = dec.startsWith('0') ? dec.split('').map(d => 'n' + d) : numTokens(Number(dec));
    return [...numTokens(Number(ent)), 'punto', ...decT];
  }
  if (v <= 130) return ['n' + v];
  if (v < 200) return ['ciento', ...numTokens(v - 100)];
  if (v < 1000) { const h = Math.floor(v / 100) * 100, r = v - h; return ['h' + h, ...(r ? numTokens(r) : [])]; }
  if (v < 2000) { const r = v - 1000; return ['mil', ...(r ? numTokens(r) : [])]; }
  return String(v).split('').map(d => 'n' + d);
}
const DEN = { 5: 'quinto', 7: 'septimo', 11: 'onceavo' };
export function fracTokens(n, d) {
  const den = DEN[d];
  if (!den) return [...numTokens(n), 'sobre', ...numTokens(d)];
  return n === 1 ? ['un', den] : [...numTokens(n), den + 's'];
}
const T = (...parts) => parts.flatMap(p => (typeof p === 'number' ? numTokens(p) : Array.isArray(p) ? p : [p]));

// ---------- Armado de opciones ----------
function build({ text, text2 = '', voz, ans, cands, hint, allowNeg = false }) {
  const A = fmt(ans), used = new Set([A]), valid = [];
  for (const [v, type] of cands) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'number' && (!isFinite(v) || (!allowNeg && v < 0))) continue;
    const s = fmt(v);
    if (used.has(s)) continue;
    used.add(s); valid.push({ v: s, type });
  }
  sh(valid);
  const wrong = valid.slice(0, 2);
  let k = 1;
  while (wrong.length < 2 && typeof ans === 'number' && k < 50) {
    for (const c of [ans + k, ans - k]) {
      if (wrong.length >= 2 || (!allowNeg && c < 0)) continue;
      const s = fmt(Math.round(c * 100) / 100);
      if (!used.has(s)) { used.add(s); wrong.push({ v: s, type: 'cercano' }); }
    }
    k++;
  }
  const options = sh([{ v: A, type: 'correcta', ok: true }, ...wrong.map(w => ({ ...w, ok: false }))]);
  return { text, text2, voz, answer: A, answerVoz: numTokens(A), options, hint };
}

// ---------- Niveles ----------
function gL1() {
  const a = rnd(1, 8), b = rnd(1, 9 - a), s = a + b;
  return build({ text: `${a} + ${b}`, voz: T(a, 'mas', b), ans: s,
    cands: [[s + 1, 'conteo_mas_1'], [s - 1, 'conteo_menos_1'], [Math.abs(a - b), 'operacion_confundida']],
    hint: `Empieza en ${Math.max(a, b)} y cuenta ${Math.min(a, b)} más.` });
}
function gL2() {
  if (Math.random() < 0.5) {
    const a = rnd(3, 12), b = rnd(2, 20 - a), s = a + b;
    return build({ text: `${a} + ${b}`, voz: T(a, 'mas', b), ans: s,
      cands: [[s + 1, 'conteo_mas_1'], [s - 1, 'conteo_menos_1'], [Math.abs(a - b), 'operacion_confundida'], [s + 10, 'valor_posicional']],
      hint: a < 10 ? `Completa el 10: ${a} + ${10 - a} = 10, luego suma lo que falta.` : `Suma las unidades: ${a % 10} + ${b}.` });
  }
  const a = rnd(8, 20), b = rnd(2, a - 2), d = a - b;
  return build({ text: `${a} − ${b}`, voz: T(a, 'menos', b), ans: d,
    cands: [[d + 1, 'conteo_mas_1'], [d - 1, 'conteo_menos_1'], [a + b, 'operacion_confundida']],
    hint: `Piensa: ${b} + ¿cuánto? = ${a}` });
}
function gL3() {
  if (Math.random() < 0.5) {
    let a, b;
    do { a = rnd(11, 79); b = rnd(11, 79); } while ((a % 10 + b % 10) < 10 || a + b > 99);
    const s = a + b;
    return build({ text: `${a} + ${b}`, voz: T(a, 'mas', b), ans: s,
      cands: [[s - 10, 'olvido_llevada'], [s + 10, 'valor_posicional'], [s + 1, 'conteo_mas_1'], [s - 1, 'conteo_menos_1']],
      hint: `Decenas: ${a - a % 10} + ${b - b % 10} = ${a - a % 10 + b - b % 10}. Unidades: ${a % 10} + ${b % 10} = ${a % 10 + b % 10}.` });
  }
  let a, b;
  do { a = rnd(31, 98); b = rnd(12, a - 5); } while (a % 10 >= b % 10);
  const d = a - b;
  const inv = (Math.floor(a / 10) - Math.floor(b / 10)) * 10 + Math.abs(a % 10 - b % 10);
  return build({ text: `${a} − ${b}`, voz: T(a, 'menos', b), ans: d,
    cands: [[inv, 'resta_invertida'], [d + 10, 'olvido_prestamo'], [d + 1, 'conteo_mas_1'], [d - 1, 'conteo_menos_1']],
    hint: `${a} − ${b} = ${a} − ${b - b % 10} − ${b % 10}` });
}
function gL4() {
  const a = rnd(2, 9), b = rnd(2, 9), p = a * b;
  return build({ text: `${a} × ${b}`, voz: T(a, 'por', b), ans: p,
    cands: [[a * (b + 1), 'tabla_vecina'], [a * (b - 1), 'tabla_vecina'], [a + b, 'operacion_confundida']],
    hint: `${a} × ${b} = ${a} × ${b - 1} + ${a} = ${a * (b - 1)} + ${a}` });
}
function gL5() {
  const b = rnd(2, 9), q = rnd(2, 10), a = b * q;
  return build({ text: `${a} ÷ ${b}`, voz: T(a, 'entre', b), ans: q,
    cands: [[q + 1, 'tabla_vecina'], [q - 1, 'tabla_vecina'], [a - b, 'operacion_confundida']],
    hint: `Piensa: ¿${b} por cuánto da ${a}?` });
}
function gL6() {
  const op = pick(['+', '−', '×']);
  const nz = m => { let v = 0; while (v === 0) v = rnd(-m, m); return v; };
  let a, b, r;
  if (op === '×') { a = nz(9); b = nz(9); r = a * b; } else { a = nz(15); b = nz(15); r = op === '+' ? a + b : a - b; }
  const cands = [[-r, 'error_signo'], [r + 1, 'cercano'], [r - 1, 'cercano']];
  if (op === '−') cands.push([a + b, 'resta_como_suma']);
  if (op === '+') cands.push([a - b, 'suma_como_resta']);
  if (op === '×') cands.push([a + b, 'operacion_confundida']);
  const word = op === '+' ? 'mas' : op === '−' ? 'menos' : 'por';
  const hint = op === '×' ? 'Signos iguales dan positivo; signos distintos dan negativo.'
    : op === '+' ? 'Mismo signo: suma y conserva el signo. Distinto: resta y usa el signo del mayor.'
    : `Restar es sumar el opuesto: ${fmt(a)} + ${disp(-b)}`;
  return build({ text: `${fmt(a)} ${op} ${disp(b)}`, voz: T(a, word, b), ans: r, cands, hint, allowNeg: true });
}
function gL7() {
  if (Math.random() < 0.5) {
    const d = pick([5, 7, 11]), n1 = rnd(1, d - 2), n2 = rnd(1, d - 1 - n1);
    return build({ text: `${n1}/${d} + ${n2}/${d}`, voz: T(fracTokens(n1, d), 'mas', fracTokens(n2, d)), ans: `${n1 + n2}/${d}`,
      cands: [[`${n1 + n2}/${2 * d}`, 'suma_denominadores'], [`${n1 + n2 + 1}/${d}`, 'cercano'], [`${n1 * n2}/${d}`, 'operacion_confundida'], [`${n1 + n2 - 1}/${d}`, 'cercano']],
      hint: 'Mismo denominador: suma solo los numeradores.' });
  }
  const ai = rnd(11, 59), bi = rnd(11, 49), s = (ai + bi) / 10;
  const noCarry = Math.floor(ai / 10) + Math.floor(bi / 10) + ((ai % 10 + bi % 10) % 10) / 10;
  const a = ai / 10, b = bi / 10;
  return build({ text: `${fmt(a)} + ${fmt(b)}`, voz: T(a, 'mas', b), ans: s,
    cands: [[noCarry, 'olvido_llevada_decimal'], [(ai + bi + 10) / 10, 'valor_posicional'], [(ai + bi - 10) / 10, 'valor_posicional'], [(ai + bi + 1) / 10, 'cercano']],
    hint: 'Alinea el punto: décimas con décimas y enteros con enteros.' });
}
function gL8() {
  if (Math.random() < 0.5) {
    const p = pick([10, 20, 25, 50, 75]), n = rnd(2, 15) * 20, r = p * n / 100;
    const cands = [[n - r, 'complemento'], [r * 10, 'valor_posicional'], [r + 5, 'cercano']];
    if (Number.isInteger(r / 10)) cands.push([r / 10, 'valor_posicional']);
    const hint = { 10: '10% es dividir entre 10.', 20: '20% es el doble del 10%.', 25: '25% es la mitad de la mitad.', 50: '50% es la mitad.', 75: '75% es 50% más 25%.' }[p];
    return build({ text: `${p}% de ${n}`, voz: T(p, 'por_ciento_de', n), ans: r, cands, hint });
  }
  const t = rnd(0, 2);
  if (t === 0) {
    const b = rnd(2, 15), r = b * b;
    return build({ text: `${b}²`, voz: T(b, 'al_cuadrado'), ans: r,
      cands: [[b * 2, 'potencia_como_producto'], [(b + 1) ** 2, 'cercano'], [(b - 1) ** 2, 'cercano']], hint: `${b}² = ${b} × ${b}` });
  }
  if (t === 1) {
    const n = rnd(3, 10), r = 2 ** n;
    return build({ text: `2${sup(n)}`, voz: T(2, 'a_la', 'ord' + n), ans: r,
      cands: [[2 * n, 'potencia_como_producto'], [2 ** (n + 1), 'cercano'], [2 ** (n - 1), 'cercano']], hint: `Multiplica 2 por sí mismo ${n} veces.` });
  }
  const b = rnd(2, 5), r = b ** 3;
  return build({ text: `${b}³`, voz: T(b, 'al_cubo'), ans: r,
    cands: [[b * 3, 'potencia_como_producto'], [b * b, 'exponente_confundido'], [(b + 1) ** 3, 'cercano']], hint: `${b}³ = ${b} × ${b} × ${b}` });
}
function gL9() {
  const hint = 'Primero la multiplicación, después la suma o la resta.';
  if (Math.random() < 0.5) {
    const a = rnd(2, 20), b = rnd(2, 9), c = rnd(2, 9), r = a + b * c;
    return build({ text: `${a} + ${b} × ${c}`, voz: T(a, 'mas', b, 'por', c), ans: r,
      cands: [[(a + b) * c, 'jerarquia'], [a + b + c, 'operacion_confundida'], [r + 1, 'cercano'], [r - 1, 'cercano']], hint });
  }
  const a = rnd(2, 9), b = rnd(2, 9), c = a * b + rnd(1, 30), r = c - a * b;
  return build({ text: `${c} − ${a} × ${b}`, voz: T(c, 'menos', a, 'por', b), ans: r,
    cands: [[(c - a) * b, 'jerarquia'], [c - a - b, 'operacion_confundida'], [r + 1, 'cercano'], [r - 1, 'cercano']], hint });
}
function gL10() {
  const a = rnd(2, 9), x = rnd(1, 12), b = rnd(1, 20), plus = Math.random() < 0.5;
  const c = plus ? a * x + b : a * x - b;
  const cands = [[x + 1, 'cercano'], [x - 1, 'cercano']];
  if (plus) { cands.push([c - b, 'olvido_dividir']); if (Number.isInteger((c + b) / a)) cands.push([(c + b) / a, 'error_signo']); }
  else { cands.push([c + b, 'olvido_dividir']); if (Number.isInteger((c - b) / a)) cands.push([(c - b) / a, 'error_signo']); }
  return build({ text: `${a}x ${plus ? '+' : '−'} ${b} = ${fmt(c)}`, text2: 'x = ?',
    voz: T(a, 'equis', plus ? 'mas' : 'menos', b, 'igual_a', c, 'cuanto_vale_x'), ans: x, cands, allowNeg: true,
    hint: plus ? `Resta ${b} en ambos lados y luego divide entre ${a}.` : `Suma ${b} en ambos lados y luego divide entre ${a}.` });
}

export const LEVELS = [
  { name: 'Sumas menores que 10', short: 'Sumas hasta 10', etapa: 'Primaria', gen: gL1 },
  { name: 'Sumas y restas hasta 20', short: 'Sumas y restas', etapa: 'Primaria', gen: gL2 },
  { name: 'Sumas y restas con llevadas', short: 'Con llevadas', etapa: 'Primaria', gen: gL3 },
  { name: 'Tablas de multiplicar', short: 'Tablas', etapa: 'Primaria', gen: gL4 },
  { name: 'División exacta', short: 'Divisiones', etapa: 'Primaria', gen: gL5 },
  { name: 'Números negativos', short: 'Negativos', etapa: 'Secundaria', gen: gL6 },
  { name: 'Fracciones y decimales', short: 'Fracciones', etapa: 'Secundaria', gen: gL7 },
  { name: 'Porcentajes y potencias', short: '% y potencias', etapa: 'Secundaria', gen: gL8 },
  { name: 'Jerarquía de operaciones', short: 'Jerarquía', etapa: 'Bachillerato', gen: gL9 },
  { name: 'Ecuaciones (despejar x)', short: 'Ecuaciones', etapa: 'Universidad', gen: gL10 },
];
