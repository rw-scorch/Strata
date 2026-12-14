export function lodMask(chunks: Iterable<{ cx: number; cz: number; nm: number }>, pcx: number, pcz: number, R: number): Uint8Array {
  const G = R * 2 + 1, data = new Uint8Array(G * G);
  for (const c of chunks) {
    if (!c.nm) continue;
    const dx = c.cx - pcx + R, dz = c.cz - pcz + R;
    if (dx >= 0 && dz >= 0 && dx < G && dz < G) data[dz * G + dx] = 255;
  }
  return data;
}
