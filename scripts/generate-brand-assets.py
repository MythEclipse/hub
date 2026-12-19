#!/usr/bin/env python3
"""Deterministic 16-bit pixelated brand asset generator for Signal Room (hub).

Generates crisp, integer-scaled (Image.NEAREST) pixel-art favicons, app icons,
UI sprites, and localized Open Graph cards strictly using the Signal Room
palette defined in apps/web/src/styles.css.
"""

from __future__ import annotations

import os
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "apps" / "web" / "public"
BRAND = PUBLIC / "brand"
OG = PUBLIC / "og"

# Signal Room palette (dark instrument ground)
PAPER = (11, 14, 12, 255)          # #0b0e0c
PAPER_RAISED = (18, 23, 18, 255)   # #121712
PAPER_DEEP = (7, 9, 8, 255)        # #070908
RULE = (34, 42, 34, 255)           # #222a22
RULE_SOFT = (24, 30, 24, 255)      # #181e18
RULE_BRIGHT = (52, 64, 52, 255)    # #344034
INK = (238, 242, 228, 255)         # #eef2e4
INK_SOFT = (182, 190, 172, 255)    # #b6beac
INK_FAINT = (139, 148, 133, 255)   # #8b9485
PASS = (127, 224, 139, 255)        # #7fe08b
FAIL = (255, 125, 110, 255)        # #ff7d6e
PENDING = (242, 196, 90, 255)      # #f2c45a
ACCENT = (201, 247, 79, 255)       # #c9f74f
ACCENT_DARK = (61, 107, 0, 255)    # #3d6b00
ACCENT_MID = (126, 176, 36, 255)   # #7eb024
CLEAR = (0, 0, 0, 0)

# Signal tags
TAG_YELLOW = (226, 185, 61, 255)   # #e2b93d
TAG_CYAN = (47, 168, 189, 255)     # #2fa8bd
TAG_GREEN = (47, 158, 95, 255)     # #2f9e5f
TAG_MAGENTA = (199, 79, 150, 255)  # #c74f96
TAG_RED = (210, 63, 49, 255)       # #d23f31
TAG_BLUE = (61, 111, 212, 255)     # #3d6fd4

# 5x7 crisp bitmap pixel font (uppercase + digits + punctuation)
FONT_5X7: dict[str, list[str]] = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "11100"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ",": ["00000", "00000", "00000", "00000", "00110", "00100", "01000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def px(img: Image.Image, x: int, y: int, color: tuple[int, int, int, int]) -> None:
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), color)


def rect(
    draw: ImageDraw.ImageDraw,
    x: int,
    y: int,
    w: int,
    h: int,
    fill: tuple[int, int, int, int] | None = None,
    outline: tuple[int, int, int, int] | None = None,
) -> None:
    if w <= 0 or h <= 0:
        return
    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=fill, outline=outline)


def text_width(text: str, scale: int = 1, spacing: int = 1) -> int:
    if not text:
        return 0
    return len(text) * (5 * scale) + (len(text) - 1) * spacing * scale


def draw_text(
    img: Image.Image,
    x: int,
    y: int,
    text: str,
    color: tuple[int, int, int, int],
    scale: int = 1,
    spacing: int = 1,
    shadow: tuple[int, int, int, int] | None = None,
) -> int:
    cursor = x
    for ch in text.upper():
        glyph = FONT_5X7.get(ch, FONT_5X7[" "])
        for gy, row in enumerate(glyph):
            for gx, bit in enumerate(row):
                if bit == "1":
                    for sy in range(scale):
                        for sx in range(scale):
                            if shadow is not None:
                                px(img, cursor + gx * scale + sx + scale, y + gy * scale + sy + scale, shadow)
                            px(img, cursor + gx * scale + sx, y + gy * scale + sy, color)
        cursor += (5 + spacing) * scale
    return cursor - x


