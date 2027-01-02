"""Fabrique les images du musée : parquet, dorures des cadres, lumière de la salle.

  python matieres.py parquet|beton|cadres         écrit dans docs/musee/reference/matieres
  python matieres.py cuir|platre|chene DOSSIER    réduit les images Poly Haven (CC0) déjà téléchargées dans DOSSIER
  python matieres.py sculptures             réduit les images des sculptures de docs/musee/assets
  python matieres.py lumiere LUMIERE.npy SALLE  code la lumière calculée par salle.py puis nettoyée par debruiter.py
"""
import json, os, sys
import cv2
import numpy as np

REF = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'docs', 'musee', 'reference')
SORTIE = os.path.join(REF, 'matieres')
PLAFOND_LUM = 4.0      # lumière maximale codée dans lumiere.webp (à garder égal à js/matieres.js)


def ecrire(nom, a, q=86):
    a = np.clip(a, 0, 1)
    if a.ndim == 3:
        a = a[..., ::-1]
    f = os.path.join(SORTIE, nom)
    cv2.imwrite(f, (a * 255 + .5).astype('uint8'), [cv2.IMWRITE_WEBP_QUALITY, q])
    print(nom, os.path.getsize(f) // 1024, 'Ko')


def bruit(rng, n, sx, sy):
    """Bruit lissé, raccordable, d'écart-type 1."""
    f = np.fft.fft2(rng.normal(size=(n, n)))
    ky, kx = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n), indexing='ij')
    a = np.fft.ifft2(f * np.exp(-2 * np.pi ** 2 * ((kx * sx) ** 2 + (ky * sy) ** 2))).real
    return ((a - a.mean()) / a.std()).astype('float32')


def normales(h, m_par_px, force=1.0):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * m_par_px) * force
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * m_par_px) * force
    n = np.dstack([-gx, gy, np.ones_like(h)])
    return n


def code(n):
    return n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5


