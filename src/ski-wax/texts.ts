// The ski wax row's texts, in every language the app speaks, side by side
// (a missing one won't compile). Loaded with the row, after start-up.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  title: {
    en: 'Ski wax today',
    fi: 'Suksivoide tänään',
    sv: 'Skidvalla i dag',
    nb: 'Skismøring i dag',
  },
  classic: { en: 'Classic', fi: 'Perinteinen', sv: 'Klassiskt', nb: 'Klassisk' },
  skate: { en: 'Skate', fi: 'Luistelu', sv: 'Fristil', nb: 'Skøyting' },
  gripCold: {
    en: 'grip wax below {limit} (often green)',
    fi: 'pitovoide alle {limit} (usein vihreä)',
    sv: 'fästvalla under {limit} (ofta grön)',
    nb: 'festevoks under {limit} (ofte grønn)',
  },
  gripBlue: {
    en: 'grip wax {range} (often blue)',
    fi: 'pitovoide {range} (usein sininen)',
    sv: 'fästvalla {range} (ofta blå)',
    nb: 'festevoks {range} (ofte blå)',
  },
  gripViolet: {
    en: 'grip wax {range} (often violet)',
    fi: 'pitovoide {range} (usein violetti)',
    sv: 'fästvalla {range} (ofta lila)',
    nb: 'festevoks {range} (ofte fiolett)',
  },
  gripWet: {
    en: 'wet-snow grip wax {range} (often red)',
    fi: 'märän lumen pitovoide {range} (usein punainen)',
    sv: 'fästvalla för blöt snö {range} (ofta röd)',
    nb: 'festevoks for våt snø {range} (ofte rød)',
  },
  gripKlister: {
    en: 'klister',
    fi: 'pitoklisteri',
    sv: 'klister',
    nb: 'klister',
  },
  gripIcy: {
    en: 'icy track: blue klister',
    fi: 'jäinen latu: sininen klisteri',
    sv: 'isigt spår: blå klister',
    nb: 'isete løype: blå klister',
  },
  glideCold: {
    en: 'glide wax for cold snow',
    fi: 'luistovoide kylmälle kelille',
    sv: 'glidvalla för kallt före',
    nb: 'glidvoks for kaldt føre',
  },
  glideMedium: {
    en: 'glide wax for medium cold',
    fi: 'luistovoide välikelille',
    sv: 'glidvalla för mellanföre',
    nb: 'glidvoks for mellomføre',
  },
  glideWarm: {
    en: 'glide wax for warm snow',
    fi: 'luistovoide lämpimälle kelille',
    sv: 'glidvalla för varmt före',
    nb: 'glidvoks for varmt føre',
  },
  nextDays: {
    en: 'Next 3 days',
    fi: 'Seuraavat 3 päivää',
    sv: 'De närmaste 3 dagarna',
    nb: 'De neste 3 dagene',
  },
  day: {
    en: '{day} · daytime about {temperature}',
    fi: '{day} · päivällä noin {temperature}',
    sv: '{day} · dagtid cirka {temperature}',
    nb: '{day} · på dagtid omtrent {temperature}',
  },
  note: {
    en: 'A rule of thumb from the forecast’s air temperature, not a measurement. Colours vary by brand: go by the temperature on the tin. On an icy or old track, use klister.',
    fi: 'Nyrkkisääntö ennusteen ilman lämpötilasta, ei mittaus. Värit vaihtelevat merkeittäin: katso purkin lämpötila-alue. Jäisellä tai vanhalla ladulla klisteri.',
    sv: 'En tumregel utifrån prognosens lufttemperatur, ingen mätning. Färgerna varierar mellan märken: gå efter temperaturen på burken. I isiga eller gamla spår: klister.',
    nb: 'En tommelfingerregel ut fra varselets lufttemperatur, ikke en måling. Fargene varierer mellom merker: se temperaturen på boksen. I isete eller gamle løyper: klister.',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** The text in the app's language, with {placeholders} filled in. */
export function s(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
