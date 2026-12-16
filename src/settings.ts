// The Settings dialog, opened from the ⚙ button next to the search box
// (main.ts loads this code on the first press):
// light/dark and colours, units, language, the start place (and Quick
// view), moving to another device, add to home screen, and deleting. A native <dialog>: Escape closes it and focus stays
// inside while it's open. Each choice is a row of toggle buttons (the one
// in use pressed) and takes effect at once.

import './settings.css';
import { formatCoordinates } from './format';
import { installPrompt, promptUsed, runsInstalled } from './install-prompt';
import { currentLanguage, saveLanguage, t, type Language } from './i18n';
import { opensTo, QUICK_VIEW_HASH, setOpensTo, type OpensTo } from './opens-to';
import { clearStartPlace, loadStartPlace, onStartPlaceChange } from './start-place';
import { clearAllStored, readStored, storageAvailable } from './storage';
import { currentSkin, currentTheme, setSkin, setTheme, type Skin, type Theme } from './theme';
import {
  automaticUnits,
  chosenUnits,
  currentUnits,
  onUnitsChange,
  setTemperatureUnit,
  setUnit,
  type ChosenKind,
  type ChosenUnits,
  type TemperatureUnit,
} from './units';

/** Sets up the dialog; returns the function that opens it. */
/** The 1980s skin's font and look (as public/theme.js adds them at start). */
function addEightiesStyles() {
  const href = '/skins/1980s/1980s.css';
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}

