// Retos de patrones para Escape Cifra.
// Tres clases de reto:
//   seq     → secuencia con un hueco (colores o números)                    [salas 1 y 2]
//   machine → máquina de funciones: entra un número, sale otro              [sala 3]
//   figure  → figuras de estrellas que crecen                               [sala 4]
// Cada reto trae: respuesta, opciones (con el tipo de error que representa cada distractor),
// mapa de errores para clasificar respuestas abiertas, 3 pistas y la voz con la que se presenta.

export const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export function sh(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
export function fmt(v) {
  if (typeof v === 'string') return v;
  if (Object.is(v, -0)) v = 0;
  if (Number.isInteger(v)) return String(v);
  return String(Math.round(v * 1000) / 1000);
}
const r2 = v => Math.round(v * 1000) / 1000;

// ---------- Voz ----------
export function numTokens(v) {
  if (typeof v === 'string') {
    if (v.startsWith('c:')) return [v.slice(2)];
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
const DEN = { 2: 'medio', 3: 'tercio', 4: 'cuarto', 5: 'quinto', 6: 'sexto', 7: 'septimo', 8: 'octavo', 10: 'decimo' };
export function fracTokens(n, d) {
  const den = DEN[d];
  if (!den) return [...numTokens(n), 'sobre', ...numTokens(d)];
  return n === 1 ? ['un', den] : [...numTokens(n), den + 's'];
}

// ---------- Opciones y errores ----------
function finish(p, ans, errs, { allowNeg = false, fillerStep = 1 } = {}) {
  const A = fmt(ans);
  const errMap = {}, valid = [];
  for (const [v, type] of errs) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'number' && (!isFinite(v) || (!allowNeg && v < 0))) continue;
    const s = fmt(typeof v === 'number' ? r2(v) : v);
    if (s === A || errMap[s]) continue;
    errMap[s] = type; valid.push({ v: s, type });
  }
  sh(valid);
  const wrong = valid.slice(0, 2);
  let k = 1;
  while (wrong.length < 2 && typeof ans === 'number' && k < 60) {
    for (const c of [ans + k * fillerStep, ans - k * fillerStep]) {
      if (wrong.length >= 2 || (!allowNeg && c < 0)) continue;
      const s = fmt(r2(c));
      if (s !== A && !wrong.some(w => w.v === s)) { wrong.push({ v: s, type: 'cercano' }); errMap[s] = errMap[s] || 'cercano'; }
    }
    k++;
  }
  p.answer = A;
  p.answerNum = (typeof ans === 'number' && Number.isInteger(ans) && ans >= 0 && ans <= 999) ? ans : null;
  p.options = sh([{ v: A, type: 'correcta', ok: true }, ...wrong.map(w => ({ ...w, ok: false }))]);
  p.errMap = errMap;
  p.answerVoz = numTokens(A);
  return p;
}
export function classify(p, value) { const s = fmt(value); return s === p.answer ? 'correcta' : (p.errMap[s] || 'otro'); }

const diffsOf = arr => arr.slice(1).map((v, i) => r2(v - arr[i]));
const signed = d => (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d));
function seqText(terms, gap, gapLabel = '?') { return terms.map((t, i) => (i === gap ? gapLabel : dispTerm(t))).join(',  '); }
export function dispTerm(t) { if (typeof t === 'string' && t.startsWith('c:')) return t.slice(2); return fmt(t); }

// Voz de una secuencia: "tres, siete, once, espacio vacío… ¿qué sigue?"
function seqVoz(terms, gap, ask) {
  const out = [];
  terms.forEach((t, i) => { out.push(...(i === gap ? ['hueco'] : numTokens(typeof t === 'number' ? t : t))); out.push('_'); });
  out.push(ask); return out;
}
const ruleVoz = (op, k) => {
  if (op === '+') return ['regla_suma', ...numTokens(k), 'cada_vez'];
  if (op === '-') return ['regla_resta', ...numTokens(k), 'cada_vez'];
  if (op === '*') return ['regla_multiplica', ...numTokens(k)];
  if (op === '/') return ['regla_divide', ...numTokens(k)];
  return ['pista3_lee'];
};
const H1_SEQ = '¿Qué cambia cuando pasas de un término al siguiente?';

// ======================================================================
//  SECUENCIAS
// ======================================================================
const COLORS = ['rojo', 'azul', 'verde', 'amarillo', 'morado', 'naranja'];

