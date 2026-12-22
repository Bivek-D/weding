"""The ground of every page below the stage (the stage keeps its own linen).

  art/ground.webp    handloom eri silk, tone on tone: uneven threads, slubs, soft weft bands, and small woven
                     agor motifs standing a little proud. Repeats every 400 x 560 css px.
  art/selvedge.webp  the narrow scarlet aronai border down both edges, 12 css px wide.
  art/handmade.webp  the cards' paper: soft clouds, fibres and a few marigold petals. Repeats every 400 css px.

Run with the project venv: ..\\..\\..\\.cache\\venv\\Scripts\\python ground_cloth.py"""
import os

import numpy as np
import scipy.ndimage as nd
from PIL import Image, ImageDraw

ART = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "site", "public", "art"))
rgb = lambda hx: np.array([int(hx[i:i + 2], 16) for i in (1, 3, 5)]) / 255     # noqa: E731
wrap = lambda q, p: (q + p / 2) % p - p / 2                                    # noqa: E731


def save(a, name, q):
    p = os.path.join(ART, name)
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(p, quality=q, method=6)
    print(name, a.shape[1::-1], os.path.getsize(p) // 1024, "KB")


def soft(rng, shape, sig):
    n = nd.gaussian_filter(rng.normal(0, 1, shape), sig, mode="wrap")
    return n / n.std()


def ground():
    S, W, H = 1.5, 600, 840
    rng = np.random.default_rng(31)
    Y, X = np.mgrid[0:H, 0:W]
    cell = 1.0                                                  # css px per woven step
    x, y = (np.floor((X + .5) / S / cell) + .5) * cell, (np.floor((Y + .5) / S / cell) + .5) * cell
    motif = np.zeros((H, W))
    for ox, oy in ((50, 35), (100, 105)):                       # staggered rows
        u, v = np.abs(wrap(x - ox, 100)), np.abs(wrap(y - oy, 140))
        d = u / 13 + v / 15
        on = ((d < 1) & (d > .74)) | (d < .42) & (d > .2) | (d < .08)
        for du, dv in ((19, 0), (0, 21)):                       # four buds round it
            on |= (np.abs(u - du) / 3.4 + np.abs(v - dv) / 3.8) < 1
        on |= (np.abs(u - 11) + np.abs(v - 12) < 2.2)
        motif = np.maximum(motif, on)
    warp = nd.gaussian_filter1d(rng.normal(0, 1, W), .7, mode="wrap")
    weft = nd.gaussian_filter1d(rng.normal(0, 1, H), .7, mode="wrap")
    band = nd.gaussian_filter1d(rng.normal(0, 1, H), 16, mode="wrap"); band /= band.std()
    slub = soft(rng, (H, W), (.8, 14)) * .6 + soft(rng, (H, W), (14, .8)) * .4
    thick = np.clip(soft(rng, (H, W), (.8, 22)) - 1.9, 0, 1.5)
    tick = np.cos(X * np.pi) * np.cos(Y * np.pi)
    col = np.zeros((H, W, 3)) + rgb("#F3E7CF")
    col = col * (1 - .3 * motif[..., None]) + rgb("#DDBE86") * .3 * motif[..., None]
    lift = nd.gaussian_filter(motif, .8, mode="wrap")
    gy, gx = np.gradient(lift)
    shade = .022 * warp[None] + .026 * weft[:, None] + .012 * band[:, None] + .016 * slub + .03 * thick + .012 * tick - .1 * gx - .13 * gy
    warm = soft(rng, (H, W), 60)[..., None] * np.array([.004, 0, -.012])
    save(col * (1 + shade)[..., None] + warm, "ground.webp", 80)


def selvedge():
    """Crimson, a gold line at each side, and a chain of gold diamonds with a green heart; 3 px per css px."""
    k, w, h = 12, 36, 144
    Y, X = (np.mgrid[0:h * 4, 0:w * 4] + .5) / k                # css px, drawn at 4x
    u, v = np.abs(X - 6), np.abs(wrap(Y - 6, 12))
    vb = np.abs(wrap(Y, 12))
    c = np.zeros((h * 4, w * 4, 3)) + rgb("#97191D")
    d = u / 3.5 + v / 4.9
    c[d < 1] = rgb("#E3AE45"); c[d < .66] = rgb("#97191D"); c[d < .42] = rgb("#E9BC58"); c[d < .17] = rgb("#0F5A38")
    c[(np.abs(u - 2.9) + vb) < .95] = rgb("#F3DDB0")
    c[(u > 4.6) & (u < 5.3)] = rgb("#DDA640")
    c[u >= 5.3] = rgb("#6E1016")
    c = c.reshape(h, 4, w, 4, 3).mean((1, 3))
    rng = np.random.default_rng(4)
    y, x = np.mgrid[0:h, 0:w]
    c = c * (1 + .06 * rng.normal(0, 1, (h, 1, 1)) + .05 * rng.normal(0, 1, (1, w, 1)) + .05 * ((x + y) % 2 - .5)[..., None])
    save(c, "selvedge.webp", 90)


def handmade():
    S, N = 1.5, 600
    rng = np.random.default_rng(8)
    cloud = .6 * soft(rng, (N, N), 34) + .4 * soft(rng, (N, N), 9)
    grain = soft(rng, (N, N), .8)
    h = .5 * soft(rng, (N, N), 3) + .5 * grain
    gy, gx = np.gradient(h)
    a = rgb("#FBF5E8") * (1 + .007 * cloud + .008 * grain - .012 * (gx + gy))[..., None]
    k = 3
    lay = Image.new("RGBA", (N * k, N * k), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)

    def everywhere(fn):
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                fn(ox, oy)
    for i in range(170):                                        # fibres
        p, th, bend = rng.uniform(0, N, 2), rng.uniform(0, 6.28), rng.uniform(-.09, .09)
        pts = [p]
        for _ in range(int(rng.integers(8, 26))):
            th += bend + rng.normal(0, .08)
            pts.append(pts[-1] + 2.4 * np.array([np.cos(th), np.sin(th)]))
        c = [(150, 112, 62), (188, 150, 92), (255, 252, 240)][i % 3]
        al = int(rng.uniform(26, 62)) + (60 if i % 3 == 2 else 0)
        everywhere(lambda ox, oy: d.line([((q[0] + ox) * k, (q[1] + oy) * k) for q in pts], fill=(*c, al), width=int(rng.integers(2, 4))))
    for i in range(15):                                         # bits of petal
        p, th, L = rng.uniform(0, N, 2), rng.uniform(0, 6.28), rng.uniform(4, 8)
        t = np.linspace(0, 2 * np.pi, 24)
        q = np.c_[L * np.cos(t), L * .36 * np.sin(t) * (1 + .4 * np.cos(t))]
        R = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]])
        q = q @ R.T + p
        c = [(232, 140, 30), (240, 184, 60), (206, 92, 30)][i % 3]
        everywhere(lambda ox, oy: d.polygon([((v[0] + ox) * k, (v[1] + oy) * k) for v in q], fill=(*c, 92)))
    m = np.asarray(lay.resize((N, N), Image.LANCZOS)).astype(float) / 255
    a = a * (1 - m[..., 3:]) + m[..., :3] * m[..., 3:]
    save(a, "handmade.webp", 82)


ground()
selvedge()
handmade()
