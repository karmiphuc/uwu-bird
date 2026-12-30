"""Sculpts the Merlion as one solid (numpy distances -> OpenVDB -> mesh) and writes src/world/data/merlion.json.
Run: /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/merlion.py [-- preview.png]
Measured from photographs: 8.6 m from the wave to the crest. x right, y up, z towards the water."""
import sys, math, json, base64
import bpy, bmesh, numpy as np
import openvdb as vdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CELL = 0.026
lo, hi = np.array([-2.1, -0.45, -2.4]), np.array([2.1, 8.95, 2.6])
n = np.ceil((hi - lo) / CELL).astype(int)
X, Y, Z = np.meshgrid(*[(lo[i] + CELL * np.arange(n[i])).astype("f4") for i in range(3)], indexing="ij")
A = np.abs(X)

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def at(h, *points):
    """A smooth line through (height, value) pairs."""
    p = np.array(points, "f4"); fine = np.linspace(p[0, 0], p[-1, 0], 240)
    v = np.interp(fine, p[:, 0], p[:, 1]); pad = 9
    v = np.convolve(np.pad(v, pad, "edge"), np.ones(2 * pad + 1) / (2 * pad + 1), "valid")
    return np.interp(h, fine, v).astype("f4")
def egg(cx, cy, cz, rx, ry, rz, x=None, pitch=0.0):
    x = X if x is None else x
    dy, dz = Y - cy, Z - cz
    if pitch: c, s = math.cos(pitch), math.sin(pitch); dy, dz = dy * c - dz * s, dy * s + dz * c
    q = np.sqrt((x - cx) ** 2 / rx ** 2 + dy ** 2 / ry ** 2 + dz ** 2 / rz ** 2)
    return (q - 1) * min(rx, ry, rz)
def rod(points, radii, x=None, flat=1.0):
    """A tube through points with a radius at each; `flat` squeezes it along x."""
    x = X if x is None else x
    best = None
    for (p, q, r0, r1) in zip(points, points[1:], radii, radii[1:]):
        p, q = np.array(p, "f4"), np.array(q, "f4"); d = q - p
        d2 = float(d @ d)
        t = np.clip(((x - p[0]) * d[0] + (Y - p[1]) * d[1] + (Z - p[2]) * d[2]) / d2, 0, 1)
        e = np.sqrt(((x - p[0] - t * d[0]) / flat) ** 2 + (Y - p[1] - t * d[1]) ** 2 + (Z - p[2] - t * d[2]) ** 2) - (r0 + (r1 - r0) * t)
        best = e if best is None else np.minimum(best, e)
    return best
def ring(a, b, cz, p=2.5):
    """Distance from an upright column whose section is a rounded oblong."""
    q = ((np.abs(X) / a) ** p + (np.abs(Z - cz) / b) ** p) ** (1 / p)
    return (q - 1) * np.minimum(a, b)
def scales(s, h, wide, tall, thick, up=False):
    """Overlapping fans: each rises to its free edge and carries ribs."""
    if up: h = -h
    out = np.zeros_like(s); row = np.floor(h / tall)
    for k in (0, 1, 2):
        r = row + k; top = (r + 1) * tall
        shift = np.mod(r, 2) * 0.5
        c = (np.round(s / wide - shift) + shift) * wide
        dx, dy = (s - c) / (wide * 0.56), (top - h) / (tall * 1.9)
        d = np.sqrt(dx ** 2 + dy ** 2)
        a = np.arctan2(dx, dy + 0.12)
        rib = -.45 * (.5 - .5 * np.cos(a * 14)) * step(.4, .8, d) * step(.99, .9, d)
        out = np.maximum(out, np.clip(dy, 0, 1) * (1 + rib) * thick * step(1.05, 0.96, d))
    return out

angle = np.arctan2(X, Z)          # 0 at the front, +-pi at the back
back = step(0.9, 1.7, np.abs(angle))

