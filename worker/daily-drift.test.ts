// The daily drift challenge's server (daily-drift.ts): Helsinki hours,
// runs replayed exactly, nicknames, the day's place and frozen road, the
// standings while open, final after 14:00. Node's own test runner, no network.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STANDARD_CAR, carCode } from '../src/drift/car.ts';
import { makeCourse } from '../src/drift/course.ts';
import {
  finished,
  newWorld,
  seededRandom,
  step,
  windPush,
  type Steer,
} from '../src/drift/physics.ts';
import { carStats } from '../src/drift/car.ts';
import {
  MAX_TRIES,
  STEPS_PER_WAKE,
  dailyAlarm,
  dailyRoute,
  decodeSteer,
  encodeSteer,
  handleDailyObject,
  helsinkiDate,
  nicknameAllowed,
  nicknameKey,
  placeOf,
  replayScore,
  roundAt,
  statusAt,
  windowOf,
  type DailyDeps,
  type DailyRoad,
  type DailyStorage,
} from './daily-drift.ts';

const DAY = '2026-12-15';
const at = (iso: string) => Date.parse(iso);
const CAR = carCode(STANDARD_CAR);
const ROAD: DailyRoad = {
  surface: 'snow',
  temperature: -6,
  windSpeed: 4,
  windFrom: 200,
  night: false,
  fog: false,
  power: 1.04,
};

/** A whole run as the game plays it: random steering until time is up. */
function playRun(seed: number, road = ROAD, date = DAY): Steer[] {
  const random = seededRandom(seed);
  const world = newWorld(
    road.surface,
    windPush(road.windSpeed, road.windFrom),
    makeCourse(date),
    carStats(STANDARD_CAR, { temperature: road.temperature, power: road.power }),
  );
  const steer: Steer[] = [];
  let now: Steer = 0;
  while (!finished(world)) {
    if (random() < 0.05) now = (Math.floor(random() * 3) - 1) as Steer;
    steer.push(now);
    step(world, now);
  }
  return steer;
}

function memoryStorage(): DailyStorage & { data: Map<string, unknown>; alarm: number | null } {
  const data = new Map<string, unknown>();
  return {
    data,
    alarm: null,
    async get<T>(key: string) {
      return structuredClone(data.get(key)) as T | undefined;
    },
    async put(entries) {
      for (const [key, value] of Object.entries(entries)) data.set(key, structuredClone(value));
    },
    async list<T>({ prefix }: { prefix: string }) {
      return new Map(
        [...data].filter(([key]) => key.startsWith(prefix)).map(([k, v]) => [k, v as T]),
      );
    },
    async delete(key: string) {
      return data.delete(key);
    },
    async deleteAll() {
      data.clear();
    },
    async getAlarm() {
      return this.alarm;
    },
    async setAlarm(time: number) {
      this.alarm = time;
    },
  };
}

/** Open-Meteo's answer for a snowy morning, and a count of calls. */
function weather(ok = true) {
  const calls: string[] = [];
  const fetch = async (input: string) => {
    calls.push(input);
    if (!ok) return new Response('busy', { status: 503 });
    return Response.json({
      elevation: 120,
      current: {
        time: '2026-12-15T09:00',
        temperature_2m: -6,
        precipitation: 0,
        weather_code: 3,
        wind_speed_10m: 4,
        wind_direction_10m: 200,
        snow_depth: 0.25,
        is_day: 1,
        surface_pressure: 1002,
      },
      hourly: { time: ['2026-12-15T09:00'], precipitation: [0] },
    });
  };
  return { calls, fetch };
}

