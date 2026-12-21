"""Aperçu : rendu de l'icône PWA comme sur un écran d'accueil de téléphone."""
from PIL import Image, ImageDraw

logo = Image.open("img/logo-officiel.png").convert("RGBA")
W = H = 720
canvas = Image.new("RGBA", (W, H), (58, 60, 66, 255))

tile = 540
r = 120
t = Image.new("RGBA", (tile, tile), (10, 11, 14, 255))
mask = Image.new("L", (tile, tile), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, tile - 1, tile - 1], radius=r, fill=255)
t.putalpha(mask)

inner = int(tile * 0.74)
lg = logo.resize((inner, inner), Image.LANCZOS)
t.alpha_composite(lg, ((tile - inner) // 2, (tile - inner) // 2))

canvas.alpha_composite(t, ((W - tile) // 2, (H - tile) // 2))
out = r"C:\Users\damba\Documents\Damba Auto\Business-Brain\07_Projets_numeriques\maquettes\pwa_app_icon_preview.png"
canvas.convert("RGB").save(out)
print("OK", out)
