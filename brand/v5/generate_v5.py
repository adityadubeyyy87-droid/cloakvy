#!/usr/bin/env python3
"""AI Prompt Firewall — V5 brand: "Disc Cut" (minimal / clean).

One solid disc + one vertical Cobalt slit. No dot, no letter, no shield.
The cut IS the firewall: a whole prompt (full disc) is split before AI sees it.
Two shapes, one negative-space idea — maximum restraint, maximum legibility.

Run: python brand/v5/generate_v5.py
"""
from pathlib import Path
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

def draw_disc_cut(dr: ImageDraw.ImageDraw, s: float, disc, slit):
    # Solid disc
    dr.ellipse([(S(256 - 150, s), S(256 - 150, s)), (S(256 + 150, s), S(256 + 150, s))], fill=disc)
    # Single vertical slit — the firewall cut
    dr.rectangle([S(244, s), S(84, s), S(268, s), S(428, s)], fill=slit)

def finish(size_px, draw_fn, tile_fill=MIDNIGHT + (255,)):
    big = SS * 512
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    if tile_fill:
        dr.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.203), fill=tile_fill)
    draw_fn(dr, big / 512.0)
    return img.resize((size_px, size_px), Image.LANCZOS)

def svg_icon(disc="#F8FAFC", slit="#2F5BFF", tile="#081221", gid="g5"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall app icon (Disc Cut)">
<defs><clipPath id="{gid}"><rect width="512" height="512" rx="104"/></clipPath></defs>
<g clip-path="url(#{gid})"><rect width="512" height="512" fill="{tile}"/></g>
<circle cx="256" cy="256" r="150" fill="{disc}"/>
<rect x="244" y="84" width="24" height="344" fill="{slit}"/>
</svg>'''

def svg_symbol(disc="#F8FAFC", slit="#2F5BFF"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall symbol (Disc Cut)">
<circle cx="256" cy="256" r="150" fill="{disc}"/>
<rect x="244" y="84" width="24" height="344" fill="{slit}"/>
</svg>'''

def svg_lockup(theme: str):
    disc, text = ("#F8FAFC", "#F8FAFC") if theme == "dark" else ("#081221", "#081221")
    sym = svg_symbol(disc, "#2F5BFF")
    inner = sym[sym.index(">") + 1:sym.rindex("</svg>")]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 180" role="img" aria-label="AI Prompt Firewall">
<g transform="translate(8,8) scale(0.3203125)">{inner}</g>
<text x="200" y="80" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="52" font-weight="700" letter-spacing="3" fill="{text}">AI PROMPT</text>
<text x="200" y="136" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="52" font-weight="700" letter-spacing="3" fill="{text}">FIREWALL</text>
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
    icon = finish(icon_px, lambda d, s: draw_disc_cut(d, s, ICE + (255,), COBALT + (255,)))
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
    (SVG / "aipf-icon.svg").write_text(svg_icon(), encoding="utf-8")
    (SVG / "aipf-symbol.svg").write_text(svg_symbol(), encoding="utf-8")
    (SVG / "aipf-logo-dark.svg").write_text(svg_lockup("dark"), encoding="utf-8")
    (SVG / "aipf-logo-light.svg").write_text(svg_lockup("light"), encoding="utf-8")
    # Mono: slit as negative space (ground), everything else single ink
    (SVG / "aipf-icon-mono-white.svg").write_text(svg_icon("#FFFFFF", "#000000", "#000000", "gw5"), encoding="utf-8")
    (SVG / "aipf-icon-mono-black.svg").write_text(svg_icon("#000000", "#FFFFFF", "#FFFFFF", "gb5"), encoding="utf-8")
    print("svg done")
    for sz in (512, 256, 128, 48, 32, 16):
        finish(sz, lambda d, s: draw_disc_cut(d, s, ICE + (255,), COBALT + (255,))).save(PNG / f"icon-{sz}.png")
        finish(sz, lambda d, s: draw_disc_cut(d, s, ICE + (255,), COBALT + (255,))).save(PNG / f"extension-icon{sz}.png")
    finish(512, lambda d, s: draw_disc_cut(d, s, WHITE + (255,), BLACK + (255,)), tile_fill=BLACK + (255,)).save(PNG / "icon-mono-white-512.png")
    finish(512, lambda d, s: draw_disc_cut(d, s, BLACK + (255,), WHITE + (255,)), tile_fill=WHITE + (255,)).save(PNG / "icon-mono-black-512.png")
    render_lockup(2400, 640, "dark").save(PNG / "logo-dark-2400.png")
    render_lockup(2400, 640, "light").save(PNG / "logo-light-2400.png")
    render_lockup(1200, 320, "dark").save(PNG / "logo-dark-1200.png")
    render_lockup(1200, 320, "light").save(PNG / "logo-light-1200.png")
    print("png done")
    probe = finish(512, lambda d, s: draw_disc_cut(d, s, ICE + (255,), COBALT + (255,)))
    px = probe.load()
    assert px[256, 256][2] > 200 and px[256, 256][0] < 120, "slit should read cobalt"
    assert px[180, 256][0] > 220, "disc body should be near-white"
    print("sanity probes passed")

if __name__ == "__main__":
    main()
