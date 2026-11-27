#!/usr/bin/env python3
"""Generate extension icons (16/32/48/128 PNG) with stdlib only.

Shield + check mark, dark-blue tile, rounded corners, transparent outside.
Run:  python icons/generate_icons.py
"""
import math
import struct
import zlib
from pathlib import Path

HERE = Path(__file__).parent

def chunk(tag: bytes, data: bytes) -> bytes:
    c = struct.pack(">I", len(data)) + tag + data
    c += struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    return c

def write_png(path: Path, size: int):
    # palette
    BG = (17, 45, 92)        # deep navy
    SHIELD = (255, 255, 255) # white
    CHECK = (34, 197, 94)    # green
    pixels = bytearray()
    r_corner = size * 0.22
    cx = cy = size / 2
    for y in range(size):
        pixels.append(0)  # filter type None
        for x in range(size):
            # rounded corner mask
            fx, fy = x + 0.5, y + 0.5
            # distance to corner centers
            corner = None
            if fx < r_corner and fy < r_corner:
                corner = (r_corner, r_corner)
            elif fx > size - r_corner and fy < r_corner:
                corner = (size - r_corner, r_corner)
            elif fx < r_corner and fy > size - r_corner:
                corner = (r_corner, size - r_corner)
            elif fx > size - r_corner and fy > size - r_corner:
                corner = (size - r_corner, size - r_corner)
            if corner and math.hypot(fx - corner[0], fy - corner[1]) > r_corner:
                pixels += b"\x00\x00\x00\x00"
                continue
            bg = BG
            # shield membership (normalized 0..1)
            nx, ny = fx / size, fy / size
            in_shield = False
            if 0.24 <= nx <= 0.76 and 0.16 <= ny <= 0.52:
                in_shield = True
            elif 0.24 <= nx <= 0.76 and 0.52 < ny <= 0.84:
                # taper to bottom point (0.5, 0.86)
                t = (ny - 0.52) / (0.86 - 0.52)
                half = 0.26 * (1 - t)
                if abs(nx - 0.5) <= half:
                    in_shield = True
            color = SHIELD if in_shield else bg
            # check mark: two segments, thick band
            # segment1: (0.36,0.52)->(0.47,0.62), segment2: (0.47,0.62)->(0.65,0.38)
            def dist_to_seg(px, py, x1, y1, x2, y2):
                vx, vy = x2 - x1, y2 - y1
                wx, wy = px - x1, py - y1
                c1 = wx * vx + wy * vy
                c2 = vx * vx + vy * vy
                t2 = 0 if c2 == 0 else max(0, min(1, c1 / c2))
                dx, dy = wx - t2 * vx, wy - t2 * vy
                return math.hypot(dx, dy)
            thick = 0.045 if size >= 48 else 0.06
            if in_shield:
                d1 = dist_to_seg(nx, ny, 0.36, 0.52, 0.47, 0.62)
                d2 = dist_to_seg(nx, ny, 0.47, 0.62, 0.65, 0.38)
                if min(d1, d2) <= thick:
                    color = CHECK
            pixels += struct.pack("BBB", *color)
    raw = bytes(pixels)
    ihdr = chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
    idat = chunk(b"IDAT", zlib.compress(raw, 9))
    iend = chunk(b"IEND", b"")
    png = b"\x89PNG\r\n\x1a\n" + ihdr + idat + iend
    path.write_bytes(png)
    print(f"wrote {path} ({len(png)} bytes)")

for size in (16, 32, 48, 128):
    write_png(HERE / f"icon{size}.png", size)
