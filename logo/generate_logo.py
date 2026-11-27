#!/usr/bin/env python3
"""Generate Cloakvy logo assets with stdlib only.

Primary concept: "Cloak + V" — a white privacy shield with a bold navy "V"
(cloak opening / the "V" in Cloakvy) and a teal eye-dot. Works as an app icon,
favicon, and wordmark lockup.

Outputs:
  logo/cloakvy-icon.svg      — mark only (vector, for design/web use)
  logo/cloakvy-logo.svg      — mark + wordmark lockup
  logo/cloakvy-icon-512.png  — raster icon 512x512
  logo/cloakvy-icon-128.png  — raster icon 128x128
  logo/cloakvy-preview.html  — 3 concepts + brand guide (open in browser)
"""
import math
import struct
import zlib
from pathlib import Path

HERE = Path(__file__).parent

NAVY_TOP = (11, 29, 58)      # #0B1D3A
NAVY_BOTTOM = (20, 58, 107)  # #143A6B
WHITE = (255, 255, 255)
TEAL = (20, 184, 166)        # #14B8A6

def chunk(tag: bytes, data: bytes) -> bytes:
    c = struct.pack(">I", len(data)) + tag + data
    return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

# ---------- geometry (normalized 0..1) ----------
def in_shield(nx: float, ny: float) -> bool:
    # flat-top shield: top y .152, sides to .488, taper to point (.5,.848)
    if not (0.238 <= nx <= 0.762 and 0.152 <= ny <= 0.488):
        # taper region
        if 0.488 < ny <= 0.848:
            t = (ny - 0.488) / (0.848 - 0.488)
            half = 0.262 * (1 - t)
            return abs(nx - 0.5) <= half
        return False
    return True

def dist_to_seg(px, py, x1, y1, x2, y2):
    vx, vy = x2 - x1, y2 - y1
    wx, wy = px - x1, py - y1
    c1 = wx * vx + wy * vy
    c2 = vx * vx + vy * vy
    t = 0 if c2 == 0 else max(0, min(1, c1 / c2))
    dx, dy = wx - t * vx, wy - t * vy
    return math.hypot(dx, dy)

def write_png(path: Path, size: int):
    raw = bytearray()
    r_corner = size * 0.18
    for y in range(size):
        raw.append(0)
        for x in range(size):
            fx, fy = x + 0.5, y + 0.5
            # rounded-corner mask -> transparent outside
            corners = []
            if fx < r_corner and fy < r_corner:
                corners.append((r_corner, r_corner))
            if fx > size - r_corner and fy < r_corner:
                corners.append((size - r_corner, r_corner))
            if fx < r_corner and fy > size - r_corner:
                corners.append((r_corner, size - r_corner))
            if fx > size - r_corner and fy > size - r_corner:
                corners.append((size - r_corner, size - r_corner))
            if any(math.hypot(fx - cx, fy - cy) > r_corner for cx, cy in corners):
                raw += b"\x00\x00\x00\x00"
                continue
            nx, ny = fx / size, fy / size
            # vertical gradient navy
            t = ny
            bg = tuple(int(NAVY_TOP[i] + (NAVY_BOTTOM[i] - NAVY_TOP[i]) * t) for i in range(3))
            color = bg
            if in_shield(nx, ny):
                color = WHITE
                # V cloak mark (thick polyline)
                d1 = dist_to_seg(nx, ny, 0.332, 0.332, 0.5, 0.598)
                d2 = dist_to_seg(nx, ny, 0.5, 0.598, 0.668, 0.332)
                if min(d1, d2) <= 0.035:
                    color = NAVY_TOP
                # teal eye-dot above V point (between arms)
                if math.hypot(nx - 0.5, ny - 0.422) <= 0.039:
                    color = TEAL
            raw += struct.pack("BBB", *color)
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
           + chunk(b"IEND", b""))
    path.write_bytes(png)
    print(f"wrote {path} ({len(png)} bytes)")

# ---------- SVG ----------
def svg_icon(bg_id: str = "grad") -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Cloakvy logo">
  <defs>
    <linearGradient id="{bg_id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0B1D3A"/>
      <stop offset="1" stop-color="#143A6B"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="92" fill="url(#{bg_id})"/>
  <path d="M122 78 H390 V250 L256 434 L122 250 Z" fill="#FFFFFF"/>
  <path d="M170 170 L256 306 L342 170" fill="none" stroke="#0B1D3A" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="256" cy="216" r="20" fill="#14B8A6"/>
