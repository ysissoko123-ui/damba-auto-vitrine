"""Logo officiel Damba Auto = le ROND jaune (bordé rouge).
Enlève le fond BLANC (-> transparent) et génère l'icône PWA + favicon."""
import os, base64
from collections import deque
from PIL import Image

SRC = r"C:\Users\damba\AppData\Local\hermes\profiles\yacouba\cache\documents\native-inputs\119509d9144dfc797ce457490af248e099d48911ef3d484d3602cb4bc9db967f\img_7d4db5dc87f0.jpg"

im = Image.open(SRC).convert("RGBA")
W, H = im.size
px = im.load()

def is_white(p):
    r, g, b, a = p
    return r > 238 and g > 238 and b > 238

# Flood-fill depuis les 4 bords : rend transparent uniquement le blanc EXTÉRIEUR
# (préserve un éventuel blanc intérieur au logo).
visited = bytearray(W * H)
q = deque()
for x in range(W):
    for y in (0, H - 1):
        if is_white(px[x, y]) and not visited[y * W + x]:
            visited[y * W + x] = 1; q.append((x, y))
for y in range(H):
    for x in (0, W - 1):
        if is_white(px[x, y]) and not visited[y * W + x]:
            visited[y * W + x] = 1; q.append((x, y))

while q:
    x, y = q.popleft()
    r, g, b, a = px[x, y]
    px[x, y] = (r, g, b, 0)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < W and 0 <= ny < H:
            i = ny * W + nx
            if not visited[i] and is_white(px[nx, ny]):
                visited[i] = 1; q.append((nx, ny))

# Recadrage sur le contenu opaque
bbox = im.getbbox()
im = im.crop(bbox)
cw, ch = im.size
s = max(cw, ch)
sq = Image.new("RGBA", (s, s), (0, 0, 0, 0))
sq.paste(im, ((s - cw) // 2, (s - ch) // 2), im)

os.makedirs("img", exist_ok=True)
os.makedirs("icons", exist_ok=True)
sq.resize((640, 640), Image.LANCZOS).save("img/logo-officiel.png")

def save_icon(size, name):
    sq.resize((size, size), Image.LANCZOS).save(os.path.join("icons", name))

save_icon(512, "icon-512.png")
save_icon(192, "icon-192.png")
save_icon(180, "apple-touch-icon.png")

# Maskable : logo réduit dans la zone sûre, fond transparent (l'OS pose sa forme)
m = 512; inner = int(m * 0.86)
mask = Image.new("RGBA", (m, m), (0, 0, 0, 0))
mask.paste(sq.resize((inner, inner), Image.LANCZOS), ((m - inner) // 2, (m - inner) // 2), sq.resize((inner, inner), Image.LANCZOS))
mask.save("icons/icon-maskable-512.png")

# favicon.svg : embarque un PNG transparent (128) → affiche le vrai logo dans l'onglet
buf = "icons/_favicon_tmp.png"
sq.resize((128, 128), Image.LANCZOS).save(buf)
b64 = base64.b64encode(open(buf, "rb").read()).decode()
open("icons/favicon.svg", "w", encoding="utf-8").write(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">'
    '<image width="64" height="64" href="data:image/png;base64,' + b64 + '"/></svg>'
)
os.remove(buf)
print("OK src=", (W, H), "content=", (cw, ch), "-> img/logo-officiel.png + icônes")
