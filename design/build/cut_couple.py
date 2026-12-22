"""The couple's picture, cut out of its black ground: references/2026-12-22/couple.jpg -> art/relief/couple.webp.
The ground is the near-black reached from the picture's edge (plus any large black gap between the figures),
so dark hair and outlines stay. Run with the project venv."""
import os

import numpy as np
import scipy.ndimage as nd
from PIL import Image

W = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
im = np.asarray(Image.open(os.path.join(W, "references", "2026-12-22", "couple.jpg")).convert("RGB")).astype(float)
dark = im.max(-1) < 14
lab, n = nd.label(dark)
edge = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
size = nd.sum(dark, lab, range(n + 1))
gaps = [i for i in range(1, n + 1) if i not in edge and size[i] > 700]
print("gaps between the figures:", [(int(size[i]), [int(q) for q in nd.center_of_mass(dark, lab, i)]) for i in gaps])
bg = np.isin(lab, [i for i in range(1, n + 1) if i in edge] + gaps)
a = nd.gaussian_filter(nd.binary_erosion(~bg).astype(float), .8)
a = np.clip((a - .35) / .5, 0, 1)
o = Image.fromarray(np.dstack([im, a * 255]).astype("uint8"), "RGBA")
b = o.getchannel("A").getbbox()
o = o.crop((b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6))
o = o.resize((620, round(620 * o.height / o.width)), Image.LANCZOS)
o.save(os.path.join(W, "site", "public", "art", "relief", "couple.webp"), quality=90, method=6)
print("couple.webp", o.size)
