#!/usr/bin/env python3
"""Large tile v2: centred symmetrical lockup (matches small tile v4)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
ICON = HERE.parent / "brand" / "cloakvy" / "png" / "icon-512.png"
MIDNIGHT = (8, 18, 33)
COBALT = (47, 91, 255)
ICE = (248, 250, 252)
STEEL = (148, 163, 184)
BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
REG = r"C:\Windows\Fonts\segoeui.ttf"

def font(sz, bold=True):
    return ImageFont.truetype(BOLD if bold else REG, sz)

def center(d, W, y, text, f, fill):
    w = d.textlength(text, font=f)
    d.text(((W - w) / 2, y), text, font=f, fill=fill)

def main():
    W, H = 1400, 560
    img = Image.new("RGB", (W, H), MIDNIGHT)
    d = ImageDraw.Draw(img)
    s = 230
    ix, iy = (W - s) // 2, 44
    icon = Image.open(ICON).convert("RGBA").resize((s, s), Image.LANCZOS)
    img.paste(icon, (ix, iy), icon)
    center(d, W, 296, "Cloakvy", font(78, True), ICE)
    d.rectangle([W // 2 - 34, 388, W // 2 + 34, 394], fill=COBALT)
    center(d, W, 410, "CLOAK YOUR PROMPTS  ·  AI PROMPT FIREWALL", font(26, True), STEEL)
    center(d, W, 458, "100% local  ·  No accounts  ·  No tracking", font(26, False), STEEL)
    img.save(HERE / "tile-large-1400x560.png")
    print(f"large tile centred: icon {s}px at ({ix},{iy})")

if __name__ == "__main__":
    main()
