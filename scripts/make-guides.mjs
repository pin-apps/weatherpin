// The guide pages: plain pages about a feature, for search engines and for
// links (no app code; the app stays at /). Each explains a feature, its
// data and its limits, with a button that opens it in the app (a link
// such as /#ski-wax, src/feature-link.ts). Writes public/<path>/index.html
// for every page in scripts/guides/ and public/sitemap.xml (the app and
// every page, with each page's other languages).
// Run `node scripts/make-guides.mjs` after changing a page; a test runs it
// with --check and fails if the files are out of date.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { argv, exit } from 'node:process';
import { GUIDES } from './guides/index.mjs';

const SITE = 'https://weatherpin.app';

/** Words the template itself needs, per language. */
const WORDS = {
  en: {
    home: 'Weatherpin – weather map',
    more: 'More guides',
    data: 'Where the data comes from',
    questions: 'Questions',
    free: 'Free, no ads, no account. Works in any browser; add it to the home screen like an app.',
    about: 'About Weatherpin, sources and privacy',
    other: 'Suomeksi',
  },
  fi: {
    home: 'Weatherpin – sääkartta',
    more: 'Lisää oppaita',
    data: 'Mistä tiedot tulevat',
    questions: 'Kysymyksiä',
    free: 'Ilmainen, ei mainoksia, ei tiliä. Toimii kaikilla selaimilla; voit lisätä sen aloitusnäytölle kuin sovelluksen.',
    about: 'Tietoa Weatherpinistä, lähteet ja tietosuoja',
    other: 'In English',
  },
};

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const url = (path) => `${SITE}${path}`;

/** A JPEG's width and height, from its frame header. */
function jpegSize(path) {
  const data = readFileSync(new URL(`../public${path}`, import.meta.url));
  for (let at = 2; at < data.length; at += 2 + data.readUInt16BE(at + 2)) {
    if (data[at + 1] === 0xc0 || data[at + 1] === 0xc2) {
      return { height: data.readUInt16BE(at + 5), width: data.readUInt16BE(at + 7) };
    }
  }
  throw new Error(`${path}: no size found`);
}

/** The same topic in the other languages. */
const versions = (guide) => GUIDES.filter((other) => other.topic === guide.topic);

function head(guide) {
  const alternates = versions(guide)
    .map((one) => `    <link rel="alternate" hreflang="${one.lang}" href="${url(one.path)}" />`)
    .concat(
      versions(guide)
        .filter((one) => one.lang === 'en')
        .map((one) => `    <link rel="alternate" hreflang="x-default" href="${url(one.path)}" />`),
    )
    .join('\n');
  const picture = guide.picture ? url(guide.picture.src) : `${SITE}/og-image.png`;
  return `  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escape(guide.title)}</title>
    <meta name="description" content="${escape(guide.description)}" />
    <link rel="canonical" href="${url(guide.path)}" />
${alternates}
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Weatherpin" />
    <meta property="og:url" content="${url(guide.path)}" />
    <meta property="og:title" content="${escape(guide.heading)}" />
    <meta property="og:description" content="${escape(guide.description)}" />
    <meta property="og:image" content="${picture}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="theme-color" content="#0b63ce" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="stylesheet" href="/guide.css" />
  </head>`;
}

const section = ({ heading, html }) => `      <section>
        <h2>${escape(heading)}</h2>
${html.trim().replace(/^/gm, '        ')}
      </section>`;

function page(guide) {
  const words = WORDS[guide.lang];
  const other = versions(guide).find((one) => one.lang !== guide.lang);
  const more = GUIDES.filter((one) => one.lang === guide.lang && one.topic !== guide.topic);
  const size = guide.picture && jpegSize(guide.picture.src);
  const picture = guide.picture
    ? `      <figure>
        <img src="${guide.picture.src}" alt="${escape(guide.picture.alt)}" width="${size.width}" height="${size.height}" />
        <figcaption>${escape(guide.picture.caption)}</figcaption>
      </figure>\n`
    : '';
  const questions = guide.questions.length
    ? `      <section>
        <h2>${escape(words.questions)}</h2>
${guide.questions
  .map(
    ({ q, a }) => `        <h3>${escape(q)}</h3>
        <p>${a}</p>`,
  )
  .join('\n')}
      </section>\n`
    : '';
  return `<!doctype html>
<!-- Made by scripts/make-guides.mjs from scripts/guides/: edit it there. -->
<html lang="${guide.lang}">
${head(guide)}
  <body>
    <header>
      <a class="home" href="/"><img src="/favicon.svg" alt="" width="28" height="28" />${escape(words.home)}</a>
${other ? `      <a class="language" href="${other.path}" hreflang="${other.lang}" lang="${other.lang}">${escape(words.other)}</a>\n` : ''}    </header>
    <main>
      <h1>${escape(guide.heading)}</h1>
      <p class="intro">${guide.intro}</p>
      <p class="open"><a class="button" href="${escape(guide.button.href)}">${escape(guide.button.label)}</a></p>
      <p class="hint">${escape(guide.button.hint)}</p>
${picture}${guide.sections.map(section).join('\n')}
${section({ heading: words.data, html: guide.data })}
${questions}    </main>
    <footer>
      <p>${escape(words.free)}</p>
${
  more.length
    ? `      <h2>${escape(words.more)}</h2>
      <ul>
${more.map((one) => `        <li><a href="${one.path}">${escape(one.heading)}</a></li>`).join('\n')}
      </ul>\n`
    : ''
}      <p><a href="/#about">${escape(words.about)}</a></p>
    </footer>
  </body>
</html>
`;
}

function sitemap() {
  const entry = (path, guide) => {
    const alternates = guide
      ? versions(guide)
          .map(
            (one) =>
              `\n    <xhtml:link rel="alternate" hreflang="${one.lang}" href="${url(one.path)}" />`,
          )
          .join('')
      : '';
    return `  <url>\n    <loc>${url(path)}</loc>${alternates}\n  </url>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Made by scripts/make-guides.mjs. The app is one page (places are in
     the address's #part, which search engines don't treat as pages); then
     the guide pages, each with its other languages. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[entry('/'), ...GUIDES.map((guide) => entry(guide.path, guide))].join('\n')}
</urlset>
`;
}

const publicDir = new URL('../public/', import.meta.url);
const files = new Map([
  ...GUIDES.map((guide) => [new URL(`.${guide.path}index.html`, publicDir), page(guide)]),
  [new URL('sitemap.xml', publicDir), sitemap()],
]);

if (argv.includes('--check')) {
  // For the tests: every file as this script would write it.
  const stale = [...files]
    .filter(([file, text]) => {
      try {
        return readFileSync(file, 'utf8') !== text;
      } catch {
        return true;
      }
    })
    .map(([file]) => file.pathname);
  if (stale.length) {
    console.error(`Out of date (run node scripts/make-guides.mjs):\n${stale.join('\n')}`);
    exit(1);
  }
} else {
  for (const [file, text] of files) {
    mkdirSync(new URL('.', file), { recursive: true });
    writeFileSync(file, text);
  }
  console.log(`${GUIDES.length} guide pages and sitemap.xml written`);
}