function seqColors(level) {
  const cols = sh(COLORS.slice()).slice(0, 4);
  const pat = pick(['AB', 'ABC', 'AAB', 'ABB', 'ABCD'.slice(0, 3)]);
  const unit = pat.split('').map(ch => cols['ABCD'.indexOf(ch)]);
  const n = 6, gap = 5;
  const terms = Array.from({ length: n }, (_, i) => 'c:' + unit[i % unit.length]);
  const ans = terms[gap];
  const others = [...new Set(unit)].filter(c => 'c:' + c !== ans);
  const errs = [['c:' + others[0], 'patron_color'], ['c:' + (others[1] || cols[3]), 'patron_color'], ['c:' + cols[3], 'color_nuevo']];
  if (terms[gap - 1] !== ans) errs.unshift([terms[gap - 1], 'repite_ultimo']);
  const p = { kind: 'seq', level, tipo: 'colores_' + pat, terms, gap, isColor: true,
    text: seqText(terms, gap), question: '¿Qué color sigue?',
    hints: ['Busca el grupo de colores que se repite.', { groups: unit.length, unit: unit.map(c => 'c:' + c) }, `El grupo que se repite es: ${unit.join(', ')}.`],
    hint3Voz: ['pista_grupo'], voz: [...terms.slice(0, gap).flatMap(t => [t.slice(2), '_']), 'que_color'] };
  // respuesta y distractores (colores, no números)
  p.answer = ans; p.answerNum = null; p.answerVoz = [ans.slice(2)];
  const errMap = {}, wrong = [];
  for (const [v, t] of errs) { if (v !== ans && !errMap[v]) { errMap[v] = t; wrong.push({ v, type: t, ok: false }); } }
  p.errMap = errMap; p.options = sh([{ v: ans, type: 'correcta', ok: true }, ...sh(wrong).slice(0, 2)]);
  return p;
}

function arithSeq(level, { start, d, n = 6, gap = n - 1, allowNeg = false, extraErrs = [], tipo, fillerStep }) {
  const terms = Array.from({ length: n }, (_, i) => r2(start + d * i));
  const ans = terms[gap];
  const prev = gap > 0 ? terms[gap - 1] : null;
  const errs = [[r2(ans + 1 * (fillerStep || 1)), 'calculo'], [r2(ans - 1 * (fillerStep || 1)), 'calculo'], [r2(ans + d), 'salto_doble'], ...extraErrs];
  if (gap === n - 1 && prev !== null) errs.push([r2(prev - d), 'direccion_invertida']);
  if (gap === n - 1) errs.push([prev, 'repite_termino']);
  const p = { kind: 'seq', level, tipo: tipo || `aritmetica_${signed(d)}`, terms, gap,
    text: seqText(terms, gap), question: gap === n - 1 ? '¿Qué número sigue?' : '¿Qué número falta?',
    hints: [H1_SEQ, { diffs: true }, `Cada vez se ${d >= 0 ? 'suma' : 'resta'} ${fmt(Math.abs(d))}.`],
    hint3Voz: ruleVoz(d >= 0 ? '+' : '-', Math.abs(d)),
    voz: seqVoz(terms, gap, gap === n - 1 ? 'que_sigue' : 'que_falta') };
  return finish(p, ans, errs, { allowNeg, fillerStep: fillerStep || 1 });
}

