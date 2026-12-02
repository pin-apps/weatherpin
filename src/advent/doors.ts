// What's behind the advent calendar's doors: a winter weather fact from
// somewhere on Earth (with the place, for "📍 Show me") and a daily joke.
// The facts are the same in every language, side by side; the jokes are
// each language's own (puns don't translate), 24 per language, door n
// showing joke n. Facts are worded as plain, checked facts: records with
// their place and year.

import type { Language } from '../i18n';

type Texts = Record<Language, string>;

export interface Door {
  emoji: string;
  place: { lat: number; lng: number; name: string };
  fact: Texts;
}

export const DOORS: Door[] = [
  {
    emoji: '🥶',
    place: { lat: 63.46, lng: 142.79, name: 'Oymyakon' },
    fact: {
      en: 'Oymyakon in Siberia is one of the coldest places where people live: about −68 °C was measured there in 1933, and January averages around −46 °C.',
      fi: 'Siperian Oimjakon on yksi maailman kylmimmistä asutuista paikoista: siellä mitattiin noin −68 °C vuonna 1933, ja tammikuun keskilämpötila on noin −46 °C.',
      sv: 'Ojmjakon i Sibirien är en av de kallaste platserna där människor bor: omkring −68 °C uppmättes där 1933, och januari är i snitt omkring −46 °C.',
      nb: 'Ojmjakon i Sibir er et av de kaldeste stedene der folk bor: rundt −68 °C ble målt der i 1933, og januar er i snitt rundt −46 °C.',
    },
  },
  {
    emoji: '🧊',
    place: { lat: -78.46, lng: 106.84, name: 'Vostok' },
    fact: {
      en: '−89.2 °C at Vostok Station, Antarctica, on 21 July 1983: the coldest air ever measured at a weather station on Earth.',
      fi: '−89,2 °C Vostokin asemalla Etelämantereella 21. heinäkuuta 1983: kylmin sääasemalla koskaan mitattu ilman lämpötila maapallolla.',
      sv: '−89,2 °C vid Vostokstationen i Antarktis den 21 juli 1983: den kallaste luft som någonsin uppmätts vid en väderstation på jorden.',
      nb: '−89,2 °C på Vostok-stasjonen i Antarktis 21. juli 1983: den kaldeste lufta som noen gang er målt på en værstasjon på jorda.',
    },
  },
  {
    emoji: '💨',
    place: { lat: 44.27, lng: -71.3, name: 'Mount Washington' },
    fact: {
      en: 'On Mount Washington, USA, a gust of 372 km/h was measured in April 1934. It stayed the world record for 62 years.',
      fi: 'Mount Washingtonilla Yhdysvalloissa mitattiin huhtikuussa 1934 tuulenpuuska 372 km/h. Se oli maailmanennätys 62 vuotta.',
      sv: 'På Mount Washington i USA uppmättes en vindby på 372 km/h i april 1934. Det var världsrekord i 62 år.',
      nb: 'På Mount Washington i USA ble et vindkast på 372 km/t målt i april 1934. Det var verdensrekord i 62 år.',
    },
  },
  {
    emoji: '❄️',
    place: { lat: 44.5, lng: -72.99, name: 'Jericho, Vermont' },
    fact: {
      en: 'Wilson Bentley of Jericho, Vermont, took the first photo of a single snowflake in 1885. He photographed more than 5,000 and never found two alike.',
      fi: 'Wilson Bentley Jerichosta Vermontista otti ensimmäisen valokuvan yksittäisestä lumihiutaleesta vuonna 1885. Hän kuvasi yli 5 000 hiutaletta eikä löytänyt kahta samanlaista.',
      sv: 'Wilson Bentley från Jericho i Vermont tog det första fotot av en enskild snöflinga 1885. Han fotograferade över 5 000 och hittade aldrig två likadana.',
      nb: 'Wilson Bentley fra Jericho i Vermont tok det første bildet av et enkelt snøkrystall i 1885. Han fotograferte over 5 000 og fant aldri to like.',
    },
  },
  {
    emoji: '🌋',
    place: { lat: 19.82, lng: -155.47, name: 'Mauna Kea' },
    fact: {
      en: 'Snow in Hawaii: the top of Mauna Kea, 4,207 m high, often gets snow in winter, while people swim at the beaches below.',
      fi: 'Lunta Havaijilla: 4 207 metriä korkean Mauna Kean huipulle sataa talvella usein lunta, kun samaan aikaan alhaalla rannoilla uidaan.',
      sv: 'Snö på Hawaii: toppen av Mauna Kea, 4 207 m hög, får ofta snö på vintern, medan folk badar på stränderna nedanför.',
      nb: 'Snø på Hawaii: toppen av Mauna Kea, 4 207 moh., får ofte snø om vinteren, mens folk bader på strendene nedenfor.',
    },
  },
  {
    emoji: '🐪',
    place: { lat: 32.75, lng: -0.58, name: 'Aïn Séfra' },
    fact: {
      en: 'Snow in the Sahara: Aïn Séfra in Algeria, at the edge of the desert, has had snow on its sand dunes, in 1979, 2016 and 2018.',
      fi: 'Lunta Saharassa: aavikon reunalla Algeriassa sijaitsevan Aïn Séfran hiekkadyyneillä on ollut lunta vuosina 1979, 2016 ja 2018.',
      sv: 'Snö i Sahara: Aïn Séfra i Algeriet, vid öknens kant, har haft snö på sina sanddyner, 1979, 2016 och 2018.',
      nb: 'Snø i Sahara: Aïn Séfra i Algerie, i utkanten av ørkenen, har hatt snø på sanddynene sine, i 1979, 2016 og 2018.',
    },
  },
  {
    emoji: '🌑',
    place: { lat: 69.91, lng: 27.03, name: 'Utsjoki' },
    fact: {
      en: 'Polar night: in Utsjoki, Finland’s northernmost municipality, the sun stays below the horizon for about 50 days around Christmas.',
      fi: 'Kaamos: Suomen pohjoisimmassa kunnassa Utsjoella aurinko pysyy horisontin alla noin 50 päivää joulun tienoilla.',
      sv: 'Polarnatt: i Utsjoki, Finlands nordligaste kommun, stannar solen under horisonten i ungefär 50 dagar kring jul.',
      nb: 'Mørketid: i Utsjok, Finlands nordligste kommune, holder sola seg under horisonten i omtrent 50 dager rundt jul.',
    },
  },
  {
    emoji: '🌡️',
    place: { lat: 67.66, lng: 24.91, name: 'Kittilä' },
    fact: {
      en: 'Finland’s coldest: −51.5 °C at Pokka in Kittilä, Lapland, on 28 January 1999.',
      fi: 'Suomen pakkasennätys: −51,5 °C Kittilän Pokassa 28. tammikuuta 1999.',
      sv: 'Finlands köldrekord: −51,5 °C i Pokka i Kittilä, Lappland, den 28 januari 1999.',
      nb: 'Finlands kulderekord: −51,5 °C i Pokka i Kittilä, Lappland, 28. januar 1999.',
    },
  },
  {
    emoji: '⛰️',
    place: { lat: 35.42, lng: 136.41, name: 'Ibukiyama' },
    fact: {
      en: 'The deepest snow ever measured: 11.82 m on Mount Ibuki, Japan, on 14 February 1927.',
      fi: 'Syvin koskaan mitattu lumi: 11,82 metriä Ibuki-vuorella Japanissa 14. helmikuuta 1927.',
      sv: 'Det djupaste snötäcke som någonsin uppmätts: 11,82 m på berget Ibuki i Japan den 14 februari 1927.',
      nb: 'Den dypeste snøen som noen gang er målt: 11,82 m på fjellet Ibuki i Japan 14. februar 1927.',
    },
  },
  {
    emoji: '🎿',
    place: { lat: 48.86, lng: -121.68, name: 'Mount Baker' },
    fact: {
      en: 'The most snow in one winter: 28.96 m fell at the Mount Baker ski area, Washington, USA, in the winter of 1998–99.',
      fi: 'Eniten lunta yhden talven aikana: Mount Bakerin hiihtokeskukseen Washingtonin osavaltiossa satoi 28,96 metriä lunta talvella 1998–99.',
      sv: 'Mest snö under en vinter: 28,96 m föll vid skidområdet Mount Baker i Washington, USA, vintern 1998–99.',
      nb: 'Mest snø på én vinter: 28,96 m falt ved skianlegget Mount Baker i Washington, USA, vinteren 1998–99.',
    },
  },
  {
    emoji: '🏨',
    place: { lat: 67.85, lng: 20.6, name: 'Jukkasjärvi' },
    fact: {
      en: 'A hotel of ice: in Jukkasjärvi, Sweden, a hotel is built every winter from snow and ice from the Torne River. In spring it melts back into the river.',
      fi: 'Jäähotelli: Ruotsin Jukkasjärvellä rakennetaan joka talvi hotelli Torniojoen lumesta ja jäästä. Keväällä se sulaa takaisin jokeen.',
      sv: 'Ett hotell av is: i Jukkasjärvi byggs varje vinter ett hotell av snö och is från Torne älv. På våren smälter det tillbaka ut i älven.',
      nb: 'Et hotell av is: i Jukkasjärvi i Sverige bygges et hotell hver vinter av snø og is fra Torneelva. Om våren smelter det tilbake i elva.',
    },
  },
  {
    emoji: '🌌',
    place: { lat: 69.65, lng: 18.96, name: 'Tromsø' },
    fact: {
      en: 'Northern lights glow 100–300 km up, where particles from the sun hit the air. Tromsø lies under the aurora belt, so they’re often seen there on clear, dark nights.',
      fi: 'Revontulet hehkuvat 100–300 kilometrin korkeudella, missä auringosta tulevat hiukkaset osuvat ilmakehään. Tromssa on revontulivyöhykkeen alla, joten niitä näkee siellä usein kirkkaina, pimeinä öinä.',
      sv: 'Norrsken lyser 100–300 km upp, där partiklar från solen träffar luften. Tromsø ligger under norrskensbältet, så de syns ofta där under klara, mörka nätter.',
      nb: 'Nordlyset lyser 100–300 km oppe, der partikler fra sola treffer lufta. Tromsø ligger under nordlysbeltet, så det sees ofte der på klare, mørke netter.',
    },
  },
  {
    emoji: '🌨️',
    place: { lat: 42.89, lng: -78.88, name: 'Buffalo' },
    fact: {
      en: 'Lake-effect snow: cold wind over the warmer Great Lakes picks up moisture and drops it as snow. In November 2022, places near Buffalo, USA, got about 2 m in a few days.',
      fi: 'Järvilumi: kylmä tuuli lämpimämpien Suurten järvien yllä kerää kosteutta ja pudottaa sen lumena. Marraskuussa 2022 Buffalon lähistölle Yhdysvalloissa satoi muutamassa päivässä noin 2 metriä lunta.',
      sv: 'Sjöeffektsnö: kall vind över de varmare Stora sjöarna tar upp fukt och släpper den som snö. I november 2022 fick orter nära Buffalo i USA omkring 2 m på några dagar.',
      nb: 'Sjøeffektsnø: kald vind over de varmere Store sjøer tar opp fuktighet og slipper den som snø. I november 2022 fikk steder nær Buffalo i USA rundt 2 m på noen få dager.',
    },
  },
  {
    emoji: '☔',
    place: { lat: 25.3, lng: 91.58, name: 'Mawsynram' },
    fact: {
      en: 'One of the rainiest places on Earth: Mawsynram, India, gets about 11,000 mm of rain a year, nearly all of it in the monsoon. December there is almost dry.',
      fi: 'Yksi maailman sateisimmista paikoista: Intian Mawsynramissa sataa noin 11 000 mm vuodessa, lähes kaikki monsuunin aikana. Joulukuu on siellä lähes kuiva.',
      sv: 'En av de regnigaste platserna på jorden: Mawsynram i Indien får omkring 11 000 mm regn om året, nästan allt under monsunen. December är nästan torr där.',
      nb: 'Et av de regnfulleste stedene på jorda: Mawsynram i India får rundt 11 000 mm regn i året, nesten alt i monsunen. Desember er nesten tørr der.',
    },
  },
  {
    emoji: '🏜️',
    place: { lat: -22.46, lng: -68.93, name: 'Calama' },
    fact: {
      en: 'Chile’s Atacama Desert is the driest place on Earth outside the poles: some of its weather stations have hardly ever recorded rain.',
      fi: 'Chilen Atacaman autiomaa on maapallon kuivin paikka napa-alueiden ulkopuolella: jotkin sen sääasemat ovat tuskin koskaan mitanneet sadetta.',
      sv: 'Chiles Atacamaöken är den torraste platsen på jorden utanför polerna: vissa av dess väderstationer har knappt någonsin uppmätt regn.',
      nb: 'Atacamaørkenen i Chile er det tørreste stedet på jorda utenom polene: noen av værstasjonene der har nesten aldri målt regn.',
    },
  },
  {
    emoji: '🏖️',
    place: { lat: -33.87, lng: 151.21, name: 'Sydney' },
    fact: {
      en: 'South of the equator, Christmas comes in summer: in Sydney, Christmas Day is often 25 °C or warmer, and many spend it on the beach.',
      fi: 'Päiväntasaajan eteläpuolella joulu on kesällä: Sydneyssä joulupäivä on usein 25 °C tai lämpimämpi, ja moni viettää sen rannalla.',
      sv: 'Söder om ekvatorn kommer julen på sommaren: i Sydney är juldagen ofta 25 °C eller varmare, och många firar den på stranden.',
      nb: 'Sør for ekvator kommer julen om sommeren: i Sydney er juledagen ofte 25 °C eller varmere, og mange tilbringer den på stranden.',
    },
  },
  {
    emoji: '🌞',
    place: { lat: 64.84, lng: -147.72, name: 'Fairbanks' },
    fact: {
      en: 'Sun dogs: two bright spots on each side of the sun, made by ice crystals in the air bending the light. They’re common in cold places like Fairbanks, Alaska.',
      fi: 'Halot ja sivuauringot: kaksi kirkasta täplää auringon molemmin puolin, kun ilman jääkiteet taittavat valoa. Ne ovat yleisiä kylmissä paikoissa, kuten Fairbanksissa Alaskassa.',
      sv: 'Vädersolar: två ljusa fläckar på var sida om solen, när iskristaller i luften bryter ljuset. De är vanliga på kalla platser som Fairbanks i Alaska.',
      nb: 'Bisoler: to lyse flekker på hver side av sola, når iskrystaller i lufta bryter lyset. De er vanlige på kalde steder som Fairbanks i Alaska.',
    },
  },
  {
    emoji: '💎',
    place: { lat: 62.45, lng: -114.37, name: 'Yellowknife' },
    fact: {
      en: 'Diamond dust: on very cold, clear days, tiny ice crystals float in the air and sparkle in the sunlight, as often in Yellowknife, Canada.',
      fi: 'Timanttipöly: hyvin kylminä ja kirkkaina päivinä pienet jääkiteet leijuvat ilmassa ja kimaltavat auringossa, kuten usein Yellowknifessa Kanadassa.',
      sv: 'Diamantstoft: på mycket kalla, klara dagar svävar små iskristaller i luften och glittrar i solen, som ofta i Yellowknife i Kanada.',
      nb: 'Diamantstøv: på svært kalde, klare dager svever små iskrystaller i lufta og glitrer i sola, slik som ofte i Yellowknife i Canada.',
    },
  },
  {
    emoji: '⚡',
    place: { lat: 36.56, lng: 136.66, name: 'Kanazawa' },
    fact: {
      en: 'Thundersnow: thunder and lightning in a snowstorm. On Japan’s Sea of Japan coast, around Kanazawa, winter thunder is a regular thing.',
      fi: 'Lumiukkonen: ukkosta ja salamointia lumimyräkässä. Japaninmeren rannikolla Kanazawan seudulla talviukkonen on tavallista.',
      sv: 'Snöåska: åska och blixtar i en snöstorm. Vid Japanska havets kust, kring Kanazawa, är vinteråska vanligt.',
      nb: 'Snøtorden: torden og lyn i en snøstorm. Ved kysten av Japanhavet, rundt Kanazawa, er vintertorden vanlig.',
    },
  },
  {
    emoji: '🔥',
    place: { lat: 14.24, lng: 40.3, name: 'Dallol' },
    fact: {
      en: 'Hot even in December: Dallol, Ethiopia, had an average of about 34 °C over a whole year in the 1960s, the hottest yearly average measured where people have lived.',
      fi: 'Kuumaa joulukuussakin: Etiopian Dallolissa koko vuoden keskilämpötila oli 1960-luvulla noin 34 °C, kuumin mitattu vuosikeskiarvo paikassa, jossa ihmisiä on asunut.',
      sv: 'Varmt även i december: Dallol i Etiopien hade på 1960-talet ett årsmedel på omkring 34 °C, det varmaste årsmedel som uppmätts där människor har bott.',
      nb: 'Varmt selv i desember: Dallol i Etiopia hadde på 1960-tallet en årsmiddeltemperatur på rundt 34 °C, den varmeste som er målt der folk har bodd.',
    },
  },
  {
    emoji: '🤫',
    place: { lat: 59.96, lng: 10.67, name: 'Holmenkollen' },
    fact: {
      en: 'Fresh powder snow can be more than 90 % air. That’s why it’s so quiet after snowfall: the snow soaks up sound.',
      fi: 'Vastasataneesta puuterilumesta yli 90 % voi olla ilmaa. Siksi lumisateen jälkeen on niin hiljaista: lumi imee ääntä.',
      sv: 'Nyfallen pudersnö kan bestå av mer än 90 % luft. Därför är det så tyst efter ett snöfall: snön suger upp ljud.',
      nb: 'Nyfallen puddersnø kan være mer enn 90 % luft. Derfor er det så stille etter snøfall: snøen suger opp lyd.',
    },
  },
  {
    emoji: '🤍',
    place: { lat: 64.18, lng: -51.72, name: 'Nuuk' },
    fact: {
      en: 'Snow looks white, but each crystal is clear ice: light bounces around between millions of crystals and comes back out white.',
      fi: 'Lumi näyttää valkoiselta, mutta jokainen kide on kirkasta jäätä: valo pomppii miljoonien kiteiden välillä ja tulee ulos valkoisena.',
      sv: 'Snö ser vit ut, men varje kristall är klar is: ljuset studsar mellan miljontals kristaller och kommer ut vitt.',
      nb: 'Snø ser hvit ut, men hver krystall er klar is: lyset spretter mellom millioner av krystaller og kommer ut hvitt.',
    },
  },
  {
    emoji: '🧭',
    place: { lat: 66.54, lng: 25.85, name: 'Rovaniemi' },
    fact: {
      en: 'Rovaniemi lies on the Arctic Circle: north of it, the sun doesn’t rise at all on at least one day around the winter solstice.',
      fi: 'Rovaniemi on napapiirillä: sen pohjoispuolella aurinko ei nouse lainkaan ainakaan yhtenä päivänä talvipäivänseisauksen aikaan.',
      sv: 'Rovaniemi ligger på polcirkeln: norr om den går solen inte upp alls minst en dag kring vintersolståndet.',
      nb: 'Rovaniemi ligger på polarsirkelen: nord for den står ikke sola opp i det hele tatt minst én dag rundt vintersolverv.',
    },
  },
  {
    emoji: '🎅',
    place: { lat: 68.07, lng: 29.33, name: 'Korvatunturi' },
    fact: {
      en: 'In Finnish tradition, Santa lives on Korvatunturi, “Ear Fell”, in Lapland by the Russian border: its ear shape lets him hear whether children have been good. Merry Christmas!',
      fi: 'Suomalaisen perinteen mukaan joulupukki asuu Korvatunturilla Lapissa Venäjän rajalla: tunturin korvan muoto auttaa häntä kuulemaan, ovatko lapset olleet kilttejä. Hyvää joulua!',
      sv: 'Enligt finsk tradition bor tomten på Korvatunturi, ”Örfjället”, i Lappland vid ryska gränsen: dess öronform låter honom höra om barnen har varit snälla. God jul!',
      nb: 'Ifølge finsk tradisjon bor julenissen på Korvatunturi, «Ørefjellet», i Lappland ved grensen til Russland: øreformen lar ham høre om barna har vært snille. God jul!',
    },
  },
];

