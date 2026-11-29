#!/usr/bin/env python3
"""Genere les illustrations vehicules (SVG) au style "studio sombre" premium.

Palette Damba Auto : noir profond, argent metallique, rouge et or.
Aucune ressource externe, aucun telechargement : tout est dessine en SVG.
Lancer :  python make_images.py
"""
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "img")
os.makedirs(OUT, exist_ok=True)

# Corps du vehicule (vue de profil) - chemin principal et vitrage (d'apres les
# silhouettes deja utilisees, repositionnees sur un fond sombre).
SHAPES = {
    "berline": {
        "body": "M112 302 L106 278 C106 262 116 254 134 252 L200 246 C220 214 244 198 272 196 L354 196 C382 198 404 214 422 246 L520 252 C536 254 542 264 542 280 L542 302 Z",
        "glass": "M256 240 C272 218 292 206 314 204 L352 204 C374 206 392 218 406 240 Z",
        "wheelx": [(206, 302), (470, 302)],
    },
    "suv": {
        "body": "M118 302 L112 270 C112 252 124 243 146 241 L200 236 C220 200 246 180 278 176 L372 176 C404 180 428 200 448 236 L516 244 C534 248 544 258 544 276 L544 302 Z",
        "glass": "M244 232 C262 206 284 190 308 186 L362 186 C386 190 404 206 420 232 Z",
        "wheelx": [(206, 302), (470, 302)],
    },
    "pickup": {
        "body": "M112 302 L106 272 C106 254 118 245 140 243 L196 238 C216 202 244 188 276 186 L344 186 C360 188 370 196 376 210 L380 228 L520 228 C536 230 542 240 542 258 L542 302 Z",
        "glass": "M240 234 C258 208 280 196 302 194 L340 194 C352 196 360 204 364 218 Z",
        "wheelx": [(206, 302), (470, 302)],
    },
    "utilitaire": {
        "body": "M112 302 L106 264 C106 240 118 226 144 224 L196 220 C216 184 246 168 288 164 L452 164 C482 164 502 174 516 196 L540 244 C550 250 554 260 554 274 L554 302 Z",
        "glass": "M222 214 C238 188 260 176 288 172 L338 172 L338 214 Z M358 172 L444 172 L444 214 L358 214 Z",
        "wheelx": [(206, 302), (470, 302)],
    },
    "camion": {
        "body": "M100 302 L94 264 C94 246 106 238 128 236 L172 232 C190 190 214 166 248 162 L278 162 C300 164 312 178 318 198 L322 212 L336 146 L546 146 C552 146 554 152 554 158 L554 302 Z",
        "glass": "M206 224 C220 196 238 184 258 182 L280 182 C296 184 304 194 308 208 Z",
        "wheelx": [(206, 302), (470, 302), (300, 302)],
    },
    "engin": {
        "body": "M184 286 L184 240 C184 220 202 206 230 206 L340 206 C362 206 376 218 378 240 L378 286 Z",
        "glass": "M208 240 L208 220 C208 214 214 210 222 210 L344 210 L344 240 Z M512 236 L542 264 L542 288 L502 288 Z",
        "wheelx": [(220, 286), (342, 286)],
    },
}

TPL = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420" preserveAspectRatio="xMidYMid meet" role="img" aria-label="{label}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
    <stop offset="0" stop-color="#171a20"/><stop offset="0.6" stop-color="#0e1013"/><stop offset="1" stop-color="#08090b"/>
  </linearGradient>
  <radialGradient id="spot" cx="0.5" cy="0.30" r="0.62">
    <stop offset="0" stop-color="#3a4150" stop-opacity="0.85"/><stop offset="1" stop-color="#0e1013" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#eef2f7"/><stop offset="0.55" stop-color="#c3ccd8"/><stop offset="1" stop-color="#8d97a6"/>
  </linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2b333f"/><stop offset="1" stop-color="#141821"/>
  </linearGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#12141a"/><stop offset="1" stop-color="#0a0b0e"/>
  </linearGradient>
  <radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#000000" stop-opacity="0.55"/><stop offset="1" stop-color="#000000" stop-opacity="0"/>
  </radialGradient>
</defs>
<rect width="640" height="420" fill="url(#bg)"/>
<rect width="640" height="420" fill="url(#spot)"/>
<rect y="330" width="640" height="90" fill="url(#floor)"/>
<rect y="328" width="640" height="2" fill="#e8aa16" opacity="0.35"/>
<ellipse cx="320" cy="316" rx="250" ry="20" fill="url(#shadow)"/>
<g transform="translate(20 8) scale(0.94)">
  <path d="{body}" fill="url(#body)"/>
  <path d="{glass}" fill="url(#glass)"/>
  {wheels}
  <rect x="112" y="284" width="150" height="12" rx="6" fill="#e8aa16" opacity="0.9"/>
  <rect x="500" y="280" width="46" height="12" rx="6" fill="#d81e27" opacity="0.9"/>
</g>
</svg>
"""

WHEEL = ('<circle cx="{x}" cy="{y}" r="50" fill="#0c0e12"/>'
         '<circle cx="{x}" cy="{y}" r="47" fill="#1b1f27"/>'
         '<circle cx="{x}" cy="{y}" r="22" fill="#c9d2de"/>'
         '<circle cx="{x}" cy="{y}" r="9" fill="#0c0e12"/>')

labels = {
    "berline": "Berline", "suv": "SUV", "pickup": "Pick-up",
    "utilitaire": "Utilitaire", "camion": "Camion", "engin": "Engin",
}

count = 0
for key, s in SHAPES.items():
    wheels = "".join(WHEEL.format(x=x, y=y) for x, y in s["wheelx"])
    svg = TPL.format(label=labels[key], body=s["body"], glass=s["glass"], wheels=wheels)
    with open(os.path.join(OUT, key + ".svg"), "w", encoding="utf-8") as f:
        f.write(svg)
    count += 1

print(f"{count} illustrations generees dans {OUT}")
