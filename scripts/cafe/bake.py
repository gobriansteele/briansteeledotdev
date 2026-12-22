"""Bakes the café's light in three separate layers.

    python scripts/cafe/bake.py cafe.blend out/ <target> <layer> [size] [samples]

Targets: room, props, street, block (lightmaps), vertex (per-vertex light), season
         (the same, for things that are only out for part of the year) or trim (the
         same, for the shops, cars and lamp posts of the neighbourhood).
Layers:  sky   daylight falling in from every window
         sun   what the sunbeams bounce around the room (the beams are live). The
               block is too big for live shadows, so there it's the sun itself too
         lamp  pendants, neon and lanterns
         ao    occlusion, for the metalwork
         uv    lay out the lightmaps (run once, first)

Light adds up, so the page mixes these layers to match the time of day, the
light switch and the weather in Minneapolis without baking again.
"""
import json
import math
import os
import sys
import time

import bpy  # Must come first: it provides bmesh and mathutils.
import bmesh
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import looks
from block import LAMP_TOP, STREET_LAMPS, WALK
from room import BACK_WINDOW, BAR_LAMPS, BOARD_LAMP, DOOR, RIGHT_WINDOWS, SHOP_WINDOWS, TABLE_LAMPS, TRANSOM, WALL_LAMPS

SUN = Vector((-.72, .60, -.30)).normalized()
OUTDOORS = {'city', 'city-halo', 'city-dark', 'canopy', 'house', 'ground'}
UNLIT = OUTDOORS | looks.CLEAR | set(looks.GLOW) | {'upper-pane', 'sign', 'pane', 'shop-pane'}
# What can see the neighbourhood. The café is lit as if from open sky, so nothing over
# the road can dim the room.
OUTSIDE = {'street', 'block', 'trim'}


def belongs(obj, target):
    if obj.type != 'MESH':
        return False
    name = obj.data.materials[0].name
    if obj.get('block'):
        return name not in UNLIT and target == ('block' if obj['atlas'] else 'trim')
    if target in ('vertex', 'season'):
        return not obj['atlas'] and name not in UNLIT and (name in looks.SEASONAL) == (target == 'season')
    return obj['atlas'] == target


def fuse(target, scaled=False):
    """All of a target's parts as one mesh, in a stable order."""
    parts = sorted((o for o in bpy.data.objects if belongs(o, target)), key=lambda o: o.name)
    bm = bmesh.new()
    slots = []
    for part in parts:
        mesh = part.data.copy()
        matrix = part.matrix_world.copy()
        if scaled:
            matrix = Matrix.Scale(part['weight'], 4) @ matrix
        mesh.transform(matrix)
        name = mesh.materials[0].name
        if name not in slots:
            slots.append(name)
        for poly in mesh.polygons:
            poly.material_index = slots.index(name)
        for layer in list(mesh.uv_layers):
            if layer.name != 'light':
                mesh.uv_layers.remove(layer)
        for attr in list(mesh.color_attributes):
            mesh.color_attributes.remove(attr)
        bm.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
    mesh = bpy.data.meshes.new(f'fused-{target}')
    bm.to_mesh(mesh)
    bm.free()
    for name in slots:
        mesh.materials.append(bpy.data.materials[name])
    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj, parts


def layout():
    """Unwrap each atlas with texel density set by the parts' weights."""
    for target, margin in (('room', .0016), ('props', .0016), ('street', .003), ('block', .0016)):
        obj, parts = fuse(target, scaled=True)
        obj.data.uv_layers.new(name='light')
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=margin, shape_method='AABB')
        bpy.ops.object.mode_set(mode='OBJECT')
        uvs = np.empty(len(obj.data.loops) * 2, np.float32)
        obj.data.uv_layers['light'].data.foreach_get('uv', uvs)
        start = 0
        for part in parts:
            count = len(part.data.loops) * 2
            layer = part.data.uv_layers.get('light') or part.data.uv_layers.new(name='light', do_init=False)
            layer.data.foreach_set('uv', uvs[start:start + count])
            part.data.uv_layers[0].active = True
            start += count
        area = sum(p.area for p in obj.data.polygons)
        tri = np.abs(sum_area(obj.data, uvs))
        print(f'{target}: {len(parts)} parts, {tri:.0%} of the atlas used, {area:.0f} weighted m2', flush=True)
        bpy.data.objects.remove(obj)
    bpy.ops.wm.save_mainfile()


def sum_area(mesh, uvs):
    mesh.calc_loop_triangles()
    tri = np.empty(len(mesh.loop_triangles) * 3, np.int32)
    mesh.loop_triangles.foreach_get('loops', tri)
    p = uvs.reshape(-1, 2)[tri.reshape(-1, 3)]
    a, b = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]
    return np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2


