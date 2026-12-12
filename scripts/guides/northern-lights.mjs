// The northern lights guide (src/render/sky.ts addAurora, weather/aurora.ts).
// Keep the conditions in step with sky.ts.

export const NORTHERN_LIGHTS = [
  {
    topic: 'northern-lights',
    lang: 'en',
    path: '/northern-lights/',
    title: 'Northern lights now: the chance at your place · Weatherpin',
    description:
      'Can you see the northern lights tonight? The chance right now at any place on the map, from NOAA’s aurora model, together with the clouds, the darkness and the moon. Free, no ads.',
    heading: 'Northern lights: the chance right now',
    intro:
      'Tap a place far north (or far south) after dark, and Weatherpin tells you the chance of seeing the aurora there now – only when it’s dark and clear enough to be worth going out, with the clouds and the moon beside it.',
    button: {
      href: '/',
      label: '🌌 Open the map',
      hint: 'Tap a place at night; the chance shows in the Sky section when there is one.',
    },
    sections: [
      {
        heading: 'When it shows',
        html: `
<p>The Sky section of the weather shows “Northern lights: chance 35 % now” (or southern lights) when all of these are true:</p>
<ul>
  <li>the place is at least 45° north or south;</li>
  <li>the sun is more than 6° below the horizon, so it’s dark enough;</li>
  <li>the cloud cover is at most half of the sky;</li>
  <li>the chance is at least 10 %.</li>
</ul>
<p>It also says when the aurora is likely to be low in the north (or south), so you know where to look. 🔭 in the Sky section shows the sky over the place, with the aurora when there’s a chance.</p>`,
      },
      {
        heading: 'Its limits',
        html: `
<p>It’s a chance for the next half hour or so, from a model of the solar wind, not a sighting. Auroras come and go within minutes, and town lights hide the faint ones: go somewhere dark, look north, and give your eyes ten minutes.</p>`,
      },
    ],
    data: `
<p>The chance comes from the OVATION aurora model of NOAA’s <a href="https://www.swpc.noaa.gov/products/aurora-30-minute-forecast">Space Weather Prediction Center</a> (public domain), updated every few minutes. Clouds and the forecast come from <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0); the sun and the moon are worked out in your browser.</p>`,
    questions: [
      {
        q: 'Does it warn me when the aurora comes?',
        a: 'No: Weatherpin sends no notifications. Open it when it’s dark and clear.',
      },
      {
        q: 'Why doesn’t it show at my place?',
        a: 'It’s still too light, too cloudy, too far south, or the chance is under 10 %.',
      },
    ],
  },
  {
    topic: 'northern-lights',
    lang: 'fi',
    path: '/fi/revontulet/',
    title: 'Revontulet nyt: todennäköisyys omalla paikallasi · Weatherpin',
    description:
      'Näkyvätkö revontulet tänä iltana? Todennäköisyys juuri nyt missä tahansa kartan paikassa NOAA:n revontulimallista, yhdessä pilvien, pimeyden ja kuun kanssa. Ilmainen, ei mainoksia.',
    heading: 'Revontulet: todennäköisyys juuri nyt',
    intro:
      'Napauta pimeän tultua paikkaa kaukana pohjoisessa (tai etelässä), niin Weatherpin kertoo, kuinka todennäköisesti revontulet näkyvät siellä nyt – vain kun on tarpeeksi pimeää ja selkeää, että ulos kannattaa lähteä, ja pilvet ja kuu rinnalla.',
    button: {
      href: '/',
      label: '🌌 Avaa kartta',
      hint: 'Napauta paikkaa yöllä; todennäköisyys näkyy Taivas-osiossa, kun sitä on.',
    },
    sections: [
      {
        heading: 'Milloin se näkyy',
        html: `
<p>Sään Taivas-osio näyttää ”Revontulet: todennäköisyys nyt 35 %”, kun kaikki nämä pitävät paikkansa:</p>
<ul>
  <li>paikka on vähintään 45° pohjoista tai eteläistä leveyttä;</li>
  <li>aurinko on yli 6° horisontin alapuolella, joten on tarpeeksi pimeää;</li>
  <li>pilvisyys on enintään puolet taivaasta;</li>
  <li>todennäköisyys on vähintään 10 %.</li>
</ul>
<p>Se kertoo myös, jos revontulet ovat todennäköisesti matalalla pohjoisessa, jotta tiedät, mihin katsoa. Taivas-osion 🔭 näyttää taivaan paikan yllä, revontulet mukana, kun niihin on mahdollisuus.</p>`,
      },
      {
        heading: 'Rajoitukset',
        html: `
<p>Se on todennäköisyys noin seuraavalle puolelle tunnille aurinkotuulen mallista, ei havainto. Revontulet tulevat ja menevät minuuteissa, ja kaupungin valot peittävät himmeät: mene pimeään paikkaan, katso pohjoiseen ja anna silmien tottua kymmenen minuuttia.</p>`,
      },
    ],
    data: `
<p>Todennäköisyys tulee Yhdysvaltain avaruussääkeskuksen (NOAA <a href="https://www.swpc.noaa.gov/products/aurora-30-minute-forecast">Space Weather Prediction Center</a>) OVATION-revontulimallista (vapaasti käytettävä), joka päivittyy muutaman minuutin välein. Pilvet ja ennuste tulevat <a href="https://open-meteo.com/">Open-Meteolta</a> (CC BY 4.0); aurinko ja kuu lasketaan selaimessasi.</p>`,
    questions: [
      {
        q: 'Varoittaako se, kun revontulet tulevat?',
        a: 'Ei: Weatherpin ei lähetä ilmoituksia. Avaa se, kun on pimeää ja selkeää.',
      },
      {
        q: 'Miksei se näy paikallani?',
        a: 'On vielä liian valoisaa tai pilvistä, paikka on liian etelässä, tai todennäköisyys on alle 10 %.',
      },
    ],
  },
];
