// Sync between a user's own devices (opt-in, Settings → Sync): the
// encrypted copy of their data, kept by a Durable Object per sync key.
//
//   GET    /api/sync/<id>   { version, data }, or { version: 0 } when
//                           there's none (not an error: a new sync)
//   PUT    /api/sync/<id>   { version, data }: `version` is the one the
//                           device last read (0 for a new one); 412 when
//                           another device wrote first
//   DELETE /api/sync/<id>   removes it
//
// The app encrypts before sending (AES-GCM, a key only its devices have):
// `data` is opaque here, and so is the id (derived from the same secret).
// Writing and deleting need the write proof (header X-Sync-Proof), also
// derived from the secret; only its SHA-256 is kept. No accounts, no
// location, nothing readable. Free plan only: small blobs (the app writes
// only when something changed, a few seconds after), and a copy nobody
// has used for 400 days is deleted. Two devices writing at once can't
// overwrite each other: the version check sends the later one back (412).

export const MAX_DATA_CHARS = 96 * 1024;
export const KEEP_UNUSED_MS = 400 * 24 * 3600 * 1000;
const ID = /^[A-Za-z0-9_-]{43}$/;
const PROOF = /^[A-Za-z0-9_-]{43}$/;

/** What a Durable Object's storage offers (the parts used here). */
export interface SyncStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(entries: Record<string, unknown>): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(time: number): Promise<void>;
}

interface Saved {
  version: number;
  data: string;
  proofHash: string;
  written: number;
}

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'",
  'Referrer-Policy': 'no-referrer',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: HEADERS });
}

function error(status: number, message: string): Response {
  return json({ error: message }, status);
}

export function isSyncId(id: string): boolean {
  return ID.test(id);
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Constant-time comparison of two hex digests. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * One sync key's copy: the Durable Object's request handler. Cloudflare
 * runs one at a time per id, so read-check-write needs no locking.
 */
export async function handleSyncObject(
  request: Request,
  storage: SyncStorage,
  now: () => number,
): Promise<Response> {
  const saved = await storage.get<Saved>('saved');
  const keepUntil = () => storage.setAlarm(now() + KEEP_UNUSED_MS);

  if (request.method === 'GET') {
    if (!saved) return json({ version: 0 });
    await keepUntil();
    return json({ version: saved.version, data: saved.data });
  }

  const proof = request.headers.get('X-Sync-Proof') ?? '';
  if (!PROOF.test(proof)) return error(401, 'No write proof');
  const proofHash = await sha256(proof);
  if (saved && !same(saved.proofHash, proofHash)) return error(403, 'Wrong write proof');

  if (request.method === 'DELETE') {
    await storage.deleteAll();
    return new Response(null, { status: 204, headers: HEADERS });
  }

  if (request.method !== 'PUT') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, PUT, DELETE', ...HEADERS } });
  }
  const text = await request.text();
  if (text.length > MAX_DATA_CHARS + 200) return error(413, 'Too big');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return error(400, 'Not JSON');
  }
  const { version, data } = (body ?? {}) as { version?: unknown; data?: unknown };
  if (typeof data !== 'string' || !Number.isInteger(version)) {
    return error(400, 'Expected { version, data }');
  }
  if (data.length > MAX_DATA_CHARS) return error(413, 'Too big');
  const current = saved?.version ?? 0;
  if (version !== current) return json({ error: 'Changed elsewhere', version: current }, 412);

  const next: Saved = { version: current + 1, data, proofHash, written: now() };
  await storage.put({ saved: next });
  await keepUntil();
  return json({ version: next.version });
}

/** The sync routes' checks before the request reaches the object. */
export function syncIdOf(path: string): string | undefined {
  const prefix = '/api/sync/';
  if (!path.startsWith(prefix)) return undefined;
  const id = path.slice(prefix.length);
  return isSyncId(id) ? id : '';
}