# --- the fish's body, deep from front to back, and its tail that turns up before the chest
a = at(Y, (0, .98), (.7, 1.06), (2.2, 1.12), (3.6, 1.16), (5, 1.16), (9, 1.1))
bd = at(Y, (0, 1.42), (.7, 1.5), (2.2, 1.44), (3.6, 1.42), (5, 1.4), (9, 1.3))
cz = at(Y, (0, .12), (.8, 0), (2.4, -.22), (3.8, -.2), (5, -.12), (9, -.1))
body = ring(a, bd, cz, 2.6)
arc = angle * 1.32
# Cupped leaves nest round the small hole, the inner ones on top; angles run from the back (0) over the top.
rz, ry = Z - .5, Y - 1.47
rr, th = np.hypot(rz, ry), np.degrees(np.arctan2(ry, -rz))
fans, leaves = np.zeros_like(X), np.zeros_like(X)
for size in (((-95, .3), (-50, .42), (30, .46), (100, .44)), ((-75, .3), (-40, .62), (0, .7), (60, .84), (105, .9)),
             ((-20, .5), (0, .98), (45, 1.2), (85, 1.42), (112, 1.3)), ((25, .8), (50, 1.5), (80, 1.98), (100, 2.0), (118, 1.7))):
    edge = np.interp(th, [q[0] for q in size], [q[1] for q in size])
    inside = step(edge + .015, edge - .035, rr) * step(size[0][0] - 1, size[0][0] + 12, th) * step(size[-1][0] + 6, size[-1][0] - 10, th)
    fans += inside * (.035 + .075 * np.clip(rr / edge, 0, 1) ** 3); leaves = np.maximum(leaves, inside)
fans *= A > .5
body_s = body - np.maximum(fans, scales(arc, Y, .52, .32, .19) * step(.35, .8, np.abs(angle)) * (1 - leaves))
body_s = np.maximum(body_s, np.maximum(-Y - .42, Y - 6))
tail = rod([(-.02, .1, .95), (0, 1.0, 1.16), (0, 1.9, 1.24), (0, 2.6, 1.3)], [.6, .62, .5, .34])
tail_s = tail - scales(np.arctan2(X, Z - .7) * .62, Y, .4, .23, .1, up=True) * step(2.55, 2.1, Y) * step(.2, .6, Z)
solid = smin(body_s, tail_s, .1)
# The hole through the curl, and the dip that leads into it.
hole = np.sqrt((rz / .17) ** 2 + (ry / .27) ** 2)
solid = smax(solid, -np.maximum((hole - 1.55) * .2, .98 - A), .12)
solid = smax(solid, -(hole - 1) * .17, .04)
# Fluted fin that opens from the curl up to the chest, then the two-lobed tip.
fan = np.arctan2(X, Y - 1.5)
fin = ring(at(Y, (2, .34), (3.4, .82), (4, .9)), at(Y, (2, .5), (3.6, .42), (4, .4)), at(Y, (2, .98), (4, .98)), 2.2)
fin = np.maximum(fin - .014 * np.cos(fan * 16), np.maximum(1.9 - Y, Y - 4.1))
solid = smin(solid, fin, .08)
big = rod([(-.06, 2.2, 1.36), (-.1, 3.3, 1.45), (-.17, 4.2, 1.74), (-.25, 4.82, 2.12)], [.27, .27, .29, .25], flat=1.12)
small = rod([(.1, 2.6, 1.36), (.12, 3.5, 1.5), (.17, 4.15, 1.72), (.2, 4.5, 1.86)], [.18, .19, .2, .16])
solid = smin(solid, smin(big, small, .05), .09)

# --- the mane: stepped cloths of angular pleats, each flaring to a zigzag hem, closing over the crown
turn = np.abs(angle)
crown = np.clip(1 - np.clip((Y - 6.4) / 2.2, 0, 1) ** 2.5, 1e-4, 1) ** (1 / 2.5)
slots = np.zeros_like(X)                           # the long deep locks behind the face
for far, low in ((.78, 5.0), (1.02, 5.1), (1.3, 5.2), (1.62, 5.35), (1.93, 5.1), (2.2, 5.6)):
    mid = far + .05 * np.sin((Y - 5) * 1.3) + .1 * step(7.4, 8.3, Y)
    wide = .05 + .03 * step(8, 6, Y)
    slots = np.maximum(slots, np.exp(-((turn - mid) / wide) ** 2) * step(low, low + .7, Y) * step(8.25, 7.7, Y))