function seqL2() {
  const k = pick([1, 2, 5, 10]);
  const start = k === 1 ? rnd(1, 10) : k * rnd(0, 5);
  return arithSeq(2, { start, d: k, extraErrs: k > 1 ? [[start + k * 4 + 1, 'cuenta_de_uno']] : [] });
}
function seqL3() {
  const k = pick([2, 3, 4, 10]), down = Math.random() < 0.5;
  const start = down ? k * rnd(6, 9) + rnd(0, k - 1) : rnd(1, 15);
  const gap = pick([2, 3, 4, 5]);
  return arithSeq(3, { start, d: down ? -k : k, gap });
}
function seqL4() {
  if (Math.random() < 0.5) {
    const start = rnd(1, 3), terms = Array.from({ length: 6 }, (_, i) => start * 2 ** i), gap = 5, ans = terms[5];
    const p = { kind: 'seq', level: 4, tipo: 'geometrica_x2', terms, gap, text: seqText(terms, gap), question: '¿Qué número sigue?',
      hints: [H1_SEQ, { ratios: true }, 'Cada número es el doble del anterior.'], hint3Voz: ruleVoz('*', 2), voz: seqVoz(terms, gap, 'que_sigue') };
    return finish(p, ans, [[terms[4] + (terms[4] - terms[3]), 'aditivo_por_multiplicativo'], [terms[4] * 3, 'factor_equivocado'], [terms[4] + 2, 'aditivo_por_multiplicativo'], [ans + 2, 'calculo']]);
  }
  const k = rnd(6, 12);
  return arithSeq(4, { start: rnd(3, 20), d: k, extraErrs: [] });
}
function seqL5() {
  const a = rnd(3, 7), b = rnd(1, a - 1), t0 = rnd(1, 10);
  const terms = [t0]; for (let i = 1; i < 6; i++) terms.push(terms[i - 1] + (i % 2 ? a : -b));
  const gap = 5, ans = terms[5], last = terms[4];
  const p = { kind: 'seq', level: 5, tipo: `alternada_+${a}_-${b}`, terms, gap, text: seqText(terms, gap), question: '¿Qué número sigue?',
    hints: ['Aquí hay dos reglas que se turnan. Míralas por separado.', { diffs: true }, `Se suma ${a}, luego se resta ${b}, y se repite.`],
    hint3Voz: ['pista_dos_reglas'], voz: seqVoz(terms, gap, 'que_sigue') };
  const nextOp = 5 % 2 ? a : -b;
  return finish(p, ans, [[last - nextOp, 'regla_alternada'], [last + (a - b), 'promedio_reglas'], [last + (nextOp > 0 ? -b : a), 'regla_alternada'], [ans + 1, 'calculo']]);
}
function seqL6() {
  const t = rnd(0, 2);
  if (t === 0) {
    const d = -rnd(2, 4), start = rnd(4, 9);
    return arithSeq(6, { start, d, allowNeg: true, tipo: 'negativos', extraErrs: [[-(start + d * 5), 'error_signo']] });
  }
  if (t === 1) {
    const d = pick([0.5, 0.25, 1.5]), start = pick([0, 0.5, 1, 2]);
    const ans = r2(start + d * 5);
    return arithSeq(6, { start, d, tipo: 'decimales_' + fmt(d), fillerStep: d, extraErrs: [[r2(start + d * 4 + d * 10), 'valor_posicional'], [r2(start + d * 4 + 0.1), 'decimal_posicion'], [Math.round(ans), 'redondeo']] });
  }
  const den = pick([3, 4, 5, 6, 8]), k = rnd(1, 2), n0 = rnd(1, 2);
  const nums = Array.from({ length: 6 }, (_, i) => n0 + k * i);
  const terms = nums.map(n => `${n}/${den}`), gap = 5, ans = terms[5];
  const p = { kind: 'seq', level: 6, tipo: 'fracciones', terms, gap, text: seqText(terms, gap), question: '¿Qué fracción sigue?',
    hints: ['Mira los numeradores (arriba) y los denominadores (abajo) por separado.', { fracDiffs: true }, `El denominador se queda en ${den}; el numerador aumenta ${k}.`],
    hint3Voz: ['pista_fraccion'], voz: seqVoz(terms, gap, 'que_sigue') };
  return finish(p, ans, [[`${nums[5]}/${den + k}`, 'cambia_denominador'], [`${nums[5] + 1}/${den}`, 'calculo'], [`${nums[4]}/${den + 1}`, 'cambia_denominador'], [`${nums[5] - 1}/${den}`, 'calculo']]);
}
function seqL7() {
  const t = rnd(0, 2);
  if (t === 0) {
    const start = rnd(1, 3), terms = Array.from({ length: 6 }, (_, i) => start * 3 ** i), ans = terms[5];
    const p = { kind: 'seq', level: 7, tipo: 'geometrica_x3', terms, gap: 5, text: seqText(terms, 5), question: '¿Qué número sigue?',
      hints: [H1_SEQ, { ratios: true }, 'Cada número se multiplica por 3.'], hint3Voz: ruleVoz('*', 3), voz: seqVoz(terms, 5, 'que_sigue') };
    return finish(p, ans, [[terms[4] + (terms[4] - terms[3]), 'aditivo_por_multiplicativo'], [terms[4] * 2, 'factor_equivocado'], [ans + 3, 'calculo']]);
  }
  if (t === 1) {
    const end = rnd(2, 7), terms = Array.from({ length: 6 }, (_, i) => end * 2 ** (5 - i)), ans = terms[5];
    const p = { kind: 'seq', level: 7, tipo: 'geometrica_div2', terms, gap: 5, text: seqText(terms, 5), question: '¿Qué número sigue?',
      hints: [H1_SEQ, { ratios: true }, 'Cada número es la mitad del anterior.'], hint3Voz: ruleVoz('/', 2), voz: seqVoz(terms, 5, 'que_sigue') };
    return finish(p, ans, [[terms[4] - (terms[3] - terms[4]), 'aditivo_por_multiplicativo'], [terms[4] / 4, 'factor_equivocado'], [terms[4] * 2, 'direccion_invertida'], [ans + 1, 'calculo']]);
  }
  const terms = Array.from({ length: 6 }, (_, i) => 2 ** (i + 1)), ans = terms[5];
  const p = { kind: 'seq', level: 7, tipo: 'potencias_2', terms, gap: 5, text: seqText(terms, 5), question: '¿Qué número sigue?',
    hints: [H1_SEQ, { ratios: true }, 'Cada número es el doble del anterior: son potencias de 2.'], hint3Voz: ruleVoz('*', 2), voz: seqVoz(terms, 5, 'que_sigue') };
  return finish(p, ans, [[terms[4] + (terms[4] - terms[3]), 'aditivo_por_multiplicativo'], [terms[4] * 4, 'factor_equivocado'], [ans + 2, 'calculo']]);
}
function secondOrder(level, terms, tipo, h3, gap = terms.length - 1) {
  const ans = terms[gap], d = diffsOf(terms.slice(0, gap));
  const last = terms[gap - 1];
  const p = { kind: 'seq', level, tipo, terms, gap, text: seqText(terms, gap), question: '¿Qué número sigue?',
    hints: ['Las diferencias entre términos no son iguales. ¿Cómo cambian las diferencias?', { diffs: true, second: true }, h3],
    hint3Voz: ['pista3_lee'], voz: seqVoz(terms, gap, 'que_sigue') };
  return finish(p, ans, [[last + d[d.length - 1], 'diferencia_constante'], [last + d[0], 'solo_primera_diferencia'], [ans + 1, 'calculo'], [ans - 1, 'calculo']]);
}
function seqL8() {
  const t = rnd(0, 2);
  if (t === 0) { const s = rnd(1, 4); return secondOrder(8, Array.from({ length: 6 }, (_, i) => (s + i) ** 2), 'cuadrados', 'Son números al cuadrado: 1×1, 2×2, 3×3…'); }
  if (t === 1) { const s = rnd(1, 3); return secondOrder(8, Array.from({ length: 6 }, (_, i) => ((s + i) * (s + i + 1)) / 2), 'triangulares', 'Cada vez se suma uno más que la vez anterior (+2, +3, +4…).'); }
  const s = rnd(1, 5); const terms = [s]; for (let i = 1; i < 6; i++) terms.push(terms[i - 1] + i);
  return secondOrder(8, terms, 'diferencias_crecientes', 'Se suma 1, luego 2, luego 3… cada vez uno más.');
}
function seqL9() {
  if (Math.random() < 0.7) {
    const a = rnd(1, 3), b = rnd(1, 4), terms = [a, b]; for (let i = 2; i < 7; i++) terms.push(terms[i - 1] + terms[i - 2]);
    const gap = 6, ans = terms[6], last = terms[5], prev = terms[4];
    const p = { kind: 'seq', level: 9, tipo: 'fibonacci', terms, gap, text: seqText(terms, gap), question: '¿Qué número sigue?',
      hints: ['Cada término depende de los dos anteriores.', { pairs: true }, 'Cada número es la suma de los dos anteriores.'],
      hint3Voz: ['pista_fibonacci'], voz: seqVoz(terms, gap, 'que_sigue') };
    return finish(p, ans, [[last + (last - prev), 'diferencia_constante'], [last * 2, 'duplica'], [ans - 1, 'calculo'], [last + prev - terms[3], 'regla_incorrecta']]);
  }
  const s = rnd(1, 3); const terms = [s]; for (let i = 1; i < 6; i++) terms.push(terms[i - 1] * 2 + 1);
  const ans = terms[5], last = terms[4];
  const p = { kind: 'seq', level: 9, tipo: 'doble_mas_uno', terms, gap: 5, text: seqText(terms, 5), question: '¿Qué número sigue?',
    hints: ['Prueba una regla con dos pasos: multiplicar y luego sumar.', { diffs: true }, 'Cada número es el doble del anterior, más 1.'],
    hint3Voz: ['pista3_lee'], voz: seqVoz(terms, 5, 'que_sigue') };
  return finish(p, ans, [[last * 2, 'regla_incompleta'], [last + (last - terms[3]), 'diferencia_constante'], [ans + 1, 'calculo']]);
}
function seqL10() {
  const a1 = rnd(1, 9), d = rnd(2, 7), N = rnd(10, 25);
  const shown = [a1, a1 + d, a1 + 2 * d, a1 + 3 * d];
  const ans = a1 + (N - 1) * d;
  const terms = [...shown, ans], gap = 4;
  const p = { kind: 'seq', level: 10, tipo: 'termino_n', terms, gap, nth: N, text: `${shown.join(',  ')},  …  término ${N} = ?`, question: `¿Cuánto vale el término número ${N}?`,
    hints: ['Encuentra cuánto se suma cada vez y cuántas veces se suma hasta el término pedido.', { diffs: true }, `Término n = ${a1} + (n − 1) × ${d}`],
    hint3Voz: ['pista3_lee'], voz: [...shown.flatMap(t => [...numTokens(t), '_']), 'termino', ...numTokens(N)] };
  return finish(p, ans, [[a1 + N * d, 'desfase_n'], [N * d, 'olvida_inicio'], [shown[3] + d, 'siguiente_termino'], [a1 * N, 'regla_incorrecta']]);
}
const SEQ = [seqColors, seqL2, seqL3, seqL4, seqL5, seqL6, seqL7, seqL8, seqL9, seqL10];
export function genSeq(level, { visual = false } = {}) {
  if (level === 1) return seqColors(1);
  const p = SEQ[level - 1](level);
  p.visual = visual;
  return p;
}

