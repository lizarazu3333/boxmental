# Conectar Canasta Mental con discalculiaclub.com

**Abrir con el usuario conectado:** `https://.../CanastaMental/?usuario=ID&token=TOKEN`. El ID se comparte con Box Mental y Escape Cifra en el mismo dispositivo.

**Recibir resultados:** escribir la dirección del servidor en `API_URL` (`js/config.js`). Al terminar cada ronda el juego envía `POST {API_URL}/sesiones` con `Authorization: Bearer TOKEN`. Sin conexión, guarda la ronda y la reintenta. El servidor debe validar el token, permitir el origen del juego (CORS) y tratar `sesion_id` como único.

Campos principales: `juego` ("canasta-mental"), `usuario`, `sesion_id`, `inicio`, `fin`, `nivel`, `ayuda_tiro`, `tiros`, `encestes` (canasta y número de encestes), `puntos`, `completada`, `resumen` y `registros`.

Cada elemento de `registros` tiene `fase`:
- `tiro`: `canasta`, `distancia_m`, `encesto` y `tiempo_ms` (desde el inicio de la ronda).
- `multiplicacion` o `suma`: `operacion`, `respuesta_correcta`, `respuestas_dadas`, `intentos`, `acierto_primer_intento` (1 solo si fue sin pistas), `resuelto`, `tipo_error_primero`, `errores`, `pistas` y `tiempo_ms`.

Tipos de error: `sumo_en_vez_de_multiplicar`, `un_grupo_de_mas`, `un_grupo_de_menos`, `tabla_vecina`, `signo`, `digitos_invertidos`, `punto_decimal`, `multiplico_denominador`, `valor_de_la_canasta`, `omitio_un_sumando`, `olvido_llevada`, `resto_en_vez_de_sumar`, `sumo_denominadores`, `cercano`, `otro`. Son hipótesis a partir de la respuesta, no un diagnóstico.