def cloth(hem, top, out, flare, pleats, zig, seed):
    phase = (angle / (2 * math.pi) + .5) * pleats + seed + .22 * np.sin(angle * 2.3 + seed * 9)
    f = phase - np.floor(phase); f = np.minimum(f, step(1, .9, f))   # a flat pleat, then its steep edge
    saw = 1 - np.abs(f - .5) * 2                   # 0 in a fold, 1 on its ridge
    t = np.clip((Y - hem) / (top - hem), 0, 1)
    soft = step(.5, 1.1, turn) * step(8.3, 7.2, Y)
    r = out + flare * (1 - t) ** 2.2 + (.075 * f + .05 * saw) * (1 - .6 * t) * soft - .1 * slots
    d = ring((a + r) * crown, (bd + r) * crown, cz, 2.4)
    return smax(d, hem + zig * (f - .5) * step(.3, .9, turn) - Y, .015)
low = np.where(turn > 1.5, 3.55, np.where(turn > 1.12, 4.75, 3.72))
mid = np.where(turn > 2.02, 4.95, np.where(turn > 1.45, 5.25, np.where(turn > .82, 4.95, 9.0)))
high = np.where(turn > 2.3, 6.35, 9.0)
mane = np.minimum(np.minimum(cloth(low, 6.2, .05, .27, 11, .3, .2), cloth(mid, 7.4, .15, .22, 9, .34, .63)), cloth(high, 8.2, .25, .16, 7, .36, .05))
# In front one smooth apron: cloths that overlap in a V below the jaw.
fold = sum(.085 * step(-.02, .05, A - at(Y, *line)) for line in (
    ((5.0, -.1), (5.15, 0), (5.5, .2), (6.0, .42), (6.6, .6), (7.4, .8)), ((4.4, -.1), (4.6, 0), (4.9, .13), (5.5, .4), (6.2, .66), (7.0, .86), (7.6, 1.0)),
    ((3.4, .25), (4.2, .3), (4.8, .42), (5.5, .68), (6.3, .9), (7.3, 1.02)), ((3.4, .7), (5, .86), (6.3, 1.06), (7.5, 1.14))))
mane = mane - fold * step(1.15, .8, turn) * step(7.5, 6.6, Y)
throat = np.maximum(A - at(Y, (5.6, -.4), (6.0, -.1), (6.4, .7), (7, .98), (9, .98)), .9 - Z)
mane = smax(smax(mane, -throat, .14), Y - 8.57, .05)
def flap(x, y, z, w, h, d, lean):
    u, v, q = X - x, Y - y, Z - z + (Y - y) * lean
    return np.maximum(np.maximum(np.abs(u) - w * (1 + .25 * v / h), np.abs(q) - d * (1 - .5 * v / h)), np.abs(v) - h * (1 + .5 * u / w * .4))
