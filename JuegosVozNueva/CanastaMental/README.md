# Canasta Mental VR

Básquetbol en realidad virtual para Meta Quest 3/3S. Un árbol con 8 canastas de distinto valor: el alumno se mueve, encesta y al final usa su registro de encestes para multiplicar y sumar sus puntos.

- 10 niveles, de primaria a universidad. El alumno elige el nivel.
- La altura de las canastas se ajusta a la estatura del alumno.
- Tres grados de ayuda de tiro y dos formas de moverse con la palanca (además de caminar).
- Dos pistas por operación y registro del tipo de error y del tiempo.
- Integración con discalculiaclub.com: ver `docs/INTEGRACION.md`.

La voz está grabada por una persona: `audio/voz.mp3` contiene todas las frases y `audio/voz.json` indica el inicio y la duración de cada una. Si se cambian los valores de las canastas en `js/math.js`, hay que grabar las frases nuevas.
