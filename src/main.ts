import 'leaflet/dist/leaflet.css';
import './style.css';
import { setUpAbout } from './about';
// Keeps the browser's "can be installed" event for Settings (loaded later).
import './install-prompt';
import { loadTranslations, t, translatePage } from './i18n';
import { setUpFavouriteButton } from './favourites/button';
import type { FavouritesEditor } from './favourites/editor';
import { setUpLocateButton } from './locate';
import { createMap, normaliseLongitude, type CoveredArea, type PickedPoint } from './map';
import { createPanel } from './panel';
import type { WeatherLayer } from './layer/weather-layer';
import type { PanelActions } from './panel-actions';
import { setUpPanelMenu } from './panel-menu';
import { placeFromHash, placeHash } from './place-link';
import { placeLabel, zoomForPlace } from './places/geocoding';
import { noteJourney, setUpLevelChip } from './journey/chip';
import { getCurrentPosition } from './geolocation';
import { displayName, loadFavourites } from './favourites/store';
import { samePlace } from './places/same-place';
import { SAUNA_ZOOM, saunaPoint } from './sauna';
import { SANTA_ZOOM, santaPoint } from './santa';
import { setUpSearch } from './search';
import { setUpSheet } from './sheet';
import { loadStartPlace } from './start-place';
import { QUICK_VIEW_HASH, startsInQuickView } from './opens-to';
import type { QuickView } from './quick-view/quick-view';
import { hourStrip } from './render/hourly';
import { renderWarnings, type WarningsState } from './render/warnings';
import { fillAirQualityGlance } from './render/air-quality';
import { uvBadge } from './render/current';
import { sunProtectionWindow, todaysUvPeak, uvLevel } from './weather/uv';
import { nowcast } from './weather/nowcast';
import { readStored } from './storage';
import { fetchAirQuality, type AirQuality } from './weather/air-quality';
import { fetchWarnings, inFinland } from './warnings/warnings';
import { fetchForecast, WeatherError, type Forecast } from './weather/api';
import { fetchMarine } from './weather/marine';
import { formatCoordinates } from './format';

// Finnish or Swedish texts are a small download of their own; nothing is
// shown or set up before they're here (only the imports above have run,
// and they translate nothing yet).
await loadTranslations();
// The page's own texts in the user's language, before anything reads them
// (e.g. the location button keeps its label to restore it).
translatePage();

const mapElement = document.querySelector<HTMLElement>('#map')!;
const panelElement = document.querySelector<HTMLElement>('#panel')!;

let currentPoint: PickedPoint | undefined;
// When the weather now in the panel was fetched (see refreshIfOld).
let shownAt: number | undefined;
// Shown from this device's copy, without a connection (weather/saved.ts).
let shownOffline = false;
// Aborts the previous request, so a slow old response can't overwrite a new one.
let inFlight: AbortController | undefined;

const favouriteButton = setUpFavouriteButton(
  document.querySelector<HTMLButtonElement>('.panel__favourite')!,
  document.querySelector<HTMLElement>('.panel__message')!,
);

setUpAbout(document.querySelector<HTMLDialogElement>('#about')!);

// The Settings dialog's code loads on the first press of ⚙ (start-up size
// budget); presses while it loads just open it once it's there.
let openSettings: Promise<() => void> | undefined;
document.querySelector<HTMLButtonElement>('#settings-button')!.addEventListener('click', () => {
  openSettings ??= import('./settings').then(({ setUpSettings }) =>
    setUpSettings(document.querySelector<HTMLDialogElement>('#settings')!),
  );
  openSettings.then(
    (open) => open(),
    // The code didn't load (offline, or a new version deployed): try again
    // on the next press.
    () => (openSettings = undefined),
  );
});

