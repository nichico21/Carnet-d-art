# Musée : fabrication des salles

La page `docs/musee/reference/` affiche des salles dont l'architecture et la lumière du jour sont calculées à l'avance.
Tout ce qui est mobile (œuvres, cadres, cartels, projecteurs, ombres des cadres) est créé par la page.

| Fichier | Rôle |
|---|---|
| `plans/*.json` | une salle ou une enfilade, décrite par un assemblage de modules |
| `modules.py` | les modules : murs, passages, plafonds, corniche, moulures, rail, banc, socle |
| `salle.py` | lit un plan, le contrôle, assemble les modules |
| `cuisson.py` | calcule la lumière (Blender, sans interface) et écrit `salle.glb` |
| `debruiter.py` | retire le grain du calcul |
| `matieres.py` | fabrique parquet et dorures, réduit les images Poly Haven, code la lumière |
| `construire.sh` | enchaîne calcul, nettoyage, compression et installation |

Préparation : Python 3.13, puis `pip install bpy numpy opencv-python-headless` (environ 1 Go).

## Ajouter une salle

1. Écrire `plans/ma-salle.json`, puis `python salle.py verifier ma-salle` (immédiat, sans Blender).
2. Aperçu : `python salle.py vue ma-salle DOSSIER` (moins d'une minute, une image par salle).
3. Calcul définitif : `construire.sh ma-salle DOSSIER` (environ 10 minutes sur 4 cœurs).
4. Écrire son accrochage dans `docs/musee/reference/scenographies/`, puis l'ajouter à `visites.json` pour qu'elle apparaisse dans les réglages.
5. `node --test scripts/tests/musee-*.mjs` contrôle l'accrochage et vérifie que la salle se traverse.

## Format d'un plan

Longueurs en mètres. Les salles se suivent d'ouest en est ; la première est centrée sur l'origine.
Positions `[x, z]` : depuis le centre de la salle, x vers l'est, z vers le sud.

| Clé | Valeurs |
|---|---|
| `sol` | une teinte de `sols` dans `teintes.json`, commune à toute l'enfilade |
| `depart` | `x`, `z`, `cap` en degrés (0 = nord, -90 = est) |
| `salles[].longueur`, `largeur`, `hauteur` | dimensions intérieures |
| `salles[].mur` | une teinte de `murs` dans `teintes.json` |
| `moulures`, `cimaise`, `denticules` | `true` ou `false` ; par défaut : oui, comme `moulures`, non |
| `panneaux` | par mur : un nombre, une liste de largeurs, ou `{ "largeurs": …, "ecart": 0.5 }` ; calculés seuls autour d'un passage |
| `plafond` | `genre` `verriere` (deux pentes) ou `lumineux` (verre plat), `longueur`, `largeur`, `intensite` |
| `rail` | `retrait` du mur et `cotes` équipés |
| `passage` | vers la salle suivante : `genre` `arche` ou `porte`, `rayon` (demi-largeur), `naissance` (hauteur des montants) |
| `mobilier` | `banc` (`places` 1 à 3, `sens` x ou z) ; `socle` (`sculpture`, `hauteur`, `angle`) |

Un nouveau module est une fonction de `modules.py`, appelée depuis `construire` dans `salle.py`.

## Ce que lit la page

- `salles/NOM/salle.glb`, `lumiere.webp` : formes et lumière du jour ;
- `salles/NOM/salle.json` : murs nommés `salle-côté` (origine, normale, longueur, panneaux, ouvertures), obstacles, zones de marche, départ ;
- `teintes.json` : couleurs des murs et des sols, avec celle qui sert aux rebonds de lumière ;
- `cadres.json` : profils des cadres ; ajouter une famille ici puis lancer `python matieres.py cadres` ;
- `scenographies/*.json` : l'accrochage, format décrit en tête de `js/scenographie.js`, 12 œuvres au plus par visite ;
- `visites.json` : les salles proposées dans les réglages.

Changer la couleur d'un mur ou la taille d'une salle demande un nouveau calcul. Déplacer une œuvre, non.

Adresse : `?salle=nom` ouvre une salle, `?scenographie=nom` un accrochage précis, `?qualite=legere|moyenne|haute` force la qualité,
`?mesure` affiche la fluidité, `?locale` ouvre la scénographie enregistrée sur l'appareil.

## Licences

Sculptures `marble_bust_01`, `horse_statue_01`, images `brown_leather`, `painted_plaster_wall` : Poly Haven, CC0.
Images des œuvres : Wikimedia Commons, peintures du domaine public. Le reste est produit par ces scripts.