// ======================================================================
//  MÁQUINA DE FUNCIONES
// ======================================================================
function machineRule(level) {
  switch (level) {
    case 1: { const k = rnd(1, 2); return { f: x => x + k, text: `sale = entra + ${k}`, op: '+', k, xs: [1, 6], ask: [7, 9] }; }
    case 2: { const k = pick([5, 10]); return { f: x => x + k, text: `sale = entra + ${k}`, op: '+', k, xs: [1, 10], ask: [11, 20] }; }
    case 3: { const k = rnd(2, 4), sub = Math.random() < 0.5; return sub ? { f: x => x - k, text: `sale = entra − ${k}`, op: '-', k, xs: [6, 12], ask: [13, 20] } : { f: x => x + k, text: `sale = entra + ${k}`, op: '+', k, xs: [1, 10], ask: [11, 20] }; }
    case 4: { const k = rnd(2, 3); return { f: x => x * k, text: `sale = entra × ${k}`, op: '*', k, xs: [1, 6], ask: [7, 10] }; }
    case 5: { const a = rnd(2, 3), b = pick([1, -1, 2]); return { f: x => a * x + b, text: `sale = entra × ${a} ${b > 0 ? '+' : '−'} ${Math.abs(b)}`, xs: [1, 6], ask: [7, 10] }; }
    case 6: { const k = rnd(5, 8); return { f: x => x - k, text: `sale = entra − ${k}`, op: '-', k, xs: [6, 12], ask: [0, 4], neg: true }; }
    case 7: return Math.random() < 0.5 ? { f: x => x * x, text: 'sale = entra × entra', xs: [1, 6], ask: [7, 9] } : { f: x => 2 ** x, text: 'sale = 2 multiplicado por sí mismo "entra" veces', xs: [1, 5], ask: [6, 8] };
    case 8: { const t = rnd(0, 2); if (t === 0) return { f: x => x * x + 1, text: 'sale = entra × entra + 1', xs: [1, 6], ask: [7, 9] }; if (t === 1) return { f: x => 2 * x + 3, text: 'sale = entra × 2 + 3', xs: [1, 8], ask: [9, 15] }; return { f: x => 3 * x - 1, text: 'sale = entra × 3 − 1', xs: [1, 8], ask: [9, 15] }; }
    case 9: return Math.random() < 0.5 ? { f: x => x * x - x, text: 'sale = entra × entra − entra', xs: [2, 7], ask: [8, 12] } : { f: x => 3 * x - 2, text: 'sale = entra × 3 − 2', xs: [1, 8], ask: [12, 20] };
    default: { const a = rnd(2, 6), b = pick([-5, -3, -1, 1, 2, 4, 7, 9]); return { f: x => a * x + b, text: `sale = entra × ${a} ${b > 0 ? '+' : '−'} ${Math.abs(b)}`, xs: [1, 6], ask: [10, 20] }; }
  }
}
export function genMachine(level) {
  const R = machineRule(level);
  const pool = sh(Array.from({ length: R.xs[1] - R.xs[0] + 1 }, (_, i) => R.xs[0] + i));
  const example = pool[0], tests = pool.slice(1, 4).sort((a, b) => a - b);
  const ask = rnd(R.ask[0], R.ask[1]);
  const ans = R.f(ask), y0 = R.f(example);
  const p = { kind: 'machine', level, tipo: 'maquina: ' + R.text, rule: R.f, ruleText: R.text, example: [example, y0], tests, ask,
    text: `ejemplo ${example} → ${y0}; pregunta: entra ${ask}`, question: `Si entra ${ask}, ¿qué sale?`,
    hints: ['Prueba la máquina con varios números y compara lo que entra con lo que sale.', { table: true }, 'Regla: ' + R.text],
    hint3Voz: R.op ? ruleVoz(R.op, R.k) : ['pista3_lee'],
    voz: ['si_entra', ...numTokens(ask), 'que_sale'] };
  const errs = [[ask + (y0 - example), 'regla_aditiva'], [R.f(ask + 1), 'desfase'], [R.f(ask - 1), 'desfase'], [ans + 1, 'calculo'], [ans - 1, 'calculo']];
  if (example !== 0 && Number.isInteger(y0 / example) && y0 / example !== 1) errs.push([ask * (y0 / example), 'regla_proporcional']);
  return finish(p, ans, errs, { allowNeg: !!R.neg });
}

