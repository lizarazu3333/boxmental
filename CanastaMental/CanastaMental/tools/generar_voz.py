"""Genera la voz de Canasta Mental (audio/voz.mp3 + audio/voz.json).
Lee también tools/valores.json, que produce tools/piezas.mjs.

Usa la voz libre "es_MX claude high" (Piper, licencia Apache-2.0) con sherpa-onnx.
Cada pieza (número, operación o frase) se recorta y se pega en un solo archivo;
voz.json guarda [inicio, duración] en segundos de cada pieza.

Uso: python3 generar_voz.py <carpeta_del_modelo> <carpeta_salida_audio>
"""
import re, sys, json, subprocess, tempfile, os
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
    'mas': 'más', 'menos': 'menos', 'punto': 'punto',
    'encestes': 'encestes', 'un_enceste': 'Un enceste', 'cuantos': '¿Cuántos puntos son?', 'canasta': '¡Canasta',
    'elige': 'Elige tu nivel y presiona: ¡a jugar!',
    'intro_vr': 'Aprieta el gatillo para tomar un balón. Lánzalo hacia la canasta que quieras y suelta el gatillo.',
    'intro_pantalla': 'Mantén presionada la canasta que quieras y suelta cuando la barra esté en verde.',
    'camina': 'Camina alrededor del árbol y busca tu mejor tiro.',
    'meta_cero': 'El reto de este nivel: que tu total quede lo más cerca posible de cero.',
    'ahora_calcula': '¡Se acabaron los tiros! Ahora calcula cuántos puntos hiciste.',
    'suma_todo': 'Ahora vamos a sumar tus puntos.', 'suma_pantalla': 'Suma los puntos que ves en la pantalla.',
    'ok1': '¡Correcto!', 'ok2': '¡Muy bien!', 'ok3': '¡Excelente!',
    'casi': 'Casi. Mira la pista y vuelve a intentarlo.', 'pista': 'Aquí tienes una pista.',
    'respuesta_es': 'Vamos juntos. La respuesta es', 'fin': '¡Terminaste! Tu total de puntos es',
    'sin_canastas': 'Esta vez no cayó ninguna canasta. ¡Vamos otra vez!',
})


def valor(m):
    t = m.group(1)
    p = 'menos ' if t.startswith('−') else ''
    e, _, f = t.lstrip('−').partition('.')
    r = p + palabras(int(e)) + (' punto ' + palabras(int(f)) if f else '')
    r = re.sub(r'veintiuno$', 'veintiún', r)
    return re.sub(r'uno$', 'un', r) if not f else r


_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'valores.json')
for _k, _t in json.load(open(_p, encoding='utf-8')).items():
    PIEZAS[_k] = re.sub(r'@(−?[\d.]+\d|−?\d)', valor, _t)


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