function day(now: string, deps: Partial<DailyDeps> = {}) {
  const storage = memoryStorage();
  const clock = { now: at(now) };
  const net = weather();
  const all: DailyDeps = { fetch: net.fetch, now: () => clock.now, secret: 'test-secret', ...deps };
  const call = (action: string, body?: unknown, query = '') =>
    handleDailyObject(
      new Request(`https://daily/${DAY}/${action}${query}`, {
        method: body ? 'POST' : 'GET',
        body: body ? JSON.stringify(body) : undefined,
      }),
      storage,
      all,
    );
  /** Runs the day's alarm while it's due now, as Cloudflare would; returns how many times. */
  const alarms = async () => {
    let wakes = 0;
    while (storage.alarm !== null && storage.alarm <= clock.now && wakes < 100) {
      storage.alarm = null;
      await dailyAlarm(DAY, storage, all);
      wakes++;
    }
    return wakes;
  };
  return { storage, clock, net, call, alarms, deps: all };
}

const player = (n: number) => `player-${String(n).padStart(15, '0')}`;

describe('daily drift: Helsinki hours', () => {
  it('a round opens 14:15 the day before and closes 14:00 Helsinki time, winter and summer', () => {
    assert.deepEqual(windowOf('2026-12-15'), {
      opensAt: at('2026-12-14T12:15:00Z'),
      closesAt: at('2026-12-15T12:00:00Z'),
    });
    assert.equal(windowOf('2027-06-22').opensAt, at('2027-06-21T11:15:00Z'));
    // The clocks go forward at 03:00 in the night between: winter time
    // when it opens, summer time when it closes.
    assert.deepEqual(windowOf('2027-03-28'), {
      opensAt: at('2027-03-27T12:15:00Z'),
      closesAt: at('2027-03-28T11:00:00Z'),
    });
    assert.deepEqual(windowOf('2027-10-31'), {
      opensAt: at('2027-10-30T11:15:00Z'),
      closesAt: at('2027-10-31T12:00:00Z'),
    });
  });

  it('before, open and closed by the server’s clock', () => {
    assert.equal(statusAt(DAY, at('2026-12-14T12:14:59Z')), 'before');
    assert.equal(statusAt(DAY, at('2026-12-14T12:15:00Z')), 'open');
    assert.equal(statusAt(DAY, at('2026-12-15T11:59:59Z')), 'open');
    assert.equal(statusAt(DAY, at('2026-12-15T12:00:00Z')), 'closed');
  });

  it('the round now: the next one from 14:15, the closed one 14:00–14:15', () => {
    assert.equal(roundAt(at('2026-12-15T11:59:00Z')), '2026-12-15');
    assert.equal(roundAt(at('2026-12-15T12:10:00Z')), '2026-12-15');
    assert.equal(roundAt(at('2026-12-15T12:15:00Z')), '2026-12-16');
    assert.equal(roundAt(at('2026-12-15T22:30:00Z')), '2026-12-16');
  });

  it('the Helsinki date turns at midnight there, not in UTC', () => {
    assert.equal(helsinkiDate(at('2026-12-15T21:59:00Z')), '2026-12-15');
    assert.equal(helsinkiDate(at('2026-12-15T22:00:00Z')), '2026-12-16');
  });
});

describe('daily drift: runs', () => {
  it('steering goes as short runs and back', () => {
    const steer: Steer[] = [0, 0, 0, 1, 1, -1, 0];
    assert.equal(encodeSteer(steer), 'N3R2L1N1');
    assert.deepEqual(decodeSteer('N3R2L1N1'), steer);
    for (const odd of ['', 'N0', 'X3', 'N3R', 'N012', 'n3', 'N3 R2']) {
      assert.equal(decodeSteer(odd), undefined, odd);
    }
    // At most 5 minutes (the game's own limit, bonus seconds included).
    assert.equal(decodeSteer('N9999N8001')?.length, 18000);
    assert.equal(decodeSteer('N9999N8002'), undefined);
  });

  it('a run replays to the very score the game gave; cut or padded runs don’t', () => {
    const steer = playRun(7);
    const score = replayScore(DAY, ROAD, CAR, decodeSteer(encodeSteer(steer))!);
    assert.equal(typeof score, 'number');
    assert.equal(replayScore(DAY, ROAD, CAR, steer), score);
    assert.equal(replayScore(DAY, ROAD, CAR, steer.slice(0, -1)), undefined);
    assert.equal(replayScore(DAY, ROAD, CAR, [...steer, 0]), undefined);
    assert.equal(replayScore(DAY, ROAD, 'not a car', steer), undefined);
  });
});

