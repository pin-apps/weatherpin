// The weather snail's texts, in every language the app speaks, side by
// side (a missing one won't compile). Loaded with the card, only when
// it's opened. scripts/check-i18n.mjs checks each text's {placeholders}.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  rhyme: {
    en: 'Snail, snail, show your horns: will tomorrow be fair?',
    fi: 'Etana, etana, näytä sarves, onko huomenna pouta?',
    sv: 'Snigel, snigel, visa dina horn, blir det uppehåll i morgon?',
    nb: 'Snegle, snegle, vis dine horn, blir det opphold i morgen?',
  },
  say: {
    en: 'Say the rhyme',
    fi: 'Lausu loru',
    sv: 'Säg ramsan',
    nb: 'Si regla',
  },
  both: {
    en: 'Fair weather tomorrow!',
    fi: 'Huomenna on pouta!',
    sv: 'Uppehåll i morgon!',
    nb: 'Opphold i morgen!',
  },
  one: {
    en: 'Tomorrow, maybe',
    fi: 'Huomenna ehkä',
    sv: 'I morgon kanske',
    nb: 'I morgen kanskje',
  },
  none: {
    en: 'Rain tomorrow',
    fi: 'Huomenna sataa',
    sv: 'Regn i morgon',
    nb: 'Regn i morgen',
  },
  unknown: {
    en: 'The snail keeps quiet',
    fi: 'Etana on hiljaa',
    sv: 'Snigeln tiger',
    nb: 'Sneglen tier',
  },
  snailBoth: {
    en: 'The snail shows both its horns.',
    fi: 'Etana näyttää molemmat sarvensa.',
    sv: 'Snigeln visar båda sina horn.',
    nb: 'Sneglen viser begge hornene sine.',
  },
  snailOne: {
    en: 'The snail shows just one horn.',
    fi: 'Etana näyttää vain yhden sarven.',
    sv: 'Snigeln visar bara ett horn.',
    nb: 'Sneglen viser bare ett horn.',
  },
  snailNone: {
    en: 'The snail stays inside its shell.',
    fi: 'Etana pysyy kuorensa sisällä.',
    sv: 'Snigeln stannar inne i sitt skal.',
    nb: 'Sneglen blir inne i huset sitt.',
  },
  forecastChance: {
    en: 'The forecast for tomorrow: up to {chance} chance of rain or snow.',
    fi: 'Huomisen ennuste: sateen todennäköisyys enintään {chance}.',
    sv: 'Prognosen för i morgon: upp till {chance} risk för regn eller snö.',
    nb: 'Varselet for i morgen: opptil {chance} sjanse for regn eller snø.',
  },
  noForecast: {
    en: "There's no forecast for tomorrow, so the snail stays in.",
    fi: 'Huomiselle ei ole ennustetta, joten etana pysyy sisällä.',
    sv: 'Det finns ingen prognos för i morgon, så snigeln stannar inne.',
    nb: 'Det finnes ikke noe varsel for i morgen, så sneglen blir inne.',
  },
  lore: {
    en: "A children's rhyme, just for fun. This snail peeks at the forecast: real snails come out when it's damp.",
    fi: 'Lastenloru huvin vuoksi. Tämä etana kurkistaa ennustetta: oikeat etanat tulevat esiin kostealla säällä.',
    sv: 'En barnramsa på skoj. Den här snigeln tjuvkikar på prognosen: riktiga sniglar kommer fram när det är fuktigt.',
    nb: 'En barneregle på moro. Denne sneglen kikker på varselet: ekte snegler kommer fram når det er fuktig.',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

export function s(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
