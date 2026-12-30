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
lo, hi = np.array([-2.1, -0.45, -2.5]), np.array([2.1, 8.95, 2.7])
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
# The side photograph was taken 18 degrees ahead of square: what it shows at depth u lies further forward, the more
# so the wider it stands from the middle. Shapes traced on it use this depth instead of Z.
U = .95 * Z - .31 * (np.sqrt(A ** 2 + .04) - .2)
def egg(cx, cy, cz, rx, ry, rz, x=None, pitch=0.0, p=2, z=None):
    x = X if x is None else x
    dy, dz = Y - cy, (Z if z is None else z) - cz
    if pitch: c, s = math.cos(pitch), math.sin(pitch); dy, dz = dy * c - dz * s, dy * s + dz * c
    q = ((np.abs(x - cx) / rx) ** p + (np.abs(dy) / ry) ** p + (np.abs(dz) / rz) ** p) ** (1 / p)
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
        dx, dy = (s - c) / (wide * 0.57), (top - h) / (tall * 1.5)
        d = np.sqrt(dx ** 2 + dy ** 2)
        a = np.arctan2(dx, dy + 0.12)
        rib = -.2 * (.5 - .5 * np.cos(a * 20)) * step(.35, .75, d)
        hem_ = d * (1.015 - .02 * np.cos(a * 20))                            # a scalloped free edge
        out = np.maximum(out, np.clip(dy, 0, 1) * (1 + rib) * thick * step(1.04, 0.98, hem_))
    return out

angle = np.arctan2(X, Z)          # 0 at the front, +-pi at the back
back = step(0.9, 1.7, np.abs(angle))

# --- the fish's body, deep from front to back, and its tail that turns up before the chest.
# All outlines were traced on a photograph taken square to its side.
a = at(Y, (-.4, .72), (0, .84), (.4, .96), (1, 1.02), (2.2, 1.06), (3.6, 1.1), (5, 1.1), (9, 1.05))
bd = at(Y, (-.4, .9), (0, 1.12), (.4, 1.38), (.9, 1.48), (1.8, 1.48), (3, 1.4), (4, 1.36), (5, 1.3), (9, 1.25))
cz = at(Y, (-.4, .1), (0, .12), (.4, .17), (.9, .1), (2, -.02), (3.5, -.04), (9, 0))
body = ring(a, bd, cz, 2.6)
arc = angle * 1.32
# Long fronds fan out from beside the small hole, each over the one behind it, and a smooth curl closes round it.
# Traced in pixels of the side photograph, 109 to the metre; the hole lies at (372, 818).
rz, ry = U - .72, Y - 1.47
fans, leaves = np.zeros_like(X), np.zeros_like(X)
def frond(points, wide, thick, lift, curl=False):
    global fans, leaves
    q = [np.array((.9 + (372 - x) / 109, (975 - y) / 109)) for x, y in points]
    # A smooth line through the three to five points.
    line = [q[0]]
    for i in range(len(q) - 1):
        p0, p1, p2, p3 = q[max(0, i - 1)], q[i], q[i + 1], q[min(len(q) - 1, i + 2)]
        for t in (.25, .5, .75, 1):
            line.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    d = np.full_like(X, 9.0)
    for i, (u, v) in enumerate(zip(line, line[1:])):
        w = v - u; t = np.clip(((U - u[0]) * w[0] + (Y - u[1]) * w[1]) / float(w @ w), 0, 1)
        f = (i + t) / (len(line) - 1); half = wide / 109 * (.45 + .55 * step(0, .55, f))
        d = np.minimum(d, np.hypot(U - u[0] - w[0] * t, Y - u[1] - w[1] * t) / half)
    inside = step(1.06, .86, d)
    high = lift + thick * (np.sqrt(np.clip(1 - (d * .92) ** 2, 0, 1)) if curl else .55 + .45 * np.clip(d, 0, 1) ** 3)
    fans = fans * (1 - inside) + inside * high; leaves = np.maximum(leaves, step(1.05, .97, d))
