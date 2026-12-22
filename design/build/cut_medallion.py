"""The cover's medallion, cut to its circle from the couple's picture (references/2026-12-22/medallion.jpg):
art/nameplate.webp, 780 x 780, the disc filling 240/260 of it. Everything outside the rim goes.
Run with the project venv."""
import os

import numpy as np
from PIL import Image

W = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
im = Image.open(os.path.join(W, "references", "2026-12-22", "medallion.jpg")).convert("RGB")
a = np.asarray(im).astype(float)
gold = (a[..., 0] > 95) & (a[..., 0] > a[..., 2] * 1.45) & (a[..., 1] > a[..., 2] * 1.1)
# the rim: the outermost gold met coming in from the edge, along many directions; then the best circle
h, w = gold.shape
pts = []
for t in np.linspace(0, 2 * np.pi, 720, endpoint=False):
    if .12 * np.pi < t < .38 * np.pi:            # the sticker's corner
        continue
    r = np.arange(w * .54, w * .40, -.5)
    x, y = w / 2 + r * np.cos(t), h / 2 + r * np.sin(t)
    ok = (x >= 0) & (x < w - 1) & (y >= 0) & (y < h - 1)
    hit = np.flatnonzero(ok & gold[np.clip(y, 0, h - 1).astype(int), np.clip(x, 0, w - 1).astype(int)])
    if len(hit) and hit[0] > 0 and ok[hit[0] - 1]:
        pts.append((x[hit[0]], y[hit[0]]))
P = np.array(pts)
A = np.c_[2 * P, np.ones(len(P))]
cx, cy, c = np.linalg.lstsq(A, (P ** 2).sum(1), rcond=None)[0]
R = np.sqrt(c + cx ** 2 + cy ** 2)
err = np.abs(np.hypot(P[:, 0] - cx, P[:, 1] - cy) - R)
print(f"{im.size}  centre {cx:.1f},{cy:.1f}  radius {R:.1f}  fit error median {np.median(err):.2f} px")
R -= 1.5
side = R * 260 / 240
out = im.transform((1560, 1560), Image.EXTENT, (cx - side, cy - side, cx + side, cy + side), Image.BICUBIC)
yy, xx = np.mgrid[0:1560, 0:1560]
al = np.clip(720 - np.hypot(xx - 779.5, yy - 779.5) + .5, 0, 1)
o = Image.fromarray(np.dstack([np.asarray(out), al * 255]).astype("uint8"), "RGBA").resize((780, 780), Image.LANCZOS)
p = os.path.join(W, "site", "public", "art", "nameplate.webp")
o.save(p, quality=90, method=6)
print("nameplate.webp", os.path.getsize(p) // 1024, "KB")
