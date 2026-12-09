"""Genera los iconos de la app (logotipo BS + LPS sobre café) antes de compilar.

El dibujo vive en brand/icon-glyph.png.b64 (PNG transparente de 1024 px, guardado
como texto). Aquí se compone sobre el fondo café para Android y Windows.
"""
import base64, io, os
from PIL import Image

S, BG = 1024, '#3B342E'
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, 'brand', 'icon-glyph.png.b64'), 'rb') as f:
    glyph = Image.open(io.BytesIO(base64.b64decode(f.read()))).convert('RGBA').resize((S, S), Image.LANCZOS)

os.makedirs('assets', exist_ok=True)
Image.new('RGB', (S, S), BG).save('assets/icon-background.png')
glyph.save('assets/icon-foreground.png')
full = Image.new('RGBA', (S, S), BG)
full.alpha_composite(glyph)
full.convert('RGB').save('assets/icon-only.png')

# Icono para el instalador y la ventana de Windows
os.makedirs('build', exist_ok=True)
full.resize((512, 512), Image.LANCZOS).save('build/icon.png')

# Tipografía Plus Jakarta Sans (si no hay internet se usa la del sistema)
FONT = 'https://github.com/google/fonts/raw/main/ofl/plusjakartasans/PlusJakartaSans%5Bwght%5D.ttf'
try:
    import urllib.request
    os.makedirs(os.path.join('www', 'fonts'), exist_ok=True)
    with urllib.request.urlopen(FONT, timeout=60) as r:
        data = r.read()
    if data[:4] in (b'\x00\x01\x00\x00', b'true', b'OTTO'):
        with open(os.path.join('www', 'fonts', 'PlusJakartaSans.ttf'), 'wb') as f:
            f.write(data)
        print('Tipografía descargada')
    else:
        print('Tipografía no válida: se usará la del sistema')
except Exception as e:
    print('Sin tipografía, se usará la del sistema:', e)
