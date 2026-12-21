"""Icônes PWA Damba Auto — à partir du logo officiel déjà présent
(img/logo-officiel.png). Nouveaux noms = cache-bust (tue l'ancienne icône)."""
from PIL import Image

logo = Image.open("img/logo-officiel.png").convert("RGBA")
DARK = (10, 11, 14, 255)

def on_dark(size, frac, rgb=False):
    c = Image.new("RGBA", (size, size), DARK)
    inner = int(size * frac)
    lg = logo.resize((inner, inner), Image.LANCZOS)
    c.alpha_composite(lg, ((size - inner) // 2, (size - inner) // 2))
    return c.convert("RGB") if rgb else c

# purpose "any" (fond transparent)
logo.resize((192, 192), Image.LANCZOS).save("icons/app-icon-192.png")
logo.resize((512, 512), Image.LANCZOS).save("icons/app-icon-512.png")
# maskable (Android) : fond sombre plein cadre, logo dans la zone sûre
on_dark(512, 0.80).save("icons/app-icon-maskable-512.png")
# Apple touch (iOS) : fond sombre opaque (iOS gère mal la transparence)
on_dark(180, 0.82, rgb=True).save("icons/apple-touch-icon-180.png")
# favicons PNG
logo.resize((32, 32), Image.LANCZOS).save("icons/favicon-32.png")
logo.resize((16, 16), Image.LANCZOS).save("icons/favicon-16.png")

for f in ["app-icon-192","app-icon-512","app-icon-maskable-512","apple-touch-icon-180","favicon-32","favicon-16"]:
    im = Image.open("icons/%s.png" % f); print(f, im.size, im.mode)
print("OK")
