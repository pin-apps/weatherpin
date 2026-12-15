// The drift game gives exactly the same run in every browser and on the
// server (src/drift/exact-math.ts): the daily challenge replays runs on the
// server, so a last-digit difference in Math.sin between Safari and Chrome
// could otherwise change a score. No browser page needed.

import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { STANDARD_CAR, carStats } from '../src/drift/car';
import { makeCourse } from '../src/drift/course';
import { acos, atan2, cos, exp, hypot, sin } from '../src/drift/exact-math';
import {
  finish,
  finished,
  newWorld,
  seededRandom,
  step,
  windPush,
  type Steer,
} from '../src/drift/physics';

test.describe('drift: the same run everywhere', () => {
  test('its own sin, cos, acos, atan2, exp and hypot agree with Math to the last digits', () => {
    for (let i = 0; i <= 2000; i++) {
      const x = (i / 2000 - 0.5) * 80;
      expect(sin(x)).toBeCloseTo(Math.sin(x), 14);
      expect(cos(x)).toBeCloseTo(Math.cos(x), 14);
      const y = (i / 2000) * 2 - 1;
      expect(acos(y)).toBeCloseTo(Math.acos(y), 14);
      expect(atan2(y, x)).toBeCloseTo(Math.atan2(y, x), 14);
      expect(exp(-y * 2)).toBeCloseTo(Math.exp(-y * 2), 14);
      expect(hypot(x, y)).toBeCloseTo(Math.hypot(x, y), 12);
    }
  });

  test('the game code uses none of Math’s own curved functions', () => {
    for (const file of ['physics', 'course', 'car', 'surface']) {
      const code = readFileSync(new URL(`../src/drift/${file}.ts`, import.meta.url), 'utf8');
      expect(code, file).not.toMatch(
        /Math\.(sin|cos|tan|asin|acos|atan2?|exp|log|pow|hypot|cbrt)\b/,
      );
    }
  });

  test('a scripted run ends exactly where it always has', () => {
    const random = seededRandom(2026);
    const world = newWorld(
      'ice',
      windPush(6, 250),
      makeCourse('2026-12-15'),
      carStats({ ...STANDARD_CAR, engine: 'big' }, { temperature: -4, power: 1.03 }),
    );
    let steer: Steer = 0;
    while (!finished(world)) {
      if (random() < 0.06) steer = (Math.floor(random() * 3) - 1) as Steer;
      step(world, steer);
    }
    finish(world);
    // Recorded in Node; Chromium and WebKit gave the very same bits
    // (checked 2026-12-15). A change here means runs replay differently.
    expect({ score: world.score, x: world.x, y: world.y, heading: world.heading }).toEqual({
      score: 248,
      x: 123.3518872350269,
      y: 97.85818321762143,
      heading: -13.38972667670687,
    });
  });
});
