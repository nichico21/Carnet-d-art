"""Galerie classique : modélise la salle, calcule sa lumière (Cycles) et écrit ce que lit le musée.

  python salle_classique.py vue  SORTIE [échantillons]         aperçu rapide (image fixe)
  python salle_classique.py details SORTIE [taille] [échant.]  refait tout sauf la lumière des murs, sol et plafond
  python salle_classique.py cuire SORTIE [taille] [échant.]    salle.glb (non compressé), lumiere.npy, salle.json

Python avec `bpy` (pip install bpy). SORTIE : dossier de travail. Suite : voir README.md.
Repère Blender : x = longueur, y = largeur, z = haut. À l'export : (x, z, -y), le repère de Three.js.
Rien de mobile n'est calculé ici : œuvres, cadres et leurs projecteurs sont posés par la page.
"""
import bpy, bmesh, json, math, os, struct, sys, time
import numpy as np
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__))
MODELES = os.path.join(ICI, '..', '..', 'docs', 'musee', 'assets')
L, P, H = 14.0, 9.0, 4.9            # salle ivoire
R, NAISSANCE, EP = 1.35, 2.15, 0.6  # arche : rayon, hauteur de naissance, épaisseur du mur
LV, PV = 5.6, 7.0                   # salle verte (longueur, largeur)
VX, VY, PUITS, FAITE = 4.4, 1.85, 0.75, 1.55  # verrière : demi-côtés, profondeur, hauteur du faîtage
X0 = L / 2 + EP
ECH_LUM = 8.0                       # lumière par sommet : valeur codée = racine(E / ECH_LUM)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


# ---------- matières (couleurs utilisées pour les rebonds ; l'aspect final est dans la page) ----------
def matiere(nom, couleur, rugosite=0.8):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*couleur, 1)
    b.inputs['Roughness'].default_value = rugosite
    return m


MUR = matiere('mur', (.80, .765, .68))
STUC = matiere('stuc', (.86, .845, .80), .6)
SOL = matiere('sol', (.30, .19, .115), .4)
VERT = matiere('vert', (.095, .17, .125))
FER = matiere('fer', (.10, .095, .09), .5)
CUIR = matiere('cuir', (.05, .03, .022), .5)
BRONZE = matiere('bronze', (.09, .07, .05), .5)
SOCLE = matiere('socle', (.74, .72, .67), .6)
VERRE = matiere('verre', (.9, .93, .96))

coque, details = [], []   # coque : lumière en image ; details : lumière par sommet
cartes = []               # rectangles (en mètres) à ranger dans l'image de lumière


def objet(nom, me):
    o = bpy.data.objects.new(nom, me)
    S.collection.objects.link(o)
    return o


# ---------- coque : grands plans, une carte de lumière par plan ----------
def plan(nom, contour, mat, vers, uv=None, trou=None):
    """Polygone plan. `vers` : point situé du côté visible. `trou` : indices du rectangle évidé."""
    pts = [Vector(p) for p in contour]
    if trou is None:
        faces = [list(range(len(pts)))]
    else:
        ext, inte = list(range(4)), list(range(4, 8))
        faces = [[ext[i], ext[(i + 1) % 4], inte[(i + 1) % 4], inte[i]] for i in range(4)]
    me = bpy.data.meshes.new(nom)
    me.from_pydata(pts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(Vector(vers) - f.calc_center_median()) < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    n = me.polygons[0].normal
    if abs(n.z) > .9:
        au, av = Vector((1, 0, 0)), Vector((0, 1, 0))
    else:
        av = Vector((0, 0, 1)) if abs(n.z) < .1 else (Vector((0, 0, 1)) - n * n.z).normalized()
        au = av.cross(n).normalized()
    u = [p.dot(au) for p in pts]
    v = [p.dot(av) for p in pts]
    a, b = me.uv_layers.new(name='UVMap'), me.uv_layers.new(name='lumiere')
    me.materials.append(mat)
    for l in me.loops:
        i = l.vertex_index
        a.data[l.index].uv = uv(pts[i]) if uv else (u[i], v[i])
        b.data[l.index].uv = (u[i] - min(u), v[i] - min(v))
    o = objet(nom, me)
    coque.append(o)
    cartes.append([o, max(u) - min(u), max(v) - min(v)])
    return o


def ranger(taille, marge=5):
    """Range les cartes par étagères ; cherche la plus grande densité (texels par mètre) possible."""
    ordre = sorted(cartes, key=lambda c: -c[2])

    def essai(d):
        x = y = marge
        h = 0
        res = []
        for o, w, hh in ordre:
            pw, ph = math.ceil(w * d), math.ceil(hh * d)
            if x + pw + marge > taille:
                x, y, h = marge, y + h + 2 * marge, 0
            if x + pw + marge > taille or y + ph + marge > taille:
                return None
            res.append((o, x, y))
            x += pw + 2 * marge
            h = max(h, ph)
        return res
    d = 400.0
    while essai(d) is None:
        d *= .99
    for o, x, y in essai(d):
        for q in o.data.uv_layers['lumiere'].data:
            q.uv = ((x + q.uv.x * d) / taille, (y + q.uv.y * d) / taille)
    print('densité', round(d), 'texels/m')


# ---------- détails : profils, boîtes ----------
def detail(nom, V, F, mat, uv=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(v) for v in V], [], F)
    me.materials.append(mat)
    a = me.uv_layers.new(name='UVMap')
    for l in me.loops:
        a.data[l.index].uv = uv[l.vertex_index] if uv else (0, 0)
    o = objet(nom, me)
    details.append(o)
    return o


