#!/usr/bin/env python3
"""Makes src/sky-view/stars-data.ts for the sky viewer's camera view.

From d3-celestial's data (https://github.com/ofrohn/d3-celestial, BSD-3,
copyright (c) 2015 Olaf Frohn): download stars.6.json and
constellations.lines.json from its data/ folder into a folder of their
own, then run

    python3 -I scripts/make-stars.py <that folder>

Kept: stars of magnitude 3.5 or brighter (~290), the lines of the
constellations named below, a few bright stars' names. Positions J2000,
rounded to 0.1°: plenty for the eye (precession since 2000 is ~0.4°).
"""

import json
import sys
from pathlib import Path

MAX_MAG = 3.5

# The constellations drawn: d3-celestial's most prominent (rank 1) plus a
# few people look for. Names: English, Finnish, Swedish, Norwegian.
CONSTELLATIONS = {
    'And': ('Andromeda', 'Andromeda', 'Andromeda', 'Andromeda'),
    'Aql': ('Aquila', 'Kotka', 'Örnen', 'Ørnen'),
    'Ari': ('Aries', 'Oinas', 'Väduren', 'Væren'),
    'Aur': ('Auriga', 'Ajomies', 'Kusken', 'Kusken'),
    'Boo': ('Boötes', 'Karhunvartija', 'Björnvaktaren', 'Bjørnevokteren'),
    'CMa': ('Canis Major', 'Iso koira', 'Stora hunden', 'Store hund'),
    'CMi': ('Canis Minor', 'Pieni koira', 'Lilla hunden', 'Lille hund'),
    'Car': ('Carina', 'Köli', 'Kölen', 'Kjølen'),
    'Cas': ('Cassiopeia', 'Kassiopeia', 'Cassiopeja', 'Kassiopeia'),
    'Cen': ('Centaurus', 'Kentauri', 'Kentauren', 'Kentauren'),
    'Cet': ('Cetus', 'Valaskala', 'Valfisken', 'Hvalen'),
    'Cru': ('Southern Cross', 'Etelän risti', 'Södra korset', 'Sydkorset'),
    'Cyg': ('Cygnus', 'Joutsen', 'Svanen', 'Svanen'),
    'Eri': ('Eridanus', 'Eridanus', 'Eridanus', 'Eridanus'),
    'Gem': ('Gemini', 'Kaksoset', 'Tvillingarna', 'Tvillingene'),
    'Leo': ('Leo', 'Leijona', 'Lejonet', 'Løven'),
    'Lyr': ('Lyra', 'Lyyra', 'Lyran', 'Lyren'),
    'Ori': ('Orion', 'Orion', 'Orion', 'Orion'),
    'Peg': ('Pegasus', 'Pegasos', 'Pegasus', 'Pegasus'),
    'Per': ('Perseus', 'Perseus', 'Perseus', 'Perseus'),
    'Sco': ('Scorpius', 'Skorpioni', 'Skorpionen', 'Skorpionen'),
    'Sgr': ('Sagittarius', 'Jousimies', 'Skytten', 'Skytten'),
    'Tau': ('Taurus', 'Härkä', 'Oxen', 'Tyren'),
    'UMa': ('Ursa Major', 'Otava', 'Stora björnen', 'Store bjørn'),
    'UMi': ('Ursa Minor', 'Pieni karhu', 'Lilla björnen', 'Lille bjørn'),
    'Vir': ('Virgo', 'Neitsyt', 'Jungfrun', 'Jomfruen'),
}

# Named bright stars (Hipparcos number): English, Finnish, Swedish, Norwegian.
STAR_NAMES = {
    32349: ('Sirius',) * 4,
    30438: ('Canopus',) * 4,
    69673: ('Arcturus',) * 4,
    71683: ('Alpha Centauri',) * 4,
    91262: ('Vega',) * 4,
    24608: ('Capella',) * 4,
    24436: ('Rigel',) * 4,
    37279: ('Procyon',) * 4,
    27989: ('Betelgeuse',) * 4,
    7588: ('Achernar',) * 4,
    97649: ('Altair',) * 4,
    21421: ('Aldebaran',) * 4,
    80763: ('Antares',) * 4,
    65474: ('Spica',) * 4,
    37826: ('Pollux',) * 4,
    113368: ('Fomalhaut',) * 4,
    102098: ('Deneb',) * 4,
    49669: ('Regulus',) * 4,
    11767: ('Polaris', 'Pohjantähti', 'Polstjärnan', 'Nordstjernen'),
}


