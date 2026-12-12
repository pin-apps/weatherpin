// The rain radar guide (src/radar/, CLAUDE.md: RainViewer, MSC GeoMet).

export const RAIN_RADAR = [
  {
    topic: 'rain-radar',
    lang: 'en',
    path: '/rain-radar/',
    title: 'Rain radar on a world map, free and without ads · Weatherpin',
    description:
      'Where is it raining or snowing now? A free rain radar on a world map with the past 2 hours to play, 1 km snow and rain radar over Canada and the US, and the forecast for any place you tap. No ads, no account.',
    heading: 'Rain radar on a world map',
    intro:
      'See where it’s raining or snowing right now, anywhere radars cover, and play the past 2 hours to see where the showers are heading. Tap any place for its forecast: the next 24 hours and 7 days.',
    button: {
      href: '/#radar',
      label: '🌧️ Open the rain radar',
      hint: 'Opens the map with the radar on. Later: the map layers button next to the “my location” button.',
    },
    sections: [
      {
        heading: 'What you see',
        html: `
<ul>
  <li>The latest radar picture over the map, in the colours of rain and snow.</li>
  <li>▶ plays the past 2 hours, so you can see which way the rain is moving.</li>
  <li>Over Canada and the United States, Environment Canada’s 1 km radar every 6 minutes, and from November to March its snow radar north of 40° N.</li>
  <li>Tap anywhere for that place’s weather, warnings where the national weather service offers them, and when the rain should stop.</li>
</ul>`,
      },
      {
        heading: 'Its limits',
        html: `
<p>Radar sees only where there are radars: over most oceans, deserts and much of Africa and Asia there’s nothing to show. It shows the past and now, not the future: for later, use the forecast. Close up the picture gets blocky, as the radar images go to about zoom level 7.</p>`,
      },
    ],
    data: `
<p>The radar comes from <a href="https://www.rainviewer.com/">RainViewer</a> (free for personal use) and, over North America, from Environment and Climate Change Canada’s <a href="https://eccc-msc.github.io/open-data/msc-geomet/readme_en/">MSC GeoMet</a> (Canadian and US radars, Open Government Licence – Canada). The forecast comes from <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0). The radar is off until you turn it on, and nothing loads while the page is hidden.</p>`,
    questions: [
      {
        q: 'Is it free?',
        a: 'Yes: no ads, no account, no paid version.',
      },
      {
        q: 'Does it work on a phone?',
        a: 'Yes, in any browser. On an iPhone, Share → Add to Home Screen gives it an icon like an app.',
      },
    ],
  },
  {
    topic: 'rain-radar',
    lang: 'fi',
    path: '/fi/sadetutka/',
    title: 'Sadetutka maailmankartalla, ilmainen ja ilman mainoksia · Weatherpin',
    description:
      'Missä sataa nyt? Ilmainen sadetutka maailmankartalla, kahden viime tunnin animaatio, Kanadan ja Yhdysvaltain 1 km:n sade- ja lumitutka sekä ennuste mihin tahansa napauttamaasi paikkaan. Ei mainoksia, ei tiliä.',
    heading: 'Sadetutka maailmankartalla',
    intro:
      'Näe, missä sataa vettä tai lunta juuri nyt kaikkialla, missä on tutkia, ja toista kaksi viime tuntia nähdäksesi, mihin kuurot ovat menossa. Napauta mitä tahansa paikkaa, niin näet sen ennusteen: seuraavat 24 tuntia ja 7 päivää.',
    button: {
      href: '/#radar',
      label: '🌧️ Avaa sadetutka',
      hint: 'Avaa kartan tutka päällä. Myöhemmin: karttatasojen painike sijaintipainikkeen vieressä.',
    },
    sections: [
      {
        heading: 'Mitä näet',
        html: `
<ul>
  <li>Uusin tutkakuva kartan päällä sateen ja lumen väreissä.</li>
  <li>▶ toistaa kaksi viime tuntia, joten näet, mihin suuntaan sade liikkuu.</li>
  <li>Kanadan ja Yhdysvaltain yllä Kanadan ympäristöministeriön 1 km:n tutka 6 minuutin välein, ja marraskuusta maaliskuuhun sen lumitutka 40. leveyspiirin pohjoispuolella.</li>
  <li>Napauta mitä tahansa kohtaa, niin näet sen paikan sään, varoitukset siellä, missä sääpalvelu niitä tarjoaa, ja milloin sade lakkaa.</li>
</ul>`,
      },
      {
        heading: 'Rajoitukset',
        html: `
<p>Tutka näkee vain siellä, missä on tutkia: useimmilla merillä, aavikoilla ja suuressa osassa Afrikkaa ja Aasiaa ei ole mitään näytettävää. Se näyttää menneen ja nykyhetken, ei tulevaa: myöhempään katso ennuste. Lähelle zoomattuna kuva muuttuu palikkamaiseksi, koska tutkakuvat ulottuvat noin zoomaustasolle 7.</p>`,
      },
    ],
    data: `
<p>Tutkakuvat tulevat <a href="https://www.rainviewer.com/">RainViewerilta</a> (ilmainen henkilökohtaiseen käyttöön) ja Pohjois-Amerikan yllä Kanadan ympäristö- ja ilmastonmuutosministeriön <a href="https://eccc-msc.github.io/open-data/msc-geomet/readme_en/">MSC GeoMet</a> -palvelusta (Kanadan ja Yhdysvaltain tutkat, Open Government Licence – Canada). Ennuste tulee <a href="https://open-meteo.com/">Open-Meteolta</a> (CC BY 4.0). Tutka on pois päältä, kunnes laitat sen päälle, eikä mitään ladata, kun sivu on piilossa.</p>`,
    questions: [
      {
        q: 'Onko se ilmainen?',
        a: 'Kyllä: ei mainoksia, ei tiliä, ei maksullista versiota.',
      },
      {
        q: 'Toimiiko se puhelimessa?',
        a: 'Kyllä, millä tahansa selaimella. iPhonessa Jaa → Lisää Koti-valikkoon antaa sille kuvakkeen kuin sovellukselle.',
      },
    ],
  },
];
