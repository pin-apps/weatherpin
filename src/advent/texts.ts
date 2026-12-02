// The advent calendar's texts, in every language the app speaks, side by
// side (a missing one won't compile). Loaded with the calendar, only when
// it's opened. scripts/check-i18n.mjs checks each text's {placeholders}.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  intro: {
    en: 'A door a day until Christmas Eve: a winter weather fact from somewhere on Earth, and a daily joke.',
    fi: 'Luukku päivässä jouluaattoon asti: talvinen säätieto jostain päin maailmaa ja päivän vitsi.',
    sv: 'En lucka om dagen fram till julafton: ett vinterväderfakta från någonstans på jorden och dagens skämt.',
    nb: 'En luke om dagen fram til julaften: et vintervær-fakta fra et sted på jorda og dagens vits.',
  },
  door: {
    en: 'Door {n}',
    fi: 'Luukku {n}',
    sv: 'Lucka {n}',
    nb: 'Luke {n}',
  },
  doorOpened: {
    en: 'Door {n}, opened',
    fi: 'Luukku {n}, avattu',
    sv: 'Lucka {n}, öppnad',
    nb: 'Luke {n}, åpnet',
  },
  doorLater: {
    en: 'Door {n} opens on {date}',
    fi: 'Luukku {n} aukeaa {date}',
    sv: 'Lucka {n} öppnas {date}',
    nb: 'Luke {n} åpnes {date}',
  },
  back: {
    en: 'All doors',
    fi: 'Kaikki luukut',
    sv: 'Alla luckor',
    nb: 'Alle luker',
  },
  showMe: {
    en: 'Show me: {place}',
    fi: 'Näytä: {place}',
    sv: 'Visa mig: {place}',
    nb: 'Vis meg: {place}',
  },
  joke: {
    en: 'Daily joke',
    fi: 'Päivän vitsi',
    sv: 'Dagens skämt',
    nb: 'Dagens vits',
  },
  answer: {
    en: 'Show the answer',
    fi: 'Näytä vastaus',
    sv: 'Visa svaret',
    nb: 'Vis svaret',
  },
  sound: {
    en: 'Sound',
    fi: 'Äänet',
    sv: 'Ljud',
    nb: 'Lyd',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** A calendar text in the app's language, with {placeholders} filled in. */
export function a(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}