// Weather levels (journey/): the chip, a point for each day of use, and
// shares, the daily quiz and northern lights (announced by those parts with
// window events, so they needn't import the levels' code).
setUpLevelChip(document.querySelector<HTMLButtonElement>('#level-button')!, () =>
  shownWeather && shownWeather.point === currentPoint ? shownWeather : undefined,
);
noteJourney({ kind: 'day' });
window.addEventListener('weatherpin:shared', () => {
  noteJourney({ kind: 'share' });
  noteJourney({ kind: 'task', id: 'share' });
});
// First steps (journey/award.ts): features tried, announced by their code.
window.addEventListener('weatherpin:task', (event) =>
  noteJourney({ kind: 'task', id: String((event as CustomEvent<string>).detail) }),
);
window.addEventListener('weatherpin:aurora', () => noteJourney({ kind: 'aurora' }));
window.addEventListener('weatherpin:secret', (event) =>
  noteJourney({ kind: 'secret', id: String((event as CustomEvent<string>).detail) }),
);
window.addEventListener('weatherpin:quiz', (event) => {
  noteJourney({ kind: 'quiz', day: String((event as CustomEvent<string>).detail) });
  noteJourney({ kind: 'task', id: 'quiz' });
});

// The ⋯ menu's actions (panel-actions.ts) load right after start-up, not
// with it (start-up size budget). Until they're here, the place and
// weather shown are kept and handed over when they arrive.
let panelActions: PanelActions | undefined;
let actionsFor: [PickedPoint, Forecast?] | undefined;
function showActions(point?: PickedPoint, forecast?: Forecast) {
  actionsFor = point && [point, forecast];
  if (point) panelActions?.show(point, forecast);
  else panelActions?.hide();
}
void import('./panel-actions').then(
  ({ setUpPanelActions }) => {
    panelActions = setUpPanelActions(document.querySelector<HTMLElement>('.panel__action-status')!);
    if (actionsFor) showActions(...actionsFor);
  },
  () => undefined,
);

// The page's own title for the plain map ("Weatherpin – weather anywhere
// on the world map", translated); a place's title is "Oslo · Weatherpin".
const APP_TITLE = document.title;
const APP_NAME = 'Weatherpin';

const panel = createPanel(panelElement, {
  onClose: () => {
    closePanel();
    // The address goes back to the plain map (no new Back step).
    if (placeFromHash(window.location.hash)) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    mapElement.focus();
  },
  onRetry: () => {
    if (currentPoint) void loadWeather(currentPoint, 'none');
  },
});

// The sheet's height is room to pan the south of the world above it, as is
// the Where game's card: each keeps its own, the map gets the larger (the
// sheet closing as the game opens mustn't take the game's room away).
const bottomRooms = { sheet: 0, game: 0 };
function setBottomRoom(from: keyof typeof bottomRooms, pixels: number) {
  bottomRooms[from] = pixels;
  worldMap.setBottomRoom(Math.max(bottomRooms.sheet, bottomRooms.game));
}
const sheet = setUpSheet(panelElement, (covered) => setBottomRoom('sheet', covered));

const panelMenu = setUpPanelMenu(
  document.querySelector<HTMLButtonElement>('.panel__more')!,
  document.querySelector<HTMLElement>('#panel-menu')!,
  { onOpen: () => sheet.expand(), onNoRoom: () => sheet.raise() },
);

const worldMap = createMap(mapElement, (point) => {
  // During the quiz a tap could give an answer away.
  if (quizOpen) return;
  // In "Where is this weather?" a tap is the guess: the game draws its pin.
  if (whereGame) {
    worldMap.clearMarker();
    whereGame.pick(point);
    return;
  }
  void loadWeather(point);
  worldMap.revealMarker(panelCoveredArea());
});

// Using the map lowers the phone sheet out of the way (sheet.ts).
worldMap.onUserMove(() => sheet.collapse());