for i, (points, wide) in enumerate((
    (((335, 745), (322, 680), (316, 615)), 21), (((345, 742), (350, 680), (362, 610)), 25), (((352, 738), (375, 680), (412, 625)), 29),
    (((358, 735), (400, 690), (452, 680)), 28), (((360, 738), (420, 712), (474, 746)), 28), (((362, 750), (425, 744), (468, 796)), 28))):
    frond(points, wide * 1.12, .08, .05 + .016 * i)
frond(((358, 772), (408, 776), (440, 818), (424, 862), (384, 876)), 27, .11, .06, True)
fans *= A > .5
body_s = body - np.maximum(fans, scales(arc, Y, .66, .31, .17) * step(.35, .8, np.abs(angle)) * (1 - leaves))
body_s = np.maximum(body_s, np.maximum(-Y - .42, Y - 6))
tail = rod([(-.02, .15, 1.0), (0, .9, 1.13), (0, 1.7, 1.1), (0, 2.5, 1.2)], [.52, .6, .54, .34])
tail_s = tail - scales(np.arctan2(X, Z - .7) * .62, Y, .46, .3, .17, up=True) * step(2.45, 2.05, Y) * step(.3, .7, Z)
solid = smin(body_s, tail_s, .1)
# The hole through the curl, and the dip that leads into it.
hole = np.sqrt(((Z - .97) / .23) ** 2 + (ry / .31) ** 2)
solid = smax(solid, -np.maximum((hole - 2.1) * .14, .98 - A), .12)
solid = smax(solid, -(hole - 1) * .12, .04)
# Fluted fin that opens from the curl up to the chest, then the two-lobed tip.
fan = np.arctan2(X, Y - 1.5)
fin = ring(at(Y, (2, .34), (3.4, .8), (4, .88)), at(Y, (2, .5), (3.6, .42), (4, .4)), at(Y, (2, 1.0), (4, 1.0)), 2.2)
fin = np.maximum(fin - .014 * np.cos(fan * 16), np.maximum(1.9 - Y, Y - 4.1))
solid = smin(solid, fin, .08)
big = rod([(-.02, 2.1, 1.3), (-.05, 2.9, 1.4), (-.08, 3.5, 1.6), (-.13, 4.0, 1.86), (-.17, 4.4, 2.1), (-.2, 4.72, 2.3)], [.33, .33, .32, .31, .29, .25], flat=1.2)
small = rod([(.14, 2.6, 1.3), (.16, 3.5, 1.52), (.2, 4.1, 1.72), (.22, 4.6, 1.93)], [.24, .26, .26, .2])
solid = smin(solid, smin(big, small, .2), .06)

# --- the mane: a few broad panels over each other. Folds start at the ear, sweep back and end in stepped hems.
turn = np.arctan2(A, U)
wide = at(Y, (3, 1.24), (5, 1.27), (6.5, 1.32), (7.3, 1.28), (7.85, 1.17), (8.12, .98), (8.3, .74), (8.45, .4), (9, .3))
long_ = at(Y, (3, 1.47), (6.5, 1.5), (7.2, 1.47), (7.7, 1.33), (8.0, 1.17), (8.2, .98), (8.34, .74), (8.45, .4), (9, .3))
FOLDS = [((3.4, 1.47), (4.65, 1.42), (5.9, 1.53), (7.1, 1.7), (7.7, 1.5), (8.1, 1.05), (8.4, .7)),
         ((3.4, 1.78), (4.9, 1.8), (5.75, 1.86), (7.1, 1.94), (7.8, 1.76), (8.2, 1.4), (8.45, 1.1)),
         ((3.4, 2.08), (4.7, 2.08), (5.9, 2.13), (7.1, 2.2), (8.35, 2.08), (8.6, 2.0)),
         ((3.4, 2.32), (5, 2.36), (5.9, 2.5), (7.2, 2.5), (8.35, 2.36), (8.6, 2.3)),
         ((3.4, 2.66), (5, 2.76), (5.9, 2.84), (7.1, 2.82), (8.27, 2.65), (8.6, 2.6)),
         ((3.4, 3.142), (9, 3.142))]
pleat = np.zeros_like(X)                             # each rises to the rear and drops sharply at the next fold
for p, q in zip(FOLDS, FOLDS[1:]):
    u0, u1 = at(Y, *p), at(Y, *q); f = (turn - u0) / (u1 - u0)
    pleat += np.clip(f, 0, 1) ** 1.3 * step(1.0, .86, f) * (f > 0) * .16
