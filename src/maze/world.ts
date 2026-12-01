// The weather maze's world: you, walking the day's maze (maze.ts) in first
// person, clouds drifting in the corridors, a sun blaster that turns them
// into sunshine, and what you see: one ray per screen column, cast across
// the tile grid to the nearest wall (a raycaster, as 1990s first-person
// games were drawn). The weather sets the ground (puddles, snowdrifts,
// ice) and the wind on your shots. Pure (no page, no clock): the game steps
// it at a fixed 60 steps a second (`stepsDue`, game-steps.ts). Lengths are
// in tiles. Family-friendly: clouds rain on you (time lost), nothing gets hurt.

import { STEPS_PER_SECOND } from '../game-steps';
import { isWall, type Maze, type Point } from './maze';

/** Three minutes to find the exit (one was too hard: user feedback 2026-12-01). */
export const RUN_STEPS = 180 * STEPS_PER_SECOND;
/** How wide you see (60°). */
export const FIELD_OF_VIEW = Math.PI / 3;

// Tiles a step: walking ~2.7 tiles a second, sideways a little slower.
const WALK = 0.045;
const SIDESTEP = 0.035;
// Radians a step at full turn (~155° a second).
const TURN = 0.045;
// How near a wall you can stand (a tile is 1).
export const RADIUS = 0.22;
// How near the exit's middle counts as out.
const EXIT_REACH = 0.45;

// The ground: how fast your steps take hold (1 at once; less slides).
const GRIP = { dry: 1, puddle: 0.12, ice: 0.08 } as const;
// A snowdrift slows you to this share.
const SNOWDRIFT_PACE = 0.55;

// The sun blaster: shot speed (tiles a step), how long a shot flies, and
// the steps between shots.
const SHOT_SPEED = 0.12;
const SHOT_STEPS = 60;
const COOLDOWN = 18;
const SHOT_REACH = 0.4;
// Clouds: how many, how fast, how near they notice you, and how near rains on you.
const CLOUDS = 6;
const CLOUD_SPEED = 0.008;
const CLOUD_NOTICES = 3;
const CLOUD_REACH = 0.5;
// Rained on: this many steps off the clock.
const SOAKED_STEPS = 3 * STEPS_PER_SECOND;
// Points: a cloud cleared, getting out, and each second left then.
export const CLOUD_POINTS = 100;
export const EXIT_POINTS = 500;
export const SECOND_POINTS = 10;

/** The ground from the weather now (the drift game's road, in a maze). */
export type Ground = 'dry' | 'puddles' | 'snow' | 'ice';

export interface Conditions {
  ground: Ground;
  /** The wind's push on a shot each step, in tiles (north is up, −y). */
  wind: Point;
}

export const CALM: Conditions = { ground: 'dry', wind: { x: 0, y: 0 } };

// The wind's push on a shot per m/s, and the strongest wind that counts.
const WIND_PUSH = 0.00005;
const WIND_CAP = 20;

/** The wind's push from its speed (m/s) and where it blows from (degrees). */
export function windOnShots(speed: number, from: number): Point {
  const push = Math.min(WIND_CAP, Math.max(0, speed)) * WIND_PUSH;
  const toward = ((from + 180) * Math.PI) / 180;
  return { x: Math.sin(toward) * push, y: -Math.cos(toward) * push };
}

/** What the controls ask for this step, each −1…1 (a thumb pad gives less). */
export interface Input {
  /** Forward (1) or back (−1). */
  move: number;
  /** Right (1) or left (−1). */
  turn: number;
  /** Step right (1) or left (−1). */
  strafe: number;
  /** The sun blaster held. */
  fire?: boolean;
}

export type MazeEvent =
  | { type: 'bump' }
  | { type: 'shot' }
  | { type: 'cleared'; points: number; left: number }
  | { type: 'soaked' }
  | { type: 'exit'; points: number };

export interface Cloud extends Point {
  home: Point;
  /** The step it turned into sunshine; undefined while it's a cloud. */
  clearedAt?: number;
}

export interface Shot extends Point {
  vx: number;
  vy: number;
  age: number;
}

export interface MazeWorld {
  maze: Maze;
  conditions: Conditions;
  x: number;
  y: number;
  /** Where you face, radians (0 = east, π/2 = south: y grows down). */
  angle: number;
  /** How you're moving (tiles a step): sliding keeps some of it. */
  vx: number;
  vy: number;
  steps: number;
  endAt: number;
  /** Out through the exit. */
  out: boolean;
  /** Turning slower (an option against motion sickness): 0.5…1. */
  turnPace: number;
  score: number;
  clouds: Cloud[];
  shots: Shot[];
  /** Steps until the blaster can shoot again. */
  cooldown: number;
  /** Steps since you were last rained on (for the blue flash). */
  sinceSoaked: number;
  events: MazeEvent[];
}