def make_logo_16() -> Image.Image:
    """Hand-crafted 16x16 native pixel-grid favicon."""
    img = Image.new("RGBA", (16, 16), PAPER)
    d = ImageDraw.Draw(img)

    # Outer bezel & screen
    rect(d, 0, 0, 16, 16, fill=RULE)
    rect(d, 1, 1, 14, 14, fill=PAPER_RAISED)
    rect(d, 2, 2, 12, 12, fill=PAPER)

    # Subtle corner ticks
    for cx, cy in [(0, 0), (15, 0), (0, 15), (15, 15)]:
        px(img, cx, cy, PAPER)
    for cx, cy in [(1, 1), (14, 1), (1, 14), (14, 14)]:
        px(img, cx, cy, RULE_BRIGHT)

    # Live signal pixel LED (top-right)
    px(img, 12, 3, PASS)
    px(img, 13, 3, PASS)
    px(img, 12, 4, ACCENT_DARK)

    # Crisp pixel "AH" monogram (height 7, y=5..11)
    # A (x=3..6)
    a_pixels = [
        (4, 5), (5, 5),
        (3, 6), (6, 6),
        (3, 7), (6, 7),
        (3, 8), (4, 8), (5, 8), (6, 8),
        (3, 9), (6, 9),
        (3, 10), (6, 10),
        (3, 11), (6, 11),
    ]
    # H (x=8..12)
    h_pixels = [
        (8, 5), (11, 5),
        (8, 6), (11, 6),
        (8, 7), (11, 7),
        (8, 8), (9, 8), (10, 8), (11, 8),
        (8, 9), (11, 9),
        (8, 10), (11, 10),
        (8, 11), (11, 11),
    ]
    for x, y in a_pixels + h_pixels:
        px(img, x, y + 1, ACCENT_DARK)
    for x, y in a_pixels + h_pixels:
        px(img, x, y, ACCENT)

    return img


def make_logo_32(padding: int = 0) -> Image.Image:
    """Detailed 32x32 pixel crest for brand logo, 192/512 icons."""
    size = 32
    img = Image.new("RGBA", (size, size), PAPER)
    d = ImageDraw.Draw(img)

    p = padding
    s = size - p * 2

    # Outer frame
    rect(d, p, p, s, s, fill=PAPER_RAISED, outline=RULE_BRIGHT)
    rect(d, p + 1, p + 1, s - 2, s - 2, fill=PAPER, outline=RULE)

    # Corner registration ticks
    tick = 3 if padding == 0 else 2
    for tx, ty in [
        (p, p),
        (p + s - tick, p),
        (p, p + s - tick),
        (p + s - tick, p + s - tick),
    ]:
        rect(d, tx, ty, tick, 1, fill=INK)
        rect(d, tx if tx == p else p + s - 1, ty, 1, tick, fill=INK)

    # Inner CRT scanline texture
    for y in range(p + 3, p + s - 3, 2):
        rect(d, p + 3, y, s - 6, 1, fill=RULE_SOFT)

    # Top telemetry bar
    rect(d, p + 4, p + 4, 6, 1, fill=INK_FAINT)
    # Live LED
    rect(d, p + s - 7, p + 4, 3, 2, fill=PASS)
    px(img, p + s - 6, p + 4, ACCENT)

    # Bold "AH" monogram
    scale = 2 if padding == 0 else 1
    tw = text_width("AH", scale=scale, spacing=1)
    tx = (size - tw) // 2
    ty = p + (s - 7 * scale) // 2 - 1
    draw_text(img, tx, ty, "AH", ACCENT, scale=scale, spacing=1, shadow=ACCENT_DARK)

    # Mini pixel oscilloscope pulse bar at bottom
    wave_y = p + s - 6
    wave_x0 = p + 5
    wave_w = s - 10
    for i in range(wave_w):
        px(img, wave_x0 + i, wave_y, RULE_BRIGHT)
    pulse = [0, 0, -1, -2, 0, 2, 1, 0, -1, 0, 0, 1, 0, 0]
    for i in range(min(wave_w, len(pulse))):
        dy = pulse[i]
        c = ACCENT if abs(dy) >= 1 else PASS
        px(img, wave_x0 + i, wave_y + dy, c)
    if wave_w > len(pulse):
        for i in range(len(pulse), wave_w):
            dy = pulse[i % len(pulse)]
            c = ACCENT if abs(dy) >= 1 else PASS
            px(img, wave_x0 + i, wave_y + dy, c)

    return img


