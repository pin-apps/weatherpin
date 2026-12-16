// The drift game's rules (src/drift/physics.ts), its daily course
// (course.ts) and its road from the weather (surface.ts), without a browser
// page: steps, speeds, walls, drifting and banking, gates and laps, cones
// and time, the wind, 60 Hz vs 120 Hz.

import { expect, test } from '@playwright/test';
import {
  STANDARD_CAR,
  STANDARD_STATS,
  airPower,
  batteryPower,
  carCode,
  carFromCode,
  carStats,
  enginePower,
  tyreWarmth,
  type Car,
} from '../src/drift/car';
import { courseDay, makeCourse, type Course } from '../src/drift/course';
import {
  GRIP,
  HEIGHT,
  MAX_RUN_STEPS,
  addTime,
  RUN_STEPS,
  WIDTH,
  driftAngle,
  finish,
  newWorld,
  speedOf,
  step,
  stepsDue,
  windPush,
  type Steer,
  type World,
} from '../src/drift/physics';
import { roadFor } from '../src/drift/surface';
import type { Forecast } from '../src/weather/api';
import { forecastFixture } from './fixtures/forecast';

const still = { x: 0, y: 0 };

/** A course with one gate far away: an open track to test the car on. */
const OPEN: Course = {
  gates: [{ a: { x: 20, y: 20 }, b: { x: 60, y: 20 } }],
  pylons: [],
  start: { x: WIDTH / 2, y: HEIGHT - 60, heading: -Math.PI / 2 },
  puddles: [],
  eight: false,
};

function openTrack(surface: World['surface'] = 'dry', wind = still, car?: Car): World {
  const world = newWorld(surface, wind, OPEN, car ? carStats(car) : undefined);
  world.cones = [];
  return world;
}

function run(world: World, steps: number, steer: Steer = 0) {
  for (let i = 0; i < steps; i++) step(world, steer);
}