describe('daily drift: nicknames', () => {
  it('3–16 letters, digits, spaces, - and _; no rude words, however spelt', () => {
    for (const good of ['Mika_77', 'Åsa', 'Hiihtäjä', 'Fast Lane', 'kukka-123']) {
      assert.equal(nicknameAllowed(good), true, good);
    }
    for (const bad of [
      'ab',
      'a'.repeat(17),
      ' Mika',
      'Mika!',
      '<b>',
      'v1ttu',
      'FUCKER',
      'Sh1t_x',
    ]) {
      assert.equal(nicknameAllowed(bad), false, bad);
    }
    assert.equal(nicknameKey('Mika_77'), nicknameKey('mika 77'));
  });
});

describe('daily drift: the day', () => {
  it('a place from the list, the same all day, never yesterday’s', async () => {
    const one = await placeOf(DAY, 'secret');
    assert.deepEqual(await placeOf(DAY, 'secret'), one);
    assert.notDeepEqual(await placeOf('2026-12-14', 'secret'), one);
    assert.equal(typeof one.lat, 'number');
  });

  it('before 14:15 the day before: the times only, no place and no weather read', async () => {
    const { call, net } = day('2026-12-14T12:00:00Z');
    const today = await (await call('today')).json();
    assert.equal(today.status, 'before');
    assert.equal(today.place, undefined);
    assert.equal(net.calls.length, 0);
  });

  it('open: one weather read for the day, frozen for everyone', async () => {
    const { call, net, clock, storage } = day('2026-12-15T07:05:00Z');
    const first = await (await call('today')).json();
    assert.equal(first.status, 'open');
    assert.equal(first.road.surface, 'snow');
    assert.equal(first.drivers, 0);
    clock.now += 3600_000;
    await call('today');
    assert.equal(net.calls.length, 1);
    assert.match(net.calls[0]!, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=/);
    assert.equal(storage.alarm, at('2026-12-17T12:00:00Z'));
  });

  it('weather unreadable: a dry road, tried again until someone drives', async () => {
    const broken = weather(false);
    const { call, clock } = day('2026-12-15T07:05:00Z', { fetch: broken.fetch });
    assert.equal((await (await call('today')).json()).road.surface, 'dry');
    clock.now += 60_000;
    await call('today');
    assert.equal(broken.calls.length, 1, 'not before 5 min');
    clock.now += 5 * 60_000;
    await call('today');
    assert.equal(broken.calls.length, 2);
  });

  it('a run: replayed, best kept, nickname held for the day, limited tries', async () => {
    const { call, storage } = day('2026-12-15T08:00:00Z');
    const info = await (await call('today')).json();
    const steer = playRun(3, info.road);
    const expected = replayScore(DAY, info.road, CAR, steer);
    const sent = await call('run', {
      player: player(1),
      nickname: '  Mika   77 ',
      car: CAR,
      steer: encodeSteer(steer),
    });
    assert.equal(sent.status, 200);
    const result = await sent.json();
    assert.equal(result.score, expected);
    assert.equal(result.nickname, 'Mika 77');
    assert.equal(result.drivers, 1);

    // Someone else can't take the name, however they write it.
    const taken = await call('run', {
      player: player(2),
      nickname: 'mika_77',
      car: CAR,
      steer: encodeSteer(steer),
    });
    assert.equal(taken.status, 409);

    // A made-up run doesn't replay.
    const fake = await call('run', { player: player(1), car: CAR, steer: 'R1800' });
    assert.ok([200, 422].includes(fake.status));
    const kept = storage.data.get(`player:${player(1)}`) as { best: number; tries: number };
    assert.equal(kept.best >= expected!, true);

    for (let i = kept.tries; i < MAX_TRIES; i++) {
      await call('run', { player: player(1), car: CAR, steer: encodeSteer(steer) });
    }
    const tooMany = await call('run', { player: player(1), car: CAR, steer: encodeSteer(steer) });
    assert.equal(tooMany.status, 429);
  });

  it('a run with the game’s score: answered at once, checked a slice per call, the server’s score counts', async () => {
    const { call, alarms, storage } = day('2026-12-15T08:00:00Z');
    const info = await (await call('today')).json();
    const steer = playRun(5, info.road);
    const expected = replayScore(DAY, info.road, CAR, steer)!;
    const sent = await call('run', {
      player: player(1),
      nickname: 'Mika',
      car: CAR,
      steer: encodeSteer(steer),
      score: expected,
    });
    assert.equal(sent.status, 200);
    const result = await sent.json();
    assert.equal(result.checking, true);
    assert.equal(result.score, expected);
    assert.equal(result.best, expected);
    // Not on the board until checked.
    assert.equal((await (await call('board')).json()).top.length, 0);

    const wakes = await alarms();
    // One call per slice (and one to find the queue empty).
    assert.equal(wakes, Math.ceil(steer.length / STEPS_PER_WAKE) + 1);
    const board = await (await call('board')).json();
    assert.deepEqual(
      board.top.map((r: { nickname: string; score: number }) => [r.nickname, r.score]),
      [['Mika', expected]],
    );
    assert.equal([...storage.data.keys()].filter((k) => k.startsWith('pending:')).length, 0);
  });

  it('a claimed score that isn’t the run’s: the server’s own counts; a made-up run only uses a try', async () => {
    const { call, alarms, storage } = day('2026-12-15T08:00:00Z');
    const info = await (await call('today')).json();
    const steer = playRun(6, info.road);
    const expected = replayScore(DAY, info.road, CAR, steer)!;
    const send = (steerText: string, score: number) =>
      call('run', { player: player(1), nickname: 'Mika', car: CAR, steer: steerText, score });
    await send(encodeSteer(steer), 99_999);
    await alarms();
    await send('R1800', 50_000);
    await alarms();
    const kept = storage.data.get(`player:${player(1)}`) as { best: number; tries: number };
    assert.equal(kept.best, expected);
    assert.equal(kept.tries, 2);
    const board = await (await call('board')).json();
    assert.equal(board.top[0].score, expected);
  });

  it('a 5-minute run fits, however busy its steering; older apps’ runs stay ≤ 90 s', async () => {
    const { call } = day('2026-12-15T08:00:00Z');
    await call('today');
    // Left and right every step: the longest steering there is.
    const busiest = 'L1R1'.repeat((5 * 60 * 60) / 2);
    const queued = await call('run', {
      player: player(1),
      nickname: 'Mika',
      car: CAR,
      steer: busiest,
      score: 1,
    });
    assert.equal(queued.status, 200);
    assert.equal((await queued.json()).checking, true);
    // No score (an older app) is replayed in one call: not past 90 s.
    const atOnce = await call('run', { player: player(1), car: CAR, steer: 'N5401' });
    assert.equal(atOnce.status, 400);
  });

  it('a first run that doesn’t replay never shows on the board', async () => {
    const { call, alarms } = day('2026-12-15T08:00:00Z');
    await call('today');
    await call('run', { player: player(1), nickname: 'Mika', car: CAR, steer: 'R1800', score: 9 });
    await alarms();
    const board = await (await call('board')).json();
    assert.equal(board.top.length, 0);
    assert.equal(board.drivers, 0);
  });

  it('with no runs to check, the alarm waits to delete the day 2 days after it closes', async () => {
    const { call, alarms, storage, clock, deps } = day('2026-12-15T08:00:00Z');
    const info = await (await call('today')).json();
    const steer = playRun(7, info.road);
    await call('run', {
      player: player(1),
      nickname: 'Mika',
      car: CAR,
      steer: encodeSteer(steer),
      score: 1,
    });
    await alarms();
    assert.equal(storage.alarm, windowOf(DAY).closesAt + 2 * 24 * 3600 * 1000);
    clock.now = storage.alarm!;
    await dailyAlarm(DAY, storage, deps);
    assert.equal(storage.data.size, 0);
  });

  it('no runs outside the round, and no board before it opens', async () => {
    const early = day('2026-12-14T11:00:00Z');
    const before = await early.call('run', {
      player: player(1),
      nickname: 'Early',
      car: CAR,
      steer: 'N10',
    });
    assert.equal(before.status, 409);

    assert.equal((await early.call('board')).status, 403);
  });

  it('standings while open, final at 14:00: best first, hidden names out, your own place', async () => {
    const { call, clock } = day('2026-12-15T08:00:00Z', { hidden: 'Rude One, other' });
    const info = await (await call('today')).json();
    const scores: number[] = [];
    const names = ['Anna', 'Bert', 'Rude_one', 'Cecilia'];
    for (const [i, nickname] of names.entries()) {
      const steer = playRun(100 + i, info.road);
      const result = await (
        await call('run', { player: player(i), nickname, car: CAR, steer: encodeSteer(steer) })
      ).json();
      scores.push(result.score);
    }
    assert.equal(
      (await call('run', { player: player(9), nickname: 'Late', car: CAR, steer: 'N1' })).status,
      422,
    );

    // While open: the standings, but not the leader's run (the day's answer).
    const standings = await (await call('board', undefined, `?player=${player(3)}`)).json();
    assert.equal(standings.status, 'open');
    assert.equal(standings.top.length, 3);
    assert.equal(standings.you.nickname, 'Cecilia');
    assert.equal(standings.winner, undefined);

    clock.now = at('2026-12-15T12:00:00Z');
    const board = await (await call('board', undefined, `?player=${player(3)}`)).json();
    const shown = names
      .map((nickname, i) => ({ nickname, score: scores[i]! }))
      .filter((one) => one.nickname !== 'Rude_one')
      .sort((a, b) => b.score - a.score);
    assert.deepEqual(
      board.top.map((row: { nickname: string; score: number }) => [row.nickname, row.score]),
      shown.map((one) => [one.nickname, one.score]),
    );
    assert.equal(board.status, 'closed');
    assert.equal(board.drivers, 3);
    assert.equal(board.you.nickname, 'Cecilia');
    assert.equal(board.you.place, shown.findIndex((one) => one.nickname === 'Cecilia') + 1);
    // The winner's run comes along, for the ghost.
    assert.equal(
      replayScore(DAY, info.road, board.winner.car, decodeSteer(board.winner.steer)!),
      board.winner.score,
    );
  });
});

