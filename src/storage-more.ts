// The rarer storage jobs, apart from storage.ts so the start-up code stays
// small: removing one item (Delete my squares) and reading all of the
// app's items at once (export, backup.ts). Part of the storage layer like
// storage.ts (same prefix), and as safe when the browser blocks storage.
// A removal is announced with a window event, `weatherpin:stored`, whose
// detail is the key (the squares layer redraws on it).

const PREFIX = 'nordic-weather:';

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Removes one saved item; false if the browser wouldn't. */
export function removeStored(key: string): boolean {
  try {
    const storage = store();
    if (!storage) return false;
    storage.removeItem(PREFIX + key);
    window.dispatchEvent(new CustomEvent('weatherpin:stored', { detail: key }));
    return true;
  } catch {
    return false;
  }
}

/** Every item the app has saved, by key (without the prefix), parsed. */
export function allStored(): Record<string, unknown> {
  const items: Record<string, unknown> = {};
  try {
    const storage = store();
    if (!storage) return items;
    for (let i = 0; i < storage.length; i++) {
      const name = storage.key(i);
      if (!name?.startsWith(PREFIX)) continue;
      try {
        items[name.slice(PREFIX.length)] = JSON.parse(storage.getItem(name) ?? 'null');
      } catch {
        // A damaged item stays behind.
      }
    }
  } catch {
    // Blocked: nothing to give.
  }
  return items;
}
