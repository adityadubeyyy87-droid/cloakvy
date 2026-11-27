#!/usr/bin/env python3
"""AI Prompt Firewall — V4 brand: "Hexa-Split".

A solid pointy-top hexagon (honeycomb cell / chip die / network node) split
by one vertical firewall slit, with a single cobalt packet dot in the slit.
The app icon IS the hexagon — in a Chrome toolbar of rounded squares it is
the only hexagon. Solid + negative space: maximum 16px legibility, honest
mono reproduction (slit = ground, dot = ink).

Run: python brand/v4/generate_v4.py
"""
from pathlib import Path
import io
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
SVG = HERE / "svg"
PNG = HERE / "png"
SVG.mkdir(parents=True, exist_ok=True)
PNG.mkdir(parents=True, exist_ok=True)

MIDNIGHT = (8, 18, 33)   # #081221
COBALT = (47, 91, 255)   # #2F5BFF
ICE = (248, 250, 252)    # #F8FAFC
WHITE = (255, 255, 255)
BLACK = (0, 0, 0)
SS = 4
SEGOE_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"

def S(v, s): return v * s

# Pointy-top hexagon, centre (256,256), circumradius 180
HEX = [(256, 76), (412, 166), (412, 346), (256, 436), (100, 346), (100, 166)]

def hexagon_pts(s):
    return [(S(x, s), S(y, s)) for (x, y) in HEX]

def draw_hexa(draw: ImageDraw.ImageDraw, s: float, hex_fill, slit, dot):
    draw.polygon(hexagon_pts(s), fill=hex_fill)
    # Firewall slit — full-height cut, splitting the hex into two halves
    draw.rectangle([S(242, s), S(56, s), S(270, s), S(456, s)], fill=slit)
    # Packet dot in the slit
    draw.ellipse([S(232, s), S(232, s), S(280, s), S(280, s)], fill=dot)

def draw_hexa_tile(draw: ImageDraw.ImageDraw, s: float, tile_hex):
    """App-icon tile = the hexagon itself."""
    draw.polygon(hexagon_pts(s), fill=tile_hex)
    # Slit + dot are drawn on top by draw_hexa_symbol_bare
    draw.rectangle([S(242, s), S(56, s), S(270, s), S(456, s)], fill=(0, 0, 0, 0))  # no-op guard

def finish(size_px, draw_fn, tile="hex"):
    """tile: 'hex' (hexagonal app icon), 'rounded' (rounded-square tile), None (bare symbol)."""
    big = SS * 512
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    s = big / 512.0
    if tile == "hex":
        dr.polygon(hexagon_pts(s), fill=MIDNIGHT + (255,))
        dr.rectangle([S(242, s), S(56, s), S(270, s), S(456, s)], fill=MIDNIGHT + (255,))
        dr.ellipse([S(232, s), S(232, s), S(280, s), S(280, s)], fill=COBALT + (255,))
    elif tile == "rounded":
        dr.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.203), fill=MIDNIGHT + (255,))
        draw_fn(dr, s)
    elif tile is None:
        draw_fn(dr, s)
    return img.resize((size_px, size_px), Image.LANCZOS)

HEX_PTS_STR = "256,76 412,166 412,346 256,436 100,346 100,166"

