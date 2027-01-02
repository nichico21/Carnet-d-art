"""Assemble une salle (ou une enfilade) d'après son plan, puis calcule sa lumière.

  python salle.py verifier PLAN                               contrôle le plan, sans rien calculer
  python salle.py vue PLAN SORTIE [échantillons]              aperçu rapide : une image fixe par salle
  python salle.py details PLAN SORTIE [taille] [échant.]      refait tout sauf la lumière des murs, sol et plafond
  python salle.py cuire PLAN SORTIE [taille] [échant.]        salle.glb (non compressé), lumiere.npy, salle.json

PLAN : nom d'un fichier de plans/, sans « .json ». Format décrit dans README.md. Python avec `bpy`.
Rien de mobile n'est calculé ici : œuvres, cadres et leurs projecteurs sont posés par la page.
"""
import json, os, sys, time

ICI = os.path.dirname(os.path.abspath(__file__))
EPAISSEUR = .6
PASSAGE = dict(genre='arche', rayon=1.35, naissance=2.15)


def lire(nom):
    """Lit un plan, complète les valeurs absentes et place les salles d'ouest en est, la première centrée sur l'origine."""
    return preparer(json.load(open(os.path.join(ICI, 'plans', nom + '.json'))))


def preparer(p, centre=0):
    """centre : rang de la salle placée sur l'origine."""
    x = -p['salles'][centre]['longueur'] / 2 - sum(s['longueur'] + EPAISSEUR for s in p['salles'][:centre])
    for i, s in enumerate(p['salles']):
        moderne = s.setdefault('style', 'classique') == 'contemporain'
        s.setdefault('moulures', not moderne)
        s.setdefault('denticules', False)
        s.setdefault('cimaise', s['moulures'])
        s.setdefault('panneaux', {})
        s.setdefault('mobilier', [])
        s.setdefault('faisceaux', [])
        if s['plafond']['genre'] == 'nuit':
            s['plafond'].update(longueur=0, largeur=0)
        for c in s.setdefault('cloisons', []):
            for k, v in dict(sens='x', epaisseur=.4, hauteur=s['hauteur'] - 1.4, rail=[1.4, 1.4]).items():
                c.setdefault(k, v)
        s['rail'] = dict(dict(retrait=1.75, cotes=['nord', 'sud', 'est', 'ouest']), **s.get('rail', {}))
        s['x0'] = x
        s['x1'] = s['x0'] + s['longueur']
        s['cx'] = (s['x0'] + s['x1']) / 2
        x = s['x1'] + EPAISSEUR
        s['ouest'] = p['salles'][i - 1]['est'] if i else None
        s['est'] = dict(PASSAGE, **s.get('passage', {})) if i < len(p['salles']) - 1 else None
    return p


def travees(longueur, panneaux, ecart):
    """Répartit les panneaux d'un mur : un nombre (largeurs égales) ou la liste des largeurs."""
    if isinstance(panneaux, int):
        panneaux = [(longueur - .7 - ecart * (panneaux - 1)) / panneaux] * panneaux
    x, r = -(sum(panneaux) + ecart * (len(panneaux) - 1)) / 2, []
    for w in panneaux:
        r.append((round(x + w / 2, 3), round(w, 3)))
        x += w + ecart
    return r


def murs_de(s):
    """Les quatre murs d'une salle : nom → centre au sol, normale (repère Blender), longueur, panneaux, ouverture."""
    l, p, r = s['longueur'], s['largeur'], {}
    for nom, c, n, long_, trou in (('nord', (s['cx'], p / 2), (0, -1), l, None), ('sud', (s['cx'], -p / 2), (0, 1), l, None),
                                   ('ouest', (s['x0'], 0), (1, 0), p, s['ouest']), ('est', (s['x1'], 0), (-1, 0), p, s['est'])):
        if trou:
            bord = trou['rayon'] + (0 if trou['genre'] == 'baie' else .19)
            reste = long_ / 2 - bord
            t = [(sg * (bord + reste / 2), reste - .75) for sg in (-1, 1)] if reste > 1.35 else []
        else:
            d = s['panneaux'].get(nom, max(1, round(long_ / 3.3)))
            d = d if isinstance(d, dict) else dict(largeurs=d)
            t = travees(long_, d['largeurs'], d.get('ecart', .5))
        r[nom] = dict(c=c, n=n, longueur=long_, panneaux=t, trou=trou)
    return r


