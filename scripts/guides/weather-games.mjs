// The weather games guide (src/quiz/, balloon/, drift/, maze/, slalom/).

const picture = (alt, caption) => ({ src: '/guide/weather-games.jpg', alt, caption });

export const WEATHER_GAMES = [
  {
    topic: 'weather-games',
    lang: 'en',
    path: '/weather-games/',
    title: 'Weather games: a daily temperature quiz and more · Weatherpin',
    description:
      'Guess today’s temperatures around the world, find a place from its weather, fly a balloon on the real winds and race in today’s weather. Free daily weather games, the same for everyone, no account.',
    heading: 'Weather games',
    intro:
      'Games made from the real weather, today’s, around the world: a new daily round every day, the same for everyone, so you can compare with friends.',
    button: {
      href: '/#quiz',
      label: '🌡️ Play today’s temperature quiz',
      hint: 'The other games: tap a place on the map, then ⋯ More → Games.',
    },
    picture: picture(
      'The temperature quiz: a place, its local time, and a slider to guess its high today.',
      'The temperature quiz.',
    ),
    sections: [
      {
        heading: 'The games',
        html: `
<ul>
  <li><strong>🌡️ Temperature quiz</strong>: five places, guess each one’s high today. Green within 2 °C, yellow within 5 °C. The daily round is the same for everyone; free play asks for the temperature right now.</li>
  <li><strong>🌍 Where is this weather?</strong>: the quiz turned round. You see the weather at a place now and tap the map where you think it is; points by distance.</li>
  <li><strong>🎈 Launch a balloon</strong>: from any place, on the forecast winds 1.5, 3 or 5.5 km up, for up to five days. Storms and heavy snow can bring it down.</li>
  <li><strong>🚗 Drift</strong>: 30 seconds on the day’s track, in the place’s weather: ice and snow make it slippery.</li>
  <li><strong>🌦️ Weather maze</strong>: a family-friendly maze where a sun blaster turns clouds into sunshine.</li>
  <li><strong>⛷️ Slalom</strong>: the day’s course in the snow and weather at the place; pick the right glide wax first.</li>
</ul>
<p>Scores and levels stay on your device. “Share result” sends a short text, with a link to race the same run.</p>`,
      },
    ],
    data: `
<p>The weather in the games is the real forecast from <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0). The daily rounds are picked from the date, so everyone gets the same places without any server keeping score.</p>`,
    questions: [
      {
        q: 'Do I need an account?',
        a: 'No. Nothing to sign up for; your best scores stay in your browser.',
      },
      {
        q: 'Are they for children?',
        a: 'Yes: no violence, no ads, no chat.',
      },
    ],
  },
  {
    topic: 'weather-games',
    lang: 'fi',
    path: '/fi/saapelit/',
    title: 'Sääpelit: päivittäinen lämpötilavisa ja muuta · Weatherpin',
    description:
      'Arvaa tämän päivän lämpötilat ympäri maailmaa, etsi paikka sen sään perusteella, lennätä kuumailmapalloa oikeilla tuulilla ja kilpaile tämän päivän säässä. Ilmaiset päivittäiset sääpelit, samat kaikille, ilman tiliä.',
    heading: 'Sääpelit',
    intro:
      'Pelejä oikeasta, tämän päivän säästä ympäri maailmaa: joka päivä uusi kierros, sama kaikille, joten voit verrata kavereiden kanssa.',
    button: {
      href: '/#quiz',
      label: '🌡️ Pelaa päivän lämpötilavisaa',
      hint: 'Muut pelit: napauta paikkaa kartalta ja valitse ⋯ Lisää → Pelit.',
    },
    picture: picture(
      'Lämpötilavisa: paikka, sen paikallinen aika ja liukusäädin sen päivän ylimmän lämpötilan arvaamiseen.',
      'Lämpötilavisa (kuva englanninkielisestä näkymästä).',
    ),
    sections: [
      {
        heading: 'Pelit',
        html: `
<ul>
  <li><strong>🌡️ Lämpötilavisa</strong>: viisi paikkaa, arvaa kunkin päivän ylin lämpötila. Vihreä 2 °C:n ja keltainen 5 °C:n tarkkuudella. Päivän kierros on sama kaikille; vapaa peli kysyy lämpötilaa juuri nyt.</li>
  <li><strong>🌍 Missä tämä sää on?</strong>: visa toisin päin. Näet paikan sään nyt ja napautat kartalta, missä luulet sen olevan; pisteet etäisyyden mukaan.</li>
  <li><strong>🎈 Lähetä pallo matkaan</strong>: mistä tahansa paikasta ennusteen tuulilla 1,5, 3 tai 5,5 km:n korkeudessa enintään viiden päivän ajan. Myrskyt ja kova lumisade voivat pudottaa sen.</li>
  <li><strong>🚗 Driftaa täällä</strong>: 30 sekuntia päivän radalla paikan säässä: jää ja lumi tekevät siitä liukkaan.</li>
  <li><strong>🌦️ Säälabyrintti</strong>: koko perheen labyrintti, jossa aurinkotykki muuttaa pilvet auringonpaisteeksi.</li>
  <li><strong>⛷️ Pujottelu</strong>: päivän rata paikan lumessa ja säässä; valitse ensin oikea luistovoide.</li>
</ul>
<p>Pisteet ja tasot pysyvät laitteellasi. ”Jaa tulos” lähettää lyhyen tekstin ja linkin, jolla voi ajaa saman radan.</p>`,
      },
    ],
    data: `
<p>Pelien sää on oikea ennuste <a href="https://open-meteo.com/">Open-Meteolta</a> (CC BY 4.0). Päivän kierrokset valitaan päivämäärästä, joten kaikki saavat samat paikat ilman palvelinta, joka pitäisi kirjaa pisteistä.</p>`,
    questions: [
      {
        q: 'Tarvitsenko tilin?',
        a: 'Et. Mihinkään ei tarvitse rekisteröityä; parhaat tuloksesi pysyvät selaimessasi.',
      },
      {
        q: 'Sopivatko ne lapsille?',
        a: 'Kyllä: ei väkivaltaa, ei mainoksia, ei chattia.',
      },
    ],
  },
];