test.describe('drift physics', () => {
  test('60 Hz and 120 Hz screens run the same number of steps', () => {
    const count = (frameMs: number, frames: number) => {
      let spare = 0;
      let steps = 0;
      for (let i = 0; i < frames; i++) {
        const due = stepsDue(spare, frameMs);
        spare = due.spare;
        steps += due.steps;
      }
      return steps;
    };
    expect(count(1000 / 60, 120)).toBe(120);
    expect(count(1000 / 120, 240)).toBe(120);
    expect(stepsDue(0, 2000).steps).toBe(5);
  });

  test('no turning at a standstill; top speed 3.5; steering builds up', () => {
    const world = openTrack();
    const heading = world.heading;
    step(world, 1);
    expect(world.heading).toBe(heading);
    expect(world.steer).toBeCloseTo(1 / 8);
    const top = openTrack();
    run(top, 120);
    expect(speedOf(top)).toBeLessThanOrEqual(3.5 + 1e-9);
    expect(speedOf(top)).toBeGreaterThan(2.5);
  });

  test('a wall bounces the car back and costs 2 s, once while scraping', () => {
    const world = openTrack();
    world.y = 10;
    world.vy = -3;
    step(world, 0);
    expect(world.y).toBeGreaterThanOrEqual(10);
    expect(world.vy).toBeGreaterThan(0);
    expect(world.endAt).toBe(RUN_STEPS - 120);
    expect(world.events).toContainEqual({ type: 'wall' });
    // Driving into a wall: the car turns away from it, not stuck against it.
    for (const [x, y, heading] of [
      [12, 200, Math.PI],
      [WIDTH - 12, 200, 0.2],
      [190, 12, -Math.PI / 2],
      [190, HEIGHT - 12, Math.PI / 2 - 0.3],
    ]) {
      const stuck = openTrack('dry');
      Object.assign(stuck, { x, y, heading, vx: Math.cos(heading) * 3, vy: Math.sin(heading) * 3 });
      run(stuck, 60);
      const awayX = Math.min(stuck.x, WIDTH - stuck.x);
      const awayY = Math.min(stuck.y, HEIGHT - stuck.y);
      expect(Math.min(awayX, awayY), `${x},${y}`).toBeGreaterThan(40);
      expect(stuck.endAt).toBe(RUN_STEPS - 120);
    }
    const circling = openTrack('ice');
    run(circling, RUN_STEPS, 1);
    expect(circling.x).toBeGreaterThanOrEqual(0);
    expect(circling.x).toBeLessThanOrEqual(WIDTH);
    expect(circling.y).toBeGreaterThanOrEqual(0);
    expect(circling.y).toBeLessThanOrEqual(HEIGHT);
  });

  test('drift points are banked when a drift ends cleanly; ice slides more', () => {
    const scoreOn = (surface: World['surface']) => {
      const world = openTrack(surface);
      run(world, 60);
      for (let i = 0; i < 6; i++) run(world, 40, i % 2 ? 1 : -1);
      run(world, 30);
      finish(world);
      return world;
    };
    const ice = scoreOn('ice');
    const dry = scoreOn('dry');
    expect(ice.score).toBeGreaterThan(0);
    // Ice slides more: longer skid marks.
    expect(ice.skids.filter(Boolean).length).toBeGreaterThan(dry.skids.filter(Boolean).length);
    expect(ice.events.some((e) => e.type === 'banked')).toBe(true);
    expect(ice.pending).toBe(0);
    expect(GRIP.ice / GRIP.dry).toBeCloseTo(0.1);
    expect(GRIP.glare / GRIP.dry).toBeCloseTo(0.04);
  });

  test('a long clean drift buys a second; a hit mid-drift wipes its points', () => {
    const world = openTrack('ice');
    world.pending = 400;
    world.driftSteps = 130;
    world.calmSteps = 19;
    world.vx = 0;
    world.vy = 0;
    const endAt = world.endAt;
    step(world, 0);
    expect(world.score).toBe(400);
    expect(world.endAt).toBe(endAt + 60);
    expect(world.events).toContainEqual({ type: 'banked', points: 400, long: true });

    const crashing = openTrack('ice');
    crashing.pending = 250;
    crashing.cones = [{ x: crashing.x, y: crashing.y - 4, hitAt: -Infinity }];
    step(crashing, 0);
    expect(crashing.pending).toBe(0);
    expect(crashing.score).toBe(0);
    expect(crashing.events).toContainEqual({ type: 'wiped', points: 250 });
  });

  test('a cone costs 50 points and 2 s, lies down, counts once', () => {
    const world = openTrack();
    world.cones = [{ x: world.x, y: world.y - 4, hitAt: -Infinity }];
    world.score = 60;
    world.combo = 4;
    step(world, 0);
    step(world, 0);
    expect(world.score).toBe(10);
    expect(world.combo).toBe(1);
    expect(world.endAt).toBe(RUN_STEPS - 120);
    expect(world.events.filter((e) => e.type === 'cone')).toHaveLength(1);
  });

  test('gates in order; a lap; a clean lap gives 300 and 2 s', () => {
    const course: Course = {
      gates: [
        { a: { x: 150, y: 300 }, b: { x: 230, y: 300 } },
        { a: { x: 150, y: 200 }, b: { x: 230, y: 200 } },
      ],
      pylons: [],
      start: { x: 190, y: 360, heading: -Math.PI / 2 },
      puddles: [],
      eight: false,
    };
    const world = newWorld('dry', still, course);
    world.cones = [];
    // Straight up through both gates.
    run(world, 120);
    expect(world.laps).toBe(1);
    expect(world.events.filter((e) => e.type === 'gate')).toHaveLength(2);
    expect(world.events).toContainEqual({ type: 'lap', clean: true, points: 300 });
    expect(world.endAt).toBe(RUN_STEPS + 120);
    expect(world.score).toBeGreaterThanOrEqual(150 * 2 + 300);
  });

  test('the course: the same all day, another tomorrow, on the track', () => {
    expect(courseDay(new Date('2026-11-28T23:59:00Z'))).toBe('2026-11-28');
    expect(makeCourse('2026-11-28')).toEqual(makeCourse('2026-11-28'));
    expect(makeCourse('2026-11-29')).not.toEqual(makeCourse('2026-11-28'));
    let eights = 0;
    for (let day = 1; day <= 60; day++) {
      const course = makeCourse(new Date(Date.UTC(2027, 0, day)).toISOString().slice(0, 10));
      if (course.eight) eights++;
      expect(course.gates.length).toBeGreaterThanOrEqual(4);
      expect(course.gates.length).toBeLessThanOrEqual(6);
      for (const gate of course.gates) {
        // Every gate its full width, even by a wall (the car is 20 px wide).
        expect(Math.hypot(gate.a.x - gate.b.x, gate.a.y - gate.b.y)).toBeCloseTo(72, 5);
        for (const p of [gate.a, gate.b]) {
          expect(p.x).toBeGreaterThanOrEqual(12);
          expect(p.x).toBeLessThanOrEqual(WIDTH - 12);
          expect(p.y).toBeGreaterThanOrEqual(12);
          expect(p.y).toBeLessThanOrEqual(HEIGHT - 12);
        }
      }
    }
    expect(eights).toBeGreaterThan(5);
    expect(newWorld('rain', still, makeCourse('2026-11-28')).puddles).toHaveLength(3);
    expect(newWorld('dry', still, makeCourse('2026-11-28')).puddles).toHaveLength(0);
  });

  test('bonus seconds stop at 90 s (the daily challenge replays every step)', () => {
    const world = openTrack();
    addTime(world, 60);
    expect(world.endAt).toBe(RUN_STEPS + 60);
    world.endAt = MAX_RUN_STEPS - 30;
    addTime(world, 120);
    expect(world.endAt).toBe(MAX_RUN_STEPS);
    expect(MAX_RUN_STEPS).toBe(90 * 60);
  });

  test('wind pushes the car downwind, capped', () => {
    const west = windPush(10, 270);
    expect(west.x).toBeGreaterThan(0);
    expect(Math.abs(west.y)).toBeLessThan(1e-9);
    expect(windPush(10, 0).y).toBeGreaterThan(0);
    expect(Math.hypot(windPush(60, 90).x, windPush(60, 90).y)).toBeCloseTo(0.045);
    const world = openTrack('dry', west);
    run(world, 30);
    expect(world.x).toBeGreaterThan(WIDTH / 2);
  });
});