// ======================================================================
//  FIGURAS DE ESTRELLAS
// ======================================================================
export const FIG = {
  linea: { f: n => n, rule: 'La figura n tiene n estrellas.' },
  pares: { f: n => 2 * n, rule: 'Cada figura tiene 2 estrellas más: la figura n tiene 2 × n.' },
  ele: { f: n => 2 * n - 1, rule: 'Cada brazo crece 1: la figura n tiene 2 × n − 1 estrellas.' },
  cruz: { f: n => 4 * n - 3, rule: 'Cada brazo de la cruz crece 1: se agregan 4 estrellas cada vez.' },
  rectangulo: { f: n => n * (n + 1), rule: 'La figura n es un rectángulo de n por (n + 1).' },
  cuadrado: { f: n => n * n, rule: 'La figura n es un cuadrado de n por n.' },
  triangulo: { f: n => (n * (n + 1)) / 2, rule: 'La figura n es un triángulo: 1 + 2 + … + n.' },
  hexagono: { f: n => 3 * n * (n - 1) + 1, rule: 'Cada anillo agrega 6 estrellas más que el anterior.' },
};
// Coordenadas (en unidades de rejilla) de las estrellas de la figura n
export function figPoints(type, n) {
  const pts = [];
  switch (type) {
    case 'linea': for (let i = 0; i < n; i++) pts.push([i, 0]); break;
    case 'pares': for (let i = 0; i < n; i++) { pts.push([i, 0]); pts.push([i, 1]); } break;
    case 'ele': pts.push([0, 0]); for (let i = 1; i < n; i++) { pts.push([i, 0]); pts.push([0, i]); } break;
    case 'cruz': pts.push([0, 0]); for (let i = 1; i < n; i++) { pts.push([i, 0], [-i, 0], [0, i], [0, -i]); } break;
    case 'rectangulo': for (let r = 0; r < n; r++) for (let c = 0; c < n + 1; c++) pts.push([c, r]); break;
    case 'cuadrado': for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) pts.push([c, r]); break;
    case 'triangulo': for (let r = 0; r < n; r++) for (let c = 0; c <= r; c++) pts.push([c - r / 2, -r * 0.87]); break;
    case 'hexagono': {
      pts.push([0, 0]);
      for (let ring = 1; ring < n; ring++) {
        const dirs = [[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]];
        let x = ring * dirs[4][0], y = ring * dirs[4][1];
        for (let s = 0; s < 6; s++) for (let k = 0; k < ring; k++) { pts.push([x, y]); x += dirs[s][0]; y += dirs[s][1]; }
      }
      break;
    }
  }
  return pts;
}
export function genFigure(level, avoid) {
  // Cada nivel tiene su figura principal y figuras de niveles cercanos para dar variedad.
  const byLevel = { 1: ['linea', 'pares'], 2: ['pares', 'linea', 'ele'], 3: ['ele', 'pares', 'cruz'], 4: ['cruz', 'ele', 'pares'], 5: ['rectangulo', 'cruz', 'cuadrado'],
    6: ['cuadrado', 'rectangulo', 'cruz'], 7: ['triangulo', 'cuadrado', 'rectangulo'], 8: ['hexagono', 'triangulo', 'rectangulo'], 9: ['cuadrado', 'triangulo', 'rectangulo', 'hexagono'], 10: ['cuadrado', 'triangulo', 'rectangulo', 'ele'] };
  const pool = byLevel[level].filter(t => 'figura_' + t !== avoid);
  const type = pick(pool.length ? pool : byLevel[level]), F = FIG[type];
  const shown = [1, 2, 3];
  let askN = 4;
  if (level === 9) askN = 5;
  if (level === 10) askN = type === 'ele' ? 20 : 10;
  const ans = F.f(askN);
  const vals = shown.map(F.f);
  const lastDiff = vals[2] - vals[1];
  const p = { kind: 'figure', level, tipo: 'figura_' + type, figType: type, shown, askN,
    text: `figuras 1-3: ${vals.join(', ')} estrellas; figura ${askN} = ?`,
    question: askN === 4 ? '¿Cuántas estrellas tendrá la siguiente figura?' : `¿Cuántas estrellas tendrá la figura ${askN}?`,
    hints: ['Cuenta las estrellas de cada figura y fíjate en qué parte crece.', { figDiffs: vals }, F.rule],
    hint3Voz: ['pista3_lee'],
    voz: askN === 4 ? ['cuantas_estrellas'] : ['figura_numero', ...numTokens(askN)] };
  const errs = [[ans + 1, 'conteo'], [ans - 1, 'conteo'], [vals[2] + lastDiff * (askN - 3), 'diferencia_constante'], [vals[2], 'repite_termino']];
  if (askN > 4) errs.push([F.f(4), 'figura_siguiente']);
  if (askN > 4) errs.push([F.f(askN - 1), 'desfase_n']);
  return finish(p, ans, errs);
}

