"""The cover's cloth (references/2026-12-22/cover-target.webp and door-cloth.png).

  python door_cloth.py doors    art/door-base.webp: one leaf, its inner edge (the seam) at the right. From the
                                seam out: a plum column with pale star motifs, gold braid, a plum band of buds,
                                the mustard field with its rows of motifs, and the red and green striped border
                                at the outer edge; the plum strip again, across, near the foot.
  python door_cloth.py curtain  art/curtain-gl/cloth.webp: the curtains inside, their own plain design with the
                                same handloom texture; alpha is the threads' height, for the light in
                                lib/curtainGL.ts
  python door_cloth.py ribbon   art/bow-strip.webp: the bow's cloth, gold with crimson bands (lib/ribbonGL.ts)

Run with the project venv: ..\\..\\..\\.cache\\venv\\Scripts\\python"""
import os
import sys

import numpy as np
import scipy.ndimage as nd
from PIL import Image

ART = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "site", "public", "art"))
rgb = lambda hx: np.array([int(hx[i:i + 2], 16) for i in (1, 3, 5)]) / 255     # noqa: E731
MUSTARD, GREEN, RED, MAROON = rgb("#E9990C"), rgb("#084A31"), rgb("#CB211C"), rgb("#84101C")
RUST, YELLOW, ORANGE, PALE = rgb("#BE5A17"), rgb("#F2BC40"), rgb("#E46A1C"), rgb("#F4CDA6")
PLUM, ROSE, GOLD, CREAM = rgb("#560624"), rgb("#CFA08F"), rgb("#D9A04E"), rgb("#EBD3C0")
dia = lambda u, v, a, b: np.abs(u) / a + np.abs(v) / b                          # noqa: E731
wrap = lambda q, p: (q % p) - p / 2                                            # noqa: E731


def handloom(col, lift, S, rng, strength=1.0, Sy=None):
    """Uneven threads both ways, and the light on them; the motif threads stand up a little."""
    H, W = lift.shape
    warp = nd.gaussian_filter1d(rng.normal(0, 1, W), .8)
    weft = nd.gaussian_filter1d(rng.normal(0, 1, H), .8)
    yy, xx = np.mgrid[0:H, 0:W]
    tx, ty = np.cos(xx * 2 * np.pi / (1.4 * S)), np.cos(yy * 2 * np.pi / (1.53 * (Sy or S)))
    slub = (nd.gaussian_filter(rng.normal(0, 1, (H, W)), (1, 11)) + nd.gaussian_filter(rng.normal(0, 1, (H, W)), (11, 1))) * 5
    shade = strength * (.07 * warp[None] + .075 * weft[:, None] + .06 * tx * ty + .04 * (tx + ty) + .045 * slub)
    gy, gx = np.gradient(nd.gaussian_filter(lift, 1.1))
    return np.clip(col * (1 + shade - .6 * gx - .8 * gy)[..., None], 0, 1)


