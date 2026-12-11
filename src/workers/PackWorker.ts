import { importPack } from '../resources/ResourcePackImporter';

const ctx = self as unknown as { onmessage: ((e: MessageEvent) => void) | null; postMessage(m: unknown): void };

ctx.onmessage = async (e: MessageEvent) => {
  const { name, data } = e.data as { name: string; data: Uint8Array };
  try { ctx.postMessage({ ok: true, res: await importPack(name, data) }); }
  catch (err) { ctx.postMessage({ ok: false, error: (err as Error)?.message ?? String(err) }); }
};
