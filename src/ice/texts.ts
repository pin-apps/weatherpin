// The lake ice line's texts, in every language the app speaks, side by
// side (a missing one won't compile). Loaded with it, for places in Finland.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  line: {
    en: 'Lake ice {ice} · {site}, {distance} away, measured {date}',
    fi: 'Järven jää {ice} · {site}, {distance} päässä, mitattu {date}',
    sv: 'Is på sjön {ice} · {site}, {distance} bort, uppmätt {date}',
    nb: 'Is på vannet {ice} · {site}, {distance} unna, målt {date}',
  },
  weak: {
    en: 'too weak to measure',
    fi: 'liian heikkoa mitattavaksi',
    sv: 'för svag för att mätas',
    nb: 'for svak til å måles',
  },
  none: { en: 'none', fi: 'ei jäätä', sv: 'ingen', nb: 'ingen' },
  note: {
    en: 'Measured at one spot: elsewhere on the lake the ice can be much thinner. Never judge from this whether ice is safe.',
    fi: 'Mitattu yhdestä kohdasta: muualla järvellä jää voi olla paljon ohuempaa. Älä koskaan päättele tästä, onko jää turvallinen.',
    sv: 'Uppmätt på ett ställe: på andra håll på sjön kan isen vara mycket tunnare. Bedöm aldrig utifrån detta om isen är säker.',
    nb: 'Målt på ett sted: andre steder på vannet kan isen være mye tynnere. Vurder aldri ut fra dette om isen er trygg.',
  },
  credit: { en: 'Ice:', fi: 'Jää:', sv: 'Is:', nb: 'Is:' },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** The text in the app's language, with {placeholders} filled in. */
export function s(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
