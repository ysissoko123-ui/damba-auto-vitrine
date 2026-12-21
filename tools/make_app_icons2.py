"""Logo Damba Auto SANS fond noir -> transparent, + icônes PWA v2.
Source = l'image fournie (rond jaune/rouge sur fond noir)."""
import os
from collections import deque
from PIL import Image

SRC = r"C:\Users\damba\AppData\Local\hermes\profiles\yacouba\cache\documents\native-inputs\da99b3b464b006afda321c6286bb1a248b600212814b4086ab3d93aa5264aed5\img_25c2ea421b3e.jpg"

im = Image.open(SRC).convert("RGBA")
W, H = im.size
px = im.load()

def is_black(p):
    r, g, b, a = p
    return max(r, g, b) < 50          # noir (fond)

# flood-fill le noir depuis les bords (préserve tout noir intérieur au logo)
vis = bytearray(W * H); q = deque()
for x in range(W):
    for y in (0, H - 1):
        if is_black(px[x, y]) and not vis[y*W+x]: vis[y*W+x]=1; q.append((x,y))
for y in range(H):
    for x in (0, W - 1):
        if is_black(px[x, y]) and not vis[y*W+x]: vis[y*W+x]=1; q.append((x,y))
while q:
    x, y = q.popleft(); r,g,b,a = px[x,y]; px[x,y]=(r,g,b,0)
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
        nx,ny = x+dx, y+dy
        if 0<=nx<W and 0<=ny<H:
            i=ny*W+nx
            if not vis[i] and is_black(px[nx,ny]): vis[i]=1; q.append((nx,ny))

# recadrage sur l'opaque (via alpha)
bbox = im.getbbox()
im = im.crop(bbox)
# carré transparent centré
cw, ch = im.size; s = max(cw, ch)
sq = Image.new("RGBA", (s, s), (0,0,0,0)); sq.paste(im, ((s-cw)//2,(s-ch)//2), im)

os.makedirs("img", exist_ok=True); os.makedirs("icons", exist_ok=True)
sq.resize((640,640), Image.LANCZOS).save("img/logo-app-transparent.png")

def transparent(size, frac=1.0, name=None):
    if frac >= 1.0:
        sq.resize((size,size), Image.LANCZOS).save("icons/"+name)
    else:
        c=Image.new("RGBA",(size,size),(0,0,0,0)); inner=int(size*frac)
        lg=sq.resize((inner,inner),Image.LANCZOS); c.alpha_composite(lg,((size-inner)//2,(size-inner)//2))
        c.save("icons/"+name)

def white_bg(size, frac, name):
    c=Image.new("RGBA",(size,size),(255,255,255,255)); inner=int(size*frac)
    lg=sq.resize((inner,inner),Image.LANCZOS); c.alpha_composite(lg,((size-inner)//2,(size-inner)//2))
    c.convert("RGB").save("icons/"+name)

transparent(192, 1.0, "app-icon-192-v2.png")
transparent(512, 1.0, "app-icon-512-v2.png")
transparent(512, 0.88, "app-icon-maskable-512-v2.png")   # transparent, zone sûre
white_bg(180, 0.86, "apple-touch-icon-180-v2.png")       # iOS : fond clair (pas de noir)

for f in ["app-icon-192-v2","app-icon-512-v2","app-icon-maskable-512-v2","apple-touch-icon-180-v2"]:
    im2 = Image.open("icons/"+f+".png"); print(f, im2.size, im2.mode, "coin=", im2.convert("RGBA").getpixel((1,1)))
print("OK")
