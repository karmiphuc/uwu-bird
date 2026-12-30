"""Sculpts the Merlion as one solid (numpy distances -> OpenVDB -> mesh) and writes src/world/data/merlion.json.
Run: /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/merlion.py [-- preview.png]
Measured from photographs: 8.6 m from the wave to the crest. x right, y up, z towards the water."""
import sys, math, json, base64
import bpy, bmesh, numpy as np
import openvdb as vdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CELL = 0.03
lo, hi = np.array([-2.1, -0.15, -2.4]), np.array([2.1, 8.95, 2.6])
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
        rib = 0.14 * np.cos(a * 13) * step(0.25, 0.6, d)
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
# Round fan leaves open over the hole, from the front of it to above it.
hx = np.sqrt((Y - 1.62) ** 2 + ((Z - .62) / .95) ** 2)
petal = (np.degrees(np.arctan2(Y - 1.62, Z - .62)) - 12) / 27
lobe = np.abs(petal - np.floor(petal) - .5) * 2
rim = 1.12 + .34 * np.sqrt(np.clip(1 - lobe ** 2, 0, 1)) + .3 * step(1, 4, petal)
leaves = np.where((petal > 0) & (petal < 5) & (Z > -.6), step(1.04, .97, hx / rim), 0)
fans = leaves * (.05 + .13 * hx / rim) * (1 + .1 * np.cos(petal * 2 * math.pi * 5))
body_s = body - np.maximum(fans, scales(arc, Y, .66, .34, .18) * step(.35, .8, np.abs(angle)) * (1 - leaves))
body_s = np.maximum(body_s, np.maximum(-Y - .1, Y - 6))
tail = rod([(-.02, .1, .95), (0, 1.0, 1.16), (0, 1.9, 1.24), (0, 2.6, 1.3)], [.6, .62, .5, .34])
tail_s = tail - scales(np.arctan2(X, Z - .7) * .62, Y, .4, .23, .1, up=True) * step(2.55, 2.1, Y) * step(.2, .6, Z)
solid = smin(body_s, tail_s, .1)
# The round hole through the curl, with its two raised rims.
well = np.maximum(hx - .62, .86 - A)
solid = smax(solid, -well, .06)
solid = smin(solid, np.sqrt((hx - .5) ** 2 + (A - .88) ** 2) - .13, .1)
solid = np.maximum(solid, -(hx - .33))
# Fluted fin that opens from the curl up to the chest, then the two-lobed tip.
fan = np.arctan2(X, Y - 1.5)
fin = ring(at(Y, (2, .34), (3.4, .82), (4, .9)), at(Y, (2, .5), (3.6, .42), (4, .4)), at(Y, (2, .98), (4, .98)), 2.2)
fin = np.maximum(fin - .035 * np.cos(fan * 24), np.maximum(1.9 - Y, Y - 4.1))
solid = smin(solid, fin, .08)
big = rod([(-.06, 2.2, 1.36), (-.1, 3.3, 1.45), (-.17, 4.2, 1.72), (-.25, 4.78, 2.02)], [.27, .27, .29, .25], flat=1.12)
small = rod([(.1, 2.6, 1.36), (.12, 3.5, 1.5), (.17, 4.15, 1.72), (.2, 4.5, 1.86)], [.18, .19, .2, .16])
solid = smin(solid, smin(big, small, .05), .09)

# --- the mane: stepped cloths of angular pleats, each flaring to a zigzag hem, closing over the crown
turn = np.abs(angle)
crown = np.clip(1 - np.clip((Y - 6.4) / 2.06, 0, 1) ** 2.5, 1e-4, 1) ** (1 / 2.5)
slots = np.zeros_like(X)                           # the long deep locks behind the face
for far, low in ((.78, 5.0), (1.02, 5.1), (1.3, 5.2), (1.62, 5.35), (1.93, 5.1), (2.2, 5.6)):
    mid = far + .05 * np.sin((Y - 5) * 1.3) + .1 * step(7.4, 8.3, Y)
    wide = .03 + .03 * step(8, 6, Y)
    slots = np.maximum(slots, np.exp(-((turn - mid) / wide) ** 2) * step(low, low + .7, Y) * step(8.25, 7.7, Y))
def cloth(hem, top, out, flare, pleats, zig, seed):
    phase = (angle / (2 * math.pi) + .5) * pleats + seed + .22 * np.sin(angle * 2.3 + seed * 9)
    f = phase - np.floor(phase)
    saw = 1 - np.abs(f - .5) * 2                   # 0 in a fold, 1 on its ridge
    t = np.clip((Y - hem) / (top - hem), 0, 1)
    soft = step(.5, 1.1, turn) * step(8.3, 7.2, Y)
    r = out + flare * (1 - t) ** 2.2 + (.075 * f + .05 * saw) * (1 - .6 * t) * soft - .17 * slots
    d = ring((a + r) * crown, (bd + r) * crown, cz, 2.4)
    return smax(d, hem + zig * (f - .5) * step(.3, .9, turn) - Y, .015)
