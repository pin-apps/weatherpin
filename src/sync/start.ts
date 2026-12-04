// Sync at start-up (main.ts loads this only while sync is on, or for a
// sync link): starts syncing, and for a link (#sync=…, already taken out
// of the address by main.ts: it holds the key) asks to join, then shows
// Settings with the result.

import { joinSync, secretFrom, startSync, syncsWith } from './engine';
import { s } from './texts';

export function start(link: string): void {
  void startSync();
  if (!link) return;
  const secret = secretFrom(link);
  if (!secret) return;
  // Already in this sync (the link opened again): syncing is enough.
  if (syncsWith(secret)) return;
  if (!window.confirm(s('joinSure'))) return;
  void joinSync(secret).then(() =>
    document.querySelector<HTMLButtonElement>('#settings-button')?.click(),
  );
}