export const LEVELS = [
  { name: 'Colores y formas', short: 'Colores', etapa: 'Primaria' },
  { name: 'Contar de 2, 5 y 10', short: 'Contar saltando', etapa: 'Primaria' },
  { name: 'Hacia atrás y huecos', short: 'Huecos', etapa: 'Primaria' },
  { name: 'Figuras que crecen y dobles', short: 'Crecen', etapa: 'Primaria' },
  { name: 'Dos reglas alternadas', short: 'Dos reglas', etapa: 'Primaria' },
  { name: 'Negativos, decimales y fracciones', short: 'Negativos y fracc.', etapa: 'Secundaria' },
  { name: 'Multiplicar, dividir y potencias', short: 'Potencias', etapa: 'Secundaria' },
  { name: 'Cuadrados y triangulares', short: 'Cuadrados', etapa: 'Secundaria' },
  { name: 'Fibonacci y reglas dobles', short: 'Fibonacci', etapa: 'Bachillerato' },
  { name: 'Término n-ésimo', short: 'Término n', etapa: 'Universidad' },
];

// Genera el reto de una sala (1 laboratorio, 2 archivo, 3 máquinas, 4 observatorio)
export function genForRoom(room, level, prev) {
  // Evita repetir el mismo tipo de reto (o el mismo enunciado) dos veces seguidas en una sala.
  let p = null;
  for (let k = 0; k < 12; k++) {
    p = room === 3 ? genMachine(level) : room === 4 ? genFigure(level, prev && prev.tipo) : genSeq(level, { visual: room === 1 });
    if (!prev || (p.tipo !== prev.tipo && p.text !== prev.text)) break;
    if (k > 6 && p.text !== prev.text) break;
  }
  return p;
}