def make_apple_touch_icon() -> Image.Image:
    """180x180 icon from 36x36 logical pixel grid scaled 5x."""
    img = Image.new("RGBA", (36, 36), PAPER)
    d = ImageDraw.Draw(img)

    rect(d, 2, 2, 32, 32, fill=PAPER_RAISED, outline=RULE_BRIGHT)
    rect(d, 3, 3, 30, 30, fill=PAPER, outline=RULE)

    # Corner ticks
    for x, y, dx, dy in [(2, 2, 1, 1), (33, 2, -1, 1), (2, 33, 1, -1), (33, 33, -1, -1)]:
        for i in range(4):
            px(img, x + dx * i, y, INK)
            px(img, x, y + dy * i, INK)

    # Scanlines
    for y in range(5, 31, 2):
        rect(d, 5, y, 26, 1, fill=RULE_SOFT)

    # Header bar + LED
    rect(d, 6, 6, 10, 1, fill=INK_FAINT)
    rect(d, 27, 6, 3, 2, fill=PASS)
    px(img, 28, 6, ACCENT)

    # Monogram
    tw = text_width("AH", scale=2, spacing=1)
    draw_text(img, (36 - tw) // 2, 11, "AH", ACCENT, scale=2, spacing=1, shadow=ACCENT_DARK)

    # Signal pulse at bottom
    wy = 28
    rect(d, 6, wy, 24, 1, fill=RULE_BRIGHT)
    pulse = [0, 0, -1, -2, -1, 0, 2, 1, 0, 0, -1, 0, 0, 1, 0, 0, -1, -2, 0, 2, 0, 0, 0, 0]
    for i, dy in enumerate(pulse):
        px(img, 6 + i, wy + dy, ACCENT if abs(dy) >= 1 else PASS)

    return img.resize((180, 180), Image.Resampling.NEAREST)


def make_favicon_svg() -> str:
    """Crisp 16x16 SVG mirroring make_logo_16()."""
    img = make_logo_16()
    rects: list[str] = []
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = img.getpixel((x, y))
            if a == 0:
                continue
            hex_color = f"#{r:02x}{g:02x}{b:02x}"
            rects.append(f'<rect x="{x}" y="{y}" width="1" height="1" fill="{hex_color}"/>')
    body = "\n  ".join(rects)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" '
        'width="32" height="32" shape-rendering="crispEdges">\n'
        "  <title>AH Signal Room</title>\n"
        f"  {body}\n"
        "</svg>\n"
    )


