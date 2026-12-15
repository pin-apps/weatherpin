// The daily drift challenge's texts, in every language the app speaks,
// side by side (a missing one won't compile). Loaded with the challenge.
// scripts/check-i18n.mjs checks each text's {placeholders} match.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  title: {
    en: 'Daily drift',
    fi: 'Päivän drifti',
    sv: 'Dagens drift',
    nb: 'Dagens drift',
  },
  titlePlace: {
    en: 'Daily drift: {place}',
    fi: 'Päivän drifti: {place}',
    sv: 'Dagens drift: {place}',
    nb: 'Dagens drift: {place}',
  },
  intro: {
    en: 'One place a day for everyone, in its weather. Drive as often as you like; your best run counts. The results come out when it closes.',
    fi: 'Joka päivä yksi paikka kaikille, sen säässä. Aja niin monta kertaa kuin haluat; paras ajosi jää voimaan. Tulokset julkaistaan, kun kisa sulkeutuu.',
    sv: 'En plats om dagen för alla, i dess väder. Kör så ofta du vill; ditt bästa åk räknas. Resultaten kommer när tävlingen stänger.',
    nb: 'Ett sted om dagen for alle, i været der. Kjør så ofte du vil; den beste runden teller. Resultatene kommer når konkurransen stenger.',
  },
  hours: {
    en: 'Every day: a new place at {opens}, the results at {closes}. Times in your time zone, {zone}.',
    fi: 'Joka päivä: uusi paikka klo {opens}, tulokset klo {closes}. Ajat aikavyöhykkeelläsi, {zone}.',
    sv: 'Varje dag: en ny plats kl. {opens}, resultaten kl. {closes}. Tiderna i din tidszon, {zone}.',
    nb: 'Hver dag: et nytt sted kl. {opens}, resultatene kl. {closes}. Tidene i din tidssone, {zone}.',
  },
  opensIn: {
    en: 'The next place is revealed in {time}.',
    fi: 'Seuraava paikka paljastuu {time} kuluttua.',
    sv: 'Nästa plats avslöjas om {time}.',
    nb: 'Neste sted avsløres om {time}.',
  },
  closesIn: {
    en: 'Closes in {time}.',
    fi: 'Sulkeutuu {time} kuluttua.',
    sv: 'Stänger om {time}.',
    nb: 'Stenger om {time}.',
  },
  drivers: {
    en: '{count} drivers so far',
    fi: '{count} kuljettajaa tähän mennessä',
    sv: '{count} förare hittills',
    nb: '{count} sjåfører så langt',
  },
  oneDriver: {
    en: '1 driver so far',
    fi: '1 kuljettaja tähän mennessä',
    sv: '1 förare hittills',
    nb: '1 sjåfør så langt',
  },
  road: {
    en: '{road} · {temperature} · wind {wind}',
    fi: '{road} · {temperature} · tuuli {wind}',
    sv: '{road} · {temperature} · vind {wind}',
    nb: '{road} · {temperature} · vind {wind}',
  },
  night: {
    en: 'Dark there now: only your headlights light the track.',
    fi: 'Siellä on nyt pimeää: vain ajovalot valaisevat radan.',
    sv: 'Mörkt där nu: bara strålkastarna lyser upp banan.',
    nb: 'Mørkt der nå: bare frontlysene lyser opp banen.',
  },
  fog: {
    en: 'Fog there now: you see only a little way.',
    fi: 'Siellä on nyt sumua: näet vain vähän matkaa.',
    sv: 'Dimma där nu: du ser bara en bit.',
    nb: 'Tåke der nå: du ser bare et lite stykke.',
  },
  frozen: {
    en: 'The weather as it was when this round opened, the same for everyone until it closes.',
    fi: 'Sää sellaisena kuin se oli kierroksen alkaessa, sama kaikille loppuun asti.',
    sv: 'Vädret som det var när omgången öppnade, samma för alla tills den stänger.',
    nb: 'Været slik det var da runden åpnet, det samme for alle til den stenger.',
  },
  nickname: {
    en: 'Nickname',
    fi: 'Nimimerkki',
    sv: 'Smeknamn',
    nb: 'Kallenavn',
  },
  nicknameHint: {
    en: '3–16 letters or digits. Shown on the results: don’t use your real name.',
    fi: '3–16 kirjainta tai numeroa. Näkyy tuloksissa: älä käytä oikeaa nimeäsi.',
    sv: '3–16 bokstäver eller siffror. Visas i resultaten: använd inte ditt riktiga namn.',
    nb: '3–16 bokstaver eller tall. Vises i resultatene: ikke bruk ditt ekte navn.',
  },
  nicknameBad: {
    en: 'Use 3–16 letters or digits (spaces, - and _ in between), and nothing rude.',
    fi: 'Käytä 3–16 kirjainta tai numeroa (välissä välilyönti, - tai _), eikä mitään rumaa.',
    sv: 'Använd 3–16 bokstäver eller siffror (mellanslag, - och _ emellan), och inget fult.',
    nb: 'Bruk 3–16 bokstaver eller tall (mellomrom, - og _ imellom), og ikke noe stygt.',
  },
  nicknameTaken: {
    en: 'Someone took that nickname today. Try another.',
    fi: 'Joku on jo ottanut tämän nimimerkin tänään. Kokeile toista.',
    sv: 'Någon har redan tagit det smeknamnet i dag. Prova ett annat.',
    nb: 'Noen har allerede tatt det kallenavnet i dag. Prøv et annet.',
  },
  youAre: {
    en: 'Driving as {name}',
    fi: 'Ajat nimellä {name}',
    sv: 'Du kör som {name}',
    nb: 'Du kjører som {name}',
  },
  drive: {
    en: 'Drive',
    fi: 'Aja',
    sv: 'Kör',
    nb: 'Kjør',
  },
  yourBest: {
    en: 'Your best today: {score}',
    fi: 'Paras tuloksesi tänään: {score}',
    sv: 'Ditt bästa i dag: {score}',
    nb: 'Ditt beste i dag: {score}',
  },
  triesLeft: {
    en: '{count} runs left today',
    fi: '{count} ajoa jäljellä tänään',
    sv: '{count} åk kvar i dag',
    nb: '{count} runder igjen i dag',
  },
  sending: {
    en: 'Sending your run…',
    fi: 'Lähetetään ajoa…',
    sv: 'Skickar ditt åk…',
    nb: 'Sender runden…',
  },
  sent: {
    en: 'Run saved: {score}. Your best today: {best}.',
    fi: 'Ajo tallennettu: {score}. Paras tuloksesi tänään: {best}.',
    sv: 'Åket sparat: {score}. Ditt bästa i dag: {best}.',
    nb: 'Runden lagret: {score}. Ditt beste i dag: {best}.',
  },
  notSent: {
    en: 'Your run couldn’t be saved. Check your connection and drive again.',
    fi: 'Ajoa ei voitu tallentaa. Tarkista yhteys ja aja uudelleen.',
    sv: 'Åket kunde inte sparas. Kontrollera anslutningen och kör igen.',
    nb: 'Runden kunne ikke lagres. Sjekk tilkoblingen og kjør igjen.',
  },
  closedNow: {
    en: 'The challenge closed before your run arrived.',
    fi: 'Kisa sulkeutui ennen kuin ajosi ehti perille.',
    sv: 'Tävlingen stängde innan ditt åk kom fram.',
    nb: 'Konkurransen stengte før runden kom fram.',
  },
  noMoreRuns: {
    en: 'That was your last run in this round. The results come out at {time}.',
    fi: 'Se oli tämän kierroksen viimeinen ajosi. Tulokset julkaistaan klo {time}.',
    sv: 'Det var ditt sista åk i den här omgången. Resultaten kommer kl. {time}.',
    nb: 'Det var ditt siste forsøk i denne runden. Resultatene kommer kl. {time}.',
  },
  back: {
    en: '‹ Daily drift',
    fi: '‹ Päivän drifti',
    sv: '‹ Dagens drift',
    nb: '‹ Dagens drift',
  },
  results: {
    en: 'Results: {place}',
    fi: 'Tulokset: {place}',
    sv: 'Resultat: {place}',
    nb: 'Resultater: {place}',
  },
  yesterday: {
    en: 'Last round: {place}',
    fi: 'Edellinen kierros: {place}',
    sv: 'Förra omgången: {place}',
    nb: 'Forrige runde: {place}',
  },
  standings: {
    en: 'Standings now',
    fi: 'Tilanne nyt',
    sv: 'Ställningen nu',
    nb: 'Stillingen nå',
  },
  noDriversYet: {
    en: 'Nobody has driven yet: the first run leads.',
    fi: 'Kukaan ei ole vielä ajanut: ensimmäinen ajo johtaa.',
    sv: 'Ingen har kört än: första åket leder.',
    nb: 'Ingen har kjørt ennå: første runde leder.',
  },
  finalAt: {
    en: 'Final at {time} your time.',
    fi: 'Lopulliset tulokset klo {time} sinun aikaasi.',
    sv: 'Slutresultat kl. {time} din tid.',
    nb: 'Endelige resultater kl. {time} din tid.',
  },
  lastWinner: {
    en: '🥇 Last round’s winner: {name}, {score} in {place}',
    fi: '🥇 Edellisen kierroksen voittaja: {name}, {score} paikassa {place}',
    sv: '🥇 Förra omgångens vinnare: {name}, {score} i {place}',
    nb: '🥇 Forrige rundes vinner: {name}, {score} i {place}',
  },
  lastRound: {
    en: 'Last round’s results',
    fi: 'Edellisen kierroksen tulokset',
    sv: 'Förra omgångens resultat',
    nb: 'Forrige rundes resultater',
  },
  noDrivers: {
    en: 'Nobody drove that day.',
    fi: 'Kukaan ei ajanut sinä päivänä.',
    sv: 'Ingen körde den dagen.',
    nb: 'Ingen kjørte den dagen.',
  },
  yourPlace: {
    en: 'You: #{place} of {count}, {score}',
    fi: 'Sinä: {place}. / {count}, {score}',
    sv: 'Du: plats {place} av {count}, {score}',
    nb: 'Du: nr. {place} av {count}, {score}',
  },
  raceWinner: {
    en: 'Race the winner',
    fi: 'Kisaa voittajaa vastaan',
    sv: 'Tävla mot vinnaren',
    nb: 'Kjør mot vinneren',
  },
  practice: {
    en: 'Practice: the results are in, so this run isn’t sent.',
    fi: 'Harjoitus: tulokset on jo julkaistu, joten tätä ajoa ei lähetetä.',
    sv: 'Träning: resultaten är klara, så det här åket skickas inte.',
    nb: 'Trening: resultatene er klare, så denne runden sendes ikke.',
  },
  nextOpens: {
    en: 'The next place is revealed at {time} your time.',
    fi: 'Seuraava paikka paljastuu klo {time} sinun aikaasi.',
    sv: 'Nästa plats avslöjas kl. {time} din tid.',
    nb: 'Neste sted avsløres kl. {time} din tid.',
  },
  shareOpen: {
    en: 'I drove {score} in today’s daily drift at {place} 🏁 Can you beat it before {time}?',
    fi: 'Ajoin {score} pistettä päivän driftissä paikassa {place} 🏁 Pystytkö parempaan ennen klo {time}?',
    sv: 'Jag körde {score} i dagens drift i {place} 🏁 Kan du slå det före kl. {time}?',
    nb: 'Jeg kjørte {score} i dagens drift i {place} 🏁 Klarer du å slå det før kl. {time}?',
  },
  sharePlace: {
    en: '#{place} of {count} in the daily drift at {where} 🏁',
    fi: '{place}. / {count} päivän driftissä paikassa {where} 🏁',
    sv: 'Plats {place} av {count} i dagens drift i {where} 🏁',
    nb: 'Nr. {place} av {count} i dagens drift i {where} 🏁',
  },
  share: {
    en: 'Share result',
    fi: 'Jaa tulos',
    sv: 'Dela resultat',
    nb: 'Del resultat',
  },
  loadFailed: {
    en: 'The daily drift couldn’t be loaded. Check your connection and try again.',
    fi: 'Päivän driftiä ei voitu ladata. Tarkista yhteys ja yritä uudelleen.',
    sv: 'Dagens drift kunde inte laddas. Kontrollera anslutningen och försök igen.',
    nb: 'Dagens drift kunne ikke lastes. Sjekk tilkoblingen og prøv igjen.',
  },
  tryAgain: {
    en: 'Try again',
    fi: 'Yritä uudelleen',
    sv: 'Försök igen',
    nb: 'Prøv igjen',
  },
  boardLabel: {
    en: 'Results',
    fi: 'Tulokset',
    sv: 'Resultat',
    nb: 'Resultater',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** A text in the app's language, its {placeholders} filled in. */
export function dd(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}
