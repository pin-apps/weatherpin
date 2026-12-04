// The site's Worker. Cloudflare serves the app's files (dist/) itself; only
// /api/* reaches this script (wrangler.jsonc: run_worker_first): FMI's
// warnings for Finland (fmi.ts) and sync between a user's own devices
// (sync.ts, one Durable Object per sync key).

import { fromOurPages, handleApi } from './fmi.ts';
import { handleSyncObject, syncIdOf, type SyncStorage } from './sync.ts';

interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}

interface Namespace {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStub;
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  SYNC: Namespace & { jurisdiction(name: 'eu'): Namespace };
}

/**
 * The sync copies' namespace: in the EU only (they run and are stored
 * there), wherever the user is. Only the local test runtime (wrangler dev)
 * lacks jurisdictions; there, and only for that exact reason, the plain
 * namespace. Live, a failure stays a failure: never stored elsewhere.
 */
function syncNamespace(env: Env): Namespace {
  try {
    return env.SYNC.jurisdiction('eu');
  } catch (error) {
    if (String(error).includes('not implemented in workerd')) return env.SYNC;
    throw error;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const syncId = syncIdOf(pathname);
    if (syncId !== undefined) {
      if (!fromOurPages(request)) return new Response('Only for weatherpin.app', { status: 403 });
      if (!syncId) return new Response('Not a sync id', { status: 400 });
      const store = syncNamespace(env);
      return store.get(store.idFromName(syncId)).fetch(request);
    }
    if (pathname.startsWith('/api/')) {
      return handleApi(request, {
        fetch: (input, init) => fetch(input, init),
        cache: (caches as unknown as { default: Cache }).default,
        now: () => new Date(),
      });
    }
    return env.ASSETS.fetch(request);
  },
};

/**
 * One sync key's encrypted copy (SQLite-backed Durable Object, free plan,
 * in the EU jurisdiction: index.ts asks for it there).
 * Cloudflare runs one request at a time per object; the alarm deletes a
 * copy nobody has used for 400 days.
 */
export class SyncStore {
  constructor(private readonly state: { storage: SyncStorage }) {}

  fetch(request: Request): Promise<Response> {
    return handleSyncObject(request, this.state.storage, () => Date.now());
  }

  alarm(): Promise<void> {
    return this.state.storage.deleteAll();
  }
}