mane = np.minimum(mane, np.minimum(flap(-.5, 8.24, -.98, .3, .22, .24, .5), flap(.22, 8.36, -.7, .34, .2, .32, .5)))
solid = smin(solid, mane, .03)
# --- the head
face = egg(0, 7.28, .42, 1.17, 1.2, 1.08)
face = smin(face, egg(0, 8.08, .7, .9, .42, .66), .25)                      # forehead
face = smin(face, egg(.82, 6.9, .7, .42, .75, .55, A), .3)                   # cheeks
muzzle = smin(egg(0, 7.2, 1.34, .64, .42, .52), egg(.32, 7.05, 1.42, .36, .3, .42, A), .16)
muzzle = smin(muzzle, rod([(0, 8.06, 1.12), (0, 7.76, 1.42), (0, 7.52, 1.68)], [.27, .27, .26]), .2)   # bridge
face = smin(face, muzzle, .14)
ex, ey, ez = A - .57, Y - 7.77, Z - 1.09
face = smax(face, -egg(.57, 7.76, 1.46, .36, .21, .28, A), .12)
ball = np.sqrt(ex ** 2 + ey ** 2 + ez ** 2)
almond = np.abs(ey + .1 * ex) - .15 * (1 - (ex / .27) ** 2)
face = smin(face, np.maximum(ball - .31, -almond), .07)                      # the lids
face = np.minimum(face, ball - .24)
pupil = np.sqrt((A - .54) ** 2 + (Y - 7.78) ** 2)
face = np.maximum(face, -np.maximum(pupil - .085, 1.2 - Z))
face = smin(face, rod([(.24, 8.03, 1.3), (.5, 8.13, 1.26), (.76, 8.05, 1.1), (.95, 7.82, .86)], [.09, .11, .1, .06], A), .16)   # brow
nose = smin(egg(0, 7.52, 1.8, .3, .2, .2), egg(.23, 7.44, 1.7, .17, .16, .2, A), .1)
face = smin(face, nose, .1)
face = smax(face, -egg(.14, 7.36, 1.95, .085, .065, .13, A), .03)
face = smax(face, -rod([(0, 7.24, 2.0), (0, 6.8, 1.95)], [.03, .035]), .03)
for k in range(4):                                                           # whiskers
    p, q = (.64, 7.42 - .11 * k), (.86, 7.56 - .11 * k)
    t = np.clip(((A - p[0]) * .22 + (Y - p[1]) * .14) / .068, 0, 1)
    face = face + .05 * np.exp(-((A - p[0] - .22 * t) ** 2 + (Y - p[1] - .14 * t) ** 2) / .034 ** 2) * (Z > .7)
jaw = egg(0, 6.06, 1.14, .64, .36, .62, pitch=-.12)
jaw = smin(jaw, rod([(.68, 6.75, .85), (.56, 6.25, 1.05), (.27, 6.08, 1.45)], [.2, .2, .2], A), .14)
jaw = smin(jaw, rod([(0, 5.95, 1.15), (0, 5.55, 1.1), (0, 5.2, 1.08)], [.36, .27, .14]), .2)   # beard
face = smin(face, jaw, .1)
face = smax(face, -egg(0, 6.6, 1.55, .52, .3, .8), .05)                       # mouth
face = smin(face, egg(0, 6.35, 1.1, .3, .09, .42), .04)                       # tongue
for x, l, r, e in ((.085, .06, .085, .075), (.245, .06, .085, .075), (.41, .27, .1, .025)):
    z = 1.8 - x * .5
    face = smin(face, rod([(x, 6.92, z), (x, 6.88 - l, z)], [r, e], A), .01)
    face = smin(face, rod([(x, 6.26, z - .17), (x, 6.34 + l * .8, z - .15)], [r, e], A), .01)
ear = smin(egg(.9, 8.17, .12, .25, .3, .16, A), rod([(.92, 8.2, .12), (1.0, 8.56, .06)], [.18, .05], A), .08)
ear = smax(ear, -egg(1.0, 8.2, .3, .16, .25, .15, A), .03)
face = smin(face, ear, .06)
solid = smin(solid, face, .1)
solid = np.maximum(solid, -Y - .4)

grid = vdb.FloatGrid(1.0); grid.copyFromArray(solid.astype("f4") / CELL)
pts, tris, quads = grid.convertToPolygons(0.0, adaptivity=0.0)
pts = pts * CELL + lo
mesh = bpy.data.meshes.new("merlion")
flip = [tuple(int(i) for i in f) for f in list(quads) + list(tris)]
mesh.from_pydata([(p[0], -p[2], p[1]) for p in pts], [], flip); mesh.update()
bm = bmesh.new(); bm.from_mesh(mesh)
# Keep the statue, drop the crumbs.
bm.verts.ensure_lookup_table(); left = set(bm.verts); groups = []
while left:
    seed = left.pop(); g = [seed]; todo = [seed]
    while todo:
        for e in todo.pop().link_edges:
            for v in e.verts:
                if v in left: left.remove(v); g.append(v); todo.append(v)
    groups.append(g)
