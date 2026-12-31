# Conectar Dardo Mental con discalculiaclub.com

**Abrir con el usuario conectado:** `https://.../DardoMental/?usuario=ID&token=TOKEN`. El ID se comparte con los demás juegos en el mismo dispositivo.

**Recibir resultados:** escribir la dirección del servidor en `API_URL` (`js/config.js`). Al terminar cada ronda el juego envía `POST {API_URL}/sesiones` con `Authorization: Bearer TOKEN`. Sin conexión, guarda la ronda y la reintenta. El servidor debe validar el token, permitir el origen del juego (CORS) y tratar `sesion_id` como único.

Campos principales: `juego` ("dardo-mental"), `usuario`, `sesion_id`, `inicio`, `fin`, `nivel`, `ayuda_tiro`, `casillas`, `secuencias`, `completada`, `resumen` y `registros`.

Cada elemento de `registros` tiene `fase`:
- `termino`: `tipo_secuencia`, `secuencia` (entre corchetes, los números que el alumno debía encontrar), `posicion`, `respuesta_correcta`, `respuestas_dadas`, `intentos`, `acierto_primer_intento` (1 solo si fue sin pistas), `resuelto` (0 si se mostró la respuesta), `tipo_error_primero`, `errores`, `pistas` (0 a 3), `fallos_punteria`, `tiempo_primera_ms` (hasta el primer número tocado) y `tiempo_ms`.
- `regla`: pregunta sobre la regla de la secuencia.

Tipos de error: `repitio_termino`, `salto_termino`, `signo`, `direccion_contraria`, `mismo_salto`, `sumo_en_vez_de_multiplicar`, `otro_multiplo`, `tabla_vecina`, `digitos_invertidos`, `por_diez`, `por_uno`, `cercano`, `otro`. Son hipótesis a partir de la respuesta, no un diagnóstico. Los tiempos incluyen el movimiento de lanzar.