pleat *= step(8.5, 8.15, Y)
slim = at(Y, (3.8, 0), (5, .08), (6.4, .14), (9, .14))   # the back of the head stands nearer than its front
def panel(hem, off, flare, high, soft=.02):
    t = np.clip((Y - hem) / 1.5, 0, 1)
    r = off + flare * (1 - t) ** 2 + pleat * high
    return smax(ring(wide + r, long_ - slim + r, slim, 2.3), hem - Y, soft)
def between(d, u0, u1): return np.maximum(d, np.maximum(u0 - turn, turn - u1) * 1.3)
hem = lambda *points: np.interp(turn, [p[0] for p in points], [p[1] for p in points]).astype("f4")
front_ = panel(hem((0, 3.4), (.38, 3.5), (1.47, 4.0), (3.2, 4.0)), .06 * step(5.7, 4.9, Y), .1, 0)
middle = panel(hem((1.4, 4.6), (1.8, 4.9), (2.1, 4.7)), 0, .1, 1)
rear = panel(hem((2.06, 3.8), (2.36, 3.58), (2.7, 3.4), (2.76, 3.64), (3.142, 3.42)), .0, .24, 1)
upper = panel(hem((2.3, 4.96), (2.62, 5.05), (2.8, 5.2), (2.86, 4.72), (3.142, 4.9)), .09, .2, 1)
top = panel(hem((2.7, 6.24), (2.85, 6.12), (3.0, 6.3), (3.142, 6.1)), .19, .16, 1)
mane = np.minimum(between(front_, -1, 1.45), between(middle, 1.4, 2.1))
mane = np.minimum(mane, np.minimum(between(rear, 2.06, 4), np.minimum(between(upper, 2.34, 4), between(top, 2.72, 4))))
# Round strands with grooves between them sweep from beside the ear, under the jaw and down to the chest.
def groove(d): return .07 * np.exp(-(d / .06) ** 2) - .075 * np.exp(-((d - .17) / .11) ** 2)
fold = sum(groove(turn - at(Y, *line)) for line in (
    ((4.9, -.2), (5.08, .1), (5.6, .7), (6.2, 1.1), (6.75, 1.44), (7.3, 1.53), (7.9, 1.48)),
    ((4.6, -.1), (5.03, .32), (5.7, .955), (6.43, 1.42), (7.01, 1.63), (7.54, 1.62), (8.1, 1.5)),
    ((4.3, .5), (4.84, 1.0), (5.66, 1.3), (6.38, 1.63), (7.01, 1.79), (7.69, 1.72), (8.2, 1.55))))
mane = mane + fold * step(4.3, 4.9, Y) * step(8.35, 7.9, Y)
# Every broad fold of the side is parted once more, so that the mane hangs in eight or nine locks.
for p, q in zip(FOLDS[:4], FOLDS[1:5]):
    mane = mane + groove(turn - (at(Y, *p) * .55 + at(Y, *q) * .45)) * .8 * step(3.6, 4.4, Y) * step(8.4, 8.1, Y)
face_edge = at(Y, (5.4, .1), (5.65, .34), (6.06, .93), (6.6, 1.16), (7.2, 1.4), (7.6, 1.42), (7.95, 1.05), (8.25, .7), (9, .5))
mane = smax(mane, np.minimum((face_edge - turn) * 1.2, Y - 5.5), .05)
def flap(x, y, z, w, h, d, lean):
    u, v, q = X - x, Y - y, Z - z + (Y - y) * lean
    return np.maximum(np.maximum(np.abs(u) - w * (1 + .25 * v / h), np.abs(q) - d * (1 - .5 * v / h)), np.abs(v) - h * (1 + .5 * u / w * .4))