describe('daily drift: the front', () => {
  const now = at('2026-12-15T10:00:00Z');
  const path = (url: string) => {
    const route = dailyRoute(new Request(url), now);
    return route instanceof Response ? route.status : route.path;
  };

  it('today and runs go to today’s object; boards to their own day, up to 2 days back', () => {
    assert.equal(path('https://w/api/daily-drift/today'), '/2026-12-15/today');
    assert.equal(path('https://w/api/daily-drift/run'), '/2026-12-15/run');
    assert.equal(path('https://w/api/daily-drift/board'), '/2026-12-14/board');
    assert.equal(
      path('https://w/api/daily-drift/board?date=2026-12-15&player=x'),
      '/2026-12-15/board?date=2026-12-15&player=x',
    );
    assert.equal(path('https://w/api/daily-drift/board?date=2026-12-16'), 404);
    assert.equal(path('https://w/api/daily-drift/board?date=2026-12-12'), 404);
    assert.equal(path('https://w/api/daily-drift/board?date=nope'), 404);
    assert.equal(path('https://w/api/daily-drift/other'), 404);
    // After 14:15 Helsinki time: the next round.
    const later = dailyRoute(
      new Request('https://w/api/daily-drift/today'),
      at('2026-12-15T12:20:00Z'),
    );
    assert.equal(later instanceof Response ? later.status : later.path, '/2026-12-16/today');
  });
});