// Map layers (the button by My location): the rain radar or the weather
// symbols, one at a time, picked from a small menu that closes after a
// choice, on Escape or a click elsewhere. The button is filled while one is
// on (their own code sets each item's aria-pressed).
const layersButton = document.querySelector<HTMLButtonElement>('#layers-button')!;
const layersMenu = document.querySelector<HTMLElement>('#layers-menu')!;
const layerItems = [...layersMenu.querySelectorAll<HTMLButtonElement>('button')];
function showLayersMenu(open: boolean) {
  layersMenu.hidden = !open;
  layersButton.setAttribute('aria-expanded', String(open));
  if (open) layerItems[0].focus();
}
layersButton.addEventListener('click', () => showLayersMenu(layersMenu.hidden));
layersMenu.addEventListener('click', () => showLayersMenu(false));
layersMenu.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  showLayersMenu(false);
  layersButton.focus();
});
document.addEventListener('click', (event) => {
  const target = event.target as Node;
  if (!layersMenu.hidden && !layersMenu.contains(target) && !layersButton.contains(target)) {
    showLayersMenu(false);
  }
});
const pressed = (item: HTMLButtonElement) => item.getAttribute('aria-pressed') === 'true';
for (const item of layerItems) {
  new MutationObserver(() => {
    // One at a time: turning one on turns the other off.
    if (pressed(item))
      layerItems
        .filter((other) => other !== item && pressed(other))
        .forEach((other) => other.click());
    layersButton.classList.toggle('is-on', layerItems.some(pressed));
  }).observe(item, { attributes: true, attributeFilter: ['aria-pressed'] });
}

// The rain radar's code loads right after start-up, not with it (the radar
// is off by default; this keeps the start-up code in its size budget). A
// press of the button in that moment is kept and handled once it's ready.
const radarButton = document.querySelector<HTMLButtonElement>('#radar-button')!;
let radarPressedEarly = false;
const pressedEarly = () => (radarPressedEarly = !radarPressedEarly);
radarButton.addEventListener('click', pressedEarly);
void import('./radar/radar').then(
  ({ setUpRainRadar }) => {
    radarButton.removeEventListener('click', pressedEarly);
    setUpRainRadar(
      worldMap.map,
      radarButton,
      // Shares the message line under the search box with "My location".
      document.querySelector<HTMLElement>('#locate-message')!,
      {
        root: document.querySelector<HTMLElement>('.radar-bar')!,
        play: document.querySelector<HTMLButtonElement>('.radar-bar__play')!,
        slider: document.querySelector<HTMLInputElement>('.radar-bar__slider')!,
        time: document.querySelector<HTMLElement>('.radar-bar__time')!,
      },
    );
    if (radarPressedEarly) radarButton.click();
  },
  () => undefined,
);

// The 1980s skin's game map (retro-map/): follows the skin from now on.
void import('./retro-map/layer').then(({ followSkin }) => followSkin(worldMap.map));
// …and its pixel emoji (eighties-emoji.ts).
void import('./eighties-emoji').then(({ followSkin }) => followSkin());

setUpLocateButton(
  document.querySelector<HTMLButtonElement>('#locate-button')!,
  document.querySelector<HTMLElement>('#locate-message')!,
  (position) => {
    const point = { lat: position.lat, lng: normaliseLongitude(position.lng) };
    // A dot that stays there while other places are looked at.
    worldMap.showUserPosition(point);
    // Open the panel first, so the map knows how much space it takes.
    void loadWeather(point);
    worldMap.goTo(point, panelCoveredArea());
    noteJourney({ kind: 'task', id: 'locate' });
  },
);

const searchInput = document.querySelector<HTMLInputElement>('#search-input')!;
// The Edit favourites dialog's code loads the first time it's opened: few
// visits need it, and it keeps the start-up code in its size budget.
let favouritesEditor: Promise<FavouritesEditor> | undefined;
function openFavouritesEditor() {
  favouritesEditor ??= import('./favourites/editor').then(({ setUpFavouritesEditor }) =>
    setUpFavouritesEditor(document.querySelector<HTMLDialogElement>('#favourites-editor')!, () => {
      // Back to the search box, which shows the list in its new order. Not
      // on phones: that would bring the keyboard up.
      if (!window.matchMedia('(pointer: coarse)').matches) searchInput.focus();
    }),
  );
  favouritesEditor.then(
    (editor) => editor.open(),
    // The code didn't load (offline, or a new version deployed): try again
    // on the next press.
    () => (favouritesEditor = undefined),
  );
}

