#!/usr/bin/env python3
"""AI Prompt Firewall — brand generation (Pillow, supersampled).

Winner: Direction 1 "A-Filter Lens" — white geometric A whose crossbar is a
cobalt firewall membrane with a single inspected-packet dot.
Generates SVG masters + transparent PNG exports (icons, symbols, lockups)
and concept previews for all 3 directions.

Run: python brand/generate_brand.py
"""
from __future__ import annotations
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
SVG = HERE / "final" / "svg"
PNG = HERE / "final" / "png"
ICONS = HERE / "final" / "extension-icons"
CONCEPTS = HERE / "concepts"
for d in (SVG, PNG, ICONS, CONCEPTS):
    d.mkdir(parents=True, exist_ok=True)

# Palette (final)
MIDNIGHT = (8, 18, 33)       # #081221
COBALT = (47, 91, 255)       # #2F5BFF
ICE = (248, 250, 252)        # #F8FAFC
STEEL = (148, 163, 184)      # #94A3B8
VIOLET = (124, 92, 255)      # #7C5CFF (supporting only)
WHITE = (255, 255, 255)
BLACK = (0, 0, 0)
SS = 4  # supersample factor

SEGOE_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
SEGOE = r"C:\Windows\Fonts\segoeui.ttf"

def hexof(rgb): return "#{:02X}{:02X}{:02X}".format(*rgb)

# ---------------------------------------------------------------------------
# Geometry
# Normalized 512-space helpers (scaled by s = size/512 at draw time)
# ---------------------------------------------------------------------------
def S(v, s):  # scale a 512-space coord
    return v * s

def draw_a_filter(dr: ImageDraw.ImageDraw, s: float, glyph: tuple, membrane: tuple, dot: tuple):
    """Winner glyph: A diagonals + vertical membrane + packet dot."""
    # A legs (flat butt ends approximated by PIL line caps)
    dr.line([(S(148, s), S(384, s)), (S(256, s), S(136, s))], fill=glyph, width=int(S(56, s)))
    dr.line([(S(256, s), S(136, s)), (S(364, s), S(384, s))], fill=glyph, width=int(S(56, s)))
    # Membrane (firewall wall, replaces crossbar)
    x0, x1 = S(241, s), S(271, s)
    y0, y1 = S(224, s), S(336, s)
    dr.rectangle([x0, y0, x1, y1], fill=membrane)
    # Packet dot at inspection point
    cx, cy, r = S(256, s), S(280, s), S(19, s)
    dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=dot)

def draw_orbital(dr, s, ring_c, bar_c, dot_c):
    """Direction 2: orbital ring with gap + 3 membrane bars."""
    cx, cy = S(256, s), S(256, s)
    R = S(158, s); W = int(S(52, s))
    # PIL arc start/end measured from 3 o'clock clockwise (image coords)
    dr.arc([cx - R, cy - R, cx + R, cy + R], start=25, end=345, fill=ring_c, width=W)
    # round caps at arc ends (circles)
    for ang in (25, 345):
        x = cx + R * math.cos(math.radians(ang))
        y = cy + R * math.sin(math.radians(ang))
        r = W / 2
        dr.ellipse([x - r, y - r, x + r, y + r], fill=ring_c)
    # membrane bars inside
    for bx in (216, 246, 276):
        dr.rectangle([S(bx, s), S(196, s), S(bx + 20, s), S(316, s)], fill=bar_c)
    # packet dot below centre
    dr.ellipse([cx - S(16, s), S(262, s), cx + S(16, s), S(294, s)], fill=dot_c)

def draw_flow(dr, s, streak_c, membrane_c, dot_c):
    """Direction 3: data streaks converging through a membrane."""
    # left streaks (converging wedges approximated as bars)
    for (y, x1, x2) in [(196, 116, 208), (246, 116, 216), (296, 116, 208)]:
        h = S(26 if y != 246 else 32, s)
        dr.rectangle([S(x1, s), S(y, s), S(x2, s), S(y, s) + h], fill=streak_c)
    dr.rectangle([S(244, s), S(150, s), S(268, s), S(362, s)], fill=membrane_c)
    for (y, x1, x2) in [(196, 304, 396), (246, 296, 396), (296, 304, 396)]:
        h = S(26 if y != 246 else 32, s)
        dr.rectangle([S(x1, s), S(y, s), S(x2, s), S(y, s) + h], fill=streak_c)
    dr.ellipse([S(238, s), S(244, s), S(274, s), S(280, s)], fill=dot_c)

