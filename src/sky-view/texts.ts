// The sky viewer's texts, in every language the app speaks, side by side
// (a missing one won't compile). Loaded with the viewer, only when it's
// opened. scripts/check-i18n.mjs checks each text's {placeholders} match.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  title: {
    en: 'The sky over {place}',
    fi: 'Taivas: {place}',
    sv: 'Himlen över {place}',
    nb: 'Himmelen over {place}',
  },
  day: {
    en: 'Day',
    fi: 'Päivä',
    sv: 'Dag',
    nb: 'Dag',
  },
  today: {
    en: 'Today',
    fi: 'Tänään',
    sv: 'I dag',
    nb: 'I dag',
  },
  midsummer: {
    en: 'Midsummer',
    fi: 'Keskikesä',
    sv: 'Midsommar',
    nb: 'Midtsommer',
  },
  midwinter: {
    en: 'Midwinter',
    fi: 'Keskitalvi',
    sv: 'Midvinter',
    nb: 'Midtvinter',
  },
  time: {
    en: 'Time',
    fi: 'Aika',
    sv: 'Tid',
    nb: 'Tid',
  },
  sunUp: {
    en: "The sun's height at {time}, {where}",
    fi: 'Auringon korkeus klo {time}, {where}',
    sv: 'Solens höjd kl. {time}, {where}',
    nb: 'Solens høyde kl. {time}, {where}',
  },
  sunDown: {
    en: 'The sun at {time}: below the horizon, {where}',
    fi: 'Aurinko klo {time}: horisontin alla, {where}',
    sv: 'Solen kl. {time}: under horisonten, {where}',
    nb: 'Sola kl. {time}: under horisonten, {where}',
  },
  riseSet: {
    en: '↑ Sunrise {rise} {riseWhere} · ↓ sunset {set} {setWhere}',
    fi: '↑ Aurinko nousee {rise} {riseWhere} · ↓ laskee {set} {setWhere}',
    sv: '↑ Soluppgång {rise} {riseWhere} · ↓ solnedgång {set} {setWhere}',
    nb: '↑ Soloppgang {rise} {riseWhere} · ↓ solnedgang {set} {setWhere}',
  },
  riseOnly: {
    en: '↑ Sunrise {rise} {riseWhere}',
    fi: '↑ Aurinko nousee {rise} {riseWhere}',
    sv: '↑ Soluppgång {rise} {riseWhere}',
    nb: '↑ Soloppgang {rise} {riseWhere}',
  },
  setOnly: {
    en: '↓ Sunset {set} {setWhere}',
    fi: '↓ Aurinko laskee {set} {setWhere}',
    sv: '↓ Solnedgång {set} {setWhere}',
    nb: '↓ Solnedgang {set} {setWhere}',
  },
  upAllDay: {
    en: 'The sun stays up all day (midnight sun)',
    fi: 'Aurinko ei laske (yötön yö)',
    sv: 'Solen går inte ner (midnattssol)',
    nb: 'Sola går ikke ned (midnattssol)',
  },
  downAllDay: {
    en: 'The sun stays below the horizon all day (polar night)',
    fi: 'Aurinko ei nouse (kaamos)',
    sv: 'Solen går inte upp (polarnatt)',
    nb: 'Sola går ikke opp (mørketid)',
  },
  moonUp: {
    en: '{emoji} Moon: {height} high, {where}',
    fi: '{emoji} Kuu: {height} korkeudella, {where}',
    sv: '{emoji} Månen: {height} högt, {where}',
    nb: '{emoji} Månen: {height} høyt, {where}',
  },
  moonDown: {
    en: '{emoji} Moon: below the horizon',
    fi: '{emoji} Kuu: horisontin alla',
    sv: '{emoji} Månen: under horisonten',
    nb: '{emoji} Månen: under horisonten',
  },
  auroraNorth: {
    en: '🌌 Northern lights: chance {percent} now, look north',
    fi: '🌌 Revontulet: todennäköisyys nyt {percent}, katso pohjoiseen',
    sv: '🌌 Norrsken: chans {percent} nu, titta norrut',
    nb: '🌌 Nordlys: sjanse {percent} nå, se mot nord',
  },
  auroraSouth: {
    en: '🌌 Southern lights: chance {percent} now, look south',
    fi: '🌌 Etelänrevontulet: todennäköisyys nyt {percent}, katso etelään',
    sv: '🌌 Sydsken: chans {percent} nu, titta söderut',
    nb: '🌌 Sørlys: sjanse {percent} nå, se mot sør',
  },
  howToRead: {
    en: 'Seen from above, like the map: north is up, the rim is the horizon and the centre is straight up. The rings are 30° and 60° high. Times on the place’s own clock.',
    fi: 'Ylhäältä katsottuna kuten kartta: pohjoinen on ylhäällä, reuna on horisontti ja keskikohta suoraan ylhäällä. Renkaat ovat 30° ja 60° korkeudella. Ajat paikan omassa ajassa.',
    sv: 'Sett ovanifrån som kartan: norr är uppåt, kanten är horisonten och mitten är rakt upp. Ringarna är 30° och 60° höjd. Tider enligt platsens egen klocka.',
    nb: 'Sett ovenfra som kartet: nord er opp, kanten er horisonten og midten er rett opp. Ringene er 30° og 60° høyde. Tider etter stedets egen klokke.',
  },
  dome: {
    en: 'The sky over {place} on {date}: the sun’s path, the sun and the moon at {time}',
    fi: 'Taivas, {place}, {date}: auringon rata sekä aurinko ja kuu klo {time}',
    sv: 'Himlen över {place} {date}: solens bana, solen och månen kl. {time}',
    nb: 'Himmelen over {place} {date}: solens bane, sola og månen kl. {time}',
  },
  camera: {
    en: '📷 Camera',
    fi: '📷 Kamera',
    sv: '📷 Kamera',
    nb: '📷 Kamera',
  },
  cameraTitle: {
    en: 'The sky through the camera',
    fi: 'Taivas kameran läpi',
    sv: 'Himlen genom kameran',
    nb: 'Himmelen gjennom kameraet',
  },
  back: {
    en: '‹ Back',
    fi: '‹ Takaisin',
    sv: '‹ Tillbaka',
    nb: '‹ Tilbake',
  },
  lineUp: {
    en: '☀️ Line up',
    fi: '☀️ Kohdista',
    sv: '☀️ Rikta in',
    nb: '☀️ Rett inn',
  },
  pointUp: {
    en: 'Point the phone at the sky. If the drawing drifts, move the phone in a figure 8.',
    fi: 'Osoita puhelimella taivaalle. Jos piirros harhailee, liikuta puhelinta kahdeksikon muotoisesti.',
    sv: 'Rikta telefonen mot himlen. Om ritningen glider, rör telefonen i en åtta.',
    nb: 'Pek telefonen mot himmelen. Hvis tegningen glir, beveg telefonen i et åttetall.',
  },
  facing: {
    en: 'Facing {direction}, {height} up',
    fi: 'Suunta {direction}, {height} ylöspäin',
    sv: 'Riktning {direction}, {height} uppåt',
    nb: 'Retning {direction}, {height} opp',
  },
  tapSun: {
    en: 'Tap the sun where you see it (never look straight at it).',
    fi: 'Napauta aurinkoa siitä, missä näet sen (älä katso suoraan siihen).',
    sv: 'Tryck på solen där du ser den (titta aldrig rakt på den).',
    nb: 'Trykk på sola der du ser den (se aldri rett på den).',
  },
  tapMoon: {
    en: 'Tap the moon where you see it.',
    fi: 'Napauta kuuta siitä, missä näet sen.',
    sv: 'Tryck på månen där du ser den.',
    nb: 'Trykk på månen der du ser den.',
  },
  noBody: {
    en: 'Lining up needs the sun or the moon in the sky.',
    fi: 'Kohdistus tarvitsee taivaalle auringon tai kuun.',
    sv: 'För att rikta in behövs solen eller månen på himlen.',
    nb: 'For å rette inn trengs sola eller månen på himmelen.',
  },
  linedUp: {
    en: 'Lined up: the drawing follows what you tapped.',
    fi: 'Kohdistettu: piirros seuraa napauttamaasi kohtaa.',
    sv: 'Inriktad: ritningen följer det du tryckte på.',
    nb: 'Rettet inn: tegningen følger det du trykket på.',
  },
  noCompass: {
    en: 'No compass found on this device: the dome (‹ Back) shows the same sky.',
    fi: 'Laitteesta ei löytynyt kompassia: kupu (‹ Takaisin) näyttää saman taivaan.',
    sv: 'Ingen kompass hittades på enheten: kupolen (‹ Tillbaka) visar samma himmel.',
    nb: 'Fant ikke noe kompass på enheten: kuppelen (‹ Tilbake) viser samme himmel.',
  },
  cameraNote: {
    en: 'The camera picture stays on your phone: nothing is saved or sent. A phone’s compass can be 5–20° off.',
    fi: 'Kameran kuva pysyy puhelimessasi: mitään ei tallenneta eikä lähetetä. Puhelimen kompassi voi heittää 5–20°.',
    sv: 'Kamerabilden stannar i din telefon: inget sparas eller skickas. En telefons kompass kan visa 5–20° fel.',
    nb: 'Kamerabildet blir på telefonen din: ingenting lagres eller sendes. Et telefonkompass kan ta 5–20° feil.',
  },
  sun: {
    en: 'Sun',
    fi: 'Aurinko',
    sv: 'Solen',
    nb: 'Sola',
  },
  moon: {
    en: 'Moon',
    fi: 'Kuu',
    sv: 'Månen',
    nb: 'Månen',
  },
  // The rim's letters: north, east, south, west.
  compass: {
    en: 'N E S W',
    fi: 'P I E L',
    sv: 'N Ö S V',
    nb: 'N Ø S V',
  },
} satisfies Record<string, Texts>;

