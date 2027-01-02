#!/bin/sh
# Calcule l'abbaye et l'installe dans docs/musee/reference/salles/abbaye. Voir README.md.
# usage : scripts/musee/abbaye.sh DOSSIER_DE_TRAVAIL [taille=2048] [échantillons=128]
set -e
ICI=$(cd "$(dirname "$0")" && pwd); S="$ICI/../../docs/musee/reference/salles/abbaye"; T=$1; PY=${PYTHON:-python3}
mkdir -p "$S" "$T"
JOUR=${JOUR:-2.4} "$PY" "$ICI/abbaye.py" cuire "$T" "${2:-2048}" "${3:-128}"
"$PY" "$ICI/debruiter.py" "$T/lumiere.npy" "$T/nette.npy"
"$PY" "$ICI/matieres.py" lumiere "$T/nette.npy" abbaye
${GLTF:-npx --yes @gltf-transform/cli@4} meshopt "$T/salle.glb" "$S/salle.glb"
cp "$T/salle.json" "$S/salle.json"
