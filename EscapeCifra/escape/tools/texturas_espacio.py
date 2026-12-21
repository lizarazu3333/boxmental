"""Genera texturas del espacio: Tierra (color y nubes) y nebulosa. Uso: python3 texturas_espacio.py <carpeta img>"""
import sys, numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(7)
out = sys.argv[1]

def value_noise3(x, y, z, seed):
    r = np.random.default_rng(seed); perm = r.permutation(256); perm = np.concatenate([perm, perm]); vals = r.random(256)
    xi, yi, zi = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int)
    xf, yf, zf = x - xi, y - yi, z - zi
    u, v, w = [t * t * (3 - 2 * t) for t in (xf, yf, zf)]
    def h(i, j, k): return vals[perm[(perm[(perm[(xi + i) & 255] + yi + j) & 255] + zi + k) & 255]]
    c = [[[h(i, j, k) for k in (0, 1)] for j in (0, 1)] for i in (0, 1)]
    l = lambda a, b, t: a + (b - a) * t
    return l(l(l(c[0][0][0], c[0][0][1], w), l(c[0][1][0], c[0][1][1], w), v), l(l(c[1][0][0], c[1][0][1], w), l(c[1][1][0], c[1][1][1], w), v), u)

def fbm_sphere(W, H, octaves, base, seed, warp=0.0):
    lon = (np.arange(W) + 0.5) / W * 2 * np.pi; lat = (0.5 - (np.arange(H) + 0.5) / H) * np.pi
    LON, LAT = np.meshgrid(lon, lat)
    x, y, z = np.cos(LAT) * np.cos(LON), np.sin(LAT), np.cos(LAT) * np.sin(LON)
    if warp:
        x = x + warp * (value_noise3(x * 2 + 5, y * 2, z * 2, seed + 99) - 0.5)
        z = z + warp * (value_noise3(x * 2, y * 2 + 3, z * 2, seed + 98) - 0.5)
    tot = np.zeros_like(x); amp = 1; f = base; norm = 0
    for o in range(octaves):
        tot += amp * value_noise3(x * f + 17, y * f + 31, z * f + 7, seed + o); norm += amp; amp *= 0.5; f *= 2.03
    return tot / norm, LAT

W, H = 2048, 1024
h, LAT = fbm_sphere(W, H, 7, 1.6, 11, warp=0.6)
h = (h - h.min()) / (h.max() - h.min())
sea = float(np.quantile(h, 0.69))
img = np.zeros((H, W, 3))
deep, shallow = np.array([8, 30, 78]) / 255, np.array([22, 88, 150]) / 255
t = np.clip(h / sea, 0, 1)[..., None]
ocean = deep * (1 - t ** 3) + shallow * t ** 3
lt = np.clip((h - sea) / (1 - sea), 0, 1)[..., None]
lowland, highland, desert = np.array([46, 96, 44]) / 255, np.array([110, 96, 64]) / 255, np.array([186, 160, 110]) / 255
dry = value_noise3(*[np.cos(LAT) * np.cos(np.linspace(0, 2 * np.pi, W))[None, :] * 3, np.sin(LAT) * 3, np.cos(LAT) * np.sin(np.linspace(0, 2 * np.pi, W))[None, :] * 3], 5)[..., None]
band = np.exp(-((np.abs(LAT) - 0.42) / 0.18) ** 2)[..., None]
land = lowland * (1 - lt) + highland * lt
land = land * (1 - np.clip(dry * band * 0.9, 0, 1)) + desert * np.clip(dry * band * 0.9, 0, 1)
img = np.where((h > sea)[..., None], land, ocean)
ice = np.clip((np.abs(LAT) - 1.33) / 0.07, 0, 1)[..., None]
img = img * (1 - ice) + np.array([0.93, 0.95, 0.98]) * ice
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{out}/tierra.jpg', quality=88)

c, _ = fbm_sphere(W, H, 6, 2.6, 41, warp=1.0)
c = (c - c.min()) / (c.max() - c.min())
c = np.clip((c - 0.48) / 0.3, 0, 1) ** 1.2
Image.fromarray((c * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)).save(f'{out}/nubes.jpg', quality=85)

# Nebulosa (cuadrada, con transparencia)
N = 1024
yy, xx = np.mgrid[0:N, 0:N] / N
n1, _ = (lambda: (None, None))()
def fbm2(seed, f0):
    tot = np.zeros((N, N)); amp = 1; f = f0; norm = 0
    for o in range(6):
        tot += amp * value_noise3(xx * f, yy * f, np.full_like(xx, seed * 1.7), seed + o); norm += amp; amp *= 0.55; f *= 2
    return tot / norm
a = fbm2(3, 3.0); b = fbm2(9, 5.0)
r = np.sqrt((xx - 0.5) ** 2 + (yy - 0.5) ** 2)
mask = np.clip(1 - r / 0.5, 0, 1) ** 1.6
dens = np.clip((a - 0.35) * 2.2, 0, 1) * mask
col1, col2 = np.array([120, 60, 200]) / 255, np.array([30, 140, 220]) / 255
col = col1 * (1 - b[..., None]) + col2 * b[..., None]
rgba = np.dstack([np.clip(col * (0.6 + dens[..., None] * 0.8), 0, 1), dens * 0.75])
Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA').save(f'{out}/nebulosa.png')
print('listo')
