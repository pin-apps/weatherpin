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
  highLow: {
    en: 'High {high}, low {low}',
    fi: 'Ylin {high}, alin {low}',
    sv: 'Högst {high}, lägst {low}',
    nb: 'Høyest {high}, lavest {low}',
  },
  nextHours: {
    en: 'Next hours',
    fi: 'Seuraavat tunnit',
    sv: 'De närmaste timmarna',
    nb: 'De neste timene',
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