mane = np.minimum(mane, np.minimum(flap(-.34, 8.1, -1.0, .28, .13, .16, 0), flap(.3, 8.16, -.92, .3, .13, .16, 0)))
mane = smax(mane, np.where(Y > 7.2, egg(0, 7.1, -.1, 1.85, 1.36, 1.85), -9), .05)      # one round crown
solid = smin(solid, mane, .03)
# --- the head, traced on a photograph from the side and checked on two from the front
straight = Z; Z = np.where(Z > 1.35, 1.35 + (Z - 1.35) / 1.27, Z)            # a long muzzle
face = egg(0, 7.1, .15, 1.27, 1.2, 1.2, z=U)
face = smin(face, egg(0, 7.76, .5, 1.04, .5, .74), .25)                     # forehead
face = smin(face, egg(.8, 6.72, .52, .45, .74, .62, A, z=U), .3)             # cheeks
muzzle = smin(egg(0, 7.0, 1.32, .62, .47, .74, p=2.6), egg(.34, 6.86, 1.53, .44, .37, .53, A, p=2.3), .1)
muzzle = smin(muzzle, rod([(0, 7.66, 1.02), (0, 7.5, 1.42), (0, 7.3, 1.76)], [.22, .24, .22], flat=1.25), .1)   # bridge
face = smin(face, muzzle, .14)
face = smin(face, egg(0, 7.76, 1.2, .33, .23, .26), .07)                    # the knot between the brows
# The eyes look ahead and a little out, large and round under a double lid.
EX, EY, EZ = .62, 7.4, 1.05
ex, ey, ez = A - EX, Y - EY, Z - EZ
ahead, aside = ex * .5 + ez * .87, ex * .87 - ez * .5
face = smax(face, -egg(EX + .06, EY, EZ + .3, .33, .17, .1, A), .08)
ball = np.sqrt(ex ** 2 + ey ** 2 + ez ** 2)
under = [(EX - .34, EY + .02, EZ + .36), (EX - .12, EY - .19, EZ + .36), (EX + .11, EY - .24, EZ + .29), (EX + .32, EY - .19, EZ + .12), (EX + .43, EY - .06, EZ - .04)]
face = smin(face, rod(under, [.04, .05, .06, .05, .04], A), .04)              # the lower lid
lid = [(EX - .34, EY + .02, EZ + .36), (EX - .16, EY + .17, EZ + .39), (EX + .09, EY + .2, EZ + .34), (EX + .32, EY + .1, EZ + .16), (EX + .43, EY - .06, EZ - .04)]
face = smin(face, rod(lid, [.05, .1, .12, .1, .04], A), .025)              # the heavy upper lid
face = np.minimum(face, ball - .36)
face = np.maximum(face, -np.maximum(np.sqrt(aside ** 2 + ey ** 2) - .088, .26 - ahead))
face = smin(face, rod([(.16, 7.68, 1.4), (.32, 7.77, 1.4), (.54, 7.82, 1.33), (.78, 7.76, 1.17), (.99, 7.58, .96), (1.08, 7.36, .8)], [.05, .06, .065, .06, .05, .04], A), .1)   # brow
face = smin(face, rod([(.36, 7.21, 1.3), (.66, 7.15, 1.22), (.95, 7.25, 1.0)], [.03, .05, .03], A), .1)          # under the eye
nose = smin(egg(0, 7.3, 1.86, .34, .22, .25), egg(.26, 7.15, 1.88, .18, .17, .23, A), .06)
face = smin(face, nose, .035)
face = smax(face, -egg(.22, 7.08, 2.1, .11, .085, .16, A), .04)
face = smax(face, -rod([(0, 6.94, 2.1), (0, 6.55, 1.98)], [.05, .06]), .06)
for k in range(4):                                                           # whiskers, on the side of the muzzle
    p, q = (1.8, 6.84 + .075 * k), (1.38, 6.72 + .12 * k)
    t = np.clip(((straight - p[0]) * (q[0] - p[0]) + (Y - p[1]) * (q[1] - p[1])) / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2), 0, 1)
    face = face - .032 * np.exp(-((straight - p[0] - (q[0] - p[0]) * t) ** 2 + (Y - p[1] - (q[1] - p[1]) * t) ** 2) / .034 ** 2) * step(.3, .6, A)
