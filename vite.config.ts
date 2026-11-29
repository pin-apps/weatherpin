// Vite's settings (the defaults otherwise). The modulepreload polyfill is
// left out: every browser the app supports preloads modules itself
// (Safari 17+, Chrome, Firefox), and it would cost start-up size
// (scripts/check-size.mjs). An older browser still works, it only fetches
// on-demand code a moment later.
import { defineConfig } from 'vite';

export default defineConfig({
  build: { modulePreload: { polyfill: false } },
});
