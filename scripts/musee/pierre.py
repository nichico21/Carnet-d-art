"""Images de pierre de l'abbaye, d'après des photos Poly Haven (CC0) déjà téléchargées en 2k dans DOSSIER.

  python pierre.py DOSSIER        sandstone_blocks_08 → pierre (murs, voûtes, colonnes) ; floor_tiles_04 → dalles

La pierre est enregistrée sans sa couleur moyenne, qui vient de teintes.json : l'éditeur peut donc la repeindre.
"""
import os, sys
import cv2
import numpy as np

D = sys.argv[1]
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'docs', 'musee', 'reference', 'matieres')
lire = lambda n: cv2.imread(os.path.join(D, n + '_2k.jpg'))[..., ::-1].astype('float32') / 255


def ecrire(nom, a, q):
    f = os.path.join(SORTIE, nom)
    cv2.imwrite(f, (np.clip(a, 0, 1)[..., ::-1] * 255 + .5).astype('uint8'), [cv2.IMWRITE_WEBP_QUALITY, q])
    print(nom, os.path.getsize(f) // 1024, 'Ko')


taille = lambda a, n: cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)

a = lire('sandstone_blocks_08_diff')
m = a.mean((0, 1))
gris = a.mean(2, keepdims=True) / a.mean()
ecrire('pierre.webp', taille((a / m * .45 + gris * .55 - 1) * 1.25 + .84, 1536), 80)          # moyenne claire et neutre, contraste un peu relevé
ecrire('pierre_normale.webp', taille(lire('sandstone_blocks_08_nor_gl'), 1024), 84)

a = lire('floor_tiles_04_diff')
g = a.mean(2, keepdims=True)
ecrire('dalles.webp', taille((a * .42 + g * .58) * .80, 1536), 80)
ecrire('dalles_normale.webp', taille(lire('floor_tiles_04_nor_gl'), 1024), 84)
r, z = np.clip(.60 + (g.mean() - taille(g[..., 0], 512)) * .8, 0, 1), np.zeros((512, 512))
ecrire('dalles_rugosite.webp', np.dstack([z, r, z]), 80)
