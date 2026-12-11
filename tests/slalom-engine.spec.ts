// The slalom's engine without a browser page (src/slalom/world.ts): the
// day's course, skiing it, the gates, trees and fences, and how the snow
// and the glide wax change the run.

import { expect, test } from '@playwright/test';
import {
  FENCE,
  GATES,
  GATE_WIDTH,
  WIDTH,
  makeCourse,
  newWorld,
  rightWax,
  runTime,
  step,
  waxFactor,
  finished,
  type Conditions,
  type Course,
  type SlalomWorld,
} from '../src/slalom/world';
import {
  decodePath,
  encodePath,
  ghostAt,
  readSlalomHash,
  slalomHash,
  type SharedRun,
} from '../src/slalom/link';

const DAY = '2026-12-11';
const PACKED: Conditions = { snow: 'noNew', temperature: -5, wax: 'medium', wind: 0 };

/** A simple skier: aims the skis at the next gate's middle (or straight down). */
function bot(world: SlalomWorld): number {
  const gate = world.course.gates[world.next];
  const targetX = gate ? gate.x : WIDTH / 2;
  const targetY = gate ? gate.y : world.course.finish;
  const wanted = Math.atan2(targetX - world.x, Math.max(20, targetY - world.y));
  const off = wanted - world.angle;
  return Math.abs(off) < 0.05 ? 0 : Math.sign(off);
}

function ski(course: Course, conditions: Conditions): SlalomWorld {
  const world = newWorld(course, conditions);
  while (!world.done) step(world, { turn: bot(world) });
  return world;
}

