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


def vitrail(L=512, H=1152, larg=.61, haut=1.75):
    """Vitrail cistercien : losanges de verre pâle sertis de plomb, sans couleur vive. L'image couvre une baie entière."""
    rng = np.random.default_rng(7)
    y, x = np.mgrid[0:H, 0:L].astype('float32')
    x, y = (x + .5) / L * larg - larg / 2, (y + .5) / H * haut
    a, b = x / .122 + y / .176, x / .122 - y / .176                # losanges de 12 × 18 cm
    i, j = np.floor(a).astype(int) % 64, np.floor(b).astype(int) % 64
    fa, fb = a - np.floor(a), b - np.floor(b)
    bord = np.minimum(np.minimum(fa, 1 - fa), np.minimum(fb, 1 - fb)) * .10          # mètres jusqu'au plomb
    cadre = np.minimum(larg / 2 - np.abs(x), np.minimum(y, haut - y))
    lisse = lambda s: cv2.GaussianBlur(rng.normal(size=(H, L)).astype('float32'), (0, 0), s) * s * 3.2
    teintes = np.array([[.93, .97, .96], [.90, .96, .93], [.97, .97, .90], [.88, .94, .97], [.98, .95, .86], [.92, .95, .90]], 'float32')
    k = rng.integers(0, 6, (64, 64))[i, j]
    ton = rng.uniform(.80, 1.0, (64, 64)).astype('float32')[i, j]
    verre = teintes[k] * ton[..., None]
    onde = .035 * lisse(9) + .02 * lisse(2.5)                      # verre soufflé : ondulations
    dehors = np.interp(y / haut, [0, .45, .8, 1], [1.0, .98, .84, .74])[..., None] * np.stack([np.interp(y / haut, [0, .7, 1], v) for v in ([.95, 1, .88], [.985, 1, .95], [1, .98, .84])], -1)
    verre = verre * dehors * (1 + onde)[..., None]
    verre *= (1 - .30 * np.exp(-bord / .006))[..., None]           # crasse et épaisseur près des plombs
    plomb = np.clip((.0050 - np.minimum(bord, cadre + .002)) / .0012, 0, 1)[..., None]
    relief = .20 + .10 * np.clip(1 - np.minimum(bord, cadre + .002) / .002, 0, 1)[..., None]
    ecrire('vitrail.webp', verre * (1 - plomb) + np.array([.92, .96, 1.0]) * relief * plomb, 86)


vitrail()
