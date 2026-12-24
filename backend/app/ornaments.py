"""Decorative pictures for signatures (24 Dec 2026): gradients and subtle geometric patterns, drawn as PNG.

Email apps cannot be trusted with CSS gradients or patterns (classic Outlook ignores them), but every app shows a
picture. So a gradient bar, a corner accent or a patterned panel is a small hosted PNG in the brand colours,
drawn at twice its shown size so it stays sharp on high-resolution screens. A coloured panel also keeps its plain
background colour underneath, so an app that hides background pictures still shows the brand colour.
"""
from functools import lru_cache
from io import BytesIO
import math

from PIL import Image, ImageDraw

# The kinds a design may ask for. "gradient", "vgradient" and "diagonal" blend from the first colour to the second.
KINDS = ("gradient", "vgradient", "diagonal", "stripes", "dots", "grid", "chevrons", "waves", "circuit",
         "corner", "arcs", "hex", "bar")
SCALE = 2  # drawn at twice the shown size


def _rgb(h: str) -> tuple[int, int, int]:
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def _mix(a, b, t: float):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def _soft(c1, c2, strength: float):
    """c2 laid lightly over c1, so patterns stay subtle behind text."""
    return _mix(c1, c2, strength)


@lru_cache(maxsize=512)
def png(kind: str, c1: str, c2: str, w: int, h: int) -> bytes:
    a, b = _rgb(c1), _rgb(c2)
    W, H = w * SCALE, h * SCALE
    big = 3  # draw shapes three times larger again, then shrink: smooth edges
    if kind in ("gradient", "vgradient", "diagonal", "bar"):
        line = Image.new("RGB", (256, 1))
        line.putdata([_mix(a, b, i / 255) for i in range(256)])
        if kind == "vgradient":
            return _out(line.rotate(-90, expand=True).resize((W, H), Image.BILINEAR))
        if kind == "diagonal":
            big_img = line.resize((W + H, W + H), Image.BILINEAR).rotate(-20, resample=Image.BILINEAR, fillcolor=b)
            ox, oy = (big_img.width - W) // 2, (big_img.height - H) // 2
            return _out(big_img.crop((ox, oy, ox + W, oy + H)))
        return _out(line.resize((W, H), Image.BILINEAR))
    img = Image.new("RGB", (W * big, H * big), a)
    d = ImageDraw.Draw(img)
    S = SCALE * big
    soft = _soft(a, b, 0.22)
    if kind == "stripes":
        step = 14 * S
        for x in range(-H * big, W * big, step):
            d.line([(x, H * big), (x + H * big, 0)], fill=soft, width=3 * S)
    elif kind == "dots":
        step = 12 * S
        r = 1.6 * S
        for y in range(step // 2, H * big, step):
            for x in range(step // 2, W * big, step):
                d.ellipse([x - r, y - r, x + r, y + r], fill=soft)
    elif kind == "grid":
        step = 18 * S
        for x in range(0, W * big, step):
            d.line([(x, 0), (x, H * big)], fill=soft, width=S)
        for y in range(0, H * big, step):
            d.line([(0, y), (W * big, y)], fill=soft, width=S)
    elif kind == "chevrons":
        step = 16 * S
        for y in range(-step, H * big + step, step):
            for x in range(0, W * big + step, step * 2):
                d.line([(x, y + step), (x + step, y), (x + step * 2, y + step)], fill=soft, width=2 * S)
    elif kind == "waves":
        for k in range(6):
            pts = []
            base = H * big * (0.35 + k * 0.12)
            for x in range(0, W * big + 1, 4 * S):
                pts.append((x, base + math.sin(x / (40 * S) + k) * 8 * S))
            d.line(pts, fill=_soft(a, b, 0.35 + k * 0.09), width=2 * S)
    elif kind == "circuit":
        step = 26 * S
        for i, y in enumerate(range(step // 2, H * big, step)):
            x0 = (i * 37 * S) % (W * big // 2)
            x1 = x0 + 90 * S
            d.line([(x0, y), (x1, y), (x1 + 14 * S, y - 14 * S if i % 2 else y + 14 * S)], fill=soft, width=2 * S)
            for cx, cy in ((x0, y), (x1 + 14 * S, y - 14 * S if i % 2 else y + 14 * S)):
                d.ellipse([cx - 3 * S, cy - 3 * S, cx + 3 * S, cy + 3 * S], outline=soft, width=2 * S)
    elif kind == "corner":
        # A bold triangle accent in the bottom-right corner, with a thinner one beside it.
        d.polygon([(W * big, H * big * 0.25), (W * big, H * big), (W * big - H * big * 0.75, H * big)], fill=b)
        d.polygon([(W * big - H * big * 0.85, H * big), (W * big - H * big * 0.78, H * big),
                   (W * big, H * big * 0.15), (W * big, H * big * 0.22)], fill=_soft(a, b, 0.55))
    elif kind == "arcs":
        cx, cy = W * big, H * big
        for k in range(1, 9):
            r = k * 22 * S
            d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=_soft(a, b, 0.14 + k * 0.03), width=2 * S)
    elif kind == "hex":
        r = 14 * S
        dx, dy = r * 1.732, r * 1.5
        for j, y in enumerate(range(0, H * big + int(dy), int(dy))):
            off = (dx / 2) if j % 2 else 0
            x = -dx
            while x < W * big + dx:
                pts = [(x + off + r * math.cos(math.radians(60 * k + 30)), y + r * math.sin(math.radians(60 * k + 30)))
                       for k in range(6)]
                d.polygon(pts, outline=soft, width=S)
                x += dx
    img = img.resize((W, H), Image.LANCZOS)
    return _out(img)


def _out(img: Image.Image) -> bytes:
    buf = BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()