def lamp(kind, name, at, energy, color=(1, 1, 1), **props):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = energy, color
    for key, value in props.items():
        setattr(data, key, value)
    obj = bpy.data.objects.new(name, data)
    obj.location = at
    bpy.context.scene.collection.objects.link(obj)
    return obj


def light(layer, target):
    scene = bpy.context.scene
    world = bpy.data.worlds.new('sky')
    scene.world = world
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    out, back = nodes.new('ShaderNodeOutputWorld'), nodes.new('ShaderNodeBackground')
    links.new(back.outputs[0], out.inputs[0])
    back.inputs[1].default_value = 0
    if layer == 'sky':
        # Bright above, softer towards the treeline.
        ramp, split, coord = nodes.new('ShaderNodeValToRGB'), nodes.new('ShaderNodeSeparateXYZ'), nodes.new('ShaderNodeTexCoord')
        links.new(coord.outputs['Generated'], split.inputs[0]); links.new(split.outputs['Z'], ramp.inputs[0]); links.new(ramp.outputs[0], back.inputs[0])
        stops = ramp.color_ramp.elements
        stops[0].position, stops[0].color = 0, (.20, .21, .17, 1)
        stops[1].position, stops[1].color = 1, (.78, .92, 1.15, 1)
        for position, color in ((.02, (.42, .44, .40, 1)), (.10, (.98, 1.0, 1.02, 1))):
            stops.new(position).color = color
        back.inputs[1].default_value = 1
        for hole, axis, plane, way in () if target in ('block', 'trim') else ((BACK_WINDOW, 'y', 7.62, -1), *((h, 'x', 3.02, -1) for h in RIGHT_WINDOWS), *((h, 'y', -.14, 1) for h in (*SHOP_WINDOWS, DOOR, TRANSOM))):
            u, v = (hole[0] + hole[1]) / 2, (hole[2] + hole[3]) / 2
            portal = lamp('AREA', 'portal', (plane, u, v) if axis == 'x' else (u, plane, v), 1, shape='RECTANGLE', size=hole[1] - hole[0], size_y=hole[3] - hole[2])
            portal.data.cycles.is_portal = True
            facing = Vector((way, 0, 0) if axis == 'x' else (0, way, 0))
            portal.rotation_euler = facing.to_track_quat('-Z', 'Z').to_euler()
    elif layer == 'sun':
        sun = lamp('SUN', 'sun', (0, 0, 9), math.pi, (1, .84, .62), angle=.03)
        sun.rotation_euler = SUN.to_track_quat('-Z', 'Y').to_euler()
    elif layer == 'lamp':
        warm = (1, .70, .40)
        for x, y, z in BAR_LAMPS:
            lamp('POINT', 'dome', (x, y, z + .035), 26, warm, shadow_soft_size=.028)
        for x, y, z in TABLE_LAMPS:
            lamp('POINT', 'globe', (x, y, z), 30, (1, .76, .50), shadow_soft_size=.11)
        for x, y, z in WALL_LAMPS:
            lamp('POINT', 'lantern', (x, y - .075, z - .038), 15, warm, shadow_soft_size=.022)
        # A strip tucked under the lower shelf and the counter's nosing.
        shelf = lamp('AREA', 'shelf-strip', (-2.73, 7.36, 1.412), 7, warm, shape='RECTANGLE', size=1.7, size_y=.02)
        shelf.rotation_euler = (0, 0, 0)
        x, y, z = BOARD_LAMP
        board = lamp('AREA', 'board-lamp', (x, y, z - .03), 11, warm, shape='RECTANGLE', size=.66, size_y=.03)
        board.rotation_euler = (math.radians(26), 0, 0)
        if target in OUTSIDE:
            for x, y in STREET_LAMPS:
                lamp('POINT', 'street-lamp', (x, y, WALK + LAMP_TOP), 240, (1, .74, .46), shadow_soft_size=.16)
            for at, turn, width in json.loads(scene['spills']):
                spill = lamp('AREA', 'spill', at, 38 * width, (1, .72, .44), shape='RECTANGLE', size=width * .9, size_y=.9)
                turn = math.radians(turn)
                spill.rotation_euler = Vector((math.sin(turn), -math.cos(turn), -.75)).to_track_quat('-Z', 'Z').to_euler()


def hide(layer, target):
    for obj in bpy.data.objects:
        if obj.type != 'MESH':
            continue
        name = obj.data.materials[0].name if obj.data.materials else ''
        away = name in looks.CLEAR or name in looks.GLOW and name != 'neon' or obj.get('block') and target not in OUTSIDE or obj.name.split('.')[0] in {'door', 'bell'} and target != 'vertex'
        if name in OUTDOORS or name in looks.SEASONAL:
            away = True
        # Winter's boughs stand where summer's flowers were.
        if target == 'season' and obj.name.split('.')[0] in {'planter-green', 'planter-bloom'}:
            away = True
        obj.hide_render = away


