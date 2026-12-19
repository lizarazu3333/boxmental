# Box Mental VR: integración con discalculiaclub.com

Este documento es para el equipo técnico del sitio. Explica cómo abrir el juego desde el sitio con el usuario ya identificado y cómo recibir y guardar los resultados.

## 1. Cómo está hecho el juego

- Es una aplicación web (HTML + JavaScript con Three.js y WebXR). No necesita servidor propio: son archivos estáticos.
- Funciona en el navegador de Meta Quest (modo realidad virtual) y en cualquier computadora (modo pantalla, con ratón).
- Se puede empaquetar como app de Quest (PWA con Bubblewrap). Para eso ya incluye `manifest.webmanifest`, los íconos y `sw.js`.

```
index.html              página de inicio
manifest.webmanifest    datos de la app (nombre, ícono)
sw.js                   funcionamiento sin conexión
js/config.js            ← aquí se configura la dirección del servidor (API_URL)
js/main.js              flujo del juego
js/questions.js         niveles, preguntas, distractores y tipos de error
js/data.js              identidad, guardado local, envío al servidor y CSV
js/audio.js, environment.js, props.js, ui.js, util.js
audio/voz.mp3 + voz.json  voz en español de México (piezas que se encadenan)
tools/generar_voz.py    script que regenera la voz
```

## 2. Abrir el juego desde el sitio con el usuario identificado

El sitio abre el juego con dos parámetros en la dirección:

```
https://<donde-esté-el-juego>/?usuario=<ID_DEL_USUARIO>&token=<TOKEN_DE_SESIÓN>
```

- `usuario`: identificador interno del usuario en el sitio. Debe ser un ID, nunca el nombre ni el correo.
- `token`: token de sesión de corta duración (por ejemplo, un JWT de 2 horas) que el servidor pueda validar.

Si no llegan estos parámetros, el juego usa un ID de invitado guardado en el dispositivo.

**Recomendación:** publicar el juego en un subdominio del sitio (por ejemplo `juegos.discalculiaclub.com/boxmental/`). Así el juego y la API comparten dominio, se simplifican los permisos entre dominios (CORS) y los resultados quedan bajo la misma política de privacidad.

**Insertarlo dentro de una página (iframe):** WebXR necesita un permiso explícito:

```html
<iframe src="https://juegos.discalculiaclub.com/boxmental/?usuario=123&token=..."
        allow="xr-spatial-tracking; fullscreen; autoplay" style="width:100%;height:80vh;border:0"></iframe>
```

En los lentes conviene más abrirlo como página completa (un enlace normal) que dentro de un iframe.

## 3. Envío de resultados

1. En `js/config.js`, poner la dirección de la API: `API_URL: 'https://api.discalculiaclub.com/v1'`.
2. Al terminar cada sesión (o si el jugador sale a mitad), el juego hace:

```
POST {API_URL}/sesiones
Content-Type: application/json
Authorization: Bearer <token>
```

3. Si no hay internet o el servidor no responde con 2xx, la sesión se guarda en una cola en el dispositivo y se reintenta cada vez que se abre el juego. El servidor debe aceptar reintentos sin duplicar: `sesion_id` es único.

### Cuerpo de la petición (ejemplo)

```json
{
  "juego": "box-mental",
  "version": "2.0.0",
  "usuario": "123",
  "sesion_id": "m4x9k2abc",
  "inicio": "2026-12-19T15:20:00.000Z",
  "fin": "2026-12-19T15:27:41.000Z",
  "dispositivo": "quest",
  "nivel_inicial": 4, "nivel_final": 5, "nivel_maximo": 5,
  "modo_calma": false, "ajuste_auto": true,
  "rondas_planeadas": 20, "rondas_jugadas": 20,
  "calibracion": { "alcance_m": 0.62, "altura_hombro_m": 1.34, "espacio_m2": 3.1 },
  "resumen": { "aciertos": 16, "total": 20, "tiempo_medio_acierto_ms": 2380 },
  "rondas": [
    { "fecha_hora": "2026-12-19 09:20:14", "modo": "vr", "modo_calma": 0, "ajuste_auto": 1, "alcance_m": 0.62,
      "ronda": 1, "nivel": 4, "operacion": "7 × 8", "respuesta_correcta": "56", "respuesta_elegida": "48",
      "acierto": 0, "tipo_error": "tabla_vecina", "tiempo_ms": 3120, "mano": "derecha" }
  ]
}
```