def svg_icon_hex(tile="#081221", slit="#081221", dot="#2F5BFF", gid="g4"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall app icon (Hexa-Split, hexagonal)">
<polygon points="{HEX_PTS_STR}" fill="{tile}"/>
<rect x="242" y="56" width="28" height="400" fill="{slit}"/>
<circle cx="256" cy="256" r="24" fill="{dot}"/>
</svg>'''

def svg_symbol(hex_fill="#F8FAFC", slit="#081221", dot="#2F5BFF"):
    # Slit on the symbol is the ground (handled by caller pairing with bg);
    # default pairing: ice hex on midnight -> slit midnight, dot cobalt.
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall symbol (Hexa-Split)">
<polygon points="{HEX_PTS_STR}" fill="{hex_fill}"/>
<rect x="242" y="56" width="28" height="400" fill="{slit}"/>
<circle cx="256" cy="256" r="24" fill="{dot}"/>
</svg>'''

def svg_lockup(theme: str):
    hex_fill, text = ("#F8FAFC", "#F8FAFC") if theme == "dark" else ("#081221", "#081221")
    hex_fill = hex_fill
    slit = "#081221" if theme == "dark" else "#F8FAFC"
    sym = svg_symbol(hex_fill, slit, "#2F5BFF")
    inner = sym[sym.index(">") + 1:sym.rindex("</svg>")]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 180" role="img" aria-label="AI Prompt Firewall">
<g transform="translate(10,10) scale(0.3125)">{inner}</g>
<text x="196" y="80" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="52" font-weight="700" letter-spacing="3" fill="{text}">AI PROMPT</text>
<text x="196" y="136" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="52" font-weight="700" letter-spacing="3" fill="{text}">FIREWALL</text>
</svg>'''

def draw_tracked(dr, xy, text, font, fill, tracking):
    x, y = xy
    for ch in text:
        dr.text((x, y), ch, font=font, fill=fill)
        x += font.getlength(ch) + tracking

def render_lockup(w, h, theme):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    icon_px = int(h * 0.82)
    icon = finish(icon_px, None, tile="hex")
    pad = (h - icon_px) // 2
    img.paste(icon, (pad, pad), icon)
    tc = ICE + (255,) if theme == "dark" else MIDNIGHT + (255,)
    fs = int(h * 0.27)
    font = ImageFont.truetype(SEGOE_BOLD, fs)
    tr = int(fs * 0.10)
    tx = pad + icon_px + int(h * 0.12)
    ty = pad + int(icon_px * 0.16)
    draw_tracked(dr, (tx, ty), "AI PROMPT", font, tc, tr)
    draw_tracked(dr, (tx, ty + int(fs * 1.32)), "FIREWALL", font, tc, tr)
    return img

def main():
    (SVG / "aipf-icon-hex.svg").write_text(svg_icon_hex(), encoding="utf-8")
    (SVG / "aipf-symbol-dark.svg").write_text(svg_symbol("#F8FAFC", "#081221", "#2F5BFF"), encoding="utf-8")
    (SVG / "aipf-symbol-light.svg").write_text(svg_symbol("#081221", "#F8FAFC", "#2F5BFF"), encoding="utf-8")
    (SVG / "aipf-logo-dark.svg").write_text(svg_lockup("dark"), encoding="utf-8")
    (SVG / "aipf-logo-light.svg").write_text(svg_lockup("light"), encoding="utf-8")
    # mono: hex ink, slit = opposite ground, dot = ink (visible inside slit)
    (SVG / "aipf-icon-hex-mono-white.svg").write_text(svg_icon_hex("#000000", "#000000", "#FFFFFF"), encoding="utf-8")
    (SVG / "aipf-icon-hex-mono-black.svg").write_text(svg_icon_hex("#FFFFFF", "#FFFFFF", "#000000"), encoding="utf-8")
    print("svg done")
    # hexagonal app icons (hero format)
    for sz in (512, 256, 128, 48, 32, 16):
        finish(sz, None, tile="hex").save(PNG / f"icon-hex-{sz}.png")
        finish(sz, None, tile="hex").save(PNG / f"extension-hex-icon{sz}.png")
    # classic rounded-square tile variants (drop-in compatibility)
    for sz in (512, 128, 48, 32, 16):
        finish(sz, lambda d, s: draw_hexa(d, s, ICE + (255,), MIDNIGHT + (255,), COBALT + (255,)), tile="rounded").save(PNG / f"icon-{sz}.png")
        finish(sz, lambda d, s: draw_hexa(d, s, ICE + (255,), MIDNIGHT + (255,), COBALT + (255,)), tile="rounded").save(PNG / f"extension-icon{sz}.png")
    # mono hex icons
    finish(512, None, tile="hex").save(PNG / "icon-hex-512.png")  # primary hex (already above)
    # mono via symbol draws on solid tiles:
    def mono_white(d, s): draw_hexa(d, s, WHITE + (255,), BLACK + (255,), WHITE + (255,))   # noqa
    def mono_black(d, s): draw_hexa(d, s, BLACK + (255,), WHITE + (255,), BLACK + (255,))   # noqa
    finish(512, mono_white, tile="rounded").save(PNG / "icon-mono-white-512.png")
    finish(512, mono_black, tile="rounded").save(PNG / "icon-mono-black-512.png")
    render_lockup(2400, 640, "dark").save(PNG / "logo-dark-2400.png")
    render_lockup(2400, 640, "light").save(PNG / "logo-light-2400.png")
    render_lockup(1200, 320, "dark").save(PNG / "logo-dark-1200.png")
    render_lockup(1200, 320, "light").save(PNG / "logo-light-1200.png")
    print("png done")
    probe = finish(512, None, tile="hex")
    px = probe.load()
    assert px[256, 256][2] > 200 and px[256, 256][0] < 120, "packet dot should read cobalt (hex tile)"
    assert px[170, 256][3] == 255, "hex body should be opaque"
    assert px[8, 8][3] == 0, "outside hexagon should be transparent"
    print("sanity probes passed")

if __name__ == "__main__":
    main()
