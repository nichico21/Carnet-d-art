"""Pièces à assembler : chaque pièce est calculée seule, avec 0, 1 ou 2 ouvertures, et la page les met bout à bout.

  python pieces.py piece STYLE TAILLE OUVERTURES SORTIE [taille image] [échantillons]
  python pieces.py passage STYLE SORTIE [taille image] [échantillons]
  python pieces.py meuble STYLE MEUBLE SORTIE [échantillons]

Une ouverture : à l'est ; la page retourne la pièce pour l'avoir à l'ouest. Derrière chaque ouverture, une petite pièce
du même style, calculée mais pas exportée, donne à la lumière du passage sa couleur juste. Voir README.md.
"""
import json, os, sys, time
import numpy as np
import salle as Salle

TAILLES = dict(petite=(6, 6), moyenne=(9, 8), grande=(14, 9))
NOMS = dict(petite='Petite pièce', moyenne='Pièce moyenne', grande='Grande pièce')
BANCS = dict(petite=[0], moyenne=[0], grande=[-3.4, 3.4])      # bancs, et flaques de lumière du style nocturne
ARCHE, BAIE, PORTE = dict(genre='arche', rayon=1.35, naissance=2.15), dict(genre='baie', rayon=1.5, naissance=3.3), dict(genre='baie', rayon=1.3, naissance=3.1)
bouts = lambda g, c, e: dict(largeurs=[g, c, g], ecart=e)
STYLES = dict(
    classique=dict(
        plan=dict(sol='chene', stuc='#f0ece2'), commun=dict(hauteur=4.9, mur='ivoire', denticules=True, passage=ARCHE),
        petite=dict(rail=dict(retrait=1.3), plafond=dict(genre='lumineux', longueur=2.6, largeur=2.6, intensite=1.3), panneaux={c: bouts(.85, 3.2, .25) for c in ('nord', 'sud', 'est', 'ouest')}),
        moyenne=dict(plafond=dict(genre='verriere', longueur=5, largeur=3.2, intensite=1.15),
                     panneaux=dict(nord=bouts(1.9, 3.8, .4), sud=bouts(1.9, 3.8, .4), est=bouts(1.6, 3.4, .4), ouest=bouts(1.6, 3.4, .4))),
        grande=dict(plafond=dict(genre='verriere', longueur=8.8, largeur=3.7), panneaux=dict(nord=4, sud=4, est=bouts(1.75, 3.7, .4), ouest=bouts(1.75, 3.7, .4)))),
    contemporain=dict(
        plan=dict(sol='beton', stuc='#f1f0ed'), commun=dict(style='contemporain', hauteur=4.8, mur='blanc', passage=BAIE),
        petite=dict(rail=dict(retrait=1.3), plafond=dict(genre='bandes', nombre=2, longueur=3, largeur=2.6, intensite=1.15)),
        moyenne=dict(rail=dict(retrait=1.5), plafond=dict(genre='bandes', nombre=2, longueur=5.4, largeur=3.6)),
        grande=dict(rail=dict(retrait=1.6), plafond=dict(genre='bandes', nombre=3, longueur=9.6, largeur=4.2))),
    nocturne=dict(
        plan=dict(sol='beton-nuit', stuc='#3b3d44', eclairage=dict(marge=.3, halo=2.6, objets=.45, fond='#05060a')),
        commun=dict(style='contemporain', hauteur=4.6, mur='nuit', passage=PORTE),
        petite=dict(rail=dict(retrait=1.3), plafond=dict(genre='nuit', intensite=.8, filet=True, etoiles=60)),
        moyenne=dict(rail=dict(retrait=1.5), plafond=dict(genre='nuit', intensite=.9, filet=True, etoiles=110)),
        grande=dict(rail=dict(retrait=1.5), plafond=dict(genre='nuit', filet=True, etoiles=180))))
# meuble : type, place dans la pièce moyenne qui sert au calcul, demi-côté du carré de sol qui reçoit son ombre
MEUBLES = dict(
    banc_cuir=(dict(type='banc', position=[0, 0]), 1.7), banc_chene=(dict(type='banc_bois', position=[0, 0]), 1.7),
    buste=(dict(type='socle', position=[3.82, -3.32], sculpture='marble_bust_01', hauteur=.56, angle=-135), .66),
    cheval=(dict(type='socle', position=[3.82, -3.32], sculpture='horse_statue_01', hauteur=.46, angle=-135), .66))


def piece(style, taille, nom='piece', **plus):
    import copy
    s = copy.deepcopy(dict(STYLES[style]['commun'], **STYLES[style][taille]))
    l, d = TAILLES[taille]
    if style == 'nocturne':
        s['faisceaux'] = [dict(position=[x, 0], rayon=1.5, force=.8 if taille == 'petite' else 1) for x in BANCS[taille]]
    return dict(s, id=nom, nom=NOMS[taille], longueur=l, largeur=d, **plus)


def plan(style, salles, centre):
    teintes = json.load(open(os.path.join(Salle.ICI, '..', '..', 'docs', 'musee', 'reference', 'teintes.json')))
    p = Salle.preparer(dict(STYLES[style]['plan'], id=style, nom=style, depart={}, salles=salles), centre)
    soucis = Salle.verifier(p, teintes)
    if soucis:
        sys.exit('\n'.join(soucis))
    return p