export function setUpSettings(dialog: HTMLDialogElement): () => void {
  // Each message shows next to the buttons it's about (a phone wouldn't
  // show one at the bottom).
  const messages = dialog.querySelectorAll<HTMLElement>('.settings__message');
  const languageMessage = dialog.querySelector<HTMLElement>('.settings__language-message')!;
  const backupMessage = dialog.querySelector<HTMLElement>('.settings__backup-message')!;
  const deleteMessage = dialog.querySelector<HTMLElement>('.settings__delete-message')!;
  const startSection = dialog.querySelector<HTMLElement>('.settings__start')!;
  const startText = dialog.querySelector<HTMLElement>('.settings__start-text')!;
  const startRemove = dialog.querySelector<HTMLButtonElement>('.settings__start-remove')!;
  const opensSection = dialog.querySelector<HTMLElement>('.settings__opens')!;
  const clearButton = dialog.querySelector<HTMLButtonElement>('.settings__clear')!;
  const deleteSection = dialog.querySelector<HTMLElement>('.settings__delete')!;
  const squaresButton = dialog.querySelector<HTMLButtonElement>('.settings__squares')!;
  const backupSection = dialog.querySelector<HTMLElement>('.settings__backup')!;
  const exportButton = dialog.querySelector<HTMLButtonElement>('.settings__export')!;
  const importButton = dialog.querySelector<HTMLButtonElement>('.settings__import')!;
  const importFile = dialog.querySelector<HTMLInputElement>('.settings__import-file')!;
  const unitsHint = dialog.querySelector<HTMLElement>('.settings__units-hint')!;
  const moreUnits = dialog.querySelector<HTMLDetailsElement>('.settings__more')!;
  const installButton = dialog.querySelector<HTMLButtonElement>('.settings__install')!;
  const installHint = dialog.querySelector<HTMLElement>('.settings__install-hint')!;
  const installed = dialog.querySelector<HTMLElement>('.settings__installed')!;

  const buttons = (group: string) =>
    dialog.querySelectorAll<HTMLButtonElement>(`[data-setting="${group}"] button`);

  /** Presses the button whose value is in use, and releases the others. */
  function press(group: string, value: string) {
    buttons(group).forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.value === value)),
    );
  }

  function renderStartPlace() {
    const start = loadStartPlace();
    startText.textContent = start
      ? t('The app opens at {place}.', {
          place: start.name ?? formatCoordinates(start.lat, start.lng),
        })
      : t(
          'The app opens at the world map. To change it, open a place and choose Start here in its ⋯ menu.',
        );
    startRemove.hidden = !start;
    // Quick view shows the start place: nothing to choose without one.
    opensSection.hidden = !start;
    press('opens-to', opensTo());
  }

  function renderUnits() {
    press('temperature', currentUnits().temperature);
    const chosen = chosenUnits();
    for (const kind of UNIT_KINDS) press(kind, chosen[kind] ?? 'auto');
    // Folded away unless one of them is the user's own.
    if (UNIT_KINDS.some((kind) => chosen[kind] !== undefined)) moreUnits.open = true;
    unitsHint.textContent = t('Automatic follows °C/°F and your region (now: {units}).', {
      units: automaticUnitNames(),
    });
  }

  // Nothing to add in the app opened from the home screen: only the tips.
  function renderInstall() {
    installButton.hidden = runsInstalled();
    if (runsInstalled()) installHint.hidden = true;
  }

  function render() {
    renderInstall();
    renderUnits();
    press('theme', currentTheme());
    press('skin', currentSkin());
    press('language', currentLanguage());
    renderStartPlace();
    // Without storage there's nothing saved to show or remove.
    const canSave = storageAvailable();
    startSection.hidden = !canSave;
    backupSection.hidden = !canSave;
    // Only when there are squares from "I was here" to delete.
    squaresButton.hidden = !canSave || readStored('squares') === undefined;
    deleteSection.hidden = !canSave;
  }

  // Sync's part (src/sync/): its code loads with Settings' first opening.
  const syncPart = dialog.querySelector<HTMLElement>('.settings__sync')!;
  function renderSync() {
    if (!storageAvailable()) return;
    // A reload meanwhile (a new language) cuts the loading short: no matter.
    void import('./sync/settings-ui')
      .then((sync) => sync.showSyncSettings(syncPart))
      .catch(() => undefined);
  }

  function open() {
    renderSync();
    messages.forEach((message) => (message.textContent = ''));
    render();
    if (!dialog.open) dialog.showModal();
  }

  dialog.querySelector('.settings__close')!.addEventListener('click', () => dialog.close());
  // A click on the dimmed backdrop (the dialog itself, outside its content).
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  // "About Weatherpin" at the bottom: About opens in its place (about.ts
  // handles every link to #about).
  dialog.querySelector('a[href="#about"]')!.addEventListener('click', () => dialog.close());
  // The first tips (first-tips/), shown again over the map or the weather.
  dialog.querySelector('.settings__tips')!.addEventListener('click', () => {
    dialog.close();
    window.dispatchEvent(new Event('weatherpin:tips-again'));
  });

  // Add to home screen: the browser's own dialog where there is one, else
  // how to do it from the browser's menu.
  installButton.addEventListener('click', async () => {
    const prompt = installPrompt();
    if (!prompt) {
      installHint.textContent = installSteps();
      installHint.hidden = false;
      return;
    }
    promptUsed();
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') {
      installButton.hidden = true;
      installed.hidden = false;
      installHint.hidden = true;
    }
  });

  // °C or °F: the weather behind the dialog switches at once. Works for
  // this visit even when the browser won't save it.
  buttons('temperature').forEach((button) =>
    button.addEventListener('click', () => {
      setTemperatureUnit(button.dataset.value as TemperatureUnit);
    }),
  );
  // Wind, rain and pressure: Automatic, or one the user picks.
  for (const kind of UNIT_KINDS) {
    buttons(kind).forEach((button) =>
      button.addEventListener('click', () => {
        setUnit(kind, button.dataset.value as ChosenUnits[ChosenKind] | 'auto');
      }),
    );
  }
  onUnitsChange(renderUnits);

  buttons('opens-to').forEach((button) =>
    button.addEventListener('click', () => {
      setOpensTo(button.dataset.value as OpensTo);
      press('opens-to', opensTo());
    }),
  );
  dialog.querySelector('.settings__quick-open')!.addEventListener('click', () => {
    dialog.close();
    window.location.hash = QUICK_VIEW_HASH;
  });

  buttons('theme').forEach((button) =>
    button.addEventListener('click', () => {
      setTheme(button.dataset.value as Theme);
      press('theme', currentTheme());
    }),
  );
  buttons('skin').forEach((button) =>
    button.addEventListener('click', () => {
      setSkin(button.dataset.value as Skin);
      if (currentSkin() === 'eighties') addEightiesStyles();
      press('skin', currentSkin());
    }),
  );

  // A new language reloads the page in it (the place shown stays: it's in
  // the address), so it must be saved first.
  buttons('language').forEach((button) =>
    button.addEventListener('click', () => {
      const language = button.dataset.value as Language;
      if (language === currentLanguage()) return;
      if (saveLanguage(language)) window.location.reload();
      else languageMessage.textContent = t("This browser didn't let the app save it.");
    }),
  );

  startRemove.addEventListener('click', () => {
    clearStartPlace();
    // Focus would be lost with the button gone: keep it in the section.
    startText.focus();
  });
  // Also when "Start here" is pressed, or in another tab.
  onStartPlaceChange(renderStartPlace);

  squaresButton.addEventListener('click', () => {
    void import('./journey/squares-store').then(({ deleteSquares }) => {
      const text = t(
        'Delete your squares from I was here on this device? Your points and badges stay.',
      );
      if (!deleteSquares(text)) return;
      squaresButton.hidden = true;
      deleteMessage.textContent = t('Your squares were deleted.');
    });
  });

  exportButton.addEventListener('click', async () => {
    backupMessage.textContent = '';
    // Loaded when needed: few visits use it (and its imports stay out of
    // the start-up code's list of what Settings needs).
    const { exportBackup } = await import('./backup');
    const done = await exportBackup();
    if (done === 'downloaded') backupMessage.textContent = t('Backup saved');
  });
  importButton.addEventListener('click', () => {
    backupMessage.textContent = '';
    importFile.value = '';
    importFile.click();
  });
  importFile.addEventListener('change', async () => {
    const file = importFile.files?.[0];
    if (!file) return;
    const { importBackup, MAX_FILE_BYTES, readBackup } = await import('./backup');
    const notBackup = t("That file isn't a Weatherpin backup.");
    if (file.size > MAX_FILE_BYTES) {
      backupMessage.textContent = notBackup;
      return;
    }
    const saved = readBackup(await file.text());
    if (!saved) {
      backupMessage.textContent = notBackup;
      return;
    }
    const sure = window.confirm(
      t(
        "Replace this device's favourites and settings with the ones in the file? Your level and squares are combined.",
      ),
    );
    if (!sure) return;
    // Opens again as on a first visit, with the imported choices.
    if (importBackup(saved)) window.location.assign(window.location.pathname);
    else backupMessage.textContent = t("This browser didn't let the app save the data.");
  });

  clearButton.addEventListener('click', async () => {
    const sure = window.confirm(
      t('Remove your favourites, start place and settings from this device?'),
    );
    if (!sure) return;
    // With sync on, the copy on the server can go too (else it stays for
    // the other devices, or until 180 days unused).
    if (readStored('sync')) {
      const sync = await import('./sync/engine');
      const { s } = await import('./sync/texts');
      if (window.confirm(s('clearToo')) && !(await sync.deleteSynced())) {
        deleteMessage.textContent = s('notDone');
        return;
      }
    }
    // Start again from scratch, as on a first visit: the plain address, not
    // a reload (which would keep a place's link and open it again).
    if (clearAllStored()) window.location.assign(window.location.pathname);
    else deleteMessage.textContent = t("This browser didn't let the app remove them.");
  });
  return open;
}

const UNIT_KINDS: readonly ChosenKind[] = ['wind', 'precipitation', 'pressure'];

/** "m/s, mm, hPa": the units Automatic gives now. */
function automaticUnitNames(): string {
  const { wind, precipitation, pressure } = automaticUnits();
  const windName = { ms: 'm/s', kmh: 'km/h', mph: 'mph', kn: 'kn', bft: 'Bft' }[wind];
  return [windName, precipitation === 'inch' ? 'in' : 'mm', pressure].join(', ');
}

/** How to add the app to the home screen from this browser's own menu. */
function installSteps(): string {
  const agent = navigator.userAgent;
  // iPads say "Macintosh" but have touch.
  const apple =
    /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  if (apple) return t('Tap the Share button (a square with an arrow), then Add to Home Screen.');
  if (/Firefox\//.test(agent)) return t('Open the browser menu (⋮), then choose Install.');
  return t("Open your browser's menu and choose Install app or Add to Home screen.");
}
