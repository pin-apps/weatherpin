// Sync's keys and encryption, with the browser's own WebCrypto only.
//
// One random 256-bit secret per sync (on each synced device, never sent
// anywhere: the link carries it after the #). From it, with HKDF:
//   id     where the server files the copy (it can't work back to the secret)
//   proof  what writing and deleting need (the server keeps only its hash)
//   aes    the AES-GCM key: the server only ever sees what it encrypted
// The data is compressed first (deflate), then encrypted with a fresh
// random 12-byte IV each time; IV and ciphertext travel as base64url.

const encoder = new TextEncoder();
const SECRET = /^[A-Za-z0-9_-]{43}$/;

export interface SyncKeys {
  id: string;
  proof: string;
  aes: CryptoKey;
}

export function toBase64Url(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function isSecret(text: string): boolean {
  return SECRET.test(text);
}

/** A new sync's secret: 32 random bytes, 43 characters. */
export function newSecret(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function deriveKeys(secret: string): Promise<SyncKeys> {
  const base = await crypto.subtle.importKey('raw', fromBase64Url(secret), 'HKDF', false, [
    'deriveBits',
    'deriveKey',
  ]);
  const params = (info: string): HkdfParams => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: new Uint8Array(0),
    info: encoder.encode(`weatherpin sync ${info}`),
  });
  const bits = async (info: string) =>
    toBase64Url(new Uint8Array(await crypto.subtle.deriveBits(params(info), base, 256)));
  const aes = await crypto.subtle.deriveKey(
    params('aes'),
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { id: await bits('id'), proof: await bits('proof'), aes };
}

async function through(bytes: Uint8Array<ArrayBuffer>, stream: GenericTransformStream) {
  const piped = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}

/** Compresses and encrypts `text`: what the server keeps. */
export async function encrypt(aes: CryptoKey, text: string): Promise<string> {
  const packed = await through(encoder.encode(text), new CompressionStream('deflate-raw'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, packed));
  const both = new Uint8Array(iv.length + sealed.length);
  both.set(iv);
  both.set(sealed, iv.length);
  return toBase64Url(both);
}

/** The text back; throws if it wasn't made with this key (or was changed). */
export async function decrypt(aes: CryptoKey, data: string): Promise<string> {
  const both = fromBase64Url(data);
  const iv = both.slice(0, 12);
  const opened = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aes, both.slice(12)),
  );
  const text = await through(opened, new DecompressionStream('deflate-raw'));
  return new TextDecoder().decode(text);
}