// "In the north" … "in the northwest", 8 directions, as each language
// says where something is in the sky (Finnish in one word).
const WHERE: Record<Language, string[]> = {
  en: [
    'in the north',
    'in the northeast',
    'in the east',
    'in the southeast',
    'in the south',
    'in the southwest',
    'in the west',
    'in the northwest',
  ],
  fi: [
    'pohjoisessa',
    'koillisessa',
    'idässä',
    'kaakossa',
    'etelässä',
    'lounaassa',
    'lännessä',
    'luoteessa',
  ],
  sv: [
    'i norr',
    'i nordost',
    'i öster',
    'i sydost',
    'i söder',
    'i sydväst',
    'i väster',
    'i nordväst',
  ],
  nb: ['i nord', 'i nordøst', 'i øst', 'i sørøst', 'i sør', 'i sørvest', 'i vest', 'i nordvest'],
};

// The way the camera faces, 8 directions, as a word on its own.
const FACING: Record<Language, string[]> = {
  en: ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'],
  fi: ['pohjoinen', 'koillinen', 'itä', 'kaakko', 'etelä', 'lounas', 'länsi', 'luode'],
  sv: ['norr', 'nordost', 'öster', 'sydost', 'söder', 'sydväst', 'väster', 'nordväst'],
  nb: ['nord', 'nordøst', 'øst', 'sørøst', 'sør', 'sørvest', 'vest', 'nordvest'],
};

/** "southwest" for a compass direction in degrees. */
export function facing(azimuth: number): string {
  return FACING[currentLanguage()][Math.round((((azimuth % 360) + 360) % 360) / 45) % 8];
}

export type TextName = keyof typeof TEXTS;

/** A text in the app's language, with {placeholders} filled in. */
export function s(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** "in the southwest" for a compass direction in degrees. */
export function where(azimuth: number): string {
  return WHERE[currentLanguage()][Math.round((((azimuth % 360) + 360) % 360) / 45) % 8];
}
