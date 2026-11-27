#!/usr/bin/env python3
"""Cloakvy — final mark: "Veil Disc" (minimal · clean · innovative).

A solid Ice disc with a 60-degree wedge cut (the cloak lifting) and one
Cobalt dot at the opening — the hidden value, protected. Two shapes + one
dot, negative space as the brand. Reads at 16px; honest in one ink.

Run: python brand/cloakvy/generate_cloakvy.py
"""
from pathlib import Path
import math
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

def wedge_pts(s):
    cx, cy = S(256, s), S(256, s)
    L = S(170, s)
    a = math.radians(30)
    return [(cx, cy), (cx + L * math.cos(-a), cy + L * math.sin(-a)), (cx + L * math.cos(a), cy + L * math.sin(a))]

def draw_veil(dr: ImageDraw.ImageDraw, s: float, disc, wedge, dot):
    dr.ellipse([(S(106, s), S(106, s)), (S(406, s), S(406, s))], fill=disc)
    dr.polygon(wedge_pts(s), fill=wedge)
    dr.ellipse([S(272, s), S(236, s), S(312, s), S(276, s)], fill=dot)

def finish(size_px, draw_fn, tile_fill=MIDNIGHT + (255,)):
    big = SS * 512
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    if tile_fill:
        dr.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.203), fill=tile_fill)
    draw_fn(dr, big / 512.0)
    return img.resize((size_px, size_px), Image.LANCZOS)

def svg_icon(disc="#F8FAFC", wedge="#081221", dot="#2F5BFF", tile="#081221", gid="gc"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Cloakvy app icon">
<defs><clipPath id="{gid}"><rect width="512" height="512" rx="104"/></clipPath></defs>
<g clip-path="url(#{gid})"><rect width="512" height="512" fill="{tile}"/></g>
<circle cx="256" cy="256" r="150" fill="{disc}"/>
<path d="M256 256 L403 171 L403 341 Z" fill="{wedge}"/>
<circle cx="292" cy="256" r="20" fill="{dot}"/>
</svg>'''

def svg_symbol(disc="#F8FAFC", wedge="#081221", dot="#2F5BFF"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Cloakvy symbol">
<circle cx="256" cy="256" r="150" fill="{disc}"/>
<path d="M256 256 L403 171 L403 341 Z" fill="{wedge}"/>
<circle cx="292" cy="256" r="20" fill="{dot}"/>
</svg>'''

def svg_lockup(theme: str):
    disc, text = ("#F8FAFC", "#F8FAFC") if theme == "dark" else ("#081221", "#081221")
    wedge = "#081221" if theme == "dark" else "#F8FAFC"
    sym = svg_symbol(disc, wedge, "#2F5BFF")
    inner = sym[sym.index(">") + 1:sym.rindex("</svg>")]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 180" role="img" aria-label="Cloakvy">
<g transform="translate(8,8) scale(0.3203125)">{inner}</g>
<text x="196" y="80" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="56" font-weight="700" letter-spacing="1" fill="{text}">Cloakvy</text>
<text x="197" y="124" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="22" letter-spacing="2" fill="{text}">AI PROMPT FIREWALL</text>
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
    icon = finish(icon_px, lambda d, s: draw_veil(d, s, ICE + (255,), MIDNIGHT + (255,), COBALT + (255,)))
    pad = (h - icon_px) // 2
    img.paste(icon, (pad, pad), icon)
    tc = ICE + (255,) if theme == "dark" else MIDNIGHT + (255,)
    fs = int(h * 0.26)
    font = ImageFont.truetype(SEGOE_BOLD, fs)
    tx = pad + icon_px + int(h * 0.12)
    ty = pad + int(icon_px * 0.20)
    draw_tracked(dr, (tx, ty), "Cloakvy", font, tc, int(fs * 0.02))
    fs2 = int(fs * 0.42)
    font2 = ImageFont.truetype(SEGOE_BOLD, fs2)
    draw_tracked(dr, (tx, ty + int(fs * 1.35)), "AI PROMPT FIREWALL", font2, tc, int(fs2 * 0.10))
    return img

def main():
    (SVG / "cloakvy-icon.svg").write_text(svg_icon(), encoding="utf-8")
    (SVG / "cloakvy-symbol.svg").write_text(svg_symbol(), encoding="utf-8")
    (SVG / "cloakvy-logo-dark.svg").write_text(svg_lockup("dark"), encoding="utf-8")
    (SVG / "cloakvy-logo-light.svg").write_text(svg_lockup("light"), encoding="utf-8")
    (SVG / "cloakvy-icon-mono-white.svg").write_text(svg_icon("#FFFFFF", "#000000", "#FFFFFF", "#000000", "gw"), encoding="utf-8")
    (SVG / "cloakvy-icon-mono-black.svg").write_text(svg_icon("#000000", "#FFFFFF", "#000000", "#FFFFFF", "gb"), encoding="utf-8")
    for sz in (512, 256, 128, 48, 32, 16):
        finish(sz, lambda d, s: draw_veil(d, s, ICE + (255,), MIDNIGHT + (255,), COBALT + (255,))).save(PNG / f"icon-{sz}.png")
        finish(sz, lambda d, s: draw_veil(d, s, ICE + (255,), MIDNIGHT + (255,), COBALT + (255,))).save(PNG / f"extension-icon{sz}.png")
    finish(512, lambda d, s: draw_veil(d, s, WHITE + (255,), BLACK + (255,), WHITE + (255,)), tile_fill=BLACK + (255,)).save(PNG / "icon-mono-white-512.png")
    finish(512, lambda d, s: draw_veil(d, s, BLACK + (255,), WHITE + (255,), BLACK + (255,)), tile_fill=WHITE + (255,)).save(PNG / "icon-mono-black-512.png")
    render_lockup(2200, 640, "dark").save(PNG / "logo-dark-2200.png")
    render_lockup(2200, 640, "light").save(PNG / "logo-light-2200.png")
    print("cloakvy generated")
    probe = finish(512, lambda d, s: draw_veil(d, s, ICE + (255,), MIDNIGHT + (255,), COBALT + (255,)))
    px = probe.load()
    assert px[292, 256][2] > 200 and px[292, 256][0] < 120, "dot should read cobalt"
    assert px[180, 256][0] > 220, "disc body should be near-white"
    assert px[400, 256][0] < 40, "wedge should read midnight (tile)"
    print("sanity probes passed")

if __name__ == "__main__":
    main()
