"""Models the café and saves it for baking.

    python scripts/cafe/build.py out.blend [preview-camera ...]
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)

import kit
import room
import machine
import street
import furniture
import block

for make in (room.shell, room.bar, room.seating, room.counter_top, room.plants, room.lighting, room.walls, machine.build, furniture.furnish, street.shopfront, street.skyline, block.neighbourhood):
    make()

out = os.path.abspath(sys.argv[1])
tris = {}
for p in kit.PARTS:
    p.data.calc_loop_triangles()
    key = p['atlas'] or p.data.materials[0].name
    tris[key] = tris.get(key, 0) + len(p.data.loop_triangles)
print('parts', len(kit.PARTS), 'tris', sum(tris.values()))
print(sorted(tris.items(), key=lambda t: -t[1])[:22])
bpy.ops.wm.save_as_mainfile(filepath=out)
