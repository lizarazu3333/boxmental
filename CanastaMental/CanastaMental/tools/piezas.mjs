// Escribe la lista de frases con el valor de cada canasta (la usa generar_voz.py).
import { LEVELS } from '../js/math.js';
import { writeFileSync } from 'node:fs';
const FR = { '1/6': 'un sexto', '1/4': 'un cuarto', '1/3': 'un tercio', '1/2': 'un medio', '2/3': 'dos tercios', '3/4': 'tres cuartos', '5/6': 'cinco sextos', '3/2': 'tres medios' };
const EX = { '5⁰': 'cinco a la cero', '√16': 'raíz cuadrada de dieciséis', '−2²': 'menos, dos al cuadrado', '|−6|': 'valor absoluto de menos seis', '2³': 'dos al cubo', '3²': 'tres al cuadrado', '√100': 'raíz cuadrada de cien', '(−2)³': 'menos dos, entre paréntesis, al cubo' };
const out = {};
for (const L of LEVELS) for (const v of L.v) out['de_' + v.t] = FR[v.t] ? `de ${FR[v.t]}.` : EX[v.t] ? `de ${EX[v.t]}.` : /\./.test(v.t) ? `de @${v.t} puntos.` : `de @${v.t} ${v.t === '1' ? 'punto' : 'puntos'}.`;
writeFileSync(new URL('./valores.json', import.meta.url), JSON.stringify(out, null, 1));
