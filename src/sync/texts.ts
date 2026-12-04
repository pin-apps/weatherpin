// Sync's texts in Settings, in every language the app speaks, side by side
// (a missing one won't compile). Loaded with sync's Settings part only.
// scripts/check-i18n.mjs checks each text's {placeholders}.

import { currentLanguage, type Language } from '../i18n';

type Texts = Record<Language, string>;

const TEXTS = {
  sync: { en: 'Sync', fi: 'Synkronointi', sv: 'Synkronisering', nb: 'Synkronisering' },
  off: { en: 'Off', fi: 'Pois', sv: 'Av', nb: 'Av' },
  on: { en: 'On', fi: 'Päällä', sv: 'På', nb: 'På' },
  hint: {
    en: 'Keeps favourites, settings and games the same on your devices. No account.',
    fi: 'Pitää suosikit, asetukset ja pelit samoina laitteillasi. Ei tiliä.',
    sv: 'Håller favoriter, inställningar och spel lika på dina enheter. Inget konto.',
    nb: 'Holder favoritter, innstillinger og spill like på enhetene dine. Ingen konto.',
  },
  note: {
    en: "Your data is encrypted on this device and kept on weatherpin.app's server. Only devices with your sync link can read it.",
    fi: 'Tietosi salataan tällä laitteella ja säilytetään weatherpin.appin palvelimella. Vain laitteet, joilla on synkronointilinkkisi, voivat lukea ne.',
    sv: 'Dina uppgifter krypteras på den här enheten och förvaras på weatherpin.apps server. Bara enheter med din synklänk kan läsa dem.',
    nb: 'Dataene dine krypteres på denne enheten og lagres på weatherpin.apps server. Bare enheter med synklenken din kan lese dem.',
  },
  startNew: {
    en: 'Start new sync',
    fi: 'Aloita uusi synkronointi',
    sv: 'Starta ny synkronisering',
    nb: 'Start ny synkronisering',
  },
  joinLabel: {
    en: 'Or paste the link from your other device',
    fi: 'Tai liitä linkki toiselta laitteeltasi',
    sv: 'Eller klistra in länken från din andra enhet',
    nb: 'Eller lim inn lenken fra den andre enheten din',
  },
  join: { en: 'Join', fi: 'Liity', sv: 'Gå med', nb: 'Bli med' },
  notLink: {
    en: "That isn't a sync link.",
    fi: 'Tämä ei ole synkronointilinkki.',
    sv: 'Det är ingen synklänk.',
    nb: 'Det er ikke en synklenke.',
  },
  startSure: {
    en: "Turn on sync? Your favourites, start place, settings and games are encrypted on this device, and the encrypted copy is kept on weatherpin.app's server (Cloudflare, set to store it only in the EU) until you delete it, or for 400 days after the last use. Only devices with your sync link can read it.",
    fi: 'Laitetaanko synkronointi päälle? Suosikkisi, aloituspaikkasi, asetuksesi ja pelisi salataan tällä laitteella, ja salattu kopio säilytetään weatherpin.appin palvelimella (Cloudflare, asetettu säilyttämään se vain EU:ssa), kunnes poistat sen, tai 400 päivää viimeisestä käytöstä. Vain laitteet, joilla on synkronointilinkkisi, voivat lukea sen.',
    sv: 'Slå på synkronisering? Dina favoriter, din startplats, dina inställningar och spel krypteras på den här enheten, och den krypterade kopian förvaras på weatherpin.apps server (Cloudflare, inställd att lagra den bara i EU) tills du raderar den, eller i 400 dagar efter senaste användningen. Bara enheter med din synklänk kan läsa den.',
    nb: 'Slå på synkronisering? Favorittene, startstedet, innstillingene og spillene dine krypteres på denne enheten, og den krypterte kopien lagres på weatherpin.apps server (Cloudflare, satt til å lagre den bare i EU) til du sletter den, eller i 400 dager etter siste bruk. Bare enheter med synklenken din kan lese den.',
  },
  joinSure: {
    en: "Join sync on this device? Its favourites and settings are replaced by the synced ones; levels and squares are combined. The encrypted copy is kept on weatherpin.app's server (Cloudflare, set to store it only in the EU) until it's deleted, or for 400 days after the last use.",
    fi: 'Liitytäänkö synkronointiin tällä laitteella? Sen suosikit ja asetukset korvataan synkronoiduilla; tasot ja ruudut yhdistetään. Salattu kopio säilytetään weatherpin.appin palvelimella (Cloudflare, asetettu säilyttämään se vain EU:ssa), kunnes se poistetaan, tai 400 päivää viimeisestä käytöstä.',
    sv: 'Gå med i synkroniseringen på den här enheten? Dess favoriter och inställningar ersätts av de synkade; nivåer och rutor slås ihop. Den krypterade kopian förvaras på weatherpin.apps server (Cloudflare, inställd att lagra den bara i EU) tills den raderas, eller i 400 dagar efter senaste användningen.',
    nb: 'Bli med i synkroniseringen på denne enheten? Favorittene og innstillingene erstattes av de synkroniserte; nivåer og ruter slås sammen. Den krypterte kopien lagres på weatherpin.apps server (Cloudflare, satt til å lagre den bare i EU) til den slettes, eller i 400 dager etter siste bruk.',
  },
  syncing: { en: 'Syncing…', fi: 'Synkronoidaan…', sv: 'Synkar…', nb: 'Synkroniserer…' },
  synced: {
    en: 'On · synced {time}',
    fi: 'Päällä · synkronoitu {time}',
    sv: 'På · synkat {time}',
    nb: 'På · synkronisert {time}',
  },
  syncNow: { en: 'Sync now', fi: 'Synkronoi nyt', sv: 'Synka nu', nb: 'Synkroniser nå' },
  offline: {
    en: "Couldn't sync (no connection)",
    fi: 'Synkronointi ei onnistunut (ei yhteyttä)',
    sv: 'Kunde inte synka (ingen anslutning)',
    nb: 'Kunne ikke synkronisere (ingen tilkobling)',
  },
  failed: {
    en: "Couldn't sync",
    fi: 'Synkronointi ei onnistunut',
    sv: 'Kunde inte synka',
    nb: 'Kunne ikke synkronisere',
  },
  tooBig: {
    en: "Couldn't sync: too much data (squares)",
    fi: 'Synkronointi ei onnistunut: liikaa tietoa (ruudut)',
    sv: 'Kunde inte synka: för mycket data (rutor)',
    nb: 'Kunne ikke synkronisere: for mye data (ruter)',
  },
  tryAgain: { en: 'Try again', fi: 'Yritä uudelleen', sv: 'Försök igen', nb: 'Prøv igjen' },
  deleted: {
    en: 'Sync stopped: the synced data was deleted on another device.',
    fi: 'Synkronointi loppui: synkronoidut tiedot poistettiin toisella laitteella.',
    sv: 'Synkroniseringen stoppades: den synkade datan raderades på en annan enhet.',
    nb: 'Synkroniseringen stoppet: de synkroniserte dataene ble slettet på en annen enhet.',
  },
  removed: {
    en: 'Sync stopped: this device was removed on another device.',
    fi: 'Synkronointi loppui: tämä laite poistettiin toisella laitteella.',
    sv: 'Synkroniseringen stoppades: den här enheten togs bort på en annan enhet.',
    nb: 'Synkroniseringen stoppet: denne enheten ble fjernet på en annen enhet.',
  },
  devices: {
    en: 'Synced devices',
    fi: 'Synkronoidut laitteet',
    sv: 'Synkade enheter',
    nb: 'Synkroniserte enheter',
  },
  thisOne: { en: '(this one)', fi: '(tämä)', sv: '(den här)', nb: '(denne)' },
  seen: {
    en: 'synced {time}',
    fi: 'synkronoitu {time}',
    sv: 'synkad {time}',
    nb: 'synkronisert {time}',
  },
  rename: { en: 'Rename', fi: 'Nimeä', sv: 'Byt namn', nb: 'Gi nytt navn' },
  renameAsk: {
    en: 'A name for this device:',
    fi: 'Nimi tälle laitteelle:',
    sv: 'Ett namn på den här enheten:',
    nb: 'Et navn på denne enheten:',
  },
  remove: { en: 'Remove', fi: 'Poista', sv: 'Ta bort', nb: 'Fjern' },
  removeSure: {
    en: 'Remove {name}? It stops syncing when it next opens. To lock it out for sure (a lost phone), change the sync key.',
    fi: 'Poistetaanko {name}? Se lopettaa synkronoinnin, kun se seuraavan kerran avataan. Varmimmin (kadonnut puhelin): vaihda synkronointiavain.',
    sv: 'Ta bort {name}? Den slutar synka nästa gång den öppnas. För att stänga ute den helt (en borttappad telefon): byt synknyckel.',
    nb: 'Fjerne {name}? Den slutter å synkronisere neste gang den åpnes. For å stenge den ute helt (en mistet telefon): bytt synknøkkel.',
  },
  addDevice: {
    en: '➕ Add a device',
    fi: '➕ Lisää laite',
    sv: '➕ Lägg till en enhet',
    nb: '➕ Legg til en enhet',
  },
  addHow: {
    en: 'Open this link on your other device, or paste it in its Settings → Sync.',
    fi: 'Avaa tämä linkki toisella laitteellasi tai liitä se sen asetuksiin kohtaan Synkronointi.',
    sv: 'Öppna länken på din andra enhet, eller klistra in den under Inställningar → Synkronisering där.',
    nb: 'Åpne lenken på den andre enheten din, eller lim den inn under Innstillinger → Synkronisering der.',
  },
  linkLabel: { en: 'Sync link', fi: 'Synkronointilinkki', sv: 'Synklänk', nb: 'Synklenke' },
  copyLink: { en: 'Copy link', fi: 'Kopioi linkki', sv: 'Kopiera länken', nb: 'Kopier lenken' },
  copied: { en: 'Copied', fi: 'Kopioitu', sv: 'Kopierad', nb: 'Kopiert' },
  shareLink: { en: 'Share…', fi: 'Jaa…', sv: 'Dela…', nb: 'Del…' },
  warning: {
    en: 'Anyone with this link can see your synced data. Use it only for your own devices.',
    fi: 'Kuka tahansa, jolla on tämä linkki, näkee synkronoidut tietosi. Käytä sitä vain omille laitteillesi.',
    sv: 'Den som har länken kan se din synkade data. Använd den bara för dina egna enheter.',
    nb: 'Alle som har denne lenken, kan se de synkroniserte dataene dine. Bruk den bare til dine egne enheter.',
  },
  changeKey: {
    en: 'Change sync key',
    fi: 'Vaihda synkronointiavain',
    sv: 'Byt synknyckel',
    nb: 'Bytt synknøkkel',
  },
  changeKeySure: {
    en: 'Change the sync key? Old links stop working, and your other devices need to join again with the new link.',
    fi: 'Vaihdetaanko synkronointiavain? Vanhat linkit lakkaavat toimimasta, ja muiden laitteidesi pitää liittyä uudelleen uudella linkillä.',
    sv: 'Byta synknyckel? Gamla länkar slutar fungera, och dina andra enheter behöver gå med igen med den nya länken.',
    nb: 'Bytte synknøkkel? Gamle lenker slutter å virke, og de andre enhetene dine må bli med igjen med den nye lenken.',
  },
  deleteSynced: {
    en: 'Delete synced data',
    fi: 'Poista synkronoidut tiedot',
    sv: 'Radera synkad data',
    nb: 'Slett synkroniserte data',
  },
  deleteSure: {
    en: "Delete the synced copy from weatherpin.app's server? Every device stops syncing; each keeps its own data.",
    fi: 'Poistetaanko synkronoitu kopio weatherpin.appin palvelimelta? Kaikki laitteet lopettavat synkronoinnin; kukin pitää omat tietonsa.',
    sv: 'Radera den synkade kopian från weatherpin.apps server? Alla enheter slutar synka; var och en behåller sin egen data.',
    nb: 'Slette den synkroniserte kopien fra weatherpin.apps server? Alle enheter slutter å synkronisere; hver beholder sine egne data.',
  },
  alsoDelete: {
    en: 'This is the only synced device. Also delete the synced copy from the server? (Cancel keeps it for 400 days, for joining again.)',
    fi: 'Tämä on ainoa synkronoitu laite. Poistetaanko myös synkronoitu kopio palvelimelta? (Peruuta säilyttää sen 400 päivää uudelleen liittymistä varten.)',
    sv: 'Det här är den enda synkade enheten. Radera också den synkade kopian från servern? (Avbryt behåller den i 400 dagar, för att gå med igen.)',
    nb: 'Dette er den eneste synkroniserte enheten. Slette den synkroniserte kopien fra serveren også? (Avbryt beholder den i 400 dager, for å bli med igjen.)',
  },
  clearToo: {
    en: 'Sync is on. Also delete the synced copy from the server? Your other devices then stop syncing. (Cancel leaves it for them.)',
    fi: 'Synkronointi on päällä. Poistetaanko myös synkronoitu kopio palvelimelta? Muut laitteesi lopettavat silloin synkronoinnin. (Peruuta jättää sen niille.)',
    sv: 'Synkroniseringen är på. Radera också den synkade kopian från servern? Dina andra enheter slutar då synka. (Avbryt lämnar den åt dem.)',
    nb: 'Synkronisering er på. Slette den synkroniserte kopien fra serveren også? De andre enhetene dine slutter da å synkronisere. (Avbryt lar den være igjen for dem.)',
  },
  offSure: {
    en: 'Turn sync off on this device? Its data stays here; your other devices keep syncing.',
    fi: 'Laitetaanko synkronointi pois tältä laitteelta? Sen tiedot jäävät tänne; muut laitteesi synkronoivat edelleen.',
    sv: 'Stänga av synkroniseringen på den här enheten? Dess data blir kvar här; dina andra enheter fortsätter synka.',
    nb: 'Slå av synkronisering på denne enheten? Dataene blir her; de andre enhetene dine fortsetter å synkronisere.',
  },
  notDone: {
    en: "Couldn't do it now (no connection?). Try again later.",
    fi: 'Ei onnistunut nyt (ei yhteyttä?). Yritä myöhemmin uudelleen.',
    sv: 'Det gick inte nu (ingen anslutning?). Försök igen senare.',
    nb: 'Det gikk ikke nå (ingen tilkobling?). Prøv igjen senere.',
  },
} satisfies Record<string, Texts>;

export type TextName = keyof typeof TEXTS;

/** The text in the app's language, with {placeholders} filled in. */
export function s(name: TextName, values: Record<string, string | number> = {}): string {
  return TEXTS[name][currentLanguage()].replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