test.describe('drift car (the garage)', () => {
  const build = (parts: Partial<Car>): Car => ({ ...STANDARD_CAR, ...parts });
  /** How much a car slides in a hard turn at speed: its drift angle, added up. */
  const slide = (surface: World['surface'], car: Car) => {
    const world = openTrack(surface, still, car);
    run(world, 45);
    let total = 0;
    for (let i = 0; i < 40; i++) {
      step(world, 1);
      total += driftAngle(world);
    }
    return total;
  };

  test('the standard car drives exactly as recorded', () => {
    // Recorded with the physics before car.ts (2026-11-30): two steering
    // patterns on the day's course, in wind: score, steps, where it ended.
    // Dry and wet recorded again with the breakaway (2026-12-15); ice as
    // it always was (the breakaway leaves it alone).
    // The course as it was then (two of its gates were widened later).
    const course: Course = {
      ...makeCourse('2026-11-30'),
      gates: [
        {
          a: { x: 80.08644839446319, y: 167.4975034305086 },
          b: { x: 132.3586669855472, y: 117.98371581972353 },
        },
        {
          a: { x: 204.77132987348037, y: 328.2597457518856 },
          b: { x: 207.86027823803684, y: 372 },
        },
        {
          a: { x: 129.64213775324342, y: 302.98451144812896 },
          b: { x: 79.27476157513061, y: 251.53426930163877 },
        },
        { a: { x: 206.56402082220922, y: 48 }, b: { x: 203.1722007403817, y: 91.73343189844255 } },
      ],
    };
    const patterns: Record<string, (i: number) => Steer> = {
      weave: (i) => ([1, 1, 0, -1, 0, 1, -1, -1] as Steer[])[Math.floor(i / 25) % 8],
      circle: (i) => (i % 90 < 55 ? 1 : i % 90 < 70 ? 0 : -1),
    };
    const expected = {
      weave: {
        dry: [907, 900, 172.047871, 351.883233],
        rain: [0, 720, 331.018778, 408.128731],
        ice: [0, 698, 11, 313.519399],
      },
      circle: {
        dry: [51, 745, 302.611798, 11],
        rain: [241, 740, 230.86789, 11],
        ice: [1579, 870, 200.552264, 143.157779],
      },
    };
    for (const [name, steerAt] of Object.entries(patterns)) {
      for (const surface of ['dry', 'rain', 'ice'] as const) {
        for (const stats of [undefined, carStats(STANDARD_CAR), carStats(STANDARD_CAR, {})]) {
          const world = newWorld(surface, windPush(9, 230), course, stats);
          for (let i = 0; world.steps < world.endAt && i < 4000; i++) step(world, steerAt(i));
          finish(world);
          const [score, steps, x, y] = expected[name as keyof typeof expected][surface];
          expect(Math.round(world.score), `${name} on ${surface}`).toBe(score);
          expect(world.steps).toBe(steps);
          expect(world.x).toBeCloseTo(x, 5);
          expect(world.y).toBeCloseTo(y, 5);
        }
      }
    }
    expect(carStats(STANDARD_CAR)).toEqual(STANDARD_STATS);
  });

  test('tyres: studs hold ice, slicks lose the wet, summer tyres harden in the cold', () => {
    const grip = (car: Car, surface: World['surface'], temperature?: number) =>
      carStats(car, { temperature }).grip[surface];
    const studded = build({ tyres: 'studded' });
    const slicks = build({ tyres: 'slicks' });
    const summer = build({ tyres: 'summer' });
    expect(grip(studded, 'ice')).toBeGreaterThan(2 * grip(STANDARD_CAR, 'ice'));
    expect(grip(studded, 'dry')).toBeLessThan(grip(STANDARD_CAR, 'dry'));
    expect(grip(slicks, 'dry')).toBeGreaterThan(grip(STANDARD_CAR, 'dry'));
    expect(grip(slicks, 'rain')).toBeLessThan(grip(STANDARD_CAR, 'rain'));
    expect(carStats(slicks).puddleGrip).toBeLessThan(STANDARD_STATS.puddleGrip);
    // Summer tyres: full grip from +7 °C, less below, 80 % from −3 °C.
    expect(tyreWarmth('summer', 10)).toBe(1);
    expect(tyreWarmth('summer', 2)).toBeCloseTo(0.9);
    expect(tyreWarmth('summer', -20)).toBeCloseTo(0.8);
    expect(grip(summer, 'dry', -5)).toBeLessThan(grip(summer, 'dry', 20));
    expect(tyreWarmth('studded', 30)).toBeLessThan(1);
    expect(tyreWarmth('allSeason', -30)).toBe(1);
    // On the track: studs slide less on ice than the standard car.
    expect(slide('ice', studded)).toBeLessThan(slide('ice', STANDARD_CAR));
  });

  test('engine, drive, body, steering, spoiler and lights each trade something', () => {
    const stats = (parts: Partial<Car>) => carStats(build(parts));
    const standard = STANDARD_STATS;
    expect(stats({ engine: 'big' }).accel).toBeGreaterThan(standard.accel);
    expect(stats({ engine: 'big' }).grip.dry).toBeLessThan(standard.grip.dry);
    expect(stats({ engine: 'small' }).maxSpeed).toBeLessThan(standard.maxSpeed);
    expect(stats({ drive: 'awd' }).grip.snow).toBeGreaterThan(standard.grip.snow);
    expect(stats({ drive: 'front' }).understeer).toBeGreaterThan(0);
    expect(stats({ body: 'hatch' }).wind).toBeGreaterThan(1);
    expect(stats({ body: 'estate' }).wind).toBeLessThan(1);
    expect(stats({ body: 'estate' }).accel).toBeLessThan(standard.accel);
    expect(stats({ steering: 'quick' }).steerRamp).toBeLessThan(standard.steerRamp);
    expect(stats({ steering: 'slow' }).steerRate).toBeLessThan(standard.steerRate);
    expect(stats({ spoiler: 'big' }).speedGrip).toBeGreaterThan(0);
    expect(stats({ spoiler: 'big' }).maxSpeed).toBeLessThan(standard.maxSpeed);
    expect(stats({ lights: 'bright' }).nightView).toBeGreaterThan(1);
    expect(stats({ lights: 'fog' }).fogView).toBeGreaterThan(1);
    // On the track: all-wheel drive slides less; a light car is blown further.
    expect(slide('snow', build({ drive: 'awd' }))).toBeLessThan(slide('snow', STANDARD_CAR));
    const blown = (body: Car['body']) => {
      const world = openTrack('dry', windPush(15, 270), build({ body }));
      run(world, 30);
      return world.x - WIDTH / 2;
    };
    expect(blown('hatch')).toBeGreaterThan(blown('coupe'));
    expect(blown('coupe')).toBeGreaterThan(blown('estate'));
  });

  test('the air: cold dense air gives more power, thin mountain air less', () => {
    expect(airPower({})).toBe(1);
    expect(airPower({ temperature: 15, pressure: 1013.25 })).toBeCloseTo(1, 6);
    expect(airPower({ temperature: -20, pressure: 1030 })).toBeGreaterThan(1.05);
    expect(airPower({ temperature: -40, pressure: 1050 })).toBe(1.08);
    expect(airPower({ temperature: 30 })).toBeLessThan(1);
    expect(airPower({ temperature: 15, elevation: 3000 })).toBe(0.88);
    const cold = carStats(STANDARD_CAR, { power: airPower({ temperature: -20, pressure: 1030 }) });
    expect(cold.accel).toBeGreaterThan(STANDARD_STATS.accel);
    expect(cold.maxSpeed).toBeGreaterThan(STANDARD_STATS.maxSpeed);
  });

  test('electric: strongest pull, the air makes no difference, a cold battery less', () => {
    const electric = build({ engine: 'electric' });
    expect(carStats(electric).accel).toBeGreaterThan(carStats(build({ engine: 'big' })).accel);
    expect(carStats(electric).wind).toBeLessThan(1);
    // Thin mountain air: the petrol car loses power, the electric one doesn't.
    const thin = { temperature: 15, power: airPower({ temperature: 15, elevation: 3000 }) };
    expect(carStats(STANDARD_CAR, thin).accel).toBeLessThan(STANDARD_STATS.accel);
    expect(carStats(electric, thin).accel).toBeCloseTo(carStats(electric).accel, 9);
    // The cold: full power from +5 °C, 85 % at −20 °C and below.
    expect(batteryPower(10)).toBe(1);
    expect(batteryPower(-20)).toBeCloseTo(0.85);
    expect(batteryPower(-40)).toBeCloseTo(0.85);
    expect(batteryPower(undefined)).toBe(1);
    expect(enginePower(electric, { temperature: -20, power: 1.08 })).toBeCloseTo(0.85);
    expect(enginePower(STANDARD_CAR, { temperature: -20, power: 1.08 })).toBe(1.08);
    expect(carStats(electric, { temperature: -20 }).accel).toBeLessThan(carStats(electric).accel);
  });

  test('a build as a short code and back; odd codes ignored', () => {
    const car = build({
      tyres: 'slicks',
      engine: 'big',
      drive: 'awd',
      lights: 'fog',
      colour: 'red',
    });
    expect(carCode(STANDARD_CAR)).toBe('00000000');
    expect(carFromCode(carCode(car))).toEqual(car);
    for (const odd of ['', '0000000', '000000000', '90000000', '0000000x', '00000009']) {
      expect(carFromCode(odd), odd).toBeUndefined();
    }
  });
});

