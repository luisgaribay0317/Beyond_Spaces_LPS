"""Genera los iconos de la app (calendario con palomita) antes de compilar."""
import os
from PIL import Image, ImageDraw
S = 1024
os.makedirs('assets', exist_ok=True)
Image.new('RGB', (S, S), '#4E453C').save('assets/icon-background.png')

def glyph(img):
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = 292, 310, 732, 714
    d.rounded_rectangle((x0, y0, x1, y1), radius=36, outline='#A89684', width=34)
    d.line((x0, y0 + 110, x1, y0 + 110), fill='#A89684', width=34)
    d.line((400, 508, 486, 594), fill='#E3E8DC', width=52)
    d.line((486, 594, 636, 444), fill='#E3E8DC', width=52)
    for cx, cy in [(400, 508), (486, 594), (636, 444)]:
        d.ellipse((cx - 26, cy - 26, cx + 26, cy + 26), fill='#E3E8DC')

fg = Image.new('RGBA', (S, S), (0, 0, 0, 0)); glyph(fg); fg.save('assets/icon-foreground.png')
full = Image.new('RGBA', (S, S), '#4E453C'); glyph(full); full.save('assets/icon-only.png')
# Icono para el instalador de Windows
os.makedirs('build', exist_ok=True)
full.convert('RGBA').resize((512, 512), Image.LANCZOS).save('build/icon.png')
