// Identidad del jugador, guardado local, envío al servidor con cola sin conexión y exportación CSV.
import { CONFIG } from './config.js';

// El ID del jugador se comparte con Box Mental (mismas claves); los resultados se guardan aparte.
const K_ROWS = 'ec_retos', K_PEND = 'ec_pendientes', K_GUEST = 'bm_invitado', K_ID = 'bm_id_manual';
const MAX_ROWS = 6000;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

// El sitio abre el juego así:  https://.../boxmental/?usuario=ID_DEL_USUARIO&token=TOKEN_DE_SESION
const params = new URLSearchParams(location.search);
export function identity() {
  const usuario = params.get('usuario');
  if (usuario) return { id: usuario, token: params.get('token') || '', origen: 'sitio' };
  const manual = read(K_ID, '');
  if (manual) return { id: manual, token: '', origen: 'manual' };
  let g = read(K_GUEST, '');
  if (!g) { g = 'invitado-' + Math.random().toString(36).slice(2, 7); write(K_GUEST, g); }
  return { id: g, token: '', origen: 'invitado' };
}
export function setManualId(id) { write(K_ID, (id || '').trim()); }

export function saveRound(row) { const all = read(K_ROWS, []); all.push(row); write(K_ROWS, all.slice(-MAX_ROWS)); }
export const allRows = () => read(K_ROWS, []);
export function clearLocal() { try { localStorage.removeItem(K_ROWS); } catch (e) {} }

export function finishSession(session) {
  const pend = read(K_PEND, []); pend.push(session); write(K_PEND, pend.slice(-200));
  return flush();
}
export async function flush() {
  if (!CONFIG.API_URL) return { enviado: false, motivo: 'sin_servidor' };
  const pend = read(K_PEND, []); if (!pend.length) return { enviado: true };
  const rest = [];
  for (const s of pend) {
    try {
      const r = await fetch(CONFIG.API_URL.replace(/\/$/, '') + '/sesiones', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(s.token ? { Authorization: 'Bearer ' + s.token } : {}) },
        body: JSON.stringify({ ...s, token: undefined }),
      });
      if (!r.ok) rest.push(s);
    } catch (e) { rest.push(s); }
  }
  write(K_PEND, rest);
  return { enviado: rest.length === 0, pendientes: rest.length };
}
export const pendingCount = () => read(K_PEND, []).length;

const COLS = ['usuario', 'sesion', 'fecha_hora', 'modo', 'modo_calma', 'ajuste_auto', 'sala', 'reto', 'nivel', 'tipo_patron', 'enunciado',
  'respuesta_correcta', 'respuestas_dadas', 'intentos', 'acierto_primer_intento', 'resuelto', 'resuelto_por_nova', 'tipo_error_primero',
  'errores', 'pistas', 'pruebas_maquina', 'tiempo_exploracion_ms', 'tiempo_total_ms', 'forma_respuesta'];
export function toCSV(rows) {
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return '\uFEFF' + [COLS.join(','), ...rows.map(r => COLS.map(k => esc(r[k])).join(','))].join('\r\n');
}
export function downloadCSV(name, rows) {
  const url = URL.createObjectURL(new Blob([toCSV(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
