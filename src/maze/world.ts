// The weather maze's world: you, walking the day's maze (maze.ts) in first
// person, and what you see: one ray per screen column, cast across the
// tile grid to the nearest wall (a raycaster, as 1990s first-person games
// were drawn). Pure (no page, no clock): the game steps it at a fixed 60
// steps a second (`stepsDue`, game-steps.ts). Lengths are in tiles.

import { STEPS_PER_SECOND } from '../game-steps';
import { isWall, type Maze } from './maze';

/** One minute to find the exit. */
export const RUN_STEPS = 60 * STEPS_PER_SECOND;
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

/** What the controls ask for this step, each −1…1 (a thumb pad gives less). */
export interface Input {
  /** Forward (1) or back (−1). */
  move: number;
  /** Right (1) or left (−1). */
  turn: number;
  /** Step right (1) or left (−1). */
  strafe: number;
}

export type MazeEvent = { type: 'bump' } | { type: 'exit' };

export interface MazeWorld {
  maze: Maze;
  x: number;
  y: number;
  /** Where you face, radians (0 = east, π/2 = south: y grows down). */
  angle: number;
  steps: number;
  endAt: number;
  /** Out through the exit. */
  out: boolean;
  /** Turning slower (an option against motion sickness): 0.5…1. */
  turnPace: number;
  events: MazeEvent[];
}

export function newWorld(maze: Maze, turnPace = 1): MazeWorld {
  return {
    maze,
    x: maze.start.x,
    y: maze.start.y,
    angle: maze.start.angle,
    steps: 0,
    endAt: RUN_STEPS,
    out: false,
    turnPace,
    events: [],
  };
}

export const finished = (world: MazeWorld) => world.out || world.steps >= world.endAt;

/** Whole seconds left. */
export const secondsLeft = (world: MazeWorld) =>
  Math.max(0, Math.ceil((world.endAt - world.steps) / STEPS_PER_SECOND));

const clamp1 = (value: number) => Math.max(-1, Math.min(1, value));

/** Would you, standing here, be in a wall? */
export function blocked(maze: Maze, x: number, y: number): boolean {
  return (
    isWall(maze, x - RADIUS, y - RADIUS) ||
    isWall(maze, x + RADIUS, y - RADIUS) ||
    isWall(maze, x - RADIUS, y + RADIUS) ||
    isWall(maze, x + RADIUS, y + RADIUS)
  );
}

export function step(world: MazeWorld, input: Input): void {
  if (finished(world)) return;
  world.steps++;
  world.angle += clamp1(input.turn) * TURN * world.turnPace;

  let forward = clamp1(input.move) * WALK;
  let side = clamp1(input.strafe) * SIDESTEP;
  // Forward and sideways together are no faster than forward alone.
  const length = Math.hypot(forward, side);
  if (length > WALK) {
    forward *= WALK / length;
    side *= WALK / length;
  }
  const cos = Math.cos(world.angle);
  const sin = Math.sin(world.angle);
  const dx = cos * forward - sin * side;
  const dy = sin * forward + cos * side;

  // One axis at a time, so you slide along a wall instead of sticking.
  let bumped = false;
  if (!blocked(world.maze, world.x + dx, world.y)) world.x += dx;
  else bumped = dx !== 0;
  if (!blocked(world.maze, world.x, world.y + dy)) world.y += dy;
  else bumped ||= dy !== 0;
  if (bumped) world.events.push({ type: 'bump' });

  const exit = world.maze.exit;
  if (Math.hypot(world.x - exit.x, world.y - exit.y) < EXIT_REACH) {
    world.out = true;
    world.events.push({ type: 'exit' });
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
