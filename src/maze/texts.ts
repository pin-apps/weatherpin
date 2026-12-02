// The weather maze's texts, in every language the app speaks, side by side
// (a missing one won't compile). Kept here, not in the start-up language
// files: they load with the game, only when it's played.
// scripts/check-i18n.mjs checks each text's {placeholders} match.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  title: {
    en: 'Weather maze: {place}',
    fi: 'Säälabyrintti: {place}',
    sv: 'Väderlabyrint: {place}',
    nb: 'Værlabyrint: {place}',
  },
  dry: {
    en: 'Dry floor',
    fi: 'Kuiva lattia',
    sv: 'Torrt golv',
    nb: 'Tørt gulv',
  },
  puddles: {
    en: 'Puddles: you slide in them',
    fi: 'Lätäköitä: niissä liukuu',
    sv: 'Vattenpölar: du glider i dem',
    nb: 'Vanndammer: du sklir i dem',
  },
  snow: {
    en: 'Snowdrifts slow you down',
    fi: 'Kinokset hidastavat',
    sv: 'Snödrivor saktar ner dig',
    nb: 'Snøfonner bremser deg',
  },
  ice: {
    en: 'Ice: you slide everywhere',
    fi: 'Jäätä: liukuu joka paikassa',
    sv: 'Is: du glider överallt',
    nb: 'Is: du sklir overalt',
  },
  weather: {
    en: '{ground}, {temperature}',
    fi: '{ground}, {temperature}',
    sv: '{ground}, {temperature}',
    nb: '{ground}, {temperature}',
  },
  night: {
    en: 'Night: a torch only',
    fi: 'Yö: vain taskulamppu',
    sv: 'Natt: bara en ficklampa',
    nb: 'Natt: bare en lommelykt',
  },
  fog: {
    en: 'Fog: you see only a little way',
    fi: 'Sumua: näkyvyys on lyhyt',
    sv: 'Dimma: du ser bara en bit',
    nb: 'Tåke: du ser bare et lite stykke',
  },
  thunder: {
    en: 'Thunder',
    fi: 'Ukkosta',
    sv: 'Åska',
    nb: 'Torden',
  },
  wind: {
    en: 'Wind {speed} {from}: it blows your sunshine sideways.',
    fi: 'Tuuli {speed} {from}: se kääntää auringonsäteitäsi sivuun.',
    sv: 'Vind {speed} {from}: den blåser ditt solsken åt sidan.',
    nb: 'Vind {speed} {from}: den blåser solskinnet ditt til siden.',
  },
  noWeather: {
    en: 'Weather unavailable: a dry, calm maze.',
    fi: 'Säätietoja ei ole: kuiva ja tyyni labyrintti.',
    sv: 'Inget väder att tillgå: en torr och lugn labyrint.',
    nb: 'Været er ikke tilgjengelig: en tørr og rolig labyrint.',
  },
  beatPill: {
    en: 'You won!',
    fi: 'Voitit!',
    sv: 'Du vann!',
    nb: 'Du vant!',
  },
  score: {
    en: 'Score',
    fi: 'Pisteet',
    sv: 'Poäng',
    nb: 'Poeng',
  },
  clouds: {
    en: 'Clouds {left}',
    fi: 'Pilviä {left}',
    sv: 'Moln {left}',
    nb: 'Skyer {left}',
  },
  time: {
    en: '{seconds} s',
    fi: '{seconds} s',
    sv: '{seconds} s',
    nb: '{seconds} s',
  },
  tapToStart: {
    en: 'Tap to start: find the sun ☀️ (clouds are a bonus)',
    fi: 'Napauta ja aloita: etsi aurinko ☀️ (pilvet ovat lisäpisteitä)',
    sv: 'Tryck för att börja: hitta solen ☀️ (molnen ger bonus)',
    nb: 'Trykk for å begynne: finn solen ☀️ (skyene gir bonus)',
  },
  again: {
    en: 'Tap to play again',
    fi: 'Napauta ja pelaa uudelleen',
    sv: 'Tryck för att spela igen',
    nb: 'Trykk for å spille igjen',
  },
  paused: {
    en: 'Paused. Tap to go on.',
    fi: 'Tauko. Jatka napauttamalla.',
    sv: 'Pausat. Tryck för att fortsätta.',
    nb: 'Pause. Trykk for å fortsette.',
  },
  out: {
    en: 'Out! {score} points, {cleared} clouds cleared.',
    fi: 'Ulkona! {score} pistettä, {cleared} pilveä selätetty.',
    sv: 'Ute! {score} poäng, {cleared} moln bortjagade.',
    nb: 'Ute! {score} poeng, {cleared} skyer jaget bort.',
  },
  timeUp: {
    en: 'Time! {score} points, {cleared} clouds cleared. The exit is the glowing sun.',
    fi: 'Aika loppui! {score} pistettä, {cleared} pilveä selätetty. Uloskäynti on hehkuva aurinko.',
    sv: 'Tiden är ute! {score} poäng, {cleared} moln bortjagade. Utgången är den lysande solen.',
    nb: 'Tiden er ute! {score} poeng, {cleared} skyer jaget bort. Utgangen er den lysende solen.',
  },
  cleared: {
    en: 'Sunshine! {left} clouds left.',
    fi: 'Aurinkoa! Pilviä jäljellä {left}.',
    sv: 'Solsken! {left} moln kvar.',
    nb: 'Solskinn! {left} skyer igjen.',
  },
  soaked: {
    en: 'Rained on: 3 s lost.',
    fi: 'Kastuit: 3 s meni.',
    sv: 'Regnad på: 3 s förlorade.',
    nb: 'Regnet på: 3 s tapt.',
  },
  hint: {
    en: 'Find the glowing sun: it’s the way out, and the ☀️ arrow at the top points to it. Clouds are a bonus: clear them with the sun blaster (+100), or they rain on you (3 s lost). On a phone: the cross walks and turns, ☀️ shoots. Keys: arrows or W A S D, Space to shoot.',
    fi: 'Etsi hehkuva aurinko: se on ulospääsy, ja ylhäällä oleva ☀️-nuoli osoittaa sinne. Pilvet ovat lisäpisteitä: selätä ne aurinkotykillä (+100), tai ne sataa päällesi (3 s menee). Puhelimella: risti kävelee ja kääntyy, ☀️ ampuu. Näppäimet: nuolet tai W A S D, välilyönti ampuu.',
    sv: 'Hitta den lysande solen: den är vägen ut, och ☀️-pilen högst upp pekar dit. Molnen ger bonus: jaga bort dem med solkanonen (+100), annars regnar de på dig (3 s förlorade). På en mobil: korset går och svänger, ☀️ skjuter. Tangenter: pilar eller W A S D, mellanslag skjuter.',
    nb: 'Finn den lysende solen: den er veien ut, og ☀️-pilen øverst peker dit. Skyene gir bonus: jag dem bort med solkanonen (+100), ellers regner de på deg (3 s tapt). På mobil: korset går og snur, ☀️ skyter. Taster: piler eller W A S D, mellomrom skyter.',
  },
  walkForward: {
    en: 'Walk forward',
    fi: 'Kävele eteenpäin',
    sv: 'Gå framåt',
    nb: 'Gå fremover',
  },
  walkBack: {
    en: 'Walk back',
    fi: 'Kävele taaksepäin',
    sv: 'Gå bakåt',
    nb: 'Gå bakover',
  },
  turnLeft: {
    en: 'Turn left',
    fi: 'Käänny vasemmalle',
    sv: 'Sväng vänster',
    nb: 'Snu til venstre',
  },
  turnRight: {
    en: 'Turn right',
    fi: 'Käänny oikealle',
    sv: 'Sväng höger',
    nb: 'Snu til høyre',
  },
  shoot: {
    en: 'Shoot sunshine',
    fi: 'Ammu auringonpaistetta',
    sv: 'Skjut solsken',
    nb: 'Skyt solskinn',
  },
  slowTurning: {
    en: 'Slow turning',
    fi: 'Hidas kääntyminen',
    sv: 'Långsam svängning',
    nb: 'Sakte svinging',
  },
  slowTurningHint: {
    en: 'For anyone who gets dizzy in first-person games.',
    fi: 'Jos ensimmäisen persoonan pelit huimaavat.',
    sv: 'För den som blir yr av förstapersonsspel.',
    nb: 'For den som blir svimmel av førstepersonsspill.',
  },
  nextMaze: {
    en: 'New maze in {time}',
    fi: 'Uusi labyrintti {time} kuluttua',
    sv: 'Ny labyrint om {time}',
    nb: 'Ny labyrint om {time}',
  },
  game: {
    en: 'Just a game: the maze’s weather comes from the weather there now.',
    fi: 'Vain peli: labyrintin sää tulee paikan säästä nyt.',
    sv: 'Bara ett spel: labyrintens väder kommer från vädret där just nu.',
    nb: 'Bare et spill: labyrintens vær kommer fra været der nå.',
  },
  canvas: {
    en: 'Weather maze: a maze seen in first person, {ground}.',
    fi: 'Säälabyrintti: labyrintti ensimmäisen persoonan näkymässä, {ground}.',
    sv: 'Väderlabyrint: en labyrint sedd i förstaperson, {ground}.',
    nb: 'Værlabyrint: en labyrint sett i førsteperson, {ground}.',
  },
  shareResult: {
    en: 'Share result',
    fi: 'Jaa tulos',
    sv: 'Dela resultatet',
    nb: 'Del resultatet',
  },
  shareText: {
    en: 'I scored {score} points in the weather maze in {place}, {temperature}, on weatherpin.app',
    fi: 'Sain {score} pistettä säälabyrintissä ({place}, {temperature}) weatherpin.appissa',
    sv: 'Jag fick {score} poäng i väderlabyrinten i {place}, {temperature}, på weatherpin.app',
    nb: 'Jeg fikk {score} poeng i værlabyrinten i {place}, {temperature}, på weatherpin.app',
  },
  beatMine: {
    en: 'Try the same maze in the same weather:',
    fi: 'Kokeile samaa labyrinttiä samassa säässä:',
    sv: 'Prova samma labyrint i samma väder:',
    nb: 'Prøv samme labyrint i samme vær:',
  },
  copied: {
    en: 'Copied',
    fi: 'Kopioitu',
    sv: 'Kopierat',
    nb: 'Kopiert',
  },
  copyFailed: {
    en: "Couldn't copy it",
    fi: 'Kopiointi ei onnistunut',
    sv: 'Det gick inte att kopiera',
    nb: 'Kunne ikke kopiere',
  },
  beat: {
    en: 'Beat {score}: tap to start',
    fi: 'Voita {score}: napauta ja aloita',
    sv: 'Slå {score}: tryck för att börja',
    nb: 'Slå {score}: trykk for å begynne',
  },
  beaten: {
    en: 'You beat {score}!',
    fi: 'Voitit tuloksen {score}!',
    sv: 'Du slog {score}!',
    nb: 'Du slo {score}!',
  },
  notBeaten: {
    en: '{score} to beat: try again!',
    fi: 'Voitettavana {score}: yritä uudelleen!',
    sv: '{score} att slå: försök igen!',
    nb: '{score} å slå: prøv igjen!',
  },
  sound: {
    en: 'Sound',
    fi: 'Äänet',
    sv: 'Ljud',
    nb: 'Lyd',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** A maze text in the app's language, with {placeholders} filled in. */
export function m(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}