setUpSearch(document.querySelector<HTMLElement>('#search')!, {
  onSelectPlace: (place) => {
    const point = {
      lat: place.latitude,
      lng: normaliseLongitude(place.longitude),
      name: placeLabel(place),
    };
    void loadWeather(point);
    worldMap.goTo(point, panelCoveredArea(), zoomForPlace(place));
    if (place.country_code)
      noteJourney({ kind: 'country', code: place.country_code.toUpperCase() });
    noteJourney({ kind: 'task', id: 'search' });
  },
  onSelectFavourite: (favourite) => {
    const point = { lat: favourite.lat, lng: favourite.lng, name: favourite.name };
    void loadWeather(point);
    worldMap.goTo(point, panelCoveredArea());
  },
  onEditFavourites: openFavouritesEditor,
  onSelectSauna: () => {
    const point = saunaPoint();
    void loadWeather(point);
    worldMap.goTo(point, panelCoveredArea(), SAUNA_ZOOM);
  },
  onSelectSanta: () => {
    const point = santaPoint();
    void loadWeather(point);
    worldMap.goTo(point, panelCoveredArea(), SANTA_ZOOM);
  },
  onRandomPlace: async () => {
    // The land map is fetched only now, the first time (a few KB). If it
    // can't load (offline), the button just does nothing this time.
    const module = await import('./places/random-place').catch(() => undefined);
    if (!module) return;
    const point = module.randomLandPoint();
    // Its name follows from Nominatim, as for a tapped point.
    void loadWeather(point);
    worldMap.goTo(point, panelCoveredArea(), RANDOM_PLACE_ZOOM);
    noteJourney({ kind: 'task', id: 'randomPlace' });
  },
});

// Far enough out to see where in the world a random place is.
const RANDOM_PLACE_ZOOM = 6;

// The weather symbols layer (layer/): loaded when first turned on, or
// after start-up if it was left on.
let weatherLayer: Promise<WeatherLayer> | undefined;
function loadWeatherLayer(): Promise<WeatherLayer> {
  weatherLayer ??= import('./layer/weather-layer').then(
    ({ setUpWeatherLayer }) =>
      setUpWeatherLayer({
        map: worldMap.map,
        button: document.querySelector<HTMLButtonElement>('#layer-button')!,
        bar: document.querySelector<HTMLElement>('.weather-bar')!,
        openPlace: (point) => {
          void loadWeather(point);
          worldMap.revealMarker(panelCoveredArea());
        },
      }),
    (error: unknown) => {
      // Offline, or a new version deployed: try again next time.
      weatherLayer = undefined;
      throw error;
    },
  );
  return weatherLayer;
}
document.querySelector('#layer-button')!.addEventListener('click', () => {
  loadWeatherLayer().then(
    (layer) => layer.toggle(),
    () => undefined,
  );
});
// "My squares" (journey/squares-layer.ts): loaded when first turned on.
let squaresLayer: Promise<{ toggle(): void }> | undefined;
document.querySelector('#squares-button')!.addEventListener('click', (event) => {
  const button = event.currentTarget as HTMLButtonElement;
  squaresLayer ??= import('./journey/squares-layer').then(({ setUpSquaresLayer }) =>
    setUpSquaresLayer(worldMap.map, button),
  );
  squaresLayer.then(
    (layer) => layer.toggle(),
    () => (squaresLayer = undefined),
  );
});
if ((readStored('weather-layer') as { on?: boolean } | undefined)?.on) {
  loadWeatherLayer().catch(() => undefined);
}
const pauseWeatherLayer = (paused: boolean) =>
  void weatherLayer?.then(
    (layer) => layer.setPaused(paused),
    () => undefined,
  );

// The temperature quiz (quiz/, loaded on demand): from ⋯ → Games or a
// link to #quiz (what a shared result points to).
let quizOpen = false;
// The place shown and its weather (for the level picture, journey/).
let shownWeather: { point: PickedPoint; forecast: Forecast } | undefined;
let shownWarnings: [PickedPoint, WarningsState] | undefined;
// Undefined air quality: it couldn't be loaded.
let shownAirQuality: [PickedPoint, AirQuality | undefined] | undefined;