jaw = egg(0, 5.94, 1.27, .57, .31, .5, p=3.2)
jaw = smin(jaw, rod([(.86, 6.5, .62), (.76, 6.1, .92), (.34, 5.95, 1.36)], [.26, .24, .2], A), .14)
jaw = smin(jaw, rod([(0, 5.72, 1.12), (0, 5.4, 1.16), (0, 5.0, 1.24)], [.44, .36, .2]), .22)   # beard
face = smin(face, jaw, .1)
face = smax(face, -smin(egg(0, 6.35, 1.6, .7, .2, .9, p=2.4, z=U), egg(0, 6.38, .82, .88, .29, .5, z=U), .1), .06)        # mouth
face = smin(face, egg(0, 6.22, 1.1, .32, .1, .45), .04)                      # tongue
face = smin(face, rod([(0, 6.38, .5), (0, 6.38, 1.42)], [.19, .17]), .01)    # the pipe
def tooth(x, y, z, w, h, d): return egg(x, y, z, w, h, d, A, p=5)
for x in (.085, .255): face = np.minimum(face, tooth(x, 6.53, 1.8 - x * .3, .082, .09, .07))
for x in (0, .125, .25): face = np.minimum(face, tooth(x, 6.19, 1.67 - x * .35, .056, .06, .055))
face = smin(face, rod([(.43, 6.58, 1.64), (.44, 6.36, 1.62)], [.09, .025], A), .01)
face = smin(face, rod([(.4, 6.14, 1.5), (.41, 6.34, 1.5)], [.085, .03], A), .01)
Z = straight
# Ears: broad triangles with a hollow that opens forward, on the side of the crown.
ear = smin(egg(1.15, 7.66, .4, .16, .3, .24, A), rod([(1.18, 7.76, .4), (1.25, 8.08, .28)], [.22, .06], A), .1)
ear = smax(ear, -egg(1.25, 7.72, .64, .12, .25, .23, A), .025)
face = smin(face, ear, .05)
solid = smin(solid, face, .1)
# Fine folds run from the brow over the crown to the back.
for c in (.2, .46, .74): solid = solid + .034 * np.exp(-((A - c * (1.12 - .2 * Z)) / .034) ** 2) * step(7.95, 8.12, Y) * step(.85, .55, Z)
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
rng = np.random.default_rng(7); sphere = rng.normal(size=(72, 3)); sphere /= np.linalg.norm(sphere, axis=1)[:, None]
tree = BVHTree.FromPolygons([v.co[:] for v in mesh.vertices], [q.vertices[:] for q in mesh.polygons])
STONE = (.95, .85, .70)
def shade(p, nrm):
    """How open the spot is to the sky and the park: baked, as the small folds are finer than the game's own shading."""
    o = Vector(p) + Vector(nrm) * .03; free = 0.0; total = 0.0
    for s in sphere:
        c = float(np.dot(s, nrm)); d = Vector(s if c > 0 else -s); w = abs(c); total += w
        # The sky above gives far more than the ground below, so ledges are light and undersides dark.
        if tree.ray_cast(o, d, 1.6)[0] is None: free += w * (1.45 if d.z > .25 else 1 if d.z > -.1 else .4)
    return min(1.12, free / total)
def pupil(co):
    aside = (abs(co.x) - EX) * .87 - (-co.y - EZ) * .5
    return .1 if math.hypot(aside, co.z - EY) < .08 else 1
grads = [np.gradient(solid, axis=i) for i in range(3)]
def lie(co, near):
    """The sculpt's own direction at a spot: the thinned mesh has long triangles that would shade in streaks."""
    g = (np.array((co.x, co.z, -co.y)) - lo) / CELL; i = np.clip(np.floor(g).astype(int), 1, n - 3); f = g - i; v = np.zeros(3)
    for k in range(8):
        o = np.array((k & 1, k >> 1 & 1, k >> 2)); w = float(np.prod(np.where(o == 1, f, 1 - f))); j = tuple(i + o)
        v += w * np.array([q[j] for q in grads])
    l = np.linalg.norm(v)
    if l < 1e-6: return near
    v = Vector((v[0] / l, -v[2] / l, v[1] / l))
    return v if v.dot(near) > .72 else near
