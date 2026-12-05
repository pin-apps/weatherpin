// The weather levels' texts in every language the app speaks, side by side
// (a missing one won't compile). Here, not in the start-up language files:
// they load just after start-up for the chip's label, and with the card.
// scripts/check-i18n.mjs checks each text's {placeholders} match.

import {
  formatPrecipitation,
  formatTemperature,
  formatWaveHeight,
  formatWindSpeed,
} from '../format';
import { currentLanguage, type Language } from '../i18n';
import { currentUnits } from '../units';
import { HARD_LIMITS } from './award';

type Texts = Record<Language, string>;

/** Level names by id (levels.ts has the ladder). */
const LEVEL_NAMES: Record<string, Texts> = {
  dewdrop: { en: 'Dewdrop', fi: 'Kastepisara', sv: 'Daggdroppe', nb: 'Duggdråpe' },
  breeze: { en: 'Breeze', fi: 'Tuulahdus', sv: 'Bris', nb: 'Bris' },
  cloud: { en: 'Cloud', fi: 'Pilvi', sv: 'Moln', nb: 'Sky' },
  shower: { en: 'Shower', fi: 'Sadekuuro', sv: 'Regnskur', nb: 'Regnbyge' },
  rainbow: { en: 'Rainbow', fi: 'Sateenkaari', sv: 'Regnbåge', nb: 'Regnbue' },
  snowflake: { en: 'Snowflake', fi: 'Lumihiutale', sv: 'Snöflinga', nb: 'Snøfnugg' },
  storm: { en: 'Storm', fi: 'Myrsky', sv: 'Storm', nb: 'Storm' },
  whirlwind: { en: 'Whirlwind', fi: 'Pyörremyrsky', sv: 'Virvelvind', nb: 'Virvelvind' },
  aurora: { en: 'Aurora', fi: 'Revontuli', sv: 'Norrsken', nb: 'Nordlys' },
  diamond: { en: 'Diamond dust', fi: 'Timanttipöly', sv: 'Diamantstoft', nb: 'Diamantstøv' },
};