def parquet(N=2048, cote=2.4, cols=4, rangs=19):
    """Point de Hongrie : lames coupées à 45°, motif raccordable de 2,40 m."""
    rng = np.random.default_rng(11)
    y, x = np.mgrid[0:N, 0:N].astype('float32') / N
    c = x * cols
    k = np.floor(c).astype(int)
    f = c - k
    s = np.where(k % 2 == 0, f, 1 - f)
    larg = cote / cols
    v = y * rangs + s * larg / (cote / rangs)
    g = v - np.floor(v)
    j = np.floor(v).astype(int) % rangs
    al = lambda a, b: rng.uniform(a, b, (cols, rangs)).astype('float32')[k, j]
    long_ = s * larg * 2 ** .5                       # mètres le long de la lame
    trav = g * (cote / rangs) / 2 ** .5              # mètres en travers
    G = bruit(rng, 1024, 90, 1.1)
    V = bruit(rng, 1024, 150, 9)
    ou = lambda T, ex, ey: cv2.remap(T, ((long_ * ex + al(0, 1024)) % 1023).astype('float32'), ((trav * ey + al(0, 1024)) % 1023).astype('float32'), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    fil = ou(G, 900, 2600)
    veine = ou(V, 700, 1500)
    ton = al(.89, 1.09)
    teinte = al(-.6, .6)
    base = np.array([.505, .388, .282], 'float32')    # chêne, valeurs sRGB
    chaud = np.array([.022, .0, -.016], 'float32')
    a = (base + chaud * teinte[..., None]) * (ton * (1 + .040 * fil + .05 * veine))[..., None]
    # distance au joint, en mètres
    dj = np.minimum(np.minimum(g, 1 - g) * (cote / rangs) / 2 ** .5, np.minimum(f, 1 - f) * larg)
    joint = np.clip(1 - dj / .0011, 0, 1)
    usure = np.clip(1 - dj / .006, 0, 1)
    a *= (1 - .62 * joint - .07 * usure)[..., None]
    macro = bruit(rng, N, 190, 190)
    a *= (1 + .025 * macro)[..., None]
    h = -.0006 * np.clip(1 - dj / .0022, 0, 1) ** 2 + 6e-6 * fil
    n = normales(h, cote / N, .9)
    n[..., 0] += al(-.012, .012) + .004 * bruit(rng, N, 60, 60)
    n[..., 1] += al(-.012, .012) + .004 * bruit(rng, N, 60, 60)
    r = .40 + al(-.05, .05) + .025 * fil + .03 * macro + .35 * joint
    ecrire('parquet.webp', a, 82)
    ecrire('parquet_normale.webp', cv2.resize(code(n).astype('float32'), (1024, 1024), interpolation=cv2.INTER_AREA), 84)
    ecrire('parquet_rugosite.webp', cv2.resize(np.dstack([r * 0, r, r * 0]).astype('float32'), (1024, 1024), interpolation=cv2.INTER_AREA), 80)


def beton(N=1024, cote=4.8):
    """Béton poli clair, raccordable, avec un joint de dilatation au bord de chaque dalle de 4,80 m."""
    rng = np.random.default_rng(23)
    nuage = .5 * bruit(rng, N, 130, 130) + .35 * bruit(rng, N, 45, 55) + .2 * bruit(rng, N, 14, 14)
    grain = bruit(rng, N, 1.2, 1.2)
    taches = np.clip(bruit(rng, N, 26, 34) - 1.5, 0, 1.5)
    y, x = np.mgrid[0:N, 0:N].astype('float32') * cote / N
    d = np.minimum(np.minimum(x, cote - x), np.minimum(y, cote - y))
    joint = np.clip(1.4 - d / .0045, 0, 1)
    ton = .655 + .020 * nuage + .006 * grain - .022 * taches
    a = ton[..., None] * np.array([1, .99, .965], 'float32') * (1 - .42 * joint)[..., None]
    h = -.0012 * joint + 1.1e-4 * bruit(rng, N, 40, 40) + 1e-5 * grain
    r_ = .36 + .045 * nuage + .05 * taches + .012 * grain + .4 * joint
    ecrire('beton.webp', a, 84)
    ecrire('beton_normale.webp', code(normales(h, cote / N)), 84)
    ecrire('beton_rugosite.webp', np.dstack([r_ * 0, r_, r_ * 0]), 80)


def cadres(U=1024, V=256, longueur=.25):
    """Une bande par famille de cadre : u = le long de la baguette, v = le long du profil (voir cadres.json)."""
    rng = np.random.default_rng(5)
    for nom, d in json.load(open(os.path.join(REF, 'cadres.json'))).items():
        if 'couleur' in d:                           # cadre uni : pas d'image
            continue
        arc = sum(np.hypot(*(np.subtract(b, a))) for a, b in zip(d['section'], d['section'][1:]))
        v, u = np.mgrid[0:V, 0:U].astype('float32')
        v, u = (v + .5) / V, u / U * longueur
        h = np.zeros((V, U), 'float32')
        for m in d['motifs']:
            a, b = m['v']
            t = (v - (a + b) / 2) / ((b - a) / 2)    # -1..1 en travers du motif
            n = round(longueur / m['pas'])
            pas = longueur / n
            p = (u % pas) / pas * 2 - 1
            if m['type'] == 'perles':
                q = np.sqrt(np.clip(1 - (p / .92) ** 2 - t ** 2, 0, 1))
                h += np.where(abs(t) < 1, q * .0032 - .0012, 0)
            else:                                     # rais de cœur : feuilles et dards
                bord = np.sqrt(np.clip(1 - ((t + 1) / 2) ** 2, 0, 1)) * .9
                feuille = np.clip(1 - (p / np.maximum(bord, .05)) ** 2, 0, 1)
                nerv = np.exp(-(p / .09) ** 2) * .5
                stri = .18 * np.cos((abs(p) * 3.2 + t * 1.6) * np.pi) ** 2
                q = np.sqrt(feuille) * (1 - nerv - stri)
                h += np.where(abs(t) < 1, q * .0036 * np.sqrt(np.clip(1 - t ** 4, 0, 1)), 0)
        g = lambda sx, sy: np.tile(bruit(rng, 1024, sx, sy)[:V], (1, 1))
        fin, large = g(3, 2), g(60, 20)
        h += 2.5e-5 * fin + 5e-5 * g(14, 4)
        creux = np.clip(cv2.GaussianBlur(h, (0, 0), 7, borderType=cv2.BORDER_WRAP if False else cv2.BORDER_REFLECT) - h, 0, None) / .0011
        creux = np.clip(creux, 0, 1)
        or_ = np.array([.80, .655, .42], 'float32')
        sombre = np.array([.36, .22, .11], 'float32')
        bol = np.array([.56, .24, .14], 'float32')   # bol rouge qui affleure aux usures
        us = np.clip((large + .5 * fin - 1.5) * .5, 0, .38)[..., None]
        a = or_ * (1 + .05 * large + .03 * fin)[..., None]
        a = a * (1 - us) + bol * us
        a = a * (1 - .8 * creux[..., None]) + sombre * .8 * creux[..., None]
        r = .36 + .06 * large + .04 * fin + .35 * creux
        m = 1 - .55 * creux - us[..., 0] * .9
        if 'bandeNoire' in d:
            b0, b1 = d['bandeNoire']
            w = np.clip(np.minimum(v - b0, b1 - v) / .012, 0, 1)[..., None]
            noir = np.array([.075, .062, .055], 'float32') * (1 + .25 * large + .15 * fin)[..., None]
            a, r, m = a * (1 - w) + noir * w, r * (1 - w[..., 0]) + .42 * w[..., 0], m * (1 - w[..., 0])
        mx, my = longueur / U, arc / V
        gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mx)
        gy = np.gradient(h, axis=0) / my
        ecrire(f'cadre_{nom}.webp', a, 84)
        ecrire(f'cadre_{nom}_normale.webp', code(np.dstack([-gx, -gy, np.ones_like(h)])), 86)
        ecrire(f'cadre_{nom}_orm.webp', np.dstack([1 - .7 * creux, r, m]), 80)


