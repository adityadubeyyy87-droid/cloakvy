#!/usr/bin/env python3
"""Generate Cloakvy store kit (logo, tiles, 6 screenshots) with Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
ICON = Path(__file__).parent.parent / "brand" / "cloakvy" / "png" / "icon-512.png"

MIDNIGHT = (8, 18, 33)
COBALT = (47, 91, 255)
ICE = (248, 250, 252)
STEEL = (148, 163, 184)
LIGHT = (248, 250, 252)
DARK2 = (15, 35, 64)

BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
REG = r"C:\Windows\Fonts\segoeui.ttf"

def font(sz, bold=True):
    return ImageFont.truetype(BOLD if bold else REG, sz)

def paste_icon(canvas, box):  # box=(x,y,size)
    x, y, s = box
    icon = Image.open(ICON).convert("RGBA").resize((s, s), Image.LANCZOS)
    canvas.paste(icon, (x, y), icon)
    return icon

def rounded(draw, box, r, fill):
    draw.rounded_rectangle(box, radius=r, fill=fill)

def chrome_window(img, title="chatgpt.com"):
    d = ImageDraw.Draw(img)
    rounded(d, (0, 0, 1279, 799), 18, (255, 255, 255))
    d.rectangle([0, 0, 1279, 90], fill=(241, 245, 249))
    for i, c in enumerate([(248, 113, 113), (251, 191, 36), (52, 211, 153)]):
        d.ellipse([28 + i * 34, 30, 52 + i * 34, 54], fill=c)
    d.rounded_rectangle([220, 22, 1120, 68], radius=22, fill=(255, 255, 255), outline=(226, 232, 240), width=2)
    d.text((244, 34), title, font=font(20, False), fill=(71, 85, 105))
    return d

def chat_demo(img, masked=True):
    d = ImageDraw.Draw(img)
    # user bubble
    rounded(d, (120, 220, 860, 360), 18, (239, 246, 255))
    txt_m = "My email is [EMAIL_1] and my phone is [PHONE_1]. Draft a reply."
    txt_o = "My email is john.doe@example.com, phone 98765 43210. Draft a reply."
    d.text((150, 252), txt_m if masked else txt_o, font=font(28, False), fill=MIDNIGHT)
    d.text((150, 300), "Cloakvy masked 2 items before sending" if masked else "Original prompt — typed by you", font=font(20, False), fill=(100, 116, 139))
    # assistant bubble
    rounded(d, (120, 400, 900, 540), 18, (248, 250, 252))
    d.text((150, 430), "Sure — I'll write to john.doe@example.com and call 98765 43210.",
           font=font(27, False), fill=MIDNIGHT)
    d.text((150, 480), "Restored locally on your screen only.", font=font(20, False), fill=(100, 116, 139))
    return d

def toast(img, text="Masked 2 items — (Email, Phone)", y=690):
    d = ImageDraw.Draw(img)
    w = 620
    x = (1280 - w) // 2
    rounded(d, (x, y, x + w, y + 58), 14, (11, 45, 32))
    d.text((x + 26, y + 16), text, font=font(22, True), fill=(220, 252, 231))
    return d

def save(img, name):
    path = HERE / name
    img.save(path)
    print(f"wrote store/{name} {img.size}")

def main():
    # ---- Logo 300x300 ----
    logo = Image.new("RGBA", (300, 300), (0, 0, 0, 0))
    icon = Image.open(ICON).convert("RGBA").resize((300, 300), Image.LANCZOS)
    logo.paste(icon, (0, 0), icon)
    save(logo, "logo-300.png")
    logo.resize((128, 128), Image.LANCZOS).save(HERE / "logo-128.png")
    print("wrote store/logo-128.png")

    # ---- Small tile 440x280 ----
    t = Image.new("RGB", (440, 280), MIDNIGHT)
    d = ImageDraw.Draw(t)
    paste_icon(t, (36, 50, 180))
    d.text((244, 82), "Cloakvy", font=font(52, True), fill=ICE)
    d.text((246, 144), "AI Prompt Firewall", font=font(24, True), fill=STEEL)
    d.text((246, 184), "100% local · No tracking", font=font(20, False), fill=STEEL)
    save(t, "tile-small-440x280.png")

    # ---- Large tile 1400x560 ----
    t = Image.new("RGB", (1400, 560), MIDNIGHT)
    d = ImageDraw.Draw(t)
    paste_icon(t, (90, 120, 320))
    d.text((480, 150), "Cloakvy", font=font(84, True), fill=ICE)
    d.text((482, 246), "Your prompts stay private.", font=font(52, False), fill=STEEL)
    d.text((482, 320), "Masks sensitive data before it reaches AI chat — local only.", font=font(30, False), fill=(203, 213, 225))
    d.text((482, 386), "ChatGPT  ·  Claude  ·  Gemini  ·  Copilot  ·  Perplexity", font=font(26, True), fill=COBALT)
    save(t, "tile-large-1400x560.png")

    # ---- Screenshot 1: Hero ----
    img = Image.new("RGB", (1280, 800), MIDNIGHT)
    d = ImageDraw.Draw(img)
    paste_icon(img, (80, 190, 320))
    d.text((480, 210), "Your prompts stay private.", font=font(64, True), fill=ICE)
    d.text((482, 300), "Cloakvy masks sensitive data before it reaches AI —", font=font(34, False), fill=STEEL)
    d.text((482, 350), "so your emails, cards and keys never leave your device.", font=font(34, False), fill=STEEL)
    rounded(d, (482, 430, 820, 500), 18, COBALT)
    d.text((516, 452), "Protection ON", font=font(28, True), fill=(255, 255, 255))
    d.text((80, 700), "Local-first  ·  No accounts  ·  No analytics  ·  Manifest V3", font=font(24, False), fill=(148, 163, 184))
    save(img, "screenshot-1-hero-1280x800.png")

    # ---- Screenshot 2: Popup dashboard ----
    img = Image.new("RGB", (1280, 800), LIGHT)
    d = chrome_window(img, "chatgpt.com")
    # popup card
    rounded(d, (700, 150, 1240, 740), 18, MIDNIGHT)
    d.text((740, 180), "Cloakvy", font=font(38, True), fill=ICE)
    d.text((740, 228), "Protection active", font=font(24, True), fill=(52, 211, 153))
    for i, (k, v) in enumerate([("Detected", "24"), ("Protected", "9"), ("Restored", "41"), ("Checked", "56")]):
        y = 290 + i * 64
        rounded(d, (740, y, 1200, y + 50), 12, DARK2)
        d.text((762, y + 12), k, font=font(24, False), fill=STEEL)
        d.text((1120, y + 10), v, font=font(28, True), fill=ICE)
    d.text((740, 580), "Modes: Standard  ·  5 platforms", font=font(22, False), fill=(203, 213, 225))
    d.text((740, 620), "Private by default — no prompt text stored.", font=font(20, False), fill=STEEL)
    chat_demo(img, masked=True)
    toast(img, "Masked 2 items — (Email, Phone)", y=700)
    save(img, "screenshot-2-popup-1280x800.png")

    # ---- Screenshot 3: Mask before / after ----
    img = Image.new("RGB", (1280, 800), LIGHT)
    d = ImageDraw.Draw(img)
    d = chrome_window(img, "claude.ai")
    d.text((80, 130), "Before → After", font=font(30, True), fill=MIDNIGHT)
    rounded(d, (80, 190, 1200, 320), 16, (254, 242, 242))
    d.text((110, 220), "Original:  api_key = sk-1234567890abcdef1234567890abcdef", font=font(26, False), fill=(127, 29, 29))
    d.text((110, 264), "⚠ This should never reach the AI.", font=font(22, False), fill=(153, 27, 27))
    rounded(d, (80, 360, 1200, 490), 16, (239, 246, 255))
    d.text((110, 390), "Masked:     api_key = [API_KEY_1]", font=font(28, True), fill=MIDNIGHT)
    d.text((110, 434), "✓ AI receives only the placeholder.", font=font(22, False), fill=(22, 101, 52))
    chat_demo(img, masked=True)
    save(img, "screenshot-3-masking-1280x800.png")

    # ---- Screenshot 4: Settings / modes ----
    img = Image.new("RGB", (1280, 800), LIGHT)
    d = chrome_window(img, "settings")
    d.text((80, 130), "Settings — you control detection", font=font(32, True), fill=MIDNIGHT)
    for i, (label, on) in enumerate([("Emails", True), ("Phone numbers", True), ("Cards (Luhn)", True), ("Aadhaar (Verhoeff)", True),
                                     ("PAN", False), ("API keys / tokens", True), ("Passwords", True), ("Strict mode scan", False)]):
        y = 200 + i * 68
        rounded(d, (80, y, 1200, y + 54), 12, (255, 255, 255), )
        d.rectangle([80, y, 1200, y + 54], fill=(255, 255, 255))
        d.text((110, y + 12), label, font=font(26, False), fill=MIDNIGHT)
        d.ellipse([1100, y + 14, 1146, y + 40], fill=COBALT if on else (203, 213, 225))
    d.text((80, 760), "Standard / Strict / Custom modes · Custom regex rules · Site exclusions", font=font(22, False), fill=(100, 116, 139))
    save(img, "screenshot-4-settings-1280x800.png")

    # ---- Screenshot 5: Activity (metadata only) ----
    img = Image.new("RGB", (1280, 800), LIGHT)
    d = chrome_window(img, "perplexity.ai")
    d.text((80, 130), "Activity — counts only, never prompt text", font=font(32, True), fill=MIDNIGHT)
    for i, line in enumerate(["chatgpt — masked (2 items) · 10:24 AM",
                              "claude — masked (1 item) · 09:41 AM",
                              "gemini — checked (0 items) · 09:12 AM"]):
        y = 220 + i * 90
        rounded(d, (80, y, 1200, y + 70), 14, (255, 255, 255))
        d.text((110, y + 20), line, font=font(26, False), fill=MIDNIGHT)
    rounded(d, (80, 530, 1200, 630), 14, (239, 246, 255))
    d.text((110, 556), "No prompt text. No detected values. No browsing history.", font=font(26, True), fill=MIDNIGHT)
    d.text((110, 590), "Stored locally for 50 events, then rotated.", font=font(22, False), fill=(100, 116, 139))
    save(img, "screenshot-5-activity-1280x800.png")

    # ---- Screenshot 6: Platforms / restore ----
    img = Image.new("RGB", (1280, 800), MIDNIGHT)
    d = ImageDraw.Draw(img)
    d.text((80, 110), "Works where you chat", font=font(52, True), fill=ICE)
    platforms = ["ChatGPT", "Claude", "Gemini", "Microsoft Copilot", "Perplexity"]
    for i, p in enumerate(platforms):
        x = 80 + (i % 3) * 380
        y = 220 + (i // 3) * 140
        rounded(d, (x, y, x + 340, y + 110), 16, DARK2)
        d.ellipse([x + 24, y + 32, x + 66, y + 74], fill=COBALT)
        d.text((x + 84, y + 36), p, font=font(28, True), fill=ICE)
    d.text((80, 560), "Enter-to-send  ·  Send button  ·  Streaming  ·  Restoration", font=font(28, False), fill=STEEL)
    d.text((80, 620), "If a site changes its layout, Cloakvy fails closed — never sends unprotected text.", font=font(26, False), fill=STEEL)
    save(img, "screenshot-6-platforms-1280x800.png")
    print("store kit done")

if __name__ == "__main__":
    main()
