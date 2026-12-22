"""A small joinery kit on top of bmesh.

Blender units are metres. X runs along the bar, Y runs from the street door
(y=0) to the back wall (y=7.5), Z is up.

Every part records three things the rest of the pipeline reads:
  atlas   which lightmap it is baked into ('room', 'props', 'street') or ''
          for turned, bent and leafy parts, which carry baked light per vertex
  weight  lightmap texel density relative to its neighbours
  node    parts that move keep their own node; everything else is merged
"""
import math
import random

import bpy  # Must come first: it provides bmesh and mathutils.
import bmesh
from mathutils import Matrix, Vector

rng = random.Random(1981)
PARTS = []


def material(name):
    found = bpy.data.materials.get(name)
    if found:
        return found
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    return made


def finish(bm, name, mat, atlas='', weight=1.0, node=False, smooth=38, at=None, keep_uv=False, normals=True):
    if normals:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material(mat))
    if smooth:
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(smooth))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if at is not None:
        obj.matrix_world = at if isinstance(at, Matrix) else Matrix.Translation(at)
    obj['atlas'] = atlas
    obj['weight'] = weight
    obj['node'] = node
    PARTS.append(obj)
    return obj


def box_uv(bm, grain='x', scale=1.0, offset=None):
    """World-scale box projection with V running along the grain."""
    layer = bm.loops.layers.uv.verify()
    off = offset or (rng.random(), rng.random())
    axis = 'xyz'.index(grain)
    for face in bm.faces:
        n = face.normal
        flat = max(range(3), key=lambda i: abs(n[i]))
        a, b = [i for i in range(3) if i != flat]
        if a == axis:
            a, b = b, a
        elif b != axis and flat == axis:
            pass
        for loop in face.loops:
            co = loop.vert.co
            loop[layer].uv = (co[a] / scale + off[0], co[b] / scale + off[1])


def box(name, lo, hi, mat, atlas='room', bevel=.004, segments=2, grain=None, scale=1.0, taper=None, **kw):
    lo, hi = Vector(lo), Vector(hi)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    size, mid = hi - lo, (hi + lo) / 2
    for v in bm.verts:
        v.co = Vector((v.co.x * size.x, v.co.y * size.y, v.co.z * size.z)) + mid
        if taper and v.co.z > mid.z:
            v.co.x = mid.x + (v.co.x - mid.x) * taper[0]
            v.co.y = mid.y + (v.co.y - mid.y) * taper[1]
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * .45), segments=segments,
                        profile=.7, affect='EDGES')
    bm.normal_update()
    if grain is None:
        grain = 'xyz'[max(range(3), key=lambda i: size[i])]
    box_uv(bm, grain, scale)
    return finish(bm, name, mat, atlas, **kw)


def lathe(name, profile, mat, atlas='', at=(0, 0, 0), segments=48, axis='z', scale=1.0, smooth=35, flat=False, **kw):
    """Revolve (radius, height) pairs. Radius 0 closes the end."""
    atlas = atlas if flat else ''
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    rings, along = [], 0
    for i, (r, h) in enumerate(profile):
        if i:
            along += math.dist(profile[i - 1], (r, h))
        if r < 1e-6:
            rings.append(([bm.verts.new((0, 0, h))], along, r))
        else:
            rings.append(([bm.verts.new((r * math.cos(2 * math.pi * s / segments),
                                         r * math.sin(2 * math.pi * s / segments), h))
                           for s in range(segments)], along, r))
    widest = max(r for r, _ in profile)
    around = max(1, round(2 * math.pi * widest / scale)) if scale < 90 else 1
    for (a, va, _), (b, vb, _) in zip(rings, rings[1:]):
        for s in range(segments):
            t = (s + 1) % segments
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                quad, uvs = (a[0], b[s], b[t]), ((s + .5, va), (s, vb), (s + 1, vb))
            elif len(b) == 1:
                quad, uvs = (a[s], a[t], b[0]), ((s, va), (s + 1, va), (s + .5, vb))
            else:
                quad, uvs = (a[s], a[t], b[t], b[s]), ((s, va), (s + 1, va), (s + 1, vb), (s, vb))
            face = bm.faces.new(quad)
            for loop, (u, v) in zip(face.loops, uvs):
                loop[uv].uv = (u / segments * around, v / scale)
    if axis == 'y':
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.radians(90), 3, 'X'))
    elif axis == 'x':
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(bm, name, mat, atlas, at=at, smooth=smooth, **kw)