def polyhaven(quoi, dossier):
    src = {'cuir': 'brown_leather', 'platre': 'painted_plaster_wall', 'chene': 'oak_veneer_01'}[quoi]
    for k, nom in (('nor_gl', 'normale'), ('rough', 'rugosite'), ('diff', '')):
        if (quoi == 'platre' and k == 'rough') or (quoi != 'chene' and k == 'diff'):
            continue
        a = cv2.imread(os.path.join(dossier, f'{src}_{k}_1k.jpg'))[..., ::-1] / 255.
        ecrire(f'{quoi}_{nom}.webp' if nom else f'{quoi}.webp', cv2.resize(a, (512, 512), interpolation=cv2.INTER_AREA), 84)


def sculptures():
    for nom in ('marble_bust_01', 'horse_statue_01'):
        for k, s, q in (('diff', '', 82), ('nor_gl', '_normale', 84)):
            ecrire(f'{nom}{s}.webp', cv2.imread(os.path.join(REF, '..', 'assets', nom, 'textures', f'{nom}_{k}_1k.jpg'))[..., ::-1] / 255., q)


def lumiere(f, salle):
    a = np.load(f).astype('float32')
    a = np.nan_to_num(a)
    s = np.sqrt(np.clip(a / PLAFOND_LUM, 0, 1))
    ecrire(f'../salles/{salle}/lumiere.webp', s, 101)        # sans perte : la compression laisserait des pavés sur les murs
    print('moyenne', a[a > 0].mean(), 'écrêté', (a > PLAFOND_LUM).mean())


def ombre(f, meuble):
    """Ombre d'un meuble : part de lumière qui reste au sol autour de lui, multipliée au sol par la page."""
    avec, sans = np.load(f).astype('float32')
    r = cv2.GaussianBlur(avec, (0, 0), 2.2) / np.maximum(cv2.GaussianBlur(sans, (0, 0), 2.2), 1e-4)
    n = len(r)
    d = np.abs(np.linspace(-1, 1, n))
    bord = np.clip((1 - np.maximum(d[None], d[:, None])) / .18, 0, 1)      # fondu vers « pas d'ombre » au bord du carré
    r = np.clip(1 + (np.clip(r, 0, 1) - 1) * bord * bord * (3 - 2 * bord), 0, 1) ** (1 / 2.2)
    ecrire(f'../pieces/{meuble}/ombre.webp', np.repeat(r[..., None], 3, 2), 90)


if sys.argv[1] in ('cuir', 'platre', 'chene'):
    polyhaven(sys.argv[1], sys.argv[2])
else:
    {'parquet': parquet, 'beton': beton, 'sculptures': sculptures, 'cadres': cadres, 'lumiere': lumiere, 'ombre': ombre}[sys.argv[1]](*sys.argv[2:])