def new_canvas(size_px: int):
    return Image.new("RGBA", (size_px, size_px), (0, 0, 0, 0))

def tile(draw, size, fill, radius_frac=0.203):
    r = int(size * radius_frac)
    draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=fill)

def finish_icon(size_px: int, draw_fn, tile_fill=MIDNIGHT + (255,), radius_frac=0.203) -> Image.Image:
    """Render at supersample, downscale with antialiasing."""
    big = SS * 512
    img = new_canvas(big)
    dr = ImageDraw.Draw(img)
    if tile_fill is not None:
        tile(dr, big, tile_fill, radius_frac)
    s = big / 512.0
    draw_fn(dr, s)
    return img.resize((size_px, size_px), Image.LANCZOS)

# ---------------------------------------------------------------------------
# SVG masters (512-space, mirrors raster geometry)
# ---------------------------------------------------------------------------
def svg_symbol(glyph: str, membrane: str, dot: str) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall symbol">
<path d="M148 384 L256 136 L364 384" fill="none" stroke="{glyph}" stroke-width="56" stroke-linejoin="miter" stroke-linecap="butt"/>
<rect x="241" y="224" width="30" height="112" fill="{membrane}"/>
<circle cx="256" cy="280" r="19" fill="{dot}"/>
</svg>'''

def svg_icon(glyph="#F8FAFC", membrane="#2F5BFF", dot="#FFFFFF", tile_c="#081221", gid="g") -> str:
    sym = svg_symbol(glyph, membrane, dot).replace("<svg ", "<g ").replace("</svg>", "</g>")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall app icon">
<defs><clipPath id="{gid}"><rect width="512" height="512" rx="104"/></clipPath></defs>
<g clip-path="url(#{gid})"><rect width="512" height="512" fill="{tile_c}"/></g>
{sym}
</svg>'''

def svg_lockup(theme: str) -> str:
    """theme: 'dark' (light text/symbol for use ON midnight) or 'light' (midnight symbol/text)."""
    if theme == "dark":
        glyph, text = "#F8FAFC", "#F8FAFC"
        sub = "#94A3B8"
    else:
        glyph, text = "#081221", "#081221"
        sub = "#64748B"
    sym = svg_symbol(glyph, "#2F5BFF", glyph if theme == "dark" else "#FFFFFF" if False else glyph)
    # For light theme the dot on cobalt membrane is white; symbol helper call above:
    if theme == "light":
        sym = svg_symbol(glyph, "#2F5BFF", "#FFFFFF")
    else:
        sym = svg_symbol(glyph, "#2F5BFF", "#FFFFFF")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 180" role="img" aria-label="AI Prompt Firewall">
