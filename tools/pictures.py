# Makes the pictures in war/ from the Poly Haven files, and takes the flags and unit badges off the uniforms: python -I tools/pictures.py <assets folder>
import sys, os, glob, json
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
A = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'war'); os.makedirs(OUT, exist_ok=True); tot = 0
def save(im, n, q):
    global tot; f = os.path.join(OUT, n + '.webp'); im.save(f, quality=q, method=5); tot += os.path.getsize(f); print(n, im.size, os.path.getsize(f) >> 10, 'KB')
for n, src, s in [('plaster', 'damaged_plaster', 2048), ('brick', 'broken_brick_wall', 1024), ('tile', 'clay_roof_tiles', 1024), ('paving', 'cracked_concrete', 2048), ('cobble', 'asphalt_04', 1024), ('debris', 'concrete_debris', 1024), ('burn', 'burned_ground_01', 1024), ('rust', 'green_metal_rust', 1024), ('tin', 'corrugated_iron', 1024)]:
    d = f'{A}/tex/{src}_'; save(Image.open(d + 'Diffuse.jpg').convert('RGB').resize((s, s), Image.LANCZOS), n, 76)
    if n not in ('burn',): save(Image.open(d + 'nor_gl.jpg').convert('RGB').resize((1024, 1024) if s > 1024 or n == 'debris' else (512, 512), Image.LANCZOS), n + '_n', 84); save(Image.open(d + 'arm.jpg').convert('RGB').resize((512, 512), Image.LANCZOS), n + '_a', 74)
for n in sorted(os.listdir(A + '/obj')):
    gun = n in ('service_pistol', 'bolt_action_rifle_7_62'); s = 1024 if gun or n == 'covered_car' else 512
    for sub, tag in (('', ''), ('_accesories', '_b')):
        for k, e, q in (('diff', '', 80), ('nor_gl', '_n', 84), ('arm', '_a', 74)):
            f = [x for x in glob.glob(f'{A}/obj/{n}/textures/*{k}*.jpg') if ('accesories' in x) == bool(sub)]
            if f: z = s if k != 'arm' or gun else 256; save(Image.open(f[0]).convert('RGB').resize((z, z), Image.LANCZOS), n + tag + e, q)
print('total', tot >> 10, 'KB')
for who, L in {'Military_Male_03': [(66, 240, 112, 304), (390, 246, 436, 304)], 'Military_Male_04': [(60, 256, 108, 320), (392, 260, 442, 320)], 'Military_Male_01': [(60, 256, 108, 320), (392, 260, 442, 320)]}.items():
    for f in glob.glob(f'{A}/people/{who}/*body_*.tga.png'):
        raw = Image.open(f[:-4]).convert('RGB'); im = raw.resize((raw.width // 2, raw.height // 2), Image.LANCZOS); k = im.width / 500; src = im.copy()
        for x0, y0, x1, y1 in L:
            b = [int(v * k) for v in (x0, y0, x1, y1)]; w, h = b[2] - b[0], b[3] - b[1]; sx, sy = int(14 * k), int(24 * k); m = Image.new('L', (w, h), 0); e = int(5 * k); ImageDraw.Draw(m).rectangle((e, e, w - e, h - e), fill=255); im.paste(src.crop((sx, sy, sx + w, sy + h)), b[:2], m.filter(ImageFilter.GaussianBlur(3 * k)))
        im.save(f, compress_level=1)

# real wood and worn steel for the other guns, cut from the scanned rifle and pistol
import numpy as np
o = os.path.join(sys.argv[1], 'obj') if 'os' in globals() else sys.argv[1] + '/obj'
W = Image.open(o + '/bolt_action_rifle_7_62/textures/bolt_action_rifle_7_62_diff_1k.jpg').convert('RGB').crop((14, 328, 786, 420)).resize((1024, 128), Image.LANCZOS); W.save('war/gwood.webp', quality=88)
P = o + '/service_pistol/textures/service_pistol_'; box = (612, 770, 840, 846)
m = np.asarray(Image.open(P + 'diff_1k.jpg').convert('L').crop(box).resize((768, 256), Image.LANCZOS), float); r = np.asarray(Image.open(P + 'arm_1k.jpg').convert('RGB').crop(box).resize((768, 256), Image.LANCZOS), float)[..., 1]
f = lambda a, s: np.clip(128 + (a - a.mean()) * s, 0, 255).astype('uint8'); Image.fromarray(np.dstack([f(m, 2.2), f(r, 1.6), f(m, 1)])).save('war/gsteel.webp', quality=90)
