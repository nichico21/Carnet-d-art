# Musée : fabrication des salles

La page `docs/musee/reference/` affiche des salles dont l'architecture et la lumière du jour sont calculées à l'avance.
Tout ce qui est mobile (œuvres, cadres, cartels, projecteurs, ombres des cadres) est créé par la page.

| Fichier | Rôle |
|---|---|
| `plans/*.json` | une salle ou une enfilade, décrite par un assemblage de modules |
| `modules.py` | les modules : murs, passages, plafonds, corniche, moulures, joint creux, cloison, rail, bancs, socle |
| `salle.py` | lit un plan, le contrôle, assemble les modules |
| `cuisson.py` | calcule la lumière (Blender, sans interface) et écrit `salle.glb` |
| `debruiter.py` | retire le grain du calcul |
| `matieres.py` | fabrique parquet, béton et dorures, réduit les images Poly Haven, code la lumière |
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
| `style` | `classique` (défaut : corniche, plinthe) ou `contemporain` (joint creux, murs nus) |
| `moulures`, `cimaise`, `denticules` | `true` ou `false` ; par défaut : oui, comme `moulures`, non |
| `panneaux` | par mur : un nombre, une liste de largeurs, ou `{ "largeurs": …, "ecart": 0.5 }` ; calculés seuls autour d'un passage |
| `plafond` | `genre` `verriere` (deux pentes) `lumineux` (verre plat), `bandes` (`nombre` de fentes) ou `nuit` (fermé, simple lueur ; `filet` : liseré doré, `etoiles` : nombre de mini-spots, `montee` : plus nombreux vers l'est) ; `longueur`, `largeur`, `intensite` |
| `rail` | `retrait` du mur et `cotes` équipés |
| `passage` | vers la salle suivante : `genre` `arche`, `porte` ou `baie` (sans encadrement), `rayon` (demi-largeur), `naissance` (hauteur des montants) |
| `faisceaux` | flaques de lumière au sol : `position`, `rayon`, `force` |
| `cloisons` | murs libres : `position`, `longueur`, `hauteur`, `epaisseur`, `sens`, `rail` (retrait de chaque face) ; murs nommés `salle-cloison1-nord`… |
| `mobilier` | `banc` (`places` 1 à 3, `sens` x ou z) ; `banc_bois` (`longueur`, `sens`) ; `socle` (`sculpture`, `hauteur`, `angle`) |

Un nouveau module est une fonction de `modules.py`, appelée depuis `construire` dans `salle.py`.

## Ce que lit la page

- `salles/NOM/salle.glb`, `lumiere.webp` : formes et lumière du jour ;
- `salles/NOM/salle.json` : murs nommés `salle-côté` (origine, normale, longueur, panneaux, ouvertures), obstacles, zones de marche, départ ;
- `teintes.json` : couleurs des murs et des sols, avec celle qui sert aux rebonds de lumière ;
- `cadres.json` : profils des cadres ; une famille dorée demande ensuite `python matieres.py cadres`, un cadre uni (`couleur`) ne demande rien ;
- `scenographies/*.json` : l'accrochage, format décrit en tête de `js/scenographie.js`, 12 œuvres au plus par visite ;
- `visites.json` : les salles proposées dans les réglages.

Changer la couleur d'un mur ou la taille d'une salle demande un nouveau calcul. Déplacer une œuvre, non.

Adresse : `?salle=nom` ouvre une salle, `?scenographie=nom` un accrochage précis, `?qualite=legere|moyenne|haute` force la qualité,
`?mesure` affiche la fluidité, `?locale` ouvre la scénographie enregistrée sur l'appareil.

## Licences

Sculptures `marble_bust_01`, `horse_statue_01`, images `brown_leather`, `painted_plaster_wall`, `oak_veneer_01` : Poly Haven, CC0.
Images des œuvres : Wikimedia Commons, peintures du domaine public. Le reste est produit par ces scripts.

## Salles obscures

Un plan peut porter `eclairage` (voir `plans/nocturne.json`) ; `stuc` devient alors la couleur du plafond pendant le calcul aussi.

- `marge` : débord du projecteur autour de l'œuvre, en mètres (0,55 ailleurs) ;
- `halo` : force de la lueur derrière les cadres ;
- `objets` : lumière reçue par les cadres, cartels et projecteurs (1 ailleurs) ;
- `fond` : couleur derrière la salle.

## L'éditeur d'accrochage

`docs/musee/reference/js/editeur.js` (gestes et panneaux) et `js/collection.js` (règles, sans affichage, testées par
`scripts/tests/musee-collection.test.mjs`). Un musée composé est une scénographie avec en plus `id`, `nom`, `musique` et
`teintes: { murs: { <teinte d'origine>: <teinte choisie> }, plafond, sol }`. Il est gardé dans le navigateur (`localStorage`,
clé `musee.miens`) à chaque changement ; `?mien=<id>` le visite, `&editer` l'ouvre en modification.

- Repeindre ne demande aucun calcul : la lumière précalculée ne contient pas la couleur du mur, seulement son léger rebond.
  Les couleurs proposées sont dans `teintes.json` ; chaque zone de `salle.json` nomme sa teinte d'origine.
- Dans nos cinq salles, le mobilier et la forme ont leurs ombres dans la lumière précalculée : ils ne se changent pas. Pour
  les choisir, il faut un musée composé pièce par pièce (ci-dessous).
- Les reliefs des moulures sont recopiés dans `recul()` (`scenographie.js`) : à mettre à jour avec `CIMAISE` et `PANNEAU`.
- Une œuvre qui a une copie locale dans `oeuvres/` a aussi sa vignette (260 px) dans `oeuvres/vignettes/`.

## Le musée pièce par pièce

Un musée composé a `salle: 'compose'` et `batiment: { style, pieces: [{ id, taille, banc, sculpture }] }`. `js/pieces.js` en fait
une description de salle ordinaire (zones, murs, obstacles), plus la liste des éléments à poser ; `principal.js` les pose
(`batir`). Règles testées par `scripts/tests/musee-pieces.test.mjs`.

- Éléments dans `docs/musee/reference/pieces/<style>/` : 3 tailles × 0, 1 ou 2 ouvertures, un passage, 4 meubles. Ils sont
  modelés par `pieces.py` et tous calculés par `PYTHON=… sh scripts/musee/pieces.sh DOSSIER_DE_TRAVAIL`, qui écrit aussi
  `pieces.json`. Ajouter un filtre (« nocturne », « buste ») n'en recalcule qu'une partie.
- Les pièces s'alignent d'ouest en est. Une pièce à une ouverture est calculée ouverte à l'est ; en bout de musée, elle est
  retournée. Le dessin du sol suit la position dans le musée, pas la pièce.
- Un meuble a sa propre ombre (`ombre.webp`), multipliée sur le sol : il se change sans rien recalculer.
- Douze œuvres éclairées par pièce (un lot de projecteurs chacune, `creerLot`), 36 en tout, 6 pièces au plus.
- `regard()` ne fait dessiner que ce que les portes laissent voir. Au-delà de 16 œuvres, les images des pièces lointaines
  sont rendues, puis rechargées en approchant.
- Les couleurs d'un musée composé sont rangées par pièce (`teintes.murs.<id de la pièce>`).

## L'abbaye

La salle des moines ne suit pas un plan de `plans/` : ses voûtes sont modelées par `abbaye.py`, et tout se calcule avec
`PYTHON=… sh scripts/musee/abbaye.sh DOSSIER_DE_TRAVAIL`. Aperçu en images fixes : `abbaye.py vue`.

- Un mur par travée, pour qu'aucune œuvre ne passe sous une console. Les projecteurs ne sont pas dessinés (`eclairage.projecteurs: false`).
- `pierre.py` prépare les images de pierre et de dallage (Poly Haven, CC0 : `sandstone_blocks_08`, `floor_tiles_04`).
  Une teinte avec `images` est une maçonnerie : l'éditeur en change la couleur, les pierres restent.
- Les voûtes et les colonnes ont leur lumière par sommet : des points sont placés juste au ras des nervures, sinon leur ombre bave.
- Le vitrail est une image (`vitrail`, dessinée par `pierre.py`) posée sur toute la baie ; `dessuyer` adoucit la lumière des alcôves.
- `JOUR` (2,4) règle la force du jour dans le calcul.

## Les ambiances musicales

`docs/musee/reference/ambiances.json` liste les morceaux (œuvre, interprète, licence, page source) et dit lequel accompagne chaque
salle ou style ; sans indication, c'est le premier. `js/musique.js` choisit et joue (fondus, silence quand la page est cachée).
Dans nos visites, le choix fait dans les réglages est retenu par salle (`musee.musiques`, dans le navigateur).
Un musée composé garde `musique` : `false`, ou le nom d'un morceau. Le crédit affiché dans les réglages suit le morceau joué.

Ajouter un morceau : vérifier les **deux** droits (œuvre et enregistrement) sur la page source, accepter seulement domaine public,
CC0, CC BY ou CC BY-SA (jamais NC ni ND), puis `sh scripts/musee/musique.sh ENTREE docs/musee/reference/musiques/NOM.mp3`.
« Lumière blanche » est originale : `python nappe.py nappe.wav`, puis `musique.sh` avec `boucle`.

## Le musée dans l'application

`src/components/musee/MuseeVirtuel.tsx` affiche la page du musée en plein écran (react-native-webview) et ouvre la fiche complète d'une œuvre par-dessus. Les échanges entre l'application et la page sont décrits dans `src/musee/pont.ts` et `docs/musee/reference/js/application.js`. Une application installée avant l'ajout de react-native-webview n'en a pas la partie native : le musée s'y ouvre dans le navigateur.

Les vues de l'accueil sont dans `assets/musee/`, une par salle de `visites.json` (un test le vérifie) ; une nouvelle salle s'ajoute aussi dans `src/musee/salles.ts`. Les musées créés sont propres à chaque navigateur ou application : « Changer d'appareil », dans les réglages, permet de les copier de l'un à l'autre.
