#!/bin/bash
# Draws the pictures in public/yard with Blender. All of them take about an hour on four cores.
#   python3.13 -m venv art/venv && art/venv/bin/pip install bpy==5.3.1 pillow numpy
#   art/draw.sh                 everything
#   art/draw.sh easter pile     only the names that start with these
cd "$(dirname "$0")" || exit; PY=${PYTHON:-$PWD/venv/bin/python}; OUT=$PWD/../public/yard; TMP=${TMPDIR:-/tmp}/yard-pictures; mkdir -p "$OUT" "$TMP"
jobs=()
for n in mtn telecel at bigtime; do jobs+=("$n plain --net $n"); done
for d in newyear constitution independence eid easter mayday republic founders farmers christmas; do jobs+=("$d $d"); done
for n in mtn telecel at bigtime; do for i in 1 2 3 4 5; do jobs+=("pile-$n-$i plain --net $n --pile $i"); done; jobs+=("taxi-$n taxi --net $n"); done
for x in road store code ride home goat; do jobs+=("$x $x"); done
draw() {
  read -r name what rest <<<"$1"; if [ "$3" != "" ]; then ok=; for p in $3; do [[ $name == $p* ]] && ok=1; done; [ $ok ] || return; fi
  "$PY" yard.py "$what" "$TMP/$name.png" $rest > "$TMP/$name.log" 2>&1 || { echo "$name failed, see $TMP/$name.log"; return; }
  "$PY" save.py "$TMP/$name.png" "$2/$name"
  echo "$name"
}
export -f draw; export PY TMP; printf '%s\n' "${jobs[@]}" | xargs -P 2 -I{} bash -c 'draw "$1" "$2" "$3"' _ {} "$OUT" "$*"