low = np.where(turn > 1.5, 3.55, np.where(turn > 1.12, 4.75, 3.72))
mid = np.where(turn > 2.02, 4.95, np.where(turn > 1.45, 5.25, 4.95))
high = np.where(turn > 2.3, 6.35, 9.0)
mane = np.minimum(np.minimum(cloth(low, 6.2, .05, .27, 11, .3, .2), cloth(mid, 7.4, .15, .22, 9, .34, .63)), cloth(high, 8.2, .25, .16, 7, .36, .05))
throat = np.maximum(A - at(Y, (3.4, .42), (4.6, .4), (5.6, .62), (6.4, .8), (9, .95)), .92 - Z)
mane = smax(smax(mane, -throat, .07), Y - 8.44, .05)
def flap(x, y, z, w, h, d, lean):
    u, v, q = X - x, Y - y, Z - z + (Y - y) * lean
    return np.maximum(np.maximum(np.abs(u) - w * (1 + .25 * v / h), np.abs(q) - d * (1 - .5 * v / h)), np.abs(v) - h * (1 + .5 * u / w * .4))
mane = np.minimum(mane, np.minimum(flap(-.62, 8.2, -.95, .34, .3, .3, .5), flap(.2, 8.3, -.62, .42, .27, .42, .5)))
solid = smin(solid, mane, .03)
# Chest and the V of folds that hang from the jaw.
chest = egg(0, 5.0, .75, .95, 1.5, .62)
solid = smin(solid, chest, .08)
for w0, w1, y1, r in ((.98, .22, 4.45, .15), (.72, .12, 4.75, .12), (.46, .05, 5.0, .1)):
    solid = smin(solid, rod([(w0, 6.5, .98), (w0 * .82, 5.75, 1.3), ((w0 + w1) / 2, 5.1, 1.42), (w1, y1, 1.4)], [r * 1.2, r * 1.15, r, r * .5], A), .045)

# --- the head
face = egg(0, 7.32, .42, 1.12, 1.16, 1.06)
face = smin(face, egg(0, 7.98, .78, .74, .42, .55), .25)                       # forehead
face = smin(face, egg(.8, 6.95, .82, .4, .7, .45, A), .25)                   # cheeks
muzzle = egg(0, 7.18, 1.36, .6, .42, .52)
muzzle = smin(muzzle, egg(.29, 7.02, 1.45, .34, .27, .42, A), .16)
muzzle = smin(muzzle, rod([(0, 7.95, 1.12), (0, 7.62, 1.46), (0, 7.42, 1.72)], [.3, .3, .27]), .2)  # bridge
face = smin(face, muzzle, .13)
sock = egg(.48, 7.76, 1.42, .3, .19, .25, A)
face = smax(face, -sock, .1)
face = smin(face, egg(.47, 7.75, 1.2, .26, .18, .19, A), .02)               # eyeball
face = smin(face, rod([(.2, 7.97, 1.36), (.5, 8.05, 1.28), (.84, 7.88, .98)], [.09, .11, .08], A), .12)
face = smin(face, rod([(.24, 7.8, 1.38), (.48, 7.9, 1.36), (.76, 7.8, 1.08)], [.04, .065, .04], A), .03)   # upper lid  # brow
face = smin(face, rod([(.27, 7.62, 1.4), (.48, 7.55, 1.33), (.7, 7.62, 1.14)], [.04, .06, .04], A), .04)   # lower lid
face = smax(face, -egg(.45, 7.76, 1.42, .085, .085, .1, A), .015)             # pupil
nose = smin(egg(0, 7.42, 1.84, .27, .2, .2), egg(.21, 7.36, 1.74, .15, .14, .19, A), .1)
face = smin(face, nose, .1)
face = smax(face, -egg(.13, 7.26, 1.98, .065, .06, .1, A), .03)
face = smax(face, -rod([(0, 7.16, 2.0), (0, 6.75, 1.95)], [.03, .035]), .03)
jaw = egg(0, 6.12, 1.12, .56, .3, .6, pitch=-.12)
jaw = smin(jaw, rod([(.62, 6.75, .85), (.52, 6.25, 1.05), (.25, 6.08, 1.45)], [.2, .2, .2], A), .14)
face = smin(face, jaw, .1)
mouth = egg(0, 6.56, 1.55, .47, .27, .78)
face = smax(face, -mouth, .05)
face = smin(face, egg(0, 6.33, 1.1, .3, .09, .42), .04)                       # tongue
for x, l, r in ((.08, .09, .075), (.33, .26, .085)):
    z = 1.76 - x * .5
    face = smin(face, rod([(x, 6.86, z), (x, 6.8 - l, z)], [r, r * .3], A), .015)
    face = smin(face, rod([(x, 6.26, z - .17), (x, 6.36 + l * .8, z - .15)], [r, r * .35], A), .015)
