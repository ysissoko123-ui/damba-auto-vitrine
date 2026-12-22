#!/usr/bin/env python3
"""Genere `activation-bannieres.sql` (a la racine, donc DEPLOYE) a partir de
`supabase/bannieres.sql` (non deploye).

Pourquoi : le back-office propose un bouton « Copier le script » qui va
chercher ce fichier. Une seule source de verite -> relancer ce script apres
toute modification de supabase/bannieres.sql.

Usage :  python tools/make_activation_sql.py
"""
import io, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "supabase", "bannieres.sql")
DST = os.path.join(ROOT, "activation-bannieres.sql")

if not os.path.exists(SRC):
    print("Fichier introuvable :", SRC)
    sys.exit(1)

sql = io.open(SRC, encoding="utf-8").read()
io.open(DST, "w", encoding="utf-8", newline="\n").write(sql)
print("OK — activation-bannieres.sql ecrit :", len(sql), "caracteres")
