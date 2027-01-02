import { parseHome } from './parse';
import type { Home } from './types';

const PREFIX = '#home=';
/** No honest design is anywhere near this large once unpacked. */
const MAX_BYTES = 20e6;

const through = (bytes: Uint8Array<ArrayBuffer>, step: CompressionStream | DecompressionStream) =>
  new Blob([bytes]).stream().pipeThrough<Uint8Array>(step);

async function collect(stream: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error('The design in this link is too large.');
    }
    chunks.push(new Uint8Array(value));
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

/**
 * Packs a home into the part of a link after `#`, which browsers never send to
 * a server. Pictures of the user are left out, as they would make it far too long.
 */
export async function toShareHash(home: Home): Promise<string> {
  const slim: Home = {
    ...home,
    floors: home.floors.map((f) => ({
      ...f,
      trace: undefined,
      items: Object.fromEntries(
        Object.entries(f.items).map(([id, item]) => [id, { ...item, photo: undefined }]),
      ),
    })),
  };
  // A tenth of a millimetre is plenty.
  const text = JSON.stringify(slim, (_, value: unknown) =>
    typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value,
  );
  const packed = await collect(
    through(new TextEncoder().encode(text), new CompressionStream('deflate-raw')),
  );
  let binary = '';
  for (const byte of packed) binary += String.fromCharCode(byte);
  return PREFIX + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export const isShareHash = (hash: string) => hash.startsWith(PREFIX);

/** Reads the home from a shared link, which may hold anything. */
export async function fromShareHash(hash: string): Promise<Home> {
  let text: string;
  try {
    const binary = atob(hash.slice(PREFIX.length).replaceAll('-', '+').replaceAll('_', '/'));
    const packed = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    text = new TextDecoder().decode(
      await collect(through(packed, new DecompressionStream('deflate-raw'))),
    );
  } catch {
    throw new Error('This link is incomplete. Ask for it to be sent again.');
  }
  return parseHome(text);
}
