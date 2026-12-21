"""Aperçu : icône PWA comme sur un écran d'accueil (Android/launcher coloré + iOS blanc),
pour montrer qu'il n'y a AUCUN fond noir."""
from PIL import Image, ImageDraw

icon = Image.open("icons/app-icon-512-v2.png").convert("RGBA")
apple = Image.open("icons/apple-touch-icon-180-v2.png").convert("RGBA")

W, H = 840, 420
canvas = Image.new("RGB", (W, H), (40, 42, 48))

def tile(bg, size, icon_img, x0):
    t = Image.new("RGBA", (size, size), bg)
    inner = int(size * 0.72)
    lg = icon_img.resize((inner, inner), Image.LANCZOS)
    t.alpha_composite(lg, ((size - inner)//2, (size - inner)//2))
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size-1, size-1], radius=44, fill=255)
    t.putalpha(m)
    canvas.paste(t, (x0, (H - size)//2), t)

# Android : fond "launcher" dégradé bleu/vert (relief -> l'icône transparente laisse voir le fond)
tile((46, 120, 200, 255), 320, icon, 60)
# iOS : fond blanc opaque
tile((255, 255, 255, 255), 320, apple, 460)

out = r"C:\Users\damba\Documents\Damba Auto\Business-Brain\07_Projets_numeriques\maquettes\pwa_icon_sans_noir.png"
canvas.save(out)
print("OK", out)
