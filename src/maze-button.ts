// "🌦️ Weather maze" in the weather panel's ⋯ menu (Games): opens the maze
// (maze/maze-game.ts, fetched the first time) in the weather now at the
// place shown. Presses while it loads open it once. Also opens #maze=
// links (a friend's run).

import { t } from './i18n';
import type { PickedPoint } from './map';
import { statusLine } from './status-line';
import type { Forecast } from './weather/api';

export interface MazeButton {
  /** The weather now in the panel: the button appears with it. */
  showFor(point: PickedPoint, forecast: Forecast): void;
  hide(): void;
}

export function setUpMazeButton(button: HTMLButtonElement, status: HTMLElement): MazeButton {
  let shown: { point: PickedPoint; forecast: Forecast } | undefined;
  let loading = false;
  const { say, clear } = statusLine(status);

  // A friend's run from a #maze= link (maze/link.ts): here, not in main.ts,
  // as this loads right after start-up, outside the start-up size budget.
  const openLink = () => {
    const hash = window.location.hash;
    if (!hash.startsWith('#maze=')) return;
    import('./maze/maze-game').then(
      ({ openMazeLink }) => {
        if (!openMazeLink(hash)) history.replaceState(null, '', window.location.pathname);
      },
      () => undefined,
    );
  };
  openLink();
  window.addEventListener('hashchange', openLink);

  button.addEventListener('click', async () => {
    if (!shown || loading) return;
    const { point, forecast } = shown;
    loading = true;
    try {
      const { openMaze } = await import('./maze/maze-game');
      openMaze(point, forecast);
    } catch {
      say(t("Couldn't open it. Check your connection."));
    } finally {
      loading = false;
    }
  });

  return {
    showFor(point, forecast) {
      shown = { point, forecast };
      button.hidden = false;
    },
    hide() {
      shown = undefined;
      button.hidden = true;
      clear();
    },
  };
}
