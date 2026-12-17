# -*- coding: utf-8 -*-
from PIL import Image, ImageDraw, ImageFont
import os

W, H = 1512, 256
NOIR=(10,11,14); NOIR2=(16,18,24); NOIR3=(22,26,34)
BLANC=(245,243,238); GRIS=(168,174,185); ROUGE=(216,30,39); OR=(232,170,22)

img=Image.new("RGB",(W,H),NOIR2)
d=ImageDraw.Draw(img)
for y in range(H):
    t=y/(H-1)
    r=int(NOIR3[0]*(1-t)+NOIR[0]*t); g=int(NOIR3[1]*(1-t)+NOIR[1]*t); b=int(NOIR3[2]*(1-t)+NOIR[2]*t)
    d.line([(0,y),(W,y)],fill=(r,g,b))
overlay=Image.new("RGBA",(W,H),(0,0,0,0)); od=ImageDraw.Draw(overlay)
od.polygon([(W-520,0),(W-300,0),(W-560,H),(W-780,H)],fill=(216,30,39,26))
img=Image.alpha_composite(img.convert("RGBA"),overlay).convert("RGB")
d=ImageDraw.Draw(img)
d.rectangle([0,0,10,H],fill=ROUGE)
d.rectangle([10,0,16,H],fill=OR)
d.rectangle([0,H-4,W,H-1],fill=OR)

def font(names,size):
    for n in names:
        p=os.path.join("C:/Windows/Fonts",n)
        if os.path.exists(p):
            try: return ImageFont.truetype(p,size)
            except: pass
    return ImageFont.load_default()

f_big=font(["segoeuib.ttf","arialbd.ttf"],52)
f_sarl=font(["segoeuib.ttf","arialbd.ttf"],34)
f_slogan=font(["segoeuib.ttf","arialbd.ttf"],31)
f_sl=font(["segoeui.ttf","arial.ttf"],20)
f_sm=font(["segoeuisb.ttf","segoeui.ttf","arial.ttf"],18)

x=70
d.text((x,26),"DAMBA AUTO",font=f_big,fill=BLANC)
wd=d.textlength("DAMBA AUTO",font=f_big)
d.text((x+wd+14,44),"SARL",font=f_sarl,fill=OR)
# slogan officiel
d.text((x,94),"Votre partenaire automobile au Mali",font=f_slogan,fill=(246,199,64))
# services
d.text((x,150),"Vente de véhicules  ·  Pièces automobiles  ·  Location longue durée  ·  Gestion de parc",font=f_sl,fill=(205,208,216))
# location + site
d.text((x,196),"Bamako, Mali   ·   dambaauto.com",font=f_sm,fill=GRIS)

logo_p="img/logo-damba-auto.png"
if os.path.exists(logo_p):
    try:
        lg=Image.open(logo_p).convert("RGBA")
        side=150
        lg.thumbnail((side,side))
        lx=W-64-lg.width; ly=(H-lg.height)//2
        img.paste(lg,(lx,ly),lg)
    except Exception as e:
        print("logo err",e)
else:
    print("logo missing",os.path.abspath(logo_p))

out="img/banniere-linkedin.png"
img.save(out,quality=95)
print("SAVED",os.path.abspath(out),img.size)