test.describe('drift road from the weather', () => {
  const weather = (current: Partial<Forecast['current']>, wetHours = false): Forecast => {
    const forecast = forecastFixture() as unknown as Forecast;
    forecast.current = { ...forecast.current, precipitation: 0, snow_depth: 0, ...current };
    forecast.hourly.precipitation = forecast.hourly.precipitation.map(() => (wetHours ? 0.5 : 0));
    return forecast;
  };

  test('dry, rain, snow, ice, glare ice from freezing rain, no weather', () => {
    expect(roadFor(weather({ weather_code: 1, temperature_2m: 12 })).surface).toBe('dry');
    expect(roadFor(weather({ weather_code: 61, temperature_2m: 6 })).surface).toBe('rain');
    expect(roadFor(weather({ weather_code: 73, temperature_2m: -2 })).surface).toBe('snow');
    expect(roadFor(weather({ weather_code: 3, temperature_2m: 1, snow_depth: 0.12 })).surface).toBe(
      'snow',
    );
    expect(roadFor(weather({ weather_code: 3, temperature_2m: -6 }, true)).surface).toBe('ice');
    expect(roadFor(weather({ weather_code: 0, temperature_2m: -6 })).surface).toBe('dry');
    expect(roadFor(weather({ weather_code: 66, temperature_2m: 1 })).surface).toBe('glare');
    expect(roadFor(undefined).surface).toBe('dry');
  });
});

