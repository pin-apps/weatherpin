// The slalom's world without a page (src/slalom/): the day's course, the
// skier and the snow. Pure, so the rules can be tested without drawing:
// a fixed 60 steps a second (game-steps.ts), as the other games.
//
// The skis point one way (`angle`, 0 = straight down the slope); the skier
// moves another (`heading`), which follows the skis as fast as the snow
// grips: on ice you slide wide, in new snow the skis carve. Speed comes
// from the slope, minus the snow's friction (the glide wax matters here),
// the air and skidding.

import { seedOf, seededRandom, STEPS_PER_SECOND } from '../game-steps';

/** The slope's width in the game's own pixels. */
export const WIDTH = 320;
/** The fences at both sides. */
export const FENCE = 10;
export const GATES = 18;
export const GATE_WIDTH = 64;
/** A missed gate costs this many seconds. */
export const MISSED_SECONDS = 2;
/** A run ends here even if you never reach the finish. */
export const MAX_SECONDS = 120;
export const TREE_RADIUS = 9;
export const SKIER_RADIUS = 6;

const GRAVITY = 0.04;
const DRAG = 0.0028;
const TURN_RATE = 0.05;
const MAX_ANGLE = 1.4;
/** How far (radians) the fence turns you away from it. */
const FENCE_BOUNCE = 0.15;
const SKID_LOSS = 0.02;
/** The run's path keeps a point every this many steps (⅓ s): the ghost. */
export const PATH_EVERY = 20;
/** Wind, m/s, as a sideways push in pixels a step. */
const WIND_PUSH = 0.008;

/** The kind of snow (ski-wax/wax.ts, plus machine-made snow where there's none). */
export type SlalomSnow = 'new' | 'noNew' | 'old' | 'icy' | 'wet' | 'zero' | 'cold' | 'machine';
export type Wax = 'allRound' | 'cold' | 'medium' | 'warm';

/** How the snow skis: grip (how fast the way follows the skis) and friction. */
export const SNOW: Record<SlalomSnow, { grip: number; friction: number }> = {
  new: { grip: 0.13, friction: 0.01 },
  noNew: { grip: 0.09, friction: 0.006 },
  old: { grip: 0.09, friction: 0.006 },
  icy: { grip: 0.045, friction: 0.003 },
  wet: { grip: 0.1, friction: 0.011 },
  zero: { grip: 0.1, friction: 0.012 },
  cold: { grip: 0.11, friction: 0.01 },
  machine: { grip: 0.09, friction: 0.006 },
};

/** The glide wax for the temperature, as the ski wax card says (−8 and −1). */
export function rightWax(celsius: number): Exclude<Wax, 'allRound'> {
  if (celsius < -8) return 'cold';
  if (celsius < -1) return 'medium';
  return 'warm';
}

const ORDER = ['cold', 'medium', 'warm'] as const;

/** The friction's factor for a wax at a temperature: the right one glides best. */
export function waxFactor(wax: Wax, celsius: number): number {
  if (wax === 'allRound') return 1.12;
  const off = Math.abs(ORDER.indexOf(wax) - ORDER.indexOf(rightWax(celsius)));
  return [1, 1.25, 1.45][off];
}

export interface Gate {
  /** The gate's middle. */
  x: number;
  y: number;
  /** Red and blue in turns, as on a real course. */
  colour: 'red' | 'blue';
}

export interface Tree {
  x: number;
  y: number;
}

export interface Course {
  gates: Gate[];
  trees: Tree[];
  start: number;
  finish: number;
}

/** The day's course, the same for everyone that day (the UTC date). */
export function makeCourse(day: string): Course {
  const random = seededRandom(seedOf(`slalom:${day}`));
  const gates: Gate[] = [];
  let y = 260;
  for (let i = 0; i < GATES; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = WIDTH / 2 + side * (30 + random() * 55);
    gates.push({ x, y, colour: i % 2 === 0 ? 'red' : 'blue' });
    y += 150 + random() * 45;
  }
  const finish = y + 40;
  // Trees by the fences, between the gates: they punish a wide line, never
  // block the way through a gate.
  const trees: Tree[] = [];
  for (let i = 0; i < GATES; i++) {
    const between = gates[i].y + 75 + random() * 30;
    const left = random() < 0.5;
    trees.push({
      x: left ? FENCE + 14 + random() * 26 : WIDTH - FENCE - 14 - random() * 26,
      y: between,
    });
    if (random() < 0.5) {
      trees.push({
        x: left ? WIDTH - FENCE - 14 - random() * 20 : FENCE + 14 + random() * 20,
        y: between + 20 + random() * 30,
      });
    }
  }
  return { gates, trees, start: 120, finish };
}

export type SlalomEvent =
  | { type: 'gate'; index: number }
  | { type: 'missed'; index: number }
  | { type: 'tree' }
  | { type: 'fence' }
  | { type: 'finish' };