def profil(nom, section, chemin, mat, ferme=False, pas=.25):
    """Balaye `section` [(saillie, hauteur)] le long de `chemin` [(point, dir. saillie, dir. hauteur)]."""
    pts = []
    k = len(chemin)
    for i in range(k if ferme else k - 1):
        a, b = chemin[i], chemin[(i + 1) % k]
        n = max(1, round((Vector(b[0]) - Vector(a[0])).length / pas))
        for j in range(n):
            t = j / n
            pts.append([Vector(a[q]).lerp(Vector(b[q]), t) for q in range(3)])
    if not ferme:
        pts.append([Vector(q) for q in chemin[-1]])
    m, V, F, uv = len(section), [], [], []
    arc = [0]
    for i in range(1, m):
        arc.append(arc[-1] + math.dist(section[i], section[i - 1]))
    s = 0
    for i, (p, ds, dh) in enumerate(pts):
        if i:
            s += (p - pts[i - 1][0]).length
        for q, (a, b) in enumerate(section):
            V.append(p + ds * a + dh * b)
            uv.append((s, arc[q]))
    n = len(pts)
    for i in range(n if ferme else n - 1):
        j = (i + 1) % n
        for q in range(m - 1):
            F.append((i * m + q, j * m + q, j * m + q + 1, i * m + q + 1))
    o = detail(nom, V, F, mat, uv)
    o['points'] = m
    me = o.data                      # oriente vers la saillie
    f = me.polygons[(m - 1) // 2]
    i = f.index // (m - 1) if not ferme else 0
    vu = sum((g.normal.dot(pts[min(g.index // (m - 1), n - 1)][1] + pts[min(g.index // (m - 1), n - 1)][2] * 0) for g in me.polygons))
    if vu < 0:
        me.flip_normals()
    return o


def rect_h(x0, x1, y0, y1, z, signe=1):
    """Tour horizontal d'un rectangle : saillie vers l'intérieur (signe=1) ou l'extérieur (-1)."""
    Z = (0, 0, 1)
    return [((x0, y0, z), (signe, signe, 0), Z), ((x1, y0, z), (-signe, signe, 0), Z),
            ((x1, y1, z), (-signe, -signe, 0), Z), ((x0, y1, z), (signe, -signe, 0), Z)]


def boite(nom, c, t, mat, biseau=.006, subd=0, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * t[0], v.co.y * t[1], v.co.z * t[2]))
    if subd:
        for axe in range(3):
            n = int(t[axe] / subd)
            for i in range(1, n):
                no = Vector([1 if q == axe else 0 for q in range(3)])
                bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=no * (-t[axe] / 2 + i * t[axe] / n), plane_no=no)
    if biseau:
        vifs = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > .5]
        bmesh.ops.bevel(bm, geom=vifs, offset=biseau, segments=seg, affect='EDGES', profile=.5)
    for v in bm.verts:
        v.co += Vector(c)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uvl = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        n = f.normal
        a = max(range(3), key=lambda q: abs(n[q]))
        for l in f.loops:
            p = l.vert.co
            l[uvl].uv = [(p.y, p.z), (p.x, p.z), (p.x, p.y)][a]
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = objet(nom, me)
    details.append(o)
    return o


def quart(cx, cy, r, a0, a1, n=6):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


# ========== architecture ==========
C, CV = (0, 0, 1.7), (X0 + LV / 2, 0, 1.7)
uvsol = lambda p: (p.x / 2.4, p.y / 2.4)
plan('sol', [(-L / 2, -P / 2, 0), (L / 2, -P / 2, 0), (L / 2, P / 2, 0), (-L / 2, P / 2, 0)], SOL, C, uvsol)
plan('seuil', [(L / 2, -R, 0), (X0, -R, 0), (X0, R, 0), (L / 2, R, 0)], SOL, (L / 2, 0, 1), uvsol)
plan('sol vert', [(X0, -PV / 2, 0), (X0 + LV, -PV / 2, 0), (X0 + LV, PV / 2, 0), (X0, PV / 2, 0)], SOL, CV, uvsol)
for y in (-P / 2, P / 2):
    plan('mur', [(-L / 2, y, 0), (L / 2, y, 0), (L / 2, y, H), (-L / 2, y, H)], MUR, C)
plan('mur', [(-L / 2, -P / 2, 0), (-L / 2, P / 2, 0), (-L / 2, P / 2, H), (-L / 2, -P / 2, H)], MUR, C)
arche = [(-R, 0)] + [(-R * math.cos(t), NAISSANCE + R * math.sin(t)) for t in np.linspace(0, math.pi, 41)] + [(R, 0)]
K = (R + .04) / R          # le mur s'arrête sous l'encadrement, sinon son arête affleure dans l'ouverture
for x, d, mat, vers in ((L / 2, P / 2, MUR, C), (X0, PV / 2, VERT, CV)):
    plan('mur arche', [(x, -d, 0)] + [(x, a * K, z if z < NAISSANCE else NAISSANCE + (z - NAISSANCE) * K) for a, z in arche] + [(x, d, 0), (x, d, H), (x, -d, H)], mat, vers)
for y in (-PV / 2, PV / 2):
    plan('mur vert', [(X0, y, 0), (X0 + LV, y, 0), (X0 + LV, y, H), (X0, y, H)], VERT, CV)
plan('mur vert', [(X0 + LV, -PV / 2, 0), (X0 + LV, PV / 2, 0), (X0 + LV, PV / 2, H), (X0 + LV, -PV / 2, H)], VERT, CV)
plan('plafond', [(-L / 2, -P / 2, H), (L / 2, -P / 2, H), (L / 2, P / 2, H), (-L / 2, P / 2, H),
                 (-VX, -VY, H), (VX, -VY, H), (VX, VY, H), (-VX, VY, H)], STUC, C, trou=True)
vx, vy = 1.5, 1.9                     # plafond lumineux de la salle verte
mx = X0 + LV / 2
plan('plafond vert', [(X0, -PV / 2, H), (X0 + LV, -PV / 2, H), (X0 + LV, PV / 2, H), (X0, PV / 2, H),
                      (mx - vx, -vy, H), (mx + vx, -vy, H), (mx + vx, vy, H), (mx - vx, vy, H)], STUC, CV, trou=True)
for (a, b, h, cx, c) in ((VX, VY, PUITS, 0, (0, 0, H + .3)), (vx, vy, .35, mx, (mx, 0, H + .1))):
    for q in ([(-a, -b), (a, -b)], [(a, -b), (a, b)], [(a, b), (-a, b)], [(-a, b), (-a, -b)]):
        (x1, y1), (x2, y2) = q
        plan('puits', [(cx + x1, y1, H), (cx + x2, y2, H), (cx + x2, y2, H + h), (cx + x1, y1, H + h)], STUC, c)
# pignons et verre de la verrière
for s in (-1, 1):
    plan('pignon', [(s * VX, -VY, H + PUITS), (s * VX, VY, H + PUITS), (s * VX, 0, H + FAITE)], STUC, (0, 0, H + .9))


def verre(pts, uv):
    me = bpy.data.meshes.new('verre')
    me.from_pydata(pts, [], [(0, 1, 2, 3)])
    if me.polygons[0].normal.z > 0:
        me.flip_normals()
    me.materials.append(VERRE)
    a = me.uv_layers.new(name='UVMap')
    for l in me.loops:
        a.data[l.index].uv = uv[l.vertex_index]
    return objet('verre', me)


U4 = [(0, 0), (1, 0), (1, 1), (0, 1)]
verres = [verre([(-VX, s * VY, H + PUITS), (VX, s * VY, H + PUITS), (VX, 0, H + FAITE), (-VX, 0, H + FAITE)], U4) for s in (-1, 1)]
verres.append(verre([(mx - vx, -vy, H + .35), (mx + vx, -vy, H + .35), (mx + vx, vy, H + .35), (mx - vx, vy, H + .35)], U4))

# intrados, archivolte, clé
n = len(arche)
I = []
for a, z in arche:
    d = Vector((0, -a, 0)) if z < NAISSANCE else Vector((0, -a, NAISSANCE - z))
    I.append(((L / 2, a, z), d.normalized(), (1, 0, 0)))
profil('intrados', [(0, -.006), (0, .07), (.025, .085), (.025, EP - .085), (0, EP - .07), (0, EP + .006)], I,   # déborde un peu sur l'archivolte : pas de jour entre les deux
       STUC, pas=.3)
AR = [(0, 0), (.045, 0), (.05, .012), (.05, .055), (.035, .065), (.035, .12), (.05, .13), (.06, .15), (.055, .17), (.03, .185), (0, .19)]
for x, sx in ((L / 2, -1), (X0, 1)):
    ch = []
    for a, z in arche:
        d = Vector((0, -a, 0)) if z < NAISSANCE else Vector((0, -a, NAISSANCE - z))
        ch.append(((x, a, z), (sx, 0, 0), -d.normalized()))
    profil('archivolte', AR, ch, STUC, pas=.3)
    b = boite('cle', (x + sx * .05, 0, NAISSANCE + R + .12), (.14, .2, .32), STUC, .01)
    for v in b.data.vertices:          # clé en trapèze
        v.co.y *= 1 + (v.co.z - (NAISSANCE + R + .12)) * .9

# corniche : doucine, denticules, larmier
CO = [(0, -.62), (.02, -.62), (.03, -.60), (.03, -.575), (.012, -.565), (.012, -.43), (.03, -.42), (.04, -.40), (.04, -.305), (.11, -.30), (.115, -.285)]
CO += [(.115 + .17 * (1 - math.cos(t)), -.285 + .19 * math.sin(t)) for t in np.linspace(.15, math.pi / 2, 7)]
CO += [(.31, -.095), (.31, -.04), (.33, -.03), (.345, -.012), (.345, 0)]
profil('corniche', CO, rect_h(-L / 2, L / 2, -P / 2, P / 2, H), STUC, True)
profil('corniche', CO, rect_h(X0, X0 + LV, -PV / 2, PV / 2, H), STUC, True)


def denticules(x0, x1, y0, y1):
    V, F = [], []

    def dent(c, ax, ds):
        i = len(V)
        for a in (-.032, .032):
            for s in (.038, .085):
                for z in (-.395, -.306):
                    V.append(Vector(c) + Vector(ax) * a + Vector(ds) * s + Vector((0, 0, H + z)))
        F.extend([(i + 2, i + 3, i + 7, i + 6), (i, i + 2, i + 6, i + 4), (i, i + 1, i + 3, i + 2), (i + 4, i + 6, i + 7, i + 5)])
    for (a, b, fx, axe, ds) in ((x0, x1, y0, 0, 1), (x0, x1, y1, 0, -1), (y0, y1, x0, 1, 1), (y0, y1, x1, 1, -1)):
        k = round((b - a - .2) / .125)
        for i in range(k + 1):
            t = a + .1 + (b - a - .2) * i / k
            dent((t, fx, 0) if axe == 0 else (fx, t, 0), (1, 0, 0) if axe == 0 else (0, 1, 0), (0, ds, 0) if axe == 0 else (ds, 0, 0))
    o = detail('denticules', V, F, STUC)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    c0 = Vector(((x0 + x1) / 2, (y0 + y1) / 2, 0))
    isl = {}
    for f in bm.faces:
        isl.setdefault(f.index // 4, []).append(f)
    for fs in isl.values():
        c = sum((v.co for f in fs for v in f.verts), Vector()) / sum(len(f.verts) for f in fs)
        for f in fs:
            f.normal_update()
            q = f.calc_center_median() - c
            if f.normal.dot(q) < 0:
                f.normal_flip()
    bm.to_mesh(o.data)
    bm.free()


denticules(-L / 2, L / 2, -P / 2, P / 2)

# verrière : encadrement au plafond, cimaise du puits, fers
EN = [(-.008, .02), (-.008, -.02), (.02, -.035), (.05, -.04), (.07, -.03), (.10, -.03), (.125, -.055), (.16, -.06), (.18, -.045), (.18, 0)]
ch = rect_h(-VX, VX, -VY, VY, H, -1)
e = profil('encadrement', EN, ch, STUC, True)
e2 = profil('encadrement', EN, rect_h(mx - vx, mx + vx, -vy, vy, H, -1), STUC, True)
for o in (e, e2):
    s = sum(f.normal.z * f.area for f in o.data.polygons)
    if s > 0:
        o.data.flip_normals()
profil('rive', [(0, .5), (.03, .51), (.045, .54), (.045, .60), (.07, .63), (.07, PUITS)], rect_h(-VX, VX, -VY, VY, H), STUC, True)
pente = math.atan2(FAITE - PUITS, VY)
for i in range(1, 12):
    x = -VX + i * 2 * VX / 12
    for s in (-1, 1):
        b = boite('fer', (0, 0, 0), (.035 if i % 3 else .06, math.hypot(VY, FAITE - PUITS), .07), FER, .004, .3)
        b.data.transform(Matrix.Translation((x, s * VY / 2, H + (PUITS + FAITE) / 2 - .05)) @ Matrix.Rotation(-s * pente, 4, 'X'))
for s in (-1, 1):
    for t in (1 / 3, 2 / 3):
        boite('fer', (0, s * VY * (1 - t), H + PUITS + (FAITE - PUITS) * t - .04), (2 * VX, .03, .05), FER, .004, .3)
boite('fer', (0, 0, H + FAITE - .06), (2 * VX, .09, .11), FER, .006, .3)
for i in range(1, 4):
    boite('fer', (mx - vx + i * vx / 2, 0, H + .31), (.03, 2 * vy, .05), FER, .004, .3)
    boite('fer', (mx, -vy + i * vy / 2, H + .31), (2 * vx, .03, .05), FER, .004, .3)

# rail d'éclairage (les projecteurs, mobiles, sont posés par la page)
RAIL = 1.75
for x0, x1, y0, y1 in ((-L / 2 + RAIL, L / 2 - RAIL, -P / 2 + RAIL, P / 2 - RAIL),):
    for y in (y0, y1):
        boite('rail', ((x0 + x1) / 2, y, H - .018), (x1 - x0, .045, .036), STUC, .003, .4)
    boite('rail', (x0, 0, H - .018), (.045, y1 - y0, .036), STUC, .003, .4)
boite('rail', (X0 + LV - 1.1, 0, H - .018), (.045, 4, .036), STUC, .003, .4)

# plinthe, cimaise, panneaux moulurés
PL = [(.045, 0), (.045, .19), (.036, .205), (.03, .23), (.018, .245), (.012, .27), (0, .28)]
CI = [(0, -.035), (.014, -.03), (.018, -.012), (.04, 0), (.046, .012), (.04, .026), (.024, .032), (.018, .044), (0, .05)]
PA = [(0, 0), (.006, .012), (.022, .016), (.03, .028), (.022, .042), (.012, .046), (.012, .056), (0, .064)]
ZC = .78
Z = (0, 0, 1)


def long_mur(x0, x1, y0, y1, porte):
    """Chemins de plinthe et de cimaise : tour de la salle, interrompu à l'arche (porte = +1 est, -1 ouest)."""
    b = R + .163                       # la plinthe meurt dans l'encadrement de l'arche
    if porte > 0:
        return [((x1, b, 0), (-1, 0, 0), Z), ((x1, y1, 0), (-1, -1, 0), Z), ((x0, y1, 0), (1, -1, 0), Z),
                ((x0, y0, 0), (1, 1, 0), Z), ((x1, y0, 0), (-1, 1, 0), Z), ((x1, -b, 0), (-1, 0, 0), Z)]
    return [((x0, b, 0), (1, 0, 0), Z), ((x0, y1, 0), (1, -1, 0), Z), ((x1, y1, 0), (-1, -1, 0), Z),
            ((x1, y0, 0), (-1, 1, 0), Z), ((x0, y0, 0), (1, 1, 0), Z), ((x0, -b, 0), (1, 0, 0), Z)]


for t in ((-L / 2, L / 2, -P / 2, P / 2, 1), (X0, X0 + LV, -PV / 2, PV / 2, -1)):
    profil('plinthe', PL, long_mur(*t), STUC)
haut = lambda c, z: [((p[0], p[1], z), d, h) for p, d, h in c]
profil('cimaise', CI, haut(long_mur(-L / 2, L / 2, -P / 2, P / 2, 1), ZC), STUC)


def repere(c, nx, ny):
    """Mur : origine au pied, x vers la droite quand on le regarde, y vers le haut, z vers la salle."""
    n = Vector((nx, ny, 0))
    M = Matrix((Vector((-ny, nx, 0)), Vector((0, 0, 1)), n)).transposed().to_4x4()
    M.translation = Vector(c)
    return M


def panneau(M, cx, w, z0, z1):
    q = M.to_3x3()
    a = w / 2
    ch = [(M @ Vector((cx + sx * a, z, 0)), q @ Vector((0, 0, 1)), q @ Vector((-sx, sz, 0)))
          for sx, z, sz in ((-1, z0, 1), (1, z0, 1), (1, z1, -1), (-1, z1, -1))]
    profil('panneau', PA, ch, STUC, True)


murs = {}


def mur(nom, c, nx, ny, longueur, panneaux, salle='ivoire'):
    M = repere(c, nx, ny)
    murs[nom] = dict(salle=salle, origine=[c[0], 0, -c[1]], normale=[nx, 0, -ny], longueur=longueur, hauteur=H,
                     panneaux=[dict(x=x, largeur=w) for x, w in panneaux], accroche=[.35, 4.0])
    if salle != 'ivoire':
        return
    for x, w in panneaux:
        panneau(M, x, w, .95, 4.02)
        panneau(M, x, w, .36, .68)


def travees(longueur, largeurs, ecart):
    tot = sum(largeurs) + ecart * (len(largeurs) - 1)
    x, r = -tot / 2, []
    for w in largeurs:
        r.append((round(x + w / 2, 3), w))
        x += w + ecart
    return r


mur('nord', (0, P / 2, 0), 0, -1, L, travees(L, [2.95] * 4, .5))
mur('sud', (0, -P / 2, 0), 0, 1, L, travees(L, [2.95] * 4, .5))
mur('ouest', (-L / 2, 0, 0), 1, 0, P, travees(P, [1.75, 3.7, 1.75], .4))
d = (P / 2 - R - .19)
mur('est', (L / 2, 0, 0), -1, 0, P, [(-(R + .19 + d / 2), d - .75), (R + .19 + d / 2, d - .75)])
mur('vert', (X0 + LV, 0, 0), -1, 0, PV, [(0, PV - 1)], 'verte')

# ========== mobilier ==========
obstacles = []


def banc(x, y):
    for i in (-1, 0, 1):
        o = boite('assise', (x + i * .735, y, .435), (.73, .62, .11), CUIR, .028, .1, 3)
        for v in o.data.vertices:      # léger bombé du coussin
            if v.co.z > .45:
                q = max(0, 1 - ((v.co.x - x - i * .735) / .365) ** 2) * max(0, 1 - ((v.co.y - y) / .31) ** 2)
                v.co.z += .014 * q
    boite('cadre banc', (x, y, .36), (2.16, .56, .035), BRONZE, .004, .1)
    for s in (-1, 1):
        for t in (-1, 1):
            boite('pied', (x + s * .93, y + t * .235, .18), (.04, .04, .36), BRONZE, .004, .06)
        boite('traverse', (x + s * .93, y, .02), (.04, .43, .04), BRONZE, .004, .06)
    obstacles.append([x - 1.1, -y - .31, x + 1.1, -y + .31])


banc(-2.5, 0)
banc(2.5, 0)
sculptures = []


def socle(x, y, modele, hauteur, angle, h=1.12):
    b, c = .40, .46
    car = lambda t: [((x + sx * t / 2, y + sy * t / 2, 0), (sx, sy, 0), Z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    s = [(.06, 0), (.06, .13), (.045, .145), (.04, .165), (.015, .18), (0, .20)]
    s += [(0, .2 + (h - .33) * i / 8) for i in range(1, 9)]
    s += [(.01, h - .115), (.02, h - .1), (.02, h - .085), (.045, h - .07), (.055, h - .05), (.055, h - .004), (.051, h)] + [(.051 - (b / 2 + .051) * i / 9, h) for i in range(1, 10)]
    profil('socle', s, car(b), SOCLE, True, .07)
    f = os.path.join(MODELES, modele, modele + '.gltf')
    avant = {o.name for o in bpy.data.objects}
    bpy.ops.import_scene.gltf(filepath=f)
    importes = [o for o in bpy.data.objects if o.name not in avant]
    for o in importes:
        if o.type != 'MESH':
            continue
        o.shape_key_clear()                # une forme de référence cachée annulerait le déplacement
        me = o.data.copy()
        me.transform(o.matrix_world)
        co = np.array([v.co for v in me.vertices])
        lo, hi = co.min(0), co.max(0)
        k = hauteur / (hi[2] - lo[2])
        me.transform(Matrix.Translation((x, y, h)) @ Matrix.Rotation(angle, 4, 'Z') @ Matrix.Scale(k, 4)
                     @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
        me.materials.clear()
        me.materials.append(matiere('sculpture_' + modele, (.55, .52, .47), .6))
        q = objet('sculpture', me)
        q['sculpture'] = modele
        sculptures.append(q)
    for o in importes:
        bpy.data.objects.remove(o, do_unlink=True)
    obstacles.append([x - .3, -y - .3, x + .3, -y + .3])


Y = R + .19 + d / 2
socle(L / 2 - .62, Y, 'marble_bust_01', .56, math.radians(-90))
socle(L / 2 - .62, -Y, 'horse_statue_01', .46, math.radians(-90))

# ========== lumière du jour ==========


def panneau_lumineux(c, a, b, puissance, couleur):
    l = bpy.data.lights.new('jour', 'AREA')
    l.shape = 'RECTANGLE'
    l.size, l.size_y, l.energy, l.color = a, b, puissance, couleur
    o = objet('jour', l)
    o.location = c
    o.visible_camera = False


panneau_lumineux((0, 0, H + PUITS - .02), 2 * VX - .3, 2 * VY - .3, 520, (1, .985, .955))
panneau_lumineux((mx, 0, H + .26), 2 * vx - .1, 2 * vy - .1, 170, (1, .97, .92))
b = VERRE.node_tree.nodes['Principled BSDF']
b.inputs['Emission Color'].default_value = (.93, .97, 1, 1)
b.inputs['Emission Strength'].default_value = 1.6
S.world = bpy.data.worlds.new('noir')
S.render.engine = 'CYCLES'
S.cycles.device = 'CPU'
S.cycles.max_bounces = 10
S.cycles.diffuse_bounces = 8
S.cycles.use_denoising = True
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Medium High Contrast'


def camera(p, cible, angle):
    c = bpy.data.cameras.new('c')
    c.lens_unit, c.angle = 'FOV', math.radians(angle)
    o = objet('c', c)
    o.location = p
    o.rotation_euler = (Vector(cible) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    S.camera = o


# ========== lumière par sommet ==========
def cuire_details(echantillons):
    """Chaque face est légèrement rétrécie pendant le calcul, sinon les arêtes collées au mur seraient noires."""
    V, F, K = [], [], []
    for o in details:
        me = o.data
        for f in me.polygons:
            c = f.center
            i = len(V)
            for v in f.vertices:
                V.append(me.vertices[v].co.lerp(c, .14) + f.normal * .0007)
            F.append(list(range(i, len(V))))
    me = bpy.data.meshes.new('details')
    me.from_pydata(V, [], F)
    m = matiere('neutre', (.8, .8, .8))
    me.materials.append(m)
    tous = [(objet('details', me), None)] + [(o, o) for o in sculptures]
    S.cycles.samples = echantillons
    S.render.bake.target = 'VERTEX_COLORS'
    S.render.bake.use_pass_color = False
    res = []
    for o, _ in tous:
        a = o.data.color_attributes.new('cuisson', 'FLOAT_COLOR', 'CORNER')
        o.data.color_attributes.active_color = a
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
        q = np.empty(len(o.data.loops) * 4, np.float32)
        a.data.foreach_get('color', q)
        res.append(q.reshape(-1, 4)[:, :3].copy())
    k = 0
    lum = {}
    for o in details:
        n = len(o.data.loops)
        lum[o.name] = lisser(o.data, res[0][k:k + n])
        if o.name.startswith('corniche'):
            lum[o.name] = regulariser(o, lum[o.name])
        if o.name.startswith(('plinthe', 'cimaise')):
            lum[o.name] = degager_bouts(o, lum[o.name])
        if o.name.startswith('denticules'):            # creux trop étroits pour le calcul
            lum[o.name] = np.maximum(lum[o.name], np.median(lum[o.name], 0) * .45)
        k += n
    for o, r in zip(sculptures, res[1:]):
        lum[o.name] = adoucir(o.data, r)
    bpy.data.objects.remove(tous[0][0], do_unlink=True)
    return lum


def adoucir(me, e, tours=3):
    """Sculptures : moyenne avec les sommets voisins, pour effacer le grain."""
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    a = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get('vertices', a)
    a = a.reshape(-1, 2)
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    _, grp = np.unique(np.round(co.reshape(-1, 3), 5), axis=0, return_inverse=True)   # recoud les coutures de texture
    grp = grp.ravel()
    g, a = grp[vi], grp[a]
    v, p = np.zeros((n, 3)), np.zeros(n)
    np.add.at(v, g, e)
    np.add.at(p, g, 1)
    v /= np.maximum(p, 1)[:, None]
    for _ in range(tours):
        s, c = v * 2, np.full(n, 2.)
        for x, y in ((0, 1), (1, 0)):
            np.add.at(s, a[:, x], v[a[:, y]])
            np.add.at(c, a[:, x], 1)
        v = s / c[:, None]
    return v[g].astype('float32')


def degager_bouts(o, e):
    """Plinthe, cimaise : leurs bouts sont cachés dans l'encadrement de l'arche ; ils prennent la lumière du point voisin."""
    m = o['points']
    vi = np.empty(len(o.data.loops), np.int32)
    o.data.loops.foreach_get('vertex_index', vi)
    face = np.repeat(np.arange(len(o.data.polygons)), 4)
    par = {(f, v): i for i, (f, v) in enumerate(zip(face, vi))}
    fin = vi.max() // m
    r = e.copy()
    for i, (f, v) in enumerate(zip(face, vi)):
        if v // m in (0, fin):
            r[i] = e[par[(f, v + m if v < m else v - m)]] * .85
    return r


def regulariser(o, e, demi=5):
    """Corniche : médiane le long du profil, car certains points tombent juste derrière un denticule."""
    m = o['points']
    vi = np.empty(len(o.data.loops), np.int32)
    o.data.loops.foreach_get('vertex_index', vi)
    face = np.repeat(np.arange(len(o.data.polygons)), 4)
    tr, bande = face // (m - 1), face % (m - 1)
    cote = vi % m - bande                              # 0 ou 1 : bord bas ou haut de la bande
    T = np.zeros((tr.max() + 1, m - 1, 2, 3), 'float32')
    for c in (0, 1):
        for bout in (0, 1):
            s = (cote == c) & ((vi // m == tr) == (bout == 0))
            T[tr[s], bande[s], c] += e[s] / 2
    T = np.median(np.stack([np.roll(T, d, 0) for d in range(-demi, demi + 1)]), 0)
    T = (T + np.roll(T, 1, 0)) / 2                     # valeur au départ de chaque tronçon, continue d'un tronçon à l'autre
    return T[vi // m, bande, cote]


def lisser(me, e, seuil=.85):
    """Moyenne, à chaque sommet, des coins dont les faces ont presque la même orientation."""
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    nf = np.empty(len(me.polygons) * 3, np.float32)
    me.polygons.foreach_get('normal', nf)
    nf = nf.reshape(-1, 3)
    lf = np.repeat(np.arange(len(me.polygons)), [f.loop_total for f in me.polygons])
    par = {}
    for i, v in enumerate(vi):
        par.setdefault(v, []).append(i)
    r = e.copy()
    for ids in par.values():
        N = nf[lf[ids]]
        M = (N @ N.T) > seuil
        r[ids] = (M[:, :, None] * e[ids][None]).sum(1) / M.sum(1)[:, None]
    return r


# ========== export GLB ==========
def tableau(me, lumiere=None, angle=32):
    """Triangles indexés avec normales lissées sous `angle`, repère Three.js."""
    me.calc_loop_triangles()
    bm = bmesh.new()
    bm.from_mesh(me)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(4) < math.radians(angle)
    bm.to_mesh(me)
    bm.free()
    me.calc_loop_triangles()
    nl = len(me.loops)
    vi = np.empty(nl, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)[vi]
    no = np.array([c.vector for c in me.corner_normals], np.float32)
    uvs = []
    for u in me.uv_layers:
        q = np.empty(nl * 2, np.float32)
        u.data.foreach_get('uv', q)
        uvs.append(q.reshape(-1, 2))
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('loops', tri)
    ax = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    col = [ax(co), ax(no)] + uvs
    if lumiere is not None:
        col.append(np.sqrt(np.clip(lumiere / ECH_LUM, 0, 1)))
    return np.concatenate(col, 1), tri


def ecrire_glb(chemin, groupes):
    """groupes : nom → (tableaux, types d'attributs)"""
    bin_, acc, vues, meshes, mats, noeuds = b'', [], [], [], [], []

    def ajoute(a, typ, comp, cible):
        nonlocal bin_
        vues.append(dict(buffer=0, byteOffset=len(bin_), byteLength=a.nbytes, target=cible))
        d = dict(bufferView=len(vues) - 1, componentType=comp, count=len(a), type=typ)
        if typ == 'VEC3':
            d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(d)
        bin_ += a.tobytes() + b'\0' * (-a.nbytes % 4)
        return len(acc) - 1
    for nom, (parts, attrs) in groupes.items():
        A, T, k = [], [], 0
        for a, t in parts:
            A.append(a)
            T.append(t + k)
            k += len(a)
        A, T = np.concatenate(A), np.concatenate(T)
        _, prem, inv = np.unique(np.round(A, 5), axis=0, return_index=True, return_inverse=True)
        A, T = A[prem].astype(np.float32), inv.ravel()[T].astype(np.uint32)
        at, c = {}, 0
        for n, w in attrs:
            at[n] = ajoute(A[:, c:c + w].copy(), 'VEC%d' % w, 5126, 34962)
            c += w
        mats.append(dict(name=nom))
        meshes.append(dict(name=nom, primitives=[dict(attributes=at, indices=ajoute(T, 'SCALAR', 5125, 34963), material=len(mats) - 1)]))
        noeuds.append(dict(name=nom, mesh=len(meshes) - 1))
        print(f'  {nom}: {len(T) // 3} triangles, {len(A)} sommets')
    j = dict(asset=dict(version='2.0', generator='carnet-d-art'), scene=0, scenes=[dict(nodes=list(range(len(noeuds))))], nodes=noeuds,
             meshes=meshes, materials=mats, accessors=acc, bufferViews=vues, buffers=[dict(byteLength=len(bin_))])
    js = json.dumps(j).encode()
    js += b' ' * (-len(js) % 4)
    with open(chemin, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bin_)))
        f.write(struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)


mode, sortie = sys.argv[1], os.path.abspath(sys.argv[2])
os.makedirs(sortie, exist_ok=True)
bpy.context.view_layer.update()
t0 = time.time()
if mode == 'vue':
    S.render.resolution_x, S.render.resolution_y = 1000, 620
    S.cycles.samples = int(sys.argv[3]) if len(sys.argv) > 3 else 24
    for i, (p, c, a) in enumerate((((-6.2, -2.3, 1.65), (4.5, 1, 1.9), 78), ((-3, 0, 1.65), (L / 2, 0, 2.5), 65))):
        camera(p, c, a)
        S.render.filepath = os.path.join(sortie, f'vue{i + 1}.png')
        bpy.ops.render.render(write_still=True)
else:
    N = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
    spp = int(sys.argv[4]) if len(sys.argv) > 4 else 256
    ranger(N)
    im = bpy.data.images.new('lumiere', N, N, float_buffer=True, is_data=True)
    for m in {o.data.materials[0] for o in coque}:
        q = m.node_tree.nodes.new('ShaderNodeTexImage')
        q.image = im
        m.node_tree.nodes.active = q
    bpy.ops.object.select_all(action='DESELECT')
    for o in coque:
        o.data.uv_layers.active = o.data.uv_layers['lumiere']
        o.data.uv_layers['UVMap'].active_render = True
        o.select_set(True)
    bpy.context.view_layer.objects.active = coque[0]
    S.cycles.samples = spp
    S.render.bake.use_pass_color = False
    if mode == 'cuire':                              # « details » garde la lumière des murs déjà calculée
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=5, use_clear=True)
        a = np.empty(N * N * 4, np.float32)
        im.pixels.foreach_get(a)
        np.save(os.path.join(sortie, 'lumiere.npy'), a.reshape(N, N, 4)[::-1, :, :3].astype(np.float16))
    print('coque', round(time.time() - t0), 's')
    lum = cuire_details(spp * 2)
    print('détails', round(time.time() - t0), 's')
    G = {}
    for o in coque:
        q, t = tableau(o.data)
        q[:, 9] = 1 - q[:, 9]                        # v de l'image de lumière, origine en haut
        G.setdefault(o.data.materials[0].name, ([], [('POSITION', 3), ('NORMAL', 3), ('TEXCOORD_0', 2), ('TEXCOORD_1', 2)]))[0].append((q, t))
    for o in details + sculptures:
        q, t = tableau(o.data, lum[o.name], 60 if 'sculpture' in o else 32)
        if 'sculpture' in o:
            q[:, 7] = 1 - q[:, 7]
        G.setdefault('d_' + o.data.materials[0].name, ([], [('POSITION', 3), ('NORMAL', 3), ('TEXCOORD_0', 2), ('_LUM', 3)]))[0].append((q, t))
    G['verre'] = ([tableau(o.data) for o in verres], [('POSITION', 3), ('NORMAL', 3), ('TEXCOORD_0', 2)])
    ecrire_glb(os.path.join(sortie, 'salle.glb'), G)
    json.dump(dict(version=1, id='classique-ivoire', nom='Galerie classique, salle ivoire', yeux=1.65, hauteur=H, rail=RAIL,
                   echelleLumiere=ECH_LUM, depart=dict(x=-5.9, z=1.9, cap=-72),
                   zones=[dict(nom='Salle ivoire', x=[-L / 2, L / 2], z=[-P / 2, P / 2]), dict(nom='Passage', x=[L / 2 - .5, X0 + .5], z=[-R, R]),
                          dict(nom='Salle verte', x=[X0, X0 + LV], z=[-PV / 2, PV / 2])],
                   obstacles=[[round(v, 3) for v in o] for o in obstacles], murs=murs),
              open(os.path.join(sortie, 'salle.json'), 'w'), ensure_ascii=False, indent=1)
print('FINI', round(time.time() - t0), 's')
