# Escape Cifra VR: datos e integración con discalculiaclub.com

Escape Cifra usa la misma arquitectura que Box Mental (ver `docs/INTEGRACION.md` de Box Mental): página web estática con WebXR, ID del usuario por la dirección (`?usuario=ID&token=TOKEN`), guardado local con cola sin conexión y envío opcional a `API_URL` (`js/config.js`).

El ID del jugador se comparte con Box Mental cuando ambos juegos están en el mismo dominio.

## Estructura de la misión

- 4 salas (o 2 en la sesión corta), cada una con 3 candados. Cada candado es un reto.
  1. **Laboratorio:** secuencias con tubos de ensayo. Se responde tomando un tubo y colocándolo.
  2. **Archivo de datos:** secuencias con cartuchos; el hueco puede estar en medio.
  3. **Sala de máquinas:** máquina de funciones. El alumno prueba entradas y descubre la regla; responde con el candado de ruedas.
  4. **Observatorio:** figuras de estrellas que crecen; responde con el candado de ruedas.
- 10 niveles, de colores (primaria) a término n-ésimo (universidad). Con el ajuste automático:
  - sube de nivel con 2 retos seguidos resueltos al primer intento y sin pistas;
  - baja si usó las 3 pistas, tuvo 3 o más intentos o Nova resolvió el reto.
- Mediación: 3 pistas por reto (pregunta orientadora → lupa de diferencias → regla). Con 3 errores se ofrece una pista automática; con 5, Nova resuelve el reto para no frustrar al alumno, y queda registrado.

## Envío al servidor

```
POST {API_URL}/sesiones
Authorization: Bearer <token>
```

```json
{
  "juego": "escape-cifra", "version": "1.0.0", "usuario": "123", "sesion_id": "m4x9k2abc",
  "inicio": "…", "fin": "…", "dispositivo": "quest",
  "nivel_inicial": 3, "nivel_final": 5, "nivel_maximo": 5, "modo_calma": false, "ajuste_auto": true,
  "salas": [1, 2, 3, 4], "retos_resueltos": 12, "primer_intento": 9, "pistas_total": 5, "resueltos_por_nova": 0,
  "tiempo_mision_s": 640,
  "calibracion": { "alcance_m": 0.62, "altura_hombro_m": 1.34, "espacio_m2": 3.1 },
  "retos": [
    { "fecha_hora": "2026-12-21 09:20:14", "modo": "vr", "modo_calma": 0, "ajuste_auto": 1,
      "sala": "1-Laboratorio", "reto": 1, "nivel": 3, "tipo_patron": "aritmetica_−10",
      "enunciado": "90,  80,  70,  60,  ?,  40", "respuesta_correcta": "50",
      "respuestas_dadas": "60 | 50", "intentos": 2, "acierto_primer_intento": 0, "resuelto": 1, "resuelto_por_nova": 0,
      "tipo_error_primero": "salto_doble", "errores": "salto_doble", "pistas": 1, "pruebas_maquina": 0,
      "tiempo_exploracion_ms": 4100, "tiempo_total_ms": 18200, "forma_respuesta": "agarrar" }
  ]
}
```

### Campos clave por reto

| Campo | Significado |
|---|---|
| `tiempo_exploracion_ms` | Tiempo desde que aparece el reto hasta la primera acción (agarrar, girar una rueda, probar la máquina o pedir pista). |
| `tiempo_total_ms` | Tiempo hasta resolverlo. |
| `respuestas_dadas` / `intentos` | Todas las respuestas en orden. |
| `tipo_error_primero` / `errores` | Error de razonamiento de cada respuesta equivocada (lista abajo). |
| `pistas` | Pistas usadas (0 a 3): mide cuánta mediación necesitó. |
| `pruebas_maquina` | Cuántas entradas probó en la máquina (exploración activa). |
| `forma_respuesta` | `agarrar` (con la mano), `rayo` (apuntando), `ruedas`, `opcion` o `nova`. |

### Tipos de error de razonamiento

`calculo`, `salto_doble`, `direccion_invertida`, `repite_termino`, `cuenta_de_uno`, `aditivo_por_multiplicativo`, `factor_equivocado`, `regla_alternada`, `promedio_reglas`, `error_signo`, `valor_posicional`, `decimal_posicion`, `redondeo`, `cambia_denominador`, `diferencia_constante`, `solo_primera_diferencia`, `duplica`, `regla_incorrecta`, `regla_incompleta`, `desfase_n`, `olvida_inicio`, `siguiente_termino`, `regla_aditiva`, `regla_proporcional`, `desfase`, `conteo`, `figura_siguiente`, `patron_color`, `color_nuevo`, `repite_ultimo`, `otro`.

## Tablas sugeridas (PostgreSQL)

```sql
CREATE TABLE ec_sesiones (
  sesion_id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, version TEXT, inicio TIMESTAMPTZ, fin TIMESTAMPTZ,
  dispositivo TEXT, nivel_inicial SMALLINT, nivel_final SMALLINT, nivel_maximo SMALLINT,
  modo_calma BOOLEAN, ajuste_auto BOOLEAN, retos_resueltos SMALLINT, primer_intento SMALLINT,
  pistas_total SMALLINT, resueltos_por_nova SMALLINT, tiempo_mision_s INTEGER, calibracion JSONB,
  recibido TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE ec_retos (
  sesion_id TEXT REFERENCES ec_sesiones(sesion_id) ON DELETE CASCADE, reto SMALLINT, sala TEXT, nivel SMALLINT,
  tipo_patron TEXT, enunciado TEXT, respuesta_correcta TEXT, respuestas_dadas TEXT, intentos SMALLINT,
  acierto_primer_intento BOOLEAN, resuelto_por_nova BOOLEAN, tipo_error_primero TEXT, errores TEXT,
  pistas SMALLINT, pruebas_maquina SMALLINT, tiempo_exploracion_ms INTEGER, tiempo_total_ms INTEGER,
  forma_respuesta TEXT, fecha_hora TIMESTAMPTZ, PRIMARY KEY (sesion_id, reto)
);
```

## Recursos

- Voz de Nova: Piper "es_MX claude high" (Apache-2.0). Para regenerarla: `node tools/pistas.mjs` y luego `python3 tools/generar_voz.py <modelo> audio`.
- Texturas del espacio (Tierra, nubes, nebulosa): generadas por `tools/texturas_espacio.py`.
- Calidad gráfica: se puede bajar con `?calidad=media` o `?calidad=baja` en la dirección si algún equipo va lento.
