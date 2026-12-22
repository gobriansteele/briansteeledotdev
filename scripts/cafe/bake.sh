#!/usr/bin/env bash
# Bakes every layer. Usage: bake.sh python cafe.blend out/ [draft|final]
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
here=$(cd "$(dirname "$0")" && pwd)
py=$1 blend=$2 out=$3 quality=${4:-final}
if [ "$quality" = draft ]; then room=1024 props=512 street=512 block=1024 n=24 v=32; else room=2048 props=1024 street=1024 block=1024 n=48 v=160; fi
for layer in sky sun lamp; do
  "$py" "$here/bake.py" "$blend" "$out" vertex $layer 0 $v
  "$py" "$here/bake.py" "$blend" "$out" season $layer 0 $v
  "$py" "$here/bake.py" "$blend" "$out" props $layer $props $n
  "$py" "$here/bake.py" "$blend" "$out" street $layer $street $n
  "$py" "$here/bake.py" "$blend" "$out" trim $layer 0 $v
  "$py" "$here/bake.py" "$blend" "$out" block $layer $block $((n * 2))
  "$py" "$here/bake.py" "$blend" "$out" room $layer $room $n
done
"$py" "$here/bake.py" "$blend" "$out" vertex ao 0 64
"$py" "$here/bake.py" "$blend" "$out" season ao 0 64