### Qué debe hacer el servidor

1. Validar el token y comprobar que corresponde al `usuario` enviado. Si no coincide, responder 401 o 403.
2. Insertar la sesión. Si `sesion_id` ya existe, responder 200 sin duplicar.
3. Responder `201 Created`.
4. Permitir CORS desde el dominio donde esté publicado el juego.

### Tipos de error que registra el juego (`tipo_error`)

`conteo_mas_1`, `conteo_menos_1`, `operacion_confundida`, `valor_posicional`, `olvido_llevada`, `resta_invertida`, `olvido_prestamo`, `tabla_vecina`, `error_signo`, `suma_como_resta`, `resta_como_suma`, `suma_denominadores`, `olvido_llevada_decimal`, `complemento`, `potencia_como_producto`, `exponente_confundido`, `jerarquia`, `olvido_dividir`, `cercano`, `sin_respuesta`.

Cada distractor del juego representa un error de razonamiento concreto. Así es posible ver *cómo* falla cada estudiante, no solo *si* falla.

## 4. Base de datos sugerida (PostgreSQL)

```sql
CREATE TABLE sesiones (
  sesion_id        TEXT PRIMARY KEY,
  usuario_id       TEXT NOT NULL,
  juego            TEXT NOT NULL,
  version          TEXT,
  inicio           TIMESTAMPTZ NOT NULL,
  fin              TIMESTAMPTZ,
  dispositivo      TEXT,
  nivel_inicial    SMALLINT, nivel_final SMALLINT, nivel_maximo SMALLINT,
  modo_calma       BOOLEAN, ajuste_auto BOOLEAN,
  rondas_jugadas   SMALLINT, aciertos SMALLINT,
  tiempo_medio_ms  INTEGER,
  calibracion      JSONB,
  recibido         TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ON sesiones (usuario_id, inicio DESC);

CREATE TABLE rondas (
  sesion_id          TEXT REFERENCES sesiones(sesion_id) ON DELETE CASCADE,
  ronda              SMALLINT,
  nivel              SMALLINT,
  operacion          TEXT,
  respuesta_correcta TEXT,
  respuesta_elegida  TEXT,
  acierto            BOOLEAN,
  tipo_error         TEXT,
  tiempo_ms          INTEGER,
  mano               TEXT,
  fecha_hora         TIMESTAMPTZ,
  PRIMARY KEY (sesion_id, ronda)
);
CREATE INDEX ON rondas (tipo_error);
```

**Volumen aproximado:** con 100 000 usuarios y un promedio de 2 sesiones de 20 rondas por semana, serían unas 10 millones de sesiones y 200 millones de rondas al año (del orden de 20–40 GB). Es manejable en un PostgreSQL administrado. Conviene particionar `rondas` por mes desde el inicio.

Si el sitio todavía no tiene un servidor propio, una opción rápida es un servicio administrado con PostgreSQL y autenticación incluidos, con una función que valide el token.

## 5. Privacidad

- El juego no pide nombres, correos ni datos personales: solo el ID que le pasa el sitio.
- Muchos usuarios serán menores de edad. Antes de guardar resultados en el servidor, el sitio debe tener un aviso de privacidad y el consentimiento de madres, padres o tutores, conforme a la ley mexicana de protección de datos personales.
- Mientras `API_URL` esté vacío, nada sale del dispositivo.

## 6. Voz

La voz es "es_MX claude high" del proyecto Piper (licencia Apache-2.0), generada con `tools/generar_voz.py`. Para agregar frases nuevas: editar el diccionario `PIEZAS` y volver a correr el script.
