#!/usr/bin/env python3
"""Small tile redesign — impressive, large integrated lockup."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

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

def main():
    W, H = 440, 280
    img = Image.new("RGB", (W, H), MIDNIGHT)
    d = ImageDraw.Draw(img)
    # subtle cobalt glow behind icon (right-centred ellipse, blurred)
    glow = Image.new("RGB", (W, H), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([10, 30, 320, 250], fill=(18, 42, 92))
    glow = glow.filter(ImageFilter.GaussianBlur(38))
    img = Image.blend(img, Image.blend(img, glow, 0.55), 0.0)  # keep base, glow blended below
    img = Image.blend(img, glow, 0.18)
    d = ImageDraw.Draw(img)
    # top cobalt hairline accent
    d.rectangle([0, 0, W, 4], fill=COBALT)
    # large integrated icon (not small/isolated)
    s = 176
    ix, iy = 36, (H - s) // 2
    icon = Image.open(ICON).convert("RGBA").resize((s, s), Image.LANCZOS)
    # soft drop shadow
    shadow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sh = Image.new("RGBA", (s + 24, s + 24), (0, 0, 0, 0))
    shd = ImageDraw.Draw(sh)
    shd.rounded_rectangle([12, 16, s + 12, s + 16], radius=36, fill=(0, 0, 0, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(10))
    img.paste(sh, (ix - 12, iy - 8), sh)
    img.paste(icon, (ix, iy), icon)
    d = ImageDraw.Draw(img)
    # text lockup
    tx = ix + s + 26  # 238
    d.text((tx, 66), "Cloakvy", font=font(56, True), fill=ICE)
    d.text((tx + 2, 132), "AI Prompt Firewall", font=font(23, True), fill=STEEL)
    # pill: 100% LOCAL · NO TRACKING
    pill_y = 176
    label = "100% LOCAL · NO TRACKING"
    f = font(15, True)
    tw = d.textlength(label, font=f)
    d.rounded_rectangle([tx, pill_y, tx + tw + 28, pill_y + 38], radius=19, outline=COBALT, width=2)
    d.text((tx + 14, pill_y + 9), label, font=f, fill=COBALT)
    d.text((tx, 224), "Private by design", font=font(17, False), fill=STEEL)
    img.save(HERE / "tile-small-440x280.png")
    print("wrote impressive small tile")

if __name__ == "__main__":
    main()