groups.sort(key=len, reverse=True); bmesh.ops.delete(bm, geom=[v for g in groups[1:] for v in g], context="VERTS")
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(mesh); bm.free()
ob = bpy.data.objects.new("merlion", mesh)
for o in list(bpy.data.objects):
    if o is not ob: bpy.data.objects.remove(o)
bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
print("raw", len(mesh.polygons), "groups", [len(g) for g in groups[:4]])
full = 2 * len(mesh.polygons)
def reduced(tris):
    """A copy with about `tris` triangles: positions, one normal and one shade per corner group."""
    o = bpy.data.objects.new("part", mesh.copy()); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = tris / full
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d")
    me = o.data
    for q in me.polygons: q.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(48)); me.calc_loop_triangles()
    return o, me
rng = np.random.default_rng(7); sphere = rng.normal(size=(40, 3)); sphere /= np.linalg.norm(sphere, axis=1)[:, None]
tree = BVHTree.FromPolygons([v.co[:] for v in mesh.vertices], [q.vertices[:] for q in mesh.polygons])
STONE = (.80, .715, .60)
def shade(p, nrm):
    """How open the spot is to the sky and the park: baked, as the small folds are finer than the game's own shading."""
    o = Vector(p) + Vector(nrm) * .03; free = 0.0; total = 0.0
    for s in sphere:
        c = float(np.dot(s, nrm)); d = Vector(s if c > 0 else -s); w = abs(c); total += w
        if tree.ray_cast(o, d, 1.6)[0] is None: free += w
    return free / total
def corners(me, out):
    seen = {}
    for tri in me.loop_triangles:
        for l in tri.loops:
            v = me.loops[l].vertex_index; nv = me.corner_normals[l].vector
            key = (v, round(nv.x, 1), round(nv.y, 1), round(nv.z, 1))
            if key not in seen:
                co = me.vertices[v].co; open_ = shade(co, nv) ** .8
                if math.hypot(abs(co.x) - .54, co.z - 7.78) < .1 and -co.y > 1.1: open_ *= .1
                seen[key] = len(out["p"]); out["p"].append((co.x, co.z + WAVE, -co.y)); out["n"].append((nv.x, nv.z, -nv.y))
                # Closed folds go warm and dark, as lime streaks do.
                out["c"].append(tuple(STONE[i] * (.42 + .58 * open_) * (1 if i < 1 else 1 - (.03 + .03 * i) * (1 - open_)) for i in range(3)))
            out["i"].append(seen[key])

