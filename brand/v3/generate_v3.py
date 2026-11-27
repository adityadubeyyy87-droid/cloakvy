#!/usr/bin/env python3
"""AI Prompt Firewall — V3 brand: "Eye Gate".

Concept: a geometric eye (AI intelligence + the watcher that sees your prompt
before the model does) whose pupil is a firewall slit — a cobalt membrane bar
with a single packet dot. "The eye that sees your prompt so AI doesn't."

Run: python brand/v3/generate_v3.py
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

# Eye geometry (512-space): corners (96,256)-(416,256), vertical extent 172..340
EYE = (96, 172, 416, 340)  # bbox for arc drawing

def draw_eye_gate(dr: ImageDraw.ImageDraw, s: float, eye, bar, dot):
    x0, y0, x1, y1 = [S(v, s) for v in EYE]
    w = int(S(44, s))
    # Almond outline: top + bottom elliptical arcs meeting at sharp corners.
    dr.arc([x0, y0, x1, y1], start=180, end=360, fill=eye, width=w)  # top
    dr.arc([x0, y0, x1, y1], start=0, end=180, fill=eye, width=w)    # bottom
    # Pupil = firewall slit (vertical membrane)
    dr.rounded_rectangle([S(242, s), S(192, s), S(270, s), S(320, s)], radius=int(S(8, s)), fill=bar)
    # Packet dot at the inspection point
    dr.ellipse([S(236, s), S(236, s), S(276, s), S(276, s)], fill=dot)

def finish(size_px, draw_fn, tile_fill=MIDNIGHT + (255,)):
    big = SS * 512
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    if tile_fill:
        dr.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.203), fill=tile_fill)
    draw_fn(dr, big / 512.0)
    return img.resize((size_px, size_px), Image.LANCZOS)

def svg_icon(eye="#F8FAFC", bar="#2F5BFF", dot="#FFFFFF", tile="#081221", gid="g3"):
    eye_path = "M96 256 Q256 140 416 256 Q256 372 96 256 Z"
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall app icon (Eye Gate)">
<defs><clipPath id="{gid}"><rect width="512" height="512" rx="104"/></clipPath></defs>
<g clip-path="url(#{gid})"><rect width="512" height="512" fill="{tile}"/></g>
<path d="{eye_path}" fill="none" stroke="{eye}" stroke-width="44" stroke-linejoin="miter"/>
<rect x="242" y="192" width="28" height="128" rx="8" fill="{bar}"/>
<circle cx="256" cy="256" r="20" fill="{dot}"/>
</svg>'''

def svg_symbol(eye="#F8FAFC", bar="#2F5BFF", dot="#FFFFFF"):
    eye_path = "M96 256 Q256 140 416 256 Q256 372 96 256 Z"
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="AI Prompt Firewall symbol (Eye Gate)">
<path d="{eye_path}" fill="none" stroke="{eye}" stroke-width="44" stroke-linejoin="miter"/>
<rect x="242" y="192" width="28" height="128" rx="8" fill="{bar}"/>
<circle cx="256" cy="256" r="20" fill="{dot}"/>
</svg>'''

def svg_lockup(theme: str):
    eye, text = ("#F8FAFC", "#F8FAFC") if theme == "dark" else ("#081221", "#081221")
    sym = svg_symbol(eye, "#2F5BFF", "#FFFFFF")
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
    icon = finish(icon_px, lambda d, s: draw_eye_gate(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,)))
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
    # mono: slit becomes negative space, dot stays in ink
    (SVG / "aipf-icon-mono-white.svg").write_text(svg_icon("#FFFFFF", "#000000", "#FFFFFF", "#000000", "gw3"), encoding="utf-8")
    (SVG / "aipf-icon-mono-black.svg").write_text(svg_icon("#000000", "#FFFFFF", "#000000", "#FFFFFF", "gb3"), encoding="utf-8")
    print("svg done")
    for sz in (512, 256, 128, 48, 32, 16):
        finish(sz, lambda d, s: draw_eye_gate(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,))).save(PNG / f"icon-{sz}.png")
        finish(sz, lambda d, s: draw_eye_gate(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,))).save(PNG / f"extension-icon{sz}.png")
    finish(512, lambda d, s: draw_eye_gate(d, s, WHITE + (255,), BLACK + (255,), WHITE + (255,)), tile_fill=BLACK + (255,)).save(PNG / "icon-mono-white-512.png")
    finish(512, lambda d, s: draw_eye_gate(d, s, BLACK + (255,), WHITE + (255,), BLACK + (255,)), tile_fill=WHITE + (255,)).save(PNG / "icon-mono-black-512.png")
    render_lockup(2400, 640, "dark").save(PNG / "logo-dark-2400.png")
    render_lockup(2400, 640, "light").save(PNG / "logo-light-2400.png")
    render_lockup(1200, 320, "dark").save(PNG / "logo-dark-1200.png")
    render_lockup(1200, 320, "light").save(PNG / "logo-light-1200.png")
    print("png done")
    probe = finish(512, lambda d, s: draw_eye_gate(d, s, ICE + (255,), COBALT + (255,), WHITE + (255,)))
    px = probe.load()
    assert px[256, 256][0] > 220, "packet dot should be near-white"
    assert px[256, 204][2] > 200 and px[256, 204][0] < 120, "pupil slit should read cobalt"
    print("sanity probes passed")

if __name__ == "__main__":
    main()