ear = smax(rod([(.98, 7.95, .62), (1.1, 8.27, .58)], [.25, .1], A), -egg(1.06, 8.08, .84, .12, .2, .16, A), .03)
face = smin(face, ear, .06)
solid = smin(solid, face, .045)
solid = np.maximum(solid, -Y - .1)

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
STONE = (.74, .715, .65)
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
                seen[key] = len(out["p"]); out["p"].append((co.x, co.z + WAVE, -co.y)); out["n"].append((nv.x, nv.z, -nv.y))
                # Closed folds go warm and dark, as lime streaks do.
                out["c"].append(tuple(STONE[i] * (.42 + .58 * open_) * (1 if i < 1 else 1 - (.03 + .03 * i) * (1 - open_)) for i in range(3)))
            out["i"].append(seen[key])

# --- the wave it stands on: tiled bands that rise from the front, sweep over and run out behind
WAVE = 1.5
TILES = [(.012, .035, .22), (.16, .19, .23), (.03, .065, .33), (.40, .43, .43), (.02, .04, .18), (.10, .10, .17), (.05, .11, .40), (.27, .31, .33)]
RX, RZ, CX, CZ = 2.95, 2.5, 4.3, 3.1               # half the wave's size; the bands turn about (CX, CZ)
def wave(out, step_, sides):
    def spot(r, f):
        x, z = CX - r * math.cos(f), CZ - r * math.sin(f)
        q = math.hypot(x / RX, z / RZ)
        y = WAVE * max(0, 1 - max(0, (q - .42) / .72) ** 1.7) - .1 * max(0, math.sin(x * 1.5 + 1.2)) * min(1, q)
        return x, y, z, q
    def ends(r):
        inside = [f for f in np.linspace(-.6, 2.4, 1500) if spot(r, f)[3] <= 1]
        return (inside[0], inside[-1]) if inside else None
    wide = .25
    for k in range(1, int(8 / wide)):
        r0 = k * wide; e0, e1 = ends(r0), ends(r0 + wide)
        if e0 is None and e1 is None: continue
        e0, e1 = (e or ((o[0] + o[1]) / 2,) * 2 for e, o in ((e0, e1), (e1, e0)))
        many = max(2, int((e0[1] - e0[0]) * r0 / step_)); g = TILES[k % len(TILES)]
        def point(i, j):
            v = j / sides; f0, f1 = (e[0] + (e[1] - e[0]) * i / many for e in (e0, e1))
            x, y, z, q = spot(r0 + wide * v, f0 + (f1 - f0) * v)
            swell = 1 + .11 * math.sin(math.pi * v) ** .6 / max(.6, q) * (q > .6)
            return Vector((x * swell, y + .11 * math.sin(math.pi * v) ** .6, z * swell))
        for i in range(-1, many + 1):
            tone = .75 + .5 * float(rng.random())
            for j in range(sides):
                a, d = (point(max(0, min(many, i)), w) for w in (j, j + 1)); b, c = (point(max(0, min(many, i + 1)), w) for w in (j, j + 1))
                if i == -1: a, d = (Vector((v.x * .97, 0, v.z * .97)) for v in (a, d))
                if i == many: b, c = (Vector((v.x * .97, 0, v.z * .97)) for v in (b, c))
                nrm = (b - a).cross(d - a).normalized(); quad = [a, b, c, d]
                m = (a + c) / 2
                if nrm.dot(Vector((0, 1, 0) if 0 <= i < many else (m.x, 0, m.z))) < 0: quad.reverse(); nrm = -nrm
                dark = .55 + .45 * min(1, m.y / .4); s = len(out["p"])
                for v in quad: out["p"].append(tuple(v)); out["n"].append(tuple(nrm)); out["c"].append(tuple(min(1, h * tone * dark) for h in g))
                out["i"] += [s, s + 1, s + 2, s, s + 2, s + 3]

def pack(out):
    p = np.array(out["p"]); assert len(p) < 65536, len(p)
    code = lambda a, kind: base64.b64encode(np.round(a).astype(kind).tobytes()).decode()
    return {"position": code(p * 1000, "<i2"), "normal": code(np.array(out["n"]) * 127, "i1"), "color": code(np.clip(np.array(out["c"]), 0, 1) * 255, "u1"), "index": code(np.array(out["i"]), "<u2")}
data = {"about": "Made by tools/blender/merlion.py: millimetres, normals of 127, linear colours of 255, base64."}
for name, tris, long, sides in (("large", 46000, .3, 5), ("small", 5200, .7, 2)):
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