def corners(me, out):
    seen = {}
    for tri in me.loop_triangles:
        for l in tri.loops:
            v = me.loops[l].vertex_index; nv = lie(me.vertices[v].co, me.corner_normals[l].vector)
            key = (v, round(nv.x, 1), round(nv.y, 1), round(nv.z, 1))
            if key not in seen:
                co = me.vertices[v].co; open_ = shade(co, nv) ** .8
                if math.dist((abs(co.x), co.z, -co.y), (EX + .13, EY, EZ + .2)) < .36: open_ = max(open_, .8) * pupil(co)
                if abs(co.x) < .74 and 6.08 < co.z < 6.62 and .3 < -co.y < 1.42: open_ *= .2          # the throat
                if abs(co.x) < 1 and math.hypot((-co.y - .97) / .165, (co.z - 1.47) / .27) < 1.06: open_ *= .1   # the hole goes right through
                seen[key] = len(out["p"]); out["p"].append((co.x, co.z + WAVE, -co.y)); out["n"].append((nv.x, nv.z, -nv.y))
                # Closed folds go warm and dark, as lime streaks do.
                out["c"].append(tuple(STONE[i] * (.16 + .84 * open_ ** 1.25) * (1 if i < 1 else 1 - (.03 + .03 * i) * max(0, 1 - open_)) for i in range(3)))
            out["i"].append(seen[key])

# --- the wave it stands on: tiled bands that rise from the front, sweep over and run out behind
WAVE = 1.5
TILES = [(.012, .055, .19), (.17, .17, .15), (.02, .085, .23), (.012, .05, .17), (.2, .195, .17), (.018, .075, .21), (.05, .05, .2), (.13, .15, .16), (.02, .13, .2)]
RX, RZ, NX, NZ = 3.3, 4.5, 3.2, 3.1              # half the wave's size; the bands nest round (NX, NZ) and run on behind it
def wave(out, step_, sides):
    def spot(r, f):
        run = max(0, f - math.pi) * r; f = min(f, math.pi)
        x, z = NX + r * math.cos(f), NZ + r * math.sin(f) - run
        x += .16 * math.sin(run * 1.9) * min(1, r)
        return x, z, (abs(x / RX) ** 3 + abs(z / RZ) ** 3) ** (1 / 3)
    # Every band has the same stations, so neighbours meet without a crack; what lies outside slides onto the rim.
    turns, wide = int(190 / sides ** .5), .42
    def point(r, v, i):
        rr = r + wide * v
        f = -1.2 + (math.pi + 1.2) * i / turns if i <= turns else math.pi + (i - turns) * step_ / rr
        x, z, q = spot(rr, f)
        if q > 1: x, z, q = x / q, z / q, 1
        edge = max(0, 1 - max(0, (q - .86) / .14) ** 2.2) ** .5              # the rim rolls under
        top = spot_height(x, z)
        fat = (.036 + .045 * max(0, min(1, (q - .7) / .25))) * math.sin(math.pi * min(1, max(0, v))) ** .7
        return Vector((x, (top + fat) * edge, z)), q
    def spot_height(x, z):
        # Level along its length, with a slow swell; it falls to the sides, and quickly at both ends.
        across = max(0, 1 - max(0, (abs(x) / RX - .4) / .68) ** 1.7); along = max(0, 1 - max(0, (abs(z) / RZ - .66) / .4) ** 2.2)
        swell = .13 * math.sin(1.55 * z + .8 * x + .4) * min(1, max(0, (math.hypot(x, z) - 1.2) / .8))
        return max(0, WAVE * across * along + swell * min(1, along * 2) * across)
    band = {}
    for k in range(0, int(6 / wide)):
        r0 = max(.02, k * wide); g = TILES[k % len(TILES)]
        for i in range(turns + int(5 / step_)):
            tones = [.84 + .32 * float(rng.random()) for _ in range(sides)]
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
                    out["c"].append(tuple(min(1, h * tones[j] * dark) for h in g))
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
    for name, (x, y, z), t in (("back", (2.6, 17, 2), 4.1), ("side", (16.2, -5.2, 1.4), 4.3), ("front", (6.5, -16, 1.5), 4.2), ("face", (3.4, -8.4, 4.8), 7)):
        cam.location = (x, y, z); cam.rotation_euler = (Vector((0, 0, t)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = shot.replace(".png", f"-{name}.png"); bpy.ops.render.render(write_still=True)
