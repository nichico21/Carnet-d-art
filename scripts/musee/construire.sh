#!/bin/sh
# Calcule une salle d'après son plan et l'installe dans docs/musee/reference/salles. Voir README.md.
# usage : scripts/musee/construire.sh PLAN DOSSIER_DE_TRAVAIL [taille=2048] [échantillons=128]
# avec DEJA=1 : installe une salle déjà calculée dans DOSSIER_DE_TRAVAIL
set -e
ICI=$(cd "$(dirname "$0")" && pwd); S="$ICI/../../docs/musee/reference/salles/$1"; T=$2; PY=${PYTHON:-python3}
[ -n "$DEJA" ] || "$PY" "$ICI/salle.py" cuire "$1" "$T" "${3:-2048}" "${4:-128}"
mkdir -p "$S"
"$PY" "$ICI/debruiter.py" "$T/lumiere.npy" "$T/lumiere-nette.npy"
"$PY" "$ICI/matieres.py" lumiere "$T/lumiere-nette.npy" "$1"
${GLTF:-npx --yes @gltf-transform/cli@4} meshopt "$T/salle.glb" "$S/salle.glb"
cp "$T/salle.json" "$S/salle.json"