def make_console_badge() -> Image.Image:
    """40x28 logical pixel-art mini CRT + server rack badge scaled 4x -> 160x112."""
    img = Image.new("RGBA", (40, 28), CLEAR)
    d = ImageDraw.Draw(img)

    # Main CRT monitor housing
    rect(d, 1, 2, 24, 19, fill=RULE_BRIGHT, outline=PAPER_DEEP)
    rect(d, 2, 3, 22, 17, fill=PAPER_RAISED)
    # Screen
    rect(d, 4, 5, 18, 12, fill=PAPER, outline=RULE)
    # Scanlines
    for y in range(6, 17, 2):
        rect(d, 5, y, 16, 1, fill=RULE_SOFT)
    # Center baseline
    for x in range(5, 21, 2):
        px(img, x, 11, RULE_BRIGHT)
    # Phosphor-lime waveform
    wave = [0, 0, -1, -3, -2, 0, 3, 2, 0, -1, -2, 0, 1, 0, -1, 0]
    for i, dy in enumerate(wave):
        px(img, 5 + i, 11 + dy, ACCENT if abs(dy) >= 2 else PASS)
    # Monitor stand
    rect(d, 9, 21, 8, 2, fill=RULE_BRIGHT)
    rect(d, 6, 23, 14, 2, fill=RULE, outline=PAPER_DEEP)
    # Power LED
    px(img, 21, 18, PASS)

    # Side server rack tower (3 blades)
    rect(d, 27, 1, 12, 24, fill=PAPER_RAISED, outline=PAPER_DEEP)
    rect(d, 28, 2, 10, 22, fill=RULE)
    blade_leds = [
        (PASS, ACCENT, TAG_CYAN),
        (PASS, PENDING, TAG_BLUE),
        (PASS, ACCENT, TAG_GREEN),
    ]
    for idx, (l1, l2, l3) in enumerate(blade_leds):
        by = 3 + idx * 7
        rect(d, 29, by, 8, 6, fill=PAPER_RAISED, outline=RULE_BRIGHT)
        px(img, 30, by + 2, l1)
        px(img, 32, by + 2, l2)
        px(img, 34, by + 2, l3)
        rect(d, 30, by + 4, 6, 1, fill=RULE_SOFT)

    return img.resize((160, 112), Image.Resampling.NEAREST)


