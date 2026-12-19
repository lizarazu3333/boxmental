"""Genera la voz del juego (audio/voz.mp3 + audio/voz.json).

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
    'mas': 'más', 'menos': 'menos', 'por': 'por', 'entre': 'entre', 'igual_a': 'igual a', 'equis': 'equis',
    'punto': 'punto', 'sobre': 'sobre', 'por_ciento_de': 'por ciento de', 'al_cuadrado': 'al cuadrado',
    'al_cubo': 'al cubo', 'a_la': 'a la', 'cuanto_vale_x': '¿Cuánto vale equis?',
    'quinto': 'quinto', 'quintos': 'quintos', 'septimo': 'séptimo', 'septimos': 'séptimos',
    'onceavo': 'onceavo', 'onceavos': 'onceavos',
    'ord3': 'tercera', 'ord4': 'cuarta', 'ord5': 'quinta', 'ord6': 'sexta', 'ord7': 'séptima',
    'ord8': 'octava', 'ord9': 'novena', 'ord10': 'décima',
    # Frases del juego
    'bienvenida': '¡Bienvenido a Box Mental!',
    'calib': 'Párate en el centro de tu espacio. Extiende un brazo al frente, a la altura del hombro, y aprieta el gatillo.',
    'calib_mas': 'Extiende un poco más el brazo y vuelve a apretar el gatillo.',
    'calib_ok': '¡Listo! Ya medí tu alcance.',
    'espacio_peq': 'Cuidado: tu espacio libre es pequeño. Aléjate de paredes y muebles.',
    'elige': 'Elige tu nivel con el rayo y presiona: ¡a pelear!',
    'a_pelear': '¡A pelear!',
    'intro': 'Escucha la operación y golpea el saco con la respuesta correcta.',
    'ok1': '¡Correcto!', 'ok2': '¡Muy bien!', 'ok3': '¡Golpe perfecto!', 'ok4': '¡Eso es!', 'ok5': '¡Excelente!',
    'casi': 'Casi. La respuesta era', 'tiempo': 'Se acabó el tiempo. La respuesta era',
    'sube': '¡Subes al nivel', 'practica': 'Vamos a practicar el nivel', 'nivel': 'Nivel',
    'fin': '¡Sesión terminada! Acertaste', 'de': 'de',
})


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