export function newWorld(maze: Maze, conditions = CALM, turnPace = 1): MazeWorld {
  return {
    maze,
    conditions,
    x: maze.start.x,
    y: maze.start.y,
    angle: maze.start.angle,
    vx: 0,
    vy: 0,
    steps: 0,
    endAt: RUN_STEPS,
    out: false,
    turnPace,
    score: 0,
    clouds: maze.spawns.slice(0, CLOUDS).map((p) => ({ ...p, home: p })),
    shots: [],
    cooldown: 0,
    sinceSoaked: Infinity,
    events: [],
  };
}

export const finished = (world: MazeWorld) => world.out || world.steps >= world.endAt;

/** Whole seconds left. */
export const secondsLeft = (world: MazeWorld) =>
  Math.max(0, Math.ceil((world.endAt - world.steps) / STEPS_PER_SECOND));

export const cloudsLeft = (world: MazeWorld) =>
  world.clouds.filter((cloud) => cloud.clearedAt === undefined).length;

/**
 * Which way the exit is from where you face, radians: 0 straight ahead,
 * positive to the right, −π…π. A straight line, not the way round the walls
 * (the ☀️ pointer: it helps without solving the maze).
 */
export function exitBearing(world: MazeWorld): number {
  const { exit } = world.maze;
  const bearing = Math.atan2(exit.y - world.y, exit.x - world.x) - world.angle;
  return Math.atan2(Math.sin(bearing), Math.cos(bearing));
}

const clamp1 = (value: number) => Math.max(-1, Math.min(1, value));

/** Would you, standing here, be in a wall? */
export function blocked(maze: Maze, x: number, y: number, radius = RADIUS): boolean {
  return (
    isWall(maze, x - radius, y - radius) ||
    isWall(maze, x + radius, y - radius) ||
    isWall(maze, x - radius, y + radius) ||
    isWall(maze, x + radius, y + radius)
  );
}

/** Is there a puddle or a snowdrift on this point's tile (when the weather makes them)? */
export function onPatch(world: MazeWorld, x = world.x, y = world.y): boolean {
  const { maze } = world;
  return maze.patches[Math.floor(y) * maze.size + Math.floor(x)] === 1;
}

export function step(world: MazeWorld, input: Input): void {
  if (finished(world)) return;
  world.steps++;
  world.sinceSoaked++;
  walk(world, input);
  if (world.out) return;
  blast(world, input.fire === true);
  moveClouds(world);
}

function walk(world: MazeWorld, input: Input) {
  world.angle += clamp1(input.turn) * TURN * world.turnPace;

  let forward = clamp1(input.move) * WALK;
  let side = clamp1(input.strafe) * SIDESTEP;
  // Forward and sideways together are no faster than forward alone.
  const length = Math.hypot(forward, side);
  if (length > WALK) {
    forward *= WALK / length;
    side *= WALK / length;
  }
  const { ground } = world.conditions;
  const patch = onPatch(world);
  if (ground === 'snow' && patch) {
    forward *= SNOWDRIFT_PACE;
    side *= SNOWDRIFT_PACE;
  }
  const cos = Math.cos(world.angle);
  const sin = Math.sin(world.angle);
  const wantX = cos * forward - sin * side;
  const wantY = sin * forward + cos * side;
  // On ice, or in a puddle, your steps take hold slowly: you slide.
  const grip = ground === 'ice' ? GRIP.ice : ground === 'puddles' && patch ? GRIP.puddle : GRIP.dry;
  world.vx += (wantX - world.vx) * grip;
  world.vy += (wantY - world.vy) * grip;

  // One axis at a time, so you slide along a wall instead of sticking.
  let bumped = false;
  if (!blocked(world.maze, world.x + world.vx, world.y)) world.x += world.vx;
  else {
    bumped = world.vx !== 0;
    world.vx = 0;
  }
  if (!blocked(world.maze, world.x, world.y + world.vy)) world.y += world.vy;
  else {
    bumped ||= world.vy !== 0;
    world.vy = 0;
  }
  if (bumped) world.events.push({ type: 'bump' });

  const exit = world.maze.exit;
  if (Math.hypot(world.x - exit.x, world.y - exit.y) < EXIT_REACH) {
    world.out = true;
    const points = EXIT_POINTS + secondsLeft(world) * SECOND_POINTS;
    world.score += points;
    world.events.push({ type: 'exit', points });
  }
}