def tenth(value: float) -> int:
    return round(value * 10)


def main(folder: Path) -> None:
    stars = json.loads((folder / 'stars.6.json').read_text())['features']
    lines = json.loads((folder / 'constellations.lines.json').read_text())['features']

    kept = []
    found_names = set()
    for star in stars:
        mag = star['properties']['mag']
        hip = star['id']
        if mag > MAX_MAG and hip not in STAR_NAMES:
            continue
        ra, dec = star['geometry']['coordinates']
        # d3-celestial gives right ascension as −180…180°.
        kept.append((tenth(ra % 360), tenth(dec), tenth(mag), hip))
    kept.sort(key=lambda s: s[2])

    named = []
    for index, (_, _, _, hip) in enumerate(kept):
        if hip in STAR_NAMES:
            named.append((index, STAR_NAMES[hip]))
            found_names.add(hip)
    missing = set(STAR_NAMES) - found_names
    if missing:
        sys.exit(f'Named stars not found: {sorted(missing)}')

    figures = []
    for feature in lines:
        key = feature['id']
        if key not in CONSTELLATIONS:
            continue
        strokes = [
            [value for ra, dec in stroke for value in (tenth(ra % 360), tenth(dec))]
            for stroke in feature['geometry']['coordinates']
        ]
        figures.append((key, CONSTELLATIONS[key], strokes))
    if len(figures) != len(CONSTELLATIONS):
        sys.exit('Some constellations have no lines')
    figures.sort()

    out = [
        '// Made by scripts/make-stars.py from d3-celestial\'s data: do not edit.',
        '// https://github.com/ofrohn/d3-celestial',
        '// Copyright (c) 2015, Olaf Frohn. All rights reserved. Redistribution and',
        '// use, with or without modification, are permitted under the BSD',
        '// 3-Clause licence: this notice is kept, and About credits it.',
        '// Positions J2000 in tenths of a degree (right ascension 0–3600,',
        '// declination −900–900), magnitudes in tenths.',
        '',
        '/** Stars, brightest first: right ascension, declination, magnitude. */',
        'export const STARS: readonly number[] = [',
    ]
    out += [f'  {ra}, {dec}, {mag},' for ra, dec, mag, _ in kept]
    out += [
        '];',
        '',
        '/** Named stars: an index in STARS, then the name in en, fi, sv, nb. */',
        'export const STAR_NAMES: readonly (readonly [number, string, string, string, string])[] = [',
    ]
    out += [f'  [{index}, {", ".join(json.dumps(n, ensure_ascii=False) for n in names)}],' for index, names in named]
    out += [
        '];',
        '',
        '/**',
        ' * Constellations: the name in en, fi, sv, nb, then the strokes of its',
        ' * figure, each a list of right ascension, declination pairs.',
        ' */',
        'export const FIGURES: readonly (readonly [',
        '  readonly [string, string, string, string],',
        '  readonly (readonly number[])[],',
        '])[] = [',
    ]
    for _, names, strokes in figures:
        out.append(f'  [[{", ".join(json.dumps(n, ensure_ascii=False) for n in names)}], [')
        out += [f'    [{", ".join(str(v) for v in stroke)}],' for stroke in strokes]
        out.append('  ]],')
    out += ['];', '']
    target = Path(__file__).resolve().parent.parent / 'src' / 'sky-view' / 'stars-data.ts'
    target.write_text('\n'.join(out))
    print(f'{len(kept)} stars, {len(named)} names, {len(figures)} constellations → {target}')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
