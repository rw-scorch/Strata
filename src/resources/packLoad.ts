export function wantedImage(path: string): boolean {
  return path !== '__icon' && path !== '__zip' && path !== '__name' && !path.startsWith('sounds/');
}

export async function loadPackImages<T>(
  id: string,
  keys: string[],
  getMany: (keys: string[]) => Promise<(Uint8Array | undefined)[]>,
  decode: (bytes: Uint8Array) => Promise<T>,
  batch = 128,
): Promise<[string, T][]> {
  const want = keys.filter((k) => wantedImage(k.slice(id.length + 1)));
  const out: [string, T][] = [];
  for (let i = 0; i < want.length; i += batch) {
    const part = want.slice(i, i + batch);
    const bytes = await getMany(part);
    const done = await Promise.all(bytes.map((b) => (b ? decode(b).then((v) => ({ v }), () => null) : null)));
    done.forEach((d, j) => { if (d) out.push([part[j].slice(id.length + 1), d.v]); });
  }
  return out;
}