def mend(obj, data):
    """A corner tucked behind something, like a wing behind its wheel, is black, and
    that would smear over the whole panel. Those take their light from the corners next door."""
    from mathutils.bvhtree import BVHTree
    mesh = obj.data
    count = len(mesh.vertices)
    at, normal, edges = np.empty(count * 3, np.float32), np.empty(count * 3, np.float32), np.empty(len(mesh.edges) * 2, np.int32)
    mesh.vertices.foreach_get('co', at); mesh.vertices.foreach_get('normal', normal); mesh.edges.foreach_get('vertices', edges)
    at, normal, edges = at.reshape(-1, 3), normal.reshape(-1, 3), edges.reshape(-1, 2)
    tree = BVHTree.FromPolygons(at.tolist(), [tuple(p.vertices) for p in mesh.polygons])
    good = np.array([tree.ray_cast(Vector(p + n * .004), Vector(n), .08)[0] is None for p, n in zip(at, normal)])
    hidden = int((~good).sum())
    for _ in range(12):
        total, seen = np.zeros((count, 3), np.float32), np.zeros(count, np.float32)
        for a, b in (edges.T, edges.T[::-1]):
            np.add.at(total, a, data[b] * good[b, None]); np.add.at(seen, a, good[b])
        fill = ~good & (seen > 0)
        if not fill.any():
            break
        data[fill] = total[fill] / seen[fill, None]
        good |= fill
    print(f'mended {hidden - int((~good).sum())} of {hidden} hidden corners, {count} in all', flush=True)
    return data


def bake(target, layer, out, size, samples):
    scene = bpy.context.scene
    looks.dress(glow=(16 if layer == 'lamp' else 0))
    obj, parts = fuse(target)
    hide(layer, target)
    for part in parts:
        part.hide_render = True
    obj.hide_render = False
    light(layer, target)
    scene.render.engine = 'CYCLES'
    c = scene.cycles
    c.device, c.samples, c.use_denoising = 'CPU', samples, False
    c.use_adaptive_sampling = False
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 8, 7, 2, 12
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    c.blur_glossy = 1
    scene.render.use_persistent_data = True
    bake_ = scene.render.bake
    bake_.margin, bake_.use_clear = 0, True
    bake_.use_pass_color = False
    bake_.use_pass_direct, bake_.use_pass_indirect = layer != 'sun' or target in ('block', 'trim'), True
    kind = 'AO' if layer == 'ao' else 'DIFFUSE'
    if layer == 'ao':
        scene.world.light_settings.distance = .16
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    start = time.time()
    if target in ('vertex', 'season', 'trim'):
        attr = obj.data.color_attributes.new('bake', 'FLOAT_COLOR', 'POINT')
        obj.data.color_attributes.active_color = attr
        bake_.target = 'VERTEX_COLORS'
        bpy.ops.object.bake(type=kind, target='VERTEX_COLORS')
        data = np.empty(len(obj.data.vertices) * 4, np.float32)
        obj.data.color_attributes['bake'].data.foreach_get('color', data)
        data = data.reshape(-1, 4)[:, :3]
        if target == 'trim':
            data = mend(obj, data.copy())
    else:
        image = bpy.data.images.new('bake', size, size, alpha=True, float_buffer=True)
        image.generated_color = (0, 0, 0, 0)
        for mat in obj.data.materials:
            node = mat.node_tree.nodes.new('ShaderNodeTexImage')
            node.image = image
            mat.node_tree.nodes.active = node
        bpy.ops.object.bake(type=kind, target='IMAGE_TEXTURES')
        data = np.empty(size * size * 4, np.float32)
        image.pixels.foreach_get(data)
        data = data.reshape(size, size, 4)
    os.makedirs(out, exist_ok=True)
    np.save(os.path.join(out, f'{target}-{layer}.npy'), data)
    lit = data[..., :3][data[..., :3].sum(-1) > 0]
    print(f'{target}-{layer}: {time.time() - start:.0f}s, mean {lit.mean():.3f}, p99.8 {np.percentile(lit, 99.8):.2f}', flush=True)


if __name__ == '__main__':
    blend, out, target, layer = sys.argv[1:5]
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend))
    if layer == 'uv':
        layout()
    else:
        bake(target, layer, out, int(sys.argv[5]) if len(sys.argv) > 5 else 1024, int(sys.argv[6]) if len(sys.argv) > 6 else 32)