def make_not_found_crt() -> Image.Image:
    """96x72 logical pixel-art CRT monitor displaying 404 NO SIGNAL, scaled 4x -> 384x288."""
    img = Image.new("RGBA", (96, 72), CLEAR)
    d = ImageDraw.Draw(img)

    # Subtle antenna
    for i in range(8):
        px(img, 36 - i, 8 - i, RULE_BRIGHT)
        px(img, 59 + i, 8 - i, RULE_BRIGHT)
    px(img, 28, 1, FAIL)
    px(img, 67, 1, ACCENT)

    # Monitor outer shell
    rect(d, 8, 9, 80, 50, fill=RULE_BRIGHT, outline=PAPER_DEEP)
    rect(d, 10, 11, 76, 46, fill=PAPER_RAISED)

    # Corner registration ticks
    for tx, ty in [(8, 9), (87, 9), (8, 58), (87, 58)]:
        px(img, tx, ty, PAPER_DEEP)

    # Screen bezel
    rect(d, 14, 15, 68, 36, fill=PAPER, outline=RULE)

    # Deterministic static noise dots inside screen
    for y in range(16, 50, 2):
        for x in range(15, 81, 3):
            if ((x * 37 + y * 17) % 19) == 0:
                px(img, x, y, RULE_BRIGHT)
            elif ((x * 13 + y * 29) % 23) == 0:
                px(img, x, y, RULE_SOFT)

    # Scanline tint
    for y in range(16, 50, 2):
        rect(d, 15, y, 66, 1, fill=(14, 18, 14, 255))

    # Big pixel "404"
    tw = text_width("404", scale=3, spacing=1)
    draw_text(img, (96 - tw) // 2, 20, "404", ACCENT, scale=3, spacing=1, shadow=ACCENT_DARK)

    # NO SIGNAL banner bar
    rect(d, 19, 41, 58, 9, fill=FAIL)
    nstw = text_width("NO SIGNAL", scale=1, spacing=1)
    draw_text(img, (96 - nstw) // 2, 42, "NO SIGNAL", PAPER, scale=1, spacing=1)

    # Bottom bezel controls
    rect(d, 16, 53, 3, 3, fill=FAIL)
    px(img, 17, 54, INK)
    rect(d, 22, 54, 12, 1, fill=RULE_BRIGHT)
    rect(d, 70, 53, 3, 3, fill=RULE_BRIGHT)
    rect(d, 75, 53, 3, 3, fill=RULE_BRIGHT)

    # Stand & base
    rect(d, 38, 59, 20, 5, fill=RULE_BRIGHT, outline=PAPER_DEEP)
    rect(d, 26, 64, 44, 5, fill=RULE, outline=PAPER_DEEP)
    rect(d, 28, 65, 40, 1, fill=RULE_BRIGHT)

    return img.resize((384, 288), Image.Resampling.NEAREST)


def draw_og_workstation(img: Image.Image, d: ImageDraw.ImageDraw, x0: int, y0: int, dashboard: bool) -> None:
    """Right-side 16-bit Signal Room workstation on OG card (approx 140x120)."""
    # Main CRT monitor
    rect(d, x0, y0, 102, 72, fill=RULE_BRIGHT, outline=PAPER_DEEP)
    rect(d, x0 + 2, y0 + 2, 98, 68, fill=PAPER_RAISED)
    rect(d, x0 + 6, y0 + 6, 90, 54, fill=PAPER, outline=RULE)

    # Scanlines inside monitor
    for y in range(y0 + 7, y0 + 59, 2):
        rect(d, x0 + 7, y, 88, 1, fill=RULE_SOFT)

    if dashboard:
        # Pixel CPU / RAM / DISK bar gauges inside CRT
        gauges = [
            ("CPU", 0.34, PASS),
            ("RAM", 0.58, ACCENT),
            ("DSK", 0.42, TAG_CYAN),
        ]
        for idx, (label, pct, col) in enumerate(gauges):
            gy = y0 + 13 + idx * 14
            draw_text(img, x0 + 11, gy, label, INK_FAINT, scale=1, spacing=1)
            bx = x0 + 36
            bw = 54
            rect(d, bx, gy, bw, 7, fill=RULE_SOFT, outline=RULE_BRIGHT)
            fill_w = max(4, int((bw - 2) * pct))
            for fx in range(0, fill_w, 4):
                seg = min(3, fill_w - fx)
                rect(d, bx + 1 + fx, gy + 1, seg, 5, fill=col)
    else:
        # Live oscilloscope trace
        mid_y = y0 + 33
        for x in range(x0 + 8, x0 + 94, 3):
            px(img, x, mid_y, RULE_BRIGHT)
        wave = [
            0, 0, -1, -3, -6, -9, -5, 0, 5, 11, 8, 2, -2, -5, -3, 0,
            2, 4, 2, 0, -2, -6, -12, -8, -1, 6, 13, 7, 1, -2, -1, 0,
            0, 1, 3, 2, 0, -2, -5, -3, 0, 2, 0, 0,
        ]
        prev_y = mid_y
        for i, dy in enumerate(wave):
            wx = x0 + 8 + i * 2
            if wx >= x0 + 94:
                break
            wy = mid_y + dy
            col = ACCENT if abs(dy) >= 4 else PASS
            y_lo, y_hi = min(prev_y, wy), max(prev_y, wy)
            for yy in range(y_lo, y_hi + 1):
                rect(d, wx, yy, 2, 2, fill=col)
            prev_y = wy

    # Monitor status row
    rect(d, x0 + 8, y0 + 63, 4, 4, fill=PASS)
    px(img, x0 + 9, y0 + 64, ACCENT)
    draw_text(img, x0 + 16, y0 + 62, "ONLINE", PASS, scale=1, spacing=1)

    # Stand
    rect(d, x0 + 34, y0 + 72, 34, 6, fill=RULE_BRIGHT, outline=PAPER_DEEP)
    rect(d, x0 + 20, y0 + 78, 62, 6, fill=RULE, outline=PAPER_DEEP)
    rect(d, x0 + 22, y0 + 79, 58, 1, fill=RULE_BRIGHT)

    # Server rack beside CRT
    rx = x0 + 108
    rect(d, rx, y0 - 4, 34, 88, fill=PAPER_RAISED, outline=PAPER_DEEP)
    rect(d, rx + 2, y0 - 2, 30, 84, fill=RULE)
    for b in range(5):
        by = y0 + 1 + b * 16
        rect(d, rx + 4, by, 26, 13, fill=PAPER_RAISED, outline=RULE_BRIGHT)
        led1 = PASS if b != 2 else PENDING
        led2 = ACCENT if b % 2 == 0 else TAG_CYAN
        rect(d, rx + 7, by + 4, 3, 3, fill=led1)
        rect(d, rx + 12, by + 4, 3, 3, fill=led2)
        rect(d, rx + 18, by + 5, 9, 1, fill=RULE_BRIGHT)
        rect(d, rx + 7, by + 9, 20, 1, fill=RULE_SOFT)

    # Pixel verified stamp below workstation
    sy = y0 + 92
    rect(d, x0, sy, 142, 16, fill=PAPER, outline=PASS)
    badge_text = "HOST1760805970" if dashboard else "VERIFIED LIVE HOST"
    btw = text_width(badge_text, scale=1, spacing=1)
    draw_text(img, x0 + (142 - btw) // 2, sy + 5, badge_text, PASS, scale=1, spacing=1)


def make_og_card(
    subtitle_line1: str,
    subtitle_line2: str,
    route_label: str,
    dashboard: bool = False,
) -> Image.Image:
    """400x210 native pixel canvas scaled 3x -> 1200x630 exact."""
    W, H = 400, 210
    img = Image.new("RGBA", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # Background bench grid
    for gx in range(0, W, 20):
        rect(d, gx, 0, 1, H, fill=RULE_SOFT)
    for gy in range(0, H, 20):
        rect(d, 0, gy, W, 1, fill=RULE_SOFT)

    # Outer console frame
    rect(d, 8, 8, W - 16, H - 16, fill=None, outline=RULE_BRIGHT)
    rect(d, 11, 11, W - 22, H - 22, fill=None, outline=RULE)

    # Corner registration ticks
    for cx, cy, dx, dy in [
        (8, 8, 1, 1),
        (W - 9, 8, -1, 1),
        (8, H - 9, 1, -1),
        (W - 9, H - 9, -1, -1),
    ]:
        for i in range(10):
            px(img, cx + dx * i, cy, INK)
            px(img, cx, cy + dy * i, INK)

    # Top telemetry bar
    rect(d, 12, 12, W - 24, 22, fill=PAPER_RAISED)
    rect(d, 12, 34, W - 24, 1, fill=RULE_BRIGHT)

    # Mini 16x16 logo inside top bar
    mini = make_logo_16()
    img.paste(mini, (18, 15))
    draw_text(img, 39, 20, "FORM 29-A // SIGNAL ROOM", INK_SOFT, scale=1, spacing=1)

    # Right LIVE lamp
    rect(d, W - 56, 21, 5, 5, fill=PASS)
    px(img, W - 54, 22, ACCENT)
    draw_text(img, W - 47, 20, "LIVE", PASS, scale=1, spacing=1)

    # Left column: headline
    draw_text(img, 24, 52, "ASEP", INK, scale=3, spacing=1, shadow=RULE_BRIGHT)
    draw_text(img, 24, 79, "HARYANA", ACCENT, scale=3, spacing=1, shadow=ACCENT_DARK)
    draw_text(img, 24, 106, "SAPUTRA.", INK, scale=2, spacing=1, shadow=RULE_BRIGHT)

    # Subtitle
    draw_text(img, 24, 130, subtitle_line1, INK_SOFT, scale=1, spacing=1)
    draw_text(img, 24, 141, subtitle_line2, INK_FAINT, scale=1, spacing=1)

    # Stack tags row (6 Signal Room colors)
    tags = [
        ("RUST", TAG_RED),
        ("TS", TAG_BLUE),
        ("SYSTEMD", TAG_GREEN),
        ("HONO", TAG_YELLOW),
        ("PG", TAG_CYAN),
        ("LIVE", TAG_MAGENTA),
    ]
    tx = 24
    ty = 158
    for label, col in tags:
        tw = text_width(label, scale=1, spacing=1) + 7
        rect(d, tx, ty, tw, 11, fill=PAPER_RAISED, outline=RULE_BRIGHT)
        rect(d, tx, ty, 2, 11, fill=col)
        draw_text(img, tx + 4, ty + 2, label, INK_SOFT, scale=1, spacing=1)
        tx += tw + 3

    # Right column: workstation art
    draw_og_workstation(img, d, 238, 52, dashboard=dashboard)

    # Bottom status bar
    rect(d, 12, H - 30, W - 24, 1, fill=RULE_BRIGHT)
    rect(d, 12, H - 29, W - 24, 17, fill=PAPER_RAISED)
    draw_text(img, 20, H - 24, "ASEPHARYANA.MY.ID", ACCENT, scale=1, spacing=1)
    rw = text_width(route_label, scale=1, spacing=1)
    draw_text(img, W - 20 - rw, H - 24, route_label, INK_FAINT, scale=1, spacing=1)

    return img.resize((1200, 630), Image.Resampling.NEAREST)


def main() -> None:
    BRAND.mkdir(parents=True, exist_ok=True)
    OG.mkdir(parents=True, exist_ok=True)

    # Favicons
    fav16 = make_logo_16()
    fav32 = fav16.resize((32, 32), Image.Resampling.NEAREST)
    fav48 = fav16.resize((48, 48), Image.Resampling.NEAREST)
    fav16.save(PUBLIC / "favicon-16x16.png")
    fav32.save(PUBLIC / "favicon-32x32.png")
    fav48.save(
        PUBLIC / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
        append_images=[fav16, fav32],
    )
    (PUBLIC / "favicon.svg").write_text(make_favicon_svg(), encoding="utf-8")

    # App icons
    make_apple_touch_icon().save(PUBLIC / "apple-touch-icon.png")
    crest32 = make_logo_32(padding=0)
    crest32.resize((192, 192), Image.Resampling.NEAREST).save(PUBLIC / "icon-192.png")
    crest32.resize((512, 512), Image.Resampling.NEAREST).save(PUBLIC / "icon-512.png")
    make_logo_32(padding=5).resize((512, 512), Image.Resampling.NEAREST).save(
        PUBLIC / "icon-512-maskable.png"
    )

    # UI brand sprites
    crest32.resize((128, 128), Image.Resampling.NEAREST).save(BRAND / "logo-mark.png")
    make_console_badge().save(BRAND / "console-badge.png")
    make_not_found_crt().save(BRAND / "not-found-crt.png")

    # Localized 1200x630 Open Graph cards
    make_og_card(
        "BACKEND / INFRASTRUCTURE",
        "LIVE HOST TELEMETRY PORTFOLIO",
        "PORTFOLIO // ID",
        dashboard=False,
    ).save(OG / "og-id.png")
    make_og_card(
        "BACKEND / INFRASTRUCTURE",
        "LIVE HOST TELEMETRY PORTFOLIO",
        "PORTFOLIO // EN",
        dashboard=False,
    ).save(OG / "og-en.png")
    make_og_card(
        "LIVE INFRASTRUCTURE MONITOR",
        "SYSTEMD / PROMETHEUS / ROUTER",
        "DASHBOARD // ID",
        dashboard=True,
    ).save(OG / "og-dashboard-id.png")
    make_og_card(
        "LIVE INFRASTRUCTURE MONITOR",
        "SYSTEMD / PROMETHEUS / ROUTER",
        "DASHBOARD // EN",
        dashboard=True,
    ).save(OG / "og-dashboard-en.png")

    print("Generated all pixel-art brand & OG assets under", PUBLIC)


if __name__ == "__main__":
    main()
