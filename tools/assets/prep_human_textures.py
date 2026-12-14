"""Rocketbox-Texturen für ECHOFALL vorbereiten (System-Python mit Pillow + numpy).
- Kleidung (weiß/hellblau) wird in abgenutzte, dunkle Einsatzkleidung umgefärbt, Haut bleibt unberührt.
- Specular -> Roughness, TGA -> JPG/PNG.
Aufruf: python prep_human_textures.py <Textures-Ordner> <prefix> <ausgabe> [olive|navy|charcoal]
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

src, prefix, out = sys.argv[1], sys.argv[2], sys.argv[3]
scheme = sys.argv[4] if len(sys.argv) > 4 else 'olive'
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)

def load(name, mode='RGB'):
    return np.asarray(Image.open(os.path.join(src, f'{prefix}_{name}.tga')).convert(mode)).astype(np.float32) / 255

def noise(size, scales=(8, 32, 128), weights=(.5, .3, .2)):
    acc = np.zeros((size, size), np.float32)
    for s, w in zip(scales, weights):
        small = rng.random((s, s)).astype(np.float32)
        acc += w * np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)).astype(np.float32) / 255
    return acc

def save(arr, name, fmt='JPEG'):
    img = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
    path = os.path.join(out, name)
    img.save(path, fmt, quality=90) if fmt == 'JPEG' else img.save(path, fmt, optimize=True)
    return path

palette = {
    'olive': ((.20, .23, .17), (.13, .14, .14)),
    'navy': ((.12, .15, .21), (.15, .15, .15)),
    'charcoal': ((.16, .16, .16), (.22, .19, .15)),
    'keep': ((.2, .2, .2), (.2, .2, .2)),
}[scheme]

body = load('body_color')
spec = load('body_specular')
h, w, _ = body.shape
mx, mn = body.max(-1), body.min(-1)
sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-4), 0)
lum = body @ np.array([.299, .587, .114], np.float32)
blue = (body[..., 2] > body[..., 0] + .06) & (sat > .12)
white = (sat < .2) & (lum > .38) & (scheme != 'keep')
if scheme == 'keep':
    blue = blue & False
mask_w = Image.fromarray((white * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
mask_b = Image.fromarray((blue * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
mw = np.asarray(mask_w).astype(np.float32)[..., None] / 255
mb = np.asarray(mask_b).astype(np.float32)[..., None] / 255
# Faltenschattierung aus der Originalluminanz erhalten, Stoff dunkel einfärben.
shade = np.clip(lum / max((np.percentile(lum[white], 70) if white.any() else 1), 1e-3), 0, 1.3)[..., None] ** 1.35
grime = noise(w)[..., None]
dirt = np.clip((grime - .45) * 2.2, 0, 1)
base, shirt = np.array(palette[0]), np.array(palette[1])
cloth = base * shade * (1 - .35 * dirt) + np.array([.09, .075, .05]) * dirt * .5
inner = shirt * shade
out_col = body * (1 - mw - mb) + cloth * mw + inner * mb
# Leichte Verschmutzung überall außer Haut.
save(out_col, 'body_color.jpg')

rough = np.clip(1 - spec.mean(-1) * .9, .35, 1)
rough = rough * (1 - mw[..., 0] - mb[..., 0]) + (.82 + .1 * grime[..., 0]) * (mw[..., 0] + mb[..., 0])
save(np.stack([rough] * 3, -1), 'body_rough.jpg')

head_spec = load('head_specular')
save(np.stack([np.clip(1 - head_spec.mean(-1) * 1.1, .3, .9)] * 3, -1), 'head_rough.jpg')
save(load('head_color'), 'head_color.jpg')
for part in ('body', 'head'):
    save(load(part + '_normal'), part + '_normal.jpg')
op = np.asarray(Image.open(os.path.join(src, f'{prefix}_opacity_color.tga')).convert('RGBA')).astype(np.float32) / 255
save(op, 'opacity_color.png', 'PNG')
print('ok', out)
