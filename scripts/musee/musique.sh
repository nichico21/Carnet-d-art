#!/bin/sh
# Prépare une ambiance : même volume perçu partout, silences coupés, mp3 léger lu par tous les téléphones.
#   sh musique.sh ENTREE SORTIE.mp3            morceau : début et fin adoucis
#   sh musique.sh ENTREE SORTIE.mp3 boucle     nappe déjà bouclée : ni coupe ni fondu
set -e
COUPE='silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.3,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=1.5,afade=t=in:d=3,areverse,afade=t=in:d=0.4'
[ "$3" = boucle ] && COUPE=anull
GAIN=$(ffmpeg -hide_banner -i "$1" -af "$COUPE,ebur128=framelog=quiet" -f null - 2>&1 | awk '/ I:/{i=$2} END{g=-20-i; print (g>14)?14:g}')
ffmpeg -hide_banner -loglevel error -y -i "$1" -vn -map_metadata -1 -af "$COUPE,volume=${GAIN}dB,alimiter=limit=.89:level=false" -ar 44100 -b:a 112k "$2"
echo "$2 : gain ${GAIN} dB, $(($(wc -c < "$2") / 1024)) Ko"
