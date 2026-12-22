"""Packs the baked café for the web: one GLB plus sqrt-encoded lightmaps.

    python scripts/cafe/pack.py cafe.blend out/ public/cafe
"""
import ctypes
import glob
import json
import math
import os
import struct
import sys

import bpy  # Must come first: it provides mathutils.
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake import OUTDOORS, SUN, belongs

LAYERS = ('sky', 'sun', 'lamp')
blend, baked, public = (os.path.abspath(p) for p in sys.argv[1:4])
bpy.ops.wm.open_mainfile(filepath=blend)
os.makedirs(public, exist_ok=True)


def denoiser():
    for lib in glob.glob(os.path.join(sys.prefix, 'lib', 'libtbb.so.12'))[:1]:
        ctypes.CDLL(lib, mode=ctypes.RTLD_GLOBAL)
    import oidn
    device = oidn.NewDevice()
    oidn.CommitDevice(device)

    def run(rgb):
        """Expects display-coded values from 0 to 1."""
        rgb = np.ascontiguousarray(rgb, np.float32)
        result = np.zeros_like(rgb)
        f = oidn.NewFilter(device, 'RT')
        oidn.SetSharedFilterImage(f, 'color', rgb, oidn.FORMAT_FLOAT3, rgb.shape[1], rgb.shape[0])
        oidn.SetSharedFilterImage(f, 'output', result, oidn.FORMAT_FLOAT3, rgb.shape[1], rgb.shape[0])
        oidn.CommitFilter(f)
        oidn.ExecuteFilter(f)
        oidn.ReleaseFilter(f)
        return result
    return run


# Vertices are kept in the order they were baked: the café's, the season's, then the block's.
FLEETS = ('vertex', 'season', 'trim')
vertex = {layer: {t: np.load(f'{baked}/{t}-{layer}.npy') for t in FLEETS} for layer in LAYERS}
shelter = {t: np.load(f'{baked}/{t}-ao.npy') for t in ('vertex', 'season')}
maps = {(t, layer): np.load(f'{baked}/{t}-{layer}.npy') for t in ('room', 'props', 'street', 'block') for layer in LAYERS}
# Out in the open the light has a different range, so the block is measured on its own.
scale = {'cafe': {}, 'block': {}}
for layer in LAYERS:
    for where in scale:
        lit = np.concatenate([m[..., :3][m[..., 3] > .5].max(-1) for (t, l), m in maps.items() if l == layer and (t == 'block') == (where == 'block')])
        scale[where][layer] = round(float(np.percentile(lit, 99.7)), 4)
print('scale', scale)

def spread(rgb, covered):
    """Fills the gaps between islands from ever coarser averages of what's nearby.
    Smooth padding, unlike stretched edge texels, isn't mistaken for detail by the
    denoiser and costs the WebP almost nothing."""
    levels, weight, colour = [], covered.astype(np.float32)[..., None], rgb * covered[..., None]
    while weight.shape[0] > 1:
        levels.append((colour, weight))
        half = [a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, -1).sum((1, 3)) for a in (colour, weight)]
        share = np.maximum(half[1], 1e-9)
        colour, weight = half[0] / share * np.minimum(half[1], 1), np.minimum(half[1], 1)
    full = colour / np.maximum(weight, 1e-9)
    for colour, weight in reversed(levels):
        up = np.asarray([np.asarray(Image.fromarray(full[..., k]).resize(weight.shape[1::-1], Image.BILINEAR)) for k in range(3)]).transpose(1, 2, 0)
        full = colour + up * (1 - weight)
    return full.astype(np.float32)


