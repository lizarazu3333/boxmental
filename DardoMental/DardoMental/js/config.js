// Configuración general del juego.
export const CONFIG = {
  JUEGO: 'dardo-mental',
  VERSION: '1.0.0',

  // Dirección del servidor que recibe los resultados (ver docs/INTEGRACION.md). Vacío = solo en el dispositivo.
  API_URL: '',

  SECUENCIAS_OPCIONES: [2, 3, 5],
  SECUENCIAS_DEFECTO: 3,
  CASILLAS: [{ t: 'Pocas', n: 24 }, { t: 'Normal', n: 36 }, { t: 'Muchas', n: 54 }],
};
