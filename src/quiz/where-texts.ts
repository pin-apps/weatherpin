// "Where is this weather?"'s own texts, in every language the app speaks,
// side by side (a missing one won't compile); words it shares with the
// temperature quiz come from texts.ts. Loaded with the game, not at start-up.
// scripts/check-i18n.mjs checks each text's {placeholders} and *bold* marks.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  intro: {
    en: "Today's game #{number}: the weather right now at 5 places. Where is it?",
    fi: 'Päivän peli #{number}: sää juuri nyt viidessä paikassa. Missä se on?',
    sv: 'Dagens spel #{number}: vädret just nu på 5 platser. Var är det?',
    nb: 'Dagens spill #{number}: været akkurat nå på 5 steder. Hvor er det?',
  },
  playDaily: {
    en: "Play today's game",
    fi: 'Pelaa päivän peli',
    sv: 'Spela dagens spel',
    nb: 'Spill dagens spill',
  },
  freeIntro: {
    en: 'Free play: 5 random places.',
    fi: 'Vapaa peli: viisi satunnaista paikkaa.',
    sv: 'Fritt spel: 5 slumpmässiga platser.',
    nb: 'Fritt spill: 5 tilfeldige steder.',
  },
  played: {
    en: "You've played today's game #{number}.",
    fi: 'Olet pelannut päivän pelin #{number}.',
    sv: 'Du har spelat dagens spel #{number}.',
    nb: 'Du har spilt dagens spill #{number}.',
  },
  nextGame: {
    en: 'Next game in {time}',
    fi: 'Seuraava peli {time} kuluttua',
    sv: 'Nästa spel om {time}',
    nb: 'Neste spill om {time}',
  },
  feelsWind: {
    en: 'Feels like {temp} · wind {wind}',
    fi: 'Tuntuu kuin {temp} · tuuli {wind}',
    sv: 'Känns som {temp} · vind {wind}',
    nb: 'Føles som {temp} · vind {wind}',
  },
  sun: {
    en: 'Sunrise {rise} · sunset {set} · day {length}',
    fi: 'Aurinko nousee {rise} · laskee {set} · päivä {length}',
    sv: 'Soluppgång {rise} · solnedgång {set} · dag {length}',
    nb: 'Soloppgang {rise} · solnedgang {set} · dag {length}',
  },
  polarNight: {
    en: "Polar night: the sun doesn't rise today",
    fi: 'Kaamos: aurinko ei nouse tänään',
    sv: 'Polarnatt: solen går inte upp i dag',
    nb: 'Mørketid: sola står ikke opp i dag',
  },
  midnightSun: {
    en: "Midnight sun: the sun doesn't set today",
    fi: 'Yötön yö: aurinko ei laske tänään',
    sv: 'Midnattssol: solen går inte ner i dag',
    nb: 'Midnattssol: sola går ikke ned i dag',
  },
  ask: {
    en: '*Where* is this weather? Tap the map.',
    fi: '*Missä* tämä sää on? Napauta karttaa.',
    sv: '*Var* är det här vädret? Tryck på kartan.',
    nb: '*Hvor* er dette været? Trykk på kartet.',
  },
  keyboard: {
    en: 'With a keyboard: move the map with the arrow keys, then press Enter to drop your pin in its middle.',
    fi: 'Näppäimistöllä: siirrä karttaa nuolinäppäimillä ja pudota nasta sen keskelle Enterillä.',
    sv: 'Med tangentbord: flytta kartan med piltangenterna och tryck Enter för att sätta nålen i mitten.',
    nb: 'Med tastatur: flytt kartet med piltastene og trykk Enter for å sette nålen midt på.',
  },
  noPin: {
    en: 'No pin yet',
    fi: 'Ei vielä nastaa',
    sv: 'Ingen nål än',
    nb: 'Ingen nål ennå',
  },
  pin: {
    en: 'Your pin: {place}',
    fi: 'Nastasi: {place}',
    sv: 'Din nål: {place}',
    nb: 'Nålen din: {place}',
  },
  answer: {
    en: 'It was here: {place}',
    fi: 'Se oli täällä: {place}',
    sv: 'Det var här: {place}',
    nb: 'Det var her: {place}',
  },
  away: {
    en: '{distance} away · {points} points',
    fi: '{distance} päässä · {points} pistettä',
    sv: '{distance} bort · {points} poäng',
    nb: '{distance} unna · {points} poeng',
  },
  verdictTop: {
    en: 'A true globetrotter!',
    fi: 'Todellinen maailmanmatkaaja!',
    sv: 'En riktig globetrotter!',
    nb: 'En ekte globetrotter!',
  },
  verdictGood: {
    en: 'You know your weather maps.',
    fi: 'Tunnet sääkarttasi.',
    sv: 'Du kan dina väderkartor.',
    nb: 'Du kan værkartene dine.',
  },
  verdictMid: {
    en: 'Getting warmer!',
    fi: 'Lämpenee!',
    sv: 'Det börjar brännas!',
    nb: 'Tampen brenner!',
  },
  verdictLow: {
    en: "The world is big, isn't it?",
    fi: 'Maailma on iso, eikö olekin?',
    sv: 'Världen är stor, eller hur?',
    nb: 'Verden er stor, ikke sant?',
  },
  shareDaily: {
    en: 'Weatherpin · Where is this weather? #{number} · {score}/{max}',
    fi: 'Weatherpin · Missä tämä sää on? #{number} · {score}/{max}',
    sv: 'Weatherpin · Var är det här vädret? #{number} · {score}/{max}',
    nb: 'Weatherpin · Hvor er dette været? #{number} · {score}/{max}',
  },
  shareFree: {
    en: 'Weatherpin · Where is this weather? (free play) · {score}/{max}',
    fi: 'Weatherpin · Missä tämä sää on? (vapaa peli) · {score}/{max}',
    sv: 'Weatherpin · Var är det här vädret? (fritt spel) · {score}/{max}',
    nb: 'Weatherpin · Hvor er dette været? (fritt spill) · {score}/{max}',
  },
} satisfies Record<string, Texts>;

/** A text of this game in the app's language, with {placeholders} filled in. */
export function w(name: keyof typeof TEXTS, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}