test.describe('drift links', () => {
  test('a run to a link and back; odd links ignored; short enough to share', async () => {
    const { driftHash, readDriftHash, thinPath } = await import('../src/drift/link');
    const world = newWorld('ice', windPush(9, 270), makeCourse('2026-11-28'));
    world.cones = [];
    for (let i = 0; i < 6; i++) run(world, 300, i % 2 ? 1 : -1);
    const path = thinPath(world.path);
    const run1 = {
      day: '2026-11-28',
      lat: 69.65,
      lng: 18.96,
      surface: 'ice' as const,
      temperature: -6,
      windSpeed: 9,
      windFrom: 270,
      night: true,
      fog: false,
      power: 1.042,
      car: { ...STANDARD_CAR, tyres: 'studded', drive: 'awd', colour: 'red' } as Car,
      score: 3420,
      path,
      name: 'Tromsø. Norway',
    };
    const hash = driftHash(run1);
    // Version 4: the car (a digit per part, then the colour) and the air.
    expect(hash).toMatch(
      /^#drift=4\.20261128\.6965,1896\.ice\.-60\.90\.270\.n\.20200001\.1042\.3420\./,
    );
    // Positions in 2 px, the heading in 0.05 rad: the ghost is close enough.
    const back = readDriftHash(hash)!;
    expect({ ...back, path: [] }).toEqual({ ...run1, path: [], pathEvery: 30 });
    expect(back.path).toHaveLength(path.length);
    back.path.forEach((value, i) =>
      expect(Math.abs(value - path[i])).toBeLessThanOrEqual(i % 3 === 2 ? 3 : 1),
    );
    // A long run (30 s of steering here): short enough for chat apps.
    expect(hash.length).toBeLessThan(700);
    // A wild 60 s run: the ghost ends early, the link stays short.
    const wild = Array.from({ length: 1800 }, (_, i) => [
      ((i * 37) % 380) + 0.4,
      (i * 53) % 420,
      (i % 7) - 3,
    ]).flat();
    const wildHash = driftHash({ ...run1, path: wild });
    expect(wildHash.length).toBeLessThan(560);
    expect(readDriftHash(wildHash)!.path.length).toBeGreaterThan(30);
    // Older links still open: version 2 (every 10 steps, 1 px) and 1 (no sky).
    const varints = (values: number[]) =>
      btoa(
        String.fromCharCode(
          ...values.flatMap((v) => {
            let z = v < 0 ? -v * 2 - 1 : v * 2;
            const out: number[] = [];
            while (z >= 0x80) {
              out.push((z & 0x7f) | 0x80);
              z = Math.floor(z / 128);
            }
            out.push(z);
            return out;
          }),
        ),
      )
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    const oldPath = varints([190, 360, -157, 0, -30, 0]);
    const v2 = readDriftHash(`#drift=2.20261128.6965,1896.ice.-60.90.270.n.3420.${oldPath}`)!;
    expect(v2.path).toEqual([190, 360, -157, 190, 330, -157]);
    expect(v2.pathEvery).toBe(10);
    expect(v2.night).toBe(true);
    // Links from before the garage: the standard car, power 1.
    expect(v2.car).toEqual(STANDARD_CAR);
    expect(v2.power).toBe(1);
    const v1 = readDriftHash(`#drift=1.20261128.6965,1896.ice.-60.90.270.3420.${oldPath}`)!;
    expect(v1.night).toBe(false);
    for (const odd of [
      '#drift=4.20261128.6965,1896.ice.-60.90.270.-.3420.AAAA',
      '#drift=4.20261128.6965,1896.ice.-60.90.270.-.90000000.1000.3420.AAAA',
      '#drift=4.20261128.6965,1896.ice.-60.90.270.-.00000000.5000.3420.AAAA',
      '#drift=9.20261128.6965,1896.ice.-60.90.270.-.00000000.1000.3420.AAAA',
      '#drift=2.20261128.6965,1896.ice.-60.90.270.x.3420.AAAA',
      '#drift=1.2026112.6965,1896.ice.-60.90.270.3420.AAAA',
      '#drift=1.20261128.9965,1896.ice.-60.90.270.3420.AAAA',
      '#drift=1.20261128.6965,1896.lava.-60.90.270.3420.AAAA',
      '#drift=1.20261128.6965,1896.ice.-60.90.400.3420.AAAA',
      '#drift=1.20261128.6965,1896.ice.-60.90.270.3420.!!',
      // A path leaving the track.
      `#drift=1.20261128.6965,1896.ice.-60.90.270.3420.${btoa(String.fromCharCode(200, 6, 0)).replace(/=+$/, '')}`,
    ]) {
      expect(readDriftHash(odd), odd).toBeUndefined();
    }
  });
});
