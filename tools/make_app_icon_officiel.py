"""Icône d'application OFFICIELLE Damba Auto (carré arrondi jaune + voiture
filaire + "DAMBA AUTO SARL"), fournie par Yacouba.
Fond noir -> transparent (flood-fill depuis les bords), puis génère TOUT le jeu
d'icônes : favicon (svg/16/32), PWA any + maskable, Apple touch, admin.
PIL requis. À lancer depuis la racine du dépôt damba-auto-vitrine.
"""
import os, base64
from collections import deque
from PIL import Image

SRC = r"C:\Users\damba\AppData\Local\hermes\profiles\yacouba\cache\documents\native-inputs\fc805150524533841153a55db4c5efbce706369c3d39dd31e725f598fbf05097\img_057df3d94f52.jpg"

im = Image.open(SRC).convert("RGBA")
W, H = im.size
px = im.load()

def is_black(p, thr=60):
    r, g, b, a = p
    return max(r, g, b) < thr          # noir / gris très sombre (fond + ombre)

# Flood-fill le fond noir/gris depuis les 4 bords -> transparent,
# en préservant tout détail sombre INTÉRIEUR au logo.
vis = bytearray(W * H); q = deque()
for x in range(W):
    for y in (0, H - 1):
        if is_black(px[x, y]) and not vis[y * W + x]:
            vis[y * W + x] = 1; q.append((x, y))
for y in range(H):
    for x in (0, W - 1):
        if is_black(px[x, y]) and not vis[y * W + x]:
            vis[y * W + x] = 1; q.append((x, y))
while q:
    x, y = q.popleft(); r, g, b, a = px[x, y]; px[x, y] = (r, g, b, 0)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < W and 0 <= ny < H:
            i = ny * W + nx
            if not vis[i] and is_black(px[nx, ny]):
                vis[i] = 1; q.append((nx, ny))

# Recadrage sur l'opaque, puis carré transparent centré
bbox = im.getbbox()
im = im.crop(bbox)
cw, ch = im.size
s = max(cw, ch)
sq = Image.new("RGBA", (s, s), (0, 0, 0, 0)); sq.paste(im, ((s - cw) // 2, (s - ch) // 2), im)

os.makedirs("img", exist_ok=True); os.makedirs("icons", exist_ok=True)
sq.resize((640, 640), Image.LANCZOS).save("img/logo-carre-officiel.png")   # asset carré transparent

def save_icon(size, name):
    sq.resize((size, size), Image.LANCZOS).save(os.path.join("icons", name))

def fullbleed_black(size, frac, name):
    """Carré NOIR plein (fidèle à l'image fournie) avec la tuile centrée : pour iOS/admin."""
    c = Image.new("RGBA", (size, size), (0, 0, 0, 255))
    inner = int(size * frac)
    c.alpha_composite(sq.resize((inner, inner), Image.LANCZOS), ((size - inner) // 2, (size - inner) // 2))
    c.convert("RGB").save(os.path.join("icons", name))

def transparent(size, frac, name):
    if frac >= 1.0:
        sq.resize((size, size), Image.LANCZOS).save(os.path.join("icons", name))
    else:
        c = Image.new("RGBA", (size, size), (0, 0, 0, 0)); inner = int(size * frac)
        c.alpha_composite(sq.resize((inner, inner), Image.LANCZOS), ((size - inner) // 2, (size - inner) // 2))
        c.save(os.path.join("icons", name))

# --- Favicons (onglets) ---
save_icon(16, "favicon-16.png")
save_icon(32, "favicon-32.png")

# --- PWA (purpose any) ---
save_icon(192, "icon-192.png")
save_icon(512, "icon-512.png")
save_icon(192, "app-icon-192.png")
save_icon(512, "app-icon-512.png")
save_icon(192, "app-icon-192-v2.png")
save_icon(512, "app-icon-512-v2.png")

# --- Maskable (zone sûre) ---
transparent(512, 0.80, "icon-maskable-512.png")
transparent(512, 0.80, "app-icon-maskable-512.png")
transparent(512, 0.80, "app-icon-maskable-512-v2.png")

# --- Apple touch (iOS) : carré noir plein (iOS composite sur noir de toute façon) ---
fullbleed_black(180, 0.82, "apple-touch-icon.png")
fullbleed_black(180, 0.82, "apple-touch-icon-180.png")
fullbleed_black(180, 0.82, "apple-touch-icon-180-v2.png")

# --- favicon.svg : embarque un PNG transparent (128) ---
tmp = "icons/_fav.png"; sq.resize((128, 128), Image.LANCZOS).save(tmp)
b64 = base64.b64encode(open(tmp, "rb").read()).decode(); os.remove(tmp)
open("icons/favicon.svg", "w", encoding="utf-8").write(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">'
    '<image width="64" height="64" href="data:image/png;base64,' + b64 + '"/></svg>')

print("OK src=", (W, H), "content=", (cw, ch))
for f in sorted(os.listdir("icons")):
    if f.endswith(".png"):
        i = Image.open("icons/" + f); print(f, i.size, i.mode)
