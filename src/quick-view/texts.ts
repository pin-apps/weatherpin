// Quick view's texts, in every language the app speaks, side by side (a
// missing one won't compile). Loaded with the view, only when it opens.
// scripts/check-i18n.mjs checks each text's {placeholders}.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  title: {
    en: 'Quick view',
    fi: 'Pikanäkymä',
    sv: 'Snabbvy',
    nb: 'Hurtigvisning',
  },
  startPlace: {
    en: 'Start place',
    fi: 'Aloituspaikka',
    sv: 'Startplats',
    nb: 'Startsted',
  },
  here: {
    en: 'Where you are',
    fi: 'Missä olet',
    sv: 'Där du är',
    nb: 'Der du er',
  },
  hereKind: {
    en: 'Your location',
    fi: 'Sijaintisi',
    sv: 'Din plats',
    nb: 'Din posisjon',
  },
  hereButton: {
    en: 'Weather where I am',
    fi: 'Sää sijainnissani',
    sv: 'Vädret där jag är',
    nb: 'Været der jeg er',
  },
  showHere: {
    en: '📍 Show the weather where I am',
    fi: '📍 Näytä sää sijainnissani',
    sv: '📍 Visa vädret där jag är',
    nb: '📍 Vis været der jeg er',
  },
  hereNote: {
    en: 'Your location is asked for only when you press the button, and not saved.',
    fi: 'Sijaintiasi kysytään vain, kun painat painiketta, eikä sitä tallenneta.',
    sv: 'Din plats efterfrågas bara när du trycker på knappen och sparas inte.',
    nb: 'Posisjonen din spørres om bare når du trykker på knappen, og lagres ikke.',
  },
  favourite: {
    en: 'Favourite',
    fi: 'Suosikki',
    sv: 'Favorit',
    nb: 'Favoritt',
  },
  places: {
    en: 'Your places',
    fi: 'Paikkasi',
    sv: 'Dina platser',
    nb: 'Stedene dine',
  },
  previous: {
    en: 'Previous place: {place}',
    fi: 'Edellinen paikka: {place}',
    sv: 'Föregående plats: {place}',
    nb: 'Forrige sted: {place}',
  },
  previousNone: {
    en: 'Previous place',
    fi: 'Edellinen paikka',
    sv: 'Föregående plats',
    nb: 'Forrige sted',
  },
  next: {
    en: 'Next place: {place}',
    fi: 'Seuraava paikka: {place}',
    sv: 'Nästa plats: {place}',
    nb: 'Neste sted: {place}',
  },
  nextNone: {
    en: 'Next place',
    fi: 'Seuraava paikka',
    sv: 'Nästa plats',
    nb: 'Neste sted',
  },
  highLow: {
    en: 'High {high}, low {low}',
    fi: 'Ylin {high}, alin {low}',
    sv: 'Högst {high}, lägst {low}',
    nb: 'Høyest {high}, lavest {low}',
  },
  uvToday: {
    en: 'UV today',
    fi: 'UV tänään',
    sv: 'UV i dag',
    nb: 'UV i dag',
  },
  nextDays: {
    en: 'Next days',
    fi: 'Tulevat päivät',
    sv: 'De närmaste dagarna',
    nb: 'De neste dagene',
  },
  openMap: {
    en: 'Open the map',
    fi: 'Avaa kartta',
    sv: 'Öppna kartan',
    nb: 'Åpne kartet',
  },
  settings: {
    en: 'Settings',
    fi: 'Asetukset',
    sv: 'Inställningar',
    nb: 'Innstillinger',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** The text in the app's language, with {placeholders} filled in. */
export function s(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
