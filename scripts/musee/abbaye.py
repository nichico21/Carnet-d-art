"""Salle des moines : deux nefs voûtées d'ogives, colonnes au centre, fenêtres en lancette au-dessus des œuvres.

  python abbaye.py vue SORTIE PIERRES [échantillons] [n° de vue] [ŒUVRES]     aperçu : images fixes avec les vraies pierres
  python abbaye.py cuire SORTIE [taille=2048] [échantillons=128]            salle.glb, lumiere.npy, salle.json (voir abbaye.sh)
  python abbaye.py details SORTIE [taille] [échantillons]                   refait tout sauf la lumière des murs et du sol
  python abbaye.py compter                                                  nombre de triangles

PIERRES : dossier des images Poly Haven (CC0) sandstone_blocks_08 et floor_tiles_04. Repère Blender, comme modules.py.
"""
import json, math, os, sys, time
import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
import modules as M

A = 2.25                          # demi-travée (travées carrées de 4,50 m)
NX, NY = 4, 2
ASSISE = 3.0                      # côté de l'image de pierre, en mètres ; voûtes et pierres taillées ont des assises plus petites
LONG, LARG = 2 * A * NX, 2 * A * NY
ZS = 3.05                         # naissance des voûtes, dessus des chapiteaux et des consoles
MONTEE = 2.75                     # de la naissance à la clé
EXC = (MONTEE ** 2 - A ** 2) / (2 * A)          # brisure de l'arc
FEN = dict(demi=.52, appui=3.42, naissance=4.40, fond=.62, jour=.34)    # lancette : ébrasement large, jour étroit
JOUR = float(os.environ.get('JOUR', 1))            # force de la lumière du jour (la page expose moins que l'aperçu)
PORTE = dict(demi=.62, naissance=1.75)
MUR, SOL = M.matiere('mur_pierre', (.66, .59, .48), .9), M.matiere('sol', (.5, .44, .36), .6)
VOUTE, TAILLE = M.matiere('voute', (.72, .66, .56), .9), M.matiere('taille', (.66, .6, .5), .85)


def arc(t):
    """Hauteur de l'arc brisé au-dessus de la naissance, à la distance t de l'axe."""
    return math.sqrt(max(0, (A + EXC) ** 2 - (abs(t) + EXC) ** 2))


PAS = [A * (.65 * math.sin(q) + .35 * q / (math.pi / 2)) for q in np.linspace(-math.pi / 2, math.pi / 2, 33)]      # resserrés aux naissances, où la courbe est raide


def lancette(demi, bas, naissance, n=8):
    """Contour d'une baie en arc brisé, du pied gauche au pied droit : (x, z)."""
    r = demi * 2.3
    g, c = [], -demi + r                                    # centre de l'arc gauche
    fin = math.acos((r - demi) / r)
    for i in range(n + 1):
        q = fin * i / n
        g.append((c - r * math.cos(q), naissance + r * math.sin(q)))
    return [(-demi, bas)] + g + [(-x, z) for x, z in g[-2::-1]] + [(demi, bas)]


def mur(c, n, baie=None, trou_bas=None):
    """Un pan de mur d'une travée, sous son arc. c : pied au milieu ; n : normale vers la salle."""
    u = Vector((-n[1], n[0], 0))
    P = lambda x, z: Vector((c[0], c[1], 0)) + u * x + Vector((0, 0, z))
    ext = [(-A, 0), (A, 0)] + [(t, ZS + arc(t)) for t in PAS[::-1]]
    boucles = [ext] + [b for b in (baie, trou_bas) if b]
    pts = [p for b in boucles for p in b]
    faces = tessellate_polygon([[Vector((x, z, 0)) for x, z in b] for b in boucles])
    M.plan('mur', [P(x, z) for x, z in pts], MUR, (c[0] + n[0], c[1] + n[1], 1.5), uv=None, faces=[list(f) for f in faces])
    return P


def affiner(c, pas=.14):
    """Ajoute des points sur les longs côtés d'un contour fermé (la lumière est calculée par sommet)."""
    r = []
    for a, b in zip(c, c[1:] + c[:1]):
        n = max(1, round(math.dist(a, b) / pas))
        r += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return r


