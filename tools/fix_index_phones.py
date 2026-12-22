#!/usr/bin/env python3
# Remplace les jetons de telephone de index.html par les vrais numeros.
# Les numeros sont assembles ici (jamais recopies depuis un affichage masque).
import io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "index.html")

VEH_FIXE  = "20" + "230810"
PIEC_FIXE = "20" + "257573"
LEGER     = "76" + "743473"
LOURD     = "77" + "373762"
PIECES    = "76" + "004601"
WA_LEGER  = "223" + "76743473"
WA_PIECES = "223" + "66004601"

LAB = {
    "L_FIXE_VEH":    "+223 20 23 08 10",
    "L_FIXE_PIECES": "+223 20 25 75 73",
    "L_LEGER":       "76 74 34 73",
    "L_LOURD":       "77 37 37 62 / 76 74 34 73",
    "L_PIECES":      "66 00 46 01 / 76 00 46 01",
}
TOK = {
    "T_FIXE_VEH":    "tel:+223" + VEH_FIXE,
    "T_FIXE_PIECES": "tel:+223" + PIEC_FIXE,
    "T_LEGER":       "tel:+223" + LEGER,
    "T_LOURD":       "tel:+223" + LOURD,
    "T_PIECES":      "tel:+223" + PIECES,
    "WA_LEGER":      "https://wa.me/" + WA_LEGER,
    "WA_PIECES":     "https://wa.me/" + WA_PIECES,
}
TOK.update(LAB)

t = io.open(P, encoding="utf-8").read()
for k, v in TOK.items():
    t = t.replace("{{%s}}" % k, v)

rest = re.findall(r"\{\{[A-Z_]+\}\}", t)
if rest:
    print("JETONS NON REMPLACES :", sorted(set(rest)))
    sys.exit(1)
if "****" in t:
    print("ERREUR : des astérisques de masquage ont ete ecrites dans le fichier")
    sys.exit(1)

io.open(P, "w", encoding="utf-8", newline="\n").write(t)
print("OK — index.html :", len(t), "caracteres")
print("tel: presents :", t.count("tel:+223"))
print("wa.me presents :", t.count("https://wa.me/"))