function blast(world: MazeWorld, fire: boolean) {
  if (world.cooldown > 0) world.cooldown--;
  if (fire && world.cooldown === 0) {
    world.cooldown = COOLDOWN;
    const cos = Math.cos(world.angle);
    const sin = Math.sin(world.angle);
    world.shots.push({
      x: world.x + cos * 0.2,
      y: world.y + sin * 0.2,
      vx: cos * SHOT_SPEED,
      vy: sin * SHOT_SPEED,
      age: 0,
    });
    world.events.push({ type: 'shot' });
  }
  const { wind } = world.conditions;
  world.shots = world.shots.filter((shot) => {
    shot.vx += wind.x;
    shot.vy += wind.y;
    shot.x += shot.vx;
    shot.y += shot.vy;
    shot.age++;
    if (shot.age > SHOT_STEPS || isWall(world.maze, shot.x, shot.y)) return false;
    const cloud = world.clouds.find(
      (c) => c.clearedAt === undefined && Math.hypot(c.x - shot.x, c.y - shot.y) < SHOT_REACH,
    );
    if (!cloud) return true;
    cloud.clearedAt = world.steps;
    world.score += CLOUD_POINTS;
    world.events.push({ type: 'cleared', points: CLOUD_POINTS, left: cloudsLeft(world) });
    return false;
  });
}

/** Can a cloud here see you (no wall between)? */
function sees(world: MazeWorld, cloud: Point, distance: number): boolean {
  const angle = Math.atan2(world.y - cloud.y, world.x - cloud.x);
  return castRay(world.maze, cloud.x, cloud.y, angle).distance > distance;
}

function moveClouds(world: MazeWorld) {
  for (const cloud of world.clouds) {
    if (cloud.clearedAt !== undefined) continue;
    const distance = Math.hypot(world.x - cloud.x, world.y - cloud.y);
    if (distance < CLOUD_REACH) {
      // Rained on: time lost, and the cloud floats back home.
      world.endAt -= SOAKED_STEPS;
      world.sinceSoaked = 0;
      world.events.push({ type: 'soaked' });
      cloud.x = cloud.home.x;
      cloud.y = cloud.home.y;
      continue;
    }
    // Drift toward you when it sees you near, else back home.
    const chasing = distance < CLOUD_NOTICES && sees(world, cloud, distance);
    const target = chasing ? world : cloud.home;
    const dx = target.x - cloud.x;
    const dy = target.y - cloud.y;
    const length = Math.hypot(dx, dy);
    if (length < CLOUD_SPEED) continue;
    const nx = cloud.x + (dx / length) * CLOUD_SPEED;
    const ny = cloud.y + (dy / length) * CLOUD_SPEED;
    if (!blocked(world.maze, nx, cloud.y, 0.2)) cloud.x = nx;
    if (!blocked(world.maze, cloud.x, ny, 0.2)) cloud.y = ny;
  }
}

/** Where a ray meets a wall. */
export interface Hit {
  /** Along the ray, in tiles. */
  distance: number;
  /** 0: an east or west face of a wall, 1: a north or south face (shaded apart). */
  side: 0 | 1;
  /** Where on the wall's face it hit, 0…1 (for marks on the wall). */
  along: number;
}

/** A ray from a point at an angle to the first wall (grid stepping, DDA). */
export function castRay(maze: Maze, x: number, y: number, angle: number): Hit {
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  let tileX = Math.floor(x);
  let tileY = Math.floor(y);
  // How far along the ray to cross one tile across / down.
  const acrossX = dirX === 0 ? Infinity : Math.abs(1 / dirX);
  const acrossY = dirY === 0 ? Infinity : Math.abs(1 / dirY);
  const stepX = dirX < 0 ? -1 : 1;
  const stepY = dirY < 0 ? -1 : 1;
  let nextX = (dirX < 0 ? x - tileX : tileX + 1 - x) * acrossX;
  let nextY = (dirY < 0 ? y - tileY : tileY + 1 - y) * acrossY;
  let side: 0 | 1 = 0;
  // A maze is walled all round; the limit only guards against odd input.
  for (let i = 0; i < maze.size * 4; i++) {
    if (nextX < nextY) {
      nextX += acrossX;
      tileX += stepX;
      side = 0;
    } else {
      nextY += acrossY;
      tileY += stepY;
      side = 1;
    }
    if (isWall(maze, tileX + 0.5, tileY + 0.5)) break;
  }
  const distance = side === 0 ? nextX - acrossX : nextY - acrossY;
  const hit = side === 0 ? y + distance * dirY : x + distance * dirX;
  return { distance, side, along: hit - Math.floor(hit) };
}

/**
 * What you see: a hit per screen column, left to right, with `distance`
 * measured straight ahead (not along the ray), so a flat wall looks flat
 * rather than bulging (fish-eye).
 */
export function view(world: MazeWorld, columns: number): Hit[] {
  const half = Math.tan(FIELD_OF_VIEW / 2);
  const hits: Hit[] = [];
  for (let i = 0; i < columns; i++) {
    const across = ((i + 0.5) / columns) * 2 - 1;
    const offset = Math.atan(across * half);
    const hit = castRay(world.maze, world.x, world.y, world.angle + offset);
    hits.push({ ...hit, distance: hit.distance * Math.cos(offset) });
  }
  return hits;
}
