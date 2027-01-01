# Musée : fabrication des salles

La page `docs/musee/reference/` affiche une salle dont l'architecture et la lumière du jour sont calculées à l'avance.
Tout ce qui est mobile (œuvres, cadres, cartels, projecteurs, ombres des cadres) est créé par la page.

| Fichier | Rôle |
|---|---|
| `salle_classique.py` | modélise la galerie classique et calcule sa lumière (Blender, sans interface) |
| `debruiter.py` | retire le grain du calcul |
| `matieres.py` | fabrique parquet et dorures, réduit les images Poly Haven, code la lumière |
| `construire.sh` | enchaîne calcul, nettoyage, compression et installation |

Préparation : Python 3.13, puis `pip install bpy numpy opencv-python-headless` (environ 1 Go).

Aperçu sans tout recalculer : `python salle_classique.py vue DOSSIER`.
Salle complète : `construire.sh DOSSIER` (environ 10 minutes sur 4 cœurs).

## Ce que lit la page

- `salle/salle.glb`, `salle/lumiere.webp` : formes et lumière du jour ;
- `salle/salle.json` : murs (origine, normale, longueur), obstacles, zones de marche, départ de la visite ;
- `cadres.json` : profils des cadres ; ajouter une famille ici puis lancer `python matieres.py cadres` ;
- `scenographies/*.json` : l'accrochage. Le format est décrit en tête de `js/scenographie.js`.

Changer la couleur d'un mur ou la taille de la salle demande un nouveau calcul. Déplacer une œuvre, non.

Adresse : `?qualite=legere|moyenne|haute` force la qualité, `?mesure` affiche la fluidité, `?scenographie=nom` choisit l'accrochage,
`?locale` ouvre la scénographie enregistrée sur l'appareil.

## Licences

Sculptures `marble_bust_01`, `horse_statue_01`, images `brown_leather`, `painted_plaster_wall` : Poly Haven, CC0.
Images des œuvres : Wikimedia Commons, peintures du domaine public. Le reste est produit par ces scripts.
