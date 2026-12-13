// The ski wax guide (the app's rule: src/ski-wax/CLAUDE.md, wax.ts). Keep
// the numbers here in step with wax.ts.

const picture = (alt, caption) => ({
  src: '/guide/ski-wax.jpg',
  alt,
  caption,
});

export const SKI_WAX = [
  {
    topic: 'ski-wax',
    lang: 'en',
    path: '/ski-wax/',
    title: 'Which ski wax today? Wax by the weather forecast · Weatherpin',
    description:
      'Grip and glide wax for classic and skate skiing, picked from the forecast at any place with snow: the temperature range to look for on the tin, the kind of snow, and the next 3 days. Free.',
    heading: 'Ski wax for today’s weather',
    intro:
      'Weatherpin picks a ski wax from the forecast at the place you choose: the temperature range to look for on the tin, for classic skiing (grip and glide) and skate skiing (glide and base structure), with the kind of snow. The next 3 days as well.',
    button: {
      href: '/#ski-wax&at=61.12,10.47&name=Lillehammer',
      label: '⛷️ Open ski wax',
      hint: 'Opens for your start place if you have chosen one, else for Lillehammer, Norway. Then tap any place with snow on the map.',
    },
    picture: picture(
      'The ski wax card: today’s daytime temperatures and kind of snow, the grip and glide wax for classic and the glide wax and structure for skate.',
      'An example: new snow at −7…−3 °C.',
    ),
    sections: [
      {
        heading: 'How it picks the wax',
        html: `
<p>It looks at the daytime hours, 10 to 16 local time (today: the hours that are left), in the forecast for the place, and works out the kind of snow first:</p>
<ul>
  <li><strong>New snow</strong>: snowing, or at least 1 cm that day or the day before.</li>
  <li><strong>Old snow</strong>: no new snow for two days, both below 0 °C.</li>
  <li><strong>Wet snow</strong>: rain or sleet, or above 0 °C.</li>
  <li><strong>Icy track</strong>: above 0 °C before, so the track has frozen again.</li>
  <li><strong>Zero conditions</strong>: snowing at around 0 °C (±1 °C), the hardest day to wax.</li>
  <li><strong>Very cold</strong>: below −12 °C.</li>
</ul>`,
      },
      {
        heading: 'Grip wax for classic skiing',
        html: `
<p>Hard grip wax by the daytime temperature (old snow counts as 2 °C warmer):</p>
<ul>
  <li>below −10 °C: often green</li>
  <li>−10…−2 °C: often blue</li>
  <li>−2…0 °C: often violet</li>
  <li>above 0 °C: often red</li>
</ul>
<p>Wet snow: red hard wax while it snows up to +3 °C, otherwise wet klister. An icy track: blue klister. Zero conditions: skin skis, or a zero wax in thin layers.</p>`,
      },
      {
        heading: 'Glide wax and skate skiing',
        html: `
<p>Glide wax for the same temperature range, for both classic and skate skis. For skate it also gives the base structure: coarse in wet snow or zero conditions, fine for new snow, very cold snow or below −8 °C, otherwise medium.</p>
<p>The colours are the order most Nordic wax makers share, but each brand’s exact ranges differ: <strong>go by the temperature range printed on the tin</strong>. That’s why Weatherpin gives the range first.</p>`,
      },
    ],
    data: `
<p>Temperatures, snowfall and snow on the ground come from the <a href="https://open-meteo.com/">Open-Meteo</a> forecast (CC BY 4.0). The wax advice is Weatherpin’s own rule of thumb from that forecast: it can’t see the track, how much it has been skied or the humidity at the trail. Wax makers’ own daily advice isn’t open data, so it isn’t used.</p>`,
    questions: [
      {
        q: 'Where does it work?',
        a: 'Anywhere on the map with at least 5 cm of snow on the ground in the forecast: tap the place, then ⋯ More → Ski wax.',
      },
      {
        q: 'Which brands?',
        a: 'None by name: the advice is a temperature range and a kind of wax, which you can match with any brand’s chart. All the advice is fluorine-free.',
      },
      {
        q: 'What does it cost?',
        a: 'Nothing. Weatherpin is free, with no ads and no account.',
      },
    ],
  },
  {
    topic: 'ski-wax',
    lang: 'fi',
    path: '/fi/voitelu/',
    title: 'Mikä voide tänään? Suksien voitelu sääennusteen mukaan · Weatherpin',
    description:
      'Pito- ja luistovoide perinteiseen ja vapaaseen hiihtoon minkä tahansa lumisen paikan sääennusteesta: purkista etsittävä lämpötila-alue, lumen laatu ja seuraavat 3 päivää. Ilmainen.',
    heading: 'Suksien voitelu tämän päivän sään mukaan',
    intro:
      'Weatherpin valitsee voiteen valitsemasi paikan sääennusteesta: purkista etsittävän lämpötila-alueen perinteiseen hiihtoon (pito ja luisto) ja vapaaseen (luisto ja pohjan rihlaus) sekä lumen laadun. Myös seuraaville 3 päivälle.',
    button: {
      href: '/#ski-wax&at=67.80,24.81&name=Levi',
      label: '⛷️ Avaa voitelu',
      hint: 'Avautuu aloituspaikallesi, jos olet valinnut sellaisen, muuten Leville. Napauta sitten kartalta mitä tahansa paikkaa, jossa on lunta.',
    },
    picture: picture(
      'Voitelukortti: päivän lämpötilat ja lumen laatu, perinteisen pito- ja luistovoide sekä vapaan luistovoide ja rihlaus.',
      'Esimerkki: uutta lunta −7…−3 °C (kuva englanninkielisestä näkymästä).',
    ),
    sections: [
      {
        heading: 'Miten voide valitaan',
        html: `
<p>Se katsoo päiväsaikaa klo 10–16 paikallista aikaa (tänään jäljellä olevat tunnit) paikan ennusteesta ja päättelee ensin lumen laadun:</p>
<ul>
  <li><strong>Uusi lumi</strong>: sataa lunta, tai sitä on tullut vähintään 1 cm samana tai edellisenä päivänä.</li>
  <li><strong>Vanha lumi</strong>: ei uutta lunta kahteen päivään, ja molemmat pakkasella.</li>
  <li><strong>Märkä lumi</strong>: sadetta tai räntää, tai plussan puolella.</li>
  <li><strong>Jäinen latu</strong>: ollut plussalla, joten latu on jäätynyt uudelleen.</li>
  <li><strong>Nollakeli</strong>: sataa lunta noin 0 °C:ssa (±1 °C), hankalin voitelukeli.</li>
  <li><strong>Kova pakkanen</strong>: alle −12 °C.</li>
</ul>`,
      },
      {
        heading: 'Pitovoide perinteiseen hiihtoon',
        html: `
<p>Kova pitovoide päivän lämpötilan mukaan (vanha lumi lasketaan 2 °C lämpimämmäksi):</p>
<ul>
  <li>alle −10 °C: usein vihreä</li>
  <li>−10…−2 °C: usein sininen</li>
  <li>−2…0 °C: usein violetti</li>
  <li>yli 0 °C: usein punainen</li>
</ul>
<p>Märkä lumi: punainen kova voide, kun sataa lunta +3 °C:een asti, muuten märän kelin klisteri. Jäinen latu: sininen klisteri. Nollakeli: karvapohjasukset tai nollakelin voide ohuina kerroksina.</p>`,
      },
      {
        heading: 'Luistovoide ja vapaa hiihto',
        html: `
<p>Luistovoide samalle lämpötila-alueelle sekä perinteisen että vapaan suksiin. Vapaalle se kertoo myös pohjan rihlauksen: karkea märällä lumella ja nollakelillä, hieno uudella lumella, kovalla pakkasella tai alle −8 °C:ssa, muuten keskikarkea.</p>
<p>Värit ovat useimpien pohjoismaisten voidevalmistajien yhteinen järjestys, mutta jokaisen merkin tarkat lämpötila-alueet vaihtelevat: <strong>katso purkkiin painettu lämpötila-alue</strong>. Siksi Weatherpin kertoo alueen ensin.</p>`,
      },
    ],
    data: `
<p>Lämpötilat, lumisade ja lumen syvyys tulevat <a href="https://open-meteo.com/">Open-Meteon</a> ennusteesta (CC BY 4.0). Voiteluohje on Weatherpinin oma nyrkkisääntö tuosta ennusteesta: se ei näe latua, sen kulumista eikä ilmankosteutta ladulla. Voidevalmistajien omat päivittäiset suositukset eivät ole avointa dataa, joten niitä ei käytetä.</p>`,
    questions: [
      {
        q: 'Missä se toimii?',
        a: 'Missä tahansa kartalla, jossa ennusteen mukaan on maassa vähintään 5 cm lunta: napauta paikkaa ja valitse ⋯ Lisää → Suksivoide.',
      },
      {
        q: 'Mitä merkkejä?',
        a: 'Ei mitään nimeltä: ohje on lämpötila-alue ja voiteen laji, jonka voit katsoa minkä tahansa merkin taulukosta. Kaikki ohjeet ovat fluorittomia.',
      },
      {
        q: 'Mitä se maksaa?',
        a: 'Ei mitään. Weatherpin on ilmainen, ilman mainoksia ja ilman tiliä.',
      },
    ],
  },
];
