"""Genera la voz de Nova para Escape Cifra (audio/voz.mp3 + audio/voz.json).
Lee también audio/pistas.json (primeras pistas) que produce tools/pistas.mjs.

Usa la voz libre "es_MX claude high" (Piper, licencia Apache-2.0) con sherpa-onnx.
Cada pieza (número, operación o frase) se recorta y se pega en un solo archivo;
voz.json guarda [inicio, duración] en segundos de cada pieza.

Uso: python3 generar_voz.py <carpeta_del_modelo> <carpeta_salida_audio>
"""
import sys, json, subprocess, tempfile, os
import numpy as np, soundfile as sf, sherpa_onnx

UNI = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece',
       'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós',
       'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
DEC = {30: 'treinta', 40: 'cuarenta', 50: 'cincuenta', 60: 'sesenta', 70: 'setenta', 80: 'ochenta', 90: 'noventa'}


def palabras(n):
    if n < 30: return UNI[n]
    if n < 100:
        d, u = n // 10 * 10, n % 10
        return DEC[d] + ('' if u == 0 else ' y ' + UNI[u])
    if n == 100: return 'cien'
    return 'ciento ' + palabras(n - 100)


PIEZAS = {f'n{n}': palabras(n) for n in range(0, 131)}
PIEZAS.update({'h200': 'doscientos', 'h300': 'trescientos', 'h400': 'cuatrocientos', 'h500': 'quinientos',
               'h600': 'seiscientos', 'h700': 'setecientos', 'h800': 'ochocientos', 'h900': 'novecientos',
               'ciento': 'ciento', 'mil': 'mil', 'un': 'un'})
PIEZAS.update({
    'mas': 'más', 'menos': 'menos', 'punto': 'punto', 'sobre': 'sobre',
    'medio': 'medio', 'medios': 'medios', 'tercio': 'tercio', 'tercios': 'tercios', 'cuarto': 'cuarto', 'cuartos': 'cuartos',
    'quinto': 'quinto', 'quintos': 'quintos', 'sexto': 'sexto', 'sextos': 'sextos', 'septimo': 'séptimo', 'septimos': 'séptimos',
    'octavo': 'octavo', 'octavos': 'octavos', 'decimo': 'décimo', 'decimos': 'décimos',
    'rojo': 'rojo', 'azul': 'azul', 'verde': 'verde', 'amarillo': 'amarillo', 'morado': 'morado', 'naranja': 'naranja',
    'hueco': 'espacio vacío',
    'que_sigue': '¿Qué sigue?', 'que_falta': '¿Qué número falta?', 'que_color': '¿Qué color sigue?',
    'si_entra': 'Si entra', 'que_sale': '¿qué sale?',
    'cuantas_estrellas': '¿Cuántas estrellas tendrá la siguiente figura?',
    'figura_numero': '¿Cuántas estrellas tendrá la figura número',
    'termino': '¿Cuánto vale el término número',
    'regla_suma': 'Se suma', 'regla_resta': 'Se resta', 'cada_vez': 'cada vez.',
    'regla_multiplica': 'Cada número se multiplica por', 'regla_divide': 'Cada número se divide entre',
    'pista3_lee': 'Lee la regla en la pantalla.',
    'pista_grupo': 'El grupo de colores que se repite está en la pantalla.',
    'pista_dos_reglas': 'Hay dos reglas que se turnan. Léelas en la pantalla.',
    'pista_fraccion': 'El denominador no cambia. Solo cambia el numerador.',
    'pista_fibonacci': 'Cada número es la suma de los dos anteriores.',
    'pista2': 'Mira las flechas en la pantalla: te muestran cómo cambia el patrón.',
    'bienvenida': 'Bienvenido a la estación Cifra. Soy Nova, tu asistente. Las puertas están cerradas con candados de patrones. Descubre la regla de cada reto para escapar.',
    'calib': 'Párate en el centro de tu espacio. Extiende un brazo al frente, a la altura del hombro, y aprieta el gatillo.',
    'calib_mas': 'Extiende un poco más el brazo y vuelve a apretar el gatillo.',
    'calib_ok': '¡Listo! Ya medí tu alcance.',
    'espacio_peq': 'Cuidado: tu espacio libre es pequeño. Aléjate de paredes y muebles.',
    'elige': 'Elige tu nivel con el rayo y presiona: ¡despegar!',
    'sala1': 'Módulo uno: laboratorio. Los tubos siguen un patrón. Toma el tubo correcto de la bandeja y colócalo en el espacio vacío.',
    'sala2': 'Módulo dos: archivo de datos. Los cartuchos guardan una secuencia. Toma el cartucho que falta y colócalo en su lugar.',
    'sala3': 'Módulo tres: sala de máquinas. Presiona los botones de entrada para probar la máquina y descubre su regla. Después gira las ruedas del candado.',
    'sala4': 'Módulo cuatro: observatorio. Observa cómo crecen las constelaciones y gira las ruedas con tu respuesta.',
    'ok1': '¡Candado abierto!', 'ok2': '¡Correcto!', 'ok3': '¡Excelente razonamiento!', 'ok4': '¡Muy bien pensado!',
    'no1': 'Todavía no. Observa otra vez el patrón.', 'no2': 'Casi. Inténtalo de nuevo.',
    'ayuda': 'Si lo necesitas, pide una pista con el botón de ayuda.',
    'nova_resuelve': 'Te ayudo con este. La respuesta era',
    'puerta': '¡Código completo! La puerta se abre.',
    'fin': '¡Escapaste de la estación! Misión cumplida.',
    'sube': 'Subimos la dificultad.', 'baja': 'Vamos con un reto más sencillo.',
    'gira': 'Gira las ruedas para formar tu respuesta y presiona abrir.',
})
import json as _json, os as _os
_p = _os.path.join(_os.path.dirname(__file__), '..', 'audio', 'pistas.json')
if _os.path.exists(_p):
    for _t, _id in _json.load(open(_p)).items(): PIEZAS[_id] = _t


def main(model_dir, out_dir):
    d = model_dir.rstrip('/') + '/'
    onnx = [f for f in os.listdir(d) if f.endswith('.onnx')][0]
    cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
        vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=d + onnx, tokens=d + 'tokens.txt', data_dir=d + 'espeak-ng-data'),
        num_threads=2))
    tts = sherpa_onnx.OfflineTts(cfg)
    sr, gap = None, None
    chunks, index, t = [], {}, 0.0
    for key, text in PIEZAS.items():
        a = tts.generate(text, sid=0, speed=0.95)
        sr = a.sample_rate
        x = np.asarray(a.samples, dtype=np.float32)
        thr = 0.02 * np.max(np.abs(x))
        nz = np.where(np.abs(x) > thr)[0]
        pad = int(0.025 * sr)
        x = x[max(0, nz[0] - pad): nz[-1] + pad]
        if gap is None: gap = np.zeros(int(0.15 * sr), dtype=np.float32)
        index[key] = [round(t, 4), round(len(x) / sr, 4)]
        chunks += [x, gap]
        t += (len(x) + len(gap)) / sr
    audio = np.concatenate(chunks)
    audio = 0.9 * audio / np.max(np.abs(audio))
    os.makedirs(out_dir, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        sf.write(f.name, audio, sr)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k',
                        os.path.join(out_dir, 'voz.mp3')], check=True)
    json.dump(index, open(os.path.join(out_dir, 'voz.json'), 'w'), ensure_ascii=False)
    print(f'{len(index)} piezas, {t:.1f} s de audio')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
