"""Bibliothèque de modules du musée : murs, passages, verrières, corniches, lambris, mobilier.

Chaque module est une fonction qui ajoute ses formes à la scène ; `salle.py` les assemble d'après un plan.
Repère Blender : x = longueur, y = largeur, z = haut. À l'export : (x, z, -y), le repère de Three.js.
`coque` reçoit sa lumière dans une image ; `details` et `sculptures`, par sommet.
"""
import bpy, bmesh, json, math, os, random
import numpy as np
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__))
MUSEE = os.path.join(ICI, '..', '..', 'docs', 'musee')
MODELES = os.path.join(MUSEE, 'assets')
TEINTES = json.load(open(os.path.join(MUSEE, 'reference', 'teintes.json')))

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
Z = (0, 0, 1)


# ---------- matières (couleurs utilisées pour les rebonds ; l'aspect final est dans la page) ----------
def matiere(nom, couleur, rugosite=0.8):
    if nom in bpy.data.materials:
        return bpy.data.materials[nom]
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*couleur, 1)
    b.inputs['Roughness'].default_value = rugosite
    return m


STUC = matiere('stuc', (.86, .845, .80), .6)
FER = matiere('fer', (.10, .095, .09), .5)
CUIR = matiere('cuir', (.05, .03, .022), .5)
BRONZE = matiere('bronze', (.09, .07, .05), .5)
SOCLE = matiere('socle', (.74, .72, .67), .6)
BOIS = matiere('bois', (.42, .29, .17), .6)
OMBRE = matiere('ombre', (.02, .02, .02))
VERRE = matiere('verre', (.9, .93, .96))
_b = VERRE.node_tree.nodes['Principled BSDF']
_b.inputs['Emission Color'].default_value = (.93, .97, 1, 1)
_b.inputs['Emission Strength'].default_value = 1.6