def verifier(p, teintes):
    soucis = []
    dire = lambda s, t: soucis.append(f"{s['id']} : {t}")
    if teintes['sols'].get(p['sol']) is None:
        soucis.append(f"sol « {p['sol']} » inconnu")
    for s in p['salles']:
        if s['mur'] not in teintes['murs']:
            dire(s, f"teinte « {s['mur']} » inconnue")
        o = s['plafond']
        a, b, t = o['longueur'] / 2, o['largeur'] / 2, s['rail']['retrait']
        if a + .2 > s['longueur'] / 2 - .4 or b + .2 > s['largeur'] / 2 - .4:
            dire(s, 'ouverture du plafond trop grande')
        c = s['rail']['cotes']
        if ({'nord', 'sud'} & set(c) and b + .19 > s['largeur'] / 2 - t) or ({'est', 'ouest'} & set(c) and a + .19 > s['longueur'] / 2 - t):
            dire(s, 'le rail passe sous l’ouverture du plafond')
        for e in (s['est'], s['ouest']):
            if not e:
                continue
            haut = e['naissance'] + (e['rayon'] + .28 if e['genre'] == 'arche' else .3)
            if haut > s['hauteur'] - (.64 if s['style'] == 'classique' else 0):
                dire(s, 'passage trop haut')
            if e['rayon'] + .25 > s['largeur'] / 2:
                dire(s, 'passage trop large')
        for nom, m in murs_de(s).items():
            for x, w in m['panneaux']:
                if w < .5 or abs(x) + w / 2 > m['longueur'] / 2 - .05:
                    dire(s, f'panneaux du mur {nom} : ne tiennent pas')
                    break
        for q in s['mobilier'] + [dict(c, type='cloison') for c in s['cloisons']]:
            x, z = q['position']
            dx, dz = (.3, .3)
            if q['type'] != 'socle':
                dx, dz = dict(banc=(q.get('places', 3) * .3675, .31), banc_bois=(q.get('longueur', 1.9) / 2, .23), cloison=(q.get('longueur', 0) / 2, q.get('epaisseur', 0) / 2))[q['type']]
                if q.get('sens', 'x') == 'z':
                    dx, dz = dz, dx
            if abs(x) + dx > s['longueur'] / 2 or abs(z) + dz > s['largeur'] / 2:
                dire(s, f"{q['type']} hors de la salle")
            for e, cote in ((s['est'], 1), (s['ouest'], -1)):       # un mètre libre devant les passages
                if e and x * cote + dx > s['longueur'] / 2 - 1 and abs(z) - dz < e['rayon']:
                    dire(s, f"{q['type']} devant un passage")
    return soucis


