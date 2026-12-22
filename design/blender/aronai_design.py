"""The aronai's woven design, drawn from the couple's own cloth (references/2026-12-22/aronai.png):
yellow on green. From each long edge inward: a yellow selvedge, tall sawtooth (hajw agor) pointing OUT to
the edge and filled with chevrons, a row of diamonds at its feet, a rail of little arrowheads between two
lines; then the centre column: big almond "eyes" with a rope border and a red-dotted flower, and between
them a tall leaf diamond with four round flowers, curls and dashes.

Pure numpy, so Blender (studio.py) and the web textures (../build/web_aronai.py) weave the same cloth.
Everything is in units of the cloth's width: x along the length, v across (0..1)."""
import numpy as np

GREEN, GREEN2, YELLOW, RED = "#0A6A36", "#0E7A40", "#E9C20F", "#B5301E"
PERIOD = .95            # one eye to the next, in widths; ten sawteeth


def rgb(hx):
    return np.array([int(hx[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def motif(x, v):
    """-> (yellow, red) boolean masks at x (widths along the cloth), v (0..1 across it)."""
    P = PERIOD
    d = np.minimum(v, 1 - v)
    y = d < .012
    # sawtooth: apex by the edge, base at .155, chevrons inside
    p1 = P / 10
    tx = np.abs((x % p1) - p1 / 2)
    t = (d - .022) / (.155 - .022)
    tooth = (t >= 0) & (t <= 1) & (tx <= (p1 / 2 - .003) * np.clip(t, 0, 1) ** .85)
    y |= tooth & ~((t > .26) & ((((d - .75 * tx) / .0175) % 1) < .27))
    # diamonds at the feet of the teeth, each with a small cross
    tx2 = np.abs(((x + p1 / 2) % p1) - p1 / 2)
    m = tx2 / (p1 / 2) + np.abs(d - .2) / .047
    row = (d > .155) & (d < .25)
    cut = ((m > .84) & (m < 1.02)) | ((m > .3) & (m < .5)) | (m < .1) | ((m >= 1.02) & ((((d + .75 * tx2) / .0175) % 1) < .25))
    y |= row & ~cut
    # rail: two lines with arrowheads between, broken by small ticks
    f = (x / (P / 40)) % 1
    tick = ((x / (P / 8)) % 1) < .035
    y |= (((d > .262) & (d < .271)) | ((d > .309) & (d < .318))) & ~tick
    y |= (np.abs(d - .29) < .0115 * (1 - f)) & (f < .9) & ~tick
    # the eye
    Y = v - .5
    ay = np.abs(Y)
    ex = np.abs(((x + P / 2) % P) - P / 2)
    a, b = .255, .158
    rho = (ex / a) ** 1.55 + ay / b
    A = np.arctan2(ay / b, ex / a) / (np.pi / 2)
    rope = (rho <= 1) & (rho > .62) & ~((((A * 8 + (rho - .62) * 1.7) % 1)) < .2)
    line = (rho <= .575) & (rho > .53)
    lash = (rho <= .49) & (((A * 13) % 1) > .3)
    r = np.hypot(ex, Y)
    ang = np.arctan2(Y, ex) / (2 * np.pi)
    disc = r < .07
    flower = ((r > .053) & (r < .061)) | ((r > .021) & (r < .046) & (((ang * 18) % 1) > .28)) | (r < .015)
    y |= (rope | line | lash) & ~disc
    y |= disc & flower
    red = r < .010
    # between the eyes
    sx = np.abs((x % P) - P / 2)
    leaf = (sx / .037 + np.abs(ay - .1) / .058 < 1) & ~((((ay + .9 * sx) / .0185) % 1) < .27)
    mc = sx / .046 + ay / .036
    centre = (mc < 1) & ~((mc > .5) & (mc < .68))
    red |= mc < .24
    side = (np.abs(sx - .082) / .03 + ay / .015 < 1) | (np.abs(sx - .14) / .024 + ay / .013 < 1)
    side |= (np.abs(sx - .105) / .017 + np.abs(ay - .034) / .009 < 1)
    r1 = np.hypot(sx - .118, ay - .107)
    a1 = np.arctan2(ay - .107, sx - .118) / (2 * np.pi)
    round_ = (r1 < .034) & ~((r1 > .013) & (r1 < .025) & (((a1 * 7) % 1) < .45)) & ~((r1 < .013) & (r1 > .007))
    cres = (np.hypot(sx - .152, ay - .109) < .043) & (r1 > .039) & ~((((sx * .8 + ay) / .017) % 1) < .26)
    r2 = np.hypot(sx - .066, ay - .053)
    curl = (r2 > .0095) & (r2 < .0155) & ~((sx > .066) & (ay > .053))
    dash = (sx > .045) & (sx < .078) & (np.minimum(np.abs(ay - .13), np.minimum(np.abs(ay - .1435), np.abs(ay - .157))) < .003)
    dots = np.zeros_like(y)
    for px, py in ((.222, .062), (.245, .088), (.232, .128), (.268, .112), (.292, .14), (.2, .15), (.325, .155)):
        dots |= np.hypot(sx - px, ay - py) < .006
    y |= leaf | centre | side | round_ | cres | curl | dash | dots
    return y, red


def flat(width_px, x0, x1, ss=4, height=None, ground=GREEN, thread=YELLOW, eye=RED, v0=0.0, v1=1.0):
    """The design as a flat, anti-aliased image: x0..x1 widths of cloth, `height` px across.
    -> (H x W x 3 colour 0..1, H x W yellow coverage)."""
    h = height or int(round(width_px / (x1 - x0) * (v1 - v0)))
    xs = x0 + (np.arange(width_px * ss) + .5) / (width_px * ss) * (x1 - x0)
    vs = v0 + (np.arange(h * ss) + .5) / (h * ss) * (v1 - v0)
    X, V = np.meshgrid(xs, vs)
    y, r = motif(X, V)
    box = lambda m: m.reshape(h, ss, width_px, ss).mean((1, 3))      # noqa: E731
    y, r = box(y.astype(np.float32)), box(r.astype(np.float32))
    rng = np.random.default_rng(4)
    g = rgb(ground)[None, None] * (1 + rng.normal(0, .035, (h, 1, 1)) + rng.normal(0, .025, (1, width_px, 1)))
    yy = rgb(thread)[None, None] * (1 + rng.normal(0, .045, (1, width_px, 1)))
    col = g * (1 - y[..., None]) + yy * y[..., None]
    col = col * (1 - r[..., None]) + rgb(eye) * r[..., None]
    return np.clip(col, 0, 1), y
