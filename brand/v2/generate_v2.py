#!/usr/bin/env python3
"""AI Prompt Firewall — V2 brand: "Prompt Gate".

Symbol: a text-cursor bar (the PROMPT) acting as a firewall gate.
Raw data dots (steel, left) approach, pass the gate, emerge as one
sanitised Cobalt packet (right). One bar + three dots — ultra-legible
as a 16px toolbar favicon, no shield/lock/A needed.

Run: python brand/v2/generate_v2.py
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
STEEL = (148, 163, 184)  # #94A3B8
WHITE = (255, 255, 255)
BLACK = (0, 0, 0)
SS = 4
SEGOE_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"

def S(v, s): return v * s

def draw_gate(dr: ImageDraw.ImageDraw, s: float, bar, steel, cobalt):
    """Cursor bar + approach dots + passed packet."""
    # approach dots (raw data, left) — smaller, steel
    for (cx, cy, r, fill) in [(132, 256, 14, steel), (188, 256, 20, steel)]:
        dr.ellipse([S(cx - r, s), S(cy - r, s), S(cx + r, s), S(cy + r, s)], fill=fill)
    # firewall gate bar (prompt cursor), softly rounded ends
    dr.rounded_rectangle([S(240, s), S(136, s), S(272, s), S(376, s)], radius=int(S(8, s)), fill=bar)
    # sanitised packet (right) — larger, cobalt
    dr.ellipse([S(340 - 26, s), S(256 - 26, s), S(340 + 26, s), S(256 + 26, s)], fill=cobalt)

def finish(size_px, draw_fn, tile_fill=MIDNIGHT + (255,)):
    big = SS * 512
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    if tile_fill:
        dr.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.203), fill=tile_fill)
    draw_fn(dr, big / 512.0)
    return img.resize((size_px, size_px), Image.LANCZOS)

def svg_icon(bar="#F8FAFC", steel="#94A3B8", cobalt="#2F5BFF", tile="#081221", gid="g2"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall app icon (Prompt Gate)">
<defs><clipPath id="{gid}"><rect width="512" height="512" rx="104"/></clipPath></defs>
<g clip-path="url(#{gid})"><rect width="512" height="512" fill="{tile}"/></g>
<circle cx="132" cy="256" r="14" fill="{steel}"/>
<circle cx="188" cy="256" r="20" fill="{steel}"/>
<rect x="240" y="136" width="32" height="240" rx="8" fill="{bar}"/>
<circle cx="340" cy="256" r="26" fill="{cobalt}"/>
</svg>'''

def svg_symbol(bar="#F8FAFC", steel="#94A3B8", cobalt="#2F5BFF"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall symbol (Prompt Gate)">
<circle cx="132" cy="256" r="14" fill="{steel}"/>
<circle cx="188" cy="256" r="20" fill="{steel}"/>
<rect x="240" y="136" width="32" height="240" rx="8" fill="{bar}"/>
<circle cx="340" cy="256" r="26" fill="{cobalt}"/>
</svg>'''

def svg_lockup(theme: str):
    bar, text = ("#F8FAFC", "#F8FAFC") if theme == "dark" else ("#081221", "#081221")
    sym = svg_symbol(bar, "#94A3B8", "#2F5BFF")
    inner = sym[sym.index(">") + 1:sym.rindex("</svg>")]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 180" role="img" aria-label="AI Prompt Firewall">
<g transform="translate(8,8) scale(0.3203125)">{inner}</g>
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
    icon = finish(icon_px, lambda d, s: draw_gate(d, s, ICE + (255,), STEEL + (255,), COBALT + (255,)))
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
    (SVG / "aipf-icon-mono-white.svg").write_text(svg_icon("#FFFFFF", "#FFFFFF", "#FFFFFF", "#000000", "gw2"), encoding="utf-8")
    (SVG / "aipf-icon-mono-black.svg").write_text(svg_icon("#000000", "#000000", "#000000", "#FFFFFF", "gb2"), encoding="utf-8")
    print("svg done")
    for sz in (512, 256, 128, 48, 32, 16):
        finish(sz, lambda d, s: draw_gate(d, s, ICE + (255,), STEEL + (255,), COBALT + (255,))).save(PNG / f"icon-{sz}.png")
        finish(sz, lambda d, s: draw_gate(d, s, ICE + (255,), STEEL + (255,), COBALT + (255,))).save(PNG / f"extension-icon{sz}.png")
    finish(512, lambda d, s: draw_gate(d, s, WHITE + (255,), WHITE + (255,), WHITE + (255,)), tile_fill=BLACK + (255,)).save(PNG / "icon-mono-white-512.png")
    finish(512, lambda d, s: draw_gate(d, s, BLACK + (255,), BLACK + (255,), BLACK + (255,)), tile_fill=WHITE + (255,)).save(PNG / "icon-mono-black-512.png")
    render_lockup(2400, 640, "dark").save(PNG / "logo-dark-2400.png")
    render_lockup(2400, 640, "light").save(PNG / "logo-light-2400.png")
    render_lockup(1200, 320, "dark").save(PNG / "logo-dark-1200.png")
    render_lockup(1200, 320, "light").save(PNG / "logo-light-1200.png")
    print("png done")
    probe = finish(512, lambda d, s: draw_gate(d, s, ICE + (255,), STEEL + (255,), COBALT + (255,)))
    px = probe.load()
    assert px[256, 256][0] > 220, "gate bar should be ice-white"
    assert px[340, 256][2] > 200 and px[340, 256][0] < 120, "packet should read cobalt"
    print("sanity probes passed")

if __name__ == "__main__":
    main()
