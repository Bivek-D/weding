"""Flat web textures of the aronai design (../blender/aronai_design.py), and the recoloured curtains.

Run with the project venv:  ..\\..\\..\\.cache\\venv\\Scripts\\python web_aronai.py [strip band header curtain]
  strip    art/aronai-strip.webp       two repeats, the texture of the live ribbons (site/src/lib/ribbonGL.ts)
  band     art/band-emerald.webp       the page's woven bands; render3d/tex/band-aronai-*.png for Blender
  header   the band above the curtains, gold on navy (the doors' cloth is door_cloth.py)
  curtain  curtain-gl/tie, and the fallback frames in deep marigold (the live cloth is door_cloth.py curtain)
The curtains are always recoloured from the originals kept in ../art_src, so it can be re-run."""
import glob
import os
import shutil
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "blender"))
import aronai_design as D      # noqa: E402

ART = os.path.abspath(os.path.join(HERE, "..", "..", "site", "public", "art"))
TEX = os.path.abspath(os.path.join(HERE, "..", "render3d", "tex"))
SRC = os.path.abspath(os.path.join(HERE, "..", "art_src"))


def img(a, mode="RGB"):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), mode)


def original(name):
    """The untouched original of an art file, kept once in art_src."""
    p = os.path.join(SRC, name)
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p), exist_ok=True)
        shutil.copy(os.path.join(ART, name), p)
    return Image.open(p)


def reground(im, old, new, reach=.16, thread=None):
    """Dye the ground cloth: pixels whose hue is near `old` take `new` at the same light and shade; the
    other threads stay as they are."""
    a = np.asarray(im.convert("RGBA")).astype(np.float32) / 255
    c, o, n = a[..., :3], D.rgb(old), D.rgb(new)
    s = c.sum(-1, keepdims=True) + 1e-4
    dist = np.linalg.norm(c / s - o / o.sum(), axis=-1)
    w = np.clip(1.6 - 1.6 * dist / reach, 0, 1)[..., None]
    luma = lambda q: (q * np.array([.3, .59, .11])).sum(-1, keepdims=True)     # noqa: E731
    shade = np.clip(luma(c) / luma(o), 0, 1.9)
    if thread:                             # re-dye the motif threads too
        c = D.rgb(thread) * np.clip(luma(c) / luma(c).max() * 1.5, 0, 1.25)
    a[..., :3] = c * (1 - w) + np.clip(n * shade, 0, 1) * w
    return a


def strip():
    col, y = D.flat(486, 0, 2 * D.PERIOD, height=256)
    img(np.dstack([col, .5 + .5 * y]), "RGBA").save(os.path.join(ART, "aronai-strip.webp"), quality=92, method=6, exact=True)


def band():
    col, _ = D.flat(1200, 0, 13 * D.PERIOD, height=97)
    img(col).save(os.path.join(ART, "band-emerald.webp"), quality=90, method=6)
    # Blender's repeat: ten eyes, 9.5 widths
    col, y = D.flat(1900, 0, 10 * D.PERIOD, height=200)
    img(col).save(os.path.join(TEX, "band-aronai-albedo.png"))
    for k in ("height", "mask"):
        img(np.repeat((y if k == "mask" else .3 + .6 * y)[..., None], 3, 2)).save(os.path.join(TEX, f"band-aronai-{k}.png"))


def header():
    P = D.PERIOD
    col, _ = D.flat(1200, 0, 10 * P, height=122, ground="#1E2457", thread="#D9B24A", eye="#D7332B")
    img(col).save(os.path.join(ART, "header.webp"), quality=88, method=6)


def curtain():
    old, new = "#F0B41C", "#F58C08"
    col, _ = D.flat(192, .1, .1 + 192 / 38, height=38, ss=6)
    img(np.dstack([col, np.ones((38, 192))]), "RGBA").save(os.path.join(ART, "curtain-gl", "tie.webp"), lossless=True, method=6)
    for p in sorted(glob.glob(os.path.join(ART, "curtain", "*.webp"))):
        n = "curtain/" + os.path.basename(p)
        img(reground(original(n), old, new, .15), "RGBA").save(p, quality=84, method=4)


if __name__ == "__main__":
    for part in sys.argv[1:] or ["strip", "band", "header", "curtain"]:
        globals()[part]()
        print("done", part)
