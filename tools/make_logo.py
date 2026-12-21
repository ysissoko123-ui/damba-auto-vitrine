"""Génère le logo officiel Damba Auto (emblème carré jaune + voiture)
à partir de l'image fournie, + les icônes PWA. PIL requis."""
import os, sys
from PIL import Image

SRC = r"C:\Users\damba\AppData\Local\hermes\profiles\yacouba\cache\documents\native-inputs\dee05f07d6b02d56f5d1984979e20e84bd272f3518694769f785f67ca35743df\img_182331a7cf7f.jpg"
DARK = (10, 11, 14)

im = Image.open(SRC).convert("RGB")
W, H = im.size
px = im.load()

minx, miny, maxx, maxy = W, H, 0, 0
found = False
for y in range(H):
    for x in range(W):
        r, g, b = px[x, y]
        if r > 185 and g > 150 and b < 105 and (r - b) > 90:
            found = True
            if x < minx: minx = x
            if y < miny: miny = y
            if x > maxx: maxx = x
            if y > maxy: maxy = y
if not found:
    print("ERREUR: carré jaune introuvable"); sys.exit(1)

w = maxx - minx; h = maxy - miny
pad = int(max(w, h) * 0.03)
minx = max(0, minx - pad); miny = max(0, miny - pad)
maxx = min(W - 1, maxx + pad); maxy = min(H - 1, maxy + pad)
crop = im.crop((minx, miny, maxx + 1, maxy + 1))

cw, ch = crop.size
s = max(cw, ch)
sq = Image.new("RGB", (s, s), DARK)
sq.paste(crop, ((s - cw) // 2, (s - ch) // 2))

emblem = sq.resize((512, 512), Image.LANCZOS)
emblem.save(os.path.join("img", "logo-emblem.png"))
sq.resize((640, 640), Image.LANCZOS).save(os.path.join("img", "logo-officiel.png"))

def save_icon(size, name):
    emblem.resize((size, size), Image.LANCZOS).save(os.path.join("icons", name))

save_icon(512, "icon-512.png")
save_icon(192, "icon-192.png")
save_icon(180, "apple-touch-icon.png")

m = 512
inner = int(m * 0.78)
mask = Image.new("RGB", (m, m), DARK)
mask.paste(emblem.resize((inner, inner), Image.LANCZOS),
           ((m - inner) // 2, (m - inner) // 2))
mask.save(os.path.join("icons", "icon-maskable-512.png"))

print("OK bbox=", (minx, miny, maxx, maxy), "crop=", crop.size)