def garder(M, nom):
    """Seules les formes de cette salle reçoivent leur lumière et sont exportées ; les autres restent dans le décor."""
    for liste in (M.coque, M.details, M.sculptures, M.verres):
        liste[:] = [o for o in liste if o['salle'] == nom]
    M.cartes[:] = [c for c in M.cartes if c[0]['salle'] == nom]


def calculer_piece(style, taille, ouvertures, sortie, N, spp, passage=False):
    v = lambda n: piece(style, 'petite', n)
    p = plan(style, ([v('avant')] if ouvertures == 2 else []) + [piece(style, taille)] + ([v('apres')] if ouvertures else []), int(ouvertures == 2))
    murs = Salle.construire(p)
    import cuisson
    import modules as M
    garder(M, 'passage' if passage else 'piece')
    if passage:
        cuisson.DECALAGE = (-(p['salles'][0]['x1'] + Salle.EPAISSEUR / 2), 0, 0)      # milieu du passage sur l'origine, à l'écriture
    cuisson.cuire(sortie, N, spp)
    s = next(q for q in p['salles'] if q['id'] == 'piece')
    f = dict(style=style, taille=taille, ouvertures=ouvertures, longueur=s['longueur'], largeur=s['largeur'], hauteur=s['hauteur'], bancs=BANCS[taille],
             murs={k.split('-', 1)[1]: {a: b for a, b in m.items() if a != 'salle'} for k, m in murs.items() if k.startswith('piece-')})
    if passage:
        f = dict(style=style, passage=s['est'], epaisseur=Salle.EPAISSEUR, **{k: p[k] for k in ('sol', 'stuc', 'eclairage') if k in p}, mur=s['mur'], echelleLumiere=cuisson.ECH_LUM)
    json.dump(f, open(os.path.join(sortie, 'salle.json'), 'w'), ensure_ascii=False)


def calculer_meuble(style, nom, sortie, spp):
    import bpy
    (q, demi), N = MEUBLES[nom], 256
    p = plan(style, [piece(style, 'moyenne', mobilier=[q])], 0)
    Salle.construire(p)
    import cuisson
    import modules as M
    avant = {'rail', 'corniche', 'denticules', 'plinthe', 'cimaise', 'panneau', 'joint', 'fer', 'encadrement', 'rive', 'filet', 'etoiles'}
    M.details[:] = [o for o in M.details if o.name.split('.')[0] not in avant]
    x, y = q['position'][0], -q['position'][1]
    # ombre au sol : la lumière d'un carré de sol avec le meuble, divisée par celle sans le meuble
    me = bpy.data.meshes.new('ombre')
    me.from_pydata([(x + a * demi, y + b * demi, .0008) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)])
    for l, uv in zip(me.uv_layers.new().data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l.uv = uv
    m = M.matiere('patron', (.3, .2, .12))
    me.materials.append(m)
    o = M.objet('ombre', me)
    im = bpy.data.images.new('ombre', N, N, float_buffer=True, is_data=True)
    t = m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = im
    m.node_tree.nodes.active = t

    def sol():
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        M.S.cycles.samples = spp * 4
        M.S.render.bake.use_pass_color, M.S.render.bake.target = False, 'IMAGE_TEXTURES'
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
        a = np.empty(N * N * 4, np.float32)
        im.pixels.foreach_get(a)
        return a.reshape(N, N, 4)[::-1, :, :3].mean(2)
    avec = sol()
    for g in M.details + M.sculptures:
        g.hide_render = True
    sans = sol()
    for g in M.details + M.sculptures:
        g.hide_render = False
    bpy.data.objects.remove(o, do_unlink=True)
    np.save(os.path.join(sortie, 'ombre.npy'), np.stack([avec, sans]))
    M.coque[:], M.verres[:], M.cartes[:] = [], [], []
    cuisson.DECALAGE = (-x, -y, 0)
    bpy.context.view_layer.update()
    cuisson.ecrire_details(sortie, spp)
    o = M.obstacles[-1]
    json.dump(dict(demi=demi, emprise=[round((o[2] - o[0]) / 2, 3), round((o[3] - o[1]) / 2, 3)]), open(os.path.join(sortie, 'salle.json'), 'w'))


if __name__ == '__main__':
    t0, mode, a = time.time(), sys.argv[1], sys.argv[2:]
    n = {'piece': 3, 'passage': 1, 'meuble': 2}[mode]
    sortie, reste = os.path.abspath(a[n]), [int(v) for v in a[n + 1:]]
    os.makedirs(sortie, exist_ok=True)
    if mode == 'piece':
        calculer_piece(a[0], a[1], int(a[2]), sortie, *(reste or [1024, 128]))
    elif mode == 'passage':
        calculer_piece(a[0], 'moyenne', 1, sortie, *(reste or [512, 128]), passage=True)
    else:
        calculer_meuble(a[0], a[1], sortie, *(reste or [128]))
    print('FINI', round(time.time() - t0), 's')
