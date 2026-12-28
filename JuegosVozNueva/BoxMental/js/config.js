// Configuración general del juego.
export const CONFIG = {
  JUEGO: 'box-mental',
  VERSION: '2.0.0-voz',

  // Dirección del servidor que recibe los resultados (ver docs/INTEGRACION.md).
  // Mientras esté vacío, los resultados se guardan solo en el dispositivo y se pueden descargar en CSV.
  // Ejemplo: 'https://api.discalculiaclub.com/v1'
  API_URL: '',

  RONDAS_OPCIONES: [10, 20, 30],
  RONDAS_DEFECTO: 20,
};
