"""The toran over the cover's doors: a marigold garland in festoons under a thick band of flowers, with little
cream strings between, and the strands that hang from it. 1 mm = 1 css px, rendered at 3x, straight on. Each door carries its own half.

Run:  blender.cmd -b -P render_toran.py
  toran-l, toran-r   205 x 84 css: a door's half; the seam is 5 px in from its inner edge
  toran-long, toran-short   30 x 112 and 30 x 68 css: strands with a tassel, hung by their top centre
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np                      # noqa: E402
from mathutils import Euler, Vector     # noqa: E402

import studio as S                      # noqa: E402

MM = .001


def flowers():
    """Marigold heads in deep orange, golden orange and cream."""
    out = {}
    mesh = S.marigold_mesh(seed=11)
    for name, a, b in (("deep", "#C93A06", "#E65A08"), ("gold", "#F08A10", "#FFB01E"), ("cream", "#F1E2BC", "#FFF7E2")):
        m = S.mat_marigold()
        for n in m.node_tree.nodes:
            if n.bl_idname == "ShaderNodeMix" and abs(n.inputs[6].default_value[0] - S.hexrgb("#F07A12")[0]) < .01:
                n.inputs[6].default_value, n.inputs[7].default_value = S.hexrgb(a), S.hexrgb(b)
        o = S.link(S.bpy.data.objects.new("f-" + name, mesh.copy()))
        o.data.materials.clear(); o.data.materials.append(m)
        o.hide_render = True
        out[name] = o
    return out


def head(src, x, y, r, rng, depth=0.0):
    # spun about its own axis first, then turned to face us with a small tilt
    turn = Euler((math.pi / 2 + rng.uniform(-.3, .3), rng.uniform(-.3, .3), rng.uniform(0, 6.3)), "ZYX")
    S.instance(src, (x * MM, depth, -y * MM), scale=r * MM, rot=turn.to_quaternion().to_euler("XYZ"))


def light(target):
    S.key_light(target=target, dist=2.0, size=1.2, energy=150, az=-112, el=42)


def half(sg):
    """The door's half: x runs from its outer edge (0) to the seam (195)."""
    S.reset(192)
    rng = np.random.default_rng(3)
    f = flowers()
    X = lambda x: x if sg < 0 else 195 - x                                     # noqa: E731
    # the band along the top: two close rows of heads
    for row, (y, r, off) in enumerate(((1, 8.2, 0), (11.5, 7.4, 6.1))):
        for i, x in enumerate(np.arange(-8 + off, 203, 12.2)):
            head(f[("deep", "gold", "deep", "cream")[(i + 2 * row) % 4] if row else ("gold", "deep")[i % 2]], X(x), y, r, rng, .002 - .005 * row)
    # cream strings, like jasmine, from the band down to the festoon
    for i, x in enumerate(np.arange(68, 200, 11.0)):
        low = 8 + 44 * (1 - (2 * (x - 58) / 274 - 1) ** 2) - 8
        for y in np.arange(20, low, 6.4):
            head(f["cream"], X(x) + rng.uniform(-.4, .4), y, 3.7, rng, .004)
        if low > 24:
            head(f["deep"], X(x), low + 1, 4.6, rng, .001)
    # the festoons: one from beyond the outer edge to the first knot, then the wide one shared by both doors
    knots = [(-52, 58, 24), (58, 332, 44)]
    k = 0
    for a, b, sag in knots:
        n = 400
        t = np.linspace(0, 1, n)
        px, py = a + (b - a) * t, 8 + sag * (1 - (2 * t - 1) ** 2)
        s = np.r_[0, np.cumsum(np.hypot(np.diff(px), np.diff(py)))]
        count = 2 * round(s[-1] / 12.4 / 2)                    # even: the seam falls between two heads
        for i in range(count):
            q = (i + .5) / count * s[-1]
            x, y = np.interp(q, s, px), np.interp(q, s, py)
            j = min(i, count - 1 - i)
            if -14 < x < 204:
                head(f["cream" if j % 5 == 2 else "deep" if j % 5 in (0, 4) else "gold"], X(x), y, 8.3 + .5 * math.sin(i * 2.1), rng, -.004)
            k += 1
    # a full cluster where they are tied up
    for dx, dy, r, c in ((-9, 2, 8, "deep"), (9, 2, 8, "deep"), (0, -3, 8, "gold"), (0, 8, 10.5, "cream")):
        head(f[c], X(58 + dx), 8 + dy, r, rng, -.013 if c == "cream" else -.010)
    light((.1, 0, -.04))
    cx = 97.5 * MM                          # -5 .. 200: a little past both edges
    S.camera((cx, -2, -40 * MM), (cx, 0, -40 * MM), 0, (615, 252), ortho_width=.205)
    S.render("toran-l" if sg < 0 else "toran-r")


def strand(name, L, H):
    S.reset(192)
    rng = np.random.default_rng(int(L))
    f = flowers()
    green = S.mat_leaf("leaf", seed=8, light="#5E9A2E", dark="#1F5218", pairs=6)
    zari = S.mat_plain("zari", "#D9A84A", rough=.35, metallic=.85)
    crimson = S.mat_plain("crimson", "#A30F2C", rough=.6, sheen=.3)
    y, i, r = 6, 0, 7.6
    while y < L - 22:
        head(f["cream" if i % 4 == 2 else "deep" if i % 4 == 0 else "gold"], .4 * math.sin(i * 1.7), y, r, rng)
        if i % 4 == 2:
            for sg in (-1, 1):
                S.leaf_along(f"l{i}{sg}", (0, .002, -y * MM), (sg * 7 * MM, -.001, -(y + 2) * MM), (sg * 11.5 * MM, .001, -(y + 8) * MM),
                             5 * MM, green, n=14, m=7, cup=.2, tip_round=False)
        y += r * 1.5; r = max(5.4, r * .965); i += 1
    S.tube("thread", [(0, .003, 0), (0, .003, -(y + 2) * MM)], [.0005] * 2, zari, sides=6)
    y += 1
    b = S.lathe("bead", [(0, -.0035), (.0028, -.0025), (.0035, 0), (.0028, .0025), (0, .0035)], zari, seg=20); b.location = (0, 0, -y * MM)
    for j in range(9):
        a = (j - 4) * .7
        S.tube(f"t{j}", [(a * .5 * MM, 0, -(y + 3) * MM), (a * 1.1 * MM, -.001, -(y + 9) * MM), (a * 1.5 * MM, 0, -(y + 17 + rng.uniform(-1, 1)) * MM)],
               [.0006] * 3, zari if j % 4 == 0 else crimson, sides=6)
    light((0, 0, -.05))
    S.camera((0, -2, -H / 2 * MM), (0, 0, -H / 2 * MM), 0, (90, H * 3), ortho_width=.030)
    S.render(name)


if __name__ == "__main__":
    half(-1)
    half(1)
    strand("toran-long", 108, 112)
    strand("toran-short", 64, 68)
