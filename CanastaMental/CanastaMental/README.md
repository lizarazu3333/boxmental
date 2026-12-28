# Canasta Mental VR

Básquetbol en realidad virtual para Meta Quest 3/3S. Un árbol con 8 canastas de distinto valor: el alumno se mueve, encesta y al final usa su registro de encestes para multiplicar y sumar sus puntos.

- 10 niveles, de primaria a universidad. El alumno elige el nivel.
- La altura de las canastas se ajusta a la estatura del alumno.
- Tres grados de ayuda de tiro y dos formas de moverse con la palanca (además de caminar).
- Dos pistas por operación y registro del tipo de error y del tiempo.
- Integración con discalculiaclub.com: ver `docs/INTEGRACION.md`.

Los valores de las canastas están en `js/math.js` (lista `LEVELS`). Si se cambian, hay que volver a generar la voz con `tools/piezas.mjs` y `tools/generar_voz.py`.
