"""The picture shown when the invitation's link is shared: the cover's badge on its woven doors.
Run again if the badge or the doors change. Writes site/src/app/opengraph-image.jpg (1200 x 630; WhatsApp may crop
it to the middle square, so the whole badge stays inside that)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SITE = Path(__file__).resolve().parent.parent / "site"
ART = SITE / "public" / "art"
W, H, S = 1200, 630, 580                                                     # S: the badge picture; its disc is 240/260 of it


def art(name, width):
    im = Image.open(ART / f"{name}.webp").convert("RGBA")
    return im.resize((width, round(width * im.height / im.width)), Image.LANCZOS)


out = Image.new("RGBA", (W, H))
door = art("door-base", W // 2).crop((0, 300, W // 2, 300 + H))              # two doors meeting in the middle
out.paste(door, (0, 0))
out.paste(door.transpose(Image.FLIP_LEFT_RIGHT), (W // 2, 0))


def shadow(alpha, at, blur, strength):
    m = Image.new("L", (W, H))
    m.paste(alpha, at)
    out.paste((38, 16, 6, 255), (0, 0), m.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * strength)))


for name, x in (("toran-l", -30), ("toran-r", W - 430)):                     # marigolds from the top corners, behind the badge
    t = art(name, 460)
    shadow(t.getchannel("A"), (x, 4), 7, .45)
    out.alpha_composite(t.crop((max(0, -x), 0, t.width, t.height)), (max(0, x), -0))

badge = art("nameplate", S + 40)
x, y = (W - badge.width) // 2, (H - badge.height) // 2
shadow(badge.getchannel("A"), (x, y + 12), 16, .6)
shadow(badge.getchannel("A"), (x, y + 3), 4, .5)
out.alpha_composite(badge, (x, y))

f = SITE / "src" / "app" / "opengraph-image.jpg"
out.convert("RGB").save(f, quality=78, optimize=True, progressive=False)
print(f.name, f.stat().st_size // 1024, "KB")
