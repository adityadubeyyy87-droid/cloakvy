#!/usr/bin/env python3
"""Polish pass: hero screenshot 1 + small tile — minimal, clean, award-level."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
ICON = HERE.parent / "brand" / "cloakvy" / "png" / "icon-512.png"
MIDNIGHT = (8, 18, 33)
COBALT = (47, 91, 255)
ICE = (248, 250, 252)
STEEL = (148, 163, 184)
DARK2 = (15, 35, 64)
BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
REG = r"C:\Windows\Fonts\segoeui.ttf"

def font(sz, bold=True):
    return ImageFont.truetype(BOLD if bold else REG, sz)

def centered(d, y, text, f, fill):
    w = d.textlength(text, font=f)
    d.text(((d.draw_img.width - w) if hasattr(d, 'draw_img') else 0, y), text, font=f, fill=fill)
    return w

def center_text(draw, img_w, y, text, f, fill):
    w = draw.textlength(text, font=f)
    draw.text(((img_w - w) // 2, y), text, font=f, fill=fill)

def paste_icon(canvas, x, y, size):
    icon = Image.open(ICON).convert("RGBA").resize((size, size), Image.LANCZOS)
    canvas.paste(icon, (x, y), icon)

def hero():
    W, H = 1280, 800
    img = Image.new("RGB", (W, H), MIDNIGHT)
    d = ImageDraw.Draw(img)
    # subtle dot grid (faint, premium texture — not decorative clutter)
    for gx in range(60, W, 64):
        for gy in range(60, H, 64):
            d.ellipse([gx, gy, gx + 2, gy + 2], fill=(26, 46, 78))
    # centred composition
    s = 168
    paste_icon(img, (W - s) // 2, 92, s)
    center_text(d, W, 308, "Your prompts stay private.", font(66, True), ICE)
    center_text(d, W, 398, "Cloakvy masks sensitive data before it reaches AI chat.", font(32, False), STEEL)
    center_text(d, W, 442, "100% local. No accounts. No tracking.", font(28, True), COBALT)
    # platform row — pills, even rhythm
    platforms = ["ChatGPT", "Claude", "Gemini", "Copilot", "Perplexity"]
    # measure total
    fs = font(22, True)
    gaps = 18
    widths = [d.textlength(p, font=fs) + 48 for p in platforms]
    total = sum(widths) + gaps * (len(platforms) - 1)
    x = (W - total) // 2
    for p, w in zip(platforms, widths):
        d.rounded_rectangle([x, 540, x + w, 600], radius=30, outline=(51, 71, 110), width=2)
        d.text((x + 24, 558), p, font=fs, fill=(203, 213, 225))
        x += w + gaps
    center_text(d, W, 688, "Manifest V3  ·  Minimal permissions  ·  Fail-closed sends", font(22, False), (148, 163, 184))
    img.save(HERE / "screenshot-1-hero-1280x800.png")
    print("rewrote screenshot-1-hero")

def small():
    W, H = 440, 280
    img = Image.new("RGB", (W, H), MIDNIGHT)
    d = ImageDraw.Draw(img)
    paste_icon(img, 40, 60, 160)
    d.text((232, 88), "Cloakvy", font=font(52, True), fill=ICE)
    d.rectangle([234, 152, 302, 158], fill=COBALT)
    d.text((234, 172), "AI Prompt Firewall", font=font(22, True), fill=STEEL)
    d.text((234, 202), "Private by design", font=font(20, False), fill=STEEL)
    img.save(HERE / "tile-small-440x280.png")
    print("rewrote tile-small")

if __name__ == "__main__":
    hero()
    small()
