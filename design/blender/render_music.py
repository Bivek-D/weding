"""Music at the reception: a wind-up gramophone with a beaten brass horn (Cycles, GPU).

Run:  blender.cmd -b -P render_music.py -- [card] [step]
  card   out/gramophone.png   on its own soft shadow, marigolds at its foot (the reception card)
  step   out/step-music.png   the same, no floor shadow: the timeline's bead (the page lifts it, Raised)
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy                              # noqa: E402
import numpy as np                      # noqa: E402

import studio as S                      # noqa: E402
from studio import P                    # noqa: E402
import render_objects as RO             # noqa: E402


def box(name, w, h, d, y, mat, bevel=.6):
    """A box w x h x d cm standing at height y, its edges softly rounded."""
    x0, z0 = w / 2, d / 2
    v = [P(sx * x0, y + yy, sz * z0) for yy in (0, h) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = S.mesh_obj(name, v, f, mat=mat, smooth=False)
    m = ob.modifiers.new("bevel", "BEVEL"); m.width = bevel * .01; m.segments = 4
    return ob


def smooth(ctrl, n):
    """A Catmull-Rom curve through control rows."""
    c = np.asarray([ctrl[0]] + list(ctrl) + [ctrl[-1]], float)
    out = []
    for i in range(1, len(c) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, d, e = c[i - 1:i + 3]
            out.append(.5 * ((2 * b) + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t ** 2 + (3 * b - a - 3 * d + e) * t ** 3))
    out.append(c[-2])
    return np.array(out)


def gramophone():
    wood, brass = S.mat_wood("#8A4A20", "#4A2510"), S.mat_brass()
    box("foot", 42, 3, 38, 0, wood)
    box("case", 37, 11, 33, 3, wood, .5)
    box("top", 41, 2.4, 37, 14, wood, .8)
    # a thin brass line round the case
    x, z, y = 18.7, 16.7, 8.5
    S.tube("line", [P(-x, y, -z), P(-x, y, z), P(-x + .01, y, z), P(x, y, z), P(x, y, z - .01), P(x, y, -z)], [.0028] * 6, brass, sides=8)
    vinyl = S.mat_plain("vinyl", "#17120F", rough=.28)
    disc = [(0, 17.6)] + [(r, 17.6 + (.06 if i % 2 else 0)) for i, r in enumerate(np.linspace(5, 14.4, 60))] + [(14.6, 17.3)]
    ob = S.lathe("record", [(r * .01, h * .01) for r, h in disc], vinyl, seg=96); ob.location = P(1, 0, 3)
    lab = S.lathe("label", [(0, .1775), (.045, .1775), (.0452, .176)], S.mat_plain("label", "#A8221D", rough=.6), seg=48); lab.location = P(1, 0, 3)
    pin = S.lathe("pin", [(.004, .176), (.004, .186), (0, .188)], brass, seg=16); pin.location = P(1, 0, 3)
    # the horn: up from the back corner, over, and open toward us
    path = smooth([(-13, 17, -13), (-14, 26, -15), (-12, 36, -14), (-6, 43.5, -8), (1, 47.5, 0), (7, 50, 7.5), (10.5, 51.2, 12)], 14)
    k = np.linspace(0, 1, len(path))
    rad = (1.3 + 3.2 * k + 5 * k ** 3 + 10.8 * k ** 11) * .01
    horn = S.tube("horn", [P(*p) for p in path], list(rad), brass, sides=96, profile=lambda th: 1 + .018 * math.cos(th * 10), cap=False)
    s = horn.modifiers.new("thick", "SOLIDIFY"); s.thickness = .0035; s.offset = 1
    base = S.lathe("socket", [(.034, .164), (.034, .172), (.022, .18), (.019, .2), (0, .2)], brass, seg=40); base.location = P(-13, 0, -13)
    # the tone arm and its round sound box, resting on the record
    arm = smooth([(-13, 21, -12), (-13.5, 23, -5), (-12.5, 22, 2), (-9, 20.2, 7)], 8)
    S.tube("arm", [P(*p) for p in arm], list(np.linspace(.0105, .0075, len(arm))), brass, sides=20)
    snd = S.lathe("sound", [(0, -.009), (.03, -.009), (.033, 0), (.03, .009), (0, .009)], brass, seg=40)
    snd.location = P(-8, 20.8, 7.6); snd.rotation_euler = (math.pi / 2, 0, .9)
    # the winding handle
    S.tube("crank", [P(18, 9, 3), P(24, 9, 3), P(24.6, 8.6, 3), P(25, 3.4, 3)], [.006] * 4, brass, sides=16)
    S.tube("grip", [P(24.6, 3.2, 3), P(30, 3.2, 3)], [.0115, .0115], wood, sides=20)


def card():
    S.reset(256); S.shadow_catcher()
    gramophone()
    RO.marigolds([((-19, 4.4, 24), 5.4), ((-9.5, 3.8, 27), 4.6), ((-26.5, 3.6, 17), 4.2)], seed=5)
    RO.shot("gramophone", (2, 33, 0), (46, 76, 172), (600, 640), fov=27, energy=230, dist=2.6)


def step():
    S.reset(256)
    gramophone()
    RO.shot("step-music", (2, 33, 0), (46, 76, 172), (300, 320), fov=27, energy=230, dist=2.6)


PARTS = {"card": card, "step": step}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    for name in (args or PARTS):
        PARTS[name]()
