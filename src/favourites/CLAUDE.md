# src/favourites/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/favourites/store.ts` — favourite places, saved through `storage.ts`
- `src/favourites/button.ts` — the ☆/★ toggle in the weather panel
- `src/favourites/editor.ts` — the Edit favourites dialog: rename (the
  user's name is a `label`, shown in the app only; links, shares and the
  page title keep the place name), ↑/↓ to reorder, remove with Undo. New
  favourites go to the end of the list. Its code loads the first time
  it's opened (start-up size budget)