def smooth_path(points, steps=6, closed=False):
    """Centripetal-ish Catmull-Rom through the points."""
    pts = [Vector(p) for p in points]
    if steps <= 1:
        return pts
    count = len(pts)
    out = []
    for i in range(count if closed else count - 1):
        if closed:
            p0, p1, p2, p3 = (pts[(i + k) % count] for k in (-1, 0, 1, 2))
        else:
            p1, p2 = pts[i], pts[i + 1]
            p0 = pts[i - 1] if i else p1 * 2 - p2
            p3 = pts[i + 2] if i + 2 < count else p2 * 2 - p1
        for s in range(steps):
            t = s / steps
            out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                             + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    if not closed:
        out.append(pts[-1])
    return out


def tube(name, points, radius, mat, atlas='', steps=6, segments=12, closed=False, caps=True, scale=1.0, **kw):
    atlas = ''  # Thin things carry their light per vertex.
    path = smooth_path(points, steps, closed)
    count = len(path)
    radii = radius if callable(radius) else (lambda t: radius)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    tangents = []
    for i in range(count):
        a = path[i - 1] if closed or i else path[0]
        b = path[(i + 1) % count] if closed or i + 1 < count else path[-1]
        tangents.append((b - a).normalized())
    normal = tangents[0].orthogonal().normalized()
    rings, along = [], 0
    for i, (p, t) in enumerate(zip(path, tangents)):
        if i:
            along += (p - path[i - 1]).length
            normal = (tangents[i - 1].rotation_difference(t) @ normal)
            normal = (normal - t * normal.dot(t)).normalized()
        side = t.cross(normal)
        r = radii(i / max(1, count - 1))
        rings.append(([bm.verts.new(p + (normal * math.cos(2 * math.pi * s / segments)
                                         + side * math.sin(2 * math.pi * s / segments)) * r)
                       for s in range(segments)], along))
    pairs = list(zip(rings, rings[1:]))
    if closed:
        pairs.append((rings[-1], (rings[0][0], along + (path[0] - path[-1]).length)))
    for (a, va), (b, vb) in pairs:
        for s in range(segments):
            t = (s + 1) % segments
            face = bm.faces.new((a[s], a[t], b[t], b[s]))
            for loop, (u, v) in zip(face.loops, ((s, va), (s + 1, va), (s + 1, vb), (s, vb))):
                loop[uv].uv = (u / segments * .25, v / scale)
    if caps and not closed:
        bm.faces.new(rings[0][0][::-1])
        bm.faces.new(rings[-1][0])
    return finish(bm, name, mat, atlas, **kw)