test.describe('slalom engine', () => {
  test('a course a day: the same all day, another tomorrow', () => {
    expect(makeCourse(DAY)).toEqual(makeCourse(DAY));
    expect(makeCourse('2026-12-12').gates).not.toEqual(makeCourse(DAY).gates);
    const { gates, trees } = makeCourse(DAY);
    expect(gates).toHaveLength(GATES);
    // Red and blue in turns, each gate within the fences, going down.
    gates.forEach((gate, i) => {
      expect(gate.colour).toBe(i % 2 === 0 ? 'red' : 'blue');
      expect(gate.x - GATE_WIDTH / 2).toBeGreaterThan(FENCE);
      expect(gate.x + GATE_WIDTH / 2).toBeLessThan(WIDTH - FENCE);
      if (i > 0) expect(gate.y).toBeGreaterThan(gates[i - 1].y);
    });
    // No tree in a gate's way.
    for (const tree of trees) {
      for (const gate of gates) {
        const inGate = Math.abs(tree.x - gate.x) < GATE_WIDTH / 2 && Math.abs(tree.y - gate.y) < 30;
        expect(inGate).toBe(false);
      }
    }
  });

  test('a skier aiming at each gate gets through them all, in under a minute', () => {
    for (const day of ['2026-12-11', '2026-12-12', '2027-01-05', '2027-02-20']) {
      const world = ski(makeCourse(day), PACKED);
      expect(finished(world)).toBe(true);
      expect(world.missed).toBe(0);
      expect(world.passed).toBe(GATES);
      expect(runTime(world)).toBeGreaterThan(20);
      expect(runTime(world)).toBeLessThan(60);
    }
  });

  test('straight down misses gates: 2 s each', () => {
    const world = newWorld(makeCourse(DAY), PACKED);
    while (!world.done) step(world, { turn: 0 });
    expect(finished(world)).toBe(true);
    expect(world.missed).toBeGreaterThan(0);
    expect(world.passed + world.missed).toBe(GATES);
    expect(runTime(world)).toBeCloseTo(world.steps / 60 + world.missed * 2, 5);
  });

  test('the right glide wax is fastest; all-round a little slower', () => {
    expect(rightWax(-12)).toBe('cold');
    expect(rightWax(-8)).toBe('medium');
    expect(rightWax(-1)).toBe('warm');
    expect(waxFactor('medium', -5)).toBe(1);
    expect(waxFactor('allRound', -5)).toBeGreaterThan(1);
    expect(waxFactor('warm', -12)).toBeGreaterThan(waxFactor('medium', -12));

    const course = makeCourse(DAY);
    const right = runTime(ski(course, PACKED));
    const allRound = runTime(ski(course, { ...PACKED, wax: 'allRound' }));
    const wrong = runTime(ski(course, { ...PACKED, wax: 'warm' }));
    expect(right).toBeLessThan(allRound);
    expect(allRound).toBeLessThan(wrong);
  });

  test('on ice the skis slide wide; in new snow they carve', () => {
    const turn = (snow: Conditions['snow']) => {
      const world = newWorld(makeCourse(DAY), { ...PACKED, snow });
      for (let i = 0; i < 60; i++) step(world, { turn: 0 });
      for (let i = 0; i < 20; i++) step(world, { turn: 1 });
      // How far the way moved lags behind the skis.
      return world.angle - world.heading;
    };
    expect(turn('icy')).toBeGreaterThan(turn('noNew'));
    expect(turn('noNew')).toBeGreaterThan(turn('new'));
  });

  test('a tree slows you right down, once; the fence turns you back', () => {
    const course: Course = {
      gates: [],
      trees: [{ x: WIDTH / 2, y: 200 }],
      start: 120,
      finish: 2000,
    };
    const world = newWorld(course, PACKED);
    while (world.y < 180) step(world, { turn: 0 });
    const before = world.speed;
    while (!world.events.some((event) => event.type === 'tree') && world.y < 260) {
      step(world, { turn: 0 });
    }
    expect(world.speed).toBeLessThan(before * 0.5);
    world.events = [];
    for (let i = 0; i < 30; i++) step(world, { turn: 0 });
    expect(world.events.filter((event) => event.type === 'tree')).toHaveLength(0);

    const fence = newWorld(course, PACKED);
    for (let i = 0; i < 400 && !fence.events.some((event) => event.type === 'fence'); i++) {
      step(fence, { turn: 1 });
    }
    expect(fence.events.some((event) => event.type === 'fence')).toBe(true);
    expect(fence.x).toBeLessThanOrEqual(WIDTH - FENCE);
  });

  test('the fence never holds you: let go and you ski on; steer into it and you still go down', () => {
    const course: Course = { gates: [], trees: [], start: 120, finish: 5000 };
    const touches = (world: SlalomWorld) =>
      world.events.filter((event) => event.type === 'fence').length;

    // Hit it, then let go: away from the fence and back up to speed.
    const free = newWorld(course, PACKED);
    while (touches(free) === 0) step(free, { turn: 1 });
    for (let i = 0; i < 180; i++) step(free, { turn: 0 });
    expect(free.x).toBeLessThan(WIDTH - FENCE - 20);
    expect(free.speed).toBeGreaterThan(1);

    // Keep steering into it, with the wind pushing that way too: it bumps
    // you off, and you still move down the slope.
    const pressed = newWorld(course, { ...PACKED, wind: 0.3 });
    while (touches(pressed) === 0) step(pressed, { turn: 1 });
    const y = pressed.y;
    for (let i = 0; i < 180; i++) step(pressed, { turn: 1 });
    expect(pressed.speed).toBeGreaterThan(0.5);
    expect(pressed.y - y).toBeGreaterThan(100);
  });

  test('a run as a link and back: the ghost to race; odd links ignored', () => {
    const world = ski(makeCourse(DAY), PACKED);
    // A point every ⅓ s from the start.
    expect(world.path.length / 2).toBe(Math.floor(world.steps / 20) + 1);
    const run: SharedRun = {
      day: DAY,
      lat: 69.65,
      lng: 18.96,
      snow: 'icy',
      temperature: -6,
      windSpeed: 4.2,
      windFrom: 270,
      night: true,
      fog: false,
      falling: 'snow',
      time: runTime(world),
      path: world.path,
      name: 'Tromsø',
    };
    const hash = slalomHash(run);
    expect(hash).toMatch(/^#slalom=1\.20261211\.6965,1896\.icy\.-60\.42\.270\.ns\.\d{3}\./);
    // Short enough for chat apps to keep it a link.
    expect(hash.length).toBeLessThan(600);
    const back = readSlalomHash(hash)!;
    expect(back).toMatchObject({
      ...run,
      path: expect.any(Array),
      time: Math.round(run.time * 10) / 10,
    });
    // x to 1 px, y to 2 px.
    back.path.forEach((value, i) => expect(Math.abs(value - world.path[i])).toBeLessThanOrEqual(1));

    // A long run loses the end of its ghost, never the link.
    const long = Array.from({ length: 360 }, (_, i) => [i % 2 ? 40 : 280, 120 + i * 10]).flat();
    expect(encodePath(long, 420).length).toBeLessThanOrEqual(420);
    expect(decodePath(encodePath(long))).toEqual(long);

    // The ghost between two points, gone once its run is over.
    const ghost = ghostAt([100, 100, 120, 140], 10)!;
    expect(ghost.x).toBeCloseTo(110);
    expect(ghost.y).toBeCloseTo(120);
    expect(ghost.heading).toBeCloseTo(Math.atan2(20, 40));
    expect(ghostAt([100, 100, 120, 140], 20)).toBeUndefined();

    const path = encodePath([160, 120, 170, 160]);
    for (const odd of [
      '#slalom=1.nonsense',
      `#slalom=2.20261211.6965,1896.icy.-60.42.270.n.312.${path}`,
      `#slalom=1.2026121.6965,1896.icy.-60.42.270.n.312.${path}`,
      `#slalom=1.20261211.9965,1896.icy.-60.42.270.n.312.${path}`,
      `#slalom=1.20261211.6965,1896.lava.-60.42.270.n.312.${path}`,
      `#slalom=1.20261211.6965,1896.icy.-60.42.400.n.312.${path}`,
      `#slalom=1.20261211.6965,1896.icy.-60.42.270.x.312.${path}`,
      `#slalom=1.20261211.6965,1896.icy.-60.42.270.sr.312.${path}`,
      `#slalom=1.20261211.6965,1896.icy.-60.42.270.n.0.${path}`,
      '#slalom=1.20261211.6965,1896.icy.-60.42.270.n.312.!!',
      // Off the slope.
      `#slalom=1.20261211.6965,1896.icy.-60.42.270.n.312.${encodePath([400, 120])}`,
    ]) {
      expect(readSlalomHash(odd), odd).toBeUndefined();
    }
    expect(readSlalomHash(`#slalom=1.20261211.6965,1896.icy.n.0.0.-.312.${path}`)).toMatchObject({
      temperature: undefined,
      night: false,
      falling: 'none',
    });
  });

  test('wind pushes you sideways', () => {
    const still = newWorld(makeCourse(DAY), PACKED);
    const windy = newWorld(makeCourse(DAY), { ...PACKED, wind: 0.05 });
    for (let i = 0; i < 120; i++) {
      step(still, { turn: 0 });
      step(windy, { turn: 0 });
    }
    expect(windy.x).toBeGreaterThan(still.x + 4);
  });
});
