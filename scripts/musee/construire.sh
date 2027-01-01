#!/bin/sh
# Recalcule la salle de référence et l'installe dans docs/musee/reference. Voir README.md.
# usage : scripts/musee/construire.sh DOSSIER_DE_TRAVAIL [taille=2048] [échantillons=128]
set -e
ICI=$(cd "$(dirname "$0")" && pwd); REF="$ICI/../../docs/musee/reference"; T=$1; PY=${PYTHON:-python3}
"$PY" "$ICI/salle_classique.py" cuire "$T" "${2:-2048}" "${3:-128}"
"$PY" "$ICI/debruiter.py" "$T/lumiere.npy" "$T/lumiere-nette.npy"
"$PY" "$ICI/matieres.py" lumiere "$T/lumiere-nette.npy"
npx --yes @gltf-transform/cli@4 meshopt "$T/salle.glb" "$REF/salle/salle.glb"
cp "$T/salle.json" "$REF/salle/salle.json"