<g transform="translate(8,8) scale(0.3203125)">{sym[sym.index(">")+1:sym.rindex("</svg>")]}</g>
<text x="196" y="80" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="52" font-weight="700" letter-spacing="3" fill="{text}">AI PROMPT</text>
<text x="196" y="136" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="52" font-weight="700" letter-spacing="3" fill="{text}">FIREWALL</text>
</svg>'''

def svg_concept(name: str, inner: str) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="{name}">\n<rect width="512" height="512" rx="104" fill="#081221"/>\n{inner}\n</svg>'

SVG_D1 = svg_concept("Direction 1 A-Filter",
    '<path d="M148 384 L256 136 L364 384" fill="none" stroke="#F8FAFC" stroke-width="56" stroke-linejoin="miter" stroke-linecap="butt"/><rect x="241" y="224" width="30" height="112" fill="#2F5BFF"/><circle cx="256" cy="280" r="19" fill="#FFFFFF"/>')
SVG_D2 = svg_concept("Direction 2 Orbital Ring",
    '<circle cx="256" cy="256" r="132" fill="none" stroke="#F8FAFC" stroke-width="52" stroke-dasharray="760 70" transform="rotate(-120 256 256)"/><rect x="216" y="196" width="20" height="120" fill="#7C5CFF"/><rect x="246" y="196" width="20" height="120" fill="#2F5BFF"/><rect x="276" y="196" width="20" height="120" fill="#7C5CFF"/><circle cx="256" cy="278" r="16" fill="#FFFFFF"/>')
SVG_D3 = svg_concept("Direction 3 Flow Membrane",
    '<rect x="116" y="196" width="92" height="26" fill="#F8FAFC"/><rect x="116" y="246" width="100" height="32" fill="#F8FAFC"/><rect x="116" y="296" width="92" height="26" fill="#F8FAFC"/><rect x="244" y="150" width="24" height="212" fill="#2F5BFF"/><rect x="304" y="196" width="92" height="26" fill="#F8FAFC"/><rect x="296" y="246" width="100" height="32" fill="#F8FAFC"/><rect x="304" y="296" width="92" height="26" fill="#F8FAFC"/><circle cx="256" cy="262" r="18" fill="#FFFFFF"/>')

# ---------------------------------------------------------------------------
# PIL tracked-text + lockup PNGs
# ---------------------------------------------------------------------------
def load_bold(px: int):
    return ImageFont.truetype(SEGOE_BOLD, px)
def load_regular(px: int):
    return ImageFont.truetype(SEGOE, px)

def draw_tracked(dr: ImageDraw.ImageDraw, xy, text: str, font: ImageFont.FreeType, fill, tracking: int):
    x, y = xy
    for ch in text:
        dr.text((x, y), ch, font=font, fill=fill)
        x += font.getlength(ch) + tracking
    return x

def text_width(text: str, font: ImageFont.FreeType, tracking: int) -> float:
    return sum(font.getlength(c) + tracking for c in text) - tracking

def render_lockup_png(w: int, h: int, theme: str) -> Image.Image:
    """Lockup: tile icon left + AI PROMPT / FIREWALL stacked right. Transparent bg."""
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    icon_px = int(h * 0.82)
    icon = finish_icon(icon_px, lambda d, s: draw_a_filter(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,)))
    pad_y = (h - icon_px) // 2
    img.paste(icon, (pad_y, pad_y), icon)
    text_c = ICE + (255,) if theme == "dark" else MIDNIGHT + (255,)
    # Segoe approx for Inter (documented in BRAND.md)
    fs = int(h * 0.27)
    font = load_bold(fs)
    tracking = int(fs * 0.10)
    tx = pad_y + icon_px + int(h * 0.12)
    line_h = int(fs * 1.32)
    ty = pad_y + int(icon_px * 0.16)
    draw_tracked(dr, (tx, ty), "AI PROMPT", font, text_c, tracking)
    draw_tracked(dr, (tx, ty + line_h), "FIREWALL", font, text_c, tracking)
    return img

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
def save_icon_set(prefix_fn, draw_fn, tile_fill=MIDNIGHT + (255,)):
    sizes = [512, 256, 128, 48, 32, 16]
    for sz in sizes:
        img = finish_icon(sz, draw_fn, tile_fill)
        prefix_fn(sz).write_bytes(_png_bytes(img))

def _png_bytes(img: Image.Image) -> bytes:
    import io
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=False)
    return buf.getvalue()

def main():
    # ---- concept previews (512 PNG each) ----
    d1 = finish_icon(512, lambda d, s: draw_a_filter(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,)))
    d1.save(CONCEPTS / "direction-01-icon-512.png")
    d2 = finish_icon(512, lambda d, s: draw_orbital(d, s, ICE + (255,), VIOLET + (255,), WHITE + (255,)))
    d2.save(CONCEPTS / "direction-02-icon-512.png")
    d3 = finish_icon(512, lambda d, s: draw_flow(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,)))
    d3.save(CONCEPTS / "direction-03-icon-512.png")
    (CONCEPTS / "direction-01.svg").write_text(SVG_D1, encoding="utf-8")
    (CONCEPTS / "direction-02.svg").write_text(SVG_D2, encoding="utf-8")
    (CONCEPTS / "direction-03.svg").write_text(SVG_D3, encoding="utf-8")
    print("concepts done")

    # ---- final SVG masters ----
    (SVG / "aipf-icon.svg").write_text(svg_icon(), encoding="utf-8")
    (SVG / "aipf-symbol-dark.svg").write_text(svg_symbol("#F8FAFC", "#2F5BFF", "#FFFFFF"), encoding="utf-8")
    (SVG / "aipf-symbol-light.svg").write_text(svg_symbol("#081221", "#2F5BFF", "#FFFFFF"), encoding="utf-8")
    (SVG / "aipf-logo-dark.svg").write_text(svg_lockup("dark"), encoding="utf-8")
    (SVG / "aipf-logo-light.svg").write_text(svg_lockup("light"), encoding="utf-8")
    (SVG / "aipf-icon-mono-white.svg").write_text(svg_icon("#FFFFFF", "#000000", "#FFFFFF", "#000000", "gw"), encoding="utf-8")
    (SVG / "aipf-icon-mono-black.svg").write_text(svg_icon("#000000", "#FFFFFF", "#000000", "#FFFFFF", "gb"), encoding="utf-8")
    (SVG / "aipf-symbol-mono-white.svg").write_text(svg_symbol("#FFFFFF", "#000000", "#FFFFFF"), encoding="utf-8")
    (SVG / "aipf-symbol-mono-black.svg").write_text(svg_symbol("#000000", "#FFFFFF", "#000000"), encoding="utf-8")
    print("svg done")

    # ---- final PNG exports ----
    # tile icons (primary)
    for sz in (512, 256, 128, 48, 32, 16):
        finish_icon(sz, lambda d, s: draw_a_filter(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,))).save(PNG / f"icon-{sz}.png")
        finish_icon(sz, lambda d, s: draw_a_filter(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,))).save(ICONS / f"icon{sz}.png")
    # symbol-only (transparent, no tile)
    for (name, g, m, dt) in [
        ("symbol-white-512.png", ICE + (255,), COBALT + (255,), WHITE + (255,)),
        ("symbol-midnight-512.png", MIDNIGHT + (255,), COBALT + (255,), WHITE + (255,)),
        ("symbol-mono-white-512.png", WHITE + (255,), BLACK + (255,), WHITE + (255,)),
        ("symbol-mono-black-512.png", BLACK + (255,), WHITE + (255,), BLACK + (255,)),
    ]:
        finish_icon(512, lambda d, s, g=g, m=m, dt=dt: draw_a_filter(d, s, g, m, dt), tile_fill=None).save(PNG / name)
    # lockups
    render_lockup_png(2400, 640, "dark").save(PNG / "logo-dark-2400.png")
    render_lockup_png(2400, 640, "light").save(PNG / "logo-light-2400.png")
    render_lockup_png(1200, 320, "dark").save(PNG / "logo-dark-1200.png")
    render_lockup_png(1200, 320, "light").save(PNG / "logo-light-1200.png")
    # mono tile icons — membrane is negative space (tile colour) so the
    # firewall slit survives in a single ink.
    finish_icon(512, lambda d, s: draw_a_filter(d, s, WHITE + (255,), BLACK + (255,), WHITE + (255,)), tile_fill=BLACK + (255,)).save(PNG / "icon-mono-white-512.png")
    finish_icon(512, lambda d, s: draw_a_filter(d, s, BLACK + (255,), WHITE + (255,), BLACK + (255,)), tile_fill=WHITE + (255,)).save(PNG / "icon-mono-black-512.png")
    print("png done")

    # ---- sanity checks: pixel probes on 512 master ----
    probe = finish_icon(512, lambda d, s: draw_a_filter(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,)))
    px = probe.load()
    assert px[256, 8][3] == 255, "tile top edge should be opaque"
    assert px[5, 5][3] == 0, "tile rounded corner should be transparent"
    assert px[256, 280][0] > 220, "packet dot should be near-white"
    assert px[256, 230][2] > 200 and px[256, 230][0] < 120, "membrane should read cobalt"
    print("sanity probes passed")

if __name__ == "__main__":
    main()