def ebrasement(P, n, bord, fond, prof, mat, bas=True, depart=0, rangs=1, nom='ebrasement'):
    """Parois d'une ouverture, du bord du mur jusqu'au fond plus étroit. bord et fond : même nombre de points."""
    N = Vector((-n[0], -n[1], 0))
    k, V, uv, F = len(bord), [], [], []
    L = [0]
    for a, b in zip(bord, bord[1:]):
        L.append(L[-1] + math.dist(a, b))
    for q in range(rangs + 1):
        e = q / rangs
        for (x, z), (u, w), s in zip(bord, fond, L):
            V.append(P(x + (u - x) * e, z + (w - z) * e) + N * (depart + (prof - depart) * e))
            uv.append((prof * e + (bord is fond) * .1, s))
    for q in range(rangs):
        F += [(q * k + i, q * k + (i + 1) % k, q * k + (i + 1) % k + k, q * k + i + k) for i in range(k if bas else k - 1)]
    o = M.detail(nom, V, F, mat, uv=uv)
    centre = P(0, sum(z for _, z in bord) / k) + N * (depart + prof) / 2
    if sum((centre - f.center).dot(f.normal) for f in o.data.polygons) < 0:
        o.data.flip_normals()
    return N * prof


def fenetre(P, n, soleil):
    f = FEN
    bord = lancette(f['demi'], f['appui'], f['naissance'])
    bas = f['appui'] + .3
    fond = lancette(f['jour'], bas, f['naissance'] + .02)
    # même découpage sur les deux contours : on affine le grand, puis on reporte les mêmes proportions sur le petit
    grand, petit = [], []
    for (a, b), (c, e) in zip(zip(bord, bord[1:] + bord[:1]), zip(fond, fond[1:] + fond[:1])):
        k = max(1, round(math.dist(a, b) / .14))
        grand += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
        petit += [(c[0] + (e[0] - c[0]) * i / k, c[1] + (e[1] - c[1]) * i / k) for i in range(k)]
    p = f['fond']
    zc = (bas + max(z for _, z in fond)) / 2
    verre = [(x * .90, zc + (z - zc) * .955) for x, z in petit]
    ebrasement(P, n, grand, petit, p, TAILLE, rangs=6)
    ebrasement(P, n, petit, verre, p + .012, TAILLE, depart=p, nom='feuillure')            # tranche de pierre autour du vitrail
    d = ebrasement(P, n, verre, verre, p + .09, TAILLE, depart=p + .012, rangs=2, nom='feuillure')
    me = bpy.data.meshes.new('verre')
    me.from_pydata([P(x, z) + d for x, z in verre], [], [list(range(len(verre)))])
    if me.polygons[0].normal.dot(Vector((*n, 0))) < 0:
        me.flip_normals()
    me.materials.append(M.VERRE)
    a = me.uv_layers.new(name='UVMap')
    x0, x1 = min(x for x, _ in verre), max(x for x, _ in verre)
    z0, z1 = min(z for _, z in verre), max(z for _, z in verre)
    for l in me.loops:                      # l'image du vitrail couvre toute la baie
        x, z = verre[l.vertex_index]
        a.data[l.index].uv = ((x - x0) / (x1 - x0), (z - z0) / (z1 - z0))
    o = M.objet('verre', me)
    o.visible_shadow = False                # le soleil passe à travers
    M.verres.append(o)
    haut = max(z for _, z in verre)
    for z in (z0 + .27, z0 + .67, z0 + 1.07):                    # barlotières : les fers qui tiennent le vitrail
        w = 2 * x1 * (1 if z < f['naissance'] else .86) + .02
        o = M.boite('fer', P(0, z) + d * ((p + .055) / (p + .09)), (abs(n[1]) * w + .016, abs(n[0]) * w + .014, .018), M.FER, .003)
        o.visible_shadow = False
    l = bpy.data.lights.new('ciel', 'AREA')
    l.shape, l.size, l.size_y = 'RECTANGLE', 2 * f['jour'] * .9, haut - bas - .1
    l.energy, l.color = 40 * JOUR, (.80, .90, 1)
    o = M.objet('ciel', l)
    o.location = P(0, (haut + bas) / 2) + d * .95
    o.rotation_euler = Vector((*n, -.35)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return bord


def porte(P, n):
    p = PORTE
    bord = lancette(p['demi'], 0, p['naissance'], 10)
    d = ebrasement(P, n, bord, lancette(p['demi'] * .88, 0, p['naissance'], 10), .32, TAILLE, False, rangs=2, nom='tableau')
    fond, N = lancette(p['demi'] * .88, 0, p['naissance'], 10), 6
    w = 2 * p['demi'] * .88 / N
    haut = lambda x: p['naissance'] + next((z for z in np.arange(2, 0, -.005) if abs(x) <= larg_a(fond, p['naissance'] + z)), 0)
    for i in range(N):                       # planches verticales
        x0, x1 = -p['demi'] * .88 + i * w + .003, -p['demi'] * .88 + (i + 1) * w - .003
        V = [P(x, z) + d for x, z in ((x0, 0), (x1, 0), (x1, haut(x1)), (x0, haut(x0)))]
        o = M.detail('planche', V, [(0, 1, 2, 3)], M.BOIS, uv=[(0, x0), (0, x1), (2.4, x1), (2.4, x0)])
        if o.data.polygons[0].normal.dot(Vector((*n, 0))) < 0:
            o.data.flip_normals()
    o = M.detail('fond', [P(x * 1.06, z * 1.01 - .01) + d * 1.03 for x, z in fond], [list(range(len(fond)))], M.OMBRE)
    if o.data.polygons[0].normal.dot(Vector((*n, 0))) < 0:
        o.data.flip_normals()
    for z in (.5, 1.65):                     # pentures
        c = P(0, z) + d * .95
        M.boite('penture', c, (abs(n[1]) * 2 * p['demi'] * .8 + .012, abs(n[0]) * 2 * p['demi'] * .8 + .012, .055), M.FER, .003)
    return bord


def larg_a(contour, z):
    xs = [x for x, q in contour if x >= 0]
    zs = [q for x, q in contour if x >= 0]
    return float(np.interp(-z, [-q for q in zs], xs)) if z <= max(zs) else 0


def voute(cx, cy):
    """Quatre voûtains d'une travée. Les assises courent parallèlement aux faîtes."""
    L = [0]
    for a, b in zip(PAS, PAS[1:]):
        L.append(L[-1] + math.hypot(b - a, arc(b) - arc(a)))
    for k in range(4):
        co, si = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
        V, uv, F, m = [], [], [], 7
        for t, s in zip(PAS, L):
            w = A - abs(t)                       # des points juste au ras des nervures : elles cachent ceux qui sont dans leur ombre
            a, b = min(.15, w * .25), min(.19, w * .3)
            for y in [-A, -A + a] + [-A + a + (w - a - b) * j / 4 for j in range(1, 5)] + [-abs(t) - b * .4, -abs(t)]:
                V.append((cx + t * co - y * si, cy + t * si + y * co, ZS + arc(t)))
                uv.append((y + k * 1.3, s))
        for i in range(len(PAS) - 1):
            for j in range(m):
                q = i * (m + 1) + j
                F.append((q, q + m + 1, q + m + 2, q + 1))
        o = M.detail('voutain', V, F, VOUTE, uv=uv)
        if sum(f.normal.z * f.area for f in o.data.polygons) > 0:
            o.data.flip_normals()


NERVURE = [(0, -.085), (.07, -.085), (.095, -.07), (.11, -.045), (.15, -.045), (.172, -.025), (.18, 0), (.172, .025), (.15, .045), (.11, .045), (.095, .07), (.07, .085), (0, .085)]
DOUBLEAU = [(0, -.13), (.10, -.13), (.135, -.10), (.17, -.08), (.17, .08), (.135, .10), (.10, .13), (0, .13)]
FORMERET = [(0, 0), (0, .10), (.05, .10), (.085, .06), (.085, 0)]


def nervure(c, dx, dy, section, demi=A, lateral=None):
    """Arc brisé passant par les naissances c ± demi·(dx, dy). Le profil pend sous la voûte."""
    ch = []
    for t in PAS:
        pente = -(abs(t) + EXC) * math.copysign(1, t) / max(.12, arc(t)) if t else 0       # dérivée de l'arc
        k = math.hypot(dx, dy)
        bas = Vector((pente * dx / k ** 2, pente * dy / k ** 2, -1)).normalized()
        ch.append(((c[0] + t * dx, c[1] + t * dy, ZS + arc(t)), tuple(bas), lateral or (-dy / k, dx / k, 0)))
    return M.profil('nervure', section, ch, TAILLE, pas=.6)


def tour(nom, profil_, c, mat, n=28, carre=None):
    """Solide de révolution (ou octogonal) : profil [(rayon, z)]."""
    V = [(c[0] + r * math.cos(2 * math.pi * (i + .5) / n), c[1] + r * math.sin(2 * math.pi * (i + .5) / n), c[2] + z) for r, z in profil_ for i in range(n)]
    F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(profil_) - 1) for i in range(n)]
    uv = [(i / n * 1.6, z) for r, z in profil_ for i in range(n)]
    o = M.detail(nom, V, F, mat, uv)
    a = Vector((c[0], c[1], 0))
    if sum(f.normal.dot(Vector((f.center.x, f.center.y, 0)) - a) * f.area for f in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


def colonne(x, y):
    R = .215
    tour('socle', [(.43, 0), (.43, .16), (.41, .18), (0.3, .18)], (x, y, 0), TAILLE, 8)
    tore = lambda r, z, e: [(r + e * math.cos(q), z + e * math.sin(q)) for q in np.linspace(-math.pi / 2, math.pi / 2, 7)]
    tour('base', tore(.33, .225, .045) + [(.30, .285), (.285, .32)] + tore(.265, .36, .03) + [(.245, .395), (R, .42)], (x, y, 0), TAILLE, 32)
    tour('fut', [(R, .42 + (ZS - .97) * i / 22) for i in range(23)], (x, y, 0), TAILLE, 32)
    b = ZS - .55
    tour('corbeille', [(R, b)] + tore(R + .005, b + .03, .025) + [(R, b + .06)] + [(R + .17 * (q ** 2.2), b + .06 + .31 * q) for q in np.linspace(.12, 1, 9)], (x, y, 0), TAILLE, 32)
    tour('tailloir', [(.30, b + .37), (.44, b + .37), (.465, b + .40), (.465, b + .47), (.49, b + .50), (.49, ZS), (.2, ZS)], (x, y, 0), TAILLE, 8)
    feuilles(x, y, b, R)
    sommier(x, y, .17)
    M.obstacles.append([x - .43, -y - .43, x + .43, -y + .43])


def feuilles(x, y, b, R):
    """Huit feuilles d'eau très simples, collées à la corbeille."""
    for k in range(8):
        q = 2 * math.pi * (k + .5) / 8
        V, F = [], []
        for i in range(8):
            t = i / 7
            r = R + .17 * (t ** 2.2) + .012 + .03 * t ** 4
            w = .075 * math.sin(math.pi * min(1, .18 + t * .78)) ** .7
            for s, e in ((-1, 0), (0, .016), (1, 0)):
                V.append((x + (r + e) * math.cos(q) - s * w * math.sin(q), y + (r + e) * math.sin(q) + s * w * math.cos(q), b + .07 + .30 * t))
        for i in range(7):
            for j in (0, 1):
                F.append((i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3))
        o = M.detail('feuille', V, F, TAILLE, [(v[0] + v[1], v[2]) for v in V])
        if o.data.polygons[6].normal.dot(Vector((math.cos(q), math.sin(q), 0))) < 0:
            o.data.flip_normals()


def sommier(x, y, r):
    """Départ plein des ogives, au-dessus du chapiteau ou de la console : bouche le vide entre les nervures."""
    tour('sommier', [(r, ZS - .01), (r * .9, ZS + .2), (r * .6, ZS + .45), (.02, ZS + .8)], (x, y, 0), TAILLE, 16)


def console(x, y):
    """Cul-de-lampe qui reçoit les ogives contre un mur, sans toucher le sol."""
    b = ZS - .62
    tour('console', [(.015, b), (.06, b + .03), (.075, b + .07), (.055, b + .11), (.10, b + .16), (.18, b + .27), (.25, b + .36), (.27, b + .37), (.29, b + .40), (.27, b + .43)], (x, y, 0), TAILLE, 24)
    tour('tailloir', [(.2, b + .43), (.34, b + .43), (.365, b + .46), (.365, b + .53), (.39, b + .56), (.39, ZS), (.1, ZS)], (x, y, 0), TAILLE, 8)
    sommier(x, y, .2)


def construire():
    x0, y0 = -LONG / 2, -LARG / 2
    M.ici = 'moines'
    M.plan('sol', [(x0, y0, 0), (-x0, y0, 0), (-x0, -y0, 0), (x0, -y0, 0)], SOL, (0, 0, 1), M.UV_SOL)
    for i in range(NX):
        cx = x0 + A + 2 * A * i
        for cy in (-A, A):
            voute(cx, cy)
            for s in (1, -1):
                nervure((cx, cy), 1, s, NERVURE)
            tour('clef', [(.02, -.245), (.07, -.25), (.085, -.235), (.10, -.25), (.15, -.25), (.17, -.23), (.18, -.19), (.20, -.17), (.20, 0)], (cx, cy, ZS + MONTEE), TAILLE, 24)
        nervure((cx, 0), 1, 0, DOUBLEAU)
        for y, n in ((-LARG / 2, (0, 1)), (LARG / 2, (0, -1))):
            baie = lancette(FEN['demi'], FEN['appui'], FEN['naissance'])
            fenetre(mur((cx, y), n, baie), n, y < 0)
            nervure((cx, y), 1, 0, FORMERET, lateral=(*n, 0))
        for cy in (-A, A):
            if i:
                nervure((cx - A, cy), 0, 1, DOUBLEAU)
    for x, n in ((x0, (1, 0)), (-x0, (-1, 0))):
        for cy in (-A, A):
            p = lancette(PORTE['demi'], .0, PORTE['naissance'], 10) if n[0] > 0 and cy < 0 else None
            if p:                            # le pied de la porte touche le bord du mur : on l'arrête au ras du sol
                p = [(a, max(b, .002)) for a, b in p]
            P = mur((x, cy), n, lancette(FEN['demi'], FEN['appui'], FEN['naissance']), p)
            fenetre(P, n, False)
            if p:
                porte(P, n)
            nervure((x, cy), 0, 1, FORMERET, lateral=(*n, 0))
    for i in range(1, NX):
        colonne(x0 + 2 * A * i, 0)
    for i in range(NX + 1):
        for y in (-LARG / 2, LARG / 2):
            console(x0 + 2 * A * i, y)
    for x in (x0, -x0):
        console(x, 0)
    M.banc_bois(-4.5 + A, 0, 1.9)
    M.banc_bois(A + 0, 0, 1.9)


def fiche(ech):
    """Description lue par la page : un mur par travée, pour qu'aucune œuvre ne passe sous une console."""
    murs, x0, y0 = {}, -LONG / 2, LARG / 2
    def pan(nom, x, z, n, trou=None):
        murs['moines-' + nom] = dict(salle='moines', origine=[x, 0, z], normale=[n[0], 0, n[1]], longueur=2 * A - .3, hauteur=ZS, plafond=3.5, rail=1.6,
                                     panneaux=[], accroche=[.25, 3.3], ouvertures=[dict(x=0, largeur=2 * trou + .3)] if trou else [])
    for i in range(NX):
        pan(f'nord-{i + 1}', x0 + A + 2 * A * i, -y0, (0, 1))
        pan(f'sud-{i + 1}', x0 + A + 2 * A * i, y0, (0, -1))
    pan('est-nord', -x0, -A, (-1, 0))
    pan('est-sud', -x0, A, (-1, 0))
    pan('ouest-nord', x0, -A, (1, 0))
    pan('ouest-sud', x0, A, (1, 0), PORTE['demi'])
    return dict(version=2, id='abbaye', nom='Abbaye', eclairage=dict(marge=.4, projecteurs=False, vitrail=True), yeux=1.65, echelleLumiere=ech, sol='dalles', stuc='#f4dfc4',
                depart=dict(x=x0 + 1.1, z=A, cap=-78), zones=[dict(nom='La salle des moines', x=[x0, -x0], z=[-y0, y0], teinte='pierre')],
                obstacles=[[round(v, 3) for v in o] for o in M.obstacles], murs=murs)


def soleil(force=17):
    l = bpy.data.lights.new('soleil', 'SUN')
    l.energy, l.color, l.angle = force * JOUR, (1, .84, .62), math.radians(.9)
    o = M.objet('soleil', l)
    o.rotation_euler = Vector((.62, 1, -1.02)).to_track_quat('-Z', 'Y').to_euler()      # vient du sud-ouest, assez haut


def dessuyer(lum):
    """Départs de voûte : les points cachés dans le mur ou entre les nervures sont noirs et salissent leurs voisins."""
    clair = np.median([np.percentile(lum[o.name], 60, 0) for o in M.details if o.name.startswith('nervure')], 0)
    for o in M.details:
        e = lum[o.name]
        if o.name.startswith('sommier'):
            e[:] = clair * .8
        elif o.name.startswith(('nervure', 'tailloir', 'console')):
            e[:] = np.maximum(e, np.median(e, 0) * .5)
        elif o.name.startswith(('ebrasement', 'feuillure')):          # en plein jour, la pierre serait brûlée : on la ramène là où l'œil la lit encore
            g = e.mean(1, keepdims=True)
            e[:] = e / np.maximum(g, 1e-4) * (clair.mean() * 2.7 * g / (g + clair.mean() * 2.6))
    return lum


def echelle_uv():
    """La page n'a qu'une échelle de pierre : les assises plus petites sont obtenues par les coordonnées."""
    for o in M.details:
        k = {TAILLE.name: .21 * ASSISE, VOUTE.name: ASSISE / 2.1}.get(o.data.materials[0].name)
        for q in o.data.uv_layers['UVMap'].data if k else ():
            q.uv = q.uv * k


# ---------- aperçu ----------
def habiller(pierres):
    def image(m, nom, echelle, ton, sat, relief, uv='UVMap'):
        t, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
        n = t.nodes.new
        co, mp = n('ShaderNodeUVMap'), n('ShaderNodeMapping')
        co.uv_map = uv
        mp.inputs['Scale'].default_value = (echelle,) * 3
        t.links.new(co.outputs[0], mp.inputs[0])

        def img(suite, donnees):
            i = n('ShaderNodeTexImage')
            i.image = bpy.data.images.load(os.path.join(pierres, f'{nom}{suite}.jpg'))
            if donnees:
                i.image.colorspace_settings.name = 'Non-Color'
            t.links.new(mp.outputs[0], i.inputs[0])
            return i
        h, mu, no = n('ShaderNodeHueSaturation'), n('ShaderNodeMix'), n('ShaderNodeNormalMap')
        h.inputs['Saturation'].default_value, h.inputs['Value'].default_value = sat, ton
        t.links.new(img('', False).outputs[0], h.inputs['Color'])
        t.links.new(h.outputs[0], b.inputs['Base Color'])
        no.inputs['Strength'].default_value = relief
        t.links.new(img('_nor_gl', True).outputs[0], no.inputs['Color'])
        t.links.new(no.outputs[0], b.inputs['Normal'])
        t.links.new(img('_rough', True).outputs[0], b.inputs['Roughness'])
    image(MUR, 'sandstone_blocks_08', 1 / ASSISE, 1.85, .60, 1)
    image(TAILLE, 'sandstone_blocks_08', .21, 1.95, .56, .5)
    image(VOUTE, 'sandstone_blocks_08', 1 / 2.1, 1.95, .52, .9)
    image(SOL, 'floor_tiles_04', .6, .72, .42, 1)


def accrocher(x, y, n, fichier, l, h, z=1.6, cadre=(.05, .035, .02)):
    u = Vector((-n[1], n[0], 0))
    N = Vector((*n, 0))
    c = Vector((x, y, z))
    m = bpy.data.materials.new('toile')
    m.use_nodes = True
    i = m.node_tree.nodes.new('ShaderNodeTexImage')
    i.image = bpy.data.images.load(fichier)
    b = m.node_tree.nodes['Principled BSDF']
    m.node_tree.links.new(i.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .45
    me = bpy.data.meshes.new('toile')
    me.from_pydata([c + N * .03 + u * (sx * l / 2) + Vector((0, 0, sz * h / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)])
    a = me.uv_layers.new(name='UVMap')
    for q in range(4):
        a.data[q].uv = ((0, 0), (1, 0), (1, 1), (0, 1))[q]
    me.materials.append(m)
    M.objet('toile', me)
    f, e = M.matiere('cadre' + str(cadre), cadre, .4), .07
    for dx, dz, w, t in ((0, h / 2 + e / 2, l + 2 * e, e), (0, -h / 2 - e / 2, l + 2 * e, e), (l / 2 + e / 2, 0, e, h), (-l / 2 - e / 2, 0, e, h)):
        p = c + u * dx + Vector((0, 0, dz)) + N * .03
        M.boite('cadre', p, (abs(u.x) * w + abs(N.x) * .06, abs(u.y) * w + abs(N.y) * .06, t), f, .008)
    s = bpy.data.lights.new('spot', 'SPOT')
    s.energy, s.color, s.spot_size, s.spot_blend, s.shadow_soft_size = 190, (1, .9, .76), 2 * math.atan((math.hypot(l, h) / 2 + .4) / 2.4), .8, .03
    o = M.objet('spot', s)
    o.location = c + N * 1.6 + Vector((0, 0, 3.3 - z))
    o.rotation_euler = (c - o.location).to_track_quat('-Z', 'Y').to_euler()


VUES = [((-8.4, -2.9, 1.65), (3.5, .9, 2.35), 80), ((2.2, -3.3, 1.65), (-5.5, 2.6, 2.3), 78), ((3.3, -1.2, 1.65), (-3.6, 4.5, 2.05), 72), ((7.9, .75, 1.65), (2.6, 4.5, 1.9), 62)]


def photographier(sortie, n, vues, taille=(1000, 620)):
    S = M.S
    S.render.engine, S.cycles.device, S.cycles.samples, S.cycles.use_denoising = 'CYCLES', 'CPU', n, True
    S.cycles.diffuse_bounces, S.cycles.max_bounces = 6, 8
    S.view_settings.view_transform, S.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    S.view_settings.exposure = float(os.environ.get('EXPO', .15))
    S.render.resolution_x, S.render.resolution_y = taille
    S.render.threads_mode, S.render.threads = 'FIXED', int(os.environ.get('FILS', 1))
    S.world = bpy.data.worlds.new('noir')
    for v in vues:
        oeil, cible, champ = VUES[v]
        c = bpy.data.cameras.new('c')
        c.lens_unit, c.angle = 'FOV', math.radians(champ)
        o = M.objet('c', c)
        o.location = oeil
        o.rotation_euler = (Vector(cible) - Vector(oeil)).to_track_quat('-Z', 'Y').to_euler()
        S.camera = o
        S.render.filepath = os.path.join(sortie, f'vue{v + 1}.png')
        bpy.ops.render.render(write_still=True)


def main():
    mode, t0 = sys.argv[1], time.time()
    construire()
    soleil()
    tri = sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in M.coque + M.details)
    print(tri, 'triangles', len(M.details), 'détails')
    if mode in ('cuire', 'details'):
        import cuisson
        calcul = cuisson.cuire_details
        cuisson.cuire_details = lambda n: dessuyer(calcul(n))
        sortie = os.path.abspath(sys.argv[2])
        os.makedirs(sortie, exist_ok=True)
        M.S.render.threads_mode, M.S.render.threads = ('FIXED', int(os.environ['FILS'])) if 'FILS' in os.environ else ('AUTO', 0)
        echelle_uv()
        cuisson.cuire(sortie, int(sys.argv[3]) if len(sys.argv) > 3 else 2048, int(sys.argv[4]) if len(sys.argv) > 4 else 128, mode == 'cuire')
        json.dump(fiche(cuisson.ECH_LUM), open(os.path.join(sortie, 'salle.json'), 'w'), ensure_ascii=False, indent=1)
    if mode == 'vue':
        arg = lambda i, d: sys.argv[i] if len(sys.argv) > i else d
        sortie = os.path.abspath(sys.argv[2])
        os.makedirs(sortie, exist_ok=True)
        habiller(os.path.abspath(sys.argv[3]))
        if arg(6, ''):
            for q in json.load(open(arg(6, ''))):
                accrocher(**q)
        v = arg(5, 'tout')
        photographier(sortie, int(arg(4, 24)), range(len(VUES)) if v == 'tout' else [int(v) - 1], tuple(int(x) for x in os.environ.get('TAILLE', '1000x620').split('x')))
    print('FINI', round(time.time() - t0), 's')


if __name__ == '__main__':
    main()