denoise = denoiser()
rng = np.random.default_rng(7)
for (target, layer), data in maps.items():
    covered = data[..., 3] > .5
    nearest = distance_transform_edt(~covered, return_distances=False, return_indices=True)
    clean = denoise(spread(np.sqrt(np.clip(data[..., :3] / scale['block' if target == 'block' else 'cafe'][layer], 0, 1)), covered))
    # Two texels of true edge for the bilinear filter, then the soft fill.
    close = covered | (np.hypot(*(nearest - np.indices(covered.shape))) <= 3)
    coded = np.clip(spread(np.where(close[..., None], clean[tuple(nearest)], 0), close), 0, 1) * 255
    coded = np.clip(coded + rng.uniform(-.5, .5, coded.shape[:2] + (1,)), 0, 255).round().astype(np.uint8)
    # glTF reads images top-down, and so does the UV flip below.
    path = f'{public}/light-{target}-{layer}.webp'
    Image.fromarray(coded[::-1]).save(path, quality=88, method=6)
    print(os.path.basename(path), os.path.getsize(path) // 1024, 'KB')

# --- Geometry -----------------------------------------------------------------------
parts = [o for o in bpy.data.objects if o.type == 'MESH']
per_vertex = {}
for target in FLEETS:
    start = 0
    for part in sorted((o for o in parts if belongs(o, target)), key=lambda o: o.name):
        count = len(part.data.vertices)
        per_vertex[part.name] = target, slice(start, start + count)
        start += count
    assert start == len(vertex['sky'][target]), 'bake is out of date: rebuild it from this .blend'


def read(collection, name, width, count, dtype=np.float32):
    data = np.empty(count * width, dtype)
    collection.foreach_get(name, data)
    return data.reshape(count, width) if width > 1 else data


def corners(part):
    mesh = part.data
    mesh.calc_loop_triangles()
    loops = np.empty(len(mesh.loop_triangles) * 3, np.int32)
    mesh.loop_triangles.foreach_get('loops', loops)
    n = len(mesh.loops)
    vert = np.empty(n, np.int32)
    mesh.loops.foreach_get('vertex_index', vert)
    vert = vert[loops]
    out = {
        'POSITION': read(mesh.vertices, 'co', 3, len(mesh.vertices))[vert],
        'NORMAL': read(mesh.corner_normals, 'vector', 3, n)[loops],
    }
    uv = mesh.uv_layers.get('light')
    first = next((l for l in mesh.uv_layers if l.name != 'light'), None)
    if first:
        out['TEXCOORD_0'] = flip(read(first.data, 'uv', 2, n)[loops])
    if part['atlas'] and uv:
        out['TEXCOORD_1'] = flip(read(uv.data, 'uv', 2, n)[loops])
    color = next(iter(mesh.color_attributes), None)
    if color:
        out['COLOR_0'] = as_bytes(read(color.data, 'color', 4, n)[loops])
    if part.name in per_vertex:
        fleet, where = per_vertex[part.name]
        for layer in LAYERS:
            rgb = np.sqrt(np.clip(vertex[layer][fleet][where][vert] / scale['block' if fleet == 'trim' else 'cafe'][layer], 0, 1))
            a = shelter[fleet][where][vert].mean(-1, keepdims=True) if layer == 'sky' and fleet in shelter else np.ones((len(vert), 1), np.float32)
            out[f'_{layer.upper()}'] = as_bytes(np.concatenate([rgb, a], 1))
    return out


def flip(uv):
    return np.stack([uv[:, 0], 1 - uv[:, 1]], 1).astype(np.float32)


def as_bytes(values):
    return np.clip(values * 255 + .5, 0, 255).astype(np.uint8)


def place(data, matrix, turn=True):
    m = np.array(matrix, np.float32)
    data['POSITION'] = data['POSITION'] @ m[:3, :3].T + m[:3, 3]
    normal = data['NORMAL'] @ np.linalg.inv(m[:3, :3])
    data['NORMAL'] = normal / np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
    return data


def y_up(v):
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(np.float32)


def weld(data):
    """Share identical corners between triangles."""
    keys = [np.round(data['POSITION'] * 2e5).astype(np.int64), np.round(data['NORMAL'] * 400).astype(np.int64)]
    for name in data:
        if name.startswith('TEXCOORD'):
            keys.append(np.round(data[name] * 16384).astype(np.int64))
        elif data[name].dtype == np.uint8:
            keys.append(data[name].astype(np.int64))
    table = np.ascontiguousarray(np.concatenate(keys, 1))
    _, first, index = np.unique(table.view(np.dtype((np.void, table.dtype.itemsize * table.shape[1]))).ravel(), return_index=True, return_inverse=True)
    return {k: v[first] for k, v in data.items()}, index.astype(np.uint32).ravel()


blob, views, accessors, meshes, nodes, materials = bytearray(), [], [], [], [], []


def accessor(array, target, bounds=False):
    while len(blob) % 4:
        blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': array.nbytes, 'target': target})
    blob.extend(array.tobytes())
    width = 1 if array.ndim == 1 else array.shape[1]
    made = {'bufferView': len(views) - 1, 'count': len(array), 'type': {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[width],
            'componentType': {np.dtype(np.float32): 5126, np.dtype(np.uint8): 5121, np.dtype(np.uint32): 5125}[array.dtype]}
    if array.dtype == np.uint8:
        made['normalized'] = True
    if bounds:
        made['min'], made['max'] = array.min(0).tolist(), array.max(0).tolist()
    accessors.append(made)
    return len(accessors) - 1


def mesh(name, mat, data):
    """Tiled UVs are squeezed into 0..1 so they can be quantised; the page undoes it."""
    data, index = weld(data)
    uv = data.get('TEXCOORD_0')
    tiled = uv is not None and (uv.min() < -.001 or uv.max() > 1.001)
    if tiled:
        uv = uv - np.floor(uv.min(0))
        span = 2 ** math.ceil(math.log2(uv.max()))
        data['TEXCOORD_0'] = (uv / span).astype(np.float32)
    if mat not in materials:
        materials.append(mat)
    attributes = {k: accessor(v, 34962, k == 'POSITION') for k, v in data.items()}
    meshes.append({'name': name, 'primitives': [{'attributes': attributes, 'indices': accessor(index, 34963), 'material': materials.index(mat)}]})
    return len(meshes) - 1, len(index) // 3, {'uv': span} if tiled else {}


def zone(part):
    if part.get('block') and part.data.materials[0].name not in OUTDOORS:
        return part['block']
    low = min((part.matrix_world @ v.co).y for v in part.data.vertices)
    return 'far' if low > 7.7 or part.data.materials[0].name in OUTDOORS else 'street' if low < -.19 else 'room'


merged, total = {}, 0
for part in sorted(parts, key=lambda o: o.name):
    mat = part.data.materials[0].name
    data = corners(part)
    if part['node']:
        data['POSITION'], data['NORMAL'] = y_up(data['POSITION']), y_up(data['NORMAL'])
        at, turn, size = part.matrix_world.decompose()
        assert abs(size.x - 1) < 1e-3, part.name
        which, tris, extra = mesh(part.name, mat, data)
        # The outer node is the pivot; quantisation may rescale the inner one.
        nodes.append({'name': f'{part.name}:mesh', 'mesh': which, 'extras': {'atlas': part['atlas'], 'zone': zone(part), **extra}})
        nodes.append({'name': part.name, 'translation': [at.x, at.z, -at.y], 'rotation': [turn.x, turn.z, -turn.y, turn.w], 'children': [len(nodes) - 1]})
        total += tris
    else:
        merged.setdefault((mat, part['atlas'], zone(part), tuple(sorted(data))), []).append(place(data, part.matrix_world))
for (mat, atlas, where, names), some in sorted(merged.items()):
    data = {k: np.concatenate([d[k] for d in some]) for k in names}
    data['POSITION'], data['NORMAL'] = y_up(data['POSITION']), y_up(data['NORMAL'])
    which, tris, extra = mesh(f'{mat}|{atlas}|{where}', mat, data)
    nodes.append({'name': f'{mat}|{atlas}|{where}', 'mesh': which, 'extras': {'atlas': atlas, 'zone': where, **extra}})
    total += tris
for empty in (o for o in bpy.data.objects if o.type == 'EMPTY'):
    p = empty.matrix_world.translation
    nodes.append({'name': empty.name, 'translation': [p.x, p.z, -p.y]})

inner = {c for n in nodes for c in n.get('children', [])}
gltf = {
    'asset': {'version': '2.0', 'generator': 'scripts/cafe'},
    'scene': 0,
    'scenes': [{'name': 'cafe', 'nodes': [i for i in range(len(nodes)) if i not in inner],
                'extras': {'light': scale['cafe'], 'block': scale['block'], 'sun': [round(c, 4) for c in (SUN.x, SUN.z, -SUN.y)]}}],
    'nodes': nodes, 'meshes': meshes, 'materials': [{'name': m} for m in materials],
    'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
}
head = json.dumps(gltf, separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
blob.extend(b'\0' * (-len(blob) % 4))
raw = os.path.join(baked, 'cafe-raw.glb')
with open(raw, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(blob)))
    f.write(struct.pack('<II', len(head), 0x4E4F534A) + head)
    f.write(struct.pack('<II', len(blob), 0x004E4942) + blob)
print(f'{total} triangles, {len(meshes)} meshes, {os.path.getsize(raw) / 1e6:.1f} MB raw -> {raw}')
