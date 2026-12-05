// "Where is this weather?"'s rules (src/quiz/where-game.ts), without a
// browser page: the day's places, distances and points.

import { expect, test } from '@playwright/test';
import { isLand } from '../src/places/random-place';
import { distanceKm, formatDistance, scoreDistance, wherePlaces } from '../src/quiz/where-game';

test.describe('where is this weather: rules', () => {
  test('the daily: the same 5 places all day, on land, new each day', () => {
    const today = wherePlaces('2026-11-15');
    expect(today).toHaveLength(5);
    expect(wherePlaces('2026-11-15')).toEqual(today);
    for (const place of today) expect(isLand(place.lat, place.lng)).toBe(true);
    expect(wherePlaces('2026-11-16')).not.toEqual(today);
  });

  test('distances along the Earth', () => {
    const helsinki = { lat: 60.17, lng: 24.94 };
    const stockholm = { lat: 59.33, lng: 18.07 };
    expect(distanceKm(helsinki, stockholm)).toBeCloseTo(396, -1);
    expect(distanceKm(helsinki, helsinki)).toBe(0);
    // Across the date line: the short way round.
    expect(distanceKm({ lat: 0, lng: 179 }, { lat: 0, lng: -179 })).toBeCloseTo(222, -1);
  });

  test('points fall off with the distance; green, yellow and red', () => {
    expect(scoreDistance(0)).toEqual({ points: 100, box: '🟩', km: 0 });
    expect(scoreDistance(500)).toMatchObject({ points: 78, box: '🟩' });
    expect(scoreDistance(1000)).toMatchObject({ points: 61, box: '🟨' });
    expect(scoreDistance(1500)).toMatchObject({ points: 47, box: '🟨' });
    expect(scoreDistance(2000)).toMatchObject({ points: 37, box: '🟥' });
    expect(scoreDistance(5000)).toMatchObject({ points: 8, box: '🟥' });
    expect(scoreDistance(20000).points).toBe(0);
  });

  test('km, or miles for °F', () => {
    expect(formatDistance(1234.4, false, 'en')).toBe('1,234 km');
    expect(formatDistance(1609.344, true, 'en')).toBe('1,000 mi');
  });
});