def assombrir(hexa):
    """Plafond, rails : la couleur de stuc du plan remplace le blanc pendant le calcul (salles obscures)."""
    c = [(int(hexa[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)]
    STUC.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)


def teinte_mur(nom):
    return matiere('mur_' + nom, TEINTES['murs'][nom]['rebond'])


def teinte_sol(nom):
    return matiere('sol', TEINTES['sols'][nom]['rebond'], .4)


coque, details, sculptures, verres = [], [], [], []
cartes = []               # rectangles (en mètres) à ranger dans l'image de lumière
obstacles = []            # rectangles au sol, repère de la page


ici = ''                  # à quelle salle appartiennent les formes ajoutées (voir pieces.py)


def objet(nom, me):
    o = bpy.data.objects.new(nom, me)
    o['salle'] = ici
    S.collection.objects.link(o)
    return o


UV_SOL = lambda p: (p.x / 2.4, p.y / 2.4)


# ---------- coque : grands plans, une carte de lumière par plan ----------
def plan(nom, contour, mat, vers, uv=None, trou=None, faces=None):
    """Polygone plan. `vers` : point situé du côté visible. `trou` : les quatre derniers points
    bordent une ouverture. `faces` : découpage imposé, pour plusieurs ouvertures."""
    pts = [Vector(p) for p in contour]
    if faces:
        pass
    elif trou is None:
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
    o['ferme'] = ferme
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


def verre(pts):
    me = bpy.data.meshes.new('verre')
    me.from_pydata(pts, [], [(0, 1, 2, 3)])
    if me.polygons[0].normal.z > 0:
        me.flip_normals()
    me.materials.append(VERRE)
    a = me.uv_layers.new(name='UVMap')
    for l in me.loops:
        a.data[l.index].uv = ((0, 0), (1, 0), (1, 1), (0, 1))[l.vertex_index]
    verres.append(objet('verre', me))


JOINT = [(.003, 0), (.003, .045), (0, .045)]     # joint creux sombre au pied des murs contemporains


# ========== ouvertures ==========
def contour(genre, r, naissance):
    """Bord d'un passage, du pied gauche au pied droit : (écart à l'axe, hauteur, direction vers l'ouverture)."""
    if genre != 'arche':
        return [(-r, 0, (1, 0)), (-r, naissance, (1, -1)), (r, naissance, (-1, -1)), (r, 0, (-1, 0))]
    return [(-r, 0, (1, 0))] + [(-r * math.cos(t), naissance + r * math.sin(t), (math.cos(t), -math.sin(t)))
                               for t in np.linspace(0, math.pi, 41)] + [(r, 0, (-1, 0))]


ARCHIVOLTE = [(0, 0), (.045, 0), (.05, .012), (.05, .055), (.035, .065), (.035, .12), (.05, .13), (.06, .15), (.055, .17), (.03, .185), (0, .19)]
CADRE = .19               # largeur de l'encadrement d'un passage


def passage(xa, xb, sol, mur, genre='arche', rayon=1.35, naissance=2.15):
    """Ouverture entre deux salles, du mur est (xa) au mur ouest suivant (xb). genre : arche, porte, ou baie (sans encadrement)."""
    bord, ep = contour(genre, rayon, naissance), xb - xa
    plan('seuil', [(xa, -rayon, 0), (xb, -rayon, 0), (xb, rayon, 0), (xa, rayon, 0)], sol, (xa, 0, 1), UV_SOL)
    if genre == 'baie':
        m = ((xa + xb) / 2, 0, naissance / 2)
        for y in (-rayon, rayon):
            plan('tableau', [(xa, y, 0), (xb, y, 0), (xb, y, naissance), (xa, y, naissance)], mur, m)
            profil('joint', JOINT, [((x, y, 0), (0, -math.copysign(1, y), 0), Z) for x in (xa, xb)], OMBRE)
        plan('tableau', [(xa, -rayon, naissance), (xb, -rayon, naissance), (xb, rayon, naissance), (xa, rayon, naissance)], mur, m)
        return
    profil('intrados', [(0, -.006), (0, .07), (.025, .085), (.025, ep - .085), (0, ep - .07), (0, ep + .006)],   # déborde un peu sur l'archivolte : pas de jour entre les deux
           [((xa, a, z), (0, *n), (1, 0, 0)) for a, z, n in bord], STUC, pas=.3)
    for x, sx in ((xa, -1), (xb, 1)):
        profil('archivolte', ARCHIVOLTE, [((x, a, z), (sx, 0, 0), (0, -n[0], -n[1])) for a, z, n in bord], STUC, pas=.3)
        if genre == 'porte':
            boite('fronton', (x + sx * .045, 0, naissance + CADRE + .03), (.13, 2 * (rayon + CADRE) + .1, .07), STUC, .012, .2)
            continue
        b = boite('cle', (x + sx * .05, 0, naissance + rayon + .12), (.14, .2, .32), STUC, .01)
        for v in b.data.vertices:          # clé en trapèze
            v.co.y *= 1 + (v.co.z - (naissance + rayon + .12)) * .9


def mur_perce(x, d, h, mat, vers, p):
    """Mur d'enfilade avec son ouverture. Il s'arrête sous l'encadrement, sinon son arête affleure."""
    k = 0 if p['genre'] == 'baie' else .04
    bord = [(a - n[0] * k, z - n[1] * k if z else 0) for a, z, n in contour(p['genre'], p['rayon'], p['naissance'])]
    plan('mur arche', [(x, -d, 0)] + [(x, a, z) for a, z in bord] + [(x, d, 0), (x, d, h), (x, -d, h)], mat, vers)


# ========== plafonds ==========
ENCADREMENT = [(-.008, .02), (-.008, -.02), (.02, -.035), (.05, -.04), (.07, -.03), (.10, -.03), (.125, -.055), (.16, -.06), (.18, -.045), (.18, 0)]
DENSITE = dict(verriere=520 / (8.5 * 3.4), lumineux=170 / (2.9 * 3.7))   # lumière du jour, W/m²


def eclairer_jour(c, a, b, puissance, couleur):
    l = bpy.data.lights.new('jour', 'AREA')
    l.shape = 'RECTANGLE'
    l.size, l.size_y, l.energy, l.color = a, b, puissance, couleur
    o = objet('jour', l)
    o.location = c
    o.visible_camera = False


def plafond(cx, l, p, h, genre, a, b, intensite=1):
    """Plafond percé d'une ouverture de 2a × 2b. genre : verriere (à deux pentes) ou lumineux (verre plat)."""
    x0, x1 = cx - l / 2, cx + l / 2
    plan('plafond', [(x0, -p / 2, h), (x1, -p / 2, h), (x1, p / 2, h), (x0, p / 2, h),
                     (cx - a, -b, h), (cx + a, -b, h), (cx + a, b, h), (cx - a, b, h)], STUC, (cx, 0, 1.7), trou=True)
    puits = .75 if genre == 'verriere' else .35
    for (xa, ya), (xb, yb) in (((-a, -b), (a, -b)), ((a, -b), (a, b)), ((a, b), (-a, b)), ((-a, b), (-a, -b))):
        plan('puits', [(cx + xa, ya, h), (cx + xb, yb, h), (cx + xb, yb, h + puits), (cx + xa, ya, h + puits)], STUC, (cx, 0, h + .1))
    e = profil('encadrement', ENCADREMENT, rect_h(cx - a, cx + a, -b, b, h, -1), STUC, True)
    if sum(f.normal.z * f.area for f in e.data.polygons) > 0:
        e.data.flip_normals()
    if genre == 'verriere':
        verriere(cx, a, b, h, puits)
    else:
        verre([(cx - a, -b, h + puits), (cx + a, -b, h + puits), (cx + a, b, h + puits), (cx - a, b, h + puits)])
        nx, ny = max(2, round(2 * a / .75)), max(2, round(2 * b / .95))
        for i in range(1, nx):
            boite('fer', (cx - a + i * 2 * a / nx, 0, h + .31), (.03, 2 * b, .05), FER, .004, .3)
        for i in range(1, ny):
            boite('fer', (cx, -b + i * 2 * b / ny, h + .31), (2 * a, .03, .05), FER, .004, .3)
    m, z = (.15, h + puits - .02) if genre == 'verriere' else (.05, h + .26)
    la, lb = 2 * (a - m), 2 * (b - m)
    eclairer_jour((cx, 0, z), la, lb, DENSITE[genre] * la * lb * intensite, (1, .985, .955) if genre == 'verriere' else (1, .97, .92))


def plafond_bandes(cx, l, p, h, a, b, n, intensite=1, w=.2):
    """Plafond blanc percé de n fentes lumineuses de 2a × 2w, réparties sur 2b. Lumière du jour tamisée."""
    ys = [-p / 2] + [y for i in range(n) for c in [(-b + w + i * 2 * (b - w) / (n - 1)) if n > 1 else 0] for y in (c - w, c + w)] + [p / 2]
    xs = [cx - l / 2, cx - a, cx + a, cx + l / 2]
    k = len(ys)
    plan('plafond', [(x, y, h) for x in xs for y in ys], STUC, (cx, 0, 1.7),
         faces=[(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(3) for j in range(k - 1) if not (i == 1 and j % 2)])
    for y0, y1 in zip(ys[1:-1:2], ys[2:-1:2]):
        c = (cx, (y0 + y1) / 2, h + .1)
        for (xa, ya), (xb, yb) in (((cx - a, y0), (cx + a, y0)), ((cx + a, y0), (cx + a, y1)), ((cx + a, y1), (cx - a, y1)), ((cx - a, y1), (cx - a, y0))):
            plan('puits', [(xa, ya, h), (xb, yb, h), (xb, yb, h + .2), (xa, ya, h + .2)], STUC, c)
        verre([(cx - a, y0, h + .2), (cx + a, y0, h + .2), (cx + a, y1, h + .2), (cx - a, y1, h + .2)])
        eclairer_jour((cx, c[1], h + .16), 2 * a - .04, 2 * w - .04, 4.6 * l * p / n * intensite, (1, .99, .975))


def plafond_nuit(cx, l, p, h, intensite=1):
    """Plafond fermé : une lueur bleutée très basse, pour deviner les volumes sans les éclairer."""
    plan('plafond', [(cx - l / 2, -p / 2, h), (cx + l / 2, -p / 2, h), (cx + l / 2, p / 2, h), (cx - l / 2, p / 2, h)], STUC, (cx, 0, 1.7))
    eclairer_jour((cx, 0, h - .05), l - 1, p - 1, 4.4 * l * p * intensite, (.80, .88, 1))


def filet(x0, x1, y0, y1, h, retrait=.08, largeur=.02, force=16):
    """Liseré doré lumineux au plafond, à quelques centimètres des murs."""
    m = matiere('or', (0, 0, 0))
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (1, .62, .26, 1), force
    a, c, d, e, k = x0 + retrait, x1 - retrait, y0 + retrait, y1 - retrait, largeur / 2
    for xa, xb, ya, yb in ((a - k, c + k, d - k, d + k), (a - k, c + k, e - k, e + k), (a - k, a + k, d + k, e - k), (c - k, c + k, d + k, e - k)):
        detail('filet', [(xa, ya, h - .004), (xa, yb, h - .004), (xb, yb, h - .004), (xb, ya, h - .004)], [(0, 1, 2, 3)], m)


def etoiles(x0, x1, y0, y1, h, nombre, montee=0):
    """Mini-spots au plafond, façon ciel étoilé. montee : 0 = répartition égale, 1 = de plus en plus nombreux vers l'est."""
    hasard, P, V, F = random.Random(nombre), [], [], []
    for _ in range(nombre * 40):
        if len(P) == nombre:
            break
        x, y = x0 + .35 + (x1 - x0 - .7) * hasard.random() ** (1 / (1 + montee)), hasard.uniform(y0 + .35, y1 - .35)
        if all((x - u) ** 2 + (y - v) ** 2 > .2 ** 2 for u, v in P):
            P.append((x, y))
    for x, y in P:
        r, n = .008 + .011 * hasard.random() ** 3, len(V)
        V += [(x + r * math.cos(a), y - r * math.sin(a), h - .003) for a in (i * math.pi / 3 for i in range(6))]
        F.append(tuple(range(n, n + 6)))
    detail('etoiles', V, F, matiere('etoile', (.02, .02, .02)))


def faisceau(x, y, h, rayon, force=1, couleur=(1, .80, .58)):
    """Flaque de lumière au sol, aux bords fondus, qui tombe du plafond."""
    l = bpy.data.lights.new('faisceau', 'SPOT')
    l.spot_size, l.spot_blend, l.shadow_soft_size = 2 * math.atan(rayon / h), 1, .06
    l.energy, l.color = 130 * h * h * force, couleur
    o = objet('faisceau', l)
    o.location = (x, y, h - .06)


def verriere(cx, a, b, h, puits):
    faite = puits + .8 * b / 1.85
    for s in (-1, 1):
        plan('pignon', [(cx + s * a, -b, h + puits), (cx + s * a, b, h + puits), (cx + s * a, 0, h + faite)], STUC, (cx, 0, h + .9))
        verre([(cx - a, s * b, h + puits), (cx + a, s * b, h + puits), (cx + a, 0, h + faite), (cx - a, 0, h + faite)])
    profil('rive', [(0, .5), (.03, .51), (.045, .54), (.045, .60), (.07, .63), (.07, puits)], rect_h(cx - a, cx + a, -b, b, h), STUC, True)
    pente, n = math.atan2(faite - puits, b), 3 * max(2, round(2 * a / 2.2))      # une ferme tous les trois fers
    for i in range(1, n):
        for s in (-1, 1):
            f = boite('fer', (0, 0, 0), (.035 if i % 3 else .06, math.hypot(b, faite - puits), .07), FER, .004, .3)
            f.data.transform(Matrix.Translation((cx - a + i * 2 * a / n, s * b / 2, h + (puits + faite) / 2 - .05)) @ Matrix.Rotation(-s * pente, 4, 'X'))
    for s in (-1, 1):
        for t in (1 / 3, 2 / 3):
            boite('fer', (cx, s * b * (1 - t), h + puits + (faite - puits) * t - .04), (2 * a, .03, .05), FER, .004, .3)
    boite('fer', (cx, 0, h + faite - .06), (2 * a, .09, .11), FER, .006, .3)


# ========== moulures ==========
# corniche : doucine, larmier, et denticules en option
CORNICHE = [(0, -.62), (.02, -.62), (.03, -.60), (.03, -.575), (.012, -.565), (.012, -.43), (.03, -.42), (.04, -.40), (.04, -.305), (.11, -.30), (.115, -.285)]
CORNICHE += [(.115 + .17 * (1 - math.cos(t)), -.285 + .19 * math.sin(t)) for t in np.linspace(.15, math.pi / 2, 7)]
CORNICHE += [(.31, -.095), (.31, -.04), (.33, -.03), (.345, -.012), (.345, 0)]


def corniche(x0, x1, y0, y1, h, dents):
    profil('corniche', CORNICHE, rect_h(x0, x1, y0, y1, h), STUC, True)
    if dents:
        denticules(x0, x1, y0, y1, h)


def denticules(x0, x1, y0, y1, H):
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


PLINTHE = [(.045, 0), (.045, .19), (.036, .205), (.03, .23), (.018, .245), (.012, .27), (0, .28)]
CIMAISE = [(0, -.035), (.014, -.03), (.018, -.012), (.04, 0), (.046, .012), (.04, .026), (.024, .032), (.018, .044), (0, .05)]
PANNEAU = [(0, 0), (.006, .012), (.022, .016), (.03, .028), (.022, .042), (.012, .046), (.012, .056), (0, .064)]


def tour(x0, x1, y0, y1, z, ouest=None, est=None):
    """Chemins qui longent les murs, interrompus aux passages (demi-largeur à laisser libre à l'ouest, à l'est). Renvoie [(chemin, fermé)]."""
    bout = lambda x, r, s, n: ((x, s * r, z), (n, 0, 0), Z)
    so, se, ne, no = rect_h(x0, x1, y0, y1, z)
    if est and ouest:
        return [([bout(x1, est, 1, -1), ne, no, bout(x0, ouest, 1, 1)], False), ([bout(x0, ouest, -1, 1), so, se, bout(x1, est, -1, -1)], False)]
    if est:
        return [([bout(x1, est, 1, -1), ne, no, so, se, bout(x1, est, -1, -1)], False)]
    if ouest:
        return [([bout(x0, ouest, -1, 1), so, se, ne, no, bout(x0, ouest, 1, 1)], False)]
    return [([so, se, ne, no], True)]


def moulure(nom, section, chemins, mat=STUC):
    for c, ferme in chemins:
        profil(nom, section, c, mat, ferme)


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
    profil('panneau', PANNEAU, ch, STUC, True)


def barre(c, longueur, sens, h):
    """Tronçon de rail isolé, au-dessus d'une cloison."""
    boite('rail', (*c, h - .018), (longueur, .045, .036) if sens == 'x' else (.045, longueur, .036), STUC, .003, .4)


def rail(x0, x1, y0, y1, h, retrait, cotes):
    """Rail d'éclairage au plafond (les projecteurs, mobiles, sont posés par la page)."""
    a0, a1, b0, b1 = x0 + retrait, x1 - retrait, y0 + retrait, y1 - retrait
    seul = len(cotes) == 1
    for c in cotes:
        if c in ('nord', 'sud'):
            boite('rail', ((x0 + x1) / 2, b1 if c == 'nord' else b0, h - .018), (a1 - a0, .045, .036), STUC, .003, .4)
        else:
            boite('rail', (a1 if c == 'est' else a0, 0, h - .018), (.045, (y1 - y0) - 3 if seul else b1 - b0, .036), STUC, .003, .4)


def cloison(x, y, longueur, hauteur, epaisseur, sens, mat):
    """Mur libre au milieu d'une salle, accrochable sur ses deux grandes faces."""
    a, b = (longueur / 2, epaisseur / 2) if sens == 'x' else (epaisseur / 2, longueur / 2)
    c = [(x - a, y - b), (x + a, y - b), (x + a, y + b), (x - a, y + b)]
    for (xa, ya), (xb, yb) in zip(c, c[1:] + c[:1]):
        dehors = (x + ((xa + xb) / 2 - x) * 3, y + ((ya + yb) / 2 - y) * 3, 1)
        plan('cloison', [(xa, ya, 0), (xb, yb, 0), (xb, yb, hauteur), (xa, ya, hauteur)], mat, dehors)
    plan('cloison', [(*q, hauteur) for q in c], mat, (x, y, hauteur + 1))
    profil('joint', JOINT, rect_h(x - a, x + a, y - b, y + b, 0, -1), OMBRE, True)
    obstacles.append([x - a, -y - b, x + a, -y + b])


# ========== mobilier ==========
def tourner(objets, x, y):
    for o in objets:
        o.data.transform(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Translation((-x, -y, 0)))


def banc_bois(x, y, longueur=1.9, sens='x'):
    """Banc contemporain : une planche de chêne épaisse sur deux joues."""
    avant = len(details)
    p = boite('planche', (x, y, .415), (longueur, .46, .06), BOIS, .004, .12)
    for q in p.data.uv_layers[0].data:      # le fil du bois suit la longueur
        q.uv = (q.uv.y, q.uv.x)
    for s in (-1, 1):
        boite('joue', (x + s * (longueur / 2 - .22), y, .1925), (.05, .42, .385), BOIS, .003, .08)
    a, b = longueur / 2, .23
    if sens != 'x':
        a, b = b, a
        tourner(details[avant:], x, y)
    obstacles.append([x - a, -y - b, x + a, -y + b])


def banc(x, y, places=3, sens='x'):
    """Banc de cuir à une, deux ou trois assises, le long de x ou de y."""
    avant, demi = len(details), places * .735 / 2
    for i in range(places):
        cx = x + (i - (places - 1) / 2) * .735
        o = boite('assise', (cx, y, .435), (.73, .62, .11), CUIR, .028, .1, 3)
        for v in o.data.vertices:      # léger bombé du coussin
            if v.co.z > .45:
                q = max(0, 1 - ((v.co.x - cx) / .365) ** 2) * max(0, 1 - ((v.co.y - y) / .31) ** 2)
                v.co.z += .014 * q
    boite('cadre banc', (x, y, .36), (2 * demi - .045, .56, .035), BRONZE, .004, .1)
    for s in (-1, 1):
        for t in (-1, 1):
            boite('pied', (x + s * (demi - .1725), y + t * .235, .18), (.04, .04, .36), BRONZE, .004, .06)
        boite('traverse', (x + s * (demi - .1725), y, .02), (.04, .43, .04), BRONZE, .004, .06)
    a, b = demi, .31
    if sens != 'x':
        a, b = b, a
        tourner(details[avant:], x, y)
    obstacles.append([x - a, -y - b, x + a, -y + b])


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