/** Each language's own daily jokes: [question, answer], one per door. */
export const JOKES: Record<Language, [string, string][]> = {
  en: [
    ['What does a cloud wear under its raincoat?', 'Thunderwear.'],
    ['What did one raindrop say to the other?', 'Two’s company, three’s a cloud.'],
    ['How do hurricanes see?', 'With one eye.'],
    ['What do you call a snowman in July?', 'A puddle.'],
    ['Where does a snowman keep his money?', 'In a snow bank.'],
    ['What’s a tornado’s favourite game?', 'Twister.'],
    [
      'What did the thermometer say to the measuring jug?',
      'You may have graduated, but I’ve got more degrees.',
    ],
    ['What do snowmen call their kids?', 'Chill-dren.'],
    ['Why did the weather forecaster take soap to work?', 'She was expecting showers.'],
    ['What’s the opposite of a cold front?', 'A warm back.'],
    ['What did one lightning bolt say to the other?', 'You’re shocking!'],
    ['Why was the snowman looking through the carrots?', 'He was picking his nose.'],
    ['How does a snowman get around?', 'By icicle.'],
    ['What do clouds do when they get rich?', 'They make it rain.'],
    ['What do you get if you cross a snowman with a vampire?', 'Frostbite.'],
    ['Why did the sun go to school?', 'To get brighter.'],
    ['How do you know it’s been raining cats and dogs?', 'You step in a poodle.'],
    [
      'What’s the difference between weather and climate?',
      'You can’t weather a tree, but you can climate.',
    ],
    ['Why don’t mountains get cold in winter?', 'They wear snowcaps.'],
    ['What do you call it when it rains chickens and ducks?', 'Fowl weather.'],
    ['What did the fog say to the hill?', 'I mist you.'],
    ['Why does Rudolph always know the weather?', 'Because he’s a rain-deer.'],
    ['What do you call a snowman with a six-pack?', 'An abdominal snowman.'],
    ['What do angels sing when it snows?', 'Snow-el! Snow-el!'],
  ],
  fi: [
    ['Mitä meteorologi vastasi, kun häntä kehuttiin?', '”Kiitos, olen ihan tuulessa!”'],
    ['Miksi lumiukko pysyy rauhallisena?', 'Se osaa pitää päänsä kylmänä.'],
    ['Miksi lumiukko ei tiennyt vastausta?', 'Se oli pihalla kuin lumiukko.'],
    ['Miksi salama pärjää koulussa?', 'Se on niin välkky.'],
    ['Missä lumiukko säilyttää rahansa?', 'Lumipenkassa.'],
    ['Mitä lumiukko on heinäkuussa?', 'Lätäkkö.'],
    ['Miksi hurrikaani näkee niin hyvin?', 'Sillä on silmä keskellä.'],
    ['Mitä sadepisara sanoi toiselle?', 'Kaksi on seura, kolme on jo pilvi.'],
    ['Mitä tapahtui meteorologille, joka eksyi?', 'Hänen ennusteensa meni metsään.'],
    ['Miksi aurinko meni kouluun?', 'Siitä haluttiin valopää.'],
    ['Miksi poro tykkää kesästä?', 'Koska silloin aurinko porottaa.'],
    ['Mitä sumu sanoi mäelle?', 'Olen ihan sumussa ilman sinua.'],
    ['Miksi lumiukko ei pidä porkkanoista?', 'Ne ovat niin nenäkkäitä.'],
    ['Miksi pakkanen lähti lomalle?', 'Se pakkasi laukkunsa.'],
    ['Kuka on tuulen paras kaveri?', 'Tuuliviiri – ne ovat aina samaa mieltä.'],
    ['Miten lumiukko kehuu kaveriaan?', '”Olet ihan jäätävä!”'],
    ['Mikä on sadepisaran lempiurheilulaji?', 'Laskuvarjohyppy.'],
    ['Mitä lumihiutale sanoi laskeuduttuaan?', '”Olipa lumoava matka!”'],
    ['Miksi myrsky sai jälki-istuntoa?', 'Se oli niin puuskittainen.'],
    ['Mistä tietää, että lämpömittari on fiksu?', 'Sillä on paljon asteita.'],
    ['Mikä eläin on lumiukon lemmikki?', 'Lumikko.'],
    ['Miksi jäälle ei kannata kertoa salaisuuksia?', 'Se on niin liukas.'],
    ['Mitä aurinko sanoi pilvelle?', '”Älä varjosta minua!”'],
    ['Mikä on joulupukin lempisää?', 'Rekikeli!'],
  ],
  sv: [
    ['Vad sa den ena regndroppen till den andra?', 'Två är sällskap, tre är ett moln.'],
    ['Vad kallar man en snögubbe i juli?', 'En vattenpöl.'],
    ['Hur ser en orkan?', 'Med sitt öga.'],
    ['Var har snögubben sina pengar?', 'På snöbanken.'],
    ['Vad är en tornados favoritlek?', 'Snurra flaskan.'],
    ['Varför tog meteorologen med sig tvål till jobbet?', 'Hon väntade sig skurar.'],
    ['Vad sa termometern till mätglaset?', 'Du har kanske tagit examen, men jag har fler grader.'],
    ['Vad äter snögubbar till frukost?', 'Snöflingor.'],
    ['Vad är motsatsen till en kallfront?', 'En varm baksida.'],
    ['Varför är snögubben alltid så lugn?', 'Han håller huvudet kallt.'],
    ['Varför gick solen till skolan?', 'För att bli ett ljushuvud.'],
    ['Vad gör moln när de blir rika?', 'De låter det regna pengar.'],
    ['Varför fryser bergen aldrig på vintern?', 'De har vita mössor.'],
    ['Vad sa dimman till kullen?', 'Jag är helt dimmig utan dig.'],
    ['Vad sa renen när det slutade regna?', '”Nu är luften ren!”'],
    ['Vad får man om man korsar en snögubbe med en vampyr?', 'Köldskador.'],
    ['Vilket är blixtens favoritämne?', 'Fysik – det är så laddat.'],
    ['Varför ska man inte berätta hemligheter för isen?', 'Den är så hal.'],
    ['Vilken musik gillar vinden?', 'Blåsmusik.'],
    ['Vad säger man till ett ledset moln?', 'Det klarnar nog upp!'],
    ['Vilket husdjur har snögubben?', 'En snöhare.'],
    ['Varför var molnet så glad efter provet?', 'Det fick ett skyhögt betyg.'],
    ['Vad säger två regndroppar när de skiljs åt?', '”Vi ses i pölen!”'],
    ['Vilket väder gillar tomten bäst?', 'Slädföre!'],
  ],
  nb: [
    ['Hva sa den ene regndråpen til den andre?', 'To er selskap, tre er en sky.'],
    ['Hva kaller du en snømann i juli?', 'En vanndam.'],
    ['Hvordan ser en orkan?', 'Med øyet sitt.'],
    ['Hva er en tornados favorittlek?', 'Snurre flaska.'],
    [
      'Hva sa termometeret til målebegeret?',
      'Du har kanskje tatt eksamen, men jeg har flere grader.',
    ],
    ['Hva er det motsatte av en kaldfront?', 'En varm bakside.'],
    ['Hvorfor er snømannen alltid så rolig?', 'Han holder hodet kaldt.'],
    ['Hvorfor gikk sola på skolen?', 'For å bli et lyshode.'],
    ['Hva får du hvis du krysser en snømann med en vampyr?', 'Frostskader.'],
    ['Hva slags musikk liker vinden?', 'Blåsemusikk.'],
    ['Hva sier man til en lei sky?', 'Det klarner nok opp!'],
    ['Hvorfor skal man ikke fortelle hemmeligheter til isen?', 'Den er så glatt.'],
    ['Hva sa reinsdyret da det sluttet å regne?', '«Nå er lufta rein!»'],
    ['Hva spiser snømenn til frokost?', 'Snøflak.'],
    ['Hvor har snømannen pengene sine?', 'I snøbanken.'],
    ['Hva er lynets favorittfag?', 'Fysikk – det er så ladet.'],
    ['Hva gjør skyer når de blir rike?', 'De lar det regne penger.'],
    ['Hvorfor fryser aldri fjellene?', 'De har hvite luer.'],
    ['Hva sa tåka til bakken?', 'Jeg er helt tåkete uten deg.'],
    ['Hva sier to regndråper når de skilles?', '«Vi ses i dammen!»'],
    ['Hvilket kjæledyr har snømannen?', 'En snøhare.'],
    ['Hvorfor ble skyen så glad etter prøven?', 'Den fikk skyhøy karakter.'],
    ['Hvorfor vant lynet løpet?', 'Det var lynraskt.'],
    ['Hva er julenissens favorittvær?', 'Godt sledeføre!'],
  ],
};
