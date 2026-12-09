"""Rasterize the original three-bar / plus mark using only the standard library."""
import struct
import zlib
from pathlib import Path

out = Path(__file__).resolve().parents[1] / "extension/icons"

def inside_round(x, y):
    dx = max(12 - x, 0, x - 52)
    dy = max(12 - y, 0, y - 52)
    return dx * dx + dy * dy <= 144

def sample(x, y):
    if not inside_round(x, y):
        return (0, 0, 0, 0)
    light = (218, 240, 153, 255)
    if 12 <= x < 19 and 36 <= y < 50 or 24 <= x < 31 and 28 <= y < 50:
        return light
    if 40 <= x < 47 and 13 <= y < 50 or 34 <= x < 53 and 20 <= y < 27:
        return light
    return (21, 68, 54, 255)

def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

for size in (16, 32, 48, 128):
    data = bytearray()
    for y in range(size):
        data.append(0)
        for x in range(size):
            pad = 16 if size == 128 else 0
            scale = 64 / (size - 2 * pad)
            samples = [sample((x-pad+(i+.5)/4)*scale, (y-pad+(j+.5)/4)*scale)
                       for i in range(4) for j in range(4)]
            visible = [s for s in samples if s[3]]
            rgb = visible[0][:3] if visible else (0,0,0)
            if visible:
                rgb = tuple(round(sum(s[c] for s in visible)/len(visible)) for c in range(3))
            data.extend((*rgb, round(255*len(visible)/16)))
    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    (out / f"{size}.png").write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(data, 9)) + chunk(b"IEND", b""))