// Quick view (quick-view/): the start place's weather on one screen, over
// the app, which loads the place underneath as usual; loaded on demand.
let quickView: QuickView | undefined;
function openQuickView(place: PickedPoint) {
  if (quickView) return;
  const root = document.documentElement;
  // Nothing of the map shows while its code loads.
  root.classList.add('quick-view-opening');
  void import('./quick-view/quick-view')
    .then(({ openQuickView }) => {
      const view = (quickView = openQuickView(place, {
        pieces: {
          hourStrip,
          renderWarnings,
          nowcast,
          airQualityGlance: fillAirQualityGlance,
          uv: { uvLevel, todaysUvPeak, sunProtectionWindow, uvBadge },
          load: {
            forecast: fetchForecast,
            airQuality: fetchAirQuality,
            warnings: fetchWarnings,
            position: getCurrentPosition,
          },
        },
        favourites: loadFavourites().map((favourite) => ({
          point: { lat: favourite.lat, lng: favourite.lng, name: favourite.name },
          name: displayName(favourite),
        })),
        // A favourite's page: the map at that place.
        onOpenMap(point) {
          if (currentPoint && samePlace(point, currentPoint)) return;
          void loadWeather(point, 'replace');
          worldMap.goTo(point, panelCoveredArea());
        },
        onClose() {
          quickView = undefined;
          // The place's own address again, so a reload shows the map.
          if (currentPoint) updateAddress(currentPoint, 'replace');
        },
        onSettings: () => document.querySelector<HTMLButtonElement>('#settings-button')!.click(),
      }));
      if (shownWeather) view.showForecast(shownWeather.point, shownWeather.forecast);
      if (shownWarnings) view.showWarnings(...shownWarnings);
      if (shownAirQuality) view.showAirQuality(...shownAirQuality);
    })
    .finally(() => root.classList.remove('quick-view-opening'));
}
function openQuiz() {
  closePanel();
  quizOpen = true;
  // Nearby temperatures would give the answers away.
  pauseWeatherLayer(true);
  void import('./quiz/quiz').then(
    ({ openQuiz: open }) =>
      open({
        dialog: document.querySelector<HTMLDialogElement>('#quiz')!,
        // Like a place picked anywhere else in the app: one flight, nothing after.
        goTo: (point, covered) => worldMap.goTo(point, covered, RANDOM_PLACE_ZOOM),
        showWeather: (point) => {
          void loadWeather(point);
          worldMap.goTo(point, panelCoveredArea(), RANDOM_PLACE_ZOOM);
        },
        placeName: (lat, lng) => placeNames().then((names) => names.placeNameAt(lat, lng)),
        onClose: () => {
          quizOpen = false;
          pauseWeatherLayer(false);
          if (window.location.hash === '#quiz') {
            history.replaceState(null, '', window.location.pathname + window.location.search);
          }
          if (!currentPoint) worldMap.clearMarker();
        },
      }),
    () => {
      quizOpen = false;
      pauseWeatherLayer(false);
    },
  );
}
document.querySelector('.panel__quiz')!.addEventListener('click', openQuiz);
if (window.location.hash === '#quiz') openQuiz();

// "Where is this weather?" (quiz/where.ts, loaded on demand): the quiz
// turned round, from ⋯ → Games or a link to #where. Map taps are its guesses.
const whereDialog = document.querySelector<HTMLDialogElement>('#where')!;
let whereGame: { pick(point: PickedPoint): void } | undefined;
let whereOpening = false;
function openWhere() {
  if (whereGame || whereOpening) return;
  closePanel();
  worldMap.clearMarker();
  whereOpening = true;
  // Nearby temperatures would give the answers away.
  pauseWeatherLayer(true);
  void import('./quiz/where')
    .then(
      ({ openWhere: open }) => {
        whereGame = open({
          dialog: whereDialog,
          map: worldMap.map,
          showWeather: (point) => {
            void loadWeather(point);
            worldMap.goTo(point, panelCoveredArea(), RANDOM_PLACE_ZOOM);
          },
          placeName: (lat, lng) => placeNames().then((names) => names.placeNameAt(lat, lng)),
          setBottomRoom: (pixels) => setBottomRoom('game', pixels),
          onClose: () => {
            whereGame = undefined;
            pauseWeatherLayer(false);
            if (window.location.hash === '#where') {
              history.replaceState(null, '', window.location.pathname + window.location.search);
            }
          },
        });
      },
      () => pauseWeatherLayer(false),
    )
    .finally(() => (whereOpening = false));
}
document.querySelector('.panel__where')!.addEventListener('click', openWhere);
if (window.location.hash === '#where') openWhere();

