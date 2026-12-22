"""The flowers and greenery of the pages below the stage, in the toran's marigolds and veined leaves.
Straight-on pieces: 1 mm = 1 css px. No floor shadow: the page lifts them off the cloth itself (Raised).

Run:  blender.cmd -b -P render_pages.py -- garland swag divider festoon sprigs vines hut meadow
  garland  390 x 253   Welcome's top: a scalloped rope with five strands
  swag     210 x 48    over each arch
  divider  240 x 56    between pages
  festoon  390 x 190   between pages, edge to edge, a long strand at each side
  sprigs   96 x 97     card corners (tl, bl, br)
  vines    40 x 440    page edges (l, r)
  hut      a bamboo house with a thatched roof, for Travel
  meadow   390 x 130   marigolds along the ground, high at the sides
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np                      # noqa: E402
from mathutils import Euler, Vector     # noqa: E402

import studio as S                      # noqa: E402
from studio import P                    # noqa: E402
from render_toran import MM, flowers, head, light   # noqa: E402

GREENS = (("#5E9A2E", "#1F5218"), ("#74A63A", "#2A5C1C"), ("#4A8228", "#163C12"))


class Piece:
    """A straight-on picture w x h css px; (x, y) from its top left corner."""
    def __init__(self, name, w, h, k=3, seed=1, samples=160):
        S.reset(samples)
        self.name, self.w, self.h, self.k = name, w, h, k
        self.rng = np.random.default_rng(seed)
        self.f = flowers()
        self.g = [S.mat_leaf(f"leaf{i}", seed=30 + i, light=a, dark=b, pairs=7, bump=.0005) for i, (a, b) in enumerate(GREENS)]
        self.zari = S.mat_plain("zari", "#D9A84A", rough=.35, metallic=.85)
        self.red = S.mat_plain("crimson", "#A30F2C", rough=.6, sheen=.3)
        self.stem = S.mat_plain("stem", "#54752E", rough=.55)
        self.n = 0

    def head(self, c, x, y, r, depth=0.0):
        head(self.f[c], x, y, r, self.rng, depth)

    def leaf(self, x, y, ang, L, W, depth=.004):
        """From (x, y), pointing at ang degrees (0 = right, 90 = down)."""
        a = math.radians(ang)
        dx, dy = math.cos(a), math.sin(a)
        bend = self.rng.uniform(-.14, .14)
        pt = lambda t, off, up: (  # noqa: E731
            (x + dx * L * t - dy * L * off) * MM, depth - up * MM, -(y + dy * L * t + dx * L * off) * MM)
        S.leaf_along(f"lf{self.n}", pt(0, 0, 0), pt(.5, bend, L * .3), pt(1, bend * .4, L * .05), W * MM,
                     self.g[self.n % 3], n=16, m=7, cup=.2, tip_round=False)
        self.n += 1

    def rope(self, xs, ys, r, gap, leaves=0, depth=0.0, every=5):
        """Heads touching along a curve; a cream one now and then; leaves peeping out behind."""
        s = np.r_[0, np.cumsum(np.hypot(np.diff(xs), np.diff(ys)))]
        n = max(2, round(s[-1] / gap))
        for i in range(n):
            q = (i + .5) / n * s[-1]
            x, y = np.interp(q, s, xs), np.interp(q, s, ys)
            j = min(i, n - 1 - i) % every
            self.head("cream" if j == 2 else "deep" if j in (0, 4) else "gold", x, y, r * self.rng.uniform(.95, 1.05), depth)
            if leaves and i % leaves == 0:
                sg = 1 if (i // leaves) % 2 else -1
                self.leaf(x, y, sg * 90 + self.rng.uniform(-35, 35), r * 2.5, r * 1.05, .008 + depth)

    def strand(self, x, y0, L, r0=7.0, r1=5.2):
        y, i, r = y0, 0, r0
        while y < y0 + L - 22:
            self.head("cream" if i % 5 == 2 else "deep" if i % 5 in (0, 4) else "gold", x + .4 * math.sin(i * 1.7), y, r)
            if i % 5 == 2:
                for a in (28, 152):
                    self.leaf(x, y, a, r * 2.3, r * .95)
            y += r * 1.5; r = max(r1, r * .975); i += 1
        self.tassel(x, y)

    def tassel(self, x, y):
        b = S.lathe("bead", [(0, -.0028), (.0024, -.002), (.003, 0), (.0024, .002), (0, .0028)], self.zari, seg=20)
        b.location = (x * MM, 0, -y * MM)
        for j in range(9):
            a = (j - 4) * .6
            S.tube(f"t{j}", [((x + a * .5) * MM, 0, -(y + 2) * MM), ((x + a) * MM, -.001, -(y + 8) * MM), ((x + a * 1.3) * MM, 0, -(y + 15 + self.rng.uniform(-1, 1)) * MM)],
                   [.0005] * 3, self.zari if j % 4 == 0 else self.red, sides=6)

    def cluster(self, x, y, k=1.0, leaves=True):
        if leaves:
            for a in (200, 240, 300, 340, 25, 155):
                self.leaf(x, y, a, 19 * k, 8 * k, .006)
        for dx, dy, r, c, z in ((-8, 1, 7.5, "deep", -.006), (8, 1, 7.5, "deep", -.006), (0, 6.5, 9.4, "cream", -.011)):
            self.head(c, x + dx * k, y + dy * k, r * k, z)

    def shoot(self):
        cx, cy = self.w / 2 * MM, -self.h / 2 * MM
        light((cx, 0, cy))
        S.camera((cx, -2, cy), (cx, 0, cy), 0, (round(self.w * self.k), round(self.h * self.k)), ortho_width=self.w * MM)
        S.render(self.name)


def arc(a, b, y, sag, n=200):
    t = np.linspace(0, 1, n)
    return a + (b - a) * t, y + sag * (1 - (2 * t - 1) ** 2)


def garland():
    p = Piece("garland", 390, 253, 2.6, seed=2)
    xs = [-18, 43, 104, 195, 286, 347, 408]
    for a, b in zip(xs, xs[1:]):
        p.rope(*arc(a, b, 9, (b - a) * .2), 7.2, 10.6, leaves=2)
    for x, L in ((43, 182), (104, 128), (195, 222), (286, 128), (347, 182)):
        p.strand(x, 24, L)
        p.cluster(x, 9, .95)
    p.shoot()


def swag():
    p = Piece("arch-swag", 210, 48, 4, seed=3)
    p.rope(*arc(11, 199, 11, 23), 6.4, 9.4, leaves=2)
    for x in (11, 199):
        for i, c in enumerate(("gold", "deep", "gold")):
            p.head(c, x, 20 + i * 7.6, 5.4 - i * .5)
        p.cluster(x, 9, .72, leaves=False)
    p.shoot()


def divider():
    p = Piece("divider", 240, 56, 4, seed=4)
    for sg in (-1, 1):
        x, r = 30, 6.4
        for i in range(11):
            p.head(("gold", "cream", "deep")[i % 3], 120 + sg * x, 28 + 2.4 * math.sin(i * .9), r)
            if i in (0, 2, 4):
                p.leaf(120 + sg * x, 28, (0 if sg > 0 else 180) + 42 * (1 if i % 4 else -1), 15 - i, 6.2 - i * .4)
            x += r * 1.62; r *= .86
        p.head("deep", 120 + sg * 17, 28, 9.6, -.004)
        for a in (-48, 48, -14, 14):
            p.leaf(120 + sg * 12, 28, (a if sg > 0 else 180 - a), 26, 10, .008)
    for a in (-90, 90):
        p.leaf(120, 28, a, 24, 10, .008)
    p.head("gold", 120, 28, 14.5, -.012)
    p.shoot()


def festoon():
    p = Piece("festoon", 390, 190, 2.6, seed=5)
    for a, b in ((-4, 195), (195, 394)):
        x, y = arc(a, b, 9, 40)
        p.rope(x, y, 7.8, 11.4, leaves=2)
        for i, q in enumerate(np.linspace(a + 40, b - 40, 6)):          # little cream strings under the rope
            y0 = float(np.interp(q, x, y)) + 9
            for j in range(3 if i in (0, 5) else 4 if i in (1, 4) else 5):
                p.head("cream", q, y0 + j * 6.1, 3.5, .002)
            p.head("deep", q, y0 + (j + 1) * 6.1 + 1, 4.4)
    p.strand(12, 22, 158); p.strand(378, 22, 158)
    p.strand(195, 24, 78, 7.6)
    p.cluster(12, 8, 1.1); p.cluster(378, 8, 1.1); p.cluster(195, 9, 1.2)
    p.shoot()


def sprigs():
    for name, fx, fy in (("sprig-tl", 0, 0), ("sprig-bl", 0, 1), ("sprig-br", 1, 1)):
        p = Piece(name, 96, 97, 4, seed=6)
        X = lambda x: 96 - x if fx else x                               # noqa: E731
        Y = lambda y: 97 - y if fy else y                               # noqa: E731
        A = lambda a: math.degrees(math.atan2(math.sin(math.radians(a)) * (-1 if fy else 1), math.cos(math.radians(a)) * (-1 if fx else 1)))  # noqa: E731
        t = np.linspace(0, 1, 40)
        bx = (1 - t) ** 2 * 17 + 2 * t * (1 - t) * 20 + t * t * 82
        by = (1 - t) ** 2 * 82 + 2 * t * (1 - t) * 20 + t * t * 17
        S.tube("stem", [(X(x) * MM, .004, -Y(y) * MM) for x, y in zip(bx, by)], [.0011] * 40, p.stem, sides=8)
        for i, q in enumerate(np.linspace(.04, .98, 13)):
            k = int(q * 39)
            tan = math.degrees(math.atan2(by[min(39, k + 1)] - by[max(0, k - 1)], bx[min(39, k + 1)] - bx[max(0, k - 1)]))
            p.leaf(X(bx[k]), Y(by[k]), A(tan + (52 if i % 2 else -52)), 17, 7.4)
        for q, r, c in ((.03, 4, "cream"), (.2, 7, "deep"), (.36, 10.5, "gold"), (.53, 8.5, "deep"), (.68, 6.4, "cream"), (.82, 5, "gold"), (.95, 3.6, "deep")):
            k = int(q * 39)
            p.head(c, X(bx[k]), Y(by[k]), r, -.004)
        p.shoot()


def vines():
    for name, sg, seed in (("vine-l", 1, 7), ("vine-r", -1, 8)):
        p = Piece(name, 40, 440, 3, seed=seed)
        at = lambda y: 20 + sg * 6 * math.sin(y / 34) + 1.5 * math.sin(y / 11)     # noqa: E731
        ys = np.linspace(6, 434, 160)
        S.tube("stem", [(at(y) * MM, .004, -y * MM) for y in ys], [.0011 - .0004 * i / 159 for i in range(160)], p.stem, sides=8)
        for i, y in enumerate(np.arange(10, 432, 13.5)):
            side = 1 if i % 2 else -1
            p.leaf(at(y), y, 90 - side * (62 + p.rng.uniform(-12, 12)), p.rng.uniform(15, 19), p.rng.uniform(6.6, 8.2))
        for i, y in enumerate(np.arange(24, 430, 47)):
            c = ("gold", "cream", "deep")[i % 3]
            side = 1 if i % 2 else -1
            p.head(c, at(y) + side * 3, y, 8.6 if c != "cream" else 6.6, -.004)
            p.head("deep" if c != "deep" else "gold", at(y + 13) - side * 7, y + 14, 3.6, -.002)
        p.shoot()


# ------------------------------------------------------------------ Travel's house, and the meadow
def weave_texture(w=1024, h=512):
    """Split-bamboo matting, over two and under two."""
    rng = np.random.default_rng(9)
    Y, X = np.mgrid[0:h, 0:w]
    s = 16
    i, j = X // s, Y // s
    over = ((i + j) % 4) < 2
    u, v = (X % s) / s - .5, (Y % s) / s - .5
    across = np.where(over, v, u)
    tone = np.where(over, rng.uniform(.8, 1.12, h // s)[j], rng.uniform(.74, 1.02, w // s)[i])
    grain = 1 + .1 * np.where(over, rng.normal(0, 1, h)[Y], rng.normal(0, 1, w)[X])
    lum = tone * grain * (1 - 1.5 * across ** 2) * (1 - .5 * (np.abs(across) > .43))
    col = np.array([.93, .75, .46]) * lum[..., None]
    return np.dstack([np.clip(col, 0, 1), np.ones((h, w))])


def hut():
    S.reset(192)
    rng = np.random.default_rng(10)
    wall = S.mat_leaf_tex("matting", weave_texture(), sss=0, rough=.7)
    bam, dark = S.mat_bamboo(), S.mat_bamboo("#A8783E")
    earth = S.mat_earth()
    shade = S.mat_plain("inside", "#1C100A", rough=1)

    def quad(name, pts, mat, su=1, sv=1):
        S.mesh_obj(name, [P(*q) for q in pts], [(0, 1, 2, 3)], uvs=[(0, 0), (su, 0), (su, sv), (0, sv)], mat=mat, smooth=False)
    pole = lambda n, a, b, r, m=bam: S.bamboo_pole(n, P(*a), P(*b), r, m)          # noqa: E731
    # an earth plinth
    for n, pts in (("pf", ((-165, -6, 78), (165, -6, 78), (165, 18, 74), (-165, 18, 74))), ("pt", ((-165, 18, 74), (165, 18, 74), (165, 18, -70), (-165, 18, -70)))):
        quad(n, pts, earth)
    # the front wall, with a door and two windows
    quad("w1", ((-140, 18, 30), (-28, 18, 30), (-28, 150, 30), (-140, 150, 30)), wall, 1.3, 1.5)
    quad("w2", ((28, 18, 30), (140, 18, 30), (140, 150, 30), (28, 150, 30)), wall, 1.3, 1.5)
    quad("w3", ((-28, 122, 30), (28, 122, 30), (28, 150, 30), (-28, 150, 30)), wall, .65, .3)
    quad("dk", ((-28, 18, 26), (28, 18, 26), (28, 122, 26), (-28, 122, 26)), shade)
    for x in (-28, 28):
        pole(f"jamb{x}", (x, 18, 32), (x, 124, 32), .026, dark)
    pole("lintel", (-32, 122, 33), (32, 122, 33), .024, dark)
    for cx in (-86, 86):
        quad(f"win{cx}", ((cx - 22, 66, 31), (cx + 22, 66, 31), (cx + 22, 106, 31), (cx - 22, 106, 31)), shade)
        for x in (-22, -11, 0, 11, 22):
            pole(f"bar{cx}{x}", (cx + x, 64, 33), (cx + x, 108, 33), .014 if abs(x) < 20 else .022, bam)
        for y in (65, 107):
            pole(f"sill{cx}{y}", (cx - 25, y, 34), (cx + 25, y, 34), .022, dark)
    for y in (24, 58, 146):
        for a, b in ((-140, -28), (28, 140)):
            pole(f"rail{y}{a}", (a, y, 33), (b, y, 33), .017, dark)
    # verandah posts and the beam they carry
    for x in (-150, -58, 58, 150):
        pole(f"post{x}", (x, 16, 66), (x, 142, 66), .038)
    pole("beam", (-160, 142, 66), (160, 142, 66), .034)
    # thatch: straw in courses from the eave up
    ridge, eave = Vector(P(0, 252, 0)), Vector(P(0, 126, 98))
    down = (eave - ridge).normalized()
    quad("under", ((-186, 128, 95), (186, 128, 95), (166, 250, 0), (-166, 250, 0)), S.mat_plain("under", "#4A3014", rough=1))
    straws = []
    for i, c in enumerate(("#A87A38", "#8A5F28", "#BE9448", "#6E4A22", "#B08440")):
        o = S.tube(f"straw{i}", [(0, 0, 0), (0, .004, .2), (0, 0, .42)], [.0075, .007, .003], S.mat_plain(f"straw{i}", c, rough=.75, sheen=.2), sides=6)
        o.hide_render = True
        straws.append(o)
    length = (eave - ridge).length
    normal = down.cross(Vector((1, 0, 0))).normalized()
    normal = normal if normal.y < 0 else -normal
    for row in range(13):
        s = length * (1 - (row + 1) / 13.4) - .1
        half = 1.68 + .2 * (s / length)
        for x in np.arange(-half, half, .0125):
            d = (down + Vector((rng.normal(0, .06), 0, 0)) + normal * rng.uniform(0, .07)).normalized()
            pos = ridge + down * (s + rng.uniform(-.05, .05)) + Vector((x + rng.normal(0, .006), 0, 0)) + normal * (.01 + .012 * rng.random())
            S.instance(straws[int(rng.integers(0, 5))], pos, rot=Vector((0, 0, 1)).rotation_difference(d).to_euler(), scale=rng.uniform(.8, 1.12))
    for x in np.arange(-1.72, 1.72, .012):                              # the ridge cap, laid along
        d = Vector((rng.choice((-1, 1)), rng.normal(0, .08), rng.normal(0, .06))).normalized()
        S.instance(straws[int(rng.integers(0, 5))], ridge + Vector((x, rng.uniform(-.07, .02), rng.uniform(-.01, .06))), rot=Vector((0, 0, 1)).rotation_difference(d).to_euler(), scale=.7)
    for x in (-150, -90, -30, 30, 90, 150):
        for sg in (-1, 1):
            pole(f"cross{x}{sg}", (x - sg * 9, 236, 16), (x + sg * 9, 272, 0), .014, dark)
    # marigolds along the beam, for the day
    src = S.link(S.bpy.data.objects.new("mg", S.marigold_mesh(seed=3))); src.data.materials.append(S.mat_marigold()); src.hide_render = True
    for a, b in ((-150, -58), (-58, 58), (58, 150)):
        n = round((b - a) / 9)
        for i in range(n):
            t = (i + .5) / n
            S.instance(src, P(a + (b - a) * t, 138 - 62 * t * (1 - t), 71), rot=Euler((math.pi / 2 + rng.uniform(-.3, .3), rng.uniform(-.3, .3), 0)), scale=.056)
    S.key_light(target=P(0, 130, 0), dist=6.0, size=3.6, energy=1150, az=-112, el=30)
    ld = S.bpy.data.lights.new("eaves", "AREA"); ld.size, ld.energy, ld.color = 3, 170, (1, .9, .74)
    lo = S.link(S.bpy.data.objects.new("eaves", ld)); lo.location = P(0, 40, 420); S.look_at(lo, P(0, 85, 30))
    S.camera(P(0, 190, 1100), P(0, 132, 0), 16.5, (840, 640))
    S.render("hut")


def meadow():
    S.reset(192)
    rng = np.random.default_rng(12)
    f = flowers()
    greens = [S.mat_leaf(f"m{i}", seed=30 + i, light=a, dark=b) for i, (a, b) in enumerate(GREENS)]
    high = lambda x: 15 + 40 * min(1, abs(x) / 150) ** 2.2                          # noqa: E731
    for i in range(420):
        x, z = rng.uniform(-162, 162), rng.uniform(-22, 22)
        L, up = rng.uniform(12, 22), high(x) * rng.uniform(.4, .86)
        a = rng.uniform(0, 6.28)
        p0 = P(x, -4, z)
        p2 = P(x + math.cos(a) * L * .8, up, z + math.sin(a) * L * .4)
        S.leaf_along(f"b{i}", p0, (p0 + p2) / 2 + Vector((0, 0, .05)), p2, rng.uniform(4, 6.6) * .01, greens[i % 3], n=16, m=5, cup=.25, tip_round=False,
                     face=Vector((rng.uniform(-.5, .5), -1, rng.uniform(-.3, .6))))
    names = ("gold", "deep", "gold", "cream", "deep")
    spots = []
    for i in range(5000):                                                 # flowers that don't sit on one another
        x = rng.uniform(-154, 154)
        r = rng.uniform(5.5, 8) + 3.4 * min(1, abs(x) / 150) ** 2
        y = high(x) * rng.uniform(.02, 1.1) + 2
        if all(math.hypot(x - a, y - b) > (r + c) * .8 for a, b, c in spots) and len(spots) < 150:
            spots.append((x, y, r))
            turn = Euler((rng.uniform(.5, 1.25), rng.uniform(-.4, .4), rng.uniform(0, 6.3)), "ZYX").to_quaternion().to_euler("XYZ")
            S.instance(f[names[len(spots) % 5]], P(x, y, 18 + rng.uniform(0, 8)), rot=turn, scale=r * .01)
    S.key_light(target=P(0, 25, 0), dist=3.4, size=2.2, energy=520, az=-122, el=45)
    S.camera(P(0, 78, 300), P(0, 47, 0), 0, (1092, 364), ortho_width=3.0)
    S.render("meadow")


PARTS = {"garland": garland, "swag": swag, "divider": divider, "festoon": festoon, "sprigs": sprigs, "vines": vines, "hut": hut, "meadow": meadow}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    for part in (args or PARTS):
        PARTS[part]()
