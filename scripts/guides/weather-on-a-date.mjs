// The "weather on a day" guide (src/past-weather.ts, src/weather/archive.ts).

const picture = (alt, caption) => ({
  src: '/guide/weather-on-a-date.jpg',
  alt,
  caption,
});

export const WEATHER_ON_A_DATE = [
  {
    topic: 'weather-on-a-date',
    lang: 'en',
    path: '/weather-on-a-date/',
    title: 'Weather on any date since 1940 – the weather on your birthday · Weatherpin',
    description:
      'What was the weather on the day you were born, married or moved? Any day since 1 January 1940, anywhere in the world: highs and lows, rain, snow, wind and sunshine, and how it compares with today. Free.',
    heading: 'What was the weather on that day?',
    intro:
      'Pick a place and a date – your birthday, a wedding, a storm you remember – and Weatherpin shows that day’s weather there: the high and low, rain and snow, wind and sunshine, and how it compares with today. Any day from 1 January 1940 to about a week ago, anywhere in the world.',
    button: {
      href: '/#past-weather&at=59.91,10.75&name=Oslo',
      label: '🎂 Open Weather on a day',
      hint: 'Opens for your start place if you have chosen one, else for Oslo. Then tap any place on the map.',
    },
    picture: picture(
      'The Weather on a day dialog: buttons for 1, 10 and 50 years ago, a date, and that day’s weather with a line comparing it with today.',
      'An example: the weather in Oslo 50 years ago.',
    ),
    sections: [
      {
        heading: 'What you see',
        html: `
<ul>
  <li>The day’s weather, its high and low temperature, rain, snowfall, the strongest wind and the hours of sunshine.</li>
  <li>“Today: …, 11° warmer”: the same place today, side by side.</li>
  <li>On snowy days, how the snow felt (wet and heavy, good for packing, or dry) and the snow on the ground.</li>
  <li>One tap for 1, 10 or 50 years ago, or any date you choose.</li>
  <li>“📸 Share as a picture”: a postcard of that day, “Greetings from 1976”.</li>
</ul>`,
      },
    ],
    data: `
<p>The weather of past days comes from <a href="https://open-meteo.com/en/docs/historical-weather-api">Open-Meteo’s Historical Weather API</a> (CC BY 4.0), which serves ERA5 from the Copernicus Climate Change Service. ERA5 is a <em>reanalysis</em>: a weather model run again over the past with all the observations of the time, on a grid of about 25 km. So it’s the weather of the area, not one weather station’s reading: in mountains, on coasts and in cities a thermometer on the spot may have shown something else.</p>`,
    questions: [
      {
        q: 'How far back does it go?',
        a: 'To 1 January 1940, everywhere in the world.',
      },
      {
        q: 'Why not yesterday?',
        a: 'The archive is finished about five days after each day, so the latest day you can pick is about a week ago. For the coming days, the app shows the forecast.',
      },
      {
        q: 'Is anything saved?',
        a: 'No. The dates you look at stay in your browser for that visit only.',
      },
    ],
  },
  {
    topic: 'weather-on-a-date',
    lang: 'fi',
    path: '/fi/saa-tiettyna-paivana/',
    title:
      'Sää minä päivänä tahansa vuodesta 1940 – millainen sää oli syntymäpäivänäsi · Weatherpin',
    description:
      'Millainen sää oli päivänä, jona synnyit, menit naimisiin tai muutit? Mikä tahansa päivä 1.1.1940 alkaen missä päin maailmaa tahansa: ylin ja alin lämpötila, sade, lumi, tuuli ja aurinko sekä vertailu tähän päivään. Ilmainen.',
    heading: 'Millainen sää oli sinä päivänä?',
    intro:
      'Valitse paikka ja päivä – syntymäpäiväsi, häät tai muistamasi myrsky – niin Weatherpin näyttää sen päivän sään siellä: ylimmän ja alimman lämpötilan, sateen ja lumen, tuulen ja auringonpaisteen sekä vertailun tähän päivään. Mikä tahansa päivä 1.1.1940 alkaen noin viikon päähän, missä päin maailmaa tahansa.',
    button: {
      href: '/#past-weather&at=60.17,24.94&name=Helsinki',
      label: '🎂 Avaa Sää tiettynä päivänä',
      hint: 'Avautuu aloituspaikallesi, jos olet valinnut sellaisen, muuten Helsinkiin. Napauta sitten kartalta mitä tahansa paikkaa.',
    },
    picture: picture(
      'Sää tiettynä päivänä -ikkuna: painikkeet vuosi, 10 ja 50 vuotta sitten, päivämäärä sekä sen päivän sää ja vertailu tähän päivään.',
      'Esimerkki: Oslon sää 50 vuotta sitten (kuva englanninkielisestä näkymästä).',
    ),
    sections: [
      {
        heading: 'Mitä näet',
        html: `
<ul>
  <li>Päivän sää, ylin ja alin lämpötila, sade, lumisade, kovin tuuli ja auringonpaistetunnit.</li>
  <li>”Tänään: …, 11° lämpimämpää”: sama paikka tänään rinnalla.</li>
  <li>Lumisina päivinä millaista lumi oli (märkää ja raskasta, hyvin pakkautuvaa tai kuivaa) ja lumen syvyys.</li>
  <li>Yhdellä napautuksella vuosi, 10 tai 50 vuotta sitten, tai mikä tahansa valitsemasi päivä.</li>
  <li>”📸 Jaa kuvana”: postikortti siitä päivästä, ”Terveisiä vuodelta 1976”.</li>
</ul>`,
      },
    ],
    data: `
<p>Menneiden päivien sää tulee <a href="https://open-meteo.com/en/docs/historical-weather-api">Open-Meteon Historical Weather API:sta</a> (CC BY 4.0), joka välittää Copernicus-ilmastopalvelun ERA5-aineistoa. ERA5 on <em>uusanalyysi</em>: sääennustemalli, joka on ajettu uudelleen menneisyyteen kaikilla sen ajan havainnoilla, noin 25 km:n ruudukossa. Se kertoo siis alueen sään, ei yhden sääaseman lukemaa: vuoristossa, rannikolla ja kaupungeissa paikan päällä ollut lämpömittari on voinut näyttää muuta.</p>`,
    questions: [
      {
        q: 'Kuinka kauas taaksepäin?',
        a: '1.1.1940 asti, kaikkialla maailmassa.',
      },
      {
        q: 'Miksei eilistä?',
        a: 'Arkisto valmistuu noin viisi päivää kunkin päivän jälkeen, joten uusin valittava päivä on noin viikon takaa. Tuleville päiville sovellus näyttää ennusteen.',
      },
      {
        q: 'Tallennetaanko mitään?',
        a: 'Ei. Katsomasi päivät pysyvät selaimessasi vain sen käynnin ajan.',
      },
    ],
  },
];