// The balloon (balloon/, loaded on demand): launched from the ⋯ menu at the
// place shown, or a shared flight from a #balloon= link.
const balloonDialog = document.querySelector<HTMLDialogElement>('#balloon')!;
const balloonLink = (hash: string) => hash.startsWith('#balloon=');
function openBalloon(target: PickedPoint | string) {
  void import('./balloon/balloon').then(
    ({ openBalloon: open }) => {
      closePanel();
      open(
        {
          dialog: balloonDialog,
          map: worldMap.map,
          placeName: (lat, lng) => placeNames().then((names) => names.placeNameAt(lat, lng)),
          onClose: () => {
            if (balloonLink(window.location.hash)) {
              history.replaceState(null, '', window.location.pathname + window.location.search);
            }
          },
        },
        target,
      );
    },
    () => undefined,
  );
}
document.querySelector('.panel__balloon')!.addEventListener('click', () => {
  if (currentPoint) openBalloon(currentPoint);
});
if (balloonLink(window.location.hash)) openBalloon(window.location.hash);

/** How much of the map the panel hides: a bottom sheet, or a side panel. */
function panelCoveredArea(): CoveredArea {
  const rect = panelElement.getBoundingClientRect();
  const isBottomSheet = rect.bottom >= window.innerHeight - 1 && rect.left <= 1;
  return isBottomSheet
    ? { right: 0, bottom: rect.height }
    : { right: window.innerWidth - rect.left, bottom: 0 };
}

function closePanel() {
  inFlight?.abort();
  currentPoint = undefined;
  shownAt = undefined;
  panelMenu.close();
  panel.hide();
  favouriteButton.hide();
  showActions();
  worldMap.clearMarker();
  document.title = APP_TITLE;
}

/**
 * How a new place changes the address: a new Back step ('push', for places
 * the user picks), the same step ('replace', on page load), or none (it
 * came from the address).
 */
type AddressChange = 'push' | 'replace' | 'none';

function updateAddress(point: PickedPoint, change: AddressChange) {
  const hash = placeHash(point);
  if (change === 'none' || window.location.hash === hash) return;
  if (change === 'push') history.pushState(null, '', hash);
  else history.replaceState(null, '', hash);
}

/**
 * Loads and shows the weather at `point`. A refresh (`quiet`) is newer
 * weather for the place already shown: no loading state, and if it fails
 * the older weather stays (its "Updated" time says how old it is).
 */
