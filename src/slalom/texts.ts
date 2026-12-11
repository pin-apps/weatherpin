// The slalom's texts, in every language the app speaks, side by side (a
// missing one won't compile). Loaded with the game.

import { currentLanguage, type Language } from '../i18n';
import type { SlalomSnow, Wax } from './world';

type Texts = Record<Language, string>;

const TEXTS = {
  title: {
    en: 'Slalom: {place}',
    fi: 'Pujottelu: {place}',
    sv: 'Slalom: {place}',
    nb: 'Slalåm: {place}',
  },

  // The snow, and what it does to the skiing.
  new: {
    en: 'New snow: grippy, a little slow',
    fi: 'Uusi lumi: pitävä, vähän hidas',
    sv: 'Nysnö: greppig, lite trög',
    nb: 'Nysnø: godt grep, litt treg',
  },
  noNew: {
    en: 'Packed snow: good grip',
    fi: 'Tampattu lumi: hyvä pito',
    sv: 'Packad snö: bra grepp',
    nb: 'Pakket snø: godt grep',
  },
  old: {
    en: 'Old, packed snow: good grip',
    fi: 'Vanha, tampattu lumi: hyvä pito',
    sv: 'Gammal, packad snö: bra grepp',
    nb: 'Gammel, pakket snø: godt grep',
  },
  icy: {
    en: 'Icy slope: fast, you slide wide in the turns',
    fi: 'Jäinen rinne: nopea, käännöksissä luistaa leveälle',
    sv: 'Isig backe: snabb, du glider brett i svängarna',
    nb: 'Isete bakke: rask, du sklir bredt i svingene',
  },
  wet: {
    en: 'Wet snow: heavy and slow',
    fi: 'Märkä lumi: raskas ja hidas',
    sv: 'Blöt snö: tung och trög',
    nb: 'Våt snø: tung og treg',
  },
  zero: {
    en: 'Snow falling around zero: heavy and slow',
    fi: 'Nollakeli lumisateessa: raskas ja hidas',
    sv: 'Snöfall kring noll: tungt och trögt',
    nb: 'Snøfall rundt null: tungt og tregt',
  },
  cold: {
    en: 'Very cold snow: slow, crisp turns',
    fi: 'Pakkaslumi: hidas, terävät käännökset',
    sv: 'Mycket kall snö: trög, skarpa svängar',
    nb: 'Svært kald snø: treg, skarpe svinger',
  },
  machine: {
    en: 'Machine-made snow: a firm piste',
    fi: 'Tykkilumi: kova rinne',
    sv: 'Konstsnö: en fast pist',
    nb: 'Kunstsnø: en fast løype',
  },
  weather: {
    en: '{snow}, {temperature}',
    fi: '{snow}, {temperature}',
    sv: '{snow}, {temperature}',
    nb: '{snow}, {temperature}',
  },
  noWeather: {
    en: 'No weather here: machine-made snow, no wind.',
    fi: 'Ei säätä täällä: tykkilunta, ei tuulta.',
    sv: 'Inget väder här: konstsnö, ingen vind.',
    nb: 'Ikke noe vær her: kunstsnø, ingen vind.',
  },
  night: {
    en: 'Night: a headlamp',
    fi: 'Yö: otsalamppu',
    sv: 'Natt: pannlampa',
    nb: 'Natt: hodelykt',
  },
  fog: { en: 'Fog', fi: 'Sumu', sv: 'Dimma', nb: 'Tåke' },
  wind: {
    en: 'Wind {speed} {from}: it pushes you sideways.',
    fi: 'Tuuli {speed} {from}: se työntää sivulle.',
    sv: 'Vind {speed} {from}: den knuffar dig åt sidan.',
    nb: 'Vind {speed} {from}: den dytter deg sidelengs.',
  },

  // The glide wax, chosen before the run.
  waxHeading: { en: 'Glide wax', fi: 'Luistovoide', sv: 'Glidvalla', nb: 'Glidvoks' },
  allRound: { en: 'All-round', fi: 'Yleis', sv: 'Universal', nb: 'Universal' },
  coldWax: { en: 'Cold', fi: 'Kylmä', sv: 'Kall', nb: 'Kald' },
  mediumWax: { en: 'Medium', fi: 'Väli', sv: 'Mellan', nb: 'Middels' },
  warmWax: { en: 'Warm', fi: 'Lämmin', sv: 'Varm', nb: 'Varm' },
  waxHint: {
    en: 'Cold below {cold} · medium {cold}…{warm} · warm above {warm}. The right one glides best; all-round is a little slower.',
    fi: 'Kylmä alle {cold} · väli {cold}…{warm} · lämmin yli {warm}. Oikea luistaa parhaiten, yleisvoide vähän hitaammin.',
    sv: 'Kall under {cold} · mellan {cold}…{warm} · varm över {warm}. Rätt valla glider bäst, universal lite trögare.',
    nb: 'Kald under {cold} · middels {cold}…{warm} · varm over {warm}. Riktig voks glir best, universal litt tregere.',
  },
  waxRight: {
    en: 'Right wax for {temperature}: {wax}. Well waxed!',
    fi: 'Oikea voide lämpötilaan {temperature}: {wax}. Hyvin voideltu!',
    sv: 'Rätt valla för {temperature}: {wax}. Bra vallat!',
    nb: 'Riktig voks for {temperature}: {wax}. Godt smurt!',
  },
  waxWrong: {
    en: 'Right wax for {temperature}: {wax}. Yours: {yours}.',
    fi: 'Oikea voide lämpötilaan {temperature}: {wax}. Sinulla: {yours}.',
    sv: 'Rätt valla för {temperature}: {wax}. Din: {yours}.',
    nb: 'Riktig voks for {temperature}: {wax}. Din: {yours}.',
  },

  time: { en: 'Time', fi: 'Aika', sv: 'Tid', nb: 'Tid' },
  gates: {
    en: 'Gates {passed}/{total}',
    fi: 'Portit {passed}/{total}',
    sv: 'Portar {passed}/{total}',
    nb: 'Porter {passed}/{total}',
  },
  tapToStart: {
    en: 'Tap to start: through every gate, as fast as you can',
    fi: 'Aloita napauttamalla: jokaisesta portista, niin nopeasti kuin pystyt',
    sv: 'Tryck för att starta: genom varje port, så fort du kan',
    nb: 'Trykk for å starte: gjennom hver port, så fort du kan',
  },
  hint: {
    en: 'Turn: hold the left or right side of the slope, or the arrow keys. Pointing across the slope slows you down.',
    fi: 'Käänny: pidä rinteen vasenta tai oikeaa puolta painettuna tai nuolinäppäimiä. Poikittain rinteeseen hidastuu.',
    sv: 'Svänga: håll in vänster eller höger sida av backen, eller piltangenterna. Tvärs över backen bromsar.',
    nb: 'Svinge: hold inne venstre eller høyre side av bakken, eller piltastene. På tvers av bakken bremser.',
  },
  paused: {
    en: 'Paused: tap to go on',
    fi: 'Tauko: jatka napauttamalla',
    sv: 'Paus: tryck för att fortsätta',
    nb: 'Pause: trykk for å fortsette',
  },
  again: {
    en: 'Tap to ski again',
    fi: 'Laske uudestaan napauttamalla',
    sv: 'Tryck för att åka igen',
    nb: 'Trykk for å kjøre igjen',
  },
  newBest: { en: 'New best!', fi: 'Uusi ennätys!', sv: 'Nytt rekord!', nb: 'Ny rekord!' },
  clean: {
    en: 'Finished in {time}, through every gate!',
    fi: 'Maalissa ajassa {time}, jokaisesta portista!',
    sv: 'I mål på {time}, genom varje port!',
    nb: 'I mål på {time}, gjennom hver port!',
  },
  withMissed: {
    en: 'Finished in {time}: {missed} missed, +{penalty} s.',
    fi: 'Maalissa ajassa {time}: {missed} ohi, +{penalty} s.',
    sv: 'I mål på {time}: {missed} missade, +{penalty} s.',
    nb: 'I mål på {time}: {missed} bommet, +{penalty} s.',
  },
  outOfTime: {
    en: 'Out of time: the finish is at the bottom.',
    fi: 'Aika loppui: maali on rinteen alla.',
    sv: 'Tiden tog slut: målet är längst ner.',
    nb: 'Tiden er ute: målet er nederst.',
  },
  missed: {
    en: 'Gate missed: +2 s',
    fi: 'Portti ohi: +2 s',
    sv: 'Missad port: +2 s',
    nb: 'Bommet port: +2 s',
  },
  best: {
    en: 'Your best in this snow: {time}',
    fi: 'Paras aikasi tällä lumella: {time}',
    sv: 'Ditt bästa i den här snön: {time}',
    nb: 'Din beste i denne snøen: {time}',
  },
  canvas: {
    en: 'The slope from above. {snow}.',
    fi: 'Rinne ylhäältä. {snow}.',
    sv: 'Backen uppifrån. {snow}.',
    nb: 'Bakken ovenfra. {snow}.',
  },
  nextCourse: {
    en: 'A new course in {time}.',
    fi: 'Uusi rata {time} päästä.',
    sv: 'En ny bana om {time}.',
    nb: 'En ny løype om {time}.',
  },
  game: {
    en: 'Just a game: the snow and the wax roughly follow the weather there.',
    fi: 'Vain peli: lumi ja voide seuraavat paikan säätä suurin piirtein.',
    sv: 'Bara ett spel: snön och vallan följer ungefär vädret där.',
    nb: 'Bare et spill: snøen og voksen følger omtrent været der.',
  },
  // Sharing a run, and racing a ghost.
  share: { en: 'Share this run', fi: 'Jaa tämä lasku', sv: 'Dela åket', nb: 'Del kjøringen' },
  shareText: {
    en: "I skied the day's slalom in {time} in {place} ({snow}, {temperature}) on weatherpin.app",
    fi: 'Laskin päivän pujottelun ajassa {time} ({place}, {snow}, {temperature}) weatherpin.appissa',
    sv: 'Jag åkte dagens slalom på {time} i {place} ({snow}, {temperature}) på weatherpin.app',
    nb: 'Jeg kjørte dagens slalåm på {time} i {place} ({snow}, {temperature}) på weatherpin.app',
  },
  beatMine: {
    en: 'Race my ghost on the same course:',
    fi: 'Laske haamuani vastaan samalla radalla:',
    sv: 'Åk mot mitt spöke på samma bana:',
    nb: 'Kjør mot spøkelset mitt i samme løype:',
  },
  soundOn: { en: 'Sound on', fi: 'Äänet päällä', sv: 'Ljud på', nb: 'Lyd på' },
  soundOff: { en: 'Sound off', fi: 'Äänet pois', sv: 'Ljud av', nb: 'Lyd av' },
  copied: { en: 'Copied', fi: 'Kopioitu', sv: 'Kopierat', nb: 'Kopiert' },
  copyFailed: {
    en: "Couldn't copy it",
    fi: 'Kopiointi ei onnistunut',
    sv: 'Det gick inte att kopiera',
    nb: 'Kunne ikke kopiere',
  },
  beat: {
    en: 'Beat {time}: tap to start',
    fi: 'Voita {time}: napauta ja aloita',
    sv: 'Slå {time}: tryck för att börja',
    nb: 'Slå {time}: trykk for å begynne',
  },
  ghostFriend: {
    en: 'Ghost: the run to beat, {time}',
    fi: 'Haamu: voitettava lasku, {time}',
    sv: 'Spöke: åket att slå, {time}',
    nb: 'Spøkelse: kjøringen du skal slå, {time}',
  },
  ghostYours: {
    en: 'Ghost: your best run today, {time}',
    fi: 'Haamu: paras laskusi tänään, {time}',
    sv: 'Spöke: ditt bästa åk i dag, {time}',
    nb: 'Spøkelse: din beste kjøring i dag, {time}',
  },
  beatBy: {
    en: 'You beat the ghost by {time}!',
    fi: 'Voitit haamun: {time} nopeampi!',
    sv: 'Du slog spöket med {time}!',
    nb: 'Du slo spøkelset med {time}!',
  },
  behindBy: {
    en: '{time} behind the ghost.',
    fi: '{time} hitaampi kuin haamu.',
    sv: '{time} efter spöket.',
    nb: '{time} bak spøkelset.',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** The text in the app's language, with {placeholders} filled in. */
export function l(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

export const SNOW_TEXT: Record<SlalomSnow, TextName> = {
  new: 'new',
  noNew: 'noNew',
  old: 'old',
  icy: 'icy',
  wet: 'wet',
  zero: 'zero',
  cold: 'cold',
  machine: 'machine',
};

export const WAX_TEXT: Record<Wax, TextName> = {
  allRound: 'allRound',
  cold: 'coldWax',
  medium: 'mediumWax',
  warm: 'warmWax',
};
