# Genera los íconos y splash de Android a partir de assets/icon-1024.png y assets/glyph-1024.png
from PIL import Image, ImageDraw
import glob, os
R = 'android/app/src/main/res'
icon = Image.open('assets/icon-1024.png').convert('RGBA')
glyph = Image.open('assets/glyph-1024.png').convert('RGBA')
bg = Image.open('assets/bg-1024.png').convert('RGBA')
dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, *im.size], r, fill=255)
    out = im.copy(); out.putalpha(m); return out
def circle(im):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse([0, 0, *im.size], fill=255)
    out = im.copy(); out.putalpha(m); return out
for d, s in dens.items():
    leg = int(48 * s); fg = int(108 * s)
    rounded(icon.resize((leg, leg), Image.LANCZOS), int(leg * 0.22)).save(f'{R}/mipmap-{d}/ic_launcher.png')
    circle(icon.resize((leg, leg), Image.LANCZOS)).save(f'{R}/mipmap-{d}/ic_launcher_round.png')
    glyph.resize((fg, fg), Image.LANCZOS).save(f'{R}/mipmap-{d}/ic_launcher_foreground.png')
    bg.resize((fg, fg), Image.LANCZOS).save(f'{R}/mipmap-{d}/ic_launcher_background.png')
with open(f'{R}/mipmap-anydpi-v26/ic_launcher.xml', 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n')
with open(f'{R}/mipmap-anydpi-v26/ic_launcher_round.xml', 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n')
# Splash: fondo oscuro con el ícono al centro
for p in glob.glob(f'{R}/drawable*/splash.png'):
    w, h = Image.open(p).size
    sp = Image.new('RGBA', (w, h), (11, 15, 23, 255))
    side = int(min(w, h) * 0.28)
    sp.alpha_composite(rounded(icon.resize((side, side), Image.LANCZOS), int(side * 0.22)), ((w - side) // 2, (h - side) // 2))
    sp.convert('RGB').save(p)
print('ok')