</svg>'''

def svg_lockup() -> str:
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 220" role="img" aria-label="Cloakvy">
  <defs>
    <linearGradient id="gradL" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0B1D3A"/>
      <stop offset="1" stop-color="#143A6B"/>
    </linearGradient>
  </defs>
  <g transform="translate(0,0) scale(0.4296875)">
    <rect width="512" height="512" rx="92" fill="url(#gradL)"/>
    <path d="M122 78 H390 V250 L256 434 L122 250 Z" fill="#FFFFFF"/>
    <path d="M170 170 L256 306 L342 170" fill="none" stroke="#0B1D3A" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="256" cy="216" r="20" fill="#14B8A6"/>
  </g>
  <text x="252" y="118" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="88" font-weight="800" fill="#0B1D3A">Cloakvy</text>
  <text x="254" y="156" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="24" fill="#64748b">Private by design</text>
</svg>'''

# Concept 2: C + eye (for preview only)
def svg_concept_c() -> str:
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="92" fill="#0B1D3A"/><path d="M376 226 a102 102 0 1 0 0 60" fill="none" stroke="#fff" stroke-width="52" stroke-linecap="round"/><circle cx="286" cy="256" r="26" fill="#14B8A6"/></svg>'''

# Concept 3: hood wave (for preview only)
def svg_concept_hood() -> str:
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B1D3A"/><stop offset="1" stop-color="#0E7490"/></linearGradient></defs><rect width="512" height="512" rx="92" fill="url(#g3)"/><path d="M256 110 C170 140 132 200 148 270 L256 402 L364 270 C380 200 342 140 256 110 Z" fill="#fff"/><path d="M188 230 Q256 270 324 230" fill="none" stroke="#0B1D3A" stroke-width="34" stroke-linecap="round"/><circle cx="256" cy="276" r="22" fill="#14B8A6"/></svg>'''

def main():
    (HERE / "cloakvy-icon.svg").write_text(svg_icon(), encoding="utf-8")
    (HERE / "cloakvy-logo.svg").write_text(svg_lockup(), encoding="utf-8")
    print("wrote SVG files")
    write_png(HERE / "cloakvy-icon-512.png", 512)
    write_png(HERE / "cloakvy-icon-128.png", 128)

    preview = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>Cloakvy — Logo Concepts</title>
<style>
body{{font-family:system-ui,sans-serif;margin:0;background:#f8fafc;color:#0f172a}}
.wrap{{max-width:900px;margin:0 auto;padding:28px 18px}}
.card{{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;margin:16px 0;display:flex;gap:20px;align-items:center;flex-wrap:wrap}}
.card svg{{width:160px;height:160px}}
.card.dark{{background:#0b1d3a;color:#fff;border-color:#0b1d3a}}
.sw{{width:110px;height:56px;border-radius:10px;border:1px solid #e2e8f0}}
code{{background:#f1f5f9;padding:2px 6px;border-radius:6px}}
.muted{{color:#64748b}}
</style></head><body><div class="wrap">
<h1>Cloakvy — Logo Concepts</h1>
<p class="muted">Primary (recommended): shield + cloak <b>V</b> + teal eye-dot. Navy <code>#0B1D3A</code> · Teal <code>#14B8A6</code></p>

<div class="card"><div>{svg_icon()}</div><div><h2>1 · Primary: Cloak-V Shield ★</h2>
<p>White shield = privacy. Bold <b>V</b> = the cloak opening AND the "V" in Cloakvy. Teal dot = hidden eye / private signal. Reads at 16px favicon size.</p><p class="muted">Use for: app icon, plugin icon, favicon, social avatar.</p></div></div>

<div class="card dark"><div>{svg_icon()}</div><div><h2>1b · On dark</h2><p>Same mark — check legibility; looks premium on dark UI.</p></div></div>

<div class="card"><div>{svg_concept_c()}</div><div><h2>2 · C + Eye</h2><p>Bold "C" for Cloakvy with a teal eye-dot in the gap. More corporate, less "cloak".</p></div></div>

<div class="card"><div>{svg_concept_hood()}</div><div><h2>3 · Hood wave</h2><p>A hooded cloak shape with a peeking-eye smile line. Warmest, most human.</p></div></div>

<div class="card"><div>{svg_lockup()}</div><div><h2>Wordmark lockup</h2><p class="muted">Files in this folder: <code>cloakvy-icon.svg</code>, <code>cloakvy-logo.svg</code>, <code>cloakvy-icon-512.png</code>, <code>cloakvy-icon-128.png</code></p></div></div>

<div class="card"><div><div class="sw" style="background:#0B1D3A"></div><p>#0B1D3A Cloak Navy</p></div>
<div><div class="sw" style="background:#14B8A6"></div><p>#14B8A6 Signal Teal</p></div>
<div><div class="sw" style="background:#143A6B"></div><p>#143A6B Deep Blue</p></div></div>

<p class="muted">Rules: never recolor the V, never stretch, keep clear space = height of the teal dot on all sides. Transparent background: use the SVG (rect is the tile) or remove the rect for a transparent mark.</p>
</div></body></html>'''
    (HERE / "cloakvy-preview.html").write_text(preview, encoding="utf-8")
    print("wrote logo/cloakvy-preview.html")

if __name__ == "__main__":
    main()
