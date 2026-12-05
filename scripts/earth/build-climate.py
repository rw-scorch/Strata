import sys, struct, zlib
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src)
W, H = im.size
STEP = 3
TILE_DEG = 10
RES = int(TILE_DEG / (STEP * 180 / H))
rows, cols = 180 // TILE_DEG, 360 // TILE_DEG
blobs = []
for ty in range(rows):
    band = np.array(im.crop((0, ty * RES * STEP, W, (ty + 1) * RES * STEP)), dtype=np.uint8)
    band = band[STEP // 2::STEP, STEP // 2::STEP]
    for tx in range(cols):
        t = np.ascontiguousarray(band[:, tx * RES:(tx + 1) * RES])
        blobs.append(b'' if not t.any() else zlib.compress(t.tobytes(), 9))
    print('row', ty, file=sys.stderr)
head = b'KG01' + struct.pack('<HHHH', TILE_DEG, RES, cols, rows)
index, off, body = [], 0, b''
for b in blobs:
    index.append(struct.pack('<II', off, len(b))); off += len(b); body += b
with open(out, 'wb') as f:
    f.write(head + b''.join(index) + body)
print('tiles', len(blobs), 'res', RES, 'bytes', len(head) + 8 * len(blobs) + len(body))
