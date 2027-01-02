#!/bin/sh
# Calcule toutes les pièces à assembler et les installe dans docs/musee/reference/pieces. Voir README.md.
# usage : scripts/musee/pieces.sh DOSSIER_DE_TRAVAIL [échantillons=256] [filtre, ex. « nocturne » ou « buste »] [échelle des images=1]
# Un élément déjà calculé dans DOSSIER_DE_TRAVAIL n'est pas refait : effacer son dossier pour le recalculer.
# Variables : PYTHON (avec bpy), GLTF (gltf-transform), PARALLELE (calculs en même temps, 1 par défaut).
set -e
ICI=$(cd "$(dirname "$0")" && pwd); T=$1; E=${2:-256}; F=${3:-.}; K=${4:-1}; PY=${PYTHON:-python3}; D="$ICI/../../docs/musee/reference/pieces"
export ICI T E K PY D GLTF
mkdir -p "$T"
for s in contemporain nocturne classique; do
  for t in petite:1024 moyenne:1280 grande:1792; do for n in 0 1 2; do echo "piece $s ${t%:*} $n ${t#*:}"; done; done
  echo "passage $s - - 384"
  for m in banc_cuir banc_chene buste cheval; do echo "meuble $s $m - 0"; done
done | grep -E "$F" | xargs -P "${PARALLELE:-1}" -L 1 sh -c '
  set -e; N=$(python3 -c "print(int($4*$K))")
  case $0 in piece) c="$1-$2-$3"; d="$1/$2-$3"; a="piece $1 $2 $3";; passage) c="$1-passage"; d="$1/passage"; a="passage $1";; meuble) c="$1-$2"; d="$1/$2"; a="meuble $1 $2";; esac
  q="$T/$c"; mkdir -p "$D/$d"
  if [ ! -f "$q/fait" ]; then
    if [ "$0" = meuble ]; then "$PY" "$ICI/pieces.py" $a "$q" "$E"; else "$PY" "$ICI/pieces.py" $a "$q" "$N" "$E"; "$PY" "$ICI/debruiter.py" "$q/lumiere.npy" "$q/nette.npy"; fi > "$q.log" 2>&1
    touch "$q/fait"
  fi
  if [ "$0" = meuble ]; then "$PY" "$ICI/matieres.py" ombre "$q/ombre.npy" "$d"; else "$PY" "$ICI/matieres.py" lumiere "$q/nette.npy" "../pieces/$d"; fi >> "$q.log"
  ${GLTF:-npx --yes @gltf-transform/cli@4} meshopt "$q/salle.glb" "$D/$d/salle.glb" >> "$q.log" 2>&1
  echo "$c $(grep FINI "$q.log")"'
"$PY" - "$T" "$D/pieces.json" <<'P'
import glob, json, os, sys
r = {}
for f in sorted(glob.glob(sys.argv[1] + '/*/salle.json')):
    q = json.load(open(f)); style, _, nom = os.path.basename(os.path.dirname(f)).partition('-')
    s = r.setdefault(style, dict(pieces={}, meubles={}))
    if nom == 'passage': s.update({k: v for k, v in q.items() if k != 'style'})
    elif 'demi' in q: s['meubles'][nom] = q
    else: s['pieces'][nom] = {k: v for k, v in q.items() if k != 'style'}
json.dump(r, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(r), 'styles')
P