const TEXTS = {
  label: {
    en: 'Your level: {level}, {points} of {next} points',
    fi: 'Tasosi: {level}, {points}/{next} pistettä',
    sv: 'Din nivå: {level}, {points} av {next} poäng',
    nb: 'Ditt nivå: {level}, {points} av {next} poeng',
  },
  labelTop: {
    en: 'Your level: {level}, {points} points',
    fi: 'Tasosi: {level}, {points} pistettä',
    sv: 'Din nivå: {level}, {points} poäng',
    nb: 'Ditt nivå: {level}, {points} poeng',
  },
  title: {
    en: 'Your weather journey',
    fi: 'Sääseikkailusi',
    sv: 'Din väderresa',
    nb: 'Din værreise',
  },
  points: {
    en: '{points} points',
    fi: '{points} pistettä',
    sv: '{points} poäng',
    nb: '{points} poeng',
  },
  daysUsed: {
    en: '📅 {days} days of use',
    fi: '📅 {days} käyttöpäivää',
    sv: '📅 {days} dagar med appen',
    nb: '📅 {days} dager med appen',
  },
  daysUsedOne: {
    en: '📅 1 day of use',
    fi: '📅 1 käyttöpäivä',
    sv: '📅 1 dag med appen',
    nb: '📅 1 dag med appen',
  },
  secretsLeft: {
    en: '🔒 {count} secret badges still to find',
    fi: '🔒 {count} salaista merkkiä vielä löytämättä',
    sv: '🔒 {count} hemliga märken kvar att hitta',
    nb: '🔒 {count} hemmelige merker igjen å finne',
  },
  secretsLeftOne: {
    en: '🔒 1 secret badge still to find',
    fi: '🔒 1 salainen merkki vielä löytämättä',
    sv: '🔒 1 hemligt märke kvar att hitta',
    nb: '🔒 1 hemmelig merke igjen å finne',
  },
  secretFound: {
    en: 'Secret badge found: {badge}!',
    fi: 'Salainen merkki löytyi: {badge}!',
    sv: 'Hemligt märke hittat: {badge}!',
    nb: 'Hemmelig merke funnet: {badge}!',
  },
  nextLevel: {
    en: 'Next: {level}: {needs}',
    fi: 'Seuraava: {level}: {needs}',
    sv: 'Nästa: {level}: {needs}',
    nb: 'Neste: {level}: {needs}',
  },
  morePoints: {
    en: '{count} more points',
    fi: '{count} pistettä lisää',
    sv: '{count} poäng till',
    nb: '{count} poeng til',
  },
  morePointsOne: { en: '1 more point', fi: '1 piste lisää', sv: '1 poäng till', nb: '1 poeng til' },
  moreDays: {
    en: '{count} more days of use',
    fi: '{count} käyttöpäivää lisää',
    sv: '{count} dagar till med appen',
    nb: '{count} dager til med appen',
  },
  moreDaysOne: {
    en: '1 more day of use',
    fi: '1 käyttöpäivä lisää',
    sv: '1 dag till med appen',
    nb: '1 dag til med appen',
  },
  moreBadges: {
    en: '{count} more badges',
    fi: '{count} merkkiä lisää',
    sv: '{count} märken till',
    nb: '{count} merker til',
  },
  moreBadgesOne: {
    en: '1 more badge',
    fi: '1 merkki lisää',
    sv: '1 märke till',
    nb: '1 merke til',
  },
  firstSteps: {
    en: '🎒 First steps: {done}/{total}',
    fi: '🎒 Ensiaskeleet: {done}/{total}',
    sv: '🎒 Första stegen: {done}/{total}',
    nb: '🎒 Første steg: {done}/{total}',
  },
  firstStepsDone: {
    en: '🎒 First steps: all done ✓',
    fi: '🎒 Ensiaskeleet: kaikki tehty ✓',
    sv: '🎒 Första stegen: alla klara ✓',
    nb: '🎒 Første steg: alle gjort ✓',
  },
  firstStepsHow: {
    en: 'Try these for 5 points each:',
    fi: 'Kokeile näitä, 5 pistettä kustakin:',
    sv: 'Prova dessa, 5 poäng var:',
    nb: 'Prøv disse, 5 poeng hver:',
  },
  firstVisit: {
    en: 'Your weather level: 💧 Dewdrop. Tap it to see how to grow!',
    fi: 'Sääsi taso: 💧 Kastepisara. Napauta sitä ja katso, miten kasvat!',
    sv: 'Din vädernivå: 💧 Daggdroppe. Tryck på den och se hur du växer!',
    nb: 'Værnivået ditt: 💧 Duggdråpe. Trykk på det og se hvordan du vokser!',
  },
  top: {
    en: 'The top level. Well done!',
    fi: 'Korkein taso. Hienoa!',
    sv: 'Högsta nivån. Bra jobbat!',
    nb: 'Høyeste nivå. Godt jobbet!',
  },
  streak: {
    en: '🔥 {days} days in a row',
    fi: '🔥 {days} päivää putkeen',
    sv: '🔥 {days} dagar i rad',
    nb: '🔥 {days} dager på rad',
  },
  streakOne: {
    en: '🔥 1 day in a row',
    fi: '🔥 1 päivä putkeen',
    sv: '🔥 1 dag i rad',
    nb: '🔥 1 dag på rad',
  },
  explored: {
    en: 'Explored: {areas} · {countries} · {continents}',
    fi: 'Tutkittu: {areas} · {countries} · {continents}',
    sv: 'Utforskat: {areas} · {countries} · {continents}',
    nb: 'Utforsket: {areas} · {countries} · {continents}',
  },
  areas: {
    en: '{count} areas',
    fi: '{count} aluetta',
    sv: '{count} områden',
    nb: '{count} områder',
  },
  areaOne: { en: '1 area', fi: '1 alue', sv: '1 område', nb: '1 område' },
  countries: {
    en: '{count} countries',
    fi: '{count} maata',
    sv: '{count} länder',
    nb: '{count} land',
  },
  countryOne: { en: '1 country', fi: '1 maa', sv: '1 land', nb: '1 land' },
  continents: {
    en: '{count} continents',
    fi: '{count} maanosaa',
    sv: '{count} världsdelar',
    nb: '{count} verdensdeler',
  },
  continentOne: { en: '1 continent', fi: '1 maanosa', sv: '1 världsdel', nb: '1 verdensdel' },
  pointsOne: { en: '1 point', fi: '1 piste', sv: '1 poäng', nb: '1 poeng' },
  badgeCountOne: {
    en: '🏅 1 weather badge',
    fi: '🏅 1 säämerkki',
    sv: '🏅 1 vädermärke',
    nb: '🏅 1 værmerke',
  },
  badges: {
    en: 'Weather badges',
    fi: 'Säämerkit',
    sv: 'Vädermärken',
    nb: 'Værmerker',
  },
  notYet: {
    en: 'not yet',
    fi: 'ei vielä',
    sv: 'inte än',
    nb: 'ikke ennå',
  },
  how: {
    en: 'Points: a day of use 1 · the daily quiz 2 · a share 3 (once a day) · a new area 2 (5 a day) · a new country 10 (3 a day) · a new continent 25 · a weather badge 15 · a first step 5.',
    fi: 'Pisteet: käyttöpäivä 1 · päivän visa 2 · jakaminen 3 (kerran päivässä) · uusi alue 2 (5 päivässä) · uusi maa 10 (3 päivässä) · uusi maanosa 25 · säämerkki 15 · ensiaskel 5.',
    sv: 'Poäng: en dag med appen 1 · dagens quiz 2 · en delning 3 (en gång om dagen) · ett nytt område 2 (5 om dagen) · ett nytt land 10 (3 om dagen) · en ny världsdel 25 · ett vädermärke 15 · ett första steg 5.',
    nb: 'Poeng: en dag med appen 1 · dagens quiz 2 · en deling 3 (én gang om dagen) · et nytt område 2 (5 om dagen) · et nytt land 10 (3 om dagen) · en ny verdensdel 25 · et værmerke 15 · et første steg 5.',
  },
  allLevels: { en: 'All levels', fi: 'Kaikki tasot', sv: 'Alla nivåer', nb: 'Alle nivåer' },
  allLevelsHow: {
    en: 'A level needs both its points and its days of use. Days count in total, not in a row: a missed day costs nothing, and a level once reached stays.',
    fi: 'Taso vaatii sekä pisteensä että käyttöpäivänsä. Päivät lasketaan yhteensä, ei putkeen: väliin jäänyt päivä ei maksa mitään, ja saavutettu taso pysyy.',
    sv: 'En nivå kräver både sina poäng och sina dagar med appen. Dagarna räknas totalt, inte i rad: en missad dag kostar inget, och en nivå du nått behåller du.',
    nb: 'Et nivå krever både poengene og dagene med appen. Dagene telles totalt, ikke på rad: en dag du hopper over koster ingenting, og et nivå du har nådd beholder du.',
  },
  needPoints: {
    en: '{count} points',
    fi: '{count} pistettä',
    sv: '{count} poäng',
    nb: '{count} poeng',
  },
  needDays: { en: '{count} days', fi: '{count} päivää', sv: '{count} dagar', nb: '{count} dager' },
  needBadges: {
    en: '{count} badges',
    fi: '{count} merkkiä',
    sv: '{count} märken',
    nb: '{count} merker',
  },
  levelStart: { en: 'the start', fi: 'alku', sv: 'starten', nb: 'starten' },
  device: {
    en: 'Saved only on this device. Clearing saved data starts it again.',
    fi: 'Tallennettu vain tälle laitteelle. Tallennettujen tietojen tyhjennys aloittaa alusta.',
    sv: 'Sparas bara på den här enheten. Att rensa sparade data börjar om från början.',
    nb: 'Lagres bare på denne enheten. Å slette lagrede data starter på nytt.',
  },
  levelUp: {
    en: 'New level: {level}!',
    fi: 'Uusi taso: {level}!',
    sv: 'Ny nivå: {level}!',
    nb: 'Nytt nivå: {level}!',
  },
  welcomeBack: {
    en: 'Welcome back! Your level was resting 💤',
    fi: 'Tervetuloa takaisin! Tasosi lepäsi 💤',
    sv: 'Välkommen tillbaka! Din nivå har vilat 💤',
    nb: 'Velkommen tilbake! Nivået ditt har hvilt 💤',
  },
  share: {
    en: '📸 Share my level',
    fi: '📸 Jaa tasosi',
    sv: '📸 Dela din nivå',
    nb: '📸 Del nivået ditt',
  },
  shareTitle: {
    en: 'My Weatherpin level',
    fi: 'Weatherpin-tasoni',
    sv: 'Min Weatherpin-nivå',
    nb: 'Mitt Weatherpin-nivå',
  },
  badgeCount: {
    en: '🏅 {count} weather badges',
    fi: '🏅 {count} säämerkkiä',
    sv: '🏅 {count} vädermärken',
    nb: '🏅 {count} værmerker',
  },
  pictureFailed: {
    en: "Couldn't make the picture",
    fi: 'Kuvaa ei saatu tehtyä',
    sv: 'Det gick inte att göra bilden',
    nb: 'Klarte ikke å lage bildet',
  },
  // Weather badges (award.ts decides when each is earned).
  // The temperatures and height in the units chosen (BADGE_VALUES below).
  frost: {
    en: '{temperature} frost',
    fi: '{temperature} pakkanen',
    sv: '{temperature} kyla',
    nb: '{temperature} kulde',
  },
  heat: {
    en: '+{temperature} heat',
    fi: '+{temperature} helle',
    sv: '+{temperature} värme',
    nb: '+{temperature} hete',
  },
  thunder: { en: 'Thunderstorm', fi: 'Ukkonen', sv: 'Åska', nb: 'Tordenvær' },
  polarNight: { en: 'Polar night', fi: 'Kaamos', sv: 'Polarnatt', nb: 'Mørketid' },
  midnightSun: { en: 'Midnight sun', fi: 'Yötön yö', sv: 'Midnattssol', nb: 'Midnattssol' },
  aurora: { en: 'Northern lights', fi: 'Revontulet', sv: 'Norrsken', nb: 'Nordlys' },
  belowSea: {
    en: 'Below sea level',
    fi: 'Merenpinnan alapuolella',
    sv: 'Under havsytan',
    nb: 'Under havnivå',
  },
  high: { en: 'Above {height}', fi: 'Yli {height}', sv: 'Över {height}', nb: 'Over {height}' },
  pro: { en: 'Weather pro', fi: 'Sääammattilainen', sv: 'Väderproffs', nb: 'Værproff' },
  // The harder badges (award.ts's HARD_BADGES); the limits in the units chosen.
  hardBadges: {
    en: 'Harder badges',
    fi: 'Vaikeammat merkit',
    sv: 'Svårare märken',
    nb: 'Vanskeligere merker',
  },
  badgeFound: {
    en: 'New badge: {badge}!',
    fi: 'Uusi merkki: {badge}!',
    sv: 'Nytt märke: {badge}!',
    nb: 'Nytt merke: {badge}!',
  },
  deepFreeze: {
    en: '{temperature} deep freeze',
    fi: '{temperature} paukkupakkanen',
    sv: '{temperature} sträng kyla',
    nb: '{temperature} streng kulde',
  },
  scorcher: {
    en: '+{temperature} scorcher',
    fi: '+{temperature} paahde',
    sv: '+{temperature} stekhet',
    nb: '+{temperature} stekhete',
  },
  hurricane: {
    en: 'Gusts of {wind}',
    fi: 'Puuskia {wind}',
    sv: 'Byar på {wind}',
    nb: 'Vindkast på {wind}',
  },
  freezingRain: {
    en: 'Freezing rain',
    fi: 'Jäätävä sade',
    sv: 'Underkylt regn',
    nb: 'Underkjølt regn',
  },
  deluge: {
    en: '{rain} of rain in a day',
    fi: '{rain} sadetta päivässä',
    sv: '{rain} regn på en dag',
    nb: '{rain} regn på én dag',
  },
  monsterWaves: {
    en: '{height} waves',
    fi: '{height} aallot',
    sv: '{height} vågor',
    nb: '{height} bølger',
  },
  polarOpposites: {
    en: 'Polar night and midnight sun on one day',
    fi: 'Kaamos ja yötön yö samana päivänä',
    sv: 'Polarnatt och midnattssol samma dag',
    nb: 'Mørketid og midnattssol samme dag',
  },
  perfectQuiz: {
    en: 'Perfect quiz 500/500',
    fi: 'Täydellinen visa 500/500',
    sv: 'Perfekt quiz 500/500',
    nb: 'Perfekt quiz 500/500',
  },
  globetrotter: {
    en: 'Globetrotter: 5 × 🟩',
    fi: 'Maailmanmatkaaja: 5 × 🟩',
    sv: 'Globetrotter: 5 × 🟩',
    nb: 'Globetrotter: 5 × 🟩',
  },
  gameStreak: {
    en: '{count} daily games in a row',
    fi: '{count} päivän peliä putkeen',
    sv: '{count} dagens spel i rad',
    nb: '{count} dagens spill på rad',
  },
  // First steps (award.ts).
  taskSearch: {
    en: 'Search for a place',
    fi: 'Hae paikkaa',
    sv: 'Sök efter en plats',
    nb: 'Søk etter et sted',
  },
  taskFavourite: {
    en: 'Save a favourite',
    fi: 'Tallenna suosikki',
    sv: 'Spara en favorit',
    nb: 'Lagre en favoritt',
  },
  taskLocate: {
    en: 'Use My location',
    fi: 'Käytä sijaintiasi',
    sv: 'Använd din plats',
    nb: 'Bruk Min posisjon',
  },
  taskRadar: {
    en: 'Turn on the rain radar',
    fi: 'Avaa sadetutka',
    sv: 'Slå på regnradarn',
    nb: 'Slå på nedbørsradaren',
  },
  taskQuiz: {
    en: 'Play the daily quiz',
    fi: 'Pelaa päivän visa',
    sv: 'Spela dagens quiz',
    nb: 'Spill dagens quiz',
  },
  taskShare: { en: 'Share something', fi: 'Jaa jotain', sv: 'Dela något', nb: 'Del noe' },
  taskPastDay: {
    en: 'See the weather on a past day',
    fi: 'Katso menneen päivän sää',
    sv: 'Se vädret en dag som varit',
    nb: 'Se været på en tidligere dag',
  },
  taskSky: {
    en: 'Open the Sky section',
    fi: 'Avaa Taivas-osio',
    sv: 'Öppna avsnittet Himlen',
    nb: 'Åpne delen Himmelen',
  },
  taskStartPlace: {
    en: 'Choose a start place',
    fi: 'Valitse aloituspaikka',
    sv: 'Välj en startplats',
    nb: 'Velg et startsted',
  },
  taskRandomPlace: {
    en: 'Try Random place',
    fi: 'Kokeile satunnaista paikkaa',
    sv: 'Prova Slumpmässig plats',
    nb: 'Prøv Tilfeldig sted',
  },
  // "I was here" (checkin.ts) and "My squares" (squares-layer.ts, squares-picture.ts).
  hereTitle: { en: 'I was here', fi: 'Olin täällä', sv: 'Jag var här', nb: 'Jeg var her' },
  hereLocating: {
    en: 'Checking your location…',
    fi: 'Tarkistetaan sijaintiasi…',
    sv: 'Kontrollerar din position…',
    nb: 'Sjekker posisjonen din…',
  },
  hereTooRough: {
    en: 'Your location is too rough (±{metres} m). Try again outdoors.',
    fi: 'Sijaintisi on liian epätarkka (±{metres} m). Yritä uudelleen ulkona.',
    sv: 'Din position är för osäker (±{metres} m). Försök igen utomhus.',
    nb: 'Posisjonen din er for unøyaktig (±{metres} m). Prøv igjen utendørs.',
  },
  hereNotSaved: {
    en: "Couldn't save the square on this device.",
    fi: 'Ruutua ei voitu tallentaa tälle laitteelle.',
    sv: 'Kunde inte spara rutan på den här enheten.',
    nb: 'Kunne ikke lagre ruten på denne enheten.',
  },
  hereOut: {
    en: "You're out in it: {weather}",
    fi: 'Olet ulkona säässä: {weather}',
    sv: 'Du är ute i vädret: {weather}',
    nb: 'Du er ute i været: {weather}',
  },
  hereNew: {
    en: '+{points} points: your square no. {count}',
    fi: '+{points} pistettä: ruutusi nro {count}',
    sv: '+{points} poäng: din ruta nr {count}',
    nb: '+{points} poeng: din rute nr. {count}',
  },
  hereNewHarsh: {
    en: '+{points} points: your square no. {count}, weather ×{times}',
    fi: '+{points} pistettä: ruutusi nro {count}, sää ×{times}',
    sv: '+{points} poäng: din ruta nr {count}, vädret ×{times}',
    nb: '+{points} poeng: din rute nr. {count}, været ×{times}',
  },
  hereHarsher: {
    en: '+{points} points: back in harsher weather (×{from} → ×{to})',
    fi: '+{points} pistettä: takaisin kovemmassa säässä (×{from} → ×{to})',
    sv: '+{points} poäng: tillbaka i hårdare väder (×{from} → ×{to})',
    nb: '+{points} poeng: tilbake i hardere vær (×{from} → ×{to})',
  },
  hereAgain: {
    en: "You've been here already. Come back in harsher weather for more points.",
    fi: 'Olet ollut täällä jo. Tule takaisin kovemmassa säässä, niin saat lisää pisteitä.',
    sv: 'Du har redan varit här. Kom tillbaka i hårdare väder för fler poäng.',
    nb: 'Du har allerede vært her. Kom tilbake i hardere vær for flere poeng.',
  },
  hereDone: {
    en: "You've been here already, in the harshest weather.",
    fi: 'Olet ollut täällä jo, ja kovimmassa säässä.',
    sv: 'Du har redan varit här, i det hårdaste vädret.',
    nb: 'Du har allerede vært her, i det hardeste været.',
  },
  hereBadge: {
    en: '🏅 New badge: {badge}',
    fi: '🏅 Uusi merkki: {badge}',
    sv: '🏅 Nytt märke: {badge}',
    nb: '🏅 Nytt merke: {badge}',
  },
  hereHonour: {
    en: "🤞 Honour system: a phone's location can be faked, and we don't check. Only you know if you were really out in that storm.",
    fi: '🤞 Kunniasana: puhelimen sijainnin voi huijata, emmekä tarkista sitä. Vain sinä tiedät, olitko oikeasti myrskyssä.',
    sv: '🤞 Hedersord: en telefons position kan fejkas, och vi kontrollerar inte det. Bara du vet om du verkligen var ute i stormen.',
    nb: '🤞 Æresord: posisjonen til en telefon kan forfalskes, og vi sjekker det ikke. Bare du vet om du virkelig var ute i stormen.',
  },
  beenThere: { en: 'Been there', fi: 'Paikan päällä', sv: 'På plats', nb: 'På stedet' },
  squaresCount: {
    en: '📍 {count} squares visited',
    fi: '📍 {count} ruutua käyty',
    sv: '📍 {count} rutor besökta',
    nb: '📍 {count} ruter besøkt',
  },
  squaresCountOne: {
    en: '📍 1 square visited',
    fi: '📍 1 ruutu käyty',
    sv: '📍 1 ruta besökt',
    nb: '📍 1 rute besøkt',
  },
  hereHow: {
    en: 'Each 1 km square counts once: 3 points, ×2 in rain, snow, strong wind, frost or heat, ×3 in thunder. Come back in harsher weather for more.',
    fi: 'Jokainen 1 km:n ruutu lasketaan kerran: 3 pistettä, ×2 sateessa, lumessa, kovassa tuulessa, pakkasessa tai helteessä, ×3 ukkosella. Tule takaisin kovemmassa säässä, niin saat lisää.',
    sv: 'Varje ruta på 1 km räknas en gång: 3 poäng, ×2 i regn, snö, hård vind, kyla eller värme, ×3 vid åska. Kom tillbaka i hårdare väder för mer.',
    nb: 'Hver rute på 1 km teller én gang: 3 poeng, ×2 i regn, snø, sterk vind, kulde eller varme, ×3 ved torden. Kom tilbake i hardere vær for mer.',
  },
  checkinIntro: {
    en: "Check in at the 1 km square you're standing in. Your location is used once, now. Only the square is saved, on this device; nothing is sent.",
    fi: 'Merkitse 1 km:n ruutu, jossa seisot. Sijaintiasi käytetään kerran, nyt. Vain ruutu tallennetaan tälle laitteelle; mitään ei lähetetä.',
    sv: 'Checka in i rutan på 1 km där du står. Din position används en gång, nu. Bara rutan sparas, på den här enheten; inget skickas.',
    nb: 'Sjekk inn i ruten på 1 km der du står. Posisjonen din brukes én gang, nå. Bare ruten lagres, på denne enheten; ingenting sendes.',
  },
  findSquare: {
    en: '📍 Find my square',
    fi: '📍 Etsi ruutuni',
    sv: '📍 Hitta min ruta',
    nb: '📍 Finn ruten min',
  },
  recordSquare: {
    en: 'Record this square',
    fi: 'Tallenna tämä ruutu',
    sv: 'Spara den här rutan',
    nb: 'Lagre denne ruten',
  },
  cancel: { en: 'Cancel', fi: 'Peruuta', sv: 'Avbryt', nb: 'Avbryt' },
  previewNew: {
    en: 'New square: +{points} points',
    fi: 'Uusi ruutu: +{points} pistettä',
    sv: 'Ny ruta: +{points} poäng',
    nb: 'Ny rute: +{points} poeng',
  },
  previewNewHarsh: {
    en: 'New square: +{points} points (weather ×{times})',
    fi: 'Uusi ruutu: +{points} pistettä (sää ×{times})',
    sv: 'Ny ruta: +{points} poäng (vädret ×{times})',
    nb: 'Ny rute: +{points} poeng (været ×{times})',
  },
  previewHarsher: {
    en: 'Visited before in milder weather: +{points} points now (×{from} → ×{to})',
    fi: 'Käyty aiemmin leudommassa säässä: nyt +{points} pistettä (×{from} → ×{to})',
    sv: 'Besökt tidigare i mildare väder: +{points} poäng nu (×{from} → ×{to})',
    nb: 'Besøkt før i mildere vær: +{points} poeng nå (×{from} → ×{to})',
  },
  previewBadge: {
    en: '🏅 And a new badge: {badge}',
    fi: '🏅 Ja uusi merkki: {badge}',
    sv: '🏅 Och ett nytt märke: {badge}',
    nb: '🏅 Og et nytt merke: {badge}',
  },
  weatherFailed: {
    en: "Couldn't get the weather there. Check your connection.",
    fi: 'Säätä ei saatu. Tarkista yhteytesi.',
    sv: 'Kunde inte hämta vädret där. Kontrollera anslutningen.',
    nb: 'Kunne ikke hente været der. Sjekk tilkoblingen.',
  },
  showSquares: {
    en: '🗺️ Show my squares',
    fi: '🗺️ Näytä ruutuni',
    sv: '🗺️ Visa mina rutor',
    nb: '🗺️ Vis rutene mine',
  },
  layersHint: {
    en: 'Your squares are on the map any time: the layers button (by My location) → My squares.',
    fi: 'Ruutusi näkyvät kartalla milloin vain: tasopainike (Oma sijainti -painikkeen vieressä) → Omat ruutuni.',
    sv: 'Dina rutor finns på kartan när du vill: lagerknappen (vid Min position) → Mina rutor.',
    nb: 'Rutene dine er på kartet når som helst: lagknappen (ved Min posisjon) → Rutene mine.',
  },
  checkinNow: {
    en: '📍 Check in now',
    fi: '📍 Merkitse nyt',
    sv: '📍 Checka in nu',
    nb: '📍 Sjekk inn nå',
  },
  shareSquares: {
    en: '📸 Share my squares',
    fi: '📸 Jaa ruutuni',
    sv: '📸 Dela mina rutor',
    nb: '📸 Del rutene mine',
  },
  squaresTally: {
    en: '{squares}: {points}',
    fi: '{squares}: {points}',
    sv: '{squares}: {points}',
    nb: '{squares}: {points}',
  },
  levelTotal: {
    en: '{level}: {points} in total',
    fi: '{level}: yhteensä {points}',
    sv: '{level}: {points} totalt',
    nb: '{level}: {points} totalt',
  },
  squaresHeading: {
    en: 'My Weatherpin squares',
    fi: 'Weatherpin-ruutuni',
    sv: 'Mina Weatherpin-rutor',
    nb: 'Weatherpin-rutene mine',
  },
  squaresPlain: {
    en: '{count} squares',
    fi: '{count} ruutua',
    sv: '{count} rutor',
    nb: '{count} ruter',
  },
  squaresPlainOne: { en: '1 square', fi: '1 ruutu', sv: '1 ruta', nb: '1 rute' },
  // Been-there badges (squares.ts decides when each is earned).
  hereThunder: {
    en: 'Out in thunder',
    fi: 'Ukkosella ulkona',
    sv: 'Ute i åskan',
    nb: 'Ute i torden',
  },
  hereSnowstorm: {
    en: 'Out in a snowstorm',
    fi: 'Lumimyrskyssä ulkona',
    sv: 'Ute i snöstorm',
    nb: 'Ute i snøstorm',
  },
  hereFrost: {
    en: 'Out at {temperature}',
    fi: 'Ulkona {temperature}:ssa',
    sv: 'Ute i {temperature}',
    nb: 'Ute i {temperature}',
  },
  hereHeat: {
    en: 'Out at +{temperature}',
    fi: 'Ulkona +{temperature}:ssa',
    sv: 'Ute i +{temperature}',
    nb: 'Ute i +{temperature}',
  },
  hereGale: {
    en: 'Out in a gale',
    fi: 'Myrskytuulessa ulkona',
    sv: 'Ute i kuling',
    nb: 'Ute i kuling',
  },
  hereFog: { en: 'Out in fog', fi: 'Sumussa ulkona', sv: 'Ute i dimma', nb: 'Ute i tåke' },
  herePolarNight: {
    en: 'Out in the polar night',
    fi: 'Ulkona kaamoksessa',
    sv: 'Ute i polarnatten',
    nb: 'Ute i mørketiden',
  },
  hereMidnightSun: {
    en: 'Out under the midnight sun',
    fi: 'Ulkona yöttömässä yössä',
    sv: 'Ute i midnattssolen',
    nb: 'Ute i midnattssolen',
  },
  squares10: { en: '10 squares', fi: '10 ruutua', sv: '10 rutor', nb: '10 ruter' },
  squares100: { en: '100 squares', fi: '100 ruutua', sv: '100 rutor', nb: '100 ruter' },
  squares500: { en: '500 squares', fi: '500 ruutua', sv: '500 rutor', nb: '500 ruter' },
  // Secret badges: the easter eggs. Named only once found.
  sauna: { en: 'Löyly master', fi: 'Löylymestari', sv: 'Bastumästare', nb: 'Badstuemester' },
  santa: {
    en: "Santa's helper",
    fi: 'Joulupukin apuri',
    sv: 'Tomtens hjälpare',
    nb: 'Julenissens hjelper',
  },
  record: { en: 'Record hunter', fi: 'Ennätysmetsästäjä', sv: 'Rekordjägare', nb: 'Rekordjeger' },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

// Badges named by a temperature or height (award.ts and squares.ts decide in
// °C and metres): "−30 °C frost", or "−22 °F frost" with °F, so a badge never
// reads as a colder or hotter day than it took.
const BADGE_VALUES: Partial<Record<TextName, () => Record<string, string>>> = {
  frost: () => ({ temperature: formatTemperature(-30) }),
  heat: () => ({ temperature: formatTemperature(40) }),
  hereFrost: () => ({ temperature: formatTemperature(-20) }),
  deepFreeze: () => ({ temperature: formatTemperature(HARD_LIMITS.deepFreeze) }),
  scorcher: () => ({ temperature: formatTemperature(HARD_LIMITS.scorcher) }),
  hurricane: () => ({ wind: formatWindSpeed(HARD_LIMITS.hurricane) }),
  deluge: () => ({ rain: formatPrecipitation(HARD_LIMITS.deluge) }),
  monsterWaves: () => ({ height: formatWaveHeight(HARD_LIMITS.monsterWaves) }),
  gameStreak: () => ({ count: String(HARD_LIMITS.gameStreak) }),
  hereHeat: () => ({ temperature: formatTemperature(30) }),
  high: () => {
    const units = currentUnits();
    const feet = units.temperature === 'fahrenheit';
    const number = new Intl.NumberFormat(units.dateLocale).format(feet ? 9843 : 3000);
    return { height: `${number} ${feet ? 'ft' : 'm'}` };
  },
};

/** A levels text in the app's language, with {placeholders} filled in. */
export function journeyText(name: TextName, given: Record<string, string | number> = {}): string {
  const values = { ...BADGE_VALUES[name]?.(), ...given };
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}

export function levelName(id: string): string {
  return LEVEL_NAMES[id][currentLanguage()];
}

/** "Your level: Storm, 412 of 600 points" (no "of" when points aren't what's missing). */
export function chipLabel(id: string, points: number, next: number | undefined): string {
  const level = levelName(id);
  return next === undefined
    ? journeyText('labelTop', { level, points })
    : journeyText('label', { level, points, next });
}

/** "1 point" or "12 points" (also areas, countries…): the text and its "One" form. */
export function counted(name: TextName, one: TextName, count: number, key = 'count'): string {
  return count === 1 ? journeyText(one) : journeyText(name, { [key]: count });
}

/** "Explored: 3 areas · 1 country · 1 continent". */
export function exploredText(areas: number, countries: number, continents: number): string {
  return journeyText('explored', {
    areas: counted('areas', 'areaOne', areas),
    countries: counted('countries', 'countryOne', countries),
    continents: counted('continents', 'continentOne', continents),
  });
}

/** Each been-there badge its own picture, so a grid of them reads at a glance. */
export const HERE_EMOJI: Record<string, string> = {
  hereThunder: '⛈️',
  hereSnowstorm: '🌨️',
  hereFrost: '🥶',
  hereHeat: '🥵',
  hereGale: '💨',
  hereFog: '🌫️',
  herePolarNight: '🌑',
  hereMidnightSun: '🌞',
  squares10: '📍',
  squares100: '🗺️',
  squares500: '🧭',
};

/** The harder badges' pictures (award.ts's HARD_BADGES). */
export const HARD_EMOJI: Record<string, string> = {
  deepFreeze: '🧊',
  scorcher: '🏜️',
  hurricane: '🌀',
  freezingRain: '🌧️',
  deluge: '☔',
  monsterWaves: '🏄',
  polarOpposites: '☯️',
  perfectQuiz: '🎯',
  globetrotter: '🌍',
  gameStreak: '📆',
};