async function loadWeather(
  point: PickedPoint,
  address: AddressChange = 'push',
  { quiet = false } = {},
) {
  // A place's weather asked for (search, favourites, My location, a link…)
  // ends the quiz: no weather panel under it (issue #137).
  if (quizOpen) {
    quizOpen = false;
    document.querySelector<HTMLDialogElement>('#quiz')!.close();
  }
  if (whereDialog.open) whereDialog.close();
  inFlight?.abort();
  const controller = new AbortController();
  inFlight = controller;
  // A new place: a tall phone sheet comes back to half, so the map shows it.
  if (!quiet) sheet.settle();
  currentPoint = point;
  updateAddress(point, address);
  // Bookmarks and the history list name the place.
  document.title = `${point.name ?? formatCoordinates(point.lat, point.lng)} · ${APP_NAME}`;

  // A tapped point (or My location) gets its place name a moment later.
  if (!point.name && !quiet) void showPlaceName(point, controller.signal);

  if (!quiet) {
    balloonDialog.close();
    panelMenu.close();
    panel.showLoading(point);
    favouriteButton.showFor(point);
    // Those that draw from the weather come back once it's here.
    showActions(point);
  }

  // Both requests start at once; air quality must not slow down the weather.
  const forecastRequest = fetchForecast(point.lat, point.lng, controller.signal);
  const airQualityRequest = fetchAirQuality(point.lat, point.lng, controller.signal);
  // Sea weather too; most places have none (inland), which is no error.
  const marineRequest = fetchMarine(point.lat, point.lng, controller.signal);
  // Handled below; this stops an "unhandled rejection" if the forecast fails first.
  airQualityRequest.catch(() => {});
  marineRequest.catch(() => {});

  let forecast;
  try {
    forecast = await forecastRequest;
    if (quiet) panel.refreshForecast(point, forecast);
    else panel.showForecast(point, forecast);
    shownAt = forecast.fetchedAt;
    shownWeather = { point, forecast };
    quickView?.showForecast(point, forecast);
    showActions(point, forecast);
    shownOffline = forecast.offline === true;
    // A place looked at counts towards the level (not a quiet refresh).
    if (!quiet) {
      noteJourney({ kind: 'place', lat: point.lat, lng: point.lng, forecast });
    }
  } catch (error) {
    if (controller.signal.aborted || quiet) return;
    const message =
      error instanceof WeatherError
        ? error.message
        : t('Something went wrong loading the weather.');
    panel.showError(point, message);
    return;
  }

  // A failed sea request just leaves the section out (a refresh keeps it).
  marineRequest.then(
    (marine) => {
      if (controller.signal.aborted) return;
      panel.showMarine(marine);
      // The waves count for a badge too (journey/award.ts).
      if (marine && !quiet) noteJourney({ kind: 'sea', waves: marine.current.wave_height ?? 0 });
    },
    () => {
      if (!controller.signal.aborted && !quiet) panel.showMarine(null);
    },
  );

  // Warnings need the place's time zone (from the forecast) to pick the
  // service. Like air quality, they're extra: a failure is shown, not fatal.
  void fetchWarnings(point.lat, point.lng, forecast.timezone, controller.signal).then(
    (warnings) => {
      if (controller.signal.aborted) return;
      shownWarnings = [point, warnings ?? 'not-covered'];
      panel.showWarnings(shownWarnings[1]);
      quickView?.showWarnings(...shownWarnings);
    },
    () => {
      if (controller.signal.aborted || quiet) return;
      shownWarnings = [point, 'failed'];
      panel.showWarnings('failed');
      quickView?.showWarnings(...shownWarnings);
    },
  );

  // Finland: Fintraffic's road conditions on the nearest main road. Extra
  // too: a failure just leaves the line out. Its code loads only for places
  // in Finland.
  if (inFinland(forecast.timezone)) {
    import('./roads/digitraffic')
      .then(({ fetchRoadConditions }) => fetchRoadConditions(point.lat, point.lng))
      .then(
        (roads) => {
          if (!controller.signal.aborted) panel.showRoads(roads);
        },
        () => {
          if (!controller.signal.aborted && !quiet) panel.showRoads('failed');
        },
      );
  }

  // Air quality is extra: if only it fails, the weather stays and the
  // section just says it's unavailable (a refresh keeps the older values).
  try {
    const airQuality = await airQualityRequest;
    if (controller.signal.aborted) return;
    panel.showAirQuality(airQuality);
    shownAirQuality = [point, airQuality];
    quickView?.showAirQuality(...shownAirQuality);
  } catch {
    if (controller.signal.aborted || quiet) return;
    panel.showAirQualityUnavailable();
    shownAirQuality = [point, undefined];
    quickView?.showAirQuality(...shownAirQuality);
  }
}

/** The place name lookup (places/reverse.ts), loaded on the first tap: start-up size. */
function placeNames() {
  return import('./places/reverse');
}

/**
 * Looks up the name of a point that has none ("Espoo, Finland") and shows
 * it: panel title, page title, address. The weather never waits for it,
 * and without a name (at sea, or a failure) the coordinates stay.
 */
async function showPlaceName(point: PickedPoint, signal: AbortSignal) {
  // No code to load (offline, or a new version deployed): the coordinates stay.
  const names = await placeNames().catch(() => undefined);
  if (!names) return;
  const name = await names.placeNameAt(point.lat, point.lng, signal);
  const country = names.countryCodeAt(point.lat, point.lng);
  if (country && !signal.aborted) noteJourney({ kind: 'country', code: country });
  if (!name || signal.aborted || currentPoint !== point) return;
  // The same point object: the favourite, share and start place buttons
  // read its name when pressed.
  point.name = name;
  updateAddress(point, 'replace');
  document.title = `${name} · ${APP_NAME}`;
  panel.showName(point);
}

