// Lake ice in Finland from Syke's (the Finnish Environment Institute)
// hydrology API (rajapinnat.ymparisto.fi, CC BY 4.0, no key, open to
// browsers): total ice thickness measured by hand through a drilled hole at
// ~50 lake sites, about every 10 days in winter, or "too weak to measure".
// Both lists are downloaded whole (no location sent) and kept a while; the
// app takes the nearest site within 50 km with a reading from the last
// three weeks. A reading is one spot on one day: the line says so.

import { timeLimit } from '../weather/api';

const BASE = 'https://rajapinnat.ymparisto.fi/api/Hydrologiarajapinta/1.1/odata';
const NEAR_KM = 50;
const FRESH_DAYS = 21;
// Readings come every ~10 days, the sites barely ever change.
const MAX_AGE_MS = 3 * 60 * 60 * 1000;
// Syke's codes: quantity 9 is ice thickness; flag 41 the total thickness
// (cm), 43 "ice in sight but too weak to measure".
const ICE_THICKNESS = 9;
const TOTAL = 41;
const TOO_WEAK = 43;

export interface LakeIce {
  /** Syke's name for the site: "Näsijärvi, Tampere". */
  site: string;
  km: number;
  /** The day it was measured, "2026-12-14". */
  date: string;
  /** Total thickness in cm; 0 for no ice; 'weak' when too weak to measure. */
  ice: number | 'weak';
}

interface Site {
  id: number;
  name: string;
  lat: number;
  lng: number;
}

interface Reading {
  site: number;
  date: string;
  ice: number | 'weak';
}

/** Ice can lie from October to May (later in Lapland): asked only then. */
export function iceSeason(date = new Date()): boolean {
  const month = date.getMonth() + 1;
  return month >= 10 || month <= 5;
}

async function getJson(url: string): Promise<{ value?: unknown[] }> {
  // Asked for JSON (OData's default is XML); Accept keeps it a simple request.
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: timeLimit(),
  });
  if (!response.ok) throw new Error(`Syke: HTTP ${response.status}`);
  return response.json();
}

/** Syke's "642414" (64° 24′ 14″) as degrees; undefined if odd. */
export function degrees(text: unknown): number | undefined {
  if (typeof text !== 'string' || !/^\d{6}$/.test(text)) return undefined;
  const [d, m, s] = [0, 2, 4].map((at) => Number(text.slice(at, at + 2)));
  return m < 60 && s < 60 ? d + m / 60 + s / 3600 : undefined;
}

let loaded: { at: number; value: Promise<[Site[], Reading[]]> } | undefined;

function load(): Promise<[Site[], Reading[]]> {
  if (loaded && Date.now() - loaded.at < MAX_AGE_MS) return loaded.value;
  const since = new Date(Date.now() - FRESH_DAYS * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const sites = getJson(
    // Every ice site (~165, ~18 KB), not only those marked active: some
    // measured ones aren't. The readings decide which count.
    `${BASE}/Paikka?$filter=${encodeURIComponent(`Suure_Id eq ${ICE_THICKNESS}`)}` +
      '&$select=Paikka_Id,Nimi,KoordLat,KoordLong',
  ).then((data) =>
    (data.value ?? []).flatMap((row) => {
      const { Paikka_Id: id, Nimi: name, KoordLat, KoordLong } = row as Record<string, unknown>;
      const lat = degrees(KoordLat);
      const lng = degrees(KoordLong);
      return typeof id === 'number' && typeof name === 'string' && lat && lng
        ? [{ id, name, lat, lng }]
        : [];
    }),
  );
  const readings = getJson(
    `${BASE}/Jaanpaksuus?$filter=${encodeURIComponent(
      `Aika ge datetime'${since}T00:00:00' and (Lippu_Id eq ${TOTAL} or Lippu_Id eq ${TOO_WEAK})`,
    )}&$select=Paikka_Id,Aika,Arvo,Lippu_Id`,
  ).then((data) =>
    (data.value ?? []).flatMap((row): Reading[] => {
      const { Paikka_Id: site, Aika, Arvo, Lippu_Id: flag } = row as Record<string, unknown>;
      if (typeof site !== 'number' || typeof Aika !== 'string') return [];
      const date = Aika.slice(0, 10);
      if (date < since) return [];
      if (flag === TOO_WEAK) return [{ site, date, ice: 'weak' }];
      return typeof Arvo === 'number' && Arvo >= 0 && Arvo < 500 ? [{ site, date, ice: Arvo }] : [];
    }),
  );
  const value = Promise.all([sites, readings]);
  loaded = { at: Date.now(), value };
  value.catch(() => (loaded = undefined));
  return value;
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/**
 * The newest reading at the nearest site within 50 km that has one from the
 * last three weeks, or null.
 */
export async function fetchLakeIce(lat: number, lng: number): Promise<LakeIce | null> {
  const [sites, readings] = await load();
  const newest = new Map<number, Reading>();
  for (const reading of readings) {
    const known = newest.get(reading.site);
    // The newest day; on one day a thickness wins over "too weak".
    if (
      !known ||
      reading.date > known.date ||
      (reading.date === known.date && typeof reading.ice === 'number')
    ) {
      newest.set(reading.site, reading);
    }
  }
  let best: LakeIce | null = null;
  for (const site of sites) {
    const reading = newest.get(site.id);
    if (!reading) continue;
    const km = distanceKm(lat, lng, site.lat, site.lng);
    if (km <= NEAR_KM && (!best || km < best.km)) {
      best = { site: site.name, km, date: reading.date, ice: reading.ice };
    }
  }
  return best;
}
