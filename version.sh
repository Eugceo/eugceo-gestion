#!/bin/sh
# Nouvelle version : ./version.sh 160  (met à jour le cache hors ligne et les liens des fichiers)
[ -z "$1" ] && echo "usage : ./version.sh NUMERO" && exit 1
sed -i "s/eugceo-v[0-9]*/eugceo-v$1/" sw.js
sed -i "s/\.\(js\|css\)?v=[0-9]*/.\1?v=$1/g" index.html
grep -o 'eugceo-v[0-9]*' sw.js; grep -c "?v=$1" index.html
