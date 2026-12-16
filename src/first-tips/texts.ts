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
    en: 'New here? Three quick tips',
    fi: 'Uusi täällä? Kolme pikavinkkiä',
    sv: 'Ny här? Tre snabba tips',
    nb: 'Ny her? Tre raske tips',
  },
  favourite: {
    en: '☆ keeps a place in your favourites: tap the search box to see them all.',
    fi: '☆ tallentaa paikan suosikkeihisi: napauta hakukenttää nähdäksesi ne kaikki.',
    sv: '☆ sparar en plats bland dina favoriter: tryck på sökrutan för att se alla.',
    nb: '☆ lagrer et sted blant favorittene dine: trykk på søkefeltet for å se alle.',
  },
  more: {
    en: '⋯ More has the games, a postcard to share and Start here, to open the app at this place.',
    fi: '⋯ Lisää-valikosta löytyvät pelit, jaettava postikortti ja Aloita tästä, jolla sovellus avautuu tähän paikkaan.',
    sv: '⋯ Mer har spelen, ett vykort att dela och Starta här, så att appen öppnas på den här platsen.',
    nb: '⋯ Mer har spillene, et postkort å dele og Start her, så appen åpnes på dette stedet.',
  },
  level: {
    en: 'Your level, up here, grows with points and badges as you explore the weather.',
    fi: 'Tasosi täällä ylhäällä kasvaa pisteistä ja merkeistä, kun tutkit säätä.',
    sv: 'Din nivå här uppe växer med poäng och märken när du utforskar vädret.',
    nb: 'Nivået ditt her oppe vokser med poeng og merker når du utforsker været.',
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
