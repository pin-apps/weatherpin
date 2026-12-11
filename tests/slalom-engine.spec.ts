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
