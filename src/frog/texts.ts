// The weather frog's texts, in every language the app speaks, side by
// side (a missing one won't compile). Loaded with the card, only when
// it's opened. scripts/check-i18n.mjs checks each text's {placeholders}.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  wet: {
    en: 'Rain on the way!',
    fi: 'Sadetta tulossa!',
    sv: 'Regn på väg!',
    nb: 'Regn på vei!',
  },
  fair: {
    en: 'Fair weather ahead',
    fi: 'Poutaa luvassa',
    sv: 'Uppehåll att vänta',
    nb: 'Opphold i vente',
  },
  changeable: {
    en: "Can't make up its mind",
    fi: 'Ei osaa päättää',
    sv: 'Kan inte bestämma sig',
    nb: 'Klarer ikke å bestemme seg',
  },
  frogWet: {
    en: 'The frog sits at the bottom of its jar and croaks.',
    fi: 'Sammakko istuu purkin pohjalla ja kurnuttaa.',
    sv: 'Grodan sitter på botten av burken och kväker.',
    nb: 'Frosken sitter på bunnen av glasset og kvekker.',
  },
  frogFair: {
    en: 'The frog has climbed to the top of its ladder.',
    fi: 'Sammakko on kiivennyt tikkaiden huipulle.',
    sv: 'Grodan har klättrat högst upp på stegen.',
    nb: 'Frosken har klatret helt opp på stigen.',
  },
  frogChangeable: {
    en: 'The frog sits halfway up its ladder.',
    fi: 'Sammakko istuu tikkaiden puolivälissä.',
    sv: 'Grodan sitter halvvägs upp på stegen.',
    nb: 'Frosken sitter halvveis opp på stigen.',
  },
  falling: {
    en: 'It feels the air pressure falling.',
    fi: 'Se tuntee ilmanpaineen laskevan.',
    sv: 'Den känner att lufttrycket sjunker.',
    nb: 'Den kjenner at lufttrykket synker.',
  },
  rising: {
    en: 'It feels the air pressure rising.',
    fi: 'Se tuntee ilmanpaineen nousevan.',
    sv: 'Den känner att lufttrycket stiger.',
    nb: 'Den kjenner at lufttrykket stiger.',
  },
  steady: {
    en: 'The air pressure is steady.',
    fi: 'Ilmanpaine pysyy tasaisena.',
    sv: 'Lufttrycket är stadigt.',
    nb: 'Lufttrykket er stabilt.',
  },
  damp: {
    en: 'The air is damp ({humidity} humidity).',
    fi: 'Ilma on kosteaa (kosteus {humidity}).',
    sv: 'Luften är fuktig ({humidity} luftfuktighet).',
    nb: 'Lufta er fuktig ({humidity} luftfuktighet).',
  },
  dry: {
    en: 'The air is dry ({humidity} humidity).',
    fi: 'Ilma on kuivaa (kosteus {humidity}).',
    sv: 'Luften är torr ({humidity} luftfuktighet).',
    nb: 'Lufta er tørr ({humidity} luftfuktighet).',
  },
  forecastChance: {
    en: 'The forecast: up to {chance} chance of rain or snow in the next 12 hours.',
    fi: 'Ennuste: sateen todennäköisyys enintään {chance} seuraavien 12 tunnin aikana.',
    sv: 'Prognosen: upp till {chance} risk för regn eller snö de närmaste 12 timmarna.',
    nb: 'Varselet: opptil {chance} sjanse for regn eller snø de neste 12 timene.',
  },
  agrees: {
    en: 'The frog and the forecast agree.',
    fi: 'Sammakko ja ennuste ovat samaa mieltä.',
    sv: 'Grodan och prognosen är överens.',
    nb: 'Frosken og varselet er enige.',
  },
  disagrees: {
    en: 'The frog and the forecast disagree. Trust the forecast.',
    fi: 'Sammakko ja ennuste ovat eri mieltä. Luota ennusteeseen.',
    sv: 'Grodan och prognosen är oense. Lita på prognosen.',
    nb: 'Frosken og varselet er uenige. Stol på varselet.',
  },
  cold: {
    en: "It's {temp} outside, so the frog stays indoors in its jar.",
    fi: 'Ulkona on {temp}, joten sammakko pysyy purkissaan sisällä.',
    sv: 'Det är {temp} ute, så grodan stannar inne i sin burk.',
    nb: 'Det er {temp} ute, så frosken blir inne i glasset sitt.',
  },
  lore: {
    en: 'Old weather lore, just for fun: the frog is not a forecast.',
    fi: 'Vanhaa sääperinnettä huvin vuoksi: sammakko ei ole sääennuste.',
    sv: 'Gammal väderlore på skoj: grodan är ingen prognos.',
    nb: 'Gammel værtro på moro: frosken er ikke et værvarsel.',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

export function f(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
