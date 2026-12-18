// Syke's lake ice (rajapinnat.ymparisto.fi, src/ice/syke.ts): the sites and
// the readings of the last three weeks, as its OData API sends them. The
// test clock is 2026-11-15.

const site = (Paikka_Id: number, Nimi: string, KoordLat: string, KoordLong: string) => ({
  Paikka_Id,
  Nimi,
  KoordLat,
  KoordLong,
});

/** Tuusulanjärvi ~31 km north of Helsinki; Näsijärvi and Inarijärvi far away. */
export function iceSitesFixture() {
  return {
    value: [
      site(101, 'Tuusulanjärvi, Tuusula', '602600', '250300'),
      site(102, 'Näsijärvi, Tampere', '613000', '234500'),
      site(103, 'Inarijärvi, Inari', '690000', '274500'),
      // Odd coordinates: skipped.
      site(104, 'Broken', '6026', '250300'),
    ],
  };
}

export type IceKind = 'none' | 'measured' | 'weak';

const reading = (Paikka_Id: number, Aika: string, Arvo: number, Lippu_Id: number) => ({
  Paikka_Id,
  Aika: `${Aika}T00:00:00`,
  Arvo,
  Lippu_Id,
});

/** `none`: no readings yet (the default, so other tests show no ice line). */
export function iceReadingsFixture(kind: IceKind = 'none') {
  const near =
    kind === 'measured'
      ? [
          reading(101, '2026-11-02', 0, 43),
          reading(101, '2026-11-12', 12, 41),
          // Too old to count (the app checks too).
          reading(101, '2026-10-01', 30, 41),
        ]
      : kind === 'weak'
        ? [reading(101, '2026-11-12', 0, 43)]
        : [];
  return {
    value:
      kind === 'none'
        ? []
        : [...near, reading(102, '2026-11-12', 20, 41), reading(103, '2026-11-10', 25, 41)],
  };
}
