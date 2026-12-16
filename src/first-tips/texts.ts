// The first tips' texts, in every language the app speaks, side by side
// (a missing one won't compile). Loaded with the tips, only for new
// visitors. scripts/check-i18n.mjs checks each text's {placeholders} match.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  mapHint: {
    en: 'Tap anywhere on the map for its weather, or search for a place.',
    fi: 'Napauta mitä tahansa kohtaa kartalla nähdäksesi sen sään, tai hae paikkaa.',
    sv: 'Tryck var som helst på kartan för vädret där, eller sök efter en plats.',
    nb: 'Trykk hvor som helst på kartet for været der, eller søk etter et sted.',
  },
  title: {
    en: 'New here? A few quick tips',
    fi: 'Uusi täällä? Muutama pikavinkki',
    sv: 'Ny här? Några snabba tips',
    nb: 'Ny her? Noen raske tips',
  },
  favourite: {
    en: '☆ keeps a place in your favourites: tap the search box to see them all.',
    fi: '☆ tallentaa paikan suosikkeihisi: napauta hakukenttää nähdäksesi ne kaikki.',
    sv: '☆ sparar en plats bland dina favoriter: tryck på sökrutan för att se alla.',
    nb: '☆ lagrer et sted blant favorittene dine: trykk på søkefeltet for å se alle.',
  },
  more: {
    en: '⋯ More has the games and a postcard of the weather to share.',
    fi: '⋯ Lisää-valikosta löytyvät pelit ja jaettava sääpostikortti.',
    sv: '⋯ Mer har spelen och ett vykort med vädret att dela.',
    nb: '⋯ Mer har spillene og et postkort med været å dele.',
  },
  startHere: {
    en: '⌂ Start here, in ⋯ More, makes the app open at this place every time.',
    fi: '⌂ Aloita tästä (⋯ Lisää-valikossa) avaa sovelluksen aina tähän paikkaan.',
    sv: '⌂ Starta här (under ⋯ Mer) gör att appen alltid öppnas på den här platsen.',
    nb: '⌂ Start her (under ⋯ Mer) gjør at appen alltid åpnes på dette stedet.',
  },
  level: {
    en: 'Your level, up here, grows with points and badges as you explore the weather.',
    fi: 'Tasosi täällä ylhäällä kasvaa pisteistä ja merkeistä, kun tutkit säätä.',
    sv: 'Din nivå här uppe växer med poäng och märken när du utforskar vädret.',
    nb: 'Nivået ditt her oppe vokser med poeng og merker når du utforsker været.',
  },
  settings: {
    en: '⚙️ Settings: °C or °F, language, light or dark, colours, and these tips again.',
    fi: '⚙️ Asetukset: °C tai °F, kieli, vaalea tai tumma, värit ja nämä vinkit uudelleen.',
    sv: '⚙️ Inställningar: °C eller °F, språk, ljust eller mörkt, färger och de här tipsen igen.',
    nb: '⚙️ Innstillinger: °C eller °F, språk, lyst eller mørkt, farger og disse tipsene igjen.',
  },
  showMe: { en: 'Show me', fi: 'Näytä', sv: 'Visa mig', nb: 'Vis meg' },
  gotIt: { en: 'Got it', fi: 'Selvä', sv: 'Uppfattat', nb: 'Skjønner' },
  next: { en: 'Next', fi: 'Seuraava', sv: 'Nästa', nb: 'Neste' },
  done: { en: 'Done', fi: 'Valmis', sv: 'Klar', nb: 'Ferdig' },
  close: { en: 'Close', fi: 'Sulje', sv: 'Stäng', nb: 'Lukk' },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** A text in the app's language. */
export function ft(name: TextName): string {
  return TEXTS[name][currentLanguage()];
}
