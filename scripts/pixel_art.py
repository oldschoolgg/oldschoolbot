"""Draw transparent PNG icons directly at pixel resolution.

Usage: python3 scripts/pixel_art.py design.json output.png
Design example: {"width": 3, "height": 2, "palette": {"X": "ffcc00"},
                 "rows": [" X ", "XXX"]}
Each character is one pixel; spaces are transparent. Optional shapes can use
pixel, line, rect or polygon coordinates. Images are never scaled.
grid() also accepts multiline strings, and spaces leave existing pixels untouched.
Use load() to edit an existing 8-bit RGB/RGBA PNG, copy() to create variations,
and preview() for a 200% review image.
"""
import struct
import zlib
from pathlib import Path


class PixelArt:
    def __init__(self, width=34, height=34):
        if not 1 <= width <= 34 or not 1 <= height <= 34:
            raise ValueError('Item icons must fit within 34x34 pixels')
        self.width = width
        self.height = height
        self.pixels = [[(0, 0, 0, 0) for _ in range(width)] for _ in range(height)]

    @classmethod
    def load(cls, path):
        """Load a non-interlaced 8-bit RGB or RGBA PNG for pixel edits."""
        data = Path(path).read_bytes()
        if data[:8] != b'\x89PNG\r\n\x1a\n':
            raise ValueError('Not a PNG')
        pos, compressed = 8, bytearray()
        while pos < len(data):
            size = struct.unpack_from('>I', data, pos)[0]
            kind, value = data[pos + 4:pos + 8], data[pos + 8:pos + 8 + size]
            pos += size + 12
            if kind == b'IHDR':
                width, height, depth, mode, compression, filtering, interlace = struct.unpack('>IIBBBBB', value)
                if depth != 8 or mode not in (2, 6) or compression or filtering or interlace:
                    raise ValueError('Expected non-interlaced 8-bit RGB/RGBA PNG')
            elif kind == b'IDAT':
                compressed.extend(value)
            elif kind == b'IEND':
                break
        art = cls(width, height)
        channels = 4 if mode == 6 else 3
        stride = width * channels
        raw = zlib.decompress(compressed)
        previous = [0] * stride
        for y in range(height):
            start = y * (stride + 1)
            method, encoded = raw[start], raw[start + 1:start + 1 + stride]
            row = []
            for x, value in enumerate(encoded):
                left = row[x - channels] if x >= channels else 0
                up = previous[x]
                upper_left = previous[x - channels] if x >= channels else 0
                if method == 0:
                    predictor = 0
                elif method == 1:
                    predictor = left
                elif method == 2:
                    predictor = up
                elif method == 3:
                    predictor = (left + up) // 2
                elif method == 4:
                    p = left + up - upper_left
                    predictor = min((left, up, upper_left), key=lambda v: abs(p - v))
                else:
                    raise ValueError('Unsupported PNG filter')
                row.append((value + predictor) & 255)
            for x in range(width):
                pixel = tuple(row[x * channels:(x + 1) * channels])
                art.pixels[y][x] = pixel if channels == 4 else pixel + (255,)
            previous = row
        return art

    def pixel(self, x, y, color):
        if 0 <= x < self.width and 0 <= y < self.height:
            self.pixels[y][x] = (*bytes.fromhex(color.removeprefix('#')), 255)

    def erase(self, x, y):
        """Clear one pixel."""
        if 0 <= x < self.width and 0 <= y < self.height:
            self.pixels[y][x] = (0, 0, 0, 0)

    def grid(self, rows, palette, x=0, y=0):
        """Draw an ASCII pixel map. Each non-space character is a palette key."""
        if isinstance(rows, str):
            rows = rows.strip('\n').splitlines()
        for dy, row in enumerate(rows):
            for dx, symbol in enumerate(row):
                if symbol != ' ':
                    self.pixel(x + dx, y + dy, palette[symbol])

    def copy(self):
        """Copy the canvas for a new design variation."""
        result = PixelArt(self.width, self.height)
        result.pixels = [row[:] for row in self.pixels]
        return result

    def preview(self, path, background='423a30', scale=2):
        """Write a nearest-neighbor review image, separate from the final icon."""
        if not isinstance(scale, int) or scale < 1:
            raise ValueError('Preview scale must be a positive integer')
        bg = tuple(bytes.fromhex(background.removeprefix('#'))) + (255,)
        if len(bg) != 4:
            raise ValueError('Background must be an RGB hex color')
        rows = []
        for row in self.pixels:
            expanded = [channel for pixel in row for _ in range(scale)
                        for channel in (pixel if pixel[3] else bg)]
            rows.extend([bytes([0] + expanded)] * scale)
        self._write_png(path, self.width * scale, self.height * scale, b''.join(rows))

    def rect(self, x1, y1, x2, y2, color):
        for y in range(y1, y2 + 1):
            for x in range(x1, x2 + 1):
                self.pixel(x, y, color)

    def polygon(self, points, color):
        # Point-in-polygon at pixel centres; boundaries are included with line().
        for y in range(max(0, min(p[1] for p in points)), min(self.height - 1, max(p[1] for p in points)) + 1):
            for x in range(max(0, min(p[0] for p in points)), min(self.width - 1, max(p[0] for p in points)) + 1):
                inside = False
                previous = points[-1]
                for current in points:
                    x1, y1 = previous
                    x2, y2 = current
                    if (y1 > y + 0.5) != (y2 > y + 0.5) and x + 0.5 < (x2 - x1) * (y + 0.5 - y1) / (y2 - y1) + x1:
                        inside = not inside
                    previous = current
                if inside:
                    self.pixel(x, y, color)
        for start, end in zip(points, points[1:] + points[:1]):
            self.line(*start, *end, color)

    def line(self, x1, y1, x2, y2, color):
        dx, dy = abs(x2 - x1), -abs(y2 - y1)
        sx, sy = (1 if x1 < x2 else -1), (1 if y1 < y2 else -1)
        error = dx + dy
        while True:
            self.pixel(x1, y1, color)
            if x1 == x2 and y1 == y2:
                break
            twice = 2 * error
            if twice >= dy:
                error += dy
                x1 += sx
            if twice <= dx:
                error += dx
                y1 += sy

    @staticmethod
    def _write_png(path, width, height, raw):
        def chunk(kind, data):
            return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)

        header = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
        Path(path).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

    def save(self, path):
        raw = b''.join(b'\0' + bytes(channel for pixel in row for channel in pixel) for row in self.pixels)
        self._write_png(path, self.width, self.height, raw)