// Weather left open goes stale: a phone brings the app back from the
// background hours later with the morning's forecast. Refresh it when the
// page is shown again, or while it stays open, once it's this old.
const REFRESH_AFTER_MS = 15 * 60 * 1000;
const REFRESH_CHECK_MS = 60 * 1000;
function refreshIfOld() {
  if (!currentPoint || shownAt === undefined || document.hidden) return;
  if (Date.now() - shownAt < REFRESH_AFTER_MS) return;
  // Only one try per age: a failed refresh waits for the next interval.
  shownAt = Date.now() - REFRESH_AFTER_MS + REFRESH_CHECK_MS * 5;
  void loadWeather(currentPoint, 'none', { quiet: true });
}

document.addEventListener('visibilitychange', refreshIfOld);
window.setInterval(refreshIfOld, REFRESH_CHECK_MS);
// Back online after showing saved weather: get the newest at once.
window.addEventListener('online', () => {
  if (currentPoint && shownOffline) void loadWeather(currentPoint, 'none', { quiet: true });
});

// Back and Forward between places, or an address edited by hand.
window.addEventListener('hashchange', () => {
  const linked = placeFromHash(window.location.hash);
  // Another address (Back, a link) leaves Quick view.
  if (window.location.hash !== QUICK_VIEW_HASH) quickView?.close();
  if (linked) {
    if (currentPoint && samePlace(linked, currentPoint)) return;
    void loadWeather(linked, 'none');
    worldMap.goTo(linked, panelCoveredArea());
  } else if (window.location.hash === QUICK_VIEW_HASH) {
    const start = loadStartPlace();
    if (!start) return;
    if (!currentPoint || !samePlace(start, currentPoint)) {
      void loadWeather(start, 'none');
      worldMap.goTo(start, panelCoveredArea());
    }
    openQuickView(start);
  } else if (window.location.hash.startsWith('#sync=')) {
    startSync(window.location.hash);
  } else if (window.location.hash === '#quiz') {
    openQuiz();
  } else if (window.location.hash === '#where') {
    openWhere();
  } else if (balloonLink(window.location.hash)) {
    openBalloon(window.location.hash);
  } else if (window.location.hash === '' && currentPoint) {
    // Back to the plain map. (Other hashes, like #about, leave it alone.)
    closePanel();
  }
});

// Open at a place in the address (a shared link or a bookmark); otherwise
// at the user's start place, if they chose one; otherwise the map shows the
// whole world. Never the user's location: that is only asked for when they
// press "My location".
// Sync (sync/, opt-in): loaded only while it's on, or for a sync link
// (#sync=…), which is taken out of the address at once: it holds the key.
function startSync(hash: string) {
  if (hash.startsWith('#sync=')) history.replaceState(null, '', location.pathname);
  void import('./sync/start').then((sync) => sync.start(hash));
}
if (location.hash.startsWith('#sync=') || readStored('sync')) startSync(location.hash);

const linkedPlace = placeFromHash(window.location.hash);
// Not under the quiz (a link to #quiz): its places need the map to themselves.
// Nor for a link to the advent calendar: the start place would replace
// #advent in the address before the calendar (loaded later) sees it.
const startPlace =
  linkedPlace ??
  (quizOpen ||
  balloonLink(window.location.hash) ||
  // A friend's drift, maze or slalom run, the advent calendar, a guide
  // page's link to a feature: opened by their buttons' code
  // (drift-button.ts, …, feature-link.ts), loaded right after start-up.
  /^#(drift=|maze=|slalom=|advent$|where$|ski-wax(&|$)|past-weather(&|$)|radar$|daily-drift$)/.test(
    window.location.hash,
  )
    ? undefined
    : loadStartPlace());
// Quick view: at #homescreen, or opening with no address of its own when
// Settings (Automatic: from the home screen icon) says so. Never for a link.
const quickAtStart =
  !linkedPlace &&
  (window.location.hash === QUICK_VIEW_HASH || (!window.location.hash && startsInQuickView()));
if (startPlace) {
  if (quickAtStart) openQuickView(startPlace);
  // Panel first, so the map knows how much of the screen it covers.
  void loadWeather(startPlace, linkedPlace || quickAtStart ? 'none' : 'replace');
  worldMap.startAt(startPlace, panelCoveredArea);
}
