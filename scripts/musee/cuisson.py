"""Calcul de la lumière (Cycles) et écriture de la salle au format GLB. Utilisé par salle.py."""
import bpy, bmesh, json, math, os, struct, time
import numpy as np
from mathutils import Vector
from modules import S, coque, details, matiere, objet, ranger, sculptures, verres

DECALAGE = (0, 0, 0)      # déplacement appliqué aux formes à l'écriture (pièces et meubles recentrés)
ECH_LUM = 8.0             # lumière par sommet : valeur codée = racine(E / ECH_LUM)


S.world = bpy.data.worlds.new('noir')
S.render.engine = 'CYCLES'
S.cycles.device = 'CPU'
S.cycles.max_bounces = 10
S.cycles.diffuse_bounces = 8
S.cycles.use_denoising = True
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Medium High Contrast'


def photographier(p, sortie, echantillons):
    """Une image fixe par salle, depuis un angle."""
    S.render.resolution_x, S.render.resolution_y = 900, 560
    S.cycles.samples = echantillons
    for i, s in enumerate(p['salles']):
        l, d = s['longueur'] / 2, s['largeur'] / 2
        oeil, cible = Vector((s['cx'] - l + .7, -d + 1, 1.65)), Vector((s['cx'] + l * .7, d * .35, 2))
        c = bpy.data.cameras.new('c')
        c.lens_unit, c.angle = 'FOV', math.radians(80)
        o = objet('c', c)
        o.location = oeil
        o.rotation_euler = (cible - oeil).to_track_quat('-Z', 'Y').to_euler()
        S.camera = o
        S.render.filepath = os.path.join(sortie, f'vue{i + 1}.png')
        bpy.ops.render.render(write_still=True)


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
        if o.name.startswith(('plinthe', 'cimaise')) and not o['ferme']:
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
    col = [ax(co + np.array(DECALAGE, np.float32)), ax(no)] + uvs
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


def cuire(sortie, N, spp, murs=True):
    """Calcule la lumière et écrit salle.glb. murs=False garde la lumière des grandes surfaces déjà calculée."""
    t0 = time.time()
    bpy.context.view_layer.update()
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
    if murs:                              # « details » garde la lumière des murs déjà calculée
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)   # le vide entre les murs guide debruiter.py, qui le comble
        a = np.empty(N * N * 4, np.float32)
        im.pixels.foreach_get(a)
        np.save(os.path.join(sortie, 'lumiere.npy'), a.reshape(N, N, 4)[::-1, :, :3].astype(np.float16))
    print('coque', round(time.time() - t0), 's')
    G = {}
    for o in coque:
        q, t = tableau(o.data)
        q[:, 9] = 1 - q[:, 9]                        # v de l'image de lumière, origine en haut
        G.setdefault(o.data.materials[0].name, ([], [('POSITION', 3), ('NORMAL', 3), ('TEXCOORD_0', 2), ('TEXCOORD_1', 2)]))[0].append((q, t))
    ecrire_details(sortie, spp, G)
    print('détails', round(time.time() - t0), 's')


def ecrire_details(sortie, spp, G=None):
    """Lumière par sommet des détails et des sculptures, puis écriture de salle.glb."""
    G = {} if G is None else G
    lum = cuire_details(spp * 2)
    for o in details + sculptures:
        q, t = tableau(o.data, lum[o.name], 60 if 'sculpture' in o else 32)
        if 'sculpture' in o:
            q[:, 7] = 1 - q[:, 7]
        G.setdefault('d_' + o.data.materials[0].name, ([], [('POSITION', 3), ('NORMAL', 3), ('TEXCOORD_0', 2), ('_LUM', 3)]))[0].append((q, t))
    if verres:
        G['verre'] = ([tableau(o.data) for o in verres], [('POSITION', 3), ('NORMAL', 3), ('TEXCOORD_0', 2)])
    ecrire_glb(os.path.join(sortie, 'salle.glb'), G)