def main():
    """Render a JSON specification with a palette, pixel rows, and optional shapes."""
    import argparse
    import json

    import sys

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('specification', help='JSON design file, or - to read JSON from stdin')
    parser.add_argument('output', help='Output PNG path')
    parser.add_argument('--preview', help='Optional 200%% preview PNG path')
    args = parser.parse_args()
    if Path(args.output).exists():
        parser.error(f'Output already exists: {args.output}')
    if args.preview and (Path(args.preview).exists() or Path(args.preview) == Path(args.output)):
        parser.error(f'Preview path already exists or matches output: {args.preview}')
    source = sys.stdin.read() if args.specification == '-' else Path(args.specification).read_text(encoding='utf-8')
    spec = json.loads(source)
    art = PixelArt(spec.get('width', 34), spec.get('height', 34))
    if 'rows' in spec:
        art.grid(spec['rows'], spec['palette'])
    for shape in spec.get('shapes', []):
        kind = shape['type']
        color = spec.get('palette', {}).get(shape['color'], shape['color'])
        if kind == 'pixel':
            art.pixel(*shape['at'], color)
        elif kind == 'rect':
            art.rect(*shape['bounds'], color)
        elif kind == 'line':
            art.line(*shape['start'], *shape['end'], color)
        elif kind == 'polygon':
            art.polygon(shape['points'], color)
        else:
            raise ValueError(f'Unknown shape type: {kind}')
    art.save(args.output)
    if args.preview:
        art.preview(args.preview)


if __name__ == '__main__':
    main()