# --- the wave it stands on: tiled bands that rise from the front, sweep over and run out behind
WAVE = 1.5
TILES = [(.02, .09, .42), (.40, .45, .46), (.03, .13, .46), (.30, .35, .40), (.03, .05, .30), (.46, .49, .48), (.03, .17, .44), (.22, .26, .34)]
RX, RZ, NX, NZ = 2.95, 2.9, 2.9, .1              # half the wave's size; the bands nest round (NX, NZ) and run on behind it
def wave(out, step_, sides):
    def spot(r, f):
        run = max(0, f - math.pi) * r; f = min(f, math.pi)
        x, z = NX + r * math.cos(f), NZ + r * math.sin(f) - run
        x += .16 * math.sin(run * 1.9) * min(1, r)
        return x, z, math.hypot(x / RX, z / RZ)
    # Every band has the same stations, so neighbours meet without a crack; what lies outside slides onto the rim.
    turns, wide = int(190 / sides ** .5), .24
    def point(r, v, i):
        rr = r + wide * v
        f = -1.2 + (math.pi + 1.2) * i / turns if i <= turns else math.pi + (i - turns) * step_ / rr
        x, z, q = spot(rr, f)
        if q > 1: x, z, q = x / q, z / q, 1
        edge = max(0, 1 - max(0, (q - .86) / .14) ** 2.2) ** .5              # the rim rolls under
        top = spot_height(x, z)
        fat = (.09 + .1 * max(0, min(1, (q - .7) / .25))) * math.sin(math.pi * min(1, max(0, v))) ** .7
        return Vector((x, (top + fat) * edge, z)), q
    def spot_height(x, z):
        q = math.hypot(x / RX, z / RZ); t = min(1, max(0, (-z - .3) / 2))
        return WAVE * max(0, 1 - max(0, (q - .42) / .72) ** 1.7) * (1 - .24 * t * t * (3 - 2 * t))
    band = {}
    for k in range(0, int(6 / wide)):
        r0 = max(.02, k * wide); g = TILES[k % len(TILES)]
        for i in range(turns + int(5 / step_)):
            tones = [.55 + .75 * float(rng.random()) for _ in range(2)]
            for j in range(sides):
                v0, v1 = j / sides, (j + 1) / sides
                quad = [point(r0, v0, i), point(r0, v0, i + 1), point(r0, v1, i + 1), point(r0, v1, i)]
                if all(q >= 1 for _, q in quad): continue
                a, b, c, d = (p for p, _ in quad); flat = (b - a).cross(d - a)
                if flat.length < 1e-7: flat = (c - b).cross(d - c)
                if flat.length < 1e-7: continue
                if flat.dot(Vector((a.x, 1.5, a.z))) < 0: flat = -flat; a, b, c, d = d, c, b, a
                s = len(out["p"])
                for p in (a, b, c, d):
                    m = flat.normalized(); near = band.setdefault((k, tuple(round(h, 3) for h in p)), []); near.append((len(out["p"]), flat))
                    out["p"].append(tuple(p)); out["n"].append(tuple(m))
                    dark = (.4 + .6 * min(1, p.y / .3)) * (.6 if (v0 == 0 and p in (quad[0][0], quad[1][0])) or (v1 == 1 and p in (quad[2][0], quad[3][0])) else 1)
                    out["c"].append(tuple(min(1, h * tones[2 * j // sides] * dark) for h in g))
                out["i"] += [s, s + 1, s + 2, s, s + 2, s + 3]
    for near in band.values():
        m = sum((flat for _, flat in near), Vector()).normalized()
        for at_, _ in near: out["n"][at_] = tuple(m)

def pack(out):
    p = np.array(out["p"]); assert len(p) < 65536, len(p)
    code = lambda a, kind: base64.b64encode(np.round(a).astype(kind).tobytes()).decode()
    return {"position": code(p * 1000, "<i2"), "normal": code(np.array(out["n"]) * 127, "i1"), "color": code(np.clip(np.array(out["c"]), 0, 1) * 255, "u1"), "index": code(np.array(out["i"]), "<u2")}
data = {"about": "Made by tools/blender/merlion.py: millimetres, normals of 127, linear colours of 255, base64."}
for name, tris, long, sides in (("large", 88000, .2, 5), ("small", 5200, .7, 2)):
    o, me = reduced(tris); stone = dict(p=[], n=[], c=[], i=[]); tiles = dict(p=[], n=[], c=[], i=[])
    corners(me, stone); wave(tiles, long, sides)
    print(name, len(stone["p"]), len(stone["i"]) // 3, "wave", len(tiles["i"]) // 3)
    data[name] = {"stone": pack(stone), "tiles": pack(tiles)}
    if name == "small": bpy.data.objects.remove(o)
json.dump(data, open("src/world/data/merlion.json", "w"))
bpy.data.objects.remove(ob); mesh = None

shot = next((q for q in args if q.endswith(".png")), None)
if shot:
    sc = bpy.context.scene; sc.render.engine = "BLENDER_WORKBENCH"; sh = sc.display.shading
    sh.light = "STUDIO"; sh.show_cavity = True; sh.cavity_type = "BOTH"; sh.color_type = "SINGLE"; sh.single_color = (.8, .78, .74); sh.show_shadows = True
    sc.render.resolution_x, sc.render.resolution_y = 620, 1000; sc.render.film_transparent = False
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60
    for name, (x, y, z), t in (("back", (2.6, 17, 2), 4.1), ("side", (-17, 0, 3), 4.3), ("front", (6.5, -16, 1.5), 4.2), ("face", (2.6, -8, 6.3), 7)):
        cam.location = (x, y, z); cam.rotation_euler = (Vector((0, 0, t)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = shot.replace(".png", f"-{name}.png"); bpy.ops.render.render(write_still=True)
