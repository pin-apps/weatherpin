// The ski wax card's texts, in every language the app speaks, side by side
// (a missing one won't compile). Loaded with the card.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  today: { en: 'Today', fi: 'Tänään', sv: 'I dag', nb: 'I dag' },
  classic: { en: 'Classic', fi: 'Perinteinen', sv: 'Klassiskt', nb: 'Klassisk' },
  skate: { en: 'Skate', fi: 'Luistelu', sv: 'Fristil', nb: 'Skøyting' },
  day: {
    en: '{day} · daytime {temperature} · {snow}',
    fi: '{day} · päivällä {temperature} · {snow}',
    sv: '{day} · dagtid {temperature} · {snow}',
    nb: '{day} · på dagtid {temperature} · {snow}',
  },

  // The kind of snow (wax.ts Snow).
  snowNew: { en: 'New snow', fi: 'Uusi lumi', sv: 'Nysnö', nb: 'Nysnø' },
  snowNoNew: {
    en: 'No new snow',
    fi: 'Ei uutta lunta',
    sv: 'Ingen nysnö',
    nb: 'Ingen nysnø',
  },
  snowOld: { en: 'Old snow', fi: 'Vanha lumi', sv: 'Gammal snö', nb: 'Gammel snø' },
  snowIcy: { en: 'Icy track', fi: 'Jäinen latu', sv: 'Isigt spår', nb: 'Isete løype' },
  snowWet: { en: 'Wet snow', fi: 'Märkä lumi', sv: 'Blöt snö', nb: 'Våt snø' },
  snowZero: { en: 'Zero conditions', fi: 'Nollakeli', sv: 'Nollföre', nb: 'Nullføre' },
  snowCold: { en: 'Very cold', fi: 'Kova pakkanen', sv: 'Sträng kyla', nb: 'Streng kulde' },

  // Classic grip (wax.ts Grip). {range} is the day's, as on a tin.
  gripGreen: {
    en: 'grip wax for {range} (often green)',
    fi: 'pitovoide alueelle {range} (usein vihreä)',
    sv: 'fästvalla för {range} (ofta grön)',
    nb: 'festevoks for {range} (ofte grønn)',
  },
  gripBlue: {
    en: 'grip wax for {range} (often blue)',
    fi: 'pitovoide alueelle {range} (usein sininen)',
    sv: 'fästvalla för {range} (ofta blå)',
    nb: 'festevoks for {range} (ofte blå)',
  },
  gripViolet: {
    en: 'grip wax for {range} (often violet)',
    fi: 'pitovoide alueelle {range} (usein violetti)',
    sv: 'fästvalla för {range} (ofta lila)',
    nb: 'festevoks for {range} (ofte fiolett)',
  },
  gripRed: {
    en: 'wet-snow grip wax for {range} (often red)',
    fi: 'märän lumen pitovoide alueelle {range} (usein punainen)',
    sv: 'fästvalla för blöt snö, {range} (ofta röd)',
    nb: 'festevoks for våt snø, {range} (ofte rød)',
  },
  gripWetKlister: {
    en: 'klister for wet snow (often red or universal)',
    fi: 'märän lumen klisteri (usein punainen tai yleis)',
    sv: 'klister för blöt snö (ofta röd eller universal)',
    nb: 'klister for våt snø (ofte rød eller universal)',
  },
  gripIcyKlister: {
    en: 'klister for icy tracks (often blue)',
    fi: 'jäisen ladun klisteri (usein sininen)',
    sv: 'klister för isigt spår (ofta blå)',
    nb: 'klister for isete løype (ofte blå)',
  },
  gripZero: {
    en: 'skin skis, or a zero wax in thin layers',
    fi: 'pitopohjasukset tai nollakelin voide ohuina kerroksina',
    sv: 'skinnskidor, eller nollvalla i tunna lager',
    nb: 'felleski, eller nullvoks i tynne lag',
  },

  glide: {
    en: 'glide wax for {range}',
    fi: 'luistovoide alueelle {range}',
    sv: 'glidvalla för {range}',
    nb: 'glidvoks for {range}',
  },
  structureFine: {
    en: 'fine base structure',
    fi: 'hieno pohjan rakenne',
    sv: 'fin slipning',
    nb: 'fin slipestruktur',
  },
  structureMedium: {
    en: 'medium base structure',
    fi: 'keskikarkea pohjan rakenne',
    sv: 'medelgrov slipning',
    nb: 'middels slipestruktur',
  },
  structureCoarse: {
    en: 'coarse base structure',
    fi: 'karkea pohjan rakenne',
    sv: 'grov slipning',
    nb: 'grov slipestruktur',
  },

  // One practical tip a day, by the kind of snow.
  tipNew: {
    en: 'New snow: pick the colder end of the range. Let the skis cool outside before you set off, so snow won’t freeze on the base.',
    fi: 'Uusi lumi: valitse alueen kylmempi pää. Anna suksien jäähtyä ulkona ennen lähtöä, ettei lumi jäädy pohjaan.',
    sv: 'Nysnö: välj den kallare änden av intervallet. Låt skidorna svalna ute innan du åker, så fryser inte snön fast under.',
    nb: 'Nysnø: velg den kaldeste enden av området. La skiene kjøles ned ute før du går, så fryser ikke snøen fast under.',
  },
  tipOld: {
    en: 'Old, settled snow grips less: a slightly softer (warmer) wax helps.',
    fi: 'Vanha, tiivistynyt lumi pitää huonommin: hieman pehmeämpi (lämpimämpi) voide auttaa.',
    sv: 'Gammal, sammanpackad snö fäster sämre: en något mjukare (varmare) valla hjälper.',
    nb: 'Gammel, sammenpakket snø gir dårligere feste: en litt mykere (varmere) voks hjelper.',
  },
  tipIcy: {
    en: 'It thawed and froze again: klister, or a thin layer of klister under hard wax.',
    fi: 'Lumi on sulanut ja jäätynyt: klisteri, tai ohut klisteripohja pitovoiteen alle.',
    sv: 'Snön har töat och frusit: klister, eller ett tunt lager klister under fästvallan.',
    nb: 'Snøen har tint og frosset: klister, eller et tynt lag klister under festevoksen.',
  },
  tipWet: {
    en: 'Wet snow: a coarse structure and warm glide wax keep the skis from sticking.',
    fi: 'Märkä lumi: karkea rakenne ja lämpimän kelin luistovoide estävät imua.',
    sv: 'Blöt snö: grov slipning och varm glidvalla hindrar skidorna från att suga fast.',
    nb: 'Våt snø: grov struktur og varm glidvoks hindrer at skiene suger seg fast.',
  },
  tipZero: {
    en: 'Snow falling around zero is the hardest to wax for. With wax, use thin layers and carry spare.',
    fi: 'Nollakeli lumisateessa on vaikein voideltava. Voitele ohuin kerroksin ja ota voidetta mukaan.',
    sv: 'Snöfall kring noll är svårast att valla för. Valla i tunna lager och ta med extra.',
    nb: 'Snøfall rundt null er vanskeligst å smøre for. Smør i tynne lag og ta med ekstra.',
  },
  tipCold: {
    en: 'Very cold: hard wax in thin layers. The snow will be slow whatever you wax.',
    fi: 'Kova pakkanen: kova voide ohuina kerroksina. Keli on hidas voiteesta riippumatta.',
    sv: 'Sträng kyla: hård valla i tunna lager. Föret blir trögt vad du än vallar med.',
    nb: 'Streng kulde: hard voks i tynne lag. Føret blir tregt uansett hva du smører med.',
  },
  tipCrossesZero: {
    en: 'It goes above zero during the day: wax for the warmer end, or carry a softer wax.',
    fi: 'Lämpötila nousee päivällä nollan yli: voitele lämpimämmän pään mukaan tai ota pehmeämpää voidetta mukaan.',
    sv: 'Det blir plusgrader under dagen: valla för den varmare änden, eller ta med en mjukare valla.',
    nb: 'Det blir plussgrader i løpet av dagen: smør for den varmeste enden, eller ta med en mykere voks.',
  },

  nextDays: {
    en: 'Next 3 days',
    fi: 'Seuraavat 3 päivää',
    sv: 'De närmaste 3 dagarna',
    nb: 'De neste 3 dagene',
  },
  note: {
    en: 'A rule of thumb from the forecast, not a measurement: it can’t see the track or the humidity. Colours vary by brand: go by the temperature range on the tin.',
    fi: 'Nyrkkisääntö ennusteesta, ei mittaus: se ei näe latua eikä kosteutta. Värit vaihtelevat merkeittäin: katso purkin lämpötila-alue.',
    sv: 'En tumregel utifrån prognosen, ingen mätning: den ser inte spåret eller fukten. Färgerna varierar mellan märken: gå efter temperaturen på burken.',
    nb: 'En tommelfingerregel ut fra varselet, ikke en måling: den ser ikke løypa eller fuktigheten. Fargene varierer mellom merker: se temperaturområdet på boksen.',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** The text in the app's language, with {placeholders} filled in. */
export function s(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