def prism(name, outline, depth, mat, atlas='', bevel=.002, segments=2, grain='x', scale=1.0, at=None, smooth=35, **kw):
    """Extrude a 2D outline (x, z) towards the viewer (-y)."""
    bm = bmesh.new()
    front = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in outline])
    grown = bmesh.ops.extrude_face_region(bm, geom=[front])
    moved = [g for g in grown['geom'] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, -depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        rims = [e for e in bm.edges if len({round(v.co.y, 5) for v in e.verts}) == 1]
        bmesh.ops.bevel(bm, geom=rims, offset=bevel, segments=segments, profile=.6, affect='EDGES')
    bm.normal_update()
    box_uv(bm, grain, scale)
    return finish(bm, name, mat, atlas, at=at, smooth=smooth, **kw)


def card(name, corners, mat, atlas='', at=None, cuts=0, lites=(1, 1), **kw):
    """A quad with 0..1 UVs, for anything printed, painted or written on. Glass counts
    its panes instead, `lites` across and up, so frost knows where the corners are.
    Corners run bottom-left, bottom-right, top-right, top-left as you read it."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    a, b, c, d = (Vector(p) for p in corners)
    n = cuts + 1
    grid = [[bm.verts.new(a.lerp(b, i / n).lerp(d.lerp(c, i / n), j / n)) for i in range(n + 1)] for j in range(n + 1)]
    for j in range(n):
        for i in range(n):
            face = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            for loop, (u, v) in zip(face.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                loop[uv].uv = (u / n * lites[0], v / n * lites[1])
    return finish(bm, name, mat, atlas, at=at, normals=False, smooth=0, **kw)


def wall(name, axis, plane, u, z, holes, thickness, inside, outside, atlas, weight=1.0, reveal=None, scale=1.0,
         outer_atlas='street', outer_weight=.4):
    """A wall with openings. `axis` is the wall's normal; `plane` its inner face.
    `thickness` is signed and points outdoors."""
    us = sorted({u[0], u[1], *(e for h in holes for e in h[:2])})
    zs = sorted({z[0], z[1], *(e for h in holes for e in h[2:])})

    def solid(a, b):
        return not any(h[0] <= a < h[1] and h[2] <= b < h[3] for h in holes)

    def point(p, a, b):
        return (p, a, b) if axis == 'x' else (a, p, b)

    grain = 'z'
    for face_plane, mat, group, density, out in ((plane, inside, atlas, weight, -1), (plane + thickness, outside, outer_atlas, outer_weight, 1)):
        if not mat:
            continue
        bm = bmesh.new()
        verts = {}

        def vert(a, b):
            if (a, b) not in verts:
                verts[a, b] = bm.verts.new(point(face_plane, a, b))
            return verts[a, b]

        for a0, a1 in zip(us, us[1:]):
            for b0, b1 in zip(zs, zs[1:]):
                if solid(a0, b0):
                    bm.faces.new((vert(a0, b0), vert(a1, b0), vert(a1, b1), vert(a0, b1)))
        bm.normal_update()
        want = Vector((1, 0, 0) if axis == 'x' else (0, 1, 0)) * math.copysign(1, thickness) * out
        for f in bm.faces:
            if f.normal.dot(want) < 0:
                f.normal_flip()
        box_uv(bm, grain, scale, (0, 0))
        finish(bm, f'{name}-{"in" if out < 0 else "out"}', mat, group, weight=density, normals=False, smooth=0)
    bm = bmesh.new()
    for a0, a1, b0, b1 in holes:
        mid = Vector(point(plane + thickness / 2, (a0 + a1) / 2, (b0 + b1) / 2))
        loop = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]
        for (p, q), (r, s) in zip(loop, loop[1:] + loop[:1]):
            if q == s == z[0]:
                continue
            f = bm.faces.new([bm.verts.new(point(plane, p, q)), bm.verts.new(point(plane, r, s)),
                              bm.verts.new(point(plane + thickness, r, s)), bm.verts.new(point(plane + thickness, p, q))])
            f.normal_update()
            if f.normal.dot(mid - f.calc_center_median()) < 0:
                f.normal_flip()
    if holes:
        bm.normal_update()
        box_uv(bm, grain, scale, (0, 0))
        finish(bm, f'{name}-reveal', reveal or inside or outside, atlas, weight=weight, normals=False, smooth=0)
    else:
        bm.free()


def anchor(name, at):
    empty = bpy.data.objects.new(name, None)
    empty.location = at
    bpy.context.collection.objects.link(empty)
    return empty


def move(parts, matrix):
    for part in parts:
        part.matrix_world = matrix @ part.matrix_world
    return parts


class group:
    """Collects the parts made inside a `with` block so they can be placed together."""
    def __enter__(self):
        self.start = len(PARTS)
        return self

    def __exit__(self, *_):
        self.parts = PARTS[self.start:]

    def place(self, at, turn=0, scale=1.0):
        return move(self.parts, Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Scale(scale, 4))