export interface Conditions {
  snow: SlalomSnow;
  /** °C now, for the wax; undefined without a forecast. */
  temperature?: number;
  wax: Wax;
  /** A sideways push, pixels a step (+ to the right). */
  wind: number;
}

export interface Input {
  /** −1 left, 0 straight on, 1 right. */
  turn: number;
}

export interface SlalomWorld {
  course: Course;
  conditions: Conditions;
  x: number;
  y: number;
  /** Where the skis point; 0 is straight down, + to the right. */
  angle: number;
  /** Where the skier moves. */
  heading: number;
  speed: number;
  steps: number;
  next: number;
  passed: number;
  missed: number;
  done: boolean;
  /** Trees already hit (one hit each). */
  hit: Set<number>;
  /** Against a fence now: it slows you once per touch, not every step. */
  atFence: boolean;
  events: SlalomEvent[];
  /** x, y every PATH_EVERY steps from the start: the run as a ghost. */
  path: number[];
}

export function newWorld(course: Course, conditions: Conditions): SlalomWorld {
  return {
    course,
    conditions,
    x: WIDTH / 2,
    y: course.start,
    angle: 0,
    heading: 0,
    speed: 0.5,
    steps: 0,
    next: 0,
    passed: 0,
    missed: 0,
    done: false,
    hit: new Set(),
    atFence: false,
    events: [],
    path: [WIDTH / 2, course.start],
  };
}

/** The wind, m/s from a direction (degrees), across the slope (it runs south). */
export function windAcross(speed: number, from: number): number {
  // Blowing from the west pushes east: to the skier's left, facing south.
  return -Math.sin((from * Math.PI) / 180) * speed * WIND_PUSH;
}

export function friction(conditions: Conditions): number {
  const base = SNOW[conditions.snow].friction;
  if (conditions.temperature === undefined) return base;
  return base * waxFactor(conditions.wax, conditions.temperature);
}

/** One step: a 60th of a second. */
export function step(world: SlalomWorld, input: Input): void {
  if (world.done) return;
  const { conditions } = world;
  world.steps++;
  world.angle = clamp(world.angle + input.turn * TURN_RATE, -MAX_ANGLE, MAX_ANGLE);
  world.heading += (world.angle - world.heading) * SNOW[conditions.snow].grip;
  const skid = Math.abs(world.angle - world.heading);
  world.speed +=
    GRAVITY * Math.cos(world.heading) -
    friction(conditions) -
    DRAG * world.speed * world.speed -
    SKID_LOSS * skid * world.speed;
  world.speed = Math.max(0, world.speed);

  const before = world.y;
  world.x += world.speed * Math.sin(world.heading) + conditions.wind;
  world.y += world.speed * Math.cos(world.heading);

  const left = world.x < FENCE + SKIER_RADIUS;
  if (left || world.x > WIDTH - FENCE - SKIER_RADIUS) {
    world.x = clamp(world.x, FENCE + SKIER_RADIUS, WIDTH - FENCE - SKIER_RADIUS);
    // The fence turns you and your skis back down the slope, a little away
    // from it (else they still point at it and you stick there), and slows
    // you once per touch. Steering on into it slides you along it.
    const away = left ? 1 : -1;
    if (world.heading * away < FENCE_BOUNCE) world.heading = away * FENCE_BOUNCE;
    if (world.angle * away < FENCE_BOUNCE) world.angle = away * FENCE_BOUNCE;
    if (!world.atFence) {
      world.speed *= 0.6;
      world.events.push({ type: 'fence' });
    }
    world.atFence = true;
  } else {
    world.atFence = false;
  }

  world.course.trees.forEach((tree, i) => {
    if (world.hit.has(i)) return;
    if (Math.hypot(tree.x - world.x, tree.y - world.y) > TREE_RADIUS + SKIER_RADIUS) return;
    world.hit.add(i);
    world.speed *= 0.25;
    world.events.push({ type: 'tree' });
  });

  const gate = world.course.gates[world.next];
  if (gate && before < gate.y && world.y >= gate.y) {
    if (Math.abs(world.x - gate.x) <= GATE_WIDTH / 2) {
      world.passed++;
      world.events.push({ type: 'gate', index: world.next });
    } else {
      world.missed++;
      world.events.push({ type: 'missed', index: world.next });
    }
    world.next++;
  }

  if (world.steps % PATH_EVERY === 0) world.path.push(Math.round(world.x), Math.round(world.y));

  if (world.y >= world.course.finish) {
    world.done = true;
    world.events.push({ type: 'finish' });
  } else if (world.steps >= MAX_SECONDS * STEPS_PER_SECOND) {
    world.done = true;
  }
}

/** The run's time so far, seconds, with the missed gates' penalty. */
export function runTime(world: SlalomWorld): number {
  return world.steps / STEPS_PER_SECOND + world.missed * MISSED_SECONDS;
}

/** Reached the finish (not just out of time). */
export function finished(world: SlalomWorld): boolean {
  return world.done && world.y >= world.course.finish;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}