def construire(p):
    import math
    import modules as M
    sol = M.teinte_sol(p['sol'])
    if 'eclairage' in p:
        M.assombrir(p['stuc'])
    murs = {}
    for s in p['salles']:
        M.ici = s['id']
        x0, x1, cx, l, d, h = s['x0'], s['x1'], s['cx'], s['longueur'], s['largeur'], s['hauteur']
        mur, vers, y0, y1 = M.teinte_mur(s['mur']), (cx, 0, 1.7), -d / 2, d / 2
        M.plan('sol', [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], sol, vers, M.UV_SOL)
        for y in (y0, y1):
            M.plan('mur', [(x0, y, 0), (x1, y, 0), (x1, y, h), (x0, y, h)], mur, vers)
        for x, trou in ((x0, s['ouest']), (x1, s['est'])):
            if trou:
                M.mur_perce(x, d / 2, h, mur, vers, trou)
            else:
                M.plan('mur', [(x, y0, 0), (x, y1, 0), (x, y1, h), (x, y0, h)], mur, vers)
        o = s['plafond']
        if o['genre'] == 'bandes':
            M.plafond_bandes(cx, l, d, h, o['longueur'] / 2, o['largeur'] / 2, o['nombre'], o.get('intensite', 1))
        elif o['genre'] == 'nuit':
            M.plafond_nuit(cx, l, d, h, o.get('intensite', 1))
            if o.get('filet'):
                M.filet(x0, x1, y0, y1, h)
            if o.get('etoiles'):
                M.etoiles(x0, x1, y0, y1, h, o['etoiles'], o.get('montee', 0))
        else:
            M.plafond(cx, l, d, h, o['genre'], o['longueur'] / 2, o['largeur'] / 2, o.get('intensite', 1))
        if s['est']:
            M.ici = 'passage'
            M.passage(x1, x1 + EPAISSEUR, sol, mur, **s['est'])
            M.ici = s['id']
        moderne = s['style'] == 'contemporain'
        if not moderne:
            M.corniche(x0, x1, y0, y1, h, s['denticules'])
        t = s['rail']['retrait']
        M.rail(x0, x1, y0, y1, h, t, s['rail']['cotes'])
        r = [e['rayon'] + (0 if e['genre'] == 'baie' else .163) if e else None for e in (s['ouest'], s['est'])]
        if moderne:
            M.moulure('joint', M.JOINT, M.tour(x0, x1, y0, y1, 0, *r), M.OMBRE)
        else:
            M.moulure('plinthe', M.PLINTHE, M.tour(x0, x1, y0, y1, 0, *r))
        if s['cimaise']:
            M.moulure('cimaise', M.CIMAISE, M.tour(x0, x1, y0, y1, .78, *r))
        for nom, m in murs_de(s).items():
            (a, b), (nx, ny) = m['c'], m['n']
            if s['moulures']:
                R = M.repere((a, b, 0), nx, ny)
                for x, w in m['panneaux']:
                    M.panneau(R, x, w, .95, h - .88)
                    M.panneau(R, x, w, .36, .68)
            trou = m['trou']
            murs[f"{s['id']}-{nom}"] = dict(
                salle=s['id'], origine=[a, 0, -b], normale=[nx, 0, -ny], longueur=m['longueur'], hauteur=h, plafond=h, rail=t,
                panneaux=[dict(x=x, largeur=w) for x, w in m['panneaux']] if s['moulures'] else [], accroche=[.2, round(h - .35, 3)] if moderne else [.35, round(h - .9, 3)],
                ouvertures=[dict(x=0, largeur=round(2 * (trou['rayon'] + .19), 3))] if trou else [])
        for i, c in enumerate(s['cloisons']):
            x, y, long_ = cx + c['position'][0], -c['position'][1], c['longueur']
            M.cloison(x, y, long_, c['hauteur'], c['epaisseur'], c['sens'], mur)
            for nom, sg, t in zip(('nord', 'sud') if c['sens'] == 'x' else ('est', 'ouest'), (1, -1), c['rail']):
                n = (0, sg) if c['sens'] == 'x' else (sg, 0)
                e = c['epaisseur'] / 2
                murs[f"{s['id']}-cloison{i + 1}-{nom}"] = dict(
                    salle=s['id'], origine=[x + n[0] * e, 0, -(y + n[1] * e)], normale=[n[0], 0, -n[1]], longueur=long_, hauteur=c['hauteur'],
                    plafond=h, rail=t, panneaux=[], accroche=[.2, round(c['hauteur'] - .2, 3)], ouvertures=[])
                # inutile si le rail de la salle passe déjà au même endroit
                px, py, rs = x + n[0] * (e + t) - cx, y + n[1] * (e + t), s['rail']['retrait']
                if abs((l / 2 if n[0] else d / 2) - rs - abs(px if n[0] else py)) > .06:
                    M.barre((cx + px, py), long_ * .6, c['sens'], h)
        for f in s['faisceaux']:
            M.faisceau(cx + f['position'][0], -f['position'][1], h, f['rayon'], f.get('force', 1))
        for q in s['mobilier']:
            x, y = cx + q['position'][0], -q['position'][1]
            if q['type'] == 'banc':
                M.banc(x, y, q.get('places', 3), q.get('sens', 'x'))
            elif q['type'] == 'banc_bois':
                M.banc_bois(x, y, q.get('longueur', 1.9), q.get('sens', 'x'))
            else:
                M.socle(x, y, q['sculpture'], q['hauteur'], math.radians(q.get('angle', 0)))
    return murs


def fiche(p, murs, obstacles, ech):
    zones = []
    for s in p['salles']:
        zones.append(dict(nom=s['nom'], teinte=s['mur'], x=[s['x0'], s['x1']], z=[-s['largeur'] / 2, s['largeur'] / 2]))
        if s['est']:
            zones.append(dict(nom='Passage', passage=True, x=[s['x1'] - .5, s['x1'] + EPAISSEUR + .5], z=[-s['est']['rayon'], s['est']['rayon']]))
    return dict(version=2, id=p['id'], nom=p['nom'], **({'eclairage': p['eclairage']} if 'eclairage' in p else {}), yeux=1.65, echelleLumiere=ech, sol=p['sol'], stuc=p.get('stuc', '#f0ece2'), depart=p['depart'],
                zones=zones, obstacles=[[round(v, 3) for v in o] for o in obstacles], murs=murs)


def main():
    mode, p = sys.argv[1], lire(sys.argv[2])
    teintes = json.load(open(os.path.join(ICI, '..', '..', 'docs', 'musee', 'reference', 'teintes.json')))
    soucis = verifier(p, teintes)
    print('\n'.join(soucis) if soucis else f"plan {p['id']} : correct")
    if soucis or mode == 'verifier':
        sys.exit(1 if soucis else 0)
    sortie = os.path.abspath(sys.argv[3])
    nombre = lambda i, d: int(sys.argv[i]) if len(sys.argv) > i else d
    os.makedirs(sortie, exist_ok=True)
    murs = construire(p)
    import cuisson
    import modules as M
    t0 = time.time()
    if mode == 'vue':
        cuisson.photographier(p, sortie, nombre(4, 24))
    else:
        cuisson.cuire(sortie, nombre(4, 2048), nombre(5, 128), mode == 'cuire')
        json.dump(fiche(p, murs, M.obstacles, cuisson.ECH_LUM), open(os.path.join(sortie, 'salle.json'), 'w'), ensure_ascii=False, indent=1)
    print('FINI', round(time.time() - t0), 's')


if __name__ == '__main__':
    main()
