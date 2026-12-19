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
  warningLead: {
    en: 'Not a safety check.',
    fi: 'Ei kerro, onko jää turvallinen.',
    sv: 'Inget besked om att isen är säker.',
    nb: 'Ikke en sjekk av om isen er trygg.',
  },
  short: {
    en: 'One spot on one day: ice is often much thinner elsewhere.',
    fi: 'Yksi mittauskohta yhtenä päivänä: muualla jää on usein paljon ohuempaa.',
    sv: 'En mätplats en dag: på andra håll är isen ofta mycket tunnare.',
    nb: 'Ett målested én dag: andre steder er isen ofte mye tynnere.',
  },
  more: {
    en: 'More about ice safety',
    fi: 'Lisää jään turvallisuudesta',
    sv: 'Mer om säkerhet på isen',
    nb: 'Mer om sikkerhet på isen',
  },
  warning: {
    en: 'This is one measured spot on the day shown. Ice changes from day to day and is often much thinner elsewhere: near shores, reeds, inlets, outlets and bridges, over currents and under snow. Never decide from this whether ice will hold you: check it yourself as you go, and carry ice claws.',
    fi: 'Tämä on yksi mittauskohta näytettynä päivänä. Jää muuttuu päivästä toiseen ja on usein paljon ohuempaa muualla: rannoilla, kaislikoissa, salmissa, joensuissa ja siltojen lähellä, virtapaikoissa ja lumen alla. Älä koskaan päättele tästä, kantaako jää: tarkista se itse kulkiessasi ja pidä mukana naskalit.',
    sv: 'Det här är en mätplats den dag som visas. Isen ändras från dag till dag och är ofta mycket tunnare på andra håll: nära stränder, vass, in- och utlopp och broar, över strömmar och under snö. Avgör aldrig utifrån detta om isen bär: kontrollera den själv medan du går, och ha isdubbar med dig.',
    nb: 'Dette er ett målested den dagen som vises. Isen endrer seg fra dag til dag og er ofte mye tynnere andre steder: nær land, siv, innløp, utløp og bruer, over strøm og under snø. Avgjør aldri ut fra dette om isen bærer: sjekk den selv underveis, og ha med ispigger.',
  },
  weakWarning: {
    en: 'Ice too weak to measure won’t hold anyone: stay off ice like this.',
    fi: 'Mittaamiseen liian heikko jää ei kanna ketään: älä mene tällaiselle jäälle.',
    sv: 'Is som är för svag för att mätas bär ingen: gå inte ut på sådan is.',
    nb: 'Is som er for svak til å måles, bærer ingen: hold deg unna slik is.',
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
