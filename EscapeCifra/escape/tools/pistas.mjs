// Extrae las primeras pistas (texto fijo) de los generadores para grabarlas en audio.
import { genForRoom } from '../js/patterns.js';
import fs from 'fs';
const set = new Set();
for (let L = 1; L <= 10; L++) for (const r of [1, 2, 3, 4]) for (let i = 0; i < 400; i++) set.add(genForRoom(r, L).hints[0]);
const map = {}; [...set].sort().forEach((t, i) => (map[t] = 'h1_' + i));
fs.writeFileSync(new URL('../audio/pistas.json', import.meta.url), JSON.stringify(map, null, 1));
console.log(Object.keys(map).length, 'pistas');