def save(a, name, **kw):
    p = os.path.join(ART, name)
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(p, method=5, **kw)
    print(name, a.shape[1::-1], os.path.getsize(p) // 1024, "KB")


def doors():
    WC, HC = 195, 845                       # the design's size, css px
    S = 3                                   # px per css px
    W, H = WC * S, HC * S
    rng = np.random.default_rng(12)
    # css px, snapped to the weave so the motifs step: X from the seam, O from the outer edge, Y down
    cell = 4 / 3
    X0, Y0 = np.meshgrid((np.arange(W)[::-1] + .5) / S, (np.arange(H) + .5) / S)
    snap = lambda q: (np.floor(q / cell) + .5) * cell                          # noqa: E731
    X, Y, O0 = snap(X0), snap(Y0), WC - X0
    O = snap(O0)
    col = np.zeros((H, W, 3)) + MUSTARD
    lift = np.zeros((H, W))

    def paint(m, c, h=1.0):
        col[m] = c
        lift[m] = h

    # ------------------------------------------------------------ the field and its rows
    F0, F1 = 58, WC - 52                    # between the braid and the outer border
    field = (X0 > F0) & (X0 < F1)
    P = (F1 - F0) / 2
    u, uh = wrap(X - F0, P * 1.0), wrap(X - F0 + P / 2, P)
    c = X - (F0 + F1) / 2                   # one large motif in the middle of the field
    u, uh = wrap(c + P / 2, P), wrap(c, P)

    def row_green(v):
        m = dia(u, v, 22, 21)
        for q, a in ((u, 26), (uh, 26)):
            paint(field & (dia(q, np.abs(v) - a, 11, 11.5) < 1), GREEN)
            paint(field & (dia(q, np.abs(v) - a, 3.4, 4) < 1), YELLOW)
        paint(field & (np.abs(v) < 19), GREEN)
        paint(field & (np.abs(np.abs(v) - 16.6) < .8), YELLOW)
        paint(field & (np.abs(m - .86) < .06), YELLOW)
        paint(field & (m < .66), RED)
        paint(field & (np.abs(m - .42) < .06), ORANGE)
        paint(field & (m < .16), YELLOW)
        s = dia(uh, v, 11, 13)
        paint(field & (np.abs(s - 1) < .13), YELLOW)
        paint(field & (s < .6), ORANGE)

    def row_chain(v):
        m = dia(u, v, 20, 19)
        for sg in (-1, 1):
            paint(field & (dia(u - sg * 21, np.abs(v) - 12, 9, 10) < 1), GREEN)
            paint(field & (dia(u - sg * 21, np.abs(v) - 12, 2.8, 3.2) < 1), YELLOW)
        paint(field & (dia(uh, v, 13, 13) < 1), GREEN)
        paint(field & (np.abs(dia(uh, v, 13, 13) - .74) < .1), YELLOW)
        paint(field & (dia(uh, v, 13, 13) < .56), RED)
        paint(field & (m < 1.1), YELLOW)
        paint(field & (m < 1), GREEN)
        paint(field & (np.abs(m - .6) < .07), YELLOW)
        paint(field & (m < .53), RED)
        paint(field & (m < .14), YELLOW)

    def row_rust(v):
        for q in (u, uh):
            m = dia(q, v, 19, 17)
            paint(field & (np.floor(m * 5) % 2 == 0) & (m < 1.02), RUST, .7)
        paint(field & (dia(wrap(c + P / 4, P / 2), np.abs(v) - 11, 7, 7) < 1), RUST, .7)
        paint(field & (np.abs(v) < .7), RUST, .5)

    rows = [row_chain, row_rust, row_green, row_rust]
    for i in range(12):
        rows[i % 4](Y - (44 + i * 76))

    # ------------------------------------------------------------ the plum strip: down the seam, and across the foot
    edge = lambda a, b: (O0 >= a) & (O0 < b)                                   # noqa: E731

    def plum_strip(X0, X, Y0, Y):
        """X0/X: distance from the strip's middle (exact / snapped to the weave); Y0/Y: along it."""
        band = lambda a, b: (X0 >= a) & (X0 < b)                                   # noqa: E731
        paint(band(0, 28), PLUM, .2)
        k = np.floor(Y / 66).astype(int)
        sv = wrap(Y, 66)
        A, B = 22.5, 26.5
        a_, b_ = X / A, np.abs(sv) / B
        m, q = a_ + b_, np.abs(a_ - b_)         # m: out from the heart, q: across, from the diagonal to the axis
        saw = np.abs(((q * 5.2) % 1) - .5) * 2
        star = (m < 1 - .13 * saw) & (m > .3)
        for cut in (.19, .56):                  # the grooves between its leaves
            star &= ~((np.abs(q - cut) < .035 + .03 * (1 - m)) & (m > .36))
        star &= ~((np.minimum(a_, b_) < .03) & (m < .62))
        heart = (m < .23) & ~((m > .09) & (m < .15))
        thread = np.where(((k % 3 == 1) & ((sv > -4) | (X > 9)))[..., None], GOLD, ROSE)
        on = band(0, 28) & (star | heart)
        col[on] = thread[on]; lift[on] = 1
        # a pale picked line, gold braid, a plum band of buds, and the lines that close it
        paint(band(28, 30), PLUM, .2)
        paint(band(28.3, 29.7) & (wrap(Y0, 3.2) > -1.1), CREAM)
        paint(band(30, 41), GOLD, .6)
        tw = ((Y0 + np.abs(wrap(X0 - 30, 11)) * 1.25) % 5.4)
        paint(band(30.8, 40.2) & (tw < 1.7), rgb("#A8601F"), .1)
        paint(band(30, 30.9) | band(40.1, 41), rgb("#8C4A14"), .2)
        paint(band(41, 52), PLUM, .2)
        j = np.floor(Y / 11.5).astype(int)
        v3 = wrap(Y, 11.5)
        bud = np.where(j % 4 == 2, np.abs(np.abs(X - 46.5) - (v3 + 4) * .5) / 1.3 + (np.abs(v3) > 4) * 9, dia(X - 46.5, v3, 4.6, 4.9))
        tone = np.array([ORANGE * 1.05, ROSE, YELLOW, rgb("#D9788A"), GOLD])[(j * 3) % 5]
        on = band(41, 52) & (bud < 1)
        col[on] = tone[on]; lift[on] = 1
        for a, b, cc in ((52, 53.4, YELLOW), (53.4, 55.2, RED), (55.2, 56.4, YELLOW), (56.4, 58, RED)):
            paint(band(a, b), cc, .6)

    # ------------------------------------------------------------ the striped border at the outer edge
    seg = np.floor(Y / 41 + .35 * np.sin(np.floor(Y / 41))).astype(int)
    cols = np.array([MAROON, RED, rgb("#A81C20"), ORANGE * .92, RED, MAROON])
    e = edge(0, 13)
    col[e] = cols[seg * 5 % 6][e]
    paint(e & (dia(wrap(O, 8), wrap(Y, 13), 2.2, 4) < 1), ORANGE, .8)
    paint(edge(13, 14.6), YELLOW)
    paint(edge(14.6, 27), GREEN, .3)
    j = np.floor(Y / 16).astype(int)
    v1 = wrap(Y, 16)
    pick = np.array([YELLOW, ORANGE, YELLOW, rgb("#E8543A"), PALE, ORANGE])[(j * 7) % 6]
    bud = np.where(j % 3 == 1, np.maximum(np.abs(O - 20.8) / 5 + (v1 + 5) / 10.5, -(v1 + 5)), dia(O - 20.8, v1, 5, 5.8))
    on = edge(14.6, 27) & (bud < 1)
    col[on] = pick[on]; lift[on] = 1
    paint(edge(27, 28.2), PALE)
    paint(edge(28.2, 39.6), RED, .3)
    wob = 33.9 + 3.2 * np.sin(Y * .62) * np.cos(np.floor(Y / 23) * 1.9)
    paint(edge(28.2, 39.6) & (np.abs(O - wob) < 1.1), PALE, .8)
    paint(edge(39.6, 40.8), YELLOW)
    paint(edge(40.8, 50.4), GREEN, .3)
    v2 = wrap(Y, 11.6)
    paint(edge(40.8, 50.4) & (np.abs(np.abs(O - 45.6) - (v2 + 4.2) * .4) < 1.25) & (v2 > -4.4) & (v2 < 3.6), YELLOW)
    paint(edge(40.8, 50.4) & (dia(O - 45.6, v2 + 3.8, 1.8, 2.4) < 1), YELLOW)
    paint(edge(50.4, 52), MAROON, .3)

    plum_strip(X0, X, Y0, Y)
    # across the foot, a little narrower, over the border and the column; a star where the doors meet
    FOOT, K = 742, .7
    F, L = np.abs(Y0 - FOOT) / K, X0 / K + 33
    fs = cell / K * .75
    plum_strip(F, (np.floor(F / fs) + .5) * fs, L, (np.floor(L / fs) + .5) * fs)

    out = handloom(col, lift, S, rng)
    # sewn seams: the column and the border sit a touch above the field
    for at, w_ in ((58, 5), (F1, 5)):
        d = np.abs(X0 - at)
        out *= (1 - .3 * np.exp(-(d / w_ * 1.6) ** 2) * (field & (F > 58)))[..., None]
    below = np.clip((Y0 - FOOT) / K - 58, 0, None) + 99 * (Y0 < FOOT + 58 * K)
    above = np.clip((FOOT - Y0) / K - 58, 0, None) + 99 * (Y0 > FOOT - 58 * K)
    out *= (1 - .34 * np.exp(-(below / 5) ** 2) - .16 * np.exp(-(above / 3) ** 2))[..., None]
    save(out, "door-base.webp", quality=88)


def curtain():
    """The curtains keep their own design: plain marigold with small woven crosses, and scarlet borders in the
    couple's aronai pattern down the inner edge and along the hem. Here it is woven afresh, sharp, with the same
    handloom texture as the doors. 1024 x 2048 whatever its shape, so it can carry mipmaps."""
    here = os.path.dirname(os.path.abspath(__file__))
    sys.path.insert(0, os.path.join(here, "..", "blender"))
    import aronai_design as D
    W, H = 1024, 2048
    old = np.asarray(Image.open(os.path.join(here, "..", "art_src", "curtain-gl", "cloth.webp")).convert("RGB")).astype(float) / 255
    h0, w0 = old.shape[:2]                                  # 480 x 1388: where everything sits
    x0, y0, y1 = round(358 / w0 * W), round(1232 / h0 * H), round(1354 / h0 * H)
    rng = np.random.default_rng(5)
    col = np.zeros((H, W, 3)) + rgb("#F08A0A")
    lift = np.zeros((H, W))
    # the crosses, from the original layout, with clean edges
    red = ((old[..., 0] - old[..., 1] > .3) & (old[..., 1] < .55)).astype(float)
    red = nd.zoom(red, (H / h0, W / w0), order=1)
    m = red[:H, :W] > .5
    m[:, x0 - 2:] = False; m[y0 - 2:] = False
    col[m] = rgb("#B8321A"); lift[m] = 1
    # the borders
    c1, y = D.flat(H, 0, round(h0 / (w0 - 358) / D.PERIOD) * D.PERIOD, height=W - x0, ground="#B8221C", thread="#F0BE3C", eye="#FFF0B0")
    col[:, x0:] = c1.transpose(1, 0, 2); lift[:, x0:] = y.T
    c2, y = D.flat(W, 0, w0 / 122, height=y1 - y0, ground="#B8221C", thread="#F0BE3C", eye="#FFF0B0")
    col[y0:y1] = c2; lift[y0:y1] = y
    out = handloom(col, lift, W / 195, rng, strength=1.15, Sy=H / 845)
    X, Y = np.meshgrid(np.arange(W) * 195 / W, np.arange(H) * 845 / H)
    weave = .5 + .5 * np.cos(X * 2 * np.pi / 1.4) * np.cos(Y * 2 * np.pi / 1.53)
    h = .2 + .13 * nd.gaussian_filter(lift, 1.2) + .035 * weave
    save(np.dstack([out, h]), os.path.join("curtain-gl", "cloth.webp"), quality=88, alpha_quality=70, exact=True)


def ribbon():
    """Two repeats long; across: crimson lines, a crimson band of pale buds each side, a gold middle with a
    lattice of rust and crimson diamonds. x and v in units of the ribbon's width."""
    SS, h, P = 3, 320, 1.0
    w = int(round(h * 2 * P))
    xs = (np.arange(w * SS) + .5) / (w * SS) * 2 * P
    vs = (np.arange(h * SS) + .5) / (h * SS)
    X, V = np.meshgrid(xs, vs)
    d = np.minimum(V, 1 - V)
    CR, OR = rgb("#A90F2A"), rgb("#E8871A")
    col = np.zeros((h * SS, w * SS, 3)) + rgb("#F0A81E")
    thr = np.zeros(X.shape)

    def paint(m, c, t=1.0):
        col[m] = c
        thr[m] = t
    paint(d < .03, CR, 0); paint((d >= .03) & (d < .07), OR, .6); paint((d >= .07) & (d < .085), CR, 0)
    b = (d >= .105) & (d < .235)
    paint(b, CR, 0)
    p = P / 8
    t = wrap(X, p)
    kk = np.floor(X / p) % 3
    paint(b & (kk != 1) & (np.abs(t) / .045 + (d - .118) / .1 < 1) & (d > .118), PALE)
    paint(b & (kk == 1) & (dia(t, d - .17, .042, .05) < 1), YELLOW)
    paint(b & (kk == 1) & (dia(t, d - .17, .016, .02) < 1), CR)
    paint((d >= .25) & (d < .262), CR, 0)
    mid = d > .275
    q = P / 4
    m1, m2 = dia(wrap(X, q), V - .5, q * .5, .21), dia(wrap(X + q / 2, q), V - .5, q * .5, .21)
    for m in (m1, m2):
        paint(mid & (np.abs(m - .94) < .055), RUST, .7)
        paint(mid & (np.abs(m - .66) < .05), OR, .7)
    paint(mid & (m1 < .42), CR, .2); paint(mid & (m1 < .16), YELLOW)
    paint(mid & (m2 < .3), RUST, .5)
    box = lambda a: a.reshape(h, SS, w, SS, -1).mean((1, 3))                  # noqa: E731
    col, thr = box(col), box(thr)[..., 0]
    rng = np.random.default_rng(3)
    # it repeats along its length, so only the threads that run along it vary
    warp = nd.gaussian_filter1d(rng.normal(0, 1, h), .7)
    n = 160
    col = col * (1 + .05 * warp[:, None, None] + .035 * np.cos(np.arange(w) * 2 * np.pi * n / w)[None, :, None])
    save(np.dstack([col, .5 + .5 * thr]), "bow-strip.webp", quality=92, exact=True)


if __name__ == "__main__":
    for part in sys.argv[1:] or ["doors", "curtain", "ribbon"]:
        globals()[part]()
